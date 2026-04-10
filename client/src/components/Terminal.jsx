import { useEffect, useRef } from 'react';

export default function Terminal({ output, height, onResize, running }) {
  const bottomRef = useRef(null);
  const dragging = useRef(false);
  const startY = useRef(0);
  const startH = useRef(0);

  // Auto-scroll to bottom
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [output]);

  function startDrag(e) {
    dragging.current = true;
    startY.current = e.clientY;
    startH.current = height;
    document.addEventListener('mousemove', doDrag);
    document.addEventListener('mouseup', stopDrag);
  }

  function doDrag(e) {
    if (!dragging.current) return;
    const delta = startY.current - e.clientY;
    const newH = Math.max(80, Math.min(500, startH.current + delta));
    onResize(newH);
  }

  function stopDrag() {
    dragging.current = false;
    document.removeEventListener('mousemove', doDrag);
    document.removeEventListener('mouseup', stopDrag);
  }

  function renderLine(msg, i) {
    const style = {
      margin: 0, padding: '1px 0',
      color: msg.type === 'stderr' ? '#f87171'
           : msg.type === 'error' ? '#f87171'
           : msg.type === 'start' ? '#a78bfa'
           : msg.type === 'exit' ? '#6ee7b7'
           : '#e0e0e0',
      whiteSpace: 'pre-wrap',
      wordBreak: 'break-all',
      lineHeight: 1.5,
    };
    return <div key={i} style={style}>{msg.data}</div>;
  }

  return (
    <div
      style={{
        height,
        flexShrink: 0,
        borderTop: '1px solid var(--border)',
        background: '#0a0a0c',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      {/* Drag handle */}
      <div
        onMouseDown={startDrag}
        style={{
          height: 4,
          cursor: 'ns-resize',
          background: 'var(--border)',
          flexShrink: 0,
          transition: 'background 0.15s',
        }}
        onMouseEnter={e => e.currentTarget.style.background = 'var(--accent)'}
        onMouseLeave={e => e.currentTarget.style.background = 'var(--border)'}
      />

      {/* Terminal header */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: '0.5rem',
        padding: '0.3rem 0.75rem',
        borderBottom: '1px solid var(--border)',
        flexShrink: 0,
        background: 'var(--bg-1)'
      }}>
        <span style={{ fontSize: '0.75rem', color: 'var(--text-3)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 1 }}>
          Output
        </span>
        {running && (
          <span style={{ fontSize: '0.7rem', color: 'var(--green)', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
            <span style={{ display: 'inline-block', width: 6, height: 6, borderRadius: '50%', background: 'var(--green)', animation: 'pulse 1s infinite' }} />
            Running
          </span>
        )}
      </div>

      {/* Output */}
      <div style={{
        flex: 1,
        overflow: 'auto',
        padding: '0.5rem 0.75rem',
        fontFamily: 'var(--font-mono)',
        fontSize: '13px',
      }}>
        {output.length === 0 ? (
          <div style={{ color: 'var(--text-3)', fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}>
            Press ▶ Run to execute your code…
          </div>
        ) : (
          output.map((msg, i) => renderLine(msg, i))
        )}
        <div ref={bottomRef} />
      </div>

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.4; }
        }
      `}</style>
    </div>
  );
}
