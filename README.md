# 🌌 Obsidian 3D Universe

An interactive, real-time **3D Knowledge Graph Visualizer** and **AI MCP Server** for your [Obsidian](https://obsidian.md) vault. Watch your notes, `[[wikilinks]]`, and `#tags` come alive in a smooth 60fps 3D WebGL space—complete with hoverable labels, a beautified Markdown reader, customizable themes, and AI-powered note management via the **Model Context Protocol (MCP)**.

---

## ✨ Features

- **Interactive 3D Force-Directed Graph**: Built with Three.js & `CSS2DRenderer`. Hover over any 3D node or floating text label to highlight connected notes and preview a summary card.
- **Click-to-Read Markdown Drawer**: Clicking any node smoothly flies the 3D camera to it and opens a glassmorphic reader supporting headings, code blocks, task lists, Obsidian callouts (`> [!TIP]`, `> [!NOTE]`), clickable `[[wikilinks]]`, outgoing links, and backlinks.
- **Real-Time Vault Automation**: Powered by `chokidar` and WebSockets (`/ws`). Creating, editing, or deleting a `.md` file in Obsidian updates the 3D graph and reader instantaneously without losing node positions.
- **In-App AI Chat Assistant**: Chat directly inside the web app (works out-of-the-box in **Local Mode**, or connect **Google Gemini, OpenAI, Groq, OpenRouter, or Ollama**) to create/edit/enhance/delete Obsidian notes AND change the 3D UI appearance via natural language.
- **AI MCP Server (`server/mcpServer.js`)**: Connect Claude, Cursor, or Antigravity so AI can **create, read, search, update, enhance, and delete** notes in your Obsidian vault—with changes appearing live in 3D.
- **Appearance Customizer**: Customize background color, 3D starfield, node color modes (by folder, connection count, or custom hex), node size, glow intensity, edge color/opacity, and label font size (persisted in `localStorage`).
- **Anti-Lag Performance Engine**:
  - Single-draw-call `THREE.LineSegments` for all graph edges.
  - Shared GPU sphere geometry across all nodes.
  - Auto-cooling physics simulation that sleeps at ~0% CPU once settled.
  - Smart DOM label capping and throttled raycasting for large vaults (100–1,000+ notes).

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** v20+ (tested on Node v22)
- **npm** v10+

### 1. Clone & Install
```bash
git clone https://github.com/<your-username>/<your-repo>.git
cd <your-repo>
npm install
```

### 2. Build & Run (Production Mode)
```bash
npm run build
npm start
```
Open **http://127.0.0.1:3456** in your browser.

### Development Mode (Hot Reload)
```bash
npm run dev
```
- Frontend (Vite): `http://localhost:5173`
- Backend & WebSocket: `http://127.0.0.1:3456`

---

## 📂 Connecting Your Obsidian Vault

Out of the box, the app loads the built-in `./demo-vault` so you can explore immediately. To connect your real Obsidian vault, choose any of these methods:

1. **Via the UI (Recommended)**:
   - Click **Vault Settings** in the top-right corner.
   - Paste the full path to your Obsidian vault folder (e.g., `C:\Users\YourName\Documents\MyVault` or `/Users/yourname/Documents/MyVault`).
   - Click **Hubungkan & Pantau**. Your selection is saved locally in `server/vault-config.json` (git-ignored).
2. **Via CLI Flag**:
   ```bash
   node server/index.js --vault "/path/to/your/obsidian-vault"
   ```
3. **Via Environment Variable**:
   ```bash
   OBSIDIAN_VAULT_PATH="/path/to/your/obsidian-vault" npm start
   ```

---

## 🤖 Setting Up the AI MCP Server

This project includes a standalone **Model Context Protocol (MCP)** server (`server/mcpServer.js`) over `stdio` so AI assistants can manage your Obsidian notes directly.

### Available MCP Tools
| Tool | Description |
| :--- | :--- |
| `list_notes` | List all `.md` notes with optional `folder` or `tag` filters. |
| `read_note` | Read full Markdown, frontmatter, tags, outlinks, and backlinks. |
| `search_notes` | Search notes across titles, tags, and body content. |
| `create_note` | Create a new Markdown note with optional frontmatter `title` & `tags`. |
| `update_note` | Replace or append content to an existing note. |
| `enhance_note` | Refine note content, merge new tags, and append `[[wikilinks]]`. |
| `delete_note` | Safely delete a note inside the vault (requires `confirm: true`). |

### Example MCP Client Configuration (`mcp_config.json`)
Add this to your AI client's MCP configuration (e.g., Claude Desktop, Cursor, or Antigravity):

```json
{
  "mcpServers": {
    "obsidian-3d-universe": {
      "command": "node",
      "args": [
        "/ABSOLUTE/PATH/TO/visualization-obsidian/server/mcpServer.js",
        "--vault",
        "/ABSOLUTE/PATH/TO/YOUR/OBSIDIAN_VAULT"
      ]
    }
  }
}
```

> **Tip**: Keep `npm start` open in your browser while your AI assistant uses the MCP tools—every note the AI creates or refines will appear in the 3D universe in real time!

---

## 🎨 Customizing the 3D Appearance

Click the **Tampilan** (Palette) button in the top-right HUD to:
- Switch between presets (**Cosmic Deep**, **Pure Obsidian**, **Emerald Aurora**, **Crimson Nebula**).
- Pick a custom background color and toggle the 3D starfield.
- Color nodes by **Folder**, **Connection Count**, or a **Custom Color**.
- Adjust node size, glow intensity, edge color/opacity, and label font size.

---

## 🔒 Security & Access Control

- **Path Traversal Protection**: Both the REST server and MCP server canonicalize paths and strictly enforce that all read/write/delete operations stay inside the configured Obsidian vault root.
- **Localhost-Only Binding**: The Express server binds to `127.0.0.1` by default and restricts CORS to `localhost` / `127.0.0.1` origins.
- **HTTP Security Headers**: Configured via `helmet` with Content Security Policy (CSP) and disabled `X-Powered-By`.
- **GitHub CI/CD & Least Privilege**: Workflows in `.github/workflows/` use `permissions: contents: read`, automated `npm audit`, and weekly CodeQL static analysis.
- **Privacy**: `server/vault-config.json` and `.env` are excluded in `.gitignore` so personal vault paths are never committed.

See [SECURITY.md](SECURITY.md) for reporting vulnerabilities.

---

## 📄 License

Distributed under the **MIT License**. See [LICENSE](LICENSE) for more information.
