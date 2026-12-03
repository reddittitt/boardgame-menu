/* Group rating snapshot and the explicit edition overrides.
   Run: node tests/check-group-ratings.mjs */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const ratings = JSON.parse(fs.readFileSync(path.join(root, "data/group-ratings.json"), "utf8"));
const failures = [];

function assert(cond, message) {
  if (!cond) failures.push(message);
}

function slugify(value) {
  return String(value).toLowerCase().replace(/[:'"]/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function round1(rating) {
  const n = Number(rating);
  if (!isFinite(n)) return null;
  return Math.round((n + 1e-9) * 10) / 10;
}

const MEMBERS = [
  ["codybumpus", "Cody"],
  ["BronzeToe", "Zeek"],
  ["flying penguin", "Tim"],
  ["jjleavelle", "John"],
  ["rholla27", "Ryan"],
  ["foreigner56", "Andrew"]
];
const OVERRIDES = {
  "moonrakers-titan-edition": "270239",
  "air-land-and-sea-critters-at-war": "247367",
  "critters-at-war-flies-lies-and-supplies": "358981"
};
const COLORS = ["#b2151f", "#d71925", "#5369a2", "#1978b3", "#1d804c", "#186b40"];

assert(sw.includes('var VERSION = "2026.11.21.76";'), "service worker version");
assert(sw.includes("./data/group-ratings.json"), "ratings file is in the shell");
const fetchAt = sw.indexOf('addEventListener("fetch"');
const originAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
assert(originAt > fetchAt && originAt < sw.indexOf("respondWith", fetchAt), "cross-origin fetch returns before other work");
assert(!html.includes("Owned by"), "no Owned by line");
assert(!html.includes("xmlapi2"), "browser does not call the BGG collection API");

MEMBERS.forEach(function (pair) {
  assert(html.includes('{ username: "' + pair[0] + '", name: "' + pair[1] + '" }'), "member map " + pair[1]);
});
const memberBlock = html.slice(html.indexOf("var GROUP_RATING_MEMBERS"), html.indexOf("var GROUP_RATING_COLORS"));
MEMBERS.forEach(function (pair, index) {
  const at = memberBlock.indexOf(pair[1]);
  const prev = index === 0 ? -1 : memberBlock.indexOf(MEMBERS[index - 1][1]);
  assert(at > prev, "member order " + pair[1]);
});
COLORS.forEach(function (hex) {
  assert(html.includes(hex), "missing BGG color " + hex);
});

const expectedCounts = {
  codybumpus: 198,
  BronzeToe: 2,
  "flying penguin": 383,
  jjleavelle: 0,
  rholla27: 44,
  foreigner56: 0
};
MEMBERS.forEach(function (pair) {
  const book = ratings[pair[0]];
  assert(book && typeof book === "object" && !Array.isArray(book), "book " + pair[0]);
  assert(Object.keys(book || {}).length === expectedCounts[pair[0]], pair[0] + " count " + Object.keys(book || {}).length);
});
assert(ratings["flying penguin"]["39856"] === 8.5, "later Dixit rating kept");
assert(Object.keys(ratings).length === MEMBERS.length, "no extra usernames");

const jsonStart = html.indexOf('<script id="games-json"');
const catalog = JSON.parse(html.slice(html.indexOf(">", jsonStart) + 1, html.indexOf("</script>", jsonStart)));

function rowsFor(slug, bggId) {
  const id = OVERRIDES[slug] || (bggId ? String(bggId) : "");
  const rows = [];
  MEMBERS.forEach(function (pair) {
    const book = ratings[pair[0]] || {};
    if (!id || !Object.prototype.hasOwnProperty.call(book, id)) return;
    const n = Number(book[id]);
    if (!isFinite(n) || n <= 0) return;
    rows.push({ name: pair[1], rating: n });
  });
  return rows;
}

const byCount = { 1: 0, 2: 0, 3: 0 };
let shown = 0;
const perPerson = {};
MEMBERS.forEach(function (pair) { perPerson[pair[1]] = 0; });
const games = {};
for (const name of catalog.names) {
  const slug = slugify(name);
  const bggId = (catalog.enrich[slug] || {}).bggId;
  const rows = rowsFor(slug, bggId);
  games[slug] = rows;
  if (!rows.length) continue;
  shown += 1;
  byCount[rows.length] = (byCount[rows.length] || 0) + 1;
  rows.forEach(function (row) { perPerson[row.name] += 1; });
}
assert(shown === 341, "squares " + shown);
assert(byCount[1] === 291 && byCount[2] === 37 && byCount[3] === 13, "square mix " + JSON.stringify(byCount));
assert(perPerson.Cody === 122 && perPerson.Zeek === 2 && perPerson.Tim === 241 && perPerson.Ryan === 39, "per person " + JSON.stringify(perPerson));
assert(perPerson.John === 0 && perPerson.Andrew === 0, "unrated members still absent");

function summary(slug) {
  const rows = games[slug] || [];
  const avg = rows.length ? round1(rows.reduce(function (sum, row) { return sum + row.rating; }, 0) / rows.length) : null;
  return { rows: rows.map(function (row) { return row.name + " " + row.rating; }).join(", "), avg: avg };
}
const duel = summary("7-wonders-duel");
assert(duel.rows === "Cody 9, Tim 9, Ryan 9" && duel.avg === 9, "duel " + JSON.stringify(duel));
const spirit = summary("spirit-island");
assert(spirit.rows === "Zeek 10, Tim 6.5" && spirit.avg === 8.3, "spirit " + JSON.stringify(spirit));
const company = summary("john-company-second-edition");
assert(company.rows === "Cody 9, Zeek 10" && company.avg === 9.5, "john company " + JSON.stringify(company));
const titan = summary("moonrakers-titan-edition");
assert(titan.rows === "Cody 10" && titan.avg === 10, "titan " + JSON.stringify(titan));
assert(String(catalog.enrich["moonrakers-titan-edition"].bggId) === "438924", "titan keeps its own id");
assert(!ratings.codybumpus["438924"], "titan rating is not on the catalog id");
["azul-duel", "burgle-bros-2-the-casino-capers", "60-second-city"].forEach(function (slug) {
  assert((games[slug] || []).length === 0, slug + " stays unrated");
});
["air-land-and-sea-critters-at-war", "critters-at-war-flies-lies-and-supplies"].forEach(function (slug) {
  const got = summary(slug);
  assert(got.rows === "Cody 7" && got.avg === 7, slug + " " + JSON.stringify(got));
  assert(String(catalog.enrich[slug].bggId) !== OVERRIDES[slug], slug + " override is not its own id");
});

const listRow = html.slice(html.indexOf("function listRow("), html.indexOf("function hapticTap("));
const listsCard = html.slice(html.indexOf("function listsCategoryCard("), html.indexOf("function listsCreditsHtml("));
assert(listRow.includes("groupRatingCardHtml"), "home cards ask for the square");
assert(!listsCard.includes("group-rating") && !listsCard.includes("groupRating"), "list cards do not grow a square");
assert(html.includes("groupRatingsSectionHtml(g)"), "game page asks for the section");
assert(html.includes('flex-wrap:nowrap'), "rated cards stay on one line");
assert(html.includes("min-height:calc(1.15em * 2)"), "two-line name clamp remains");

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("group ratings ok (" + shown + " squares)");
