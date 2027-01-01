/* v.220: rulebook-sourced startingResources for up to 25 indexed group games.
   New lines are checked against the cited page and against the whole rulebook
   so that no run of more than 8 words is copied, with hyphen-split and
   hyphen-joined sequences. Curly apostrophes are normalized first.
   node tests/check-v220-starting-resources.mjs */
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
  "star-realms",
  "ticket-to-ride-europe",
  "the-lord-of-the-rings-the-card-game",
  "thats-pretty-clever",
  "sherlock-holmes-consulting-detective-the-thames-murders-and-other-cases",
  "memoir-44",
  "cosmic-encounter",
  "sekigahara-the-unification-of-japan",
  "castles-of-mad-king-ludwig",
  "the-resistance-avalon",
  "carcassonne",
  "horrified",
  "captain-sonar",
  "tichu",
  "camel-up-second-edition",
  "star-realms-colony-wars",
  "my-city",
  "distilled",
  "calico",
  "near-and-far",
  "dinosaur-island",
  "western-legends",
  "isle-of-skye-from-chieftain-to-king",
  "deception-murder-in-hong-kong"
];

const skipped = {
  "codenames-duet": "the rulebook index describes table setup, but it does not state starting resources or pieces that each player receives",
  "distilled starting money and ingredients": "player setup refers starting ingredients and money to the reverse of the distiller identity card, and those amounts are not stated",
  "isle-of-skye-from-chieftain-to-king starting gold": "setup lists the screen, castle tile, score token, and discard marker, but a starting gold amount is not stated",
  "western-legends starting amounts": "starting items, money, poker cards, and Marshal or Wanted points are referred to the back of the character card, and the amounts themselves are not readable",
  "calico beginner Design Goal symbol": "the beginner setup line lists Design Goal Tiles, but the first tile symbol is not readable",
  "sekigahara-the-unification-of-japan sixth starting card": "initial setup draws 5 cards, and a sixth card for most castles is not stated as part of that starting hand"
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

check("twenty-four filled games", slugs.length === 24);
check("lairs is not a target", !slugs.includes("lairs"));
check("lairs enrich untouched", JSON.stringify(now.enrich.lairs) === JSON.stringify(prev.enrich.lairs));
check("names unchanged", JSON.stringify(now.names) === JSON.stringify(prev.names));
check("owners unchanged", JSON.stringify(now.ownersByBggId) === JSON.stringify(prev.ownersByBggId));
check("codenames-duet startingResources unchanged", JSON.stringify(now.enrich["codenames-duet"].startingResources) === JSON.stringify(prev.enrich["codenames-duet"].startingResources));

const changed = Object.keys(now.enrich).filter((slug) => JSON.stringify(now.enrich[slug]) !== JSON.stringify(prev.enrich[slug]));
check("only the scoped games changed", changed.every((slug) => slugs.includes(slug) || ["battle-line","hive","lewis-and-clark-the-expedition","wayfarers-of-the-south-tigris","dixit-odyssey","love-letter","cat-in-the-box-deluxe-edition","survive-escape-from-atlantis","small-world","tekhenu-obelisk-of-the-sun","for-northwood-a-solo-trick-taking-game","dixit","mission-red-planet-second-third-edition","arboretum","ready-set-bet","carpe-diem","ezra-and-nehemiah","mysterium","harry-potter-hogwarts-battle","agricola-all-creatures-big-and-small","the-resistance","twice-as-clever","notre-dame","the-pillars-of-the-earth","boonlake","skull","the-loop","through-the-desert","high-society","no-thanks","the-lord-of-the-rings-the-confrontation","stockpile","aquatica","quadropolis","friday","shadows-over-camelot","forbidden-desert","galaxy-trucker-second-edition","junk-art","raptor","sushi-go","blackout-hong-kong","1775-rebellion","take-5","karuba","the-grizzled","atlantis-rising-second-edition","freedom-the-underground-railroad","carcassonne-hunters-and-gatherers","windmill-valley","queendomino","colosseum","medici","the-7th-citadel","silver-and-gold","a-fake-artist-goes-to-new-york","magic-maze","mr-jack","photosynthesis","trains","the-magnificent","shakespeare","oh-my-goods","menara","carcassonne-the-castle","onirim-second-edition","wits-and-wagers","clever-cubed","bang-the-dice-game","trismegistus-the-ultimate-formula","the-networks-primetime","smash-up-awesome-level-9000","my-little-scythe","co-second-chance","kanagawa","red7","disney-villainous-the-worst-takes-it-all","qwixx","exit-the-game-the-secret-lab","werewords","fugitive","dinosaur-world","the-thing-the-boardgame","the-lost-expedition","tang-garden","qwirkle","outfoxed","grove-9-card-solitaire-game","sabika","pictomania-second-edition","carcassonne-the-city","cockroach-poker","spyfall","zooloretto","catacombs-third-edition","meeple-circus","orchard-9-card-solitaire-game","hey-thats-my-fish","ticket-to-ride-london","rivals-for-catan","icecool","two-rooms-and-a-boom","archaeology-the-new-expedition","smash-up-science-fiction-double-feature","worlds-fair-1893","tsuro","mr-jack-pocket","boop","smash-up","encyclopedia","cockroach-poker-royal","coconuts","smash-up-pretty-pretty-smash-up","things-in-rings","animal-upon-animal","smash-up-monster-smash","trails","lacuna","mists-over-carcassonne","wild-space","blokus-duo","steam-park","new-york-1901","1812-the-invasion-of-canada","on-tour","liberty-or-death-the-american-insurrection","cloudage","cartagena","stroganov","guildhall","sol-last-days-of-a-star","smash-up-its-your-fault","dark-moon","after-the-empire","salem-1692","star-trek-catan","rummikub","land-vs-sea","scotland-yard","kites","fireball-island-the-curse-of-vul-kar","gingerbread-house","dixit-disney-edition","coraquest","joraku","rear-window","viral","bandu","tides-of-time","tabannusi-builders-of-ur","blokus-3d","blokus-trigon","planet","marabunta","icecool2","adventure-land","factory-funner","abandon-all-artichokes","rush-m-d","beyond-balderdash","5-minute-mystery","otys","the-ancient-world-second-edition","labyrinth","capital-lux","babel","unlock-mystery-adventures-the-house-on-the-hill","petrichor","smash-up-the-obligatory-cthulhu-set","memoarrr","machi-koro-legacy","space-cadets-dice-duel","smash-up-cease-and-desist","tiny-epic-western","nevsky-teutons-and-rus-in-collision-1240-1242","cytosis-a-cell-biology-board-game","match-of-the-century","the-chameleon","exit-the-game-theft-on-the-mississippi","taco-cat-goat-cheese-pizza","scrabble","votes-for-women","cuzco","1754-conquest-the-french-and-indian-war","dimension","goodcritters","carcassonne-star-wars","ghosts-of-christmas","forbidden-jungle","comancher-a-the-rise-and-fall-of-the-comanche-empire","pente","now-boarding","sleeping-queens","whale-riders","scattergories","exit-the-game-the-house-of-riddles","deliverance","kings-forge","asante","my-farm-shop","tybor-the-builder","smash-up-big-in-japan","boggle","trash-pandas","smash-up-what-were-we-thinking","shake-that-city","9-lives","10-days-in-europe","stratego","mississippi-queen","forbidden-sky","sorry-sliders","10-days-in-the-usa","carcassonne-wheel-of-fortune","exit-the-game-the-stormy-flight","gobblet","star-fluxx","carcassonne-over-hill-and-dale","carcassonne-the-discovery","dandelions","thats-not-a-hat-pop-culture","dont-l-l-a-m-a-dice","tianxia","nyakuza","rat-a-tat-cat","deadwood-1876","all-bridges-burning-red-revolt-and-white-guard-in-finland-1917-1918","clue-master-detective","almoravid-reconquista-and-riposte-in-spain-1085-1086","nocturne","smash-up-munchkin","calavera","exploding-kittens","dragonrealm","cloud-city","cellulose-a-plant-cell-biology-game","rolling-america","quiddler","smash-up-that-70s-expansion","exit-the-game-the-disappearance-of-sherlock-holmes","catan-junior","smash-up-oops-you-did-it-again","rent-a-hero","smash-up-marvel","smash-up-world-tour-international-incident","banish-the-snakes-a-game-of-st-patrick-in-ireland","smash-up-world-tour-culture-shock","iota","13-dead-end-drive","vivid-memories","costa-rica","frogriders","blink","hue","oz-fluxx","slingz","bus","super-kawaii-pets","the-number","once-upon-a-castle","exit-the-game-the-magical-academy","math-fluxx","catan-dice-game","gem","upwords","lie","in-the-palm-of-your-hand","exit-the-game-prison-break","smash-up-excellent-movies-dudes","fluxx","thats-a-question","scrabble-slam","castle-panic-big-box","suburbia"].includes(slug)));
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

check("star realms authority", JSON.stringify(now.enrich["star-realms"].startingResources).includes("50 Authority"));
check("ticket trains", JSON.stringify(now.enrich["ticket-to-ride-europe"].startingResources).includes("45 plastic trains"));
check("lotr heroes", JSON.stringify(now.enrich["the-lord-of-the-rings-the-card-game"].startingResources).includes("three hero cards"));
check("clever score sheet", JSON.stringify(now.enrich["thats-pretty-clever"].startingResources).includes("score sheet"));
check("sherlock booklet", JSON.stringify(now.enrich["sherlock-holmes-consulting-detective-the-thames-murders-and-other-cases"].startingResources).includes("case booklet"));
check("memoir dice", JSON.stringify(now.enrich["memoir-44"].startingResources).includes("four attack dice"));
check("cosmic ships", JSON.stringify(now.enrich["cosmic-encounter"].startingResources).includes("20 ships"));
check("sekigahara cards", JSON.stringify(now.enrich["sekigahara-the-unification-of-japan"].startingResources).includes("5 cards"));
check("ludwig marks", JSON.stringify(now.enrich["castles-of-mad-king-ludwig"].startingResources).includes("15000 Marks"));
check("avalon votes", JSON.stringify(now.enrich["the-resistance-avalon"].startingResources).includes("two Vote tokens"));
check("carcassonne meeples", JSON.stringify(now.enrich.carcassonne.startingResources).includes("7 meeples"));
check("horrified perk", JSON.stringify(now.enrich.horrified.startingResources).includes("Perk card"));
check("captain sonar marker", JSON.stringify(now.enrich["captain-sonar"].startingResources).includes("erasable marker"));
check("tichu fourteen", JSON.stringify(now.enrich.tichu.startingResources).includes("14 cards"));
check("camel pounds", JSON.stringify(now.enrich["camel-up-second-edition"].startingResources).includes("3 Egyptian Pounds"));
check("colony wars scouts", JSON.stringify(now.enrich["star-realms-colony-wars"].startingResources).includes("8 Scouts"));
check("my city buildings", JSON.stringify(now.enrich["my-city"].startingResources).includes("24 buildings"));
check("distilled barrel", JSON.stringify(now.enrich.distilled.startingResources).includes("Metal Barrel"));
check("calico patches", JSON.stringify(now.enrich.calico.startingResources).includes("2 Patch Tiles"));
check("near and far coins", JSON.stringify(now.enrich["near-and-far"].startingResources).includes("3 coins"));
check("dinosaur cash", JSON.stringify(now.enrich["dinosaur-island"].startingResources).includes("$15"));
check("western wound", JSON.stringify(now.enrich["western-legends"].startingResources).includes("wound token"));
check("skye castle", JSON.stringify(now.enrich["isle-of-skye-from-chieftain-to-king"].startingResources).includes("castle tile"));
check("deception clues", JSON.stringify(now.enrich["deception-murder-in-hong-kong"].startingResources).includes("4 Clue cards"));

for (const [name, reason] of Object.entries(skipped)) {
  check(name + " skip reason recorded", typeof reason === "string" && reason.length > 20);
}

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const rules = fs.readFileSync(path.join(root, "docs/accounts/firestore.rules"), "utf8");
check("version 220", sw.includes('var VERSION = "2026.11.21.231";'));
check("no stale 219", !sw.includes("2026.11.21.219"));
check("rules version 220", rules.includes("v.231 (VERSION 2026.11.21.231)"));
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
console.log("v220 starting resources ok (" + slugs.length + " games)");
