/* Game Day card restyle: wood palette scope, seat graphic, version, service worker guard.
   Run: node tests/check-game-day-cards.mjs */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];

function assert(cond, message) {
  if (!cond) failures.push(message);
}

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

const page = read("game-day.html");
const script = read("game-day.js");
const sw = read("sw.js");
const index = read("index.html");
const version = "2026.11.21.107";

assert(sw.includes('var VERSION = "' + version + '"'), "service worker version is 107");
assert(!sw.includes("2026.11.21.106"), "service worker is not still on 106");
const fetchAt = sw.indexOf('addEventListener("fetch"');
const originAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
assert(fetchAt > 0 && originAt > fetchAt && originAt < respondAt, "origin guard precedes respondWith");

assert(script.includes(JSON.stringify("Location shared after you RSVP")), "location stays hidden until an RSVP");
assert(script.includes(JSON.stringify("CRPC")), "after RSVP the page says CRPC");
const votes = read("game-day-votes.js");
assert(script.includes('op: "rsvp"') && votes.includes('op: "vote"') && votes.includes('op: "unvote"'), "rsvp and vote ops");
assert(script.includes('op: "nominate"') && script.includes('op: "join"') && script.includes('op: "leave"'), "table ops");
assert(script.includes("Save my hearts") && script.includes("Pick up to 8 games."), "heart cap copy");
assert(!script.includes("Top pick") && !script.includes("I'd play") && !script.includes("Rather not"), "no new vote values");
assert(!new RegExp(["Meeple", "Planner"].join(""), "i").test(page + script + index), "no copied product name");
assert(!script.includes("View on publisher"), "no publisher link");
assert(script.includes("gd-event-card") && script.includes("gd-vote-row") && script.includes("gd-table-svg"), "card markup");
assert(script.includes("gd-seat-dot-taken") && script.includes("gd-seat-dot-open"), "seat dot classes");
assert(script.includes("gd-going-count") && script.includes("goingCountLine"), "going line uses totals");
assert(script.includes("playerCountChip") && script.includes("playTimeChip"), "vote chips use catalog fields");
assert(script.includes("gd-food-card"), "food cards");

const sharedStart = page.indexOf(':root[data-look="hig"][data-theme="dark"]');
const sharedEnd = page.indexOf("html {", sharedStart);
const shared = page.slice(sharedStart, sharedEnd);
assert(shared.includes('[data-theme="darkwood"]') && shared.includes('[data-theme="neongrid"]'), "shared dark themes stay grouped");
assert(shared.includes("--bg:#000000") && shared.includes("--accent:#0a84ff") && !shared.includes("--brand:"), "shared hig dark surfaces stay black and blue");
assert(!shared.includes("#15100d") && !shared.includes("#d1a15b") && !shared.includes("#241812"), "shared hig block has no wood colors");

const woodSelectors = [
  ':root[data-theme="darkwood"] .gd-event-card',
  ':root[data-theme="darkwood"] .gd-vote-board',
  ':root[data-theme="darkwood"] .gd-vote-row',
  ':root[data-theme="darkwood"] .gd-table',
  ':root[data-theme="darkwood"] #gd-nominate',
  ':root[data-theme="darkwood"] #gd-food',
  ':root[data-theme="darkwood"] .gd-item',
  ':root[data-theme="darkwood"] #gd-list',
  ':root[data-theme="darkwood"] #gd-play',
  ':root[data-theme="darkwood"] #gd-tables.gd-card'
];
woodSelectors.forEach(function (selector) {
  assert(page.includes(selector), "missing wood selector " + selector);
});
assert(page.includes("--gd-wood-bg:#15100d"), "wood background token");
assert(page.includes("--gd-wood-card:#241812"), "wood card token");
assert(page.includes("--gd-wood-brand:#d1a15b"), "wood brand token");
assert(page.includes("--gd-wood-accent:#e9b66a"), "wood accent token");
assert(page.includes("prefers-reduced-motion"), "reduced motion");
assert(page.includes("forced-colors: active"), "forced colors");
assert(index.includes(':root[data-theme="darkwood"] .game-day-entry'), "home teaser wood selector");
assert(index.includes("--gd-wood-card:#241812"), "home teaser wood card token");
assert(!index.includes(':root[data-theme="darkwood"] .card {'), "catalog cards are not wood");
assert(!index.includes(':root[data-theme="darkwood"] a.card'), "catalog links are not wood");

const rules = read("docs/accounts/firestore.rules");
assert(rules.includes("v.107 (VERSION " + version + ")"), "rules header version");
assert(rules.includes("allowlist") && rules.includes("match /voteEvents/"), "rules body still present");

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("game day cards checks passed");
