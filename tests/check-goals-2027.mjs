/* Private 2027 goals page. Run: node tests/check-goals-2027.mjs */
import { execFileSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";
import {
  decryptEnvelope,
  encryptJson,
  keyFromPassphrase,
  parseEnvelope
} from "../goals-crypto.mjs";
import {
  UNPAIRED_MESSAGE,
  buildGoalsPayload,
  collectionProgress,
  normalizeSlot,
  remainingBySlot,
  tenByTenProgress,
  unpairedView
} from "../goals-core.mjs";
import { OPEN_SLOT, replanSchedule } from "../goals-replan.mjs";
import { parsePlaysXml, codyIsPlayer } from "../tools/goals-sync-plays.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];
const TEST_PASSPHRASE = "test-only-goals-passphrase-not-real";

function assert(cond, message) {
  if (!cond) failures.push(message);
}

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function readJson(rel) {
  return JSON.parse(read(rel));
}

const fixtureDir = path.join(root, "tests/fixtures/goals-2027");
const collection = readJson("tests/fixtures/goals-2027/collection-2027.json");
const tenByTen = readJson("tests/fixtures/goals-2027/ten-by-ten.json");
const plan = readJson("tests/fixtures/goals-2027/plan-2027.json");
const fixturePlays = readJson("tests/fixtures/goals-2027/plays.json");
const fixtureNames = collection.games.map(function (game) { return game.name; })
  .concat(tenByTen.main.map(function (game) { return game.name; }))
  .concat(tenByTen.reserves.map(function (game) { return game.name; }))
  .concat(["Fixture Harbor Lights", "Fixture Grouped Pair Alt", "Fixture Reserve One Alt", "Fixture Alias Source"]);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "goals-2027-"));
const toolOut = path.join(tmp, "goals-2027.enc.json");
execFileSync(process.execPath, [
  path.join(root, "tools/goals-encrypt.mjs"),
  "--in", fixtureDir,
  "--out", toolOut
], {
  cwd: root,
  env: Object.assign({}, process.env, { GOALS_PASSPHRASE: TEST_PASSPHRASE }),
  encoding: "utf8"
});

const toolEnvelope = parseEnvelope(fs.readFileSync(toolOut, "utf8"));
assert(toolEnvelope.iter >= 600000, "tool kdf iterations");
assert(toolEnvelope.kdf === "PBKDF2-SHA256", "tool kdf name");
const toolKey = await keyFromPassphrase(TEST_PASSPHRASE, toolEnvelope);
const toolPlain = await decryptEnvelope(toolEnvelope, toolKey);
assert(toolPlain && toolPlain.kind === "goals-2027", "tool decrypt kind");
assert(toolPlain.collection.games.length === collection.games.length, "tool decrypt collection");

const browserEnvelope = await encryptJson(TEST_PASSPHRASE, { hello: "fixture-round-trip", n: 2 });
const browserKey = await keyFromPassphrase(TEST_PASSPHRASE, browserEnvelope);
const browserPlain = await decryptEnvelope(browserEnvelope, browserKey);
assert(browserPlain.hello === "fixture-round-trip" && browserPlain.n === 2, "browser module round trip");

const toolAgain = parseEnvelope(fs.readFileSync(toolOut, "utf8"));
assert(toolAgain.salt === toolEnvelope.salt, "salt stays with the file");
assert(toolAgain.iv !== browserEnvelope.iv, "fresh iv");

const committedPlan = read("data/goals-2027.enc.json");
const committedPlays = read("data/goals-2027-plays.enc.json");
parseEnvelope(committedPlan);
parseEnvelope(committedPlays);
fixtureNames.forEach(function (name) {
  assert(!committedPlan.includes(name), "plan ciphertext hides " + name);
  assert(!committedPlays.includes(name), "plays ciphertext hides " + name);
});
assert(!committedPlan.includes(TEST_PASSPHRASE) && !committedPlays.includes(TEST_PASSPHRASE), "passphrase not in ciphertext files");

const html = read("index.html");
const nav = (html.match(/<nav class="all-games-bar"[\s\S]*?<\/nav>/) || [""])[0];
const footer = (html.match(/<footer class="site-footer">[\s\S]*?<\/footer>/) || [""])[0];
const search = (html.match(/<dialog id="quick-search"[\s\S]*?<\/dialog>/) || [""])[0];
assert(!nav.includes("#/goals") && !nav.includes("goals-entry"), "nav does not link goals");
assert(!footer.includes("#/goals") && !footer.toLowerCase().includes("2027 goals"), "footer does not link goals");
assert(!search.includes("#/goals") && !search.toLowerCase().includes("goals"), "search does not link goals");
assert(!fs.existsSync(path.join(root, "sitemap.xml")), "no sitemap file");
["index.html", "game-night.js", "shelves.js", "stats.js", "plays.js", "gifts.js"].forEach(function (file) {
  const text = read(file);
  const links = text.match(/href=["']#\/goals["']/g) || [];
  assert(links.length === 0, file + " has no goals href");
});
assert(html.includes('route: "goals"'), "goals route exists");
assert(html.includes('src="./goals.js"'), "goals script");

const goalsJs = read("goals.js");
const unpaired = unpairedView();
assert(unpaired.message === UNPAIRED_MESSAGE, "unpaired message");
assert(goalsJs.includes(UNPAIRED_MESSAGE), "page shows unpaired message");
assert(goalsJs.includes("Passphrase"), "page has passphrase field");
assert(goalsJs.includes("paintUnpaired"), "unpaired painter");
assert(goalsJs.indexOf("paintUnpaired") < goalsJs.indexOf("paintUnlocked"), "unpaired paints first");
assert(!goalsJs.includes("paintUnlocked(appEl);\n    loadModules"), "does not paint plan before decrypt");
fixtureNames.forEach(function (name) {
  assert(!goalsJs.includes(name), "goals.js has no fixture name " + name);
  assert(!read("goals-core.mjs").includes(name), "core has no fixture name " + name);
});
assert(!/tuesday|weeknight|fridayMora|saturdayMorning|mountainTrip|Awana/.test(goalsJs), "slots are not hard-coded");
assert(goalsJs.includes("normalizeSlot"), "slots render from plan data");
assert(goalsJs.includes("conflictNote"), "conflict note is rendered");
assert(goalsJs.includes("flexible"), "flexible flag is rendered");

const payload = buildGoalsPayload(collection, tenByTen, plan, {});
const progress = collectionProgress(payload, fixturePlays);
assert(progress.played === 5, "played count groups expansion alias and ignores skipped plays, got " + progress.played);
assert(progress.remaining.some(function (game) { return game.name === "Fixture Late Preorder"; }), "preorder remains");
const grouped = remainingBySlot(payload, fixturePlays);
const remainNames = grouped.flatMap(function (group) { return group.games; });
const late = remainNames.find(function (game) { return game.name === "Fixture Late Preorder"; });
const unknown = remainNames.find(function (game) { return game.name === "Fixture Unknown Arrival"; });
assert(late && late.arrival === "arriving 2027-08" && late.missed === false, "dated preorder is not missed");
assert(unknown && unknown.arrival === "arrival date unknown" && unknown.missed === false, "unknown arrival is not missed");
assert(!remainNames.some(function (game) { return game.name === "Fixture Grouped Pair"; }), "grouped ids count as one play");
assert(!remainNames.some(function (game) { return game.name === "Fixture Base Harbor"; }), "expansion counts toward base");
assert(!remainNames.some(function (game) { return game.name === "Fixture Alias Target"; }), "alias counts toward target");

const ten = tenByTenProgress(payload, fixturePlays, {});
const one = ten.rows.find(function (row) { return row.name === "Fixture Ten One"; });
assert(one && one.plays === 13 && one.shown === 10, "10x10 cap and dedupe");
assert(ten.total === 10, "reserve plays stay out until swapped, total " + ten.total);
const swapped = tenByTenProgress(payload, fixturePlays, { "900011": 900021 });
const swapRow = swapped.rows.find(function (row) { return row.swappedFrom === 900011; });
assert(swapRow && swapRow.name === "Fixture Reserve One" && swapRow.shown === 3, "reserve swap counts grouped reserve plays");
assert(swapped.total === 3, "swapped-out main no longer counts");

const pair = normalizeSlot(payload.plan.weeks[1].slots[0], payload.plan.slots);
assert(pair.day === "Wednesday" && pair.players === "2", "wednesday pair slot fields");
assert(pair.length === "usually up to 60 min, occasionally up to 90", "pair slot length");
const tripWeek = payload.plan.weeks.find(function (week) { return week.week === 3; });
const trip = normalizeSlot(tripWeek.slots[0], payload.plan.slots);
assert(trip.start === "2027-01-14" && trip.end === "2027-01-17" && !trip.conflictNote, "trip dates without a conflict");
const gameDayWeek = payload.plan.weeks.find(function (week) { return week.week === 4; });
const gameDay = normalizeSlot(gameDayWeek.slots[0], payload.plan.slots);
assert(gameDay.day === "Saturday" && gameDay.players === "4+" && gameDay.length === "3-9 PM", "generic slot fields");
assert(!gameDay.conflictNote, "game day has no conflict note");
const catchUp = payload.plan.weeks.find(function (week) { return week.week === 13; });
const conflictSlot = normalizeSlot(catchUp.slots[0], payload.plan.slots);
assert(conflictSlot.conflictNote === "Optional fixture conflict note", "optional conflict note kept");
const friday = normalizeSlot(payload.plan.weeks[1].slots[2], payload.plan.slots);
assert(friday.flexible === true && friday.length === "about 2 hours", "flexible length fields");

const xml = [
  '<plays username="fixture" total="1" page="1">',
  '<play id="55" date="2027-01-05" quantity="2" incomplete="1">',
  '<item name="Fixture Alpha Market" objectid="900001" />',
  '<players><player username="' + ["cody", "bumpus"].join("") + '" name="Cody Bumpus" /></players>',
  "</play></plays>"
].join("");
const parsed = parsePlaysXml(xml);
assert(parsed.plays.length === 1 && parsed.plays[0].quantity === 2 && parsed.plays[0].incomplete === true, "xml parse");
assert(parsed.plays[0].codyPlayed === true, "cody username match");
assert(codyIsPlayer([{ username: "", name: "Cody" }]) === true, "cody name match");
assert(codyIsPlayer([{ username: "other", name: "Riley" }]) === false, "other player ignored");

const sw = read("sw.js");
assert(sw.includes('var VERSION = "2026.11.21.231";'), "service worker version");
assert(sw.includes('"./goals.js"') && sw.includes('"./goals-core.mjs"') && sw.includes('"./goals-crypto.mjs"') && sw.includes('"./goals-replan.mjs"'), "shell files");
assert(read("goals.js").includes("Played off-plan") && read("goals.js").includes("replanSchedule"), "page shows off-plan chip and replans");
assert(sw.includes("goals-2027.enc.json") && sw.includes("goals-2027-plays.enc.json"), "enc files network-first");
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
assert(fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt, "origin guard");
assert(html.includes("window.BGQ_HIDE_ACCOUNT_NAV = true"), "account nav hidden");
assert(html.includes('unlock.owner === "reddittitt" && unlock.repo === "bgquick-storage"'), "bag remote locked");

function replanPayload() {
  return buildGoalsPayload({
    games: [
      { bggId: 1, name: "Fixture Early", bggIds: [1], status: "owned", preordered: false, minPlayers: 2, maxPlayers: 4, maxMinutes: 40, sizeLengthClass: "light-short", weightClass: "light", lengthClass: "short" },
      { bggId: 2, name: "Fixture Fit", bggIds: [2], status: "owned", preordered: false, minPlayers: 2, maxPlayers: 4, maxMinutes: 40, sizeLengthClass: "light-short", weightClass: "light", lengthClass: "short" },
      { bggId: 3, name: "Fixture Heavy", bggIds: [3], status: "owned", preordered: false, minPlayers: 2, maxPlayers: 4, maxMinutes: 50, sizeLengthClass: "heavy-long", weightClass: "heavy", lengthClass: "long" },
      { bggId: 4, name: "Fixture Ten", bggIds: [4], status: "owned", preordered: false, minPlayers: 2, maxPlayers: 4, maxMinutes: 30, sizeLengthClass: "light-short", weightClass: "light", lengthClass: "short" },
      { bggId: 5, name: "Fixture Missed", bggIds: [5], status: "owned", preordered: false, minPlayers: 2, maxPlayers: 4, maxMinutes: 40, sizeLengthClass: "medium-short", weightClass: "medium", lengthClass: "short" },
      { bggId: 6, name: "Fixture Late Box", bggIds: [6], status: "preordered", preordered: true, expectedArrival: "2027-08", minPlayers: 2, maxPlayers: 4, maxMinutes: 40, sizeLengthClass: "light-short", weightClass: "light", lengthClass: "short" },
      { bggId: 7, name: "Fixture Four Only", bggIds: [7], status: "owned", preordered: false, minPlayers: 4, maxPlayers: 4, maxMinutes: 40, sizeLengthClass: "light-short", weightClass: "light", lengthClass: "short" }
    ]
  }, {
    main: [{ bggId: 4, name: "Fixture Ten" }],
    reserves: []
  }, {
    slots: {
      pair: { label: "Fixture Pair", players: "2", window: "usually up to 60 min, occasionally up to 90", maxMinutes: 60, extendedMaxMinutes: 90, extendedOnceAMonth: true }
    },
    checkpoints: { monthly: [{ month: "January", asOf: "2027-01-31", plannedGamesPlayedAtLeastOnce: 4, plannedTenByTenPlays: 4 }] },
    weeks: [
      {
        week: 2, start: "2027-01-04", end: "2027-01-10", catchUpBuffer: false,
        slots: [{ slot: "pair", name: "Fixture Pair", date: "2027-01-06", players: "2", maxMinutes: 60, games: [
          { bggId: 5, name: "Fixture Missed", minutes: 40, players: "2-4", sizeLengthClass: "medium-short" }
        ] }]
      },
      {
        week: 3, start: "2027-01-11", end: "2027-01-17", catchUpBuffer: false,
        slots: [
          { slot: "pair", name: "Fixture Pair", date: "2027-01-13", players: "2", maxMinutes: 60, games: [
            { bggId: 1, name: "Fixture Early", minutes: 40, players: "2-4", sizeLengthClass: "light-short" }
          ] },
          { slot: "pair", name: "Fixture Pair Late", date: "2027-01-14", players: "2", maxMinutes: 60, games: [
            { bggId: 3, name: "Fixture Heavy", minutes: 50, players: "2-4", sizeLengthClass: "heavy-long", heavyOrLong: true }
          ] }
        ]
      },
      {
        week: 4, start: "2027-01-18", end: "2027-01-24", catchUpBuffer: true,
        slots: [{ slot: "pair", name: "Fixture Catch-up", date: "2027-01-20", players: "2", maxMinutes: 60, games: [] }]
      },
      {
        week: 5, start: "2027-01-25", end: "2027-01-31", catchUpBuffer: false,
        slots: [
          { slot: "pair", name: "Fixture Pair", date: "2027-01-27", players: "2", maxMinutes: 60, games: [
            { bggId: 4, name: "Fixture Ten", minutes: 30, players: "2-4", tenByTen: true, sizeLengthClass: "light-short" }
          ] },
          { slot: "pair", name: "Fixture Pair Last", date: "2027-01-28", players: "2", maxMinutes: 60, games: [
            { bggId: 4, name: "Fixture Ten", minutes: 30, players: "2-4", tenByTen: true, sizeLengthClass: "light-short" }
          ] },
          { slot: "pair", name: "Fixture Pair Far", date: "2027-01-29", players: "2", maxMinutes: 60, games: [
            { bggId: 2, name: "Fixture Fit", minutes: 40, players: "2-4", sizeLengthClass: "light-short" }
          ] }
        ]
      }
    ]
  }, {});
}

const replanBase = replanPayload();
const earlyPlan = replanPayload();
earlyPlan.plan.weeks[0].slots[0].games = [];
const early = replanSchedule(earlyPlan, { plays: [
  { id: "e1", date: "2027-01-08", quantity: 1, bggId: 1, name: "Fixture Early", codyPlayed: true }
] }, { today: "2027-01-12" });
const earlySlot = early.weeks[1].slots[0];
assert(!(earlySlot.games || []).some(function (game) { return game.bggId === 1; }), "early play retires its future entry");
assert((earlySlot.games || []).some(function (game) { return game.bggId === 2 || game.bggId === 4; }), "backfill picks a game that fits");
assert(!(earlySlot.games || []).some(function (game) { return game.bggId === 3 || game.bggId === 6 || game.bggId === 7; }), "backfill skips games that do not fit");
assert(early.offPlanPlays.some(function (play) { return play.bggId === 1; }), "off-plan play is marked");

const noFitPlan = replanPayload();
noFitPlan.plan.weeks[0].slots[0].games = [];
noFitPlan.plan.weeks[3].slots[2].games = [];
const noFit = replanSchedule(noFitPlan, { plays: [
  { id: "e1", date: "2027-01-08", quantity: 1, bggId: 1, name: "Fixture Early", codyPlayed: true },
  { id: "e2", date: "2027-01-08", quantity: 1, bggId: 2, name: "Fixture Fit", codyPlayed: true },
  { id: "e3", date: "2027-01-08", quantity: 2, bggId: 4, name: "Fixture Ten", codyPlayed: true },
  { id: "e4", date: "2027-01-08", quantity: 1, bggId: 5, name: "Fixture Missed", codyPlayed: true }
] }, { today: "2027-01-12" });
assert(noFit.weeks[1].slots[0].open === OPEN_SLOT, "no fit leaves the slot open");

const missed = replanSchedule(replanBase, { plays: [] }, { today: "2027-01-12" });
const catchUpGames = missed.weeks[2].slots[0].games || [];
assert(catchUpGames.some(function (game) { return game.bggId === 5 && game.movedFrom === "2027-01-06"; }), "missed game rolls forward");

const tenExtra = replanSchedule(replanBase, { plays: [
  { id: "t1", date: "2027-01-12", quantity: 1, bggId: 4, name: "Fixture Ten", codyPlayed: true }
] }, { today: "2027-01-12" });
const tenSlots = tenExtra.weeks[3].slots.filter(function (slot) {
  return (slot.games || []).some(function (game) { return game.bggId === 4; });
});
assert(tenSlots.length === 1 && tenSlots[0].date === "2027-01-27", "10x10 extra play retires the last entry");

const heavyPlan = replanPayload();
heavyPlan.plan.weeks[0].slots[0].games = [];
const heavyWeek = replanSchedule(heavyPlan, { plays: [
  { id: "e1", date: "2027-01-08", quantity: 1, bggId: 1, name: "Fixture Early", codyPlayed: true }
] }, { today: "2027-01-12" });
const heavyGames = (heavyWeek.weeks[1].slots[0].games || []).concat(heavyWeek.weeks[1].slots[1].games || []);
assert(heavyGames.filter(function (game) { return game.heavyOrLong || game.bggId === 3; }).length <= 1, "heavy spacing holds");
assert(!(heavyWeek.weeks[1].slots[0].games || []).some(function (game) { return game.bggId === 3; }), "heavy game is not pulled into a week that already has one");

const preorderPlan = replanPayload();
preorderPlan.plan.weeks[1].slots[0].games = [];
const preorder = replanSchedule(preorderPlan, { plays: [] }, { today: "2027-01-12" });
assert(!(preorder.weeks[1].slots[0].games || []).some(function (game) { return game.bggId === 6; }), "unarrived preorder is not backfilled before its date");

const selfText = fs.readFileSync(fileURLToPath(import.meta.url), "utf8");
assert(!/\bfetch\s*\(/.test(selfText) && !/\bhttps?\.(get|request)\s*\(/.test(selfText), "check stays offline");
assert(!read("tools/goals-encrypt.mjs").includes("console.log(passphrase"), "encrypt tool hides passphrase");
assert(!read("tools/goals-sync-plays.mjs").includes("console.log(token"), "sync tool hides token");
assert(!read("tools/goals-sync-plays.mjs").includes("console.log(passphrase"), "sync tool hides passphrase");

if (failures.length) {
  console.error(failures.length + " failed\n" + failures.join("\n"));
  process.exit(1);
}
console.log("goals 2027 ok");
