# Raja Rani Police Chor — Royal Court Arcade

A production-quality, server-authoritative real-time multiplayer modernisation of the nostalgic Indian chit (`parchi`) game **Raja Rani Police Chor**, built with React, TypeScript, Vite, Express, Socket.IO, and optional Redis horizontal scaling.

---

## How to Play

1. **Create or Join a Court**: One player creates a room (5–8 players, 1–20 rounds), picks an original avatar & colour, and shares the **6-character room code**, link, or **QR code** (including local Wi-Fi LAN link). Solo players can choose **Practice vs Bots**.
2. **Deal the Chits**: Roles are shuffled on the server with `crypto.randomInt`. Every player privately sees only their own folded paper chit (`parchi`). Tap to unfold or hide it anytime.
3. **Raja & Police Spotlight**: The **Raja** (`2000 pts`) and **Police** (`500 pts`) reveal themselves to the court. All other roles stay secret.
4. **30-Second Detective Hunt**: Police has **30 seconds** (configurable via `GAME_LIMITS.POLICE_GUESS_SECONDS`) to spot and accuse the **Chor**:
   - **Correct guess**: Police gets `500`, Chor gets `0`, everyone else earns their role points.
   - **Wrong guess or timeout**: Police gets `0`, Chor steals `500`, everyone else earns their role points.
5. **Leaderboard & 3-Stage Podium**: Scores animate after every round with a Round MVP badge. After the final round, a 3-stage animated podium crowns 1st, 2nd, and 3rd place (with fair shared ranks for ties), awards achievements (`Master Detective`, `Slippery Chor`, `Lucky Raja`), and lets the host start a **Play Again** rematch in the same room or share a downloadable PNG result card.

### Visual & Audio Polish
- **3 Themes**: Classic Parchi, Neon Royal, Dark Mode (switchable in Settings).
- **3 Languages**: English, Telugu (`తెలుగు`), Hindi (`हिन्दी`).
- **Adaptive Layouts**: Phone portrait (2-col grid, bottom Parchi dock, mobile guess bottom sheet), tablet/landscape two-panel, and desktop royal round-table view with keyboard navigation (`Tab`, `Enter`, Arrow keys).
- **Audio & Haptics**: Web Audio synthesized SFX, last-10s heartbeat tension, wrong-guess gasp, ambient folk music, master volume & mute controls, and mobile vibration haptics.
- **Installable PWA**: Web app manifest + offline shell service worker + Add to Home Screen prompt.

---

## Run Locally (No Docker Required)

Players never need to install anything—they simply open the URL in any modern browser on a phone, tablet, or laptop.

```bash
# 1. Install dependencies
npm install

# 2. Build shared, server, and client
npm run build

# 3. Start the production app on http://localhost:3001
npm start
```

For hot-reloading development (`http://localhost:5173` client + `http://localhost:3001` server):

```bash
npm run dev
```

*(Note: In Windows PowerShell, use `npm.cmd` if execution policy restricts `npm.ps1`.)*

---

## Hosting Guide

### Option A: Local Wi-Fi / LAN Party (Zero Cloud Cost)
1. Run `npm run build && npm start` on your laptop/PC.
2. Create a room in the browser on `http://localhost:3001`.
3. The lobby automatically detects your machine's private LAN IPv4 address (via `/api/network-info`) and displays a **Local Wi-Fi Link & QR Code**.
4. Friends on the same Wi-Fi scan the QR code or open `http://<YOUR_LAN_IP>:3001/?room=CODE` on their phone or tablet—no app install required. *(Allow TCP port `3001` in your OS firewall if prompted.)*

### Option B: Cloud VM / Docker Compose with Domain & Automatic HTTPS
1. Provision any small Linux VM (Ubuntu/Debian, `amd64` or `arm64`) with ports `80` and `443` open, and point your DNS A-record (`game.yourdomain.com`) to the VM IP.
2. Copy `.env.example` to `.env` and set:
   ```env
   DOMAIN=game.yourdomain.com
   CLIENT_ORIGIN=https://game.yourdomain.com
   ```
3. Run a single command:
   ```bash
   docker compose up --build -d
   ```
   Caddy automatically provisions Let's Encrypt HTTPS certificates and proxies WebSockets + HTTP to the Node app, backed by Redis for pub/sub scaling.

For multi-architecture container builds (`linux/amd64` and `linux/arm64`):
```bash
docker buildx build --platform linux/amd64,linux/arm64 -t raja-rani-police-chor:latest .
```

---

## Wrapping for Google Play Store (Optional Future Step)

This web app is packaged as an installable **PWA** (and is **not** currently listed on the Play Store). When you are ready for a Play Store release, you can wrap the hosted HTTPS URL using either:
- **Trusted Web Activity (Bubblewrap)**:
  1. Host the app over HTTPS (`https://game.yourdomain.com`).
  2. Run `npx @bubblewrap/cli init --manifest https://game.yourdomain.com/manifest.webmanifest`
  3. Add your Play Console SHA-256 fingerprint to `/.well-known/assetlinks.json` and run `npx @bubblewrap/cli build` to generate a signed `.aab` bundle.
- **Capacitor**:
  1. `npm install @capacitor/core @capacitor/cli @capacitor/android`
  2. `npx cap init "Raja Rani Police Chor" com.example.rrpc --web-dir client/dist`
  3. Point `server.url` (or bundle `client/dist` with `VITE_SERVER_URL=https://game.yourdomain.com`), run `npx cap add android && npx cap sync`, and build the `.aab` in Android Studio.

---

## Testing, Lighthouse & Load Benchmarks

```bash
# Unit, security, 30s fake-timer, and Socket.IO integration tests (Vitest)
npm test

# Multi-viewport E2E tests across phone, tablet, and desktop (Playwright)
npm run test:e2e

# 500-room / 3,000-player Socket.IO load benchmark
node load/load-test.mjs

# Production dependency audit
npm audit --omit=dev
```
