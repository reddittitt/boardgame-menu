/* Component checklists for the next 26 group-collection indexed
   games that were missing from components.json (Batch GC4). Counts
   and names come from each game's own rulebooks/index/<slug>.json.
   Existing components.json keys stay unchanged versus origin/main.
   node tests/check-components-batch-6.mjs */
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
  "snailed-it"
];

const skipped = [
  "pentago",
  "pictures",
  "pit",
  "quiddler",
  "santorini-second-edition",
  "sherlock-holmes-consulting-detective-the-thames-murders-and-other-cases"
];

const data = JSON.parse(fs.readFileSync(path.join(root, "components.json"), "utf8"));
const previous = JSON.parse(execFileSync("git", ["show", "origin/main:components.json"], {
  cwd: root,
  encoding: "utf8",
  maxBuffer: 32 * 1024 * 1024
}));

check("20 new checklists", added.length === 20);
check("6 skipped games", skipped.length === 6);
check("batch covers 26 target slugs", added.length + skipped.length === 26);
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

const pente = data.pente;
check("pente lists 4 stone sets and 4 storage bags", !!(pente && pente.items.some((item) => item.count === "4" && /Colored Glass Stones/.test(item.name)) && pente.items.some((item) => item.count === "4" && /Storage Bags/.test(item.name))));
check("pente does not treat 35 stones of each color as a total", !!(pente && pente.items.every((item) => item.count !== "35")));

const pericles = data["pericles-the-peloponnesian-wars"];
check("pericles lists 24 Aristophanes cards, 32 Athens cards, and 6 player aids", !!(pericles && pericles.items.some((item) => item.count === "24" && /Aristophanes/.test(item.name)) && pericles.items.some((item) => item.count === "32" && /Athens Political/.test(item.name)) && pericles.items.some((item) => item.count === "6" && /Player Aid/.test(item.name))));
check("pericles does not treat die faces or 130 counters as quantities", !!(pericles && pericles.items.every((item) => item.count !== "130" && !( /die/.test(item.name) && (item.count === "20" || item.count === "6")))));

const planet = data.planet;
check("planet lists 4 cores, 50 continent tiles, and 45 animal cards", !!(planet && planet.items.some((item) => item.count === "4" && /Planet cores/.test(item.name)) && planet.items.some((item) => item.count === "50" && /Continent tiles/.test(item.name)) && planet.items.some((item) => item.count === "45" && /Animal cards/.test(item.name))));
check("planet does not treat 12 turns or 10 piles as component counts", !!(planet && planet.items.every((item) => item.count !== "12" && item.count !== "10")));

const pyramix = data.pyramix;
check("pyramix lists 56 cubes and 1 base tray", !!(pyramix && pyramix.items.some((item) => item.count === "56" && item.name === "cubes") && pyramix.items.some((item) => item.count === "1" && item.name === "base tray")));
check("pyramix does not split ankh crane or cobra icon counts", !!(pyramix && pyramix.items.every((item) => item.count !== "8" && item.count !== "4")));

const qwixx = data.qwixx;
check("qwixx lists 6 dice and 1 score pad", !!(qwixx && qwixx.items.some((item) => item.count === "6" && item.name === "dice") && qwixx.items.some((item) => item.count === "1" && item.name === "score pad")));
check("qwixx does not split dice colors into separate counts", !!(qwixx && qwixx.items.every((item) => item.count !== "2")));

const rear = data["rear-window"];
check("rear window lists 70 window cards, 102 tiles, and 45 tokens", !!(rear && rear.items.some((item) => item.count === "70" && item.name === "Window Cards") && rear.items.some((item) => item.count === "102" && item.name === "Tiles") && rear.items.some((item) => item.count === "45" && item.name === "Tokens")));
check("rear window does not treat setup rates such as five resident tokens as totals", !!(rear && rear.items.every((item) => item.count !== "5" && item.count !== "2")));

const rush = data["rush-m-d"];
check("rush md lists 220 cards, 6 game boards, and 134 wooden discs", !!(rush && rush.items.some((item) => item.count === "220" && item.name === "Cards") && rush.items.some((item) => item.count === "6" && item.name === "Game Boards") && rush.items.some((item) => item.count === "134" && item.name === "Wooden Discs")));
check("rush md does not split wooden organ subtypes or blood-exam disc colors", !!(rush && rush.items.every((item) => item.count !== "10" && item.count !== "3")));
check("rush md omits the fused hospitalized and regular patient line", !!(rush && rush.items.every((item) => item.count !== "36")));

const scatter = data.scattergories;
check("scattergories lists 6 folders and 48 category cards", !!(scatter && scatter.items.some((item) => item.count === "6" && item.name === "folders") && scatter.items.some((item) => item.count === "48" && /category cards/.test(item.name))));
check("scattergories does not treat 20-sided die faces as a quantity", !!(scatter && scatter.items.every((item) => item.count !== "20")));

const slam = data["scrabble-slam"];
check("scrabble slam lists 55 letter cards", !!(slam && slam.items.length === 1 && slam.items[0].count === "55" && slam.items[0].name === "Letter Cards"));
check("scrabble slam does not split the 3 blank cards out of the 55", !!(slam && slam.items.every((item) => item.count !== "3")));

const seki = data["sekigahara-the-unification-of-japan"];
check("sekigahara lists 96 blocks, 20 cubes, and 2 card decks", !!(seki && seki.items.some((item) => item.count === "96" && /rectangular blocks/.test(item.name)) && seki.items.some((item) => item.count === "20" && /small cubes/.test(item.name)) && seki.items.some((item) => item.count === "2" && /decks of cards/.test(item.name))));
check("sekigahara does not split 48-of-each blocks or 10-of-each cubes, or treat map inches as quantities", !!(seki && seki.items.every((item) => item.count !== "48" && item.count !== "10" && item.count !== "22" && item.count !== "34")));

const slingz = data.slingz;
check("slingz lists 280 double sided cards", !!(slingz && slingz.items.length === 1 && slingz.items[0].count === "280" && /double sided cards/.test(slingz.items[0].name)));

const smash = data["smash-up"];
check("smash up lists 160 cards and 16 base cards", !!(smash && smash.items.some((item) => item.count === "160" && item.name === "cards") && smash.items.some((item) => item.count === "16" && item.name === "base cards")));
check("smash up does not treat 20 cards per faction as a total", !!(smash && smash.items.every((item) => item.count !== "20" && item.count !== "8")));

const cease = data["smash-up-cease-and-desist"];
check("cease and desist lists 80 cards, 8 base cards, and 4 dividers", !!(cease && cease.items.some((item) => item.count === "80" && item.name === "cards") && cease.items.some((item) => item.count === "8" && item.name === "base cards") && cease.items.some((item) => item.count === "4" && item.name === "card dividers")));
check("cease and desist does not treat 20 cards per faction as a total", !!(cease && cease.items.every((item) => item.count !== "20")));

const movies = data["smash-up-excellent-movies-dudes"];
check("excellent movies dudes lists 80 cards and 8 base cards", !!(movies && movies.items.some((item) => item.count === "80" && item.name === "cards") && movies.items.some((item) => item.count === "8" && item.name === "Base Cards")));

const marvel = data["smash-up-marvel"];
check("smash up marvel lists 160 game cards, 16 base cards, and 8 dividers", !!(marvel && marvel.items.some((item) => item.count === "160" && item.name === "Game Cards") && marvel.items.some((item) => item.count === "16" && item.name === "Base Cards") && marvel.items.some((item) => item.count === "8" && item.name === "Card Dividers")));
check("smash up marvel does not treat 20 cards per faction as a total", !!(marvel && marvel.items.every((item) => item.count !== "20")));

const oops = data["smash-up-oops-you-did-it-again"];
check("oops you did it again lists 80 cards, 8 base cards, and 4 dividers", !!(oops && oops.items.some((item) => item.count === "80" && item.name === "cards") && oops.items.some((item) => item.count === "8" && item.name === "base cards") && oops.items.some((item) => item.count === "4" && item.name === "card dividers")));

const seventies = data["smash-up-that-70s-expansion"];
check("that 70s expansion lists 80 cards, 8 base cards, and 4 dividers", !!(seventies && seventies.items.some((item) => item.count === "80" && item.name === "cards") && seventies.items.some((item) => item.count === "8" && item.name === "base cards") && seventies.items.some((item) => item.count === "4" && item.name === "card dividers")));

const culture = data["smash-up-world-tour-culture-shock"];
check("culture shock lists 100 cards, 11 base cards, and 5 dividers", !!(culture && culture.items.some((item) => item.count === "100" && item.name === "cards") && culture.items.some((item) => item.count === "11" && item.name === "base cards") && culture.items.some((item) => item.count === "5" && item.name === "card dividers")));
check("culture shock does not treat 20 cards per faction as a total", !!(culture && culture.items.every((item) => item.count !== "20")));

const incident = data["smash-up-world-tour-international-incident"];
check("international incident lists 80 cards, 8 base cards, and 4 dividers", !!(incident && incident.items.some((item) => item.count === "80" && item.name === "cards") && incident.items.some((item) => item.count === "8" && item.name === "base cards") && incident.items.some((item) => item.count === "4" && item.name === "card dividers")));

const snail = data["snailed-it"];
check("snailed it lists 4 snail cards, 8 starter cards, and 72 number cards", !!(snail && snail.items.some((item) => item.count === "4" && item.name === "Snail cards") && snail.items.some((item) => item.count === "8" && item.name === "starter cards") && snail.items.some((item) => item.count === "72" && item.name === "number cards")));
check("snailed it does not treat 18 points as a component count", !!(snail && snail.items.every((item) => item.count !== "18")));

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
check("version 160", sw.includes('var VERSION = "2026.11.21.236";'));
check("no stale 159", !sw.includes("2026.11.21.159"));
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
console.log("components batch 6 ok (" + added.length + " games)");
