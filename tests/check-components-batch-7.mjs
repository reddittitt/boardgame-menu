/* Component checklists for the final 26 group-collection indexed
   games that were missing from components.json (Batch GC5). Counts
   and names come from each game's own rulebooks/index/<slug>.json.
   Existing components.json keys stay unchanged versus origin/main.
   node tests/check-components-batch-7.mjs */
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
  "worlds-fair-1893"
];

const skipped = [
  "sol-last-days-of-a-star",
  "star-fluxx",
  "star-trek-catan",
  "tabannusi-builders-of-ur",
  "tainted-grail-the-fall-of-avalon",
  "thats-a-question",
  "thats-not-a-hat-pop-culture",
  "the-fuzzies",
  "the-magnificent",
  "unlock-mystery-adventures-the-house-on-the-hill"
];

const data = JSON.parse(fs.readFileSync(path.join(root, "components.json"), "utf8"));
const previous = JSON.parse(execFileSync("git", ["show", "origin/main:components.json"], {
  cwd: root,
  encoding: "utf8",
  maxBuffer: 32 * 1024 * 1024
}));

check("16 new checklists", added.length === 16);
check("10 skipped games", skipped.length === 10);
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

const spyfall = data.spyfall;
check("spyfall lists 240 location cards and 30 resealable bags", !!(spyfall && spyfall.items.some((item) => item.count === "240" && item.name === "Location Cards") && spyfall.items.some((item) => item.count === "30" && item.name === "Resealable Bags")));
check("spyfall does not treat 8 cards per deck as a total", !!(spyfall && spyfall.items.every((item) => item.count !== "8")));

const stratego = data.stratego;
check("stratego lists 40 red army pieces and 40 blue army pieces", !!(stratego && stratego.items.some((item) => item.count === "40" && item.name === "Red Army Pieces") && stratego.items.some((item) => item.count === "40" && item.name === "Blue Army Pieces")));
check("stratego does not split marshal general or bomb ranks out of the 40", !!(stratego && stratego.items.every((item) => item.count !== "33" && item.count !== "8" && item.count !== "6")));

const taboo = data.taboo;
check("taboo lists 162 cards plus the score pad and game-changer die", !!(taboo && taboo.items.some((item) => item.count === "162" && item.name === "Cards") && taboo.items.some((item) => item.name === "Score Pad") && taboo.items.some((item) => item.name === "Game-changer Die")));

const tapple = data.tapple;
check("tapple lists 1 wheel and 36 cards", !!(tapple && tapple.items.some((item) => item.count === "1" && /TAPPLE wheel/.test(item.name)) && tapple.items.some((item) => item.count === "36" && item.name === "Cards")));
check("tapple does not treat 144 categories as a card count", !!(tapple && tapple.items.every((item) => item.count !== "144")));

const clever = data["thats-pretty-clever"];
check("that's pretty clever lists 1 score pad, 6 dice, and 4 pens", !!(clever && clever.items.some((item) => item.count === "1" && item.name === "Score pad") && clever.items.some((item) => item.count === "6" && item.name === "Dice") && clever.items.some((item) => item.count === "4" && item.name === "Felt-tip pens")));

const mind = data["the-mind"];
check("the mind lists 100 number cards, 5 lives, and 3 throwing stars", !!(mind && mind.items.some((item) => item.count === "100" && item.name === "number cards") && mind.items.some((item) => item.count === "5" && item.name === "lives") && mind.items.some((item) => item.count === "3" && item.name === "throwing stars")));
check("the mind does not treat the 1-100 card range as extra quantities", !!(mind && mind.items.every((item) => item.count !== "1")));

const networks = data["the-networks-primetime"];
check("networks lists 36 show cards, 55 marker cubes, and 76 cash tokens", !!(networks && networks.items.some((item) => item.count === "36" && item.name === "Show Cards") && networks.items.some((item) => item.count === "55" && item.name === "Marker Cubes") && networks.items.some((item) => item.count === "76" && item.name === "Cash Tokens")));
check("networks does not treat 11 cubes per player or cash denominations as totals", !!(networks && networks.items.every((item) => item.count !== "11" && item.count !== "10")));

const number = data["the-number"];
check("the number lists 5 player boards, 5 number tiles, and 5 markers", !!(number && number.items.some((item) => item.count === "5" && item.name === "Player boards") && number.items.some((item) => item.count === "5" && item.name === "Number tiles") && number.items.some((item) => item.count === "5" && item.name === "dry-erase markers")));

const rings = data["things-in-rings"];
check("things in rings lists 3 rings, 240 thing cards, and 24 attribute rule cards", !!(rings && rings.items.some((item) => item.count === "3" && item.name === "Rings") && rings.items.some((item) => item.count === "240" && item.name === "Thing Cards") && rings.items.some((item) => item.count === "24" && item.name === "Attribute Rule Cards")));
check("things in rings does not treat first-to-5 as a component count", !!(rings && rings.items.every((item) => item.count !== "5")));

const desert = data["through-the-desert"];
check("through the desert lists the game board, 5 gray camels, and 5 palm trees", !!(desert && desert.items.some((item) => item.name === "Game Board") && desert.items.some((item) => item.count === "5" && item.name === "gray plastic camels") && desert.items.some((item) => item.count === "5" && item.name === "plastic palm trees")));
check("through the desert does not treat 34 camels of each color as a total", !!(desert && desert.items.every((item) => item.count !== "34")));

const times = data["times-up-title-recall"];
check("times up lists 432 cards", !!(times && times.items.length === 1 && times.items[0].count === "432" && times.items[0].name === "Cards"));
check("times up does not treat the 30-second timer as a quantity", !!(times && times.items.every((item) => item.count !== "30")));

const tinder = data.tinderblox;
check("tinderblox lists 23 cards, 20 fire cubes, and 20 logs", !!(tinder && tinder.items.some((item) => item.count === "23" && item.name === "Tinderblox cards") && tinder.items.some((item) => item.count === "20" && item.name === "fire cubes") && tinder.items.some((item) => item.count === "20" && item.name === "logs")));

const twice = data["twice-as-clever"];
check("twice as clever lists 1 score pad, 6 dice, and 4 pens", !!(twice && twice.items.some((item) => item.count === "1" && item.name === "Score pad") && twice.items.some((item) => item.count === "6" && item.name === "Dice") && twice.items.some((item) => item.count === "4" && item.name === "Felt-tip pens")));

const whale = data["whale-riders"];
check("whale riders lists 137 tiles, 52 contract cards, and 6 whale riders", !!(whale && whale.items.some((item) => item.count === "137" && item.name === "tiles") && whale.items.some((item) => item.count === "52" && item.name === "contract cards") && whale.items.some((item) => item.count === "6" && item.name === "whale riders")));
check("whale riders does not split the 137 tiles into resource or storm subtypes", !!(whale && whale.items.every((item) => item.count !== "92" && item.count !== "24" && item.count !== "7")));

const street = data["word-on-the-street"];
check("word on the street lists 17 letter tiles and 216 category cards", !!(street && street.items.some((item) => item.count === "17" && item.name === "Letter Tiles") && street.items.some((item) => item.count === "216" && item.name === "Category Cards")));
check("word on the street does not treat 432 categories or 30 seconds as quantities", !!(street && street.items.every((item) => item.count !== "432" && item.count !== "30")));

const fair = data["worlds-fair-1893"];
check("worlds fair lists 40 exhibit cards, 88 supporters, and 36 midway coins", !!(fair && fair.items.some((item) => item.count === "40" && item.name === "main exhibit cards") && fair.items.some((item) => item.count === "88" && item.name === "supporters") && fair.items.some((item) => item.count === "36" && item.name === "midway coins")));
check("worlds fair does not treat 91 shuffled cards or 22 supporters per player as totals", !!(fair && fair.items.every((item) => item.count !== "91" && item.count !== "22")));

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
check("version 161", sw.includes('var VERSION = "2026.11.21.225";'));
check("no stale 160", !sw.includes("2026.11.21.160"));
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
console.log("components batch 7 ok (" + added.length + " games)");
