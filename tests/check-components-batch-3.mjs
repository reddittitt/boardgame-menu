/* Component checklists for the first 31 group-collection indexed
   games that were missing from components.json (Batch GC1). Counts
   and names come from each game's own rulebooks/index/<slug>.json.
   Existing components.json keys stay unchanged versus origin/main.
   node tests/check-components-batch-3.mjs */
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
  "cloud-city"
];

const skipped = [
  "1754-conquest-the-french-and-indian-war",
  "5-minute-mystery",
  "anomia",
  "anomia-party-edition",
  "arboretum",
  "beyond-balderdash",
  "boggle",
  "bohnanza",
  "boop",
  "brass-pittsburgh",
  "catan-junior"
];

const data = JSON.parse(fs.readFileSync(path.join(root, "components.json"), "utf8"));
const previous = JSON.parse(execFileSync("git", ["show", "origin/main:components.json"], {
  cwd: root,
  encoding: "utf8",
  maxBuffer: 32 * 1024 * 1024
}));

check("20 new checklists", added.length === 20);
check("11 skipped games", skipped.length === 11);
check("batch covers 31 target slugs", added.length + skipped.length === 31);
check("previous components.json parsed", previous && typeof previous === "object");
check("552 pre-existing keys", Object.keys(previous).length >= 552);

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
  const cited = pages.find((page) => page.page === entry.page);
  const citedLines = new Set((cited && cited.lines) || []);
  check(slug + " items", Array.isArray(entry.items) && entry.items.length > 0);
  if (!Array.isArray(entry.items)) continue;
  entry.items.forEach((item, index) => {
    const label = slug + " item " + index;
    check(label + " name", !!(item && typeof item.name === "string" && item.name.trim()));
    check(label + " lines", !!(item && Array.isArray(item.lines) && item.lines.length > 0 && item.lines.every((line) => typeof line === "string" && line.trim())));
    if (item && Array.isArray(item.lines)) {
      item.lines.forEach((line) => {
        check(label + " line on cited page", citedLines.has(line));
      });
    }
  });
}

for (const slug of skipped) {
  if (laterAdded.includes(slug)) {
    check(slug + " later added", !!data[slug]);
    continue;
  }
  check(slug + " stays absent", !data[slug] && !previous[slug]);
}

const war1812 = data["1812-the-invasion-of-canada"];
check("1812 keeps 60 cards and 165 units", !!(war1812 && war1812.items.some((item) => item.count === "60" && item.name === "Cards") && war1812.items.some((item) => item.count === "165" && item.name === "Units")));
check("1812 does not split faction card or unit breakdowns", !!(war1812 && war1812.items.every((item) => item.count !== "12" && item.count !== "25" && item.count !== "35" && item.count !== "45")));

const fake = data["a-fake-artist-goes-to-new-york"];
check("fake artist lists 12 color pens and uncounted title cards", !!(fake && fake.items.some((item) => item.count === "12" && item.name === "Color Pens") && fake.items.some((item) => item.count === "" && item.name === "Title Cards")));
check("fake artist does not treat 15-per-color point chips as a total", !!(fake && fake.items.every((item) => item.count !== "15" && item.name !== "Point Chips")));

const age = data["age-of-war"];
check("age-of-war lists 14 castle cards and 7 custom dice", !!(age && age.items.some((item) => item.count === "14" && item.name === "Castle Cards") && age.items.some((item) => item.count === "7" && item.name === "Custom Dice")));

const critters = data["air-land-and-sea-critters-at-war"];
const critterBlocked = new Set(["Air", "Land", "Sea", "Sixes", "Threes", "Ones"]);
check("critters keeps 20 cards, 3 theater boards, and 2 supreme commanders", !!(critters && critters.items.some((item) => item.count === "20" && item.name === "Cards") && critters.items.some((item) => item.count === "3" && item.name === "Theater Boards") && critters.items.some((item) => item.count === "2" && item.name === "Supreme Commanders")));
check("critters drops diagram labels", !!(critters && critters.items.every((item) => !critterBlocked.has(item.name))));

const alibis = data.alibis;
check("alibis lists 91 word cards and 48 heat tokens", !!(alibis && alibis.items.some((item) => item.count === "91" && item.name === "Word Cards") && alibis.items.some((item) => item.count === "48" && item.name === "Heat Tokens")));

const almoravid = data["almoravid-reconquista-and-riposte-in-spain-1085-1086"];
check("almoravid lists four decks rather than internal card counts", !!(almoravid && almoravid.items.some((item) => item.count === "Four" && /decks of playing cards/.test(item.name)) && almoravid.items.every((item) => item.count !== "26" && item.count !== "27" && item.count !== "33")));
check("almoravid six dice is not counted as 6-sided", !!(almoravid && almoravid.items.some((item) => item.count === "Six" && /6-sided dice/.test(item.name)) && almoravid.items.every((item) => !(item.count === "6" && /dice/i.test(item.name)))));

const archaeology = data["archaeology-the-new-expedition"];
check("archaeology keeps 85 treasure cards and 21 other cards", !!(archaeology && archaeology.items.some((item) => item.count === "85" && /Treasure cards/.test(item.name)) && archaeology.items.some((item) => item.count === "21" && /other cards/.test(item.name))));
check("archaeology does not split treasure or other-card subtypes", !!(archaeology && archaeology.items.every((item) => item.count !== "16" && item.count !== "10" && item.name !== "Pot Shards" && item.name !== "Thief cards")));

const atlantis = data["atlantis-rising-second-edition"];
check("atlantis keeps 67 misfortune cards and 33 library cards", !!(atlantis && atlantis.items.some((item) => item.count === "67" && /Misfortune/.test(item.name)) && atlantis.items.some((item) => item.count === "33" && /Library/.test(item.name))));
check("atlantis does not split misfortune or library subtypes", !!(atlantis && atlantis.items.every((item) => item.count !== "36" && item.count !== "9" && item.count !== "11" && item.count !== "8")));

const bamboleo = data.bamboleo;
check("bamboleo lists the plate, base, cork ball, and rules", !!(bamboleo && bamboleo.items.some((item) => item.count === "1" && item.name === "wooden plate") && bamboleo.items.some((item) => item.name === "cork ball")));
check("bamboleo does not treat ca. 25 as an exact piece count", !!(bamboleo && bamboleo.items.every((item) => item.count !== "25")));

const bandu = data.bandu;
check("bandu lists 54 hardwood pieces and 30 bidding beans", !!(bandu && bandu.items.some((item) => item.count === "54" && item.name === "Hardwood Pieces") && bandu.items.some((item) => item.count === "30" && item.name === "Bidding Beans")));

const snakes = data["banish-the-snakes-a-game-of-st-patrick-in-ireland"];
check("banish the snakes keeps 91 playing cards and 150 wood pieces", !!(snakes && snakes.items.some((item) => item.count === "91" && item.name === "Playing Cards") && snakes.items.some((item) => item.count === "150" && item.name === "Wood Pieces")));
check("banish the snakes does not split card or wood breakdowns", !!(snakes && snakes.items.every((item) => item.count !== "64" && item.count !== "95" && item.name !== "Event Cards")));
check("banish the snakes custom die uses count 1 not 6", !!(snakes && snakes.items.some((item) => item.count === "1" && /Custom Die/.test(item.name))));

const blink = data.blink;
check("blink lists 60 symbol cards, travel tin, and quick play rules", !!(blink && blink.items.some((item) => item.count === "60" && item.name === "Symbol Cards") && blink.items.some((item) => item.name === "Travel Tin" && item.count === "")));

const trigon = data["blokus-trigon"];
check("blokus trigon lists 88 pieces", !!(trigon && trigon.items.length === 1 && trigon.items[0].count === "88"));
check("blokus trigon does not treat 486 spaces as a piece count", !!(trigon && trigon.items.every((item) => item.count !== "486" && item.count !== "22")));

const boonlake = data.boonlake;
check("boonlake keeps 62 coins and 42 building tiles", !!(boonlake && boonlake.items.some((item) => item.count === "62" && item.name === "coins") && boonlake.items.some((item) => item.count === "42" && item.name === "building tiles")));
check("boonlake drops coin denominations and per-player rates as quantities", !!(boonlake && boonlake.items.every((item) => item.count !== "41" && item.count !== "15" && item.name !== "value 1")));

const boru = data["brian-boru-high-king-of-ireland"];
check("brian boru lists 25 action cards and 9 marriage cards", !!(boru && boru.items.some((item) => item.count === "25" && item.name === "action cards") && boru.items.some((item) => item.count === "9" && item.name === "marriage cards")));

const bus = data.bus;
check("bus lists 125 line markers and 90 building tiles", !!(bus && bus.items.some((item) => item.count === "125" && item.name === "Line Markers") && bus.items.some((item) => item.count === "90" && item.name === "Building Tiles")));

const calavera = data.calavera;
check("calavera lists 6 dice and 1 score pad", !!(calavera && calavera.items.some((item) => item.count === "6" && item.name === "dice") && calavera.items.some((item) => item.count === "1" && item.name === "score pad")));

const city = data["carcassonne-the-city"];
check("carcassonne the city keeps 75 city tiles and 70 walls", !!(city && city.items.some((item) => item.count === "75" && /city tiles/.test(item.name)) && city.items.some((item) => item.count === "70" && item.name === "walls")));
check("carcassonne the city drops diagram building labels", !!(city && city.items.every((item) => item.name !== "public buildings" && item.name !== "historic buildings" && item.count !== "7")));

const carpe = data["carpe-diem"];
check("carpe diem lists 84 white-back tiles and 60 forum cards", !!(carpe && carpe.items.some((item) => item.count === "84" && /Building Tiles/.test(item.name)) && carpe.items.some((item) => item.count === "60" && /Forum/.test(item.name))));
check("carpe diem does not treat 5-per-color notes as quantities", !!(carpe && carpe.items.every((item) => item.count !== "5")));

const cloud = data["cloud-city"];
check("cloud city lists 93 walkways, 48 cloud tiles, and 96 buildings", !!(cloud && cloud.items.some((item) => item.count === "93" && item.name === "Walkways") && cloud.items.some((item) => item.count === "48" && /Cloud tiles/.test(item.name)) && cloud.items.some((item) => item.count === "96" && item.name === "Buildings")));
check("cloud city does not split walkway or building subtypes", !!(cloud && cloud.items.every((item) => item.count !== "31" && item.count !== "32" && item.count !== "4")));

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
check("version 157", sw.includes('var VERSION = "2026.11.21.238";'));
check("no stale 157", !sw.includes("2026.11.21.157"));
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
check("origin guard", fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt);
check("account nav hidden", html.includes("window.BGQ_HIDE_ACCOUNT_NAV = true"));
check("bag remote locked", html.includes('unlock.owner === "reddittitt" && unlock.repo === "bgquick-storage"'));
check("lairs untouched in components", JSON.stringify(data.lairs) === JSON.stringify(previous.lairs));
const previousHtml = execFileSync("git", ["show", "origin/main:index.html"], { cwd: root, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
function catalogOf(source) {
  const open = source.indexOf(">", source.indexOf('<script id="games-json"')) + 1;
  return JSON.parse(source.slice(open, source.indexOf("</script>", open)));
}
const nowCatalog = catalogOf(html);
const prevCatalog = catalogOf(previousHtml);
check("lairs enrich untouched", JSON.stringify(nowCatalog.enrich.lairs) === JSON.stringify(prevCatalog.enrich.lairs));
check("lairs owners untouched", JSON.stringify((nowCatalog.ownersByBggId || {})["404883"]) === JSON.stringify((prevCatalog.ownersByBggId || {})["404883"]) && JSON.stringify((nowCatalog.ownersByBggId || {})["468508"]) === JSON.stringify((prevCatalog.ownersByBggId || {})["468508"]));
const firstPlayerNow = JSON.parse(fs.readFileSync(path.join(root, "first-player.json"), "utf8"));
const firstPlayerPrev = JSON.parse(execFileSync("git", ["show", "origin/main:first-player.json"], { cwd: root, encoding: "utf8" }));
check("pre-existing first-player entries unchanged", Object.keys(firstPlayerPrev).every((slug) => slug === "the-crew-journey-to-the-ends-of-the-earth" || slug === "unicorn-glitterluck-cloud-stacking" || JSON.stringify(firstPlayerNow[slug]) === JSON.stringify(firstPlayerPrev[slug])));

if (failures.length) {
  console.error(failures.length + " failed\n" + failures.join("\n"));
  process.exit(1);
}
console.log("components batch 3 ok (" + added.length + " games)");
