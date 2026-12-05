/* Picker drill-down helpers. Run: node tests/check-picker-drilldown.mjs */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const failures = [];

function assert(cond, message) {
  if (!cond) failures.push(message);
}

const start = html.indexOf("/* picker-drill-fn:start */");
const end = html.indexOf("/* picker-drill-fn:end */");
assert(start !== -1 && end > start, "drill-down helpers are marked in the page");
const src = html.slice(start, end);
const api = new Function(src + "\nreturn { mechanicSlug: mechanicSlug, pickBestCounts: pickBestCounts, pickMinuteBucket: pickMinuteBucket };")();

function slugify(value) {
  return String(value).toLowerCase().replace(/[:'"]/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

const jsonStart = html.indexOf('<script id="games-json"');
const json = JSON.parse(html.slice(html.indexOf(">", jsonStart) + 1, html.indexOf("</script>", jsonStart)));
const labels = new Set();
for (const name of json.names) {
  const slug = slugify(name);
  const mechanic = json.enrich[slug] && json.enrich[slug].picker && json.enrich[slug].picker.mechanic;
  const label = mechanic ? String(mechanic).trim() : "";
  if (label) labels.add(label);
}
assert(labels.size >= 17, "runtime mechanics " + labels.size);
const slugs = new Map();
for (const label of labels) {
  const slug = api.mechanicSlug(label);
  assert(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug), label + " slug " + slug);
  assert(!slugs.has(slug), "duplicate slug " + slug + " for " + label + " and " + slugs.get(slug));
  slugs.set(slug, label);
  const again = [...labels].find(function (item) { return api.mechanicSlug(item) === slug; });
  assert(again === label, label + " does not round-trip");
}
assert(api.mechanicSlug("Tile & pattern building") === "tile-and-pattern-building", "ampersand slug");
assert(api.mechanicSlug("Deduction & guessing") === "deduction-and-guessing", "deduction slug");
assert(api.mechanicSlug("Roll and write") === "roll-and-write", "and slug");

function same(list, expected, message) {
  assert(Array.isArray(list) && list.join(",") === expected.join(","), message + " got " + JSON.stringify(list));
}
same(api.pickBestCounts("2"), [2], "best 2");
same(api.pickBestCounts("3\u20134"), [3, 4], "best 3-4");
same(api.pickBestCounts("2 or 4"), [2, 4], "best 2 or 4");
same(api.pickBestCounts("1 or 3"), [1, 3], "best 1 or 3");
assert(api.pickBestCounts("") === null, "missing empty");
assert(api.pickBestCounts(null) === null, "missing null");
assert(api.pickBestCounts("\u2014") === null, "missing dash");
assert(api.pickBestCounts("none") === null, "missing none");
assert(api.pickBestCounts("no numbers") === null, "missing words");

assert(api.pickMinuteBucket(20, 20) === "under30", "20 minutes");
assert(api.pickMinuteBucket(29, 29) === "under30", "29 minutes");
assert(api.pickMinuteBucket(30, 30) === "30-60", "30 minutes");
assert(api.pickMinuteBucket(45, 45) === "30-60", "45 minutes");
assert(api.pickMinuteBucket(60, 60) === "30-60", "60 minutes go to 30-60");
assert(api.pickMinuteBucket(30, 45) === "30-60", "30-45 span");
assert(api.pickMinuteBucket(90, 90) === "60-120", "90 minutes");
assert(api.pickMinuteBucket(120, 120) === "60-120", "120 minutes match 60-120 first");
assert(api.pickMinuteBucket(121, 121) === "120", "121 minutes");
assert(api.pickMinuteBucket(45, 90) === "30-60", "wide span uses the first bucket");
assert(api.pickMinuteBucket(Number.NaN, 30) === "", "missing minutes");

assert(html.includes("function pickBestFit("), "best fit is wired");
assert(html.includes("function pickTimeBucket("), "time bucket is wired");
assert(html.includes('params.set("mechanic"'), "hash writes mechanic");
assert(html.includes('params.set("best", "1")'), "hash writes best");
assert(!html.includes("<a class=\"pick-card-link\"") || html.indexOf("pick-card-fields") !== -1, "meta sits outside the card link");

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("picker drill-down ok (" + labels.size + " mechanics)");
