/* Gift lists. Run: node tests/check-gifts.mjs */
import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
  ITEM_CAP,
  NOTE_MAX,
  catalogItemId,
  catalogMatch,
  claimLabel,
  claimPresentation,
  cleanCustomName,
  cleanNote,
  giftErrorMessage,
  itemsToMap,
  normalizeGiftList,
  sameGiftItems,
  searchCatalog
} from "../gifts-core.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];

function assert(cond, message) {
  if (!cond) failures.push(message);
}

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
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

function between(text, start, end) {
  const i = text.indexOf(start);
  const j = text.indexOf(end, i + start.length);
  if (i < 0 || j < 0) return "";
  return text.slice(i, j);
}

assert(cleanCustomName("  Spare   meeples  ") === "Spare meeples", "collapse spaces");
assert(cleanCustomName("a") === "a", "one character");
assert(cleanCustomName("x".repeat(60)) === "x".repeat(60), "60 characters");
assert(cleanCustomName("x".repeat(61)) === "", "61 characters");
assert(cleanCustomName("   ") === "", "blank");
assert(cleanCustomName("me@example.test") === "", "email name");
assert(cleanCustomName("hello@") === "", "at sign");
assert(cleanCustomName("bad\nname") === "", "newline");
assert(cleanNote("") === "", "empty note");
assert(cleanNote("  bring plates  ") === "bring plates", "note trim");
assert(cleanNote("x".repeat(NOTE_MAX)) === "x".repeat(NOTE_MAX), "note cap");
assert(cleanNote("x".repeat(NOTE_MAX + 1)) === null, "note over cap");
assert(cleanNote("mail me@example.test") === null, "note email");
assert(cleanNote("bad\nnote") === null, "note newline");

const catalog = [{ bggId: 230802, slug: "azul", name: "Azul" }];
const normalized = normalizeGiftList({
  firstName: " Mina ",
  items: {
    b230802: { bggId: 230802, slug: "wrong", note: "  fun  " },
    nope: { name: "me@example.test" },
    c1: { name: "  Spare meeples  ", note: "bring plates", claimerUid: "user-9", claimed: true },
    c2: { name: "x".repeat(80) },
    b999: { bggId: 999, slug: "missing" },
    "bad id": { name: "Nope" }
  }
}, catalog);
assert(normalized.firstName === "Mina", "list name");
assert(normalized.items.length === 2, "kept valid items " + normalized.items.length);
assert(!JSON.stringify(normalized).includes("claimer"), "claim field stripped");
assert(!JSON.stringify(normalized).includes("user-9"), "claimer id stripped");
assert(!JSON.stringify(normalized).includes("example.test"), "email stripped");
const azul = normalized.items.filter(function (item) { return item.kind === "catalog"; })[0];
assert(azul && azul.slug === "azul" && azul.note === "fun" && azul.bggId === 230802, "catalog item");
const custom = normalized.items.filter(function (item) { return item.kind === "custom"; })[0];
assert(custom && custom.name === "Spare meeples" && custom.note === "bring plates", "custom item");
const written = itemsToMap(normalized.items);
assert(written[azul.id].bggId === 230802 && written[azul.id].slug === "azul", "write catalog");
assert(!written[azul.id].name, "catalog write has no display name");
assert(written[custom.id].name === "Spare meeples" && written[custom.id].note === "bring plates", "write custom");
assert(!JSON.stringify(written).includes("claim"), "write map has no claim");
assert(sameGiftItems(normalized.items, normalizeGiftList({ firstName: "Mina", items: written }, catalog).items), "round trip");

const many = {};
for (let n = 0; n < ITEM_CAP + 5; n++) many["c" + n] = { name: "Wish " + n };
assert(normalizeGiftList({ firstName: "Mina", items: many }, catalog).items.length === ITEM_CAP, "item cap");

assert(claimLabel("", "user-2") === "", "unclaimed label");
assert(claimLabel("user-2", "user-2") === "You claimed this", "your claim");
assert(claimLabel("user-2", "user-3") === "Claimed", "someone else's claim");
assert(!claimLabel("user-2", "user-3").includes("user-2"), "label hides the claimer");
const ownerView = claimPresentation("user-2", "user-1", "user-1");
assert(ownerView.label === "" && ownerView.canClaim === false && ownerView.canUnclaim === false, "owner sees no claim");
const yours = claimPresentation("user-2", "user-2", "user-1");
assert(yours.label === "You claimed this" && yours.canUnclaim === true && yours.canClaim === false, "claimer can undo");
const taken = claimPresentation("user-2", "user-3", "user-1");
assert(taken.label === "Claimed" && taken.canClaim === false && taken.canUnclaim === false, "other friend sees claimed");
assert(!JSON.stringify(taken).includes("user-2"), "presentation hides the claimer");
assert(claimPresentation("", "user-3", "user-1").canClaim === true, "open wish");
assert(catalogItemId(230802) === "b230802", "catalog id");
assert(searchCatalog(catalog, "azu")[0].slug === "azul", "catalog search");
assert(catalogMatch(catalog, "Azul").bggId === 230802, "catalog match");
assert(giftErrorMessage("permission-denied").includes("aren't switched on"), "permission copy");

const rules = read("docs/accounts/firestore.rules");
const previous = execFileSync("git", ["show", "origin/main:docs/accounts/firestore.rules"], { cwd: root, encoding: "utf8" });
["allowlist", "users", "shelves", "stats", "giftLists", "giftClaims"].forEach(function (name) {
  assert(rules.includes(name), "rules missing " + name);
});
for (const header of ["match /allowlist/{email}", "match /users/{uid}", "match /shelves/{uid}", "match /stats/{uid}"]) {
  assert(matchBlock(rules, header) === matchBlock(previous, header), header + " changed");
}
assert(between(rules, "function shelfName()", "function shelfShape(") === between(previous, "function shelfName()", "function shelfShape("), "shelfName changed");
assert(between(rules, "function shelfShape(", "function statsShape(") === between(previous, "function shelfShape(", "function statsShape("), "shelfShape changed");
function shapeFn(text) {
  const start = text.indexOf("function statsShape(");
  const next = text.indexOf("\n    // ", start + 1);
  return text.slice(start, next);
}
assert(shapeFn(rules) === shapeFn(previous), "statsShape changed");
assert(rules.includes("validFirstName(entry.firstName)"), "blank allowlist firstName fallback");
const stats = matchBlock(rules, "match /stats/{uid}");
assert(stats.includes("allow get: if approved() && request.auth.uid == uid;"), "stats owner get");
assert(stats.includes("allow list: if false;"), "stats list closed");
assert(rules.includes("approved() && request.auth.uid != listUid"), "claim reads hide the owner");
const shape = between(rules, "function giftListShape", "match /giftLists/");
assert(shape.includes("hasOnly(['firstName', 'items', 'createdAt', 'updatedAt'])"), "gift list fields");
assert(!/claim/i.test(shape), "giftListShape has a claim field");
assert(rules.includes("d.items.size() <= 200"), "item cap in rules");
assert(rules.includes("request.query.limit <= 200"), "claim list cap");
assert(/match \/giftClaims\/\{listUid\} \{\s*allow read, write: if false;/.test(rules), "claim parent is closed");
assert(rules.includes("function claimShape(d, listUid)"), "claimShape takes the list id");
assert(!/function claimShape\(d\)/.test(rules), "claimShape does not read listUid from outside the match");
assert((rules.match(/claimShape\(request\.resource\.data, listUid\)/g) || []).length === 2, "both claim writes pass listUid");
assert(rules.includes("VERSION 2026.11.21.103"), "rules header version");
assert(rules.trim().endsWith("}"), "rules file ends closed");

const giftsJs = read("gifts.js");
assert(!giftsJs.includes("onSnapshot"), "onSnapshot");
assert(!giftsJs.includes("localStorage") && !giftsJs.includes("sessionStorage"), "no browser storage");
assert(!giftsJs.includes("innerHTML"), "innerHTML");
assert(!/script\.google\.com|\/exec\b/.test(giftsJs), "no live endpoint");
let at = 0;
let claimHits = 0;
while ((at = giftsJs.indexOf("giftClaims", at)) !== -1) {
  claimHits += 1;
  const fnAt = giftsJs.lastIndexOf("function ", at);
  const name = giftsJs.slice(fnAt, fnAt + 28);
  assert(name.startsWith("function claimsQuery") || name.startsWith("function claimRef"), "giftClaims outside the guarded helpers: " + name);
  const fn = giftsJs.slice(fnAt, at);
  assert(/listUid === uid/.test(fn) && /return /.test(fn), "giftClaims read is not behind the owner return");
  at += "giftClaims".length;
}
assert(claimHits === 2, "giftClaims mentions " + claimHits);
const sw = read("sw.js");
assert(sw.includes('"./gifts.js"') && sw.includes('"./gifts-core.mjs"'), "shell files");
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
assert(fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt, "origin guard");
assert(read("index.html").includes('src="./gifts.js"') && read("index.html").includes('route: "gifts"'), "route");

const banned = [
  ["cody", "bumpus"],
  ["Bronze", "Toe"],
  ["flying", " penguin"],
  ["jj", "leavelle"],
  ["rholla", "27"],
  ["foreigner", "56"]
].map(function (parts) { return parts.join(""); });
["gifts.js", "gifts-core.mjs", "docs/ACCOUNTS.md", "docs/accounts/firestore.rules", "tests/gifts.spec.mjs"].forEach(function (file) {
  const text = read(file);
  banned.forEach(function (name) { assert(!text.includes(name), file + " has a BGG username"); });
  assert(!/affiliate/i.test(text), file + " affiliate");
  const emails = text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || [];
  emails.forEach(function (email) {
    assert(email.toLowerCase().endsWith("@example.test"), file + " email " + email);
  });
});

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("gifts checks ok");
