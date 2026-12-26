/* Batch 2 popular unowned catalog rows.
   node tests/check-unowned-bgg-batch-2.mjs */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];
function assert(cond, message) {
  if (!cond) failures.push(message);
}

function slugify(value) {
  return String(value).toLowerCase().replace(/[:'"]/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const open = html.indexOf(">", html.indexOf('<script id="games-json"')) + 1;
const json = JSON.parse(html.slice(open, html.indexOf("</script>", open)));
const lists = JSON.parse(fs.readFileSync(path.join(root, "data/lists.json"), "utf8"));
const preordered = JSON.parse(fs.readFileSync(path.join(root, "data/preordered.json"), "utf8"));
const map = json.ownersByBggId || {};
const listSlugs = new Set();
for (const category of lists.categories || []) {
  for (const entry of category.games || []) {
    if (entry && entry.slug) listSlugs.add(entry.slug);
  }
}
const preIds = new Set((preordered.ids || []).map((id) => String(id)));

const ADDED = [
  ["314040", "Pandemic Legacy: Season 0", "2020", "2–4", "45–60"],
  ["240980", "Blood on the Clocktower", "2022", "5–21", "30–120"],
  ["185343", "Anachrony", "2017", "1–4", "30–120"],
  ["251661", "Oathsworn: Into the Deepwood", "2022", "1–4", "30–90"],
  ["231733", "Obsession", "2018", "1–4", "30–90"],
  ["161533", "Lisboa", "2017", "1–4", "60–120"],
  ["371942", "The White Castle", "2023", "1–4", "80"],
  ["380607", "Great Western Trail: New Zealand", "2023", "1–4", "75–150"],
  ["221107", "Pandemic Legacy: Season 2", "2017", "2–4", "60"],
  ["337627", "Voidfall", "2023", "1–4", "90–240"],
  ["216132", "Clans of Caledonia", "2017", "1–4", "30–120"],
  ["255984", "Sleeping Gods", "2021", "1–4", "60–120"],
  ["205059", "Mansions of Madness: Second Edition", "2016", "1–5", "120–180"],
  ["35677", "Le Havre", "2008", "1–5", "30–150"],
  ["124742", "Android: Netrunner", "2012", "2", "45"],
  ["164153", "Star Wars: Imperial Assault", "2014", "2–5", "60–120"],
  ["322289", "Darwin's Journey", "2023", "1–4", "60–120"],
  ["332772", "Revive", "2022", "1–4", "90–120"],
  ["277659", "Final Girl Core Box", "2021", "1", "20–60"],
  ["209010", "Mechs vs. Minions", "2016", "2–4", "60–120"],
  ["55690", "Kingdom Death: Monster", "2015", "1–4", "60–180"],
  ["391137", "Galactic Cruise", "2025", "1–4", "90–150"],
  ["359609", "Arkham Horror: The Card Game (Revised Core Set)", "2021", "1–4", "45–180"]
];
const SKIPPED = [
  ["367966", "endeavor-deep-sea", "Endeavor: Deep Sea"]
];
const v189Filled = new Set([]);
const CONTENT = ["quickStart", "setupByPlayerCount", "teachingScript", "turnStructure", "endOfGame", "endGameScoring", "scoringSummary", "picker", "howToPlayVideo", "rulebook", "rulesGlossary", "description"];

function gameById(id) {
  for (const name of json.names) {
    const slug = slugify(name);
    const row = json.enrich[slug];
    if (row && String(row.bggId) === String(id)) return { name, slug, row };
  }
  return null;
}

assert(ADDED.length === 23, "added table");
for (const [id, name, year, players, time] of ADDED) {
  const found = gameById(id);
  assert(!!found, id + " missing");
  if (!found) continue;
  const slug = slugify(name);
  assert(found.slug === slug, id + " slug " + found.slug);
  assert(found.name === name, id + " name");
  const row = found.row;
  assert(row.unowned === true, slug + " unowned");
  assert(row.mine !== true && row.group !== true, slug + " ownership flags");
  assert(!Object.prototype.hasOwnProperty.call(map, id), slug + " is in ownersByBggId");
  assert(row.year === year && row.players === players && row.time === time, slug + " facts");
  assert(row.bggTime && row.bggTime.min > 0 && row.bggTime.max > 0, slug + " bgg time");
  if (!v189Filled.has(slug)) assert(row.rulesStatus === "pending", slug + " rules");
  else assert(row.rulebook && row.quickStart && row.turnStructure && row.endOfGame && row.endGameScoring && row.rulesStatus !== "pending", slug + " sourced rules");
  assert(row.cover === "covers/" + slug + ".webp", slug + " cover path");
  assert(!/^https?:/i.test(row.cover), slug + " cover is remote");
  const cover = path.join(root, row.cover);
  assert(fs.existsSync(cover) && fs.statSync(cover).size > 4000, slug + " cover file");
  assert(typeof row.weight === "number" && row.weight > 0, slug + " weight");
  assert(typeof row.bggRating === "number" && row.bggRating > 0, slug + " rating");
  assert(typeof row.bggRank === "number" && row.bggRank > 0 && row.bggRank <= 100, slug + " rank");
  assert(row.playerPoll && row.playerPoll.best && row.playerPoll.recommended, slug + " poll");
  assert(row.bgStatsUrl === "https://app.bgstatsapp.com/addPlay.html?gameId=" + id, slug + " stats url");
  if (!v189Filled.has(slug)) for (const key of CONTENT) assert(row[key] == null, slug + " has " + key);
  assert(!listSlugs.has(slug), slug + " is on a list");
  assert(!preIds.has(id), slug + " invented preorder");
  const page = path.join(root, "game", slug, "index.html");
  assert(fs.existsSync(page), slug + " page");
  if (fs.existsSync(page)) {
    const stub = fs.readFileSync(page, "utf8");
    assert(stub.includes("bgq-game-stub"), slug + " stub");
    assert(stub.includes("https://bgquick.com/game/" + slug + "/"), slug + " canonical");
    assert(!/Cody|Zeek|Tim|John|Ryan|Andrew/.test(stub), slug + " page names an owner");
  }
  const shard = fs.readFileSync(path.join(root, "data/similar", slug + ".json"), "utf8");
  assert(shard.trim() === "[]", slug + " similar shard");
}

const revised = gameById("359609");
const core = gameById("205637");
assert(revised && core && revised.slug !== core.slug, "revised core is its own row");
const trail = gameById("380607");
const first = gameById("193738");
assert(trail && first && trail.slug !== first.slug && first.row.unowned !== true, "new zealand is separate from the first edition");

for (const [id, slug, name] of SKIPPED) {
  const found = gameById(id);
  assert(found && found.slug === slug && found.name === name, "skip still present " + slug);
  if (!found) continue;
  assert(found.row.unowned === true, slug + " stayed unowned");
  assert(!Object.prototype.hasOwnProperty.call(map, id), slug + " stayed out of ownersByBggId");
  assert(!ADDED.some((row) => row[0] === id), slug + " was not added again");
}

assert(html.includes("if (game && game.unowned === true) return false;"), "all games hides unowned rows");
assert(html.includes("function quickSearchGames"), "jump search remains");
const quick = html.slice(html.indexOf("function quickSearchGames"), html.indexOf("function paintQuickSearch"));
assert(!quick.includes("unowned"), "jump search does not drop unowned games");
assert(html.includes('game.unowned !== true'), "shelves and night omit unowned games");

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("unowned bgg batch 2 ok (" + ADDED.length + " added, " + SKIPPED.length + " already present)");
