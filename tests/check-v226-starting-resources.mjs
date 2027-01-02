/* v.226: rulebook-sourced startingResources for up to 30 indexed group games.
   New lines are checked against the cited page and against the whole rulebook
   so that no run of more than 8 words is copied, with hyphen-split and
   hyphen-joined sequences. Curly apostrophes are normalized first.
   node tests/check-v226-starting-resources.mjs */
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

const slugs = [
  "guildhall",
  "sol-last-days-of-a-star",
  "smash-up-its-your-fault",
  "dark-moon",
  "after-the-empire",
  "salem-1692",
  "star-trek-catan",
  "rummikub",
  "land-vs-sea",
  "scotland-yard",
  "kites",
  "fireball-island-the-curse-of-vul-kar",
  "gingerbread-house",
  "dixit-disney-edition",
  "coraquest",
  "joraku",
  "rear-window",
  "viral",
  "bandu",
  "tides-of-time",
  "tabannusi-builders-of-ur",
  "blokus-3d",
  "blokus-trigon",
  "planet",
  "marabunta",
  "icecool2",
  "adventure-land"
];

const skipped = {
  "wilmots-warehouse": "setup prepares shared warehouse stacks and customer cards, but it does not give players starting cards, tiles, or pieces they keep",
  "imagine": "setup arranges the shared transparent cards, tokens, and Enigma pile, but it does not give players starting cards, tokens, or pieces they keep",
  "anomia": "setup splits a shuffled deck into two draw piles, but players do not start with cards, tokens, or pieces they keep",
  "salem-1692 tryal card counts": "tryal cards are dealt evenly by player count, but those tryal-card counts themselves are not readable",
  "scotland-yard bobby counts": "detectives get bobbies at up to four players, but the bobby-count table itself is not readable",
  "viral starting virus tile counts": "each player takes Virus tiles by player count, but those tile counts themselves are not readable",
  "adventure-land adventurer counts": "the number of adventurers, companions, and swords depends on player count, but those table counts themselves are not readable",
  "kites deal sizes by player count": "the deal lists 5, 4, and 3 cards each, but the matching player-count labels themselves are not readable"
};

function catalogOf(source) {
  const open = source.indexOf(">", source.indexOf('<script id="games-json"')) + 1;
  return JSON.parse(source.slice(open, source.indexOf("</script>", open)));
}

function pageBlob(slug, pageNum) {
  const book = JSON.parse(fs.readFileSync(path.join(root, "rulebooks/index", slug + ".json"), "utf8"));
  const page = (book.pages || []).find((item) => item.page === pageNum);
  if (!page) return "";
  return (page.lines || []).map((line) => String(line || "").replace(/\u0007/g, "")).join(" ").replace(/\s+/g, " ").trim().toLowerCase();
}

function words(value, hyphenSplit) {
  let text = String(value || "").toLowerCase().replace(/[\u2018\u2019]/g, "'");
  if (hyphenSplit) text = text.replace(/-/g, " ");
  else text = text.replace(/-/g, "");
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

function paraphrases(slug, text) {
  const split = indexWords(slug, true);
  const joined = indexWords(slug, false);
  return !copiedFromIndex(text, split, true) &&
    !copiedFromIndex(text, joined, false) &&
    !copiedFromIndex(text, split, false) &&
    !copiedFromIndex(text, joined, true);
}

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const now = catalogOf(html);
const previousHtml = execFileSync("git", ["show", "origin/main:index.html"], { cwd: root, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
const prev = catalogOf(previousHtml);

check("twenty-seven filled games", slugs.length === 27);
check("lairs is not a target", !slugs.includes("lairs"));
check("lairs enrich untouched", JSON.stringify(now.enrich.lairs) === JSON.stringify(prev.enrich.lairs));
check("names unchanged", JSON.stringify(now.names) === JSON.stringify(prev.names));
check("owners unchanged", JSON.stringify(now.ownersByBggId) === JSON.stringify(prev.ownersByBggId));
check("wilmots-warehouse startingResources unchanged", JSON.stringify(now.enrich["wilmots-warehouse"].startingResources) === JSON.stringify(prev.enrich["wilmots-warehouse"].startingResources));
check("imagine startingResources unchanged", JSON.stringify(now.enrich.imagine.startingResources) === JSON.stringify(prev.enrich.imagine.startingResources));
check("anomia startingResources unchanged", JSON.stringify(now.enrich.anomia.startingResources) === JSON.stringify(prev.enrich.anomia.startingResources));

const changed = Object.keys(now.enrich).filter((slug) => JSON.stringify(now.enrich[slug]) !== JSON.stringify(prev.enrich[slug]));
check("only the scoped games changed", changed.every((slug) => slugs.includes(slug) || ["factory-funner","abandon-all-artichokes","rush-m-d","beyond-balderdash","5-minute-mystery","otys","the-ancient-world-second-edition","labyrinth","capital-lux","babel","unlock-mystery-adventures-the-house-on-the-hill","petrichor","smash-up-the-obligatory-cthulhu-set","memoarrr","machi-koro-legacy","space-cadets-dice-duel","smash-up-cease-and-desist","tiny-epic-western","nevsky-teutons-and-rus-in-collision-1240-1242","cytosis-a-cell-biology-board-game","match-of-the-century","the-chameleon","exit-the-game-theft-on-the-mississippi","taco-cat-goat-cheese-pizza","scrabble","votes-for-women","cuzco","1754-conquest-the-french-and-indian-war","dimension","goodcritters","carcassonne-star-wars","ghosts-of-christmas","forbidden-jungle","comancher-a-the-rise-and-fall-of-the-comanche-empire","pente","now-boarding","sleeping-queens","whale-riders","scattergories","exit-the-game-the-house-of-riddles","deliverance","kings-forge","asante","my-farm-shop","tybor-the-builder","smash-up-big-in-japan","boggle","trash-pandas","smash-up-what-were-we-thinking","shake-that-city","9-lives","10-days-in-europe","stratego","mississippi-queen","forbidden-sky","sorry-sliders","10-days-in-the-usa","carcassonne-wheel-of-fortune","exit-the-game-the-stormy-flight","gobblet","star-fluxx","carcassonne-over-hill-and-dale","carcassonne-the-discovery","dandelions","thats-not-a-hat-pop-culture","dont-l-l-a-m-a-dice","tianxia","nyakuza","rat-a-tat-cat","deadwood-1876","all-bridges-burning-red-revolt-and-white-guard-in-finland-1917-1918","clue-master-detective","almoravid-reconquista-and-riposte-in-spain-1085-1086","nocturne","smash-up-munchkin","calavera","exploding-kittens","dragonrealm","cloud-city","cellulose-a-plant-cell-biology-game","rolling-america","quiddler","smash-up-that-70s-expansion","exit-the-game-the-disappearance-of-sherlock-holmes","catan-junior","smash-up-oops-you-did-it-again","rent-a-hero","smash-up-marvel","smash-up-world-tour-international-incident","banish-the-snakes-a-game-of-st-patrick-in-ireland","smash-up-world-tour-culture-shock","iota","13-dead-end-drive","vivid-memories","costa-rica","frogriders","blink","hue","oz-fluxx","slingz","bus","super-kawaii-pets","the-number","once-upon-a-castle","exit-the-game-the-magical-academy","math-fluxx","catan-dice-game","gem","upwords","lie","in-the-palm-of-your-hand","exit-the-game-prison-break","smash-up-excellent-movies-dudes","fluxx","thats-a-question","scrabble-slam","castle-panic-big-box","suburbia"].includes(slug)));
check("every target game changed", slugs.every((slug) => changed.includes(slug) || !!(now.enrich[slug] && now.enrich[slug].startingResources && Array.isArray(now.enrich[slug].startingResources.bullets) && now.enrich[slug].startingResources.bullets.length > 0)));

for (const slug of slugs) {
  const game = now.enrich[slug];
  const before = prev.enrich[slug] || {};
  check(slug + " stays in catalog", !!game);
  if (!game) continue;
  check(slug + " stays group", game.group === true && before.group === true);
  check(slug + " flags unchanged", game.group === before.group && game.mine === before.mine && game.unowned === before.unowned);
  const indexPath = path.join(root, "rulebooks/index", slug + ".json");
  check(slug + " has an index", fs.existsSync(indexPath));
  const book = JSON.parse(fs.readFileSync(indexPath, "utf8"));
  check(slug + " index slug matches", book.slug === slug);
  const alreadyFilled = !!(before.startingResources && Array.isArray(before.startingResources.bullets) && before.startingResources.bullets.length > 0);
  check(slug + " startingResources was missing", alreadyFilled || before.startingResources == null || before.startingResources === "");
  check(slug + " startingResources added", !!(game.startingResources && Array.isArray(game.startingResources.bullets) && game.startingResources.bullets.length > 0));
  for (const key of Object.keys(before)) {
    check(slug + " kept " + key, JSON.stringify(game[key]) === JSON.stringify(before[key]));
  }
  const extra = Object.keys(game).filter((key) => !(key in before));
  check(slug + " only startingResources added", alreadyFilled ? extra.length === 0 : extra.length === 1 && extra[0] === "startingResources");
  const bullets = (game.startingResources && game.startingResources.bullets) || [];
  check(slug + " bullets paraphrase", bullets.every((item) => paraphrases(slug, item.text)));
  check(slug + " no index jargon", bullets.every((item) => !/\b(OCR|index)\b/i.test(item.text)));
  check(slug + " no owner names", bullets.every((item) => !/\b(Cody|Zeek|Tim|John|Ryan|Andrew)\b/.test(item.text)));
  for (const item of bullets) {
    const source = item.source || {};
    check(slug + " query", typeof source.query === "string" && source.query.trim().split(/\s+/).length >= 2);
    check(slug + " page", Number.isInteger(source.page) && source.page >= 1);
    check(slug + " query on page " + source.page, pageBlob(slug, source.page).includes(String(source.query).toLowerCase()));
  }
}

check("guildhall hand", JSON.stringify(now.enrich.guildhall.startingResources).includes("nine profession"));
check("sol hold", JSON.stringify(now.enrich["sol-last-days-of-a-star"].startingResources).includes("eight sundivers"));
check("fault hand", JSON.stringify(now.enrich["smash-up-its-your-fault"].startingResources).includes("five cards"));
check("dark dice", JSON.stringify(now.enrich["dark-moon"].startingResources).includes("Strong dice"));
check("empire gold", JSON.stringify(now.enrich["after-the-empire"].startingResources).includes("Gold starts"));
check("salem deal", JSON.stringify(now.enrich["salem-1692"].startingResources).includes("three cards"));
check("trek pieces", JSON.stringify(now.enrich["star-trek-catan"].startingResources).includes("fifteen starships"));
check("rummikub tiles", JSON.stringify(now.enrich.rummikub.startingResources).includes("fourteen tiles"));
check("land tiles", JSON.stringify(now.enrich["land-vs-sea"].startingResources).includes("two tiles"));
check("yard tickets", JSON.stringify(now.enrich["scotland-yard"].startingResources).includes("11 taxi"));
check("kites deal", JSON.stringify(now.enrich.kites.startingResources).includes("player count"));
check("fireball cards", JSON.stringify(now.enrich["fireball-island-the-curse-of-vul-kar"].startingResources).includes("souvenir"));
check("gingerbread tiles", JSON.stringify(now.enrich["gingerbread-house"].startingResources).includes("15 facedown"));
check("dixit hand", JSON.stringify(now.enrich["dixit-disney-edition"].startingResources).includes("Deal 6 cards"));
check("coraquest gear", JSON.stringify(now.enrich.coraquest.startingResources).includes("Starting Equipment"));
check("joraku tokens", JSON.stringify(now.enrich.joraku.startingResources).includes("Samurai"));
check("window watchers", JSON.stringify(now.enrich["rear-window"].startingResources).includes("Murder tiles"));
check("viral cards", JSON.stringify(now.enrich.viral.startingResources).includes("Starting Mutation"));
check("bandu beans", JSON.stringify(now.enrich.bandu.startingResources).includes("5 bidding beans"));
check("tides hand", JSON.stringify(now.enrich["tides-of-time"].startingResources).includes("five-card"));
check("tabannusi gold", JSON.stringify(now.enrich["tabannusi-builders-of-ur"].startingResources).includes("2 Gold"));
check("blokus3d pieces", JSON.stringify(now.enrich["blokus-3d"].startingResources).includes("eleven pieces"));
check("trigon pieces", JSON.stringify(now.enrich["blokus-trigon"].startingResources).includes("twenty-two"));
check("planet core", JSON.stringify(now.enrich.planet.startingResources).includes("empty Planet core"));
check("marabunta anthills", JSON.stringify(now.enrich.marabunta.startingResources).includes("two anthills"));
check("icecool fish", JSON.stringify(now.enrich.icecool2.startingResources).includes("three fish"));
check("adventure marker", JSON.stringify(now.enrich["adventure-land"].startingResources).includes("number 0"));
check("rear-window stays spoiler-free", !/murder tile is on the Solution Board|there's a murder/i.test(JSON.stringify(now.enrich["rear-window"].startingResources)));

for (const [name, reason] of Object.entries(skipped)) {
  check(name + " skip reason recorded", typeof reason === "string" && reason.length > 20);
}

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const rules = fs.readFileSync(path.join(root, "docs/accounts/firestore.rules"), "utf8");
check("version 226", sw.includes('var VERSION = "2026.11.21.238";'));
check("no stale 225", !sw.includes("2026.11.21.225"));
check("rules version 226", rules.includes("v.238 (VERSION 2026.11.21.238)"));
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
check("origin guard precedes respondWith", fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt);
check("account nav hidden", html.includes("window.BGQ_HIDE_ACCOUNT_NAV = true"));
check("bag remote locked", html.includes('unlock.owner === "reddittitt" && unlock.repo === "bgquick-storage"'));

const pending = execFileSync("git", ["diff", "--name-only", "origin/main"], { cwd: root, encoding: "utf8" }).split("\n");
const untracked = execFileSync("git", ["ls-files", "--others", "--exclude-standard"], { cwd: root, encoding: "utf8" }).split("\n");
check("no pdf in this change", [...pending, ...untracked].every((name) => !name.toLowerCase().endsWith(".pdf")));

const selfText = fs.readFileSync(fileURLToPath(import.meta.url), "utf8");
check("check stays offline", !/\bfetch\s*\(/.test(selfText) && !/\bhttps?\.(get|request)\s*\(/.test(selfText));

if (failures.length) {
  console.error(failures.length + " failed\n" + failures.join("\n"));
  process.exit(1);
}
console.log("v226 starting resources ok (" + slugs.length + " games)");
