const FILE_ICONS = {
  js: '🟨', jsx: '⚛️', ts: '🔷', tsx: '⚛️',
  py: '🐍', html: '🌐', css: '🎨', scss: '🎨',
  json: '📋', md: '📝', sh: '⚙️', bash: '⚙️',
  yaml: '📋', yml: '📋', txt: '📄', xml: '📋',
  rs: '🦀', go: '🐹', java: '☕', cpp: '⚙️', c: '⚙️',
};

function getFileIcon(filename) {
  const ext = filename.split('.').pop().toLowerCase();
  return FILE_ICONS[ext] || '📄';
}

function FileNode({ node, activeFile, dirty, depth, onOpen, onDelete }) {
  const isActive = node.path === activeFile;

  if (node.type === 'dir') {
    return (
      <div>
        <div style={{
          display: 'flex', alignItems: 'center', gap: '0.3rem',
          padding: `0.3rem 0.5rem 0.3rem ${0.5 + depth * 0.8}rem`,
          fontSize: '0.8rem', color: 'var(--text-3)',
          userSelect: 'none'
        }}>
          <span>📁</span>
          <span>{node.name}</span>
        </div>
        {node.children && node.children.map(child => (
          <FileNode
            key={child.path}
            node={child}
            activeFile={activeFile}
            dirty={dirty}
            depth={depth + 1}
            onOpen={onOpen}
            onDelete={onDelete}
          />
        ))}
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'flex', alignItems: 'center',
        padding: `0.3rem 0.5rem 0.3rem ${0.5 + depth * 0.8}rem`,
        background: isActive ? 'var(--accent-dim)' : 'transparent',
        borderLeft: isActive ? '2px solid var(--accent)' : '2px solid transparent',
        cursor: 'pointer',
        fontSize: '0.82rem',
        color: isActive ? 'var(--text-1)' : 'var(--text-2)',
        transition: 'background 0.1s',
        gap: '0.3rem',
        userSelect: 'none'
      }}
      onClick={() => onOpen(node.path)}
      onMouseEnter={e => { if (!isActive) e.currentTarget.style.background = 'var(--bg-3)'; }}
      onMouseLeave={e => { if (!isActive) e.currentTarget.style.background = 'transparent'; }}
    >
      <span>{getFileIcon(node.name)}</span>
      <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {node.name}
      </span>
      {dirty[node.path] && (
        <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--accent)', flexShrink: 0 }} />
      )}
      <button
        className="btn btn-ghost btn-icon"
        style={{ padding: '1px 4px', fontSize: '0.7rem', opacity: 0, transition: 'opacity 0.1s', color: 'var(--red)' }}
        onClick={e => { e.stopPropagation(); onDelete(node.path); }}
        onMouseEnter={e => e.currentTarget.style.opacity = '1'}
        onFocus={e => e.currentTarget.style.opacity = '1'}
        title="Delete file"
      >
        ✕
      </button>
    </div>
  );
}

export default function FileTree({ nodes, activeFile, dirty, onOpen, onDelete }) {
  if (!nodes || nodes.length === 0) {
    return (
      <div style={{ padding: '1rem', fontSize: '0.8rem', color: 'var(--text-3)', textAlign: 'center' }}>
        No files yet
      </div>
    );
  }

  return (
    <div>
      {nodes.map(node => (
        <FileNode
          key={node.path}
          node={node}
          activeFile={activeFile}
          dirty={dirty}
          depth={0}
          onOpen={onOpen}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}
