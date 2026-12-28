import fs from 'node:fs/promises';
import path from 'node:path';
import matter from 'gray-matter';

const IGNORED_DIRS = new Set(['.obsidian', '.git', '.trash', 'node_modules', '.vscode']);

/**
 * Strip fenced code blocks and inline code before extracting tags/links.
 */
function stripCode(markdown) {
  return markdown
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[^`\n]+`/g, '');
}

/**
 * Extract [[wikilinks]] from markdown content.
 */
export function extractWikiLinks(markdown) {
  const cleaned = stripCode(markdown);
  const links = [];
  const regex = /(?<!!)\[\[([^\]\n]+)\]\]/g;
  let match;
  while ((match = regex.exec(cleaned)) !== null) {
    const raw = match[1].trim();
    const [targetPart] = raw.split('|');
    const [notePath] = targetPart.split('#');
    const normalized = notePath.trim().replace(/\\/g, '/');
    if (normalized) {
      links.push(normalized);
    }
  }
  return [...new Set(links)];
}

/**
 * Extract #tags from frontmatter and markdown body.
 */
export function extractTags(frontmatter, markdown) {
  const tags = new Set();

  if (frontmatter?.tags) {
    const fmTags = Array.isArray(frontmatter.tags)
      ? frontmatter.tags
      : String(frontmatter.tags).split(/[,\s]+/);
    for (const t of fmTags) {
      const clean = String(t).replace(/^#/, '').trim();
      if (clean) tags.add(clean);
    }
  }

  const cleaned = stripCode(markdown);
  const tagRegex = /(?:^|\s)#([a-zA-Z0-9_\-/]+)/g;
  let match;
  while ((match = tagRegex.exec(cleaned)) !== null) {
    tags.add(match[1]);
  }

  return [...tags];
}

/**
 * Create a clean plain-text snippet for hover previews.
 */
function createSnippet(markdown) {
  const plain = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s*(\[![^\]]+\])?\s*/gm, '')
    .replace(/[*_~>-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (plain.length <= 180) return plain;
  return `${plain.slice(0, 177).trim()}...`;
}

/**
 * Recursively collect all .md files in a vault directory.
 */
async function collectMarkdownFiles(dir, rootDir, results = []) {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return results;
  }

  for (const entry of entries) {
    if (IGNORED_DIRS.has(entry.name) || entry.name.startsWith('.')) {
      continue;
    }
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await collectMarkdownFiles(fullPath, rootDir, results);
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) {
      results.push(fullPath);
    }
  }
  return results;
}

/**
 * Parse a single markdown file into a note object.
 */
export async function parseMarkdownFile(fullPath, vaultRoot) {
  const raw = await fs.readFile(fullPath, 'utf-8');
  const stats = await fs.stat(fullPath);
  const relPath = path.relative(vaultRoot, fullPath).replace(/\\/g, '/');
  const id = relPath.replace(/\.md$/i, '');
  const parts = id.split('/');
  const fileName = parts[parts.length - 1];
  const folder = parts.length > 1 ? parts.slice(0, -1).join('/') : 'Root';

  let parsed;
  try {
    parsed = matter(raw);
  } catch {
    parsed = { data: {}, content: raw };
  }

  const frontmatter = parsed.data && typeof parsed.data === 'object' ? parsed.data : {};
  const content = parsed.content ?? raw;
  const title = frontmatter.title ? String(frontmatter.title) : fileName;
  const rawLinks = extractWikiLinks(content);
  const tags = extractTags(frontmatter, content);
  const words = content.trim() ? content.trim().split(/\s+/).length : 0;

  return {
    id,
    title,
    fileName,
    folder,
    relPath,
    tags,
    frontmatter,
    content,
    rawLinks,
    snippet: createSnippet(content),
    wordCount: words,
    readingTimeMin: Math.max(1, Math.ceil(words / 200)),
    modifiedAt: stats.mtime.toISOString(),
    createdAt: stats.birthtime.toISOString(),
  };
}

/**
 * Build the complete graph (nodes + resolved links) from a vault directory.
 */
export async function buildVaultGraph(vaultRoot) {
  const files = await collectMarkdownFiles(vaultRoot, vaultRoot);
  const notes = await Promise.all(files.map((f) => parseMarkdownFile(f, vaultRoot)));

  // Lookup maps for resolving [[wikilinks]]
  const byIdLower = new Map();
  const byFileNameLower = new Map();

  for (const note of notes) {
    byIdLower.set(note.id.toLowerCase(), note.id);
    if (!byFileNameLower.has(note.fileName.toLowerCase())) {
      byFileNameLower.set(note.fileName.toLowerCase(), note.id);
    }
    if (!byFileNameLower.has(note.title.toLowerCase())) {
      byFileNameLower.set(note.title.toLowerCase(), note.id);
    }
  }

  const links = [];
  const edgeSet = new Set();
  const outlinksMap = new Map(notes.map((n) => [n.id, []]));
  const backlinksMap = new Map(notes.map((n) => [n.id, []]));

  for (const note of notes) {
    for (const rawTarget of note.rawLinks) {
      const targetClean = rawTarget.replace(/\.md$/i, '').toLowerCase();
      const baseName = targetClean.split('/').pop();
      const resolvedId = byIdLower.get(targetClean) || byFileNameLower.get(baseName);

      if (resolvedId && resolvedId !== note.id) {
        const edgeKey = `${note.id}-->${resolvedId}`;
        if (!edgeSet.has(edgeKey)) {
          edgeSet.add(edgeKey);
          links.push({ source: note.id, target: resolvedId });
          outlinksMap.get(note.id)?.push(resolvedId);
          backlinksMap.get(resolvedId)?.push(note.id);
        }
      }
    }
  }

  const nodes = notes.map((note) => {
    const outlinks = outlinksMap.get(note.id) || [];
    const backlinks = backlinksMap.get(note.id) || [];
    return {
      ...note,
      outlinks,
      backlinks,
      degree: outlinks.length + backlinks.length,
    };
  });

  const folders = [...new Set(nodes.map((n) => n.folder))].sort();
  const tags = [...new Set(nodes.flatMap((n) => n.tags))].sort();

  return {
    vaultRoot,
    updatedAt: new Date().toISOString(),
    stats: {
      noteCount: nodes.length,
      linkCount: links.length,
      folderCount: folders.length,
      tagCount: tags.length,
    },
    folders,
    tags,
    nodes,
    links,
  };
}
