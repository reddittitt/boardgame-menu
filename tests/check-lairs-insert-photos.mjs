/* Public BoardGameMeta Lairs insert gallery.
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

const credit = "Insert and photos by BoardGameMeta";
const href = "https://www.boardgamemeta.com/products/lairs-w-all-expansions-organizer-insert";
const photos = [
  ["lairs/01-packed-box-top-view.webp", "Packed box, top view"],
  ["lairs/02-all-trays-laid-out.webp", "All trays laid out"],
  ["lairs/03-yellow-player-tray-closeup.webp", "Yellow player tray closeup"],
  ["lairs/04-wall-trays.webp", "Wall trays"],
  ["lairs/05-blue-doors-and-room-cards-tray.webp", "Blue doors and room cards tray"],
  ["lairs/06-blue-round-module-tray.webp", "Blue round module tray"],
  ["lairs/07-loot-bag-stands-and-cubes.jpg", "Loot bag, stands, and cubes"],
  ["lairs/08-black-tokens-and-minis-tray.webp", "Black tokens and minis tray"],
  ["lairs/09-character-tray-open.webp", "Character tray open"],
  ["lairs/10-character-tray-with-player-board.webp", "Character tray with player board"],
  ["lairs/11-character-tray-in-box.webp", "Character tray in the box"],
  ["lairs/12-box-layer-walls-trackers-hourglass.webp", "Box layer: walls, trackers, and hourglass"],
  ["lairs/13-box-layer-room-tiles-and-stands.webp", "Box layer: room tiles and stands"],
  ["lairs/14-box-layer-player-trays.webp", "Box layer: player trays"],
  ["lairs/15-boards-tray-dungeon-map-sliding-in.webp", "Boards tray, dungeon map sliding in"],
  ["lairs/16-boards-tray-dungeon-map-seated.webp", "Boards tray, dungeon map seated"],
  ["lairs/17-boards-tray-player-screens.webp", "Boards tray, player screens"],
  ["lairs/18-pads-and-pencils-tray.webp", "Pads and pencils tray"],
  ["lairs/19-rulebooks-in-boards-tray.webp", "Rulebooks in the boards tray"],
  ["lairs/20-box-top-pads-and-markers.webp", "Box top, pads and markers"],
  ["lairs/21-empty-optional-board-trays.jpg", "Empty optional board trays"]
];
const owners = ["Cody", "Zeek", "Tim", "John", "Ryan", "Andrew"];

const metaPath = path.join(root, "insert-photos", "lairs.json");
check("insert-photos/lairs.json exists", fs.existsSync(metaPath));
const raw = fs.existsSync(metaPath) ? fs.readFileSync(metaPath, "utf8") : "";
const meta = raw ? JSON.parse(raw) : {};
check("credit", meta.credit === credit);
check("href", meta.href === href);
const urls = raw.match(/https?:\/\/[^\s"']+/g) || [];
check("only the BoardGameMeta product url", urls.length === 1 && urls[0] === href);
check("names nobody", owners.every((name) => !new RegExp("\\b" + name + "\\b", "i").test(raw)));
check("exactly 21 photos", Array.isArray(meta.photos) && meta.photos.length === 21);

photos.forEach((expected, i) => {
  const photo = meta.photos && meta.photos[i];
  const [src, caption] = expected;
  check("photo " + (i + 1) + " order", !!photo && photo.src === src && photo.caption === caption);
  check("photo " + (i + 1) + " alt", !!photo && photo.alt === "Lairs insert: " + caption);
  const file = path.join(root, "insert-photos", src);
  const exists = fs.existsSync(file) && fs.statSync(file).isFile();
  check("photo " + (i + 1) + " file", exists && fs.statSync(file).size > 8000);
  if (!exists) return;
  const bytes = fs.readFileSync(file);
  const webp = bytes.length > 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
  const jpeg = bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const ext = path.extname(src).toLowerCase();
  check("photo " + (i + 1) + " webp or jpeg", (ext === ".webp" && webp) || (ext === ".jpg" && jpeg) || (ext === ".jpeg" && jpeg));
  check("photo " + (i + 1) + " filename names nobody", owners.every((name) => !new RegExp("\\b" + name + "\\b", "i").test(src)));
});

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const endAt = html.indexOf('chapterShell("end-chapter"');
const endChunk = html.slice(endAt, html.indexOf("/* --- Main detail markup --- */", endAt));
const ensureAt = html.indexOf("function ensurePutAwayPublic");
const paintAt = html.indexOf("function paintInsertPhotos");
const guideAt = html.indexOf("function mountPutAwayGuide");
const ensure = html.slice(ensureAt, paintAt);
const paint = html.slice(paintAt, html.indexOf("function writePackUnlock", paintAt));
const guide = html.slice(guideAt, html.indexOf("function revealPieceJump", guideAt));
check("loads insert-photos", html.includes("function loadInsertPhotoSpec") && html.includes('"/insert-photos/"') && html.includes('cache: "no-store"'));
check("end chapter has no put-away gallery",
  endChunk.includes('chapterSlot("end-text"') &&
  endChunk.includes('chapterSlot("scoring-text"') &&
  !endChunk.includes('chapterSlot("put-away-photos"') &&
  !endChunk.includes("Put it away") &&
  !endChunk.includes("insert-photos"));
check("one public put-away section", html.split('className = "pack-away put-away-public"').length - 1 === 1);
check("public section is the page-bottom put-away",
  ensure.includes('section.className = "pack-away put-away-public"') &&
  ensure.includes('section.id = "put-it-away"') &&
  ensure.includes('heading.textContent = "Put it away"') &&
  ensure.includes("body.appendChild(section)") &&
  ensure.includes(".piece-check") &&
  ensure.includes('.pack-away:not(.put-away-public)'));
check("gallery mounts in that section",
  paint.includes("ensurePutAwayPublic()") &&
  paint.includes('slot.id = "put-away-photos"') &&
  paint.includes('class="insert-photos"') &&
  paint.includes("section.appendChild(slot)") &&
  paint.includes("revealPutAwayJump") &&
  !paint.includes("insert-photos-title") &&
  !paint.includes('id="put-it-away"') &&
  !paint.includes(">Put it away<"));
check("checklist rebuild keeps the gallery",
  guide.includes("ensurePutAwayPublic()") &&
  guide.includes('section.querySelector("#put-away-photos")') &&
  guide.includes("pack-away-title") &&
  !guide.includes("section.innerHTML"));

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const fetchAt = sw.indexOf('self.addEventListener("fetch"');
const respondAt = sw.indexOf("respondWith", fetchAt);
const originAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const early = sw.slice(fetchAt, respondAt);
check("other origins return before respondWith", fetchAt > 0 && originAt > fetchAt && originAt < respondAt);
check("skips /put-away/ and not /insert-photos/", early.includes('if (url.pathname.indexOf("/put-away/") !== -1) return;') && !sw.includes("/insert-photos/"));

if (failures.length) {
  console.error(failures.length + " failed");
  process.exit(1);
}
console.log("check-lairs-insert-photos ok");
