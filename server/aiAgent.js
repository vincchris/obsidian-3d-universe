import {
  toolCreateNote,
  toolDeleteNote,
  toolEnhanceNote,
  toolListNotes,
  toolReadNote,
  toolSearchNotes,
  toolUpdateNote,
} from './vaultTools.js';

const THEME_PRESETS = {
  cosmic: {
    preset: 'cosmic',
    bgColor: '#05070e',
    showStars: true,
    nodeColorMode: 'folder',
    customNodeColor: '#8b5cf6',
    nodeSizeScale: 1.0,
    nodeGlow: 0.45,
    edgeColor: '#64748b',
    edgeOpacity: 0.32,
    labelSize: 11.5,
  },
  obsidian: {
    preset: 'obsidian',
    bgColor: '#09090b',
    showStars: false,
    nodeColorMode: 'custom',
    customNodeColor: '#a855f7',
    nodeSizeScale: 1.05,
    nodeGlow: 0.55,
    edgeColor: '#52525b',
    edgeOpacity: 0.35,
    labelSize: 12,
  },
  aurora: {
    preset: 'aurora',
    bgColor: '#031214',
    showStars: true,
    nodeColorMode: 'degree',
    customNodeColor: '#10b981',
    nodeSizeScale: 1.1,
    nodeGlow: 0.6,
    edgeColor: '#14b8a6',
    edgeOpacity: 0.35,
    labelSize: 11.5,
  },
  nebula: {
    preset: 'nebula',
    bgColor: '#110715',
    showStars: true,
    nodeColorMode: 'folder',
    customNodeColor: '#ec4899',
    nodeSizeScale: 1.0,
    nodeGlow: 0.52,
    edgeColor: '#9d174d',
    edgeOpacity: 0.38,
    labelSize: 11.5,
  },
};

const TOOL_DEFINITIONS = [
  {
    type: 'function',
    function: {
      name: 'list_notes',
      description: 'List notes in the Obsidian vault, optionally filtered by folder or tag.',
      parameters: {
        type: 'object',
        properties: {
          folder: { type: 'string' },
          tag: { type: 'string' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'read_note',
      description: 'Read full Markdown content, tags, and links of a specific Obsidian note.',
      parameters: {
        type: 'object',
        properties: {
          notePath: { type: 'string', description: 'Relative path e.g. "AI/AI Engineering Roadmap.md"' },
        },
        required: ['notePath'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_notes',
      description: 'Search Obsidian notes by keyword across titles, tags, and content.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string' },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_note',
      description: 'Create a new Markdown note in the Obsidian vault.',
      parameters: {
        type: 'object',
        properties: {
          notePath: { type: 'string' },
          content: { type: 'string' },
          title: { type: 'string' },
          tags: { type: 'array', items: { type: 'string' } },
          overwrite: { type: 'boolean' },
        },
        required: ['notePath', 'content'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_note',
      description: 'Replace or append content in an existing Obsidian note.',
      parameters: {
        type: 'object',
        properties: {
          notePath: { type: 'string' },
          content: { type: 'string' },
          mode: { type: 'string', enum: ['replace', 'append'] },
          tags: { type: 'array', items: { type: 'string' } },
        },
        required: ['notePath', 'content'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'enhance_note',
      description: 'Enhance/refine an Obsidian note with improved content, tags, and [[wikilinks]].',
      parameters: {
        type: 'object',
        properties: {
          notePath: { type: 'string' },
          improvedContent: { type: 'string' },
          addTags: { type: 'array', items: { type: 'string' } },
          addRelatedLinks: { type: 'array', items: { type: 'string' } },
        },
        required: ['notePath'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'delete_note',
      description: 'Delete a note from the Obsidian vault. Requires confirm=true.',
      parameters: {
        type: 'object',
        properties: {
          notePath: { type: 'string' },
          confirm: { type: 'boolean' },
        },
        required: ['notePath', 'confirm'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_appearance',
      description:
        'Customize the 3D UI appearance: preset theme, background color, starfield, node colors/size/glow, edge color/opacity, label size, autoRotate, or showLabels.',
      parameters: {
        type: 'object',
        properties: {
          preset: { type: 'string', enum: ['cosmic', 'obsidian', 'aurora', 'nebula'] },
          bgColor: { type: 'string', description: 'Hex color like #05070e' },
          showStars: { type: 'boolean' },
          nodeColorMode: { type: 'string', enum: ['folder', 'custom', 'degree'] },
          customNodeColor: { type: 'string' },
          nodeSizeScale: { type: 'number' },
          nodeGlow: { type: 'number' },
          edgeColor: { type: 'string' },
          edgeOpacity: { type: 'number' },
          labelSize: { type: 'number' },
          autoRotate: { type: 'boolean' },
          showLabels: { type: 'boolean' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'focus_note',
      description: 'Fly the 3D camera to a note and open its reader drawer.',
      parameters: {
        type: 'object',
        properties: {
          noteId: { type: 'string', description: 'Note ID (relative path without .md)' },
        },
        required: ['noteId'],
      },
    },
  },
];

async function executeTool(name, args, vaultRoot, uiActions) {
  switch (name) {
    case 'list_notes':
      return await toolListNotes(vaultRoot, args);
    case 'read_note':
      return await toolReadNote(vaultRoot, args);
    case 'search_notes':
      return await toolSearchNotes(vaultRoot, args);
    case 'create_note':
      return await toolCreateNote(vaultRoot, args);
    case 'update_note':
      return await toolUpdateNote(vaultRoot, args);
    case 'enhance_note':
      return await toolEnhanceNote(vaultRoot, args);
    case 'delete_note':
      return await toolDeleteNote(vaultRoot, args);
    case 'update_appearance': {
      const patch = args.preset && THEME_PRESETS[args.preset]
        ? { ...THEME_PRESETS[args.preset], ...args }
        : args;
      uiActions.push({ type: 'appearance', payload: patch });
      return { ok: true, applied: patch };
    }
    case 'focus_note': {
      uiActions.push({ type: 'focus', noteId: args.noteId });
      return { ok: true, focused: args.noteId };
    }
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

/**
 * Built-in rule-based assistant so AI Chat works out-of-the-box even without an API key.
 */
async function runLocalFallbackAssistant(message, vaultRoot) {
  const lower = message.toLowerCase();
  const uiActions = [];
  const toolCalls = [];

  // 1. UI Appearance commands
  if (lower.includes('aurora') || lower.includes('emerald')) {
    const res = await executeTool('update_appearance', { preset: 'aurora' }, vaultRoot, uiActions);
    toolCalls.push({ name: 'update_appearance', result: res });
    return {
      reply: 'Tema 3D diubah ke **Emerald Aurora** ✨',
      toolCalls,
      uiActions,
    };
  }
  if (lower.includes('nebula') || lower.includes('crimson')) {
    const res = await executeTool('update_appearance', { preset: 'nebula' }, vaultRoot, uiActions);
    toolCalls.push({ name: 'update_appearance', result: res });
    return {
      reply: 'Tema 3D diubah ke **Crimson Nebula** ✨',
      toolCalls,
      uiActions,
    };
  }
  if (lower.includes('pure obsidian') || lower.includes('tema obsidian')) {
    const res = await executeTool('update_appearance', { preset: 'obsidian' }, vaultRoot, uiActions);
    toolCalls.push({ name: 'update_appearance', result: res });
    return {
      reply: 'Tema 3D diubah ke **Pure Obsidian** ✨',
      toolCalls,
      uiActions,
    };
  }
  if (lower.includes('cosmic') || lower.includes('reset tema') || lower.includes('tema default')) {
    const res = await executeTool('update_appearance', { preset: 'cosmic' }, vaultRoot, uiActions);
    toolCalls.push({ name: 'update_appearance', result: res });
    return {
      reply: 'Tema 3D dikembalikan ke **Cosmic Deep** ✨',
      toolCalls,
      uiActions,
    };
  }

  const hexMatch = message.match(/#[0-9a-fA-F]{6}/);
  if (hexMatch && (lower.includes('bg') || lower.includes('background') || lower.includes('latar'))) {
    const res = await executeTool('update_appearance', { bgColor: hexMatch[0] }, vaultRoot, uiActions);
    toolCalls.push({ name: 'update_appearance', result: res });
    return {
      reply: `Warna background diubah menjadi \`${hexMatch[0]}\`.`,
      toolCalls,
      uiActions,
    };
  }

  if (lower.includes('auto rotate') || lower.includes('putar otomatis')) {
    const enable = !lower.includes('matikan') && !lower.includes('stop') && !lower.includes('off');
    const res = await executeTool('update_appearance', { autoRotate: enable }, vaultRoot, uiActions);
    toolCalls.push({ name: 'update_appearance', result: res });
    return {
      reply: `Auto-rotate 3D ${enable ? 'diaktifkan' : 'dimatikan'}.`,
      toolCalls,
      uiActions,
    };
  }

  if (lower.includes('bintang') || lower.includes('star')) {
    const enable = !lower.includes('matikan') && !lower.includes('sembunyikan') && !lower.includes('off');
    const res = await executeTool('update_appearance', { showStars: enable }, vaultRoot, uiActions);
    toolCalls.push({ name: 'update_appearance', result: res });
    return {
      reply: `Efek bintang 3D ${enable ? 'diaktifkan' : 'dimatikan'}.`,
      toolCalls,
      uiActions,
    };
  }

  // 2. Obsidian Note commands
  if (lower.startsWith('list') || lower.includes('daftar catatan') || lower.includes('semua catatan')) {
    const res = await executeTool('list_notes', {}, vaultRoot, uiActions);
    toolCalls.push({ name: 'list_notes', result: { count: res.count } });
    const preview = res.notes
      .slice(0, 12)
      .map((n) => `- **${n.title}** (\`${n.relPath}\`)`)
      .join('\n');
    return {
      reply: `Ditemukan **${res.count} catatan** di vault:\n\n${preview}${
        res.count > 12 ? `\n\n...dan ${res.count - 12} catatan lainnya.` : ''
      }`,
      toolCalls,
      uiActions,
    };
  }

  if (lower.startsWith('cari ') || lower.startsWith('search ')) {
    const q = message.replace(/^(cari|search)\s+/i, '').trim();
    const res = await executeTool('search_notes', { query: q }, vaultRoot, uiActions);
    toolCalls.push({ name: 'search_notes', result: { count: res.count } });
    if (res.count === 0) {
      return { reply: `Tidak ada catatan yang cocok dengan "${q}".`, toolCalls, uiActions };
    }
    const list = res.matches.slice(0, 8).map((m) => `- **${m.title}** (\`${m.relPath}\`)`).join('\n');
    return {
      reply: `Hasil pencarian untuk **${q}** (${res.count} ditemukan):\n\n${list}`,
      toolCalls,
      uiActions,
    };
  }

  if (lower.startsWith('buat catatan ')) {
    const rest = message.slice('buat catatan '.length).trim();
    const [titlePart, ...bodyParts] = rest.split(/isi:|content:/i);
    const title = titlePart.trim();
    const content = bodyParts.join(' ').trim() || `# ${title}\n\nCatatan dibuat via AI Chat.`;
    const res = await executeTool(
      'create_note',
      { notePath: `${title}.md`, title, content },
      vaultRoot,
      uiActions
    );
    toolCalls.push({ name: 'create_note', result: res });
    uiActions.push({ type: 'focus', noteId: res.relPath.replace(/\.md$/i, '') });
    return {
      reply: `Catatan baru **${res.relPath}** berhasil dibuat dan langsung muncul di 3D!`,
      toolCalls,
      uiActions,
    };
  }

  return {
    reply:
      'Saya berjalan dalam **Mode Lokal** (tanpa API Key LLM). Anda tetap bisa memberi perintah cepat seperti:\n' +
      '- *"Ganti tema ke Emerald Aurora"* / *"Ubah background #0f172a"*\n' +
      '- *"Matikan bintang"* / *"Aktifkan auto rotate"*\n' +
      '- *"List catatan"* / *"Cari Python"*\n' +
      '- *"Buat catatan Ide Baru isi: Rencana proyek AI"*\n\n' +
      'Untuk AI generatif penuh (merangkum, menyempurnakan tulisan, tanya-jawab isi catatan), klik ikon **⚙️ Pengaturan AI** di header chat dan masukkan API Key Gemini / OpenAI / Groq / Ollama Anda.',
    toolCalls,
    uiActions,
  };
}

export async function runAiChat({ messages, llmConfig, vaultRoot, activeNoteId }) {
  const latestUserMsg = [...(messages || [])].reverse().find((m) => m.role === 'user')?.content || '';

  if (!llmConfig || llmConfig.provider === 'local' || !llmConfig.apiKey) {
    if (llmConfig?.provider !== 'ollama') {
      return await runLocalFallbackAssistant(latestUserMsg, vaultRoot);
    }
  }

  const endpointMap = {
    gemini: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    openai: 'https://api.openai.com/v1/chat/completions',
    groq: 'https://api.groq.com/openai/v1/chat/completions',
    openrouter: 'https://openrouter.ai/api/v1/chat/completions',
    ollama: (llmConfig.baseUrl || 'http://127.0.0.1:11434') + '/v1/chat/completions',
    custom: llmConfig.baseUrl,
  };

  const url = endpointMap[llmConfig.provider] || llmConfig.baseUrl;
  if (!url) {
    return await runLocalFallbackAssistant(latestUserMsg, vaultRoot);
  }

  const systemPrompt =
    `You are the AI Assistant inside "Obsidian 3D Universe". ` +
    `You can directly manage the user's Obsidian vault (list, read, search, create, update, enhance, delete notes) ` +
    `AND customize the 3D UI appearance (update_appearance, focus_note) using your tools. ` +
    `Always answer concisely in the user's language (Indonesian or English). ` +
    (activeNoteId ? `Currently selected note in the UI: "${activeNoteId}".` : '');

  const conversation = [
    { role: 'system', content: systemPrompt },
    ...messages.slice(-12).map((m) => ({ role: m.role, content: m.content })),
  ];

  const uiActions = [];
  const toolCallsLog = [];

  for (let turn = 0; turn < 6; turn++) {
    const headers = { 'Content-Type': 'application/json' };
    if (llmConfig.apiKey) {
      headers.Authorization = `Bearer ${llmConfig.apiKey}`;
    }

    const resp = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: llmConfig.model || 'gemini-2.5-flash',
        messages: conversation,
        tools: TOOL_DEFINITIONS,
        tool_choice: 'auto',
      }),
    });

    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(`LLM API Error (${resp.status}): ${errText.slice(0, 240)}`);
    }

    const data = await resp.json();
    const choice = data.choices?.[0]?.message;
    if (!choice) {
      throw new Error('Empty response from LLM provider.');
    }

    conversation.push(choice);

    if (!choice.tool_calls || choice.tool_calls.length === 0) {
      return {
        reply: choice.content || 'Selesai.',
        toolCalls: toolCallsLog,
        uiActions,
      };
    }

    for (const tc of choice.tool_calls) {
      const fnName = tc.function?.name;
      let fnArgs = {};
      try {
        fnArgs = tc.function?.arguments ? JSON.parse(tc.function.arguments) : {};
      } catch {
        fnArgs = {};
      }

      let result;
      try {
        result = await executeTool(fnName, fnArgs, vaultRoot, uiActions);
      } catch (err) {
        result = { error: err.message };
      }

      toolCallsLog.push({ name: fnName, args: fnArgs, result });
      conversation.push({
        role: 'tool',
        tool_call_id: tc.id,
        content: JSON.stringify(result),
      });
    }
  }

  return {
    reply: 'Batas iterasi tool tercapai.',
    toolCalls: toolCallsLog,
    uiActions,
  };
}
