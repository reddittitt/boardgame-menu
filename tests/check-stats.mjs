/* Collection stats. Run: node tests/check-stats.mjs */
import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
  IMPORT_EMPTY,
  MOONRAKERS_FROM,
  MOONRAKERS_TO,
  MY_RATING_OVERRIDES,
  applyMoonrakersAlias,
  collectionProfile,
  contentIsEmpty,
  groupSpend,
  inCollectionView,
  myOwnedGames,
  normalizeStats,
  plausibleYear,
  playerSpan,
  countIncluded,
  playMinutes,
  pricedMineCount,
  shelfOfShame,
  sumPlays,
  timeHits,
  weightBand
} from "../stats-core.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];
const OWNER_NAMES = ["Cody", "Zeek", "Tim", "John", "Ryan", "Andrew"];

function assert(cond, message) {
  if (!cond) failures.push(message);
}

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function slugify(value) {
  return String(value).toLowerCase().replace(/[:'"]/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function matchBlock(rules, header) {
  const start = rules.indexOf(header);
  if (start < 0) return "";
  let i = start + header.length;
  while (i < rules.length && rules[i] !== "{") i += 1;
  let depth = 0;
  for (; i < rules.length; i++) {
    if (rules[i] === "{") depth += 1;
    else if (rules[i] === "}") {
      depth -= 1;
      if (depth === 0) return rules.slice(start, i + 1);
    }
  }
  return "";
}

function membership(game, view) {
  if (game && game.unowned === true) return false;
  if (view === "group") return game.group === true;
  if (view === "mine") return game.mine === true || (game.mine !== true && game.group !== true);
  return true;
}

const html = read("index.html");
const jsonStart = html.indexOf('<script id="games-json"');
const json = JSON.parse(html.slice(html.indexOf(">", jsonStart) + 1, html.indexOf("</script>", jsonStart)));
const map = json.ownersByBggId || {};

function ownersFor(id) {
  const row = map[String(id || "")];
  return Array.isArray(row) ? row.slice() : [];
}
function orderOwners(list) {
  return OWNER_NAMES.filter((name) => list.includes(name));
}

const preordered = JSON.parse(read("data/preordered.json"));
const preorderedIds = new Set(preordered.ids.map((id) => String(id)));
const groupRatings = JSON.parse(read("data/group-ratings.json"));
const games = [];
for (const name of json.names) {
  const slug = slugify(name);
  const game = Object.assign({ name, slug }, json.enrich[slug] || {});
  let gathered = ownersFor(game.bggId);
  if (String(game.bggId) === "13") gathered = gathered.concat(ownersFor("152959"));
  if (game.unowned === true) {
    /* cited, not owned */
  } else if (game.mine === true || (game.mine !== true && game.group !== true)) {
    if (!gathered.includes("Cody")) gathered.push("Cody");
  }
  game.owners = orderOwners(gathered);
  game.preordered = preorderedIds.has(String(game.bggId));
  games.push(game);
}

for (const game of games) {
  for (const view of ["all", "group", "mine"]) {
    assert(inCollectionView(game, view) === membership(game, view), game.slug + " " + view + " membership");
  }
}

const myGames = games.filter((game) => membership(game, "mine"));
assert(myGames.length === 202, "My games " + myGames.length);
const mineOwned = myGames.filter((game) => !game.preordered);
const groupOwned = games.filter((game) => membership(game, "group") && !game.preordered);
const allOwned = games.filter((game) => membership(game, "all") && !game.preordered);

function expectProfile(view, owned) {
  const profile = collectionProfile(games, view, {
    groupRatings,
    memberIds: ["m1", "m2", "m3", "m4", "m5", "m6"],
    overrides: MY_RATING_OVERRIDES
  });
  assert(profile.games === owned.length, view + " games " + profile.games + " vs " + owned.length);
  const pre = games.filter((game) => membership(game, view) && game.preordered).length;
  assert(profile.preordered === pre, view + " preordered " + profile.preordered + " vs " + pre);
  let expansions = 0;
  let skipped = 0;
  let decades = {};
  let weight = { light: 0, "medium-light": 0, medium: 0, "medium-heavy": 0, heavy: 0 };
  let support = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 };
  let best = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 };
  let time = { under30: 0, "30-60": 0, "60-120": 0, "120": 0 };
  let my = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  let mechanics = {};
  let shared = 0;
  let only = 0;
  let weightHave = 0;
  let playerHave = 0;
  let timeHave = 0;
  for (const game of owned) {
    expansions += Array.isArray(game.expansions) ? game.expansions.length : 0;
    const yearText = String(game.year == null ? "" : game.year).trim();
    const year = /^\d{3,4}$/.test(yearText) ? parseInt(yearText, 10) : 0;
    if (!(year >= 1000 && year <= 2100)) skipped += 1;
    else {
      const decade = Math.floor(year / 10) * 10;
      decades[decade] = (decades[decade] || 0) + 1;
    }
    const band = weightBand(game.weight);
    if (band) {
      weightHave += 1;
      weight[band] += 1;
    }
    const span = playerSpan(game.players);
    if (span) {
      playerHave += 1;
      for (const pick of ["1", "2", "3", "4", "5", "6", "7"]) {
        if (countIncluded(span, pick)) support[pick] += 1;
      }
    }
    const bestSpan = playerSpan(game.playerPoll && game.playerPoll.best);
    if (bestSpan) {
      for (const pick of ["1", "2", "3", "4", "5", "6", "7"]) {
        if (countIncluded(bestSpan, pick)) best[pick] += 1;
      }
    }
    const minutes = playMinutes(game, 0);
    if (minutes) {
      timeHave += 1;
      for (const bucket of ["under30", "30-60", "60-120", "120"]) {
        if (timeHits(minutes, bucket)) time[bucket] += 1;
      }
    }
    const rating = MY_RATING_OVERRIDES[game.slug] ? MY_RATING_OVERRIDES[game.slug].rating : Number(game.myRating);
    if (rating >= 1 && rating <= 10) my[Math.round(rating)] += 1;
    if (game.picker && game.picker.mechanic) {
      mechanics[game.picker.mechanic] = (mechanics[game.picker.mechanic] || 0) + 1;
    }
    const owners = game.owners.length;
    if (owners > 1) shared += 1;
    else if (owners === 1) only += 1;
  }
  assert(profile.expansions === expansions, view + " expansions " + profile.expansions);
  assert(profile.years.skipped === skipped, view + " skipped years " + profile.years.skipped);
  for (const row of profile.years.decades) {
    assert(row.count === decades[row.decade], view + " decade " + row.label + " " + row.count);
  }
  assert(profile.weight.have === weightHave, view + " weight coverage");
  for (const row of profile.weight.bands) assert(row.count === weight[row.id], view + " weight " + row.id + " " + row.count);
  assert(profile.players.have === playerHave, view + " player coverage");
  for (const row of profile.players.counts) {
    assert(row.support === support[row.count], view + " support " + row.label + " " + row.support);
    assert(row.best === best[row.count], view + " best " + row.label + " " + row.best);
  }
  assert(profile.time.have === timeHave, view + " time coverage");
  for (const row of profile.time.buckets) assert(row.count === time[row.id], view + " time " + row.id + " " + row.count);
  for (let n = 1; n <= 10; n++) assert(profile.ratings.my[n] === my[n], view + " my rating " + n);
  for (const row of profile.mechanics.mechanics) {
    assert(row.count === mechanics[row.label], view + " mechanic " + row.label);
  }
  assert(profile.overlap.shared === shared, view + " shared " + profile.overlap.shared);
  assert(profile.overlap.only === only, view + " only " + profile.overlap.only);
  assert(profile.overlap.sharedLine === shared + " games are owned by more than one person", view + " shared line");
  assert(profile.overlap.onlyLine === only + " games are owned by only one person", view + " only line");
  const blob = JSON.stringify(profile, function (key, value) {
    if (key === "name" || key === "slug") return undefined;
    return value;
  });
  for (const name of OWNER_NAMES) {
    assert(!new RegExp("\\b" + name + "\\b").test(blob), view + " output names " + name);
  }
  assert(!profile.overlap.sharedLine.includes("Cody"), "overlap names a person");
  return profile;
}

const mineProfile = expectProfile("mine", mineOwned);
const groupProfile = expectProfile("group", groupOwned);
expectProfile("all", allOwned);
assert(mineProfile.games === mineOwned.length, "mine owned");
assert(groupProfile.games === groupOwned.length, "group owned");
assert(myOwnedGames(games).length === mineOwned.length, "myOwnedGames");
assert(mineProfile.preordered === myGames.length - mineOwned.length, "mine preordered line");
assert(plausibleYear(0) === 0 && plausibleYear("2010") === 2010 && plausibleYear("1995–1996") === 0, "years");
assert(contentIsEmpty("") && !contentIsEmpty("7-wonders"), "content empty");

const unratedNames = mineProfile.notRated.map((row) => row.name);
assert(unratedNames.every((name) => mineOwned.some((game) => game.name === name)), "not rated stays in my games");
assert(mineProfile.notRated.every((row) => {
  const game = mineOwned.find((item) => item.slug === row.slug);
  const rating = MY_RATING_OVERRIDES[game.slug] ? MY_RATING_OVERRIDES[game.slug].rating : Number(game.myRating);
  return !(rating >= 1 && rating <= 10);
}), "not rated have no rating");

const moved = applyMoonrakersAlias({
  playLogs: 11,
  aliasesApplied: [{
    fromBggId: MOONRAKERS_FROM,
    toBggId: MOONRAKERS_TO,
    playsMoved: 0,
    reason: "Moonrakers plays count toward Moonrakers: Titan Edition"
  }],
  games: [
    { bggId: MOONRAKERS_FROM, plays: 4, lastPlayed: "2000-02-02" },
    { bggId: MOONRAKERS_TO, plays: 6, lastPlayed: "2000-01-01" },
    { bggId: 13, plays: 1, lastPlayed: "2000-03-03" }
  ]
});
assert(!moved.games.some((row) => row.bggId === MOONRAKERS_FROM), "base moonrakers row removed");
const titan = moved.games.find((row) => row.bggId === MOONRAKERS_TO);
assert(titan && titan.plays === 10 && titan.lastPlayed === "2000-02-02", "titan sum " + JSON.stringify(titan));
assert(moved.games.find((row) => row.bggId === 13).plays === 1, "other play stays");
assert(moved.aliasesApplied[0].playsMoved === 4, "plays moved " + moved.aliasesApplied[0].playsMoved);
assert(sumPlays(moved) === 11, "sum plays");
const already = applyMoonrakersAlias({
  playLogs: 6,
  aliasesApplied: [{
    fromBggId: MOONRAKERS_FROM,
    toBggId: MOONRAKERS_TO,
    playsMoved: 0,
    reason: "Moonrakers plays count toward Moonrakers: Titan Edition"
  }],
  games: [{ bggId: MOONRAKERS_TO, plays: 6, lastPlayed: "2000-01-02" }]
});
assert(already.games.length === 1 && already.games[0].plays === 6, "no base row stays put");
assert(already.aliasesApplied[0].playsMoved === 0, "zero moved stays zero");

const spend = groupSpend([
  { bggId: 13, name: "Example", price: 1, acquired: "2000-06-01" },
  { bggId: 13, name: "Example", price: 1, acquired: "2000-01-01" },
  { name: "Loose", price: 1 }
]);
assert(spend.grand === 3, "grand " + spend.grand);
const catanSpend = spend.groups.find((row) => row.bggId === 13);
assert(catanSpend && catanSpend.price === 2 && catanSpend.acquired === "2000-01-01" && catanSpend.purchases === 2, "grouped spend " + JSON.stringify(catanSpend));
assert(spend.yearly.some((row) => row.year === "2000" && row.total === 2), "year 2000");
assert(spend.yearly.some((row) => row.label === "Date unknown" && row.total === 1), "unknown date");

const shameGames = [
  { slug: "played", name: "Played", bggId: "13", mine: true, preordered: false },
  { slug: "waiting", name: "Waiting", bggId: "11", mine: true, preordered: true },
  { slug: "quiet", name: "Quiet", bggId: "230802", mine: true, preordered: false },
  { slug: "zero", name: "Zero", bggId: "42", mine: true, preordered: false }
];
const shame = shelfOfShame(shameGames, {
  games: [
    { bggId: 13, plays: 2, lastPlayed: "2000-01-02" },
    { bggId: 42, plays: 0, lastPlayed: "" }
  ]
});
assert(shame.map((row) => row.slug).join(",") === "quiet,zero", "shame " + shame.map((row) => row.slug).join(","));
assert(pricedMineCount(shameGames, [{ bggId: 13, price: 1 }, { bggId: 99, price: 1 }]) === 1, "priced mine");

const examplePath = "/cursor/stores/bot/briefs/stats-data.example.json";
if (fs.existsSync(examplePath)) {
  const exampleText = fs.readFileSync(examplePath, "utf8");
  assert(exampleText.includes("FAKE") && exampleText.includes("not real data"), "example marker");
  const example = normalizeStats(JSON.parse(exampleText));
  assert(example && example.plays.games.length === 1 && example.spend.games[0].price === 1, "example normalizes");
  assert(example.plays.games[0].bggId === 13 && example.plays.games[0].plays === 2, "example plays");
}
assert(IMPORT_EMPTY === "No play or spend data imported yet.", "empty copy");

const bad = normalizeStats({
  asOf: "2000-01-01",
  note: "store 123",
  plays: {
    playLogs: 1,
    aliasesApplied: [],
    games: [
      { bggId: 13, plays: 1, lastPlayed: "2000-01-02", location: "home", players: ["A"] },
      { bggId: "nope", plays: 4, lastPlayed: "2000-01-02" }
    ]
  },
  spend: {
    currency: "USD",
    games: [
      { bggId: 13, name: "<b>Example</b>", price: 1, acquired: "2000-01-01", store: "shop", notes: "secret" },
      { bggId: 14, name: "Bad date", price: 1, acquired: "yesterday" }
    ]
  }
});
assert(bad && bad.plays.games.length === 1 && !bad.plays.games[0].location, "drops play extras");
assert(bad.spend.games.length === 1 && !bad.spend.games[0].store && !bad.spend.games[0].notes, "drops spend extras");
assert(!Object.prototype.hasOwnProperty.call(bad, "note"), "drops unknown root");
assert(normalizeStats({ asOf: "nope", plays: { playLogs: 0, aliasesApplied: [], games: [] }, spend: { currency: "USD", games: [] } }) == null, "bad date rejected");

function walkFiles(dir, out) {
  for (const name of fs.readdirSync(dir)) {
    if (name === ".git" || name === "node_modules") continue;
    const full = path.join(dir, name);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
}
const files = [];
walkFiles(root, files);
const dataDir = path.join(root, "data");
for (const name of fs.readdirSync(dataDir)) {
  assert(name === "goals-2027-plays.enc.json" || !/plays|spend|import/i.test(name), "data file " + name);
}
for (const full of files) {
  const base = path.basename(full);
  if (base === "stats-data.example.json") {
    const text = fs.readFileSync(full, "utf8");
    assert(text.includes("FAKE") && text.includes("not real data"), "example file marker");
  }
  if (full.startsWith(dataDir + path.sep) && /stats-.*\.json$/i.test(base)) {
    assert(false, "shipped stats file " + base);
  }
}
function keyWalk(value, where) {
  if (!value || typeof value !== "object") return;
  for (const key of Object.keys(value)) {
    if (key === "price" || key === "plays" || key === "acquired") failures.push(where + " key " + key);
    else keyWalk(value[key], where + "." + key);
  }
}
keyWalk(json.enrich, "enrich");

const statsJs = read("stats.js");
const statsCore = read("stats-core.mjs");
assert(!statsJs.includes("onSnapshot") && !statsJs.includes("getDocs"), "stats queries");
assert(!statsJs.includes("localStorage") && !statsJs.includes("sessionStorage") && !/\bcaches\b/.test(statsJs), "stats storage");
assert(!statsCore.includes("localStorage") && !statsJs.includes("innerHTML"), "no innerHTML");
for (const name of OWNER_NAMES) {
  assert(!new RegExp("\\b" + name + "\\b").test(statsCore), "core names " + name);
}
assert(html.includes('route: "stats"') && html.includes('src="./stats.js"'), "stats route");
assert(!html.includes("data/stats-"), "no stats json url");

const sw = read("sw.js");
assert(sw.includes('var VERSION = "2026.11.21.235";'), "version");
assert(sw.includes('"./stats.js"') && sw.includes('"./stats-core.mjs"'), "shell files");
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
assert(fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt, "origin guard");

const rules = read("docs/accounts/firestore.rules");
const previous = execFileSync("git", ["show", "origin/main:docs/accounts/firestore.rules"], { cwd: root, encoding: "utf8" });
for (const header of ["match /allowlist/{email}", "match /users/{uid}", "match /shelves/{uid}"]) {
  assert(matchBlock(rules, header) === matchBlock(previous, header), header + " changed");
}
const statsBlock = matchBlock(rules, "match /stats/{uid}");
assert(statsBlock.includes("allow get: if approved() && request.auth.uid == uid;"), "stats get");
assert(statsBlock.includes("allow list: if false;"), "stats list");
assert(statsBlock.includes("allow delete: if approved() && request.auth.uid == uid;"), "stats delete");
assert(rules.includes("function statsShape(d)"), "stats shape");
assert(rules.includes("d.plays.games.size() <= 2000"), "plays cap");
assert(rules.includes("d.spend.games.size() <= 500"), "spend cap");
assert(rules.includes("d.createdAt == resource.data.createdAt"), "createdAt unchanged");
assert(!/firebase\.storage|\bFunctions\b/i.test(rules), "no extra products in rules");
const accounts = read("docs/ACCOUNTS.md");
assert(accounts.includes("stats/{uid}") && accounts.includes("stats-import.json"), "accounts docs");
assert(accounts.includes("never ships this data as a file") || accounts.includes("never ships this data"), "docs privacy");

const overrideBlock = html.slice(html.indexOf("var MY_RATING_OVERRIDES"), html.indexOf("/* Display names for group ratings"));
for (const slug of Object.keys(MY_RATING_OVERRIDES)) {
  assert(overrideBlock.includes('"' + slug + '"'), "override " + slug);
  assert(overrideBlock.includes(String(MY_RATING_OVERRIDES[slug].bggId)), slug + " id");
  assert(overrideBlock.includes("rating: " + MY_RATING_OVERRIDES[slug].rating), slug + " rating");
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("stats checks ok (" + games.length + " games)");
