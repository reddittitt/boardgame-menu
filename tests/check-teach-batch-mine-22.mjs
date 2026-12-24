/* Batch 7 owned polish. Run: node tests/check-teach-batch-mine-22.mjs */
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
  "a-gest-of-robin-hood",
  "chronicles-of-crime",
  "gruntz",
  "men-nefer",
  "monkey-palace",
  "moonrakers",
  "my-lil-everdell",
  "mythic-mischief",
  "point-salad",
  "root",
  "sea-salt-and-paper-includes-expansions-extra-salt-and-extra-pepper",
  "the-old-kings-crown",
  "thunder-road-vendetta-maximum-chrome",
  "vegetable-stock",
  "wingspan-asia"
];

function contentIsEmpty(value) {
  if (value == null || value === "") return true;
  if (typeof value === "string") return !value.trim();
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === "object") {
    const keys = Object.keys(value);
    const countKeyed = keys.length && keys.every((key) => /^\d+$/.test(key) || key === "*");
    if (countKeyed) return !keys.some((key) => !contentIsEmpty(value[key]));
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
  const blob = JSON.stringify(game);
  check(slug + " names no owner", !/\b(Cody|Zeek|Tim|John|Ryan|Andrew)\b/.test(blob));
}

const gruntz = games.enrich.gruntz;
check("gruntz three units", JSON.stringify(gruntz.startingResources).includes("3 units"));
check("gruntz moves first", JSON.stringify(gruntz.remindersText).includes("before any Deploy"));
check("gruntz control points", JSON.stringify(gruntz.commonMistakes).includes("Control Points"));

const palace = games.enrich["monkey-palace"];
check("palace board 1", JSON.stringify(palace.startingResources).includes("Player Board 1"));
check("palace old arch kept", JSON.stringify(palace.commonMistakes).includes("directly on top of another arch"));

const lil = games.enrich["my-lil-everdell"];
check("lil three friends", JSON.stringify(lil.startingResources).includes("3 matching Friends"));
check("lil four rounds", JSON.stringify(lil.teachingScript).includes("4 rounds"));
check("lil younger option", JSON.stringify(lil.startingResources).includes("may add"));

const men = games.enrich["men-nefer"];
check("men food order", JSON.stringify(men.startingResources).includes("1st, 2nd, 3rd, and 4th"));
check("men era one", JSON.stringify(men.remindersText).includes("Skip the Flood"));
check("men old zero kept", JSON.stringify(men.commonMistakes).includes("never fall back behind the 0 space"));

const asia = games.enrich["wingspan-asia"];
check("asia eight cubes", JSON.stringify(asia.startingResources).includes("8 action cubes"));
check("asia duet two", JSON.stringify(asia.remindersText).includes("exactly 2 players"));

const rootGame = games.enrich.root;
check("root two players", JSON.stringify(rootGame.startingResources).includes("At 2 players"));
check("root three cards", JSON.stringify(rootGame.startingResources).includes("draws 3"));

const salt = games.enrich["sea-salt-and-paper-includes-expansions-extra-salt-and-extra-pepper"];
check("salt seven", JSON.stringify(salt.remindersText).includes("7 or more"));
check("salt four mermaids", JSON.stringify(salt.remindersText).includes("4 mermaids"));

const mythic = games.enrich["mythic-mischief"];
check("mythic not recommended", JSON.stringify(mythic.firstGameSetup).includes("does not recommend"));
check("mythic second team", JSON.stringify(mythic.startingResources).includes("1 Tome per player"));

const thunder = games.enrich["thunder-road-vendetta-maximum-chrome"];
check("thunder three cars", JSON.stringify(thunder.startingResources).includes("3 cars"));
check("thunder familiar", JSON.stringify(thunder.remindersText).includes("good idea"));

const gest = games.enrich["a-gest-of-robin-hood"];
check("gest secret", JSON.stringify(gest.startingResources).includes("secret"));
check("gest one space", JSON.stringify(gest.remindersText).includes("at most one space"));

const veg = games.enrich["vegetable-stock"];
check("veg two or three", JSON.stringify(veg.startingResources).includes("2 or 3-player"));
check("veg old leftover kept", JSON.stringify(veg.remindersText).includes("The card nobody took"));
check("veg six rounds", JSON.stringify(veg.remindersText).includes("6 rounds"));

const moon = games.enrich.moonrakers;
check("moon two credits", JSON.stringify(moon.startingResources).includes("2 Credits"));
check("moon secret", JSON.stringify(moon.remindersText).includes("stays secret"));

const crime = games.enrich["chronicles-of-crime"];
check("crime tutorial", JSON.stringify(crime.teachingScript).includes("tutorial"));
check("crime old scene kept", JSON.stringify(crime.commonMistakes).includes("Not every card you pick at a scene is a clue."));

const crown = games.enrich["the-old-kings-crown"];
check("crown recommended", JSON.stringify(crown.remindersText).includes("recommended length"));
check("crown six cards", JSON.stringify(crown.startingResources).includes("six cards"));

const salad = games.enrich["point-salad"];
check("salad suggests", JSON.stringify(salad.remindersText).includes("suggests"));
check("salad old draft kept", JSON.stringify(salad.remindersText).includes("You draft one point card or two veggies"));

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
check("version 120", sw.includes('var VERSION = "2026.11.21.181";'));
check("no stale 119", !sw.includes("2026.11.21.119"));

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("teach batch mine 22 ok");
