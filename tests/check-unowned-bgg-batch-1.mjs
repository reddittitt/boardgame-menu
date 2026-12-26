/* Batch 1 popular unowned catalog rows.
   node tests/check-unowned-bgg-batch-1.mjs */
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
  ["161936", "Pandemic Legacy: Season 1", "2015", "2–4", "60"],
  ["220308", "Gaia Project", "2017", "1–4", "60–150"],
  ["338960", "Slay the Spire: The Board Game", "2024", "1–4", "30–150"],
  ["182028", "Through the Ages: A New Story of Civilization", "2015", "2–4", "120"],
  ["28720", "Brass: Lancashire", "2007", "2–4", "60–120"],
  ["246900", "Eclipse: Second Dawn for the Galaxy", "2020", "2–6", "60–200"],
  ["266507", "Clank! Legacy: Acquisitions Incorporated", "2019", "2–4", "90–120"],
  ["124361", "Concordia", "2013", "2–5", "100"],
  ["341169", "Great Western Trail: Second Edition", "2021", "1–4", "75–150"],
  ["205637", "Arkham Horror: The Card Game", "2016", "1–2", "60–120"],
  ["120677", "Terra Mystica", "2012", "2–5", "60–150"],
  ["192135", "Too Many Bones", "2017", "1–4", "60–120"],
  ["251247", "Barrage", "2019", "1–4", "90–180"],
  ["321608", "Hegemony: Lead Your Class to Victory", "2023", "2–4", "90–180"],
  ["365717", "Clank!: Catacombs", "2022", "2–4", "45–90"],
  ["183394", "Viticulture Essential Edition", "2015", "1–6", "45–90"],
  ["285774", "Marvel Champions: The Card Game", "2019", "1–4", "45–90"],
  ["247763", "Underwater Cities", "2018", "1–4", "80–150"],
  ["175914", "Food Chain Magnate", "2015", "2–5", "120–240"],
  ["253344", "Cthulhu: Death May Die", "2019", "1–5", "90–120"],
  ["383179", "Age of Innovation", "2023", "1–5", "40–200"],
  ["184267", "On Mars", "2020", "1–4", "90–150"]
];
const SKIPPED = [
  ["316554", "dune-imperium", "Dune: Imperium"],
  ["295770", "frosthaven", "Frosthaven"]
];
const v189Filled = new Set(["gaia-project","slay-the-spire-the-board-game","through-the-ages-a-new-story-of-civilization","eclipse-second-dawn-for-the-galaxy","terra-mystica","barrage","viticulture-essential-edition"]);
const CONTENT = ["quickStart", "setupByPlayerCount", "teachingScript", "turnStructure", "endOfGame", "endGameScoring", "scoringSummary", "picker", "howToPlayVideo", "rulebook", "rulesGlossary"];

function gameById(id) {
  for (const name of json.names) {
    const slug = slugify(name);
    const row = json.enrich[slug];
    if (row && String(row.bggId) === String(id)) return { name, slug, row };
  }
  return null;
}

assert(ADDED.length === 22, "added table");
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
}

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
console.log("unowned bgg batch 1 ok (" + ADDED.length + " added, " + SKIPPED.length + " already present)");
