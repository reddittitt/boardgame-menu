/* Teaching scripts for 25 more group-collection games that already had a
   searchable rulebook index. Each new bullet has a Rulebook chip. The chip
   page is in that game's rulebook index, and the query appears once in the
   page text. Existing common-mistake lines are left as they were.
   node tests/check-teach-batch-group-11.mjs */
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
  "orl-ans",
  "race-for-the-galaxy",
  "five-tribes-the-djinns-of-naqala",
  "raiders-of-the-north-sea",
  "roll-for-the-galaxy",
  "thats-pretty-clever",
  "dixit-odyssey",
  "raiders-of-scythia",
  "small-world",
  "dixit",
  "ready-set-bet",
  "carpe-diem",
  "mysterium",
  "stockpile",
  "quadropolis",
  "shadows-over-camelot",
  "jamaica",
  "carcassonne-hunters-and-gatherers",
  "colosseum",
  "silver-and-gold",
  "oh-my-goods",
  "the-pillars-of-the-earth",
  "the-loop",
  "diamant",
  "the-lost-expedition"
];

const keptMistakes = {
  "orl-ans": { count: 5, phrase: "You may not draw more tiles than you can fit" },
  "race-for-the-galaxy": { count: 5, phrase: "Set aside the 10 VP chips" },
  "five-tribes-the-djinns-of-naqala": { count: 5, phrase: "cannot bid for, nor place their Turn Ma" },
  "raiders-of-the-north-sea": { count: 5, phrase: "cannot pick up the same Worker they just placed" },
  "roll-for-the-galaxy": { count: 5, phrase: "taken only during Setup" },
  "thats-pretty-clever": { count: 5, phrase: "cannot opt to consider the value of only one die" },
  "dixit-odyssey": { count: 4, phrase: "the storyteller scores no if everyo" },
  "raiders-of-scythia": { count: 5, phrase: "only considered available if there isn" },
  "small-world": { count: 5, phrase: "Seas and Lakes cannot usually be conquered" },
  "dixit": { count: 4, phrase: "cannot vote for their own card" },
  "ready-set-bet": { count: 5, phrase: "may not place a Bet Token on a Bet Spot" },
  "carpe-diem": { count: 5, phrase: "cannot meet the requirements for either forum card" },
  "mysterium": { count: 3, phrase: "cannot be assigned to more than one psychic" },
  "stockpile": { count: 5, phrase: "cannot underbid or match another player's bid" },
  "quadropolis": { count: 5, phrase: "do not turn the Buildings marked with a 4" },
  "shadows-over-camelot": { count: 5, phrase: "never reveal or discuss the explicit values" },
  "jamaica": { count: 4, phrase: "they never have to" },
  "carcassonne-hunters-and-gatherers": { count: 5, phrase: "you may place 1 of your meeples" },
  "colosseum": { count: 5, phrase: "Participating in an auction is never mandatory" },
  "silver-and-gold": { count: 5, phrase: "crossed off by the player exactly once" },
  "oh-my-goods": { count: 4, phrase: "you return the building card" }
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
  return String(value || "").toLowerCase().replace(/[^a-z0-9']+/g, " ").trim().split(/\s+/).filter(Boolean);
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
  if (kept) {
    check(slug + " kept its " + kept.count + " mistake lines", Array.isArray(mistakes) && mistakes.length === kept.count && JSON.stringify(mistakes).includes(kept.phrase));
  } else {
    check(slug + " has 2 to 4 new mistakes", Array.isArray(mistakes) && mistakes.length >= 2 && mistakes.length <= 4);
  }
  const newGlossary = new Set([
    "carcassonne-hunters-and-gatherers",
    "stockpile",
    "oh-my-goods",
    "the-loop",
    "the-lost-expedition",
    "the-pillars-of-the-earth",
    "diamant"
  ]);
  const gloss = game.rulesGlossary;
  if (newGlossary.has(slug)) {
    check(slug + " glossary is 3 to 6 terms", Array.isArray(gloss) && gloss.length >= 3 && gloss.length <= 6);
  }
  const sourced = bullets.flatMap(linesOf);
  if (!kept && Array.isArray(mistakes)) sourced.push(...mistakes);
  if (newGlossary.has(slug) && Array.isArray(gloss)) {
    for (const entry of gloss) {
      check(slug + " term " + (entry && entry.term), !!(entry && entry.term && Array.isArray(entry.desc) && entry.desc.length >= 1 && entry.desc.length <= 3));
      if (entry && Array.isArray(entry.desc)) sourced.push(...entry.desc);
    }
  }
  const blob = JSON.stringify(sourced);
  check(slug + " names no owner", !/\b(Cody|Zeek|Tim|John|Ryan|Andrew)\b/.test(blob));
  check(slug + " leaves the how-to-play video alone", game.howToPlayVideo == null || typeof game.howToPlayVideo.url === "string");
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
  }
}

check("new lines have chips", chips > 0);
check("diamant has five rounds", JSON.stringify(games.enrich.diamant.teachingScript).includes("5"));
check("lost expedition stays cooperative", JSON.stringify(games.enrich["the-lost-expedition"].teachingScript).toLowerCase().includes("cooperat"));
check("hunters is not base carcassonne cities", !JSON.stringify(games.enrich["carcassonne-hunters-and-gatherers"].teachingScript).toLowerCase().includes("cloister"));
check("scythia teach skips the solo chieftain", !JSON.stringify(games.enrich["raiders-of-scythia"].teachingScript).includes("AI Crew"));
check("pillars says points", JSON.stringify(games.enrich["the-pillars-of-the-earth"].teachingScript).includes("point"));

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
check("version 129", sw.includes('var VERSION = "2026.11.21.154";'));
check("no stale 128", !sw.includes("2026.11.21.128"));
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
check("origin guard", fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt);

if (failures.length) {
  console.error(failures.length + " failed\n" + failures.join("\n"));
  process.exit(1);
}
console.log("teach batch group 11 ok (" + slugs.length + " games, " + chips + " chips)");
