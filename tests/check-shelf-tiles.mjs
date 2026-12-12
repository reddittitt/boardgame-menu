/* Shelf tile restyle: wood palette scope and accent contrast. Run: node tests/check-shelf-tiles.mjs */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];

function assert(cond, message) {
  if (!cond) failures.push(message);
}

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

const shelves = read("shelves.js");
const index = read("index.html");
const night = read("game-night.css");
const sw = read("sw.js");
const version = "2026.11.21.109";

assert(sw.includes('var VERSION = "' + version + '";'), "service worker version is 107");
assert(shelves.includes("shelves-tiles"), "tile grid");
assert(shelves.includes("shelves-tile-type"), "typographic custom tiles");
assert(!shelves.includes("innerHTML"), "no innerHTML");
assert(!/\bBorrow\b/.test(shelves), "no Borrow control");
assert(shelves.includes("My loans"), "owner loans card");
assert(shelves.includes(">On loan<") || shelves.includes("\"On loan\""), "own tile on-loan tag");
function fnBody(source, name) {
  const start = source.indexOf("function " + name + "(");
  const next = source.indexOf("\n  function ", start + 10);
  return source.slice(start, next === -1 ? source.length : next);
}
["paintDetail", "paintFriends"].forEach(function (name) {
  const body = fnBody(shelves, name);
  assert(body.startsWith("function " + name), name + " found");
  assert(!/loan|LENT|Returned|borrowerName|Mark lent|Available/.test(body), name + " shows loan state");
});
assert(index.includes("window.BGQ_HIDE_ACCOUNT_NAV = true;"), "account nav stays hidden");

assert(shelves.includes("--sh-wood-bg:#15100d"), "shelf wood background");
assert(shelves.includes("--sh-wood-card:#241812"), "shelf wood card");
assert(shelves.includes("--sh-wood-brand:#d1a15b"), "shelf wood brand");
assert(shelves.includes("--sh-wood-accent:#e9b66a"), "shelf wood accent");
assert(shelves.includes(":root[data-theme='darkwood'] .shelves-tile"), "wood selector shelves-tile");
assert(shelves.includes(":root[data-theme='darkwood'] .shelves-person"), "wood selector shelves-person");
assert(
  shelves.includes(".shelves-tile button[aria-pressed='true']{background:var(--accent,#007aff);color:#15100d"),
  "accent fill uses dark text"
);
assert(
  shelves.includes(":root[data-theme='darkwood'] .shelves-tile button[aria-pressed='true']{background:var(--sh-wood-accent);color:var(--sh-wood-bg)"),
  "darkwood accent fill uses the wood background for text"
);
assert(!shelves.includes("color:#fff") && !shelves.includes("color:#ffffff"), "shelf accent text is not white");

const woodSelectors = [
  ':root[data-theme="darkwood"] .catalog-facet[data-facet="whose"] .filter-chip',
  ':root[data-theme="darkwood"] .group-ratings-list li',
  ':root[data-theme="darkwood"] .play-tonight-chip[data-facet="who"]',
  ':root[data-theme="darkwood"] .pick-chip[data-pick-facet="who"]'
];
woodSelectors.forEach(function (selector) {
  assert(index.includes(selector), "missing wood selector " + selector);
});
assert(night.includes(':root[data-theme="darkwood"] .gn-chip[data-facet="who"]'), "wood selector game night whose chip");
assert(index.includes("--sh-wood-bg:#15100d") && index.includes("--sh-wood-accent:#e9b66a"), "home wood tokens");
assert(index.includes("color:var(--sh-wood-bg)"), "whose and ratings accent text uses wood background");
assert(night.includes("color:var(--sh-wood-bg)"), "game night whose accent text uses wood background");
assert(!index.includes(':root[data-theme="darkwood"] .card {'), "catalog cards are not wood");
assert(!index.includes(':root[data-theme="darkwood"] a.card'), "catalog links are not wood");

const sharedStart = index.indexOf(':root[data-look="hig"][data-theme="dark"]');
const sharedEnd = index.indexOf("}", sharedStart);
const shared = index.slice(sharedStart, sharedEnd);
assert(shared.includes('[data-theme="darkwood"]') && shared.includes('[data-theme="neongrid"]'), "shared dark themes stay grouped");
assert(shared.includes("--bg:#000000") && shared.includes("--accent:#0a84ff"), "shared hig dark surfaces stay black and blue");
assert(!shared.includes("#15100d") && !shared.includes("#d1a15b") && !shared.includes("#241812"), "shared hig block has no wood colors");

const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
assert(fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt, "origin guard precedes respondWith");

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("shelf tiles checks passed");
