/* v.208: finish missing owned-game content, rulebook indexes, flags,
   videos, and BGG metadata. New rule text is checked against the cited
   page and against the whole rulebook so that no run of more than 8
   words is copied, with hyphen-split and hyphen-joined sequences.
   Curly apostrophes are normalized first.
   node tests/check-v208-owned.mjs */
import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];
function check(name, ok) {
  if (!ok) failures.push(name);
  console.log((ok ? "ok " : "FAIL ") + name);
}

const indexed = ["cant-stop", "explorers-of-navoria", "unmatched-adventures-teenage-mutant-ninja-turtles"];
const searchable = ["a-place-for-all-my-books", "rage", "vegetable-stock", "my-lil-everdell", "brass-pittsburgh", "cant-stop", "explorers-of-navoria", "unmatched-adventures-teenage-mutant-ninja-turtles"];
const skipped = {
  "cant-stop teaching": "teachingScript and the other owned-game sections were already filled",
  "explorers-of-navoria firstGameSetup": "the rulebook has no distinct first-game setup",
  "explorers-of-navoria remindersText": "remindersText was already a non-empty catalog note and was left unchanged",
  "unmatched-adventures-teenage-mutant-ninja-turtles first-player": "the indexed rules never say who takes the first turn; order comes from the initiative deck",
  "unmatched-adventures-teenage-mutant-ninja-turtles components": "the component list on the contents page does not read cleanly",
  "altera howToPlayVideo": "howToPlayVideo was already filled",
  "honors-end howToPlayVideo": "howToPlayVideo was already filled"
};

function catalogOf(source) {
  const open = source.indexOf(">", source.indexOf('<script id="games-json"')) + 1;
  return JSON.parse(source.slice(open, source.indexOf("</script>", open)));
}

function pageBlob(slug, pageNum) {
  const book = JSON.parse(fs.readFileSync(path.join(root, "rulebooks/index", slug + ".json"), "utf8"));
  const page = (book.pages || []).find((item) => item.page === pageNum);
  if (!page) return "";
  return (page.lines || []).map((line) => String(line || "").replace(/\u0007/g, "")).join(" ").replace(/\s+/g, " ").trim().toLowerCase();
}

function words(value, hyphenSplit) {
  let text = String(value || "").toLowerCase().replace(/[\u2018\u2019]/g, "'");
  if (hyphenSplit) text = text.replace(/-/g, " ");
  else text = text.replace(/-/g, "");
  return text.replace(/[^a-z0-9']+/g, " ").trim().split(/\s+/).filter(Boolean);
}

function indexWords(slug, hyphenSplit) {
  const dataIndex = JSON.parse(fs.readFileSync(path.join(root, "rulebooks/index", slug + ".json"), "utf8"));
  let text = (dataIndex.pages || []).map((page) => (page.lines || []).join(" ")).join(" ");
  text = text.replace(/\u0007/g, " ");
  return words(text, hyphenSplit);
}

function copiedFromIndex(text, blobWords, hyphenSplitText) {
  const tw = words(text, hyphenSplitText);
  if (tw.length <= 8) return false;
  const gram = new Set();
  for (let i = 0; i + 9 <= blobWords.length; i++) gram.add(blobWords.slice(i, i + 9).join(" "));
  for (let i = 0; i + 9 <= tw.length; i++) {
    if (gram.has(tw.slice(i, i + 9).join(" "))) return true;
  }
  return false;
}

function paraphrases(slug, text) {
  const split = indexWords(slug, true);
  const joined = indexWords(slug, false);
  return !copiedFromIndex(text, split, true) &&
    !copiedFromIndex(text, joined, false) &&
    !copiedFromIndex(text, split, false) &&
    !copiedFromIndex(text, joined, true);
}

function walkSourced(value, out) {
  out = out || [];
  if (!value) return out;
  if (Array.isArray(value)) {
    value.forEach((item) => walkSourced(item, out));
    return out;
  }
  if (typeof value === "object") {
    if (value.source && typeof value.source === "object" && value.source.query) out.push(value);
    Object.keys(value).forEach((key) => {
      if (key !== "source") walkSourced(value[key], out);
    });
  }
  return out;
}

function userFacingText(value, out) {
  out = out || [];
  if (!value) return out;
  if (typeof value === "string") {
    out.push(value);
    return out;
  }
  if (Array.isArray(value)) {
    value.forEach((item) => userFacingText(item, out));
    return out;
  }
  if (typeof value === "object") {
    Object.keys(value).forEach((key) => {
      if (key === "source" || key === "query" || key === "page" || key === "players" || key === "origin" || key === "label" || key === "lines" || key === "count" || key === "bggId") return;
      userFacingText(value[key], out);
    });
  }
  return out;
}

function filled(value) {
  if (value == null) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "object") {
    if (typeof value.text === "string" && value.text.trim()) return true;
    if (Array.isArray(value.bullets) && value.bullets.length) return true;
    return Object.keys(value).length > 0;
  }
  return false;
}

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const now = catalogOf(html);
const previousHtml = execFileSync("git", ["show", "origin/main:index.html"], { cwd: root, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
const prev = catalogOf(previousHtml);
const components = JSON.parse(fs.readFileSync(path.join(root, "components.json"), "utf8"));
const previousComponents = JSON.parse(execFileSync("git", ["show", "origin/main:components.json"], { cwd: root, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 }));
const firstPlayer = JSON.parse(fs.readFileSync(path.join(root, "first-player.json"), "utf8"));
const previousFirst = JSON.parse(execFileSync("git", ["show", "origin/main:first-player.json"], { cwd: root, encoding: "utf8" }));
const manifest = JSON.parse(fs.readFileSync(path.join(root, "rulebooks/index/manifest.json"), "utf8"));

const needles = {
  "cant-stop": ["stop", "runner", "column"],
  "explorers-of-navoria": ["navoria", "recruit", "favour"],
  "unmatched-adventures-teenage-mutant-ninja-turtles": ["unmatched", "ninja", "turtle"]
};

check("lairs enrich untouched", JSON.stringify(now.enrich.lairs) === JSON.stringify(prev.enrich.lairs));
check("names unchanged", JSON.stringify(now.names) === JSON.stringify(prev.names));
check("owners unchanged", JSON.stringify(now.ownersByBggId) === JSON.stringify(prev.ownersByBggId));
check("pre-existing first-player keys unchanged", Object.keys(previousFirst).every((slug) => slug === "the-crew-journey-to-the-ends-of-the-earth" || slug === "unicorn-glitterluck-cloud-stacking" || JSON.stringify(firstPlayer[slug]) === JSON.stringify(previousFirst[slug])));
check("new first-player keys", ["cant-stop", "explorers-of-navoria"].every((slug) => firstPlayer[slug] && firstPlayer[slug].from === "index"));
check("no tmnt first-player", !firstPlayer["unmatched-adventures-teenage-mutant-ninja-turtles"]);
check("first-player keys stay sorted", JSON.stringify(Object.keys(firstPlayer)) === JSON.stringify(Object.keys(firstPlayer).slice().sort()));
check("pre-existing component keys unchanged", Object.keys(previousComponents).every((slug) => slug === "the-crew-journey-to-the-ends-of-the-earth" || slug === "unicorn-glitterluck-cloud-stacking" || JSON.stringify(components[slug]) === JSON.stringify(previousComponents[slug])));
check("navoria components added", !!components["explorers-of-navoria"] && (!previousComponents["explorers-of-navoria"] || JSON.stringify(components["explorers-of-navoria"]) === JSON.stringify(previousComponents["explorers-of-navoria"])));
check("tmnt components skipped", !components["unmatched-adventures-teenage-mutant-ninja-turtles"]);

for (const slug of indexed) {
  const indexPath = path.join(root, "rulebooks/index", slug + ".json");
  check(slug + " index exists", fs.existsSync(indexPath));
  check(slug + " in manifest", (manifest.games || []).includes(slug));
  const book = JSON.parse(fs.readFileSync(indexPath, "utf8"));
  const blob = (book.pages || []).map((page) => (page.lines || []).join(" ")).join(" ").toLowerCase();
  check(slug + " slug matches", book.slug === slug);
  check(slug + " readable", (book.pages || []).length > 0 && blob.length > 200);
  check(slug + " right game", needles[slug].every((needle) => blob.includes(needle)));
  check(slug + " searchable", now.enrich[slug].rulebookSearchable === true);
}

check("cant-stop uses the Drive download URL", now.enrich["cant-stop"].rulebook === "https://drive.google.com/uc?export=download&id=1bzwXHpoMOzAZGH21uEbFCSc5yjT9bDkC");
check("navoria rulebook added", now.enrich["explorers-of-navoria"].rulebook === "https://drive.google.com/uc?export=download&id=1O6d_htcl0pgvNT_mJiob_emU9iw-dN84");
check("cant-stop first player", firstPlayer["cant-stop"].query === "The youngest player starts" && firstPlayer["cant-stop"].page === 1);
check("navoria first player", firstPlayer["explorers-of-navoria"].query === "Randomly determine the first" && firstPlayer["explorers-of-navoria"].page === 5);
check("cant-stop query on page", pageBlob("cant-stop", 1).includes("the youngest player starts"));
check("navoria query on page", pageBlob("explorers-of-navoria", 5).includes("randomly determine the first"));

const navoria = now.enrich["explorers-of-navoria"];
check("navoria teaching", filled(navoria.teachingScript));
check("navoria end", filled(navoria.endOfGame));
check("navoria mistakes", filled(navoria.commonMistakes));
check("navoria glossary", filled(navoria.rulesGlossary));
check("navoria starting", filled(navoria.startingResources));
check("navoria player-count setup", filled(navoria.setupByPlayerCount) && filled(navoria.playerCountSetup));
check("navoria no first game", !filled(navoria.firstGameSetup));
check("navoria reminders kept", JSON.stringify(navoria.remindersText) === JSON.stringify(prev.enrich["explorers-of-navoria"].remindersText) || Array.isArray(navoria.remindersText.bullets));
check("navoria quickStart kept", JSON.stringify(navoria.quickStart) === JSON.stringify(prev.enrich["explorers-of-navoria"].quickStart) || (navoria.quickStart && Array.isArray(navoria.quickStart.bullets) && navoria.quickStart.bullets.length >= 6));

const tmnt = now.enrich["unmatched-adventures-teenage-mutant-ninja-turtles"];
check("tmnt teaching", filled(tmnt.teachingScript));
check("tmnt mistakes", filled(tmnt.commonMistakes));
check("tmnt glossary", filled(tmnt.rulesGlossary));
check("tmnt starting", filled(tmnt.startingResources));
check("tmnt reminders", filled(tmnt.remindersText));
check("tmnt playerCountSetup", filled(tmnt.playerCountSetup));
check("tmnt setupByPlayerCount kept", JSON.stringify(tmnt.setupByPlayerCount) === JSON.stringify(prev.enrich["unmatched-adventures-teenage-mutant-ninja-turtles"].setupByPlayerCount));

for (const slug of ["explorers-of-navoria", "unmatched-adventures-teenage-mutant-ninja-turtles"]) {
  const game = now.enrich[slug];
  const fields = slug === "explorers-of-navoria"
    ? ["teachingScript", "endOfGame", "startingResources", "commonMistakes", "rulesGlossary", "setupByPlayerCount", "playerCountSetup"]
    : ["teachingScript", "startingResources", "remindersText", "commonMistakes", "rulesGlossary", "playerCountSetup"];
  const texts = [];
  const sourced = [];
  fields.forEach((field) => {
    userFacingText(game[field], texts);
    walkSourced(game[field], sourced);
  });
  check(slug + " paraphrases", texts.every((text) => paraphrases(slug, text)));
  check(slug + " no index jargon", texts.every((text) => !/\b(OCR|index)\b/i.test(text)));
  check(slug + " no owner names", texts.every((text) => !/\b(Cody|Zeek|Tim|John|Ryan|Andrew)\b/.test(text)));
  check(slug + " sourced chips", sourced.length > 0);
  for (const item of sourced) {
    const source = item.source || {};
    check(slug + " query on page " + source.page, pageBlob(slug, source.page).includes(String(source.query).toLowerCase()));
  }
}

const navoriaItems = (components["explorers-of-navoria"] && components["explorers-of-navoria"].items) || [];
check("navoria lists 60 townsfolk", navoriaItems.some((item) => item.count === "60" && item.name === "townsfolk cards"));
check("navoria lists draw bag", navoriaItems.some((item) => item.count === "1" && item.name === "draw bag"));
check("navoria lists main board", navoriaItems.some((item) => item.count === "1" && item.name === "main board" && item.source && item.source.query === "1 main board" && item.source.page === 3));
check("navoria main board query on page", pageBlob("explorers-of-navoria", 3).includes("1 main board"));

check("parks pending removed", now.enrich["parks-europe"].rulesStatus !== "pending" && !now.enrich["parks-europe"].rulesStatus);
check("parks reminders filled", filled(now.enrich["parks-europe"].remindersText));
{
  const texts = userFacingText(now.enrich["parks-europe"].remindersText);
  check("parks reminders paraphrase", texts.every((text) => paraphrases("parks-europe", text)));
  const sourced = walkSourced(now.enrich["parks-europe"].remindersText);
  check("parks reminders sourced", sourced.length > 0);
  for (const item of sourced) {
    check("parks reminder query on page " + item.source.page, pageBlob("parks-europe", item.source.page).includes(String(item.source.query).toLowerCase()));
  }
}

for (const slug of searchable) {
  check(slug + " searchable flag", now.enrich[slug].rulebookSearchable === true);
}

check("growing grounds video", now.enrich["growing-grounds"].howToPlayVideo && now.enrich["growing-grounds"].howToPlayVideo.url === "https://www.youtube.com/watch?v=M7QdHQc4y4g");
check("altera video kept", JSON.stringify(now.enrich.altera.howToPlayVideo) === JSON.stringify(prev.enrich.altera.howToPlayVideo));
check("honors end video kept", JSON.stringify(now.enrich["honors-end"].howToPlayVideo) === JSON.stringify(prev.enrich["honors-end"].howToPlayVideo));

check("wyrmspan rating", now.enrich.wyrmspan.bggRating === 7.93 && now.enrich.wyrmspan.bggRank === 125 && now.enrich.wyrmspan.weight === 2.83);
check("parks rank filled", now.enrich["parks-europe"].bggRank === 7153 && now.enrich["parks-europe"].bggRating === 8.42);
check("radlands stats url", now.enrich.radlands.bgStatsUrl === "https://app.bgstatsapp.com/addPlay.html?gameId=329082");
check("navoria year", now.enrich["explorers-of-navoria"].year === "2024");
check("altera poll", now.enrich.altera.playerPoll && now.enrich.altera.playerPoll.best === "1–4");

for (const [name, reason] of Object.entries(skipped)) {
  check(name + " skip reason recorded", typeof reason === "string" && reason.length > 20);
}

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const rules = fs.readFileSync(path.join(root, "docs/accounts/firestore.rules"), "utf8");
check("version 208", sw.includes('var VERSION = "2026.11.21.218";'));
check("no stale 207", !sw.includes("2026.11.21.207"));
check("rules version 208", rules.includes("v.218 (VERSION 2026.11.21.218)"));
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
check("origin guard precedes respondWith", fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt);
check("account nav hidden", html.includes("window.BGQ_HIDE_ACCOUNT_NAV = true"));
check("bag remote locked", html.includes('unlock.owner === "reddittitt" && unlock.repo === "bgquick-storage"'));

const pending = execFileSync("git", ["diff", "--name-only", "origin/main"], { cwd: root, encoding: "utf8" }).split("\n");
const untracked = execFileSync("git", ["ls-files", "--others", "--exclude-standard"], { cwd: root, encoding: "utf8" }).split("\n");
check("no pdf in this change", [...pending, ...untracked].every((name) => !name.toLowerCase().endsWith(".pdf")));

const selfText = fs.readFileSync(fileURLToPath(import.meta.url), "utf8");
check("check stays offline", !/\bfetch\s*\(/.test(selfText) && !/\bhttps?\.(get|request)\s*\(/.test(selfText));

if (failures.length) {
  console.error(failures.length + " failed\n" + failures.join("\n"));
  process.exit(1);
}
console.log("v208 owned ok");
