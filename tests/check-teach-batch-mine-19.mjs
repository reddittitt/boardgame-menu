/* Batch 4 owned polish: Cody-owned games that already had a teaching script
   and were missing First game, common mistakes, reminders, starting resources,
   or a glossary. Run: node tests/check-teach-batch-mine-19.mjs */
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
  "agent-avenue",
  "cozy-stickerville",
  "got-five",
  "hypothetically",
  "just-one",
  "magic-maze-pocket",
  "magical-athlete",
  "money",
  "skip-bo",
  "so-clover",
  "spot-it",
  "survive-the-island",
  "tacta",
  "toy-battle",
  "wingspan-pocket"
];
const noFirstGame = ["just-one", "magical-athlete", "survive-the-island"];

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

check("fifteen games in this batch", filled.length === 15);
for (const slug of filled) {
  const game = games.enrich[slug];
  check(slug + " exists", !!game);
  if (!game) continue;
  check(slug + " stays Cody-owned", game.mine === true);
  const script = game.teachingScript;
  check(slug + " keeps its teaching script", !contentIsEmpty(script));
  const added = ["startingResources", "remindersText", "commonMistakes", "rulesGlossary"].filter((key) => !contentIsEmpty(game[key]));
  check(slug + " filled at least one polish field", added.length >= 1);
  const blob = JSON.stringify([game.startingResources, game.remindersText, game.commonMistakes, game.rulesGlossary, game.firstGameSetup]);
  check(slug + " names no owner", !/\b(Cody|Zeek|Tim|John|Ryan|Andrew)\b/.test(blob));
}

for (const slug of noFirstGame) {
  check(slug + " has no invented first game", contentIsEmpty(games.enrich[slug].firstGameSetup));
}

const just = games.enrich["just-one"];
check("just one two easels", JSON.stringify(just.startingResources).includes("two easels"));
check("just one wrong guess", JSON.stringify(just.commonMistakes).includes("next card"));
check("just one glossary", just.rulesGlossary.some((row) => row.term === "Mystery word" && row.desc));

const skip = games.enrich["skip-bo"];
check("skip-bo stock", JSON.stringify(skip.startingResources).includes("30") && JSON.stringify(skip.startingResources).includes("20"));
check("skip-bo short", JSON.stringify(skip.remindersText).includes("10"));
check("skip-bo glossary filled", skip.rulesGlossary.every((row) => row.term && row.desc) && skip.rulesGlossary.some((row) => row.term === "Stock pile"));

const spot = games.enrich["spot-it"];
check("spot it shared deck", JSON.stringify(spot.startingResources).includes("55"));
check("spot it colour", JSON.stringify(spot.remindersText).includes("colour"));

const hypo = games.enrich.hypothetically;
check("hypothetically tokens", JSON.stringify(hypo.startingResources).includes("25"));
check("hypothetically six", JSON.stringify(hypo.remindersText).includes("6"));

const toy = games.enrich["toy-battle"];
check("toy battle racks", JSON.stringify(toy.startingResources).includes("3") && JSON.stringify(toy.startingResources).includes("4"));
check("toy battle glossary", toy.rulesGlossary.every((row) => row.term && row.desc) && JSON.stringify(toy.rulesGlossary).includes("headquarters"));

const cozy = games.enrich["cozy-stickerville"];
check("cozy happiness", JSON.stringify(cozy.startingResources).includes("2 happiness"));
check("cozy catalog", JSON.stringify(cozy.remindersText).includes("1 through 57"));

const wing = games.enrich["wingspan-pocket"];
check("wingspan six cards", JSON.stringify(wing.startingResources).includes("6"));
check("wingspan equal turns", JSON.stringify(wing.remindersText).includes("same number of turns"));

const tacta = games.enrich.tacta;
check("tacta eighteen", JSON.stringify(tacta.startingResources).includes("18"));
check("tacta one card", JSON.stringify(tacta.remindersText).includes("one card"));

const five = games.enrich["got-five"];
check("got five stand", JSON.stringify(five.startingResources).includes("stand"));
check("got five call", JSON.stringify(five.remindersText).includes("Got Five"));

const money = games.enrich.money;
check("money fake", JSON.stringify(money.startingResources).includes("0-value"));
check("money bands", JSON.stringify(money.remindersText).includes("200"));

const clover = games.enrich["so-clover"];
check("clover spectator", clover.rulesGlossary.some((row) => row.term === "Spectator" && String(row.desc).includes("cannot communicate")));
check("clover pair", clover.rulesGlossary.some((row) => row.term === "Pair"));

const agent = games.enrich["agent-avenue"];
check("agent black market", JSON.stringify(agent.startingResources).includes("black market"));
check("agent redraws", JSON.stringify(agent.remindersText).includes("4 times"));

const maze = games.enrich["magic-maze-pocket"];
check("maze app", JSON.stringify(maze.remindersText).includes("regular timer"));
check("maze card 1", JSON.stringify(maze.startingResources).includes("Card 1"));

const magic = games.enrich["magical-athlete"];
check("magical die", JSON.stringify(magic.startingResources).includes("die"));
check("magical main move", JSON.stringify(magic.commonMistakes).includes("main move") && JSON.stringify(magic.rulesGlossary).includes("Main move"));

const survive = games.enrich["survive-the-island"];
check("survive colors", JSON.stringify(survive.startingResources).includes("10") && JSON.stringify(survive.startingResources).includes("20"));
check("survive volcano", JSON.stringify(survive.commonMistakes).includes("0"));
check("survive glossary filled", survive.rulesGlossary.every((row) => row.term && row.desc));

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
check("version 119", sw.includes('var VERSION = "2026.11.21.135";'));
check("no stale 118 in the worker", !sw.includes("2026.11.21.118"));

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("teach batch mine 19 ok");
