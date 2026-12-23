/* Newcomer picker blurbs. Run: node tests/check-picker-blurbs.mjs */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const failures = [];

function assert(cond, message) {
  if (!cond) failures.push(message);
}

function slugify(value) {
  return String(value).toLowerCase().replace(/[:'"]/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

const jsonStart = html.indexOf('<script id="games-json"');
const json = JSON.parse(html.slice(html.indexOf(">", jsonStart) + 1, html.indexOf("</script>", jsonStart)));
const OWNER_NAMES = ["Cody", "Zeek", "Tim", "John", "Ryan", "Andrew"];
const KIND_IDS = ["party", "kids", "coop", "strategy", "card", "puzzle", "dice", "word", "duel"];
const KINDS_ONLY = new Set([
  "burgle-bros-3-future-flip",
  "candy-land-bluey",
  "parks-europe",
  "square-one"
]);
const UNSOURCED = [
  "altera",
  "annulet",
  "honors-end",
  "square-one",
  "candy-land-bluey",
  "corps-of-discovery-ultimate-edition",
  "everdell-journeys",
  "gather-an-everdell-card-game",
  "an-infamous-traffic-second-edition",
  "parks-europe",
  "tag-team-snk-arcade-legends",
  "unmatched-adventures-teenage-mutant-ninja-turtles"
];
const map = json.ownersByBggId || {};

function ownersFor(id) {
  const row = map[String(id || "")];
  return Array.isArray(row) ? row.slice() : [];
}
function orderOwners(list) {
  return OWNER_NAMES.filter((name) => list.includes(name));
}
function hasRepoSource(slug, game) {
  if (game.quickStart || game.teachingScript || game.scoringSummary || game.rulebook) return true;
  return fs.existsSync(path.join(root, "rulebooks", "index", slug + ".json"));
}

const games = {};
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
  games[slug] = game;
}

assert(json.names.length === 911, "catalog size " + json.names.length);
const cody = Object.values(games).filter((game) => game.owners.includes("Cody"));
assert(cody.length === 201, "Cody " + cody.length);

const codySlugs = {};
cody.forEach((game) => { codySlugs[game.slug] = true; });

for (const slug of Object.keys(json.enrich || {})) {
  const entry = json.enrich[slug];
  if (!entry || !Object.prototype.hasOwnProperty.call(entry, "picker")) continue;
  assert(!!codySlugs[slug], slug + " picker is not Cody-owned");
}

let sourced = 0;
for (const game of cody) {
  const picker = game.picker;
  if (!picker) continue;
  sourced += 1;
  const blurb = typeof picker.blurb === "string" ? picker.blurb.trim() : "";
  const kindsOnly = KINDS_ONLY.has(game.slug);
  if (kindsOnly) {
    assert(blurb.length === 0, game.slug + " should not invent a blurb");
  } else {
    assert(blurb.length > 0, game.slug + " empty blurb");
    const words = blurb.split(/\s+/).filter(Boolean);
    assert(words.length <= 40, game.slug + " blurb words " + words.length);
    assert(/^[^.!?]*\.$/.test(blurb), game.slug + " blurb is not one sentence");
    assert(!/\b(Cody|Zeek|Tim|John|Ryan|Andrew)\b/.test(blurb), game.slug + " blurb names an owner");
  }
  assert(Array.isArray(picker.kinds) && picker.kinds.length > 0, game.slug + " kinds");
  const seen = {};
  (picker.kinds || []).forEach((id) => {
    assert(KIND_IDS.includes(id), game.slug + " kind " + id);
    assert(!seen[id], game.slug + " duplicate " + id);
    seen[id] = true;
  });
  if (game.players === "2") assert(picker.kinds.includes("duel"), game.slug + " 2-player picker needs duel");
}

assert(sourced >= 150, "sourced floor " + sourced);
assert(sourced === 190, "picker objects " + sourced);

const TYPE_IDS = ["party", "kids", "word", "puzzle", "dice", "strategy", "card"];
const TYPE_LABEL = {
  party: "Party",
  kids: "Kids",
  word: "Trivia / word",
  puzzle: "Puzzle / tile",
  dice: "Dice",
  card: "Card game",
  strategy: "Strategy"
};
const STYLE_LABELS = ["Cooperative duo", "Cooperative", "Two-player duel", "Competitive"];
const TYPE_FILLS = {
  "bomb-busters": "puzzle",
  "burgle-bros": "strategy",
  "burgle-bros-2-the-casino-capers": "strategy",
  "chronicles-of-crime": "puzzle",
  "cozy-stickerville": "puzzle",
  "gruntz": "strategy",
  "lairs": "strategy",
  "magic-maze-pocket": "puzzle",
  "pandemic": "strategy",
  "ravine": "card",
  "sky-team": "puzzle",
  "time-to-panic": "party",
  "toy-battle": "card",
  "winnie-the-pooh-serious-detective": "puzzle"
};
const VACATION_EXCLUDE = [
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
const EXCLUDE_WITHOUT_PICKER = [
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
const DASH_WEIGHT = [
  "air-land-and-sea-critters-at-war",
  "critters-at-war-flies-lies-and-supplies",
  "explorers-of-navoria",
  "finspan",
  "fractured-sky",
  "sea-salt-and-paper-includes-expansions-extra-salt-and-extra-pepper"
];
const DASH_RATING = DASH_WEIGHT.filter((slug) => slug !== "sea-salt-and-paper-includes-expansions-extra-salt-and-extra-pepper");

function oneDecimal(value) {
  const n = typeof value === "number" ? value : parseFloat(value);
  if (!Number.isFinite(n)) return "";
  return (Math.round(n * 10) / 10).toFixed(1);
}
function pickCategories(game) {
  const kinds = Array.isArray(game.picker && game.picker.kinds) ? game.picker.kinds : [];
  let type = "\u2014";
  for (const id of TYPE_IDS) {
    if (kinds.includes(id)) {
      type = TYPE_LABEL[id];
      break;
    }
  }
  const coop = kinds.includes("coop");
  const duel = kinds.includes("duel");
  const style = coop && duel ? "Cooperative duo" : coop ? "Cooperative" : duel ? "Two-player duel" : "Competitive";
  const timeText = String(game.time || "");
  const time = timeText ? (/min|hour|hr/i.test(timeText) ? timeText : timeText + " min") : "\u2014";
  const weight = oneDecimal(game.weight);
  const rating = oneDecimal(game.bggRating);
  const poll = game.playerPoll || {};
  const recommended = poll.recommended ? String(poll.recommended).trim() : "";
  const best = poll.best ? String(poll.best).trim() : "";
  const players = game.players ? String(game.players).trim() : "";
  const count = recommended ? "Recommended " + recommended : best ? "Best " + best : players ? "Players " + players : "Players \u2014";
  return {
    type,
    style,
    time,
    difficulty: "Difficulty " + (weight || "\u2014") + " / 5",
    rating: "BGG " + (rating || "\u2014") + " / 10",
    count
  };
}
function vacationEligible(game, who) {
  if (!VACATION_EXCLUDE.includes(game.slug)) return true;
  if (!who.includes("Cody")) return true;
  return (game.owners || []).some((name) => name !== "Cody" && who.includes(name));
}

const excludeBlock = html.match(/var PICK_CODY_VACATION_EXCLUDE = \{([\s\S]*?)\};/);
assert(!!excludeBlock, "vacation exclude constant");
const pageExclude = excludeBlock ? [...excludeBlock[1].matchAll(/"([a-z0-9-]+)"/g)].map((match) => match[1]).sort() : [];
assert(pageExclude.join() === VACATION_EXCLUDE.slice().sort().join(), "exclude list " + pageExclude.join(","));
assert(!json.enrich["we-are-venom"] && !json.names.some((name) => slugify(name) === "we-are-venom"), "no We Are Venom picker entry");

const pickerGames = Object.values(games).filter((game) => game.picker);
assert(pickerGames.length === 190, "picker games " + pickerGames.length);
for (const [slug, typeId] of Object.entries(TYPE_FILLS)) {
  const game = games[slug];
  assert(!!game && game.picker && game.picker.kinds.includes(typeId), slug + " missing type " + typeId);
}
let ineligible = 0;
let eligible = 0;
for (const game of pickerGames) {
  const kinds = game.picker.kinds;
  const typeIds = kinds.filter((id) => TYPE_IDS.includes(id));
  assert(typeIds.length >= 1, game.slug + " has no type id");
  const cats = pickCategories(game);
  assert(TYPE_IDS.map((id) => TYPE_LABEL[id]).includes(cats.type), game.slug + " type " + cats.type);
  assert(STYLE_LABELS.includes(cats.style), game.slug + " style " + cats.style);
  assert(cats.time && cats.time !== "\u2014", game.slug + " time");
  assert(cats.difficulty && cats.rating && cats.count, game.slug + " slots");
  const onVacation = vacationEligible(game, ["Cody"]);
  if (!onVacation) ineligible += 1;
  else eligible += 1;
  if (!onVacation) continue;
  assert(cats.type !== "\u2014" && cats.style && cats.time !== "\u2014", game.slug + " visible slots");
  assert(/^Difficulty (?:\d+\.\d|\u2014) \/ 5$/.test(cats.difficulty), game.slug + " " + cats.difficulty);
  assert(/^BGG (?:\d+\.\d|\u2014) \/ 10$/.test(cats.rating), game.slug + " " + cats.rating);
  assert(/^(?:Recommended |Best |Players )/.test(cats.count), game.slug + " " + cats.count);
}
assert(ineligible === 15, "ineligible picker games " + ineligible);
assert(eligible === 175, "eligible picker games " + eligible);
const visibleCody = cody.filter((game) => vacationEligible(game, ["Cody"]));
assert(visibleCody.length === 176, "visible Cody cards " + visibleCody.length);
for (const game of visibleCody) {
  if (!game.picker) continue;
  const cats = pickCategories(game);
  assert(cats.type !== "\u2014", game.slug + " type dash");
  assert(cats.style !== "\u2014", game.slug + " style dash");
}
for (const slug of VACATION_EXCLUDE) {
  const game = games[slug];
  assert(!!game, "missing excluded " + slug);
  if (EXCLUDE_WITHOUT_PICKER.includes(slug)) assert(!game.picker, slug + " should stay without a blurb");
  else assert(!!game.picker, slug + " should stay sourced");
  assert(!vacationEligible(game, ["Cody"]), slug + " still eligible for Cody");
}
assert(vacationEligible(games["moonrakers-titan-edition"], ["Cody"]), "Titan Edition stays eligible");
assert(!vacationEligible(games["moonrakers"], ["Cody"]), "Moonrakers base is not owned");
assert(vacationEligible(games["spot-it"], ["Tim"]), "Spot it stays for Tim");
assert(vacationEligible(games["jibber-jabble"], ["Cody"]), "Jibber Jabble is on Cody's picker");
assert(vacationEligible(games["just-one"], ["Cody"]), "Just One is on Cody's picker");
assert(vacationEligible(games["so-clover"], ["Cody"]), "So Clover is on Cody's picker");
assert(vacationEligible(games["blank-slate"], ["Cody"]), "Blank Slate is on Cody's picker");
assert(vacationEligible(games["mind-mgmt-the-psychic-espionage-game"], ["Cody"]), "Mind MGMT is on Cody's picker");
assert(vacationEligible(games.charioteer, ["Cody"]), "Charioteer is on Cody's picker");
assert(games["blank-slate"].picker.kinds.includes("party") && games["blank-slate"].picker.kinds.includes("word"), "Blank Slate kinds");
assert(vacationEligible(games["just-one"], ["Tim"]), "Just One stays for Tim");
assert(vacationEligible(games["so-clover"], ["Tim"]), "So Clover stays for Tim");
assert(!vacationEligible(games["growing-grounds"], ["Cody"]), "Growing Grounds stays off Cody's picker");
assert(vacationEligible(games["magical-athlete-second-wind"], ["Cody"]), "Second Wind is on Cody's picker");
assert(vacationEligible(games["mythic-mischief"], ["Cody"]), "Mythic Mischief is on Cody's picker");
assert(!games["mythic-mischief-appendix-a"], "Appendix A is not its own picker page");
for (const slug of DASH_WEIGHT) {
  assert(vacationEligible(games[slug], ["Cody"]), slug + " should stay on the list");
  assert(!Number.isFinite(games[slug].weight), slug + " weight was backfilled");
  assert(pickCategories(games[slug]).difficulty === "Difficulty \u2014 / 5", slug + " difficulty dash");
}
for (const slug of DASH_RATING) {
  assert(!Number.isFinite(games[slug].bggRating), slug + " rating was backfilled");
  assert(pickCategories(games[slug]).rating === "BGG \u2014 / 10", slug + " rating dash");
}
const salt = games["sea-salt-and-paper-includes-expansions-extra-salt-and-extra-pepper"];
assert(salt.bggRating === 8 && !Number.isFinite(salt.weight), "salt expansion gap");
assert(pickCategories(salt).rating === "BGG 8.0 / 10", "salt rating");
const azul = pickCategories(games.azul);
assert(azul.type === "Puzzle / tile" && azul.style === "Competitive" && azul.time === "30\u201345 min", "Azul tags " + JSON.stringify(azul));
assert(azul.difficulty === "Difficulty 1.8 / 5" && azul.rating === "BGG 7.6 / 10" && azul.count === "Recommended 2\u20134", "Azul ratings " + JSON.stringify(azul));
const jaipur = pickCategories(games.jaipur);
assert(jaipur.type === "Card game" && jaipur.style === "Two-player duel" && jaipur.time === "30 min", "Jaipur tags");
assert(jaipur.difficulty === "Difficulty 1.5 / 5" && jaipur.rating === "BGG 7.4 / 10" && jaipur.count === "Recommended 2", "Jaipur ratings");
const pandemic = pickCategories(games.pandemic);
assert(pandemic.type === "Strategy" && pandemic.style === "Cooperative" && pandemic.time === "45 min", "Pandemic tags");
assert(pandemic.difficulty === "Difficulty 2.4 / 5" && pandemic.rating === "BGG 7.4 / 10" && pandemic.count === "Recommended 1\u20134", "Pandemic ratings");
const sky = pickCategories(games["sky-team"]);
assert(sky.type === "Puzzle / tile" && sky.style === "Cooperative duo" && sky.time === "20 min", "Sky Team tags");
assert(sky.difficulty === "Difficulty 2.0 / 5" && sky.rating === "BGG 7.9 / 10" && sky.count === "Recommended 2", "Sky Team ratings");
const keptTags = {
  "burgle-bros-3-future-flip": ["Strategy", "Cooperative"],
  "candy-land-bluey": ["Kids", "Competitive"],
  "square-one": ["Puzzle / tile", "Competitive"],
  "parks-europe": ["Strategy", "Competitive"]
};
for (const [slug, pair] of Object.entries(keptTags)) {
  const cats = pickCategories(games[slug]);
  assert(cats.type === pair[0] && cats.style === pair[1], slug + " " + cats.type + " / " + cats.style);
  assert(vacationEligible(games[slug], ["Cody"]), slug + " should stay visible");
}

for (const slug of UNSOURCED) {
  const game = games[slug];
  assert(!!game, "missing unsourced " + slug);
  if (!game || !game.picker) continue;
  if (KINDS_ONLY.has(slug)) {
    const blurb = typeof game.picker.blurb === "string" ? game.picker.blurb.trim() : "";
    assert(blurb.length === 0, slug + " kinds-only entry invented a blurb");
    continue;
  }
  assert(hasRepoSource(slug, game), slug + " has picker without a repo source");
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("picker blurbs ok (" + sourced + " picker, " + visibleCody.length + " visible for Cody, " + VACATION_EXCLUDE.length + " excluded, " + cody.length + " Cody, " + json.names.length + " names)");
