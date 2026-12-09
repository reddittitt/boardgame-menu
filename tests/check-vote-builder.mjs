/* Vote page builder. Run: node tests/check-vote-builder.mjs */
import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import * as core from "../vote-events-core.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];

function assert(cond, message) {
  if (!cond) failures.push(message);
}

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function matchBlock(text, header) {
  const start = text.indexOf(header);
  if (start < 0) return "";
  let i = start + header.length;
  while (i < text.length && text[i] !== "{") i += 1;
  let depth = 0;
  for (; i < text.length; i++) {
    if (text[i] === "{") depth += 1;
    else if (text[i] === "}") {
      depth -= 1;
      if (depth === 0) return text.slice(start, i + 1);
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

const noon = core.etWallMillis("2026-12-09T12:00");
assert(noon === noon, "wall clock");
assert(core.etParts(noon).date === "2026-12-09", "et date " + core.etParts(noon).date);
assert(core.dateWindow(noon).min === "2026-12-09", "window min");
assert(core.dateWindow(noon).max === "2027-01-23", "window max " + core.dateWindow(noon).max);
assert(core.addIsoDays("2026-12-09", 45) === "2027-01-23", "plus 45");
assert(core.isVoteDate("2026-02-31") === false, "feb 31");
assert(core.isVoteDate("2026-12-20") === true, "real date");
assert(core.nightId("2026-12-20") === "night-2026-12-20", "id");
assert(core.nightId("2026-02-31") === "", "bad id");
assert(core.isNightKey("NIGHT-2026-12-20") === "night-2026-12-20", "key case");
assert(core.isNightKey("night-nope") === "", "bad key");
assert(core.isNightKey("night-2026-12-20-extra") === "", "long key");
assert(core.titleProblem("Game Night") === "", "default title");
assert(core.titleProblem("") !== "", "blank title");
assert(core.titleProblem("Game Night ") !== "", "trailing space");
assert(core.titleProblem("x".repeat(41)) !== "", "long title");
assert(core.titleProblem("Game@Night") !== "", "bad character");
assert(core.heartsProblem(8, 10) === "", "eight hearts");
assert(core.heartsProblem(9, 10) !== "", "nine hearts");
assert(core.heartsProblem(0, 10) !== "", "zero hearts");
assert(core.heartsProblem(8, 3) !== "", "hearts above the pool");
assert(core.heartsProblem(1.5, 10) !== "", "fractional hearts");

const reserved = core.reservedDateMap(
  [{ id: "2026-12-19", date: "2026-12-19" }],
  { eventId: "2027-01-18", events: { "sunday-dec13": { eventId: "2026-12-13" } } },
  ["2026-12-20"]
);
assert(core.dateProblem("2026-12-19", noon, reserved).includes("Game Day"), "game day");
assert(core.dateProblem("2027-01-18", noon, reserved).includes("saved in the code"), "vacation date");
assert(core.dateProblem("2026-12-13", noon, reserved).includes("saved in the code"), "sunday date");
assert(core.dateProblem("2026-12-20", noon, reserved).includes("already has a vote page"), "taken date");
assert(core.dateProblem("2026-12-20", noon, reserved).includes("2026-12-21"), "suggests the next free date");
assert(core.dateProblem("2026-12-08", noon, reserved).includes("through"), "before today");
assert(core.dateProblem("2027-01-24", noon, reserved).includes("through"), "past the horizon");
assert(core.dateProblem("2026-12-21", noon, reserved) === "", "free date");
assert(core.nextFreeDate("2026-12-20", "2027-01-23", reserved) === "2026-12-21", "next free");

assert(core.closesAtProblem("2026-12-20", "13:00", noon, core.etWallMillis) === "", "earlier close");
assert(core.closesAtProblem("2026-12-20", "14:00", noon, core.etWallMillis) !== "", "2:00 PM is not earlier");
assert(core.closesAtProblem("2026-12-20", "15:00", noon, core.etWallMillis) !== "", "after 2:00 PM");
assert(core.closesAtProblem("2026-12-09", "11:00", noon, core.etWallMillis) !== "", "already passed");
assert(core.serverClose("2026-12-20") === "2026-12-20T14:00", "server close");
assert(core.effectiveClose({ eventId: "2026-12-20", closesAt: "2026-12-20T13:00" }) === "2026-12-20T13:00", "effective earlier");
assert(core.effectiveClose({ eventId: "2026-12-20" }) === "2026-12-20T14:00", "effective default");
assert(core.pageStatus({ eventId: "2026-12-20", closed: false }, noon) === "Open", "open");
assert(core.pageStatus({ eventId: "2026-12-20", closed: true }, noon) === "Closed", "manual close");
assert(core.pageStatus({ eventId: "2026-12-20", closed: false }, core.etWallMillis("2026-12-20T14:00")) === "Ended", "ended");
assert(core.pageStatus({ eventId: "2026-12-20", closed: true, closesAt: "2026-12-20T13:00" }, core.etWallMillis("2026-12-20T13:30")) === "Ended", "earlier end wins");
assert(core.serverWindowOpen("2026-12-20", core.etWallMillis("2026-12-20T13:30")) === true, "window open");
assert(core.serverWindowOpen("2026-12-20", core.etWallMillis("2026-12-20T14:00")) === false, "window shut");
assert(core.clockLabel("2026-12-20T14:00") === "2:00 PM ET", "clock label");
assert(core.closePhrase("2026-12-20T14:00") === "2:00 PM ET on December 20, 2026", "close phrase");
assert(core.earlierWall("2026-12-20T14:00", "2026-12-20T13:00") === "2026-12-20T13:00", "earlier wall");

const games = [
  { slug: "azul", name: "Azul" },
  { slug: "catan", name: "Catan" },
  { slug: "jaipur", name: "Jaipur" }
];
function owned(game, criteria) {
  if (!criteria || !criteria.players) return game.slug !== "jaipur";
  return game.slug === "azul";
}
const pool = core.composePool(games, { players: "4" }, ["azul"], ["catan"], owned);
assert(JSON.stringify(pool) === JSON.stringify(["catan"]), "removed and added " + JSON.stringify(pool));
const wide = core.composePool(games, {}, ["jaipur"], ["jaipur"], function (game) { return game.slug !== "jaipur" || true; });
assert(wide.indexOf("jaipur") === -1, "removed wins over added");
assert(core.composePool(games, {}, [], [], owned).indexOf("jaipur") === -1, "matcher can drop a game");

const rest = {
  fields: {
    eventId: { stringValue: "2026-12-20" },
    title: { stringValue: "Game Night" },
    picksMax: { integerValue: "2" },
    slugs: { arrayValue: { values: [{ stringValue: "azul" }, { stringValue: "catan" }] } },
    closed: { booleanValue: false },
    closesAt: { stringValue: "2026-12-20T13:00" },
    criteria: { mapValue: { fields: { players: { stringValue: "4" }, best: { booleanValue: true } } } },
    added: { arrayValue: {} }
  }
};
const decoded = core.decodeFirestoreRest(rest);
assert(decoded.picksMax === 2 && decoded.closed === false && decoded.criteria.best === true, "rest decode");
assert(JSON.stringify(decoded.slugs) === JSON.stringify(["azul", "catan"]), "rest slugs");
assert(JSON.stringify(decoded.added) === "[]", "empty array");
const guest = core.guestConfig(decoded, "night-2026-12-20");
assert(guest.eventId === "2026-12-20" && guest.picksMax === 2 && guest.pool.slugs.length === 2, "guest config");
assert(guest.lead.indexOf("Pick up to 2") !== -1, "lead");
assert(guest.closesAt === "2026-12-20T13:00" && guest.closed === false, "guest close");
assert(core.guestConfig(decoded, "night-2026-12-21") === null, "id must match the date");
assert(core.guestConfig({ eventId: "2026-12-20", title: "Game Night", picksMax: 8, slugs: [], closed: false }, "night-2026-12-20") === null, "empty pool");
assert(core.decodeFirestoreRest({ error: true }) === null, "not a document");
assert(core.firestoreRestUrl("bgquick-5b632", "key", "night-2026-12-20").indexOf("/voteEvents/night-2026-12-20?key=key") !== -1, "rest url");
assert(core.firestoreRestUrl("bgquick-5b632", "key", "not-a-night") === "", "rest url refuses a bad id");
assert(core.shareLink("https://bgquick.com/", "night-2026-12-20") === "https://bgquick.com/#/pick?who=cody&event=night-2026-12-20", "share link");
assert(core.resultsLink("https://bgquick.com/", "night-2026-12-20") === "https://bgquick.com/#/pick/results?who=cody&event=night-2026-12-20", "results link");
assert(core.shareLink("https://bgquick.com/", "../x") === "", "link refuses a bad id");
assert(core.saveErrorMessage("permission-denied").includes("owner setting"), "permission copy");
assert(core.saveErrorMessage("unavailable").includes("connection"), "unavailable copy");
assert(core.fixedPages({ eventId: "2027-01-18", picksMax: 100, events: { "sunday-dec13": { eventId: "2026-12-13", title: "Sunday Game Night", picksMax: 8 } } }).length === 2, "fixed pages");
assert(core.cleanCriteria({ players: "4", best: true, extra: "no" }).extra == null, "criteria keys");
assert(core.cleanCriteria({ best: true }).best == null, "best needs players");
const one = core.cleanCriteria({ players: "4", best: true, extra: "no", time: "" });
assert(JSON.stringify(one.players) === JSON.stringify(["4"]) && one.best === true && one.time == null, "string criteria " + JSON.stringify(one));
const many = core.cleanCriteria({
  time: ["30-60", "under30", "30-60", "", 4, "nope"],
  players: ["7", "2", "2"],
  difficulty: "easy",
  owners: ["Zeek", "Cody", "Zeek", "not-a-person"]
});
assert(JSON.stringify(many.time) === JSON.stringify(["under30", "30-60", "nope"]), "time chip order " + JSON.stringify(many.time));
assert(JSON.stringify(many.players) === JSON.stringify(["2", "7"]), "player chip order");
assert(JSON.stringify(many.difficulty) === JSON.stringify(["easy"]), "string becomes one item");
assert(JSON.stringify(many.owners) === JSON.stringify(["Cody", "Zeek"]), "owner names " + JSON.stringify(many.owners));
assert(core.cleanCriteria({ players: [4, null, {}, ""] }).players == null, "non-strings dropped");
assert(core.cleanCriteria({ best: true, players: [] }).best == null, "empty players drops best");
assert(core.cleanCriteria(null).best == null, "missing criteria");
const savedOne = core.criteriaForSave({ players: ["4"], time: "under30", best: true, owners: ["Cody", "Zeek"] });
assert(savedOne.players === "4" && savedOne.time === "under30" && savedOne.best === true, "one option stays a string");
assert(savedOne.owners == null, "owners are not written");
assert(JSON.stringify(core.criteriaForSave({ time: ["120", "under30", "30-60"] }).time) === JSON.stringify(["under30", "30-60", "120"]), "two options stay an array");
assert(Object.keys(core.criteriaForSave({ owners: ["Zeek"] })).length === 0, "owners alone write nothing");

const rules = read("docs/accounts/firestore.rules");
const previous = execFileSync("git", ["show", "origin/main:docs/accounts/firestore.rules"], { cwd: root, encoding: "utf8" });
const vote = matchBlock(rules, "match /voteEvents/{eventDocId}");
assert(vote.includes("allow get: if true;"), "public get");
assert(vote.includes("allow list: if owner() && request.query.limit <= 100;"), "owner list");
assert(vote.includes("allow delete: if false;"), "no delete");
assert(rules.includes("function owner()"), "owner function");
assert(/get\(\/databases\/\$\(database\)\/documents\/allowlist\/\$\(myEmail\(\)\)\)\.data\.get\('owner', false\) == true/.test(rules), "owner reads the allowlist flag");
["allowlist", "users", "shelves", "stats", "giftLists", "giftClaims"].forEach(function (name) {
  const header = "match /" + name + "/{" + (name === "allowlist" ? "email" : name === "giftClaims" ? "listUid" : "uid") + "}";
  assert(matchBlock(rules, header) === matchBlock(previous, header), header + " changed");
});
assert(between(rules, "function shelfName()", "function shelfShape(") === between(previous, "function shelfName()", "function shelfShape("), "shelfName changed");
assert(between(rules, "function shelfShape(", "function statsShape(") === between(previous, "function shelfShape(", "function statsShape("), "shelfShape changed");
assert(between(rules, "function statsShape(", "\n    // Owner:") === between(previous, "function statsShape(", "\n    // Allowlist:"), "statsShape changed");
assert(between(rules, "function giftListShape", "match /giftLists/") === between(previous, "function giftListShape", "match /giftLists/"), "giftListShape changed");
assert(between(rules, "function claimShape(", "match /giftClaims/") === between(previous, "function claimShape(", "match /giftClaims/"), "claimShape changed");
assert(rules.trim().endsWith("}"), "rules file ends closed");
assert(rules.includes("VERSION 2026.11.21.102"), "rules header");
assert(rules.includes("v.102 (VERSION 2026.11.21.102)"), "rules header label");
const criteriaKeys = "keys().hasOnly(['players', 'time', 'difficulty', 'kind', 'mechanic', 'best'])";
assert(rules.includes(criteriaKeys) && previous.includes(criteriaKeys), "criteria keys unchanged");
assert(matchBlock(rules, "function voteEventShape(") === matchBlock(previous, "function voteEventShape("), "vote shape unchanged");

const sw = read("sw.js");
assert(sw.includes('var VERSION = "2026.11.21.102";'), "service worker version");
assert(sw.includes('"./vote-builder.js"') && sw.includes('"./vote-events-core.mjs"'), "shell files");
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
assert(fetchAt > 0 && guardAt > fetchAt && (respondAt < 0 || guardAt < respondAt), "origin guard precedes respondWith");
assert(!sw.includes("firestore.googleapis.com"), "worker does not name the firestore host");

const html = read("index.html");
assert(html.includes('src="./vote-builder.js"') && html.includes('route: "vote-builder"'), "route");
assert(html.includes("function pickCriteriaMatch("), "picker matcher stays");
assert(html.includes("function builderCriteriaMatch("), "builder matcher");
assert(html.includes("matches: builderCriteriaMatch"), "builder uses its matcher");
assert(html.includes('state[facet] = state[facet] === value ? "" : value;'), "guest chips stay single-select");
assert(read("vote-builder.js").includes("criteriaForSave"), "save uses the serializer");
assert(read("vote-builder.js").includes("Choose any."), "multi-select hint");
assert(!html.includes('class="vote-builder-entry"'), "no menu link class");
["vote-builder.js", "vote-events-core.mjs"].forEach(function (file) {
  const text = read(file);
  assert(!text.includes("onSnapshot"), file + " onSnapshot");
  assert(!/script\.google\.com|\/exec\b/.test(text), file + " exec");
  assert(!text.includes("localStorage") && !text.includes("sessionStorage"), file + " storage");
});
assert(!read("vote-builder.js").includes("innerHTML"), "builder innerHTML");

const banned = [
  ["cody", "bumpus"],
  ["Bronze", "Toe"],
  ["flying", " penguin"],
  ["jj", "leavelle"],
  ["rholla", "27"],
  ["foreigner", "56"]
].map(function (parts) { return parts.join(""); });
["vote-builder.js", "vote-events-core.mjs", "docs/ACCOUNTS.md", "docs/accounts/firestore.rules", "tests/vote-builder.spec.mjs", "tests/check-vote-builder.mjs"].forEach(function (file) {
  const text = read(file);
  banned.forEach(function (name) { assert(!text.includes(name), file + " has a BGG username"); });
  const emails = text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || [];
  emails.forEach(function (email) {
    assert(email.toLowerCase().endsWith("@example.test"), file + " email " + email);
  });
});

const accounts = read("docs/ACCOUNTS.md");
assert(accounts.includes("voteEvents/night-") && accounts.includes("owner") && accounts.includes("#/vote-builder"), "accounts docs");
assert(accounts.includes("Do not use Test mode") || accounts.includes("not use Test mode") || accounts.includes("Do not use Test mode."), "test mode warning");
assert(read("apps-script/gameday.gs") === execFileSync("git", ["show", "origin/main:apps-script/gameday.gs"], { cwd: root, encoding: "utf8" }), "script unchanged");
assert(read("data/game-days.json") === execFileSync("git", ["show", "origin/main:data/game-days.json"], { cwd: root, encoding: "utf8" }), "game days unchanged");

function extract(source, name) {
  const token = "function " + name;
  const start = source.indexOf(token);
  assert(start > 0, "missing " + name);
  if (start < 0) return "";
  let i = source.indexOf("{", start);
  let depth = 0;
  for (; i < source.length; i++) {
    if (source[i] === "{") depth += 1;
    else if (source[i] === "}") {
      depth -= 1;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  assert(false, "unclosed " + name);
  return "";
}

const extracted = ["blankFacet", "playerSpan", "countIncluded", "playMinutes", "timeHits", "weightBand", "pickerDifficulty", "pickPlayersBox", "mechanicSlug", "pickBestCounts", "pickBestText", "pickBestFit", "pickFacetFit", "criteriaChoices", "builderCriteriaMatch", "playOwners", "ownersHitPlay"].map(function (name) {
  return extract(html, name);
}).join("\n");
const matchApi = new Function("window", extracted + `
  return { builderCriteriaMatch: builderCriteriaMatch };
`)({ BGQPreordered: null });

function sample(time, extra) {
  return Object.assign({
    slug: "sample",
    name: "Sample",
    time: time,
    owners: ["Cody"],
    players: "2-4",
    weight: 2,
    picker: { box: "2-4", kinds: ["strategy"], mechanic: "Deck Building", best: "4" }
  }, extra || {});
}

const mid = sample("45\u201390");
assert(matchApi.builderCriteriaMatch(mid, { owners: ["Cody"], time: ["30-60"] }) === true, "45-90 hits 30-60");
assert(matchApi.builderCriteriaMatch(mid, { owners: ["Cody"], time: ["60-120"] }) === true, "45-90 hits longer");
assert(matchApi.builderCriteriaMatch(mid, { owners: ["Cody"], time: ["under30"] }) === false, "45-90 misses under 30");
assert(matchApi.builderCriteriaMatch(mid, { owners: ["Cody"], time: ["120"] }) === false, "45-90 misses long");
assert(matchApi.builderCriteriaMatch(mid, { owners: ["Cody"], time: ["under30", "30-60"] }) === true, "time is a union");
const span = sample("30\u2013150");
assert(matchApi.builderCriteriaMatch(span, { owners: ["Cody"], time: ["30-60"] }) === true, "30-150 hits 30-60");
assert(matchApi.builderCriteriaMatch(span, { owners: ["Cody"], time: ["60-120"] }) === true, "30-150 hits longer");
assert(matchApi.builderCriteriaMatch(span, { owners: ["Cody"], time: ["120"] }) === true, "30-150 hits long");
assert(matchApi.builderCriteriaMatch(span, { owners: ["Cody"], time: ["under30"] }) === false, "30-150 misses under 30");
const exact = sample("30");
assert(matchApi.builderCriteriaMatch(exact, { owners: ["Cody"], time: ["30-60"] }) === true, "30 hits 30-60");
assert(matchApi.builderCriteriaMatch(exact, { owners: ["Cody"], time: ["under30"] }) === false, "30 misses under 30");
assert(matchApi.builderCriteriaMatch(sample(""), { owners: ["Cody"], time: ["30-60"] }) === false, "missing time matches nothing");
const heavy = sample("45\u201390", { weight: 4.2 });
assert(matchApi.builderCriteriaMatch(heavy, { owners: ["Cody"], time: ["under30", "30-60"], difficulty: ["easy"] }) === false, "filters combine with AND");
assert(matchApi.builderCriteriaMatch(mid, { owners: ["Cody"], time: ["30-60"], difficulty: ["easy"] }) === true, "easy hour matches");
assert(matchApi.builderCriteriaMatch(sample("30", { picker: { box: "2", best: "2" } }), { owners: ["Cody"], kind: ["duel"] }) === false, "missing kind does not match");
const seatsTwo = sample("30", { players: "2", picker: { box: "2", kinds: ["duel"], best: "2" } });
assert(matchApi.builderCriteriaMatch(seatsTwo, { owners: ["Cody"], players: ["2", "4"], best: true }) === true, "best at any checked count");
assert(matchApi.builderCriteriaMatch(seatsTwo, { owners: ["Cody"], players: ["4"], best: true }) === false, "best narrows to the checked counts");
assert(matchApi.builderCriteriaMatch(mid, { owners: ["Cody"] }) === true, "no other filters");
const zee = sample("90", { slug: "zee", owners: ["Zeek"] });
const shared = sample("30", { slug: "shared", owners: ["Cody", "Zeek"] });
assert(matchApi.builderCriteriaMatch(zee, { owners: ["Cody"] }) === false, "another owner's game stays out");
assert(matchApi.builderCriteriaMatch(zee, { owners: ["Zeek"] }) === true, "checked owner is included");
assert(matchApi.builderCriteriaMatch(zee, { owners: ["Cody", "Zeek"] }) === true, "owner union");
assert(matchApi.builderCriteriaMatch(zee, {}) === false, "no owner chip falls back to Cody");
assert(matchApi.builderCriteriaMatch(shared, { owners: ["Cody"] }) === true, "a shared game matches Cody");
assert(matchApi.builderCriteriaMatch(Object.assign({}, zee, { preordered: true }), { owners: ["Zeek"] }) === false, "preorders stay out");
const ownerPool = core.composePool([shared, zee, shared], { owners: ["Cody", "Zeek"] }, [], ["zee"], matchApi.builderCriteriaMatch);
assert(JSON.stringify(ownerPool) === JSON.stringify(["shared", "zee"]), "owner pool dedupes " + JSON.stringify(ownerPool));

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("vote builder checks ok");
