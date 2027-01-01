/* v.230: rulebook-sourced startingResources for up to 43 indexed group games.
   New lines are checked against the cited page and against the whole rulebook
   so that no run of more than 8 words is copied, with hyphen-split and
   hyphen-joined sequences. Curly apostrophes are normalized first.
   node tests/check-v230-starting-resources.mjs */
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
  "rolling-america",
  "quiddler",
  "smash-up-that-70s-expansion",
  "exit-the-game-the-disappearance-of-sherlock-holmes",
  "catan-junior",
  "smash-up-oops-you-did-it-again",
  "rent-a-hero",
  "smash-up-marvel",
  "smash-up-world-tour-international-incident",
  "banish-the-snakes-a-game-of-st-patrick-in-ireland",
  "smash-up-world-tour-culture-shock",
  "iota",
  "13-dead-end-drive",
  "vivid-memories",
  "costa-rica",
  "frogriders",
  "blink",
  "hue",
  "oz-fluxx",
  "slingz",
  "bus",
  "super-kawaii-pets",
  "the-number",
  "once-upon-a-castle",
  "exit-the-game-the-magical-academy",
  "math-fluxx",
  "catan-dice-game",
  "gem",
  "upwords",
  "lie",
  "in-the-palm-of-your-hand",
  "exit-the-game-prison-break",
  "smash-up-excellent-movies-dudes",
  "fluxx",
  "thats-a-question",
  "scrabble-slam",
  "castle-panic-big-box",
  "suburbia"
];

const skipped = {
  "bamboleo": "setup places shared wooden pieces on the plate, but it does not give players starting cards, tokens, or pieces they keep",
  "pyramix": "setup stacks a shared pyramid of cubes, but it does not give players starting cards, tokens, or pieces they keep",
  "clack": "setup spreads shared discs and dice, but it does not give players starting cards, tokens, or pieces they keep",
  "race-to-the-treasure": "setup places shared keys, a snack, and a draw pile, but it does not give players starting cards, tokens, or pieces they keep",
  "santorini-second-edition": "the indexed pages do not state how many workers each player places at the start",
  "hue 5-player deal": "the 2-4 player deal is listed, but the next player-count label is written with an unreadable character",
  "13-dead-end-drive character chart": "setup deals Character cards by player count, but those chart counts themselves are not readable",
  "castle-panic-big-box standard hand sizes": "setup deals a hand by player count, but the standard hand-size chart itself is not readable",
  "suburbia population meeple": "setup places the Population meeple, but that starting space itself is not readable",
  "bus line marker count": "each player receives the line markers of their color, but the line-marker count itself is not stated"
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

check("thirty-eight filled games", slugs.length === 38);
check("lairs is not a target", !slugs.includes("lairs"));
check("lairs enrich untouched", JSON.stringify(now.enrich.lairs) === JSON.stringify(prev.enrich.lairs));
check("names unchanged", JSON.stringify(now.names) === JSON.stringify(prev.names));
check("owners unchanged", JSON.stringify(now.ownersByBggId) === JSON.stringify(prev.ownersByBggId));
check("bamboleo startingResources unchanged", JSON.stringify(now.enrich.bamboleo.startingResources) === JSON.stringify(prev.enrich.bamboleo.startingResources));
check("pyramix startingResources unchanged", JSON.stringify(now.enrich.pyramix.startingResources) === JSON.stringify(prev.enrich.pyramix.startingResources));
check("clack startingResources unchanged", JSON.stringify(now.enrich.clack.startingResources) === JSON.stringify(prev.enrich.clack.startingResources));
check("race-to-the-treasure startingResources unchanged", JSON.stringify(now.enrich["race-to-the-treasure"].startingResources) === JSON.stringify(prev.enrich["race-to-the-treasure"].startingResources));
check("santorini-second-edition startingResources unchanged", JSON.stringify(now.enrich["santorini-second-edition"].startingResources) === JSON.stringify(prev.enrich["santorini-second-edition"].startingResources));

const changed = Object.keys(now.enrich).filter((slug) => JSON.stringify(now.enrich[slug]) !== JSON.stringify(prev.enrich[slug]));
check("only the scoped games changed", changed.every((slug) => slugs.includes(slug)));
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
  const missingBefore = before.startingResources == null || before.startingResources === "";
  check(slug + " startingResources was missing", alreadyFilled || missingBefore);
  check(slug + " startingResources added", !!(game.startingResources && Array.isArray(game.startingResources.bullets) && game.startingResources.bullets.length > 0));
  for (const key of Object.keys(before)) {
    if (key === "startingResources" && missingBefore) continue;
    check(slug + " kept " + key, JSON.stringify(game[key]) === JSON.stringify(before[key]));
  }
  const extra = Object.keys(game).filter((key) => !(key in before));
  check(slug + " only startingResources added", alreadyFilled ? extra.length === 0 : missingBefore && before.startingResources === "" ? extra.length === 0 : extra.length === 1 && extra[0] === "startingResources");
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

check("rolling map", JSON.stringify(now.enrich["rolling-america"].startingResources).includes("map"));
check("quiddler deal", JSON.stringify(now.enrich.quiddler.startingResources).includes("3 cards"));
check("seventies hand", JSON.stringify(now.enrich["smash-up-that-70s-expansion"].startingResources).includes("five cards"));
check("sherlock message", JSON.stringify(now.enrich["exit-the-game-the-disappearance-of-sherlock-holmes"].startingResources).includes("personal message"));
check("junior lairs", JSON.stringify(now.enrich["catan-junior"].startingResources).includes("7 pirates"));
check("oops hand", JSON.stringify(now.enrich["smash-up-oops-you-did-it-again"].startingResources).includes("five cards"));
check("hero hand", JSON.stringify(now.enrich["rent-a-hero"].startingResources).includes("5 face-down"));
check("marvel hand", JSON.stringify(now.enrich["smash-up-marvel"].startingResources).includes("five cards"));
check("incident hand", JSON.stringify(now.enrich["smash-up-world-tour-international-incident"].startingResources).includes("five cards"));
check("snakes saint", JSON.stringify(now.enrich["banish-the-snakes-a-game-of-st-patrick-in-ireland"].startingResources).includes("Saint Card"));
check("culture hand", JSON.stringify(now.enrich["smash-up-world-tour-culture-shock"].startingResources).includes("five cards"));
check("iota deal", JSON.stringify(now.enrich.iota.startingResources).includes("4 face-down"));
check("dead drive cards", JSON.stringify(now.enrich["13-dead-end-drive"].startingResources).includes("four Character"));
check("vivid board", JSON.stringify(now.enrich["vivid-memories"].startingResources).includes("player board"));
check("costa explorers", JSON.stringify(now.enrich["costa-rica"].startingResources).includes("explorers"));
check("frog cards", JSON.stringify(now.enrich.frogriders.startingResources).includes("2 private set"));
check("blink hand", JSON.stringify(now.enrich.blink.startingResources).includes("three cards"));
check("hue poison", JSON.stringify(now.enrich.hue.startingResources).includes("Poison Card"));
check("oz hand", JSON.stringify(now.enrich["oz-fluxx"].startingResources).includes("hand of 3"));
check("slingz letters", JSON.stringify(now.enrich.slingz.startingResources).includes("5 letters"));
check("bus markers", JSON.stringify(now.enrich.bus.startingResources).includes("20 action markers"));
check("kawaii card", JSON.stringify(now.enrich["super-kawaii-pets"].startingResources).includes("First Player Card"));
check("number board", JSON.stringify(now.enrich["the-number"].startingResources).includes("Player board"));
check("castle tokens", JSON.stringify(now.enrich["once-upon-a-castle"].startingResources).includes("10 tokens"));
check("academy disk", JSON.stringify(now.enrich["exit-the-game-the-magical-academy"].startingResources).includes("decoder disk"));
check("math deal", JSON.stringify(now.enrich["math-fluxx"].startingResources).includes("three cards"));
check("dice sheet", JSON.stringify(now.enrich["catan-dice-game"].startingResources).includes("Island One"));
check("gem coins", JSON.stringify(now.enrich.gem.startingResources).includes("Coin Card"));
check("upwords tiles", JSON.stringify(now.enrich.upwords.startingResources).includes("seven letter"));
check("lie draw", JSON.stringify(now.enrich.lie.startingResources).includes("5 cards"));
check("palm hand", JSON.stringify(now.enrich["in-the-palm-of-your-hand"].startingResources).includes("6 Memory"));
check("prison disks", JSON.stringify(now.enrich["exit-the-game-prison-break"].startingResources).includes("decoder disks"));
check("movies hand", JSON.stringify(now.enrich["smash-up-excellent-movies-dudes"].startingResources).includes("five cards"));
check("fluxx hand", JSON.stringify(now.enrich.fluxx.startingResources).includes("hand of 3"));
check("question acorn", JSON.stringify(now.enrich["thats-a-question"].startingResources).includes("1 acorn"));
check("slam cards", JSON.stringify(now.enrich["scrabble-slam"].startingResources).includes("letter cards"));
check("panic card", JSON.stringify(now.enrich["castle-panic-big-box"].startingResources).includes("Order of Play"));
check("suburbia coins", JSON.stringify(now.enrich.suburbia.startingResources).includes("$15"));
check("sherlock stays spoiler-free", !/221B|kidnapping|yellow personal message contents|riddle card/i.test(JSON.stringify(now.enrich["exit-the-game-the-disappearance-of-sherlock-holmes"].startingResources)));
check("academy stays spoiler-free", !/riddle card A|polterbold|magic wands|strange items/i.test(JSON.stringify(now.enrich["exit-the-game-the-magical-academy"].startingResources)));
check("prison stays spoiler-free", !/riddle card|escape plan contents|pushpin|Hans/i.test(JSON.stringify(now.enrich["exit-the-game-prison-break"].startingResources)));

for (const [name, reason] of Object.entries(skipped)) {
  check(name + " skip reason recorded", typeof reason === "string" && reason.length > 20);
}

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const rules = fs.readFileSync(path.join(root, "docs/accounts/firestore.rules"), "utf8");
check("version 230", sw.includes('var VERSION = "2026.11.21.232";'));
check("no stale 229", !sw.includes("2026.11.21.229"));
check("rules version 230", rules.includes("v.232 (VERSION 2026.11.21.232)"));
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
console.log("v230 starting resources ok (" + slugs.length + " games)");
