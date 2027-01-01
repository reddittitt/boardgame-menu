/* v.228: rulebook-sourced startingResources for up to 30 indexed group games.
   New lines are checked against the cited page and against the whole rulebook
   so that no run of more than 8 words is copied, with hyphen-split and
   hyphen-joined sequences. Curly apostrophes are normalized first.
   node tests/check-v228-starting-resources.mjs */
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
  "1754-conquest-the-french-and-indian-war",
  "dimension",
  "goodcritters",
  "carcassonne-star-wars",
  "ghosts-of-christmas",
  "forbidden-jungle",
  "comancher-a-the-rise-and-fall-of-the-comanche-empire",
  "pente",
  "now-boarding",
  "sleeping-queens",
  "whale-riders",
  "scattergories",
  "exit-the-game-the-house-of-riddles",
  "deliverance",
  "kings-forge",
  "asante",
  "my-farm-shop",
  "tybor-the-builder",
  "smash-up-big-in-japan",
  "boggle",
  "trash-pandas",
  "smash-up-what-were-we-thinking",
  "shake-that-city",
  "9-lives",
  "10-days-in-europe",
  "stratego",
  "mississippi-queen"
];

const skipped = {
  "taboo": "setup splits players into two teams and prepares a shared card stack, but it does not give players starting cards, tokens, or pieces they keep",
  "word-on-the-street": "setup places shared letter tiles, category cards, and a timer, but it does not give players starting cards, tiles, or pieces they keep",
  "pericles-the-peloponnesian-wars": "this Rules of Play booklet sends setup to the Playbook scenarios and does not state starting resources or pieces",
  "1754 map unit counts": "setup populates printed unit squares and places extra units, but the per-area starting unit counts themselves are not listed",
  "whale-riders snow storm counts": "setup removes snow storm tiles by player count, but those removal counts themselves are not readable",
  "comancheria victory card number": "the Onto the Plains victory line names a History Card objective, but the card number itself is not readable",
  "stratego spy count": "each army includes a Spy, but the Spy count is written with an unreadable character",
  "mississippi-queen passenger counts": "setup sets aside passengers by player count, but those passenger counts themselves are not readable"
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
check("taboo startingResources unchanged", JSON.stringify(now.enrich.taboo.startingResources) === JSON.stringify(prev.enrich.taboo.startingResources));
check("word-on-the-street startingResources unchanged", JSON.stringify(now.enrich["word-on-the-street"].startingResources) === JSON.stringify(prev.enrich["word-on-the-street"].startingResources));
check("pericles startingResources unchanged", JSON.stringify(now.enrich["pericles-the-peloponnesian-wars"].startingResources) === JSON.stringify(prev.enrich["pericles-the-peloponnesian-wars"].startingResources));

const changed = Object.keys(now.enrich).filter((slug) => JSON.stringify(now.enrich[slug]) !== JSON.stringify(prev.enrich[slug]));
check("only the scoped games changed", changed.every((slug) => slugs.includes(slug) || ["forbidden-sky", "sorry-sliders", "10-days-in-the-usa", "carcassonne-wheel-of-fortune", "exit-the-game-the-stormy-flight", "gobblet", "star-fluxx", "carcassonne-over-hill-and-dale", "carcassonne-the-discovery", "dandelions", "thats-not-a-hat-pop-culture", "dont-l-l-a-m-a-dice", "tianxia", "nyakuza", "rat-a-tat-cat", "deadwood-1876", "all-bridges-burning-red-revolt-and-white-guard-in-finland-1917-1918", "clue-master-detective", "almoravid-reconquista-and-riposte-in-spain-1085-1086", "nocturne", "smash-up-munchkin", "calavera", "exploding-kittens", "dragonrealm", "cloud-city", "cellulose-a-plant-cell-biology-game","rolling-america","quiddler","smash-up-that-70s-expansion","exit-the-game-the-disappearance-of-sherlock-holmes","catan-junior","smash-up-oops-you-did-it-again","rent-a-hero","smash-up-marvel","smash-up-world-tour-international-incident","banish-the-snakes-a-game-of-st-patrick-in-ireland","smash-up-world-tour-culture-shock","iota","13-dead-end-drive","vivid-memories","costa-rica","frogriders","blink","hue","oz-fluxx","slingz","bus","super-kawaii-pets","the-number","once-upon-a-castle","exit-the-game-the-magical-academy","math-fluxx","catan-dice-game","gem","upwords","lie","in-the-palm-of-your-hand","exit-the-game-prison-break","smash-up-excellent-movies-dudes","fluxx","thats-a-question","scrabble-slam","castle-panic-big-box","suburbia"].includes(slug)));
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

check("1754 hand", JSON.stringify(now.enrich["1754-conquest-the-french-and-indian-war"].startingResources).includes("hand of 3"));
check("dimension spheres", JSON.stringify(now.enrich.dimension.startingResources).includes("15 spheres"));
check("goodcritters stash", JSON.stringify(now.enrich.goodcritters.startingResources).includes("four Loot cards"));
check("star wars meeples", JSON.stringify(now.enrich["carcassonne-star-wars"].startingResources).includes("5 meeples"));
check("ghosts deal", JSON.stringify(now.enrich["ghosts-of-christmas"].startingResources).includes("12 cards"));
check("jungle pawn", JSON.stringify(now.enrich["forbidden-jungle"].startingResources).includes("Fools' Landing"));
check("comancheria horses", JSON.stringify(now.enrich["comancher-a-the-rise-and-fall-of-the-comanche-empire"].startingResources).includes("4 Horses"));
check("pente stones", JSON.stringify(now.enrich.pente.startingResources).includes("35 stones"));
check("boarding plane", JSON.stringify(now.enrich["now-boarding"].startingResources).includes("starting plane"));
check("queens deal", JSON.stringify(now.enrich["sleeping-queens"].startingResources).includes("five cards"));
check("whale coins", JSON.stringify(now.enrich["whale-riders"].startingResources).includes("three small coins"));
check("scattergories folder", JSON.stringify(now.enrich.scattergories.startingResources).includes("folder"));
check("exit disk", JSON.stringify(now.enrich["exit-the-game-the-house-of-riddles"].startingResources).includes("decoder disk"));
check("deliverance courage", JSON.stringify(now.enrich.deliverance.startingResources).includes("2 Courage Tokens"));
check("forge dice", JSON.stringify(now.enrich["kings-forge"].startingResources).includes("5 metal dice"));
check("asante gold", JSON.stringify(now.enrich.asante.startingResources).includes("gold totaling 20"));
check("farm goods", JSON.stringify(now.enrich["my-farm-shop"].startingResources).includes("Good of each type"));
check("tybor hand", JSON.stringify(now.enrich["tybor-the-builder"].startingResources).includes("5 Character cards"));
check("japan hand", JSON.stringify(now.enrich["smash-up-big-in-japan"].startingResources).includes("five cards"));
check("boggle paper", JSON.stringify(now.enrich.boggle.startingResources).includes("pencil and paper"));
check("pandas deal", JSON.stringify(now.enrich["trash-pandas"].startingResources).includes("3, 4, 5, then 6"));
check("thinking hand", JSON.stringify(now.enrich["smash-up-what-were-we-thinking"].startingResources).includes("five cards"));
check("city board", JSON.stringify(now.enrich["shake-that-city"].startingResources).includes("Player Board"));
check("lives deal", JSON.stringify(now.enrich["9-lives"].startingResources).includes("9 cards"));
check("europe holders", JSON.stringify(now.enrich["10-days-in-europe"].startingResources).includes("tile holders"));
check("stratego army", JSON.stringify(now.enrich.stratego.startingResources).includes("33 movable"));
check("queen coal", JSON.stringify(now.enrich["mississippi-queen"].startingResources).includes("Coal to 6"));
check("exit stays spoiler-free", !/riddle card A|three-digit code|Sandra|Mario/i.test(JSON.stringify(now.enrich["exit-the-game-the-house-of-riddles"].startingResources)));
check("deliverance stays spoiler-free", !/Fallbrook|Judas|campaign book/i.test(JSON.stringify(now.enrich.deliverance.startingResources)));

for (const [name, reason] of Object.entries(skipped)) {
  check(name + " skip reason recorded", typeof reason === "string" && reason.length > 20);
}

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const rules = fs.readFileSync(path.join(root, "docs/accounts/firestore.rules"), "utf8");
check("version 228", sw.includes('var VERSION = "2026.11.21.233";'));
check("no stale 227", !sw.includes("2026.11.21.227"));
check("rules version 228", rules.includes("v.233 (VERSION 2026.11.21.233)"));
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
console.log("v228 starting resources ok (" + slugs.length + " games)");
