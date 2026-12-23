/* Collection-first rulebook index batch R1.
   Checks the newly indexed mine:true games, skipped games stay unindexed,
   and the pull request commits no PDF files.
   node tests/check-rulebook-index-batch-r1.mjs */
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

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const open = html.indexOf(">", html.indexOf('<script id="games-json"')) + 1;
const games = JSON.parse(html.slice(open, html.indexOf("</script>", open)));
const manifest = JSON.parse(fs.readFileSync(path.join(root, "rulebooks/index/manifest.json"), "utf8"));

const indexed = {
  "blank-slate": ["word cue", "25 points", "usaopoly"],
  "catan-on-the-road": ["on the road", "catan", "settlement"],
  "dutch-blitz": ["dutch blitz", "blitz pile", "wood pile"],
  "earth": ["compost", "tableau", "inside up"],
  "finspan": ["finspan", "stonemaier", "ocean"],
  "jibber-jabble": ["jibber jabble", "guesser", "secret word"],
  "parks-europe": ["parks europe", "chalet", "trail"],
  "radlands": ["radlands", "rules of play v2.1", "water"],
  "square-one": ["square one", "boardcubator", "sequence"]
};

const skipped = [
  "burgle-bros-3-future-flip",
  "candy-land-bluey",
  "cant-stop",
  "explorers-of-navoria",
  "growing-grounds",
  "magical-athlete-second-wind",
  "mountain-goats-legacy",
  "skulls-of-sedlec-essential-collection",
  "unmatched-adventures-teenage-mutant-ninja-turtles"
];

function slugify(name) {
  return name.toLowerCase().replace(/&/g, "and").replace(/[:'"]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}
const names = new Map((games.names || []).map((name) => [slugify(name), name]));

check("nine games indexed", Object.keys(indexed).length === 9);
for (const [slug, needles] of Object.entries(indexed)) {
  const game = games.enrich[slug];
  const indexPath = path.join(root, "rulebooks/index", slug + ".json");
  check(slug + " stays owned", !!(game && game.mine === true));
  check(slug + " index exists", fs.existsSync(indexPath));
  check(slug + " listed in manifest", Array.isArray(manifest.games) && manifest.games.includes(slug));
  check(slug + " searchable", !!(game && game.rulebookSearchable === true && /^https:\/\//.test(String(game.rulebook || ""))));
  if (!fs.existsSync(indexPath)) continue;
  const data = JSON.parse(fs.readFileSync(indexPath, "utf8"));
  const pages = Array.isArray(data.pages) ? data.pages : [];
  const lines = pages.flatMap((page) => Array.isArray(page.lines) ? page.lines : []);
  check(slug + " slug matches", data.slug === slug);
  check(slug + " has pages and lines", pages.length > 0 && lines.length > 0 && pages.every((page) => Number.isInteger(page.page) && page.page >= 1 && Array.isArray(page.lines) && page.lines.length > 0 && page.lines.every((line) => typeof line === "string" && line.trim())));
  const blob = lines.join(" ").toLowerCase();
  const title = String(names.get(slug) || "");
  check(slug + " catalog title present", !!title);
  check(slug + " matches expected title", needles.every((needle) => blob.includes(needle)));
  check(slug + " names no owner", !/\b(Cody|Zeek|Tim|John|Ryan|Andrew)\b/.test(blob));
}

for (const slug of skipped) {
  check(slug + " stays unindexed", !fs.existsSync(path.join(root, "rulebooks/index", slug + ".json")));
  check(slug + " stays out of the manifest", !(manifest.games || []).includes(slug));
}

const previousManifest = JSON.parse(execFileSync("git", ["show", "origin/main:rulebooks/index/manifest.json"], { cwd: root, encoding: "utf8" }));
check("pre-existing manifest entries kept", (previousManifest.games || []).every((slug) => (manifest.games || []).includes(slug)));
const previousIndex = execFileSync("git", ["ls-tree", "-r", "--name-only", "origin/main", "rulebooks/index"], { cwd: root, encoding: "utf8" }).trim().split("\n").filter(Boolean);
check("pre-existing index files kept", previousIndex.every((file) => fs.existsSync(path.join(root, file))));

const tracked = execFileSync("git", ["ls-files"], { cwd: root, encoding: "utf8" }).split("\n");
const pending = execFileSync("git", ["diff", "--name-only", "origin/main"], { cwd: root, encoding: "utf8" }).split("\n");
const pdfs = [...tracked, ...pending].filter((name) => name.toLowerCase().endsWith(".pdf"));
check("no committed pdf files in this change", pending.every((name) => !name.toLowerCase().endsWith(".pdf")));
check("working tree adds no pdf", !fs.readdirSync(path.join(root, "rulebooks")).some((name) => name.toLowerCase().endsWith(".pdf") && !tracked.includes("rulebooks/" + name)));

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const rules = fs.readFileSync(path.join(root, "docs/accounts/firestore.rules"), "utf8");
check("version 176", sw.includes('var VERSION = "2026.11.21.179";'));
check("rules version 176", rules.includes("v.179 (VERSION 2026.11.21.179)"));
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
check("origin guard", fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt);
check("account nav hidden", html.includes("window.BGQ_HIDE_ACCOUNT_NAV = true"));
check("bag remote locked", html.includes('unlock.owner === "reddittitt" && unlock.repo === "bgquick-storage"'));
const previousHtml = execFileSync("git", ["show", "origin/main:index.html"], { cwd: root, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
const previousOpen = previousHtml.indexOf(">", previousHtml.indexOf('<script id="games-json"')) + 1;
const previousGames = JSON.parse(previousHtml.slice(previousOpen, previousHtml.indexOf("</script>", previousOpen)));
check("lairs enrich untouched", JSON.stringify(games.enrich.lairs) === JSON.stringify(previousGames.enrich.lairs));

if (failures.length) {
  console.error(failures.length + " failed\n" + failures.join("\n"));
  process.exit(1);
}
console.log("rulebook index batch r1 ok (" + Object.keys(indexed).length + " indexed, " + skipped.length + " skipped)");
