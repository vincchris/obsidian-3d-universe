import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import chokidar from 'chokidar';
import { WebSocketServer } from 'ws';
import { buildVaultGraph } from './vaultParser.js';
import { runAiChat } from './aiAgent.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');
const DEMO_VAULT_PATH = path.join(PROJECT_ROOT, 'demo-vault');
const CONFIG_FILE_PATH = path.join(__dirname, 'vault-config.json');
const PORT = Number(process.env.PORT || 3456);
const HOST = process.env.HOST || '127.0.0.1';

function parseCliVaultArg() {
  const idx = process.argv.indexOf('--vault');
  if (idx !== -1 && process.argv[idx + 1]) {
    return path.resolve(process.argv[idx + 1]);
  }
  return null;
}

async function resolveInitialVaultPath() {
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

const app = express();
app.disable('x-powered-by');
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        connectSrc: ["'self'", 'ws:', 'wss:'],
        imgSrc: ["'self'", 'data:', 'blob:'],
      },
    },
  })
);
app.use(
  cors({
    origin: [/^http:\/\/localhost:\d+$/, /^http:\/\/127\.0\.0\.1:\d+$/],
  })
);
app.use(express.json({ limit: '1mb' }));

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

let currentVaultPath = await resolveInitialVaultPath();
let currentGraph = await buildVaultGraph(currentVaultPath);
let watcher = null;
let rebuildTimer = null;

function isDemoVault(vaultPath) {
  return path.resolve(vaultPath).toLowerCase() === path.resolve(DEMO_VAULT_PATH).toLowerCase();
}

function broadcast(payload) {
  const message = JSON.stringify(payload);
  for (const client of wss.clients) {
    if (client.readyState === 1) {
      client.send(message);
    }
  }
}

async function refreshGraphAndBroadcast(eventType = 'sync', changedFile = null) {
  try {
    currentGraph = await buildVaultGraph(currentVaultPath);
    broadcast({
      type: 'graph:update',
      event: eventType,
      file: changedFile ? path.relative(currentVaultPath, changedFile).replace(/\\/g, '/') : null,
      isDemo: isDemoVault(currentVaultPath),
      vaultPath: currentVaultPath,
      graph: currentGraph,
    });
  } catch (err) {
    console.error('[VaultSync] Failed to rebuild graph:', err);
  }
}

function scheduleRefresh(eventType, filePath) {
  if (filePath && !filePath.toLowerCase().endsWith('.md')) return;
  if (rebuildTimer) clearTimeout(rebuildTimer);
  rebuildTimer = setTimeout(() => {
    refreshGraphAndBroadcast(eventType, filePath);
  }, 150);
}

async function startWatcher(vaultPath) {
  if (watcher) {
    await watcher.close();
    watcher = null;
  }

  watcher = chokidar.watch(vaultPath, {
    ignored: (targetPath) => {
      const base = path.basename(targetPath);
      return base.startsWith('.') || base === 'node_modules';
    },
    ignoreInitial: true,
    persistent: true,
    awaitWriteFinish: {
      stabilityThreshold: 200,
      pollInterval: 50,
    },
  });

  watcher
    .on('add', (p) => scheduleRefresh('add', p))
    .on('change', (p) => scheduleRefresh('change', p))
    .on('unlink', (p) => scheduleRefresh('unlink', p));

  console.log(`[VaultSync] Watching Obsidian vault: ${vaultPath}`);
}

wss.on('connection', (ws) => {
  ws.send(
    JSON.stringify({
      type: 'graph:init',
      isDemo: isDemoVault(currentVaultPath),
      vaultPath: currentVaultPath,
      graph: currentGraph,
    })
  );
});

app.get('/api/graph', async (_req, res) => {
  res.json({
    vaultPath: currentVaultPath,
    isDemo: isDemoVault(currentVaultPath),
    graph: currentGraph,
  });
});

app.get('/api/config', (_req, res) => {
  res.json({
    vaultPath: currentVaultPath,
    demoVaultPath: DEMO_VAULT_PATH,
    isDemo: isDemoVault(currentVaultPath),
  });
});

app.post('/api/config/vault', async (req, res) => {
  const { vaultPath } = req.body || {};
  if (!vaultPath || typeof vaultPath !== 'string') {
    return res.status(400).json({ error: 'Path vault tidak boleh kosong.' });
  }

  const resolved = path.resolve(vaultPath.trim().replace(/^["']|["']$/g, ''));
  try {
    const stat = await fs.stat(resolved);
    if (!stat.isDirectory()) {
      return res.status(400).json({ error: 'Path tersebut bukan folder.' });
    }
  } catch {
    return res.status(404).json({ error: `Folder tidak ditemukan: ${resolved}` });
  }

  currentVaultPath = resolved;
  await fs.writeFile(CONFIG_FILE_PATH, JSON.stringify({ vaultPath: currentVaultPath }, null, 2));
  await startWatcher(currentVaultPath);
  await refreshGraphAndBroadcast('vault:switched', null);

  return res.json({
    ok: true,
    vaultPath: currentVaultPath,
    isDemo: isDemoVault(currentVaultPath),
    stats: currentGraph.stats,
  });
});

app.post('/api/config/reset-demo', async (_req, res) => {
  currentVaultPath = DEMO_VAULT_PATH;
  try {
    await fs.unlink(CONFIG_FILE_PATH);
  } catch {
    // Ignore if config file doesn't exist
  }
  await startWatcher(currentVaultPath);
  await refreshGraphAndBroadcast('vault:switched', null);
  return res.json({
    ok: true,
    vaultPath: currentVaultPath,
    isDemo: true,
    stats: currentGraph.stats,
  });
});

app.post('/api/ai/chat', async (req, res) => {
  const { messages, llmConfig, activeNoteId } = req.body || {};
  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'Messages array is required.' });
  }
  try {
    const result = await runAiChat({
      messages,
      llmConfig,
      vaultRoot: currentVaultPath,
      activeNoteId,
    });
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ error: err.message || 'AI Chat failed.' });
  }
});

// Serve built frontend in production
const distDir = path.join(PROJECT_ROOT, 'dist');
try {
  await fs.access(distDir);
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
} catch {
  // Dev mode uses Vite dev server
}

await startWatcher(currentVaultPath);

server.listen(PORT, HOST, () => {
  console.log(`[VaultSync] Server listening on http://${HOST}:${PORT}`);
});
