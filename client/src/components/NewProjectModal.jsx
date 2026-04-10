import { useState, useEffect } from 'react';

const API = '/api';

const TEMPLATE_LIST = [
  { id: 'blank', name: 'Blank', icon: '📄', description: 'Start from scratch' },
  { id: 'nodejs', name: 'Node.js', icon: '🟢', description: 'Node.js web server with Express' },
  { id: 'python', name: 'Python', icon: '🐍', description: 'Python script' },
  { id: 'html', name: 'HTML/CSS/JS', icon: '🌐', description: 'Front-end web app' },
  { id: 'react', name: 'React', icon: '⚛️', description: 'React application' },
];

export default function NewProjectModal({ onClose, onCreated }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [template, setTemplate] = useState('blank');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleCreate(e) {
    e.preventDefault();
    if (!name.trim()) { setError('Project name is required'); return; }
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API}/projects`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), description: description.trim(), template })
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || 'Failed to create project');
      }
      const project = await res.json();
      // Fetch full project with files
      const full = await fetch(`${API}/projects/${project.id}`);
      onCreated(await full.json());
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-title">New Project</div>
        <form onSubmit={handleCreate}>
          <div style={{ marginBottom: '1rem' }}>
            <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-2)', marginBottom: '0.4rem' }}>
              Project Name *
            </label>
            <input
              className="input"
              placeholder="my-awesome-app"
              value={name}
              onChange={e => setName(e.target.value)}
              autoFocus
            />
          </div>

          <div style={{ marginBottom: '1rem' }}>
            <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-2)', marginBottom: '0.4rem' }}>
              Description
            </label>
            <input
              className="input"
              placeholder="Optional description…"
              value={description}
              onChange={e => setDescription(e.target.value)}
            />
          </div>

          <div style={{ marginBottom: '1.5rem' }}>
            <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-2)', marginBottom: '0.6rem' }}>
              Template
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem' }}>
              {TEMPLATE_LIST.map(t => (
                <div
                  key={t.id}
                  onClick={() => setTemplate(t.id)}
                  style={{
                    background: template === t.id ? 'var(--accent-dim)' : 'var(--bg-3)',
                    border: `1px solid ${template === t.id ? 'var(--accent)' : 'var(--border)'}`,
                    borderRadius: 'var(--radius)',
                    padding: '0.75rem',
                    cursor: 'pointer',
                    transition: 'all 0.15s',
                    textAlign: 'center'
                  }}
                >
                  <div style={{ fontSize: '1.5rem', marginBottom: '0.3rem' }}>{t.icon}</div>
                  <div style={{ fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.2rem' }}>{t.name}</div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-3)', lineHeight: 1.3 }}>{t.description}</div>
                </div>
              ))}
            </div>
          </div>

          {error && (
            <div style={{ color: 'var(--red)', fontSize: '0.85rem', marginBottom: '1rem' }}>
              {error}
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Creating…' : '🚀 Create Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
