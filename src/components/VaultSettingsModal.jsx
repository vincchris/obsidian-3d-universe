import React, { useState, useEffect } from 'react';
import { X, FolderSync, RotateCcw, CheckCircle2, AlertCircle } from 'lucide-react';

export default function VaultSettingsModal({ isOpen, currentVaultPath, isDemo, onClose, onVaultChanged }) {
  const [vaultInput, setVaultInput] = useState(currentVaultPath || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setVaultInput(currentVaultPath || '');
      setError('');
    }
  }, [isOpen, currentVaultPath]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/config/vault', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vaultPath: vaultInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal menghubungkan vault.');
      } else {
        onVaultChanged(data.vaultPath, data.isDemo);
        onClose();
      }
    } catch {
      setError('Server tidak merespons. Pastikan backend sedang berjalan.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetDemo = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/config/reset-demo', { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        onVaultChanged(data.vaultPath, true);
        onClose();
      }
    } catch {
      setError('Gagal kembali ke Demo Vault.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card glass-panel" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="brand-icon" style={{ width: 34, height: 34 }}>
              <FolderSync size={18} />
            </div>
            <div>
              <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 17, fontWeight: 700 }}>
                Hubungkan Obsidian Vault
              </h3>
              <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Sinkronisasi otomatis real-time saat file .md ditambah atau diubah
              </p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <label
            htmlFor="vault-path-input"
            style={{ display: 'block', fontSize: 12.5, fontWeight: 600, marginBottom: 7, color: '#cbd5e1' }}
          >
            Path Folder Obsidian Vault Anda
          </label>
          <input
            id="vault-path-input"
            className="input-field"
            type="text"
            placeholder="Contoh: C:\Users\Lenovo\Documents\ObsidianVault"
            value={vaultInput}
            onChange={(e) => setVaultInput(e.target.value)}
            required
          />

          <div
            style={{
              marginTop: 10,
              padding: '10px 12px',
              borderRadius: 10,
              background: 'rgba(139, 92, 246, 0.08)',
              border: '1px solid rgba(139, 92, 246, 0.22)',
              fontSize: 12,
              lineHeight: 1.5,
              color: '#cbd5e1',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, color: '#ddd6fe', marginBottom: 3 }}>
              <CheckCircle2 size={14} /> Status Saat Ini: {isDemo ? 'Demo Vault Bawaan' : 'Vault Pribadi Terhubung'}
            </div>
            Setiap kali Anda membuat, mengedit, atau menghapus catatan di Obsidian, graph 3D akan langsung memperbarui node dan link secara otomatis.
          </div>

          {error && (
            <div
              style={{
                marginTop: 10,
                padding: '9px 12px',
                borderRadius: 10,
                background: 'rgba(244, 63, 94, 0.14)',
                border: '1px solid rgba(244, 63, 94, 0.4)',
                color: '#fecdd3',
                fontSize: 12.5,
                display: 'flex',
                alignItems: 'center',
                gap: 7,
              }}
            >
              <AlertCircle size={15} />
              <span>{error}</span>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 18, gap: 10 }}>
            {!isDemo ? (
              <button type="button" className="btn-glass" onClick={handleResetDemo} disabled={loading}>
                <RotateCcw size={14} /> Gunakan Demo Vault
              </button>
            ) : (
              <span />
            )}
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn-glass" onClick={onClose} disabled={loading}>
                Batal
              </button>
              <button type="submit" className="btn-primary" disabled={loading}>
                {loading ? 'Menghubungkan...' : 'Hubungkan & Pantau'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
