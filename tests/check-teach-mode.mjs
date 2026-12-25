/* Teach mode index math, and the catalog invariant that the stepper and
   the checklist count the same steps. Run: node tests/check-teach-mode.mjs */
import crypto from "crypto";
import fs from "fs";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { chromium } from "@playwright/test";
import {
  clampIndex,
  stepBy,
  resumeKey,
  selectionToken,
  mapStepIndex,
  resumeIndex,
  resumeRecord
} from "../teach-mode-core.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];
function assert(cond, message) {
  if (!cond) failures.push(message);
}

assert(clampIndex(-1, 5) === 0, "clamp below");
assert(clampIndex(0, 5) === 0, "clamp zero");
assert(clampIndex(4, 5) === 4, "clamp last");
assert(clampIndex(5, 5) === 4, "clamp past end");
assert(clampIndex(1.9, 5) === 1, "clamp truncates");
assert(clampIndex(NaN, 5) === 0, "clamp NaN");
assert(clampIndex(2, 0) === 0, "clamp empty");
assert(stepBy(0, -1, 5) === 0, "back clamps");
assert(stepBy(4, 1, 5) === 4, "next clamps");
assert(stepBy(2, 1, 5) === 3, "next");
assert(stepBy(2, -1, 5) === 1, "back");
assert(resumeKey("7-wonders") === "bgq_teach_step:7-wonders", "resume key");
assert(resumeKey("") === "bgq_teach_step:", "empty slug key");
assert(mapStepIndex(3, 8) === 3, "map keeps index");
assert(mapStepIndex(8, 4) === 0, "map out of range is step 1");
assert(mapStepIndex(-1, 4) === 0, "map negative is step 1");
assert(mapStepIndex(0, 0) === 0, "map empty");

const four = { count: "4", exps: ["Cities"], chars: [], setup: "" };
const token = selectionToken(four);
assert(selectionToken({ count: "4", exps: ["Cities"], chars: [], setup: "" }) === token, "token stable");
assert(selectionToken({ count: "4", exps: ["Armada", "Cities"] }) === selectionToken({ count: "4", exps: ["Cities", "Armada"] }), "token ignores order");
assert(selectionToken({ count: "3", exps: ["Cities"] }) !== token, "count changes the token");
assert(selectionToken({ count: "4", exps: ["Cities"], setup: "long" }) !== token, "setup changes the token");
assert(!/cod(y|e)|zeek|tim|john|ryan|andrew/i.test(token), "token names nobody");
assert(resumeIndex(null, four, 5) === 0, "missing resume");
assert(resumeIndex({ token: token, index: 3 }, four, 5) === 3, "resume match");
assert(resumeIndex({ token: token, index: 9 }, four, 5) === 4, "resume clamps");
assert(resumeIndex({ token: "other", index: 3 }, four, 5) === 0, "resume other selection");
assert(resumeRecord(four, 2).token === token && resumeRecord(four, 2).index === 2, "resume record");

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}
const html = read("index.html");
const sw = read("sw.js");
const open = html.indexOf(">", html.indexOf('<script id="games-json"')) + 1;
const games = JSON.parse(html.slice(open, html.indexOf("</script>", open)));

function scriptRows(game) {
  const rows = [];
  if (game && game.teachingScript) rows.push(["base", game.teachingScript]);
  for (const exp of (game && game.expansions) || []) {
    if (exp && exp.teachingScript) rows.push(["expansion", exp.name || "", exp.teachingScript]);
  }
  for (const ch of (game && game.characters) || []) {
    if (ch && ch.teachingScript) rows.push(["character", ch.name || "", ch.teachingScript]);
  }
  return rows;
}
const packed = [];
let baseScripts = 0;
for (const slug of Object.keys(games.enrich).sort()) {
  const rows = scriptRows(games.enrich[slug]);
  if (!rows.length) continue;
  if (rows.some(function (row) { return row[0] === "base"; })) baseScripts += 1;
  packed.push([slug, rows]);
}
const SCRIPT_HASH = "2bc5b6fb5975377f0c66a01c873174e587c89a4f176b3a33bea29c1dcbfbe5f2";
const hash = crypto.createHash("sha256").update(JSON.stringify(packed)).digest("hex");
assert(baseScripts === 582, "base teaching scripts " + baseScripts);
assert(hash === SCRIPT_HASH, "teachingScript hash changed " + hash);

assert(sw.includes('var VERSION = "2026.11.21.186";'), "service worker version");
assert(sw.includes('"./teach-mode-core.mjs"'), "teach mode module is in the shell");
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
assert(fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt, "origin guard precedes respondWith");
assert(html.includes('unlock.owner === "reddittitt" && unlock.repo === "bgquick-storage"'), "bagRemoteAllowed unchanged");
assert(html.includes("function renderTeachBody"), "checklist renderer remains");
assert(html.includes("function teachStepNodes"), "step nodes remain");
assert(html.includes("teachAuditTally"), "audit uses one tally");
assert(html.includes('params.set("mode", "steps")'), "steps mode is a query param");
assert(html.includes(">Step by step<"), "step by step control");
assert(html.includes(">Show all steps<"), "show all control");
assert(html.includes("Keep screen on"), "wake lock label");
assert(html.includes("navigator.wakeLock"), "wake lock is feature-detected");
assert(html.includes('new URL("teach-mode-core.mjs", document.baseURI)'), "module loads from the site root");
assert(!html.includes("View on publisher site"), "no publisher link");
assert(!/affiliate/i.test(read("teach-mode-core.mjs")), "no affiliate in the module");

const port = 4174;
const server = http.createServer(function (req, res) {
  const url = new URL(req.url, "http://127.0.0.1");
  let rel = decodeURIComponent(url.pathname);
  if (rel === "/") rel = "/index.html";
  const file = path.join(root, rel);
  if (!file.startsWith(root)) {
    res.writeHead(403);
    res.end();
    return;
  }
  fs.readFile(file, function (err, buf) {
    if (err) {
      res.writeHead(404);
      res.end();
      return;
    }
    const type = file.endsWith(".mjs") || file.endsWith(".js") ? "text/javascript"
      : file.endsWith(".html") ? "text/html"
      : file.endsWith(".css") ? "text/css"
      : file.endsWith(".json") ? "application/json"
      : "application/octet-stream";
    res.writeHead(200, { "content-type": type });
    res.end(buf);
  });
});
await new Promise(function (resolve) { server.listen(port, "127.0.0.1", resolve); });
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ serviceWorkers: "block" });
  const page = await context.newPage();
  const outside = [];
  page.on("request", function (req) {
    const host = new URL(req.url()).hostname;
    if (host !== "127.0.0.1") outside.push(host);
  });
  await page.goto("http://127.0.0.1:" + port + "/#/game/7-wonders-duel/teach", { waitUntil: "load", timeout: 60000 });
  await page.waitForFunction(function () { return typeof window.BGQuickTeachAudit === "function"; });
  const rows = await page.evaluate(function () { return window.BGQuickTeachAudit(); });
  assert(Array.isArray(rows), "audit rows");
  const withBase = rows.filter(function (row) { return row.hasBase; });
  assert(withBase.length === 582, "audit base games " + withBase.length);
  let compared = 0;
  rows.forEach(function (row) {
    function pair(label, value) {
      compared += 1;
      if (!value || value.checklist !== value.teach) {
        failures.push(row.slug + " " + label + " " + JSON.stringify(value));
      } else if (!(value.checklist >= 0)) {
        failures.push(row.slug + " " + label + " not a count");
      }
    }
    pair("default", row.defaultSteps);
    Object.keys(row.counts || {}).forEach(function (key) { pair("count " + key, row.counts[key]); });
    Object.keys(row.expansions || {}).forEach(function (key) { pair("exp " + key, row.expansions[key]); });
    Object.keys(row.characters || {}).forEach(function (key) { pair("char " + key, row.characters[key]); });
  });
  assert(compared > 187, "compared selections " + compared);
  const duel = rows.find(function (row) { return row.slug === "7-wonders-duel"; });
  const wonders = rows.find(function (row) { return row.slug === "7-wonders"; });
  assert(duel && duel.defaultSteps.checklist > 1, "duel steps");
  assert(wonders && wonders.counts["2"] && wonders.counts["4"], "wonders count map");
  assert(wonders.counts["2"].checklist > 0 && wonders.counts["4"].checklist > 0, "wonders counts render");
  assert(wonders.expansions.Cities && wonders.expansions.Cities.checklist >= wonders.defaultSteps.checklist, "cities addendum");
  assert(rows.some(function (row) { return row.slug === "blank-slate" && row.hasBase; }), "blank slate teach script is counted");
  const allowed = {
    "fonts.googleapis.com": true,
    "fonts.gstatic.com": true,
    "cf.geekdo-images.com": true
  };
  outside.forEach(function (host) {
    assert(allowed[host], "unexpected host " + host);
  });
  await context.close();
} finally {
  await browser.close();
  await new Promise(function (resolve) { server.close(resolve); });
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("teach mode ok (" + baseScripts + " scripts, hash " + hash.slice(0, 12) + ")");
