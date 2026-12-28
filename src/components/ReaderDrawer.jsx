import React, { useMemo } from 'react';
import { marked } from 'marked';
import { X, Folder, Clock, FileText, ArrowUpRight, ArrowDownLeft, Hash } from 'lucide-react';
import { getFolderColor } from './Graph3D.jsx';

marked.setOptions({
  breaks: true,
  gfm: true,
});

function renderObsidianMarkdown(markdown, nodeByLookup) {
  // Transform Obsidian callouts > [!TYPE]
  const withCallouts = markdown.replace(
    /^>\s*\[!([A-Za-z]+)\][^\n]*\n((?:>[^\n]*\n?)*)/gm,
    (_match, type, body) => {
      const cleanBody = body.replace(/^>\s?/gm, '').trim();
      return `<div class="callout"><div class="callout-title">${type}</div>\n\n${cleanBody}\n\n</div>\n`;
    }
  );

  // Transform [[wikilinks]] into interactive anchors before marked parses
  const withWikiLinks = withCallouts.replace(/(?<!!)\[\[([^\]\n]+)\]\]/g, (_match, inner) => {
    const [targetPart, aliasPart] = inner.split('|');
    const [notePath] = targetPart.split('#');
    const cleanTarget = notePath.trim().replace(/\\/g, '/').replace(/\.md$/i, '');
    const display = (aliasPart || notePath).trim();
    const resolvedId =
      nodeByLookup.get(cleanTarget.toLowerCase()) ||
      nodeByLookup.get(cleanTarget.split('/').pop().toLowerCase());

    if (resolvedId) {
      return `<a href="#wiki" class="wiki-link" data-node-id="${encodeURIComponent(
        resolvedId
      )}">${display}</a>`;
    }
    return `<span class="wiki-link unresolved" title="Catatan belum ada di vault">${display}</span>`;
  });

  return marked.parse(withWikiLinks);
}

export default function ReaderDrawer({ note, allNodes, folders, onClose, onSelectNode, onSelectTag }) {
  const nodeMap = useMemo(() => {
    const m = new Map();
    for (const n of allNodes) m.set(n.id, n);
    return m;
  }, [allNodes]);

  const nodeByLookup = useMemo(() => {
    const m = new Map();
    for (const n of allNodes) {
      m.set(n.id.toLowerCase(), n.id);
      if (!m.has(n.fileName.toLowerCase())) m.set(n.fileName.toLowerCase(), n.id);
      if (!m.has(n.title.toLowerCase())) m.set(n.title.toLowerCase(), n.id);
    }
    return m;
  }, [allNodes]);

  const html = useMemo(() => {
    if (!note) return '';
    return renderObsidianMarkdown(note.content || '', nodeByLookup);
  }, [note, nodeByLookup]);

  if (!note) return null;

  const folderColor = getFolderColor(note.folder, folders);

  const handleContentClick = (e) => {
    const link = e.target.closest('a.wiki-link');
    if (link) {
      e.preventDefault();
      const targetId = decodeURIComponent(link.getAttribute('data-node-id') || '');
      if (targetId) onSelectNode(targetId);
    }
  };

  return (
    <aside className="reader-drawer glass-panel" aria-label="Note Reader">
      <div className="reader-header">
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="reader-breadcrumb">
            <span className="folder-dot" style={{ background: folderColor }} />
            <Folder size={13} />
            <span>{note.folder}</span>
          </div>
          <h2 className="reader-title">{note.title}</h2>
          <div className="reader-meta-row">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <FileText size={13} /> {note.wordCount} kata
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Clock size={13} /> ~{note.readingTimeMin} mnt baca
            </span>
            <span>
              Diubah {new Date(note.modifiedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
            </span>
          </div>

          {note.tags.length > 0 && (
            <div className="chip-list" style={{ marginTop: 10 }}>
              {note.tags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className="chip"
                  onClick={() => onSelectTag(tag)}
                  title={`Filter tag #${tag}`}
                >
                  <Hash size={11} />
                  {tag}
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          className="icon-btn"
          onClick={onClose}
          title="Tutup panel baca (Esc)"
          aria-label="Tutup"
        >
          <X size={18} />
        </button>
      </div>

      <div className="reader-body">
        <article
          className="markdown-body"
          onClick={handleContentClick}
          dangerouslySetInnerHTML={{ __html: html }}
        />

        {(note.outlinks.length > 0 || note.backlinks.length > 0) && (
          <div className="reader-connections">
            {note.outlinks.length > 0 && (
              <div>
                <div className="dock-section-title">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <ArrowUpRight size={13} /> Outgoing Links ({note.outlinks.length})
                  </span>
                </div>
                <div className="chip-list">
                  {note.outlinks.map((id) => {
                    const target = nodeMap.get(id);
                    if (!target) return null;
                    return (
                      <button
                        key={id}
                        type="button"
                        className="chip"
                        onClick={() => onSelectNode(id)}
                      >
                        {target.title}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {note.backlinks.length > 0 && (
              <div>
                <div className="dock-section-title">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <ArrowDownLeft size={13} /> Backlinks ({note.backlinks.length})
                  </span>
                </div>
                <div className="chip-list">
                  {note.backlinks.map((id) => {
                    const source = nodeMap.get(id);
                    if (!source) return null;
                    return (
                      <button
                        key={id}
                        type="button"
                        className="chip"
                        onClick={() => onSelectNode(id)}
                      >
                        {source.title}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
