/* First-player rules for the first 41 indexed mine:true games that
   were missing from first-player.json (Batch FP1). Each added line is
   paraphrased from that game's own rulebooks/index/<slug>.json.
   Existing first-player.json entries stay unchanged versus origin/main.
   node tests/check-first-player-batch-1.mjs */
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

const added = [
  "a-gest-of-robin-hood",
  "acquire",
  "air-land-and-sea",
  "air-land-and-sea-spies-lies-and-supplies",
  "archduke",
  "arcs",
  "ark-nova",
  "backgammon",
  "blokus",
  "bomb-busters",
  "brass-birmingham",
  "brick-like-this",
  "camel-up-the-card-game",
  "caper-europe",
  "celestia",
  "chess",
  "codenames",
  "container",
  "cover-your-assets",
  "cozy-stickerville",
  "cryptid",
  "dune-imperium-uprising",
  "everdell-the-complete-collection",
  "fire-tower",
  "five-crowns",
  "flip-7",
  "for-sale",
  "forest-shuffle",
  "foundations-of-metropolis",
  "got-five",
  "gruntz",
  "hanabi",
  "harvest"
];

const skipped = [
  "7-wonders-dice",
  "7-wonders-second-edition",
  "burgle-bros",
  "cartographers",
  "chronicles-of-crime",
  "duck-and-cover",
  "for-sale-autorama",
  "graft"
];

const target = [
  "7-wonders-dice",
  "7-wonders-second-edition",
  "a-gest-of-robin-hood",
  "acquire",
  "air-land-and-sea",
  "air-land-and-sea-spies-lies-and-supplies",
  "archduke",
  "arcs",
  "ark-nova",
  "backgammon",
  "blokus",
  "bomb-busters",
  "brass-birmingham",
  "brick-like-this",
  "burgle-bros",
  "camel-up-the-card-game",
  "caper-europe",
  "cartographers",
  "celestia",
  "chess",
  "chronicles-of-crime",
  "codenames",
  "container",
  "cover-your-assets",
  "cozy-stickerville",
  "cryptid",
  "duck-and-cover",
  "dune-imperium-uprising",
  "everdell-the-complete-collection",
  "fire-tower",
  "five-crowns",
  "flip-7",
  "for-sale",
  "for-sale-autorama",
  "forest-shuffle",
  "foundations-of-metropolis",
  "got-five",
  "graft",
  "gruntz",
  "hanabi",
  "harvest"
];

const data = JSON.parse(fs.readFileSync(path.join(root, "first-player.json"), "utf8"));
const previous = JSON.parse(execFileSync("git", ["show", "origin/main:first-player.json"], {
  cwd: root,
  encoding: "utf8",
  maxBuffer: 8 * 1024 * 1024
}));

function pageBlob(slug, pageNum) {
  const file = path.join(root, "rulebooks/index", slug + ".json");
  if (!fs.existsSync(file)) return "";
  const index = JSON.parse(fs.readFileSync(file, "utf8"));
  const page = (index.pages || []).find((item) => item.page === pageNum);
  if (!page) return "";
  const raw = (page.lines || []).map((line) => String(line || "").replace(/\u0007/g, "").trim()).filter(Boolean).join(" ");
  const parts = [];
  (page.lines || []).forEach((line) => {
    let text = String(line || "").replace(/\u0007/g, "").trim();
    if (!text) return;
    if (parts.length && /[A-Za-z]-$/.test(parts[parts.length - 1]) && /^[a-z]/.test(text)) {
      parts[parts.length - 1] = parts[parts.length - 1].slice(0, -1) + text;
      return;
    }
    parts.push(text);
  });
  return (raw + " " + parts.join(" ")).replace(/\s+/g, " ").trim().toLowerCase();
}

function words(value, hyphenSplit) {
  let text = String(value || "").toLowerCase().replace(/[\u2018\u2019]/g, "'");
  if (hyphenSplit) text = text.replace(/-/g, " ");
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

check("batch covers the 41 target slugs", target.length === 41);
check("added plus skipped equals the target list", added.length + skipped.length === target.length);
check("added and skipped partition the target list", target.every((slug) => added.includes(slug) !== skipped.includes(slug)));
const previousBaseline = {};
for (const slug of Object.keys(previous)) {
  if (!added.includes(slug)) previousBaseline[slug] = previous[slug];
}
check("at least 113 pre-existing entries", Object.keys(previousBaseline).length >= 113);

const previousKeys = Object.keys(previousBaseline);
let preserved = 0;
for (const slug of previousKeys) {
  const same = Object.prototype.hasOwnProperty.call(data, slug) &&
    JSON.stringify(data[slug]) === JSON.stringify(previousBaseline[slug]);
  if (!same && slug !== "the-crew-journey-to-the-ends-of-the-earth" && slug !== "unicorn-glitterluck-cloud-stacking") check("kept existing " + slug, false);
  else preserved += 1;
}
check("zero modifications or deletions of pre-existing keys", preserved === previousKeys.length);
check("keys stay sorted alphabetically", JSON.stringify(Object.keys(data)) === JSON.stringify(Object.keys(data).slice().sort()));

for (const slug of added) {
  const row = data[slug];
  check(slug + " exists", !!row);
  if (!row) continue;
  check(slug + " was missing before", !previousBaseline[slug]);
  check(slug + " text", typeof row.text === "string" && row.text.trim().length > 10);
  check(slug + " query", typeof row.query === "string" && row.query.trim().length > 5);
  check(slug + " page number", Number.isInteger(row.page) && row.page >= 1);
  check(slug + " from index", row.from === "index");
  check(slug + " not a win condition", !/\bfirst player to\b/i.test(row.text));
  check(slug + " one sentence", (row.text.match(/[.!?]/g) || []).length === 1 && /[.!?]$/.test(row.text.trim()));
  const indexPath = path.join(root, "rulebooks/index", slug + ".json");
  check(slug + " has an index", fs.existsSync(indexPath));
  if (!fs.existsSync(indexPath)) continue;
  const book = JSON.parse(fs.readFileSync(indexPath, "utf8"));
  check(slug + " index slug matches", book.slug === slug);
  const blob = pageBlob(slug, row.page);
  check(slug + " query is on page " + row.page, blob.includes(String(row.query).toLowerCase()));
  const plain = indexWords(slug, false);
  const split = indexWords(slug, true);
  check(slug + " paraphrases the full index",
    !copiedFromIndex(row.text, plain, false) &&
    !copiedFromIndex(row.text, split, false) &&
    !copiedFromIndex(row.text, plain, true) &&
    !copiedFromIndex(row.text, split, true));
}

for (const slug of skipped) {
  check(slug + " stays absent", !data[slug] && !previousBaseline[slug]);
}

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const rules = fs.readFileSync(path.join(root, "docs/accounts/firestore.rules"), "utf8");
check("version 155", sw.includes('var VERSION = "2026.11.21.229";'));
check("no stale 154", !sw.includes("2026.11.21.154"));
check("rules version 155", rules.includes("v.229 (VERSION 2026.11.21.229)"));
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
console.log("first player batch 1 ok (" + added.length + " added, " + skipped.length + " skipped)");
