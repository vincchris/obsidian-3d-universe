import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  Search,
  FolderSync,
  RotateCcw,
  Tag,
  Eye,
  EyeOff,
  Compass,
  SlidersHorizontal,
  Hash,
  Folder,
  RefreshCw,
  Palette,
  Bot,
} from 'lucide-react';
import Graph3D, { DEFAULT_APPEARANCE, getFolderColor } from './components/Graph3D.jsx';
import ReaderDrawer from './components/ReaderDrawer.jsx';
import VaultSettingsModal from './components/VaultSettingsModal.jsx';
import AppearanceModal from './components/AppearanceModal.jsx';
import AiChatDrawer from './components/AiChatDrawer.jsx';

const APPEARANCE_STORAGE_KEY = 'obsidian-3d-appearance-v1';

export default function App() {
  const [graph, setGraph] = useState({
    vaultRoot: '',
    stats: { noteCount: 0, linkCount: 0, folderCount: 0, tagCount: 0 },
    folders: [],
    tags: [],
    nodes: [],
    links: [],
  });
  const [vaultPath, setVaultPath] = useState('');
  const [isDemo, setIsDemo] = useState(true);
  const [wsConnected, setWsConnected] = useState(false);

  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [hoveredNodeId, setHoveredNodeId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFolder, setSelectedFolder] = useState(null);
  const [selectedTag, setSelectedTag] = useState(null);

  const [showLabels, setShowLabels] = useState(true);
  const [autoRotate, setAutoRotate] = useState(true);
  const [cameraCommand, setCameraCommand] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [aiChatOpen, setAiChatOpen] = useState(false);
  const [appearance, setAppearance] = useState(() => {
    try {
      const saved = localStorage.getItem(APPEARANCE_STORAGE_KEY);
      return saved ? { ...DEFAULT_APPEARANCE, ...JSON.parse(saved) } : DEFAULT_APPEARANCE;
    } catch {
      return DEFAULT_APPEARANCE;
    }
  });
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const handleAppearanceChange = (next) => {
    setAppearance(next);
    try {
      localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleApplyUiActions = (actions) => {
    for (const act of actions) {
      if (act.type === 'appearance' && act.payload) {
        const { autoRotate: ar, showLabels: sl, ...rest } = act.payload;
        if (typeof ar === 'boolean') setAutoRotate(ar);
        if (typeof sl === 'boolean') setShowLabels(sl);
        if (Object.keys(rest).length > 0) {
          setAppearance((prev) => {
            const next = { ...prev, ...rest };
            try {
              localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(next));
            } catch {
              // Ignore storage quota errors
            }
            return next;
          });
        }
      } else if (act.type === 'focus' && act.noteId) {
        setSelectedNodeId(act.noteId);
        setAutoRotate(false);
      }
    }
  };

  const searchInputRef = useRef(null);
  const toastTimerRef = useRef(null);

  const showToast = (message) => {
    setToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3200);
  };

  // Initial REST fetch + WebSocket real-time automation
  useEffect(() => {
    fetch('/api/graph')
      .then((r) => r.json())
      .then((data) => {
        if (data.graph) setGraph(data.graph);
        if (data.vaultPath) setVaultPath(data.vaultPath);
        setIsDemo(Boolean(data.isDemo));
      })
      .catch(() => {});

    let ws;
    let reconnectTimer;

    const connect = () => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      ws = new WebSocket(`${proto}//${window.location.host}/ws`);

      ws.onopen = () => setWsConnected(true);
      ws.onclose = () => {
        setWsConnected(false);
        reconnectTimer = setTimeout(connect, 2000);
      };
      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'graph:init' || msg.type === 'graph:update') {
            setGraph(msg.graph);
            setVaultPath(msg.vaultPath);
            setIsDemo(Boolean(msg.isDemo));

            if (msg.type === 'graph:update' && msg.event !== 'vault:switched') {
              const label =
                msg.event === 'add'
                  ? `Catatan baru ditambahkan: ${msg.file}`
                  : msg.event === 'unlink'
                  ? `Catatan dihapus: ${msg.file}`
                  : `Catatan diperbarui: ${msg.file}`;
              showToast(label);
            }
          }
        } catch {
          // Ignore malformed message
        }
      };
    };

    connect();
    return () => {
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (ws) ws.close();
    };
  }, []);

  // Keyboard shortcuts: Ctrl+K for search, Esc to close reader
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        if (settingsOpen) setSettingsOpen(false);
        else if (selectedNodeId) setSelectedNodeId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedNodeId, settingsOpen]);

  const nodeMap = useMemo(() => {
    const m = new Map();
    for (const n of graph.nodes) m.set(n.id, n);
    return m;
  }, [graph.nodes]);

  const selectedNode = selectedNodeId ? nodeMap.get(selectedNodeId) || null : null;
  const hoveredNode = hoveredNodeId ? nodeMap.get(hoveredNodeId) || null : null;

  // Compute filtered node IDs
  const matchedIds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q && !selectedFolder && !selectedTag) return null;

    const set = new Set();
    for (const n of graph.nodes) {
      const matchQuery =
        !q ||
        n.title.toLowerCase().includes(q) ||
        n.folder.toLowerCase().includes(q) ||
        n.tags.some((t) => t.toLowerCase().includes(q)) ||
        n.content.toLowerCase().includes(q);
      const matchFolder = !selectedFolder || n.folder === selectedFolder;
      const matchTag = !selectedTag || n.tags.includes(selectedTag);

      if (matchQuery && matchFolder && matchTag) {
        set.add(n.id);
      }
    }
    return set;
  }, [graph.nodes, searchQuery, selectedFolder, selectedTag]);

  const handleSelectNode = (id) => {
    setSelectedNodeId(id);
    setAutoRotate(false);
  };

  return (
    <div
      className="app-shell"
      style={{
        background: `radial-gradient(circle at 20% 20%, rgba(139, 92, 246, 0.08), transparent 45%), radial-gradient(circle at 80% 75%, rgba(34, 211, 238, 0.07), transparent 45%), ${appearance.bgColor}`,
      }}
    >
      {/* 3D Interactive Canvas */}
      <Graph3D
        graph={graph}
        selectedNodeId={selectedNodeId}
        hoveredNodeId={hoveredNodeId}
        matchedIds={matchedIds}
        showLabels={showLabels}
        autoRotate={autoRotate}
        cameraCommand={cameraCommand}
        appearance={appearance}
        onHoverNode={setHoveredNodeId}
        onSelectNode={handleSelectNode}
      />

      {/* Top HUD */}
      <header className="top-hud">
        <div className="brand-pill glass-panel">
          <div className="brand-icon">
            <Sparkles size={17} />
          </div>
          <div className="brand-text">
            <div className="brand-title">Obsidian 3D Universe</div>
            <div className="brand-sub">
              <span className={`status-dot ${wsConnected ? '' : 'offline'}`} />
              <span>
                {wsConnected ? 'Live Auto-Sync' : 'Reconnecting...'} •{' '}
                {isDemo ? 'Demo Vault' : vaultPath.split(/[\\/]/).pop()}
              </span>
            </div>
          </div>
        </div>

        <div className="search-bar glass-panel">
          <Search size={16} color="var(--text-muted)" />
          <input
            ref={searchInputRef}
            type="text"
            placeholder="Cari catatan, tag, atau isi tulisan..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery ? (
            <button
              type="button"
              className="icon-btn"
              style={{ width: 24, height: 24 }}
              onClick={() => setSearchQuery('')}
              title="Bersihkan pencarian"
            >
              ×
            </button>
          ) : (
            <span className="kbd-hint">Ctrl K</span>
          )}
        </div>

        <div className="hud-actions">
          <button
            type="button"
            className="btn-glass"
            onClick={() => setMobileFilterOpen((v) => !v)}
            title="Filter Folder & Tag"
          >
            <SlidersHorizontal size={15} />
          </button>
          <button
            type="button"
            className="btn-glass"
            onClick={() => setAppearanceOpen(true)}
            title="Kustomisasi Tampilan BG, Node & Garis"
          >
            <Palette size={15} />
            <span>Tampilan</span>
          </button>
          <button
            type="button"
            className={`btn-glass ${aiChatOpen ? 'active' : ''}`}
            onClick={() => setAiChatOpen((v) => !v)}
            title="Buka AI Chat untuk ubah catatan & tampilan 3D"
          >
            <Bot size={15} />
            <span>AI Chat</span>
          </button>
          <button
            type="button"
            className="btn-glass active"
            onClick={() => setSettingsOpen(true)}
          >
            <FolderSync size={15} />
            <span>Vault Settings</span>
          </button>
        </div>
      </header>

      {/* Live Sync Toast */}
      {toast && (
        <div className="toast-banner">
          <RefreshCw size={14} />
          <span>{toast}</span>
        </div>
      )}

      {/* Left Filter Dock */}
      <aside className={`filter-dock glass-panel ${mobileFilterOpen ? 'mobile-open' : ''}`}>
        <div>
          <div className="dock-section-title">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Folder size={12} /> Folders ({graph.folders.length})
            </span>
            {selectedFolder && (
              <button
                type="button"
                onClick={() => setSelectedFolder(null)}
                style={{ background: 'none', border: 'none', color: 'var(--accent-cyan)', cursor: 'pointer', fontSize: 11 }}
              >
                Reset
              </button>
            )}
          </div>
          <div className="chip-list">
            {graph.folders.map((folder) => {
              const active = selectedFolder === folder;
              return (
                <button
                  key={folder}
                  type="button"
                  className={`chip ${active ? 'selected' : ''}`}
                  onClick={() => setSelectedFolder(active ? null : folder)}
                >
                  <span
                    className="folder-dot"
                    style={{ background: getFolderColor(folder, graph.folders) }}
                  />
                  {folder}
                </button>
              );
            })}
          </div>
        </div>

        {graph.tags.length > 0 && (
          <div>
            <div className="dock-section-title">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Tag size={12} /> Tags ({graph.tags.length})
              </span>
              {selectedTag && (
                <button
                  type="button"
                  onClick={() => setSelectedTag(null)}
                  style={{ background: 'none', border: 'none', color: 'var(--accent-cyan)', cursor: 'pointer', fontSize: 11 }}
                >
                  Reset
                </button>
              )}
            </div>
            <div className="chip-list">
              {graph.tags.slice(0, 18).map((tag) => {
                const active = selectedTag === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    className={`chip ${active ? 'selected' : ''}`}
                    onClick={() => setSelectedTag(active ? null : tag)}
                  >
                    <Hash size={11} />
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </aside>

      {/* Hover Preview Card */}
      {hoveredNode && (!selectedNode || hoveredNode.id !== selectedNode.id) && (
        <div className="hover-card glass-panel">
          <div className="hover-card-title">{hoveredNode.title}</div>
          <div className="hover-card-meta">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <span
                className="folder-dot"
                style={{ background: getFolderColor(hoveredNode.folder, graph.folders) }}
              />
              {hoveredNode.folder}
            </span>
            <span>• {hoveredNode.degree} koneksi</span>
            <span>• {hoveredNode.wordCount} kata</span>
          </div>
          {hoveredNode.snippet && <p className="hover-card-snippet">{hoveredNode.snippet}</p>}
          <div className="hover-card-cta">Klik node atau teks untuk membaca penuh →</div>
        </div>
      )}

      {/* Bottom Stats & Camera Controls */}
      <footer className="bottom-bar">
        <div className="stats-pill glass-panel">
          <span>
            <strong>{graph.stats.noteCount}</strong> Catatan
          </span>
          <span>
            <strong>{graph.stats.linkCount}</strong> Koneksi
          </span>
          <span>
            <strong>{graph.stats.tagCount}</strong> Tags
          </span>
        </div>

        <div className="controls-pill glass-panel">
          <button
            type="button"
            className={`icon-btn ${autoRotate ? 'active' : ''}`}
            onClick={() => setAutoRotate((v) => !v)}
            title="Auto-Rotate 3D"
          >
            <Compass size={17} />
          </button>
          <button
            type="button"
            className={`icon-btn ${showLabels ? 'active' : ''}`}
            onClick={() => setShowLabels((v) => !v)}
            title={showLabels ? 'Sembunyikan Teks Label' : 'Tampilkan Teks Label'}
          >
            {showLabels ? <Eye size={17} /> : <EyeOff size={17} />}
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => {
              setSelectedNodeId(null);
              setCameraCommand({ type: 'reset', ts: Date.now() });
            }}
            title="Reset Kamera"
          >
            <RotateCcw size={17} />
          </button>
        </div>
      </footer>

      {/* Beautified Markdown Reader Drawer */}
      <ReaderDrawer
        note={selectedNode}
        allNodes={graph.nodes}
        folders={graph.folders}
        onClose={() => setSelectedNodeId(null)}
        onSelectNode={handleSelectNode}
        onSelectTag={(tag) => setSelectedTag((prev) => (prev === tag ? null : tag))}
      />

      {/* Vault Connection Modal */}
      <VaultSettingsModal
        isOpen={settingsOpen}
        currentVaultPath={vaultPath}
        isDemo={isDemo}
        onClose={() => setSettingsOpen(false)}
        onVaultChanged={(newPath, demoFlag) => {
          setVaultPath(newPath);
          setIsDemo(demoFlag);
          setSelectedNodeId(null);
          showToast(demoFlag ? 'Beralih ke Demo Vault' : 'Vault Obsidian terhubung & dipantau!');
        }}
      />
      {/* Appearance Customizer Modal */}
      <AppearanceModal
        isOpen={appearanceOpen}
        appearance={appearance}
        onChange={handleAppearanceChange}
        onClose={() => setAppearanceOpen(false)}
      />

      {/* In-App AI Chat Drawer */}
      <AiChatDrawer
        isOpen={aiChatOpen}
        activeNoteId={selectedNodeId}
        onClose={() => setAiChatOpen(false)}
        onApplyUiActions={handleApplyUiActions}
      />
    </div>
  );
}
