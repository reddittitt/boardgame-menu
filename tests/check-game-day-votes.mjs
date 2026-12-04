/* Game Day vote client. Run: node tests/check-game-day-votes.mjs */
import fs from "fs";
import path from "path";
import vm from "vm";
import { fileURLToPath } from "url";
import { createBackend } from "./gameday-harness.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];
const FAKE = "http://127.0.0.1:8123/exec";

function assert(cond, message) {
  if (!cond) failures.push(message);
}

function same(actual, expected, message) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures.push(message + "\n  actual: " + JSON.stringify(actual) + "\n  expected: " + JSON.stringify(expected));
}

function loadApi() {
  const context = vm.createContext({ console: console });
  context.window = context;
  context.globalThis = context;
  vm.runInContext(fs.readFileSync(path.join(root, "game-day-votes.js"), "utf8"), context, {
    filename: "game-day-votes.js"
  });
  return context.GameDayVotes;
}

function memoryStorage() {
  const data = {};
  return {
    getItem: function (key) { return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null; },
    setItem: function (key, value) { data[key] = String(value); },
    removeItem: function (key) { delete data[key]; }
  };
}

function etMillis(date, hm) {
  const parts = date.split("-").map(Number);
  const clock = hm.split(":").map(Number);
  const offsets = [4, 5, 6];
  for (let i = 0; i < offsets.length; i++) {
    const utc = Date.UTC(parts[0], parts[1] - 1, parts[2], clock[0] + offsets[i], clock[1]);
    const formatted = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23"
    }).formatToParts(new Date(utc));
    const map = {};
    formatted.forEach(function (part) { map[part.type] = part.value; });
    let hour = map.hour;
    if (hour === "24") hour = "00";
    if (map.year + "-" + map.month + "-" + map.day + " " + hour + ":" + map.minute === date + " " + hm) return utc;
  }
  throw new Error("no Eastern Time instant for " + date + " " + hm);
}

const days = JSON.parse(fs.readFileSync(path.join(root, "data/game-days.json"), "utf8"));
const liveId = String(days.endpoint || "").split("/s/")[1].split("/")[0];
assert(liveId && liveId.length > 20, "published endpoint id can be read");

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const start = html.indexOf("/* picker-votes:start */");
const end = html.indexOf("/* picker-votes:end */");
assert(start > 0 && end > start, "picker vote helpers are marked");
const picker = new Function(html.slice(start, end) + "\nreturn { cleanVoterName, tallyVotes };")();
const api = loadApi();

const samples = ["", "   ", " Sam ", "Sam  Jo", "A".repeat(24), "A".repeat(25), "  " + "B".repeat(30) + "  ", "Ann\nMarie", "Sam\tJo", null, undefined];
samples.forEach(function (sample) {
  assert(api.cleanVoterName(sample) === picker.cleanVoterName(sample), "cleanVoterName diverges for " + JSON.stringify(sample));
});
assert(api.cleanVoterName("  Sam   Jo  ") === "Sam Jo", "inner spaces");
assert(api.cleanVoterName("abcdefghijklmnopqrstuvwx") === "abcdefghijklmnopqrstuvwx", "24 chars stay");
assert(api.cleanVoterName("abcdefghijklmnopqrstuvwxy") === "abcdefghijklmnopqrstuvwx", "25 chars cap");

assert(api.parsePicks(["Azul", "azul", "jaipur", "nope!"], function (slug) { return slug !== "missing"; }).join(",") === "azul,jaipur", "parse array");
assert(api.parsePicks("azul, jaipur, azul").join(",") === "azul,jaipur", "parse comma string");
assert(api.parsePicks(["azul", "missing"], function (slug) { return slug === "azul"; }).join(",") === "azul", "known drops slugs");
const many = [];
for (let i = 0; i < 10; i += 1) many.push("g" + i);
const capped = api.parsePicks(many);
assert(capped.length === 8 && capped[0] === "g0" && capped[7] === "g7", "parse cap " + capped.join(","));

assert(api.votesUrl(FAKE, "2026-12-19") === FAKE + "?event=2026-12-19&view=votes", "votes url");
assert(api.votesUrl(FAKE + "?x=1", "2026-12-19") === FAKE + "?x=1&event=2026-12-19&view=votes", "votes url keeps a query");
assert(api.votesUrl("https://evil.example/exec", "2026-12-19") === "", "votes url refuses other hosts");
assert(api.votesUrl("", "2026-12-19") === "", "votes url refuses an empty endpoint");
assert(api.votesUrl("https://script.google.com/macros/s/PASTE_THE_LONG_ID/exec", "2026-12-19") === "", "votes url refuses a placeholder");

const key = "b".repeat(32);
const rowId = "c".repeat(32);
const parsed = api.parseVotesPayload({
  ok: true,
  eventId: "2026-12-19",
  open: true,
  closesAt: "2026-12-19T14:00",
  closesLabel: "2:00 PM ET",
  votes: [
    { id: rowId, name: "  Sam   Jo  ", picks: ["azul", "nope"], editKey: key, updated: "2026-12-19T15:00:00.000Z" },
    { id: "not-an-id", name: "Pat", picks: ["azul"] },
    { id: "d".repeat(32), name: "   ", picks: ["azul"] }
  ]
}, function (slug) { return slug === "azul"; });
assert(parsed.ready === true && parsed.open === true, "new script is ready");
assert(parsed.closesAt === "2026-12-19T14:00" && parsed.closesLabel === "2:00 PM ET", "close fields");
assert(parsed.votes.length === 1 && parsed.votes[0].name === "Sam Jo" && parsed.votes[0].picks.join(",") === "azul", "hostile row cleaned");
assert(!Object.prototype.hasOwnProperty.call(parsed.votes[0], "editKey"), "editKey is not copied");
assert(!JSON.stringify(parsed).includes(key), "edit key value is dropped");
assert(!JSON.stringify(parsed).includes("editKey"), "editKey name is dropped");
const oldScript = api.parseVotesPayload({ ok: true, eventId: "2026-12-19", rsvps: [], food: [], tables: [] });
assert(oldScript.ready === false && oldScript.votes.length === 0, "old script is not ready");
const emptyReady = api.parseVotesPayload({ ok: true, votes: [], open: false, closesAt: "2026-12-19T14:00", closesLabel: "2:00 PM ET" });
assert(emptyReady.ready === true && emptyReady.open === false && emptyReady.votes.length === 0, "empty votes array is ready");

const nameOf = function (slug) {
  return { azul: "Azul", jaipur: "Jaipur", codenames: "Codenames" }[slug] || slug;
};
const votes = [
  { name: "Sam", picks: ["azul", "jaipur"] },
  { name: "Jo", picks: ["azul", "codenames"] }
];
same(api.tally(votes, nameOf), picker.tallyVotes(votes, nameOf), "tally matches the picker order and names");
const tied = api.tally([
  { name: "Sam", picks: ["catan"] },
  { name: "Jo", picks: ["azul"] }
], function () { return "Same"; });
assert(tied.map(function (row) { return row.slug; }).join(",") === "azul,catan", "slug breaks a name tie");
assert(tied[0].names.join(",") === "Jo" && tied[1].names.join(",") === "Sam", "names stay in vote order");

const backend = createBackend();
backend.setNow(etMillis("2026-12-19", "10:00"));
const calls = [];

function fetchFn(url, options) {
  const href = String(url || "");
  let host = "";
  try { host = new URL(href).hostname; } catch (err) { host = ""; }
  if (host !== "127.0.0.1" || href.indexOf(liveId) !== -1) throw new Error("refusing non-local Game Day endpoint");
  calls.push({ url: href, options: options || {} });
  const method = options && options.method ? options.method : "GET";
  let payload;
  if (method === "GET") {
    const parsedUrl = new URL(href);
    const eventId = parsedUrl.searchParams.get("event") || "";
    payload = parsedUrl.searchParams.get("view") === "votes" ? backend.getVotes(eventId) : backend.get(eventId);
  } else {
    payload = backend.post(JSON.parse(options.body));
  }
  return Promise.resolve({
    text: function () { return Promise.resolve(JSON.stringify(payload)); }
  });
}

let refused = false;
try {
  fetchFn("https://script.google.com/macros/s/not-the-live-id/exec?event=2026-12-19&view=votes", { method: "GET" });
} catch (err) {
  refused = true;
}
assert(refused, "fetchFn throws unless the host is 127.0.0.1");

const blank = memoryStorage();
const createdKey = api.deviceKey(blank);
assert(/^[a-f0-9]{32}$/.test(createdKey), "device key is 32 hex");
assert(blank.getItem("bgq-gameday-key") === createdKey, "device key is stored under the RSVP name");
assert(api.deviceKey(blank) === createdKey, "device key is reused");

const storage = memoryStorage();
const seeded = "ab".repeat(16);
storage.setItem("bgq-gameday-key", seeded);
assert(api.deviceKey(storage) === seeded, "an existing RSVP key is the vote key");

const loaded = await api.loadVotes(fetchFn, FAKE, "2026-12-19", function (slug) { return slug === "azul" || slug === "jaipur"; });
assert(loaded.ok === true && loaded.ready === true && loaded.votes.length === 0 && loaded.open === true, "load empty " + JSON.stringify(loaded));
const getCall = calls[calls.length - 1];
assert(getCall.options.method === "GET" && getCall.options.cache === "no-store" && getCall.options.credentials === "omit", "load uses a simple GET");
assert(!getCall.options.headers, "load adds no headers");

const beforeReject = calls.length;
const emailed = await api.saveVote(fetchFn, FAKE, { eventId: "2026-12-19", editKey: seeded, name: "a@b.co", picks: ["azul"] });
assert(emailed.ok === false && /email/i.test(emailed.error), "client rejects an email");
const hyphenName = await api.saveVote(fetchFn, FAKE, { eventId: "2026-12-19", editKey: seeded, name: "-cmd", picks: ["azul"] });
assert(hyphenName.ok === false && hyphenName.error === "That text isn't allowed.", "client rejects -cmd");
const hyphenFormula = await api.saveVote(fetchFn, FAKE, { eventId: "2026-12-19", editKey: seeded, name: "-1&C3", picks: ["azul"] });
assert(hyphenFormula.ok === false && hyphenFormula.error === "That text isn't allowed.", "client rejects -1&C3");
const atName = await api.saveVote(fetchFn, FAKE, { eventId: "2026-12-19", editKey: seeded, name: "@cmd", picks: ["azul"] });
assert(atName.ok === false && atName.error === "That text isn't allowed.", "client rejects @cmd");
const tabName = await api.saveVote(fetchFn, FAKE, { eventId: "2026-12-19", editKey: seeded, name: "\tSam", picks: ["azul"] });
assert(tabName.ok === false && tabName.error === "That text isn't allowed.", "client rejects a leading tab");
const phoned = await api.saveVote(fetchFn, FAKE, { eventId: "2026-12-19", editKey: seeded, name: "555-123-4567", picks: ["azul"] });
assert(phoned.ok === false && /phone/i.test(phoned.error), "client rejects a phone");
const none = await api.saveVote(fetchFn, FAKE, { eventId: "2026-12-19", editKey: seeded, name: "Sam", picks: [] });
assert(none.ok === false && none.error === "Pick at least one game.", "client rejects zero picks");
const tooMany = await api.saveVote(fetchFn, FAKE, {
  eventId: "2026-12-19",
  editKey: seeded,
  name: "Sam",
  picks: ["g0", "g1", "g2", "g3", "g4", "g5", "g6", "g7", "g8"]
});
assert(tooMany.ok === false && tooMany.error === "Pick up to 8 games.", "client rejects nine picks");
assert(calls.length === beforeReject, "rejected votes never reach the network");

const saved = await api.saveVote(fetchFn, FAKE, {
  eventId: "2026-12-19",
  id: "",
  editKey: seeded,
  name: "  Sam   Jo ",
  picks: ["Azul", "azul", "jaipur"]
});
assert(saved.ok === true && saved.ready === true && saved.votes.length === 1, "save " + JSON.stringify(saved));
assert(saved.votes[0].name === "Sam Jo" && saved.votes[0].picks.join(",") === "azul,jaipur", "saved name and picks");
const postCall = calls[calls.length - 1];
assert(postCall.options.method === "POST", "save posts");
assert(postCall.options.cache === "no-store" && postCall.options.credentials === "omit", "save is not cached");
assert(postCall.options.headers["Content-Type"] === "text/plain;charset=UTF-8", "save uses text/plain");
assert(Object.keys(postCall.options.headers).length === 1, "save adds no custom headers");
const sent = JSON.parse(postCall.options.body);
same(Object.keys(sent).sort(), ["editKey", "eventId", "id", "name", "op", "picks"], "save body fields");
assert(sent.op === "vote" && sent.editKey === seeded && sent.picks.join(",") === "azul,jaipur", "save body values");
api.rememberVote(storage, "2026-12-19", saved.votes[0].id);
assert(api.storedVoteId(storage, "2026-12-19") === saved.votes[0].id, "stored vote id");
assert(storage.getItem("bgq-gameday-vote-2026-12-19") === saved.votes[0].id, "vote id storage name");

const reloaded = await api.loadVotes(fetchFn, FAKE, "2026-12-19");
assert(reloaded.ok === true && reloaded.votes.length === 1 && reloaded.votes[0].name === "Sam Jo", "reload");
const replaced = await api.saveVote(fetchFn, FAKE, {
  eventId: "2026-12-19",
  id: api.storedVoteId(storage, "2026-12-19"),
  editKey: seeded,
  name: "Sammy",
  picks: ["jaipur"]
});
assert(replaced.ok === true && replaced.votes.length === 1 && replaced.votes[0].name === "Sammy", "replace");
assert(replaced.votes[0].picks.join(",") === "jaipur" && replaced.votes[0].id === saved.votes[0].id, "replace keeps one row");
const cleared = await api.clearVote(fetchFn, FAKE, {
  eventId: "2026-12-19",
  id: replaced.votes[0].id,
  editKey: seeded
});
assert(cleared.ok === true && cleared.votes.length === 0, "clear " + JSON.stringify(cleared));
const clearCall = calls[calls.length - 1];
assert(clearCall.options.headers["Content-Type"] === "text/plain;charset=UTF-8", "clear uses text/plain");
assert(JSON.parse(clearCall.options.body).op === "unvote", "clear sends unvote");
api.forgetVote(storage, "2026-12-19");
assert(api.storedVoteId(storage, "2026-12-19") === "", "forget vote id");
assert(api.deviceKey(storage) === seeded, "clearing a vote keeps the device key");

const home = fs.readFileSync(path.join(root, "index.html"), "utf8");
const dayPage = fs.readFileSync(path.join(root, "game-day.html"), "utf8");
assert(!home.includes("game-day-votes.js"), "home page does not load the vote module");
const votesSrc = dayPage.indexOf('src="./game-day-votes.js"');
const daySrc = dayPage.indexOf('src="./game-day.js"');
assert(votesSrc > 0 && daySrc > votesSrc, "game day page loads the vote module first");

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;");
const respondAt = sw.indexOf("respondWith", guardAt);
assert(guardAt > 0 && respondAt > guardAt, "origin guard stays before respondWith");
assert(sw.includes('"./game-day-votes.js"'), "vote module is in the shell");
assert(sw.includes('var VERSION = "2026.11.21.84"'), "service worker version");

const clientSrc = fs.readFileSync(path.join(root, "game-day-votes.js"), "utf8");
assert(!clientSrc.replace(/fetchFn\s*\(/g, "").includes("fetch("), "vote module does not call global fetch");
assert(!clientSrc.includes(liveId), "vote module does not contain the live endpoint id");

function walk(dir) {
  fs.readdirSync(dir).forEach(function (name) {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) {
      walk(full);
      return;
    }
    if (fs.readFileSync(full, "utf8").includes(liveId)) failures.push(full + " contains the live endpoint id");
  });
}
walk(path.join(root, "tests"));
["game-day.js", "game-day.html"].forEach(function (name) {
  assert(!fs.readFileSync(path.join(root, name), "utf8").includes(liveId), name + " does not contain the live endpoint id");
});

assert(api.POLL_BASE_MS === 30000 && api.POLL_MAX_MS === 120000, "poll bounds");
assert(api.nextPollDelay(0) === 30000, "base poll delay");
assert(api.nextPollDelay(1) === 60000, "first backoff");
assert(api.nextPollDelay(2) === 120000, "second backoff");
assert(api.nextPollDelay(3) === 120000 && api.nextPollDelay(8) === 120000, "backoff cap");
assert(api.pollRetryNote(60000) === "Couldn't refresh. Trying again in a minute.", "minute note");
assert(api.pollRetryNote(120000) === "Couldn't refresh. Trying again in a couple of minutes.", "capped note");
assert(api.updatedAgoLabel(0) === "Updated just now.", "just now");
assert(api.updatedAgoLabel(9000) === "Updated just now.", "under 10 seconds");
assert(api.updatedAgoLabel(20000) === "Updated 20 seconds ago.", "20 seconds");
assert(api.updatedAgoLabel(60000) === "Updated 1 minute ago.", "1 minute");
assert(api.updatedAgoLabel(120000) === "Updated 2 minutes ago.", "2 minutes");
const closeMs = api.closesAtMillis("2026-12-19T14:00");
assert(closeMs === etMillis("2026-12-19", "14:00"), "closesAt is 2:00 PM Eastern");
assert(closeMs !== Date.parse("2026-12-19T14:00Z"), "closesAt is not parsed as Zulu");
assert(api.closesAtMillis("2026-12-19T14:00Z") === null, "zulu suffix is rejected");
assert(api.closesAtMillis("2026-07-18T14:00") === etMillis("2026-07-18", "14:00"), "daylight close");
assert(api.clockReachedClose("2026-12-19T14:00", closeMs - 1) === false, "one millisecond early");
assert(api.clockReachedClose("2026-12-19T14:00", closeMs) === true, "at the close instant");
assert(api.visibleRefreshDue(0, closeMs) === true, "missing stamp refreshes");
assert(api.visibleRefreshDue(closeMs - 2000, closeMs) === false, "fresh stamp waits");
assert(api.visibleRefreshDue(closeMs - 2001, closeMs) === true, "stale stamp refreshes");

const pageJs = fs.readFileSync(path.join(root, "game-day.js"), "utf8");
const pollStart = pageJs.indexOf("function pollVotes");
const pollEnd = pageJs.indexOf("function onPollTick");
assert(pollStart > 0 && pollEnd > pollStart, "quiet poll function");
const pollBody = pageJs.slice(pollStart, pollEnd);
assert(pollBody.includes("api.loadVotes(pageFetch"), "poll reuses loadVotes");
assert(!pollBody.includes("fetch("), "poll does not call global fetch");
assert(pageJs.includes('document.addEventListener("visibilitychange"'), "page pauses on a hidden tab");
assert(pageJs.includes('window.addEventListener("pagehide"'), "page clears the timer on hide");
assert(!pageJs.includes("These counts are as of the last save"), "static as-of line is gone");

if (failures.length) {
  console.error(failures.join("\n\n"));
  process.exit(1);
}
console.log("game day votes passed");
