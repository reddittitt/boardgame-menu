/* Private 2027 goals page. Run: node tests/check-goals-2027.mjs */
import { execFileSync } from "child_process";
import fs from "fs";
import http from "http";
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
  expansionMapFromThings,
  collectionProgress,
  collectionTiles,
  fourWeekPlan,
  findWeek,
  headerProgress,
  heatmapBuckets,
  makeLocalPlay,
  localCoverPath,
  localPlaysForGame,
  mergePlayDocs,
  mondayOf,
  monthStrip,
  normalizeSlot,
  nextPlannedDate,
  paceBuildCount,
  paceTracker,
  rankedTenByTen,
  resetPaceCache,
  resetTenByTenCache,
  tenByTenCacheBuildCount,
  trackStatus,
  remainingBySlot,
  ringProgress,
  tenByTenBoard,
  tenByTenProgress,
  tileDetail,
  unpairedView,
  weekTiles,
  slotShortName,
  slotCompanion,
  planNightSlots,
  companionGroups,
  defaultNightSlotId,
  yearNightView,
  filterWeeksByCompanion
} from "../goals-core.mjs";
import { OPEN_SLOT, replanSchedule, slotLimits } from "../goals-replan.mjs";
import { parsePlaysXml, codyIsPlayer, playsDigest, readPlaysDigest, writeEncryptedPlays } from "../tools/goals-sync-plays.mjs";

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

function isBase64(value) {
  return typeof value === "string" && value.length > 0 && value.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(value);
}

function assertEnvelopeFormat(raw, label) {
  const parsed = parseEnvelope(raw);
  const obj = JSON.parse(raw);
  assert(obj.v === 1, label + " v=1");
  assert(obj.kdf === "PBKDF2-SHA256", label + " kdf");
  assert(Number(obj.iter) >= 600000, label + " iter");
  assert(isBase64(obj.salt) && isBase64(obj.iv) && isBase64(obj.ct), label + " base64 salt/iv/ct");
  assert(parsed.salt === obj.salt && parsed.iv === obj.iv && parsed.ct === obj.ct, label + " reader keeps crypto fields");
  return parsed;
}

const fixturePlanRaw = read("tests/fixtures/goals-2027/fixture-plan.enc.json");
const fixturePlaysRaw = read("tests/fixtures/goals-2027/fixture-plays.enc.json");
const fixturePlanEnv = parseEnvelope(fixturePlanRaw);
const fixturePlaysEnv = parseEnvelope(fixturePlaysRaw);
assert(fixturePlanEnv.salt === fixturePlaysEnv.salt, "fixture plays salt matches fixture plan salt");
const fixturePlanKey = await keyFromPassphrase(TEST_PASSPHRASE, fixturePlanEnv);
const fixturePlanPlain = await decryptEnvelope(fixturePlanEnv, fixturePlanKey);
const fixturePlaysPlain = await decryptEnvelope(fixturePlaysEnv, fixturePlanKey);
assert(fixturePlanPlain && fixturePlanPlain.kind === "goals-2027", "fixture plan decrypts");
assert(fixturePlaysPlain && fixturePlaysPlain.kind === "goals-2027-plays", "fixture plays decrypts");

const committedPlan = read("data/goals-2027.enc.json");
const committedPlays = read("data/goals-2027-plays.enc.json");
const committedPlanEnv = assertEnvelopeFormat(committedPlan, "committed plan");
const committedPlaysEnv = assertEnvelopeFormat(committedPlays, "committed plays");
assert(committedPlaysEnv.salt === committedPlanEnv.salt, "plays salt matches plan salt");
fixtureNames.forEach(function (name) {
  assert(!committedPlan.includes(name), "plan ciphertext hides " + name);
  assert(!committedPlays.includes(name), "plays ciphertext hides " + name);
});
assert(!committedPlan.includes(TEST_PASSPHRASE) && !committedPlays.includes(TEST_PASSPHRASE), "passphrase not in ciphertext files");
assert(!/"kind"\s*:/.test(committedPlan) && !/"collection"\s*:/.test(committedPlan) && !/"plan"\s*:/.test(committedPlan), "plan file has no plaintext payload");
assert(!/"kind"\s*:/.test(committedPlays) && !/"plays"\s*:/.test(committedPlays) && !/"updated"\s*:/.test(committedPlays), "plays file has no plaintext payload");

const digestEnvelope = Object.assign({}, JSON.parse(fixturePlaysRaw), { digest: "abc123" });
const digestParsed = parseEnvelope(digestEnvelope);
assert(digestParsed.salt === fixturePlaysEnv.salt && digestParsed.ct === fixturePlaysEnv.ct, "reader ignores digest field");
assert(!Object.prototype.hasOwnProperty.call(digestParsed, "digest"), "parsed envelope drops digest");
const digestPlain = await decryptEnvelope(digestEnvelope, fixturePlanKey);
assert(digestPlain && digestPlain.kind === "goals-2027-plays", "decrypt ignores digest field");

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
assert(!/tuesday|weeknight|fridayMora|saturdayMorning|mountainTrip|Awana/.test(read("goals-core.mjs")), "core slots are not hard-coded");
assert(goalsJs.includes("weekTiles") && read("goals-core.mjs").includes("normalizeSlot"), "slots render from plan data");
assert(goalsJs.includes("Nights") && goalsJs.includes("yearNightView") && goalsJs.includes("companionGroups"), "nights tab and companion helpers");
assert(goalsJs.includes("bgq-goals-nights"), "selected night chip is remembered");
assert(goalsJs.includes("filterWeeksByCompanion"), "next 4 weeks can filter by company");
assert(goalsJs.includes("conflictNote"), "conflict note is rendered");
assert(goalsJs.includes("flexible"), "flexible flag is rendered");
assert(goalsJs.includes("ringProgress") && goalsJs.includes("tenByTenBoard") && goalsJs.includes("heatmapBuckets"), "visual helpers drive the page");
assert(goalsJs.includes("collectionTiles") && goalsJs.includes("monthStrip"), "collection and year views");
assert(goalsJs.includes("fourWeekPlan") && goalsJs.includes("Next 4 weeks"), "four week view");
assert(goalsJs.includes("paceTracker") && goalsJs.includes("On track"), "weekly and monthly tracker");
assert(goalsJs.includes("Details") && goalsJs.includes("Blue bars are actual plays"), "tracker details and legend");
assert(goalsJs.includes("bgq-goals-pace-details"), "details expander is remembered locally");
assert(goalsJs.includes("remainingBlock") && goalsJs.indexOf("paceCard(pace.week") < goalsJs.indexOf("remainingBlock(pace.week"), "remaining tiles render below the Details control");
assert(!goalsJs.slice(goalsJs.indexOf("function paceCard"), goalsJs.indexOf("function remainingBlock")).includes("card.remaining"), "pace cards do not hold remaining tiles");
assert(goalsJs.includes("clearPaceCache") && goalsJs.includes("resetPaceCache"), "pace cache can be cleared");
assert(/function forgetDevice[\s\S]*clearPaceCache/.test(goalsJs), "forget this device clears the pace cache");
assert(/function paintUnpaired[\s\S]*clearPaceCache/.test(goalsJs), "locking the page clears the pace cache");
assert(goalsJs.includes("replanMemo") && goalsJs.includes("playsVersion"), "replan result is cached across repaints");
assert(/function forgetDevice[\s\S]*clearReplanCache/.test(goalsJs), "forget this device clears the replan cache");
assert(/function paintUnpaired[\s\S]*clearReplanCache/.test(goalsJs), "locking the page clears the replan cache");
assert(goalsJs.includes("replanBuildCount") && goalsJs.includes("setReplanSchedule"), "replan calls can be counted");
assert(read("goals-core.mjs").includes("assignSessions") && read("goals-core.mjs").includes("remainingFromAssignment"), "plays match planned sessions once for the year");
assert(read("tests/check-collection-gaps.mjs").includes("os.tmpdir"), "collection gap screenshots fall back to a temp dir");
assert(read("tests/check-rules-questions.mjs").includes("os.tmpdir"), "rules question screenshots fall back to a temp dir");
assert(read("tests/check-sourced-notes.mjs").includes("os.tmpdir"), "sourced note screenshots fall back to a temp dir");
assert(goalsJs.includes("Free pick") && goalsJs.includes("weekOpen"), "free slots and week open state");
assert(goalsJs.includes("has-undo"), "undo bar leaves room for the sheet close button");
assert(goalsJs.includes("Log a play on this device") && goalsJs.includes("Undo"), "device-local plays can be logged and undone");
assert(goalsJs.includes("Remove") && goalsJs.includes("removeLocalPlay"), "local plays can be removed from the detail sheet");
assert(goalsJs.includes("hashchange") && goalsJs.includes("leaveGoals"), "leaving the goals route clears the sheet");
assert(goalsJs.includes("catalogGameById"), "week tiles resolve catalog games for covers");
assert(goalsJs.includes("has-cover"), "loaded covers hide the initials fallback");
assert(goalsJs.includes(".goals-sheet button") && goalsJs.includes("min-height:44px"), "sheet buttons keep 44px tap targets");
assert(goalsJs.includes("prefers-reduced-motion"), "reduced motion is respected");
assert(!/https?:\/\/(?!www\.w3\.org\/2000\/svg)/.test(goalsJs), "goals page does not hard-code external urls");

const payload = buildGoalsPayload(collection, tenByTen, plan, {});
function playCountsQty(payload, playsDoc, bggId) {
  const counts = collectionProgress(payload, playsDoc).counts;
  return counts.qty[bggId] || 0;
}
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
assert(ten.rows.some(function (row) { return row.bggId === 900021; }), "logged reserve plays can move that reserve onto the main list");
assert(!ten.rows.some(function (row) { return row.bggId === 900020; }), "the displaced stored main game becomes a reserve");
assert(ten.total === 13, "promoted reserve plays count toward 10x10, total " + ten.total);
const swapPlays = {
  plays: [900011, 900012, 900013, 900014, 900015, 900016, 900017, 900018, 900019, 900020].map(function (id, idx) {
    return { id: "main-" + id, date: "2027-01-08", quantity: 4, bggId: id, name: "Fixture Ten " + (idx + 1), codyPlayed: true };
  }).concat([{ id: "p-reserve", date: "2027-01-08", quantity: 3, bggId: 900031, name: "Fixture Reserve One Alt", codyPlayed: true }])
};
const swapBase = tenByTenProgress(payload, swapPlays, {});
assert(swapBase.rows.every(function (row) { return row.bggId !== 900021; }), "a reserve with fewer plays than the main list stays a reserve");
assert(swapBase.total === 40, "reserve plays stay out until swapped when the reserve is still a reserve, total " + swapBase.total);
const swapped = tenByTenProgress(payload, swapPlays, { "900011": 900021 });
const swapRow = swapped.rows.find(function (row) { return row.swappedFrom === 900011; });
assert(swapRow && swapRow.name === "Fixture Reserve One" && swapRow.shown === 3, "reserve swap counts grouped reserve plays");
assert(swapped.total === 39, "swapped-out main no longer counts, total " + swapped.total);

const restrictCollection = JSON.parse(JSON.stringify(collection));
restrictCollection.games.push(
  { bggId: 900050, name: "Fixture Ring Fellowship", bggIds: [900050, 900051], status: "owned", preordered: false, weightClass: "medium", lengthClass: "short", sizeLengthClass: "medium-short", maxMinutes: 45, siteSlug: "fixture-ring-fellowship", minPlayers: 1, maxPlayers: 4 },
  { bggId: 900060, name: "Fixture Tag Base", bggIds: [900060, 900061], status: "owned", preordered: false, weightClass: "light", lengthClass: "short", sizeLengthClass: "light-short", maxMinutes: 30, siteSlug: "fixture-tag-base", minPlayers: 2, maxPlayers: 4 }
);
const restrictTen = JSON.parse(JSON.stringify(tenByTen));
restrictTen.main[1] = { bggId: 900051, name: "Fixture Two Towers", target: 10, tenByTenBggIds: [900051] };
restrictTen.main[3] = { bggId: 900060, name: "Fixture Tag Base", target: 10, tenByTenBggIds: [900060, 900061] };
const restrictPayload = buildGoalsPayload(restrictCollection, restrictTen, plan, {});
const packedTen = restrictPayload.tenByTen.main.find(function (row) { return row.bggId === 900051; });
assert(packedTen && packedTen.tenByTenBggIds && packedTen.tenByTenBggIds.join(",") === "900051", "payload keeps tenByTenBggIds");
const fellowshipPlay = { plays: [{ id: "fellow", date: "2027-01-08", quantity: 1, bggId: 900050, name: "Fixture Ring Fellowship", codyPlayed: true }] };
const towersPlay = { plays: [{ id: "towers", date: "2027-01-08", quantity: 1, bggId: 900051, name: "Fixture Two Towers", codyPlayed: true }] };
const tagPlay = { plays: [{ id: "tag", date: "2027-01-08", quantity: 1, bggId: 900061, name: "Fixture Tag Expansion", codyPlayed: true }] };
const fellowshipTen = tenByTenProgress(restrictPayload, fellowshipPlay, {}).rows.find(function (row) { return row.bggId === 900051; });
const towersTen = tenByTenProgress(restrictPayload, towersPlay, {}).rows.find(function (row) { return row.bggId === 900051; });
const tagTen = tenByTenProgress(restrictPayload, tagPlay, {}).rows.find(function (row) { return row.bggId === 900060; });
assert(fellowshipTen && fellowshipTen.plays === 0, "a Fellowship-like play does not advance the Two Towers-like 10x10");
assert(towersTen && towersTen.plays === 1, "a Two Towers-like play advances its 10x10");
assert(tagTen && tagTen.plays === 1, "a listed group member play advances the grouped 10x10");
assert(collectionProgress(restrictPayload, fellowshipPlay).counts.once[900050] === true, "a Fellowship-like play still counts for play-once");
const fallbackTen = JSON.parse(JSON.stringify(tenByTen));
fallbackTen.main.push({ bggId: 900002, name: "Fixture Grouped Pair", target: 10 });
const fallbackPayload = buildGoalsPayload(collection, fallbackTen, plan, {});
const fallbackRow = tenByTenProgress(fallbackPayload, { plays: [{ id: "pair-alt", date: "2027-01-08", quantity: 1, bggId: 900003, name: "Fixture Grouped Pair Alt", codyPlayed: true }] }, {}).rows.find(function (row) { return row.bggId === 900002; });
assert(fallbackRow && fallbackRow.plays === 1, "without tenByTenBggIds a grouped member still counts for the 10x10");
const expansionMap = expansionMapFromThings({
  "900050": { expansions: [[900052, "Fixture Fellowship Expansion"]] },
  "900051": { expansions: [[900053, "Fixture Towers Expansion"]] }
}, restrictCollection.games);
assert(expansionMap["900052"] === 900050 && expansionMap["900053"] === 900051, "expansions map to their specific group member");
const splitMerge = mergePlayDocs(
  { plays: [{ id: "sync-fellow", date: "2027-01-08", quantity: 1, bggId: 900050, name: "Fixture Ring Fellowship", codyPlayed: true }] },
  [{ id: "local-towers", date: "2027-01-08", quantity: 1, bggId: 900051, name: "Fixture Two Towers" }],
  restrictPayload
);
assert(splitMerge.plays.some(function (play) { return play.id === "local-towers"; }), "different restricted members on the same day are not merged");

resetTenByTenCache();
const emptyRank = rankedTenByTen(payload, { plays: [] }, "2027-01-01");
assert(emptyRank.main.map(function (row) { return row.bggId; }).join(",") === "900011,900013,900015,900016,900017,900018,900019,900012,900014,900020", "with no plays the main list is the 10 entries with the most planned plays, then stored order");
assert(emptyRank.reserves.map(function (row) { return row.bggId; }).join(",") === "900021,900022,900023,900024,900025,900026,900027,900028", "with no plays reserves stay options");
const plannedBoost = JSON.parse(JSON.stringify(payload));
plannedBoost.plan.weeks.find(function (week) { return week.week === 2; }).slots.push({
  slot: "saturdayMorning", label: "Fixture Saturday morning", date: "2027-01-10",
  games: [{ bggId: 900028, name: "Fixture Reserve Eight", tenByTen: true, purpose: "10x10" }]
});
plannedBoost.plan.weeks.find(function (week) { return week.week === 4; }).slots.push({
  slot: "saturdayMorning", label: "Fixture Saturday morning", date: "2027-01-24",
  games: [{ bggId: 900028, name: "Fixture Reserve Eight", tenByTen: true, purpose: "10x10" }]
});
const plannedRank = rankedTenByTen(plannedBoost, { plays: [] }, "2027-01-01");
assert(plannedRank.main.some(function (row) { return row.bggId === 900028; }), "with no plays a reserve with more planned plays enters the main list");
assert(plannedRank.reserves.some(function (row) { return row.bggId === 900020; }), "the stored main game with fewer planned plays becomes a reserve");
const loggedReserve = { plays: [{ id: "promo", date: "2027-01-08", quantity: 1, bggId: 900022, name: "Fixture Reserve Two", codyPlayed: true }] };
const loggedRank = rankedTenByTen(payload, loggedReserve, "2027-01-08");
assert(loggedRank.main.some(function (row) { return row.bggId === 900022; }), "after logged plays a reserve with more counted plays moves into the main list");
assert(loggedRank.reserves.some(function (row) { return row.bggId === 900020; }), "the displaced entry becomes a reserve");
assert(tenByTenProgress(payload, loggedReserve, {}).rows.some(function (row) { return row.bggId === 900022 && row.plays === 1; }), "promoted reserve plays count on the board");
const tiePlan = JSON.parse(JSON.stringify(payload));
tiePlan.plan.weeks.find(function (week) { return week.week === 4; }).slots.push({
  slot: "saturdayMorning", label: "Fixture Saturday morning", date: "2027-01-24",
  games: [{ bggId: 900014, name: "Fixture Ten Four", purpose: "first play" }]
});
const tieRank = rankedTenByTen(tiePlan, { plays: [] }, "2027-01-01");
assert(tieRank.main.findIndex(function (row) { return row.bggId === 900014; }) < tieRank.main.findIndex(function (row) { return row.bggId === 900012; }), "tied play counts fall back to planned plays");
const orderRank = rankedTenByTen(payload, { plays: [] }, "2027-01-01");
assert(orderRank.main.findIndex(function (row) { return row.bggId === 900012; }) < orderRank.main.findIndex(function (row) { return row.bggId === 900014; }), "remaining ties keep stored main-then-reserve order");
const restrictRankPayload = restrictPayload;
const fellowRankProgress = tenByTenProgress(restrictRankPayload, fellowshipPlay, {});
assert(fellowRankProgress.rows.some(function (row) { return row.bggId === 900051 && row.plays === 0; }), "a Fellowship-like play does not count toward the Two Towers-like ranking");
const towersRank = rankedTenByTen(restrictRankPayload, towersPlay, "2027-01-08");
const towersProgress = tenByTenProgress(restrictRankPayload, towersPlay, {});
assert(towersProgress.rows.some(function (row) { return row.bggId === 900051 && row.plays === 1; }), "an eligible Two Towers-like play counts in ranking");
assert(towersRank.main[0].bggId === 900051, "the restricted entry with the eligible play ranks first");
const tagRankProgress = tenByTenProgress(restrictRankPayload, tagPlay, {});
assert(tagRankProgress.rows.some(function (row) { return row.bggId === 900060 && row.plays === 1; }), "a listed group member play counts toward the grouped ranking");
const savedSwap = tenByTenProgress(payload, { plays: [] }, { "900011": 900022 });
assert(savedSwap.rows.some(function (row) { return row.bggId === 900022 && row.swappedFrom === 900011; }), "a saved swap still swaps a dynamic reserve into the dynamic main list");
assert(savedSwap.reserves.some(function (row) { return row.bggId === 900022; }), "swap select still offers current dynamic reserves");
const staleKey = tenByTenProgress(payload, loggedReserve, { "900020": 900023 });
assert(!staleKey.rows.some(function (row) { return row.swappedFrom === 900020; }), "a stale swap is ignored when the keyed game is no longer in the dynamic main list");
assert(staleKey.rows.some(function (row) { return row.bggId === 900022; }), "the promoted reserve stays on the main list after a stale keyed swap");
const staleReserve = tenByTenProgress(payload, loggedReserve, { "900011": 900022 });
assert(!staleReserve.rows.some(function (row) { return row.swappedFrom === 900011 && row.bggId === 900022; }), "a stale swap is ignored when the reserve is now in the dynamic main list");
resetTenByTenCache();
rankedTenByTen(payload, { plays: [] }, "2027-01-01");
const tenBuilds = tenByTenCacheBuildCount();
rankedTenByTen(payload, { plays: [] }, "2027-01-01");
assert(tenByTenCacheBuildCount() === tenBuilds, "dynamic 10x10 split is cached until payload, plays, or today change");
rankedTenByTen(payload, loggedReserve, "2027-01-01");
assert(tenByTenCacheBuildCount() === tenBuilds + 1, "dynamic 10x10 split recomputes when plays change");

function liveFromReplan(original, playsDoc, today) {
  const liveResult = replanSchedule(original, playsDoc, { today: today });
  return {
    liveResult: liveResult,
    live: Object.assign({}, original, { plan: Object.assign({}, original.plan, { weeks: liveResult.weeks }) })
  };
}
function renderGoalsViews(original, playsDoc, today) {
  const packed = liveFromReplan(original, playsDoc, today);
  const live = packed.live;
  ringProgress(original, playsDoc, {}, today, original);
  headerProgress(original, playsDoc, {}, today, original);
  paceTracker(live, playsDoc, {}, today, original);
  tenByTenBoard(original, playsDoc, {}, today, original);
  collectionTiles(original, playsDoc, {}, {}, today, original);
  const week = findWeek(live, today);
  weekTiles(live, playsDoc, week, today, packed.liveResult.offPlanPlays, { original: original });
  fourWeekPlan(live, playsDoc, today, packed.liveResult.offPlanPlays, original);
  return packed;
}
function tenLists(original, playsDoc, today) {
  const board = tenByTenBoard(original, playsDoc, {}, today, original);
  return {
    main: board.rows.map(function (row) { return row.bggId; }).join(","),
    reserves: board.reserves.map(function (row) { return row.bggId; }).join(",")
  };
}
resetTenByTenCache();
renderGoalsViews(payload, fixturePlays, "2027-03-01");
const warmedBuilds = tenByTenCacheBuildCount();
for (let i = 0; i < 11; i++) renderGoalsViews(payload, fixturePlays, "2027-03-01");
assert(tenByTenCacheBuildCount() === warmedBuilds, "repeated board, shelf, header, tracker, tiles, and 4-week renders reuse one 10x10 ranking, got " + tenByTenCacheBuildCount() + " vs " + warmedBuilds);

const sharedPlays = {
  plays: [
    { id: "half-1", date: "2027-01-05", quantity: 1, bggId: 900015, name: "Fixture Ten Five", codyPlayed: true },
    { id: "half-2", date: "2027-01-06", quantity: 1, bggId: 900016, name: "Fixture Ten Six", codyPlayed: true },
    { id: "half-3", date: "2027-01-09", quantity: 1, bggId: 900017, name: "Fixture Ten Seven", codyPlayed: true },
    { id: "reserve-extra", date: "2027-01-01", quantity: 1, bggId: 900022, name: "Fixture Reserve Two", codyPlayed: true }
  ]
};
const sharedToday = "2027-02-15";
const sharedPacked = liveFromReplan(payload, sharedPlays, sharedToday);
const originalLists = tenLists(payload, sharedPlays, sharedToday);
const liveRanked = rankedTenByTen(sharedPacked.live, sharedPlays, sharedToday, payload);
assert(liveRanked.main.map(function (row) { return row.bggId; }).join(",") === originalLists.main, "replanned ranking uses the original stored plan");
assert(liveRanked.reserves.map(function (row) { return row.bggId; }).join(",") === originalLists.reserves, "replanned reserves use the original stored plan");
headerProgress(payload, sharedPlays, {}, sharedToday, payload);
paceTracker(sharedPacked.live, sharedPlays, {}, sharedToday, payload);
const shelfTen = collectionTiles(payload, sharedPlays, {}, { tenByTen: true }, sharedToday, payload).map(function (game) { return game.bggId; }).sort(function (a, b) { return a - b; }).join(",");
const boardTen = originalLists.main.split(",").map(Number).sort(function (a, b) { return a - b; }).join(",");
assert(shelfTen === boardTen, "shelf 10x10 games match the board main list after replan");
const headerTen = tenByTenProgress(payload, sharedPlays, {}, sharedToday, payload);
assert(headerTen.rows.map(function (row) { return row.bggId; }).join(",") === originalLists.main, "header uses the same main list as the board after replan");
assert(headerTen.reserves.map(function (row) { return row.bggId; }).join(",") === originalLists.reserves, "header uses the same reserves as the board after replan");
const trackerTen = tenByTenProgress(sharedPacked.live, sharedPlays, {}, sharedToday, payload);
assert(trackerTen.rows.map(function (row) { return row.bggId; }).join(",") === originalLists.main, "tracker uses the same main list as the board after replan");
assert(trackerTen.reserves.map(function (row) { return row.bggId; }).join(",") === originalLists.reserves, "tracker uses the same reserves as the board after replan");
assert(originalLists.main.split(",").indexOf("900022") !== -1, "the extra reserve play is on the shared main list");

const restrictPlan = JSON.parse(JSON.stringify(restrictPayload));
restrictPlan.plan.weeks.find(function (week) { return week.week === 2; }).slots.push({
  slot: "saturdayMorning", label: "Fixture Saturday morning", date: "2027-01-09",
  games: [{ bggId: 900051, name: "Fixture Two Towers", tenByTen: true, purpose: "10x10" }]
});
restrictPlan.plan.weeks.find(function (week) { return week.week === 4; }).slots.push({
  slot: "saturdayMorning", label: "Fixture Saturday morning", date: "2027-01-23",
  games: [{ bggId: 900051, name: "Fixture Two Towers", tenByTen: true, purpose: "10x10" }]
});
const fellowshipReplan = replanSchedule(restrictPlan, fellowshipPlay, { today: "2027-01-10" });
assert(fellowshipReplan.weeks.some(function (week) {
  return (week.slots || []).some(function (slot) {
    return slot.date === "2027-01-23" && (slot.games || []).some(function (game) { return game.bggId === 900051; });
  });
}), "a Fellowship-like play does not retire a later Two Towers-like 10x10 session");
const towersReplan = replanSchedule(restrictPlan, towersPlay, { today: "2027-01-10" });
assert(!towersReplan.weeks.some(function (week) {
  return (week.slots || []).some(function (slot) {
    return slot.date === "2027-01-23" && (slot.games || []).some(function (game) { return game.bggId === 900051; });
  });
}), "an eligible Two Towers-like play retires a later 10x10 session");
const restrictWeek = restrictPlan.plan.weeks.find(function (week) { return week.week === 2; });
const fellowshipTiles = weekTiles(restrictPlan, fellowshipPlay, restrictWeek, "2027-01-09", []);
const towersTiles = weekTiles(restrictPlan, towersPlay, restrictWeek, "2027-01-09", []);
assert(fellowshipTiles.some(function (tile) { return tile.date === "2027-01-09" && tile.state !== "done"; }), "a Fellowship-like play does not complete the Two Towers-like weekly tile");
assert(towersTiles.some(function (tile) { return tile.date === "2027-01-09" && tile.state === "done"; }), "a Two Towers-like play completes its weekly tile");
const restrictPace = paceTracker(restrictPlan, fellowshipPlay, {}, "2027-01-09", restrictPlan);
assert(restrictPace.week.remaining.some(function (game) { return game.date === "2027-01-09" && game.bggId === 900050; }), "Fellowship-like play leaves the Two Towers-like session remaining this week");
assert(restrictPace.month.actualTen === 0, "tracker 10x10 count ignores a Fellowship-like play");
const towersPace = paceTracker(restrictPlan, towersPlay, {}, "2027-01-09", restrictPlan);
assert(towersPace.month.actualTen === 1, "tracker 10x10 count includes an eligible Two Towers-like play");
restrictPace.week.remaining.forEach(function (game) {
  if (game.date < restrictPace.month.start || game.date > restrictPace.month.end) return;
  assert(restrictPace.month.remaining.some(function (row) { return row.bggId === game.bggId && row.date === game.date; }), "restricted weekly remaining session also remains in the month: " + game.bggId + " " + game.date);
});
restrictPace.month.remaining.forEach(function (game) {
  if (game.date < restrictPace.week.start || game.date > restrictPace.week.end) return;
  assert(restrictPace.week.remaining.some(function (row) { return row.bggId === game.bggId && row.date === game.date; }), "restricted monthly remaining session also remains in the week: " + game.bggId + " " + game.date);
});
assert(fellowshipReplan.weeks.some(function (week) {
  return (week.slots || []).some(function (slot) {
    return (slot.games || []).some(function (game) { return game.bggId === 900051; });
  });
}), "a missed Two Towers-like session stays on the schedule after a Fellowship-like play");

const pair = normalizeSlot(payload.plan.weeks[1].slots[1], payload.plan.slots);
assert(pair.day === "Wednesday" && pair.players === "2", "wednesday pair slot fields");
assert(/60/.test(pair.length), "pair slot length");
const tripWeek = payload.plan.weeks.find(function (week) { return week.week === 3; });
const tripSlot = tripWeek.slots.find(function (slot) { return slot.slot === "mountainTrip"; });
const trip = normalizeSlot(tripSlot, payload.plan.slots);
assert(trip.date === "2027-01-14" && trip.endDate === "2027-01-17" && trip.days.length === 2, "trip keeps endDate and day-by-day games");
assert(!trip.conflictNote, "trip dates without a conflict");
const skipped = tripWeek.slots.find(function (slot) { return slot.skipped; });
assert(skipped && skipped.skipReason, "skipped session kept");
const gameDayWeek = payload.plan.weeks.find(function (week) { return week.week === 4; });
const gameDay = normalizeSlot(gameDayWeek.slots.find(function (slot) { return slot.slot === "gameDay"; }), payload.plan.slots);
assert(gameDay.players.indexOf("4") === 0 && /3-9/.test(gameDay.length), "generic slot fields");
assert(!gameDay.conflictNote, "game day has no conflict note");
const noted = normalizeSlot(gameDayWeek.slots.find(function (slot) { return slot.dateNote; }), payload.plan.slots);
assert(noted.dateNote.indexOf("Fixture holiday note") === 0, "dateNote kept");
const catchUp = payload.plan.weeks.find(function (week) { return week.week === 13; });
assert(catchUp.catchUpBuffer === true && catchUp.slots[0].open, "catch-up stays open");
const friday = normalizeSlot(payload.plan.weeks[1].slots[3], payload.plan.slots);
assert(friday.flexible === true && /2 hours/.test(friday.length), "flexible length fields");
assert(!JSON.stringify(plan).includes("maxMinutes"), "fixture mirrors real slots without maxMinutes");
assert(plan.slots.tuesday.window.indexOf("6:00-7:30 PM") !== -1 && /setup and teardown included/.test(plan.slots.tuesday.window), "fixture Tuesday window is 6:00-7:30 PM with setup and teardown");
assert(slotLimits({ slot: "tuesday", date: "2027-01-05" }, payload.plan.slots).maxMinutes === 60, "Tuesday per-game limit is 60");
assert(read("goals-replan.mjs").includes("tuesday: { maxMinutes: 60 }"), "replan Tuesday limit is 60");
assert(!read("goals-replan.mjs").includes("tuesday: { maxMinutes: 70 }"), "old Tuesday 70-minute limit is gone");

const ringStart = ringProgress(payload, fixturePlays, {}, "2027-01-01");
assert(ringStart.played === 5 && ringStart.total === collection.games.length, "ring counts played once");
assert(ringStart.percent === Math.round((5 / collection.games.length) * 100), "ring percent");
assert(ringStart.expected === 0 && ringStart.status === "ahead", "jan 1 pace is ahead of a zero marker");
const ringMid = ringProgress(payload, fixturePlays, {}, "2027-01-16");
assert(ringMid.expected > 3 && ringMid.expected < 5, "mid-january expected pace interpolates, got " + ringMid.expected);
assert(ringMid.expectedPercent > 0 && ringMid.expectedPercent < 100, "pace marker sits on the ring");
assert(ringMid.status === "ahead" || ringMid.status === "on pace" || ringMid.status === "behind", "pace status word");

const board = tenByTenBoard(payload, fixturePlays, {});
assert(board.rows.length === 10, "10x10 board has 10 rows");
assert(board.rows.every(function (row) { return row.pips.length === 10; }), "each row has 10 pips");
const tenOne = board.rows.find(function (row) { return row.name === "Fixture Ten One"; });
assert(tenOne && tenOne.pips.filter(function (pip) { return pip.filled; }).length === 10, "filled pips cap at 10");
const tenTwo = board.rows.find(function (row) { return row.name === "Fixture Ten Two"; });
assert(tenTwo && tenTwo.shown === 0 && tenTwo.pips.every(function (pip) { return !pip.filled; }), "skipped player plays do not fill pips");
assert(board.reserves.length === 8, "reserves stay off the main board");

const week2 = payload.plan.weeks.find(function (week) { return week.week === 2; });
const tiles = weekTiles(payload, fixturePlays, week2, "2027-01-08", []);
assert(tiles.length === 5, "week 2 has five slot tiles");
assert(tiles.every(function (tile) { return tile.state === "done" || tile.state === "planned" || tile.state === "free"; }), "week tiles use done/planned/free");
const thursdayTile = tiles.find(function (tile) { return tile.date === "2027-01-07"; });
assert(thursdayTile && thursdayTile.state === "planned", "unplayed thursday stays planned");
const fridayTile = tiles.find(function (tile) { return tile.date === "2027-01-08"; });
assert(fridayTile && fridayTile.state === "done", "harbor expansion play marks friday done");
assert(fridayTile.badge, "week tile carries a weight/length badge");
const detail = tileDetail(payload, fixturePlays, fridayTile, "2027-01-08");
assert(detail.games[0] && detail.games[0].plays >= 1, "detail sheet lists plays so far");
assert(detail.games[0].why.indexOf("Fixture Friday flexible") !== -1, "detail explains the slot");
const later = tileDetail(payload, fixturePlays, tiles.find(function (tile) { return tile.date === "2027-01-05"; }), "2027-01-04");
assert(later.games[0].nextDate === "2027-01-05" || later.games[0].nextDate === "", "detail next planned date");

const heat = heatmapBuckets(fixturePlays, 2027);
assert(heat.days.length === 365, "2027 heatmap has every day");
const jan8 = heat.days.find(function (day) { return day.date === "2027-01-08"; });
assert(jan8 && jan8.count >= 12 && jan8.level === 4, "heatmap buckets quantity");
assert(heat.days.find(function (day) { return day.date === "2027-01-01"; }).count === 0, "empty heatmap day");

const months = monthStrip(payload, "2027-01-08");
assert(months.length === 12 && months[0].current === true, "month strip marks january");
assert(months[0].checkpoint && months[0].checkpoint.plannedGamesPlayedAtLeastOnce === 8, "january checkpoint marked");
assert(months[2].catchUp.length === 1 && months[2].quarterly === true, "quarterly catch-up week marked");

const unplayed = collectionTiles(payload, fixturePlays, {}, { unplayed: true });
assert(unplayed.every(function (game) { return !game.played; }) && unplayed.length === collection.games.length - 5, "unplayed filter");
const heavy = collectionTiles(payload, fixturePlays, {}, { heavyLong: true });
assert(heavy.some(function (game) { return game.name === "Fixture Base Harbor"; }) && heavy.every(function (game) { return game.heavyOrLong; }), "heavy/long filter");
const pre = collectionTiles(payload, fixturePlays, {}, { preordered: true });
assert(pre.length === 2 && pre.every(function (game) { return game.preordered; }), "preordered filter");
const tens = collectionTiles(payload, fixturePlays, {}, { tenByTen: true });
assert(tens.length === 10 && tens.every(function (game) { return game.tenByTen; }), "10x10 filter");
const searchHits = collectionTiles(payload, fixturePlays, {}, { search: "harbor" });
assert(searchHits.length === 1 && searchHits[0].name === "Fixture Base Harbor", "collection search");
assert(collectionTiles(payload, fixturePlays, {}, {})[0].cover === "", "missing covers are not requested");
assert(localCoverPath({ siteSlug: "azul" }) === "./covers/azul.webp", "known cover stays local");
assert(localCoverPath({ siteSlug: "the-quacks-of-quedlinburg" }) === "./covers/the-quacks-of-quedlinburg.jpg", "known jpg cover stays local");
assert(localCoverPath({ siteSlug: "fixture-alpha-market" }) === "", "unknown cover slug is skipped");

const merged = mergePlayDocs(fixturePlays, [{ id: "local-1", date: "2027-01-10", quantity: 1, bggId: 900012, name: "Fixture Ten Two" }], payload);
assert(collectionProgress(payload, merged).played === 6, "device-local play counts toward progress");
assert(merged.plays[merged.plays.length - 1].source === "device", "local play stays marked as device");

const groupedLocal = mergePlayDocs(fixturePlays, [{ id: "local-group", date: "2027-01-05", quantity: 1, bggId: 900002, name: "Fixture Grouped Pair" }], payload);
assert(collectionProgress(payload, groupedLocal).played === 5, "grouped local play is superseded by the synced play");
assert(playCountsQty(payload, groupedLocal, 900002) === 1, "grouped ids do not double count");

const expansionLocal = mergePlayDocs(fixturePlays, [{ id: "local-exp", date: "2027-01-06", quantity: 1, bggId: 900004, name: "Fixture Base Harbor" }], payload);
assert(playCountsQty(payload, expansionLocal, 900004) === 1, "expansion synced play supersedes the base local play");

const aliasLocal = mergePlayDocs(fixturePlays, [{ id: "local-alias", date: "2027-01-09", quantity: 1, bggId: 438924, name: "Fixture Alias Target" }], payload);
assert(playCountsQty(payload, aliasLocal, 438924) === 1, "alias synced play supersedes the canonical local play");

const reserveLocal = mergePlayDocs(fixturePlays, [{ id: "local-reserve", date: "2027-01-08", quantity: 1, bggId: 900021, name: "Fixture Reserve One" }], payload);
assert(playCountsQty(payload, reserveLocal, 900021) === 3, "grouped reserve quantity is not increased by a superseded local play");

const qtySynced = { plays: [{ id: "sync-qty", date: "2027-01-11", quantity: 1, bggId: 900012, name: "Fixture Ten Two", codyPlayed: true }] };
const qtyLocal = mergePlayDocs(qtySynced, [{ id: "local-qty", date: "2027-01-11", quantity: 2, bggId: 900012, name: "Fixture Ten Two" }], payload);
assert(playCountsQty(payload, qtyLocal, 900012) === 2, " leftover local quantity remains after a smaller synced play");

const otherDay = mergePlayDocs(fixturePlays, [{ id: "local-other", date: "2027-01-12", quantity: 1, bggId: 900002, name: "Fixture Grouped Pair" }], payload);
assert(playCountsQty(payload, otherDay, 900002) === 2, "local play on another date still counts");
assert(localPlaysForGame(payload, [{ id: "local-group", date: "2027-01-05", bggId: 900003 }], { bggId: 900002 }).length === 1, "local play lookup uses grouped ids");

const ahead = fourWeekPlan(payload, fixturePlays, "2027-01-08", [], payload);
assert(ahead.length === 4, "four week plan returns 4 weeks, got " + ahead.length);
assert(ahead[0].start === "2027-01-04" && ahead[0].current === true, "four week plan starts at the current week");
assert(ahead[1].start === "2027-01-11" && ahead[2].start === "2027-01-18", "four week plan keeps the next fixture weeks");
const tripDays = ahead[1].tiles.filter(function (tile) { return tile.kind === "trip-day"; });
assert(tripDays.length === 2 && tripDays[0].date === "2027-01-14" && tripDays[1].date === "2027-01-15", "trip days are separate rows");
assert(tripDays.every(function (tile) { return !tile.endDate || tile.endDate === tile.date; }), "trip-day rows use a single date");
assert(ahead[1].tiles.some(function (tile) { return tile.skipped && tile.skipReason; }), "holds and skipped sessions stay visible");
assert(ahead[1].tiles.filter(function (tile) { return tile.state === "free"; }).every(function (tile) { return !tile.hold; }), "ordinary free slots are not holds");
assert(ahead[1].note.indexOf("Fixture trip") === 0, "trip week keeps its note");
const aheadLive = replanSchedule(payload, fixturePlays, { today: "2027-01-08" });
const aheadShifted = fourWeekPlan(Object.assign({}, payload, { plan: Object.assign({}, payload.plan, { weeks: aheadLive.weeks }) }), fixturePlays, "2027-01-08", aheadLive.offPlanPlays, payload);
assert(aheadShifted.length === 4 && aheadShifted[0].tiles.length > 0, "four week plan reads the live replan output");

function expectedShortName(label) {
  const text = String(label || "").trim();
  const lower = text.toLowerCase();
  let cut = text.length;
  [" with ", " for ", " ("].forEach(function (token) {
    const idx = lower.indexOf(token);
    if (idx >= 0 && idx < cut) cut = idx;
  });
  return text.slice(0, cut).trim() || text;
}
function expectedCompanion(label) {
  const text = String(label || "").trim();
  const lower = text.toLowerCase();
  const withIdx = lower.indexOf(" with ");
  const forIdx = lower.indexOf(" for ");
  let raw = "";
  let fromFor = false;
  if (withIdx >= 0 && (forIdx < 0 || withIdx <= forIdx)) raw = text.slice(withIdx + 6);
  else if (forIdx >= 0) {
    raw = text.slice(forIdx + 5);
    fromFor = true;
  } else return "";
  raw = raw.replace(/\s*\([^)]*\)\s*$/g, "").trim();
  if (fromFor) raw = String(raw.split(",")[0] || "").trim();
  return raw.replace(/^the\s+/i, "").trim();
}
const nightSlots = planNightSlots(payload);
assert(nightSlots.length === Object.keys(plan.slots).length, "night chips cover every plan slot");
nightSlots.forEach(function (slot) {
  const label = plan.slots[slot.id] && plan.slots[slot.id].label;
  assert(!!label, "night slot label comes from plan data");
  assert(slot.shortName === expectedShortName(label), "short name is derived from the slot label");
  assert(slot.companion === expectedCompanion(label), "companion group is derived from the slot label");
  assert(slot.shortName && label.indexOf(slot.shortName) === 0, "short name is the leading part of the label");
});
assert(slotShortName(plan.slots[nightSlots[0].id].label) === nightSlots[0].shortName, "short-name helper matches chip text");
const withLabels = Object.keys(plan.slots).map(function (id) { return plan.slots[id].label; }).filter(function (label) {
  return / with /i.test(label);
});
assert(withLabels.length >= 2, "fixture labels include companion text");
const groups = companionGroups(payload);
const sharedGroup = groups.find(function (group) { return group.slotIds.length >= 2; });
assert(sharedGroup && sharedGroup.slotIds.length >= 2, "one companion group matches two slots");
assert(groups.every(function (group) { return group.name && group.name.indexOf("the ") !== 0; }), "companion chips drop a leading the");
const orderedWeekdays = nightSlots.map(function (slot) { return slot.firstDate; });
assert(orderedWeekdays.every(function (date, idx) {
  if (!idx) return true;
  const order = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  return order.indexOf(normalizeSlot({ date: nightSlots[idx - 1].firstDate }, {}).day) <= order.indexOf(normalizeSlot({ date: date }, {}).day);
}), "night chips are ordered by weekday");
const defaultSlot = defaultNightSlotId(nightSlots);
const mostNights = nightSlots.reduce(function (best, slot) { return !best || slot.nights > best.nights ? slot : best; }, null);
assert(defaultSlot === mostNights.id, "default night chip is the slot with the most scheduled nights");
const busiest = nightSlots.find(function (slot) { return slot.id === defaultSlot; });
const oneSlotNights = yearNightView(payload, fixturePlays, "2027-01-08", payload, { slotId: busiest.id });
assert(oneSlotNights.nights.length >= 2, "one slot lists more than one night");
assert(oneSlotNights.nights.every(function (night, idx, rows) { return idx === 0 || rows[idx - 1].date <= night.date; }), "nights for one slot stay in date order");
assert(oneSlotNights.nights.every(function (night) { return night.slotId === busiest.id; }), "slot chip lists only that slot");
assert(oneSlotNights.summary.nights === oneSlotNights.nights.length, "summary counts nights");
assert(oneSlotNights.summary.plannedPlays === oneSlotNights.nights.reduce(function (sum, night) { return sum + night.games.length; }, 0), "summary counts planned plays");
assert(oneSlotNights.summary.games.every(function (game, idx, rows) { return idx === 0 || rows[idx - 1].count >= game.count; }), "per-game counts sort by count");
const mergedNights = yearNightView(payload, fixturePlays, "2027-01-08", payload, { companion: sharedGroup.name });
const mergedSlotIds = {};
mergedNights.nights.forEach(function (night) { mergedSlotIds[night.slotId] = true; });
assert(Object.keys(mergedSlotIds).length >= 2, "company filter merges two slots");
assert(mergedNights.nights.every(function (night, idx, rows) { return idx === 0 || rows[idx - 1].date <= night.date; }), "merged company nights stay in date order");
assert(mergedNights.nights.every(function (night) { return sharedGroup.slotIds.indexOf(night.slotId) !== -1; }), "company filter keeps matching slots only");
assert(mergedNights.summary.plannedPlays >= oneSlotNights.summary.plannedPlays, "merged company view counts plays across slots");
const aheadFiltered = filterWeeksByCompanion(ahead, payload, sharedGroup.name);
assert(aheadFiltered.every(function (week) {
  return (week.tiles || []).every(function (tile) { return sharedGroup.slotIds.indexOf(tile.slotId) !== -1; });
}), "Next 4 weeks filter keeps matching slots");
assert(aheadFiltered.some(function (week) { return (week.tiles || []).length > 0; }), "Next 4 weeks filter still shows matching rows");
const openNight = oneSlotNights.nights.find(function (night) {
  return (night.games || []).some(function (game) { return game.status !== "played"; });
});
assert(openNight && openNight.games.length, "a scheduled night still has an unplayed game");
const openGame = openNight.games.find(function (game) { return game.status !== "played"; });
const loggedNightPlays = mergePlayDocs(fixturePlays, [{
  id: "night-log",
  date: openNight.date,
  quantity: 1,
  bggId: openGame.bggId,
  name: openGame.name
}], payload);
const loggedNights = yearNightView(payload, loggedNightPlays, "2027-01-08", payload, { slotId: busiest.id });
const loggedNight = loggedNights.nights.find(function (night) { return night.date === openNight.date; });
assert(loggedNight && loggedNight.games.some(function (game) { return game.bggId === openGame.bggId && game.status === "played"; }), "a logged play marks that night game played");
assert(loggedNights.summary.playsDone >= oneSlotNights.summary.playsDone, "plays done so far includes the logged play");
const liveNightModel = replanSchedule(payload, fixturePlays, { today: "2027-01-08" });
const liveNightPayload = Object.assign({}, payload, { plan: Object.assign({}, payload.plan, { weeks: liveNightModel.weeks }) });
const liveNights = yearNightView(liveNightPayload, fixturePlays, "2027-01-08", payload, { slotId: busiest.id });
assert(liveNights.nights.length === oneSlotNights.nights.length, "nights view reads the live replan without dropping fixture nights");
assert(!/Awana|Moras/.test(goalsJs + read("goals-core.mjs")), "site code has no hard-coded night labels");
const pastNights = yearNightView(payload, { plays: [] }, "2027-01-20", payload, {});
const emptyPast = pastNights.nights.find(function (night) { return night.date < "2027-01-20" && !(night.games || []).length; });
assert(emptyPast, "fixture plan has a past night with no games");
assert(emptyPast.status === "free" || emptyPast.status === "none", "past empty nights stay neutral, got " + emptyPast.status);
assert(emptyPast.status !== "missed", "past empty nights are not marked missed");
const partialPayload = JSON.parse(JSON.stringify(payload));
const partialNight = pastNights.nights.find(function (night) { return night.date < "2027-01-20" && (night.games || []).length === 1; });
assert(partialNight, "fixture plan has a past night with one game");
partialPayload.plan.weeks.forEach(function (week) {
  (week.slots || []).forEach(function (slot) {
    if (slot.date !== partialNight.date || slot.slot !== partialNight.slotId) return;
    slot.games = (slot.games || []).concat([{
      bggId: 900001,
      name: "Fixture Alpha Market",
      purpose: "first play",
      minutes: 30,
      sizeLengthClass: "light-short",
      players: "1-4"
    }]);
  });
});
const partialPlays = {
  plays: [{
    id: "partial-night",
    date: partialNight.date,
    quantity: 1,
    bggId: partialNight.games[0].bggId,
    name: partialNight.games[0].name,
    codyPlayed: true
  }]
};
const partialView = yearNightView(partialPayload, partialPlays, "2027-01-20", partialPayload, { slotId: partialNight.slotId });
const partialRow = partialView.nights.find(function (night) { return night.date === partialNight.date; });
assert(partialRow && partialRow.games.length >= 2, "partial night lists both planned games");
assert(partialRow.status === "partial", "a partly played past night is partly played, got " + (partialRow && partialRow.status));
const futurePartialPayload = JSON.parse(JSON.stringify(payload));
const futureNight = yearNightView(payload, { plays: [] }, "2027-01-12", payload, {}).nights.find(function (night) {
  return night.date > "2027-01-12" && night.date <= "2027-01-17" && (night.games || []).length >= 1;
});
assert(futureNight, "fixture plan has a future night later in the current week");
futurePartialPayload.plan.weeks.forEach(function (week) {
  (week.slots || []).forEach(function (slot) {
    if (slot.date !== futureNight.date || slot.slot !== futureNight.slotId) return;
    slot.games = (slot.games || []).concat([{
      bggId: 900001,
      name: "Fixture Alpha Market",
      purpose: "first play",
      minutes: 30,
      sizeLengthClass: "light-short",
      players: "1-4"
    }]);
  });
});
const futurePartialView = yearNightView(futurePartialPayload, {
  plays: [{
    id: "early-future",
    date: "2027-01-12",
    quantity: 1,
    bggId: futureNight.games[0].bggId,
    name: futureNight.games[0].name,
    codyPlayed: true
  }]
}, "2027-01-12", futurePartialPayload, { slotId: futureNight.slotId });
const futurePartialRow = futurePartialView.nights.find(function (night) { return night.date === futureNight.date; });
assert(futurePartialRow && futurePartialRow.status === "upcoming", "a future night with an early play stays upcoming, got " + (futurePartialRow && futurePartialRow.status));
assert(futurePartialRow.status !== "partial", "partly played is only for past nights");
const baselineToday = "2027-01-08";
const baselineOriginal = yearNightView(payload, { plays: [] }, baselineToday, payload, {});
const missedBaseline = baselineOriginal.nights.find(function (night) {
  return night.date < baselineToday && night.date >= "2027-01-04" && (night.games || []).length > 0;
});
assert(missedBaseline, "fixture plan has a past night in the current week");
const liveCleared = JSON.parse(JSON.stringify(payload));
liveCleared.plan.weeks.forEach(function (week) {
  (week.slots || []).forEach(function (slot) {
    if (slot.date === missedBaseline.date && slot.slot === missedBaseline.slotId) slot.games = [];
  });
});
const baselineView = yearNightView(liveCleared, { plays: [] }, baselineToday, payload, { slotId: missedBaseline.slotId });
const baselineNight = baselineView.nights.find(function (night) { return night.date === missedBaseline.date; });
assert(baselineNight && baselineNight.games.length > 0, "past current-week nights keep the original-plan games");
assert(baselineNight.status === "missed", "a missed current-week night stays missed after replan clears the live slot, got " + (baselineNight && baselineNight.status));
assert(baselineNight.status !== "free", "a missed night does not become free after replanning");
assert(goalsJs.includes("goals-chip-scroll") && goalsJs.includes("goals-chip-row"), "chip rows use the scroll shell markup");
assert(goalsJs.includes("overflow-x:clip") && !/\.goals-page\{[^}]*overflow-x:hidden/.test(goalsJs), "goals page does not hide overflow in a way that breaks sticky tabs");
assert(goalsJs.includes("data-fade-left") && goalsJs.includes("data-fade-right"), "chip fades update from scroll position");
assert(goalsJs.indexOf("appEl.appendChild(page)") < goalsJs.lastIndexOf("revealSelectedChips(page)"), "selected chips scroll into view after the page is attached");
assert(goalsJs.includes("scroll-snap-type") && goalsJs.includes("overflow-x:auto"), "narrow chip rows scroll sideways");
assert(goalsJs.includes("safeDecode") && goalsJs.includes("decodeURIComponent"), "hash params decode safely");
assert(goalsJs.includes("Show all") && goalsJs.includes("nightCountsOpen"), "game counts can collapse on a phone");
assert(goalsJs.includes("cachedNightView") && goalsJs.includes("nightViews"), "nights year view is cached on the live model");

const earlyTripPlays = { plays: [{ id: "trip-early", date: "2027-01-08", quantity: 1, bggId: 900018, name: "Fixture Ten Eight", codyPlayed: true }] };
const earlyTrip = replanSchedule(payload, earlyTripPlays, { today: "2027-01-12" });
const earlyTripLive = Object.assign({}, payload, { plan: Object.assign({}, payload.plan, { weeks: earlyTrip.weeks }) });
const earlyTripWeek = earlyTripLive.plan.weeks.find(function (week) { return week.week === 3; });
const earlyTripSlot = earlyTripWeek.slots.find(function (slot) { return slot.slot === "mountainTrip"; });
assert(!(earlyTripSlot.games || []).some(function (game) { return game.bggId === 900018; }), "early trip play leaves slot.games");
assert((earlyTripSlot.days || []).some(function (day) { return (day.games || []).some(function (game) { return game.bggId === 900018; }); }), "replan leaves slot.days stale");
const earlyTripPlan = fourWeekPlan(earlyTripLive, earlyTripPlays, "2027-01-12", earlyTrip.offPlanPlays, payload);
const earlyTripTiles = earlyTripPlan.find(function (week) { return week.week === 3; }).tiles;
assert(!earlyTripTiles.some(function (tile) { return tile.kind === "trip-day" && (tile.games || []).some(function (game) { return game.bggId === 900018; }); }), "trip-day rows drop a game replan removed");
const earlyThisWeek = weekTiles(earlyTripLive, earlyTripPlays, earlyTripWeek, "2027-01-12", earlyTrip.offPlanPlays, { original: payload });
assert(!earlyThisWeek.some(function (tile) { return (tile.games || []).some(function (game) { return game.bggId === 900018; }); }), "This week trip tile drops a game replan removed");
const addedTripGames = earlyTripTiles.filter(function (tile) { return tile.kind === "trip-any" || tile.kind === "trip-day"; }).flatMap(function (tile) { return tile.games || []; });
assert(addedTripGames.some(function (game) { return game.bggId !== 900018 && game.bggId !== 900019; }) || (earlyTripSlot.games || []).length === 0, "a game replan adds shows on the trip");
if ((earlyTripSlot.games || []).length) {
  assert(earlyTripTiles.some(function (tile) { return tile.kind === "trip-any" && (tile.games || []).some(function (game) { return game.bggId === earlyTripSlot.games[0].bggId; }); }), "backfilled trip game appears as anytime");
}
const idA = makeLocalPlay({ bggId: 900001, name: "Fixture Alpha Market" }, "2027-01-08");
const idB = makeLocalPlay({ bggId: 900001, name: "Fixture Alpha Market" }, "2027-01-08");
assert(idA.id !== idB.id, "local play ids stay unique in the same millisecond");

assert(mondayOf("2027-01-01") === "2026-12-28", "weeks start Monday, Jan 1 2027 is Friday");
assert(mondayOf("2027-01-04") === "2027-01-04", "Monday stays Monday");
assert(mondayOf("2027-01-10") === "2027-01-04", "Sunday belongs to the Monday week");
assert(trackStatus(3, 3) === "On track" && trackStatus(2, 3) === "Slightly behind" && trackStatus(1, 3) === "Behind", "track status bands");

const paceLive = replanSchedule(payload, fixturePlays, { today: "2027-01-08" });
const pacePayload = Object.assign({}, payload, { plan: Object.assign({}, payload.plan, { weeks: paceLive.weeks }) });
const pace = paceTracker(pacePayload, fixturePlays, {}, "2027-01-08", payload);
assert(pace.week.start === "2027-01-04" && pace.week.end === "2027-01-10", "this week is Monday to Sunday");
assert(pace.month.start === "2027-01-01" && pace.month.end === "2027-01-31", "this month is the calendar month");
assert(pace.week.actual > 0 && pace.month.actual >= pace.week.actual, "actual plays include the week and month");
assert(pace.week.expected <= pace.week.planned, "expected by today cannot exceed planned sessions");
assert(pace.months.length === 12 && pace.weeks.length === 8, "month strip and eight recent weeks");

const offPlanPacePlays = { plays: fixturePlays.plays.concat([{ id: "off-pace", date: "2027-01-08", quantity: 1, bggId: 900001, name: "Fixture Alpha Market", codyPlayed: true }]) };
const offPlanLive = replanSchedule(payload, offPlanPacePlays, { today: "2027-01-08" });
const offPlanPace = paceTracker(Object.assign({}, payload, { plan: Object.assign({}, payload.plan, { weeks: offPlanLive.weeks }) }), offPlanPacePlays, {}, "2027-01-08", payload);
assert(offPlanPace.week.actual === pace.week.actual + 1, "off-plan plays count toward weekly actual");

const earlyPacePlays = { plays: [{ id: "early-pace", date: "2027-01-08", quantity: 1, bggId: 900013, name: "Fixture Ten Three", codyPlayed: true }] };
const earlyPaceLive = replanSchedule(payload, earlyPacePlays, { today: "2027-01-08" });
const earlyPace = paceTracker(Object.assign({}, payload, { plan: Object.assign({}, payload.plan, { weeks: earlyPaceLive.weeks }) }), earlyPacePlays, {}, "2027-01-08", payload);
assert(earlyPace.week.actual >= 1, "an early play counts in the week it happened");

const sundayPlays = { plays: [{ id: "sun", date: "2027-01-10", quantity: 1, bggId: 900012, name: "Fixture Ten Two", codyPlayed: true }] };
const mondayPlays = { plays: [{ id: "mon", date: "2027-01-11", quantity: 1, bggId: 900012, name: "Fixture Ten Two", codyPlayed: true }] };
const sundayPace = paceTracker(payload, sundayPlays, {}, "2027-01-10", payload);
const mondayPace = paceTracker(payload, mondayPlays, {}, "2027-01-11", payload);
assert(sundayPace.week.start === "2027-01-04" && sundayPace.week.actual === 1, "Sunday play stays in the Monday week");
assert(mondayPace.week.start === "2027-01-11" && mondayPace.week.actual === 1, "Monday play starts the next week");
assert(paceTracker(payload, sundayPlays, {}, "2027-01-11", payload).week.actual === 0, "prior Sunday drops out of the new week");

const janEnd = { plays: [{ id: "jan", date: "2027-01-31", quantity: 1, bggId: 900012, name: "Fixture Ten Two", codyPlayed: true }] };
const febStart = { plays: [{ id: "feb", date: "2027-02-01", quantity: 1, bggId: 900012, name: "Fixture Ten Two", codyPlayed: true }] };
assert(paceTracker(payload, janEnd, {}, "2027-01-31", payload).month.actual === 1, "month includes its last day");
assert(paceTracker(payload, febStart, {}, "2027-02-01", payload).month.actual === 1, "next month starts on the first");
assert(paceTracker(payload, janEnd, {}, "2027-02-01", payload).month.actual === 0, "January play leaves the February card");

const febPayload = JSON.parse(JSON.stringify(payload));
febPayload.plan.weeks.push({
  week: 6, start: "2027-02-15", end: "2027-02-21", catchUpBuffer: false,
  slots: [{ slot: "weeknight", label: "Fixture Thursday family", date: "2027-02-19", games: [{ bggId: 900011, name: "Fixture Ten One" }] }]
});
const tenEarly = { plays: [{ id: "ten-early", date: "2027-01-22", quantity: 1, bggId: 900011, name: "Fixture Ten One", codyPlayed: true }] };
const tenRemain = paceTracker(febPayload, tenEarly, {}, "2027-02-19", febPayload);
assert(tenRemain.week.remaining.some(function (game) { return game.bggId === 900011 && game.date === "2027-02-19"; }), "a prior 10x10 play does not hide the weekly remaining session");
assert(tenRemain.month.remaining.some(function (game) { return game.bggId === 900011 && game.date === "2027-02-19"; }), "a prior 10x10 play does not hide the monthly remaining session");

const repeatJan = JSON.parse(JSON.stringify(payload));
repeatJan.plan.weeks.find(function (week) { return week.week === 3; }).slots.push({
  slot: "saturdayMorning", label: "Fixture Saturday morning", date: "2027-01-17",
  games: [{ bggId: 900014, name: "Fixture Ten Four" }]
});
repeatJan.plan.weeks.push({
  week: 5, start: "2027-01-25", end: "2027-01-31", catchUpBuffer: false,
  slots: [{ slot: "weeknight", label: "Fixture Thursday family", date: "2027-01-28", games: [{ bggId: 900014, name: "Fixture Ten Four" }] }]
});
const jan17Play = { plays: [{ id: "jan17", date: "2027-01-17", quantity: 1, bggId: 900014, name: "Fixture Ten Four", codyPlayed: true }] };
const jan28Pace = paceTracker(repeatJan, jan17Play, {}, "2027-01-28", repeatJan);
assert(jan28Pace.week.remaining.some(function (game) { return game.bggId === 900014 && game.date === "2027-01-28"; }), "Jan 17 play leaves the Jan 28 weekly session remaining");
assert(jan28Pace.month.remaining.some(function (game) { return game.bggId === 900014 && game.date === "2027-01-28"; }), "Jan 17 play leaves the Jan 28 monthly session remaining");
jan28Pace.week.remaining.forEach(function (game) {
  assert(jan28Pace.month.remaining.some(function (row) { return row.bggId === game.bggId && row.date === game.date; }), "weekly remaining session also remains in the month: " + game.bggId + " " + game.date);
});

const repeatMid = JSON.parse(JSON.stringify(payload));
repeatMid.plan.weeks.find(function (week) { return week.week === 2; }).slots.find(function (slot) { return slot.date === "2027-01-07"; }).games = [
  { bggId: 900012, name: "Fixture Ten Two" }
];
repeatMid.plan.weeks.find(function (week) { return week.week === 3; }).slots.push({
  slot: "saturdayMorning", label: "Fixture Saturday morning", date: "2027-01-15",
  games: [{ bggId: 900012, name: "Fixture Ten Two" }]
});
const jan7Play = { plays: [{ id: "jan7", date: "2027-01-07", quantity: 1, bggId: 900012, name: "Fixture Ten Two", codyPlayed: true }] };
const jan15Pace = paceTracker(repeatMid, jan7Play, {}, "2027-01-15", repeatMid);
assert(jan15Pace.week.remaining.some(function (game) { return game.bggId === 900012 && game.date === "2027-01-15"; }), "Jan 7 play leaves the Jan 15 weekly session remaining");
assert(jan15Pace.month.remaining.some(function (game) { return game.bggId === 900012 && game.date === "2027-01-15"; }), "Jan 7 play leaves the Jan 15 monthly session remaining");
jan15Pace.week.remaining.forEach(function (game) {
  assert(jan15Pace.month.remaining.some(function (row) { return row.bggId === game.bggId && row.date === game.date; }), "Jan 15 weekly remaining session also remains in the month: " + game.bggId + " " + game.date);
});

function remainingKeys(card) {
  return card.remaining.map(function (game) { return game.bggId + "|" + game.date; }).sort();
}
function assertWeekMonthAgree(pace, label) {
  pace.week.remaining.forEach(function (game) {
    if (game.date < pace.month.start || game.date > pace.month.end) return;
    assert(pace.month.remaining.some(function (row) { return row.bggId === game.bggId && row.date === game.date; }), label + " weekly remaining is also monthly: " + game.bggId + " " + game.date);
  });
  pace.month.remaining.forEach(function (game) {
    if (game.date < pace.week.start || game.date > pace.week.end) return;
    assert(pace.week.remaining.some(function (row) { return row.bggId === game.bggId && row.date === game.date; }), label + " monthly remaining is also weekly: " + game.bggId + " " + game.date);
  });
  const monthStrip = pace.months.find(function (card) { return card.start === pace.month.start; });
  const weekStrip = pace.weeks.find(function (card) { return card.start === pace.week.start; });
  assert(monthStrip && remainingKeys(monthStrip).join(",") === remainingKeys(pace.month).join(","), label + " month strip uses the same remaining assignment");
  assert(weekStrip && remainingKeys(weekStrip).join(",") === remainingKeys(pace.week).join(","), label + " week strip uses the same remaining assignment");
}

const lateJan = JSON.parse(JSON.stringify(repeatJan));
lateJan.plan.weeks.push({
  week: 6, start: "2027-02-01", end: "2027-02-07", catchUpBuffer: false,
  slots: [{ slot: "weeknight", label: "Fixture Thursday family", date: "2027-02-04", games: [{ bggId: 900014, name: "Fixture Ten Four" }] }]
});
const jan26Play = { plays: [{ id: "jan26", date: "2027-01-26", quantity: 1, bggId: 900014, name: "Fixture Ten Four", codyPlayed: true }] };
const lateLive = replanSchedule(lateJan, jan26Play, { today: "2027-01-28" });
const latePayload = Object.assign({}, lateJan, { plan: Object.assign({}, lateJan.plan, { weeks: lateLive.weeks }) });
assert(lateLive.weeks.some(function (week) {
  return (week.slots || []).some(function (slot) {
    return slot.date === "2027-01-28" && (slot.games || []).some(function (game) { return game.bggId === 900014; });
  });
}), "replan keeps the Jan 28 session after a late Jan 26 play");
const latePace = paceTracker(latePayload, jan26Play, {}, "2027-01-28", lateJan);
assert(latePace.week.remaining.some(function (game) { return game.bggId === 900014 && game.date === "2027-01-28"; }), "late Jan 26 play leaves the Jan 28 weekly session remaining");
assert(latePace.month.remaining.some(function (game) { return game.bggId === 900014 && game.date === "2027-01-28"; }), "late Jan 26 play leaves the Jan 28 monthly session remaining");
assertWeekMonthAgree(latePace, "Jan 26 late play");

const earlyMid = JSON.parse(JSON.stringify(repeatMid));
earlyMid.plan.weeks.find(function (week) { return week.week === 4; }).slots.push({
  slot: "saturdayMorning", label: "Fixture Saturday morning", date: "2027-01-23",
  games: [{ bggId: 900012, name: "Fixture Ten Two" }]
});
const jan12Play = { plays: [{ id: "jan12", date: "2027-01-12", quantity: 1, bggId: 900012, name: "Fixture Ten Two", codyPlayed: true }] };
const earlyMidLive = replanSchedule(earlyMid, jan12Play, { today: "2027-01-15" });
const earlyPayload = Object.assign({}, earlyMid, { plan: Object.assign({}, earlyMid.plan, { weeks: earlyMidLive.weeks }) });
assert(earlyMidLive.weeks.some(function (week) {
  return (week.slots || []).some(function (slot) {
    return slot.date === "2027-01-15" && (slot.games || []).some(function (game) { return game.bggId === 900012; });
  });
}), "replan keeps the Jan 15 session after a Jan 12 play");
const earlyAgree = paceTracker(earlyPayload, jan12Play, {}, "2027-01-15", earlyMid);
assert(earlyAgree.week.remaining.some(function (game) { return game.bggId === 900012 && game.date === "2027-01-15"; }), "Jan 12 play leaves the Jan 15 weekly session remaining");
assert(earlyAgree.month.remaining.some(function (game) { return game.bggId === 900012 && game.date === "2027-01-15"; }), "Jan 12 play leaves the Jan 15 monthly session remaining");
assertWeekMonthAgree(earlyAgree, "Jan 12 early play");

function addUtcDays(iso, days) {
  const date = new Date(iso + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
for (let day = "2027-01-01"; day <= "2027-12-31"; day = addUtcDays(day, 1)) {
  const yearPace = paceTracker(payload, fixturePlays, {}, day, payload);
  assertWeekMonthAgree(yearPace, "fixture year " + day);
}

const originalJan = paceTracker(payload, { plays: [] }, {}, "2027-02-02", payload).months[0].planned;
const behindPlays = { plays: [{ id: "behind", date: "2027-01-05", quantity: 1, bggId: 900015, name: "Fixture Ten Five", codyPlayed: true }] };
const behindLive = replanSchedule(payload, behindPlays, { today: "2027-02-02" });
const behindPace = paceTracker(Object.assign({}, payload, { plan: Object.assign({}, payload.plan, { weeks: behindLive.weeks }) }), behindPlays, {}, "2027-02-02", payload);
assert(behindPace.months[0].planned === originalJan, "past month planned count stays on the original plan, got " + behindPace.months[0].planned + " vs " + originalJan);
assert(behindPace.months[0].expected === originalJan, "past month expected uses the original plan");
assert(behindPace.months[0].status === "Behind" || behindPace.months[0].actual < behindPace.months[0].expected, "falling behind stays visible for the month");

resetPaceCache();
paceTracker(payload, fixturePlays, {}, "2027-01-08", payload);
const builds = paceBuildCount();
paceTracker(payload, fixturePlays, {}, "2027-01-08", payload);
assert(paceBuildCount() === builds, "pace tracker reuses the period model until plays, plan, or today change");

const earlyTripNext = replanSchedule(payload, earlyTripPlays, { today: "2027-01-12" });
const earlyTripNextLive = Object.assign({}, payload, { plan: Object.assign({}, payload.plan, { weeks: earlyTripNext.weeks }) });
assert(nextPlannedDate(earlyTripNextLive, { bggId: 900018 }, "2027-01-12", payload) !== "2027-01-14", "early trip play does not keep the stale trip date");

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
assert(sw.includes('var VERSION = "2026.11.21.238";'), "service worker version");
assert(sw.includes('"./goals.js"') && sw.includes('"./goals-core.mjs"') && sw.includes('"./goals-crypto.mjs"') && sw.includes('"./goals-replan.mjs"'), "shell files");
assert(read("goals.js").includes("Played off-plan") && read("goals.js").includes("replanSchedule"), "page shows off-plan chip and replans");
assert(read("goals.js").includes("Plays updated ") && read("goals.js").includes("plays.updated"), "page shows plays updated time");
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
      { bggId: 7, name: "Fixture Four Only", bggIds: [7], status: "owned", preordered: false, minPlayers: 4, maxPlayers: 4, maxMinutes: 40, sizeLengthClass: "light-short", weightClass: "light", lengthClass: "short" },
      { bggId: 8, name: "Fixture Spare", bggIds: [8], status: "owned", preordered: false, minPlayers: 2, maxPlayers: 4, maxMinutes: 40, sizeLengthClass: "light-short", weightClass: "light", lengthClass: "short" },
      { bggId: 9, name: "Fixture Long Family", bggIds: [9], status: "owned", preordered: false, minPlayers: 2, maxPlayers: 4, maxMinutes: 90, sizeLengthClass: "medium-long", weightClass: "medium", lengthClass: "long" }
    ]
  }, {
    main: [{ bggId: 4, name: "Fixture Ten" }],
    reserves: []
  }, {
    slots: {
      wednesdayCouples: { label: "Fixture Wednesday pair", players: "2", window: "usually up to 60 minutes; at most once a month, about 90 minutes" },
      weeknight: { label: "Fixture Thursday family", players: "3", window: "about 1 hour" }
    },
    checkpoints: { monthly: [{ month: "January", asOf: "2027-01-31", plannedGamesPlayedAtLeastOnce: 4, plannedTenByTenPlays: 4 }] },
    weeks: [
      {
        week: 2, start: "2027-01-04", end: "2027-01-10", catchUpBuffer: false,
        slots: [{ slot: "wednesdayCouples", label: "Fixture Wednesday pair", date: "2027-01-06", plannedMinutes: 40, games: [
          { bggId: 5, name: "Fixture Missed", minutes: 40, players: "2-4", sizeLengthClass: "medium-short" }
        ] }]
      },
      {
        week: 3, start: "2027-01-11", end: "2027-01-17", catchUpBuffer: false,
        slots: [
          { slot: "wednesdayCouples", label: "Fixture Wednesday pair", date: "2027-01-13", plannedMinutes: 40, games: [
            { bggId: 1, name: "Fixture Early", minutes: 40, players: "2-4", sizeLengthClass: "light-short" }
          ] },
          { slot: "fridayMora", label: "Fixture Friday flexible", date: "2027-01-15", plannedMinutes: 50, flexible: true, games: [
            { bggId: 3, name: "Fixture Heavy", minutes: 50, players: "2-4", sizeLengthClass: "heavy-long", heavyOrLong: true }
          ] }
        ]
      },
      {
        week: 4, start: "2027-01-18", end: "2027-01-24", catchUpBuffer: true,
        slots: [{ slot: "wednesdayCouples", label: "Fixture Wednesday pair", date: "2027-01-20", plannedMinutes: 0, games: [], open: "catch-up / free choice" }]
      },
      {
        week: 5, start: "2027-01-25", end: "2027-01-31", catchUpBuffer: false,
        slots: [
          { slot: "wednesdayCouples", label: "Fixture Wednesday pair", date: "2027-01-27", plannedMinutes: 30, games: [
            { bggId: 4, name: "Fixture Ten", minutes: 30, players: "2-4", tenByTen: true, sizeLengthClass: "light-short" }
          ] },
          { slot: "wednesdayCouples", label: "Fixture Wednesday pair", date: "2027-01-28", plannedMinutes: 30, games: [
            { bggId: 4, name: "Fixture Ten", minutes: 30, players: "2-4", tenByTen: true, sizeLengthClass: "light-short" }
          ] },
          { slot: "wednesdayCouples", label: "Fixture Wednesday pair", date: "2027-01-29", plannedMinutes: 40, games: [
            { bggId: 2, name: "Fixture Fit", minutes: 40, players: "2-4", sizeLengthClass: "light-short" }
          ] }
        ]
      }
    ]
  }, {});
}

const replanBase = replanPayload();
const zero = replanSchedule(payload, { plays: [] }, { today: "2027-01-01" });
assert(zero.changedSlots === 0, "zero plays means zero changes on a real-shaped fixture");

const earlyPlan = replanPayload();
earlyPlan.plan.weeks[0].slots[0].games = [];
const early = replanSchedule(earlyPlan, { plays: [
  { id: "e1", date: "2027-01-08", quantity: 1, bggId: 1, name: "Fixture Early", codyPlayed: true }
] }, { today: "2027-01-12" });
const earlySlot = early.weeks[1].slots[0];
assert(!(earlySlot.games || []).some(function (game) { return game.bggId === 1; }), "early play retires its future entry");
assert((earlySlot.games || []).some(function (game) { return game.bggId === 5 || game.bggId === 8; }), "backfill picks a game that fits");
assert(!(earlySlot.games || []).some(function (game) { return game.bggId === 2; }), "backfill does not pull a later planned game forward");
assert(!(earlySlot.games || []).some(function (game) { return game.bggId === 3 || game.bggId === 6 || game.bggId === 7 || game.bggId === 9; }), "backfill skips games that do not fit");
assert(early.changedSlots <= 2, "one early play changes at most 2 slots");
assert(early.offPlanPlays.some(function (play) { return play.bggId === 1; }), "off-plan play is marked");
assert(!(early.weeks[2].slots[0].games || []).length, "catch-up stays empty unless a miss rolls in");
const earlyLive = Object.assign({}, earlyPlan, { plan: Object.assign({}, earlyPlan.plan, { weeks: early.weeks }) });
const earlyPlayWeek = earlyLive.plan.weeks[0];
const earlyLaterWeek = earlyLive.plan.weeks[1];
const earlyPlayTiles = weekTiles(earlyLive, { plays: [
  { id: "e1", date: "2027-01-08", quantity: 1, bggId: 1, name: "Fixture Early", codyPlayed: true }
] }, earlyPlayWeek, "2027-01-12", early.offPlanPlays);
const earlyLaterTiles = weekTiles(earlyLive, { plays: [
  { id: "e1", date: "2027-01-08", quantity: 1, bggId: 1, name: "Fixture Early", codyPlayed: true }
] }, earlyLaterWeek, "2027-01-12", early.offPlanPlays);
assert(earlyPlayTiles.some(function (tile) { return tile.offPlan && tile.name === "Fixture Early"; }), "off-plan play becomes a week tile");
assert(!earlyLaterTiles.some(function (tile) { return (tile.games || []).some(function (game) { return game.bggId === 1; }) && !tile.offPlan; }), "early play frees its later slot tile");

const noFitPlan = replanPayload();
noFitPlan.plan.weeks[0].slots[0].games = [];
noFitPlan.collection.games = noFitPlan.collection.games.filter(function (game) { return game.bggId !== 8 && game.bggId !== 9; });
const noFit = replanSchedule(noFitPlan, { plays: [
  { id: "e1", date: "2027-01-08", quantity: 1, bggId: 1, name: "Fixture Early", codyPlayed: true },
  { id: "e5", date: "2027-01-08", quantity: 1, bggId: 5, name: "Fixture Missed", codyPlayed: true }
] }, { today: "2027-01-12" });
assert(noFit.weeks[1].slots[0].open === OPEN_SLOT, "no fit leaves the slot open");

const missed = replanSchedule(replanBase, { plays: [
  { id: "m0", date: "2027-01-08", quantity: 1, bggId: 8, name: "Fixture Spare", codyPlayed: true }
] }, { today: "2027-01-12" });
const catchUpGames = missed.weeks[2].slots[0].games || [];
assert(catchUpGames.some(function (game) { return game.bggId === 5 && game.movedFrom === "2027-01-06"; }), "missed game rolls forward");
const missedLive = Object.assign({}, replanBase, { plan: Object.assign({}, replanBase.plan, { weeks: missed.weeks }) });
const missedTiles = weekTiles(missedLive, { plays: [
  { id: "m0", date: "2027-01-08", quantity: 1, bggId: 8, name: "Fixture Spare", codyPlayed: true }
] }, missedLive.plan.weeks[2], "2027-01-12", missed.offPlanPlays);
assert(missedTiles.some(function (tile) { return tile.movedFrom === "2027-01-06" && (tile.games || []).some(function (game) { return game.bggId === 5; }); }), "missed game tile shows the moved slot");

const latePlan = replanPayload();
latePlan.plan.weeks[0].slots[0].games = [
  { bggId: 5, name: "Fixture Missed", minutes: 40, players: "2-4", sizeLengthClass: "medium-short" }
];
latePlan.plan.weeks[0].slots[0].date = "2027-02-04";
latePlan.plan.weeks[0].start = "2027-02-01";
latePlan.plan.weeks[0].end = "2027-02-07";
const latePlay = replanSchedule(latePlan, { plays: [
  { id: "late", date: "2027-03-02", quantity: 1, bggId: 5, name: "Fixture Missed", codyPlayed: true }
] }, { today: "2027-03-03" });
assert((latePlay.weeks[0].slots[0].games || []).some(function (game) { return game.bggId === 5 && !game.movedFrom; }), "play after the planned date is not rescheduled");
assert(!(latePlay.weeks[2].slots[0].games || []).some(function (game) { return game.bggId === 5; }), "late play is not rolled into catch-up");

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
assert(!(heavyWeek.weeks[1].slots[0].games || []).some(function (game) { return game.bggId === 3; }), "heavy game is not pulled into a week that already has one");

const thursdayPlan = replanPayload();
thursdayPlan.plan.weeks[1].slots[0] = {
  slot: "weeknight",
  label: "Fixture Thursday family",
  date: "2027-01-14",
  plannedMinutes: 45,
  games: [{ bggId: 1, name: "Fixture Early", minutes: 40, players: "2-4", sizeLengthClass: "light-short" }]
};
thursdayPlan.collection.games = thursdayPlan.collection.games.filter(function (game) { return game.bggId !== 8; });
const thursday = replanSchedule(thursdayPlan, { plays: [
  { id: "e1", date: "2027-01-08", quantity: 1, bggId: 1, name: "Fixture Early", codyPlayed: true }
] }, { today: "2027-01-12" });
assert(!(thursday.weeks[1].slots[0].games || []).some(function (game) { return game.bggId === 9; }), "long game never backfills into a Thursday family night");

const preorderPlan = replanPayload();
preorderPlan.plan.weeks[1].slots[0].games = [
  { bggId: 1, name: "Fixture Early", minutes: 40, players: "2-4", sizeLengthClass: "light-short" }
];
preorderPlan.collection.games = preorderPlan.collection.games.filter(function (game) { return game.bggId !== 8 && game.bggId !== 9; });
const preorder = replanSchedule(preorderPlan, { plays: [
  { id: "e1", date: "2027-01-08", quantity: 1, bggId: 1, name: "Fixture Early", codyPlayed: true }
] }, { today: "2027-01-12" });
assert(!(preorder.weeks[1].slots[0].games || []).some(function (game) { return game.bggId === 6; }), "unarrived preorder is not backfilled before its date");

const selfText = fs.readFileSync(fileURLToPath(import.meta.url), "utf8");
assert(!/\bfetch\s*\(/.test(selfText) && !/\bhttps?\.(get|request)\s*\(/.test(selfText), "check stays offline");
assert(!read("tools/goals-encrypt.mjs").includes("console.log(passphrase"), "encrypt tool hides passphrase");
assert(!read("tools/goals-sync-plays.mjs").includes("console.log(token"), "sync tool hides token");
assert(!read("tools/goals-sync-plays.mjs").includes("console.log(passphrase"), "sync tool hides passphrase");
assert(read("tools/goals-sync-plays.mjs").includes("--force"), "sync tool has --force");
assert(read("tools/goals-sync-plays.mjs").includes("digest"), "sync tool writes digest");
assert(read("goals-crypto.mjs").includes("digest"), "browser reader mentions digest ignore");

const digestA = playsDigest([
  { id: "2", date: "2027-01-06", quantity: 1 },
  { id: "1", date: "2027-01-05", quantity: 2 }
]);
const digestB = playsDigest([
  { id: "1", date: "2027-01-05", quantity: 2 },
  { id: "2", date: "2027-01-06", quantity: 1 }
]);
assert(digestA === digestB && /^[a-f0-9]{64}$/.test(digestA), "digest is order-independent sha256");
assert(playsDigest([{ id: "1", date: "2027-01-05", quantity: 3 }]) !== digestA, "digest changes with quantity");

const playsOut = path.join(tmp, "goals-2027-plays.enc.json");
const firstWrite = await writeEncryptedPlays({
  outFile: playsOut,
  plays: fixturePlays.plays,
  passphrase: TEST_PASSPHRASE,
  salt: fixturePlanEnv.salt
});
assert(firstWrite.wrote === true, "first plays write");
const firstBytes = fs.readFileSync(playsOut);
assert(readPlaysDigest(playsOut) === playsDigest(fixturePlays.plays), "written digest matches plays");
const writtenEnv = JSON.parse(firstBytes.toString("utf8"));
assert(writtenEnv.digest === firstWrite.digest, "outer digest field");
const writtenParsed = parseEnvelope(writtenEnv);
assert(!writtenParsed.digest, "tool reader ignores written digest");
const skipWrite = await writeEncryptedPlays({
  outFile: playsOut,
  plays: fixturePlays.plays,
  passphrase: TEST_PASSPHRASE,
  salt: fixturePlanEnv.salt
});
assert(skipWrite.wrote === false, "unchanged digest skips rewrite");
assert(fs.readFileSync(playsOut).equals(firstBytes), "skipped write leaves file unchanged");
const forcedWrite = await writeEncryptedPlays({
  outFile: playsOut,
  plays: fixturePlays.plays,
  passphrase: TEST_PASSPHRASE,
  salt: fixturePlanEnv.salt,
  force: true
});
assert(forcedWrite.wrote === true, "--force rewrites");
assert(!fs.readFileSync(playsOut).equals(firstBytes), "force write uses a new iv");

const workflow = read(".github/workflows/goals-plays-sync.yml");
assert(workflow.includes('cron: "0 10 * * *"') && workflow.includes('cron: "0 14 * * *"') && workflow.includes('cron: "0 22 * * *"') && workflow.includes('cron: "0 3 * * *"'), "sync schedule");
assert(workflow.includes("workflow_dispatch"), "sync workflow_dispatch");
assert(workflow.includes("ubuntu-latest") && workflow.includes('node-version: "20"'), "sync runner");
assert(workflow.includes("ref: main"), "sync checks out main");
assert(workflow.includes("node tools/goals-sync-plays.mjs --out data/goals-2027-plays.enc.json"), "sync command");
const bggSecret = ["BGG", "API", "TOKEN"].join("_");
assert(workflow.includes("secrets." + bggSecret) && workflow.includes("secrets.GOALS_PASSPHRASE"), "sync secrets");
assert(workflow.includes("contents: write"), "sync contents write");
assert(workflow.includes("pages: write"), "sync pages write");
assert(!/permissions:[\s\S]*?(actions:|id-token:|deployments:|packages:)/.test(workflow), "sync permissions stay narrow");
assert(workflow.includes("goals: sync 2027 plays"), "sync commit message");
assert(workflow.includes("github-actions[bot]"), "sync commit author");
assert(workflow.includes("::notice::") && workflow.includes("exit 0"), "missing secrets skip quietly");
assert(workflow.includes("gh api -X POST repos/${{ github.repository }}/pages/builds"), "sync requests pages build");
assert(workflow.includes("GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}"), "pages build uses GITHUB_TOKEN");
assert(workflow.includes("steps.commit.outputs.committed == 'true'"), "pages build only after a commit");
assert(workflow.includes("::warning::"), "pages build failure is a warning");
assert(!/echo\s+["']?\$\{\{\s*secrets\./.test(workflow) && !workflow.includes("set -x"), "workflow does not print secrets");
assert(!workflow.includes("VERSION"), "sync commits do not bump VERSION");

const fixturePlanBytes = fs.readFileSync(path.join(root, "tests/fixtures/goals-2027/fixture-plan.enc.json"));
const fixturePlaysBytes = fs.readFileSync(path.join(root, "tests/fixtures/goals-2027/fixture-plays.enc.json"));
const goalsServer = http.createServer((req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  const rel = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
  if (rel === "/data/goals-2027.enc.json") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(fixturePlanBytes);
    return;
  }
  if (rel === "/data/goals-2027-plays.enc.json") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(fixturePlaysBytes);
    return;
  }
  const file = path.join(root, rel);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404);
    res.end("missing");
    return;
  }
  const type = file.endsWith(".js") || file.endsWith(".mjs")
    ? "text/javascript; charset=utf-8"
    : file.endsWith(".json")
      ? "application/json"
      : file.endsWith(".css")
        ? "text/css; charset=utf-8"
        : "text/html; charset=utf-8";
  res.writeHead(200, { "content-type": type });
  fs.createReadStream(file).pipe(res);
});
await new Promise((resolve) => goalsServer.listen(0, "127.0.0.1", resolve));
const goalsOrigin = "http://127.0.0.1:" + goalsServer.address().port;
const { chromium } = await import("playwright");
const goalsBrowser = await chromium.launch();
const goalsPage = await goalsBrowser.newPage({ viewport: { width: 390, height: 844 } });
await goalsPage.goto(goalsOrigin + "/index.html#/goals", { waitUntil: "domcontentloaded" });
await goalsPage.locator("#goals-passphrase").waitFor({ state: "visible", timeout: 15000 });
await goalsPage.evaluate(async () => {
  const replan = await import("./goals-replan.mjs");
  window.__replanCalls = 0;
  window.BGQGoals.setReplanSchedule(function () {
    window.__replanCalls += 1;
    return replan.replanSchedule.apply(null, arguments);
  });
});
await goalsPage.locator("#goals-passphrase").fill(TEST_PASSPHRASE);
await goalsPage.getByRole("button", { name: "Open on this device" }).click();
await goalsPage.getByRole("heading", { name: "2027 Goals" }).waitFor({ state: "visible", timeout: 30000 });
const afterUnlock = await goalsPage.evaluate(() => window.__replanCalls);
assert(afterUnlock === 1, "unlock runs replan once, got " + afterUnlock);
for (const tab of ["4 weeks", "Nights", "10x10", "Year", "Shelf", "Week"]) {
  await goalsPage.getByRole("tab", { name: tab, exact: true }).click();
}
const afterTabs = await goalsPage.evaluate(() => window.__replanCalls);
assert(afterTabs === 1, "tab switches reuse the cached replan, got " + afterTabs);
await goalsPage.getByRole("tab", { name: "Nights", exact: true }).click();
await goalsPage.locator("#goals-panel .goals-chip-row button").first().waitFor({ state: "visible", timeout: 5000 });
const nightChips = goalsPage.locator("#goals-panel .goals-chip-row").first().locator("button");
const nightChipCount = await nightChips.count();
assert(nightChipCount >= 2, "nights tab shows slot chips from plan data");
await nightChips.nth(1).click();
await nightChips.nth(0).click();
const afterNightChips = await goalsPage.evaluate(() => window.__replanCalls);
assert(afterNightChips === 1, "switching night chips reuses the cached replan, got " + afterNightChips);
await goalsPage.setViewportSize({ width: 320, height: 720 });
await goalsPage.getByRole("tab", { name: "Nights", exact: true }).click();
async function selectedChipBox(page) {
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  return page.evaluate(() => {
    const row = document.querySelector("#goals-panel .goals-chip-row");
    const selected = row && row.querySelector("button[aria-pressed=true]");
    const shell = row && row.parentNode;
    if (!row || !selected) return null;
    const rowBox = row.getBoundingClientRect();
    const selBox = selected.getBoundingClientRect();
    const fade = 18;
    const leftInset = shell.getAttribute("data-fade-left") === "true" ? fade : 0;
    const rightInset = shell.getAttribute("data-fade-right") === "true" ? fade : 0;
    return {
      scrollLeft: row.scrollLeft,
      overflow: row.scrollWidth > row.clientWidth + 1,
      fullyVisible: selBox.left >= rowBox.left - 1 && selBox.right <= rowBox.right + 1,
      clearOfFade: selBox.left >= rowBox.left + leftInset - 1 && selBox.right <= rowBox.right - rightInset + 1,
      fadeLeft: shell.getAttribute("data-fade-left"),
      fadeRight: shell.getAttribute("data-fade-right")
    };
  });
}
const narrowChips = goalsPage.locator("#goals-panel .goals-chip-row").first().locator("button");
const middleIndex = Math.max(1, Math.floor((await narrowChips.count()) / 2));
await narrowChips.nth(middleIndex).click();
const middleScroll = await selectedChipBox(goalsPage);
assert(middleScroll && middleScroll.fullyVisible && middleScroll.clearOfFade, "selected middle chip is fully visible in its row");
await narrowChips.last().click();
const chipScroll = await selectedChipBox(goalsPage);
assert(chipScroll && chipScroll.fullyVisible && chipScroll.clearOfFade, "selected last chip is fully visible in its row");
assert(!chipScroll.overflow || chipScroll.scrollLeft > 0, "selecting a later chip scrolls the row, got " + (chipScroll && chipScroll.scrollLeft));
assert(chipScroll.fadeLeft === "true" || chipScroll.scrollLeft <= 1, "left fade appears after the row scrolls");
await goalsPage.setViewportSize({ width: 390, height: 844 });
await goalsPage.getByRole("tab", { name: "Nights", exact: true }).click();
const mid390 = goalsPage.locator("#goals-panel .goals-chip-row").first().locator("button");
await mid390.nth(middleIndex).click();
const middle390 = await selectedChipBox(goalsPage);
assert(middle390 && middle390.fullyVisible && middle390.clearOfFade, "selected middle chip stays fully visible at 390px");
await mid390.last().click();
const last390 = await selectedChipBox(goalsPage);
assert(last390 && last390.fullyVisible && last390.clearOfFade, "selected last chip stays fully visible at 390px");
await goalsPage.setViewportSize({ width: 320, height: 720 });
await goalsPage.getByRole("tab", { name: "Nights", exact: true }).click();
const startFade = await goalsPage.evaluate(() => {
  const row = document.querySelector("#goals-panel .goals-chip-row");
  row.scrollLeft = 0;
  row.dispatchEvent(new Event("scroll"));
  const shell = row.parentNode;
  return {
    fadeLeft: shell.getAttribute("data-fade-left"),
    fadeRight: shell.getAttribute("data-fade-right"),
    overflow: row.scrollWidth > row.clientWidth + 1
  };
});
assert(startFade.fadeLeft === "false", "no left fade at scrollLeft 0");
assert(!startFade.overflow || startFade.fadeRight === "true", "right fade shows when more chips remain");
const endFade = await goalsPage.evaluate(() => {
  const row = document.querySelector("#goals-panel .goals-chip-row");
  row.scrollLeft = row.scrollWidth;
  row.dispatchEvent(new Event("scroll"));
  const shell = row.parentNode;
  return {
    fadeLeft: shell.getAttribute("data-fade-left"),
    fadeRight: shell.getAttribute("data-fade-right"),
    overflow: row.scrollWidth > row.clientWidth + 1
  };
});
assert(!endFade.overflow || endFade.fadeRight === "false", "no right fade at the end of the row");
assert(!endFade.overflow || endFade.fadeLeft === "true", "left fade shows after scrolling to the end");
const nightChipBox = await narrowChips.first().boundingBox();
assert(nightChipBox && nightChipBox.height >= 44, "night chips keep 44px tap targets at 320px");
const nightsOverflow = await goalsPage.evaluate(() => document.documentElement.scrollWidth <= 320 + 1);
assert(nightsOverflow, "nights tab fits a 320px viewport");
await goalsPage.setViewportSize({ width: 390, height: 844 });
await goalsPage.getByRole("tab", { name: "4 weeks", exact: true }).click();
const withChips = goalsPage.locator("#goals-panel .goals-chip-row button");
if (await withChips.count()) {
  await withChips.nth(0).click();
  if (await withChips.count() > 1) await withChips.nth(1).click();
}
const afterWithFilter = await goalsPage.evaluate(() => window.__replanCalls);
assert(afterWithFilter === 1, "company filter reuses the cached replan, got " + afterWithFilter);
const weekTile = goalsPage.locator("#goals-panel .goals-tile").first();
await weekTile.waitFor({ state: "visible", timeout: 5000 });
await weekTile.click();
const sheet = goalsPage.locator(".goals-sheet");
await sheet.waitFor({ state: "visible", timeout: 5000 });
const logBtn = sheet.getByRole("button", { name: /Log a device-only play/ });
await logBtn.click();
await goalsPage.getByRole("button", { name: "Undo" }).waitFor({ state: "visible", timeout: 5000 });
const afterLog = await goalsPage.evaluate(() => window.__replanCalls);
assert(afterLog === 2, "logging a play reruns replan once, got " + afterLog);
await goalsPage.locator(".goals-sheet").getByRole("button", { name: "Close" }).click();
await goalsPage.locator(".goals-sheet").waitFor({ state: "hidden", timeout: 5000 });
await goalsPage.getByRole("tab", { name: "4 weeks", exact: true }).click();
const afterLogTab = await goalsPage.evaluate(() => window.__replanCalls);
assert(afterLogTab === 2, "tab switch after a log still reuses the cached replan, got " + afterLogTab);
await goalsPage.getByRole("button", { name: "Undo" }).click();
await goalsPage.getByRole("button", { name: "Undo" }).waitFor({ state: "hidden", timeout: 5000 });
const afterUndo = await goalsPage.evaluate(() => window.__replanCalls);
assert(afterUndo === 3, "undo reruns replan once, got " + afterUndo);
await goalsPage.setViewportSize({ width: 320, height: 720 });
await goalsPage.getByRole("tab", { name: "Nights", exact: true }).click();
const reloadChips = goalsPage.locator("#goals-panel .goals-chip-row").first().locator("button");
await reloadChips.last().click();
await goalsPage.reload({ waitUntil: "domcontentloaded" });
await goalsPage.getByRole("heading", { name: "2027 Goals" }).waitFor({ state: "visible", timeout: 30000 });
await goalsPage.getByRole("tab", { name: "Nights", exact: true }).click();
const reloadScroll = await selectedChipBox(goalsPage);
assert(reloadScroll && reloadScroll.fullyVisible && reloadScroll.clearOfFade, "selected chip stays fully visible after reload");
await goalsPage.goto(goalsOrigin + "/index.html#/goals?tab=%E0%A4%A", { waitUntil: "domcontentloaded" });
await goalsPage.getByRole("heading", { name: "2027 Goals" }).waitFor({ state: "visible", timeout: 15000 });
const badHashText = await goalsPage.locator("body").innerText();
assert(!badHashText.includes("That passphrase did not open the plan."), "malformed hash does not look like a wrong passphrase");
assert(badHashText.includes("2027 Goals"), "malformed hash still unlocks the goals page");
const pairContext = await goalsBrowser.newContext();
const pairPage = await pairContext.newPage();
await pairPage.goto(goalsOrigin + "/index.html#/goals?tab=%E0%A4%A", { waitUntil: "domcontentloaded" });
await pairPage.locator("#goals-passphrase").waitFor({ state: "visible", timeout: 15000 });
await pairPage.locator("#goals-passphrase").fill(TEST_PASSPHRASE);
await pairPage.getByRole("button", { name: "Open on this device" }).click();
await pairPage.getByRole("heading", { name: "2027 Goals" }).waitFor({ state: "visible", timeout: 30000 });
const pairHashText = await pairPage.locator("body").innerText();
assert(!pairHashText.includes("That passphrase did not open the plan."), "pairing with a malformed hash still opens the plan");
await pairContext.close();
await goalsBrowser.close();
goalsServer.close();

if (failures.length) {
  console.error(failures.length + " failed\n" + failures.join("\n"));
  process.exit(1);
}
console.log("goals 2027 ok");
