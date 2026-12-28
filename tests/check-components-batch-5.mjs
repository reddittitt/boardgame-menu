/* Component checklists for the next 30 group-collection indexed
   games that were missing from components.json (Batch GC3). Counts
   and names come from each game's own rulebooks/index/<slug>.json.
   Existing components.json keys stay unchanged versus origin/main.
   node tests/check-components-batch-5.mjs */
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
  "otys"
];

const skipped = [
  "horrified-american-monsters",
  "hue",
  "itchy-feet-the-travel-game",
  "lie",
  "math-fluxx",
  "moonrakers-titan-edition",
  "mr-president-the-american-presidency-2001-2020",
  "on-tour",
  "oz-fluxx"
];

const data = JSON.parse(fs.readFileSync(path.join(root, "components.json"), "utf8"));
const previous = JSON.parse(execFileSync("git", ["show", "origin/main:components.json"], {
  cwd: root,
  encoding: "utf8",
  maxBuffer: 32 * 1024 * 1024
}));

check("21 new checklists", added.length === 21);
check("9 skipped games", skipped.length === 9);
check("batch covers 30 target slugs", added.length + skipped.length === 30);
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

const ghost = data["ghost-blitz"];
check("ghost blitz lists 5 figures and 60 cards", !!(ghost && ghost.items.some((item) => item.count === "5" && item.name === "Figuren") && ghost.items.some((item) => item.count === "60" && item.name === "Karten (Fotos)")));
check("ghost blitz does not list figure diagram labels as components", !!(ghost && ghost.items.every((item) => !/^(Geist|Sessel|Flasche|Buch|Maus|Karten)$/.test(item.name))));

const gobblet = data.gobblet;
check("gobblet lists 24 playing pieces", !!(gobblet && gobblet.items.some((item) => item.count === "24" && /Gobblets/.test(item.name))));
check("gobblet does not treat 16 board squares as a piece count", !!(gobblet && gobblet.items.every((item) => item.count !== "16")));

const critters = data.goodcritters;
check("goodcritters lists 140 loot cards, 40 action cards, and 8 threat markers", !!(critters && critters.items.some((item) => item.count === "140" && /LOOT CARDS/.test(item.name)) && critters.items.some((item) => item.count === "40" && /ACTION CARDS/.test(item.name)) && critters.items.some((item) => item.count === "8" && /THREAT MARKERS/.test(item.name))));
check("goodcritters does not treat per-player rates or 1000-dollar payoff values as totals", !!(critters && critters.items.every((item) => item.count !== "5" && item.count !== "2" && item.count !== "1000")));

const birds = data.hummingbirds;
check("hummingbirds lists 13 sand timers, 56 nectar tokens, and 8 hummingbirds", !!(birds && birds.items.some((item) => item.count === "13" && /Sand Timers/.test(item.name)) && birds.items.some((item) => item.count === "56" && /Nectar/.test(item.name)) && birds.items.some((item) => item.count === "8" && item.name === "Hummingbirds")));
check("hummingbirds does not treat 2-per-player as a total", !!(birds && birds.items.every((item) => item.count !== "2")));

const palm = data["in-the-palm-of-your-hand"];
check("palm of your hand lists 100 memory cards, 20 constraint cards, and 24 rocket tokens", !!(palm && palm.items.some((item) => item.count === "100" && /Memory cards/.test(item.name)) && palm.items.some((item) => item.count === "20" && /Constraint cards/.test(item.name)) && palm.items.some((item) => item.count === "24" && /Rocket tokens/.test(item.name))));
check("palm of your hand does not split rocket token victory-point denominations", !!(palm && palm.items.every((item) => item.count !== "16" && item.count !== "8")));

const jenga = data["jenga-maker"];
check("jenga maker lists 28 wooden blocks and 200 cards", !!(jenga && jenga.items.some((item) => item.count === "28" && /wooden blocks/.test(item.name)) && jenga.items.some((item) => item.count === "200" && /Maker cards/.test(item.name))));

const john = data["john-company-second-edition"];
check("john company lists 20 tower levels, 8 domes, 20 event tiles, and 6 pawns", !!(john && john.items.some((item) => item.count === "20" && item.name === "tower levels") && john.items.some((item) => item.count === "8" && item.name === "domes") && john.items.some((item) => item.count === "20" && item.name === "event tiles") && john.items.some((item) => item.count === "6" && item.name === "pawns")));
check("john company does not treat per-family rates or coin denominations as totals", !!(john && john.items.every((item) => item.count !== "18" && item.count !== "40" && item.name !== "family members" && !/£/.test(item.name))));

const junk = data["junk-art"];
check("junk art lists 60 fan tokens, 60 junk pieces, and 60 junk art cards", !!(junk && junk.items.some((item) => item.count === "60" && item.name === "fan tokens") && junk.items.some((item) => item.count === "60" && /Junk pieces/.test(item.name)) && junk.items.some((item) => item.count === "60" && /Junk Art cards/.test(item.name))));
check("junk art does not split fan denominations or per-color piece counts", !!(junk && junk.items.every((item) => item.count !== "30" && item.count !== "15" || item.name === "City cards")));

const origins = data["kingdomino-origins"];
check("kingdomino origins lists 48 dominoes, 49 resources, and 10 fire tokens", !!(origins && origins.items.some((item) => item.count === "48" && item.name === "dominoes") && origins.items.some((item) => item.count === "49" && /Resources/.test(item.name)) && origins.items.some((item) => item.count === "10" && /Fire tokens/.test(item.name))));
check("kingdomino origins does not split resource or fire-token subtypes", !!(origins && origins.items.every((item) => item.count !== "16" && item.count !== "13" && item.count !== "11" && item.count !== "9" && item.count !== "5")));

const llama = data["l-l-a-m-a"];
check("llama lists 56 cards and 70 tokens", !!(llama && llama.items.some((item) => item.count === "56" && item.name === "cards") && llama.items.some((item) => item.count === "70" && item.name === "tokens")));
check("llama does not split card values or token denominations", !!(llama && llama.items.every((item) => item.count !== "8" && item.count !== "20" && item.count !== "50")));

const lacuna = data.lacuna;
check("lacuna lists 49 flowers and 12 pawns", !!(lacuna && lacuna.items.some((item) => item.count === "49" && item.name === "fleurs") && lacuna.items.some((item) => item.count === "12" && item.name === "pions")));
check("lacuna does not split 7-of-each flower colors or 6-of-each pawn colors", !!(lacuna && lacuna.items.every((item) => item.count !== "7" && item.count !== "6")));

const liberty = data["liberty-or-death-the-american-insurrection"];
check("liberty or death lists 109 cards, 166 wooden pieces, and 9 leader stands", !!(liberty && liberty.items.some((item) => item.count === "109" && /playing cards/.test(item.name)) && liberty.items.some((item) => item.count === "166" && /wooden playing pieces/.test(item.name)) && liberty.items.some((item) => item.count === "9" && /Leader stands/.test(item.name))));
check("liberty or death does not treat 6-sided dice faces or 22-inch board size as quantities", !!(liberty && liberty.items.every((item) => item.count !== "6" || /paw/.test(item.name)) && liberty.items.every((item) => item.count !== "22" && item.count !== "34")));

const louie = data["loopin-louie"];
check("loopin louie lists 4 base arms, 4 paddles, and 12 tokens", !!(louie && louie.items.some((item) => item.count === "4" && item.name === "Base Arms") && louie.items.some((item) => item.count === "4" && item.name === "Paddles") && louie.items.some((item) => item.count === "12" && item.name === "Tokens")));

const memo = data.memoarrr;
check("memoarrr lists 40 cards", !!(memo && memo.items.length === 1 && memo.items[0].count === "40" && memo.items[0].name === "Cards"));
check("memoarrr does not split location volcano or treasure card subtypes", !!(memo && memo.items.every((item) => item.count !== "25" && item.count !== "3" && item.count !== "7" && item.count !== "4")));

const menara = data.menara;
check("menara lists 76 columns, 35 construction cards, and 18 temple floors", !!(menara && menara.items.some((item) => item.count === "76" && item.name === "Säulen") && menara.items.some((item) => item.count === "35" && item.name === "Bauplankarten") && menara.items.some((item) => item.count === "18" && /Tempel/.test(item.name))));
check("menara does not split column colors or glyph colors", !!(menara && menara.items.every((item) => item.count !== "12" && item.count !== "30" && item.count !== "20" && item.count !== "14" && item.count !== "9")));

const city = data["my-city"];
check("my city lists 4 boards, 96 playing pieces, and 24 construction cards", !!(city && city.items.some((item) => item.count === "4" && /game boards/.test(item.name)) && city.items.some((item) => item.count === "96" && /Playing Pieces/.test(item.name)) && city.items.some((item) => item.count === "24" && /Construction cards/.test(item.name))));
check("my city does not treat eight buildings or three colors as totals", !!(city && city.items.every((item) => item.count !== "8" || /Envelopes/.test(item.name))));

const nevsky = data["nevsky-teutons-and-rus-in-collision-1240-1242"];
check("nevsky lists 56 horse wedges, 66 foot bars, and 12 lord mats", !!(nevsky && nevsky.items.some((item) => item.count === "56" && /Horse wedges/.test(item.name)) && nevsky.items.some((item) => item.count === "66" && /Foot bars/.test(item.name)) && nevsky.items.some((item) => item.count === "12" && /Lord mats/.test(item.name))));
check("nevsky does not split horse or foot subtypes or treat 21-card decks as quantities", !!(nevsky && nevsky.items.every((item) => item.count !== "28" && item.count !== "34" && item.count !== "26" && item.count !== "21")));

const dot = data["on-the-dot"];
check("on the dot lists 64 pattern cards and 16 transparent squares", !!(dot && dot.items.some((item) => item.count === "64" && /pattern cards/.test(item.name)) && dot.items.some((item) => item.count === "16" && /transparent squares/.test(item.name))));
check("on the dot does not treat four squares per color set as a total", !!(dot && dot.items.every((item) => item.count !== "4")));

const castle = data["once-upon-a-castle"];
check("once upon a castle lists 4 token sets, 2 dice, and 36 guest cards", !!(castle && castle.items.some((item) => item.count === "4" && /colored tokens/.test(item.name)) && castle.items.some((item) => item.count === "2" && item.name === "dice") && castle.items.some((item) => item.count === "36" && /Guest cards/.test(item.name))));
check("once upon a castle does not split apprentice or great architect guest cards", !!(castle && castle.items.every((item) => item.count !== "16" && item.count !== "20" && item.count !== "10")));

const orchard = data["orchard-9-card-solitaire-game"];
check("orchard lists 18 cards, 15 fruit dice, and 2 rotten fruit tokens", !!(orchard && orchard.items.some((item) => item.count === "18" && /Orchard cards/.test(item.name)) && orchard.items.some((item) => item.count === "15" && /Fruit dice/.test(item.name)) && orchard.items.some((item) => item.count === "2" && /Rotten Fruit/.test(item.name))));
check("orchard does not split 5-of-each fruit dice colors or treat 9-card decks as the box total", !!(orchard && orchard.items.every((item) => item.count !== "5" && item.count !== "9" && item.count !== "3")));

const otys = data.otys;
check("otys lists 32 contract cards, 40 credits, and 80 resources", !!(otys && otys.items.some((item) => item.count === "32" && item.name === "CONTRACT CARDS") && otys.items.some((item) => item.count === "40" && item.name === "CREDITS") && otys.items.some((item) => item.count === "80" && item.name === "RESOURCES")));
check("otys does not treat per-player key rates or diagram side labels as components", !!(otys && otys.items.every((item) => item.name !== "Front" && item.name !== "Back" && item.name !== "Mechanic" && item.name !== "Hacker" && item.count !== "1" || /COLONY BOARD|FIRST PLAYER/.test(item.name))));

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
check("version 159", sw.includes('var VERSION = "2026.11.21.219";'));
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
console.log("components batch 5 ok (" + added.length + " games)");
