import { useState, useEffect } from 'react';
import Dashboard from './components/Dashboard.jsx';
import Editor from './components/Editor.jsx';

export default function App() {
  const [view, setView] = useState('dashboard'); // 'dashboard' | 'editor'
  const [currentProject, setCurrentProject] = useState(null);

  function openProject(project) {
    setCurrentProject(project);
    setView('editor');
  }

  function closeEditor() {
    setCurrentProject(null);
    setView('dashboard');
  }

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {view === 'dashboard' && (
        <Dashboard onOpenProject={openProject} />
      )}
      {view === 'editor' && currentProject && (
        <Editor project={currentProject} onBack={closeEditor} />
      )}
    </div>
  );
}
