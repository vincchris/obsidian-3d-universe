import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import {
  toolCreateNote,
  toolDeleteNote,
  toolEnhanceNote,
  toolListNotes,
  toolReadNote,
  toolSearchNotes,
  toolUpdateNote,
} from './vaultTools.js';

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
    const data = await toolListNotes(vaultRoot, { folder, tag });
    return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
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
    const data = await toolReadNote(vaultRoot, { notePath });
    return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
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
    const data = await toolSearchNotes(vaultRoot, { query });
    return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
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
  async (args) => {
    const vaultRoot = await resolveVaultRoot();
    const res = await toolCreateNote(vaultRoot, args);
    return { content: [{ type: 'text', text: `Created note: ${res.relPath}` }] };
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
  async (args) => {
    const vaultRoot = await resolveVaultRoot();
    const res = await toolUpdateNote(vaultRoot, args);
    return { content: [{ type: 'text', text: `Updated note (${res.mode}): ${res.relPath}` }] };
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
  async (args) => {
    const vaultRoot = await resolveVaultRoot();
    const res = await toolEnhanceNote(vaultRoot, args);
    return { content: [{ type: 'text', text: `Enhanced note: ${res.relPath}` }] };
  }
);

server.tool(
  'delete_note',
  'Delete a Markdown note from the Obsidian vault. Requires confirm=true.',
  {
    notePath: z.string().describe('Relative path of the note to delete'),
    confirm: z.boolean().describe('Must be true to confirm deletion'),
  },
  async (args) => {
    const vaultRoot = await resolveVaultRoot();
    const res = await toolDeleteNote(vaultRoot, args);
    return { content: [{ type: 'text', text: `Deleted note: ${res.relPath}` }] };
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
