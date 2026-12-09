# SKYHOOK — Grapple & Sniper Arena

[![Live Game](https://img.shields.io/badge/PLAY_NOW-skyhook--arena-amber?style=for-the-badge&logo=googlechrome&logoColor=black)](https://skyhook-arena-by-ansial.onrender.com)
[![Runtime](https://img.shields.io/badge/Node.js-22%2B-emerald?style=for-the-badge&logo=node.js)](https://nodejs.org/)
[![Graphics](https://img.shields.io/badge/Three.js-WebGL_3D-sky?style=for-the-badge&logo=threedotjs)](https://threejs.org/)
[![Multiplayer](https://img.shields.io/badge/WebSockets-Authoritative_20Hz-violet?style=for-the-badge)](https://skyhook-arena-by-ansial.onrender.com)

A high-velocity, browser-based 3D multiplayer arena shooter featuring momentum grappling, physics-based movement, and precision bolt-action sniper combat. Built with Three.js, React, and an authoritative Node.js WebSocket backend.

---

## 🌐 Live Server & Deployment Info

| Setting | Value |
| :--- | :--- |
| **Live Game URL** | [https://skyhook-arena-by-ansial.onrender.com](https://skyhook-arena-by-ansial.onrender.com) |
| **Hosting Platform** | [Render.com](https://render.com) (Web Service) |
| **Region** | Frankfurt (EU Central) |
| **Multiplayer Protocol** | Secure WebSockets (`wss://skyhook-arena-by-ansial.onrender.com/ws`) |
| **Public API** | `GET /api/rooms` (Live room browser query) & `GET /api/health` |
| **Tick Rate** | 20Hz Authoritative state sync with real-time ping telemetry |
| **Free Tier Cold Start** | Spins down after 15 mins of inactivity. First load after sleep takes ~30–50s to wake up. |

---

## 🎮 Game Modes

- **1v1 Duels**: True competitive sniper duels with opposite-side arena redeployment on every elimination, first to 15 kills or 5-minute timer, and spectator queue for upcoming challengers.
- **Team Deathmatch (TDM)**: Blue Squad vs Red Squad with tactical spawns, squad score tracking, and team switching.
- **FFA Battleground**: Up to 8 players free-for-all chaos in a multi-tower vertical arena.

---

## 🚀 Easy Multiplayer Joining Features

1. **Public Room Browser**: Live list of open public matches with real-time occupancy (`N/8`), match status, mode filter chips (`All`, `1v1`, `TDM`, `FFA`), and one-click `Join`.
2. **One-Click Invite Links**: Hosts can click `Copy Invite Link` in the lobby header to generate a shareable URL (`https://skyhook-arena-by-ansial.onrender.com/?room=CODE`). When a friend clicks the link, they are prompted to confirm their callsign before smoothly entering the lobby.
3. **Public / Private Visibility**: Hosts can switch visibility between `Public` and `Private` at any time before creating or directly inside the active lobby.
4. **Direct Room Codes**: 6-character room codes for fast manual entry.
5. **Real-Time Telemetry**: Real WebSocket round-trip ping (`PING XX ms`) and rendered framerate (`FPS XX`) displayed under the top-left elimination counter.

---

## 🛠️ Render Web Service Configuration

If you redeploy or configure another instance on Render, use these exact settings:

| Field | Setting |
| :--- | :--- |
| **Environment** | `Node` |
| **Branch** | `main` |
| **Build Command** | `npm install --legacy-peer-deps && npm run build` |
| **Start Command** | `npm start` |
| **Instance Type** | Free ($0 / month, 0.1 CPU, 512 MB RAM) |
| **Auto-Deploy** | `Yes` (automatically redeploys whenever you push to `main`) |

---

## 💻 Local Development

Run the entire client and server locally:

```bash
# 1. Install dependencies
npm install

# 2. Start full-stack dev server (Vite + Express WebSocket backend on port 3000)
npm run dev

# 3. Open in browser
http://localhost:3000
```

### Additional Commands

```bash
# Run logic unit tests (scoring, physics, multiplayer rules, spawn algorithms)
npm test

# Check TypeScript types
npm run lint

# Build production bundle (client into dist/ and server ready)
npm run build
```

---

## 🎯 Controls & Gameplay Mechanics

- **WASD / Arrows**: Move
- **Space**: Jump / Momentum Bunnyhop
- **Shift / C**: Slide
- **Right Mouse Button**: Aim Down Sights (Sniper Scope)
- **Left Mouse Button**: Fire Bolt-Action Sniper Rifle
- **E / F / Middle Click**: Grapple Hook (pulls toward anchor point, momentum preserved)
- **R**: Reload
- **T**: Weapon Inspect
- **Esc / P**: Pause, Settings, Controls Rebinding, Sniper Skin & Arena Color Variants
