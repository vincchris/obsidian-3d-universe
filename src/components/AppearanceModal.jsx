import React from 'react';
import { X, Palette, RotateCcw, Sparkles } from 'lucide-react';
import { DEFAULT_APPEARANCE } from './Graph3D.jsx';

const PRESETS = [
  {
    id: 'cosmic',
    name: 'Cosmic Deep',
    values: {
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
  },
  {
    id: 'obsidian',
    name: 'Pure Obsidian',
    values: {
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
  },
  {
    id: 'aurora',
    name: 'Emerald Aurora',
    values: {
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
  },
  {
    id: 'nebula',
    name: 'Crimson Nebula',
    values: {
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
  },
];

export default function AppearanceModal({ isOpen, appearance, onChange, onClose }) {
  if (!isOpen) return null;

  const update = (patch) => {
    onChange({ ...appearance, ...patch, preset: 'custom' });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card glass-panel"
        style={{ width: 460, maxHeight: '88vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="brand-icon" style={{ width: 34, height: 34 }}>
              <Palette size={18} />
            </div>
            <div>
              <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 17, fontWeight: 700 }}>
                Kustomisasi Tampilan 3D
              </h3>
              <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Ubah background, warna node, cahaya glow, garis & ukuran teks
              </p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Theme Presets */}
          <div>
            <div className="dock-section-title">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Sparkles size={12} /> Tema Cepat
              </span>
            </div>
            <div className="chip-list">
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`chip ${appearance.preset === p.id ? 'selected' : ''}`}
                  onClick={() => onChange(p.values)}
                >
                  <span
                    className="folder-dot"
                    style={{ background: p.values.bgColor, border: '1px solid rgba(255,255,255,0.4)' }}
                  />
                  {p.name}
                </button>
              ))}
            </div>
          </div>

          {/* Background & Stars */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>
                Warna Background
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  type="color"
                  value={appearance.bgColor}
                  onChange={(e) => update({ bgColor: e.target.value })}
                  style={{ width: 38, height: 32, border: 'none', background: 'none', cursor: 'pointer' }}
                />
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{appearance.bgColor}</span>
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>
                Efek Bintang 3D
              </label>
              <button
                type="button"
                className={`chip ${appearance.showStars ? 'selected' : ''}`}
                onClick={() => update({ showStars: !appearance.showStars })}
              >
                {appearance.showStars ? 'Aktif (Starfield)' : 'Nonaktif'}
              </button>
            </div>
          </div>

          {/* Node Color Mode */}
          <div>
            <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>
              Mode Warna Node
            </label>
            <div className="chip-list">
              {[
                { id: 'folder', label: 'Berdasarkan Folder' },
                { id: 'degree', label: 'Berdasarkan Jumlah Koneksi' },
                { id: 'custom', label: 'Satu Warna Kustom' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`chip ${appearance.nodeColorMode === m.id ? 'selected' : ''}`}
                  onClick={() => update({ nodeColorMode: m.id })}
                >
                  {m.label}
                </button>
              ))}
            </div>
            {appearance.nodeColorMode === 'custom' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
                <input
                  type="color"
                  value={appearance.customNodeColor}
                  onChange={(e) => update({ customNodeColor: e.target.value })}
                  style={{ width: 36, height: 30, border: 'none', background: 'none', cursor: 'pointer' }}
                />
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                  Warna Node: {appearance.customNodeColor}
                </span>
              </div>
            )}
          </div>

          {/* Sliders */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
              <span style={{ color: 'var(--text-secondary)' }}>Ukuran Node</span>
              <span>{appearance.nodeSizeScale.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="2.0"
              step="0.05"
              value={appearance.nodeSizeScale}
              onChange={(e) => update({ nodeSizeScale: parseFloat(e.target.value) })}
              style={{ width: '100%', accentColor: 'var(--accent-violet)' }}
            />
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
              <span style={{ color: 'var(--text-secondary)' }}>Intensitas Cahaya (Glow)</span>
              <span>{Math.round(appearance.nodeGlow * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={appearance.nodeGlow}
              onChange={(e) => update({ nodeGlow: parseFloat(e.target.value) })}
              style={{ width: '100%', accentColor: 'var(--accent-violet)' }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 6 }}>
                Warna Garis Koneksi
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  type="color"
                  value={appearance.edgeColor}
                  onChange={(e) => update({ edgeColor: e.target.value })}
                  style={{ width: 38, height: 32, border: 'none', background: 'none', cursor: 'pointer' }}
                />
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{appearance.edgeColor}</span>
              </div>
            </div>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                <span style={{ color: 'var(--text-secondary)' }}>Transparansi Garis</span>
                <span>{Math.round(appearance.edgeOpacity * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.05"
                max="0.95"
                step="0.05"
                value={appearance.edgeOpacity}
                onChange={(e) => update({ edgeOpacity: parseFloat(e.target.value) })}
                style={{ width: '100%', accentColor: 'var(--accent-cyan)' }}
              />
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
              <span style={{ color: 'var(--text-secondary)' }}>Ukuran Teks Label</span>
              <span>{appearance.labelSize}px</span>
            </div>
            <input
              type="range"
              min="9"
              max="16"
              step="0.5"
              value={appearance.labelSize}
              onChange={(e) => update({ labelSize: parseFloat(e.target.value) })}
              style={{ width: '100%', accentColor: 'var(--accent-cyan)' }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6 }}>
            <button
              type="button"
              className="btn-glass"
              onClick={() => onChange(DEFAULT_APPEARANCE)}
            >
              <RotateCcw size={14} /> Reset Default
            </button>
            <button type="button" className="btn-primary" onClick={onClose}>
              Selesai
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
