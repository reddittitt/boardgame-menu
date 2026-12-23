/* Teaching scripts for 25 group-collection games that already had a
   searchable rulebook index. Each new bullet has a Rulebook chip. The chip
   page is in that game's rulebook index, and the query appears once in the
   page text. Existing common-mistake lines are left as they were.
   node tests/check-teach-batch-group-10.mjs */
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
  "a-fake-artist-goes-to-new-york",
  "biblios",
  "bohnanza",
  "camel-up-second-edition",
  "captain-sonar",
  "carcassonne-the-city",
  "concept",
  "deception-murder-in-hong-kong",
  "el-grande",
  "forbidden-desert",
  "high-society",
  "horrified",
  "karuba",
  "magic-maze",
  "medici",
  "micromacro-crime-city",
  "mission-red-planet-second-third-edition",
  "my-city",
  "my-little-scythe",
  "puerto-rico",
  "survive-escape-from-atlantis",
  "the-castles-of-burgundy",
  "the-grizzled",
  "through-the-desert",
  "times-up-title-recall"
];

const keptMistakes = {
  "el-grande": { count: 5, phrase: "If you play the 12 or 13, you cannot take new" },
  "camel-up-second-edition": { count: 3, phrase: "you may never place it onto space 1 of the race track" },
  bohnanza: { count: 5, phrase: "cannot change the order of the cards in your hand" },
  "forbidden-desert": { count: 5, phrase: "never move through the empty space" },
  "high-society": { count: 4, phrase: "cannot pick up cards you have already played" },
  "magic-maze": { count: 5, phrase: "You cannot communicate in any way whatsoever" }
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

function chipOk(bullet) {
  const source = bullet && bullet.source;
  return !!(bullet && typeof bullet.text === "string" && bullet.text.length > 0 &&
    source && Number.isInteger(source.page) && source.page > 0 &&
    typeof source.query === "string" && source.query.length > 0);
}

check("25 group games", slugs.length === 25);
let chips = 0;
for (const slug of slugs) {
  const game = games.enrich[slug];
  check(slug + " exists", !!game);
  if (!game) continue;
  if (slug === "bohnanza") check(slug + " stays a group game Cody also owns", game.group === true && game.mine === true);
  else check(slug + " stays a group game", game.group === true && game.mine !== true);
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
  const gloss = game.rulesGlossary;
  if (gloss) {
    check(slug + " glossary is 3 to 6 terms", Array.isArray(gloss) && gloss.length >= 3 && gloss.length <= 6);
  }
  const sourced = bullets.flatMap(linesOf);
  if (!kept && Array.isArray(mistakes)) sourced.push(...mistakes);
  if (Array.isArray(gloss)) {
    for (const entry of gloss) {
      check(slug + " term " + (entry && entry.term), !!(entry && entry.term && Array.isArray(entry.desc) && entry.desc.length >= 1 && entry.desc.length <= 3));
      if (entry && Array.isArray(entry.desc)) sourced.push(...entry.desc);
    }
  }
  const blob = JSON.stringify([script, kept ? null : mistakes, gloss]);
  check(slug + " names no owner", !/\b(Cody|Zeek|Tim|John|Ryan|Andrew)\b/.test(blob));
  for (const bullet of sourced) {
    chips += 1;
    const label = slug + " / " + (bullet.lead || String(bullet.text || "").slice(0, 24));
    const shaped = chipOk(bullet);
    check(label + " shape", shaped);
    if (!shaped) continue;
    const text = pageText(slug, bullet.source.page);
    check(label + " page " + bullet.source.page + " is in the index", text != null);
    if (text == null) continue;
    check(label + " query once", occurrences(text, bullet.source.query) === 1);
    check(label + " paraphrases", bullet.text !== bullet.source.query && !copiedSentence(bullet.text, bullet.source.query));
  }
}

check("new lines have chips", chips > 0);
check("burgundy scores points", JSON.stringify(games.enrich["the-castles-of-burgundy"].teachingScript).includes("points"));
check("puerto rico says victory points", JSON.stringify(games.enrich["puerto-rico"].teachingScript).includes("victory points"));
check("captain sonar recommends turn-by-turn", JSON.stringify(games.enrich["captain-sonar"].teachingScript).includes("suggest"));
check("captain sonar requires turn-by-turn for 2 or 3", JSON.stringify(games.enrich["captain-sonar"].teachingScript).includes("2- or 3-player"));
check("deception accomplice stays optional", JSON.stringify(games.enrich["deception-murder-in-hong-kong"].teachingScript).includes("optional"));
check("micromacro advanced stays a recommendation", JSON.stringify(games.enrich["micromacro-crime-city"].teachingScript).includes("recommend"));
check("my city is legacy", JSON.stringify(games.enrich["my-city"].teachingScript).toLowerCase().includes("legacy"));
check("concept may customize", JSON.stringify(games.enrich.concept.teachingScript).includes("may"));
check("times up scores points", JSON.stringify(games.enrich["times-up-title-recall"].teachingScript).includes("point"));
check("el grande did not teach the short game as standard", !JSON.stringify(games.enrich["el-grande"].commonMistakes).includes("Short game"));

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
check("version 127", sw.includes('var VERSION = "2026.11.21.170";'));
check("no stale 126", !sw.includes("2026.11.21.126"));
check("origin guard", sw.includes("if (url.origin !== self.location.origin) return;"));

if (failures.length) {
  console.error(failures.length + " failed\n" + failures.join("\n"));
  process.exit(1);
}
console.log("teach batch group 10 ok (" + slugs.length + " games, " + chips + " chips)");
