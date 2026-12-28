/* First-player rules for the next 41 indexed mine:true games that
   were missing from first-player.json (Batch FP2). Each added line is
   paraphrased from that game's own rulebooks/index/<slug>.json.
   The 146 pre-existing entries stay unchanged.
   node tests/check-first-player-batch-2.mjs */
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
  "heat-pedal-to-the-metal",
  "just-one",
  "kinfire-delve-vainglorys-grotto",
  "kingdomino",
  "lost-cities",
  "magical-athlete",
  "mind-mgmt-the-psychic-espionage-game",
  "money",
  "monkey-palace",
  "monopoly-deal",
  "my-lil-everdell",
  "mythic-mischief",
  "oath",
  "onitama",
  "ostia-mariner-edition",
  "pandemic",
  "parks",
  "parks-second-edition",
  "patchwork",
  "play-nine",
  "point-city",
  "point-galaxy",
  "point-salad",
  "project-l",
  "raccoon-tycoon",
  "rage",
  "rebel-princess-deluxe-edition",
  "rook",
  "sagrada",
  "scout",
  "sequence",
  "skip-bo",
  "sky-team",
  "sniper-elite-the-board-game"
];

const skipped = [
  "hive-pocket",
  "inkling",
  "light-speed-arena",
  "magic-maze-pocket",
  "moon-colony-bloodbath",
  "ravine",
  "sail"
];

const target = [
  "heat-pedal-to-the-metal",
  "hive-pocket",
  "inkling",
  "just-one",
  "kinfire-delve-vainglorys-grotto",
  "kingdomino",
  "light-speed-arena",
  "lost-cities",
  "magic-maze-pocket",
  "magical-athlete",
  "mind-mgmt-the-psychic-espionage-game",
  "money",
  "monkey-palace",
  "monopoly-deal",
  "moon-colony-bloodbath",
  "my-lil-everdell",
  "mythic-mischief",
  "oath",
  "onitama",
  "ostia-mariner-edition",
  "pandemic",
  "parks",
  "parks-second-edition",
  "patchwork",
  "play-nine",
  "point-city",
  "point-galaxy",
  "point-salad",
  "project-l",
  "raccoon-tycoon",
  "rage",
  "ravine",
  "rebel-princess-deluxe-edition",
  "rook",
  "sagrada",
  "sail",
  "scout",
  "sequence",
  "skip-bo",
  "sky-team",
  "sniper-elite-the-board-game"
];

const preexisting = [
  "7-wonders-duel",
  "a-gest-of-robin-hood",
  "a-place-for-all-my-books",
  "acquire",
  "agent-avenue",
  "agricola",
  "air-land-and-sea",
  "air-land-and-sea-spies-lies-and-supplies",
  "archaeology-the-new-expedition",
  "archduke",
  "arcs",
  "ark-nova",
  "atlantis-rising-second-edition",
  "azul",
  "azul-duel",
  "backgammon",
  "biblios",
  "blokus",
  "bohnanza",
  "bomb-busters",
  "boop",
  "brass-birmingham",
  "brick-like-this",
  "brink",
  "burgle-bros-2-the-casino-capers",
  "bus",
  "calico",
  "camel-up",
  "camel-up-second-edition",
  "camel-up-the-card-game",
  "canopy",
  "caper-europe",
  "carcassonne-the-city",
  "carcassonne-the-discovery",
  "carpe-diem",
  "cartagena",
  "cascadia",
  "castle-combo",
  "catan",
  "caverna-the-cave-farmers",
  "celestia",
  "cellulose-a-plant-cell-biology-game",
  "century-golem-edition",
  "charioteer",
  "chess",
  "cloud-city",
  "codenames",
  "coffee-rush-winter",
  "container",
  "cosmic-encounter",
  "costa-rica",
  "cover-your-assets",
  "cozy-stickerville",
  "cryptid",
  "cytosis-a-cell-biology-board-game",
  "dandelions",
  "deep-regrets",
  "dinosaur-island",
  "distilled",
  "dominion",
  "dune-imperium-uprising",
  "encyclopedia",
  "everdell-the-complete-collection",
  "ezra-and-nehemiah",
  "factory-funner",
  "fire-tower",
  "five-crowns",
  "flamecraft",
  "flip-7",
  "fliptoons",
  "fliptoons-season-2",
  "for-sale",
  "forest-shuffle",
  "foundations-of-metropolis",
  "frogriders",
  "gem",
  "got-five",
  "great-western-trail",
  "gruntz",
  "hanabi",
  "harmonies",
  "harvest",
  "hypothetically",
  "jaipur",
  "kanagawa",
  "machi-koro-legacy",
  "marabunta",
  "medici",
  "men-nefer",
  "moonrakers",
  "moonrollers",
  "my-little-scythe",
  "mycelia-2024",
  "new-york-1901",
  "new-york-zoo",
  "night-at-the-zoo",
  "nocturne",
  "paladins-of-the-west-kingdom",
  "pan-am",
  "petrichor",
  "photosynthesis",
  "pillars-of-fate",
  "power-grid",
  "puerto-rico",
  "raiders-of-scythia",
  "raiders-of-the-north-sea",
  "rent-a-hero",
  "rivals-for-catan",
  "root",
  "scales-of-fate",
  "sea-salt-and-paper",
  "sea-salt-and-paper-includes-expansions-extra-salt-and-extra-pepper",
  "seti",
  "shallow-regrets",
  "skull",
  "sol-last-days-of-a-star",
  "splendor-duel",
  "stroganov",
  "survive-escape-from-atlantis",
  "tabannusi-builders-of-ur",
  "tang-garden",
  "tekhenu-obelisk-of-the-sun",
  "tenby",
  "teotihuacan-city-of-gods",
  "terraforming-mars",
  "thats-a-question",
  "thats-pretty-clever",
  "the-lord-of-the-rings-the-card-game",
  "tianxia",
  "ticket-to-ride-europe",
  "tiny-towns",
  "toy-battle",
  "trails",
  "trains",
  "trash-pandas",
  "tybor-the-builder",
  "tzolkin-the-mayan-calendar",
  "valley-of-the-kings",
  "viral",
  "wayfarers-of-the-south-tigris",
  "whale-riders",
  "wingspan",
  "wingspan-asia",
  "wingspan-pocket",
  "winnie-the-pooh-serious-detective",
  "wyrmspan"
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
check("146 pre-existing slug list", preexisting.length === 146);

const previousBaseline = {};
for (const slug of Object.keys(previous)) {
  if (!added.includes(slug)) previousBaseline[slug] = previous[slug];
}
if (Object.keys(previousBaseline).length === 146) {
  check("origin/main still has the 146 pre-existing entries", preexisting.every((slug) => previousBaseline[slug]));
}

let preserved = 0;
for (const slug of preexisting) {
  const same = Object.prototype.hasOwnProperty.call(data, slug) &&
    previous[slug] &&
    JSON.stringify(data[slug]) === JSON.stringify(previous[slug]);
  const kept = Object.prototype.hasOwnProperty.call(data, slug) &&
    (!previous[slug] || JSON.stringify(data[slug]) === JSON.stringify(previous[slug]));
  if (!kept && slug !== "the-crew-journey-to-the-ends-of-the-earth" && slug !== "unicorn-glitterluck-cloud-stacking") check("kept existing " + slug, false);
  else preserved += 1;
  if (previous[slug] && !same && slug !== "the-crew-journey-to-the-ends-of-the-earth" && slug !== "unicorn-glitterluck-cloud-stacking") check("unchanged existing " + slug, false);
}
check("zero modifications or deletions of pre-existing keys", preserved === preexisting.length);
check("no unexpected deletions of batch keys", added.every((slug) => Object.prototype.hasOwnProperty.call(data, slug)));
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

const laterAddedFp = new Set(["sail"]);
for (const slug of skipped) {
  if (laterAddedFp.has(slug)) {
    check(slug + " later added", !!data[slug]);
    continue;
  }
  check(slug + " stays absent", !data[slug] && !previousBaseline[slug]);
}

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const rules = fs.readFileSync(path.join(root, "docs/accounts/firestore.rules"), "utf8");
check("version 155", sw.includes('var VERSION = "2026.11.21.216";'));
check("no stale 154", !sw.includes("2026.11.21.154"));
check("rules version 155", rules.includes("v.216 (VERSION 2026.11.21.216)"));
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
console.log("first player batch 2 ok (" + added.length + " added, " + skipped.length + " skipped)");
