---
title: Software Architecture
tags: [architecture, backend, websocket]
---

# 🏗️ Software Architecture

Arsitektur aplikasi ini memisahkan **Vault Watcher** di backend dan **3D Render Engine** di frontend.

## Alur Data Real-Time
1. `chokidar` memantau perubahan file `.md` di folder Obsidian.
2. Parser mengekstrak YAML frontmatter, `#tags`, dan `[[wikilinks]]`.
3. Server mengirim update melalui **WebSocket** ke browser.
4. Graph 3D melakukan pembaruan inkremental tanpa mengganggu posisi node yang sudah stabil.

Terkait: [[Obsidian Automation Workflow]], [[3D WebGL & Three.js]], [[AI Engineering Roadmap]].
