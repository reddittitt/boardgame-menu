/* Similar-game snapshot. Run: node tests/check-similar-games.mjs */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { cardsFor, loadSimilarModel, SIMILAR_CAP } from "./similar-expect.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const failures = [];

function assert(cond, message) {
  if (!cond) failures.push(message);
}

const model = loadSimilarModel();
const similar = model.similar;
const HREF_RE = /^\/boardgame\/\d+\/[a-z0-9-]+$/i;
const IMAGE_RE = /^https:\/\/cf\.geekdo-images\.com\/[A-Za-z0-9_@./:=()+-]+$/;

assert(similar.source === "https://api.geekdo.com/api/geekitem/recs", "recs source");
assert(similar.objecttype === "thing", "recs object type");
assert(similar.byId && typeof similar.byId === "object", "recs by id");
assert(!html.includes("api.geekdo.com"), "page does not call the geekdo API");
assert(!html.includes("xmlapi2"), "page does not call xmlapi2");
assert(!html.includes("geekitem/recs"), "page does not request recs");
assert(html.includes("You may also enjoy"), "section title");
assert(html.includes("Not in a collection"), "unowned marker");
assert(html.includes("BGG fans also like"), "BGG citation");
assert(html.includes('"/data/similar/"'), "page reads one rec file per game");
assert(!html.includes("similar-games.json"), "page does not fetch the monolith");
assert(!sw.includes("similar-games.json"), "shell does not precache the monolith");
assert(!sw.includes("./data/similar/"), "shell does not precache every rec shard");
const renderAt = html.indexOf("function render()");
const renderBody = html.slice(renderAt, html.indexOf("closeRulebookViewer", renderAt));
assert(renderBody.includes("applyUrlFilters()"), "render applies URL filters");
assert(renderBody.indexOf("applyUrlFilters()") < renderBody.indexOf("ensureGroupRatings"), "filters are stored before the ratings fetch");
assert(!renderBody.includes("Similar") && !renderBody.includes("similar"), "render does not wait on similar games");
assert(sw.includes('var VERSION = "2026.11.21.106";'), "service worker version");
const fetchAt = sw.indexOf('addEventListener("fetch"');
const originAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
assert(originAt > fetchAt && originAt < sw.indexOf("respondWith", fetchAt), "cross-origin fetch returns before other work");
assert(sw.includes("if (url.origin !== self.location.origin) return Promise.resolve(\"skip\");"), "cache helper still skips other origins");

const shardDir = path.join(root, "data", "similar");
let largest = 0;
model.order.forEach(function (slug) {
  const size = fs.statSync(path.join(shardDir, slug + ".json")).size;
  if (size > largest) largest = size;
  assert(size < 16000, slug + " shard is " + size + " bytes");
});
assert(largest < 16000, "largest shard " + largest);
const ids = new Set();
model.order.forEach(function (slug) {
  const id = model.games[slug].bggId ? String(model.games[slug].bggId) : "";
  if (id) ids.add(id);
});
assert(Object.keys(similar.byId).length === ids.size, "recs keys " + Object.keys(similar.byId).length + " vs catalog " + ids.size);
ids.forEach(function (id) {
  assert(Array.isArray(similar.byId[id]), "missing recs for " + id);
});

let stored = 0;
let unownedImages = 0;
Object.keys(similar.byId).forEach(function (id) {
  const rows = similar.byId[id];
  assert(rows.length <= 12, id + " stored " + rows.length);
  const seen = new Set();
  rows.forEach(function (row) {
    stored += 1;
    assert(row && typeof row === "object", id + " row");
    assert(/^\d+$/.test(String(row.id || "")), id + " rec id " + row.id);
    assert(String(row.id) !== id, id + " includes itself");
    assert(!seen.has(row.id), id + " duplicate " + row.id);
    seen.add(row.id);
    assert(HREF_RE.test(String(row.href || "")), id + " href " + row.href);
    assert(!String(row.href || "").includes("/boardgameexpansion/"), id + " expansion href");
    assert(String(row.name || "").trim().length > 0, id + " blank name");
    assert(!Object.prototype.hasOwnProperty.call(row, "description"), id + " stored a tagline");
    assert(!Object.prototype.hasOwnProperty.call(row, "rating"), id + " stored a rating");
    assert(!Object.prototype.hasOwnProperty.call(row, "username"), id + " stored a username");
    if (row.image) {
      unownedImages += 1;
      assert(IMAGE_RE.test(row.image), id + " image " + row.image);
      assert(!model.slugById[String(row.id)], id + " image stored for a catalog game " + row.id);
    }
  });
});

let withSection = 0;
let fromBgg = 0;
let fallbackOnly = 0;
let hidden = 0;
let unownedShown = 0;
model.order.forEach(function (slug) {
  const cards = cardsFor(model, slug);
  assert(cards.length <= SIMILAR_CAP, slug + " shows " + cards.length);
  if (!cards.length) {
    hidden += 1;
    return;
  }
  withSection += 1;
  const bgg = cards.filter(function (card) { return !card.fallback; });
  if (bgg.length) fromBgg += 1;
  else fallbackOnly += 1;
  cards.forEach(function (card) {
    if (card.flag === "Not in a collection") {
      unownedShown += 1;
      assert(card.href.startsWith("https://boardgamegeek.com/boardgame/"), slug + " unowned link");
      assert(card.meta === "BGG fans also like", slug + " unowned why");
    }
    if (!card.fallback) assert(card.meta.startsWith("BGG fans also like"), slug + " why " + card.meta);
    else assert(!card.meta.includes("BGG"), slug + " fallback cited BGG");
    assert(!card.meta.includes("Owned by"), slug + " owner line");
  });
});

const azul = cardsFor(model, "azul");
assert(azul.length > 0 && azul.length <= 6, "Azul cards " + azul.length);
assert(azul.some(function (card) { return card.href.startsWith("/game/"); }), "Azul links into the catalog");
assert(azul.every(function (card) { return !card.fallback; }), "Azul is filled from BGG recs");
assert(similar.byId["230802"] && similar.byId["230802"][0] && similar.byId["230802"][0].id === "163412", "Azul's first stored rec changed");
assert(similar.byId["230802"][0].name === "Patchwork", "Azul's first stored name changed");

const noBgg = model.order.filter(function (slug) { return !model.games[slug].bggId; });
assert(noBgg.length === 0, "catalog games without a bgg id " + noBgg.length);

if (failures.length) {
  console.error(failures.slice(0, 40).join("\n"));
  console.error(failures.length + " similar-game checks failed");
  process.exit(1);
}
console.log("similar games ok (" + withSection + " sections, " + fromBgg + " with BGG recs, " + fallbackOnly + " fallback only, " + hidden + " hidden, " + stored + " stored recs, " + unownedImages + " off-catalog images, " + unownedShown + " unowned cards shown)");
