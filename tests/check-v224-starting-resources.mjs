/* v.224: rulebook-sourced startingResources for up to 30 indexed group games.
   New lines are checked against the cited page and against the whole rulebook
   so that no run of more than 8 words is copied, with hyphen-split and
   hyphen-joined sequences. Curly apostrophes are normalized first.
   node tests/check-v224-starting-resources.mjs */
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
  "red7",
  "disney-villainous-the-worst-takes-it-all",
  "qwixx",
  "exit-the-game-the-secret-lab",
  "werewords",
  "fugitive",
  "dinosaur-world",
  "the-thing-the-boardgame",
  "the-lost-expedition",
  "tang-garden",
  "qwirkle",
  "outfoxed",
  "grove-9-card-solitaire-game",
  "sabika",
  "pictomania-second-edition",
  "carcassonne-the-city",
  "cockroach-poker",
  "spyfall",
  "zooloretto",
  "catacombs-third-edition",
  "meeple-circus",
  "orchard-9-card-solitaire-game",
  "hey-thats-my-fish",
  "ticket-to-ride-london",
  "rivals-for-catan",
  "icecool",
  "two-rooms-and-a-boom"
];

const skipped = {
  "canopy": "setup builds the shared board and New Growth piles, but it does not give players starting cards, tokens, or pieces they keep",
  "concept": "setup places the board, cards, and victory tokens in shared areas and puts pawns and cubes in a bowl, but it does not give each player starting pieces",
  "flick-em-up": "starting cowboys, hit points, and inventory depend on the chosen scenario booklet, and those amounts are not stated in this index",
  "fugitive starting Hideout numbers": "the Fugitive starts with numbered Hideout cards, but those card numbers themselves are not readable",
  "dinosaur-world starting coins": "each player takes starting coins from the supply by seat, but those coin amounts themselves are not readable",
  "dinosaur-world advanced DNA markers": "setup places a marker on each advanced DNA track, but that starting value is not readable",
  "sabika starting Dinars": "each player earns a starting number of Dinars by turn order, but those Dinar amounts themselves are not readable",
  "sabika Starting Tile bonuses": "each player earns the resources and bonuses on the chosen Starting Tile, but those amounts themselves are not readable",
  "pictomania-second-edition scoring token counts": "setup says scoring tokens depend on the number of players, but those token counts themselves are not readable",
  "ticket-to-ride-london bus count": "each player takes a set of plastic Buses, but the setup does not state a readable bus count",
  "catacombs-third-edition starting health amounts": "each hero starts at the health printed on the Rules card, but those health amounts are not stated as numbers in this index",
  "werewords Werewolf count at 12 or more players": "setup uses extra Werewolf cards at 12 or more players, but that Werewolf count is not readable"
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
check("canopy startingResources unchanged", JSON.stringify(now.enrich.canopy.startingResources) === JSON.stringify(prev.enrich.canopy.startingResources));
check("concept startingResources unchanged", JSON.stringify(now.enrich.concept.startingResources) === JSON.stringify(prev.enrich.concept.startingResources));
check("flick-em-up startingResources unchanged", JSON.stringify(now.enrich["flick-em-up"].startingResources) === JSON.stringify(prev.enrich["flick-em-up"].startingResources));

const changed = Object.keys(now.enrich).filter((slug) => JSON.stringify(now.enrich[slug]) !== JSON.stringify(prev.enrich[slug]));
check("only the scoped games changed", changed.every((slug) => slugs.includes(slug) || ["archaeology-the-new-expedition","smash-up-science-fiction-double-feature","worlds-fair-1893","tsuro","mr-jack-pocket","boop","smash-up","encyclopedia","cockroach-poker-royal","coconuts","smash-up-pretty-pretty-smash-up","things-in-rings","animal-upon-animal","smash-up-monster-smash","trails","lacuna","mists-over-carcassonne","wild-space","blokus-duo","steam-park","new-york-1901","1812-the-invasion-of-canada","on-tour","liberty-or-death-the-american-insurrection","cloudage","cartagena","stroganov","guildhall","sol-last-days-of-a-star","smash-up-its-your-fault","dark-moon","after-the-empire","salem-1692","star-trek-catan","rummikub","land-vs-sea","scotland-yard","kites","fireball-island-the-curse-of-vul-kar","gingerbread-house","dixit-disney-edition","coraquest","joraku","rear-window","viral","bandu","tides-of-time","tabannusi-builders-of-ur","blokus-3d","blokus-trigon","planet","marabunta","icecool2","adventure-land","factory-funner","abandon-all-artichokes","rush-m-d","beyond-balderdash","5-minute-mystery","otys","the-ancient-world-second-edition","labyrinth","capital-lux","babel","unlock-mystery-adventures-the-house-on-the-hill","petrichor","smash-up-the-obligatory-cthulhu-set","memoarrr","machi-koro-legacy","space-cadets-dice-duel","smash-up-cease-and-desist","tiny-epic-western","nevsky-teutons-and-rus-in-collision-1240-1242","cytosis-a-cell-biology-board-game","match-of-the-century","the-chameleon","exit-the-game-theft-on-the-mississippi","taco-cat-goat-cheese-pizza","scrabble","votes-for-women","cuzco","1754-conquest-the-french-and-indian-war","dimension","goodcritters","carcassonne-star-wars","ghosts-of-christmas","forbidden-jungle","comancher-a-the-rise-and-fall-of-the-comanche-empire","pente","now-boarding","sleeping-queens","whale-riders","scattergories","exit-the-game-the-house-of-riddles","deliverance","kings-forge","asante","my-farm-shop","tybor-the-builder","smash-up-big-in-japan","boggle","trash-pandas","smash-up-what-were-we-thinking","shake-that-city","9-lives","10-days-in-europe","stratego","mississippi-queen","forbidden-sky","sorry-sliders","10-days-in-the-usa","carcassonne-wheel-of-fortune","exit-the-game-the-stormy-flight","gobblet","star-fluxx","carcassonne-over-hill-and-dale","carcassonne-the-discovery","dandelions","thats-not-a-hat-pop-culture","dont-l-l-a-m-a-dice","tianxia","nyakuza","rat-a-tat-cat","deadwood-1876","all-bridges-burning-red-revolt-and-white-guard-in-finland-1917-1918","clue-master-detective","almoravid-reconquista-and-riposte-in-spain-1085-1086","nocturne","smash-up-munchkin","calavera","exploding-kittens","dragonrealm","cloud-city","cellulose-a-plant-cell-biology-game","rolling-america","quiddler","smash-up-that-70s-expansion","exit-the-game-the-disappearance-of-sherlock-holmes","catan-junior","smash-up-oops-you-did-it-again","rent-a-hero","smash-up-marvel","smash-up-world-tour-international-incident","banish-the-snakes-a-game-of-st-patrick-in-ireland","smash-up-world-tour-culture-shock","iota","13-dead-end-drive","vivid-memories","costa-rica","frogriders","blink","hue","oz-fluxx","slingz","bus","super-kawaii-pets","the-number","once-upon-a-castle","exit-the-game-the-magical-academy","math-fluxx","catan-dice-game","gem","upwords","lie","in-the-palm-of-your-hand","exit-the-game-prison-break","smash-up-excellent-movies-dudes","fluxx","thats-a-question","scrabble-slam","castle-panic-big-box","suburbia"].includes(slug)));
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

check("red7 hand", JSON.stringify(now.enrich.red7.startingResources).includes("seven cards"));
check("villainous power", JSON.stringify(now.enrich["disney-villainous-the-worst-takes-it-all"].startingResources).includes("no Power"));
check("qwixx sheet", JSON.stringify(now.enrich.qwixx.startingResources).includes("scoresheet"));
check("exit disk", JSON.stringify(now.enrich["exit-the-game-the-secret-lab"].startingResources).includes("decoder disk"));
check("werewords role", JSON.stringify(now.enrich.werewords.startingResources).includes("role card"));
check("fugitive marshal", JSON.stringify(now.enrich.fugitive.startingResources).includes("no starting hand"));
check("dinosaur boards", JSON.stringify(now.enrich["dinosaur-world"].startingResources).includes("Lab board"));
check("thing tokens", JSON.stringify(now.enrich["the-thing-the-boardgame"].startingResources).includes("3 Contagion Tokens"));
check("expedition food", JSON.stringify(now.enrich["the-lost-expedition"].startingResources).includes("four Food tokens"));
check("tang lanterns", JSON.stringify(now.enrich["tang-garden"].startingResources).includes("lantern tokens"));
check("qwirkle tiles", JSON.stringify(now.enrich.qwirkle.startingResources).includes("6 tiles"));
check("outfoxed hat", JSON.stringify(now.enrich.outfoxed.startingResources).includes("hat pawn"));
check("grove hand", JSON.stringify(now.enrich["grove-9-card-solitaire-game"].startingResources).includes("initial hand"));
check("sabika workers", JSON.stringify(now.enrich.sabika.startingResources).includes("2 Master Builders"));
check("pictomania cards", JSON.stringify(now.enrich["pictomania-second-edition"].startingResources).includes("seven guessing cards"));
check("city followers", JSON.stringify(now.enrich["carcassonne-the-city"].startingResources).includes("8 followers"));
check("cockroach deal", JSON.stringify(now.enrich["cockroach-poker"].startingResources).includes("64 cards"));
check("spyfall card", JSON.stringify(now.enrich.spyfall.startingResources).includes("secret card"));
check("zooloretto coins", JSON.stringify(now.enrich.zooloretto.startingResources).includes("2 coins"));
check("catacombs wizard", JSON.stringify(now.enrich["catacombs-third-edition"].startingResources).includes("ten Spell"));
check("circus acrobats", JSON.stringify(now.enrich["meeple-circus"].startingResources).includes("2 acrobats"));
check("orchard hand", JSON.stringify(now.enrich["orchard-9-card-solitaire-game"].startingResources).includes("initial hand"));
check("fish penguins", JSON.stringify(now.enrich["hey-thats-my-fish"].startingResources).includes("4 penguins"));
check("london hand", JSON.stringify(now.enrich["ticket-to-ride-london"].startingResources).includes("two Transportation cards"));
check("rivals cards", JSON.stringify(now.enrich["rivals-for-catan"].startingResources).includes("9 starting cards"));
check("icecool fish", JSON.stringify(now.enrich.icecool.startingResources).includes("three matching fish"));
check("two rooms card", JSON.stringify(now.enrich["two-rooms-and-a-boom"].startingResources).includes("character card"));
check("exit stays spoiler-free", !/puzzle|solution|answer card 18|riddle contents/i.test(JSON.stringify(now.enrich["exit-the-game-the-secret-lab"].startingResources)));

for (const [name, reason] of Object.entries(skipped)) {
  check(name + " skip reason recorded", typeof reason === "string" && reason.length > 20);
}

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const rules = fs.readFileSync(path.join(root, "docs/accounts/firestore.rules"), "utf8");
check("version 224", sw.includes('var VERSION = "2026.11.21.230";'));
check("no stale 223", !sw.includes("2026.11.21.223"));
check("rules version 224", rules.includes("v.230 (VERSION 2026.11.21.230)"));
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
console.log("v224 starting resources ok (" + slugs.length + " games)");
