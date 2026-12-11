/* Group play log. Run: node tests/check-plays.mjs */
import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { cleanFirstName } from "../auth-core.mjs";
import {
  LIST_LIMIT,
  PLAYER_CAP,
  dateBadge,
  durationLabel,
  initials,
  matchCatalog,
  newPlayId,
  normalizePlay,
  playErrorMessage,
  playForWrite,
  playerName,
  playsForEvent,
  scorePercent,
  scoreScale,
  searchCatalog,
  sortPlays
} from "../plays-core.mjs";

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

assert(playerName("Mina") === "Mina", "first name");
assert(playerName("Mary Ann") === "Mary Ann", "two-word first name");
assert(playerName("  Nia  ") === "Nia", "trimmed first name");
assert(playerName("Mina") === cleanFirstName("Mina"), "same helper as accounts");
["", " ", "Tim1", "a@b", "me@example.test", "x/y", "x<y", "no_name", "A".repeat(25)].forEach(function (name) {
  assert(playerName(name) === "", "rejected name " + name);
});

const good = playForWrite({
  name: "Catan",
  slug: "catan",
  bggId: "13",
  playedOn: "2026-12-19",
  durationMinutes: 90,
  eventId: "2026-12-19",
  players: [
    { name: "Mina", score: 10, winner: true },
    { name: "Nia", score: "4", winner: false },
    { name: "", score: "", winner: false }
  ]
});
assert(good.ok === true, "valid play " + (good.error || ""));
assert(good.play.players.length === 2, "blank player row dropped");
assert(good.play.players[0].winner === true && good.play.players[0].score === 10, "winner score");
assert(good.play.players[1].winner !== true && good.play.players[1].score === 4, "second score");
assert(good.play.slug === "catan" && good.play.bggId === "13", "catalog ids");
assert(good.play.durationMinutes === 90 && good.play.eventId === "2026-12-19", "optional fields");

assert(playForWrite({ name: "7 Wonders", playedOn: "2026-12-19", players: [{ name: "Sol" }] }).ok, "digits allowed in a game name");
assert(!playForWrite({ name: "me@example.test", playedOn: "2026-12-19", players: [{ name: "Sol" }] }).ok, "game name rejects an address");
assert(!playForWrite({ name: "Catan", playedOn: "12/19/2026", players: [{ name: "Sol" }] }).ok, "bad date");
assert(!playForWrite({ name: "Catan", playedOn: "2026-12-19", players: [{ name: "Sol1" }] }).ok, "digit in a player name");
assert(!playForWrite({ name: "Catan", playedOn: "2026-12-19", players: [{ name: "Sol", score: "10.5" }] }).ok, "fractional score");
assert(!playForWrite({ name: "Catan", playedOn: "2026-12-19", durationMinutes: 0, players: [{ name: "Sol" }] }).ok, "zero duration");
assert(!playForWrite({ name: "Catan", playedOn: "2026-12-19", durationMinutes: 1441, players: [{ name: "Sol" }] }).ok, "long duration");
assert(!playForWrite({ name: "Catan", playedOn: "2026-12-19", slug: "Catan", players: [{ name: "Sol" }] }).ok, "slug case");
assert(!playForWrite({ name: "Catan", playedOn: "2026-12-19", eventId: "night", players: [{ name: "Sol" }] }).ok, "bad event");

const tooMany = [];
for (let i = 0; i < PLAYER_CAP + 1; i++) tooMany.push({ name: "Sol" });
assert(!playForWrite({ name: "Catan", playedOn: "2026-12-19", players: tooMany }).ok, "player cap");
assert(PLAYER_CAP === 12 && LIST_LIMIT === 100, "caps");

const dropped = normalizePlay({
  name: "Lantern Rally",
  playedOn: "2026-11-21",
  players: [{ name: "Mina", winner: true }, { name: "user@example.test" }],
  createdBy: "user-1",
  email: "me@example.test",
  username: "someone"
}, "abc");
assert(dropped == null, "a bad player name drops the play");
const kept = normalizePlay({
  name: "Lantern Rally",
  playedOn: "2026-11-21",
  players: [{ name: "Mina", score: 3, winner: true }],
  createdBy: "user-1",
  slug: "nope slug",
  bggId: "0"
}, "play123456789012");
assert(kept && !kept.slug && !kept.bggId && !kept.email && !kept.username, "unknown and invalid fields dropped");
assert(initials("Mina") === "M" && initials("Mary Ann") === "MA", "initials");
assert(dateBadge("2026-12-19") === "Dec 19", "date badge");
assert(durationLabel(90) === "90 min" && durationLabel(1) === "1 min", "duration label");
const scale = scoreScale(kept.players.concat([{ name: "Nia", score: 9 }]));
assert(scale.any && scale.max === 9, "score scale");
assert(scorePercent(9, 9) === 100 && scorePercent(3, 9) === 33 && scorePercent(-2, 9) === 0, "score bars");

const ordered = sortPlays([
  { id: "b", name: "Zebra", playedOn: "2026-12-01" },
  { id: "a", name: "Alpha", playedOn: "2026-12-19" }
]);
assert(ordered[0].id === "a" && ordered[1].id === "b", "newest first");
const night = playsForEvent([
  { id: "1", name: "Catan", playedOn: "2026-12-19", eventId: "2026-12-19" },
  { id: "2", name: "Other", playedOn: "2026-12-19", eventId: "2026-11-21" }
], "2026-12-19");
assert(night.length === 1 && night[0].id === "1", "event filter");
assert(playsForEvent(night, "not-a-date").length === 0, "bad event filter");
const idBytes = new Uint8Array(20);
idBytes.fill(1);
const playId = newPlayId(idBytes);
assert(/^[A-Za-z0-9]{20}$/.test(playId), "play id " + playId);
assert(playErrorMessage("permission-denied").includes("isn't switched on"), "permission copy");
assert(matchCatalog([{ name: "Catan", slug: "catan" }], " catan ").slug === "catan", "catalog match");
assert(searchCatalog([{ name: "Catan" }, { name: "Camel Up" }], "ca").length === 2, "catalog search");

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
  "function voteEventShape(",
  "function statsShape(",
  "function shelfShape(",
  "function giftListShape(",
  "function claimShape("
]) {
  assert(matchBlock(rules, header) === matchBlock(previous, header), header + " changed");
}
const stats = matchBlock(rules, "match /stats/{uid}");
assert(stats.includes("allow get: if approved() && request.auth.uid == uid;"), "stats owner get");
assert(stats.includes("allow list: if false;"), "stats list closed");
const plays = matchBlock(rules, "match /groupPlays/{playId}");
assert(plays.includes("allow get: if approved();"), "group get");
assert(plays.includes("allow list: if approved() && request.query.limit <= 100;"), "group list cap");
assert(plays.includes("allow delete: if approved()") && plays.includes("resource.data.createdBy == request.auth.uid"), "author delete");
assert(plays.includes("groupPlayShape(request.resource.data)"), "shape on write");
assert(plays.includes("playId.matches('^[A-Za-z0-9]{12,40}$')"), "play id shape");
const shape = matchBlock(rules, "function groupPlayShape(");
assert(shape.includes("hasOnly(['slug', 'bggId', 'name', 'playedOn', 'durationMinutes', 'eventId', 'players', 'createdBy', 'createdAt', 'updatedAt'])"), "play fields");
assert(shape.includes("d.players.size() <= 12") && shape.includes("d.updatedAt == request.time"), "player cap and updatedAt");
assert(shape.includes("d.createdBy == request.auth.uid"), "author field");
assert(!/email|username|claim/i.test(shape), "shape has no address, username, or claim field");
assert(rules.includes("match /{document=**}") && rules.trim().endsWith("}"), "deny by default remains");
assert(rules.includes("v.106 (VERSION 2026.11.21.106)"), "rules header");
assert(!/firebase\.storage|\bFunctions\b|cloud\.storage/i.test(rules), "no extra Firebase products");

const sw = read("sw.js");
assert(sw.includes('var VERSION = "2026.11.21.106";'), "service worker version");
assert(!sw.includes("2026.11.21.105"), "service worker is not still on 105");
assert(sw.includes('"./plays.js"') && sw.includes('"./plays-core.mjs"'), "shell files");
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
assert(fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt, "origin guard");

const html = read("index.html");
const page = read("game-day.html");
const script = read("plays.js");
const day = read("game-day.js");
assert(html.includes('src="./plays.js"') && html.includes('route: "plays"'), "plays route");
assert(html.includes("window.BGQ_HIDE_ACCOUNT_NAV = true"), "account nav stays hidden");
assert(!html.includes("BGQ_HIDE_ACCOUNT_NAV = false"), "hide flag is not flipped");
assert(!script.includes("all-games-bar") && !script.includes("plays-entry"), "no menu item");
assert(!/Borrow/.test(script + read("plays-core.mjs")), "no borrow button");
assert(!script.includes("onSnapshot") && !script.includes("localStorage") && !script.includes("innerHTML"), "no listener, storage, or innerHTML");
assert(script.includes("groupPlays") && script.includes("limit(core.LIST_LIMIT)"), "query cap");
assert(!/script\.google\.com|\/exec\b/.test(script), "no live game day endpoint");
assert(day.includes('id="gd-plays"') && day.includes("mountPlays"), "game day host");
assert(page.includes(":root[data-theme=\"darkwood\"] #gd-plays"), "game day wood selector");
assert(script.includes(':root[data-theme=\\"darkwood\\"] .plays-card'), "plays card wood selector");
assert(script.includes(':root[data-theme=\\"darkwood\\"] .gd-plays'), "game day plays wood selector");
assert(script.includes(':root[data-theme=\\"darkwood\\"] #gd-plays .plays-accent'), "accent selector");
assert(script.includes("background:#e9b66a;color:#15100d"), "darkwood accent uses dark text");
assert(!script.includes("color:#fff") && !script.includes("color:white") && !script.includes("color:#ffffff"), "accent text is not white");
const sharedStart = page.indexOf(':root[data-look="hig"][data-theme="dark"]');
const sharedEnd = page.indexOf("html {", sharedStart);
const shared = page.slice(sharedStart, sharedEnd);
assert(!shared.includes("#15100d") && !shared.includes("#d1a15b"), "shared hig block has no wood colors");
assert(read("docs/ACCOUNTS.md").includes("groupPlays/{playId}") && read("docs/ACCOUNTS.md").includes("bgquick-5b632"), "accounts note");

const banned = ["Meeple", "Planner"].join("");
["plays.js", "plays-core.mjs", "docs/ACCOUNTS.md", "docs/accounts/firestore.rules", "tests/plays.spec.mjs", "game-day.js"].forEach(function (file) {
  const text = read(file);
  assert(!text.includes(banned), file + " names the reference product");
  assert(!/affiliate/i.test(text) && !text.includes("View on publisher"), file + " affiliate or publisher link");
});

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("plays checks ok");
