/* v.202: named components with an empty count must survive collectPieceItems
   and appear in the checklist and put-away steps without a blank, 0, or
   undefined count. Counted rows stay unchanged.
   node tests/check-v202-piece-render.mjs */
import { chromium } from "playwright";
import http from "http";
import fs from "fs";
import path from "path";
import vm from "vm";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];
function check(name, ok) {
  if (!ok) failures.push(name);
  console.log((ok ? "ok " : "FAIL ") + name);
}

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const components = JSON.parse(fs.readFileSync(path.join(root, "components.json"), "utf8"));

function sliceFn(source, startMark, endMark) {
  const start = source.indexOf(startMark);
  const end = source.indexOf(endMark, start + startMark.length);
  if (start < 0 || end < 0) throw new Error("missing " + startMark);
  return source.slice(start, end);
}

const collectorSource = [
  "var pieceCheckState = { slug: '', selection: null, showAll: false };",
  sliceFn(html, "function selectionAsList(", "function filterContentTree("),
  sliceFn(html, "function pieceCountText(", "function readPieceState("),
  sliceFn(html, "function pieceSourceText(", "function placePieceCheck("),
  sliceFn(html, "function pieceSelectionFrom(", "function mountPieceCheck("),
  sliceFn(html, "function putAwayStepsFrom(", "function mountPutAwayGuide(")
].join("\n");

const sandbox = { console };
vm.createContext(sandbox);
vm.runInContext(collectorSource + "\nthis.collectPieceItems = collectPieceItems; this.putAwayStepsFrom = putAwayStepsFrom; this.pieceCountText = pieceCountText;", sandbox);

function namedUncounted(items) {
  return (items || []).filter((item) => item && String(item.name || "").trim() && !String(item.count || "").trim());
}

const cases = [
  { slug: "blokus", names: ["Game board"] },
  { slug: "the-old-kings-crown", names: ["Rulebook", "Kingdom Board"] },
  { slug: "ticket-to-ride-legacy-legends-of-the-west", names: ["dollar coins in different denominations", "bank slips"] },
  { slug: "pax-pamir-second-edition", names: ["loyalty dials and player boards", "ruler tokens", "favored suit marker"] }
];

check("collector source keeps named items", html.includes("return item && String(item.name || \"\").trim();"));
check("collector no longer requires a count", !html.includes("String(item.count || \"\").trim() && String(item.name || \"\").trim()"));
check("checklist omits empty count nodes", html.includes('row.className = countText ? "piece-row" : "piece-row piece-row-uncounted"') && html.includes("if (count) row.appendChild(count);"));
check("put-away omits empty count nodes", html.includes("stepCount ? '<span class=\"put-step-count\">'"));

for (const row of cases) {
  const entry = components[row.slug];
  check(row.slug + " catalog entry", !!entry);
  const collected = sandbox.collectPieceItems(entry, {});
  const putAway = sandbox.putAwayStepsFrom(entry, {}, null);
  check(row.slug + " collector keeps uncounted names", row.names.every((name) => collected.items.some((item) => item.name === name && !String(item.count || "").trim())));
  check(row.slug + " put-away keeps uncounted names", row.names.every((name) => putAway.steps.some((step) => step.name === name && !String(step.count || "").trim())));
  const counted = (entry.items || []).find((item) => String(item.count || "").trim());
  if (counted) {
    check(row.slug + " collector keeps counted row", collected.items.some((item) => item.name === counted.name && String(item.count) === String(counted.count)));
  }
}

const uncountedTotal = Object.keys(components).reduce((sum, slug) => sum + namedUncounted(components[slug] && components[slug].items).length, 0);
const collectedUncounted = Object.keys(components).reduce((sum, slug) => {
  const collected = sandbox.collectPieceItems(components[slug], { showAll: true });
  return sum + namedUncounted(collected.items).length;
}, 0);
check("collector keeps every named uncounted item", uncountedTotal > 0 && collectedUncounted === uncountedTotal);

const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  const rel = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
  const file = path.join(root, rel);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404);
    res.end("missing");
    return;
  }
  const ext = path.extname(file);
  const type = ext === ".html" ? "text/html; charset=utf-8"
    : ext === ".js" || ext === ".mjs" ? "text/javascript"
    : ext === ".json" ? "application/json"
    : ext === ".css" ? "text/css"
    : "application/octet-stream";
  res.writeHead(200, { "content-type": type });
  fs.createReadStream(file).pipe(res);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

async function openGame(slug) {
  await page.goto(origin + "/index.html#/game/" + slug, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#piece-check", { timeout: 15000 });
  const section = page.locator("#piece-check");
  if (!(await section.evaluate((el) => el.open))) await section.locator("summary").click();
  await page.waitForSelector("#put-it-away .put-step", { timeout: 15000 });
}

async function assertUncounted(slug, name) {
  const row = page.locator("#piece-check .piece-row").filter({ hasText: name }).first();
  check(slug + " checklist shows " + name, await row.count() > 0);
  if (await row.count()) {
    check(slug + " checklist " + name + " has no count cell", await row.locator(".piece-count").count() === 0);
    const text = (await row.innerText()).toLowerCase();
    check(slug + " checklist " + name + " has no stray count", !/\b(undefined|null)\b/.test(text) && !/(^|\s)0(\s|$)/.test(text.split(name.toLowerCase())[0] || ""));
  }
  const step = page.locator("#put-it-away .put-step").filter({ hasText: "Put away " + name }).first();
  check(slug + " put-away shows " + name, await step.count() > 0);
  if (await step.count()) {
    check(slug + " put-away " + name + " has no count cell", await step.locator(".put-step-count").count() === 0);
    const text = await step.innerText();
    check(slug + " put-away " + name + " has no stray count", !/\b(undefined|null)\b/i.test(text));
  }
}

try {
  await openGame("ticket-to-ride-legacy-legends-of-the-west");
  await assertUncounted("ticket-to-ride-legacy-legends-of-the-west", "dollar coins in different denominations");
  await assertUncounted("ticket-to-ride-legacy-legends-of-the-west", "bank slips");
  const trainRow = page.locator("#piece-check .piece-row").filter({ hasText: "plastic trains in five player colors" }).first();
  check("legacy counted train row still shows 280", await trainRow.locator(".piece-count").innerText() === "280");

  await openGame("pax-pamir-second-edition");
  await assertUncounted("pax-pamir-second-edition", "loyalty dials and player boards");
  await assertUncounted("pax-pamir-second-edition", "ruler tokens");
  await assertUncounted("pax-pamir-second-edition", "favored suit marker");
  const blockRow = page.locator("#piece-check .piece-row").filter({ hasText: "coalition blocks" }).first();
  check("pax counted blocks still show 36", await blockRow.locator(".piece-count").innerText() === "36");

  await openGame("blokus");
  await assertUncounted("blokus", "Game board");
  const pieceRow = page.locator("#piece-check .piece-row").filter({ hasText: "pieces in four colors" }).first();
  check("blokus counted pieces still show 84", await pieceRow.locator(".piece-count").innerText() === "84");
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}

const selfText = fs.readFileSync(fileURLToPath(import.meta.url), "utf8");
check("check stays offline", !/\bfetch\s*\(/.test(selfText) && !/\bhttps?\.(get|request)\s*\(/.test(selfText));

if (failures.length) {
  console.error(failures.length + " failed\n" + failures.join("\n"));
  process.exit(1);
}
console.log("v202 piece render ok");
