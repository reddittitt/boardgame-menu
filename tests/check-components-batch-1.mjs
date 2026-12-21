/* Component checklists for the first batch of mine:true scripted games
   that were missing from components.json. Counts and names come from
   each game's own rulebooks/index/<slug>.json. Existing components.json
   keys stay unchanged versus origin/main.
   node tests/check-components-batch-1.mjs */
import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];
function check(name, ok) {
  if (!ok) failures.push(name);
  console.log((ok ? "ok " : "FAIL ") + name);
}

const added = [
  "air-land-and-sea",
  "blokus",
  "brick-like-this",
  "chess",
  "container",
  "cover-your-assets",
  "duck-and-cover",
  "fire-tower",
  "five-crowns",
  "fliptoons",
  "fliptoons-season-2",
  "for-sale-autorama",
  "got-five",
  "gruntz",
  "hypothetically",
  "jaipur",
  "monkey-palace",
  "monopoly-deal",
  "moonrakers"
];

const skipped = [
  "archduke",
  "azul-duel",
  "catan-on-the-road",
  "dutch-blitz",
  "hive-pocket",
  "jibber-jabble"
];

const data = JSON.parse(fs.readFileSync(path.join(root, "components.json"), "utf8"));
const previous = JSON.parse(execFileSync("git", ["show", "origin/main:components.json"], {
  cwd: root,
  encoding: "utf8",
  maxBuffer: 32 * 1024 * 1024
}));

check("19 new checklists", added.length === 19);
check("previous components.json parsed", previous && typeof previous === "object");

const previousKeys = Object.keys(previous);
let preserved = 0;
for (const slug of previousKeys) {
  const same = Object.prototype.hasOwnProperty.call(data, slug) &&
    JSON.stringify(data[slug]) === JSON.stringify(previous[slug]);
  if (!same) check("kept existing " + slug, false);
  else preserved += 1;
}
check("zero modifications or deletions of pre-existing keys", preserved === previousKeys.length);
check("no unexpected new keys", Object.keys(data).every((slug) => previous[slug] || added.includes(slug)));

for (const slug of added) {
  const entry = data[slug];
  check(slug + " exists", !!entry);
  if (!entry) continue;
  check(slug + " source rulebook", entry.source === "rulebook");
  check(slug + " origin", entry.origin === "rulebooks/index/" + slug + ".json");
  const indexPath = path.join(root, entry.origin);
  check(slug + " index file", fs.existsSync(indexPath));
  if (!fs.existsSync(indexPath)) continue;
  const book = JSON.parse(fs.readFileSync(indexPath, "utf8"));
  const pages = Array.isArray(book.pages) ? book.pages : [];
  const pageNums = pages.map((page) => page.page);
  check(slug + " page in index", Number.isInteger(entry.page) && pageNums.includes(entry.page));
  check(slug + " items", Array.isArray(entry.items) && entry.items.length > 0);
  if (!Array.isArray(entry.items)) continue;
  entry.items.forEach((item, index) => {
    const label = slug + " item " + index;
    check(label + " name", !!(item && typeof item.name === "string" && item.name.trim()));
    check(label + " lines", !!(item && Array.isArray(item.lines) && item.lines.length > 0 && item.lines.every((line) => typeof line === "string" && line.trim())));
  });
}

for (const slug of skipped) {
  check(slug + " stays absent", !data[slug] && !previous[slug]);
}

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
check("version 152", sw.includes('var VERSION = "2026.11.21.152";'));
check("no stale 151", !sw.includes("2026.11.21.151"));
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
check("origin guard", fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt);
check("account nav hidden", html.includes("window.BGQ_HIDE_ACCOUNT_NAV = true"));
check("bag remote locked", html.includes('unlock.owner === "reddittitt" && unlock.repo === "bgquick-storage"'));
check("lairs untouched in components", JSON.stringify(data.lairs) === JSON.stringify(previous.lairs));

if (failures.length) {
  console.error(failures.length + " failed\n" + failures.join("\n"));
  process.exit(1);
}
console.log("components batch 1 ok (" + added.length + " games)");
