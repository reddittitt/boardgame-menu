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
  const context = vm.createContext({ console: console, Date: Date, Intl: Intl });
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
const hundred = [];
for (let h = 0; h < 100; h++) hundred.push("g" + h);
const wideParse = api.parsePicks(hundred.concat("g100"), null, 100);
assert(wideParse.length === 100 && wideParse[0] === "g0" && wideParse[99] === "g99", "parse cap can be 100");
assert(api.parsePicks(hundred).length === 8, "default parse cap stays 8");

assert(api.votesUrl(FAKE, "2026-12-19") === FAKE + "?event=2026-12-19&view=votes", "votes url");
assert(api.votesUrl(FAKE + "?x=1", "2026-12-19") === FAKE + "?x=1&event=2026-12-19&view=votes", "votes url keeps a query");
assert(api.votesUrl("https://evil.example/exec", "2026-12-19") === "", "votes url refuses other hosts");
assert(api.votesUrl("", "2026-12-19") === "", "votes url refuses an empty endpoint");
assert(api.votesUrl("https://script.google.com/macros/s/PASTE_THE_LONG_ID/exec", "2026-12-19") === "", "votes url refuses a placeholder");

assert(api.pollDelay(0) === 30000, "poll base " + api.pollDelay(0));
assert(api.pollDelay(1) === 60000, "poll backoff 1 " + api.pollDelay(1));
assert(api.pollDelay(2) === 120000, "poll backoff 2 " + api.pollDelay(2));
assert(api.pollDelay(3) === 180000, "poll backoff cap " + api.pollDelay(3));
assert(api.pollDelay(6) === 180000, "poll backoff stays capped " + api.pollDelay(6));
assert(api.updatedAgoText(0) === "Updated just now.", "updated now");
assert(api.updatedAgoText(9000) === "Updated just now.", "updated 9s");
assert(api.updatedAgoText(20000) === "Updated 20 seconds ago.", "updated 20s");
assert(api.updatedAgoText(60000) === "Updated 1 minute ago.", "updated 1m");
assert(api.updatedAgoText(120000) === "Updated 2 minutes ago.", "updated 2m");
const closeAt = etMillis("2026-12-19", "14:00");
assert(api.etWallMillis("2026-12-19T14:00") === closeAt, "winter wall millis");
assert(api.etWallMillis("2026-06-20T14:00") === etMillis("2026-06-20", "14:00"), "summer wall millis");
assert(api.closesAtReached("2026-12-19T14:00", closeAt - 1) === false, "13:59 is still open");
assert(api.closesAtReached("2026-12-19T14:00", closeAt) === true, "14:00 has closed");
assert(api.closesAtReached("2026-12-19T14:00Z", closeAt) === false, "zulu suffix is not a wall time");
assert(api.closesAtReached("", closeAt) === false, "missing closesAt");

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
const nine = ["g0", "g1", "g2", "g3", "g4", "g5", "g6", "g7", "g8"];
const vacationNine = await api.saveVote(fetchFn, FAKE, {
  eventId: "2027-01-18",
  editKey: seeded,
  name: "Sam",
  picks: nine,
  picksMax: 100
});
assert(vacationNine.ok === true && vacationNine.votes[0].picks.length === 9, "client allows nine when the cap is 100");
const vacationBody = JSON.parse(calls[calls.length - 1].options.body);
assert(vacationBody.picks.length === 9 && !Object.prototype.hasOwnProperty.call(vacationBody, "picksMax"), "picksMax stays off the wire");
const beforeHundred = calls.length;
const tooWide = [];
for (let w = 0; w < 101; w++) tooWide.push("g" + w);
const vacationTooMany = await api.saveVote(fetchFn, FAKE, {
  eventId: "2027-01-18",
  editKey: seeded,
  name: "Sam",
  picks: tooWide,
  picksMax: 100
});
assert(vacationTooMany.ok === false && vacationTooMany.error === "Pick up to 100 games.", "client rejects 101");
assert(calls.length === beforeHundred, "a 101st heart is not posted");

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

const UNCONFIRMED = "We couldn't confirm your vote saved. Please try again in a minute.";
const voteId = "cd".repeat(16);

function jsonFetch(handler) {
  return function (url, options) {
    const method = options && options.method ? options.method : "GET";
    const href = String(url || "");
    if (href.indexOf("script.google") !== -1) throw new Error("refusing live endpoint");
    const payload = handler(href, options || {}, method);
    return Promise.resolve({
      text: function () { return Promise.resolve(JSON.stringify(payload)); }
    });
  };
}

const emptyCalls = [];
const emptySaved = await api.saveVote(jsonFetch(function (url, options, method) {
  emptyCalls.push({ method: method, cache: options.cache, credentials: options.credentials });
  return {
    ok: true,
    eventId: "2026-12-19",
    votes: [],
    open: true,
    closesAt: "2026-12-19T14:00",
    closesLabel: "2:00 PM ET"
  };
}), FAKE, { eventId: "2026-12-19", editKey: seeded, name: "Sam", picks: ["azul"] });
assert(emptySaved.ok === false && emptySaved.unconfirmed === true && emptySaved.error === UNCONFIRMED, "ok with no vote is not saved " + JSON.stringify(emptySaved));
assert(emptyCalls.length === 2 && emptyCalls[0].method === "POST" && emptyCalls[1].method === "GET", "empty save does one confirm GET " + JSON.stringify(emptyCalls));
assert(emptyCalls[1].cache === "no-store" && emptyCalls[1].credentials === "omit", "confirm GET is read-only");
assert(!emptyCalls[1].method || emptyCalls[1].method === "GET", "confirm is not a second POST");
const quiet = memoryStorage();
assert(api.storedVoteId(quiet, "2026-12-19") === "", "unconfirmed save does not write a vote id");

let missingCalls = 0;
const missingOk = await api.saveVote(jsonFetch(function () {
  missingCalls += 1;
  return { eventId: "2026-12-19", votes: [{ id: voteId, name: "Sam", picks: ["azul"] }], open: true };
}), FAKE, { eventId: "2026-12-19", editKey: seeded, name: "Sam", picks: ["azul"] });
assert(missingOk.ok === false && missingOk.unconfirmed !== true, "missing ok is not success " + JSON.stringify(missingOk));
assert(missingCalls === 1, "missing ok does not confirm with a GET");

const presentCalls = [];
const present = await api.saveVote(jsonFetch(function (url, options, method) {
  presentCalls.push(method);
  return {
    ok: true,
    eventId: "2026-12-19",
    open: true,
    closesAt: "2026-12-19T14:00",
    closesLabel: "2:00 PM ET",
    votes: [{ id: voteId, name: "Sam", picks: ["azul"] }]
  };
}), FAKE, { eventId: "2026-12-19", editKey: seeded, name: "Sam", picks: ["azul"] });
assert(present.ok === true && present.votes.length === 1 && present.votes[0].id === voteId, "ok with the vote succeeds " + JSON.stringify(present));
assert(presentCalls.join(",") === "POST", "a confirmed save does not GET");
assert(api.confirmSaved(present, "", "sam") === true, "confirmSaved matches the name");
assert(api.confirmSaved({ ok: true, votes: [] }, voteId, "Sam") === false, "confirmSaved rejects an empty list");

let recoveredCalls = 0;
const recovered = await api.saveVote(jsonFetch(function (url, options, method) {
  recoveredCalls += 1;
  if (method === "POST") {
    return { ok: true, eventId: "2026-12-19", votes: [], open: true, closesAt: "2026-12-19T14:00", closesLabel: "2:00 PM ET" };
  }
  return {
    ok: true,
    eventId: "2026-12-19",
    open: true,
    closesAt: "2026-12-19T14:00",
    closesLabel: "2:00 PM ET",
    votes: [{ id: voteId, name: "Sam", picks: ["azul"] }]
  };
}), FAKE, { eventId: "2026-12-19", editKey: seeded, name: "Sam", picks: ["azul"] });
assert(recovered.ok === true && recovered.votes[0].id === voteId, "a follow-up GET can confirm the save");
assert(recoveredCalls === 2, "recovery is one GET");

const clearGone = [];
const clearOk = await api.clearVote(jsonFetch(function (url, options, method) {
  clearGone.push(method);
  return { ok: true, eventId: "2026-12-19", votes: [], open: true };
}), FAKE, { eventId: "2026-12-19", id: voteId, editKey: seeded });
assert(clearOk.ok === true && clearOk.votes.length === 0, "clear succeeds when the vote is gone");
assert(clearGone.join(",") === "POST", "a confirmed clear does not GET");

const clearStuck = [];
const clearMissing = await api.clearVote(jsonFetch(function (url, options, method) {
  clearStuck.push(method);
  return { ok: true, eventId: "2026-12-19", votes: [{ id: voteId, name: "Sam", picks: ["azul"] }], open: true };
}), FAKE, { eventId: "2026-12-19", id: voteId, editKey: seeded });
assert(clearMissing.ok === false && clearMissing.unconfirmed === true && clearMissing.error === UNCONFIRMED, "clear stays unconfirmed while the vote remains");
assert(clearStuck.join(",") === "POST,GET", "stuck clear does one GET");

function hex(n) {
  return n.toString(16).padStart(32, "0");
}

for (const date of ["2026-12-19", "2027-01-18"]) {
  const local = createBackend();
  const now = date === "2027-01-18" ? etMillis("2026-12-04", "12:00") : etMillis(date, "10:00");
  local.setNow(now);
  const sheetCalls = [];
  function sheetFetch(url, options) {
    const href = String(url || "");
    if (href.indexOf("script.google") !== -1 || href.indexOf(liveId) !== -1) throw new Error("refusing live endpoint");
    sheetCalls.push(options && options.method ? options.method : "GET");
    const method = options && options.method ? options.method : "GET";
    let payload;
    if (method === "GET") {
      const parsedUrl = new URL(href);
      const eventId = parsedUrl.searchParams.get("event") || "";
      payload = parsedUrl.searchParams.get("view") === "votes" ? local.getVotes(eventId) : local.get(eventId);
    } else {
      payload = local.post(JSON.parse(options.body));
    }
    return Promise.resolve({ text: function () { return Promise.resolve(JSON.stringify(payload)); } });
  }
  const keyA = "e".repeat(32);
  const keyB = "f".repeat(32);
  const first = await api.saveVote(sheetFetch, FAKE, {
    eventId: date,
    id: hex(1),
    editKey: keyA,
    name: "Sam",
    picks: ["azul"]
  });
  assert(first.ok === true && first.votes.length === 1 && first.votes[0].name === "Sam" && first.votes[0].id === hex(1), date + " client vote " + JSON.stringify(first));
  const listed = await api.loadVotes(sheetFetch, FAKE, date);
  assert(listed.ok === true && listed.votes.length === 1 && listed.votes[0].id === hex(1), date + " client get");
  const second = await api.saveVote(sheetFetch, FAKE, {
    eventId: date,
    id: hex(1),
    editKey: keyA,
    name: "Sam",
    picks: ["jaipur"]
  });
  assert(second.ok === true && second.votes.length === 1 && second.votes[0].picks[0] === "jaipur" && second.votes[0].id === hex(1), date + " client updates one row " + JSON.stringify(second));
  const taken = await api.saveVote(sheetFetch, FAKE, {
    eventId: date,
    id: hex(2),
    editKey: keyB,
    name: "sam",
    picks: ["azul"]
  });
  assert(taken.ok === false && taken.error === "That name is taken. Add a last initial." && taken.unconfirmed !== true, date + " client name taken " + JSON.stringify(taken));
  const removed = await api.clearVote(sheetFetch, FAKE, { eventId: date, id: hex(1), editKey: keyA });
  assert(removed.ok === true && removed.votes.length === 0, date + " client unvote " + JSON.stringify(removed));
  for (let n = 0; n < 40; n++) {
    const row = await api.saveVote(sheetFetch, FAKE, {
      eventId: date,
      id: hex(100 + n),
      editKey: hex(400 + n),
      name: "Voter " + n,
      picks: ["azul"]
    });
    if (!row.ok) failures.push(date + " client cap tripped early at " + n + " " + JSON.stringify(row));
  }
  const extra = await api.saveVote(sheetFetch, FAKE, {
    eventId: date,
    id: hex(900),
    editKey: hex(901),
    name: "Extra",
    picks: ["jaipur"]
  });
  assert(extra.ok === false && extra.error === "Voting is full for this game day.", date + " client 41st " + JSON.stringify(extra));
  const rsvpRow = local.post({
    op: "rsvp",
    eventId: date,
    id: hex(11),
    editKey: keyA,
    family: "The Garcias",
    adults: 2,
    kids: 1,
    status: "going",
    note: ""
  });
  assert(rsvpRow.ok === true && rsvpRow.rsvps.length === 1, date + " rsvp round trip " + JSON.stringify(rsvpRow));
  const rsvpAgain = local.post({
    op: "rsvp",
    eventId: date,
    id: hex(11),
    editKey: keyA,
    family: "The Garcias",
    adults: 3,
    kids: 0,
    status: "going",
    note: ""
  });
  assert(rsvpAgain.ok === true && rsvpAgain.rsvps.length === 1 && rsvpAgain.rsvps[0].adults === 3, date + " rsvp updates");
  const food = local.post({
    op: "food",
    eventId: date,
    id: hex(12),
    editKey: keyA,
    itemId: "drinks",
    name: "The Garcias",
    bringing: "seltzer",
    quantity: 6
  });
  assert(food.ok === true && food.food.length === 1 && food.food[0].quantity === 6, date + " food round trip");
  const foodAgain = local.post({
    op: "food",
    eventId: date,
    id: hex(12),
    editKey: keyA,
    itemId: "drinks",
    name: "The Garcias",
    bringing: "water",
    quantity: 8
  });
  assert(foodAgain.ok === true && foodAgain.food.length === 1 && foodAgain.food[0].bringing === "water", date + " food updates");
  const table = local.post({
    op: "nominate",
    eventId: date,
    id: hex(13),
    playerId: hex(14),
    editKey: keyA,
    game: "Azul",
    startTime: "15:30",
    seats: 4,
    name: "Alex",
    experience: "played"
  });
  assert(table.ok === true && table.tables.length === 1 && table.tables[0].id === hex(13), date + " table round trip " + JSON.stringify(table));
  const snap = local.get(date);
  assert(snap.rsvps.length === 1 && snap.food.length === 1 && snap.tables.length === 1, date + " snapshot round trip");
  assert(local.getVotes(date).votes.length === 40, date + " votes stay visible beside rsvps");
}

const home = fs.readFileSync(path.join(root, "index.html"), "utf8");
const dayPage = fs.readFileSync(path.join(root, "game-day.html"), "utf8");
const homeVotes = home.indexOf('src="./game-day-votes.js"');
const homeNight = home.indexOf('src="./game-night.js"');
assert(homeVotes > 0 && homeNight > homeVotes, "picker page loads the vote module before game night");
const votesSrc = dayPage.indexOf('src="./game-day-votes.js"');
const daySrc = dayPage.indexOf('src="./game-day.js"');
assert(votesSrc > 0 && daySrc > votesSrc, "game day page loads the vote module first");

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;");
const respondAt = sw.indexOf("respondWith", guardAt);
assert(guardAt > 0 && respondAt > guardAt, "origin guard stays before respondWith");
assert(sw.includes('"./game-day-votes.js"'), "vote module is in the shell");
assert(sw.includes('var VERSION = "2026.11.21.106"'), "service worker version");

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

if (failures.length) {
  console.error(failures.join("\n\n"));
  process.exit(1);
}
console.log("game day votes passed");
