# AI Integration Specification (v1.0)

> **For AI Coding Agents**: Read this specification before generating, modifying, or publishing a mini-game repository for the AI Games Platform. Keywords `MUST`, `SHOULD`, and `MAY` follow RFC 2119.

## 1. Platform Execution Model
- Every game is an independent **public GitHub repository** deployed via **GitHub Pages**.
- The game executes and renders **100% client-side** in the user's browser at the provider's GitHub Pages URL (`https://<owner>.github.io/<repo>/`).
- The platform indexes games automatically by scanning GitHub repositories that:
  1. Carry the platform repository Topic: `ai-minigame` (configurable in `platform.config.json`).
  2. Have GitHub Pages enabled and reachable.
  3. Serve a valid `game.manifest.json` at the Pages root.

## 2. Mandatory Requirements (`MUST`)

An AI agent building a compliant game repository **MUST** satisfy all items below:

### 2.1 Repository Setup
1. The repository **MUST** be public and publish static assets to GitHub Pages.
2. The repository **MUST** include the GitHub Topic `ai-minigame`.
3. All asset references inside the game (`CSS`, `JS`, `images`, `logo`) **MUST** use relative paths (`./...`) so the game works under both `https://<owner>.github.io/<repo>/` and custom domains.

### 2.2 `game.manifest.json` Contract
A UTF-8 JSON file named `game.manifest.json` **MUST** exist at the GitHub Pages root and conform to `schemas/game.manifest.schema.json`:

| Field | Type | Requirement | Description |
| :--- | :--- | :--- | :--- |
| `manifestVersion` | `string` | **MUST** be `"1.0"` | Schema version for forward-compatible iteration. |
| `id` | `string` | **MUST** match `<owner>/<repo>` | Canonical repository identifier. Used by the platform and as the storage isolation key. |
| `defaultLocale` | `string` | **MUST** exist in `locales` | Default BCP-47 locale (e.g., `"zh-CN"` or `"en-US"`). |
| `locales` | `object` | **MUST** have >= 1 locale | Map of locale code to `{ "name": string, "summary": string }`. Providing both `zh-CN` and `en-US` is strongly recommended. |
| `logo` | `string` | **MUST** be valid path or HTTPS URL | Square icon (recommended `512x512` SVG/PNG). If relative (e.g., `./assets/logo.svg`), the file **MUST** exist in the published Pages output. |
| `modes` | `string[]` | **MUST** have >= 1 value | Allowed values: `"singleplayer"`, `"lan"`. Declare every supported play mode. |
| `tags` | `string[]` | **MUST** have 1–8 values | Lowercase `kebab-case` tags (e.g., `["puzzle", "retro", "coop"]`). |

### 2.3 Minimal Valid Example
```json
{
  "manifestVersion": "1.0",
  "id": "alice/neon-snake",
  "defaultLocale": "zh-CN",
  "locales": {
    "zh-CN": {
      "name": "霓虹贪吃蛇",
      "summary": "支持单机闯关与局域网双人对抗的复古街机小游戏"
    },
    "en-US": {
      "name": "Neon Snake",
      "summary": "Retro arcade snake game with single-player and local LAN versus modes"
    }
  },
  "logo": "./assets/logo.svg",
  "entry": "./index.html",
  "modes": ["singleplayer", "lan"],
  "players": { "min": 1, "max": 2 },
  "tags": ["arcade", "retro", "versus"],
  "features": {
    "localSave": true,
    "saveImportExport": true,
    "cloudSave": false
  }
}
```

## 3. Optional / Advisory Capabilities (`SHOULD` / `MAY`)

The platform **does NOT enforce** how a game implements persistence or networking. However, AI agents **SHOULD** follow `docs/AI_DEV_GUIDE.md` when implementing:
- **Local Temporary Progress**: Browser `IndexedDB` or `localStorage`, strictly namespaced by `<owner>/<repo>`.
- **Save Import / Export**: JSON or compressed save-code export/import for cross-device backup.
- **Persistent Cloud Progress**: Optional GitHub Private Gist or Issue-based persistence.
- **LAN Multiplayer**: Dual-track Host-Authoritative Star Topology using a **short room key (at most 4 characters by default**, e.g. 4-digit numeric code, unless explicitly changed by the game author): Track 1 uses zero-backend Trickle-ICE WebRTC + WSS fallback on GitHub Pages; Track 2 uses the bundled zero-dependency `scripts/lan-host.mjs` for 100% offline LAN hosting, signaling, and room discovery.

## 4. Ranking & Popularity Signals
The platform computes game popularity exclusively from **GitHub native repository metrics** collected during scheduled Actions scans:
- `stargazers_count` (Stars)
- `forks_count` (Forks)
- `pushed_at` (Recency bonus)

Game repositories **MUST NOT** need custom analytics backends to be ranked.

## 5. AI Self-Verification Checklist
Before concluding a game generation task, the AI agent **MUST** verify:
- [ ] `game.manifest.json` passes `scripts/validate-manifest.mjs`.
- [ ] `id` matches the target `<owner>/<repo>`.
- [ ] `logo` file exists at the declared relative path.
- [ ] `modes` accurately declares `"singleplayer"` and/or `"lan"`.
- [ ] All local storage keys / IndexedDB names include `<owner>/<repo>` isolation.
- [ ] No hardcoded absolute root paths (`/assets/...`) that break under GitHub Pages project subpaths (`/<repo>/`).
