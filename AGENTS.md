# AGENTS.md — AI Games Platform (Hub Repository)

> **Target Audience**: AI Coding Agents (and maintainers) operating on the platform hub repository.

## 1. Repository Purpose
This repository (`ai-games-platform`) is the **discovery hub, protocol specification, and static portal** for GitHub-hosted browser mini-games.

- **Architecture**: Zero-backend / GitHub-native.
- **Discovery**: GitHub Actions periodically queries repositories tagged with `config/platform.config.json -> platformTopic` (default: `ai-minigame`), fetches and validates each game's `game.manifest.json`, extracts **GitHub native popularity metrics** (`stars`, `forks`, `pushedAt`), and writes `site/data/registry.json`.
- **Philosophy**: **Strict metadata contract, loose implementation coupling.** The platform enforces metadata completeness (`game.manifest.json`) for indexing and filtering, while storage, cloud sync, and LAN networking remain advisory recipes in `docs/AI_DEV_GUIDE.md` and the template repository (`ai-games-template`).

## 2. Key Paths
- `config/platform.config.json`: Single source of truth for topic name, template repo slug, and popularity weights.
- `schemas/game.manifest.schema.json`: Formal JSON Schema for game manifests.
- `docs/AI_INTEGRATION_SPEC.md`: Mandatory integration contract written for AI agents building games.
- `docs/AI_DEV_GUIDE.md`: Recommended patterns for multi-repo storage isolation, save import/export, optional cloud persistence, and LAN WebRTC.
- `scripts/validate-manifest.mjs`: Shared zero-dependency validator.
- `scripts/build-registry.mjs`: GitHub Actions indexer (also supports `--seed` for local dry runs).
- `site/`: Static portal deployed to GitHub Pages.

## 3. Rules for Modifying This Repository
1. **Protocol Compatibility**: When evolving `game.manifest.schema.json`, keep backward compatibility within `manifestVersion: "1.0"` (only add optional fields). Breaking changes MUST bump `manifestVersion`.
2. **Zero Runtime Backend**: Do NOT introduce mandatory backend servers for browsing, searching, or popularity ranking. Native GitHub metrics are collected at build/scan time.
3. **Keep Scripts Dependency-Free**: `scripts/*.mjs` MUST run on standard Node.js >= 20 without requiring `npm install`.
4. **Verify Before Finishing**:
   - Run `node scripts/validate-manifest.mjs --help` or validate sample manifests.
   - Run `node scripts/build-registry.mjs --seed` to ensure `site/data/registry.json` generates cleanly.
