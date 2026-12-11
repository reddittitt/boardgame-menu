/* Rules for the Game Day Apps Script and the page's food math.
   Run: node tests/gameday-rules.mjs */
import fs from "fs";
import path from "path";
import vm from "vm";
import { fileURLToPath } from "url";
import { createBackend } from "./gameday-harness.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];

function assert(cond, message) {
  if (!cond) failures.push(message);
}

function same(actual, expected, message) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures.push(message + "\n  actual: " + JSON.stringify(actual) + "\n  expected: " + JSON.stringify(expected));
}

function loadGameDay() {
  const context = vm.createContext({ console: console });
  context.window = context;
  context.globalThis = context;
  vm.runInContext(fs.readFileSync(path.join(root, "game-day.js"), "utf8"), context, { filename: "game-day.js" });
  return context.GameDay;
}

const EVENT = "2026-11-21";
const KEY = "a".repeat(32);
const OTHER = "b".repeat(32);

function id(n) {
  return n.toString(16).padStart(32, "0");
}

function rsvp(extra) {
  return Object.assign({
    op: "rsvp",
    eventId: EVENT,
    id: id(1),
    editKey: KEY,
    family: "The Garcias",
    adults: 2,
    kids: 1,
    status: "going",
    note: "We'll bring a game"
  }, extra || {});
}

function checkScaling(GameDay) {
  const config = GameDay.parseConfig(JSON.parse(fs.readFileSync(path.join(root, "data/game-days.json"), "utf8")));
  const drinks = config.food.items.filter(function (item) { return item.id === "drinks"; })[0];
  const snacks = config.food.items.filter(function (item) { return item.id === "snacks"; })[0];
  const plates = config.food.items.filter(function (item) { return item.id === "plates"; })[0];
  const people = GameDay.foodPeople([
    { status: "going", adults: 10, kids: 10 },
    { status: "maybe", adults: 2, kids: 0 },
    { status: "no", adults: 4, kids: 1 }
  ], config.food);
  assert(people.people === 16, "10 adults + 10 kids at half, plus a maybe, is 16 (" + people.people + ")");
  assert(GameDay.foodPeople([{ status: "going", adults: 10, kids: 10 }], config.food).people === 15, "kids count as half");
  same(GameDay.suggestionLine(drinks, 15), "Drinks: about 2 per person, so ~30 cans", "drinks line");
  same(GameDay.suggestionLine(snacks, 15), "Snacks: 4 bags for 15 people", "snacks line");
  same(GameDay.suggestionLine(plates, 15), "Plates, cups, and napkins: about 1 per person, so ~15 place settings", "plates line");
  same(GameDay.formatDate("2026-11-21"), "Saturday, November 21, 2026", "date format");
  same(GameDay.nextDate(config.dates, "2026-11-20").id, "2026-11-21", "next date");
  assert(GameDay.nextDate(config.dates, "2027-03-01") == null, "no date after the list");
  assert(GameDay.endpointOpen("") === false, "empty endpoint is closed");
  assert(GameDay.endpointOpen("https://script.google.com/macros/s/abc_DEF-123/exec") === true, "exec url opens");
  assert(GameDay.endpointOpen("http://127.0.0.1:9/exec") === true, "loopback test url opens");
  assert(GameDay.endpointOpen("https://script.google.com/macros/s/PASTE_THE_LONG_ID/exec") === false, "placeholder stays closed");
  assert(GameDay.endpointOpen("https://evil.example/exec") === false, "other hosts stay closed");
  same(
    GameDay.totalsText([{ status: "going", adults: 10, kids: 10, family: "A" }]),
    "1 family going · 10 adults · 10 kids · 20 people",
    "totals"
  );
  assert(
    /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(config.endpoint),
    "published endpoint points at the deployed Apps Script web app"
  );
  assert(GameDay.endpointOpen(config.endpoint) === true, "published endpoint opens RSVPs");
  const joined = JSON.stringify(config);
  assert(!/street|avenue|boulevard|drive/i.test(joined), "config has no street address");
  assert(!joined.includes("@"), "config has no email");
}

function checkScript() {
  const backend = createBackend();
  const created = backend.post(rsvp());
  assert(created.ok === true, "create rsvp: " + JSON.stringify(created));
  assert(created.rsvps.length === 1, "one rsvp");
  assert(created.rsvps[0].family === "The Garcias", "family saved");
  assert(!Object.prototype.hasOwnProperty.call(created.rsvps[0], "editKey"), "edit key is not a field");
  assert(!JSON.stringify(created).includes(KEY), "response does not contain the edit key");
  assert(backend.flags.lockWaits > 0 && backend.flags.lockHeld === false, "lock was taken and released");

  const updated = backend.post(rsvp({ adults: 4, note: "Running late" }));
  assert(updated.ok === true && updated.rsvps.length === 1 && updated.rsvps[0].adults === 4, "same family updates");
  assert(updated.rsvps[0].note === "Running late", "note updates");

  const sneaky = backend.post(rsvp({ editKey: OTHER, family: "Hacker", adults: 9 }));
  assert(sneaky.ok === false, "wrong key is rejected");
  assert(backend.get(EVENT).rsvps[0].family === "The Garcias", "wrong key does not overwrite");

  const email = backend.post(rsvp({ id: id(2), editKey: OTHER, family: "Pat a@example.com" }));
  assert(email.ok === false && /email/i.test(email.error), "email rejected: " + JSON.stringify(email));
  const phone = backend.post(rsvp({ id: id(3), editKey: OTHER, note: "Call 555-123-4567" }));
  assert(phone.ok === false && /phone/i.test(phone.error), "phone rejected");
  assert(backend.get(EVENT).rsvps.length === 1, "bad contact info was not stored");

  assert(backend.post(rsvp({ id: id(4), editKey: OTHER, adults: 41 })).ok === false, "too many adults");
  assert(backend.post(rsvp({ id: id(5), editKey: OTHER, kids: "two" })).ok === false, "kids must be a number");
  assert(backend.post(rsvp({ id: id(6), editKey: OTHER, status: "host" })).ok === false, "bad status");
  assert(backend.post(rsvp({ id: id(7), editKey: OTHER, adults: 0, kids: 0, status: "going" })).ok === false, "going needs a person");
  assert(backend.post(rsvp({ id: id(8), editKey: OTHER, family: "=" + "cmd" })).ok === false, "formula text rejected");
  assert(backend.post(rsvp({ id: id(9), editKey: OTHER, family: "A".repeat(81) })).ok === false, "long name rejected");
  const declined = backend.post(rsvp({ id: id(10), editKey: OTHER, family: "The Ngs", adults: 0, kids: 0, status: "no", note: "" }));
  assert(declined.ok === true, "can't make it with nobody counted is allowed");

  const food = backend.post({
    op: "food",
    eventId: EVENT,
    id: id(20),
    editKey: KEY,
    itemId: "drinks",
    name: "The Garcias",
    bringing: "seltzer",
    quantity: 12
  });
  assert(food.ok === true && food.food.length === 1 && food.food[0].quantity === 12, "food claim");
  assert(!JSON.stringify(food.food).includes(KEY), "food response hides the edit key");
  const changed = backend.post({
    op: "food",
    eventId: EVENT,
    id: id(20),
    editKey: KEY,
    itemId: "drinks",
    name: "The Garcias",
    bringing: "water",
    quantity: 18
  });
  assert(changed.ok === true && changed.food.length === 1 && changed.food[0].bringing === "water", "food update");
  assert(backend.post({
    op: "unclaim",
    eventId: EVENT,
    id: id(20),
    editKey: OTHER
  }).ok === false, "wrong key cannot remove food");
  assert(backend.get(EVENT).food.length === 1, "food remains after a bad remove");
  assert(backend.post({ op: "unclaim", eventId: EVENT, id: id(20), editKey: KEY }).ok === true, "owner can remove food");
  assert(backend.get(EVENT).food.length === 0, "food removed");

  assert(backend.post({
    op: "food",
    eventId: EVENT,
    id: id(21),
    editKey: KEY,
    itemId: "Drinks",
    name: "The Garcias",
    bringing: "soda",
    quantity: 1
  }).ok === false, "item id must match the list shape");
  assert(backend.post({
    op: "food",
    eventId: EVENT,
    id: id(22),
    editKey: KEY,
    itemId: "ice",
    name: "The Garcias",
    bringing: "ice",
    quantity: 0
  }).ok === false, "quantity must be at least 1");

  const first = backend.post({ op: "rsvp", eventId: "2026-12-19", id: "", editKey: KEY, family: "The Lees", adults: 1, kids: 0, status: "going", note: "" });
  const second = backend.post({ op: "rsvp", eventId: "2026-12-19", id: "", editKey: KEY, family: "The Lees", adults: 3, kids: 1, status: "maybe", note: "" });
  assert(first.ok && second.ok && second.rsvps.length === 1 && second.rsvps[0].adults === 3, "empty id updates the same device");
  const extra = backend.post({ op: "food", eventId: "2026-12-19", id: "", editKey: KEY, itemId: "snacks", name: "The Lees", bringing: "chips", quantity: 2 });
  const extra2 = backend.post({ op: "food", eventId: "2026-12-19", id: "", editKey: KEY, itemId: "snacks", name: "The Lees", bringing: "pretzels", quantity: 1 });
  assert(extra.ok && extra2.ok && extra2.food.length === 2, "two food claims stay separate");
  assert(backend.get(EVENT).rsvps.some(function (row) { return row.family === "The Garcias"; }), "other date is separate");
  assert(!backend.get(EVENT).rsvps.some(function (row) { return row.family === "The Lees"; }), "december does not leak into november");

  assert(backend.postRaw("nope").ok === false, "bad json");
  assert(backend.postRaw("[" + "1]").ok === false, "array body");
  assert(backend.postRaw("{" + '"op":"rsvp"}'.padEnd(4001, " ")).ok === false, "huge body");
  assert(backend.get("").ok === false, "missing event");
  assert(backend.get("2026-02-31").ok === false, "impossible date");
  assert(backend.post({ op: "nope", eventId: EVENT, editKey: KEY }).ok === false, "unknown op");
  assert(backend.post({ op: "rsvp", eventId: EVENT, editKey: KEY, family: "The Garcias", adults: 1, kids: 0, status: "going", email: "a@b.co" }).ok === false, "email field rejected");

  backend.reset();
  const mime = backend.doGet({ parameter: { event: EVENT } });
  assert(mime.mime === "JSON", "doGet mime");
  assert(JSON.parse(mime.text).ok === true, "doGet json");
  const posted = backend.doPost({ postData: { contents: JSON.stringify(rsvp()) } });
  assert(posted.mime === "JSON" && JSON.parse(posted.text).ok === true, "doPost json");

  backend.flags.lockFail = true;
  const busy = backend.post(rsvp({ id: id(30) }));
  assert(busy.ok === false && busy.error === "The sheet is busy. Try again.", "busy lock");
  backend.flags.lockFail = false;
  backend.flags.boom = true;
  const boom = backend.get(EVENT);
  assert(boom.ok === false && boom.error === "Something went wrong. Try again.", "hidden failure");
  assert(!JSON.stringify(boom).includes("SECRET"), "error hides internals");
  assert(backend.flags.lockHeld === false, "lock released after a failure");

  backend.reset();
  let n = 0;
  for (; n < 40; n++) {
    const row = backend.post(rsvp({
      id: id(100 + n),
      editKey: id(400 + n),
      family: "Family " + n,
      adults: 1,
      kids: 0,
      note: ""
    }));
    if (!row.ok) failures.push("rate limit tripped early at " + n + " " + JSON.stringify(row));
  }
  const blocked = backend.post(rsvp({ id: id(999), editKey: id(999), family: "Family late", adults: 1, kids: 0, note: "" }));
  assert(blocked.ok === false && /wait/i.test(blocked.error), "rate limit: " + JSON.stringify(blocked));
  assert(backend.get(EVENT).rsvps.length === 40, "the blocked write was not stored");
  const otherDay = backend.post(rsvp({ eventId: "2027-01-23", id: id(1000), editKey: id(1000), family: "The Parks", adults: 2, kids: 0, note: "" }));
  assert(otherDay.ok === true, "a different date has its own limit");
}

function checkTables(GameDay) {
  same(GameDay.experienceLabel("teach"), "Can teach", "teach label");
  same(GameDay.formatStartTime("15:30"), "3:30 PM", "start time format");
  assert(GameDay.needsTeacher([{ experience: "new" }, { experience: "played" }]) === true, "needs teacher");
  assert(GameDay.needsTeacher([{ experience: "new" }, { experience: "teach" }]) === false, "has teacher");
  assert(GameDay.tableFull({ seats: 2, players: [{}, {}] }) === true, "full table");
  assert(GameDay.tableFull({ seats: 3, players: [{}, {}] }) === false, "open table");
  same(GameDay.maxPlayersFromGame({ players: "2–4" }), 4, "max from players");
  same(GameDay.maxPlayersFromGame({ players: "3+", playerPoll: { recommended: "3–6" } }), 6, "open uses recommended");
  const catalog = GameDay.parseCatalog({
    names: ["Azul", "Mystery Box"],
    enrich: { azul: { players: "2–4" } }
  });
  assert(catalog.length === 2 && catalog[0].maxPlayers === 4, "catalog max seats");
  assert(catalog[1].maxPlayers == null, "unknown game has no max");
  same(GameDay.filterGames(catalog, "azu").map(function (g) { return g.name; }), ["Azul"], "game search");
  assert(GameDay.payloadHasTables({ ok: true, rsvps: [], food: [] }) === false, "live snapshot without tables is not ready");
  assert(GameDay.payloadHasTables({ ok: true, rsvps: [], food: [], tables: [] }) === true, "empty tables list is ready");
  assert(GameDay.payloadHasTables({ ok: true, tables: [{ id: "1" }] }) === true, "tables list is ready");
  assert(GameDay.START_TIMES.indexOf("20:30") !== -1, "late start option");
}

function checkTableScript() {
  const backend = createBackend();
  const host = backend.post({
    op: "nominate",
    eventId: EVENT,
    id: id(50),
    playerId: id(51),
    editKey: KEY,
    game: "Azul",
    startTime: "15:00",
    seats: 2,
    name: "Alex",
    experience: "played"
  });
  assert(host.ok === true, "nominate: " + JSON.stringify(host));
  assert(host.tables.length === 1, "one table");
  assert(host.tables[0].players.length === 1, "host seated");
  assert(host.tables[0].players[0].name === "Alex", "host name");
  assert(host.tables[0].players[0].experience === "played", "host experience");
  assert(!JSON.stringify(host.tables).includes(KEY), "table response hides edit keys");
  assert(host.rsvps && Array.isArray(host.food), "rsvp and food shapes remain");

  const join = backend.post({
    op: "join",
    eventId: EVENT,
    tableId: id(50),
    id: id(52),
    editKey: OTHER,
    name: "Sam",
    experience: "new"
  });
  assert(join.ok === true && join.tables[0].players.length === 2, "join fills last seat");
  const locked = backend.flags.lockWaits;
  const overflow = backend.post({
    op: "join",
    eventId: EVENT,
    tableId: id(50),
    id: id(53),
    editKey: id(53),
    name: "Pat",
    experience: "teach"
  });
  assert(overflow.ok === false && /full/i.test(overflow.error), "seat limit: " + JSON.stringify(overflow));
  assert(backend.flags.lockWaits > locked, "seat limit checked under lock");
  assert(backend.get(EVENT).tables[0].players.length === 2, "overflow seat was not stored");

  assert(backend.post({
    op: "join",
    eventId: EVENT,
    tableId: id(50),
    id: id(54),
    editKey: OTHER,
    name: "Sam Again",
    experience: "new"
  }).ok === false, "same device cannot double join");

  const left = backend.post({
    op: "leave",
    eventId: EVENT,
    tableId: id(50),
    id: id(52),
    editKey: OTHER
  });
  assert(left.ok === true && left.tables[0].players.length === 1, "leave frees a seat");
  assert(left.tables[0].players[0].name === "Alex", "host remains");

  assert(backend.post({
    op: "nominate",
    eventId: EVENT,
    id: id(60),
    playerId: id(61),
    editKey: KEY,
    game: "a@b.com",
    startTime: "15:00",
    seats: 4,
    name: "Alex",
    experience: "teach"
  }).ok === false, "email in game rejected");
  assert(backend.post({
    op: "nominate",
    eventId: EVENT,
    id: id(62),
    playerId: id(63),
    editKey: KEY,
    game: "Catan",
    startTime: "12:00",
    seats: 4,
    name: "Alex",
    experience: "teach"
  }).ok === false, "start time out of range");
  assert(backend.post({
    op: "nominate",
    eventId: EVENT,
    id: id(64),
    playerId: id(65),
    editKey: KEY,
    game: "Catan",
    startTime: "16:00",
    seats: 4,
    name: "Alex",
    experience: "expert"
  }).ok === false, "bad experience");

  const alone = backend.post({
    op: "nominate",
    eventId: EVENT,
    id: id(70),
    playerId: id(71),
    editKey: id(70),
    game: "Solo Quest",
    startTime: "16:00",
    seats: 1,
    name: "Riley",
    experience: "teach"
  });
  assert(alone.ok === true, "single-seat table");
  const gone = backend.post({
    op: "leave",
    eventId: EVENT,
    tableId: id(70),
    id: id(71),
    editKey: id(70)
  });
  assert(gone.ok === true && !gone.tables.some(function (row) { return row.id === id(70); }), "empty table removed");

  const snap = backend.get(EVENT);
  assert(Array.isArray(snap.tables) && Array.isArray(snap.rsvps) && Array.isArray(snap.food), "snapshot keeps rsvp/food/tables");
}

function etMillis(date, hm) {
  const parts = date.split("-").map(Number);
  const clock = hm.split(":").map(Number);
  const year = parts[0];
  const month = parts[1];
  const day = parts[2];
  const hour = clock[0];
  const minute = clock[1];
  const offsets = [4, 5, 6];
  for (let i = 0; i < offsets.length; i++) {
    const utc = Date.UTC(year, month - 1, day, hour + offsets[i], minute);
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
    let gotHour = map.hour;
    if (gotHour === "24") gotHour = "00";
    if (map.year + "-" + map.month + "-" + map.day + " " + gotHour + ":" + map.minute === date + " " + hm) return utc;
  }
  throw new Error("no Eastern Time instant for " + date + " " + hm);
}

function addIsoDays(iso, days) {
  const parts = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  dt.setUTCDate(dt.getUTCDate() + days);
  const month = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const day = String(dt.getUTCDate()).padStart(2, "0");
  return dt.getUTCFullYear() + "-" + month + "-" + day;
}

function voteBody(extra) {
  return Object.assign({
    op: "vote",
    eventId: "2026-12-19",
    id: "",
    editKey: KEY,
    name: "Sam",
    picks: ["azul"]
  }, extra || {});
}

function checkVotes() {
  const backend = createBackend();
  backend.setNow(etMillis("2026-12-19", "10:00"));
  const empty = backend.getVotes("2026-12-19");
  assert(empty.ok === true, "empty votes: " + JSON.stringify(empty));
  assert(Array.isArray(empty.votes) && empty.votes.length === 0, "empty votes list");
  assert(empty.open === true, "voting is open before 2:00 PM");
  assert(empty.closesAt === "2026-12-19T14:00", "closesAt " + empty.closesAt);
  assert(empty.closesLabel === "2:00 PM ET", "closesLabel " + empty.closesLabel);
  assert(empty.eventId === "2026-12-19", "votes event id");
  same(Object.keys(empty).sort(), ["closesAt", "closesLabel", "eventId", "ok", "open", "votes"], "votes view shape");
  assert(!JSON.stringify(empty).includes("editKey"), "empty votes hide editKey");
  const snap = backend.get("2026-12-19");
  assert(snap.ok === true && !Object.prototype.hasOwnProperty.call(snap, "votes"), "plain snapshot has no votes");
  assert(Array.isArray(snap.rsvps) && Array.isArray(snap.food) && Array.isArray(snap.tables), "plain snapshot shape");
  const otherView = JSON.parse(backend.doGet({ parameter: { event: "2026-12-19", view: "other" } }).text);
  assert(!Object.prototype.hasOwnProperty.call(otherView, "votes"), "other views stay on the snapshot");

  const created = backend.post(voteBody({ id: id(1), picks: ["azul", "jaipur"] }));
  assert(created.ok === true && created.votes.length === 1, "create vote: " + JSON.stringify(created));
  assert(created.votes[0].name === "Sam", "vote name");
  assert(created.votes[0].picks.join(",") === "azul,jaipur", "vote picks");
  assert(created.votes[0].id === id(1), "vote id kept");
  assert(!JSON.stringify(created).includes("editKey"), "vote response has no editKey field");
  assert(!JSON.stringify(created).includes(KEY), "vote response hides the edit key");
  const replaced = backend.post(voteBody({ id: id(1), name: "Sammy", picks: ["catan"] }));
  assert(replaced.ok === true && replaced.votes.length === 1, "replace vote");
  assert(replaced.votes[0].name === "Sammy" && replaced.votes[0].picks.join(",") === "catan", "replaced name and picks");
  assert(replaced.votes[0].id === id(1), "replace keeps the row id");
  const lost = backend.post(voteBody({ id: "", name: "Sam R", picks: ["azul"] }));
  assert(lost.ok === true && lost.votes.length === 1 && lost.votes[0].id === id(1), "lost id collapses to the same device");
  assert(lost.votes[0].name === "Sam R" && lost.votes[0].picks[0] === "azul", "lost id updates the row");
  const mismatch = backend.post(voteBody({ id: id(1), editKey: OTHER, name: "Pat" }));
  assert(mismatch.ok === false && mismatch.error === "That can't be edited from this device.", "mismatched key: " + JSON.stringify(mismatch));
  assert(backend.getVotes("2026-12-19").votes[0].name === "Sam R", "mismatched key does not overwrite");
  const cleared = backend.post({ op: "unvote", eventId: "2026-12-19", id: id(1), editKey: KEY });
  assert(cleared.ok === true && cleared.votes.length === 0, "unvote");
  const missingRow = backend.post({ op: "unvote", eventId: "2026-12-19", id: id(1), editKey: KEY });
  assert(missingRow.ok === false && missingRow.error === "That can't be edited from this device.", "unvote with no row");
  const again = backend.post(voteBody({ id: "", name: "Sam" }));
  const again2 = backend.post(voteBody({ id: "", name: "Sam", picks: ["jaipur"] }));
  assert(again.ok && again2.ok && again2.votes.length === 1 && again2.votes[0].picks[0] === "jaipur", "empty id stays one row");

  backend.reset();
  backend.setNow(etMillis("2026-12-19", "10:00"));
  assert(backend.post(voteBody({ id: id(1), name: "Sam" })).ok === true, "first Sam");
  const collision = backend.post(voteBody({ id: id(2), editKey: OTHER, name: "sam" }));
  assert(collision.ok === false && collision.error === "That name is taken. Add a last initial.", "name collision: " + JSON.stringify(collision));
  const renamed = backend.post(voteBody({ id: id(1), name: "Samantha" }));
  assert(renamed.ok === true && renamed.votes.length === 1 && renamed.votes[0].name === "Samantha", "same device can rename");
  const taken = backend.post(voteBody({ id: id(2), editKey: OTHER, name: "Sam" }));
  assert(taken.ok === true && taken.votes.length === 2, "freed name can be used");

  backend.reset();
  backend.setNow(etMillis("2026-12-19", "10:00"));
  const eight = ["g0", "g1", "g2", "g3", "g4", "g5", "g6", "g7"];
  const accepted = backend.post(voteBody({ picks: eight }));
  assert(accepted.ok === true && accepted.votes[0].picks.join(",") === eight.join(","), "eight picks");
  assert(backend.post(voteBody({ picks: [] })).error === "Pick at least one game.", "zero picks");
  assert(backend.post(voteBody({ picks: eight.concat("g8") })).error === "Pick up to 8 games.", "nine picks");
  assert(backend.post(voteBody({ picks: ["azul", "azul"] })).error === "Pick at least one game.", "duplicate slug");
  assert(backend.post(voteBody({ picks: ["azul_game"] })).error === "Pick at least one game.", "bad slug");
  assert(backend.post(voteBody({ picks: ["a".repeat(81)] })).error === "Pick at least one game.", "long slug");
  assert(backend.post(voteBody({ picks: "azul" })).error === "Pick at least one game.", "picks must be an array");
  assert(backend.post(voteBody({ picks: ["=cmd"] })).error === "Pick at least one game.", "formula slug");
  assert(backend.getVotes("2026-12-19").votes[0].picks.join(",") === eight.join(","), "rejected picks were not stored");

  backend.reset();
  backend.setNow(etMillis("2026-12-19", "10:00"));
  let n = 0;
  for (; n < 40; n++) {
    const row = backend.post(voteBody({
      id: id(100 + n),
      editKey: id(400 + n),
      name: "Voter " + n,
      picks: ["azul"]
    }));
    if (!row.ok) failures.push("voter cap tripped early at " + n + " " + JSON.stringify(row));
  }
  const full = backend.post(voteBody({ id: id(900), editKey: id(901), name: "Extra", picks: ["jaipur"] }));
  assert(full.ok === false && full.error === "Voting is full for this game day.", "voter cap: " + JSON.stringify(full));
  const edited = backend.post(voteBody({ id: id(100), editKey: id(400), name: "Voter 0", picks: ["jaipur"] }));
  assert(edited.ok === true && edited.votes.length === 40, "existing voter can edit when full");
  assert(edited.votes.some(function (row) { return row.id === id(100) && row.picks[0] === "jaipur"; }), "full-list edit saved");

  backend.reset();
  backend.setNow(etMillis("2026-12-19", "10:00"));
  assert(backend.post(voteBody({ name: "Pat a@example.com" })).error === "Leave out email addresses.", "email in name");
  assert(backend.post(voteBody({ name: "Call 555-123-4567" })).error === "Leave out phone numbers.", "phone in name");
  assert(backend.post(voteBody({ name: "<script>" })).error === "That text isn't allowed.", "markup in name");
  assert(backend.post(voteBody({ name: "=cmd" })).error === "That text isn't allowed.", "formula name");
  assert(backend.post(voteBody({ name: "+cmd" })).error === "That text isn't allowed.", "plus name");
  assert(backend.post(voteBody({ name: "-cmd" })).error === "That text isn't allowed.", "leading hyphen");
  assert(backend.post(voteBody({ name: "-1&C3" })).error === "That text isn't allowed.", "leading hyphen formula");
  assert(backend.post(voteBody({ name: "@cmd" })).error === "That text isn't allowed.", "leading at");
  assert(backend.post(voteBody({ name: "\tSam" })).error === "That text isn't allowed.", "leading tab");
  assert(backend.post(voteBody({ name: "\rSam" })).error === "That text isn't allowed.", "leading return");
  assert(backend.post(voteBody({ email: "a@b.co" })).error === "Leave out phone numbers and email addresses.", "email field");
  assert(backend.post(voteBody({ phone: "555" })).error === "Leave out phone numbers and email addresses.", "phone field");
  assert(backend.getVotes("2026-12-19").votes.length === 0, "unsafe votes were not stored");

  backend.reset();
  backend.setUpdated("2026-12-19T16:00:00.000Z");
  backend.setNow(etMillis("2026-12-19", "10:00"));
  backend.post(voteBody({ id: id(1), name: "Zoe", picks: ["azul"] }));
  backend.setUpdated("2026-12-19T15:00:00.000Z");
  backend.post(voteBody({ id: id(2), editKey: OTHER, name: "Amy", picks: ["jaipur"] }));
  assert(backend.getVotes("2026-12-19").votes.map(function (row) { return row.name; }).join(",") === "Amy,Zoe", "votes sort by updated");
  backend.reset();
  backend.setNow(etMillis("2026-12-19", "10:00"));
  backend.setUpdated("2026-12-19T15:00:00.000Z");
  backend.post(voteBody({ id: id(1), name: "Zoe" }));
  backend.post(voteBody({ id: id(2), editKey: OTHER, name: "Amy" }));
  assert(backend.getVotes("2026-12-19").votes.map(function (row) { return row.name; }).join(",") === "Amy,Zoe", "equal updated sorts by name");

  function checkClose(date) {
    const clock = createBackend();
    clock.setNow(etMillis(date, "13:59"));
    const openView = clock.getVotes(date);
    assert(openView.open === true && openView.closesAt === date + "T14:00" && openView.closesLabel === "2:00 PM ET", date + " open at 13:59 " + JSON.stringify(openView));
    const made = clock.post(voteBody({ eventId: date, id: id(1), picks: ["azul"] }));
    assert(made.ok === true, date + " vote at 13:59 " + JSON.stringify(made));
    const removed = clock.post({ op: "unvote", eventId: date, id: id(1), editKey: KEY });
    assert(removed.ok === true && removed.votes.length === 0, date + " unvote at 13:59 " + JSON.stringify(removed));
    const remade = clock.post(voteBody({ eventId: date, id: id(1), picks: ["azul"] }));
    assert(remade.ok === true, date + " vote again at 13:59");
    clock.setNow(etMillis(date, "14:00"));
    const lateVote = clock.post(voteBody({ eventId: date, id: id(1), picks: ["jaipur"] }));
    const lateClear = clock.post({ op: "unvote", eventId: date, id: id(1), editKey: KEY });
    assert(lateVote.ok === false && lateVote.error === "Voting for this game day has closed.", date + " closed vote " + JSON.stringify(lateVote));
    assert(lateClear.ok === false && lateClear.error === "Voting for this game day has closed.", date + " closed unvote " + JSON.stringify(lateClear));
    const shut = clock.getVotes(date);
    assert(shut.open === false, date + " reports closed");
    assert(shut.votes.length === 1 && shut.votes[0].picks[0] === "azul", date + " closed writes change nothing");
    assert(shut.closesAt === date + "T14:00" && shut.closesLabel === "2:00 PM ET", date + " close label");
  }
  checkClose("2026-12-19");
  checkClose("2027-06-26");

  const horizon = createBackend();
  horizon.setNow(etMillis("2026-12-01", "10:00"));
  const edge = addIsoDays("2026-12-01", 45);
  const beyond = addIsoDays("2026-12-01", 46);
  assert(edge === "2027-01-15" && beyond === "2027-01-16", "horizon dates " + edge + " " + beyond);
  const edgeVote = horizon.post(voteBody({ eventId: edge, id: id(1), name: "Edge" }));
  assert(edgeVote.ok === true, "45 days out is accepted " + JSON.stringify(edgeVote));
  const farVote = horizon.post(voteBody({ eventId: beyond, id: id(2), editKey: OTHER, name: "Far" }));
  assert(farVote.ok === false && farVote.error === "Voting isn't open for that date yet.", "46 days " + JSON.stringify(farVote));
  assert(horizon.post(voteBody({ eventId: "2026-02-31" })).error === "That date isn't valid.", "bad vote date");
  assert(horizon.post(voteBody({ eventId: "" })).error === "Pick an event.", "missing vote date");
  const past = horizon.post(voteBody({ eventId: "2026-11-21", id: id(3), editKey: id(9), name: "Past" }));
  assert(past.ok === false && past.error === "Voting for this game day has closed.", "past event uses the close rule");

  const vacationDate = "2027-01-18";
  const early = createBackend();
  early.setNow(etMillis("2026-12-03", "12:00"));
  assert(early.post(voteBody({ eventId: vacationDate, name: "Early" })).error === "Voting isn't open for that date yet.", "Dec 3 is still outside the horizon");
  const vacation = createBackend();
  vacation.setNow(etMillis("2026-12-04", "12:00"));
  const nine = ["g0", "g1", "g2", "g3", "g4", "g5", "g6", "g7", "g8"];
  const hundred = [];
  for (let h = 0; h < 100; h++) hundred.push("g" + h);
  const wide = vacation.post(voteBody({ eventId: vacationDate, id: id(1), name: "Sam", picks: nine }));
  assert(wide.ok === true && wide.votes[0].picks.length === 9, "vacation allows 9 " + JSON.stringify(wide));
  const fullHearts = vacation.post(voteBody({ eventId: vacationDate, id: id(1), picks: hundred }));
  assert(fullHearts.ok === true && fullHearts.votes[0].picks.length === 100, "vacation allows 100");
  assert(vacation.post(voteBody({ eventId: vacationDate, picks: hundred.concat("g100") })).error === "Pick up to 100 games.", "vacation 101");
  assert(vacation.post(voteBody({ eventId: "2026-12-19", id: id(2), editKey: OTHER, picks: nine })).error === "Pick up to 8 games.", "game day stays at 8");
  const vacSnap = vacation.get(vacationDate);
  assert(vacSnap.ok === true && !Object.prototype.hasOwnProperty.call(vacSnap, "votes"), "vacation snapshot has no votes");
  assert(Array.isArray(vacSnap.rsvps) && Array.isArray(vacSnap.food) && Array.isArray(vacSnap.tables), "vacation snapshot shape");
  for (const badName of ["=cmd", "+cmd", "-cmd", "@cmd", "\tSam", "\rSam"]) {
    const blockedName = vacation.post(voteBody({ eventId: vacationDate, id: id(3), editKey: id(8), name: badName }));
    assert(blockedName.ok === false && blockedName.error === "That text isn't allowed.", "vacation name " + JSON.stringify(badName));
  }
  vacation.reset();
  vacation.setNow(etMillis("2026-12-04", "12:00"));
  for (n = 0; n < 40; n++) {
    const row = vacation.post(voteBody({
      eventId: vacationDate,
      id: id(300 + n),
      editKey: id(700 + n),
      name: "Guest " + n,
      picks: ["azul"]
    }));
    if (!row.ok) failures.push("vacation voter cap tripped early at " + n + " " + JSON.stringify(row));
  }
  const vacFull = vacation.post(voteBody({ eventId: vacationDate, id: id(990), editKey: id(991), name: "Extra", picks: ["jaipur"] }));
  assert(vacFull.ok === false && vacFull.error === "Voting is full for this game day.", "vacation voter cap " + JSON.stringify(vacFull));
  const vacOpen = vacation.getVotes(vacationDate);
  assert(vacOpen.open === true && vacOpen.closesAt === vacationDate + "T14:00" && vacOpen.closesLabel === "2:00 PM ET", "vacation close stamp");
  vacation.setNow(etMillis(vacationDate, "14:00"));
  const vacLate = vacation.post(voteBody({ eventId: vacationDate, id: id(300), editKey: id(700), name: "Guest 0", picks: ["jaipur"] }));
  assert(vacLate.ok === false && vacLate.error === "Voting for this game day has closed.", "vacation closes at 2:00 PM " + JSON.stringify(vacLate));
  const vacShut = vacation.getVotes(vacationDate);
  assert(vacShut.open === false && vacShut.votes.length === 40 && vacShut.votes[0].picks[0] === "azul", "closed vacation read keeps hearts");

  const rated = createBackend();
  rated.setNow(etMillis("2026-12-19", "10:00"));
  for (n = 0; n < 120; n++) {
    const row = rated.post(voteBody({ picks: [n % 2 ? "azul" : "jaipur"] }));
    if (!row.ok) failures.push("vote rate tripped early at " + n + " " + JSON.stringify(row));
  }
  const rateBlocked = rated.post(voteBody({ name: "Late", picks: ["catan"] }));
  assert(rateBlocked.ok === false && /wait/i.test(rateBlocked.error), "vote rate: " + JSON.stringify(rateBlocked));
  const ratedView = rated.getVotes("2026-12-19");
  assert(ratedView.votes.length === 1 && ratedView.votes[0].name === "Sam", "rate reject was not stored");
  const rsvpAfterVotes = rated.post(rsvp({ eventId: "2026-12-19", id: id(70), editKey: id(71) }));
  assert(rsvpAfterVotes.ok === true, "votes do not consume the RSVP bucket " + JSON.stringify(rsvpAfterVotes));

  const rsvpFull = createBackend();
  rsvpFull.setNow(etMillis("2026-12-19", "10:00"));
  for (n = 0; n < 40; n++) {
    const row = rsvpFull.post(rsvp({
      eventId: "2026-12-19",
      id: id(200 + n),
      editKey: id(500 + n),
      family: "Family " + n,
      note: ""
    }));
    if (!row.ok) failures.push("rsvp rate tripped early at " + n + " " + JSON.stringify(row));
  }
  const rsvpBlocked = rsvpFull.post(rsvp({ eventId: "2026-12-19", id: id(880), editKey: id(881), family: "Family late", note: "" }));
  assert(rsvpBlocked.ok === false && /wait/i.test(rsvpBlocked.error), "rsvp rate still 40");
  const voteDespite = rsvpFull.post(voteBody());
  assert(voteDespite.ok === true, "RSVPs do not consume the vote bucket " + JSON.stringify(voteDespite));
  const voteDespite2 = rsvpFull.post(voteBody({ picks: ["jaipur"] }));
  assert(voteDespite2.ok === true && voteDespite2.votes[0].picks[0] === "jaipur", "vote updates after the RSVP bucket is full");

  const locked = createBackend();
  locked.setNow(etMillis("2026-12-19", "10:00"));
  locked.flags.lockWaits = 0;
  locked.getVotes("2026-12-19");
  assert(locked.flags.lockWaits === 1 && locked.flags.lockHeld === false, "vote read holds the lock");
  locked.post(voteBody());
  assert(locked.flags.lockWaits === 2 && locked.flags.lockHeld === false, "vote write holds the lock");
  locked.flags.lockFail = true;
  const busy = locked.post(voteBody({ picks: ["jaipur"] }));
  assert(busy.ok === false && busy.error === "The sheet is busy. Try again.", "vote lock failure");
  assert(locked.flags.lockHeld === false, "failed vote lock is not held");
  locked.flags.lockFail = false;
  locked.flags.boom = true;
  const boom = locked.getVotes("2026-12-19");
  assert(boom.ok === false && boom.error === "Something went wrong. Try again.", "vote failure is generic");
  assert(!JSON.stringify(boom).includes("SECRET"), "vote failure hides the stack");
  assert(locked.flags.lockHeld === false, "vote lock released after a failure");

  const gs = fs.readFileSync(path.join(root, "apps-script/gameday.gs"), "utf8");
  assert(!/MailApp|GmailApp|DriveApp/.test(gs), "script does not mail or touch Drive");
  const scriptUrls = gs.match(/https?:\/\/[^"'\s)]+/g) || [];
  assert(scriptUrls.length === 1 && scriptUrls[0] === "https://boardgamegeek.com/xmlapi2/collection?username=", "script URL is only the collection endpoint");
  assert(!/spreadsheets\/d\/|spreadsheetId|docs\.google\.com/i.test(gs), "script has no spreadsheet address");
  const days = JSON.parse(fs.readFileSync(path.join(root, "data/game-days.json"), "utf8"));
  assert(String(days.timeLabel).startsWith("3:00"), "timeLabel starts at 3:00");
  assert(/VOTE_START_HOUR_ET\s*=\s*15\b/.test(gs), "start hour matches 3:00 PM");
  assert(gs.includes("Pick up to 8 games."), "heart cap copy stays in the script");
  assert(gs.includes("LockService.getScriptLock"), "script still locks the sheet");
  assert(/votePicks:\s*8/.test(gs), "game day pick cap stays 8");
  assert(/voters:\s*40/.test(gs), "voter cap stays 40");
  assert(gs.includes('"2027-01-18": 100'), "vacation event allows 100 hearts");
  assert(gs.includes('setNumberFormat("@")'), "new sheets are plain text");
  assert(gs.includes("function cellText(") && gs.includes("function cellStamp("), "dates are read through cellText");
}

function isDateCell(value) {
  return Object.prototype.toString.call(value) === "[object Date]";
}

function checkSheetDates() {
  ["2026-12-19", "2027-01-18"].forEach(function (date) {
    const backend = createBackend();
    const now = date === "2027-01-18" ? etMillis("2026-12-04", "12:00") : etMillis(date, "10:00");
    backend.setNow(now);
    const key = "c".repeat(32);
    const other = "d".repeat(32);
    const created = backend.post({
      op: "vote",
      eventId: date,
      id: id(1),
      editKey: key,
      name: "Sam",
      picks: ["azul", "jaipur"]
    });
    assert(created.ok === true && created.votes.length === 1 && created.votes[0].id === id(1), date + " vote post " + JSON.stringify(created));
    assert(created.votes[0].name === "Sam" && created.votes[0].picks.join(",") === "azul,jaipur", date + " vote fields");
    assert(isDateCell(backend.peek("Votes", 2, 1)), date + " event id is stored as a Date");
    assert(isDateCell(backend.peek("Votes", 2, 6)), date + " updated is stored as a Date");
    assert(backend.textFormat("Votes") === true, date + " votes tab is plain text");
    const got = backend.getVotes(date);
    assert(got.ok === true && got.votes.length === 1 && got.votes[0].id === id(1) && got.votes[0].name === "Sam", date + " vote get " + JSON.stringify(got));
    const again = backend.post({
      op: "vote",
      eventId: date,
      id: id(1),
      editKey: key,
      name: "Sam",
      picks: ["jaipur"]
    });
    assert(again.ok === true && again.votes.length === 1 && again.votes[0].id === id(1) && again.votes[0].picks[0] === "jaipur", date + " second save is one row " + JSON.stringify(again));
    const taken = backend.post({
      op: "vote",
      eventId: date,
      id: id(2),
      editKey: other,
      name: "sam",
      picks: ["azul"]
    });
    assert(taken.ok === false && taken.error === "That name is taken. Add a last initial.", date + " name taken " + JSON.stringify(taken));
    assert(backend.getVotes(date).votes.length === 1, date + " taken name was not stored");
    const cleared = backend.post({ op: "unvote", eventId: date, id: id(1), editKey: key });
    assert(cleared.ok === true && cleared.votes.length === 0, date + " unvote " + JSON.stringify(cleared));
    assert(backend.getVotes(date).votes.length === 0, date + " unvote get");
    let n = 0;
    for (; n < 40; n++) {
      const row = backend.post({
        op: "vote",
        eventId: date,
        id: id(100 + n),
        editKey: id(400 + n),
        name: "Voter " + n,
        picks: ["azul"]
      });
      if (!row.ok) failures.push(date + " voter cap tripped early at " + n + " " + JSON.stringify(row));
    }
    const full = backend.post({
      op: "vote",
      eventId: date,
      id: id(900),
      editKey: id(901),
      name: "Extra",
      picks: ["jaipur"]
    });
    assert(full.ok === false && full.error === "Voting is full for this game day.", date + " 41st voter " + JSON.stringify(full));
    assert(backend.getVotes(date).votes.length === 40, date + " full list stays at 40");

    const rsvpRow = backend.post({
      op: "rsvp",
      eventId: date,
      id: id(11),
      editKey: key,
      family: "The Garcias",
      adults: 2,
      kids: 1,
      status: "going",
      note: "We'll bring a game"
    });
    assert(rsvpRow.ok === true && rsvpRow.rsvps.length === 1 && rsvpRow.rsvps[0].family === "The Garcias", date + " rsvp " + JSON.stringify(rsvpRow));
    assert(isDateCell(backend.peek("RSVPs", 2, 1)), date + " rsvp event id is a Date");
    assert(backend.textFormat("RSVPs") === true, date + " rsvp tab is plain text");
    const rsvpAgain = backend.post({
      op: "rsvp",
      eventId: date,
      id: id(11),
      editKey: key,
      family: "The Garcias",
      adults: 4,
      kids: 1,
      status: "going",
      note: "Running late"
    });
    assert(rsvpAgain.ok === true && rsvpAgain.rsvps.length === 1 && rsvpAgain.rsvps[0].adults === 4, date + " rsvp updates one row");
    assert(backend.get(date).rsvps.length === 1 && backend.get(date).rsvps[0].note === "Running late", date + " rsvp get");

    const food = backend.post({
      op: "food",
      eventId: date,
      id: id(12),
      editKey: key,
      itemId: "drinks",
      name: "The Garcias",
      bringing: "seltzer",
      quantity: 12
    });
    assert(food.ok === true && food.food.length === 1 && food.food[0].quantity === 12, date + " food " + JSON.stringify(food));
    assert(isDateCell(backend.peek("Food", 2, 1)), date + " food event id is a Date");
    assert(backend.textFormat("Food") === true, date + " food tab is plain text");
    const foodAgain = backend.post({
      op: "food",
      eventId: date,
      id: id(12),
      editKey: key,
      itemId: "drinks",
      name: "The Garcias",
      bringing: "water",
      quantity: 18
    });
    assert(foodAgain.ok === true && foodAgain.food.length === 1 && foodAgain.food[0].bringing === "water", date + " food updates one row");
    assert(backend.get(date).food.length === 1, date + " food get");

    const table = backend.post({
      op: "nominate",
      eventId: date,
      id: id(13),
      playerId: id(14),
      editKey: key,
      game: "Azul",
      startTime: "15:30",
      seats: 4,
      name: "Alex",
      experience: "played"
    });
    assert(table.ok === true && table.tables.length === 1 && table.tables[0].id === id(13) && table.tables[0].game === "Azul", date + " table " + JSON.stringify(table));
    assert(isDateCell(backend.peek("Tables", 2, 1)), date + " table event id is a Date");
    assert(backend.textFormat("Tables") === true, date + " tables tab is plain text");
    const snap = backend.get(date);
    assert(snap.tables.length === 1 && snap.tables[0].players.length === 1 && snap.tables[0].players[0].name === "Alex", date + " table get");
    assert(!Object.prototype.hasOwnProperty.call(snap, "votes"), date + " snapshot has no votes");
  });

  const raw = createBackend({ raw: true });
  raw.setNow(etMillis("2026-12-19", "10:00"));
  const rawVote = raw.post({
    op: "vote",
    eventId: "2026-12-19",
    id: id(1),
    editKey: "c".repeat(32),
    name: "Sam",
    picks: ["azul"]
  });
  assert(rawVote.ok === true && rawVote.votes.length === 1 && rawVote.votes[0].id === id(1), "raw mode still returns the vote");
  assert(typeof raw.peek("Votes", 2, 1) === "string" && raw.peek("Votes", 2, 1) === "2026-12-19", "raw mode keeps the event id string");
}

const page = fs.readFileSync(path.join(root, "game-day.html"), "utf8");
const script = fs.readFileSync(path.join(root, "game-day.js"), "utf8");
const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
assert(page.includes('data-look="hig"'), "new look");
assert(page.includes("font-size:16px"), "inputs stay at 16px");
assert(!/type="email"|type="tel"|phone|email/i.test(page), "page has no contact fields");
assert(!/street|avenue|boulevard/i.test(page + script), "no street address in the page");
assert(script.includes(JSON.stringify("Location shared after you RSVP")), "location stays hidden until an RSVP");
assert(script.includes(JSON.stringify("CRPC")), "after RSVP the page says CRPC");
assert(sw.includes('var VERSION = "2026.11.21.105"'), "service worker version");
const fetchAt = sw.indexOf('addEventListener("fetch"');
const originAt = sw.indexOf("url.origin !== self.location.origin", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
assert(originAt > fetchAt && originAt < respondAt, "cross-origin requests return before respondWith");
assert(page.includes("gd-badge") || script.includes("Needs a teacher"), "needs-teacher badge");
assert(script.includes("Table sign-ups open soon"), "closed tables copy");
assert(script.includes('op: "nominate"') && script.includes('op: "join"') && script.includes('op: "leave"'), "table client ops");
const votesSrc = page.indexOf('src="./game-day-votes.js"');
const pageSrc = page.indexOf('src="./game-day.js"');
assert(votesSrc > 0 && pageSrc > votesSrc, "vote module loads before the page");
assert(script.includes("Voting opens after the next update."), "old vote copy");
assert(script.includes("Select at least one shelf"), "empty shelf copy");
assert(script.includes("Save my hearts"), "save label");
assert(script.includes("bgq-gameday-voter-names"), "recent voter names");
assert(script.includes("Pick up to 8 games."), "heart cap copy");
assert(!script.includes("bgquick-storage"), "vote page does not read picker storage");
assert(script.includes('addEventListener("visibilitychange", onVoteVisibility)'), "vote polling watches tab visibility");
const visStart = script.indexOf("function onVoteVisibility");
const visEnd = script.indexOf("function onVotePageHide");
assert(visStart > 0 && visEnd > visStart, "visibility handler exists");
assert(!script.slice(visStart, visEnd).includes("loadRsvps"), "showing the tab does not reload RSVPs");
assert(script.includes("gd-vote-spacer"), "vote spacer keeps the last row above the footer");
assert(script.includes("updatedAgoText"), "updated stamp uses the local clock");
assert(script.includes("Couldn't refresh. Trying again in a minute."), "poll retry copy");
assert(script.includes(">Final<"), "final label");
assert(script.includes('href="#gd-tables"'), "tables link stays on this page");
assert(!/new Date\(\s*[^)]*closesAt/.test(script), "closesAt is not parsed with Date");
assert(!/vote\.opens|vote\.bringing/.test(script + page), "vote schedule fields stay out of this page");

function checkBallot(GameDay) {
  same(GameDay.voteClosedCopy(""), "Voting closed at 2:00 PM ET", "closed fallback");
  same(GameDay.voteClosedCopy("2:00 PM ET"), "Voting closed at 2:00 PM ET", "closed label");
  same(GameDay.voteClosedCopy(" 3:00 PM ET "), "Voting closed at 3:00 PM ET", "closed label trimmed");

  const fixture = GameDay.parseCatalog({
    names: ["Azul", "Mystery Box", "Catan", "Party"],
    ownersByBggId: { "13": ["Zeek"], "152959": ["Tim"], "99": ["Andrew"] },
    enrich: {
      azul: { players: "2–4", bggId: "230802", mine: true, cover: "covers/azul.webp", weight: 1.8, aliases: ["Azul mosaic"] },
      "mystery-box": { players: "", bggId: "99", group: true },
      catan: { players: "3–4", bggId: "13", group: true },
      party: { players: "6+", bggId: "1", mine: true }
    }
  });
  assert(fixture[0].maxPlayers === 4 && fixture[0].bggId === "230802", "azul keeps max and id");
  assert(fixture[0].cover === "covers/azul.webp" && fixture[0].weight === 1.8 && fixture[0].mine === true, "azul cover, weight, mine");
  same(fixture[0].owners, ["Cody"], "mine adds Cody");
  assert(fixture[1].maxPlayers == null && fixture[1].cover == null && fixture[1].weight == null, "sparse game adds no cover or weight");
  assert(fixture[1].group === true && fixture[1].mine == null, "group is copied and mine stays absent");
  same(fixture[1].owners, ["Andrew"], "group shelf does not add Cody");
  same(fixture[2].owners, ["Zeek", "Tim"], "catan gathers the paired id without inventing Cody");
  same(fixture[3].owners, ["Cody"], "party mine");

  const sample = [
    { name: "Party", slug: "party", owners: ["Cody"], players: "6+", aliases: [] },
    { name: "Azul", slug: "azul", owners: ["Cody"], players: "2–4", aliases: ["mosaic"] },
    { name: "Mystery", slug: "mystery", owners: ["Zeek"], players: "", aliases: [] }
  ];
  same(GameDay.sortBallot(sample, function (slug) {
    return { party: 3, azul: 2 }[slug] || 0;
  }).map(function (game) { return game.slug; }), ["party", "azul", "mystery"], "sort by hearts then name");
  same(GameDay.ballotGames(sample, { owners: ["Cody"], size: "2" }).map(function (game) { return game.slug; }), ["azul"], "size 2 uses the player span");
  same(GameDay.ballotGames(sample, { owners: ["Cody", "Zeek"], size: "5" }).map(function (game) { return game.slug; }), ["mystery"], "missing player span stays visible");
  same(GameDay.ballotGames(sample, { owners: ["Cody", "Zeek"], size: "6+" }).map(function (game) { return game.slug; }).sort(), ["mystery", "party"], "6+ keeps large games and unknown spans");
  same(GameDay.ballotGames(sample, { owners: ["Cody"], query: "mosaic" }).map(function (game) { return game.slug; }), ["azul"], "search matches aliases");
  same(GameDay.ballotGames(sample, { owners: ["Cody"], query: "nope", draft: ["mystery"] }).map(function (game) { return game.slug; }), ["mystery"], "hearted game stays when it fails the filter");
  same(GameDay.ballotGames(sample, { owners: [], draft: ["azul"] }).map(function (game) { return game.slug; }), ["azul"], "no shelf still shows hearted games");
  assert(GameDay.ballotGames(sample, { owners: [] }).length === 0, "no shelf is an empty ballot");

  const many = [];
  for (let n = 1; n <= 13; n++) many.push("Quest " + n);
  const quests = GameDay.parseCatalog({ names: many });
  assert(GameDay.ballotGames(quests, { owners: ["Cody"], query: "quest" }).length === 13, "search is not capped at 12");

  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const jsonStart = html.indexOf('<script id="games-json"');
  const json = JSON.parse(html.slice(html.indexOf(">", jsonStart) + 1, html.indexOf("</script>", jsonStart)));
  const catalog = GameDay.parseCatalog(json);
  assert(catalog.length === 786, "ballot length " + catalog.length);
  const bySlug = {};
  const counts = {};
  GameDay.OWNER_NAMES.forEach(function (name) { counts[name] = 0; });
  catalog.forEach(function (game) {
    bySlug[game.slug] = game;
    let previous = -1;
    game.owners.forEach(function (name) {
      counts[name] += 1;
      const rank = GameDay.OWNER_NAMES.indexOf(name);
      assert(rank > previous, game.slug + " owner order " + game.owners.join(","));
      previous = rank;
    });
  });
  same(counts, { Cody: 192, Zeek: 72, Tim: 480, John: 134, Ryan: 39, Andrew: 13 }, "owner counts");
  assert(bySlug.catan.bggId === "13" && bySlug.catan.owners.indexOf("Cody") !== -1 && bySlug.catan.owners.indexOf("Zeek") !== -1, "real catan owners");
  assert(bySlug["7-wonders"].owners.indexOf("Zeek") !== -1 && bySlug["7-wonders"].owners.indexOf("Cody") === -1, "7 wonders owners");
  assert(bySlug["just-one"].cover && bySlug["just-one"].weight != null && bySlug["just-one"].owners.indexOf("Cody") !== -1, "just one catalog fields");
  assert(bySlug.wavelength.group === true && bySlug.wavelength.owners.join(",") === "Zeek", "wavelength shelf");
  assert(!catalog.some(function (game) { return game.name === "Hive: The Ladybug"; }), "expansion chips are not ballot rows");
}

checkScaling(loadGameDay());
checkTables(loadGameDay());
checkBallot(loadGameDay());
checkScript();
checkTableScript();
checkVotes();
checkSheetDates();

if (failures.length) {
  console.error(failures.join("\n\n"));
  process.exit(1);
}
console.log("game day rules passed");
