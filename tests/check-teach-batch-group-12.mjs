/* Teaching scripts for 25 more group-collection games that already had a
   searchable rulebook index. Each new bullet has a Rulebook chip. The chip
   page is in that game's rulebook index, and the query appears once in the
   page text. Existing common-mistake lines are left as they were.
   node tests/check-teach-batch-group-12.mjs */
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
  "mr-president-the-american-presidency-2001-2020",
  "deliverance",
  "the-7th-citadel",
  "calico",
  "ezra-and-nehemiah",
  "almoravid-reconquista-and-riposte-in-spain-1085-1086",
  "comancher-a-the-rise-and-fall-of-the-comanche-empire",
  "nevsky-teutons-and-rus-in-collision-1240-1242",
  "pericles-the-peloponnesian-wars",
  "smash-up-excellent-movies-dudes",
  "wayfarers-of-the-south-tigris",
  "1754-conquest-the-french-and-indian-war",
  "coraquest",
  "for-northwood-a-solo-trick-taking-game",
  "liberty-or-death-the-american-insurrection",
  "sabika",
  "tekhenu-obelisk-of-the-sun",
  "1775-rebellion",
  "boonlake",
  "freedom-the-underground-railroad",
  "near-and-far",
  "smash-up-world-tour-culture-shock",
  "the-thing-the-boardgame",
  "western-legends",
  "all-bridges-burning-red-revolt-and-white-guard-in-finland-1917-1918"
];

const keptMistakes = {
  "deliverance": { count: 5, phrase: "You expect to meet familiar faces" },
  "the-7th-citadel": { count: 4, phrase: "Unless told otherwise, you may not discard them." },
  "ezra-and-nehemiah": { count: 5, phrase: "do not count covered Character Cards" },
  "almoravid-reconquista-and-riposte-in-spain-1085-1086": { count: 5, phrase: "cannot use his Lordship that same segment" },
  "comancher-a-the-rise-and-fall-of-the-comanche-empire": { count: 5, phrase: "treat dashed line connections as though they do not exist" },
  "nevsky-teutons-and-rus-in-collision-1240-1242": { count: 5, phrase: "Forces of Vassals do NOT start Mustered" },
  "pericles-the-peloponnesian-wars": { count: 5, phrase: "Isthmus of Corinth Design Note" },
  "smash-up-excellent-movies-dudes": { count: 5, phrase: "Do not use power counters to stand for power" },
  "wayfarers-of-the-south-tigris": { count: 5, phrase: "benefits of Cards can never be activated in the same turn" },
  "1754-conquest-the-french-and-indian-war": { count: 5, phrase: "An Army must stop if it enters an Area occupied by enemy Units" },
  "liberty-or-death-the-american-insurrection": { count: 3, phrase: "may not do so with Regulars but may with Tories and Forts" },
  "sabika": { count: 5, phrase: "if they run out you cannot get more until the next round" },
  "1775-rebellion": { count: 5, phrase: "An Army cannot drop off or pick up Units while moving." },
  "boonlake": { count: 5, phrase: "You may move your ship only up to as many steps" },
  "freedom-the-underground-railroad": { count: 5, phrase: "players may not give or lend money to each other" },
  "smash-up-world-tour-culture-shock": { count: 5, phrase: "On-play abilities do not trigger when you move a card" },
  "all-bridges-burning-red-revolt-and-white-guard-in-finland-1917-1918": { count: 5, phrase: "Sea areas are not in play and do not affect adjacency." }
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
    "mr-president-the-american-presidency-2001-2020",
    "deliverance",
    "the-7th-citadel",
    "calico",
    "almoravid-reconquista-and-riposte-in-spain-1085-1086",
    "comancher-a-the-rise-and-fall-of-the-comanche-empire",
    "nevsky-teutons-and-rus-in-collision-1240-1242",
    "pericles-the-peloponnesian-wars",
    "smash-up-excellent-movies-dudes",
    "1754-conquest-the-french-and-indian-war",
    "coraquest",
    "for-northwood-a-solo-trick-taking-game",
    "liberty-or-death-the-american-insurrection",
    "sabika",
    "tekhenu-obelisk-of-the-sun",
    "1775-rebellion",
    "freedom-the-underground-railroad",
    "near-and-far",
    "smash-up-world-tour-culture-shock",
    "the-thing-the-boardgame",
    "western-legends",
    "all-bridges-burning-red-revolt-and-white-guard-in-finland-1917-1918"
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
check("calico scores points", JSON.stringify(games.enrich.calico.teachingScript).includes("point"));
check("for northwood stays solo", JSON.stringify(games.enrich["for-northwood-a-solo-trick-taking-game"].teachingScript).toLowerCase().includes("visit"));
check("coraquest stays cooperative", JSON.stringify(games.enrich.coraquest.teachingScript).toLowerCase().includes("cooperat"));
check("crokinole now has a teaching script", !!games.enrich.crokinole.teachingScript);
check("ezra kept its glossary", Array.isArray(games.enrich["ezra-and-nehemiah"].rulesGlossary) && games.enrich["ezra-and-nehemiah"].rulesGlossary.length === 5);
check("boonlake kept its glossary", Array.isArray(games.enrich.boonlake.rulesGlossary) && games.enrich.boonlake.rulesGlossary.length === 5);
check("wayfarers kept its glossary", Array.isArray(games.enrich["wayfarers-of-the-south-tigris"].rulesGlossary) && games.enrich["wayfarers-of-the-south-tigris"].rulesGlossary.length === 5);

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
check("version 139", sw.includes('var VERSION = "2026.11.21.179";'));
check("no stale 138", !sw.includes("2026.11.21.138"));
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
check("origin guard", fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt);

if (failures.length) {
  console.error(failures.length + " failed\n" + failures.join("\n"));
  process.exit(1);
}
console.log("teach batch group 12 ok (" + slugs.length + " games, " + chips + " chips)");
