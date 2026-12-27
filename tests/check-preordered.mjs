/* Preordered snapshot and the playOwners rule. Run: node tests/check-preordered.mjs */
import { createRequire } from "module";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { seedFromOwners } from "../shelves-core.mjs";

const require = createRequire(import.meta.url);
const { playOwners } = require("../preordered.js");

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];

function assert(cond, message) {
  if (!cond) failures.push(message);
}

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

const data = JSON.parse(read("data/preordered.json"));
const keys = Object.keys(data).sort();
assert(keys.join(",") === "asOf,ids,source", "preordered keys " + keys.join(","));
assert(data.source === "BoardGameGeek collection, preordered flag (read-only)", "source text");
assert(/^\d{4}-\d{2}-\d{2}$/.test(data.asOf), "asOf shape");
const parts = data.asOf.split("-").map(Number);
const stamp = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
assert(stamp.getUTCFullYear() === parts[0] && stamp.getUTCMonth() === parts[1] - 1 && stamp.getUTCDate() === parts[2], "asOf is a real date");
assert(Array.isArray(data.ids) && data.ids.length > 0, "ids list");
const seen = {};
data.ids.forEach(function (id) {
  assert(typeof id === "number" && Number.isFinite(id) && Math.floor(id) === id && id > 0, "id looks wrong: " + id);
  assert(!seen[id], "duplicate id " + id);
  seen[id] = true;
});
const expectedIds = [35503, 256589, 301880, 374595, 444291, 449969, 452264, 452858, 460556, 462207, 465617, 468395, 469367, 475323, 475489, 479726];
assert(JSON.stringify(data.ids) === JSON.stringify(expectedIds), "ids were edited");
const raw = read("data/preordered.json");
assert(!/@/.test(raw), "email in preordered.json");
assert(!/username/i.test(raw), "username in preordered.json");
assert(!/bgg/i.test(JSON.stringify(data.ids)), "ids are numbers");

const html = read("index.html");
const sw = read("sw.js");
const jsonStart = html.indexOf('<script id="games-json"');
const json = JSON.parse(html.slice(html.indexOf(">", jsonStart) + 1, html.indexOf("</script>", jsonStart)));

function slugify(value) {
  return String(value).toLowerCase().replace(/[:'"]/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

const byId = {};
(json.names || []).forEach(function (name) {
  const slug = slugify(name);
  const game = Object.assign({ name: name, slug: slug }, (json.enrich && json.enrich[slug]) || {});
  if (game.bggId != null && game.bggId !== "" && !byId[String(game.bggId)]) byId[String(game.bggId)] = game;
});

const missing = [];
data.ids.forEach(function (id) {
  if (!byId[String(id)]) missing.push(id);
});
if (missing.length) console.log("no catalog page: " + missing.join(", "));
else console.log("no catalog page: none");
assert(missing.length === 0, "unexpected missing pages " + missing.join(","));
const traffic = byId["475323"];
const turtles = byId["425276"];
assert(traffic && traffic.year === "2027" && traffic.time === "60–120", "infamous year and time");
assert(traffic.players === "1–5", "infamous players");
assert(turtles && turtles.slug === "unmatched-adventures-teenage-mutant-ninja-turtles", "tmnt page");
assert(turtles.year === "2025" && turtles.players === "1–4" && turtles.time === "20–40", "tmnt facts");
assert(!turtles.teachingScript && !turtles.picker && turtles.mine === true, "tmnt has no invented picker");
assert(turtles.rulebook && turtles.extraEssentials && turtles.quickStart && turtles.setupVariants && turtles.turnStructure && turtles.endOfGame && turtles.howToPlayVideo, "tmnt sourced rules");
assert(turtles.mine === true && turtles.group !== true, "tmnt ownership flags");
assert(JSON.stringify((json.ownersByBggId || {})["425276"]) === '["Cody"]', "tmnt is Cody-owned");
assert(!Object.prototype.hasOwnProperty.call(json.ownersByBggId || {}, "475323"), "infamous is not in ownersByBggId");
const beans = byId["11"];
assert(beans && beans.slug === "bohnanza" && beans.mine === true && beans.group === true, "bohnanza arrived and is Cody-owned");
assert(JSON.stringify((json.ownersByBggId || {})["11"]) === '["Cody","Tim"]', "bohnanza owners");

const excludeBlock = html.match(/var PICK_CODY_VACATION_EXCLUDE = \{([\s\S]*?)\};/);
assert(excludeBlock, "exclude list still present");
const excludeSlugs = excludeBlock ? excludeBlock[1].match(/"([^"]+)"/g).map(function (token) { return token.slice(1, -1); }) : [];
const expectedExclude = [
  "air-land-and-sea",
  "air-land-and-sea-spies-lies-and-supplies",
  "brass-pittsburgh",
  "corps-of-discovery-duo",
  "growing-grounds",
  "john-company-second-edition",
  "marvel-villainous",
  "moonrakers",
  "ra-the-dice-game",
  "sea-salt-and-paper",
  "spot-it",
  "star-wars-the-deckbuilding-game",
  "star-wars-villainous",
  "tag-team-arthurs-legacy",
  "wyrmspan",
  "altera",
  "annulet",
  "an-infamous-traffic-second-edition",
  "corps-of-discovery-ultimate-edition",
  "everdell-journeys",
  "gather-an-everdell-card-game",
  "honors-end",
  "tag-team-snk-arcade-legends",
  "unmatched-adventures-teenage-mutant-ninja-turtles",
  "coffee-rush-winter"
];
assert(excludeSlugs.join(",") === expectedExclude.join(","), "vacation exclude list changed");
assert(html.includes("if (!pickVacationEligible(game, state.who)) return false;"), "picker still applies the exclude list");
assert(html.includes("if (!ownersHitPlay(game, state.who)) return false;"), "picker also applies playOwners");

assert(JSON.stringify(playOwners({ preordered: true, owners: ["Cody"] })) === "[]", "preordered Cody-only");
assert(JSON.stringify(playOwners({ preordered: true, owners: ["Cody", "Zeek"] })) === '["Zeek"]', "preordered with another owner");
assert(JSON.stringify(playOwners({ owners: ["Cody", "Zeek"] })) === '["Cody","Zeek"]', "not preordered");
assert(JSON.stringify(playOwners({ preordered: false, owners: ["Tim"] })) === '["Tim"]', "explicitly not preordered");

const codyOnly = seedFromOwners("Cody", [
  { bggId: 1, owners: ["Cody"], preordered: true },
  { bggId: 2, owners: ["Cody"] }
]);
assert(codyOnly.length === 1 && codyOnly[0].bggId === 2, "Cody seed skips a preordered game");
const zeek = seedFromOwners("Zeek", [
  { bggId: 3, owners: ["Cody", "Zeek"], preordered: true },
  { bggId: 4, owners: ["Cody"], preordered: true }
]);
assert(zeek.length === 1 && zeek[0].bggId === 3, "another owner's shelf still seeds a shared preorder");

assert(sw.includes('var VERSION = "2026.11.21.206";'), "service worker version");
assert(sw.includes('"./preordered.js"'), "preordered.js is in the shell");
assert(sw.includes('"./data/preordered.json"'), "preordered.json is in the shell");
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
assert(fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt, "origin guard precedes the first respondWith");
assert(html.includes('unlock.owner === "reddittitt" && unlock.repo === "bgquick-storage"'), "bagRemoteAllowed unchanged");
assert(html.includes("applyPreorderedFlags"), "flags are computed at load");
assert(!/RAW\.enrich\[[^\]]+\]\.preordered\s*=/.test(html), "preordered is not stored in enrich");
assert(read("game-day.html").includes('<script src="./preordered.js"></script>'), "game day loads preordered.js");
assert(read("game-day.js").includes("playOwners(game)"), "ballot uses playOwners");
assert(read("game-night.js").includes("choosable(game)"), "game night pool uses playOwners");
assert(!/View on publisher site/i.test(read("preordered.js")), "no publisher link");
assert(!/affiliate/i.test(read("preordered.js") + read("data/preordered.json")), "no affiliate");

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("preordered ok (" + data.ids.length + " ids, " + missing.length + " without a page)");
