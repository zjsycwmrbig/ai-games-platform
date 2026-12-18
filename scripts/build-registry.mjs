#!/usr/bin/env node
/**
 * Scans GitHub repositories with the configured platform topic,
 * validates their game.manifest.json, extracts GitHub native popularity
 * metrics (stars, forks, recency), and writes site/data/registry.json.
 *
 * Usage:
 *   GITHUB_TOKEN=xxx node scripts/build-registry.mjs
 *   node scripts/build-registry.mjs --seed   # Generate local sample registry
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateManifest } from "./validate-manifest.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CONFIG_PATH = path.join(ROOT, "config", "platform.config.json");
const OUTPUT_PATH = path.join(ROOT, "site", "data", "registry.json");
const REPORT_PATH = path.join(ROOT, "site", "data", "registry-report.json");

const config = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf-8"));

function computePopularityScore(repo, weights) {
  const stars = Number(repo.stargazers_count || 0);
  const forks = Number(repo.forks_count || 0);
  let recencyBonus = 0;
  if (repo.pushed_at) {
    const daysAgo = (Date.now() - Date.parse(repo.pushed_at)) / (1000 * 60 * 60 * 24);
    if (daysAgo <= 30) recencyBonus = weights.recentPushBonus30d ?? 5;
    else if (daysAgo <= 90) recencyBonus = weights.recentPushBonus90d ?? 2;
  }
  return Number((stars * (weights.star ?? 3) + forks * (weights.fork ?? 2) + recencyBonus).toFixed(2));
}

function resolvePagesUrl(repo) {
  if (repo.homepage && /^https?:\/\//i.test(repo.homepage.trim())) {
    return repo.homepage.trim().replace(/\/+$/, "") + "/";
  }
  const owner = repo.owner.login.toLowerCase();
  const name = repo.name;
  if (name.toLowerCase() === `${owner}.github.io`) {
    return `https://${owner}.github.io/`;
  }
  return `https://${owner}.github.io/${name}/`;
}

function resolveAssetUrl(pagesUrl, relOrAbs) {
  if (/^https?:\/\//i.test(relOrAbs)) return relOrAbs;
  return new URL(relOrAbs, pagesUrl).toString();
}

async function fetchJson(url, headers = {}) {
  const res = await fetch(url, { headers });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  return res.json();
}

async function searchTaggedRepos(topic, token, maxRepos) {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "ai-games-platform-indexer",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
  const perPage = Math.min(100, maxRepos);
  const repos = [];
  let page = 1;
  while (repos.length < maxRepos) {
    const q = encodeURIComponent(`topic:${topic} archived:false`);
    const url = `https://api.github.com/search/repositories?q=${q}&sort=stars&order=desc&per_page=${perPage}&page=${page}`;
    const data = await fetchJson(url, headers);
    const items = data.items || [];
    repos.push(...items);
    if (items.length < perPage || repos.length >= (data.total_count || 0)) break;
    page += 1;
  }
  return repos.slice(0, maxRepos);
}

async function fetchManifestForRepo(repo, pagesUrl, token) {
  const manifestFile = config.manifestFile || "game.manifest.json";
  const candidates = [
    new URL(manifestFile, pagesUrl).toString(),
    `https://raw.githubusercontent.com/${repo.full_name}/${repo.default_branch || "main"}/${manifestFile}`,
  ];
  const headers = { "User-Agent": "ai-games-platform-indexer" };
  for (const url of candidates) {
    try {
      const manifest = await fetchJson(url, headers);
      return { manifest, sourceUrl: url };
    } catch {
      // try next candidate
    }
  }
  return null;
}

function writeSeedRegistry() {
  const now = new Date().toISOString();
  const seed = {
    schemaVersion: "1.0",
    generatedAt: now,
    platform: {
      name: config.platformName,
      topic: config.platformTopic,
      templateRepo: config.templateRepo,
      platformRepo: config.platformRepo,
    },
    games: [
      {
        id: config.templateRepo,
        repoUrl: `https://github.com/${config.templateRepo}`,
        playUrl: `https://${config.templateRepo.split("/")[0].toLowerCase()}.github.io/${config.templateRepo.split("/")[1]}/`,
        defaultLocale: "zh-CN",
        locales: {
          "zh-CN": {
            name: "信号节点（官方模板示例）",
            summary: "演示仓库隔离本地存档、存档导入导出与零后端局域网 WebRTC 联机的官方模板小游戏"
          },
          "en-US": {
            name: "Signal Grid (Official Template Demo)",
            summary: "Official starter mini-game demonstrating repo-isolated storage, save import/export, and serverless LAN WebRTC"
          }
        },
        logoUrl: "./assets/demo-logo.svg",
        modes: ["singleplayer", "lan"],
        players: { min: 1, max: 2 },
        tags: ["template", "puzzle", "coop", "starter"],
        features: { localSave: true, saveImportExport: true, cloudSave: false },
        stats: {
          stars: 42,
          forks: 12,
          watchers: 8,
          openIssues: 1,
          pushedAt: now,
          popularityScore: 155
        }
      },
      {
        id: "demo-studio/starlight-2048",
        repoUrl: "https://github.com/demo-studio/starlight-2048",
        playUrl: "https://demo-studio.github.io/starlight-2048/",
        defaultLocale: "zh-CN",
        locales: {
          "zh-CN": {
            name: "星光 2048",
            summary: "极简纯单机合成益智游戏，支持离线浏览器自动存档与 JSON 存档迁移"
          },
          "en-US": {
            name: "Starlight 2048",
            summary: "Minimalist single-player merge puzzle with repo-scoped local auto-save and JSON export"
          }
        },
        logoUrl: "./assets/demo-logo.svg",
        modes: ["singleplayer"],
        players: { min: 1, max: 1 },
        tags: ["puzzle", "casual", "offline"],
        features: { localSave: true, saveImportExport: true, cloudSave: false },
        stats: {
          stars: 128,
          forks: 19,
          watchers: 15,
          openIssues: 2,
          pushedAt: now,
          popularityScore: 427
        }
      }
    ]
  };
  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(seed, null, 2) + "\n", "utf-8");
  console.log(`[SEED] Wrote sample registry with ${seed.games.length} games to ${OUTPUT_PATH}`);
}

async function main() {
  if (process.argv.includes("--seed")) {
    writeSeedRegistry();
    return;
  }

  const token = process.env.GITHUB_TOKEN || "";
  const repos = await searchTaggedRepos(config.platformTopic, token, config.maxReposPerScan || 200);
  const games = [];
  const skipped = [];

  for (const repo of repos) {
    if (!repo.has_pages && !repo.homepage) {
      skipped.push({ repo: repo.full_name, reason: "GitHub Pages not enabled and no homepage URL." });
      continue;
    }
    const pagesUrl = resolvePagesUrl(repo);
    const fetched = await fetchManifestForRepo(repo, pagesUrl, token);
    if (!fetched) {
      skipped.push({ repo: repo.full_name, reason: `Missing ${config.manifestFile} at ${pagesUrl}` });
      continue;
    }
    const validation = validateManifest(fetched.manifest, {
      checkLocalFiles: false,
      expectedRepoId: repo.full_name,
    });
    if (!validation.valid) {
      skipped.push({ repo: repo.full_name, reason: "Invalid manifest", errors: validation.errors });
      continue;
    }
    const m = fetched.manifest;
    const entryUrl = m.entry ? resolveAssetUrl(pagesUrl, m.entry) : pagesUrl;
    games.push({
      id: m.id,
      repoUrl: repo.html_url,
      playUrl: entryUrl,
      defaultLocale: m.defaultLocale,
      locales: m.locales,
      logoUrl: resolveAssetUrl(pagesUrl, m.logo),
      modes: m.modes,
      players: m.players || null,
      tags: m.tags,
      features: m.features || {},
      ai: m.ai || null,
      stats: {
        stars: repo.stargazers_count || 0,
        forks: repo.forks_count || 0,
        watchers: repo.watchers_count || 0,
        openIssues: repo.open_issues_count || 0,
        pushedAt: repo.pushed_at || null,
        popularityScore: computePopularityScore(repo, config.popularityWeights || {}),
      },
    });
  }

  games.sort((a, b) => b.stats.popularityScore - a.stats.popularityScore);

  const registry = {
    schemaVersion: "1.0",
    generatedAt: new Date().toISOString(),
    platform: {
      name: config.platformName,
      topic: config.platformTopic,
      templateRepo: config.templateRepo,
      platformRepo: config.platformRepo,
    },
    games,
  };

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(registry, null, 2) + "\n", "utf-8");
  fs.writeFileSync(
    REPORT_PATH,
    JSON.stringify({ generatedAt: registry.generatedAt, indexedCount: games.length, skipped }, null, 2) + "\n",
    "utf-8"
  );
  console.log(`[OK] Indexed ${games.length} games (skipped ${skipped.length}).`);
}

main().catch((err) => {
  console.error("[FATAL]", err);
  process.exit(1);
});
