/* Teaching scripts for 25 more group-collection games that already had a
   searchable rulebook index. Each new bullet has a Rulebook chip. The chip
   page is in that game's rulebook index, and the query appears once in the
   page text. Existing common-mistake lines are left as they were.
   New lines are also checked against the entire rulebook index so that no
   run of more than 8 words is copied, with and without hyphen splits.
   node tests/check-teach-batch-group-18.mjs */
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
  "on-tour",
  "qwirkle",
  "anomia",
  "carcassonne-star-wars",
  "clue-master-detective",
  "fireball-island-the-curse-of-vul-kar",
  "hey-thats-my-fish",
  "in-the-palm-of-your-hand",
  "jenga-maker",
  "loopin-louie",
  "pente",
  "smash-up-the-obligatory-cthulhu-set",
  "space-cadets-dice-duel",
  "super-kawaii-pets",
  "tinderblox",
  "tsuro",
  "10-days-in-europe",
  "abandon-all-artichokes",
  "babel",
  "dont-l-l-a-m-a-dice",
  "dragons-breath",
  "exit-the-game-the-magical-academy",
  "gobblet",
  "itchy-feet-the-travel-game",
  "modern-art-card-game"
];

const keptMistakes = {
  "anomia": { count: 5, phrase: "You may not peek at your card" },
  "carcassonne-star-wars": { count: 5, phrase: "already occupied by other Meeples is not allowed" },
  "fireball-island-the-curse-of-vul-kar": { count: 5, phrase: "You may move in either direction, but you may not change direction." },
  "hey-thats-my-fish": { count: 4, phrase: "any one of the six directions of the hexagon, but it cannot" },
  "pente": { count: 4, phrase: "Once played, a stone cannot be moved again, except when removed by a capture." },
  "smash-up-the-obligatory-cthulhu-set": { count: 3, phrase: "Players may not draw from the Madness deck unless instructed to do" },
  "super-kawaii-pets": { count: 3, phrase: "Assigned Animals cannot be used to obtain further Location cards." },
  "abandon-all-artichokes": { count: 5, phrase: "You may only play a card if you’re able to fulfill all of its requirements" },
  "dont-l-l-a-m-a-dice": { count: 4, phrase: "you can only discard one of them for each die with that value." },
  "exit-the-game-the-magical-academy": { count: 4, phrase: "Do not look closely at any of the game materials before starting the game!" },
  "gobblet": { count: 4, phrase: "Only the 3 biggest gobblets are showing at the beginning." }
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
check("on tour says points", JSON.stringify(games.enrich["on-tour"].teachingScript).includes("point"));
check("qwirkle says points", JSON.stringify(games.enrich.qwirkle.teachingScript).includes("point"));
check("carcassonne says points", JSON.stringify(games.enrich["carcassonne-star-wars"].teachingScript).includes("point"));
check("fireball says points", JSON.stringify(games.enrich["fireball-island-the-curse-of-vul-kar"].teachingScript).includes("point"));
check("palm says points", JSON.stringify(games.enrich["in-the-palm-of-your-hand"].teachingScript).includes("point"));
check("jenga maker says points", JSON.stringify(games.enrich["jenga-maker"].teachingScript).includes("point"));
check("smash up says victory points", JSON.stringify(games.enrich["smash-up-the-obligatory-cthulhu-set"].teachingScript).includes("victory points"));
check("kawaii says Victory Points", JSON.stringify(games.enrich["super-kawaii-pets"].teachingScript).includes("Victory Points"));
check("llama says points", JSON.stringify(games.enrich["dont-l-l-a-m-a-dice"].teachingScript).includes("point"));
check("modern art says Victory Points", JSON.stringify(games.enrich["modern-art-card-game"].teachingScript).includes("Victory Points"));
check("magical academy stays spoiler free", !JSON.stringify(games.enrich["exit-the-game-the-magical-academy"].teachingScript).includes("4 0 3"));
check("magical academy stays cooperative", JSON.stringify(games.enrich["exit-the-game-the-magical-academy"].teachingScript).toLowerCase().includes("together"));
check("anomia kept its mistakes", Array.isArray(games.enrich.anomia.commonMistakes) && games.enrich.anomia.commonMistakes.length === 5);
check("exit academy kept its mistakes", Array.isArray(games.enrich["exit-the-game-the-magical-academy"].commonMistakes) && games.enrich["exit-the-game-the-magical-academy"].commonMistakes.length === 4);
check("monza now has a teaching script", !!games.enrich.monza.teachingScript);

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
check("version 145", sw.includes('var VERSION = "2026.11.21.183";'));
check("no stale 144", !sw.includes("2026.11.21.144"));
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
check("origin guard", fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt);

if (failures.length) {
  console.error(failures.length + " failed\n" + failures.join("\n"));
  process.exit(1);
}
console.log("teach batch group 18 ok (" + slugs.length + " games, " + chips + " chips)");
