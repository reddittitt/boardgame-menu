/* Common mistakes and glossaries for the second 25 of 68 searchable
   non-Lairs games that already had a teaching script. Existing
   teachingScript, commonMistakes, and rulesGlossary entries are left as
   they were. New lines are checked against the entire rulebook index so
   that no run of more than 8 words is copied, with and without hyphen
   splits. Curly apostrophes are normalized before that comparison.
   node tests/check-mistakes-glossary-batch-2.mjs */
import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";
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
const oldHtml = execFileSync("git", ["show", "96479e7e4479b24fb637856c0f3f28ba75a02d79:index.html"], {
  cwd: root,
  encoding: "utf8",
  maxBuffer: 32 * 1024 * 1024
});
const oldOpen = oldHtml.indexOf(">", oldHtml.indexOf('<script id="games-json"')) + 1;
const oldGames = JSON.parse(oldHtml.slice(oldOpen, oldHtml.indexOf("</script>", oldOpen)));

const glossaryOnly = [
  "vegetable-stock",
  "illusion",
  "ito",
  "jamaica",
  "jungle-speed",
  "junk-art",
  "karuba",
  "kites",
  "love-letter",
  "magic-maze",
  "medici",
  "meeple-circus",
  "micromacro-crime-city",
  "mists-over-carcassonne",
  "my-city",
  "my-little-scythe",
  "once-upon-a-castle",
  "quadropolis",
  "queendomino",
  "scotland-yard",
  "shadows-over-camelot"
];
const both = ["icecool2", "memoarrr", "pyramix", "rhino-hero"];
const slugs = [...glossaryOnly, ...both];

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
  const before = oldGames.enrich[slug];
  check(slug + " exists", !!game && !!before);
  if (!game || !before) continue;
  check(slug + " has a searchable index", fs.existsSync(path.join(root, "rulebooks/index", slug + ".json")));
  check(slug + " is not lairs", slug !== "lairs");
  check(slug + " kept a teaching script", JSON.stringify(game.teachingScript) === JSON.stringify(before.teachingScript));
  if (glossaryOnly.includes(slug)) {
    check(slug + " kept its existing mistakes", JSON.stringify(game.commonMistakes) === JSON.stringify(before.commonMistakes));
  } else {
    check(slug + " has 4 new mistakes", Array.isArray(game.commonMistakes) && game.commonMistakes.length === 4);
  }
  const gloss = game.rulesGlossary;
  check(slug + " glossary is 5 terms", Array.isArray(gloss) && gloss.length === 5);
  check(slug + " had no glossary before", !before.rulesGlossary);
  const sourced = [];
  if (both.includes(slug)) sourced.push(...mistakeLines(game.commonMistakes));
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
check("vegetable-stock stays mine", games.enrich["vegetable-stock"].mine === true);
check("karuba says points", JSON.stringify(games.enrich.karuba.rulesGlossary).includes("point"));
check("medici says florins or points", JSON.stringify(games.enrich.medici.rulesGlossary).toLowerCase().includes("florin") || JSON.stringify(games.enrich.medici.rulesGlossary).includes("point"));
check("pyramix says points", JSON.stringify(games.enrich.pyramix.rulesGlossary).includes("point") || JSON.stringify(games.enrich.pyramix.commonMistakes).includes("point"));
check("icecool2 says points", JSON.stringify(games.enrich.icecool2.rulesGlossary).includes("point"));
check("mists says points", JSON.stringify(games.enrich["mists-over-carcassonne"].rulesGlossary).includes("point"));
check("quadropolis says Victory", JSON.stringify(games.enrich.quadropolis.rulesGlossary).includes("victory") || JSON.stringify(games.enrich.quadropolis.rulesGlossary).includes("Victory"));
check("illusion kept object mistakes", !!(games.enrich.illusion.commonMistakes && games.enrich.illusion.commonMistakes.bullets && games.enrich.illusion.commonMistakes.bullets.length === 1));
check("jungle-speed kept object mistakes", !!(games.enrich["jungle-speed"].commonMistakes && games.enrich["jungle-speed"].commonMistakes.bullets && games.enrich["jungle-speed"].commonMistakes.bullets.length === 1));
check("vegetable-stock kept array mistakes", Array.isArray(games.enrich["vegetable-stock"].commonMistakes) && games.enrich["vegetable-stock"].commonMistakes.length === 3);
check("micromacro stays spoiler-free", !/top hat|fernando|sausage|neptune/i.test(JSON.stringify(games.enrich["micromacro-crime-city"].rulesGlossary)));
check("scotland yard stays spoiler-free", !/station 165|hidden route/i.test(JSON.stringify(games.enrich["scotland-yard"].rulesGlossary)));
check("camelot stays spoiler-free", !/who the traitor|traitor is sir/i.test(JSON.stringify(games.enrich["shadows-over-camelot"].rulesGlossary)));
check("lairs was not given a teaching script", !games.enrich.lairs.teachingScript);
check("lairs glossary stays empty", !games.enrich.lairs.rulesGlossary);
check("shakespeare kept its mistakes", Array.isArray(games.enrich.shakespeare.commonMistakes) && games.enrich.shakespeare.commonMistakes.length === 4);

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
check("version 152", sw.includes('var VERSION = "2026.11.21.173";'));
check("no stale 150", !sw.includes("2026.11.21.150"));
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
console.log("mistakes glossary batch 2 ok (" + slugs.length + " games, " + chips + " chips)");
