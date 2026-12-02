/* Public BoardGameMeta Lairs insert photos stay off the site.
   node tests/check-lairs-insert-photos.mjs */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];
function check(name, ok) {
  if (!ok) failures.push(name);
  console.log((ok ? "ok " : "FAIL ") + name);
}

const removed = [
  "insert-photos/lairs.json",
  "insert-photos/lairs/01-packed-box-top-view.webp",
  "insert-photos/lairs/02-all-trays-laid-out.webp",
  "insert-photos/lairs/03-yellow-player-tray-closeup.webp",
  "insert-photos/lairs/04-wall-trays.webp",
  "insert-photos/lairs/05-blue-doors-and-room-cards-tray.webp",
  "insert-photos/lairs/06-blue-round-module-tray.webp",
  "insert-photos/lairs/07-loot-bag-stands-and-cubes.jpg",
  "insert-photos/lairs/08-black-tokens-and-minis-tray.webp",
  "insert-photos/lairs/09-character-tray-open.webp",
  "insert-photos/lairs/10-character-tray-with-player-board.webp",
  "insert-photos/lairs/11-character-tray-in-box.webp",
  "insert-photos/lairs/12-box-layer-walls-trackers-hourglass.webp",
  "insert-photos/lairs/13-box-layer-room-tiles-and-stands.webp",
  "insert-photos/lairs/14-box-layer-player-trays.webp",
  "insert-photos/lairs/15-boards-tray-dungeon-map-sliding-in.webp",
  "insert-photos/lairs/16-boards-tray-dungeon-map-seated.webp",
  "insert-photos/lairs/17-boards-tray-player-screens.webp",
  "insert-photos/lairs/18-pads-and-pencils-tray.webp",
  "insert-photos/lairs/19-rulebooks-in-boards-tray.webp",
  "insert-photos/lairs/20-box-top-pads-and-markers.webp",
  "insert-photos/lairs/21-empty-optional-board-trays.jpg"
];
const credit = "Insert and photos by BoardGameMeta";
const href = "https://www.boardgamemeta.com/products/lairs-w-all-expansions-organizer-insert";

removed.forEach(function (rel) {
  check("removed " + rel, !fs.existsSync(path.join(root, rel)));
});
check("no insert-photos directory", !fs.existsSync(path.join(root, "insert-photos")));

function walk(dir, out) {
  if (!fs.existsSync(dir)) return out;
  fs.readdirSync(dir, { withFileTypes: true }).forEach(function (entry) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  });
  return out;
}

const scanned = ["index.html", "sw.js", "components.json", "docs"].map(function (rel) {
  return path.join(root, rel);
});
const files = [];
scanned.forEach(function (full) {
  if (!fs.existsSync(full)) return;
  const stat = fs.statSync(full);
  if (stat.isDirectory()) walk(full, files);
  else files.push(full);
});
const publicText = files.map(function (full) { return fs.readFileSync(full, "utf8"); }).join("\n");
check("public files omit the BoardGameMeta credit", !publicText.includes(credit));
check("public files omit the BoardGameMeta product url", !publicText.includes(href) && !publicText.includes("boardgamemeta.com"));

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const endAt = html.indexOf('chapterShell("end-chapter"');
const endChunk = html.slice(endAt, html.indexOf("/* --- Main detail markup --- */", endAt));
const paintAt = html.indexOf("function paintInsertPhotos");
const paint = html.slice(paintAt, html.indexOf("function writePackUnlock", paintAt));
check("end chapter has no put-away gallery",
  endChunk.includes('chapterSlot("end-text"') &&
  endChunk.includes('chapterSlot("scoring-text"') &&
  !endChunk.includes('chapterSlot("put-away-photos"') &&
  !endChunk.includes("Put it away") &&
  !endChunk.includes("insert-photos"));
check("missing spec clears the gallery",
  paint.includes("if (!items.length)") &&
  paint.includes("clearInsertPhotoSlot()") &&
  paint.includes("ensurePutAwayPublic()") &&
  !paint.includes(credit) &&
  !paint.includes("boardgamemeta.com"));

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const fetchAt = sw.indexOf('self.addEventListener("fetch"');
const respondAt = sw.indexOf("respondWith", fetchAt);
const originAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const early = sw.slice(fetchAt, respondAt);
check("other origins return before respondWith", fetchAt > 0 && originAt > fetchAt && originAt < respondAt);
check("skips /put-away/ and does not special-case /insert-photos/",
  early.includes('if (url.pathname.indexOf("/put-away/") !== -1) return;') && !sw.includes("/insert-photos/"));

if (failures.length) {
  console.error(failures.length + " failed");
  process.exit(1);
}
console.log("check-lairs-insert-photos ok");
