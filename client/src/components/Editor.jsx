import { useState, useEffect, useRef, useCallback } from 'react';
import MonacoEditor from '@monaco-editor/react';
import FileTree from './FileTree.jsx';
import Terminal from './Terminal.jsx';

const API = '/api';

function getLanguage(filename) {
  const ext = filename.split('.').pop().toLowerCase();
  const map = {
    js: 'javascript', jsx: 'javascript', mjs: 'javascript',
    ts: 'typescript', tsx: 'typescript',
    py: 'python',
    html: 'html', htm: 'html',
    css: 'css', scss: 'scss', less: 'less',
    json: 'json', md: 'markdown',
    sh: 'shell', bash: 'shell',
    yaml: 'yaml', yml: 'yaml',
    xml: 'xml', svg: 'xml',
    rs: 'rust', go: 'go', java: 'java', cpp: 'cpp', c: 'c',
  };
  return map[ext] || 'plaintext';
}

export default function Editor({ project, onBack }) {
  const [files, setFiles] = useState(project.files || []);
  const [activeFile, setActiveFile] = useState(null);
  const [fileContents, setFileContents] = useState({}); // path -> content
  const [dirty, setDirty] = useState({}); // path -> bool
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [terminalOutput, setTerminalOutput] = useState([]);
  const [panelHeight, setPanelHeight] = useState(220);
  const [showTerminal, setShowTerminal] = useState(true);
  const [newFileName, setNewFileName] = useState('');
  const [showNewFile, setShowNewFile] = useState(false);
  const wsRef = useRef(null);
  const saveTimeoutRef = useRef(null);

  // Open first file on mount (only once)
  const mountedRef = useRef(false);
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      const firstFile = findFirstFile(files);
      if (firstFile) openFile(firstFile);
    }
  }, [openFile]);

  function findFirstFile(nodes) {
    for (const node of nodes) {
      if (node.type === 'file') return node.path;
      if (node.children) {
        const found = findFirstFile(node.children);
        if (found) return found;
      }
    }
    return null;
  }

  const openFile = useCallback(async (filepath) => {
    if (fileContents[filepath] !== undefined) {
      setActiveFile(filepath);
      return;
    }
    try {
      const res = await fetch(`${API}/projects/${project.id}/files?filepath=${encodeURIComponent(filepath)}`);
      const data = await res.json();
      setFileContents(prev => ({ ...prev, [filepath]: data.content }));
      setActiveFile(filepath);
    } catch (e) {
      console.error('Failed to open file', e);
    }
  }, [fileContents, project.id]);

  async function saveFile(filepath, content) {
    setSaving(true);
    try {
      await fetch(`${API}/projects/${project.id}/files`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filepath, content })
      });
      setDirty(prev => ({ ...prev, [filepath]: false }));
    } catch (e) {
      console.error('Save failed', e);
    } finally {
      setSaving(false);
    }
  }

  function handleEditorChange(value) {
    if (!activeFile) return;
    setFileContents(prev => ({ ...prev, [activeFile]: value }));
    setDirty(prev => ({ ...prev, [activeFile]: true }));

    // Auto-save after 1 second of inactivity
    clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => {
      saveFile(activeFile, value);
    }, 1000);
  }

  const handleSave = useCallback(async () => {
    if (!activeFile) return;
    clearTimeout(saveTimeoutRef.current);
    await saveFile(activeFile, fileContents[activeFile]);
  }, [activeFile, fileContents]);

  async function handleRun() {
    if (running) {
      // Stop
      if (wsRef.current) {
        wsRef.current.send(JSON.stringify({ type: 'stop' }));
      }
      setRunning(false);
      return;
    }

    // Save current file first
    if (activeFile && dirty[activeFile]) {
      await saveFile(activeFile, fileContents[activeFile]);
    }

    setShowTerminal(true);
    setTerminalOutput([]);
    setRunning(true);

    const wsUrl = `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/ws`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'run', projectId: project.id, filename: activeFile }));
    };

    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      setTerminalOutput(prev => [...prev, msg]);
      if (msg.type === 'exit' || msg.type === 'error') {
        setRunning(false);
        ws.close();
      }
    };

    ws.onerror = () => {
      setTerminalOutput(prev => [...prev, { type: 'error', data: 'WebSocket error' }]);
      setRunning(false);
    };

    ws.onclose = () => {
      setRunning(false);
    };
  }

  async function handleCreateFile() {
    const name = newFileName.trim();
    if (!name) return;
    try {
      const res = await fetch(`${API}/projects/${project.id}/files`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filepath: name })
      });
      if (!res.ok) { const d = await res.json(); alert(d.error); return; }

      // Refresh file tree
      const projRes = await fetch(`${API}/projects/${project.id}`);
      const proj = await projRes.json();
      setFiles(proj.files);
      setNewFileName('');
      setShowNewFile(false);
      openFile(name);
    } catch (e) {
      alert('Failed to create file');
    }
  }

  async function handleDeleteFile(filepath) {
    if (!confirm(`Delete ${filepath}?`)) return;
    try {
      await fetch(`${API}/projects/${project.id}/files?filepath=${encodeURIComponent(filepath)}`, { method: 'DELETE' });
      setFileContents(prev => { const n = { ...prev }; delete n[filepath]; return n; });
      setDirty(prev => { const n = { ...prev }; delete n[filepath]; return n; });
      if (activeFile === filepath) {
        const projRes = await fetch(`${API}/projects/${project.id}`);
        const proj = await projRes.json();
        setFiles(proj.files);
        const first = findFirstFile(proj.files);
        if (first) openFile(first);
        else setActiveFile(null);
      } else {
        const projRes = await fetch(`${API}/projects/${project.id}`);
        const proj = await projRes.json();
        setFiles(proj.files);
      }
    } catch (e) {
      alert('Failed to delete file');
    }
  }

  // Keyboard shortcut Ctrl+S / Cmd+S
  useEffect(() => {
    const handler = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        handleSave();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [handleSave]);

  const isHTML = activeFile && (activeFile.endsWith('.html') || activeFile.endsWith('.htm'));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* ── Top Bar ── */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: '0.5rem',
        padding: '0.5rem 0.75rem',
        background: 'var(--bg-1)',
        borderBottom: '1px solid var(--border)',
        flexShrink: 0
      }}>
        <button className="btn btn-ghost btn-sm" onClick={onBack} title="Back to dashboard">
          ← Dashboard
        </button>
        <span style={{ width: 1, height: 20, background: 'var(--border)' }} />
        <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{project.name}</span>
        <span style={{ fontSize: '0.75rem', color: 'var(--text-3)', background: 'var(--bg-3)', padding: '1px 6px', borderRadius: 4 }}>
          {project.template}
        </span>

        <span style={{ flex: 1 }} />

        {saving && <span style={{ fontSize: '0.75rem', color: 'var(--text-3)' }}>Saving…</span>}

        <button
          className="btn btn-secondary btn-sm"
          onClick={handleSave}
          disabled={!activeFile || !dirty[activeFile]}
        >
          💾 Save
        </button>

        <button
          className={`btn btn-sm ${running ? 'btn-danger' : 'btn-success'}`}
          onClick={handleRun}
        >
          {running ? '⏹ Stop' : '▶ Run'}
        </button>

        <button
          className="btn btn-ghost btn-sm"
          onClick={() => setShowTerminal(v => !v)}
          title="Toggle terminal"
        >
          {showTerminal ? '⌨️ Hide Output' : '⌨️ Output'}
        </button>
      </div>

      {/* ── Main Layout ── */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {/* ── Sidebar (File Tree) ── */}
        <div style={{
          width: 220,
          flexShrink: 0,
          background: 'var(--bg-1)',
          borderRight: '1px solid var(--border)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }}>
          <div style={{
            padding: '0.6rem 0.75rem',
            display: 'flex', alignItems: 'center', gap: '0.4rem',
            borderBottom: '1px solid var(--border)',
            flexShrink: 0
          }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-3)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 1, flex: 1 }}>
              Files
            </span>
            <button
              className="btn btn-ghost btn-icon"
              style={{ fontSize: '0.9rem', padding: '2px 6px' }}
              onClick={() => setShowNewFile(v => !v)}
              title="New file"
            >
              +
            </button>
          </div>

          {showNewFile && (
            <div style={{ padding: '0.5rem', borderBottom: '1px solid var(--border)', display: 'flex', gap: '0.25rem' }}>
              <input
                className="input"
                style={{ fontSize: '0.8rem', padding: '0.3rem 0.5rem' }}
                placeholder="filename.js"
                value={newFileName}
                onChange={e => setNewFileName(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') handleCreateFile(); if (e.key === 'Escape') setShowNewFile(false); }}
                autoFocus
              />
              <button className="btn btn-primary btn-sm" onClick={handleCreateFile} style={{ padding: '0.3rem 0.5rem' }}>✓</button>
            </div>
          )}

          <div style={{ flex: 1, overflow: 'auto', padding: '0.25rem 0' }}>
            <FileTree
              nodes={files}
              activeFile={activeFile}
              dirty={dirty}
              onOpen={openFile}
              onDelete={handleDeleteFile}
            />
          </div>
        </div>

        {/* ── Editor + Terminal ── */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {/* Open file tabs */}
          {Object.keys(fileContents).length > 0 && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 0,
              background: 'var(--bg-1)',
              borderBottom: '1px solid var(--border)',
              overflowX: 'auto',
              flexShrink: 0
            }}>
              {Object.keys(fileContents).map(fp => (
                <button
                  key={fp}
                  onClick={() => setActiveFile(fp)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '0.3rem',
                    padding: '0.45rem 1rem',
                    background: activeFile === fp ? 'var(--bg-0)' : 'transparent',
                    color: activeFile === fp ? 'var(--text-1)' : 'var(--text-3)',
                    borderBottom: activeFile === fp ? '2px solid var(--accent)' : '2px solid transparent',
                    border: 'none', cursor: 'pointer',
                    fontSize: '0.82rem',
                    whiteSpace: 'nowrap',
                    transition: 'color 0.1s'
                  }}
                >
                  {fp.split('/').pop()}
                  {dirty[fp] && <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--accent)', display: 'inline-block' }} />}
                </button>
              ))}
            </div>
          )}

          {/* Monaco Editor */}
          <div style={{ flex: 1, overflow: 'hidden' }}>
            {activeFile ? (
              <MonacoEditor
                height="100%"
                language={getLanguage(activeFile)}
                value={fileContents[activeFile] || ''}
                onChange={handleEditorChange}
                theme="vs-dark"
                options={{
                  fontSize: 14,
                  fontFamily: 'var(--font-mono)',
                  lineHeight: 22,
                  minimap: { enabled: false },
                  scrollBeyondLastLine: false,
                  wordWrap: 'on',
                  tabSize: 2,
                  automaticLayout: true,
                  padding: { top: 12 },
                  renderWhitespace: 'selection',
                  bracketPairColorization: { enabled: true },
                  suggestOnTriggerCharacters: true,
                  quickSuggestions: true,
                  formatOnPaste: true,
                }}
              />
            ) : (
              <div style={{
                height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: 'var(--text-3)', flexDirection: 'column', gap: '0.5rem'
              }}>
                <span style={{ fontSize: '3rem' }}>📝</span>
                <span>Select a file to edit</span>
              </div>
            )}
          </div>

          {/* Terminal / Output */}
          {showTerminal && (
            <Terminal
              output={terminalOutput}
              height={panelHeight}
              onResize={setPanelHeight}
              running={running}
            />
          )}
        </div>
      </div>
    </div>
  );
}
