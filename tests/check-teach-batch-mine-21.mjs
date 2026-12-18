/* Batch 6 owned polish. Run: node tests/check-teach-batch-mine-21.mjs */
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
  "container",
  "deep-regrets",
  "harvest",
  "inkling",
  "kinfire-delve-vainglorys-grotto",
  "mycelia-2024",
  "night-at-the-zoo",
  "ostia-mariner-edition",
  "paladins-of-the-west-kingdom",
  "soar"
];

function contentIsEmpty(value) {
  if (value == null || value === "") return true;
  if (typeof value === "string") return !value.trim();
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === "object") {
    if (value.lead && String(value.lead).trim()) return false;
    if (value.text && String(value.text).trim()) return false;
    if (Array.isArray(value.bullets) && value.bullets.length) return false;
    return true;
  }
  return true;
}

check("ten games in this batch", filled.length === 10);
for (const slug of filled) {
  const game = games.enrich[slug];
  check(slug + " exists", !!game);
  if (!game) continue;
  check(slug + " stays Cody-owned", game.mine === true);
  check(slug + " keeps its teaching script", !contentIsEmpty(game.teachingScript));
  check(slug + " has starting resources", !contentIsEmpty(game.startingResources));
  check(slug + " has reminders", !contentIsEmpty(game.remindersText));
  const blob = JSON.stringify([game.startingResources, game.remindersText, game.firstGameSetup, game.rulesGlossary]);
  check(slug + " names no owner", !/\b(Cody|Zeek|Tim|John|Ryan|Andrew)\b/.test(blob));
}

const soar = games.enrich.soar;
check("soar three ships", JSON.stringify(soar.startingResources).includes("3 ships"));
check("soar remove three", JSON.stringify(soar.remindersText).includes("remove 3"));
check("soar no first game", contentIsEmpty(soar.firstGameSetup));

const ink = games.enrich.inkling;
check("inkling eight", JSON.stringify(ink.startingResources).includes("8 ink"));
check("inkling seven guesses", JSON.stringify(ink.remindersText).includes("7"));

const zoo = games.enrich["night-at-the-zoo"];
check("zoo moons", JSON.stringify(zoo.startingResources).includes("6"));
check("zoo one symbol", JSON.stringify(zoo.remindersText).includes("only one"));

const deep = games.enrich["deep-regrets"];
check("deep monday", JSON.stringify(deep.startingResources).includes("Monday"));
check("deep tuesday", JSON.stringify(deep.startingResources).includes("Tuesday"));
check("deep first day", JSON.stringify(deep.remindersText).includes("first day"));

const harvest = games.enrich.harvest;
check("harvest recommends draft", JSON.stringify(harvest.firstGameSetup).includes("recommends"));
check("harvest bucket", JSON.stringify(harvest.startingResources).includes("bucket"));
check("harvest gairy", JSON.stringify(harvest.remindersText).includes("recommends"));

const kin = games.enrich["kinfire-delve-vainglorys-grotto"];
check("kinfire eight cards", JSON.stringify(kin.startingResources).includes("8 cards"));
check("kinfire hard mode", JSON.stringify(kin.startingResources).includes("does not recommend"));

const myc = games.enrich["mycelia-2024"];
check("mycelia five mats", JSON.stringify(myc.startingResources).includes("5 mats"));
check("mycelia shorter offer", JSON.stringify(myc.remindersText).includes("shorter game"));

const box = games.enrich.container;
check("container twenty", JSON.stringify(box.startingResources).includes("$20"));
check("container not your own", JSON.stringify(box.remindersText).includes("never buy or ship your own"));

const ostia = games.enrich["ostia-mariner-edition"];
check("ostia nine", JSON.stringify(ostia.startingResources).includes("9 corbitas"));
check("ostia administrate", JSON.stringify(ostia.remindersText).includes("administrate"));

const pal = games.enrich["paladins-of-the-west-kingdom"];
check("paladins twelve", JSON.stringify(pal.startingResources).includes("12 paladin"));
check("paladins rounds", JSON.stringify(pal.remindersText).includes("7 rounds"));
check("paladins old favour kept", JSON.stringify(pal.commonMistakes).includes("once per Round"));

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
check("version 119", sw.includes('var VERSION = "2026.11.21.130";'));
check("no stale 118", !sw.includes("2026.11.21.118"));

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("teach batch mine 21 ok");
