import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import matter from 'gray-matter';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { buildVaultGraph } from './vaultParser.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');
const DEMO_VAULT_PATH = path.join(PROJECT_ROOT, 'demo-vault');
const CONFIG_FILE_PATH = path.join(__dirname, 'vault-config.json');

function parseCliVaultArg() {
  const idx = process.argv.indexOf('--vault');
  if (idx !== -1 && process.argv[idx + 1]) {
    return path.resolve(process.argv[idx + 1]);
  }
  return null;
}

async function resolveVaultRoot() {
  const cliVault = parseCliVaultArg();
  if (cliVault) return cliVault;

  if (process.env.OBSIDIAN_VAULT_PATH) {
    return path.resolve(process.env.OBSIDIAN_VAULT_PATH);
  }

  try {
    const raw = await fs.readFile(CONFIG_FILE_PATH, 'utf-8');
    const parsed = JSON.parse(raw);
    if (parsed.vaultPath) {
      await fs.access(parsed.vaultPath);
      return path.resolve(parsed.vaultPath);
    }
  } catch {
    // Fallback to demo vault
  }

  return DEMO_VAULT_PATH;
}

/**
 * Resolve a note path strictly inside the Obsidian vault root.
 * Prevents path traversal (../) outside the vault.
 */
function resolveSafeNotePath(vaultRoot, notePath) {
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

const server = new McpServer({
  name: 'obsidian-3d-universe',
  version: '1.1.0',
});

server.tool(
  'list_notes',
  'List all Markdown notes in the Obsidian vault with optional folder or tag filtering.',
  {
    folder: z.string().optional().describe('Filter by folder name (e.g. "AI", "Root")'),
    tag: z.string().optional().describe('Filter by tag without # (e.g. "ai", "obsidian")'),
  },
  async ({ folder, tag }) => {
    const vaultRoot = await resolveVaultRoot();
    const graph = await buildVaultGraph(vaultRoot);
    let notes = graph.nodes;
    if (folder) {
      notes = notes.filter((n) => n.folder.toLowerCase() === folder.toLowerCase());
    }
    if (tag) {
      const cleanTag = tag.replace(/^#/, '').toLowerCase();
      notes = notes.filter((n) => n.tags.some((t) => t.toLowerCase() === cleanTag));
    }
    const summary = notes.map((n) => ({
      id: n.id,
      relPath: n.relPath,
      title: n.title,
      folder: n.folder,
      tags: n.tags,
      wordCount: n.wordCount,
      degree: n.degree,
    }));
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({ vaultRoot, count: summary.length, notes: summary }, null, 2),
        },
      ],
    };
  }
);

server.tool(
  'read_note',
  'Read the full Markdown content, frontmatter, tags, outlinks, and backlinks of an Obsidian note.',
  {
    notePath: z.string().describe('Relative note path or ID (e.g. "AI/AI Engineering Roadmap.md")'),
  },
  async ({ notePath }) => {
    const vaultRoot = await resolveVaultRoot();
    const fullPath = resolveSafeNotePath(vaultRoot, notePath);
    const raw = await fs.readFile(fullPath, 'utf-8');
    const graph = await buildVaultGraph(vaultRoot);
    const relId = path.relative(vaultRoot, fullPath).replace(/\\/g, '/').replace(/\.md$/i, '');
    const node = graph.nodes.find((n) => n.id.toLowerCase() === relId.toLowerCase());

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              id: relId,
              title: node?.title || relId,
              tags: node?.tags || [],
              outlinks: node?.outlinks || [],
              backlinks: node?.backlinks || [],
              rawMarkdown: raw,
            },
            null,
            2
          ),
        },
      ],
    };
  }
);

server.tool(
  'search_notes',
  'Search Obsidian notes by keyword across titles, tags, and content.',
  {
    query: z.string().min(1).describe('Search keyword or phrase'),
  },
  async ({ query }) => {
    const vaultRoot = await resolveVaultRoot();
    const graph = await buildVaultGraph(vaultRoot);
    const q = query.toLowerCase();
    const matches = graph.nodes
      .filter(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q))
      )
      .map((n) => ({
        id: n.id,
        relPath: n.relPath,
        title: n.title,
        folder: n.folder,
        tags: n.tags,
        snippet: n.snippet,
      }));

    return {
      content: [{ type: 'text', text: JSON.stringify({ query, matches }, null, 2) }],
    };
  }
);

server.tool(
  'create_note',
  'Create a new Markdown note in the Obsidian vault. Automatically appears in the 3D graph.',
  {
    notePath: z.string().describe('Relative path for the new note (e.g. "AI/New Idea.md")'),
    content: z.string().describe('Markdown body content of the note'),
    title: z.string().optional().describe('Optional YAML frontmatter title'),
    tags: z.array(z.string()).optional().describe('Optional list of tags'),
    overwrite: z.boolean().optional().default(false).describe('Overwrite if file already exists'),
  },
  async ({ notePath, content, title, tags, overwrite }) => {
    const vaultRoot = await resolveVaultRoot();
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
    const finalText = Object.keys(fm).length > 0 ? matter.stringify(content, fm) : content;

    await fs.writeFile(fullPath, finalText, 'utf-8');
    return {
      content: [
        {
          type: 'text',
          text: `Created note: ${path.relative(vaultRoot, fullPath).replace(/\\/g, '/')}`,
        },
      ],
    };
  }
);

server.tool(
  'update_note',
  'Update or append content to an existing Obsidian note.',
  {
    notePath: z.string().describe('Relative path of the note to update'),
    content: z.string().describe('New Markdown content (or content to append)'),
    mode: z.enum(['replace', 'append']).default('replace').describe('Replace full body or append to end'),
    tags: z.array(z.string()).optional().describe('Optional updated tags array in frontmatter'),
  },
  async ({ notePath, content, mode, tags }) => {
    const vaultRoot = await resolveVaultRoot();
    const fullPath = resolveSafeNotePath(vaultRoot, notePath);
    const existingRaw = await fs.readFile(fullPath, 'utf-8');
    const parsed = matter(existingRaw);

    const nextData = { ...(parsed.data || {}) };
    if (tags) {
      nextData.tags = tags.map((t) => t.replace(/^#/, ''));
    }

    const nextBody =
      mode === 'append'
        ? `${parsed.content.trimEnd()}\n\n${content}`
        : content;

    const output =
      Object.keys(nextData).length > 0 ? matter.stringify(nextBody, nextData) : nextBody;
    await fs.writeFile(fullPath, output, 'utf-8');

    return {
      content: [
        {
          type: 'text',
          text: `Updated note (${mode}): ${path.relative(vaultRoot, fullPath).replace(/\\/g, '/')}`,
        },
      ],
    };
  }
);

server.tool(
  'enhance_note',
  'Enhance/refine an Obsidian note by improving its content, adding [[wikilinks]] to related notes, and adding tags while preserving frontmatter.',
  {
    notePath: z.string().describe('Relative path of the note to enhance'),
    improvedContent: z.string().optional().describe('Refined Markdown body content'),
    addTags: z.array(z.string()).optional().describe('Tags to merge into frontmatter'),
    addRelatedLinks: z
      .array(z.string())
      .optional()
      .describe('Note titles/paths to append as [[wikilinks]] under a Related Notes section'),
  },
  async ({ notePath, improvedContent, addTags, addRelatedLinks }) => {
    const vaultRoot = await resolveVaultRoot();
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
      content: [
        {
          type: 'text',
          text: `Enhanced note: ${path.relative(vaultRoot, fullPath).replace(/\\/g, '/')}`,
        },
      ],
    };
  }
);

server.tool(
  'delete_note',
  'Delete a Markdown note from the Obsidian vault. Requires confirm=true.',
  {
    notePath: z.string().describe('Relative path of the note to delete'),
    confirm: z.boolean().describe('Must be true to confirm deletion'),
  },
  async ({ notePath, confirm }) => {
    if (!confirm) {
      throw new Error('Deletion aborted: confirm must be true.');
    }
    const vaultRoot = await resolveVaultRoot();
    const fullPath = resolveSafeNotePath(vaultRoot, notePath);
    await fs.unlink(fullPath);

    return {
      content: [
        {
          type: 'text',
          text: `Deleted note: ${path.relative(vaultRoot, fullPath).replace(/\\/g, '/')}`,
        },
      ],
    };
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
