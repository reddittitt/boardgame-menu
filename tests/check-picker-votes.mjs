/* Per-device picker votes. Run: node tests/check-picker-votes.mjs */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const night = fs.readFileSync(path.join(root, "game-night.js"), "utf8");
const failures = [];

function assert(cond, message) {
  if (!cond) failures.push(message);
}

const start = html.indexOf("/* picker-votes:start */");
const end = html.indexOf("/* picker-votes:end */");
assert(start > 0 && end > start, "vote helpers are marked in index.html");
const source = html.slice(start, end);
const api = new Function(source + "\nreturn { cleanVoterName, parsePickerVote, picksWrittenForVisitor, addOrReplaceVote, removeVoter, clearVotes, tallyVotes, readVoteStore, writeVoteStore, readVoterNames, rememberVoterName, PICK_VOTES_KEY, PICK_VOTER_NAMES_KEY, PICK_VOTES_MAX };")();

const nightAt = night.indexOf("function cleanName(raw) {");
assert(nightAt > 0, "game night cleanName");
const nightBody = night.slice(nightAt + "function cleanName(raw) {".length, night.indexOf("\n    }", nightAt));
const nightClean = new Function("raw", nightBody);

const samples = ["", "   ", " Sam ", "Sam  Jo", "A".repeat(24), "A".repeat(25), "  " + "B".repeat(30) + "  ", "Ann\nMarie", "Sam\tJo", null, undefined];
samples.forEach(function (sample) {
  assert(api.cleanVoterName(sample) === nightClean(sample), "cleanVoterName diverges for " + JSON.stringify(sample));
});
assert(api.cleanVoterName("  Sam   Jo  ") === "Sam Jo", "inner spaces");
assert(api.cleanVoterName("   ") === "", "blank name");
assert(api.cleanVoterName("abcdefghijklmnopqrstuvwx") === "abcdefghijklmnopqrstuvwx", "24 chars stay");
assert(api.cleanVoterName("abcdefghijklmnopqrstuvwxy") === "abcdefghijklmnopqrstuvwx", "25 chars cap");

const known = function (slug) {
  return slug === "azul" || slug === "jaipur" || slug === "codenames" || slug === "catan" || /^g\d+$/.test(slug);
};

const parsed = api.parsePickerVote(new URLSearchParams("voter=Sam&picks=azul,jaipur"), known);
assert(parsed && parsed.name === "Sam", "parse name");
assert(parsed && parsed.picks.join(",") === "azul,jaipur", "parse picks");
const mixed = api.parsePickerVote(new URLSearchParams("voter=Sam&picks=azul,nope,jaipur,azul"), known);
assert(mixed && mixed.picks.join(",") === "azul,jaipur", "unknown slugs drop");
assert(api.parsePickerVote(new URLSearchParams("voter=%20%20&picks=azul"), known) === null, "blank voter");
assert(api.parsePickerVote(new URLSearchParams("voter=Sam&picks=nope"), known) === null, "no valid picks");
assert(api.parsePickerVote(new URLSearchParams("who=cody&picks=azul,jaipur"), known) === null, "shortlist is not a vote");
const spaced = api.parsePickerVote({ voter: "  Sam   Jo  ", picks: "azul" }, known);
assert(spaced && spaced.name === "Sam Jo", "query name collapses");
const longName = "N".repeat(30);
const capped = api.parsePickerVote({ voter: longName, picks: "azul, jaipur " }, known);
assert(capped && capped.name.length === 24 && capped.name === "N".repeat(24), "parsed name cap");
const many = [];
for (let i = 0; i < 105; i += 1) many.push("g" + i);
const cappedPicks = api.parsePickerVote({ voter: "Sam", picks: many.join(",") }, known);
assert(cappedPicks && cappedPicks.picks.length === 100, "pick cap " + (cappedPicks && cappedPicks.picks.length));

const visitor = api.picksWrittenForVisitor(new URLSearchParams("voter=Sam&picks=azul,jaipur"), ["catan"], known);
assert(visitor.length === 1 && visitor[0] === "catan", "vote picks stay out of visitor hearts");
assert(visitor.indexOf("azul") === -1 && visitor.indexOf("jaipur") === -1, "incoming slugs are not stored");
const emptyVisitor = api.picksWrittenForVisitor(new URLSearchParams("voter=Sam&picks=azul,jaipur"), [], known);
assert(emptyVisitor.length === 0, "empty visitor list stays empty");

let votes = [];
let added = api.addOrReplaceVote(votes, { name: "Sam", picks: ["azul", "jaipur"] }, known);
assert(added.ok, "add Sam");
votes = added.votes;
added = api.addOrReplaceVote(votes, { name: "Jo", picks: ["azul", "codenames"] }, known);
assert(added.ok, "add Jo");
votes = added.votes;
const namesOf = { azul: "Azul", jaipur: "Jaipur", codenames: "Codenames" };
const tally = api.tallyVotes(votes, function (slug) { return namesOf[slug] || slug; });
assert(tally.map(function (row) { return row.slug; }).join(",") === "azul,codenames,jaipur", "tally order " + tally.map(function (row) { return row.slug; }).join(","));
assert(tally[0].count === 2 && tally[0].names.join(",") === "Sam,Jo", "Azul votes");
assert(tally[1].count === 1 && tally[1].names.join(",") === "Jo", "Codenames vote");
assert(tally[2].count === 1 && tally[2].names.join(",") === "Sam", "Jaipur vote");

added = api.addOrReplaceVote(votes, { name: "sam", picks: ["jaipur"] }, known);
assert(added.ok && added.votes.length === 2, "sam replaces Sam");
const sam = added.votes.filter(function (vote) { return vote.name.toLowerCase() === "sam"; });
assert(sam.length === 1 && sam[0].name === "sam" && sam[0].picks.join(",") === "jaipur", "latest spelling and picks");
const replaced = api.tallyVotes(added.votes, function (slug) { return namesOf[slug] || slug; });
assert(replaced.find(function (row) { return row.slug === "azul"; }).names.join(",") === "Jo", "old Sam picks are gone");
assert(replaced.find(function (row) { return row.slug === "jaipur"; }).names.join(",") === "sam", "new picks only");

const withoutSam = api.removeVoter(added.votes, "SAM", known);
assert(withoutSam.length === 1 && withoutSam[0].name === "Jo", "remove Sam");
assert(api.tallyVotes(withoutSam).every(function (row) { return row.slug !== "jaipur"; }), "Sam's game drops");
assert(api.clearVotes().length === 0, "clear all");

function memoryStorage() {
  const data = {};
  return {
    getItem: function (key) { return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null; },
    setItem: function (key, value) { data[key] = String(value); }
  };
}
const mem = memoryStorage();
api.writeVoteStore(mem, api.addOrReplaceVote([], { name: "Sam", picks: ["azul", "jaipur"] }, known).votes);
const round = api.addOrReplaceVote(api.readVoteStore(mem, known), { name: "sam", picks: ["codenames"] }, known);
api.writeVoteStore(mem, round.votes);
const saved = api.readVoteStore(mem, known);
assert(saved.length === 1 && saved[0].name === "sam" && saved[0].picks.join(",") === "codenames", "store round trip");
api.writeVoteStore(mem, api.clearVotes());
assert(api.readVoteStore(mem, known).length === 0, "store clears");
assert(mem.getItem(api.PICK_VOTES_KEY) === "[]", "votes key");
assert(mem.getItem("bgq_night_names") == null, "votes do not use game night storage");
assert(mem.getItem("bgq_picker_picks") == null, "votes do not use picker hearts");

api.rememberVoterName(mem, "Sam");
api.rememberVoterName(mem, "sam");
api.rememberVoterName(mem, "Jo");
assert(api.readVoterNames(mem).join(",") === "Jo,sam", "recent names " + api.readVoterNames(mem).join(","));
assert(mem.getItem(api.PICK_VOTER_NAMES_KEY), "voter names key");
assert(mem.getItem("bgq_night_names") == null, "names do not use bgq_night_names");
for (let i = 0; i < 20; i += 1) api.rememberVoterName(mem, "P" + i);
const recent = api.readVoterNames(mem);
assert(recent.length === 12 && recent[0] === "P19", "name cap");

let cappedVotes = [];
for (let i = 0; i < 40; i += 1) {
  const next = api.addOrReplaceVote(cappedVotes, { name: "N" + i, picks: ["azul"] }, known);
  assert(next.ok, "voter " + i);
  cappedVotes = next.votes;
}
const blocked = api.addOrReplaceVote(cappedVotes, { name: "Extra", picks: ["jaipur"] }, known);
assert(!blocked.ok && blocked.reason === "cap" && blocked.votes.length === 40, "voter cap");
const swapped = api.addOrReplaceVote(blocked.votes, { name: "n0", picks: ["jaipur"] }, known);
assert(swapped.ok && swapped.votes.length === 40 && swapped.votes[0].name === "n0" && swapped.votes[0].picks[0] === "jaipur", "replace at cap");

assert(!html.includes("Send my picks"), "send-back button is gone");
assert(!html.includes("Add to results"), "add-to-results is gone");
assert(!html.includes('id="pick-send"'), "pick-send is gone");
assert(!html.includes("send the list back"), "lead no longer asks for a send-back");
assert(html.includes("Save my hearts"), "live save is the picker action");
assert(html.includes("pickerFetch"), "picker injects fetch");
const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;");
const respondAt = sw.indexOf("respondWith", guardAt);
assert(guardAt > 0 && respondAt > guardAt, "origin guard stays before respondWith");
const pickerVote = JSON.parse(fs.readFileSync(path.join(root, "data/picker-vote.json"), "utf8"));
const days = JSON.parse(fs.readFileSync(path.join(root, "data/game-days.json"), "utf8"));
assert(pickerVote.eventId === "2027-01-18", "vacation event " + pickerVote.eventId);
assert(pickerVote.picksMax === 100, "vacation cap " + pickerVote.picksMax);
assert(/^\d{4}-\d{2}-\d{2}$/.test(pickerVote.eventId), "event id is a date");
assert(!days.dates.some(function (row) { return row.id === pickerVote.eventId || row.date === pickerVote.eventId; }), "vacation date is not a game day");
assert(!JSON.stringify(pickerVote).includes("script.google.com"), "picker config does not copy the endpoint");

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("ok picker votes");
