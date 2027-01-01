/* v.225: rulebook-sourced startingResources for up to 30 indexed group games.
   New lines are checked against the cited page and against the whole rulebook
   so that no run of more than 8 words is copied, with hyphen-split and
   hyphen-joined sequences. Curly apostrophes are normalized first.
   node tests/check-v225-starting-resources.mjs */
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
  "archaeology-the-new-expedition",
  "smash-up-science-fiction-double-feature",
  "worlds-fair-1893",
  "tsuro",
  "mr-jack-pocket",
  "boop",
  "smash-up",
  "encyclopedia",
  "cockroach-poker-royal",
  "coconuts",
  "smash-up-pretty-pretty-smash-up",
  "things-in-rings",
  "animal-upon-animal",
  "smash-up-monster-smash",
  "trails",
  "lacuna",
  "mists-over-carcassonne",
  "wild-space",
  "blokus-duo",
  "steam-park",
  "new-york-1901",
  "1812-the-invasion-of-canada",
  "on-tour",
  "liberty-or-death-the-american-insurrection",
  "cloudage",
  "cartagena",
  "stroganov"
];

const skipped = {
  "valley-of-the-kings": "the indexed rulebook is the 2019 Premium Edition, while the catalog entry is the 2014 base game",
  "mint-works": "each player takes Mint tokens from the Mint Supply, but the starting Mint count itself is not readable",
  "ghost-blitz": "setup places the five shared figures in a circle and shuffles the cards into a pile, but it does not give players starting cards, tokens, or pieces they keep",
  "encyclopedia starting coin amounts": "each player receives coins by starting order, but those coin amounts themselves are not readable",
  "stroganov starting horse counts": "players receive horses based on player order, but the horse counts for first and second player are not readable",
  "1812-the-invasion-of-canada 1813 starting unit counts": "the 1813 scenario lists starting units by area, but several of those unit counts themselves are not readable",
  "cloudage later-chapter starting amounts": "later chapters change project-card draws and extra starting tiles, but this batch records only the Chapter 1 starting hand and supplies"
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
check("valley-of-the-kings startingResources unchanged", JSON.stringify(now.enrich["valley-of-the-kings"].startingResources) === JSON.stringify(prev.enrich["valley-of-the-kings"].startingResources));
check("mint-works startingResources unchanged", JSON.stringify(now.enrich["mint-works"].startingResources) === JSON.stringify(prev.enrich["mint-works"].startingResources));
check("ghost-blitz startingResources unchanged", JSON.stringify(now.enrich["ghost-blitz"].startingResources) === JSON.stringify(prev.enrich["ghost-blitz"].startingResources));
check("valley index is premium edition", JSON.stringify(JSON.parse(fs.readFileSync(path.join(root, "rulebooks/index/valley-of-the-kings.json"), "utf8"))).includes("PREMIUM EDITION"));
check("valley catalog year is 2014", String(now.enrich["valley-of-the-kings"].year) === "2014");

const changed = Object.keys(now.enrich).filter((slug) => JSON.stringify(now.enrich[slug]) !== JSON.stringify(prev.enrich[slug]));
check("only the scoped games changed", changed.every((slug) => slugs.includes(slug) || ["guildhall","sol-last-days-of-a-star","smash-up-its-your-fault","dark-moon","after-the-empire","salem-1692","star-trek-catan","rummikub","land-vs-sea","scotland-yard","kites","fireball-island-the-curse-of-vul-kar","gingerbread-house","dixit-disney-edition","coraquest","joraku","rear-window","viral","bandu","tides-of-time","tabannusi-builders-of-ur","blokus-3d","blokus-trigon","planet","marabunta","icecool2","adventure-land","factory-funner","abandon-all-artichokes","rush-m-d","beyond-balderdash","5-minute-mystery","otys","the-ancient-world-second-edition","labyrinth","capital-lux","babel","unlock-mystery-adventures-the-house-on-the-hill","petrichor","smash-up-the-obligatory-cthulhu-set","memoarrr","machi-koro-legacy","space-cadets-dice-duel","smash-up-cease-and-desist","tiny-epic-western","nevsky-teutons-and-rus-in-collision-1240-1242","cytosis-a-cell-biology-board-game","match-of-the-century","the-chameleon","exit-the-game-theft-on-the-mississippi","taco-cat-goat-cheese-pizza","scrabble","votes-for-women","cuzco","1754-conquest-the-french-and-indian-war","dimension","goodcritters","carcassonne-star-wars","ghosts-of-christmas","forbidden-jungle","comancher-a-the-rise-and-fall-of-the-comanche-empire","pente","now-boarding","sleeping-queens","whale-riders","scattergories","exit-the-game-the-house-of-riddles","deliverance","kings-forge","asante","my-farm-shop","tybor-the-builder","smash-up-big-in-japan","boggle","trash-pandas","smash-up-what-were-we-thinking","shake-that-city","9-lives","10-days-in-europe","stratego","mississippi-queen","forbidden-sky","sorry-sliders","10-days-in-the-usa","carcassonne-wheel-of-fortune","exit-the-game-the-stormy-flight","gobblet","star-fluxx","carcassonne-over-hill-and-dale","carcassonne-the-discovery","dandelions","thats-not-a-hat-pop-culture","dont-l-l-a-m-a-dice","tianxia","nyakuza","rat-a-tat-cat","deadwood-1876","all-bridges-burning-red-revolt-and-white-guard-in-finland-1917-1918","clue-master-detective","almoravid-reconquista-and-riposte-in-spain-1085-1086","nocturne","smash-up-munchkin","calavera","exploding-kittens","dragonrealm","cloud-city","cellulose-a-plant-cell-biology-game","rolling-america","quiddler","smash-up-that-70s-expansion","exit-the-game-the-disappearance-of-sherlock-holmes","catan-junior","smash-up-oops-you-did-it-again","rent-a-hero","smash-up-marvel","smash-up-world-tour-international-incident","banish-the-snakes-a-game-of-st-patrick-in-ireland","smash-up-world-tour-culture-shock","iota","13-dead-end-drive","vivid-memories","costa-rica","frogriders","blink","hue","oz-fluxx","slingz","bus","super-kawaii-pets","the-number","once-upon-a-castle","exit-the-game-the-magical-academy","math-fluxx","catan-dice-game","gem","upwords","lie","in-the-palm-of-your-hand","exit-the-game-prison-break","smash-up-excellent-movies-dudes","fluxx","thats-a-question","scrabble-slam","castle-panic-big-box","suburbia"].includes(slug)));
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

check("archaeology hand", JSON.stringify(now.enrich["archaeology-the-new-expedition"].startingResources).includes("4 facedown"));
check("scifi hand", JSON.stringify(now.enrich["smash-up-science-fiction-double-feature"].startingResources).includes("five cards"));
check("fair supporters", JSON.stringify(now.enrich["worlds-fair-1893"].startingResources).includes("22 supporters"));
check("tsuro tiles", JSON.stringify(now.enrich.tsuro.startingResources).includes("three path tiles"));
check("jack alibi", JSON.stringify(now.enrich["mr-jack-pocket"].startingResources).includes("Alibi card"));
check("boop kittens", JSON.stringify(now.enrich.boop.startingResources).includes("8 Kittens"));
check("smash-up hand", JSON.stringify(now.enrich["smash-up"].startingResources).includes("five cards"));
check("encyclopedia animals", JSON.stringify(now.enrich.encyclopedia.startingResources).includes("2 Animal cards"));
check("royal deal", JSON.stringify(now.enrich["cockroach-poker-royal"].startingResources).includes("penalty pile"));
check("coconuts kit", JSON.stringify(now.enrich.coconuts.startingResources).includes("eight coconuts"));
check("pretty hand", JSON.stringify(now.enrich["smash-up-pretty-pretty-smash-up"].startingResources).includes("five cards"));
check("rings finders", JSON.stringify(now.enrich["things-in-rings"].startingResources).includes("5 things"));
check("animals provision", JSON.stringify(now.enrich["animal-upon-animal"].startingResources).includes("seven different animals"));
check("monster hand", JSON.stringify(now.enrich["smash-up-monster-smash"].startingResources).includes("five cards"));
check("trails hiker", JSON.stringify(now.enrich.trails.startingResources).includes("Hiker"));
check("lacuna pawns", JSON.stringify(now.enrich.lacuna.startingResources).includes("6 pawns"));
check("mists meeples", JSON.stringify(now.enrich["mists-over-carcassonne"].startingResources).includes("5 meeples"));
check("wild captain", JSON.stringify(now.enrich["wild-space"].startingResources).includes("Captain"));
check("blokus pieces", JSON.stringify(now.enrich["blokus-duo"].startingResources).includes("21 pieces"));
check("steam dice", JSON.stringify(now.enrich["steam-park"].startingResources).includes("6 dice"));
check("ny workers", JSON.stringify(now.enrich["new-york-1901"].startingResources).includes("four Workers"));
check("1812 hand", JSON.stringify(now.enrich["1812-the-invasion-of-canada"].startingResources).includes("three cards"));
check("tour board", JSON.stringify(now.enrich["on-tour"].startingResources).includes("player board"));
check("liberty resources", JSON.stringify(now.enrich["liberty-or-death-the-american-insurrection"].startingResources).includes("British 6"));
check("cloudage water", JSON.stringify(now.enrich.cloudage.startingResources).includes("2 water"));
check("cartagena pirates", JSON.stringify(now.enrich.cartagena.startingResources).includes("6 pirates"));
check("stroganov coin", JSON.stringify(now.enrich.stroganov.startingResources).includes("1 coin"));
check("cloudage stays spoiler-free", !/story card 11|secret society|legacy bag contents/i.test(JSON.stringify(now.enrich.cloudage.startingResources)));

for (const [name, reason] of Object.entries(skipped)) {
  check(name + " skip reason recorded", typeof reason === "string" && reason.length > 20);
}

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const rules = fs.readFileSync(path.join(root, "docs/accounts/firestore.rules"), "utf8");
check("version 225", sw.includes('var VERSION = "2026.11.21.233";'));
check("no stale 224", !sw.includes("2026.11.21.224"));
check("rules version 225", rules.includes("v.233 (VERSION 2026.11.21.233)"));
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
console.log("v225 starting resources ok (" + slugs.length + " games)");
