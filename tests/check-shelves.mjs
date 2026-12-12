/* Friends' shelves. Run: node tests/check-shelves.mjs */
import { createHash } from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
  OWNER_NAMES,
  catalogMatch,
  cleanCustomGame,
  diffShelf,
  foldShelfText,
  normalizeShelf,
  searchCatalog,
  seedFromOwners,
  applyImport,
  importErrorMessage,
  importPreviewText,
  importRemovalCount,
  matchImport,
  shelfErrorMessage,
  useCatalog,
  validBggUsername
} from "../shelves-core.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];
const OWNERS_HASH = "96ef42574efed139f9e51d2ef987e4426ee9e93254d9c2058b4ad71e5235ca88";
const RAW_OWNERS_HASH = "afc94ca1124cc3c57b341dc512c70e0055886bc15809676d10f8d61446c23186";

function assert(cond, message) {
  if (!cond) failures.push(message);
}

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function slugify(value) {
  return String(value).toLowerCase().replace(/[:'"]/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function matchBlock(rules, header) {
  const start = rules.indexOf(header);
  if (start < 0) return "";
  let i = start + header.length;
  while (i < rules.length && rules[i] !== "{") i += 1;
  let depth = 0;
  for (; i < rules.length; i++) {
    if (rules[i] === "{") depth += 1;
    else if (rules[i] === "}") {
      depth -= 1;
      if (depth === 0) return rules.slice(start, i + 1);
    }
  }
  return "";
}

assert(cleanCustomGame("  Hello   World  ") === "Hello World", "collapse spaces");
assert(cleanCustomGame("a") === "a", "one character");
assert(cleanCustomGame("x".repeat(60)) === "x".repeat(60), "60 characters");
assert(cleanCustomGame("x".repeat(61)) === "", "61 characters");
assert(cleanCustomGame("") === "", "empty");
assert(cleanCustomGame("   ") === "", "blank");
assert(cleanCustomGame(null) === "", "null");
assert(cleanCustomGame("bad\nname") === "", "newline");
assert(cleanCustomGame("bad\u0000name") === "", "null char");
assert(cleanCustomGame("<b>Hi</b>") === "bHi/b", "strip brackets");
assert(cleanCustomGame("<img src=x onerror=alert(1)>") === "img src=x onerror=alert(1)", "strip tag brackets");
assert(cleanCustomGame("  <b> Hi </b>  ") === "b Hi /b", "trim after strip");

const known = new Set([230802, 173346, 13]);
const normalized = normalizeShelf({
  firstName: " Nia ",
  owned: [230802, "nope", 999999999, 230802, 1.5, 173346, true, null],
  custom: ["Picnic game", "x".repeat(5000), 42, "  Hive  ", "hive", "bad\nname", "<img src=x onerror=alert(1)>"]
}, known);
assert(normalized.firstName === "Nia", "normalized name " + normalized.firstName);
assert(normalized.owned.join(",") === "230802,173346", "normalized owned " + normalized.owned.join(","));
assert(normalized.custom.join("|") === "Picnic game|Hive|img src=x onerror=alert(1)", "normalized custom " + normalized.custom.join("|"));
assert(normalizeShelf({ firstName: "Ada@home", owned: [], custom: [] }, known).firstName === "", "drop a name with an at sign");

const manyIds = [];
const manyKnown = {};
for (let n = 1; n <= 1001; n++) {
  manyIds.push(n);
  manyKnown[n] = true;
}
assert(normalizeShelf({ owned: manyIds, custom: [] }, manyKnown).owned.length === 1000, "owned cap");
const manyCustom = [];
for (let n = 1; n <= 201; n++) manyCustom.push("Game " + n);
assert(normalizeShelf({ owned: [], custom: manyCustom }, known).custom.length === 200, "custom cap");

const diff = diffShelf(
  { owned: [1, 2], custom: ["A"] },
  { owned: [2, 3], custom: ["A", "B"] }
);
assert(diff.ownedAdd.join(",") === "3", "owned add");
assert(diff.ownedRemove.join(",") === "1", "owned remove");
assert(diff.customAdd.join(",") === "B", "custom add");
assert(diff.customRemove.length === 0, "custom remove");

assert(validBggUsername("abc") === "abc", "username abc");
assert(validBggUsername("A_b-c.d") === "A_b-c.d", "username punctuation");
assert(validBggUsername("two words") === "two words", "username two words");
assert(validBggUsername("z".repeat(30)) === "z".repeat(30), "username 30");
assert(!validBggUsername(""), "username empty");
assert(!validBggUsername("ab"), "username short");
assert(!validBggUsername("z".repeat(31)), "username long");
assert(!validBggUsername("a&b") && !validBggUsername("a/b") && !validBggUsername("a?x=1"), "username symbols");
assert(!validBggUsername("a%20b") && !validBggUsername("a\nb") && !validBggUsername("<script>"), "username encoded");
assert(!validBggUsername(" zz") && !validBggUsername("zz ") && !validBggUsername("two  words"), "username spaces");

const importCatalog = { 13: { name: "Catan" }, 230802: { name: "Azul" } };
const importShelf = { owned: [230802], custom: ["Picnic game", "Keep me"] };
const importRows = [
  { bggId: 230802, name: "Azul" },
  { bggId: 13, name: "Catan" },
  { bggId: 152959, name: "Settlers" },
  { bggId: 999001, name: "Picnic game" },
  { bggId: 999002, name: "Zebra" },
  { bggId: "nope", name: "Nope" },
  { bggId: -4, name: "Negative" },
  { bggId: 999003, name: "<img src=x onerror=alert(1)>" },
  { bggId: 999004, name: "x".repeat(5000) },
  { bggId: 999002, name: "Zebra again" },
  { bggId: 999005, name: "Azul" }
];
const imported = matchImport(importRows, importCatalog, importShelf, { owned: 1000, custom: 200 });
assert(imported.found === 7, "import found " + imported.found);
assert(imported.catalog === 2 && imported.catalogNew === 1, "import catalog " + imported.catalog + " " + imported.catalogNew);
assert(imported.ownedAdd.join(",") === "13", "alias maps to catan");
assert(imported.custom === 3 && imported.customNew === 2, "import custom " + imported.custom + " " + imported.customNew);
assert(imported.customAdd.join("|") === "Zebra|img src=x onerror=alert(1)", "custom adds " + imported.customAdd.join("|"));
assert(imported.customOverflow === 0, "no overflow");
const tight = matchImport(
  [{ bggId: 1, name: "One" }, { bggId: 2, name: "Two" }, { bggId: 3, name: "Three" }, { bggId: 4, name: "Four" }],
  { 1: { name: "One" } },
  { owned: [1], custom: ["Kept"] },
  { owned: 2, custom: 2 }
);
assert(tight.catalogNew === 0 && tight.customNew === 1 && tight.customOverflow === 2, "room left " + JSON.stringify(tight));
assert(importPreviewText(tight).includes("2 won't fit") && importPreviewText(tight).includes("2 extra games"), "preview overflow");
assert(importPreviewText({ found: 0 }).includes("no owned games"), "empty preview");
const added = applyImport(importShelf, imported, "add");
assert(added.owned.join(",") === "230802,13", "merge owned");
assert(added.custom[0] === "Picnic game" && added.custom.indexOf("Keep me") !== -1 && added.custom.indexOf("Zebra") !== -1, "merge custom");
const replaced = applyImport(importShelf, imported, "replace");
assert(replaced.owned.join(",") === "230802,13", "replace owned");
assert(replaced.custom.indexOf("Keep me") === -1 && replaced.custom.indexOf("Zebra") !== -1, "replace custom");
assert(importRemovalCount(importShelf, imported) === 1, "one hand-added game removed");
assert(importErrorMessage("not_configured") === "Importing from BGG isn't switched on yet.", "not configured copy");
assert(importErrorMessage("bgg_denied") === "BGG didn't accept the request. Please tell Cody.", "denied copy");
assert(!importErrorMessage("permission-denied").includes("40") && !importErrorMessage("permission-denied").includes("200"), "import errors hide the cap");

assert(shelfErrorMessage("permission-denied") === "Shelves aren't switched on yet. Please try again later.", "permission copy");
assert(shelfErrorMessage("resource-exhausted") === "BGQuick has hit its free daily limit. Please try again tomorrow.", "quota copy");
assert(shelfErrorMessage("unavailable") === "Can't reach the shelf service. Check your connection.", "network copy");
assert(!shelfErrorMessage("permission-denied").includes("permission-denied"), "permission copy hides the code");
assert(shelfErrorMessage("nope") === "Can't reach the shelf service. Check your connection.", "unknown code");

const html = read("index.html");
const jsonStart = html.indexOf('<script id="games-json"');
const json = JSON.parse(html.slice(html.indexOf(">", jsonStart) + 1, html.indexOf("</script>", jsonStart)));
const ownerNames = ["Cody", "Zeek", "Tim", "John", "Ryan", "Andrew"];
assert(JSON.stringify(OWNER_NAMES) === JSON.stringify(ownerNames), "owner names");
assert(html.includes('var OWNER_NAMES = ["Cody", "Zeek", "Tim", "John", "Ryan", "Andrew"];'), "OWNER_NAMES literal");
const map = json.ownersByBggId || {};

function ownersFor(id) {
  const row = map[String(id || "")];
  return Array.isArray(row) ? row.slice() : [];
}
function orderOwners(list) {
  return ownerNames.filter(function (name) { return list.includes(name); });
}

const games = [];
const ids = new Set();
for (const name of json.names) {
  const slug = slugify(name);
  const game = Object.assign({ name: name, slug: slug }, json.enrich[slug] || {});
  let gathered = ownersFor(game.bggId);
  if (String(game.bggId) === "13") gathered = gathered.concat(ownersFor("152959"));
  if (game.unowned === true) {
    /* cited, not owned */
  } else if (game.mine === true || (game.mine !== true && game.group !== true)) {
    if (!gathered.includes("Cody")) gathered.push("Cody");
  }
  game.owners = orderOwners(gathered);
  const id = Number(game.bggId);
  assert(Number.isFinite(id) && Math.floor(id) === id, name + " bggId");
  assert(!ids.has(id), "duplicate bggId " + id);
  ids.add(id);
  games.push(game);
}
assert(json.names.length === 861, "catalog size " + json.names.length);
assert(ids.size === 861, "unique ids " + ids.size);
assert(Object.keys(json.enrich).length === 861, "enrich size");

const ownersMap = {};
games.forEach(function (game) { ownersMap[game.slug] = game.owners; });
const ownersHash = createHash("sha256").update(JSON.stringify(ownersMap)).digest("hex");
assert(ownersHash === OWNERS_HASH, "computed owners changed " + ownersHash);
const raw = {};
Object.keys(map).sort().forEach(function (key) { raw[key] = map[key]; });
const rawHash = createHash("sha256").update(JSON.stringify(raw)).digest("hex");
assert(rawHash === RAW_OWNERS_HASH, "ownersByBggId changed " + rawHash);

useCatalog(games);
const zeek = seedFromOwners("Zeek");
const zeekExpected = games.filter(function (game) { return game.owners.includes("Zeek"); });
assert(zeek.map(function (game) { return game.slug; }).join("|") === zeekExpected.map(function (game) { return game.slug; }).join("|"), "Zeek seed");
assert(seedFromOwners("Alex").length === 0, "Alex seed");
assert(seedFromOwners("Nobody", games).length === 0, "unknown seed");
assert(seedFromOwners("Zeek", games).length === zeekExpected.length, "Zeek seed with games");

const duel = searchCatalog(games, "7 WONDERS duel");
assert(duel.some(function (game) { return game.slug === "7-wonders-duel"; }), "find 7 Wonders Duel");
const pax = searchCatalog(games, "pax-pamir");
assert(pax.some(function (game) { return game.name === "Pax Pamir"; }), "find Pax Pamir");
assert(pax.some(function (game) { return game.name === "Pax Pamir: Second Edition"; }), "find Pax Pamir second edition");
assert(searchCatalog([{ name: "Café", slug: "cafe", bggId: 1 }], "cafe").length === 1, "diacritics");
assert(searchCatalog(games, "").length === 0, "empty search");
assert(catalogMatch(games, "azul").name === "Azul", "catalog match");
assert(catalogMatch(games, "not a real game") == null, "catalog miss");
assert(catalogMatch(games, "barony") == null, "unowned barony is not a shelf match");
assert(!searchCatalog(games, "barony").some(function (game) { return game.slug === "barony" || game.unowned === true; }), "unowned games stay out of shelf search");
assert(seedFromOwners("Cody", games).every(function (game) { return game.unowned !== true; }), "unowned games stay out of the shelf seed");
assert(read("index.html").includes('game.unowned !== true'), "shelves page omits unowned games");
assert(foldShelfText("7 Wonders: Duel") === "7 wonders duel", "fold punctuation");

const rules = read("docs/accounts/firestore.rules");
const v87 = read("tests/fixtures/firestore-rules-v87.txt");
const v95Candidates = [
  "/cursor/stores/bot/briefs/firestore-v95.rules",
  "/workspace/board-games/plans/firestore-v95.rules"
];
const v95Brief = v95Candidates.find(function (candidate) { return fs.existsSync(candidate); });
const v97Candidates = [
  "/cursor/stores/bot/briefs/firestore-v97.rules",
  "/workspace/board-games/plans/firestore-v97.rules"
];
const v97Brief = v97Candidates.find(function (candidate) { return fs.existsSync(candidate); });
const statsBrief = "/cursor/stores/bot/briefs/accounts-firestore-stats.rules";
const legacyBrief = "/cursor/stores/bot/briefs/accounts-firestore.rules";
const briefRules = v97Brief || v95Brief || (fs.existsSync(statsBrief) ? statsBrief : legacyBrief);
function rulesCapNormalized(text) {
  return text
    .replace(/d\.custom\.size\(\) <= \d+/, "d.custom.size() <= CAP")
    .replace("VERSION 2026.11.21.96", "VERSION 2026.11.21.97")
    .replace("function claimShape(d)", "function claimShape(d, listUid)")
    .replace(/claimShape\(request\.resource\.data\)/g, "claimShape(request.resource.data, listUid)");
}
if (fs.existsSync(briefRules)) {
  const briefText = fs.readFileSync(briefRules, "utf8");
  if (rules.includes("match /voteEvents/")) {
    ["match /allowlist/{email}", "match /users/{uid}", "match /shelves/{uid}", "match /stats/{uid}", "match /giftLists/{uid}", "match /giftClaims/{listUid}"].forEach(function (header) {
      if (!briefText.includes(header)) return;
      assert(matchBlock(rulesCapNormalized(rules), header) === matchBlock(rulesCapNormalized(briefText), header), header + " differs from the brief");
    });
  } else {
    assert(rulesCapNormalized(rules) === rulesCapNormalized(briefText), "rules differ from the brief copy beyond the custom cap");
  }
}
assert(rules.includes("d.custom.size() <= 200"), "custom cap is 200");
assert(!rules.includes("d.custom.size() <= 40"), "old custom cap");
assert(matchBlock(rules, "match /allowlist/{email}") === matchBlock(v87, "match /allowlist/{email}"), "allowlist block changed");
assert(matchBlock(rules, "match /users/{uid}") === matchBlock(v87, "match /users/{uid}"), "users block changed");
const shelvesBlock = matchBlock(rules, "match /shelves/{uid}");
assert(shelvesBlock.includes("allow list: if approved() && request.query.limit <= 50;"), "list limit");
assert((shelvesBlock.match(/allow list:/g) || []).length === 1, "one list rule");
const beforeCatchAll = rules.slice(0, rules.lastIndexOf("match /")).replace(/allow read,\s*write:\s*if false;/g, "");
assert(!/allow\s+write\b/.test(beforeCatchAll), "allow write");
assert(!/allow\s+read\b/.test(beforeCatchAll), "allow read");
assert(!/delete:\s*if\s+true/.test(rules), "delete true");
assert((rules.match(/allow get: if true;/g) || []).length === 1, "one public vote-page read");
assert(!/\bif\s+true\b/.test(rules.replace("allow get: if true;", "")), "if true");
assert(shelvesBlock.includes("allow create: if approved()"), "create approved");
assert(shelvesBlock.includes("allow update: if approved()"), "update approved");
assert((shelvesBlock.match(/request\.auth\.uid == uid/g) || []).length >= 2, "shelf uid");
assert(shelvesBlock.includes("request.resource.data.createdAt == resource.data.createdAt"), "createdAt unchanged");
assert(rules.includes("hasOnly(['firstName', 'owned', 'custom', 'createdAt', 'updatedAt'])"), "shelf fields");
assert(rules.includes("d.firstName == shelfName()"), "shelf name");
assert(!rules.includes("entry.get('firstName', null) != null"), "blank allowlist firstName is not treated as present");
assert(rules.includes("validFirstName(entry.firstName)"), "invalid allowlist firstName is absent");
assert(rules.includes("entry.keys().hasAll(['firstName'])"), "missing allowlist firstName is absent");
assert(rules.includes("name.size() >= 1"), "validFirstName still rejects an empty name");
const lastAt = rules.lastIndexOf("match /");
assert(rules.slice(lastAt).startsWith("match /{document=**}"), "catch-all last");

const shelvesJs = read("shelves.js");
assert(!shelvesJs.includes("onSnapshot"), "onSnapshot");
assert(!shelvesJs.includes("localStorage") && !shelvesJs.includes("sessionStorage") && !/\bcaches\b/.test(shelvesJs), "shelf storage");
assert((shelvesJs.match(/\bgetDocs\b/g) || []).length === 1, "one getDocs");
assert(!shelvesJs.includes("innerHTML"), "innerHTML");
const sw = read("sw.js");
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
assert(fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt, "origin guard");
["gstatic.com", "googleapis.com", "firebaseapp.com", "accounts.google.com"].forEach(function (host) {
  assert(!sw.includes(host), "sw.js names " + host);
});
assert(sw.includes('"./shelves.js"') && sw.includes('"./shelves-core.mjs"'), "shell files");

const banned = [
  ["cody", "bumpus"],
  ["Bronze", "Toe"],
  ["flying", " penguin"],
  ["jj", "leavelle"],
  ["rholla", "27"],
  ["foreigner", "56"]
].map(function (parts) { return parts.join(""); });
["shelves.js", "shelves-core.mjs", "docs/ACCOUNTS.md", "docs/accounts/firestore.rules", "tests/shelves.spec.mjs"].forEach(function (file) {
  const text = read(file);
  banned.forEach(function (name) { assert(!text.includes(name), file + " has a BGG username"); });
  const scrubbed = text.replace(/borrowerName/g, "");
  assert(!/\bborrow/i.test(scrubbed), file + " borrow");
  assert(!/\blend\b/i.test(scrubbed) && !/\blending\b/i.test(scrubbed), file + " lend");
  assert(!/affiliate/i.test(text), file + " affiliate");
  const emails = text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || [];
  emails.forEach(function (email) {
    assert(email.toLowerCase().endsWith("@example.test"), file + " email " + email);
  });
});

["shelves.js", "shelves-core.mjs", "docs/ACCOUNTS.md", "docs/accounts/firestore.rules"].forEach(function (file) {
  assert(!/AIza/.test(read(file)), file + " api key");
});

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("shelves checks ok");
