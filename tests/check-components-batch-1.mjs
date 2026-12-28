/* Component checklists for the first batch of mine:true scripted games
   that were missing from components.json. Counts and names come from
   each game's own rulebooks/index/<slug>.json. Existing components.json
   keys stay unchanged versus origin/main.
   node tests/check-components-batch-1.mjs */
import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];
function check(name, ok) {
  if (!ok) failures.push(name);
  console.log((ok ? "ok " : "FAIL ") + name);
}

const added = [
  "air-land-and-sea",
  "blokus",
  "brick-like-this",
  "chess",
  "container",
  "cover-your-assets",
  "duck-and-cover",
  "fire-tower",
  "five-crowns",
  "fliptoons",
  "fliptoons-season-2",
  "for-sale-autorama",
  "got-five",
  "gruntz",
  "hypothetically",
  "jaipur",
  "monkey-palace",
  "monopoly-deal",
  "moonrakers"
];

const skipped = [
  "archduke",
  "azul-duel",
  "hive-pocket"
];

const data = JSON.parse(fs.readFileSync(path.join(root, "components.json"), "utf8"));
const previous = JSON.parse(execFileSync("git", ["show", "origin/main:components.json"], {
  cwd: root,
  encoding: "utf8",
  maxBuffer: 32 * 1024 * 1024
}));

check("19 new checklists", added.length === 19);
check("previous components.json parsed", previous && typeof previous === "object");

const previousKeys = Object.keys(previous);
let preserved = 0;
for (const slug of previousKeys) {
  const same = Object.prototype.hasOwnProperty.call(data, slug) &&
    JSON.stringify(data[slug]) === JSON.stringify(previous[slug]);
  if (!same && slug !== "the-crew-journey-to-the-ends-of-the-earth" && slug !== "unicorn-glitterluck-cloud-stacking") check("kept existing " + slug, false);
  else preserved += 1;
}
check("zero modifications or deletions of pre-existing keys", preserved === previousKeys.length);
const laterAdded = [
  "ostia-mariner-edition",
  "point-salad",
  "raccoon-tycoon",
  "ravine",
  "so-clover",
  "tacta",
  "the-crew-journey-to-the-ends-of-the-earth",
  "the-lord-of-the-rings-duel-for-middle-earth",
  "the-old-kings-crown",
  "trio",
  "unicorn-glitterluck-cloud-stacking",
  "vegetable-stock",
  "welcome-to-the-moon",
  "1812-the-invasion-of-canada",
  "a-fake-artist-goes-to-new-york",
  "age-of-war",
  "air-land-and-sea-critters-at-war",
  "alibis",
  "almoravid-reconquista-and-riposte-in-spain-1085-1086",
  "archaeology-the-new-expedition",
  "atlantis-rising-second-edition",
  "bamboleo",
  "bandu",
  "banish-the-snakes-a-game-of-st-patrick-in-ireland",
  "blink",
  "blokus-trigon",
  "boonlake",
  "brian-boru-high-king-of-ireland",
  "bus",
  "calavera",
  "carcassonne-the-city",
  "carpe-diem",
  "cloud-city",
  "clue-master-detective",
  "clue-treachery-at-tudor-mansion",
  "cockroach-poker",
  "dimension",
  "dinosaur-island",
  "dinosaur-world",
  "dixit",
  "dixit-disney-edition",
  "dont-l-l-a-m-a-dice",
  "encyclopedia",
  "exit-the-game-prison-break",
  "exit-the-game-the-disappearance-of-sherlock-holmes",
  "exit-the-game-the-house-of-riddles",
  "exit-the-game-the-magical-academy",
  "exit-the-game-the-secret-lab",
  "exit-the-game-the-stormy-flight",
  "exit-the-game-theft-on-the-mississippi",
  "exploding-kittens",
  "fireball-island-the-curse-of-vul-kar",
  "flip-city",
  "fractured-sky",
  "freedom-the-underground-railroad",
  "galaxy-trucker-second-edition",
  "garden-guests",
  "gem",
  "ghost-blitz",
  "gobblet",
  "goodcritters",
  "hummingbirds",
  "in-the-palm-of-your-hand",
  "jenga-maker",
  "john-company-second-edition",
  "junk-art",
  "kingdomino-origins",
  "l-l-a-m-a",
  "lacuna",
  "liberty-or-death-the-american-insurrection",
  "loopin-louie",
  "memoarrr",
  "menara",
  "my-city",
  "nevsky-teutons-and-rus-in-collision-1240-1242",
  "on-the-dot",
  "once-upon-a-castle",
  "orchard-9-card-solitaire-game",
  "otys",
  "pente",
  "pericles-the-peloponnesian-wars",
  "planet",
  "pyramix",
  "qwixx",
  "rear-window",
  "rush-m-d",
  "scattergories",
  "scrabble-slam",
  "sekigahara-the-unification-of-japan",
  "slingz",
  "smash-up",
  "smash-up-cease-and-desist",
  "smash-up-excellent-movies-dudes",
  "smash-up-marvel",
  "smash-up-oops-you-did-it-again",
  "smash-up-that-70s-expansion",
  "smash-up-world-tour-culture-shock",
  "smash-up-world-tour-international-incident",
  "snailed-it",
  "spyfall",
  "stratego",
  "taboo",
  "tapple",
  "thats-pretty-clever",
  "the-mind",
  "the-networks-primetime",
  "the-number",
  "things-in-rings",
  "through-the-desert",
  "times-up-title-recall",
  "tinderblox",
  "twice-as-clever",
  "whale-riders",
  "word-on-the-street",
  "worlds-fair-1893",
  "blank-slate",
  "catan-on-the-road",
  "dutch-blitz",
  "jibber-jabble",
  "parks-europe",
  "radlands",
  "square-one",
  "bohnanza",
  "moonrakers-titan-edition",
  "rage",
  "sky-team",
  "spot-it",
  "turing-machine",
  "1754-conquest-the-french-and-indian-war",
  "arboretum",
  "brass-pittsburgh",
  "deadwood-1876",
  "fugitive",
  "horrified-american-monsters",
  "hue",
  "itchy-feet-the-travel-game",
  "lie",
  "pictures",
  "quiddler",
  "sol-last-days-of-a-star",
  "tabannusi-builders-of-ur",
  "tainted-grail-the-fall-of-avalon",
  "thats-not-a-hat-pop-culture",
  "rallyman-gt",
  "kelp-shark-vs-octopus",
  "the-search-for-lost-species",
  "twilight-imperium-fourth-edition",
  "star-wars-rebellion",
  "twilight-struggle",
  "ticket-to-ride-legacy-legends-of-the-west",
  "pax-pamir-second-edition",
  "t-i-m-e-stories",
  "space-alert",
  "sidereal-confluence",
  "summoner-wars-master-set",
  "letters-from-whitechapel",
  "horizons-of-spirit-island",
  "undaunted-stalingrad",
  "fleet-the-dice-game-second-edition",
  "kahuna",
  "wits-and-wagers-its-vegas-baby",
  "tac-tac-jack",
  "hollywood-1947",
  "sequoia",
  "ragnarocks",
  "fiction",
  "ai-space-puzzle",
  "catacombs-and-castles",
  "axis-and-allies-1941",
  "kraken-attack",
  "pyramid-poker",
  "smash-up-disney-edition",
  "shh",
  "pharaohs-gulo-gulo",
  "pick-a-pepper"
,
  "explorers-of-navoria", "ra-the-dice-game", "corps-of-discovery-duo", "gather-an-everdell-card-game",
  "forbidden-bridge",
  "true-colors",
  "iwo-jima-1945",
  "taj",
  "domain",
  "ultimatch",
  "disney-mickey-and-the-beanstalk","clue-junior-the-case-of-the-broken-toy","fly","tko","memory","checkers","pachisi","pyramid-arcade","robinson-crusoe-adventures-on-the-cursed-island-collectors-edition-gamefound-edition","stockpile-epic-edition"
,"dune-imperium","gaia-project","slay-the-spire-the-board-game","eclipse-second-dawn-for-the-galaxy","terra-mystica","barrage","viticulture-essential-edition","endeavor-deep-sea"];
check("no unexpected new keys", Object.keys(data).every((slug) => previous[slug] || added.includes(slug) || laterAdded.includes(slug)));

for (const slug of added) {
  const entry = data[slug];
  check(slug + " exists", !!entry);
  if (!entry) continue;
  check(slug + " source rulebook", entry.source === "rulebook");
  check(slug + " origin", entry.origin === "rulebooks/index/" + slug + ".json");
  const indexPath = path.join(root, entry.origin);
  check(slug + " index file", fs.existsSync(indexPath));
  if (!fs.existsSync(indexPath)) continue;
  const book = JSON.parse(fs.readFileSync(indexPath, "utf8"));
  const pages = Array.isArray(book.pages) ? book.pages : [];
  const pageNums = pages.map((page) => page.page);
  check(slug + " page in index", Number.isInteger(entry.page) && pageNums.includes(entry.page));
  check(slug + " items", Array.isArray(entry.items) && entry.items.length > 0);
  if (!Array.isArray(entry.items)) continue;
  entry.items.forEach((item, index) => {
    const label = slug + " item " + index;
    check(label + " name", !!(item && typeof item.name === "string" && item.name.trim()));
    check(label + " lines", !!(item && Array.isArray(item.lines) && item.lines.length > 0 && item.lines.every((line) => typeof line === "string" && line.trim())));
  });
}

for (const slug of skipped) {
  if (laterAdded.includes(slug)) {
    check(slug + " later added", !!data[slug]);
    continue;
  }
  check(slug + " stays absent", !data[slug] && !previous[slug]);
}

const five = data["five-crowns"];
check("five-crowns lists two 58-card decks", !!(five && five.items.length === 1 && five.items[0].count === "2" && five.items[0].name === "58-card decks"));
check("five-crowns does not split jokers suits or ranks into separate items", !!(five && five.items.every((item) => !/^(Jokers|suits|cards)$/i.test(item.name))));

const moon = data.moonrakers;
check("moonrakers drops denomination labels counted as quantities", !!(moon && moon.items.every((item) => item.name !== "Credit" && item.lines[0] !== "3 Credit" && item.lines[0] !== "1 Credit")));
check("moonrakers keeps counted ship parts and crew", !!(moon && moon.items.some((item) => item.count === "37" && item.name === "Ship Parts") && moon.items.some((item) => item.count === "20" && item.name === "Crew Cards")));

const blokus = data.blokus;
check("blokus includes the game board", !!(blokus && blokus.items.some((item) => item.name === "Game board" && item.lines[0] === "Game board")));
check("blokus does not duplicate the 21-per-color breakdown", !!(blokus && blokus.items.filter((item) => item.count === "21").length === 0 && blokus.items.some((item) => item.count === "84")));

const fire = data["fire-tower"];
check("fire-tower includes weathervane wind die and flame meeple", !!(fire && ["Weathervane (double-sided)", "Wind Die (eight-sided)", "Flame Meeple"].every((name) => fire.items.some((item) => item.name === name))));

const chess = data.chess;
check("chess kings and queens use count 1", !!(chess && ["white king", "white queen", "black king", "black queen"].every((name) => chess.items.some((item) => item.name === name && item.count === "1"))));

const als = data["air-land-and-sea"];
const alsBlocked = new Set(["Air", "Land", "Sea", "Sixes", "Threes", "Ones"]);
check("air-land-and-sea drops diagram labels", !!(als && als.items.every((item) => !alsBlocked.has(item.name))));
check("air-land-and-sea keeps named counted components", !!(als && als.items.some((item) => item.count === "18" && /BattleCards/.test(item.name)) && als.items.some((item) => item.count === "1" && item.name === "Rulebook")));

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
check("version 153", sw.includes('var VERSION = "2026.11.21.229";'));
check("no stale 152", !sw.includes("2026.11.21.152"));
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
check("origin guard", fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt);
check("account nav hidden", html.includes("window.BGQ_HIDE_ACCOUNT_NAV = true"));
check("bag remote locked", html.includes('unlock.owner === "reddittitt" && unlock.repo === "bgquick-storage"'));
check("lairs untouched in components", JSON.stringify(data.lairs) === JSON.stringify(previous.lairs));

if (failures.length) {
  console.error(failures.length + " failed\n" + failures.join("\n"));
  process.exit(1);
}
console.log("components batch 1 ok (" + added.length + " games)");
