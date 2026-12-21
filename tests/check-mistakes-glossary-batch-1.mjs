/* Common mistakes and glossaries for the first 25 of 68 searchable
   non-Lairs games that already had a teaching script. Existing
   teachingScript, commonMistakes, and rulesGlossary entries are left as
   they were. New lines are checked against the entire rulebook index so
   that no run of more than 8 words is copied, with and without hyphen
   splits. Curly apostrophes are normalized before that comparison.
   node tests/check-mistakes-glossary-batch-1.mjs */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];
function check(name, ok) {
  if (!ok) failures.push(name);
  console.log((ok ? "ok " : "FAIL ") + name);
}

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const open = html.indexOf(">", html.indexOf('<script id="games-json"')) + 1;
const games = JSON.parse(html.slice(open, html.indexOf("</script>", open)));

const slugs = [
  "camel-up-the-card-game",
  "winnie-the-pooh-serious-detective",
  "duck-and-cover",
  "10-days-in-the-usa",
  "5-minute-mystery",
  "agricola",
  "archaeology-the-new-expedition",
  "bang-the-dice-game",
  "battle-line",
  "bohnanza",
  "calavera",
  "capital-lux",
  "carcassonne",
  "cartagena",
  "cascadia",
  "codenames-pictures",
  "colosseum",
  "dixit-odyssey",
  "dominion",
  "dragonrealm",
  "exploding-kittens",
  "flick-em-up",
  "frogriders",
  "ghost-blitz",
  "icecool"
];

const keptMistakes = {
  "camel-up-the-card-game": { object: true, count: 6, phrase: "Camels sharing a space always form one stack, except on the start card." },
  "winnie-the-pooh-serious-detective": { object: true, count: 4, phrase: "Do not shuffle the case deck, and do not look through it." },
  "duck-and-cover": { object: true, count: 4, phrase: "If that number is already covered, you cannot move it. Say quack." },
  "bang-the-dice-game": { count: 4, phrase: "Any Dynamite rolled cannot be re-rolled." },
  "bohnanza": { count: 5, phrase: "You cannot change the order of the cards in your hand at any point during the game." },
  "calavera": { count: 5, phrase: "After the third roll at the latest, you must stop." },
  "cartagena": { count: 3, phrase: "The Basic-Game reproduces only the first part of the jailbreak: the escape from the fortress to the sloop." },
  "codenames-pictures": { count: 5, phrase: "Don't let the field operatives see the key." },
  "colosseum": { count: 5, phrase: "The opening bid for a market must be 8 coins or more." },
  "dixit-odyssey": { count: 4, phrase: "Players are not allowed to vote for their own card." },
  "exploding-kittens": { count: 3, phrase: "You must show this card immediately." },
  "flick-em-up": { count: 3, phrase: "A flick uses a finger and leaves the thumb out of the motion." },
  "ghost-blitz": { count: 3, phrase: "Each of you may always grab only one item." }
};

const keptScripts = {
  "camel-up-the-card-game": 9,
  "winnie-the-pooh-serious-detective": 5,
  "duck-and-cover": 7,
  "10-days-in-the-usa": 9,
  "5-minute-mystery": 9,
  "archaeology-the-new-expedition": 9,
  "bang-the-dice-game": 5,
  "battle-line": 8,
  "bohnanza": 9,
  "calavera": 8,
  "capital-lux": 9,
  "carcassonne": 5,
  "cartagena": 7,
  "codenames-pictures": 5,
  "colosseum": 9,
  "dixit-odyssey": 9,
  "dragonrealm": 9,
  "exploding-kittens": 5,
  "flick-em-up": 8,
  "frogriders": 9,
  "ghost-blitz": 8,
  "icecool": 5
};

function pageText(slug, pageNum) {
  const indexPath = path.join(root, "rulebooks/index", slug + ".json");
  if (!fs.existsSync(indexPath)) return null;
  const data = JSON.parse(fs.readFileSync(indexPath, "utf8"));
  const page = (data.pages || []).find((row) => row.page === pageNum);
  if (!page) return null;
  return (page.lines || []).join(" ").replace(/\u0007/g, "").replace(/\s+/g, " ").trim();
}

function occurrences(text, query) {
  let n = 0;
  let i = 0;
  while (i <= text.length) {
    const at = text.indexOf(query, i);
    if (at < 0) break;
    n += 1;
    i = at + query.length;
  }
  return n;
}

function words(value) {
  return String(value || "").toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[^a-z0-9']+/g, " ").trim().split(/\s+/).filter(Boolean);
}

function copiedSentence(text, query) {
  const tw = words(text);
  const qw = words(query);
  if (qw.length < 8) return false;
  const gram = new Set();
  for (let i = 0; i + 8 <= qw.length; i++) gram.add(qw.slice(i, i + 8).join(" "));
  for (let i = 0; i + 8 <= tw.length; i++) {
    if (gram.has(tw.slice(i, i + 8).join(" "))) return true;
  }
  return false;
}

function indexWords(slug, hyphenSplit) {
  const data = JSON.parse(fs.readFileSync(path.join(root, "rulebooks/index", slug + ".json"), "utf8"));
  let text = (data.pages || []).map((page) => (page.lines || []).join(" ")).join(" ");
  text = text.replace(/\u0007/g, " ");
  if (hyphenSplit) text = text.replace(/-/g, " ");
  return words(text);
}

function copiedFromIndex(text, blobWords) {
  const tw = words(text);
  if (tw.length < 9) return false;
  const gram = new Set();
  for (let i = 0; i + 9 <= blobWords.length; i++) gram.add(blobWords.slice(i, i + 9).join(" "));
  for (let i = 0; i + 9 <= tw.length; i++) {
    if (gram.has(tw.slice(i, i + 9).join(" "))) return true;
  }
  return false;
}

function mistakeLines(mistakes) {
  if (Array.isArray(mistakes)) return mistakes;
  if (mistakes && Array.isArray(mistakes.bullets)) return mistakes.bullets;
  return [];
}

check("25 searchable games", slugs.length === 25);
let chips = 0;
let teaching = 0;
for (const slug of Object.keys(games.enrich)) {
  if (games.enrich[slug] && games.enrich[slug].teachingScript) teaching += 1;
}
check("teachingScript count stays 559", teaching === 559);

for (const slug of slugs) {
  const game = games.enrich[slug];
  check(slug + " exists", !!game);
  if (!game) continue;
  check(slug + " stays searchable", game.rulebookSearchable === true);
  check(slug + " is not lairs", slug !== "lairs");
  check(slug + " kept a teaching script", !!game.teachingScript);
  if (keptScripts[slug]) {
    const bullets = game.teachingScript && game.teachingScript.bullets;
    check(slug + " kept its teaching bullets", Array.isArray(bullets) && bullets.length === keptScripts[slug]);
  }
  const kept = keptMistakes[slug];
  const mistakes = game.commonMistakes;
  if (kept) {
    if (kept.object) {
      check(slug + " kept its existing mistake object", !!(mistakes && mistakes.bullets && mistakes.bullets.length === kept.count && JSON.stringify(mistakes).includes(kept.phrase)));
    } else {
      check(slug + " kept its " + kept.count + " mistake lines", Array.isArray(mistakes) && mistakes.length === kept.count && JSON.stringify(mistakes).includes(kept.phrase));
    }
  } else {
    check(slug + " has 2 to 4 new mistakes", Array.isArray(mistakes) && mistakes.length >= 2 && mistakes.length <= 4);
  }
  const gloss = game.rulesGlossary;
  check(slug + " glossary is 3 to 6 terms", Array.isArray(gloss) && gloss.length >= 3 && gloss.length <= 6);
  const sourced = [];
  if (!kept) sourced.push(...mistakeLines(mistakes));
  if (Array.isArray(gloss)) {
    for (const entry of gloss) {
      check(slug + " term " + (entry && entry.term), !!(entry && entry.term && Array.isArray(entry.desc) && entry.desc.length >= 1 && entry.desc.length <= 3));
      if (entry && Array.isArray(entry.desc)) sourced.push(...entry.desc);
    }
  }
  const blob = JSON.stringify(sourced);
  check(slug + " names no owner", !/\b(Cody|Zeek|Tim|John|Ryan|Andrew)\b/.test(blob));
  const plain = indexWords(slug, false);
  const split = indexWords(slug, true);
  for (const bullet of sourced) {
    chips += 1;
    const label = slug + " / " + (bullet.lead || String(bullet.text || "").slice(0, 24));
    const source = bullet.source || {};
    const shaped = typeof bullet.text === "string" && bullet.text.length > 0 &&
      Number.isInteger(source.page) && source.page > 0 &&
      typeof source.query === "string" && source.query.length > 0;
    check(label + " shape", shaped);
    if (!shaped) continue;
    const text = pageText(slug, source.page);
    check(label + " page " + source.page + " is in the index", text != null);
    if (text == null) continue;
    check(label + " query once", occurrences(text, source.query) === 1);
    check(label + " paraphrases", bullet.text !== source.query && !copiedSentence(bullet.text, source.query));
    check(label + " full index paraphrase", !copiedFromIndex(bullet.text, plain) && !copiedFromIndex(bullet.text, split));
  }
}

check("new lines have chips", chips > 0);
check("10 days says points nowhere required, journey is sourced", JSON.stringify(games.enrich["10-days-in-the-usa"].rulesGlossary).includes("Journey"));
check("agricola says points", JSON.stringify(games.enrich.agricola.rulesGlossary).includes("points") || JSON.stringify(games.enrich.agricola.commonMistakes).includes("points"));
check("carcassonne says points", JSON.stringify(games.enrich.carcassonne.rulesGlossary).includes("point"));
check("cascadia says points", JSON.stringify(games.enrich.cascadia.rulesGlossary).includes("point"));
check("dixit odyssey says points", JSON.stringify(games.enrich["dixit-odyssey"].rulesGlossary).toLowerCase().includes("score"));
check("icecool says points", JSON.stringify(games.enrich.icecool.rulesGlossary).includes("points"));
check("camel kept its mistakes", !!(games.enrich["camel-up-the-card-game"].commonMistakes && games.enrich["camel-up-the-card-game"].commonMistakes.bullets && games.enrich["camel-up-the-card-game"].commonMistakes.bullets.length === 6));
check("winnie kept its mistakes", !!(games.enrich["winnie-the-pooh-serious-detective"].commonMistakes && games.enrich["winnie-the-pooh-serious-detective"].commonMistakes.bullets.length === 4));
check("duck kept its mistakes", !!(games.enrich["duck-and-cover"].commonMistakes && games.enrich["duck-and-cover"].commonMistakes.bullets.length === 4));
check("bohnanza kept its mistakes", Array.isArray(games.enrich.bohnanza.commonMistakes) && games.enrich.bohnanza.commonMistakes.length === 5);
check("lairs was not given a teaching script", !games.enrich.lairs.teachingScript);
check("lairs glossary stays empty", !games.enrich.lairs.rulesGlossary);
check("icecool2 was not filled", !games.enrich.icecool2.rulesGlossary);

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
check("version 149", sw.includes('var VERSION = "2026.11.21.149";'));
check("no stale 148", !sw.includes("2026.11.21.148"));
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
check("origin guard", fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt);
check("account nav hidden", html.includes("window.BGQ_HIDE_ACCOUNT_NAV = true"));
check("bag remote locked", html.includes('unlock.owner === "reddittitt" && unlock.repo === "bgquick-storage"'));

if (failures.length) {
  console.error(failures.length + " failed\n" + failures.join("\n"));
  process.exit(1);
}
console.log("mistakes glossary batch 1 ok (" + slugs.length + " games, " + chips + " chips)");
