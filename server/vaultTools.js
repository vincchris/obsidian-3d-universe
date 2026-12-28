import fs from 'node:fs/promises';
import path from 'node:path';
import matter from 'gray-matter';
import { buildVaultGraph } from './vaultParser.js';

/**
 * Resolve a note path strictly inside the Obsidian vault root.
 * Prevents path traversal (../) outside the vault.
 */
export function resolveSafeNotePath(vaultRoot, notePath) {
  const cleaned = String(notePath || '')
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\/+/, '');
  if (!cleaned) {
    throw new Error('Note path cannot be empty.');
  }
  const withExt = cleaned.toLowerCase().endsWith('.md') ? cleaned : `${cleaned}.md`;
  const resolvedRoot = path.resolve(vaultRoot);
  const resolvedTarget = path.resolve(resolvedRoot, withExt);

  if (
    resolvedTarget !== resolvedRoot &&
    !resolvedTarget.startsWith(resolvedRoot + path.sep)
  ) {
    throw new Error('Security Error: Path traversal outside the Obsidian vault is forbidden.');
  }
  return resolvedTarget;
}

export async function toolListNotes(vaultRoot, { folder, tag } = {}) {
  const graph = await buildVaultGraph(vaultRoot);
  let notes = graph.nodes;
  if (folder) {
    notes = notes.filter((n) => n.folder.toLowerCase() === folder.toLowerCase());
  }
  if (tag) {
    const cleanTag = tag.replace(/^#/, '').toLowerCase();
    notes = notes.filter((n) => n.tags.some((t) => t.toLowerCase() === cleanTag));
  }
  return {
    vaultRoot,
    count: notes.length,
    notes: notes.map((n) => ({
      id: n.id,
      relPath: n.relPath,
      title: n.title,
      folder: n.folder,
      tags: n.tags,
      wordCount: n.wordCount,
      degree: n.degree,
    })),
  };
}

export async function toolReadNote(vaultRoot, { notePath }) {
  const fullPath = resolveSafeNotePath(vaultRoot, notePath);
  const raw = await fs.readFile(fullPath, 'utf-8');
  const graph = await buildVaultGraph(vaultRoot);
  const relId = path.relative(vaultRoot, fullPath).replace(/\\/g, '/').replace(/\.md$/i, '');
  const node = graph.nodes.find((n) => n.id.toLowerCase() === relId.toLowerCase());

  return {
    id: relId,
    title: node?.title || relId,
    tags: node?.tags || [],
    outlinks: node?.outlinks || [],
    backlinks: node?.backlinks || [],
    rawMarkdown: raw,
  };
}

export async function toolSearchNotes(vaultRoot, { query }) {
  const graph = await buildVaultGraph(vaultRoot);
  const q = String(query || '').toLowerCase();
  const matches = graph.nodes
    .filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.tags.some((t) => t.toLowerCase().includes(q))
    )
    .slice(0, 20)
    .map((n) => ({
      id: n.id,
      relPath: n.relPath,
      title: n.title,
      folder: n.folder,
      tags: n.tags,
      snippet: n.snippet,
    }));

  return { query, count: matches.length, matches };
}

export async function toolCreateNote(vaultRoot, { notePath, content, title, tags, overwrite = false }) {
  const fullPath = resolveSafeNotePath(vaultRoot, notePath);
  if (!overwrite) {
    try {
      await fs.access(fullPath);
      throw new Error(`Note already exists: ${notePath}. Set overwrite=true to replace it.`);
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
    }
  }

  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  const fm = {};
  if (title) fm.title = title;
  if (tags && tags.length > 0) fm.tags = tags.map((t) => t.replace(/^#/, ''));
  const finalText = Object.keys(fm).length > 0 ? matter.stringify(content || '', fm) : content || '';
  await fs.writeFile(fullPath, finalText, 'utf-8');

  return {
    ok: true,
    relPath: path.relative(vaultRoot, fullPath).replace(/\\/g, '/'),
  };
}

export async function toolUpdateNote(vaultRoot, { notePath, content, mode = 'replace', tags }) {
  const fullPath = resolveSafeNotePath(vaultRoot, notePath);
  const existingRaw = await fs.readFile(fullPath, 'utf-8');
  const parsed = matter(existingRaw);

  const nextData = { ...(parsed.data || {}) };
  if (tags) {
    nextData.tags = tags.map((t) => t.replace(/^#/, ''));
  }

  const nextBody =
    mode === 'append' ? `${parsed.content.trimEnd()}\n\n${content}` : content;

  const output =
    Object.keys(nextData).length > 0 ? matter.stringify(nextBody, nextData) : nextBody;
  await fs.writeFile(fullPath, output, 'utf-8');

  return {
    ok: true,
    mode,
    relPath: path.relative(vaultRoot, fullPath).replace(/\\/g, '/'),
  };
}

export async function toolEnhanceNote(vaultRoot, { notePath, improvedContent, addTags, addRelatedLinks }) {
  const fullPath = resolveSafeNotePath(vaultRoot, notePath);
  const existingRaw = await fs.readFile(fullPath, 'utf-8');
  const parsed = matter(existingRaw);

  const nextData = { ...(parsed.data || {}) };
  if (addTags && addTags.length > 0) {
    const existingTags = Array.isArray(nextData.tags)
      ? nextData.tags.map(String)
      : nextData.tags
      ? [String(nextData.tags)]
      : [];
    const merged = new Set([...existingTags, ...addTags.map((t) => t.replace(/^#/, ''))]);
    nextData.tags = [...merged];
  }

  let nextBody = improvedContent !== undefined ? improvedContent : parsed.content;
  if (addRelatedLinks && addRelatedLinks.length > 0) {
    const linksBlock = addRelatedLinks
      .map((l) => `- [[${l.replace(/\.md$/i, '')}]]`)
      .join('\n');
    nextBody = `${nextBody.trimEnd()}\n\n## Related Notes\n${linksBlock}\n`;
  }

  const output =
    Object.keys(nextData).length > 0 ? matter.stringify(nextBody, nextData) : nextBody;
  await fs.writeFile(fullPath, output, 'utf-8');

  return {
    ok: true,
    relPath: path.relative(vaultRoot, fullPath).replace(/\\/g, '/'),
  };
}

export async function toolDeleteNote(vaultRoot, { notePath, confirm }) {
  if (!confirm) {
    throw new Error('Deletion aborted: confirm must be true.');
  }
  const fullPath = resolveSafeNotePath(vaultRoot, notePath);
  await fs.unlink(fullPath);

  return {
    ok: true,
    relPath: path.relative(vaultRoot, fullPath).replace(/\\/g, '/'),
  };
}
