const express = require('express');
const cors = require('cors');
const http = require('http');
const WebSocket = require('ws');
const fs = require('fs');
const path = require('path');
const { execFile, spawn } = require('child_process');
const { v4: uuidv4 } = require('uuid');
const rateLimit = require('express-rate-limit');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server, path: '/ws' });

const PORT = process.env.PORT || 3001;
const DATA_DIR = path.join(__dirname, 'data');
const PROJECTS_DIR = path.join(DATA_DIR, 'projects');

// Ensure data directories exist
[DATA_DIR, PROJECTS_DIR].forEach(dir => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// ─────────────────────────── RATE LIMITING ────────────────────────────────

const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute window
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' }
});

const runLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20, // stricter limit for code execution
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many run requests, please try again later.' }
});

app.use('/api/', apiLimiter);
app.use('/api/projects', (req, res, next) => {
  if (req.method === 'POST' && req.path.endsWith('/run')) return runLimiter(req, res, next);
  next();
});

// Validate project ID is a UUID to prevent path traversal via the :id param
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function validateProjectId(req, res, next) {
  if (req.params.id && !UUID_RE.test(req.params.id)) {
    return res.status(400).json({ error: 'Invalid project ID' });
  }
  next();
}
app.param('id', validateProjectId);

// Serve client build in production
const clientBuild = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientBuild)) {
  app.use(express.static(clientBuild));
}

// ─────────────────────────── TEMPLATES ────────────────────────────────────

const TEMPLATES = {
  blank: {
    name: 'Blank',
    description: 'Start from scratch',
    icon: '📄',
    files: {
      'main.js': '// Welcome to Rusiq!\nconsole.log("Hello, World!");\n'
    },
    language: 'javascript',
    runner: 'node'
  },
  nodejs: {
    name: 'Node.js',
    description: 'Node.js web server with Express',
    icon: '🟢',
    files: {
      'index.js': `const express = require('express');
const app = express();
const PORT = 3000;

app.get('/', (req, res) => {
  res.json({ message: 'Hello from Node.js!' });
});

app.listen(PORT, () => {
  console.log(\`Server running on port \${PORT}\`);
});
`,
      'package.json': JSON.stringify({ name: 'my-app', version: '1.0.0', dependencies: { express: '^4.18.2' } }, null, 2)
    },
    language: 'javascript',
    runner: 'node'
  },
  python: {
    name: 'Python',
    description: 'Python script',
    icon: '🐍',
    files: {
      'main.py': `# Welcome to Rusiq!
def greet(name):
    return f"Hello, {name}!"

print(greet("World"))

# Try running some Python code:
numbers = [1, 2, 3, 4, 5]
squares = [x**2 for x in numbers]
print("Squares:", squares)
`
    },
    language: 'python',
    runner: 'python3'
  },
  html: {
    name: 'HTML/CSS/JS',
    description: 'Front-end web app',
    icon: '🌐',
    files: {
      'index.html': `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>My App</title>
  <link rel="stylesheet" href="style.css" />
</head>
<body>
  <div class="container">
    <h1>Hello from Rusiq! 🚀</h1>
    <p>Edit this file and click <strong>Run</strong> to see changes.</p>
    <button onclick="greet()">Click me!</button>
    <p id="output"></p>
  </div>
  <script src="app.js"></script>
</body>
</html>
`,
      'style.css': `* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  font-family: system-ui, sans-serif;
  background: linear-gradient(135deg, #1a1a2e, #16213e);
  color: #e0e0e0;
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
}
.container {
  text-align: center;
  padding: 2rem;
}
h1 { font-size: 2.5rem; margin-bottom: 1rem; color: #7c3aed; }
p { margin-bottom: 1rem; }
button {
  background: #7c3aed;
  color: white;
  border: none;
  padding: 0.75rem 2rem;
  border-radius: 8px;
  font-size: 1rem;
  cursor: pointer;
  transition: background 0.2s;
}
button:hover { background: #6d28d9; }
`,
      'app.js': `function greet() {
  const output = document.getElementById('output');
  const messages = [
    "You clicked the button! 🎉",
    "Keep clicking... 🚀",
    "You're awesome! ⭐",
    "Building great apps! 💻"
  ];
  const idx = Math.floor(Math.random() * messages.length);
  output.textContent = messages[idx];
}
`
    },
    language: 'html',
    runner: 'browser'
  },
  react: {
    name: 'React',
    description: 'React application',
    icon: '⚛️',
    files: {
      'App.jsx': `import { useState } from 'react';

export default function App() {
  const [count, setCount] = useState(0);

  return (
    <div style={{ textAlign: 'center', padding: '2rem', fontFamily: 'system-ui' }}>
      <h1>⚛️ React App</h1>
      <p>Built with Rusiq</p>
      <button
        onClick={() => setCount(c => c + 1)}
        style={{ padding: '0.5rem 1.5rem', fontSize: '1rem', cursor: 'pointer' }}
      >
        Count: {count}
      </button>
    </div>
  );
}
`,
      'index.jsx': `import { createRoot } from 'react-dom/client';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(<App />);
`
    },
    language: 'javascript',
    runner: 'node'
  }
};

// ─────────────────────────── PROJECT APIs ─────────────────────────────────

// List all projects
app.get('/api/projects', (req, res) => {
  try {
    if (!fs.existsSync(PROJECTS_DIR)) return res.json([]);
    const projects = fs.readdirSync(PROJECTS_DIR)
      .filter(f => fs.statSync(path.join(PROJECTS_DIR, f)).isDirectory())
      .map(id => {
        const metaPath = path.join(PROJECTS_DIR, id, 'meta.json');
        if (!fs.existsSync(metaPath)) return null;
        return JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      })
      .filter(Boolean)
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    res.json(projects);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get templates
app.get('/api/templates', (req, res) => {
  const list = Object.entries(TEMPLATES).map(([id, t]) => ({ id, ...t, files: undefined }));
  res.json(list);
});

// Create a new project
app.post('/api/projects', (req, res) => {
  try {
    const { name, template = 'blank', description = '' } = req.body;
    if (!name) return res.status(400).json({ error: 'Name is required' });

    const id = uuidv4();
    const projectDir = path.join(PROJECTS_DIR, id);
    fs.mkdirSync(projectDir, { recursive: true });

    const tmpl = TEMPLATES[template] || TEMPLATES.blank;
    // Write template files
    Object.entries(tmpl.files).forEach(([filename, content]) => {
      fs.writeFileSync(path.join(projectDir, filename), content);
    });

    // Determine main file (first file in template)
    const mainFile = Object.keys(tmpl.files)[0] || null;

    const meta = {
      id,
      name,
      description,
      template,
      language: tmpl.language,
      runner: tmpl.runner,
      mainFile,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    fs.writeFileSync(path.join(projectDir, 'meta.json'), JSON.stringify(meta, null, 2));

    res.status(201).json(meta);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get a project (metadata + file tree)
app.get('/api/projects/:id', (req, res) => {
  try {
    const projectDir = path.join(PROJECTS_DIR, req.params.id);
    if (!fs.existsSync(projectDir)) return res.status(404).json({ error: 'Not found' });

    const meta = JSON.parse(fs.readFileSync(path.join(projectDir, 'meta.json'), 'utf8'));
    const files = getFileTree(projectDir);
    res.json({ ...meta, files });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete a project
app.delete('/api/projects/:id', (req, res) => {
  try {
    const projectDir = path.join(PROJECTS_DIR, req.params.id);
    if (!fs.existsSync(projectDir)) return res.status(404).json({ error: 'Not found' });
    fs.rmSync(projectDir, { recursive: true });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─────────────────────────── FILE APIs ────────────────────────────────────

// Get file content
app.get('/api/projects/:id/files', (req, res) => {
  try {
    const { filepath } = req.query;
    if (!filepath) return res.status(400).json({ error: 'filepath query required' });

    const projectDir = path.join(PROJECTS_DIR, req.params.id);
    const safePath = safeResolve(projectDir, filepath);
    if (!safePath) return res.status(403).json({ error: 'Forbidden' });
    if (!fs.existsSync(safePath)) return res.status(404).json({ error: 'Not found' });

    const content = fs.readFileSync(safePath, 'utf8');
    res.json({ filepath, content });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Save file content
app.put('/api/projects/:id/files', (req, res) => {
  try {
    const { filepath, content } = req.body;
    if (!filepath) return res.status(400).json({ error: 'filepath required' });

    const projectDir = path.join(PROJECTS_DIR, req.params.id);
    const safePath = safeResolve(projectDir, filepath);
    if (!safePath) return res.status(403).json({ error: 'Forbidden' });

    fs.mkdirSync(path.dirname(safePath), { recursive: true });
    fs.writeFileSync(safePath, content || '');

    // Update meta updatedAt
    const metaPath = path.join(projectDir, 'meta.json');
    if (fs.existsSync(metaPath)) {
      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      meta.updatedAt = new Date().toISOString();
      fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2));
    }

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create new file
app.post('/api/projects/:id/files', (req, res) => {
  try {
    const { filepath } = req.body;
    if (!filepath) return res.status(400).json({ error: 'filepath required' });

    const projectDir = path.join(PROJECTS_DIR, req.params.id);
    const safePath = safeResolve(projectDir, filepath);
    if (!safePath) return res.status(403).json({ error: 'Forbidden' });
    if (fs.existsSync(safePath)) return res.status(409).json({ error: 'File already exists' });

    fs.mkdirSync(path.dirname(safePath), { recursive: true });
    fs.writeFileSync(safePath, '');
    res.status(201).json({ success: true, filepath });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete file
app.delete('/api/projects/:id/files', (req, res) => {
  try {
    const { filepath } = req.query;
    if (!filepath) return res.status(400).json({ error: 'filepath required' });

    const projectDir = path.join(PROJECTS_DIR, req.params.id);
    const safePath = safeResolve(projectDir, filepath);
    if (!safePath) return res.status(403).json({ error: 'Forbidden' });
    if (!fs.existsSync(safePath)) return res.status(404).json({ error: 'Not found' });

    fs.rmSync(safePath, { recursive: true });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─────────────────────────── RUN API ──────────────────────────────────────

app.post('/api/projects/:id/run', (req, res) => {
  try {
    const { filename } = req.body;
    const projectDir = path.join(PROJECTS_DIR, req.params.id);
    if (!fs.existsSync(projectDir)) return res.status(404).json({ error: 'Project not found' });

    const metaPath = path.join(projectDir, 'meta.json');
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));

    const runFile = filename || getDefaultFile(meta, projectDir);
    if (!runFile) return res.status(400).json({ error: 'No runnable file found' });

    const safePath = safeResolve(projectDir, runFile);
    if (!safePath) return res.status(403).json({ error: 'Forbidden' });
    if (!fs.existsSync(safePath)) return res.status(404).json({ error: 'File not found' });

    const { cmd, args } = getRunner(meta.runner || meta.language, runFile);

    execFile(cmd, args, { cwd: projectDir, timeout: 10000, maxBuffer: 1024 * 1024 }, (err, stdout, stderr) => {
      const timedOut = err && err.killed && (err.signal === 'SIGTERM' || err.signal === 'SIGKILL');
      res.json({
        stdout: stdout || '',
        stderr: stderr || '',
        exitCode: err ? (typeof err.code === 'number' ? err.code : 1) : 0,
        error: timedOut ? 'Timeout: execution exceeded 10 seconds' : null
      });
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─────────────────────────── WEBSOCKET TERMINAL ────────────────────────────

wss.on('connection', (ws) => {
  let proc = null;

  ws.on('message', (data) => {
    try {
      const msg = JSON.parse(data);

      if (msg.type === 'run') {
        if (proc) { proc.kill(); proc = null; }

        const { projectId, filename } = msg;
        const projectDir = path.join(PROJECTS_DIR, projectId);
        if (!fs.existsSync(projectDir)) {
          ws.send(JSON.stringify({ type: 'error', data: 'Project not found' }));
          return;
        }

        const metaPath = path.join(projectDir, 'meta.json');
        const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
        const runFile = filename || getDefaultFile(meta, projectDir);
        if (!runFile) {
          ws.send(JSON.stringify({ type: 'error', data: 'No runnable file found' }));
          return;
        }

        const safePath = safeResolve(projectDir, runFile);
        if (!safePath) {
          ws.send(JSON.stringify({ type: 'error', data: 'Forbidden' }));
          return;
        }

        const { cmd, args } = getRunner(meta.runner || meta.language, runFile);
        ws.send(JSON.stringify({ type: 'start', data: `$ ${cmd} ${args.join(' ')}\r\n` }));

        proc = spawn(cmd, args, { cwd: projectDir });

        const timeout = setTimeout(() => {
          if (proc) {
            proc.kill();
            ws.send(JSON.stringify({ type: 'error', data: '\r\nTimeout: execution exceeded 10 seconds\r\n' }));
          }
        }, 10000);

        proc.stdout.on('data', d => ws.send(JSON.stringify({ type: 'stdout', data: d.toString() })));
        proc.stderr.on('data', d => ws.send(JSON.stringify({ type: 'stderr', data: d.toString() })));
        proc.on('close', code => {
          clearTimeout(timeout);
          ws.send(JSON.stringify({ type: 'exit', data: `\r\nProcess exited with code ${code}\r\n` }));
          proc = null;
        });
      }

      if (msg.type === 'stop') {
        if (proc) { proc.kill(); proc = null; }
        ws.send(JSON.stringify({ type: 'exit', data: '\r\nStopped.\r\n' }));
      }

      if (msg.type === 'stdin' && proc) {
        proc.stdin.write(msg.data);
      }
    } catch (e) {
      ws.send(JSON.stringify({ type: 'error', data: e.message }));
    }
  });

  ws.on('close', () => {
    if (proc) proc.kill();
  });
});

// ─────────────────────────── HELPERS ──────────────────────────────────────

/**
 * Resolve a user-supplied relative path within a base directory.
 * Returns the absolute path, or null if the path would escape the base.
 */
function safeResolve(baseDir, userPath) {
  // path.resolve with a base dir and a relative path, handling all edge cases
  const resolved = path.resolve(baseDir, userPath);
  // Ensure the resolved path is strictly within baseDir
  const base = path.resolve(baseDir);
  if (resolved !== base && !resolved.startsWith(base + path.sep)) {
    return null;
  }
  return resolved;
}

function getFileTree(dir, base = '') {
  const result = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === 'meta.json') continue;
    const relPath = base ? `${base}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      result.push({ name: entry.name, path: relPath, type: 'dir', children: getFileTree(path.join(dir, entry.name), relPath) });
    } else {
      result.push({ name: entry.name, path: relPath, type: 'file' });
    }
  }
  return result.sort((a, b) => {
    if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}

function getDefaultFile(meta, projectDir) {
  // Use the stored mainFile if available
  if (meta.mainFile && fs.existsSync(path.join(projectDir, meta.mainFile))) {
    return meta.mainFile;
  }
  const defaults = {
    javascript: ['index.js', 'main.js', 'app.js'],
    python: ['main.py', 'app.py', 'index.py'],
    html: ['index.html']
  };
  const lang = meta.language || 'javascript';
  // Find first existing default file
  for (const f of (defaults[lang] || defaults.javascript)) {
    if (fs.existsSync(path.join(projectDir, f))) return f;
  }
  // Fall back to first file in dir
  try {
    const files = fs.readdirSync(projectDir).filter(f => f !== 'meta.json');
    return files[0] || null;
  } catch { return null; }
}

function getRunner(runner, filename) {
  const ext = path.extname(filename).toLowerCase();
  if (runner === 'python3' || runner === 'python' || ext === '.py') {
    return { cmd: 'python3', args: [filename] };
  }
  if (runner === 'node' || ext === '.js' || ext === '.mjs') {
    return { cmd: 'node', args: [filename] };
  }
  if (ext === '.sh') {
    return { cmd: 'bash', args: [filename] };
  }
  return { cmd: 'node', args: [filename] };
}

// Fallback to index.html for SPA
app.get('*', (req, res) => {
  const indexHtml = path.join(clientBuild, 'index.html');
  if (fs.existsSync(indexHtml)) {
    res.sendFile(indexHtml);
  } else {
    res.status(404).send('Client not built. Run: npm run build:client');
  }
});

server.listen(PORT, () => {
  console.log(`🚀 Rusiq server running at http://localhost:${PORT}`);
});
