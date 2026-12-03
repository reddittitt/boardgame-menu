/* Prefetch BoardGameGeek "fans also like" recs for catalog games.

   Public JSON only: https://api.geekdo.com/api/geekitem/recs
   No token. Nothing is scraped from the HTML recommend page.
   Run: node scripts/fetch-similar-games.mjs
*/
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "data", "similar");
const progressPath = "/tmp/similar-games-progress.json";
const STORE_CAP = 12;
const WORKERS = 3;
const GAP_MS = 300;
const HREF_RE = /^\/boardgame\/\d+\/[a-z0-9-]+$/i;
const IMAGE_RE = /^https:\/\/cf\.geekdo-images\.com\/[A-Za-z0-9_@./:=()+-]+$/;

function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[:'"]/g, "")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function loadCatalog() {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const match = html.match(/<script id="games-json"[^>]*>([\s\S]*?)<\/script>/);
  if (!match) throw new Error("games-json block missing");
  return JSON.parse(match[1]);
}

function catalogIds() {
  const json = loadCatalog();
  const ids = [];
  const seen = new Set();
  const inCatalog = new Set();
  const slugById = {};
  (json.names || []).forEach(function (name) {
    const slug = slugify(name);
    const entry = json.enrich && json.enrich[slug];
    const id = entry && entry.bggId ? String(entry.bggId) : "";
    if (!/^\d+$/.test(id) || seen.has(id)) return;
    seen.add(id);
    inCatalog.add(id);
    ids.push(id);
    slugById[id] = slug;
  });
  return { ids, inCatalog, slugById };
}

function sleep(ms) {
  return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

function imageOf(rec) {
  const image = rec && rec.image;
  const src = image && (image["src@2x"] || image.src);
  if (typeof src !== "string") return "";
  return IMAGE_RE.test(src) ? src : "";
}

function keepRec(rec, sourceId, inCatalog) {
  const item = rec && rec.item;
  if (!item) return null;
  const id = String(item.id || "").trim();
  const href = String(item.href || "").trim();
  const name = String(item.name || "").replace(/\s+/g, " ").trim();
  if (!/^\d+$/.test(id) || id === sourceId) return { skip: "self" };
  if (href.startsWith("/boardgameexpansion/")) return { skip: "expansion" };
  if (!HREF_RE.test(href)) return { skip: "href" };
  if (!name || name.length > 180) return { skip: "name" };
  const row = { id: id, name: name, href: href };
  if (!inCatalog.has(id)) {
    const image = imageOf(rec);
    if (image) row.image = image;
  }
  return { row: row };
}

async function fetchRecs(id) {
  const url = "https://api.geekdo.com/api/geekitem/recs?objectid=" + id + "&objecttype=thing";
  let last = "no response";
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          Accept: "application/json",
          "User-Agent": "bgquick-similar-games/1.0 (static prefetch for bgquick.com)"
        }
      });
      if (res.status === 429 || res.status >= 500) {
        last = "status " + res.status;
        await sleep(1000 * attempt);
        continue;
      }
      if (res.status === 404) return [];
      if (!res.ok) {
        last = "status " + res.status;
        await sleep(800 * attempt);
        continue;
      }
      const data = await res.json();
      return Array.isArray(data && data.recs) ? data.recs : [];
    } catch (err) {
      last = err && err.message ? err.message : "fetch failed";
      await sleep(800 * attempt);
    }
  }
  throw new Error(last);
}

function loadProgress() {
  if (!fs.existsSync(progressPath)) return { byId: {}, errors: {}, skips: { expansion: 0, href: 0, self: 0, name: 0 } };
  const saved = JSON.parse(fs.readFileSync(progressPath, "utf8"));
  saved.byId = saved.byId || {};
  saved.errors = saved.errors || {};
  saved.skips = saved.skips || { expansion: 0, href: 0, self: 0, name: 0 };
  return saved;
}

function saveProgress(progress) {
  fs.writeFileSync(progressPath, JSON.stringify(progress));
}

const { ids, inCatalog, slugById } = catalogIds();
const progress = loadProgress();
let finished = Object.keys(progress.byId).length;
console.log("catalog " + ids.length + ", already stored " + finished);

async function one(id) {
  if (Object.prototype.hasOwnProperty.call(progress.byId, id)) return;
  await sleep(GAP_MS);
  const recs = await fetchRecs(id);
  const kept = [];
  const seen = new Set();
  recs.forEach(function (rec) {
    if (kept.length >= STORE_CAP) return;
    const result = keepRec(rec, id, inCatalog);
    if (!result) return;
    if (result.skip) {
      progress.skips[result.skip] = (progress.skips[result.skip] || 0) + 1;
      return;
    }
    if (seen.has(result.row.id)) return;
    seen.add(result.row.id);
    kept.push(result.row);
  });
  progress.byId[id] = kept;
  delete progress.errors[id];
  finished += 1;
  if (finished % 25 === 0) {
    saveProgress(progress);
    console.log("stored " + finished + "/" + ids.length);
  }
}

let cursor = 0;
async function worker() {
  while (cursor < ids.length) {
    const id = ids[cursor++];
    try {
      await one(id);
    } catch (err) {
      progress.errors[id] = err && err.message ? err.message : "failed";
      console.error("failed " + id + " " + progress.errors[id]);
    }
  }
}

await Promise.all(Array.from({ length: WORKERS }, worker));
saveProgress(progress);

const missing = ids.filter(function (id) { return !Object.prototype.hasOwnProperty.call(progress.byId, id); });
if (missing.length) {
  console.error("missing " + missing.length + " ids, not writing " + outDir);
  process.exit(1);
}

fs.mkdirSync(outDir, { recursive: true });
let bytes = 0;
ids.forEach(function (id) {
  const slug = slugById[id];
  if (!slug) throw new Error("no slug for " + id);
  const file = path.join(outDir, slug + ".json");
  const text = JSON.stringify(progress.byId[id]) + "\n";
  fs.writeFileSync(file, text);
  bytes += text.length;
});
const meta = {
  source: "https://api.geekdo.com/api/geekitem/recs",
  objecttype: "thing",
  fetched: "2026-12-03",
  order: "BoardGameGeek fans-also-like order",
  omitted: "Source game, /boardgameexpansion/ links, and any href that is not /boardgame/{id}/{slug}. Marketing taglines are not stored. At most 12 recs per game; the page shows 6."
};
fs.writeFileSync(path.join(outDir, "_meta.json"), JSON.stringify(meta, null, 2) + "\n");
const monolith = path.join(root, "data", "similar-games.json");
if (fs.existsSync(monolith)) fs.unlinkSync(monolith);
const empty = ids.filter(function (id) { return progress.byId[id].length === 0; }).length;
const withRecs = ids.length - empty;
console.log(JSON.stringify({
  games: ids.length,
  withRecs: withRecs,
  empty: empty,
  errors: Object.keys(progress.errors).length,
  skips: progress.skips,
  bytes: bytes
}, null, 2));
