/* Teaching scripts for 25 more group-collection games that already had a
   searchable rulebook index. Each new bullet has a Rulebook chip. The chip
   page is in that game's rulebook index, and the query appears once in the
   page text. Existing common-mistake lines are left as they were.
   New lines are also checked against the entire rulebook index so that no
   run of more than 8 words is copied, with and without hyphen splits.
   node tests/check-teach-batch-group-15.mjs */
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
  "smash-up-its-your-fault",
  "wilmots-warehouse",
  "lewis-and-clark-the-expedition",
  "smash-up-awesome-level-9000",
  "smash-up-marvel",
  "smash-up-pretty-pretty-smash-up",
  "smash-up-science-fiction-double-feature",
  "tabannusi-builders-of-ur",
  "thats-not-a-hat-pop-culture",
  "the-resistance",
  "anomia-party-edition",
  "carcassonne-the-castle",
  "factory-funner",
  "friday",
  "ghosts-of-christmas",
  "king-of-tokyo",
  "no-thanks",
  "outfoxed",
  "salem-1692",
  "things-in-rings",
  "9-lives",
  "carcassonne-wheel-of-fortune",
  "cockroach-poker-royal",
  "coconuts",
  "cytosis-a-cell-biology-board-game"
];

const keptMistakes = {
  "wilmots-warehouse": { count: 4, phrase: "the lead worker, along with the worker to their right, can look at each tile." },
  "smash-up-pretty-pretty-smash-up": { count: 3, phrase: "Minion abilities do not happen when you move a card" },
  "thats-not-a-hat-pop-culture": { count: 3, phrase: "They are never placed in front of the player as a ‘new’ gift." },
  "carcassonne-the-castle": { count: 5, phrase: "corner on corner or half tile on half tile is not allowed" },
  "friday": { count: 5, phrase: "special ability only once during the fight" },
  "king-of-tokyo": { count: 5, phrase: "you must resolve all of them" },
  "no-thanks": { count: 5, phrase: "Your turn only ends when you refuse" },
  "salem-1692": { count: 3, phrase: "Therefore, when only two players remain, robbery and scapegoat may not be" },
  "9-lives": { count: 3, phrase: "In clockwise order the other players must play a lead suit card." },
  "carcassonne-wheel-of-fortune": { count: 5, phrase: "may not simply be placed corner to corner" },
  "cockroach-poker-royal": { count: 4, phrase: "this card is a royal card too, another card from the penalty pile must be drawn." },
  "coconuts": { count: 3, phrase: "Coconuts are never removed from cups until the end of the game" },
  "cytosis-a-cell-biology-board-game": { count: 5, phrase: "must remain where they have been placed until the board is refreshed" }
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
check("resistance stays hidden roles", JSON.stringify(games.enrich["the-resistance"].teachingScript).toLowerCase().includes("spy"));
check("outfoxed stays cooperative", JSON.stringify(games.enrich.outfoxed.teachingScript).toLowerCase().includes("together"));
check("friday stays solo", JSON.stringify(games.enrich.friday.teachingScript).toLowerCase().includes("robinson"));
check("king of tokyo says points", JSON.stringify(games.enrich["king-of-tokyo"].teachingScript).toLowerCase().includes("point"));
check("no thanks says points", JSON.stringify(games.enrich["no-thanks"].teachingScript).includes("point"));
check("9 lives says points", JSON.stringify(games.enrich["9-lives"].teachingScript).includes("point"));
check("castle says points", JSON.stringify(games.enrich["carcassonne-the-castle"].teachingScript).includes("point"));
check("cytosis says health points", JSON.stringify(games.enrich["cytosis-a-cell-biology-board-game"].teachingScript).includes("Health Points"));
check("dark moon now has a teaching script", !!games.enrich["dark-moon"].teachingScript);
check("fun facts now has a teaching script", !!games.enrich["fun-facts"].teachingScript);
check("wilmot kept its mistakes", Array.isArray(games.enrich["wilmots-warehouse"].commonMistakes) && games.enrich["wilmots-warehouse"].commonMistakes.length === 4);
check("cytosis kept its mistakes", Array.isArray(games.enrich["cytosis-a-cell-biology-board-game"].commonMistakes) && games.enrich["cytosis-a-cell-biology-board-game"].commonMistakes.length === 5);

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
check("version 142", sw.includes('var VERSION = "2026.11.21.148";'));
check("no stale 141", !sw.includes("2026.11.21.141"));
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
check("origin guard", fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt);

if (failures.length) {
  console.error(failures.length + " failed\n" + failures.join("\n"));
  process.exit(1);
}
console.log("teach batch group 15 ok (" + slugs.length + " games, " + chips + " chips)");
