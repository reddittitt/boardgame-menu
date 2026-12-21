/* Teaching scripts for 25 more group-collection games that already had a
   searchable rulebook index. Each new bullet has a Rulebook chip. The chip
   page is in that game's rulebook index, and the query appears once in the
   page text. Existing common-mistake lines are left as they were.
   New lines are also checked against the entire rulebook index so that no
   run of more than 8 words is copied, with and without hyphen splits.
   node tests/check-teach-batch-group-19.mjs */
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
  "monza",
  "planet",
  "slide-quest",
  "smash-up-munchkin",
  "tiny-epic-western",
  "mycelia",
  "carcassonne-the-discovery",
  "catan-junior",
  "l-l-a-m-a",
  "the-chameleon",
  "trash-pandas",
  "vivid-memories",
  "age-of-war",
  "cloud-city",
  "exit-the-game-prison-break",
  "forbidden-sky",
  "labyrinth",
  "pentago",
  "pit",
  "slingz",
  "taco-cat-goat-cheese-pizza",
  "tapple",
  "the-fuzzies",
  "bamboleo",
  "boggle"
];

const keptMistakes = {
  "smash-up-munchkin": { count: 5, phrase: "Players may not draw from these decks unless instructed to do so" },
  "catan-junior": { count: 5, phrase: "only if one of your ships is adjacent to it" },
  "cloud-city": { count: 5, phrase: "You cannot build a walkway if it passes over an area" },
  "exit-the-game-prison-break": { count: 4, phrase: "Do not open the sheets yet, and do not look at the front sides of the cards." },
  "forbidden-sky": { count: 5, phrase: "If you already have 3 tiles, you may not perform the Scout action." },
  "labyrinth": { count: 4, phrase: "Note: You cannot return the extra path tile to the same place it just fell from." },
  "taco-cat-goat-cheese-pizza": { count: 3, phrase: "do not look at their cards and place them in a pile in front of them, face down." },
  "boggle": { count: 5, phrase: "No letter may be used more than once" }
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
  if (slug === "mycelia") {
    check(slug + " stays a catalog game", game.mine !== true);
  } else {
    check(slug + " stays a group game", game.group === true && game.mine !== true);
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
  if (slug === "pit") {
    check("pit kept its existing mistake object", !!(mistakes && mistakes.bullets && JSON.stringify(mistakes).includes("all of the cards on an individual trade must be of the same suit")));
  } else if (kept) {
    check(slug + " kept its " + kept.count + " mistake lines", Array.isArray(mistakes) && mistakes.length === kept.count && JSON.stringify(mistakes).includes(kept.phrase));
  } else {
    check(slug + " has 2 to 4 new mistakes", Array.isArray(mistakes) && mistakes.length >= 2 && mistakes.length <= 4);
  }
  const gloss = game.rulesGlossary;
  if (slug === "mycelia") {
    check("mycelia kept its existing glossary", Array.isArray(gloss) && gloss.length === 2 && gloss[0].term === "" && gloss[1].term === "");
  } else {
    check(slug + " glossary is 3 to 6 terms", Array.isArray(gloss) && gloss.length >= 3 && gloss.length <= 6);
  }
  const sourced = bullets.flatMap(linesOf);
  if (!kept && slug !== "pit" && Array.isArray(mistakes)) sourced.push(...mistakes);
  if (slug !== "mycelia" && Array.isArray(gloss)) {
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
check("planet says points", JSON.stringify(games.enrich.planet.teachingScript).includes("point"));
check("smash up says victory points", JSON.stringify(games.enrich["smash-up-munchkin"].teachingScript).includes("victory points"));
check("tiny epic says victory points", JSON.stringify(games.enrich["tiny-epic-western"].teachingScript).includes("victory points"));
check("carcassonne says points", JSON.stringify(games.enrich["carcassonne-the-discovery"].teachingScript).includes("point"));
check("llama says points", JSON.stringify(games.enrich["l-l-a-m-a"].teachingScript).includes("point"));
check("chameleon says points", JSON.stringify(games.enrich["the-chameleon"].teachingScript).includes("point"));
check("trash pandas says points", JSON.stringify(games.enrich["trash-pandas"].teachingScript).includes("point"));
check("vivid memories says points", JSON.stringify(games.enrich["vivid-memories"].teachingScript).includes("point"));
check("age of war says points", JSON.stringify(games.enrich["age-of-war"].teachingScript).includes("point"));
check("pit says points", JSON.stringify(games.enrich.pit.teachingScript).includes("point"));
check("slingz says points", JSON.stringify(games.enrich.slingz.teachingScript).includes("point"));
check("bamboleo says points", JSON.stringify(games.enrich.bamboleo.teachingScript).includes("point"));
check("boggle says points", JSON.stringify(games.enrich.boggle.teachingScript).includes("point"));
check("prison break stays spoiler free", !JSON.stringify(games.enrich["exit-the-game-prison-break"].teachingScript).includes("1 0 0"));
check("prison break stays cooperative", JSON.stringify(games.enrich["exit-the-game-prison-break"].teachingScript).toLowerCase().includes("together"));
check("slide quest stays cooperative", JSON.stringify(games.enrich["slide-quest"].teachingScript).toLowerCase().includes("together"));
check("forbidden sky stays cooperative", JSON.stringify(games.enrich["forbidden-sky"].teachingScript).toLowerCase().includes("together"));
check("catan junior kept its mistakes", Array.isArray(games.enrich["catan-junior"].commonMistakes) && games.enrich["catan-junior"].commonMistakes.length === 5);
check("prison break kept its mistakes", Array.isArray(games.enrich["exit-the-game-prison-break"].commonMistakes) && games.enrich["exit-the-game-prison-break"].commonMistakes.length === 4);
check("mycelia kept its glossary", Array.isArray(games.enrich.mycelia.rulesGlossary) && games.enrich.mycelia.rulesGlossary.length === 2);
check("clue tudor now has a teaching script", !!games.enrich["clue-treachery-at-tudor-mansion"].teachingScript);

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
check("version 146", sw.includes('var VERSION = "2026.11.21.151";'));
check("no stale 145", !sw.includes("2026.11.21.145"));
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
check("origin guard", fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt);

if (failures.length) {
  console.error(failures.length + " failed\n" + failures.join("\n"));
  process.exit(1);
}
console.log("teach batch group 19 ok (" + slugs.length + " games, " + chips + " chips)");
