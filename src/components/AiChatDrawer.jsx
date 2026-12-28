import React, { useState, useRef, useEffect } from 'react';
import { marked } from 'marked';
import { X, Send, Bot, Settings2, Sparkles, Wrench, Trash2 } from 'lucide-react';

const AI_CONFIG_KEY = 'obsidian-3d-ai-config-v1';

const DEFAULT_LLM_CONFIG = {
  provider: 'local', // 'local' | 'gemini' | 'openai' | 'groq' | 'openrouter' | 'ollama'
  apiKey: '',
  model: 'gemini-2.5-flash',
  baseUrl: 'http://127.0.0.1:11434',
};

const QUICK_PROMPTS = [
  'Ganti tema ke Emerald Aurora',
  'List catatan',
  'Buat catatan Ide Baru isi: Catatan dari AI Chat',
  'Matikan bintang',
];

export default function AiChatDrawer({
  isOpen,
  activeNoteId,
  onClose,
  onApplyUiActions,
}) {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content:
        'Halo! Saya **AI Assistant Obsidian 3D**. Anda bisa menyuruh saya membuat/mengubah/menghapus catatan Obsidian atau mengganti tampilan 3D (tema, background, node) langsung dari sini.',
      toolCalls: [],
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [showConfig, setShowConfig] = useState(false);
  const [llmConfig, setLlmConfig] = useState(() => {
    try {
      const saved = localStorage.getItem(AI_CONFIG_KEY);
      return saved ? { ...DEFAULT_LLM_CONFIG, ...JSON.parse(saved) } : DEFAULT_LLM_CONFIG;
    } catch {
      return DEFAULT_LLM_CONFIG;
    }
  });

  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen]);

  if (!isOpen) return null;

  const updateConfig = (patch) => {
    const next = { ...llmConfig, ...patch };
    setLlmConfig(next);
    try {
      localStorage.setItem(AI_CONFIG_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  };

  const sendMessage = async (textOverride) => {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;

    const nextMessages = [...messages, { role: 'user', content: text }];
    setMessages(nextMessages);
    if (!textOverride) setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
          llmConfig,
          activeNoteId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', content: `⚠️ Error: ${data.error || 'Gagal memproses AI chat.'}`, toolCalls: [] },
        ]);
      } else {
        if (Array.isArray(data.uiActions) && data.uiActions.length > 0) {
          onApplyUiActions?.(data.uiActions);
        }
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: data.reply || 'Selesai.',
            toolCalls: data.toolCalls || [],
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: '⚠️ Gagal terhubung ke server AI backend.', toolCalls: [] },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <aside className="ai-chat-drawer glass-panel" aria-label="AI Chat Assistant">
      <div className="reader-header" style={{ padding: '14px 18px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className="brand-icon" style={{ width: 32, height: 32 }}>
            <Bot size={17} />
          </div>
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 15 }}>
              AI Obsidian Chat
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
              {llmConfig.provider === 'local'
                ? 'Mode Lokal (MCP Tools Aktif)'
                : `${llmConfig.provider.toUpperCase()} • ${llmConfig.model}`}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <button
            type="button"
            className={`icon-btn ${showConfig ? 'active' : ''}`}
            onClick={() => setShowConfig((v) => !v)}
            title="Pengaturan Provider AI & API Key"
          >
            <Settings2 size={16} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() =>
              setMessages([
                {
                  role: 'assistant',
                  content: 'Chat dibersihkan. Silakan beri perintah untuk Obsidian atau tampilan 3D!',
                  toolCalls: [],
                },
              ])
            }
            title="Bersihkan Chat"
          >
            <Trash2 size={15} />
          </button>
          <button type="button" className="icon-btn" onClick={onClose} title="Tutup AI Chat">
            <X size={17} />
          </button>
        </div>
      </div>

      {showConfig && (
        <div className="ai-config-panel">
          <div style={{ fontSize: 11.5, fontWeight: 600, color: '#cbd5e1', marginBottom: 8 }}>
            Konfigurasi Model AI (Opsional — Mode Lokal selalu aktif tanpa key)
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
            <select
              className="input-field"
              style={{ padding: '7px 10px', fontSize: 12 }}
              value={llmConfig.provider}
              onChange={(e) => {
                const p = e.target.value;
                const defaultModel =
                  p === 'gemini'
                    ? 'gemini-2.5-flash'
                    : p === 'openai'
                    ? 'gpt-4o-mini'
                    : p === 'groq'
                    ? 'llama-3.3-70b-versatile'
                    : p === 'ollama'
                    ? 'llama3.2'
                    : llmConfig.model;
                updateConfig({ provider: p, model: defaultModel });
              }}
            >
              <option value="local">Mode Lokal (Tanpa Key)</option>
              <option value="gemini">Google Gemini</option>
              <option value="openai">OpenAI</option>
              <option value="groq">Groq</option>
              <option value="openrouter">OpenRouter</option>
              <option value="ollama">Ollama (Local)</option>
            </select>

            <input
              className="input-field"
              style={{ padding: '7px 10px', fontSize: 12 }}
              type="text"
              placeholder="Model (e.g. gemini-2.5-flash)"
              value={llmConfig.model}
              onChange={(e) => updateConfig({ model: e.target.value })}
              disabled={llmConfig.provider === 'local'}
            />
          </div>

          {llmConfig.provider !== 'local' && llmConfig.provider !== 'ollama' && (
            <input
              className="input-field"
              style={{ padding: '7px 10px', fontSize: 12 }}
              type="password"
              placeholder="Masukkan API Key Anda (disimpan di browser lokal)"
              value={llmConfig.apiKey}
              onChange={(e) => updateConfig({ apiKey: e.target.value })}
            />
          )}

          {llmConfig.provider === 'ollama' && (
            <input
              className="input-field"
              style={{ padding: '7px 10px', fontSize: 12 }}
              type="text"
              placeholder="Ollama URL (http://127.0.0.1:11434)"
              value={llmConfig.baseUrl}
              onChange={(e) => updateConfig({ baseUrl: e.target.value })}
            />
          )}
        </div>
      )}

      <div className="ai-chat-messages">
        {messages.map((msg, idx) => (
          <div key={idx} className={`ai-msg ${msg.role === 'user' ? 'user' : 'assistant'}`}>
            {msg.toolCalls && msg.toolCalls.length > 0 && (
              <div className="ai-tool-badges">
                {msg.toolCalls.map((tc, tIdx) => (
                  <span key={tIdx} className="ai-tool-badge">
                    <Wrench size={10} /> {tc.name}
                  </span>
                ))}
              </div>
            )}
            <div
              className="markdown-body ai-msg-content"
              dangerouslySetInnerHTML={{ __html: marked.parse(msg.content || '') }}
            />
          </div>
        ))}
        {loading && (
          <div className="ai-msg assistant">
            <span style={{ fontSize: 12.5, color: 'var(--accent-cyan)' }}>
              Sedang memproses & menjalankan tool...
            </span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div className="ai-quick-prompts">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            type="button"
            className="chip"
            style={{ fontSize: 11 }}
            onClick={() => sendMessage(q)}
          >
            <Sparkles size={10} /> {q}
          </button>
        ))}
      </div>

      <form
        className="ai-chat-input-row"
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
      >
        <input
          type="text"
          className="input-field"
          style={{ padding: '9px 12px', fontSize: 13 }}
          placeholder="Suruh AI ubah catatan atau ganti tampilan 3D..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading}
        />
        <button
          type="submit"
          className="btn-primary"
          style={{ padding: '9px 13px' }}
          disabled={loading || !input.trim()}
          title="Kirim"
        >
          <Send size={15} />
        </button>
      </form>
    </aside>
  );
}
