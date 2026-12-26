/* Teaching scripts for 25 more group-collection games that already had a
   searchable rulebook index. Each new bullet has a Rulebook chip. The chip
   page is in that game's rulebook index, and the query appears once in the
   page text. Existing common-mistake lines are left as they were.
   New lines are also checked against the entire rulebook index so that no
   run of more than 8 words is copied, with and without hyphen splits.
   node tests/check-teach-batch-group-13.mjs */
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
  "castle-panic-big-box",
  "clever-cubed",
  "co-second-chance",
  "dinosaur-island",
  "grove-9-card-solitaire-game",
  "smash-up-big-in-japan",
  "smash-up-that-70s-expansion",
  "smash-up-world-tour-international-incident",
  "sol-last-days-of-a-star",
  "the-ancient-world-second-edition",
  "the-lord-of-the-rings-the-confrontation",
  "tianxia",
  "trismegistus-the-ultimate-formula",
  "after-the-empire",
  "blackout-hong-kong",
  "catacombs-third-edition",
  "codenames-duet",
  "cuzco",
  "dixit-disney-edition",
  "galaxy-trucker-second-edition",
  "isle-of-skye-from-chieftain-to-king",
  "marabunta",
  "match-of-the-century",
  "menara",
  "rush-m-d"
];

const keptMistakes = {
  "castle-panic-big-box": { count: 5, phrase: "Monsters cannot be hit in the Forest ring." },
  "dinosaur-island": { count: 5, phrase: "Only one scientist can be assigned to each slot." },
  "smash-up-that-70s-expansion": { count: 5, phrase: "Ongoing: This minion has +2 power and cannot be destroyed." },
  "smash-up-world-tour-international-incident": { count: 5, phrase: "On-play abilities do not trigger when you move a card" },
  "after-the-empire": { count: 5, phrase: "Each free action can only be activated once per Season" },
  "blackout-hong-kong": { count: 5, phrase: "each die must show a different resource" },
  "catacombs-third-edition": { count: 5, phrase: "Clerics cannot use weapons and cannot use magic items." },
  "codenames-duet": { count: 5, phrase: "These words (whatever they are) cannot be guessed again." },
  "cuzco": { count: 4, phrase: "From here on, only the material of the DELUXE-Version" },
  "dixit-disney-edition": { count: 5, phrase: "they do not change for this version." },
  "galaxy-trucker-second-edition": { count: 5, phrase: "Using only one hand, take one tile." },
  "isle-of-skye-from-chieftain-to-king": { count: 5, phrase: "Roads do not need to be continued." },
  "match-of-the-century": { count: 3, phrase: "Resigning the game" },
  "menara": { count: 5, phrase: "The temple base does not count as a level." }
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
  if (kept) {
    check(slug + " kept its " + kept.count + " mistake lines", Array.isArray(mistakes) && mistakes.length === kept.count && JSON.stringify(mistakes).includes(kept.phrase));
  } else {
    check(slug + " has 2 to 4 new mistakes", Array.isArray(mistakes) && mistakes.length >= 2 && mistakes.length <= 4);
  }
  const newGlossary = new Set([
    "castle-panic-big-box",
    "clever-cubed",
    "co-second-chance",
    "grove-9-card-solitaire-game",
    "smash-up-big-in-japan",
    "smash-up-that-70s-expansion",
    "smash-up-world-tour-international-incident",
    "sol-last-days-of-a-star",
    "the-ancient-world-second-edition",
    "the-lord-of-the-rings-the-confrontation",
    "tianxia",
    "trismegistus-the-ultimate-formula",
    "after-the-empire",
    "blackout-hong-kong",
    "catacombs-third-edition",
    "cuzco",
    "dixit-disney-edition",
    "galaxy-trucker-second-edition",
    "marabunta",
    "match-of-the-century",
    "menara",
    "rush-m-d"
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
check("castle panic stays cooperative", JSON.stringify(games.enrich["castle-panic-big-box"].teachingScript).toLowerCase().includes("together"));
check("grove stays a solitaire", JSON.stringify(games.enrich["grove-9-card-solitaire-game"].teachingScript).toLowerCase().includes("grove"));
check("codenames duet stays cooperative", JSON.stringify(games.enrich["codenames-duet"].teachingScript).toLowerCase().includes("partner"));
check("menara says points nowhere required but stays cooperative", JSON.stringify(games.enrich.menara.teachingScript).toLowerCase().includes("together"));
check("dixit journey teaching script is filled from the expansion sheet", !!games.enrich["dixit-journey"].teachingScript);
check("dinosaur island kept its glossary", Array.isArray(games.enrich["dinosaur-island"].rulesGlossary) && games.enrich["dinosaur-island"].rulesGlossary.length === 5);
check("codenames duet kept its glossary", Array.isArray(games.enrich["codenames-duet"].rulesGlossary) && games.enrich["codenames-duet"].rulesGlossary.length === 6);
check("isle of skye kept its glossary", Array.isArray(games.enrich["isle-of-skye-from-chieftain-to-king"].rulesGlossary) && games.enrich["isle-of-skye-from-chieftain-to-king"].rulesGlossary.length === 5);
check("clever cubed says points", JSON.stringify(games.enrich["clever-cubed"].teachingScript).includes("point"));

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
check("version 140", sw.includes('var VERSION = "2026.11.21.188";'));
check("no stale 139", !sw.includes("2026.11.21.139"));
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
check("origin guard", fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt);

if (failures.length) {
  console.error(failures.length + " failed\n" + failures.join("\n"));
  process.exit(1);
}
console.log("teach batch group 13 ok (" + slugs.length + " games, " + chips + " chips)");
