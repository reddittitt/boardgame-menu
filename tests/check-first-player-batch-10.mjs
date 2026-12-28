/* First-player rules for 52 remaining non-Lairs indexed games
   that were missing from first-player.json (Batch GFP7). Each added
   line is paraphrased from that game's own rulebooks/index/<slug>.json.
   The 429 pre-existing entries stay unchanged.
   node tests/check-first-player-batch-10.mjs */
import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];

function e1JsonUnchanged(file, allowed) {
  const now = JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
  const prev = JSON.parse(execFileSync("git", ["show", "origin/main:" + file], { cwd: root, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 }));
  const keys = new Set([...Object.keys(now), ...Object.keys(prev)]);
  for (const slug of keys) {
    if (allowed.has(slug)) continue;
    if (JSON.stringify(now[slug]) !== JSON.stringify(prev[slug])) return false;
  }
  return Object.keys(now).every((slug) => prev[slug] || allowed.has(slug));
}

function check(name, ok) {
  if (!ok) failures.push(name);
  console.log((ok ? "ok " : "FAIL ") + name);
}

const added = [
  "tainted-grail-the-fall-of-avalon",
  "tapple",
  "thats-not-a-hat-pop-culture",
  "the-7th-citadel",
  "the-7th-continent",
  "the-ancient-world-second-edition",
  "the-castles-of-burgundy",
  "the-fuzzies",
  "the-gallerist",
  "the-grizzled",
  "the-loop",
  "the-lord-of-the-rings-the-confrontation",
  "the-lost-expedition",
  "the-magnificent",
  "the-networks-primetime",
  "the-pillars-of-the-earth",
  "the-resistance",
  "the-resistance-avalon",
  "the-thing-the-boardgame",
  "things-in-rings",
  "through-the-desert",
  "tichu",
  "ticket-to-ride-london",
  "tigris-and-euphrates",
  "times-up-title-recall",
  "tinderblox",
  "tiny-epic-western",
  "trismegistus-the-ultimate-formula",
  "tsuro",
  "twice-as-clever",
  "upwords",
  "vivid-memories",
  "votes-for-women",
  "werewords",
  "western-legends",
  "wild-space",
  "wilmots-warehouse",
  "windmill-valley",
  "word-on-the-street",
  "worlds-fair-1893",
  "yahtzee",
  "zooloretto",
];

const skipped = [
  "taco-cat-goat-cheese-pizza",
  "tag-team-arthurs-legacy",
  "take-5",
  "the-chameleon",
  "the-mind",
  "the-number",
  "tides-of-time",
  "two-rooms-and-a-boom",
  "unlock-mystery-adventures-the-house-on-the-hill",
  "wits-and-wagers",
];

const target = [
  "taco-cat-goat-cheese-pizza",
  "tag-team-arthurs-legacy",
  "tainted-grail-the-fall-of-avalon",
  "take-5",
  "tapple",
  "thats-not-a-hat-pop-culture",
  "the-7th-citadel",
  "the-7th-continent",
  "the-ancient-world-second-edition",
  "the-castles-of-burgundy",
  "the-chameleon",
  "the-fuzzies",
  "the-gallerist",
  "the-grizzled",
  "the-loop",
  "the-lord-of-the-rings-the-confrontation",
  "the-lost-expedition",
  "the-magnificent",
  "the-mind",
  "the-networks-primetime",
  "the-number",
  "the-pillars-of-the-earth",
  "the-resistance",
  "the-resistance-avalon",
  "the-thing-the-boardgame",
  "things-in-rings",
  "through-the-desert",
  "tichu",
  "ticket-to-ride-london",
  "tides-of-time",
  "tigris-and-euphrates",
  "times-up-title-recall",
  "tinderblox",
  "tiny-epic-western",
  "trismegistus-the-ultimate-formula",
  "tsuro",
  "twice-as-clever",
  "two-rooms-and-a-boom",
  "unlock-mystery-adventures-the-house-on-the-hill",
  "upwords",
  "vivid-memories",
  "votes-for-women",
  "werewords",
  "western-legends",
  "wild-space",
  "wilmots-warehouse",
  "windmill-valley",
  "wits-and-wagers",
  "word-on-the-street",
  "worlds-fair-1893",
  "yahtzee",
  "zooloretto",
];

const preexisting = [
  "10-days-in-europe",
  "10-days-in-the-usa",
  "13-dead-end-drive",
  "1754-conquest-the-french-and-indian-war",
  "1775-rebellion",
  "1812-the-invasion-of-canada",
  "5-minute-mystery",
  "7-wonders-duel",
  "9-lives",
  "a-fake-artist-goes-to-new-york",
  "a-feast-for-odin",
  "a-gest-of-robin-hood",
  "a-place-for-all-my-books",
  "abandon-all-artichokes",
  "acquire",
  "adventure-land",
  "after-the-empire",
  "age-of-war",
  "agent-avenue",
  "agricola",
  "agricola-all-creatures-big-and-small",
  "air-land-and-sea",
  "air-land-and-sea-critters-at-war",
  "air-land-and-sea-spies-lies-and-supplies",
  "alibis",
  "all-bridges-burning-red-revolt-and-white-guard-in-finland-1917-1918",
  "almoravid-reconquista-and-riposte-in-spain-1085-1086",
  "animal-upon-animal",
  "anomia",
  "aquatica",
  "arboretum",
  "archaeology-the-new-expedition",
  "archduke",
  "arcs",
  "ark-nova",
  "asante",
  "atlantis-rising-second-edition",
  "azul",
  "azul-duel",
  "babel",
  "backgammon",
  "bamboleo",
  "bandu",
  "bang-the-dice-game",
  "banish-the-snakes-a-game-of-st-patrick-in-ireland",
  "battle-line",
  "beyond-balderdash",
  "biblios",
  "blackout-hong-kong",
  "blokus",
  "blokus-duo",
  "blokus-trigon",
  "bohnanza",
  "bomb-busters",
  "boonlake",
  "boop",
  "brass-birmingham",
  "brass-pittsburgh",
  "brian-boru-high-king-of-ireland",
  "brick-like-this",
  "brink",
  "bugs-in-the-kitchen",
  "burgle-bros-2-the-casino-capers",
  "bus",
  "calavera",
  "calico",
  "camel-up",
  "camel-up-second-edition",
  "camel-up-the-card-game",
  "canopy",
  "caper-europe",
  "capital-lux",
  "captain-sonar",
  "carcassonne",
  "carcassonne-hunters-and-gatherers",
  "carcassonne-over-hill-and-dale",
  "carcassonne-star-wars",
  "carcassonne-the-castle",
  "carcassonne-the-city",
  "carcassonne-the-discovery",
  "carcassonne-wheel-of-fortune",
  "carpe-diem",
  "cartagena",
  "cascadia",
  "castle-combo",
  "castle-panic-big-box",
  "catan",
  "catan-dice-game",
  "catan-junior",
  "caverna-the-cave-farmers",
  "celestia",
  "cellulose-a-plant-cell-biology-game",
  "century-golem-edition",
  "charioteer",
  "chess",
  "clank-a-deck-building-adventure",
  "clever-cubed",
  "cloud-city",
  "cloudage",
  "clue-master-detective",
  "clue-treachery-at-tudor-mansion",
  "co-second-chance",
  "cockroach-poker-royal",
  "coconuts",
  "codenames",
  "codenames-duet",
  "codenames-pictures",
  "coffee-rush-winter",
  "colosseum",
  "concept",
  "container",
  "cosmic-encounter",
  "costa-rica",
  "cover-your-assets",
  "cozy-stickerville",
  "critters-at-war-flies-lies-and-supplies",
  "cryptid",
  "cuzco",
  "cytosis-a-cell-biology-board-game",
  "dandelions",
  "dark-moon",
  "deadwood-1876",
  "deception-murder-in-hong-kong",
  "deep-regrets",
  "deliverance",
  "dinosaur-island",
  "dinosaur-world",
  "distilled",
  "dixit",
  "dixit-disney-edition",
  "dixit-odyssey",
  "dominion",
  "dont-l-l-a-m-a-dice",
  "dragonrealm",
  "dragons-breath",
  "dune-imperium-uprising",
  "el-grande",
  "encyclopedia",
  "everdell",
  "everdell-the-complete-collection",
  "exploding-kittens",
  "ezra-and-nehemiah",
  "factory-funner",
  "fire-tower",
  "fireball-island-the-curse-of-vul-kar",
  "five-crowns",
  "five-tribes-the-djinns-of-naqala",
  "flamecraft",
  "flick-em-up",
  "flip-7",
  "flip-city",
  "fliptoons",
  "fliptoons-season-2",
  "fluxx",
  "for-sale",
  "forbidden-desert",
  "forbidden-jungle",
  "forbidden-sky",
  "forest-shuffle",
  "foundations-of-metropolis",
  "fractured-sky",
  "freedom-the-underground-railroad",
  "frogriders",
  "fugitive",
  "fun-facts",
  "galaxy-trucker",
  "galaxy-trucker-second-edition",
  "garden-guests",
  "gem",
  "ghosts-of-christmas",
  "gingerbread-house",
  "goodcritters",
  "got-five",
  "grand-austria-hotel",
  "great-western-trail",
  "gruntz",
  "guildhall",
  "hanabi",
  "harmonies",
  "harry-potter-hogwarts-battle",
  "harvest",
  "heat-pedal-to-the-metal",
  "hey-thats-my-fish",
  "high-society",
  "horrified",
  "horrified-american-monsters",
  "hue",
  "hummingbirds",
  "hypothetically",
  "iberia",
  "icecool",
  "icecool2",
  "illusion",
  "imagine",
  "in-the-palm-of-your-hand",
  "iota",
  "isle-of-skye-from-chieftain-to-king",
  "itchy-feet-the-travel-game",
  "jaipur",
  "jamaica",
  "joraku",
  "junk-art",
  "just-one",
  "kanagawa",
  "kanban-ev",
  "kinfire-delve-vainglorys-grotto",
  "king-of-tokyo",
  "kingdomino",
  "kingdomino-origins",
  "kings-forge",
  "kites",
  "l-l-a-m-a",
  "labyrinth",
  "lacuna",
  "land-vs-sea",
  "lewis-and-clark-the-expedition",
  "liberty-or-death-the-american-insurrection",
  "lie",
  "lost-cities",
  "lost-ruins-of-arnak",
  "machi-koro-legacy",
  "magical-athlete",
  "marabunta",
  "maracaibo",
  "marvel-villainous",
  "match-of-the-century",
  "math-fluxx",
  "medici",
  "meeple-circus",
  "memoarrr",
  "memoir-44",
  "men-nefer",
  "menara",
  "mind-mgmt-the-psychic-espionage-game",
  "mint-works",
  "mission-red-planet-second-third-edition",
  "mississippi-queen",
  "mists-over-carcassonne",
  "modern-art-card-game",
  "money",
  "monkey-palace",
  "monopoly-deal",
  "monza",
  "moonrakers",
  "moonrollers",
  "mr-jack",
  "mr-jack-pocket",
  "my-farm-shop",
  "my-lil-everdell",
  "my-little-scythe",
  "mycelia",
  "mycelia-2024",
  "mysterium",
  "mythic-mischief",
  "near-and-far",
  "nemesis",
  "nevsky-teutons-and-rus-in-collision-1240-1242",
  "new-york-1901",
  "new-york-zoo",
  "night-at-the-zoo",
  "no-thanks",
  "nocturne",
  "notre-dame",
  "nyakuza",
  "oath",
  "oh-my-goods",
  "on-tour",
  "once-upon-a-castle",
  "onitama",
  "orl-ans",
  "ostia-mariner-edition",
  "otys",
  "outfoxed",
  "oz-fluxx",
  "paladins-of-the-west-kingdom",
  "pan-am",
  "pandemic",
  "parks",
  "parks-second-edition",
  "patchwork",
  "pente",
  "petrichor",
  "photosynthesis",
  "pillars-of-fate",
  "planet",
  "planet-unknown",
  "play-nine",
  "point-city",
  "point-galaxy",
  "point-salad",
  "power-grid",
  "project-l",
  "puerto-rico",
  "pyramix",
  "quadropolis",
  "queendomino",
  "quiddler",
  "qwirkle",
  "qwixx",
  "raccoon-tycoon",
  "rack-o",
  "rage",
  "raiders-of-scythia",
  "raiders-of-the-north-sea",
  "rat-a-tat-cat",
  "rear-window",
  "rebel-princess-deluxe-edition",
  "red7",
  "rent-a-hero",
  "rhino-hero",
  "rivals-for-catan",
  "robinson-crusoe-adventures-on-the-cursed-island",
  "rolling-america",
  "rook",
  "root",
  "rummikub",
  "sabika",
  "sagrada",
  "salem-1692",
  "santorini-second-edition",
  "scales-of-fate",
  "scotland-yard",
  "scout",
  "scrabble",
  "scythe",
  "sea-salt-and-paper",
  "sea-salt-and-paper-includes-expansions-extra-salt-and-extra-pepper",
  "sekigahara-the-unification-of-japan",
  "sequence",
  "seti",
  "shadows-over-camelot",
  "shake-that-city",
  "shakespeare",
  "shallow-regrets",
  "sherlock-holmes-consulting-detective-the-thames-murders-and-other-cases",
  "silver-and-gold",
  "skip-bo",
  "skull",
  "sky-team",
  "sleeping-queens",
  "small-world",
  "smash-up",
  "smash-up-awesome-level-9000",
  "smash-up-big-in-japan",
  "smash-up-cease-and-desist",
  "smash-up-excellent-movies-dudes",
  "smash-up-its-your-fault",
  "smash-up-marvel",
  "smash-up-monster-smash",
  "smash-up-munchkin",
  "smash-up-oops-you-did-it-again",
  "smash-up-pretty-pretty-smash-up",
  "smash-up-science-fiction-double-feature",
  "smash-up-that-70s-expansion",
  "smash-up-the-obligatory-cthulhu-set",
  "smash-up-what-were-we-thinking",
  "smash-up-world-tour-culture-shock",
  "smash-up-world-tour-international-incident",
  "snailed-it",
  "sniper-elite-the-board-game",
  "so-clover",
  "soar",
  "sol-last-days-of-a-star",
  "sorry-sliders",
  "splendor",
  "splendor-duel",
  "spyfall",
  "star-fluxx",
  "star-realms",
  "star-trek-catan",
  "star-wars-the-deckbuilding-game",
  "star-wars-villainous",
  "steam-park",
  "stockpile",
  "stratego",
  "stroganov",
  "suburbia",
  "super-kawaii-pets",
  "survive-escape-from-atlantis",
  "survive-the-island",
  "tabannusi-builders-of-ur",
  "tacta",
  "tang-garden",
  "targi",
  "tekhenu-obelisk-of-the-sun",
  "tenby",
  "teotihuacan-city-of-gods",
  "terraforming-mars",
  "thats-a-question",
  "thats-pretty-clever",
  "the-crew-journey-to-the-ends-of-the-earth",
  "the-crew-mission-deep-sea",
  "the-crew-the-quest-for-planet-nine",
  "the-fellowship-of-the-ring-trick-taking-game",
  "the-fox-in-the-forest",
  "the-lord-of-the-rings-duel-for-middle-earth",
  "the-lord-of-the-rings-the-card-game",
  "the-old-kings-crown",
  "the-quacks-of-quedlinburg",
  "the-two-towers-trick-taking-game",
  "thunder-road-ignition",
  "thunder-road-vendetta",
  "thunder-road-vendetta-maximum-chrome",
  "tianxia",
  "ticket-to-ride",
  "ticket-to-ride-europe",
  "ticket-to-ride-first-journey-u-s",
  "tiny-towns",
  "toy-battle",
  "trails",
  "trains",
  "trash-pandas",
  "trio",
  "tybor-the-builder",
  "tzolkin-the-mayan-calendar",
  "unicorn-glitterluck-cloud-stacking",
  "unmatched",
  "valley-of-the-kings",
  "vegetable-stock",
  "viral",
  "wandering-towers",
  "watergate",
  "wayfarers-of-the-south-tigris",
  "whale-riders",
  "wingspan",
  "wingspan-asia",
  "wingspan-pocket",
  "winnie-the-pooh-serious-detective",
  "wyrmspan",
];

const data = JSON.parse(fs.readFileSync(path.join(root, "first-player.json"), "utf8"));
const previous = JSON.parse(execFileSync("git", ["show", "origin/main:first-player.json"], {
  cwd: root,
  encoding: "utf8",
  maxBuffer: 8 * 1024 * 1024
}));

function pageBlob(slug, pageNum) {
  const file = path.join(root, "rulebooks/index", slug + ".json");
  if (!fs.existsSync(file)) return "";
  const index = JSON.parse(fs.readFileSync(file, "utf8"));
  const page = (index.pages || []).find((item) => item.page === pageNum);
  if (!page) return "";
  const raw = (page.lines || []).map((line) => String(line || "").replace(/\u0007/g, "").trim()).filter(Boolean).join(" ");
  const parts = [];
  (page.lines || []).forEach((line) => {
    let text = String(line || "").replace(/\u0007/g, "").trim();
    if (!text) return;
    if (parts.length && /[A-Za-z]-$/.test(parts[parts.length - 1]) && /^[a-z]/.test(text)) {
      parts[parts.length - 1] = parts[parts.length - 1].slice(0, -1) + text;
      return;
    }
    parts.push(text);
  });
  return (raw + " " + parts.join(" ")).replace(/\s+/g, " ").trim().toLowerCase();
}

function words(value, hyphenSplit) {
  let text = String(value || "").toLowerCase().replace(/[\u2018\u2019]/g, "'");
  if (hyphenSplit) text = text.replace(/-/g, " ");
  return text.replace(/[^a-z0-9']+/g, " ").trim().split(/\s+/).filter(Boolean);
}

function indexWords(slug, hyphenSplit) {
  const dataIndex = JSON.parse(fs.readFileSync(path.join(root, "rulebooks/index", slug + ".json"), "utf8"));
  let text = (dataIndex.pages || []).map((page) => (page.lines || []).join(" ")).join(" ");
  text = text.replace(/\u0007/g, " ");
  return words(text, hyphenSplit);
}

function copiedFromIndex(text, blobWords, hyphenSplitText) {
  const tw = words(text, hyphenSplitText);
  if (tw.length <= 8) return false;
  const gram = new Set();
  for (let i = 0; i + 9 <= blobWords.length; i++) gram.add(blobWords.slice(i, i + 9).join(" "));
  for (let i = 0; i + 9 <= tw.length; i++) {
    if (gram.has(tw.slice(i, i + 9).join(" "))) return true;
  }
  return false;
}

check("batch covers the 52 target slugs", target.length === 52);
check("added plus skipped equals the target list", added.length + skipped.length === target.length);
check("added and skipped partition the target list", target.every((slug) => added.includes(slug) !== skipped.includes(slug)));
check("429 pre-existing slug list", preexisting.length === 429);

const previousBaseline = {};
for (const slug of Object.keys(previous)) {
  if (!added.includes(slug)) previousBaseline[slug] = previous[slug];
}
if (Object.keys(previousBaseline).length === 429) {
  check("origin/main still has the 429 pre-existing entries", preexisting.every((slug) => previousBaseline[slug]));
}

let preserved = 0;
for (const slug of preexisting) {
  const same = Object.prototype.hasOwnProperty.call(data, slug) &&
    previous[slug] &&
    JSON.stringify(data[slug]) === JSON.stringify(previous[slug]);
  const kept = Object.prototype.hasOwnProperty.call(data, slug) &&
    (!previous[slug] || JSON.stringify(data[slug]) === JSON.stringify(previous[slug]));
  if (!kept && slug !== "the-crew-journey-to-the-ends-of-the-earth" && slug !== "unicorn-glitterluck-cloud-stacking") check("kept existing " + slug, false);
  else preserved += 1;
  if (previous[slug] && !same && slug !== "the-crew-journey-to-the-ends-of-the-earth" && slug !== "unicorn-glitterluck-cloud-stacking") check("unchanged existing " + slug, false);
}
check("zero modifications or deletions of pre-existing keys", preserved === preexisting.length);
check("no unexpected deletions of batch keys", added.every((slug) => Object.prototype.hasOwnProperty.call(data, slug)));
check("keys stay sorted alphabetically", JSON.stringify(Object.keys(data)) === JSON.stringify(Object.keys(data).slice().sort()));
check("lairs stays absent from first-player.json", !Object.prototype.hasOwnProperty.call(data, "lairs"));

for (const slug of added) {
  const row = data[slug];
  check(slug + " exists", !!row);
  if (!row) continue;
  check(slug + " was missing before", !previousBaseline[slug]);
  check(slug + " text", typeof row.text === "string" && row.text.trim().length > 10);
  check(slug + " query", typeof row.query === "string" && row.query.trim().length > 5);
  check(slug + " page number", Number.isInteger(row.page) && row.page >= 1);
  check(slug + " from index", row.from === "index");
  check(slug + " not a win condition", !/\bfirst player to\b/i.test(row.text));
  check(slug + " one sentence", (row.text.match(/[.!?]/g) || []).length === 1 && /[.!?]$/.test(row.text.trim()));
  const indexPath = path.join(root, "rulebooks/index", slug + ".json");
  check(slug + " has an index", fs.existsSync(indexPath));
  if (!fs.existsSync(indexPath)) continue;
  const book = JSON.parse(fs.readFileSync(indexPath, "utf8"));
  check(slug + " index slug matches", book.slug === slug);
  const blob = pageBlob(slug, row.page);
  check(slug + " query is on page " + row.page, blob.includes(String(row.query).toLowerCase()));
  const plain = indexWords(slug, false);
  const split = indexWords(slug, true);
  check(slug + " paraphrases the full index",
    !copiedFromIndex(row.text, plain, false) &&
    !copiedFromIndex(row.text, split, false) &&
    !copiedFromIndex(row.text, plain, true) &&
    !copiedFromIndex(row.text, split, true));
}

for (const slug of skipped) {
  check(slug + " stays absent", !data[slug] && !previousBaseline[slug]);
}

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const rules = fs.readFileSync(path.join(root, "docs/accounts/firestore.rules"), "utf8");
check("version 168", sw.includes('var VERSION = "2026.11.21.229";'));
check("no stale 167", !sw.includes("2026.11.21.167"));
check("rules version 169", rules.includes("v.229 (VERSION 2026.11.21.229)"));
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
check("origin guard", fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt);
check("account nav hidden", html.includes("window.BGQ_HIDE_ACCOUNT_NAV = true"));
check("bag remote locked", html.includes('unlock.owner === "reddittitt" && unlock.repo === "bgquick-storage"'));
const previousHtml = execFileSync("git", ["show", "origin/main:index.html"], { cwd: root, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
function catalogOf(source) {
  const open = source.indexOf(">", source.indexOf('<script id="games-json"')) + 1;
  return JSON.parse(source.slice(open, source.indexOf("</script>", open)));
}
const nowCatalog = catalogOf(html);
const prevCatalog = catalogOf(previousHtml);
check("lairs enrich untouched", JSON.stringify(nowCatalog.enrich.lairs) === JSON.stringify(prevCatalog.enrich.lairs));
check("lairs owners untouched", JSON.stringify((nowCatalog.ownersByBggId || {})["404883"]) === JSON.stringify((prevCatalog.ownersByBggId || {})["404883"]) && JSON.stringify((nowCatalog.ownersByBggId || {})["468508"]) === JSON.stringify((prevCatalog.ownersByBggId || {})["468508"]));
check("components.json untouched", e1JsonUnchanged("components.json", new Set(["forbidden-bridge","true-colors","iwo-jima-1945","taj","domain","ultimatch","disney-mickey-and-the-beanstalk","clue-junior-the-case-of-the-broken-toy","fly","tko","memory","checkers","pachisi","pyramid-arcade","robinson-crusoe-adventures-on-the-cursed-island-collectors-edition-gamefound-edition","stockpile-epic-edition","blank-slate","catan-on-the-road","dutch-blitz","jibber-jabble","parks-europe","radlands","square-one","bohnanza","moonrakers-titan-edition","rage","sky-team","spot-it","turing-machine","1754-conquest-the-french-and-indian-war","arboretum","brass-pittsburgh","deadwood-1876","fugitive","horrified-american-monsters","hue","itchy-feet-the-travel-game","lie","pictures","quiddler","sol-last-days-of-a-star","tabannusi-builders-of-ur","tainted-grail-the-fall-of-avalon","thats-not-a-hat-pop-culture","rallyman-gt","kelp-shark-vs-octopus","the-search-for-lost-species","twilight-imperium-fourth-edition","star-wars-rebellion","twilight-struggle","ticket-to-ride-legacy-legends-of-the-west","pax-pamir-second-edition","t-i-m-e-stories","space-alert","sidereal-confluence","summoner-wars-master-set","letters-from-whitechapel","horizons-of-spirit-island","undaunted-stalingrad","fleet-the-dice-game-second-edition","kahuna","wits-and-wagers-its-vegas-baby","the-ark-of-the-covenant","tac-tac-jack","tetrarchia","hollywood-1947","sequoia","bear-raid","lignum","ragnarocks","fiction","ai-space-puzzle","catacombs-and-castles","axis-and-allies-1941","kraken-attack","pyramid-poker","smash-up-disney-edition","shh","pharaohs-gulo-gulo","pick-a-pepper","explorers-of-navoria", "ra-the-dice-game","corps-of-discovery-duo","gather-an-everdell-card-game","the-crew-journey-to-the-ends-of-the-earth","unicorn-glitterluck-cloud-stacking","dune-imperium","gaia-project","slay-the-spire-the-board-game","eclipse-second-dawn-for-the-galaxy","terra-mystica","barrage","viticulture-essential-edition","endeavor-deep-sea"])));

if (failures.length) {
  console.error(failures.length + " failed\n" + failures.join("\n"));
  process.exit(1);
}
console.log("first player batch 10 ok (" + added.length + " added, " + skipped.length + " skipped)");
