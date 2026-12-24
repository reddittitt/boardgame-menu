/* Teaching scripts for the final 16 non-Lairs indexed games that already
   had a searchable rulebook index. Each new bullet has a Rulebook chip. The chip
   page is in that game's rulebook index, and the query appears once in the
   page text. Existing common-mistake lines are left as they were.
   New lines are also checked against the entire rulebook index so that no
   run of more than 8 words is copied, with and without hyphen splits.
   node tests/check-teach-batch-group-21.mjs */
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
  "catan-dice-game",
  "clack",
  "fluxx",
  "thats-a-question",
  "moonrakers-titan-edition",
  "yahtzee",
  "tag-team-arthurs-legacy",
  "scrabble-slam",
  "fractured-sky",
  "santorini-second-edition",
  "suburbia",
  "brian-boru-high-king-of-ireland",
  "galaxy-trucker",
  "garden-guests",
  "horrified-american-monsters",
  "hummingbirds"
];

const groupGames = new Set([
  "catan-dice-game",
  "clack",
  "fluxx",
  "thats-a-question",
  "yahtzee",
  "scrabble-slam",
  "santorini-second-edition",
  "suburbia",
  "brian-boru-high-king-of-ireland",
  "galaxy-trucker",
  "garden-guests",
  "horrified-american-monsters",
  "hummingbirds"
]);

const keptMistakes = {
  "catan-dice-game": { count: 5, phrase: "which counts as minus 2 points" },
  "fluxx": { count: 5, phrase: "You can only discard if compelled to by a Hand Limit or similar compulsion." },
  "thats-a-question": { count: 5, phrase: "You cannot play both kickers on the same guess." },
  "moonrakers-titan-edition": { count: 7, phrase: "Prestige is a race to 10." }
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

check("16 group games", slugs.length === 16);
let chips = 0;
for (const slug of slugs) {
  const game = games.enrich[slug];
  check(slug + " exists", !!game);
  if (!game) continue;
  if (groupGames.has(slug)) {
    check(slug + " stays a group game", game.group === true && game.mine !== true);
  } else {
    check(slug + " stays searchable and not lairs", game.rulebookSearchable === true && slug !== "lairs");
  }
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
  if (slug === "yahtzee") {
    check("yahtzee kept its existing mistake object", !!(mistakes && mistakes.bullets && JSON.stringify(mistakes).includes("scored ZERO in your YAHTZEE box")));
  } else if (slug === "garden-guests") {
    check("garden guests kept its existing mistake object", !!(mistakes && mistakes.bullets && JSON.stringify(mistakes).includes("not allowed to consult")));
  } else if (kept) {
    check(slug + " kept its " + kept.count + " mistake lines", Array.isArray(mistakes) && mistakes.length === kept.count && JSON.stringify(mistakes).includes(kept.phrase));
  } else {
    check(slug + " has 2 to 4 new mistakes", Array.isArray(mistakes) && mistakes.length >= 2 && mistakes.length <= 4);
  }
  const gloss = game.rulesGlossary;
  if (slug === "moonrakers-titan-edition") {
    check("moonrakers kept its existing glossary", Array.isArray(gloss) && gloss.length === 3 && gloss[0].term === "Prestige" && gloss[2].term === "Action deck");
  } else {
    check(slug + " glossary is 3 to 6 terms", Array.isArray(gloss) && gloss.length >= 3 && gloss.length <= 6);
  }
  const sourced = bullets.flatMap(linesOf);
  if (!kept && slug !== "yahtzee" && slug !== "garden-guests" && Array.isArray(mistakes)) sourced.push(...mistakes);
  if (slug !== "moonrakers-titan-edition" && Array.isArray(gloss)) {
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
check("catan dice says points", JSON.stringify(games.enrich["catan-dice-game"].teachingScript).includes("point"));
check("yahtzee says points", JSON.stringify(games.enrich.yahtzee.teachingScript).includes("point"));
check("brian boru says points", JSON.stringify(games.enrich["brian-boru-high-king-of-ireland"].teachingScript).includes("point"));
check("galaxy trucker says cosmic credits", JSON.stringify(games.enrich["galaxy-trucker"].teachingScript).includes("cosmic credits"));
check("horrified stays cooperative", JSON.stringify(games.enrich["horrified-american-monsters"].teachingScript).toLowerCase().includes("together"));
check("garden guests stays silent", JSON.stringify(games.enrich["garden-guests"].teachingScript).toLowerCase().includes("strategy"));
check("moonrakers kept its mistakes", Array.isArray(games.enrich["moonrakers-titan-edition"].commonMistakes) && games.enrich["moonrakers-titan-edition"].commonMistakes.length === 7);
check("moonrakers kept its glossary", Array.isArray(games.enrich["moonrakers-titan-edition"].rulesGlossary) && games.enrich["moonrakers-titan-edition"].rulesGlossary.length === 3);
check("yahtzee kept its mistakes", !!(games.enrich.yahtzee.commonMistakes && games.enrich.yahtzee.commonMistakes.bullets));
check("garden guests kept its mistakes", !!(games.enrich["garden-guests"].commonMistakes && games.enrich["garden-guests"].commonMistakes.bullets));
check("lairs was not filled", !games.enrich.lairs.teachingScript);
check("colony wars now has a teaching script", !!games.enrich["star-realms-colony-wars"].teachingScript);
check("crokinole now has a teaching script", !!games.enrich.crokinole.teachingScript);
check("dixit journey teaching script is filled from the expansion sheet", !!games.enrich["dixit-journey"].teachingScript);

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
check("version 148", sw.includes('var VERSION = "2026.11.21.182";'));
check("no stale 148", !sw.includes("2026.11.21.148"));
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
check("origin guard", fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt);

if (failures.length) {
  console.error(failures.length + " failed\n" + failures.join("\n"));
  process.exit(1);
}
console.log("teach batch group 21 ok (" + slugs.length + " games, " + chips + " chips)");
