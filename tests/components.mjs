/* Component checklists quote their counts from a rulebook file or a BoardGameGeek line.
   VERSION 2026.11.21.234
   Run: node tests/components.mjs */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { extractWiki, norm } from "../scripts/extract-components.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];

function assert(cond, message) {
  if (!cond) failures.push(message);
}

function read(file) {
  return fs.readFileSync(path.join(root, file), "utf8");
}

const NUMBER_WORDS = {
  "1": ["one"],
  "2": ["two"],
  "3": ["three"],
  "4": ["four"],
  "5": ["five"],
  "6": ["six"],
  "7": ["seven"],
  "8": ["eight"],
  "9": ["nine"],
  "10": ["ten"],
  "11": ["eleven"],
  "12": ["twelve"]
};
const NUMBER_WORD_LIST = Object.keys(NUMBER_WORDS).reduce(function (list, key) {
  return list.concat(NUMBER_WORDS[key]);
}, []);

function hasWord(text, word) {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp("(^|[^A-Za-z])" + escaped + "([^A-Za-z]|$)", "i").test(text);
}

function coreName(name) {
  return norm(String(name || "").replace(/\s*\([^)]*\)/g, " "));
}

function quoted(count, line) {
  const text = norm(line);
  const token = norm(count);
  if (!token) return false;
  if (/\d/.test(token)) {
    if (text.includes(token)) return true;
    if ((NUMBER_WORDS[token] || []).some(function (word) { return hasWord(text, word); })) return true;
    if (token === "1" && /^an?\s+/i.test(text) && !/\d/.test(text) && !NUMBER_WORD_LIST.some(function (word) { return hasWord(text, word); })) {
      return true;
    }
    return false;
  }
  return hasWord(text, token);
}

function quotedItem(item) {
  const lines = Array.isArray(item && item.lines) ? item.lines : [];
  const token = norm(item && item.count);
  if (!token) {
    const core = coreName(item && item.name);
    if (!core || !lines.length) return false;
    const blob = lines.map(norm).join(" ").toLowerCase();
    if (blob.indexOf(core.toLowerCase()) === -1) return false;
    return lines.every(function (line) { return !/\d/.test(norm(line)); });
  }
  return quoted(token, lines[0]);
}

function enoughItems(items) {
  if (!Array.isArray(items) || items.length < 1) return false;
  if (items.length >= 2) return true;
  const count = Number(items[0] && items[0].count);
  return Number.isFinite(count) && count > 1;
}

const data = JSON.parse(read("components.json"));
const html = read("index.html");
const match = html.match(/<script id="games-json"[^>]*>([\s\S]*?)<\/script>/);
const catalog = JSON.parse(match[1]);
const mine = new Set();
catalog.names.forEach(function (name) {
  const slug = name.toLowerCase().replace(/[:'"]/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  if (catalog.enrich[slug] && catalog.enrich[slug].mine === true) mine.add(slug);
});

let collection = 0;
let collectionRulebook = 0;
let collectionBgg = 0;
let others = 0;
Object.keys(data).forEach(function (slug) {
  const entry = data[slug];
  assert(entry.source === "rulebook" || entry.source === "bgg", slug + " source");
  assert(enoughItems(entry.items), slug + " items");
  if (entry.source === "bgg") {
    assert(/BoardGameGeek/.test(entry.label), slug + " bgg label");
    assert(/^\d+$/.test(entry.bggId), slug + " bgg id");
  } else {
    assert(entry.origin.indexOf("rulebooks/") === 0, slug + " origin");
    const book = JSON.parse(read(entry.origin));
    const lines = new Set();
    book.pages.forEach(function (page) {
      (page.lines || []).forEach(function (line) { lines.add(norm(line)); });
    });
    entry.items.forEach(function (item) {
      item.lines.forEach(function (line) {
        assert(lines.has(norm(line)), slug + " line not in rulebook: " + line.slice(0, 80));
      });
    });
  }
  entry.items.forEach(function (item) {
    assert(quotedItem(item), slug + " count " + item.count + " not quoted");
    assert(!/\bCody\b/.test(item.name), slug + " names a person");
  });
  if (mine.has(slug)) {
    collection += 1;
    if (entry.source === "rulebook") collectionRulebook += 1;
    else collectionBgg += 1;
  } else {
    others += 1;
  }
});

assert(data.cascadia && data.cascadia.source === "rulebook", "cascadia rulebook");
assert(data.cascadia.items.some(function (item) { return item.count === "85" && /Habitat Tiles/.test(item.name); }), "cascadia 85");
assert(data.hive.expansions["Hive: The Mosquito"].items.some((item) => item.count === "1" && item.name === "white Mosquito" && item.expansion[0] === "Hive: The Mosquito"), "hive mosquito tile");
assert(data["blood-rage"].source === "bgg" && data["blood-rage"].expansions["Blood Rage: Mystics of Midgard"].items.some((item) => item.count === "10" && /Mystic miniatures/.test(item.name)), "blood rage mystics");
assert(data["war-of-the-ring-second-edition"].expansions["War of the Ring: Lords of Middle-earth"].items.some((item) => item.count === "8" && item.name === "plastic figures"), "lords figures");
assert(data["mage-knight-board-game"].expansions["Mage Knight Board Game: Krang Character Expansion"].bggId === "144763", "krang component list");
assert(data["mage-knight-board-game"].expansions["Mage Knight Board Game: Shades of Tezla Expansion"].items.some((item) => item.count === "24" && item.name === "Faction Tokens"), "tezla faction tokens");
assert(data.azul && data.azul.source === "bgg", "azul is the bgg fallback");
assert(/BoardGameGeek/.test(data.azul.label), "azul labeled");
assert(!data["archduke"], "no checklist without a source");
assert(data["sky-team"] && data["sky-team"].source === "rulebook", "sky-team checklist");
assert(collection > 0 && others > 0, "both groups");

const wiki = extractWiki("<p><strong>Components</strong></p><ul><li>85 Habitat Tiles</li><li>1 Cloth Bag</li><li>5 Starter tiles</li></ul><p>FAQ</p><ul><li>9 Ignore this</li></ul>");
assert(wiki && wiki.items.length === 3, "wiki parser stops at the next section");
assert(wiki.items[0].count === "85" && wiki.items[0].name === "Habitat Tiles", "wiki count");
assert(quotedItem({ count: "", name: "Game board", lines: ["Game board"] }), "empty count quotes the name");
assert(!quotedItem({ count: "", name: "Game board", lines: ["84 pieces"] }), "empty count rejects a missing name");
assert(!quotedItem({ count: "", name: "Score Markers", lines: ["14 Score Markers"] }), "empty count rejects a digit line");
assert(quoted("1", "A white king"), "count 1 accepts a leading article");
assert(!quoted("1", "58 cards, 6 game aids, a rulebook."), "count 1 rejects a mid-line article");
assert(quoted("2", "The game consists of two 58-card decks. Each"), "count 2 accepts two");
assert(enoughItems([{ count: "2", name: "58-card decks" }]), "one item allowed when count is above 1");
assert(!enoughItems([{ count: "1", name: "Rulebook" }]), "one item rejected when count is 1");
assert(!enoughItems([{ count: "", name: "Game board" }]), "one uncounted item is rejected");

const sw = read("sw.js");
assert(/var VERSION = "2026\.11\.21\.234";/.test(sw), "service worker version");
assert(sw.includes("./components.json"), "components.json is a shell file");
const fetchAt = sw.indexOf('addEventListener("fetch"');
const originAt = sw.indexOf("url.origin !== self.location.origin", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
assert(originAt > fetchAt && originAt < respondAt, "cross-origin still returns first");
assert(html.includes("bgqPieces:") && html.includes('class="piece-check"') === false && html.includes("piece-check"), "checklist hook");
assert(html.includes("From BoardGameGeek."), "bgg label is shown");
const pieceStart = html.indexOf("function loadPieceCatalog");
const pieceEnd = html.indexOf("function paintExpansionGuide", pieceStart);
const pieceBlock = pieceStart > 0 ? html.slice(pieceStart, pieceEnd > pieceStart ? pieceEnd : pieceStart + 20000) : "";
assert(pieceBlock.includes("function mountPieceCheck"), "piece-check renderer");
assert(!/\bCody\b/.test(pieceBlock), "checklist renderer does not name the owner");
assert(!html.includes("Owned by"), "no Owned by line");

console.log(JSON.stringify({
  collection: collection,
  collectionRulebook: collectionRulebook,
  collectionBgg: collectionBgg,
  others: others,
  failures: failures.length
}, null, 2));
if (failures.length) {
  console.error(failures.slice(0, 30).join("\n"));
  process.exit(1);
}
