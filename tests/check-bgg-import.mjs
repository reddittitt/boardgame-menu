/* BGG collection import. Run: node tests/check-bgg-import.mjs
   Nothing here contacts BoardGameGeek or the live /exec endpoint. */
import { createHash } from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createBackend } from "./gameday-harness.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];
const TOKEN = "TEST_TOKEN_NOT_REAL";
const SAMPLE = ["zz", "sample"].join("");
const URL_PREFIX = "https://boardgamegeek.com/xmlapi2/collection?username=";
const COLLECTION_URL = "https://boardgamegeek.com/xmlapi2/collection";

function assert(cond, message) {
  if (!cond) failures.push(message);
}

function keysOf(obj) {
  return Object.keys(obj).sort().join(",");
}

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function usernameOf(n) {
  return ["zz"].join("") + String(n).padStart(3, "0");
}

function collectionUrl(name) {
  return URL_PREFIX + encodeURIComponent(name) + "&own=1&subtype=boardgame&excludesubtype=boardgameexpansion&brief=1";
}

function call(backend, username) {
  const emitted = backend.doGet({ parameter: { action: "bggcollection", username: username } });
  return JSON.parse(emitted.text);
}

function arm(backend, item) {
  backend.setToken(TOKEN);
  if (item) backend.queueFetch([item]);
}

function audit(backend, secrets) {
  const blob = JSON.stringify({
    cache: backend.cacheDump(),
    written: backend.cacheLog(),
    logs: backend.logs()
  });
  secrets.forEach(function (secret) {
    if (secret && blob.indexOf(secret) !== -1) failures.push("response, cache, or log leaked a forbidden value");
  });
  backend.cacheLog().forEach(function (row) {
    assert(row.key.indexOf("bggc:") === 0 || row.key.indexOf("gd:") === 0, "unexpected cache key");
  });
  assert(backend.logs().length === 0, "script logged during import");
}

function extractFunction(src, name) {
  const re = new RegExp("^function " + name + "\\(", "m");
  const found = re.exec(src);
  if (!found) return "";
  const start = found.index;
  const brace = src.indexOf("{", start);
  let depth = 0;
  let quote = "";
  for (let i = brace; i < src.length; i++) {
    const c = src[i];
    if (quote) {
      if (c === "\\") { i += 1; continue; }
      if (c === quote) quote = "";
      continue;
    }
    if (c === "\"" || c === "'" || c === "`") { quote = c; continue; }
    if (c === "{") depth += 1;
    else if (c === "}") {
      depth -= 1;
      if (depth === 0) return src.slice(start, i + 1);
    }
  }
  return "";
}

const emptyXml = "<items totalitems=\"0\"></items>";
const markedXml = [
  "<items totalitems=\"3\" marker=\"SECRETXMLMARKER\">",
  "<item objectid=\"13\"><name>Catan &amp; Friends</name></item>",
  "<item objectid=\"20\"><name>Rock &#039;n &#x26; Roll</name></item>",
  "<item objectid=\"13\"><name>Duplicate</name></item>",
  "<item objectid=\"21\"><name>Has&#10;control</name></item>",
  "<item objectid=\"22\"><name>   spaced    name   </name></item>",
  "<item><name>No id</name></item>",
  "<item objectid=\"23\"></item>",
  "<item objectid=\"24\" />",
  "<item objectid=\"25\"><name>" + "N".repeat(70) + "</name></item>",
  "</items>"
].join("");

const plain = createBackend();
const snapshot = plain.doGet({ parameter: { event: "2026-12-19" } });
assert(snapshot.mime === "JSON", "snapshot mime");
assert(snapshot.text === JSON.stringify({ ok: true, eventId: "2026-12-19", rsvps: [], food: [], tables: [] }), "golden snapshot " + snapshot.text);
assert(JSON.stringify(plain.get("2026-12-19")) === snapshot.text, "doGet matches handleGet");
plain.setNow(Date.parse("2026-12-19T15:00:00.000Z"));
const votesText = plain.doGet({ parameter: { event: "2026-12-19", view: "votes" } }).text;
assert(votesText === JSON.stringify({
  ok: true,
  eventId: "2026-12-19",
  votes: [],
  open: true,
  closesAt: "2026-12-19T14:00",
  closesLabel: "2:00 PM ET"
}), "golden votes " + votesText);
assert(JSON.stringify(plain.getVotes("2026-12-19")) === votesText, "votes doGet matches handleGet");
const missingEvent = JSON.parse(plain.doGet({ parameter: {} }).text);
assert(missingEvent.ok === false && missingEvent.error === "Pick an event.", "no action still needs an event");

const unconfigured = createBackend();
const notReady = call(unconfigured, SAMPLE);
assert(notReady.ok === false && notReady.code === "not_configured" && keysOf(notReady) === "code,error,ok", "missing property");
assert(unconfigured.fetchLog().length === 0, "missing property does not fetch");
unconfigured.setToken("   ");
assert(call(unconfigured, SAMPLE).code === "not_configured", "blank property");
assert(unconfigured.fetchLog().length === 0, "blank property does not fetch");

const invalidNames = ["", "ab", "z".repeat(31), "a&b", "a/b", "a?x=1", "a%20b", "a\nb", "<script>", " " + SAMPLE, SAMPLE + " ", "two  words"];
invalidNames.forEach(function (name) {
  const backend = createBackend();
  arm(backend);
  const before = backend.cacheLog().length;
  const result = call(backend, name);
  assert(result.ok === false && result.code === "invalid_username" && result.error === "That doesn't look like a BGG username.", "rejected " + JSON.stringify(name));
  assert(backend.fetchLog().length === 0, "rejected name fetched");
  assert(backend.cacheLog().length === before, "rejected name spent budget");
  if (name) assert(JSON.stringify(result).indexOf(name) === -1, "rejected name echoed");
});

const validNames = ["abc", "A_b-c.d", "two words", "z".repeat(30)];
validNames.forEach(function (name) {
  const backend = createBackend();
  backend.setNow(5000000);
  arm(backend, { code: 200, body: emptyXml });
  const result = call(backend, name);
  assert(result.ok === true && result.status === "done" && result.count === 0, "accepted " + JSON.stringify(name));
  assert(backend.fetchLog().length === 1 && backend.fetchLog()[0].url === collectionUrl(name), "accepted url");
  audit(backend, [TOKEN, name, name.toLowerCase(), encodeURIComponent(name), COLLECTION_URL, "Bearer"]);
});

const parsed = createBackend();
parsed.setNow(8000000);
arm(parsed, { code: 200, body: markedXml });
const done = call(parsed, SAMPLE);
assert(keysOf(done) === "count,games,ok,status,truncated", "done shape " + keysOf(done));
assert(done.count === 5 && done.truncated === false, "parsed count");
assert(JSON.stringify(done.games) === JSON.stringify([
  { bggId: 13, name: "Catan & Friends" },
  { bggId: 20, name: "Rock 'n & Roll" },
  { bggId: 21, name: "Hascontrol" },
  { bggId: 22, name: "spaced name" },
  { bggId: 25, name: "N".repeat(60) }
]), "parsed games " + JSON.stringify(done.games));
done.games.forEach(function (game) {
  assert(keysOf(game) === "bggId,name", "game shape");
});
const fetched = parsed.fetchLog()[0];
assert(fetched.url === collectionUrl(SAMPLE), "collection url");
assert(fetched.url.indexOf("www.") === -1 && fetched.url.indexOf("https://boardgamegeek.com/xmlapi2/") === 0, "host without www");
assert(fetched.options.method === "get" && fetched.options.muteHttpExceptions === true && fetched.options.followRedirects === true, "fetch options");
assert(fetched.options.headers.Authorization === "Bearer " + TOKEN, "bearer header");
assert(fetched.options.headers.Accept === "application/xml", "accept header");
audit(parsed, [TOKEN, SAMPLE, SAMPLE.toLowerCase(), encodeURIComponent(SAMPLE), COLLECTION_URL, "SECRETXMLMARKER", "<item", "&amp;", "Bearer " + TOKEN]);

const queued = createBackend();
queued.setNow(9000000);
const queuedStarted = Date.now();
arm(queued, { code: 202, body: "queued-body-SECRETXMLMARKER" });
const queuedResult = call(queued, SAMPLE);
assert(Date.now() - queuedStarted < 1000, "queued returns without sleeping");
assert(keysOf(queuedResult) === "ok,retryAfterSeconds,status" && queuedResult.status === "queued" && queuedResult.retryAfterSeconds === 5, "queued shape");
assert(queued.fetchLog().length === 1, "queued fetches once");

const deniedCodes = [401, 403];
deniedCodes.forEach(function (code) {
  const backend = createBackend();
  backend.setNow(10000000 + code);
  arm(backend, { code: code, body: "<errors><error><message>nope</message></error></errors>" });
  const result = call(backend, SAMPLE);
  assert(result.code === "bgg_denied" && result.error === "BGG didn't accept the request. Cody may need to check the BGG token.", "denied " + code);
  assert(JSON.stringify(result).indexOf("nope") === -1, "denied hid the body");
});

[429, 500, 502, 503, 504].forEach(function (code) {
  const backend = createBackend();
  backend.setNow(11000000 + code);
  arm(backend, { code: code, body: "busy-SECRETXMLMARKER" });
  const result = call(backend, SAMPLE);
  assert(result.ok === true && result.status === "busy" && result.retryAfterSeconds === 10 && keysOf(result) === "ok,retryAfterSeconds,status", "busy " + code);
});

const blown = createBackend();
blown.setNow(12000000);
arm(blown, { throw: "SECRET_FETCH_BOOM" });
const blownResult = call(blown, SAMPLE);
assert(blownResult.code === "bgg_error" && blownResult.error === "BGG isn't answering right now. Try again later.", "thrown fetch");
assert(JSON.stringify(blownResult).indexOf("SECRET_FETCH_BOOM") === -1, "thrown fetch hid the message");
audit(blown, [TOKEN, SAMPLE, "SECRET_FETCH_BOOM", COLLECTION_URL]);

const other = createBackend();
other.setNow(13000000);
arm(other, { code: 404, body: "missing" });
assert(call(other, SAMPLE).code === "bgg_error", "other status");

const missingUser = createBackend();
missingUser.setNow(14000000);
arm(missingUser, { code: 200, body: "<errors><error><message>SECRETXMLMARKER unknown</message></error></errors>" });
const missing = call(missingUser, SAMPLE);
assert(missing.code === "not_found" && missing.error === "We couldn't find that BGG collection. Check the spelling, and that your collection is public.", "not found");
assert(JSON.stringify(missing).indexOf("SECRETXMLMARKER") === -1, "not found hid the body");
missingUser.setNow(14000000 + 299000);
const missingCached = call(missingUser, SAMPLE);
assert(missingCached.code === "not_found" && missingUser.fetchLog().length === 1, "not found stays cached");
missingUser.setNow(14000000 + 300000);
arm(missingUser, { code: 200, body: emptyXml });
const missingExpired = call(missingUser, SAMPLE);
assert(missingExpired.status === "done" && missingUser.fetchLog().length === 2, "not found expires");

const cached = createBackend();
cached.setNow(15000000);
arm(cached, { code: 200, body: markedXml });
call(cached, SAMPLE);
cached.setNow(15000000 + 5000);
const again = call(cached, SAMPLE);
assert(again.cached === true && again.count === 5 && cached.fetchLog().length === 1, "cached hit");
assert(keysOf(again) === "cached,count,games,ok,status,truncated", "cached shape");
cached.setNow(15000000 + 899000);
assert(call(cached, SAMPLE).cached === true && cached.fetchLog().length === 1, "cached through 899s");
cached.setNow(15000000 + 900000);
arm(cached, { code: 200, body: emptyXml });
const refreshed = call(cached, SAMPLE);
assert(refreshed.cached !== true && refreshed.count === 0 && cached.fetchLog().length === 2, "cache expires at 900s");

const bulkyNames = [];
let bulky = "<items>";
for (let n = 1; n <= 1500; n++) {
  const name = ("Q" + String(n).padStart(4, "0") + "W".repeat(60)).slice(0, 60);
  bulkyNames.push(name);
  bulky += "<item objectid=\"" + n + "\"><name>" + name + "</name></item>";
}
bulky += "</items>";
const bulkyBackend = createBackend();
bulkyBackend.setNow(16000000);
arm(bulkyBackend, { code: 200, body: bulky });
const bulkyResult = call(bulkyBackend, SAMPLE);
assert(bulkyResult.count === 1500 && bulkyResult.truncated === false && bulkyResult.games[1499].name.length === 60, "bulky returned");
assert(bulkyBackend.cacheDump().every(function (row) { return row.key === "bggc:last" || row.key.indexOf("gd:") === 0; }), "bulky was not cached");
assert(JSON.stringify(bulkyResult).length > 95000, "bulky payload is over the cache limit");

let many = "<items>";
for (let n = 1; n <= 2000; n++) many += "<item objectid=\"" + n + "\"><name>Game " + n + "</name></item>";
many += "</items>";
const truncated = createBackend();
truncated.setNow(17000000);
arm(truncated, { code: 200, body: many });
const truncatedResult = call(truncated, SAMPLE);
assert(truncatedResult.truncated === true && truncatedResult.count === 1500 && truncatedResult.games[0].bggId === 1 && truncatedResult.games[1499].bggId === 1500, "truncated at 1500");

const perUser = createBackend();
let perUserAt = 18000000;
for (let n = 0; n < 12; n++) {
  perUser.setNow(perUserAt);
  arm(perUser, { code: 202, body: "" });
  const result = call(perUser, SAMPLE);
  assert(result.status === "queued", "per-user request " + n);
  perUserAt += 5000;
}
perUser.setNow(perUserAt);
const perUserBlocked = call(perUser, SAMPLE);
assert(perUserBlocked.code === "rate_limited" && perUser.fetchLog().length === 12, "per-user cap");
perUser.setNow(perUserAt + 600000);
arm(perUser, { code: 202, body: "" });
assert(call(perUser, SAMPLE).status === "queued" && perUser.fetchLog().length === 13, "per-user window reset");

const global = createBackend();
let globalAt = 20000000;
for (let n = 1; n <= 40; n++) {
  global.setNow(globalAt);
  arm(global, { code: 200, body: emptyXml });
  assert(call(global, usernameOf(n)).status === "done", "global request " + n);
  globalAt += 5000;
}
global.setNow(globalAt);
const globalBlocked = call(global, usernameOf(41));
assert(globalBlocked.code === "rate_limited" && global.fetchLog().length === 40, "global cap");
const globalSecrets = [TOKEN, COLLECTION_URL, "Bearer"];
for (let n = 1; n <= 41; n++) globalSecrets.push(usernameOf(n), encodeURIComponent(usernameOf(n)));
audit(global, globalSecrets);

const spaced = createBackend();
spaced.setNow(30000000);
arm(spaced, { code: 200, body: emptyXml });
assert(call(spaced, usernameOf(1)).status === "done", "spacing first");
const spacedDump = JSON.stringify(spaced.cacheDump());
spaced.setNow(30000000 + 4999);
const spacedBusy = call(spaced, usernameOf(2));
assert(spacedBusy.ok === true && spacedBusy.status === "busy" && spacedBusy.retryAfterSeconds === 5, "spacing busy");
assert(spaced.fetchLog().length === 1, "spacing did not fetch");
assert(JSON.stringify(spaced.cacheDump()) === spacedDump, "spacing spent no budget");
spaced.setNow(30000000 + 5000);
arm(spaced, { code: 200, body: emptyXml });
assert(call(spaced, usernameOf(2)).status === "done" && spaced.fetchLog().length === 2, "spacing opens");

const daily = createBackend();
let dailyAt = 40000000;
for (let batch = 0; batch < 5; batch++) {
  for (let n = 1; n <= 40; n++) {
    daily.setNow(dailyAt);
    arm(daily, { code: 200, body: emptyXml });
    const result = call(daily, usernameOf(batch * 40 + n));
    assert(result.status === "done", "daily request " + (batch * 40 + n) + " " + JSON.stringify(result));
    dailyAt += 5000;
  }
  dailyAt += 600000;
}
daily.setNow(dailyAt);
const dailyBlocked = call(daily, usernameOf(201));
assert(dailyBlocked.code === "rate_limited" && daily.fetchLog().length === 200, "daily cap");
daily.setNow(dailyAt + 21600000);
arm(daily, { code: 200, body: emptyXml });
assert(call(daily, usernameOf(201)).status === "done" && daily.fetchLog().length === 201, "daily window reset");

const locked = createBackend();
locked.setNow(Date.parse("2026-12-19T15:00:00.000Z"));
locked.setToken(TOKEN);
locked.queueFetch([{ code: 200, body: emptyXml }]);
let voteDuringFetch = null;
locked.flags.onFetch = function () {
  assert(locked.flags.lockHeld === false, "lock held during fetch");
  voteDuringFetch = locked.post({
    op: "vote",
    eventId: "2026-12-19",
    id: "ab".repeat(16),
    editKey: "cd".repeat(16),
    name: "Sam",
    picks: ["azul"]
  });
};
const during = call(locked, SAMPLE);
assert(during.status === "done", "fetch completed around a vote");
assert(voteDuringFetch && voteDuringFetch.ok === true && voteDuringFetch.votes.length === 1, "vote during fetch " + JSON.stringify(voteDuringFetch));
assert(locked.flags.lockHeld === false, "lock released after fetch");

const gate = createBackend();
gate.setNow(50000000);
gate.setToken(TOKEN);
gate.flags.lockFail = true;
const gateResult = call(gate, SAMPLE);
assert(gateResult.ok === false && gate.fetchLog().length === 0, "lock failure does not fetch");
assert(keysOf(gateResult) === "error,ok", "lock failure shape");

const gs = read("apps-script/gameday.gs");
const fresh = gs.slice(gs.indexOf("function bggCollection"));
assert(fresh.indexOf("function bggCollection") === 0, "new code starts at bggCollection");
assert(!/Logger\.log|console\./.test(fresh), "new code does not log");
assert(!/Utilities\.sleep|\bSleep\(/.test(fresh), "new code does not sleep");
assert(!/XmlService/.test(fresh), "parser does not use XmlService");
assert(!/www\.boardgamegeek/.test(gs), "script does not use the www host");
assert((gs.match(/UrlFetchApp\.fetch\(/g) || []).length === 1, "one fetch call");
assert(gs.indexOf('"' + URL_PREFIX + '"') !== -1, "fetch host literal");
const tokenSpots = [];
let tokenFrom = 0;
while (gs.indexOf("BGG_API_TOKEN", tokenFrom) !== -1) {
  tokenSpots.push(gs.indexOf("BGG_API_TOKEN", tokenFrom));
  tokenFrom = gs.indexOf("BGG_API_TOKEN", tokenFrom) + 1;
}
const limitsAt = gs.indexOf("var LIMITS");
assert(tokenSpots.length === 2, "token key mentions " + tokenSpots.length);
tokenSpots.forEach(function (at) {
  if (at < limitsAt) return;
  assert(gs.slice(at - 13, at) === "getProperty(\"", "token key outside getProperty");
});
const readme = read("apps-script/README.md");
assert(readme.indexOf("BGG_API_TOKEN") !== -1, "readme names the property");
assert(readme.indexOf("authorizeExternalRequests") !== -1, "readme tells Cody to run the permission function");
assert(gs.indexOf("function authorizeExternalRequests()") !== -1 && gs.indexOf('return "ok";') !== -1, "permission function");
assert(readme.indexOf("You do not need a token for RSVPs") !== -1, "token sentence covers the older actions");

const bodies = {
  saveVote: "579337e44cf2aa0ffb3bc44534e19764579a94bcff2b3dc0ab178e77533467a8",
  removeVote: "c64dc27dee288ed84f6bf0439c787e4627fefea22c5c5bec573c909e8e253e9b",
  saveRsvp: "d4bb212f2e9c8c2455acae7dee67e23d49179e83c864e7a76c8fc88766de9cbb",
  saveFood: "d146df8cec0a717fe4a3382aad2fc88a00327d0adfd4c28deb83d4dcb4f60eda",
  removeFood: "20cdd6d9bd68055c9f4cc710d2157ccb09c9dc74c962d9292cb7ab896ca8b0d4",
  nominateTable: "8c272883c41d987b1bc032eaf7a2ca1e4780b2a2d9c789db46097c3256424d88",
  joinTable: "e27c3799bd649b4c98858e0fefb6c6c3720eb44c8748276edb29eb093ce90c3a",
  leaveTable: "73ffa793d23c5adf808854a58c7171939e8641788ddfbbcbf0bfdb7c62b5d0fd",
  handlePost: "b2e3a5e3aaf9c3a37179fdd94b53596f1d73278dbc10f0a67c213cfbe5d759a6",
  handleGet: "1913170204e83935f44ce3da5fa62cdfa3df197c89a22ecd98d2c303b096f85e",
  votesView: "0f76a38a75cd13a178dc2c1875ce645272e303bc5ec1abee578526278becaac8",
  snapshot: "2ffe9c1ac4d9e3755979cd3831bbab087c5f6c88c392999f0ccc1dbaf34b49ad"
};
Object.keys(bodies).forEach(function (name) {
  const body = extractFunction(gs, name);
  const hash = createHash("sha256").update(body).digest("hex");
  assert(body && hash === bodies[name], name + " changed " + hash);
});

function walk(dir, hits) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach(function (entry) {
    if (entry.name === "node_modules" || entry.name === ".git") return;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, hits);
      return;
    }
    if (!/\.(html|js|mjs|json|css|svg|md|txt|gs)$/.test(entry.name)) return;
    const text = fs.readFileSync(full, "utf8");
    const rel = path.relative(root, full);
    if (text.indexOf("BGG_API_TOKEN") !== -1 && rel !== "apps-script/gameday.gs" && rel !== "apps-script/README.md" && rel !== "tests/check-bgg-import.mjs") {
      hits.push(rel + " mentions the property key");
    }
    if (text.indexOf(TOKEN) !== -1 && rel !== "tests/check-bgg-import.mjs") hits.push(rel + " contains the test token");
  });
}
const mentions = [];
walk(root, mentions);
assert(mentions.length === 0, mentions.join("\n"));

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("bgg import checks ok");
