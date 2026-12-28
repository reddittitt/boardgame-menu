/* v.190: official English rulebooks and core sections for nine group games.
   node tests/check-v189-group-rulebooks.mjs */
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
  "dune-imperium": ["dune", "imperium", "arrakis"],
  "gaia-project": ["gaia project", "terra mystica", "faction"],
  "slay-the-spire-the-board-game": ["slay the spire", "rulebook", "act"],
  "through-the-ages-a-new-story-of-civilization": ["through the ages", "culture points", "civil"],
  "eclipse-second-dawn-for-the-galaxy": ["second dawn", "galaxy", "lautapelit"],
  "terra-mystica": ["terra mystica", "faction", "dwelling"],
  "barrage": ["barrage", "cranio", "powerhouse"],
  "viticulture-essential-edition": ["essential edition", "viticulture", "vineyard"],
  "endeavor-deep-sea": ["endeavor", "deep sea", "burnt island"]
};

const fields = ["quickStart", "turnStructure", "endOfGame", "endGameScoring"];

function pageBlob(slug, page) {
  const data = JSON.parse(fs.readFileSync(path.join(root, "rulebooks/index", slug + ".json"), "utf8"));
  const found = (data.pages || []).find((item) => item.page === page);
  return ((found && found.lines) || []).join("\n");
}

function walkSourced(value, out) {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    value.forEach((item) => walkSourced(item, out));
    return;
  }
  if (value.source && typeof value.source === "object") out.push(value);
  Object.keys(value).forEach((key) => {
    if (key !== "source") walkSourced(value[key], out);
  });
}

check("nine games indexed", Object.keys(indexed).length === 9);
for (const [slug, needles] of Object.entries(indexed)) {
  const game = games.enrich[slug];
  const indexPath = path.join(root, "rulebooks/index", slug + ".json");
  check(slug + " stays unowned", !!(game && game.unowned === true && game.mine !== true && game.group !== true));
  check(slug + " rules are no longer pending", !!(game && game.rulesStatus !== "pending"));
  check(slug + " index exists", fs.existsSync(indexPath));
  check(slug + " listed in manifest", Array.isArray(manifest.games) && manifest.games.includes(slug));
  check(slug + " searchable https rulebook", !!(game && game.rulebookSearchable === true && /^https:\/\//.test(String(game.rulebook || "")) && game.rulebookPublisher === game.rulebook));
  check(slug + " core sections filled", fields.every((field) => game && game[field] && Array.isArray(game[field].bullets) && game[field].bullets.length > 0));
  if (!fs.existsSync(indexPath)) continue;
  const data = JSON.parse(fs.readFileSync(indexPath, "utf8"));
  const pages = Array.isArray(data.pages) ? data.pages : [];
  const lines = pages.flatMap((page) => Array.isArray(page.lines) ? page.lines : []);
  check(slug + " slug matches", data.slug === slug);
  check(slug + " has pages and lines", pages.length > 0 && lines.length > 0);
  const blob = lines.join(" ").toLowerCase();
  check(slug + " names the game", needles.every((needle) => blob.includes(needle)));
  check(slug + " names no owner", !/\b(Cody|Zeek|Tim|John|Ryan|Andrew)\b/.test(blob));
  const sourced = [];
  fields.forEach((field) => walkSourced(game[field], sourced));
  check(slug + " sourced chips", sourced.length > 0);
  for (const item of sourced) {
    const source = item.source || {};
    check(slug + " query", typeof source.query === "string" && source.query.trim().length > 2);
    check(slug + " page", Number.isInteger(source.page) && source.page >= 1);
    check(slug + " query on page " + source.page, pageBlob(slug, source.page).includes(String(source.query)));
  }
  const setup = JSON.stringify(game.quickStart || {}).toLowerCase();
  check(slug + " setup mentions the board or map", /board|map|sector|scenario/.test(setup));
}

const skipped = [
  "brass-lancashire",
  "concordia",
  "great-western-trail-second-edition",
  "hegemony-lead-your-class-to-victory",
  "clank-catacombs",
  "underwater-cities",
  "on-mars",
  "lisboa",
  "the-white-castle",
  "le-havre",
  "anachrony"
];
for (const slug of skipped) {
  check(slug + " stays without a rulebook", !(games.enrich[slug] && games.enrich[slug].rulebook));
  check(slug + " stays unindexed", !fs.existsSync(path.join(root, "rulebooks/index", slug + ".json")));
}

const previousManifest = JSON.parse(execFileSync("git", ["show", "origin/main:rulebooks/index/manifest.json"], { cwd: root, encoding: "utf8" }));
check("pre-existing manifest entries kept", (previousManifest.games || []).every((slug) => (manifest.games || []).includes(slug)));

const pending = execFileSync("git", ["diff", "--name-only", "origin/main"], { cwd: root, encoding: "utf8" }).split("\n");
const untracked = execFileSync("git", ["ls-files", "--others", "--exclude-standard"], { cwd: root, encoding: "utf8" }).split("\n");
check("no pdf in this change", [...pending, ...untracked].every((name) => !name.toLowerCase().endsWith(".pdf")));

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const rules = fs.readFileSync(path.join(root, "docs/accounts/firestore.rules"), "utf8");
check("version 189", sw.includes('var VERSION = "2026.11.21.220";'));
check("no stale 188", !sw.includes("2026.11.21.188"));
check("rules version 189", rules.includes("v.220 (VERSION 2026.11.21.220)"));
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
check("origin guard precedes respondWith", fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt);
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
console.log("v189 group rulebooks ok (" + Object.keys(indexed).length + " indexed)");
