/* Batch 5 owned polish: Cody-owned games that already had a teaching script
   and were missing First game, common mistakes, reminders, or starting resources.
   Run: node tests/check-teach-batch-mine-20.mjs */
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
  "blokus",
  "brick-like-this",
  "camel-up-the-card-game",
  "caper-europe",
  "fire-tower",
  "fliptoons",
  "fliptoons-season-2",
  "for-sale-autorama",
  "light-speed-arena",
  "moon-colony-bloodbath",
  "parks-second-edition",
  "rebel-princess-deluxe-edition",
  "tag-team",
  "tenby",
  "winnie-the-pooh-serious-detective"
];
const noFirstGame = ["camel-up-the-card-game", "fire-tower"];

function contentIsEmpty(value) {
  if (value == null || value === "") return true;
  if (typeof value === "string") return !String(value).trim();
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === "object") {
    const keys = Object.keys(value);
    if (!keys.length) return true;
    if (value.lead && String(value.lead).trim()) return false;
    if (value.text && String(value.text).trim()) return false;
    if (Array.isArray(value.bullets) && value.bullets.length) return false;
    return true;
  }
  return true;
}

check("fifteen games in this batch", filled.length === 15);
for (const slug of filled) {
  const game = games.enrich[slug];
  check(slug + " exists", !!game);
  if (!game) continue;
  check(slug + " stays Cody-owned", game.mine === true);
  check(slug + " keeps its teaching script", !contentIsEmpty(game.teachingScript));
  check(slug + " has starting resources", !contentIsEmpty(game.startingResources));
  check(slug + " has reminders", !contentIsEmpty(game.remindersText));
  const blob = JSON.stringify([game.startingResources, game.remindersText, game.commonMistakes, game.firstGameSetup]);
  check(slug + " names no owner", !/\b(Cody|Zeek|Tim|John|Ryan|Andrew)\b/.test(blob));
  check(slug + " has no affiliate", !/affiliate|View on publisher/i.test(blob));
}
for (const slug of noFirstGame) {
  check(slug + " has no invented first game", contentIsEmpty(games.enrich[slug].firstGameSetup));
}

const parks = games.enrich["parks-second-edition"];
check("parks day hike", JSON.stringify(parks.firstGameSetup).includes("Camping Mode"));
check("parks one passion", JSON.stringify(parks.firstGameSetup).includes("1 passion"));
check("parks no backtracking", JSON.stringify(parks.commonMistakes).includes("backward"));

const camel = games.enrich["camel-up-the-card-game"];
check("camel three pounds", JSON.stringify(camel.startingResources).includes("3"));
check("camel stack", JSON.stringify(camel.commonMistakes).includes("stack"));

const speed = games.enrich["light-speed-arena"];
check("light speed initiative", JSON.stringify(speed.startingResources).includes("initiative"));
check("light speed overlap", JSON.stringify(speed.remindersText).includes("overlap"));

const tag = games.enrich["tag-team"];
check("tag team health", JSON.stringify(tag.startingResources).includes("health"));
check("tag team fight deck", JSON.stringify(tag.remindersText).includes("fight deck"));

const caper = games.enrich["caper-europe"];
check("caper coins", JSON.stringify(caper.startingResources).includes("10"));
check("caper exchange", JSON.stringify(caper.remindersText).includes("hideout"));

const brick = games.enrich["brick-like-this"];
check("brick piles", JSON.stringify(brick.startingResources).includes("48"));
check("brick done", JSON.stringify(brick.remindersText).includes("Done"));

const auto = games.enrich["for-sale-autorama"];
check("autorama cash", JSON.stringify(auto.startingResources).includes("28,000") && JSON.stringify(auto.startingResources).includes("20,000"));
check("autorama pass", JSON.stringify(auto.remindersText).includes("pass"));

const flip = games.enrich.fliptoons;
check("fliptoons snail", JSON.stringify(flip.startingResources).includes("snail"));
check("fliptoons thirty", JSON.stringify(flip.remindersText).includes("30"));

const flip2 = games.enrich["fliptoons-season-2"];
check("fliptoons 2 firefly", JSON.stringify(flip2.startingResources).includes("firefly"));

const rebel = games.enrich["rebel-princess-deluxe-edition"];
check("rebel princess", JSON.stringify(rebel.startingResources).includes("2 princess"));
check("rebel hourglass", JSON.stringify(rebel.remindersText).includes("hourglass"));

const moon = games.enrich["moon-colony-bloodbath"];
check("moon thirty", JSON.stringify(moon.startingResources).includes("30"));
check("moon loneliness", JSON.stringify(moon.commonMistakes).includes("Loneliness"));

const tower = games.enrich["fire-tower"];
check("tower five cards", JSON.stringify(tower.startingResources).includes("5"));
check("tower wind", JSON.stringify(tower.commonMistakes).includes("wind"));

const block = games.enrich.blokus;
check("blokus twenty one", JSON.stringify(block.startingResources).includes("21"));
check("blokus corners", JSON.stringify(block.remindersText).includes("corners"));

const tenby = games.enrich.tenby;
check("tenby resident", JSON.stringify(tenby.startingResources).includes("2 resident"));
check("tenby ten rounds", JSON.stringify(tenby.remindersText).includes("10"));

const pooh = games.enrich["winnie-the-pooh-serious-detective"];
check("pooh case 1", JSON.stringify(pooh.firstGameSetup).includes("Case No. 1"));
check("pooh do not shuffle", JSON.stringify(pooh.commonMistakes).includes("Do not shuffle"));
check("pooh location side", JSON.stringify(pooh.commonMistakes).includes("starting side"));
check("camel three plus", JSON.stringify(camel.startingResources).includes("3 or more"));
check("camel fennec", JSON.stringify(camel.commonMistakes).includes("fennec and the palm tree"));
check("parks player board", JSON.stringify(parks.startingResources).includes("your player board"));
check("rebel recommends hourglass", JSON.stringify(rebel.remindersText).includes("recommends") && !JSON.stringify(rebel.commonMistakes).includes("Final round only"));
check("fire tower old wind", JSON.stringify(tower.commonMistakes).includes("opening roll"));

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
check("version 119", sw.includes('var VERSION = "2026.11.21.119";'));
check("no stale 118 in the worker", !sw.includes("2026.11.21.118"));

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("teach batch mine 20 ok");
