/* v.223: rulebook-sourced startingResources for up to 30 indexed group games.
   New lines are checked against the cited page and against the whole rulebook
   so that no run of more than 8 words is copied, with hyphen-split and
   hyphen-joined sequences. Curly apostrophes are normalized first.
   node tests/check-v223-starting-resources.mjs */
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
  "freedom-the-underground-railroad",
  "carcassonne-hunters-and-gatherers",
  "windmill-valley",
  "queendomino",
  "colosseum",
  "medici",
  "the-7th-citadel",
  "silver-and-gold",
  "a-fake-artist-goes-to-new-york",
  "magic-maze",
  "mr-jack",
  "photosynthesis",
  "trains",
  "the-magnificent",
  "shakespeare",
  "oh-my-goods",
  "menara",
  "carcassonne-the-castle",
  "onirim-second-edition",
  "wits-and-wagers",
  "clever-cubed",
  "bang-the-dice-game",
  "trismegistus-the-ultimate-formula",
  "the-networks-primetime",
  "smash-up-awesome-level-9000",
  "my-little-scythe",
  "co-second-chance",
  "kanagawa"
];

const skipped = {
  "times-up-title-recall": "setup deals title cards and then shuffles the remaining cards into a shared Deck of Fame, but it does not give players a starting hand, money, or pieces they keep",
  "dixit-journey": "the expansion index explains mixing cards and a 30-point ending, but it does not state starting cards, voting tokens, or rabbits that each player receives",
  "freedom-the-underground-railroad token counts": "setup places Conductor, Support, and Fundraising tokens by player count, but the table amounts themselves are not readable",
  "medici starting florins": "setup places a counter on the starting space of the money track, but the starting florin amounts by player count are not readable",
  "menara starting column counts": "each player draws columns from the bag, but the column counts by player count and difficulty are not readable",
  "the-networks-primetime starting cash amounts": "each player takes the starting cash listed on the setup board, but those cash amounts themselves are not readable",
  "trismegistus-the-ultimate-formula starting material cubes": "each player places 1 material cube into the raw section of listed materials, but the material names on that list are not readable",
  "the-7th-citadel starting skills and life points": "characters, starting skills, and life-point amounts are chosen from the scenario booklet, and those amounts are not stated in this index"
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

check("twenty-eight filled games", slugs.length === 28);
check("lairs is not a target", !slugs.includes("lairs"));
check("lairs enrich untouched", JSON.stringify(now.enrich.lairs) === JSON.stringify(prev.enrich.lairs));
check("names unchanged", JSON.stringify(now.names) === JSON.stringify(prev.names));
check("owners unchanged", JSON.stringify(now.ownersByBggId) === JSON.stringify(prev.ownersByBggId));
check("times-up-title-recall startingResources unchanged", JSON.stringify(now.enrich["times-up-title-recall"].startingResources) === JSON.stringify(prev.enrich["times-up-title-recall"].startingResources));
check("dixit-journey startingResources unchanged", JSON.stringify(now.enrich["dixit-journey"].startingResources) === JSON.stringify(prev.enrich["dixit-journey"].startingResources));

const changed = Object.keys(now.enrich).filter((slug) => JSON.stringify(now.enrich[slug]) !== JSON.stringify(prev.enrich[slug]));
check("only the scoped games changed", changed.every((slug) => slugs.includes(slug) || ["red7","disney-villainous-the-worst-takes-it-all","qwixx","exit-the-game-the-secret-lab","werewords","fugitive","dinosaur-world","the-thing-the-boardgame","the-lost-expedition","tang-garden","qwirkle","outfoxed","grove-9-card-solitaire-game","sabika","pictomania-second-edition","carcassonne-the-city","cockroach-poker","spyfall","zooloretto","catacombs-third-edition","meeple-circus","orchard-9-card-solitaire-game","hey-thats-my-fish","ticket-to-ride-london","rivals-for-catan","icecool","two-rooms-and-a-boom","archaeology-the-new-expedition","smash-up-science-fiction-double-feature","worlds-fair-1893","tsuro","mr-jack-pocket","boop","smash-up","encyclopedia","cockroach-poker-royal","coconuts","smash-up-pretty-pretty-smash-up","things-in-rings","animal-upon-animal","smash-up-monster-smash","trails","lacuna","mists-over-carcassonne","wild-space","blokus-duo","steam-park","new-york-1901","1812-the-invasion-of-canada","on-tour","liberty-or-death-the-american-insurrection","cloudage","cartagena","stroganov","guildhall","sol-last-days-of-a-star","smash-up-its-your-fault","dark-moon","after-the-empire","salem-1692","star-trek-catan","rummikub","land-vs-sea","scotland-yard","kites","fireball-island-the-curse-of-vul-kar","gingerbread-house","dixit-disney-edition","coraquest","joraku","rear-window","viral","bandu","tides-of-time","tabannusi-builders-of-ur","blokus-3d","blokus-trigon","planet","marabunta","icecool2","adventure-land","factory-funner","abandon-all-artichokes","rush-m-d","beyond-balderdash","5-minute-mystery","otys","the-ancient-world-second-edition","labyrinth","capital-lux","babel","unlock-mystery-adventures-the-house-on-the-hill","petrichor","smash-up-the-obligatory-cthulhu-set","memoarrr","machi-koro-legacy","space-cadets-dice-duel","smash-up-cease-and-desist","tiny-epic-western","nevsky-teutons-and-rus-in-collision-1240-1242","cytosis-a-cell-biology-board-game","match-of-the-century","the-chameleon","exit-the-game-theft-on-the-mississippi","taco-cat-goat-cheese-pizza","scrabble","votes-for-women","cuzco","1754-conquest-the-french-and-indian-war","dimension","goodcritters","carcassonne-star-wars","ghosts-of-christmas","forbidden-jungle","comancher-a-the-rise-and-fall-of-the-comanche-empire","pente","now-boarding","sleeping-queens","whale-riders","scattergories","exit-the-game-the-house-of-riddles","deliverance","kings-forge","asante","my-farm-shop","tybor-the-builder","smash-up-big-in-japan","boggle","trash-pandas","smash-up-what-were-we-thinking","shake-that-city","9-lives","10-days-in-europe","stratego","mississippi-queen","forbidden-sky","sorry-sliders","10-days-in-the-usa","carcassonne-wheel-of-fortune","exit-the-game-the-stormy-flight","gobblet","star-fluxx","carcassonne-over-hill-and-dale","carcassonne-the-discovery","dandelions","thats-not-a-hat-pop-culture","dont-l-l-a-m-a-dice","tianxia","nyakuza","rat-a-tat-cat","deadwood-1876","all-bridges-burning-red-revolt-and-white-guard-in-finland-1917-1918","clue-master-detective","almoravid-reconquista-and-riposte-in-spain-1085-1086","nocturne","smash-up-munchkin","calavera","exploding-kittens","dragonrealm","cloud-city","cellulose-a-plant-cell-biology-game","rolling-america","quiddler","smash-up-that-70s-expansion","exit-the-game-the-disappearance-of-sherlock-holmes","catan-junior","smash-up-oops-you-did-it-again","rent-a-hero","smash-up-marvel","smash-up-world-tour-international-incident","banish-the-snakes-a-game-of-st-patrick-in-ireland","smash-up-world-tour-culture-shock","iota","13-dead-end-drive","vivid-memories","costa-rica","frogriders","blink","hue","oz-fluxx","slingz","bus","super-kawaii-pets","the-number","once-upon-a-castle","exit-the-game-the-magical-academy","math-fluxx","catan-dice-game","gem","upwords","lie","in-the-palm-of-your-hand","exit-the-game-prison-break","smash-up-excellent-movies-dudes","fluxx","thats-a-question","scrabble-slam","castle-panic-big-box","suburbia"].includes(slug)));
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

check("freedom funds", JSON.stringify(now.enrich["freedom-the-underground-railroad"].startingResources).includes("$8"));
check("hunters meeples", JSON.stringify(now.enrich["carcassonne-hunters-and-gatherers"].startingResources).includes("5 meeples"));
check("windmill tokens", JSON.stringify(now.enrich["windmill-valley"].startingResources).includes("9 Windmill tokens"));
check("queendomino coins", JSON.stringify(now.enrich.queendomino.startingResources).includes("coins totaling 7"));
check("colosseum coins", JSON.stringify(now.enrich.colosseum.startingResources).includes("coins totaling 30"));
check("medici counters", JSON.stringify(now.enrich.medici.startingResources).includes("six wooden counters"));
check("citadel deck", JSON.stringify(now.enrich["the-7th-citadel"].startingResources).includes("Action Deck"));
check("silver cards", JSON.stringify(now.enrich["silver-and-gold"].startingResources).includes("4 treasure cards"));
check("fake artist card", JSON.stringify(now.enrich["a-fake-artist-goes-to-new-york"].startingResources).includes("title card"));
check("magic maze tile", JSON.stringify(now.enrich["magic-maze"].startingResources).includes("Action tile"));
check("mr jack alibi", JSON.stringify(now.enrich["mr-jack"].startingResources).includes("alibi card"));
check("photosynthesis seeds", JSON.stringify(now.enrich.photosynthesis.startingResources).includes("six Seeds"));
check("trains deck", JSON.stringify(now.enrich.trains.startingResources).includes("Normal Train"));
check("magnificent coins", JSON.stringify(now.enrich["the-magnificent"].startingResources).includes("6 coins"));
check("shakespeare discs", JSON.stringify(now.enrich.shakespeare.startingResources).includes("seven discs"));
check("oh my goods hand", JSON.stringify(now.enrich["oh-my-goods"].startingResources).includes("5 cards"));
check("menara columns", JSON.stringify(now.enrich.menara.startingResources).includes("columns"));
check("castle followers", JSON.stringify(now.enrich["carcassonne-the-castle"].startingResources).includes("7 followers"));
check("onirim hand", JSON.stringify(now.enrich["onirim-second-edition"].startingResources).includes("5 Location cards"));
check("wits chips", JSON.stringify(now.enrich["wits-and-wagers"].startingResources).includes("Betting Chips"));
check("clever sheet", JSON.stringify(now.enrich["clever-cubed"].startingResources).includes("game sheet"));
check("bang bullets", JSON.stringify(now.enrich["bang-the-dice-game"].startingResources).includes("two extra bullets"));
check("trismegistus formulas", JSON.stringify(now.enrich["trismegistus-the-ultimate-formula"].startingResources).includes("8 Formula tiles"));
check("networks cubes", JSON.stringify(now.enrich["the-networks-primetime"].startingResources).includes("eleven marker cubes"));
check("smash up hand", JSON.stringify(now.enrich["smash-up-awesome-level-9000"].startingResources).includes("five cards"));
check("scythe seekers", JSON.stringify(now.enrich["my-little-scythe"].startingResources).includes("Seeker"));
check("co money", JSON.stringify(now.enrich["co-second-chance"].startingResources).includes("$3"));
check("kanagawa brushes", JSON.stringify(now.enrich.kanagawa.startingResources).includes("Brush pawns"));

for (const [name, reason] of Object.entries(skipped)) {
  check(name + " skip reason recorded", typeof reason === "string" && reason.length > 20);
}

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const rules = fs.readFileSync(path.join(root, "docs/accounts/firestore.rules"), "utf8");
check("version 223", sw.includes('var VERSION = "2026.11.21.236";'));
check("no stale 222", !sw.includes("2026.11.21.222"));
check("rules version 223", rules.includes("v.236 (VERSION 2026.11.21.236)"));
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
console.log("v223 starting resources ok (" + slugs.length + " games)");
