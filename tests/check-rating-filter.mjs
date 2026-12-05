/* Rating filter: valid sources and thresholds, and missing ratings do not match.
   Run: node tests/check-rating-filter.mjs */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
  cleanRatingFields,
  ratingShown,
  matchesRatingFilter,
  ratingSummaryPart,
  ratingHiddenReason
} from "../rating-filter.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const failures = [];

function assert(cond, message) {
  if (!cond) failures.push(message);
}

function same(actual, expected, message) {
  assert(JSON.stringify(actual) === JSON.stringify(expected), message + " got " + JSON.stringify(actual));
}

const cases = [
  [{ rate: "group", min: "8" }, { rate: "group", min: "8" }, "group 8"],
  [{ rate: "my", min: "7.5" }, { rate: "my", min: "7.5" }, "my 7.5"],
  [{ rate: "bgg", min: "9" }, { rate: "bgg", min: "9" }, "bgg 9"],
  [{ rate: "bgg", min: "6" }, { rate: "bgg", min: "6" }, "bgg 6"],
  [{ rate: "group", min: "8.5" }, { rate: "group", min: "8.5" }, "group 8.5"],
  [{ rate: "my", min: "7" }, { rate: "my", min: "7" }, "my 7"],
  [{ rate: "bgg" }, { rate: "bgg", min: "" }, "bgg any"],
  [{ rate: "group", min: "" }, { rate: "group", min: "" }, "group blank min"],
  [{ min: "8" }, { rate: "", min: "" }, "min without rate"],
  [{ rate: "", min: "8" }, { rate: "", min: "" }, "empty rate drops min"],
  [{ rate: "nope", min: "8" }, { rate: "", min: "" }, "unknown rate"],
  [{ rate: "GROUP", min: "8" }, { rate: "", min: "" }, "rate case"],
  [{ rate: "person", min: "9" }, { rate: "", min: "" }, "person is not a source"],
  [{ rate: "group", min: "8.0" }, { rate: "group", min: "" }, "8.0 is not listed"],
  [{ rate: "group", min: "5" }, { rate: "group", min: "" }, "below the list"],
  [{ rate: "group", min: "10" }, { rate: "group", min: "" }, "above the list"],
  [{ rate: "group", min: "8+" }, { rate: "group", min: "" }, "plus sign is not the param"],
  [{ rate: "my", min: 8 }, { rate: "my", min: "8" }, "numeric min"],
  [{ rate: "my", min: 7.5 }, { rate: "my", min: "7.5" }, "numeric 7.5"],
  [null, { rate: "", min: "" }, "null"],
  [{}, { rate: "", min: "" }, "empty"]
];

function runClean(api, label) {
  cases.forEach(function (row) {
    same(api.cleanRatingFields(row[0]), row[1], label + " " + row[2]);
  });
  assert(api.ratingShown(null) == null, label + " null rating");
  assert(api.ratingShown(undefined) == null, label + " missing rating");
  assert(api.ratingShown("") == null, label + " blank rating");
  assert(api.ratingShown("nope") == null, label + " text rating");
  assert(api.ratingShown(0) == null, label + " zero is missing");
  assert(api.ratingShown(-1) == null, label + " negative is missing");
  assert(api.ratingShown(7.54) === 7.5, label + " 7.54 shows 7.5");
  assert(api.ratingShown(7.95) === 8, label + " 7.95 shows 8.0");
  assert(api.ratingShown(8) === 8, label + " 8 stays 8");
  assert(api.ratingShown(10) === 10, label + " 10 stays 10");
  assert(api.matchesRatingFilter(null, "") === false, label + " missing matches nothing");
  assert(api.matchesRatingFilter(null, "8") === false, label + " missing is not 8+");
  assert(api.matchesRatingFilter(api.ratingShown(0), "6") === false, label + " zero does not pass");
  assert(api.matchesRatingFilter(8, "") === true, label + " any threshold keeps a rating");
  assert(api.matchesRatingFilter(7.9, "8") === false, label + " 7.9 misses 8");
  assert(api.matchesRatingFilter(8, "8") === true, label + " 8 hits 8");
  assert(api.matchesRatingFilter(8.1, "8") === true, label + " 8.1 hits 8");
  assert(api.matchesRatingFilter(7.5, "7.5") === true, label + " 7.5 hits 7.5");
  assert(api.matchesRatingFilter(7.4, "7.5") === false, label + " 7.4 misses 7.5");
  assert(api.ratingSummaryPart("group", "8") === "Group rating 8+", label + " group summary");
  assert(api.ratingSummaryPart("my", "7.5") === "My rating 7.5+", label + " my summary");
  assert(api.ratingSummaryPart("bgg", "") === "BGG rating (any)", label + " bgg summary");
  assert(api.ratingSummaryPart("", "8") === "", label + " no source summary");
  assert(api.ratingHiddenReason("group") === "group rating yet", label + " group reason");
  assert(api.ratingHiddenReason("my") === "my rating yet", label + " my reason");
  assert(api.ratingHiddenReason("bgg") === "BGG rating yet", label + " bgg reason");
}

runClean({ cleanRatingFields, ratingShown, matchesRatingFilter, ratingSummaryPart, ratingHiddenReason }, "module");

const start = html.indexOf("/* rating-filter:start */");
const end = html.indexOf("/* rating-filter:end */");
assert(start > 0 && end > start, "rating filter markers");
if (start > 0 && end > start) {
  const source = html.slice(start, end);
  const pageApi = new Function(
    source + "\nreturn { cleanRatingFields, ratingShown, matchesRatingFilter, ratingSummaryPart, ratingHiddenReason };"
  )();
  runClean(pageApi, "page");
  cases.forEach(function (row) {
    same(pageApi.cleanRatingFields(row[0]), cleanRatingFields(row[0]), "page matches module " + row[2]);
  });
}

assert(html.includes('params.has("rate")') && html.includes('params.has("min")'), "hash reader knows rate and min");
assert(html.includes("groupRatingsFailed"), "failed group ratings are tracked");
assert(html.includes("Group ratings couldn't load, so this filter is off."), "failure status line");
assert(html.includes('params.set("rate"') && html.includes('params.set("min"'), "hash writer stores rate and min");
const facetStart = html.indexOf("function ratingFacetHtml");
const facetEnd = html.indexOf("function catalogBrowseHtml");
assert(facetStart > 0 && facetEnd > facetStart, "rating facet markup");
const facet = facetStart > 0 ? html.slice(facetStart, facetEnd) : "";
["Cody", "Zeek", "Tim", "John", "Ryan", "Andrew"].forEach(function (name) {
  assert(!facet.includes(name), "rating facet names " + name);
});
assert(facet.includes("Rating from the group"), "group accessible name");
assert(facet.includes("At least 8"), "threshold accessible name");
assert(facet.includes("My rating"), "my rating label");
assert(!facet.includes("username"), "no username in the rating facet");

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const fetchAt = sw.indexOf('addEventListener("fetch"');
const originAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
assert(originAt > fetchAt && originAt < sw.indexOf("respondWith", fetchAt), "cross-origin fetch returns before other work");

function slugify(value) {
  return String(value).toLowerCase().replace(/[:'"]/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}
const jsonStart = html.indexOf('<script id="games-json"');
const catalog = JSON.parse(html.slice(html.indexOf(">", jsonStart) + 1, html.indexOf("</script>", jsonStart)));
const ratings = JSON.parse(fs.readFileSync(path.join(root, "data", "group-ratings.json"), "utf8"));
const overrides = {
  "moonrakers-titan-edition": { bggId: "270239", rating: 10 },
  "air-land-and-sea-critters-at-war": { bggId: "247367", rating: 7 },
  "critters-at-war-flies-lies-and-supplies": { bggId: "358981", rating: 7 }
};
const members = ["m1", "m2", "m3", "m4", "m5", "m6"];
let groupCount = 0;
let myCount = 0;
let bggCount = 0;
let group8 = 0;
catalog.names.forEach(function (name) {
  const slug = slugify(name);
  const game = catalog.enrich[slug] || {};
  const override = overrides[slug];
  const my = ratingShown(override ? override.rating : game.myRating);
  const bgg = ratingShown(game.bggRating);
  if (my != null) myCount += 1;
  if (bgg != null) bggCount += 1;
  const id = override && override.bggId ? override.bggId : (game.bggId ? String(game.bggId) : "");
  const rows = [];
  if (id) {
    members.forEach(function (member) {
      const book = ratings[member];
      if (!book || !Object.prototype.hasOwnProperty.call(book, id)) return;
      const n = Number(book[id]);
      if (!isFinite(n) || n <= 0) return;
      rows.push(n);
    });
  }
  const average = rows.length ? ratingShown(rows.reduce(function (sum, n) { return sum + n; }, 0) / rows.length) : null;
  if (average != null) groupCount += 1;
  if (matchesRatingFilter(average, "8")) group8 += 1;
});
assert(matchesRatingFilter(10, "9") === true, "override 10 passes 9+");
assert(matchesRatingFilter(7, "9") === false, "override 7 misses 9+");
console.log("rating coverage group " + groupCount + " (8+ " + group8 + "), my " + myCount + ", bgg " + bggCount);

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("rating filter ok");
