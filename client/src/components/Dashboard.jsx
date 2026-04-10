import { useState, useEffect } from 'react';
import NewProjectModal from './NewProjectModal.jsx';

const API = '/api';

function timeAgo(date) {
  const diff = Date.now() - new Date(date).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

const LANG_COLORS = {
  javascript: '#f59e0b',
  python: '#3b82f6',
  html: '#10b981',
};

const TEMPLATE_ICONS = {
  blank: '📄', nodejs: '🟢', python: '🐍', html: '🌐', react: '⚛️'
};

export default function Dashboard({ onOpenProject }) {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [search, setSearch] = useState('');
  const [deleting, setDeleting] = useState(null);

  async function loadProjects() {
    setLoading(true);
    try {
      const res = await fetch(`${API}/projects`);
      const data = await res.json();
      setProjects(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadProjects(); }, []);

  async function handleDelete(e, id) {
    e.stopPropagation();
    if (!confirm('Delete this project?')) return;
    setDeleting(id);
    try {
      await fetch(`${API}/projects/${id}`, { method: 'DELETE' });
      setProjects(p => p.filter(x => x.id !== id));
    } finally {
      setDeleting(null);
    }
  }

  async function handleOpen(project) {
    const res = await fetch(`${API}/projects/${project.id}`);
    const data = await res.json();
    onOpenProject(data);
  }

  const filtered = projects.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    (p.description || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* ── Header ── */}
      <header style={{
        display: 'flex', alignItems: 'center', gap: '1rem',
        padding: '0.9rem 1.5rem',
        background: 'var(--bg-1)',
        borderBottom: '1px solid var(--border)',
        flexShrink: 0
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '1.5rem' }}>🚀</span>
          <span style={{ fontWeight: 700, fontSize: '1.2rem', letterSpacing: '-0.5px' }}>
            Rusiq
          </span>
          <span style={{
            fontSize: '0.7rem', background: 'var(--accent-dim)', color: 'var(--accent)',
            padding: '1px 6px', borderRadius: '99px', fontWeight: 600, marginLeft: '2px'
          }}>BETA</span>
        </div>
        <div style={{ flex: 1 }} />
        <button className="btn btn-primary" onClick={() => setShowNew(true)}>
          + New Project
        </button>
      </header>

      {/* ── Body ── */}
      <div style={{ flex: 1, overflow: 'auto', padding: '2rem' }}>
        {/* Hero */}
        <div style={{ marginBottom: '2rem' }}>
          <h1 style={{ fontSize: '1.8rem', fontWeight: 700, marginBottom: '0.5rem' }}>
            Your Projects
          </h1>
          <p style={{ color: 'var(--text-2)', fontSize: '0.95rem' }}>
            Build, run, and ship code — all in your browser.
          </p>
        </div>

        {/* Search */}
        <div style={{ marginBottom: '1.5rem', maxWidth: 400 }}>
          <input
            className="input"
            placeholder="🔍  Search projects…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        {/* Project Grid */}
        {loading ? (
          <div style={{ color: 'var(--text-3)', padding: '2rem 0' }}>Loading…</div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '4rem 0', color: 'var(--text-3)' }}>
            {projects.length === 0 ? (
              <>
                <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>🚀</div>
                <div style={{ fontSize: '1.1rem', marginBottom: '0.5rem', color: 'var(--text-2)' }}>
                  No projects yet
                </div>
                <div style={{ marginBottom: '1.5rem' }}>Create your first project to get started</div>
                <button className="btn btn-primary" onClick={() => setShowNew(true)}>
                  + New Project
                </button>
              </>
            ) : (
              <div>No projects match your search</div>
            )}
          </div>
        ) : (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
            gap: '1rem'
          }}>
            {filtered.map(project => (
              <div
                key={project.id}
                onClick={() => handleOpen(project)}
                style={{
                  background: 'var(--bg-2)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-lg)',
                  padding: '1.25rem',
                  cursor: 'pointer',
                  transition: 'border-color 0.15s, background 0.15s',
                  position: 'relative'
                }}
                onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--accent)'}
                onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border)'}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem', marginBottom: '0.75rem' }}>
                  <span style={{ fontSize: '2rem', lineHeight: 1 }}>
                    {TEMPLATE_ICONS[project.template] || '📄'}
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, marginBottom: '0.2rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {project.name}
                    </div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {project.description || 'No description'}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{
                    width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
                    background: LANG_COLORS[project.language] || 'var(--text-3)'
                  }} />
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-2)', textTransform: 'capitalize' }}>
                    {project.language}
                  </span>
                  <span style={{ flex: 1 }} />
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-3)' }}>
                    {timeAgo(project.updatedAt)}
                  </span>
                  <button
                    className="btn btn-ghost btn-sm"
                    style={{ color: 'var(--red)', padding: '2px 6px' }}
                    onClick={e => handleDelete(e, project.id)}
                    disabled={deleting === project.id}
                    title="Delete project"
                  >
                    🗑
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showNew && (
        <NewProjectModal
          onClose={() => setShowNew(false)}
          onCreated={project => { setShowNew(false); onOpenProject({ ...project, files: [] }); loadProjects(); }}
        />
      )}
    </div>
  );
}
