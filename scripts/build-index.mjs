#!/usr/bin/env node
/**
 * Build index.json, the format-1 plugin market index for this repository.
 *
 * Run it after any change to a plugin directory or to scripts/index-plugins.json:
 *   node scripts/build-index.mjs          # rewrite index.json
 *   node scripts/build-index.mjs --check  # fail when index.json is stale (for CI and review)
 *
 * Inputs:
 *   scripts/index-plugins.json       display metadata and install source per plugin directory
 *   scripts/index-publish-times.json npm publish time (Unix seconds) per name@version
 *   <plugin dir>/package.json        name, version, engines.dsh, icon, author, repository, homepage
 *
 * The npm publish times are recorded rather than fetched so the build works offline and stays reproducible.
 * Refresh them with `npm view <name> time --json` when a plugin moves to a new version.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const INDEX_PATH = join(root, "index.json");
const RAW_BASE = "https://raw.githubusercontent.com/Sunlight-Bulling/dsh-plugins/main/";
const MAX_INLINE_ICON_BYTES = 32 * 1024;
const MIME = { ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp" };
const SEMVER = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-(?:\d*[a-zA-Z-][0-9a-zA-Z-]*|\d+)(?:\.(?:\d*[a-zA-Z-][0-9a-zA-Z-]*|\d+))*)?(?:\+[0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*)?$/u;

const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();

function webRepository(repository) {
  if (repository === undefined) return undefined;
  const url = typeof repository === "string" ? repository : repository.url;
  const directory = typeof repository === "object" ? repository.directory : undefined;
  if (typeof url !== "string") return undefined;
  const page = url
    .replace(/^git\+/, "")
    .replace(/^git@github\.com:/, "https://github.com/")
    .replace(/\.git$/, "")
    .replace(/^ssh:\/\/git@/, "https://");
  if (!/^https?:\/\//.test(page)) return undefined;
  return directory === undefined ? { url: page } : { url: page, directory };
}

function homepageOf(pkg) {
  const value = pkg.homepage;
  if (typeof value === "string" && /^https?:\/\//.test(value)) return value;
  return undefined;
}

function iconOf(dir, iconPath) {
  if (typeof iconPath !== "string" || iconPath === "") return undefined;
  const relative = iconPath.replace(/^\.\//, "");
  const absolute = join(root, dir, relative);
  if (!existsSync(absolute)) return undefined;
  const mime = MIME[relative.slice(relative.lastIndexOf(".")).toLowerCase()];
  if (mime === undefined) return undefined;
  const bytes = readFileSync(absolute);
  // A Git index source requires an absolute HTTPS icon; small icons travel inline instead.
  if (bytes.length <= MAX_INLINE_ICON_BYTES) return `data:${mime};base64,${bytes.toString("base64")}`;
  return RAW_BASE + encodeURI(dir.replaceAll("\\", "/") + "/" + relative);
}

const manifest = JSON.parse(readFileSync(join(root, "scripts", "index-plugins.json"), "utf8"));
const publishTimes = JSON.parse(readFileSync(join(root, "scripts", "index-publish-times.json"), "utf8"));
const problems = [];
const plugins = [];
const names = new Set();

for (const entry of manifest.plugins) {
  const dir = entry.dir;
  const pkgPath = join(root, dir, "package.json");
  if (!existsSync(pkgPath)) { problems.push(`${dir}: package.json is missing`); continue; }
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
  if (typeof pkg.name !== "string" || typeof pkg.version !== "string") { problems.push(`${dir}: package.json lacks name or version`); continue; }
  if (names.has(pkg.name)) { problems.push(`${dir}: ${pkg.name} is listed twice`); continue; }
  names.add(pkg.name);

  let version;
  if (entry.source === "npm") {
    const key = `${pkg.name}@${pkg.version}`;
    const publishTimestamp = publishTimes[key];
    if (publishTimestamp === undefined) { problems.push(`${dir}: no publish time recorded for ${key}; add it to scripts/index-publish-times.json`); continue; }
    version = { version: pkg.version, publishTimestamp, source: { type: "npm" } };
  } else if (entry.source === "git") {
    const commit = git("log", "-1", "--format=%H", "--", dir);
    const publishTimestamp = Number(git("log", "-1", "--format=%ct", "--", dir));
    if (!/^[0-9a-f]{40}$/u.test(commit)) {
      problems.push(`${dir}: no commit contains this directory yet; commit the plugin first, then rebuild the index`);
      continue;
    }
    if (git("status", "--porcelain", "--", dir) !== "") {
      problems.push(`${dir}: uncommitted changes; commit the plugin, then rebuild the index so the pinned commit carries them`);
      continue;
    }
    version = {
      version: pkg.version,
      publishTimestamp,
      source: { type: "git", url: "https://github.com/Sunlight-Bulling/dsh-plugins", commit, path: dir.replaceAll("\\", "/") },
    };
  } else {
    problems.push(`${dir}: unknown source ${JSON.stringify(entry.source)}`);
    continue;
  }
  if (typeof pkg.engines?.dsh === "string") version.engines = { dsh: pkg.engines.dsh };

  const plugin = {
    name: pkg.name,
    title: entry.title,
    description: entry.description,
    versions: [version],
    metadata: { category: entry.category, labels: entry.labels ?? [] },
  };
  const icon = iconOf(dir, pkg.icon);
  if (icon !== undefined) plugin.icon = icon;
  const author = typeof pkg.author === "string" ? pkg.author : pkg.author?.name;
  if (typeof author === "string" && author !== "") plugin.author = author;
  const homepage = homepageOf(pkg);
  if (homepage !== undefined) plugin.homepage = homepage;
  const repository = webRepository(pkg.repository);
  if (repository !== undefined) plugin.repository = repository;
  plugins.push(plugin);
}

/** Format-1 rules this repository can check without the DSH installation. */
function validate(index) {
  const found = [];
  if (index.format !== 1) found.push("$.format must be 1");
  if (!Array.isArray(index.plugins) || index.plugins.length === 0) found.push("$.plugins must be a non-empty array");
  const seen = new Set();
  for (const [position, plugin] of index.plugins.entries()) {
    const at = `$.plugins[${String(position)}]`;
    if (seen.has(plugin.name)) found.push(`${at}.name duplicates ${plugin.name}`);
    seen.add(plugin.name);
    if (!Array.isArray(plugin.versions) || plugin.versions.length === 0) found.push(`${at}.versions must be a non-empty array`);
    for (const [i, version] of (plugin.versions ?? []).entries()) {
      const vAt = `${at}.versions[${String(i)}]`;
      if (!SEMVER.test(version.version)) found.push(`${vAt}.version must be an exact SemVer version`);
      if (!Number.isInteger(version.publishTimestamp) || version.publishTimestamp < 0) found.push(`${vAt}.publishTimestamp must be integer Unix seconds`);
      if (version.source?.type === "npm") {
        if (version.source.registry !== undefined && !/^https?:\/\//.test(version.source.registry)) found.push(`${vAt}.source.registry must be an http(s) URL`);
      } else if (version.source?.type === "git") {
        if (!/^[0-9a-f]{40}$/u.test(version.source.commit ?? "")) found.push(`${vAt}.source.commit must be a lowercase 40-hex commit`);
        if (!/^https:\/\/[^/]+\/[^/]+\/[^/]+/u.test(version.source.url ?? "")) found.push(`${vAt}.source.url must be an https repository URL`);
      } else {
        found.push(`${vAt}.source.type must be "npm" or "git"`);
      }
    }
    if (plugin.icon !== undefined && !plugin.icon.startsWith("data:") && !/^https:\/\//u.test(plugin.icon)) {
      found.push(`${at}.icon must be an inline data URL or an absolute https URL (Git index sources require it)`);
    }
    if (plugin.metadata?.category !== undefined && !Object.hasOwn(index.metadata?.categories ?? {}, plugin.metadata.category)) {
      found.push(`${at}.metadata.category references an undeclared category`);
    }
  }
  return found;
}

if (problems.length > 0) {
  for (const problem of problems) console.error(`index: ${problem}`);
  process.exit(1);
}

const index = {
  format: 1,
  title: { zh: "Sunlight 的 DSH 插件集", en: "Sunlight DSH plugins" },
  description: {
    zh: "本仓库收录的 DSH 插件，按 desktop / web profile 分组；含针对 DSH 0.3.0-rc 系列的本地适配版本。",
    en: "The DSH plugins in this repository, grouped by desktop and web profile, including local adaptations for DSH 0.3.0-rc.",
  },
  metadata: {
    categories: {
      desktop: { title: { zh: "桌面端（desktop profile）", en: "Desktop (desktop profile)" } },
      web: { title: { zh: "Web 端（web profile）", en: "Web (web profile)" } },
    },
    labels: {
      official: { title: { zh: "官方包", en: "Official" } },
      adapted: { title: { zh: "本地适配", en: "Locally adapted" } },
      local: { title: { zh: "本地插件", en: "Local plugin" } },
    },
  },
  plugins,
};

const invalid = validate(index);
if (invalid.length > 0) {
  for (const problem of invalid) console.error(`index: ${problem}`);
  process.exit(1);
}

const text = `${JSON.stringify(index, null, 2)}\n`;
const check = process.argv.includes("--check");
if (check) {
  const current = existsSync(INDEX_PATH) ? readFileSync(INDEX_PATH, "utf8") : "";
  if (current !== text) {
    console.error("index: index.json is stale; run `node scripts/build-index.mjs` and commit the result");
    process.exit(1);
  }
  console.log(`index.json is up to date: ${String(plugins.length)} plugins`);
} else {
  writeFileSync(INDEX_PATH, text, "utf8");
  console.log(`index.json: ${String(plugins.length)} plugins, ${String(Math.round(statSync(INDEX_PATH).size / 1024))} KiB`);
}