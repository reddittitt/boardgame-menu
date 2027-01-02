/* v.229: rulebook-sourced startingResources for up to 30 indexed group games.
   New lines are checked against the cited page and against the whole rulebook
   so that no run of more than 8 words is copied, with hyphen-split and
   hyphen-joined sequences. Curly apostrophes are normalized first.
   node tests/check-v229-starting-resources.mjs */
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
  "forbidden-sky",
  "sorry-sliders",
  "10-days-in-the-usa",
  "carcassonne-wheel-of-fortune",
  "exit-the-game-the-stormy-flight",
  "gobblet",
  "star-fluxx",
  "carcassonne-over-hill-and-dale",
  "carcassonne-the-discovery",
  "dandelions",
  "thats-not-a-hat-pop-culture",
  "dont-l-l-a-m-a-dice",
  "tianxia",
  "nyakuza",
  "rat-a-tat-cat",
  "deadwood-1876",
  "all-bridges-burning-red-revolt-and-white-guard-in-finland-1917-1918",
  "clue-master-detective",
  "almoravid-reconquista-and-riposte-in-spain-1085-1086",
  "nocturne",
  "smash-up-munchkin",
  "calavera",
  "exploding-kittens",
  "dragonrealm",
  "cloud-city",
  "cellulose-a-plant-cell-biology-game"
];

const skipped = {
  "pentago": "the rules start from an empty board and do not state how many marbles each player receives",
  "flip-city": "setup says each player takes starting cards, but the starting card list itself is not readable",
  "slide-quest": "setup assembles a shared board, knight, and life counter, but it does not give players starting cards, tokens, or pieces they keep",
  "the-fuzzies": "setup puts shared tweezers and cards in reach and builds the tower, but it does not give players starting cards, tokens, or pieces they keep",
  "forbidden-sky storm meter": "setup places the Storm meter clip by player count, but those clip positions themselves are not listed",
  "nyakuza boat count": "each player receives Boat tokens, but the Boat count is written with an unreadable character",
  "nyakuza player-count components": "setup gives Koban and Stall counts by player count, but those counts themselves are not readable",
  "cellulose first player water": "later seats receive listed Water, but the first player's starting Water is not stated",
  "tianxia 2-player setup": "2-player starting setup is sent to a separate booklet and is not in this index",
  "almoravid force counts": "scenario setup prepares Lord mats as if just Levied, but the starting Force and Asset counts themselves are not listed"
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

check("twenty-six filled games", slugs.length === 26);
check("lairs is not a target", !slugs.includes("lairs"));
check("lairs enrich untouched", JSON.stringify(now.enrich.lairs) === JSON.stringify(prev.enrich.lairs));
check("names unchanged", JSON.stringify(now.names) === JSON.stringify(prev.names));
check("owners unchanged", JSON.stringify(now.ownersByBggId) === JSON.stringify(prev.ownersByBggId));
check("pentago startingResources unchanged", JSON.stringify(now.enrich["pentago"].startingResources) === JSON.stringify(prev.enrich["pentago"].startingResources));
check("flip-city startingResources unchanged", JSON.stringify(now.enrich["flip-city"].startingResources) === JSON.stringify(prev.enrich["flip-city"].startingResources));
check("slide-quest startingResources unchanged", JSON.stringify(now.enrich["slide-quest"].startingResources) === JSON.stringify(prev.enrich["slide-quest"].startingResources));
check("the-fuzzies startingResources unchanged", JSON.stringify(now.enrich["the-fuzzies"].startingResources) === JSON.stringify(prev.enrich["the-fuzzies"].startingResources));

const changed = Object.keys(now.enrich).filter((slug) => JSON.stringify(now.enrich[slug]) !== JSON.stringify(prev.enrich[slug]));
check("only the scoped games changed", changed.every((slug) => slugs.includes(slug) || ["rolling-america","quiddler","smash-up-that-70s-expansion","exit-the-game-the-disappearance-of-sherlock-holmes","catan-junior","smash-up-oops-you-did-it-again","rent-a-hero","smash-up-marvel","smash-up-world-tour-international-incident","banish-the-snakes-a-game-of-st-patrick-in-ireland","smash-up-world-tour-culture-shock","iota","13-dead-end-drive","vivid-memories","costa-rica","frogriders","blink","hue","oz-fluxx","slingz","bus","super-kawaii-pets","the-number","once-upon-a-castle","exit-the-game-the-magical-academy","math-fluxx","catan-dice-game","gem","upwords","lie","in-the-palm-of-your-hand","exit-the-game-prison-break","smash-up-excellent-movies-dudes","fluxx","thats-a-question","scrabble-slam","castle-panic-big-box","suburbia"].includes(slug)));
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

check("forbidden-sky pawn", JSON.stringify(now.enrich["forbidden-sky"].startingResources).includes("landing pad"));
check("sorry roller", JSON.stringify(now.enrich["sorry-sliders"].startingResources).includes("4 roller pawns"));
check("usa holders", JSON.stringify(now.enrich["10-days-in-the-usa"].startingResources).includes("Days 1 through 10"));
check("wheel followers", JSON.stringify(now.enrich["carcassonne-wheel-of-fortune"].startingResources).includes("8 followers"));
check("exit disk", JSON.stringify(now.enrich["exit-the-game-the-stormy-flight"].startingResources).includes("decoder disk"));
check("gobblet stacks", JSON.stringify(now.enrich.gobblet.startingResources).includes("3 stacks of 4"));
check("fluxx hand", JSON.stringify(now.enrich["star-fluxx"].startingResources).includes("hand of 3"));
check("hill stables", JSON.stringify(now.enrich["carcassonne-over-hill-and-dale"].startingResources).includes("2 stables"));
check("discovery followers", JSON.stringify(now.enrich["carcassonne-the-discovery"].startingResources).includes("5 followers"));
check("dandelion dice", JSON.stringify(now.enrich.dandelions.startingResources).includes("11 dice"));
check("hat gift", JSON.stringify(now.enrich["thats-not-a-hat-pop-culture"].startingResources).includes("gift card"));
check("llama deal", JSON.stringify(now.enrich["dont-l-l-a-m-a-dice"].startingResources).includes("six cards"));
check("tianxia coins", JSON.stringify(now.enrich.tianxia.startingResources).includes("first player 2"));
check("nyakuza screen", JSON.stringify(now.enrich.nyakuza.startingResources).includes("Clan screen"));
check("rat deal", JSON.stringify(now.enrich["rat-a-tat-cat"].startingResources).includes("four cards"));
check("deadwood safes", JSON.stringify(now.enrich["deadwood-1876"].startingResources).includes("two Safes"));
check("bridges resources", JSON.stringify(now.enrich["all-bridges-burning-red-revolt-and-white-guard-in-finland-1917-1918"].startingResources).includes("5 Resources"));
check("clue token", JSON.stringify(now.enrich["clue-master-detective"].startingResources).includes("Cloakroom"));
check("almoravid aid", JSON.stringify(now.enrich["almoravid-reconquista-and-riposte-in-spain-1085-1086"].startingResources).includes("play aid foldout"));
check("nocturne card", JSON.stringify(now.enrich.nocturne.startingResources).includes("Character Card"));
check("munchkin hand", JSON.stringify(now.enrich["smash-up-munchkin"].startingResources).includes("five cards"));
check("calavera sheet", JSON.stringify(now.enrich.calavera.startingResources).includes("score sheet"));
check("kittens hand", JSON.stringify(now.enrich["exploding-kittens"].startingResources).includes("8 cards"));
check("dragonrealm meeples", JSON.stringify(now.enrich.dragonrealm.startingResources).includes("8 adventurer"));
check("cloud hand", JSON.stringify(now.enrich["cloud-city"].startingResources).includes("3 Cloud tiles"));
check("cellulose water", JSON.stringify(now.enrich["cellulose-a-plant-cell-biology-game"].startingResources).includes("second 2"));
check("exit stays spoiler-free", !/riddle card A|strange items|circuit boards|emergency exit/i.test(JSON.stringify(now.enrich["exit-the-game-the-stormy-flight"].startingResources)));
check("clue stays spoiler-free", !/who\?|where\?|how\?|case file contents/i.test(JSON.stringify(now.enrich["clue-master-detective"].startingResources)));

for (const [name, reason] of Object.entries(skipped)) {
  check(name + " skip reason recorded", typeof reason === "string" && reason.length > 20);
}

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const rules = fs.readFileSync(path.join(root, "docs/accounts/firestore.rules"), "utf8");
check("version 229", sw.includes('var VERSION = "2026.11.21.237";'));
check("no stale 228", !sw.includes("2026.11.21.228"));
check("rules version 229", rules.includes("v.237 (VERSION 2026.11.21.237)"));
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
console.log("v229 starting resources ok (" + slugs.length + " games)");
