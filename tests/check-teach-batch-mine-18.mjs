/* Batch 2 content fill: Cody-owned games that had a rulebook and no teaching script.
   Run: node tests/check-teach-batch-mine-18.mjs */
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

const filled = [
  "a-place-for-all-my-books",
  "air-land-and-sea",
  "air-land-and-sea-spies-lies-and-supplies",
  "burgle-bros",
  "cant-stop",
  "duck-and-cover",
  "dutch-blitz",
  "rage",
  "rook",
  "shallow-regrets",
  "so-clover",
  "unicorn-glitterluck-cloud-stacking"
];
const noFirstGame = [
  "a-place-for-all-my-books",
  "air-land-and-sea-spies-lies-and-supplies",
  "burgle-bros",
  "cant-stop",
  "duck-and-cover",
  "dutch-blitz",
  "rage",
  "rook",
  "shallow-regrets"
];
const stillNoTeach = [
  "blank-slate",
  "burgle-bros-3-future-flip",
  "chronicles-of-crime",
  "earth",
  "my-lil-everdell",
  "sea-salt-and-paper-includes-expansions-extra-salt-and-extra-pepper",
  "the-crew-journey-to-the-ends-of-the-earth"
];

function contentIsEmpty(value) {
  if (value == null) return true;
  if (typeof value === "string") return !String(value).trim();
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === "object") {
    const keys = Object.keys(value);
    const countKeyed = keys.length && !keys.some((key) => key === "lead" || key === "text" || key === "bullets" || key === "details") && keys.every((key) => /^\d+$/.test(key) || key === "*");
    if (countKeyed) return !keys.some((key) => !contentIsEmpty(value[key]));
    if (value.lead && String(value.lead).trim()) return false;
    if (value.text && String(value.text).trim()) return false;
    if (Array.isArray(value.bullets) && value.bullets.length) return false;
    if (value.details && !contentIsEmpty(value.details)) return false;
    return true;
  }
  return true;
}

function walk(value, visit) {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    for (const item of value) walk(item, visit);
    return;
  }
  visit(value);
  for (const key of ["bullets", "details"]) walk(value[key], visit);
}

check("twelve games in this batch", filled.length === 12);
for (const slug of filled) {
  const game = games.enrich[slug];
  check(slug + " exists", !!game);
  if (!game) continue;
  check(slug + " stays Cody-owned", game.mine === true);
  const script = game.teachingScript;
  const bullets = script && Array.isArray(script.bullets) ? script.bullets : [];
  check(slug + " teach is one section", !!(script && bullets.length >= 5 && bullets.length <= 9 && !Object.keys(script).some((key) => key !== "bullets")));
  const miss = bullets.filter((bullet) => bullet.lead === "New players miss");
  check(slug + " ends on New players miss", miss.length === 1 && bullets[bullets.length - 1] === miss[0] && Array.isArray(miss[0].bullets) && miss[0].bullets.length >= 2 && miss[0].bullets.length <= 4);
  check(slug + " how you win", !contentIsEmpty(game.scoringSummary) || !contentIsEmpty(game.endGameScoring));
  check(slug + " set up", !contentIsEmpty(game.quickStart) || !contentIsEmpty(game.setupByPlayerCount) || !contentIsEmpty(game.playerCountSetup));
  check(slug + " reminders", !contentIsEmpty(game.remindersText));
  check(slug + " mistakes", !contentIsEmpty(game.commonMistakes));
  let sourced = 0;
  walk(script, (row) => { if (row.source) sourced += 1; });
  check(slug + " teach has no invented page chip", sourced === 0);
  const blob = JSON.stringify(script);
  check(slug + " names no owner", !/\b(Cody|Zeek|Tim|John|Ryan|Andrew)\b/.test(blob));
}

for (const slug of noFirstGame) {
  check(slug + " has no invented first game", contentIsEmpty(games.enrich[slug].firstGameSetup));
}

const dutch = games.enrich["dutch-blitz"];
check("dutch rulebook", dutch.rulebook === "https://web.archive.org/web/20241227194241/https://www.dutchblitz.com/wp-content/uploads/Dutch_Blitz_Directions_Web.pdf");
check("dutch 75", JSON.stringify(dutch.scoringSummary).includes("75"));
check("dutch two posts", JSON.stringify(dutch.setupByPlayerCount["2"]).includes("five"));
check("dutch no negative claim", !JSON.stringify(dutch.endGameScoring).includes("below zero"));

const rage = games.enrich.rage;
check("rage rulebook", rage.rulebook === "https://www.boardgamecapital.com/game_rules/rage.pdf");
check("rage zero bid", JSON.stringify(rage.endGameScoring).includes("5") && JSON.stringify(rage.teachingScript).includes("zero"));
check("rage tie", JSON.stringify(rage.endOfGame).includes("bid correctly"));
check("rage out", JSON.stringify(rage.turnStructure).includes("Out Rage"));

const rook = games.enrich.rook;
check("rook rulebook", rook.rulebook === "rook");
check("rook 300", JSON.stringify(rook.teachingScript).includes("300") && JSON.stringify(rook.teachingScript).includes("70"));

const burgle = games.enrich["burgle-bros"];
check("burgle rulebook", burgle.rulebook === "https://bgquick-rulebooks-relay.bgquick.workers.dev/burgle-bros");
check("burgle roof", JSON.stringify(burgle.teachingScript).includes("roof") && JSON.stringify(burgle.teachingScript).includes("three safes"));

const stop = games.enrich["cant-stop"];
check("cant stop rulebook", stop.rulebook === "https://drive.google.com/file/d/1bzwXHpoMOzAZGH21uEbFCSc5yjT9bDkC/view");
check("cant stop three", JSON.stringify(stop.teachingScript).includes("three"));

const uni = games.enrich["unicorn-glitterluck-cloud-stacking"];
check("unicorn rulebook", uni.rulebook === "https://cdn.hff.de/image/upload/v1/22/41/70/85/22417085.pdf");
check("unicorn easier", JSON.stringify(uni.firstGameSetup).includes("four thunderstorm"));

const spies = games.enrich["air-land-and-sea-spies-lies-and-supplies"];
check("spies rulebook", spies.rulebook === "https://bgquick-rulebooks-relay.bgquick.workers.dev/air-land-and-sea-spies-lies-and-supplies");
check("spies twelve", JSON.stringify(spies.teachingScript).includes("12"));

const als = games.enrich["air-land-and-sea"];
check("als rulebook", als.rulebook === "https://bgquick-rulebooks-relay.bgquick.workers.dev/air-land-and-sea");
check("als beginner", JSON.stringify(als.firstGameSetup).includes("1 victory point") && JSON.stringify(als.teachingScript).includes("12"));

const duck = games.enrich["duck-and-cover"];
check("duck rulebook", duck.rulebook === "https://captain.games/games/duck-and-cover/rules-en.pdf");
check("duck lowest", JSON.stringify(duck.teachingScript).includes("lowest"));

const clover = games.enrich["so-clover"];
check("clover rulebook", clover.rulebook === "https://cdn.svc.asmodee.net/production-rprod/storage/downloads/games/so-clover/sc-en01-rules-16197761427wP8d.pdf");
check("clover six", JSON.stringify(clover.teachingScript).includes("6"));
check("clover first word", JSON.stringify(clover.firstGameSetup).includes("first word"));

const books = games.enrich["a-place-for-all-my-books"];
check("books rulebook", books.rulebook.indexOf("buffalolib.org") !== -1);
check("books sun", JSON.stringify(books.teachingScript).includes("Sun") && JSON.stringify(books.remindersText).includes("6"));

const shallow = games.enrich["shallow-regrets"];
check("shallow rulebook", shallow.rulebook === "shallow-regrets");
check("shallow foot", JSON.stringify(shallow.remindersText).includes("foot") && !JSON.stringify(shallow).includes("boot"));

for (const slug of stillNoTeach) {
  const game = games.enrich[slug];
  check(slug + " still has no teach", !!game && contentIsEmpty(game.teachingScript));
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("teach batch mine 18 ok");
