#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const ALLOWED_MODES = new Set(["singleplayer", "lan"]);
const REPO_ID_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const LOCALE_RE = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;
const TAG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function validateManifest(manifest, options = {}) {
  const { checkLocalFiles = false, baseDir = process.cwd(), expectedRepoId = null } = options;
  const errors = [];
  const warnings = [];

  if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) {
    return { valid: false, errors: ["Manifest root must be a JSON object."], warnings };
  }

  if (manifest.manifestVersion !== "1.0") {
    errors.push(`manifestVersion must be "1.0" (got ${JSON.stringify(manifest.manifestVersion)}).`);
  }

  if (typeof manifest.id !== "string" || !REPO_ID_RE.test(manifest.id)) {
    errors.push(`id must match "<owner>/<repo>" (got ${JSON.stringify(manifest.id)}).`);
  } else if (expectedRepoId && manifest.id.toLowerCase() !== expectedRepoId.toLowerCase()) {
    warnings.push(`id "${manifest.id}" differs from repository "${expectedRepoId}".`);
  }

  if (typeof manifest.defaultLocale !== "string" || !LOCALE_RE.test(manifest.defaultLocale)) {
    errors.push(`defaultLocale must be a valid BCP-47 locale string (got ${JSON.stringify(manifest.defaultLocale)}).`);
  }

  if (!manifest.locales || typeof manifest.locales !== "object" || Array.isArray(manifest.locales)) {
    errors.push("locales must be a non-empty object keyed by locale code.");
  } else {
    const localeKeys = Object.keys(manifest.locales);
    if (localeKeys.length === 0) {
      errors.push("locales must contain at least one locale entry.");
    }
    if (manifest.defaultLocale && !manifest.locales[manifest.defaultLocale]) {
      errors.push(`defaultLocale "${manifest.defaultLocale}" is missing from locales.`);
    }
    for (const [code, entry] of Object.entries(manifest.locales)) {
      if (!LOCALE_RE.test(code)) {
        errors.push(`Invalid locale key "${code}".`);
      }
      if (!entry || typeof entry !== "object") {
        errors.push(`locales["${code}"] must be an object.`);
        continue;
      }
      if (typeof entry.name !== "string" || entry.name.trim().length === 0 || entry.name.length > 80) {
        errors.push(`locales["${code}"].name must be a non-empty string (<= 80 chars).`);
      }
      if (typeof entry.summary !== "string" || entry.summary.trim().length === 0 || entry.summary.length > 240) {
        errors.push(`locales["${code}"].summary must be a non-empty string (<= 240 chars).`);
      }
    }
    if (localeKeys.length === 1) {
      warnings.push("Only one locale provided; adding both 'zh-CN' and 'en-US' is recommended.");
    }
  }

  if (typeof manifest.logo !== "string" || manifest.logo.trim().length === 0) {
    errors.push("logo must be a non-empty relative path or HTTPS URL.");
  } else if (checkLocalFiles && !/^https?:\/\//i.test(manifest.logo)) {
    const logoPath = path.resolve(baseDir, manifest.logo);
    if (!fs.existsSync(logoPath)) {
      errors.push(`logo file not found at "${manifest.logo}" (resolved: ${logoPath}).`);
    }
  }

  if (!Array.isArray(manifest.modes) || manifest.modes.length === 0) {
    errors.push('modes must be a non-empty array containing "singleplayer" and/or "lan".');
  } else {
    const seen = new Set();
    for (const mode of manifest.modes) {
      if (!ALLOWED_MODES.has(mode)) {
        errors.push(`Invalid mode ${JSON.stringify(mode)}. Allowed: "singleplayer", "lan".`);
      }
      if (seen.has(mode)) {
        errors.push(`Duplicate mode "${mode}" in modes.`);
      }
      seen.add(mode);
    }
  }

  if (!Array.isArray(manifest.tags) || manifest.tags.length === 0 || manifest.tags.length > 8) {
    errors.push("tags must be an array of 1 to 8 lowercase kebab-case strings.");
  } else {
    const seen = new Set();
    for (const tag of manifest.tags) {
      if (typeof tag !== "string" || !TAG_RE.test(tag) || tag.length > 24) {
        errors.push(`Invalid tag ${JSON.stringify(tag)}. Must be lowercase kebab-case (<= 24 chars).`);
      }
      if (seen.has(tag)) {
        errors.push(`Duplicate tag "${tag}" in tags.`);
      }
      seen.add(tag);
    }
  }

  if (manifest.entry !== undefined) {
    if (typeof manifest.entry !== "string" || manifest.entry.trim().length === 0) {
      errors.push("entry must be a non-empty string when provided.");
    } else if (checkLocalFiles && !/^https?:\/\//i.test(manifest.entry)) {
      const entryPath = path.resolve(baseDir, manifest.entry);
      if (!fs.existsSync(entryPath)) {
        errors.push(`entry file not found at "${manifest.entry}".`);
      }
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}

// CLI execution
if (import.meta.url === `file://${process.argv[1]}`) {
  const target = process.argv[2] || "./game.manifest.json";
  if (target === "--help" || target === "-h") {
    console.log("Usage: node validate-manifest.mjs [path/to/game.manifest.json]");
    process.exit(0);
  }
  const absPath = path.resolve(process.cwd(), target);
  if (!fs.existsSync(absPath)) {
    console.error(`[ERROR] File not found: ${absPath}`);
    process.exit(1);
  }
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(absPath, "utf-8"));
  } catch (err) {
    console.error(`[ERROR] Invalid JSON in ${absPath}: ${err.message}`);
    process.exit(1);
  }
  const result = validateManifest(parsed, {
    checkLocalFiles: true,
    baseDir: path.dirname(absPath),
  });
  for (const w of result.warnings) console.warn(`[WARN] ${w}`);
  if (!result.valid) {
    for (const e of result.errors) console.error(`[ERROR] ${e}`);
    process.exit(1);
  }
  console.log(`[OK] Manifest valid: ${parsed.id} (${Object.keys(parsed.locales).join(", ")})`);
}
