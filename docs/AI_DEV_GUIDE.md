# AI Game Development Guide (Advisory Patterns)

> **For AI Coding Agents**: Everything in this document is **recommended guidance**, not a hard platform gate. Use these patterns to avoid common GitHub Pages pitfalls when generating mini-games.

## 1. Critical Rule: Multi-Repo Storage Isolation on GitHub Pages

### The Pitfall
On GitHub Pages, **all project repositories owned by the same user or organization share the exact same browser origin**:
- `https://alice.github.io/game-a/`
- `https://alice.github.io/game-b/`

Both URLs share one `localStorage`, one `IndexedDB` origin, and one `CacheStorage`. If an AI writes `localStorage.setItem("save", ...)` or opens `indexedDB.open("game-db")`, **Game B will overwrite or corrupt Game A's progress**.

### Required Pattern (Bind Every Identifier to `<owner>/<repo>`)
Always derive a canonical repository namespace from `game.manifest.json`'s `id` (with a runtime fallback derived from `location.hostname` + first path segment):

```js
// Recommended canonical namespace
const REPO_ID = "alice/neon-snake"; // MUST match game.manifest.json -> id
const LS_PREFIX = `aigame:${REPO_ID}:`;
const IDB_NAME = `aigame__${REPO_ID.replace(/[^a-zA-Z0-9_-]/g, "__")}`;
const BC_CHANNEL = `aigame:bc:${REPO_ID}`;
```

- **LocalStorage keys**: Always prefix with `aigame:<owner>/<repo>:`
- **IndexedDB database name**: Always name `aigame__<owner>__<repo>`
- **Save envelope**: Always include `{ schemaVersion, repoId, updatedAt, data }` so future game updates can migrate old saves safely without crashing.

## 2. Save Data Architecture (Temporary + Import/Export + Optional Cloud)

### 2.1 Local Temporary Progress
- Auto-save lightweight state to `localStorage` or `IndexedDB` (prefer `IndexedDB` when saves exceed ~50 KB or include binary/canvas snapshots).
- Implement a `migrateSave(raw)` function whenever `schemaVersion` increments.

### 2.2 Save Import / Export (Strongly Recommended)
Provide two simple buttons in the game UI:
- **Export Save**: Downloads `<repo>-save-v<schemaVersion>.json` (or copies a Base64 save string).
- **Import Save**: Validates `repoId` (warn if importing a save from another game) and `schemaVersion`, runs migrations, and writes to local storage.

### 2.3 Persistent Cloud Progress via GitHub (Optional)
If a game offers cloud saves without a dedicated backend:
- **Best for private player saves**: **Player's own Private GitHub Gist** (filename bound to repo: `aigame-save__<owner>__<repo>.json`). Keeps saves private and avoids polluting the game repository.
- **Best for public leaderboards / shared levels / turn logs**: **GitHub Issues** in a designated repository with structured JSON blocks and a `save:<owner>/<repo>` label.
- Note: Browser-only GitHub API writes require either a user-supplied Fine-grained PAT (zero-backend) or an external lightweight OAuth token-exchange proxy. Never embed secrets in frontend code.

## 3. Gameplay Modes: Single-Player & LAN

Currently the platform focuses on two modes declared in `game.manifest.json -> modes`:
1. **`singleplayer`**: Pure client-side loop, zero network dependency.
2. **`lan`**: Serverless peer-to-peer over **WebRTC DataChannel**.

### Recommended Zero-Server LAN Pattern (Short Room Code <= 4 Chars)
Because GitHub Pages has no self-hosted signaling backend, games declaring `"lan"` **SHOULD** keep room joining effortless:
- **Short Room Key (Default <= 4 Characters)**:
  - Unless the game author explicitly overrides the room-code policy, the room key **SHOULD** be **at most 4 characters** (default: a 4-digit numeric code such as `4827`, mobile-keypad friendly).
  - Do **NOT** require players to manually copy/paste raw multi-hundred-character WebRTC SDP Offer/Answer blobs in the default flow.
- **Host-Authoritative Star Topology (房主负责制)**:
  - Host maintains all guest connections (`maxPlayers`, e.g. `2` for 1v1 or `4–8` for party games), enforces room capacity (`room-full`), runs authoritative randomness/rules, and coordinates/forwards state via `broadcast()` / `sendTo(peerId)`.
  - Each Guest connects only to the Host and submits player intents.
- **Automatic Trickle-ICE WebRTC + Relay Fallback**:
  1. Host clicks **Create Room** -> gets a 4-digit room code (namespaced internally as `aigame/v1/<owner>__<repo>/<code>` so different games never collide).
  2. Guest enters the 4-digit code and clicks **Join Room** -> Trickle-ICE WebRTC Offer/Answer/Candidates are exchanged automatically over a deterministic WSS signaling broker (or an optional user-specified LAN host `ws://`/`wss://` endpoint).
  3. Direct LAN WebRTC DataChannel opens automatically on the same Wi-Fi; if campus/corporate AP isolation blocks P2P ICE, `lan-webrtc.js` seamlessly switches to WSS room relay with heartbeat Ping/Pong & RTT feedback.
- Reference implementation is included in `ai-games-template/src/lib/lan-webrtc.js`.

## 4. Static Deployment Best Practices for AI Agents
- Keep the build step optional; vanilla HTML + ES Modules works out of the box on GitHub Pages.
- If using Vite/React/etc., set `base: "./"` so asset URLs stay relative.
- Ensure the game is playable on both desktop and mobile viewports where practical.
