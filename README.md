# Rusiq 🚀

**Rusiq** is a browser-based app builder — create, edit, and run apps without leaving your browser. Think Replit, but faster, cleaner, and open source.

## Features

- 🖊️ **Monaco Editor** – the same editor that powers VS Code
- 🚀 **Instant code execution** – run JavaScript (Node.js), Python, and Bash
- 📁 **File system** – create, edit, and delete files per project
- 📦 **Project templates** – Blank, Node.js, Python, HTML/CSS/JS, React
- 🎨 **Dark-mode UI** – clean, minimal interface optimized for coding
- ⚡ **Real-time output** – live terminal output via WebSockets
- 💾 **Auto-save** – changes saved automatically after 1 second of inactivity

## Quick Start

### Prerequisites

- **Node.js** ≥ 18
- **Python 3** (for running Python projects)

### Install & Run

```bash
# 1. Install dependencies
npm run install:all

# 2. Build the frontend
npm run build:client

# 3. Start the server
npm start
```

Then open **http://localhost:3001** in your browser.

### Development mode

Run the backend and frontend concurrently with hot-reload:

```bash
# Terminal 1 – API server (port 3001)
npm run dev:server

# Terminal 2 – Vite dev server with proxy (port 5173)
npm run dev:client
```

Open **http://localhost:5173** for the dev frontend (proxies API calls to port 3001).

## Project Structure

```
rusiq/
├── server/          # Express + WebSocket API server
│   ├── index.js     # Main server entry point
│   └── data/        # Project data (auto-created, gitignored)
│       └── projects/
└── client/          # React + Vite frontend
    ├── src/
    │   ├── App.jsx
    │   └── components/
    │       ├── Dashboard.jsx   # Project list & creation
    │       ├── Editor.jsx      # Main IDE view
    │       ├── FileTree.jsx    # Sidebar file navigator
    │       ├── Terminal.jsx    # Output panel
    │       └── NewProjectModal.jsx
    └── dist/        # Built frontend (served by Express in production)
```

## API Reference

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/templates` | List available templates |
| GET | `/api/projects` | List all projects |
| POST | `/api/projects` | Create a project (`{name, template, description}`) |
| GET | `/api/projects/:id` | Get project metadata + file tree |
| DELETE | `/api/projects/:id` | Delete a project |
| GET | `/api/projects/:id/files?filepath=…` | Read a file |
| PUT | `/api/projects/:id/files` | Write a file (`{filepath, content}`) |
| POST | `/api/projects/:id/files` | Create a new file (`{filepath}`) |
| DELETE | `/api/projects/:id/files?filepath=…` | Delete a file |
| POST | `/api/projects/:id/run` | Run code (`{filename?}`) |
| WS | `/ws` | WebSocket for live terminal output |

## Supported Languages

| Language | Runner | Default file |
|----------|--------|-------------|
| JavaScript | Node.js | `main.js` / `index.js` |
| Python | python3 | `main.py` |
| Bash | bash | `*.sh` |

## License

MIT
