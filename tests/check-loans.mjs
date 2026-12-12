/* Owner-only lent-to list. Run: node tests/check-loans.mjs */
import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
  LOAN_CAP,
  customCanBeLoaned,
  gameCanBeLoaned,
  loanBorrowerName,
  loanErrorMessage,
  loanKeyForShelf,
  loanKeyOk,
  loansToMap,
  normalizeLoans,
  sameLoans,
  todayStamp,
  validLoanDate
} from "../shelves-core.mjs";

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

const shelf = { owned: [230802, 13], custom: ["Picnic game", "Mr. Jack"] };
assert(loanBorrowerName("  Willa  ") === "Willa", "trim a first name");
assert(loanBorrowerName("Ann-Marie") === "Ann-Marie", "hyphen");
assert(loanBorrowerName("Sam2") === "", "digit");
assert(loanBorrowerName("a@b.c") === "", "email");
assert(loanBorrowerName("A/B") === "", "slash");
assert(loanBorrowerName("A".repeat(25)) === "", "long name");
assert(validLoanDate("2026-12-01"), "date");
assert(!validLoanDate("2019-12-01") && !validLoanDate("2026-13-01") && !validLoanDate("yesterday"), "bad dates");
assert(todayStamp(new Date(2026, 11, 11)) === "2026-12-11", "stamp");
assert(!loanKeyOk("Mr. Jack") && !loanKeyOk("a.b") && !loanKeyOk("a/b") && !loanKeyOk("a@b"), "unsafe keys");
assert(loanKeyOk("Picnic game") && loanKeyOk("230802"), "safe keys");
assert(loanKeyForShelf("230802", shelf) === "230802", "owned id key");
assert(loanKeyForShelf("999", shelf) === "", "id not on the shelf");
assert(loanKeyForShelf("Picnic game", shelf) === "Picnic game", "custom key");
assert(loanKeyForShelf("Mr. Jack", shelf) === "", "period in a custom name");
assert(gameCanBeLoaned({ name: "Azul", bggId: 230802 }, shelf) === true, "owned game");
assert(gameCanBeLoaned({ name: "Cited", bggId: 424242, unowned: true }, { owned: [424242], custom: [] }) === false, "unowned game");
assert(customCanBeLoaned("Picnic game", shelf) === true, "custom can be tracked");
assert(customCanBeLoaned("12", { owned: [], custom: ["12"] }) === false, "numeric custom name");

const normalized = normalizeLoans({
  items: {
    "230802": { borrowerName: " Willa ", lentAt: "2026-12-01", email: "a@example.test", note: "secret" },
    "13": { borrowerName: "Sam2", lentAt: "2026-12-02" },
    "999": { borrowerName: "Nia", lentAt: "2026-12-01" },
    "Picnic game": { borrowerName: "Sam", lentAt: "2026-12-03", username: "nope" },
    "Mr. Jack": { borrowerName: "Nia", lentAt: "2026-12-03" },
    "424242": { borrowerName: "Nia", lentAt: "2026-12-01" }
  }
}, shelf, { "424242": true });
assert(normalized.length === 2, "kept " + normalized.length);
assert(normalized[0].key === "Picnic game" && normalized[0].borrowerName === "Sam", "newest custom");
assert(normalized[1].key === "230802" && normalized[1].borrowerName === "Willa" && normalized[1].lentAt === "2026-12-01", "catalog loan");
assert(!JSON.stringify(normalized).includes("email") && !JSON.stringify(normalized).includes("secret"), "extra fields dropped");
assert(normalizeLoans({
  items: { "424242": { borrowerName: "Nia", lentAt: "2026-12-01" } }
}, { owned: [424242], custom: [] }, { "424242": true }).length === 0, "unowned id blocked even if listed");

const manyShelf = { owned: [], custom: [] };
const manyItems = {};
for (let n = 0; n < LOAN_CAP + 1; n++) {
  const name = "Game " + n;
  manyShelf.custom.push(name);
  manyItems[name] = { borrowerName: "Nia", lentAt: "2026-12-01" };
}
assert(normalizeLoans({ items: manyItems }, manyShelf).length === LOAN_CAP, "loan cap");
const mapped = loansToMap(normalized);
assert(Object.keys(mapped["230802"]).join(",") === "borrowerName,lentAt", "map fields " + Object.keys(mapped["230802"]).join(","));
assert(mapped["Picnic game"].borrowerName === "Sam", "map name");
assert(sameLoans(normalized, normalized.slice().reverse()), "same loans ignore order");
assert(!sameLoans(normalized, []), "different loans");
assert(loanErrorMessage("permission-denied").includes("isn't switched on"), "permission copy");
assert(!loanErrorMessage("permission-denied").includes("permission-denied"), "permission copy hides the code");

const rules = read("docs/accounts/firestore.rules");
const previous = execFileSync("git", ["show", "origin/main:docs/accounts/firestore.rules"], { cwd: root, encoding: "utf8" });
for (const header of [
  "match /allowlist/{email}",
  "match /users/{uid}",
  "match /shelves/{uid}",
  "match /stats/{uid}",
  "match /giftLists/{uid}",
  "match /giftClaims/{listUid}",
  "match /voteEvents/{eventDocId}",
  "match /groupPlays/{playId}",
  "function shelfShape(",
  "function statsShape(",
  "function giftListShape(",
  "function claimShape(",
  "function voteEventShape(",
  "function groupPlayShape("
]) {
  assert(matchBlock(rules, header) === matchBlock(previous, header), header + " changed");
}
const shelvesBlock = matchBlock(rules, "match /shelves/{uid}");
assert(!shelvesBlock.includes("borrowerName") && !shelvesBlock.includes("lentAt"), "shelf block has no loan fields");
assert(rules.includes("hasOnly(['firstName', 'owned', 'custom', 'createdAt', 'updatedAt'])"), "shelf fields unchanged");
const loans = matchBlock(rules, "match /loans/{uid}");
assert(loans.includes("allow get: if approved() && request.auth.uid == uid;"), "owner get");
assert(loans.includes("allow list: if false;"), "list closed");
assert(loans.includes("loanShape(request.resource.data)"), "shape on write");
assert(loans.includes("allow delete: if approved() && request.auth.uid == uid;"), "owner delete");
assert((loans.match(/request\.auth\.uid == uid/g) || []).length >= 3, "uid on get and write");
const shape = matchBlock(rules, "function loanShape(");
assert(shape.includes("hasOnly(['items', 'createdAt', 'updatedAt'])"), "loan fields");
assert(shape.includes("d.items is map") && shape.includes("d.items.size() <= 200"), "item cap");
assert(shape.includes("d.updatedAt == request.time"), "updatedAt");
assert(shape.includes("borrowerName") === false, "shape does not name each map value");
assert(rules.includes("v.109 (VERSION 2026.11.21.109)"), "rules header");
assert(rules.trim().endsWith("}"), "rules file ends closed");
assert(!/firebase\.storage|\bFunctions\b|cloud\.storage/i.test(rules), "no extra Firebase products");
const lastAt = rules.lastIndexOf("match /");
assert(rules.slice(lastAt).startsWith("match /{document=**}"), "catch-all last");

const sw = read("sw.js");
assert(sw.includes('var VERSION = "2026.11.21.109";'), "service worker version");
assert(!sw.includes("2026.11.21.107"), "service worker is not still on 107");
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
assert(fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt, "origin guard");

const shelves = read("shelves.js");
const index = read("index.html");
assert(shelves.includes('handle.fs.doc(handle.db, "loans", uid)'), "loans document path");
assert(!shelves.includes('collection(handle.db, "loans")'), "loans are not listed");
assert(!/\bBorrow\b/.test(shelves), "no Borrow control");
assert(shelves.includes("My loans") && shelves.includes("Mark lent") && shelves.includes("Returned"), "owner controls");
assert(index.includes("window.BGQ_HIDE_ACCOUNT_NAV = true"), "account nav stays hidden");
assert(!index.includes("BGQ_HIDE_ACCOUNT_NAV = false"), "hide flag is not flipped");
assert(read("docs/ACCOUNTS.md").includes("loans/{uid}") && read("docs/ACCOUNTS.md").includes("bgquick-5b632"), "accounts note");

const sharedStart = index.indexOf(':root[data-look="hig"][data-theme="dark"]');
const sharedEnd = index.indexOf("}", sharedStart);
const shared = index.slice(sharedStart, sharedEnd);
assert(!shared.includes("#15100d") && !shared.includes("#d1a15b") && !shared.includes("#241812"), "shared hig block has no wood colors");
assert(shelves.includes(":root[data-theme='darkwood'] .shelves-loans"), "wood selector loans card");
assert(shelves.includes(":root[data-theme='darkwood'] .shelves-loan"), "wood selector loan row");
assert(shelves.includes(":root[data-theme='darkwood'] .shelves-lent-tag"), "wood selector lent tag");
assert(shelves.includes(":root[data-theme='darkwood'] .shelves-loan-tag-out"), "wood selector on-loan tag");
assert(shelves.includes(":root[data-theme='darkwood'] .shelves-page button.shelves-loan-accent"), "wood selector accent button");
assert(shelves.includes("background:#e9b66a;color:#15100d"), "darkwood accent uses dark text");
assert(!shelves.includes("color:#fff") && !shelves.includes("color:#ffffff") && !shelves.includes("color:white"), "accent text is not white");

const banned = ["Meeple", "Planner"].join("");
["shelves.js", "shelves-core.mjs", "docs/ACCOUNTS.md", "docs/accounts/firestore.rules", "tests/loans.spec.mjs"].forEach(function (file) {
  const text = read(file);
  assert(!text.includes(banned), file + " names the reference product");
  assert(!/affiliate/i.test(text) && !text.includes("View on publisher"), file + " affiliate or publisher link");
  const emails = text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || [];
  emails.forEach(function (email) {
    assert(email.toLowerCase().endsWith("@example.test"), file + " email " + email);
  });
});

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("loans checks ok");
