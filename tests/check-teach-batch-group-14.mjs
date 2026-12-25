/* Teaching scripts for 25 more group-collection games that already had a
   searchable rulebook index. Each new bullet has a Rulebook chip. The chip
   page is in that game's rulebook index, and the query appears once in the
   page text. Existing common-mistake lines are left as they were.
   New lines are also checked against the entire rulebook index so that no
   run of more than 8 words is copied, with and without hyphen splits.
   node tests/check-teach-batch-group-14.mjs */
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
  "smash-up-cease-and-desist",
  "smash-up-oops-you-did-it-again",
  "smash-up-what-were-we-thinking",
  "twice-as-clever",
  "votes-for-women",
  "star-wars-the-deckbuilding-game",
  "1812-the-invasion-of-canada",
  "agricola-all-creatures-big-and-small",
  "encyclopedia",
  "forbidden-jungle",
  "harry-potter-hogwarts-battle",
  "hive",
  "lacuna",
  "smash-up-monster-smash",
  "stroganov",
  "tang-garden",
  "alibis",
  "arboretum",
  "banish-the-snakes-a-game-of-st-patrick-in-ireland",
  "cellulose-a-plant-cell-biology-game",
  "cloudage",
  "joraku",
  "orchard-9-card-solitaire-game",
  "pictures",
  "raptor"
];

const keptMistakes = {
  "smash-up-cease-and-desist": { count: 5, phrase: "Minion abilities do not happen when you move a card" },
  "twice-as-clever": { count: 5, phrase: "Players cannot opt to consider the value of only one die" },
  "votes-for-women": { count: 4, phrase: "If that prerequisite is not met, then the card may not be played as an Event." },
  "1812-the-invasion-of-canada": { count: 5, phrase: "Any army, including any of its units, may not be moved twice in a turn." },
  "agricola-all-creatures-big-and-small": { count: 5, phrase: "Each action can only be used once per round." },
  "forbidden-jungle": { count: 4, phrase: "You may move your pawn to an adjacent tile for 1 action" },
  "tang-garden": { count: 5, phrase: "you cannot place garden tiles on spaces outside the cen" },
  "banish-the-snakes-a-game-of-st-patrick-in-ireland": { count: 5, phrase: "Actions may only be taken in Areas where your Saint token is located." },
  "cellulose-a-plant-cell-biology-game": { count: 5, phrase: "On your turn, you must place 1 of your Action Markers to take an action." },
  "cloudage": { count: 5, phrase: "You can upgrade your airship in 3 different areas" }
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

function linesOf(bullet) {
  const out = [bullet];
  for (const sub of bullet.bullets || []) out.push(...linesOf(sub));
  return out;
}

check("25 group games", slugs.length === 25);
let chips = 0;
for (const slug of slugs) {
  const game = games.enrich[slug];
  check(slug + " exists", !!game);
  if (!game) continue;
  if (slug === "star-wars-the-deckbuilding-game") {
    check(slug + " stays searchable", game.rulebookSearchable === true);
  } else {
    check(slug + " stays a group game", game.group === true && game.mine !== true);
    check(slug + " stays searchable", game.rulebookSearchable === true);
  }
  const script = game.teachingScript;
  const keys = script && typeof script === "object" ? Object.keys(script) : [];
  const section = !!(script && Array.isArray(script.bullets) && keys.every((key) => key === "bullets" || key === "lead" || key === "text"));
  check(slug + " is not a count map", section);
  const bullets = section ? script.bullets : [];
  check(slug + " has 5 to 9 bullets", bullets.length >= 5 && bullets.length <= 9);
  if (!section) continue;
  const miss = bullets.filter((bullet) => bullet.lead === "New players miss");
  const subs = miss.length === 1 && Array.isArray(miss[0].bullets) ? miss[0].bullets : null;
  check(slug + " has one New players miss with 2 to 4 sub-bullets", !!(subs && subs.length >= 2 && subs.length <= 4 && bullets[bullets.length - 1] === miss[0]));
  const kept = keptMistakes[slug];
  const mistakes = game.commonMistakes;
  if (kept) {
    check(slug + " kept its " + kept.count + " mistake lines", Array.isArray(mistakes) && mistakes.length === kept.count && JSON.stringify(mistakes).includes(kept.phrase));
  } else {
    check(slug + " has 2 to 4 new mistakes", Array.isArray(mistakes) && mistakes.length >= 2 && mistakes.length <= 4);
  }
  const gloss = game.rulesGlossary;
  check(slug + " glossary is 3 to 6 terms", Array.isArray(gloss) && gloss.length >= 3 && gloss.length <= 6);
  const sourced = bullets.flatMap(linesOf);
  if (!kept && Array.isArray(mistakes)) sourced.push(...mistakes);
  if (Array.isArray(gloss)) {
    for (const entry of gloss) {
      check(slug + " term " + (entry && entry.term), !!(entry && entry.term && Array.isArray(entry.desc) && entry.desc.length >= 1 && entry.desc.length <= 3));
      if (entry && Array.isArray(entry.desc)) sourced.push(...entry.desc);
    }
  }
  const blob = JSON.stringify(sourced);
  check(slug + " names no owner", !/\b(Cody|Zeek|Tim|John|Ryan|Andrew)\b/.test(blob));
  check(slug + " leaves the how-to-play video alone", game.howToPlayVideo == null || typeof game.howToPlayVideo.url === "string");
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
check("alibis stays cooperative", JSON.stringify(games.enrich.alibis.teachingScript).toLowerCase().includes("cooperative"));
check("forbidden jungle stays cooperative", JSON.stringify(games.enrich["forbidden-jungle"].teachingScript).toLowerCase().includes("adventurer"));
check("hogwarts stays cooperative", JSON.stringify(games.enrich["harry-potter-hogwarts-battle"].teachingScript).toLowerCase().includes("cooperatively"));
check("orchard stays a harvest game", JSON.stringify(games.enrich["orchard-9-card-solitaire-game"].teachingScript).toLowerCase().includes("harvest"));
check("hive surrounds the queen", JSON.stringify(games.enrich.hive.teachingScript).toLowerCase().includes("queen"));
check("twice as clever says points", JSON.stringify(games.enrich["twice-as-clever"].teachingScript).includes("point"));
check("agricola says points", JSON.stringify(games.enrich["agricola-all-creatures-big-and-small"].teachingScript).includes("point"));
check("dark moon now has a teaching script", !!games.enrich["dark-moon"].teachingScript);
check("fun facts now has a teaching script", !!games.enrich["fun-facts"].teachingScript);
check("exit sherlock now has a teaching script", !!games.enrich["exit-the-game-the-disappearance-of-sherlock-holmes"].teachingScript);
check("cease and desist kept its glossary empty before this batch and now has terms", Array.isArray(games.enrich["smash-up-cease-and-desist"].rulesGlossary));
check("twice as clever kept its mistakes", Array.isArray(games.enrich["twice-as-clever"].commonMistakes) && games.enrich["twice-as-clever"].commonMistakes.length === 5);

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
check("version 141", sw.includes('var VERSION = "2026.11.21.187";'));
check("no stale 140", !sw.includes("2026.11.21.140"));
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
check("origin guard", fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt);

if (failures.length) {
  console.error(failures.length + " failed\n" + failures.join("\n"));
  process.exit(1);
}
console.log("teach batch group 14 ok (" + slugs.length + " games, " + chips + " chips)");
