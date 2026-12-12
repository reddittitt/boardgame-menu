/* Game-night picker config, pool, and vacation isolation. Run: node tests/check-game-night-picker.mjs */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const failures = [];

function assert(cond, message) {
  if (!cond) failures.push(message);
}

function extract(source, name) {
  const token = "function " + name;
  const start = source.indexOf(token);
  assert(start > 0, "missing " + name);
  if (start < 0) return "";
  let i = source.indexOf("{", start);
  let depth = 0;
  for (; i < source.length; i++) {
    if (source[i] === "{") depth += 1;
    else if (source[i] === "}") {
      depth -= 1;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  assert(false, "unclosed " + name);
  return "";
}

function slugify(value) {
  return String(value).toLowerCase().replace(/[:'"]/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function validEventDate(id) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(id)) return false;
  const parts = id.split("-").map(Number);
  const year = parts[0];
  const month = parts[1];
  const day = parts[2];
  if (year < 2020 || year > 2100) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return dt.getUTCFullYear() === year && dt.getUTCMonth() === month - 1 && dt.getUTCDate() === day;
}

const pickerVote = JSON.parse(fs.readFileSync(path.join(root, "data/picker-vote.json"), "utf8"));
const days = JSON.parse(fs.readFileSync(path.join(root, "data/game-days.json"), "utf8"));
const pre = JSON.parse(fs.readFileSync(path.join(root, "data/preordered.json"), "utf8"));
const preIds = new Set((pre.ids || []).map(String));
const dayIds = new Set();
(days.dates || []).forEach(function (row) {
  if (row && row.id) dayIds.add(row.id);
  if (row && row.date) dayIds.add(row.date);
});

assert(pickerVote.eventId === "2027-01-18", "vacation eventId " + pickerVote.eventId);
assert(pickerVote.picksMax === 100, "vacation picksMax " + pickerVote.picksMax);
assert(pickerVote.events && pickerVote.events["sunday-dec13"], "sunday-dec13 config");
const night = pickerVote.events["sunday-dec13"];
assert(night.eventId === "2026-12-13", "game night eventId " + night.eventId);
assert(night.picksMax === 8, "game night picksMax " + night.picksMax);
assert(night.title === "Sunday Game Night", "title " + night.title);
assert(night.lead === "Heart the games you'd like to play on Sunday. Pick up to 8, save them with your first name, and everyone can see the results.", "lead");
assert(night.pool && night.pool.owner === "Cody", "pool owner");
assert(night.pool.difficulty === "easy", "pool difficulty");
assert(night.pool.minPlayers === 4, "pool min players");
assert(night.pool.maxMinutes === 60, "pool max minutes");
assert(Array.isArray(night.pool.include) && night.pool.include.length === 0, "include starts empty");
const nightExclude = [
  "agent-avenue",
  "archduke",
  "blokus",
  "brick-like-this",
  "camel-up-the-card-game",
  "century-golem-edition",
  "cozy-stickerville",
  "dutch-blitz",
  "five-crowns",
  "forest-shuffle",
  "kingdomino-origins",
  "money",
  "monkey-palace",
  "my-lil-everdell",
  "mycelia",
  "pandemic",
  "rage",
  "ravine",
  "sequence",
  "spot-it",
  "ticket-to-ride-first-journey-u-s",
  "unicorn-glitterluck-cloud-stacking"
];
assert(JSON.stringify(night.pool.exclude) === JSON.stringify(nightExclude), "game night exclude " + JSON.stringify(night.pool.exclude));
assert(!JSON.stringify(pickerVote).includes("script.google.com"), "config does not copy the endpoint");

Object.keys(pickerVote.events).forEach(function (key) {
  const row = pickerVote.events[key];
  assert(validEventDate(row.eventId), key + " eventId " + row.eventId);
  assert(row.eventId !== pickerVote.eventId, key + " reuses the vacation event");
  assert(!dayIds.has(row.eventId), key + " is a game day");
});

const names = ["blankFacet", "playerSpan", "countIncluded", "playMinutes", "timeHits", "weightBand", "pickerDifficulty", "pickPlayersBox", "pickVacationEligible", "pickEventPool", "eventCfgFor", "voteSlugList", "vacationAllowSlug", "knownVoteEvent", "requestedVoteEvent", "pickDraftStorageKey", "pickHref", "pickWhoQuery", "pickResultsHref", "pickBackHref", "mechanicSlug", "pickBestCounts", "pickBestText", "pickBestFit", "pickFacetFit", "textHits", "pickListEligible", "pickMatches", "pickCriteriaMatch"];
const extracted = names.map(function (name) { return extract(html, name); }).join("\n");
const excludeBlock = html.match(/var PICK_CODY_VACATION_EXCLUDE = \{([\s\S]*?)\};/);
assert(excludeBlock, "vacation exclude list");
const excludeSlugs = excludeBlock ? [...excludeBlock[1].matchAll(/"([a-z0-9-]+)"/g)].map(function (match) { return match[1]; }) : [];

const jsonStart = html.indexOf('<script id="games-json"');
const json = JSON.parse(html.slice(html.indexOf(">", jsonStart) + 1, html.indexOf("</script>", jsonStart)));
const OWNER_NAMES = ["Cody", "Zeek", "Tim", "John", "Ryan", "Andrew"];
function ownersFor(id) {
  const row = (json.ownersByBggId || {})[String(id || "")];
  return Array.isArray(row) ? row.slice() : [];
}
function orderOwners(list) {
  return OWNER_NAMES.filter(function (name) { return list.includes(name); });
}
const games = {};
(json.names || []).forEach(function (name) {
  const slug = slugify(name);
  const game = Object.assign({ name: name, slug: slug }, (json.enrich && json.enrich[slug]) || {});
  let gathered = ownersFor(game.bggId);
  if (String(game.bggId) === "13") gathered = gathered.concat(ownersFor("152959"));
  if (game.unowned === true) {
    /* cited, not owned */
  } else if (game.mine === true || (game.mine !== true && game.group !== true)) {
    if (!gathered.includes("Cody")) gathered.push("Cody");
  }
  game.owners = orderOwners(gathered);
  game.preordered = preIds.has(String(game.bggId));
  games[slug] = game;
});

const api = new Function("DATA", "games", "excludeSlugs", "pickerVote", extracted + `
  var PICK_KEY = "bgq_picker_picks";
  var PICK_CODY_VACATION_EXCLUDE = {};
  excludeSlugs.forEach(function (slug) { PICK_CODY_VACATION_EXCLUDE[slug] = 1; });
  var vacCfg = pickerVote;
  var vacActiveKey = "";
  var remotePages = {};
  function playOwners(game) {
    var owners = game && Array.isArray(game.owners) ? game.owners.slice() : [];
    if (game && game.preordered) return owners.filter(function (name) { return name !== "Cody"; });
    return owners;
  }
  function ownersHit(game, who) {
    var owners = (game && game.owners) || [];
    if (!who || !who.length) return true;
    for (var i = 0; i < who.length; i++) if (owners.indexOf(who[i]) !== -1) return true;
    return false;
  }
  function ownersHitPlay(game, who) {
    var owners = playOwners(game);
    if (!who || !who.length) {
      if (game && game.preordered && !owners.length) return false;
      return true;
    }
    for (var i = 0; i < who.length; i++) if (owners.indexOf(who[i]) !== -1) return true;
    return false;
  }
  function setActive(key) { vacActiveKey = key || ""; }
  return {
    setActive: setActive,
    vacationAllowSlug: vacationAllowSlug,
    pickEventPool: pickEventPool,
    knownVoteEvent: knownVoteEvent,
    requestedVoteEvent: requestedVoteEvent,
    pickDraftStorageKey: pickDraftStorageKey,
    pickHref: pickHref,
    pickResultsHref: pickResultsHref,
    pickBackHref: pickBackHref,
    pickerDifficulty: pickerDifficulty,
    playerSpan: playerSpan,
    countIncluded: countIncluded,
    playMinutes: playMinutes,
    pickPlayersBox: pickPlayersBox,
    ownersHitPlay: ownersHitPlay,
    pickMatches: pickMatches,
    pickCriteriaMatch: pickCriteriaMatch
  };
`)(games, games, excludeSlugs, pickerVote);

assert(api.knownVoteEvent("sunday-dec13") === "sunday-dec13", "known key");
assert(api.knownVoteEvent("Sunday-Dec13") === "sunday-dec13", "known key ignores case");
assert(api.knownVoteEvent("not-a-night") === "", "unknown key is not an event");
assert(api.knownVoteEvent("night-2026-12-20") === "", "a firestore key is not a json event");
assert(api.knownVoteEvent("2026-12-13") === "", "a raw date is not a key");
assert(api.requestedVoteEvent(new URLSearchParams("event=Sunday-Dec13")) === "sunday-dec13", "event param");
assert(api.requestedVoteEvent(new URLSearchParams("who=cody")) === "", "vacation has no event param");

assert(api.pickDraftStorageKey("") === "bgq_picker_picks", "vacation draft key");
assert(api.pickDraftStorageKey("sunday-dec13") === "bgq_picker_picks:sunday-dec13", "game night draft key");

const vacationHref = api.pickHref({ who: ["Cody"], players: "", best: false, time: "", difficulty: "", kind: "", mechanic: "", q: "", picks: [], urlPicks: false, event: "" });
assert(vacationHref === "#/pick?who=cody", "vacation href " + vacationHref);
assert(!vacationHref.includes("event="), "vacation href adds no event");
const nightHref = api.pickHref({ who: ["Cody"], event: "sunday-dec13", players: "4", best: false, time: "", difficulty: "", kind: "", mechanic: "", q: "", picks: [], urlPicks: false });
assert(nightHref === "#/pick?who=cody&event=sunday-dec13&players=4", "game night href " + nightHref);
const vacationResults = api.pickResultsHref({ who: ["Cody"], event: "" });
assert(vacationResults === "#/pick/results?who=cody", "vacation results " + vacationResults);
assert(api.pickResultsHref({ who: ["Cody"], event: "sunday-dec13" }) === "#/pick/results?who=cody&event=sunday-dec13", "game night results link");
assert(api.pickBackHref(["Cody"], "") === "#/pick?who=cody", "vacation back link");
assert(api.pickBackHref(["Cody"], "sunday-dec13") === "#/pick?who=cody&event=sunday-dec13", "game night back link");

api.setActive("");
let vacationCount = 0;
Object.keys(games).forEach(function (slug) {
  if (api.vacationAllowSlug(slug)) vacationCount += 1;
});
const vacationOwned = Object.keys(games).filter(function (slug) {
  return games[slug].owners.includes("Cody") && excludeSlugs.indexOf(slug) === -1;
});
assert(vacationCount === vacationOwned.length, "vacationAllowSlug drifted " + vacationCount + " vs " + vacationOwned.length);
assert(vacationCount === 169, "vacation pool " + vacationCount);
assert(api.vacationAllowSlug("spot-it") === false, "Spot it stays off the vacation list");
assert(api.vacationAllowSlug("pandemic") === true, "Pandemic stays on the vacation list");
assert(api.vacationAllowSlug("catan") === true, "Catan stays on the vacation list");
assert(api.vacationAllowSlug("gloomhaven") === false, "an unowned game stays off the vacation list");

api.setActive("sunday-dec13");
const cfg = pickerVote.events["sunday-dec13"];
const include = new Set(cfg.pool.include || []);
const exclude = new Set(cfg.pool.exclude || []);
function seats(game, count) {
  const span = api.playerSpan(api.pickPlayersBox(game) || (game.players ? String(game.players).trim() : ""));
  return !!(span && api.countIncluded(span, String(count)));
}
function shortEnough(game, max) {
  const minutes = api.playMinutes(game, 0);
  return !!(minutes && minutes.max <= max);
}
function ruleAllows(game) {
  if (!api.ownersHitPlay(game, [cfg.pool.owner])) return false;
  if (game.preordered) return false;
  if (exclude.has(game.slug)) return false;
  if (include.has(game.slug)) return true;
  if (api.pickerDifficulty(game) !== cfg.pool.difficulty) return false;
  if (!seats(game, cfg.pool.minPlayers)) return false;
  if (!shortEnough(game, cfg.pool.maxMinutes)) return false;
  return true;
}

const pooled = [];
Object.keys(games).forEach(function (slug) {
  const game = games[slug];
  const got = api.pickEventPool(game, cfg);
  const want = ruleAllows(game);
  assert(got === want, slug + " pool " + got + " rule " + want);
  assert(api.vacationAllowSlug(slug) === got, slug + " active pool disagrees");
  if (got) pooled.push(game);
});
assert(pooled.length > 0, "pool is empty");
pooled.forEach(function (game) {
  assert(api.ownersHitPlay(game, ["Cody"]), game.slug + " is not Cody-played");
  assert(!game.preordered, game.slug + " is preordered");
  assert(api.pickerDifficulty(game) === "easy", game.slug + " difficulty " + api.pickerDifficulty(game));
  assert(seats(game, 4), game.slug + " does not seat 4");
  const minutes = api.playMinutes(game, 0);
  assert(minutes && minutes.max <= 60, game.slug + " time");
});

["codenames", "just-one", "so-clover", "blank-slate", "azul", "ticket-to-ride"].forEach(function (slug) {
  assert(api.pickEventPool(games[slug], cfg) === true, slug + " should be in the pool");
});
nightExclude.forEach(function (slug) {
  const game = games[slug];
  assert(game, "missing excluded game " + slug);
  assert(api.pickEventPool(game, cfg) === false, slug + " is still in the game night pool");
  assert(!pooled.some(function (row) { return row.slug === slug; }), slug + " was counted in the pool");
});
assert(pooled.length === 75, "game night pool " + pooled.length);
["catan", "jaipur", "brass-pittsburgh", "growing-grounds", "radlands", "gloomhaven"].forEach(function (slug) {
  assert(games[slug], "missing fixture " + slug);
  assert(api.pickEventPool(games[slug], cfg) === false, slug + " should be out of the pool");
});
assert(api.pickerDifficulty(games["radlands"]) === "", "Radlands has no weight");
assert(games["growing-grounds"].preordered === true, "Growing Grounds is preordered");
assert(!games["gloomhaven"].owners.includes("Cody"), "fixture game is not Cody's");
assert(excludeSlugs.includes("spot-it"), "Spot it is a vacation exclusion");

assert(html.includes("This game night link isn\\'t active."), "inactive copy");
assert(html.includes("Loading\\u2026"), "loading line");
assert(html.includes('if (!pickVacationEligible(game, state.who)) return false;'), "vacation exclude check stays");
assert(html.includes('if (!ownersHitPlay(game, state.who)) return false;'), "playOwners check stays");
assert(html.includes('var PICK_KEY = "bgq_picker_picks";'), "vacation draft key constant");
assert(!/vac\.eventId\s*=\s*[^;\n]*get\("event"\)/.test(html), "event param is not used as an eventId");
assert(html.includes('vac.eventId = src.eventId ? String(src.eventId).trim() : ""'), "eventId comes from config");
const script = fs.readFileSync(path.join(root, "apps-script/gameday.gs"), "utf8");
assert(!script.includes("sunday-dec13"), "script has no game-night key");
assert(!script.includes("2026-12-13"), "script was not given a new cap");
assert(!JSON.stringify(days).includes("2026-12-13"), "game day list was not edited");

const nightNames = pooled.map(function (game) { return game.name; }).sort(function (a, b) {
  return a.localeCompare(b, undefined, { sensitivity: "base" });
});
const notMine = pooled.filter(function (game) { return game.mine !== true; }).map(function (game) { return game.name; });
console.log("game night pool " + pooled.length + (notMine.length ? "; Cody-played without mine=true: " + notMine.join(", ") : ""));
console.log(nightNames.join("; "));

assert(api.pickEventPool(games.azul, { pool: { slugs: ["azul"] } }) === true, "slug pool keeps a known owned game");
assert(api.pickEventPool(games.catan, { pool: { slugs: ["azul"] } }) === false, "slug pool drops a game that is not listed");
assert(api.pickEventPool(games.gloomhaven, { pool: { slugs: ["gloomhaven"] } }) === true, "slug pool keeps a catalog game that is not Cody's");
assert(api.pickEventPool(games["growing-grounds"], { pool: { slugs: ["growing-grounds"] } }) === false, "slug pool still drops a preorder");
assert(api.pickEventPool(games.azul, { pool: { slugs: ["gloomhaven"] } }) === false, "slug pool still drops a game that is not listed");

const facetValues = {
  players: ["", "2", "4", "7"],
  time: ["", "under30", "30-60", "120"],
  difficulty: ["", "easy", "medium", "heavy"],
  kind: ["", "party", "strategy", "card"],
  mechanic: ["", "deck-building", "worker-placement"]
};
const sample = Object.keys(games).filter(function (slug) {
  return excludeSlugs.indexOf(slug) === -1;
}).slice(0, 40);
let rng = 1;
function nextRand() {
  rng = (rng * 1664525 + 1013904223) >>> 0;
  return rng / 4294967296;
}
for (let n = 0; n < 12; n++) {
  const state = {
    who: ["Cody"],
    event: "",
    players: facetValues.players[Math.floor(nextRand() * facetValues.players.length)],
    time: facetValues.time[Math.floor(nextRand() * facetValues.time.length)],
    difficulty: facetValues.difficulty[Math.floor(nextRand() * facetValues.difficulty.length)],
    kind: facetValues.kind[Math.floor(nextRand() * facetValues.kind.length)],
    mechanic: facetValues.mechanic[Math.floor(nextRand() * facetValues.mechanic.length)],
    q: "",
    best: false
  };
  if (state.players && nextRand() > 0.5) state.best = true;
  const criteria = {
    players: state.players,
    best: state.best,
    time: state.time,
    difficulty: state.difficulty,
    kind: state.kind,
    mechanic: state.mechanic
  };
  sample.forEach(function (slug) {
    const game = games[slug];
    assert(api.pickCriteriaMatch(game, criteria) === api.pickMatches(game, state), "criteria match drifted for " + slug);
  });
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("ok game night picker");
