/* Picker card fields. Run: node tests/check-picker-card-data.mjs */
import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];

function assert(cond, message) {
  if (!cond) failures.push(message);
}

function slugify(value) {
  return String(value).toLowerCase().replace(/[:'"]/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function parseGames(html) {
  const jsonStart = html.indexOf('<script id="games-json"');
  return JSON.parse(html.slice(html.indexOf(">", jsonStart) + 1, html.indexOf("</script>", jsonStart)));
}

function sentences(text) {
  return String(text || "").trim().split(/(?<=[.!?])\s+(?=[A-Z“"])/).filter(Boolean);
}

const MECHANICS = [
  "Action points",
  "Area control",
  "Bidding & betting",
  "Deck building",
  "Deduction & guessing",
  "Dexterity",
  "Drafting",
  "Engine building",
  "Hand management",
  "Piece movement",
  "Push your luck",
  "Racing",
  "Roll and write",
  "Set collection",
  "Tile & pattern building",
  "Trick-taking",
  "Worker placement"
];
const OWNER_NAMES = ["Cody", "Zeek", "Tim", "John", "Ryan", "Andrew"];
const NO_BEST = ["candy-land-bluey", "catan-on-the-road", "hypothetically", "soar"];
const BOX_RE = /^\d+(?:–\d+)?$/;

function blankFacet(value) {
  const text = String(value == null ? "" : value).trim();
  return !text || /^(none|varies|n\/a|unknown|—|-)$/i.test(text);
}
function playerSpan(value) {
  if (blankFacet(value)) return null;
  const text = String(value).trim();
  const nums = text.match(/\d+/g);
  if (!nums) return null;
  const values = nums.map(Number);
  const min = Math.min(...values);
  let max = Math.max(...values);
  const open = /(\+|or more|and up)/i.test(text);
  if (open) max = Math.max(max, 99);
  return { min, max, open };
}
function countIncluded(span, pick) {
  if (!span || !pick) return false;
  if (String(pick) === "7") return span.max >= 7;
  const n = parseInt(pick, 10);
  if (!n) return false;
  return n >= span.min && n <= span.max;
}

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const oldHtml = execFileSync("git", ["show", "origin/main:index.html"], {
  cwd: root,
  encoding: "utf8",
  maxBuffer: 32 * 1024 * 1024
});
const json = parseGames(html);
const oldJson = parseGames(oldHtml);
const map = json.ownersByBggId || {};

function ownersFor(id) {
  const row = map[String(id || "")];
  return Array.isArray(row) ? row.slice() : [];
}
function orderOwners(list) {
  return OWNER_NAMES.filter((name) => list.includes(name));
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

const excludeBlock = html.match(/var PICK_CODY_VACATION_EXCLUDE = \{([\s\S]*?)\};/);
assert(!!excludeBlock, "vacation exclude constant");
const exclude = new Set(excludeBlock ? [...excludeBlock[1].matchAll(/"([a-z0-9-]+)"/g)].map((match) => match[1]) : []);

const eligible = Object.values(games).filter((game) => game.picker && game.owners.includes("Cody") && !exclude.has(game.slug));
assert(eligible.length === 175, "eligible " + eligible.length);
const withDesc = Object.values(games).filter((game) => game.picker && typeof game.picker.desc === "string" && game.picker.desc);
assert(withDesc.length === 175, "desc count " + withDesc.length);
const eligibleSlugs = new Set(eligible.map((game) => game.slug));
for (const game of withDesc) assert(eligibleSlugs.has(game.slug), game.slug + " has desc but is not eligible");

const seenMechanics = new Set();
const nullBest = [];
for (const game of eligible) {
  const picker = game.picker;
  assert(typeof picker.desc === "string" && picker.desc.trim(), game.slug + " missing desc");
  assert(sentences(picker.desc).length === 2, game.slug + " sentences " + sentences(picker.desc).length);
  assert(MECHANICS.includes(picker.mechanic), game.slug + " mechanic " + picker.mechanic);
  seenMechanics.add(picker.mechanic);
  assert(BOX_RE.test(picker.box), game.slug + " box " + picker.box);
  if (picker.best == null) nullBest.push(game.slug);
  else assert(typeof picker.best === "string" && picker.best.trim(), game.slug + " best " + JSON.stringify(picker.best));
  assert(!/\b(Cody|Zeek|Tim|John|Ryan|Andrew)\b/.test(picker.desc), game.slug + " names an owner");
  assert(!picker.desc.includes("  "), game.slug + " double space");
  assert(!/[\r\n]/.test(picker.desc), game.slug + " newline");
}
assert(seenMechanics.size === MECHANICS.length, "mechanics seen " + [...seenMechanics].sort().join(", "));
for (const label of MECHANICS) assert(seenMechanics.has(label), "missing mechanic " + label);
nullBest.sort();
assert(nullBest.join() === NO_BEST.join(), "null best " + nullBest.join(","));

const flip = playerSpan("3–18");
assert(flip && flip.min === 3 && flip.max === 18 && !flip.open, "flip-7 span");
for (const pick of ["3", "4", "5", "6", "7"]) assert(countIncluded(flip, pick), "flip-7 matches " + pick);
for (const pick of ["1", "2"]) assert(!countIncluded(flip, pick), "flip-7 skips " + pick);
const wide = playerSpan("2–10");
assert(wide && wide.min === 2 && wide.max === 10, "2–10 span");
assert(!countIncluded(wide, "1") && countIncluded(wide, "2") && countIncluded(wide, "7"), "2–10 pills");
const crowd = playerSpan("1–100");
assert(crowd && crowd.min === 1 && crowd.max === 100, "1–100 span");
assert(countIncluded(crowd, "1") && countIncluded(crowd, "7"), "1–100 pills");

function core(entry) {
  if (!entry || !entry.picker) return { blurb: undefined, kinds: undefined };
  return { blurb: entry.picker.blurb, kinds: entry.picker.kinds };
}
const expansionEdits = new Set([
  "7-wonders-second-edition",
  "agent-avenue",
  "arcs",
  "container",
  "deep-regrets",
  "finspan",
  "harmonies",
  "lairs",
  "moonrakers-titan-edition",
  "moonrollers",
  "mythic-mischief",
  "night-at-the-zoo",
  "oath",
  "ravine",
  "root",
  "splendor-duel",
  "tend",
  "tiny-towns",
  "unmatched",
  "wandering-towers",
  "wingspan",
  "star-wars-villainous",
  "explorers-of-navoria",
  "fractured-sky",
  "kelp-shark-vs-octopus"
]);
function withoutMyRating(entry) {
  const copy = JSON.parse(JSON.stringify(entry));
  delete copy.myRating;
  return copy;
}
function withoutExpansions(entry) {
  const copy = JSON.parse(JSON.stringify(entry));
  delete copy.expansions;
  return copy;
}
function withoutSymbolFields(entry) {
  const copy = JSON.parse(JSON.stringify(entry));
  for (const exp of copy.expansions || []) {
    if (!exp || typeof exp !== "object") continue;
    delete exp.symbol;
    delete exp.symbolBox;
    delete exp.symbolSource;
  }
  return copy;
}
const CONTENT_KEYS = ["quickStart", "setupByPlayerCount", "playerCountSetup", "setupVariants", "startingResources", "turnStructure", "endOfGame", "endGameScoring", "scoringSummary", "commonMistakes", "firstGameSetup", "remindersText", "teachingScript", "rulesGlossary", "playerAids", "rulebook", "rulesStatus"];
function stripContent(row) {
  const copy = JSON.parse(JSON.stringify(row));
  for (const key of CONTENT_KEYS) delete copy[key];
  return copy;
}
const collectionTeach = new Set([
  "air-land-and-sea-critters-at-war",
  "critters-at-war-flies-lies-and-supplies",
  "kingdomino-origins",
  "marvel-villainous",
  "star-wars-villainous",
  "star-wars-the-deckbuilding-game",
  "moonrakers-titan-edition",
  "tag-team-arthurs-legacy",
  "fractured-sky"
]);
const contentFill = new Set([
  "a-place-for-all-my-books",
  "agent-avenue",
  "air-land-and-sea",
  "air-land-and-sea-spies-lies-and-supplies",
  "burgle-bros",
  "cant-stop",
  "cozy-stickerville",
  "dutch-blitz",
  "got-five",
  "hypothetically",
  "just-one",
  "magic-maze-pocket",
  "magical-athlete",
  "money",
  "rage",
  "rook",
  "shallow-regrets",
  "skip-bo",
  "so-clover",
  "spot-it",
  "survive-the-island",
  "tacta",
  "toy-battle",
  "unicorn-glitterluck-cloud-stacking",
  "wingspan-pocket",
  "blokus",
  "brick-like-this",
  "camel-up-the-card-game",
  "caper-europe",
  "fire-tower",
  "fliptoons",
  "fliptoons-season-2",
  "for-sale-autorama",
  "light-speed-arena",
  "moon-colony-bloodbath",
  "parks-second-edition",
  "rebel-princess-deluxe-edition",
  "tag-team",
  "tenby",
  "winnie-the-pooh-serious-detective",
  "container",
  "deep-regrets",
  "harvest",
  "inkling",
  "kinfire-delve-vainglorys-grotto",
  "mycelia-2024",
  "night-at-the-zoo",
  "ostia-mariner-edition",
  "paladins-of-the-west-kingdom",
  "soar",
  "a-gest-of-robin-hood",
  "chronicles-of-crime",
  "gruntz",
  "men-nefer",
  "monkey-palace",
  "moonrakers",
  "my-lil-everdell",
  "mythic-mischief",
  "point-salad",
  "root",
  "sea-salt-and-paper-includes-expansions-extra-salt-and-extra-pepper",
  "the-old-kings-crown",
  "thunder-road-vendetta-maximum-chrome",
  "vegetable-stock",
  "wingspan-asia",
  "the-crew-journey-to-the-ends-of-the-earth",
  "air-land-and-sea-critters-at-war",
  "critters-at-war-flies-lies-and-supplies",
  "kingdomino-origins",
  "marvel-villainous",
  "star-wars-villainous",
  "star-wars-the-deckbuilding-game",
  "moonrakers-titan-edition",
  "tag-team-arthurs-legacy",
  "fractured-sky"
]);
const groupFill = new Set([
  "alibis",
  "anomia-party-edition",
  "brian-boru-high-king-of-ireland",
  "bugs-in-the-kitchen",
  "clue-treachery-at-tudor-mansion",
  "diamant",
  "dixit-journey",
  "doomlings",
  "dragons-breath",
  "forbidden-bridge",
  "fun-facts",
  "galaxy-trucker",
  "garden-guests",
  "horrified-american-monsters",
  "hummingbirds",
  "illusion",
  "itchy-feet-the-travel-game",
  "jenga-maker",
  "jungle-speed",
  "loopin-louie",
  "modern-art-card-game",
  "monza",
  "on-the-dot",
  "pictures",
  "pit",
  "rack-o",
  "rhino-hero",
  "santorini-pantheon-edition",
  "snailed-it",
  "stop-thief",
  "tac-tac-jack",
  "tapple",
  "the-mind",
  "yahtzee",
  "a-fake-artist-goes-to-new-york",
  "biblios",
  "bohnanza",
  "camel-up-second-edition",
  "captain-sonar",
  "carcassonne-the-city",
  "concept",
  "deception-murder-in-hong-kong",
  "el-grande",
  "forbidden-desert",
  "high-society",
  "horrified",
  "karuba",
  "magic-maze",
  "medici",
  "micromacro-crime-city",
  "mission-red-planet-second-third-edition",
  "my-city",
  "my-little-scythe",
  "puerto-rico",
  "survive-escape-from-atlantis",
  "the-castles-of-burgundy",
  "the-grizzled",
  "through-the-desert",
  "times-up-title-recall",
  "orl-ans",
  "race-for-the-galaxy",
  "five-tribes-the-djinns-of-naqala",
  "raiders-of-the-north-sea",
  "roll-for-the-galaxy",
  "thats-pretty-clever",
  "raiders-of-scythia",
  "small-world",
  "carpe-diem",
  "ready-set-bet",
  "dixit",
  "mysterium",
  "dixit-odyssey",
  "stockpile",
  "quadropolis",
  "shadows-over-camelot",
  "jamaica",
  "carcassonne-hunters-and-gatherers",
  "colosseum",
  "silver-and-gold",
  "oh-my-goods",
  "the-pillars-of-the-earth",
  "the-loop",
  "the-lost-expedition",
  "planet-unknown",
  "memoir-44",
  "notre-dame",
  "aquatica",
  "atlantis-rising-second-edition",
  "windmill-valley",
  "trains",
  "the-magnificent",
  "shakespeare",
  "the-networks-primetime",
  "kanagawa",
  "pictomania-second-edition",
  "zooloretto",
  "meeple-circus",
  "canopy",
  "flick-em-up",
  "worlds-fair-1893",
  "smash-up",
  "mists-over-carcassonne",
  "wild-space",
  "steam-park",
  "cartagena",
  "rummikub",
  "scotland-yard",
  "junk-art",
  "kites",
  "once-upon-a-castle",
  "queendomino",
  "pyramix",
  "ito",
  "love-letter",
  "icecool2",
  "memoarrr",
  "whale-riders",
  "carcassonne-over-hill-and-dale",
  "great-western-trail",
  "nemesis",
  "a-feast-for-odin",
  "scythe",
  "kanban-ev",
  "caverna-the-cave-farmers",
  "grand-austria-hotel",
  "power-grid",
  "tzolkin-the-mayan-calendar",
  "the-gallerist",
  "maracaibo",
  "teotihuacan-city-of-gods",
  "robinson-crusoe-adventures-on-the-cursed-island",
  "tigris-and-euphrates",
  "tainted-grail-the-fall-of-avalon",
  "mombasa",
  "iberia",
  "the-7th-continent",
  "star-realms",
  "the-lord-of-the-rings-the-card-game",
  "sherlock-holmes-consulting-detective-the-thames-murders-and-other-cases",
  "cosmic-encounter",
  "sekigahara-the-unification-of-japan",
  "tichu",
  "distilled",
  "mr-president-the-american-presidency-2001-2020",
  "deliverance",
  "the-7th-citadel",
  "calico",
  "ezra-and-nehemiah",
  "almoravid-reconquista-and-riposte-in-spain-1085-1086",
  "comancher-a-the-rise-and-fall-of-the-comanche-empire",
  "nevsky-teutons-and-rus-in-collision-1240-1242",
  "pericles-the-peloponnesian-wars",
  "smash-up-excellent-movies-dudes",
  "wayfarers-of-the-south-tigris",
  "1754-conquest-the-french-and-indian-war",
  "coraquest",
  "for-northwood-a-solo-trick-taking-game",
  "liberty-or-death-the-american-insurrection",
  "sabika",
  "tekhenu-obelisk-of-the-sun",
  "1775-rebellion",
  "boonlake",
  "freedom-the-underground-railroad",
  "near-and-far",
  "smash-up-world-tour-culture-shock",
  "the-thing-the-boardgame",
  "western-legends",
  "all-bridges-burning-red-revolt-and-white-guard-in-finland-1917-1918",
  "castle-panic-big-box",
  "clever-cubed",
  "co-second-chance",
  "dinosaur-island",
  "grove-9-card-solitaire-game",
  "smash-up-big-in-japan",
  "smash-up-that-70s-expansion",
  "smash-up-world-tour-international-incident",
  "sol-last-days-of-a-star",
  "the-ancient-world-second-edition",
  "the-lord-of-the-rings-the-confrontation",
  "tianxia",
  "trismegistus-the-ultimate-formula",
  "after-the-empire",
  "blackout-hong-kong",
  "catacombs-third-edition",
  "codenames-duet",
  "cuzco",
  "dixit-disney-edition",
  "galaxy-trucker-second-edition",
  "isle-of-skye-from-chieftain-to-king",
  "marabunta",
  "match-of-the-century",
  "menara",
  "rush-m-d",
  "smash-up-cease-and-desist",
  "smash-up-oops-you-did-it-again",
  "smash-up-what-were-we-thinking",
  "twice-as-clever",
  "votes-for-women",
  "1812-the-invasion-of-canada",
  "agricola-all-creatures-big-and-small",
  "encyclopedia",
  "forbidden-jungle",
  "harry-potter-hogwarts-battle",
  "hive",
  "lacuna",
  "smash-up-monster-smash",
  "stroganov",
  "tang-garden",
  "alibis",
  "arboretum",
  "banish-the-snakes-a-game-of-st-patrick-in-ireland",
  "cellulose-a-plant-cell-biology-game",
  "cloudage",
  "joraku",
  "orchard-9-card-solitaire-game",
  "pictures",
  "raptor",
  "smash-up-its-your-fault",
  "wilmots-warehouse",
  "lewis-and-clark-the-expedition",
  "smash-up-awesome-level-9000",
  "smash-up-marvel",
  "smash-up-pretty-pretty-smash-up",
  "smash-up-science-fiction-double-feature",
  "tabannusi-builders-of-ur",
  "thats-not-a-hat-pop-culture",
  "the-resistance",
  "anomia-party-edition",
  "carcassonne-the-castle",
  "factory-funner",
  "friday",
  "ghosts-of-christmas",
  "king-of-tokyo",
  "no-thanks",
  "outfoxed",
  "salem-1692",
  "things-in-rings",
  "9-lives",
  "carcassonne-wheel-of-fortune",
  "cockroach-poker-royal",
  "coconuts",
  "cytosis-a-cell-biology-board-game",
  "dark-moon",
  "exit-the-game-the-disappearance-of-sherlock-holmes",
  "exit-the-game-the-secret-lab",
  "exit-the-game-theft-on-the-mississippi",
  "fun-facts",
  "gingerbread-house",
  "land-vs-sea",
  "mr-jack",
  "now-boarding",
  "nyakuza",
  "onirim-second-edition",
  "shake-that-city",
  "star-trek-catan",
  "take-5",
  "trails",
  "two-rooms-and-a-boom",
  "unlock-mystery-adventures-the-house-on-the-hill",
  "valley-of-the-kings",
  "adventure-land",
  "blokus-trigon",
  "disney-villainous-the-worst-takes-it-all",
  "guildhall",
  "kings-forge",
  "machi-koro-legacy",
  "mint-works",
  "mountain-goats",
  "my-farm-shop",
  "nocturne",
  "otys",
  "petrichor",
  "photosynthesis",
  "qwixx",
  "red7",
  "rivals-for-catan",
  "snailed-it",
  "tybor-the-builder",
  "viral",
  "wits-and-wagers",
  "animal-upon-animal",
  "asante",
  "bandu",
  "blokus-3d",
  "blokus-duo",
  "cockroach-poker",
  "dandelions",
  "exit-the-game-the-house-of-riddles",
  "exit-the-game-the-stormy-flight",
  "imagine",
  "mr-jack-pocket",
  "new-york-1901",
  "on-tour",
  "qwirkle",
  "anomia",
  "carcassonne-star-wars",
  "clue-master-detective",
  "fireball-island-the-curse-of-vul-kar",
  "hey-thats-my-fish",
  "in-the-palm-of-your-hand",
  "jenga-maker",
  "loopin-louie",
  "pente",
  "smash-up-the-obligatory-cthulhu-set",
  "space-cadets-dice-duel",
  "super-kawaii-pets",
  "tinderblox",
  "tsuro",
  "10-days-in-europe",
  "abandon-all-artichokes",
  "babel",
  "dont-l-l-a-m-a-dice",
  "dragons-breath",
  "exit-the-game-the-magical-academy",
  "gobblet",
  "itchy-feet-the-travel-game",
  "modern-art-card-game",
  "monza",
  "planet",
  "slide-quest",
  "smash-up-munchkin",
  "tiny-epic-western",
  "carcassonne-the-discovery",
  "catan-junior",
  "l-l-a-m-a",
  "the-chameleon",
  "trash-pandas",
  "vivid-memories",
  "age-of-war",
  "cloud-city",
  "exit-the-game-prison-break",
  "forbidden-sky",
  "labyrinth",
  "pentago",
  "pit",
  "slingz",
  "taco-cat-goat-cheese-pizza",
  "tapple",
  "the-fuzzies",
  "bamboleo",
  "boggle",
  "clue-treachery-at-tudor-mansion",
  "flip-city",
  "math-fluxx",
  "mississippi-queen",
  "oz-fluxx",
  "rat-a-tat-cat",
  "rent-a-hero",
  "rolling-america",
  "scattergories",
  "scrabble",
  "sorry-sliders",
  "star-fluxx",
  "taboo",
  "costa-rica",
  "quiddler",
  "race-to-the-treasure",
  "stratego",
  "13-dead-end-drive",
  "iota",
  "on-the-dot",
  "blink",
  "bugs-in-the-kitchen",
  "the-number",
  "rack-o",
  "upwords",
  "catan-dice-game",
  "clack",
  "fluxx",
  "thats-a-question",
  "scrabble-slam",
  "santorini-second-edition",
  "suburbia",
  "10-days-in-the-usa",
  "5-minute-mystery",
  "agricola",
  "archaeology-the-new-expedition",
  "bang-the-dice-game",
  "battle-line",
  "calavera",
  "capital-lux",
  "carcassonne",
  "cascadia",
  "codenames-pictures",
  "dominion",
  "dragonrealm",
  "exploding-kittens",
  "frogriders",
  "ghost-blitz",
  "icecool",
  "skull",
  "sleeping-queens",
  "spyfall",
  "sushi-go",
  "ticket-to-ride-london",
  "spirit-island",
  "tides-of-time",
  "word-on-the-street"
]);
const videoFill = new Set([
  "1754-conquest-the-french-and-indian-war",
  "1812-the-invasion-of-canada",
  "5-minute-mystery",
  "a-fake-artist-goes-to-new-york",
  "a-gentle-rain",
  "after-the-empire",
  "age-of-war",
  "agricola-all-creatures-big-and-small",
  "ai-space-puzzle",
  "alibis",
  "anomia",
  "anomia-party-edition",
  "archaeology-the-new-expedition",
  "avant-carde",
  "bamboleo",
  "bandu",
  "bear-raid",
  "blackout-hong-kong",
  "botswana",
  "braintopia",
  "bugs-in-the-kitchen",
  "butterfly-garden",
  "camel-up-second-edition",
  "carcassonne-the-castle",
  "cellulose-a-plant-cell-biology-game",
  "checkers",
  "clever-cubed",
  "clue-junior-the-case-of-the-broken-toy",
  "clue-treachery-at-tudor-mansion",
  "co-second-chance",
  "cockroach-poker-royal",
  "coraquest",
  "coup",
  "cytosis-a-cell-biology-board-game",
  "disney-villainous-the-worst-takes-it-all",
  "dixit-odyssey",
  "dont-l-l-a-m-a-dice",
  "doomtown-reloaded",
  "dragons-breath",
  "el-grande",
  "everdell-duo",
  "expedition-famous-explorers",
  "fiction",
  "for-northwood-a-solo-trick-taking-game",
  "forage-a-9-card-solitaire-game",
  "forbidden-bridge",
  "forbidden-jungle",
  "founding-fathers",
  "freedom-the-underground-railroad",
  "frogriders",
  "fugitive",
  "fuse",
  "gemblo",
  "ghost-blitz",
  "ghosts-of-christmas",
  "gobblet",
  "grove-9-card-solitaire-game",
  "hamster-roll",
  "hardback",
  "hey-thats-my-fish",
  "hollywood-1947",
  "icecool2",
  "iota",
  "itchy-feet-the-travel-game",
  "ito",
  "jenga-maker",
  "kalah",
  "kanagawa",
  "kelp-shark-vs-octopus",
  "kill-doctor-lucky",
  "liberty-or-death-the-american-insurrection",
  "loopin-chewie",
  "love-letter",
  "marabunta",
  "match-of-the-century",
  "medici",
  "meeple-circus",
  "memoarrr",
  "mint-works",
  "mission-red-planet-second-third-edition",
  "mombasa",
  "monza",
  "mord-im-arosa",
  "mountain-goats",
  "mr-jack",
  "nevsky-teutons-and-rus-in-collision-1240-1242",
  "new-bedford",
  "new-york-1901",
  "nocturne",
  "notre-dame",
  "nut",
  "oh-my-goods",
  "on-tour",
  "onirim-second-edition",
  "orchard-9-card-solitaire-game",
  "outfoxed",
  "paperback",
  "pente",
  "pericles-the-peloponnesian-wars",
  "pick-a-pepper",
  "pictomania-second-edition",
  "pictures",
  "psychic-pizza-deliverers-go-to-the-ghost-town",
  "race-to-the-treasure",
  "ragnarocks",
  "rat-a-tat-cat",
  "red7",
  "rivals-for-catan",
  "roll-through-the-ages-the-bronze-age",
  "sabika",
  "santorini-new-york",
  "sekigahara-the-unification-of-japan",
  "sequoia",
  "shadows-over-camelot",
  "shh",
  "sleeping-queens",
  "slide-quest",
  "smash-up",
  "snailed-it",
  "sol-last-days-of-a-star",
  "space-cadets-dice-duel",
  "squire-for-hire",
  "star-trek-catan",
  "survive-escape-from-atlantis",
  "suspend",
  "tainted-grail-the-fall-of-avalon",
  "tang-garden",
  "tetrarchia",
  "thats-not-a-hat-pop-culture",
  "the-7th-citadel",
  "the-alpha",
  "the-flow-of-history",
  "the-lord-of-the-rings-fate-of-the-fellowship",
  "the-lord-of-the-rings-the-card-game",
  "the-lord-of-the-rings-the-confrontation",
  "the-search-for-lost-species",
  "tichu",
  "ticket-to-ride-legacy-legends-of-the-west",
  "tigris-and-euphrates",
  "timeline-music-and-cinema",
  "trains",
  "trophies",
  "true-colors",
  "twice-as-clever",
  "twixt",
  "unlock-mystery-adventures-the-house-on-the-hill",
  "voyages",
  "wavelength",
  "western-legends",
  "whale-riders",
  "wild-space",
  "wilmots-warehouse",
  "win",
  "wok-star",
  "worlds-fair-1893",
  "zooloretto",
]);
const slugs = new Set([...Object.keys(oldJson.enrich || {}), ...Object.keys(json.enrich || {})]);
const v211Fill = new Set(["acquire","archduke","backgammon","burgle-bros-3-future-flip","century-golem-edition","chronicles-of-crime","cover-your-assets","deep-regrets","explorers-of-navoria","five-crowns","for-sale","forest-shuffle","fractured-sky","graft","jaipur","monopoly-deal","moonrakers-titan-edition","moonrollers","my-lil-everdell","new-york-zoo","pan-am","parks-second-edition","pillars-of-fate","play-nine","raccoon-tycoon","rage","ravine","sail","scales-of-fate","sequence","shallow-regrets","survive-the-island","tag-team-arthurs-legacy","the-crew-journey-to-the-ends-of-the-earth","time-to-panic","unicorn-glitterluck-cloud-stacking","unmatched-adventures-teenage-mutant-ninja-turtles","wandering-towers","watergate"]);
const v212Fill = new Set(["forbidden-bridge","patrician-towers-of-influence","true-colors","iwo-jima-1945","taj","domain","ultimatch","disney-mickey-and-the-beanstalk","clue-junior-the-case-of-the-broken-toy","fly","tko","memory","checkers","pachisi","pyramid-arcade","robinson-crusoe-adventures-on-the-cursed-island-collectors-edition-gamefound-edition","stockpile-epic-edition"]);
const v214Fill = new Set(["the-uzzle","clue-junior-the-case-of-the-broken-toy","fly","tko","memory","checkers","pachisi","carcassonne-big-box-4"]);
const v215Fill = new Set(["nemos-war-the-ultimate-edition","pyramid-arcade","robinson-crusoe-adventures-on-the-cursed-island-collectors-edition-gamefound-edition","rococo-deluxe-edition","stockpile-epic-edition","suburbia-collectors-edition"]);
const v216Fill = new Set(["dune-imperium","gaia-project","slay-the-spire-the-board-game","through-the-ages-a-new-story-of-civilization","eclipse-second-dawn-for-the-galaxy","terra-mystica","barrage","viticulture-essential-edition","endeavor-deep-sea"]);
const v217Fill = new Set(["terra-mystica","barrage","viticulture-essential-edition","endeavor-deep-sea"]);
const v218Fill = new Set(["terraforming-mars","spirit-island","the-castles-of-burgundy","great-western-trail","nemesis","a-feast-for-odin","scythe","lost-ruins-of-arnak","orl-ans","kanban-ev","crokinole","puerto-rico","cascadia","caverna-the-cave-farmers","agricola"]);
const v219Fill = new Set(["power-grid","tzolkin-the-mayan-calendar","the-gallerist","maracaibo","race-for-the-galaxy","five-tribes-the-djinns-of-naqala","el-grande","clank-a-deck-building-adventure","teotihuacan-city-of-gods","robinson-crusoe-adventures-on-the-cursed-island","tigris-and-euphrates","raiders-of-the-north-sea","tainted-grail-the-fall-of-avalon","dominion","mombasa","iberia","planet-unknown","the-7th-continent","roll-for-the-galaxy"]);
const v220Fill = new Set(["star-realms","ticket-to-ride-europe","the-lord-of-the-rings-the-card-game","thats-pretty-clever","sherlock-holmes-consulting-detective-the-thames-murders-and-other-cases","memoir-44","cosmic-encounter","sekigahara-the-unification-of-japan","castles-of-mad-king-ludwig","the-resistance-avalon","carcassonne","horrified","captain-sonar","tichu","camel-up-second-edition","star-realms-colony-wars","my-city","distilled","calico","near-and-far","dinosaur-island","western-legends","isle-of-skye-from-chieftain-to-king","deception-murder-in-hong-kong"]);
const v221Fill = new Set(["battle-line","hive","lewis-and-clark-the-expedition","wayfarers-of-the-south-tigris","dixit-odyssey","love-letter","cat-in-the-box-deluxe-edition","survive-escape-from-atlantis","small-world","tekhenu-obelisk-of-the-sun","for-northwood-a-solo-trick-taking-game","dixit","mission-red-planet-second-third-edition","arboretum","ready-set-bet","carpe-diem","ezra-and-nehemiah","mysterium","harry-potter-hogwarts-battle","agricola-all-creatures-big-and-small","the-resistance","twice-as-clever","notre-dame","the-pillars-of-the-earth"]);
const v222Fill = new Set(["boonlake","skull","the-loop","through-the-desert","high-society","no-thanks","the-lord-of-the-rings-the-confrontation","stockpile","aquatica","quadropolis","friday","shadows-over-camelot","forbidden-desert","galaxy-trucker-second-edition","junk-art","raptor","sushi-go","blackout-hong-kong","1775-rebellion","take-5","karuba","the-grizzled","atlantis-rising-second-edition"]);
const v223Fill = new Set(["freedom-the-underground-railroad","carcassonne-hunters-and-gatherers","windmill-valley","queendomino","colosseum","medici","the-7th-citadel","silver-and-gold","a-fake-artist-goes-to-new-york","magic-maze","mr-jack","photosynthesis","trains","the-magnificent","shakespeare","oh-my-goods","menara","carcassonne-the-castle","onirim-second-edition","wits-and-wagers","clever-cubed","bang-the-dice-game","trismegistus-the-ultimate-formula","the-networks-primetime","smash-up-awesome-level-9000","my-little-scythe","co-second-chance","kanagawa","red7","disney-villainous-the-worst-takes-it-all","qwixx","exit-the-game-the-secret-lab","werewords","fugitive","dinosaur-world","the-thing-the-boardgame","the-lost-expedition","tang-garden","qwirkle","outfoxed","grove-9-card-solitaire-game","sabika","pictomania-second-edition","carcassonne-the-city","cockroach-poker","spyfall","zooloretto","catacombs-third-edition","meeple-circus","orchard-9-card-solitaire-game","hey-thats-my-fish","ticket-to-ride-london","rivals-for-catan","icecool","two-rooms-and-a-boom","archaeology-the-new-expedition","smash-up-science-fiction-double-feature","worlds-fair-1893","tsuro","mr-jack-pocket","boop","smash-up","encyclopedia","cockroach-poker-royal","coconuts","smash-up-pretty-pretty-smash-up","things-in-rings","animal-upon-animal","smash-up-monster-smash","trails","lacuna","mists-over-carcassonne","wild-space","blokus-duo","steam-park","new-york-1901","1812-the-invasion-of-canada","on-tour","liberty-or-death-the-american-insurrection","cloudage","cartagena","stroganov","guildhall","sol-last-days-of-a-star","smash-up-its-your-fault","dark-moon","after-the-empire","salem-1692","star-trek-catan","rummikub","land-vs-sea","scotland-yard","kites","fireball-island-the-curse-of-vul-kar","gingerbread-house","dixit-disney-edition","coraquest","joraku","rear-window","viral","bandu","tides-of-time","tabannusi-builders-of-ur","blokus-3d","blokus-trigon","planet","marabunta","icecool2","adventure-land","factory-funner","abandon-all-artichokes","rush-m-d","beyond-balderdash","5-minute-mystery","otys","the-ancient-world-second-edition","labyrinth","capital-lux","babel","unlock-mystery-adventures-the-house-on-the-hill","petrichor","smash-up-the-obligatory-cthulhu-set","memoarrr","machi-koro-legacy","space-cadets-dice-duel","smash-up-cease-and-desist","tiny-epic-western","nevsky-teutons-and-rus-in-collision-1240-1242","cytosis-a-cell-biology-board-game","match-of-the-century","the-chameleon","exit-the-game-theft-on-the-mississippi","taco-cat-goat-cheese-pizza","scrabble","votes-for-women","cuzco"]);
const v224Fill = new Set(["red7","disney-villainous-the-worst-takes-it-all","qwixx","exit-the-game-the-secret-lab","werewords","fugitive","dinosaur-world","the-thing-the-boardgame","the-lost-expedition","tang-garden","qwirkle","outfoxed","grove-9-card-solitaire-game","sabika","pictomania-second-edition","carcassonne-the-city","cockroach-poker","spyfall","zooloretto","catacombs-third-edition","meeple-circus","orchard-9-card-solitaire-game","hey-thats-my-fish","ticket-to-ride-london","rivals-for-catan","icecool","two-rooms-and-a-boom"]);
const v225Fill = new Set(["archaeology-the-new-expedition","smash-up-science-fiction-double-feature","worlds-fair-1893","tsuro","mr-jack-pocket","boop","smash-up","encyclopedia","cockroach-poker-royal","coconuts","smash-up-pretty-pretty-smash-up","things-in-rings","animal-upon-animal","smash-up-monster-smash","trails","lacuna","mists-over-carcassonne","wild-space","blokus-duo","steam-park","new-york-1901","1812-the-invasion-of-canada","on-tour","liberty-or-death-the-american-insurrection","cloudage","cartagena","stroganov","guildhall","sol-last-days-of-a-star","smash-up-its-your-fault","dark-moon","after-the-empire","salem-1692","star-trek-catan","rummikub","land-vs-sea","scotland-yard","kites","fireball-island-the-curse-of-vul-kar","gingerbread-house","dixit-disney-edition","coraquest","joraku","rear-window","viral","bandu","tides-of-time","tabannusi-builders-of-ur","blokus-3d","blokus-trigon","planet","marabunta","icecool2","adventure-land","factory-funner","abandon-all-artichokes","rush-m-d","beyond-balderdash","5-minute-mystery","otys","the-ancient-world-second-edition","labyrinth","capital-lux","babel","unlock-mystery-adventures-the-house-on-the-hill","petrichor","smash-up-the-obligatory-cthulhu-set","memoarrr","machi-koro-legacy","space-cadets-dice-duel","smash-up-cease-and-desist","tiny-epic-western","nevsky-teutons-and-rus-in-collision-1240-1242","cytosis-a-cell-biology-board-game","match-of-the-century","the-chameleon","exit-the-game-theft-on-the-mississippi","taco-cat-goat-cheese-pizza","scrabble","votes-for-women","cuzco"]);
const v226Fill = new Set(["guildhall","sol-last-days-of-a-star","smash-up-its-your-fault","dark-moon","after-the-empire","salem-1692","star-trek-catan","rummikub","land-vs-sea","scotland-yard","kites","fireball-island-the-curse-of-vul-kar","gingerbread-house","dixit-disney-edition","coraquest","joraku","rear-window","viral","bandu","tides-of-time","tabannusi-builders-of-ur","blokus-3d","blokus-trigon","planet","marabunta","icecool2","adventure-land"]);
const v228Fill = new Set(["1754-conquest-the-french-and-indian-war","dimension","goodcritters","carcassonne-star-wars","ghosts-of-christmas","forbidden-jungle","comancher-a-the-rise-and-fall-of-the-comanche-empire","pente","now-boarding","sleeping-queens","whale-riders","scattergories","exit-the-game-the-house-of-riddles","deliverance","kings-forge","asante","my-farm-shop","tybor-the-builder","smash-up-big-in-japan","boggle","trash-pandas","smash-up-what-were-we-thinking","shake-that-city","9-lives","10-days-in-europe","stratego","mississippi-queen","forbidden-sky","sorry-sliders","10-days-in-the-usa","carcassonne-wheel-of-fortune","exit-the-game-the-stormy-flight","gobblet","star-fluxx","carcassonne-over-hill-and-dale","carcassonne-the-discovery","dandelions","thats-not-a-hat-pop-culture","dont-l-l-a-m-a-dice","tianxia","nyakuza","rat-a-tat-cat","deadwood-1876","all-bridges-burning-red-revolt-and-white-guard-in-finland-1917-1918","clue-master-detective","almoravid-reconquista-and-riposte-in-spain-1085-1086","nocturne","smash-up-munchkin","calavera","exploding-kittens","dragonrealm","cloud-city","cellulose-a-plant-cell-biology-game"]);
const v229Fill = new Set(["forbidden-sky","sorry-sliders","10-days-in-the-usa","carcassonne-wheel-of-fortune","exit-the-game-the-stormy-flight","gobblet","star-fluxx","carcassonne-over-hill-and-dale","carcassonne-the-discovery","dandelions","thats-not-a-hat-pop-culture","dont-l-l-a-m-a-dice","tianxia","nyakuza","rat-a-tat-cat","deadwood-1876","all-bridges-burning-red-revolt-and-white-guard-in-finland-1917-1918","clue-master-detective","almoravid-reconquista-and-riposte-in-spain-1085-1086","nocturne","smash-up-munchkin","calavera","exploding-kittens","dragonrealm","cloud-city","cellulose-a-plant-cell-biology-game"]);
const v230Fill = new Set(["rolling-america","quiddler","smash-up-that-70s-expansion","exit-the-game-the-disappearance-of-sherlock-holmes","catan-junior","smash-up-oops-you-did-it-again","rent-a-hero","smash-up-marvel","smash-up-world-tour-international-incident","banish-the-snakes-a-game-of-st-patrick-in-ireland","smash-up-world-tour-culture-shock","iota","13-dead-end-drive","vivid-memories","costa-rica","frogriders","blink","hue","oz-fluxx","slingz","bus","super-kawaii-pets","the-number","once-upon-a-castle","exit-the-game-the-magical-academy","math-fluxx","catan-dice-game","gem","upwords","lie","in-the-palm-of-your-hand","exit-the-game-prison-break","smash-up-excellent-movies-dudes","fluxx","thats-a-question","scrabble-slam","castle-panic-big-box","suburbia"]);
const v227Fill = new Set(["factory-funner","abandon-all-artichokes","rush-m-d","beyond-balderdash","5-minute-mystery","otys","the-ancient-world-second-edition","labyrinth","capital-lux","babel","unlock-mystery-adventures-the-house-on-the-hill","petrichor","smash-up-the-obligatory-cthulhu-set","memoarrr","machi-koro-legacy","space-cadets-dice-duel","smash-up-cease-and-desist","tiny-epic-western","nevsky-teutons-and-rus-in-collision-1240-1242","cytosis-a-cell-biology-board-game","match-of-the-century","the-chameleon","exit-the-game-theft-on-the-mississippi","taco-cat-goat-cheese-pizza","scrabble","votes-for-women","cuzco"]);
const v209Fill = new Set(["blank-slate","bohnanza","coffee-rush-winter","kelp-shark-vs-octopus","kingdomino-origins","raiders-of-scythia","rallyman-gt","tag-team-arthurs-legacy","the-two-towers-trick-taking-game","vinhos-deluxe-edition","brass-pittsburgh","my-lil-everdell","a-gest-of-robin-hood","blokus","caper-europe","fire-tower","men-nefer","money","monkey-palace","mythic-mischief","parks-second-edition","the-old-kings-crown","winnie-the-pooh-serious-detective","fractured-sky"]);
const v208Fill = new Set(["a-place-for-all-my-books", "altera", "annulet", "brass-pittsburgh", "candy-land-bluey", "cant-stop", "catan-on-the-road", "coffee-rush-winter", "corps-of-discovery-duo", "everdell-journeys", "explorers-of-navoria", "finspan", "fliptoons-season-2", "fractured-sky", "gather-an-everdell-card-game", "growing-grounds", "hypothetically", "kingdomino-origins", "my-lil-everdell", "night-at-the-zoo", "ostia-mariner-edition", "parks-europe", "radlands", "rage", "sea-salt-and-paper-includes-expansions-extra-salt-and-extra-pepper", "soar", "tag-team-arthurs-legacy", "tag-team-snk-arcade-legends", "thunder-road-ignition", "unmatched-adventures-teenage-mutant-ninja-turtles", "vegetable-stock", "wingspan-pocket", "wyrmspan"]);
const v208Keys = ["rulebook", "rulebookSearchable", "rulebookPublisher", "rulesStatus", "remindersText", "howToPlayVideo", "playerPoll", "bggTime", "bggRating", "bggRank", "weight", "year", "bgStatsUrl", "endOfGame", "teachingScript", "commonMistakes", "rulesGlossary", "startingResources", "setupByPlayerCount", "playerCountSetup", "firstGameSetup"];
const v210Fill = new Set(["corps-of-discovery-duo", "ra-the-dice-game", "gather-an-everdell-card-game", "everdell-journeys"]);
const v210Keys = ["rulebook", "rulebookSearchable", "rulesStatus", "quickStart", "turnStructure", "endOfGame", "endGameScoring", "teachingScript", "commonMistakes", "rulesGlossary", "startingResources", "remindersText", "playerCountSetup", "firstGameSetup"];
function v208Strip(row) {
  const copy = JSON.parse(JSON.stringify(row || {}));
  v208Keys.forEach((key) => delete copy[key]);
  return copy;
}
function v210Strip(row) {
  const copy = JSON.parse(JSON.stringify(row || {}));
  v210Keys.forEach((key) => delete copy[key]);
  return copy;
}
for (const slug of slugs) {
  const oldEntry = oldJson.enrich[slug];
  const entry = json.enrich[slug];
  const pickerAdds = slug === "just-one" || slug === "so-clover" || slug === "jibber-jabble";
  const ownedNow = slug === "magical-athlete-second-wind" || slug === "mythic-mischief";
  const legacyAdd = slug === "mountain-goats-legacy";
  const radlandsMenu = slug === "radlands";
  const tmntSourced = slug === "unmatched-adventures-teenage-mutant-ninja-turtles";
  const infamousStats = slug === "an-infamous-traffic-second-edition";
  const blankSlate = slug === "blank-slate";
  const onTheRoad = slug === "catan-on-the-road";
  const duckOwned = slug === "duck-and-cover";
  const skulls = slug === "skulls-of-sedlec-essential-collection";
  const vegetable = slug === "vegetable-stock";
  const mindMgmt = slug === "mind-mgmt-the-psychic-espionage-game";
  const chariotOwned = slug === "charioteer";
  const wyrmspanOwned = slug === "wyrmspan";
  const coffeeRushWinter = slug === "coffee-rush-winter";
  const rallymanGt = slug === "rallyman-gt";
  if (!pickerAdds && !legacyAdd && !radlandsMenu && !blankSlate && !onTheRoad && !duckOwned && !skulls && !vegetable && !mindMgmt && !chariotOwned && !wyrmspanOwned && !coffeeRushWinter) {
    assert(JSON.stringify(core(oldEntry)) === JSON.stringify(core(entry)), slug + " blurb or kinds changed");
  }
  if (legacyAdd) {
    assert(!!entry, slug + " enrich present");
    if (oldEntry) assert(JSON.stringify(oldEntry) === JSON.stringify(entry), slug + " changed after it was added");
    assert(entry.mine === true && entry.bggId === "460712", slug + " row");
    assert(entry.year === "2026" && entry.players === "2–5" && entry.time === "20–45", slug + " facts");
    assert(entry.rulesStatus === "pending", slug + " rules pending");
    assert(entry.picker && entry.picker.mechanic === "Racing", slug + " picker");
    continue;
  }
  if (entry && entry.unowned === true && !oldEntry) {
    assert(!entry.picker && !entry.teachingScript && entry.mine !== true && entry.group !== true, slug + " unowned shape");
    assert(entry.bggId && entry.year && entry.cover && entry.rulesStatus === "pending", slug + " unowned facts");
    continue;
  }
  if (blankSlate) {
    assert(!!entry, "blank slate enrich");
    assert(entry.mine === true && entry.group !== true && entry.unowned !== true && entry.bggId === "254188", "blank slate row");
    assert(entry.year === "2018" && entry.players === "3–8" && entry.time === "20–35", "blank slate facts");
    assert(entry.bggTime && entry.bggTime.min === 20 && entry.bggTime.max === 35, "blank slate time");
    assert(entry.weight === 1.03 && entry.bggRating === 6.62 && entry.bggRank === 3746, "blank slate stats");
    assert(entry.playerPoll && entry.playerPoll.best === "6–8" && entry.playerPoll.recommended === "4–8", "blank slate poll");
    assert(entry.picker && entry.picker.mechanic === "Deduction & guessing" && entry.picker.box === "3–8" && entry.picker.best === "6–8", "blank slate picker");
    assert(entry.picker.kinds.join() === "party,word", "blank slate kinds");
    assert(typeof entry.scoringSummary === "string" && entry.scoringSummary.includes("25") && entry.quickStart, "blank slate rules");
    assert(String(entry.cover || "").includes("__itemrep/") && String(entry.cover).startsWith("https://cf.geekdo-images.com/"), "blank slate cover");
    assert(entry.rulebook && entry.rulebookSearchable === true, "blank slate rulebook indexed");
    continue;
  }
  if (onTheRoad) {
    assert(!!oldEntry && !!entry, "on the road enrich");
    const stripRoad = (row) => {
      const copy = withoutSymbolFields(row);
      delete copy.rulebookPublisher;
      delete copy.rulebookSearchable;
      delete copy.playerCountSetup;
      delete copy.setupByPlayerCount;
      delete copy.bggRating;
      delete copy.bggRank;
      delete copy.weight;
      delete copy.playerPoll;
      return copy;
    };
    assert(JSON.stringify(stripRoad(entry)) === JSON.stringify(stripRoad(oldEntry)), "on the road changed");
    assert(entry.mine === true && entry.group !== true && entry.unowned !== true && entry.bggId === "464675", "on the road row");
    assert(entry.year === "2026" && entry.players === "3–4" && entry.time === "15", "on the road facts");
    assert(entry.bggTime && entry.bggTime.min === 15 && entry.bggTime.max === 30, "on the road time");
    assert(!entry.expansions, "on the road has no expansions");
    assert(entry.rulebook && entry.howToPlayVideo && entry.howToPlayVideo.url && entry.bgStatsUrl && entry.quickStart && entry.turnStructure && entry.endOfGame && entry.endGameScoring, "on the road essentials");
    assert(entry.picker && entry.picker.mechanic === "Racing" && entry.picker.box === "3–4" && entry.picker.best == null, "on the road picker");
    assert(entry.picker.kinds.join() === "card", "on the road kinds");
    assert(entry.cover === "covers/catan-on-the-road.webp", "on the road cover");
    continue;
  }
  if (duckOwned) {
    assert(!!oldEntry && !!entry, "duck enrich");
    assert(entry.mine === true && entry.group === true && entry.bggId === "422019", "duck row");
    assert(entry.picker && entry.picker.mechanic === "Tile & pattern building" && entry.picker.box === "2–7" && entry.picker.best === "4–6", "duck picker");
    assert(entry.picker.kinds.join() === "party,card", "duck kinds");
    const stripDuck = (row) => {
      const copy = stripContent(row);
      delete copy.picker;
      delete copy.mine;
      return copy;
    };
    assert(entry.teachingScript && entry.quickStart && entry.endGameScoring, "duck sourced rules");
    assert(JSON.stringify(stripDuck(entry)) === JSON.stringify(stripDuck(oldEntry)), "duck changed more than ownership, the picker, and rules content");
    continue;
  }
  if (skulls) {
    assert(!!oldEntry && !!entry && JSON.stringify(entry) === JSON.stringify(oldEntry), "skulls enrich");
    assert(entry.mine === true && entry.group !== true && entry.bggId === "440875", "skulls row");
    assert(entry.year === "2025" && entry.players === "1–4" && entry.time === "20", "skulls facts");
    assert(entry.bggTime && entry.bggTime.min === 20 && entry.bggTime.max === 20, "skulls time");
    assert(entry.bggRating === 7.8 && !entry.bggRank && !entry.weight, "skulls stats");
    assert(!entry.rulebook, "skulls has no publisher pdf link");
    assert(entry.howToPlayVideo && entry.howToPlayVideo.channel === "Button Shy" && entry.quickStart && entry.setupByPlayerCount && entry.turnStructure && entry.endOfGame, "skulls essentials");
    assert(entry.picker && entry.picker.mechanic === "Tile & pattern building" && entry.picker.box === "1–4" && entry.picker.best === "2", "skulls picker");
    assert(entry.picker.kinds.join() === "card", "skulls kinds");
    assert(entry.cover === "covers/skulls-of-sedlec-essential-collection.webp", "skulls cover");
    continue;
  }
  if (mindMgmt) {
    assert(!!entry, "mind mgmt enrich");
    if (oldEntry) {
      const leftMind = withoutSymbolFields(entry);
      const rightMind = withoutSymbolFields(oldEntry);
      delete leftMind.startingResources;
      delete rightMind.startingResources;
      assert(JSON.stringify(leftMind) === JSON.stringify(rightMind), "mind mgmt unchanged");
    }
    assert(entry.mine === true && entry.group !== true && entry.unowned !== true && entry.bggId === "284653", "mind mgmt row");
    assert(entry.year === "2021" && entry.players === "1–5" && entry.time === "60", "mind mgmt facts");
    assert(entry.bggTime && entry.bggTime.min === 60 && entry.bggTime.max === 60, "mind mgmt time");
    assert(entry.weight === 2.9 && entry.bggRating === 7.76 && entry.bggRank === 327, "mind mgmt stats");
    assert(entry.playerPoll && entry.playerPoll.best === "2–3" && entry.playerPoll.recommended === "1–5", "mind mgmt poll");
    assert(entry.picker && entry.picker.mechanic === "Deduction & guessing" && entry.picker.box === "1–5" && entry.picker.best === "2–3", "mind mgmt picker");
    assert(entry.picker.kinds.join() === "strategy", "mind mgmt kinds");
    assert(entry.rulebook && entry.howToPlayVideo && entry.quickStart && entry.teachingScript && entry.commonMistakes && entry.rulesGlossary, "mind mgmt sourced rules");
    assert(String(entry.cover || "").includes("__itemrep/") && String(entry.cover).startsWith("https://cf.geekdo-images.com/"), "mind mgmt cover");
    continue;
  }
  if (wyrmspanOwned) {
    assert(!!oldEntry && !!entry, "wyrmspan enrich");
    assert(entry.mine === true && entry.group !== true && entry.bggId === "410201", "wyrmspan row");
    assert(entry.year === "2024" && entry.players === "1–5" && entry.time === "90", "wyrmspan facts");
    assert(entry.rulebook && entry.howToPlayVideo && entry.quickStart && entry.teachingScript && entry.commonMistakes && entry.rulesGlossary, "wyrmspan sourced rules");
    const stripWyrm = (row) => {
      const copy = stripContent(row);
      delete copy.picker;
      delete copy.mine;
      delete copy.howToPlayVideo;
      delete copy.rulebookSearchable;
      delete copy.bggRating;
      delete copy.bggRank;
      delete copy.weight;
      return copy;
    };
    assert(JSON.stringify(withoutSymbolFields(stripWyrm(entry))) === JSON.stringify(withoutSymbolFields(stripWyrm(oldEntry))), "wyrmspan changed more than ownership, the rulebook, and rules content");
    continue;
  }
  if (chariotOwned) {
    assert(!!oldEntry && !!entry, "charioteer enrich");
    assert(entry.mine === true && entry.group === true && entry.bggId === "339289", "charioteer row");
    assert(entry.myRating === 7 && entry.weight === 2.24 && entry.bggRating === 7.3 && entry.bggRank === 3842, "charioteer kept stats");
    assert(entry.year === "2022" && entry.players === "2–6" && entry.time === "60–120", "charioteer facts");
    assert(entry.picker && entry.picker.mechanic === "Racing" && entry.picker.box === "2–6" && entry.picker.best === "4–5", "charioteer picker");
    assert(entry.picker.kinds.join() === "strategy,card", "charioteer kinds");
    assert(entry.rulebook && entry.howToPlayVideo && entry.quickStart && entry.teachingScript && entry.commonMistakes && entry.rulesGlossary, "charioteer sourced rules");
    const stripChariot = (row) => {
      const copy = stripContent(row);
      delete copy.picker;
      delete copy.mine;
      delete copy.howToPlayVideo;
      delete copy.rulebookSearchable;
      return copy;
    };
    assert(JSON.stringify(stripChariot(entry)) === JSON.stringify(stripChariot(oldEntry)), "charioteer changed more than ownership, the picker, the video, and rules content");
    continue;
  }
  if (vegetable) {
    assert(!!oldEntry && !!entry, "vegetable enrich");
    assert(JSON.stringify(v208Strip(stripContent(entry))) === JSON.stringify(v208Strip(stripContent(oldEntry))), "vegetable changed more than rules content");
    assert(entry.startingResources && entry.remindersText, "vegetable sourced rules");
    assert(entry.mine === true && entry.group !== true && entry.bggId === "328211", "vegetable row");
    assert(entry.year === "2019" && entry.players === "2–6" && entry.time === "10–15", "vegetable facts");
    assert(entry.bggTime && entry.bggTime.min === 15 && entry.bggTime.max === 20, "vegetable time");
    assert(entry.weight === 1.04 && entry.bggRating === 6.68 && entry.bggRank === 2884, "vegetable stats");
    assert(entry.rulebook && entry.rulebook.indexOf("arcanewonders.com") !== -1 && entry.howToPlayVideo && entry.quickStart && entry.setupByPlayerCount && entry.turnStructure && entry.endOfGame, "vegetable essentials");
    assert(entry.picker && entry.picker.mechanic === "Drafting" && entry.picker.box === "2–6" && entry.picker.best === "4", "vegetable picker");
    assert(entry.picker.kinds.join() === "card", "vegetable kinds");
    assert(entry.cover === "covers/vegetable-stock.webp", "vegetable cover");
    continue;
  }
  if (rallymanGt) {
    assert(!!entry, "rallyman gt enrich");
    assert(entry.mine === true && entry.group !== true && entry.unowned !== true && entry.bggId === "256589", "rallyman gt row");
    assert(entry.year === "2020" && entry.players === "1–6" && entry.time === "45–60", "rallyman gt facts");
    assert(entry.bgStatsUrl === "https://app.bgstatsapp.com/addPlay.html?gameId=256589", "rallyman gt stats url");
    assert(entry.cover === "covers/rallyman-gt.webp", "rallyman gt cover");
    assert(entry.rulebook && entry.howToPlayVideo && entry.quickStart && entry.turnStructure && entry.endOfGame && entry.endGameScoring, "rallyman gt essentials");
    assert(Array.isArray(entry.expansions) && entry.expansions.length === 6, "rallyman gt expansions");
    continue;
  }
  if (coffeeRushWinter) {
    assert(!!entry, "coffee rush winter enrich");
    if (oldEntry) {
      const leftCoffee = JSON.parse(JSON.stringify(entry));
      const rightCoffee = JSON.parse(JSON.stringify(oldEntry));
      delete leftCoffee.firstGameSetup;
      delete rightCoffee.firstGameSetup;
      delete leftCoffee.bggRank;
      delete rightCoffee.bggRank;
      delete leftCoffee.playerPoll;
      delete rightCoffee.playerPoll;
      delete leftCoffee.remindersText;
      delete rightCoffee.remindersText;
      assert(JSON.stringify(leftCoffee) === JSON.stringify(rightCoffee), "coffee rush winter unchanged");
    }
    else assert(!oldEntry, "coffee rush winter is new");
    assert(entry.mine === true && entry.group !== true && entry.unowned !== true && entry.bggId === "462564", "coffee rush winter row");
    assert(entry.year === "2026" && entry.players === "2–4" && entry.time === "30–40", "coffee rush winter facts");
    assert(entry.bggTime && entry.bggTime.min === 30 && entry.bggTime.max === 40, "coffee rush winter time");
    assert(entry.weight === 1.83 && entry.bggRating === 7.52, "coffee rush winter stats");
    assert(entry.cover === "covers/coffee-rush-winter.webp", "coffee rush winter cover");
    assert(entry.rulebook && entry.howToPlayVideo && entry.quickStart && entry.teachingScript && entry.commonMistakes && entry.rulesGlossary, "coffee rush winter sourced rules");
    continue;
  }
  if (!oldEntry || !entry) {
    assert(false, slug + " enrich added or removed");
    continue;
  }
  let current = withoutMyRating(entry);
  let previous = withoutMyRating(oldEntry);
  if (v210Fill.has(slug)) {
    current = v210Strip(current);
    previous = v210Strip(previous);
  } else if (v208Fill.has(slug) || v209Fill.has(slug) || v211Fill.has(slug) || v212Fill.has(slug) || v214Fill.has(slug) || v215Fill.has(slug) || v216Fill.has(slug) || v217Fill.has(slug) || v218Fill.has(slug) || v219Fill.has(slug) || (v220Fill.has(slug) || v221Fill.has(slug) || v222Fill.has(slug) || (v223Fill.has(slug) || v224Fill.has(slug) || v225Fill.has(slug) || v226Fill.has(slug) || v227Fill.has(slug) || v228Fill.has(slug) || v229Fill.has(slug) || v230Fill.has(slug)))) {
    current = v208Strip(current);
    previous = v208Strip(previous);
  }
  if (ownedNow) {
    assert(entry.mine === true, slug + " mine");
    assert(entry.picker && typeof entry.picker.desc === "string" && entry.picker.mechanic, slug + " picker");
    const stripOwned = (row) => {
      const copy = contentFill.has(slug) ? stripContent(row) : JSON.parse(JSON.stringify(row));
      delete copy.picker;
      delete copy.mine;
      delete copy.weight;
      delete copy.bggRating;
      delete copy.bggRank;
      delete copy.bggTime;
      delete copy.playerPoll;
      return copy;
    };
    assert(JSON.stringify(withoutSymbolFields(stripOwned(current))) === JSON.stringify(withoutSymbolFields(stripOwned(previous))), slug + " changed more than ownership and the picker");
  } else if (expansionEdits.has(slug)) {
    const left = contentFill.has(slug) ? stripContent(withoutExpansions(current)) : withoutExpansions(current);
    const right = contentFill.has(slug) ? stripContent(withoutExpansions(previous)) : withoutExpansions(previous);
    if (slug === "explorers-of-navoria" || slug === "moonrakers-titan-edition" || slug === "fractured-sky") {
      delete left.mine;
      delete right.mine;
    }
    if (contentFill.has(slug)) {
      assert(entry.teachingScript, slug + " sourced rules");
      if (!collectionTeach.has(slug)) assert(entry.mine === true, slug + " mine");
    }
    if (slug === "finspan") {
      delete left.rulebook;
      delete left.rulebookPublisher;
      delete left.rulebookSearchable;
      delete right.rulebook;
      delete right.rulebookPublisher;
      delete right.rulebookSearchable;
      delete left.firstGameSetup;
      delete right.firstGameSetup;
    }
    if (slug === "moonrakers-titan-edition") {
      delete left.howToPlayVideo;
      delete right.howToPlayVideo;
    }
    if (slug === "kelp-shark-vs-octopus") {
      ["rulebook", "rulebookPublisher", "rulebookSearchable", "quickStart", "turnStructure", "endOfGame", "endGameScoring", "startingResources", "rulesStatus", "commonMistakes", "rulesGlossary", "teachingScript", "playerCountSetup", "setupByPlayerCount", "firstGameSetup", "bggRating", "bggRank", "remindersText"].forEach((key) => {
        delete left[key];
        delete right[key];
      });
    }
    if (!v211Fill.has(slug) || v212Fill.has(slug) || v214Fill.has(slug) || v215Fill.has(slug) || v216Fill.has(slug) || v217Fill.has(slug) || v218Fill.has(slug) || v219Fill.has(slug) || (v220Fill.has(slug) || v221Fill.has(slug) || v222Fill.has(slug) || (v223Fill.has(slug) || v224Fill.has(slug) || v225Fill.has(slug) || v226Fill.has(slug) || v227Fill.has(slug) || v228Fill.has(slug) || v229Fill.has(slug) || v230Fill.has(slug)))) assert(JSON.stringify(left) === JSON.stringify(right), slug + " changed more than expansions");
  } else if (radlandsMenu) {
    assert(entry.mine === true, "radlands mine");
    assert(entry.picker && entry.picker.kinds.includes("duel"), "radlands picker");
    assert((entry.expansions || []).some((exp) => String(exp.bggId) === "422233"), "radlands cult of chrome");
    const stripRow = (row) => {
      const copy = stripContent(row);
      delete copy.picker;
      delete copy.mine;
      delete copy.expansions;
      return copy;
    };
    const stripRadlands = (row) => {
      const copy = withoutSymbolFields(stripRow(row));
      delete copy.rulebookPublisher;
      delete copy.rulebookSearchable;
      return copy;
    };
    assert(JSON.stringify(stripRadlands(current)) === JSON.stringify(stripRadlands(previous)), "radlands changed more than its menu row");
  } else if (tmntSourced) {
    assert(entry.year === "2025" && entry.players === "1–4" && entry.time === "20–40", "tmnt facts");
    assert(entry.bggTime && entry.bggTime.min === 20 && entry.bggTime.max === 40, "tmnt bgg time");
    assert(entry.bggRating === 8.36 && entry.bggRank === 1476 && entry.weight === 2.33, "tmnt stats");
    assert(entry.cover === previous.cover, "tmnt cover");
    assert(entry.mine === true && entry.group !== true && !entry.picker && entry.teachingScript, "tmnt ownership");
    assert(entry.rulebook && entry.extraEssentials && entry.quickStart && entry.setupVariants && entry.turnStructure && entry.endOfGame && entry.howToPlayVideo, "tmnt sourced rules");
    const stripSourced = (row) => {
      const copy = JSON.parse(JSON.stringify(row));
      ["rulebook", "extraEssentials", "quickStart", "setupVariants", "setupByPlayerCount", "turnStructure", "endOfGame", "endGameScoring", "scoringSummary", "howToPlayVideo", "rulesStatus", "expansions", "mine", "teachingScript", "commonMistakes", "rulesGlossary", "startingResources", "remindersText", "playerCountSetup", "rulebookSearchable", "playerPoll"].forEach((key) => {
        delete copy[key];
      });
      return copy;
    };
    assert((entry.expansions || []).some((exp) => exp && exp.name === "Shredder vs Krang" && String(exp.bggId) === "429397"), "tmnt shredder vs krang chip");
    assert(JSON.stringify(withoutSymbolFields(stripSourced(current))) === JSON.stringify(withoutSymbolFields(stripSourced(previous))), "tmnt catalog facts changed");
  } else if (pickerAdds) {
    assert(entry.picker && typeof entry.picker.desc === "string" && typeof entry.picker.blurb === "string", slug + " picker");
    const stripPicker = (row) => {
      const copy = slug === "jibber-jabble" || slug === "so-clover" || contentFill.has(slug) ? stripContent(row) : JSON.parse(JSON.stringify(row));
      delete copy.picker;
      return copy;
    };
    if (slug === "so-clover") assert(entry.teachingScript && entry.quickStart, "so clover sourced rules");
    const stripPickerIndex = (row) => {
      const copy = withoutSymbolFields(stripPicker(row));
      if (slug === "jibber-jabble") {
        delete copy.rulebookPublisher;
        delete copy.rulebookSearchable;
      }
      return copy;
    };
    assert(JSON.stringify(stripPickerIndex(current)) === JSON.stringify(stripPickerIndex(previous)), slug + " changed more than the picker");
  } else if (infamousStats) {
    const stripStats = (row) => {
      const copy = JSON.parse(JSON.stringify(row));
      delete copy.year;
      delete copy.bggRating;
      delete copy.bggRank;
      delete copy.weight;
      return copy;
    };
    assert(entry.year === "2027", "infamous year");
    assert(entry.time === "60–120", "infamous time");
    assert(JSON.stringify(withoutSymbolFields(stripStats(current))) === JSON.stringify(withoutSymbolFields(stripStats(previous))), "infamous changed more than year and stats");
  } else if (slug === "square-one") {
    assert(entry.mine === true && entry.group === true && entry.bggId === "416232", "square one row");
    assert(!entry.rulesStatus && entry.quickStart && entry.endGameScoring && entry.teachingScript, "square one sourced rules");
    const stripSquare = (row) => {
      const copy = withoutSymbolFields(stripContent(row));
      delete copy.rulebookPublisher;
      delete copy.rulebookSearchable;
      return copy;
    };
    assert(JSON.stringify(stripSquare(current)) === JSON.stringify(stripSquare(previous)), "square one changed more than rules content");
  } else if (contentFill.has(slug)) {
    assert(entry.teachingScript, slug + " sourced rules");
    if (!collectionTeach.has(slug)) assert(entry.mine === true, slug + " mine");
    const leftContent = withoutSymbolFields(stripContent(current));
    const rightContent = withoutSymbolFields(stripContent(previous));
    if (slug === "kingdomino-origins" || slug === "moonrakers-titan-edition" || slug === "fractured-sky") {
      delete leftContent.mine;
      delete rightContent.mine;
    }
    if (slug === "dutch-blitz") {
      delete leftContent.rulebookPublisher;
      delete leftContent.rulebookSearchable;
      delete rightContent.rulebookPublisher;
      delete rightContent.rulebookSearchable;
    }
    if (slug === "moonrakers-titan-edition" || slug === "tag-team-arthurs-legacy") {
      delete leftContent.howToPlayVideo;
      delete rightContent.howToPlayVideo;
    }
    assert(JSON.stringify(leftContent) === JSON.stringify(rightContent), slug + " changed more than rules content");
  } else if (videoFill.has(slug)) {
    assert(entry.group === true && entry.mine !== true, slug + " stays a group game");
    assert(entry.howToPlayVideo && /^https:\/\/www\.youtube\.com\/watch\?v=/.test(entry.howToPlayVideo.url) && entry.howToPlayVideo.title && entry.howToPlayVideo.channel, slug + " video");
    const stripVideo = (row) => {
      const copy = JSON.parse(JSON.stringify(row));
      delete copy.howToPlayVideo;
      delete copy.youtube;
      if (groupFill.has(slug)) {
        for (const key of CONTENT_KEYS) delete copy[key];
        delete copy.rulebookPublisher;
        delete copy.rulebookSearchable;
      }
      return copy;
    };
    const leftVideo = withoutSymbolFields(stripVideo(current));
    const rightVideo = withoutSymbolFields(stripVideo(previous));
    if (slug === "fugitive") {
      delete leftVideo.teachingScript;
      delete rightVideo.teachingScript;
      delete leftVideo.commonMistakes;
      delete leftVideo.rulesGlossary;
      delete rightVideo.commonMistakes;
      delete rightVideo.rulesGlossary;
    }
    if (["a-gentle-rain", "doomtown-reloaded", "everdell-duo", "roll-through-the-ages-the-bronze-age", "the-search-for-lost-species", "tac-tac-jack", "hollywood-1947", "sequoia", "bear-raid", "ragnarocks", "fiction", "avant-carde", "ai-space-puzzle", "catacombs-and-castles", "tetrarchia", "psychic-pizza-deliverers-go-to-the-ghost-town", "braintopia", "kraken-attack", "shh", "pharaohs-gulo-gulo", "pick-a-pepper", "forbidden-bridge", "iwo-jima-1945", "domain", "smash-up-disney-edition","ultimatch","disney-mickey-and-the-beanstalk","clue-junior-the-case-of-the-broken-toy","memory","checkers","nemos-war-the-ultimate-edition","rococo-deluxe-edition","suburbia-collectors-edition","stockpile-epic-edition","pyramid-arcade","carcassonne-big-box-4","robinson-crusoe-adventures-on-the-cursed-island-collectors-edition-gamefound-edition","axis-and-allies-1941","blood-rage","horizons-of-spirit-island","kahuna","letters-from-whitechapel","pax-pamir-second-edition","sidereal-confluence","space-alert","star-wars-rebellion","summoner-wars-master-set","t-i-m-e-stories","the-uzzle","ticket-to-ride-legacy-legends-of-the-west","twilight-imperium-fourth-edition","twilight-struggle","undaunted-stalingrad","wavelength","trains-rising-sun","wits-and-wagers-its-vegas-baby","the-ark-of-the-covenant","lignum","kiri-ai-the-duel","stop-thief","pyramid-poker","patrician-towers-of-influence","taj","fly","tko","brian-boru-high-king-of-ireland","galaxy-trucker","garden-guests","horrified-american-monsters","hummingbirds","anomia-party-edition","snailed-it","modern-art-card-game","alibis","dragons-breath","castles-of-mad-king-ludwig-collectors-edition","suspend","on-the-dot","true-colors","itchy-feet-the-travel-game","clue-treachery-at-tudor-mansion","jenga-maker","pachisi","pyramid-arcade","robinson-crusoe-adventures-on-the-cursed-island-collectors-edition-gamefound-edition","stockpile-epic-edition"].includes(slug)) {
      ["rulebook", "rulebookPublisher", "rulebookSearchable", "quickStart", "turnStructure", "endOfGame", "endGameScoring", "startingResources", "rulesStatus", "commonMistakes", "rulesGlossary", "teachingScript", "playerCountSetup", "setupByPlayerCount", "firstGameSetup", "bggRating", "bggRank"].forEach((key) => {
        delete leftVideo[key];
        delete rightVideo[key];
      });
    }
    assert(JSON.stringify(leftVideo) === JSON.stringify(rightVideo), slug + " changed more than the video");
  } else if (groupFill.has(slug)) {
    if (slug === "bohnanza") assert(entry.group === true && entry.mine === true, slug + " stays a group game Cody also owns");
    else assert(entry.group === true && entry.mine !== true, slug + " stays a group game");
    const stripGroup = (row) => {
      const copy = stripContent(row);
      delete copy.rulebookPublisher;
      delete copy.rulebookSearchable;
      if (slug === "bohnanza") delete copy.mine;
      return copy;
    };
    assert(JSON.stringify(withoutSymbolFields(stripGroup(current))) === JSON.stringify(withoutSymbolFields(stripGroup(previous))), slug + " changed more than rules content");
  } else if (slug === "mycelia") {
    assert(entry.teachingScript && entry.commonMistakes, "mycelia sourced rules");
    assert(JSON.stringify(withoutSymbolFields(stripContent(current))) === JSON.stringify(withoutSymbolFields(stripContent(previous))), "mycelia changed more than rules content");
  } else {
    const leftFields = withoutSymbolFields(current);
    const rightFields = withoutSymbolFields(previous);
    const teachBatchT1 = new Set(["blank-slate","earth","parks-europe","beyond-balderdash","boop","brass-pittsburgh","bus","castles-of-mad-king-ludwig","cat-in-the-box-deluxe-edition","crokinole","deadwood-1876","dimension","dinosaur-world","fugitive","gem","goodcritters","hue","lie","rear-window","star-realms-colony-wars","the-resistance-avalon","werewords"]);
    if (teachBatchT1.has(slug)) {
      delete leftFields.teachingScript;
      delete rightFields.teachingScript;
    }
    if (slug === "parks-europe" || slug === "earth") {
      delete leftFields.mine;
      delete rightFields.mine;
      delete leftFields.rulebook;
      delete leftFields.rulebookPublisher;
      delete leftFields.rulebookSearchable;
      delete rightFields.rulebook;
      delete rightFields.rulebookPublisher;
      delete rightFields.rulebookSearchable;
    }
    const playerCountFill = new Set([
      "bus",
      "castles-of-mad-king-ludwig",
      "cat-in-the-box-deluxe-edition",
      "crokinole",
      "deadwood-1876",
      "dimension",
      "lie",
      "mississippi-queen",
      "mists-over-carcassonne",
      "modern-art-card-game",
      "my-little-scythe",
      "new-york-1901",
      "notre-dame",
      "now-boarding",
      "on-the-dot",
      "petrichor",
      "pictomania-second-edition",
      "pictures",
      "planet-unknown",
      "race-for-the-galaxy",
      "raiders-of-scythia",
      "ready-set-bet",
      "red7",
      "robinson-crusoe-adventures-on-the-cursed-island",
      "rolling-america",
      "rush-m-d",
      "sabika",
      "salem-1692",
      "scythe",
      "shadows-over-camelot",
      "shake-that-city",
      "shakespeare",
      "smash-up",
      "smash-up-excellent-movies-dudes",
      "smash-up-marvel",
      "smash-up-munchkin",
      "smash-up-pretty-pretty-smash-up",
      "smash-up-the-obligatory-cthulhu-set",
      "smash-up-what-were-we-thinking",
      "smash-up-world-tour-culture-shock",
      "sol-last-days-of-a-star",
      "space-cadets-dice-duel",
      "spirit-island",
      "star-trek-catan",
      "steam-park",
      "stroganov",
      "super-kawaii-pets",
      "survive-escape-from-atlantis",
      "tabannusi-builders-of-ur",
      "take-5",
      "tang-garden",
      "teotihuacan-city-of-gods",
      "terraforming-mars",
      "thats-a-question",
      "the-7th-citadel",
      "the-7th-continent",
      "the-castles-of-burgundy",
      "the-chameleon",
      "the-gallerist",
      "the-grizzled",
      "the-magnificent",
      "the-networks-primetime",
      "the-thing-the-boardgame",
      "things-in-rings",
      "through-the-desert",
      "tianxia",
      "tichu",
      "times-up-title-recall",
      "tiny-epic-western",
      "trails",
      "trismegistus-the-ultimate-formula",
      "twice-as-clever",
      "two-rooms-and-a-boom",
      "tybor-the-builder",
      "viral",
      "vivid-memories",
      "votes-for-women",
      "wayfarers-of-the-south-tigris",
      "werewords",
      "western-legends",
      "wild-space",
      "windmill-valley",
      "catan-on-the-road",
      "dutch-blitz",
      "earth",
      "parks-europe",
    ]);
    if (playerCountFill.has(slug)) {
      delete leftFields.setupByPlayerCount;
      delete leftFields.playerCountSetup;
      delete rightFields.setupByPlayerCount;
      delete rightFields.playerCountSetup;
    }
    if (slug === "raiders-of-scythia") {
      delete leftFields.startingResources;
      delete rightFields.startingResources;
      delete leftFields.remindersText;
      delete rightFields.remindersText;
    }
    if (slug === "vinhos-deluxe-edition") {
      delete leftFields.remindersText;
      delete rightFields.remindersText;
      delete leftFields.rulesGlossary;
      delete rightFields.rulesGlossary;
    }
    const v182Fill = new Set(["parks-europe","blank-slate","bohnanza","charioteer","fractured-sky","kingdomino-origins","mind-mgmt-the-psychic-espionage-game","the-two-towers-trick-taking-game","dixit-journey","alibis","anomia-party-edition","brian-boru-high-king-of-ireland","clue-treachery-at-tudor-mansion","dragons-breath","castles-of-mad-king-ludwig-collectors-edition","suspend","on-the-dot","true-colors","itchy-feet-the-travel-game","clue-treachery-at-tudor-mansion","jenga-maker","pachisi","galaxy-trucker","garden-guests","horrified-american-monsters","hummingbirds","itchy-feet-the-travel-game","jenga-maker","modern-art-card-game","on-the-dot","snailed-it"]);
    if (v182Fill.has(slug)) {
      ["quickStart","turnStructure","endOfGame","endGameScoring","commonMistakes","rulesGlossary","startingResources","teachingScript","remindersText"].forEach((key) => {
        delete leftFields[key];
        delete rightFields[key];
      });
    }
    const v183Fill = new Set(["beyond-balderdash","boop","bus","castles-of-mad-king-ludwig","cat-in-the-box-deluxe-edition","crokinole","deadwood-1876","dimension","dinosaur-world","dixit-journey","fugitive","gem","goodcritters","hue","lie","rear-window","star-realms-colony-wars","the-resistance-avalon","werewords"]);
    if (v183Fill.has(slug)) {
      delete leftFields.commonMistakes;
      delete leftFields.rulesGlossary;
      delete rightFields.commonMistakes;
      delete rightFields.rulesGlossary;
    }
    const v186Fill = new Set(["parks-europe","moonrakers-titan-edition","tag-team-arthurs-legacy","coffee-rush-winter","cryptid","earth","finspan","fractured-sky","hive-pocket","kingdomino-origins","welcome-to-the-moon"]);
    if (v186Fill.has(slug)) {
      delete leftFields.scoringSummary;
      delete leftFields.howToPlayVideo;
      delete leftFields.firstGameSetup;
      delete rightFields.scoringSummary;
      delete rightFields.howToPlayVideo;
      delete rightFields.firstGameSetup;
    }
    const v189Fill = new Set(["dune-imperium","gaia-project","slay-the-spire-the-board-game","through-the-ages-a-new-story-of-civilization","eclipse-second-dawn-for-the-galaxy","terra-mystica","barrage","viticulture-essential-edition","endeavor-deep-sea"]);
    if (v189Fill.has(slug)) {
      ["rulebook","rulebookPublisher","rulebookSearchable","quickStart","turnStructure","endOfGame","endGameScoring","rulesStatus"].forEach((key) => {
        delete leftFields[key];
        delete rightFields[key];
      });
    }
    const v192Fill = new Set(["qe","dixit-journey","a-gentle-rain","kelp-shark-vs-octopus","roll-through-the-ages-the-bronze-age","everdell-duo","the-search-for-lost-species","santorini-pantheon-edition","fleet-the-dice-game-second-edition","doomtown-reloaded","tac-tac-jack","hollywood-1947","sequoia","bear-raid","ragnarocks","fiction","avant-carde","ai-space-puzzle","catacombs-and-castles","tetrarchia","psychic-pizza-deliverers-go-to-the-ghost-town","braintopia","kraken-attack","shh","pharaohs-gulo-gulo","pick-a-pepper","forbidden-bridge","iwo-jima-1945","domain","smash-up-disney-edition","ultimatch","disney-mickey-and-the-beanstalk","clue-junior-the-case-of-the-broken-toy","memory","checkers","nemos-war-the-ultimate-edition","rococo-deluxe-edition","suburbia-collectors-edition","stockpile-epic-edition","pyramid-arcade","carcassonne-big-box-4","robinson-crusoe-adventures-on-the-cursed-island-collectors-edition-gamefound-edition","axis-and-allies-1941","blood-rage","horizons-of-spirit-island","kahuna","letters-from-whitechapel","pax-pamir-second-edition","sidereal-confluence","space-alert","star-wars-rebellion","summoner-wars-master-set","t-i-m-e-stories","the-uzzle","ticket-to-ride-legacy-legends-of-the-west","twilight-imperium-fourth-edition","twilight-struggle","undaunted-stalingrad","wavelength","trains-rising-sun","wits-and-wagers-its-vegas-baby","the-ark-of-the-covenant","lignum","kiri-ai-the-duel","stop-thief","pyramid-poker","patrician-towers-of-influence","taj","fly","tko","brian-boru-high-king-of-ireland","galaxy-trucker","garden-guests","horrified-american-monsters","hummingbirds","anomia-party-edition","snailed-it","modern-art-card-game","alibis","dragons-breath","castles-of-mad-king-ludwig-collectors-edition","suspend","on-the-dot","true-colors","itchy-feet-the-travel-game","clue-treachery-at-tudor-mansion","jenga-maker","pachisi","pyramid-arcade","robinson-crusoe-adventures-on-the-cursed-island-collectors-edition-gamefound-edition","stockpile-epic-edition"]);
    if (v192Fill.has(slug) || v210Fill.has(slug) || v211Fill.has(slug) || v212Fill.has(slug) || v214Fill.has(slug) || v215Fill.has(slug) || v216Fill.has(slug) || v217Fill.has(slug) || v218Fill.has(slug) || v219Fill.has(slug) || (v220Fill.has(slug) || v221Fill.has(slug) || v222Fill.has(slug) || (v223Fill.has(slug) || v224Fill.has(slug) || v225Fill.has(slug) || v226Fill.has(slug) || v227Fill.has(slug) || v228Fill.has(slug) || v229Fill.has(slug) || v230Fill.has(slug)))) continue;
    assert(JSON.stringify(leftFields) === JSON.stringify(rightFields), slug + " catalog fields changed");
  }
}

const origins = json.enrich["kingdomino-origins"];
assert(origins.bggId === "340041", "kingdomino id " + origins.bggId);
assert(origins.weight === 1.93, "kingdomino weight " + origins.weight);
assert(origins.bggRating === 7.44, "kingdomino rating " + origins.bggRating);
assert(origins.bgStatsUrl === "https://app.bgstatsapp.com/addPlay.html?gameId=340041", "kingdomino stats url");
assert(!html.includes("329438"), "old kingdomino id remains");
assert(JSON.stringify(games["kingdomino-origins"].owners) === '["Cody"]', "kingdomino owners");
for (const slug of ["kingdomino-origins", "air-land-and-sea-critters-at-war", "critters-at-war-flies-lies-and-supplies"]) {
  assert(JSON.stringify(games[slug].owners) === '["Cody"]', slug + " owners " + JSON.stringify(games[slug].owners));
}

const previousVersion = ["2026", "11", "21", "236"].join(".");
const currentVersion = ["2026", "11", "21", "237"].join(".");
const currentEscaped = ["2026", "11", "21", "237"].join("\\.");
assert(!html.includes(previousVersion), "index still says the previous version");
const pinned = [
  "sw.js",
  "tests/components.mjs",
  "tests/character-aids.mjs",
  "tests/selection.mjs",
  "tests/check-rules-questions.mjs",
  "tests/check-sourced-notes.mjs",
  "tests/expansion-guide.mjs",
  "tests/hard-scan-indexes.mjs",
  "tests/check-collection-gaps.mjs",
  "tests/gameday-rules.mjs",
  "tests/check-whose-games.mjs",
  "tests/catalog-filters.spec.mjs",
  "tests/game-night.spec.mjs",
  "tests/check-group-ratings.mjs"
];
for (const file of pinned) {
  const text = fs.readFileSync(path.join(root, file), "utf8");
  const previousEscaped = ["2026", "11", "21", "212"].join("\\.");
  assert(!text.includes(previousVersion) && !text.includes(previousEscaped), file + " still on the previous version");
  assert(text.includes(currentVersion) || text.includes(currentEscaped), file + " missing .192");
}
const similarDir = path.join(root, "data", "similar");
assert(fs.existsSync(path.join(similarDir, "azul.json")), "per-game recs are the allowed addition");
assert(!fs.existsSync(path.join(root, "data", "similar-games.json")), "recs monolith is not an enrich rewrite");
assert(!Object.prototype.hasOwnProperty.call(json, "similar"), "recs were not written into the catalog json");

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("picker card data ok (" + eligible.length + " cards, " + MECHANICS.length + " mechanics)");
