/* Teaching scripts for 25 more group-collection games that already had a
   searchable rulebook index. Each new bullet has a Rulebook chip. The chip
   page is in that game's rulebook index, and the query appears once in the
   page text. Existing common-mistake lines are left as they were.
   New lines are also checked against the entire rulebook index so that no
   run of more than 8 words is copied, with and without hyphen splits.
   node tests/check-teach-batch-group-16.mjs */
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
  "dark-moon",
  "exit-the-game-the-disappearance-of-sherlock-holmes",
  "exit-the-game-the-secret-lab",
  "exit-the-game-theft-on-the-mississippi",
  "fun-facts",
  "gingerbread-house",
  "land-vs-sea",
  "mr-jack",
  "now-boarding",
  "nyakuza",
  "onirim-second-edition",
  "shake-that-city",
  "star-trek-catan",
  "take-5",
  "trails",
  "two-rooms-and-a-boom",
  "unlock-mystery-adventures-the-house-on-the-hill",
  "valley-of-the-kings",
  "adventure-land",
  "blokus-trigon",
  "disney-villainous-the-worst-takes-it-all",
  "guildhall",
  "kings-forge",
  "machi-koro-legacy",
  "mint-works"
];

const keptMistakes = {
  "exit-the-game-the-disappearance-of-sherlock-holmes": { count: 3, phrase: "Do not open the sheets yet, and do not look at the front sides of the cards." },
  "exit-the-game-the-secret-lab": { count: 5, phrase: "CAUTION: Do not look at the playing materials (cards, book, etc." },
  "gingerbread-house": { count: 5, phrase: "You may not place a double tile on top of only one other double tile." },
  "star-trek-catan": { count: 5, phrase: "If there are only 3 players, do not use the red pieces or the red set-up." },
  "take-5": { count: 4, phrase: "you must take the first five cards" },
  "two-rooms-and-a-boom": { count: 4, phrase: "Leadership should never be a secret." },
  "valley-of-the-kings": { count: 5, phrase: "When a card is played for its gold value, you cannot use its action." },
  "blokus-trigon": { count: 3, phrase: "without contact between two sides" }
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
  if (slug === "fun-facts") {
    check("fun-facts kept its existing mistake line", !!(mistakes && JSON.stringify(mistakes).includes("You must always write a number")));
  } else if (kept) {
    check(slug + " kept its " + kept.count + " mistake lines", Array.isArray(mistakes) && mistakes.length === kept.count && JSON.stringify(mistakes).includes(kept.phrase));
  } else {
    check(slug + " has 2 to 4 new mistakes", Array.isArray(mistakes) && mistakes.length >= 2 && mistakes.length <= 4);
  }
  const gloss = game.rulesGlossary;
  check(slug + " glossary is 3 to 6 terms", Array.isArray(gloss) && gloss.length >= 3 && gloss.length <= 6);
  const sourced = bullets.flatMap(linesOf);
  if (!kept && slug !== "fun-facts" && Array.isArray(mistakes)) sourced.push(...mistakes);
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
check("dark moon stays hidden teams", JSON.stringify(games.enrich["dark-moon"].teachingScript).toLowerCase().includes("infected"));
check("now boarding stays cooperative", JSON.stringify(games.enrich["now-boarding"].teachingScript).toLowerCase().includes("together"));
check("onirim stays a door hunt", JSON.stringify(games.enrich["onirim-second-edition"].teachingScript).toLowerCase().includes("door"));
check("fun facts says points", JSON.stringify(games.enrich["fun-facts"].teachingScript).includes("point"));
check("take 5 says points", JSON.stringify(games.enrich["take-5"].teachingScript).includes("point"));
check("blokus says points", JSON.stringify(games.enrich["blokus-trigon"].teachingScript).includes("point"));
check("trails says points", JSON.stringify(games.enrich.trails.teachingScript).includes("Point"));
check("valley says victory points", JSON.stringify(games.enrich["valley-of-the-kings"].teachingScript).includes("victory points"));
check("guildhall says VP", JSON.stringify(games.enrich.guildhall.teachingScript).includes("VP"));
check("exit sherlock stays spoiler free", !JSON.stringify(games.enrich["exit-the-game-the-disappearance-of-sherlock-holmes"].teachingScript).includes("0 9 1"));
check("unlock stays spoiler free", !JSON.stringify(games.enrich["unlock-mystery-adventures-the-house-on-the-hill"].teachingScript).toLowerCase().includes("solution"));
check("sherlock kept its mistakes", Array.isArray(games.enrich["exit-the-game-the-disappearance-of-sherlock-holmes"].commonMistakes) && games.enrich["exit-the-game-the-disappearance-of-sherlock-holmes"].commonMistakes.length === 3);
check("take 5 kept its mistakes", Array.isArray(games.enrich["take-5"].commonMistakes) && games.enrich["take-5"].commonMistakes.length === 4);
check("mountain goats now has a teaching script", !!games.enrich["mountain-goats"].teachingScript);

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
check("version 145", sw.includes('var VERSION = "2026.11.21.179";'));
check("no stale 144", !sw.includes("2026.11.21.144"));
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
check("origin guard", fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt);

if (failures.length) {
  console.error(failures.length + " failed\n" + failures.join("\n"));
  process.exit(1);
}
console.log("teach batch group 16 ok (" + slugs.length + " games, " + chips + " chips)");
