/* Teaching scripts for 25 more group-collection games that already had a
   searchable rulebook index. Each new bullet has a Rulebook chip. The chip
   page is in that game's rulebook index, and the query appears once in the
   page text. Existing common-mistake lines are left as they were.
   New lines are also checked against the entire rulebook index so that no
   run of more than 8 words is copied, with and without hyphen splits.
   node tests/check-teach-batch-group-20.mjs */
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
  "clue-treachery-at-tudor-mansion",
  "flip-city",
  "math-fluxx",
  "mississippi-queen",
  "oz-fluxx",
  "rat-a-tat-cat",
  "rent-a-hero",
  "rolling-america",
  "scattergories",
  "scrabble",
  "sorry-sliders",
  "star-fluxx",
  "taboo",
  "costa-rica",
  "quiddler",
  "race-to-the-treasure",
  "stratego",
  "13-dead-end-drive",
  "iota",
  "on-the-dot",
  "blink",
  "bugs-in-the-kitchen",
  "the-number",
  "rack-o",
  "upwords"
];

const keptMistakes = {
  "math-fluxx": { count: 3, phrase: "You cannot simply discard unwanted cards; you can only discard if compelled to by a Hand Limit." },
  "rolling-america": { count: 4, phrase: "You may only use Color Change, Guard and/or Dupe on the active dice." },
  "scattergories": { count: 5, phrase: "When time runs out, all players must stop writing." },
  "scrabble": { count: 5, phrase: "When using a blank you must announce what letter it is." },
  "sorry-sliders": { count: 3, phrase: "Never cross the foul line while sliding your roller pawns." },
  "costa-rica": { count: 4, phrase: "If you do not have an explorer in the group, you cannot move it." },
  "quiddler": { count: 5, phrase: "You can only take the top card." },
  "13-dead-end-drive": { count: 5, phrase: "Each pawn must always move the full count of a die roll." },
  "iota": { count: 3, phrase: "You do not have to name a Wild card when you play it." },
  "blink": { count: 3, phrase: "A player may not play more than one card at a time." },
  "the-number": { count: 4, phrase: "All players must always be able to see the front of your Player board." },
  "upwords": { count: 5, phrase: "You cannot play more than one letter on the same stack during one turn." }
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
  check(slug + " stays a group game", game.group === true && game.mine !== true);
  check(slug + " stays searchable", game.rulebookSearchable === true);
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
  if (slug === "bugs-in-the-kitchen") {
    check("bugs kept its existing mistake object", !!(mistakes && mistakes.bullets && JSON.stringify(mistakes).includes("They should not be left at an angle.")));
  } else if (kept) {
    check(slug + " kept its " + kept.count + " mistake lines", Array.isArray(mistakes) && mistakes.length === kept.count && JSON.stringify(mistakes).includes(kept.phrase));
  } else {
    check(slug + " has 2 to 4 new mistakes", Array.isArray(mistakes) && mistakes.length >= 2 && mistakes.length <= 4);
  }
  const gloss = game.rulesGlossary;
  check(slug + " glossary is 3 to 6 terms", Array.isArray(gloss) && gloss.length >= 3 && gloss.length <= 6);
  const sourced = bullets.flatMap(linesOf);
  if (!kept && slug !== "bugs-in-the-kitchen" && Array.isArray(mistakes)) sourced.push(...mistakes);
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
check("flip city says points", JSON.stringify(games.enrich["flip-city"].teachingScript).includes("point"));
check("rat a tat says points", JSON.stringify(games.enrich["rat-a-tat-cat"].teachingScript).includes("point"));
check("scattergories says points", JSON.stringify(games.enrich.scattergories.teachingScript).includes("point"));
check("scrabble says points", JSON.stringify(games.enrich.scrabble.teachingScript).includes("point"));
check("sorry sliders says points", JSON.stringify(games.enrich["sorry-sliders"].teachingScript).includes("point"));
check("taboo says points", JSON.stringify(games.enrich.taboo.teachingScript).includes("point"));
check("costa rica says points", JSON.stringify(games.enrich["costa-rica"].teachingScript).includes("point"));
check("quiddler says points", JSON.stringify(games.enrich.quiddler.teachingScript).includes("point"));
check("iota says points", JSON.stringify(games.enrich.iota.teachingScript).includes("point"));
check("the number says points", JSON.stringify(games.enrich["the-number"].teachingScript).includes("point"));
check("rack o says points", JSON.stringify(games.enrich["rack-o"].teachingScript).includes("point"));
check("upwords says points", JSON.stringify(games.enrich.upwords.teachingScript).includes("point"));
check("clue stays cooperative", JSON.stringify(games.enrich["clue-treachery-at-tudor-mansion"].teachingScript).toLowerCase().includes("group"));
check("clue stays spoiler free", !JSON.stringify(games.enrich["clue-treachery-at-tudor-mansion"].teachingScript).includes("SOLVED: WIRES"));
check("race to the treasure stays cooperative", JSON.stringify(games.enrich["race-to-the-treasure"].teachingScript).toLowerCase().includes("together"));
check("math fluxx kept its mistakes", Array.isArray(games.enrich["math-fluxx"].commonMistakes) && games.enrich["math-fluxx"].commonMistakes.length === 3);
check("upwords kept its mistakes", Array.isArray(games.enrich.upwords.commonMistakes) && games.enrich.upwords.commonMistakes.length === 5);
check("bugs kept its mistakes", !!(games.enrich["bugs-in-the-kitchen"].commonMistakes && games.enrich["bugs-in-the-kitchen"].commonMistakes.bullets));
check("catan dice now has a teaching script", !!games.enrich["catan-dice-game"].teachingScript);

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
check("version 148", sw.includes('var VERSION = "2026.11.21.155";'));
check("no stale 148", !sw.includes("2026.11.21.148"));
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
check("origin guard", fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt);

if (failures.length) {
  console.error(failures.length + " failed\n" + failures.join("\n"));
  process.exit(1);
}
console.log("teach batch group 20 ok (" + slugs.length + " games, " + chips + " chips)");
