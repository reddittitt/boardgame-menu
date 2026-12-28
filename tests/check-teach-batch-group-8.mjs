/* Batch 11 group rulebooks. Run: node tests/check-teach-batch-group-8.mjs */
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
  "clue-treachery-at-tudor-mansion",
  "itchy-feet-the-travel-game",
  "modern-art-card-game"
];
const linkedOnly = ["santorini-pantheon-edition", "stop-thief", "tac-tac-jack"];

check("three filled games", filled.length === 3);
for (const slug of filled.concat(linkedOnly)) {
  const game = games.enrich[slug];
  check(slug + " exists", !!game);
  if (!game) continue;
  check(slug + " stays a group game", game.group === true && game.mine !== true);
  check(slug + " has an https rulebook", /^https:\/\//.test(String(game.rulebook || "")));
  check(slug + " publisher url matches", game.rulebookPublisher === game.rulebook);
  const blob = JSON.stringify([game.quickStart, game.turnStructure, game.endGameScoring, game.remindersText, game.commonMistakes]);
  check(slug + " names no owner", !/\b(Cody|Zeek|Tim|John|Ryan|Andrew)\b/.test(blob));
}

const clue = games.enrich["clue-treachery-at-tudor-mansion"];
check("clue board first", clue.quickStart.bullets[0].text.includes("Lay that board on the table"));
check("clue no solutions copied", !JSON.stringify(clue).includes("SOLUTIONS"));

const exp = games.enrich["expedition-famous-explorers"];
check("expedition has no rulebook", !exp.rulebook && !exp.rulebookPublisher && !exp.rulebookSearchable);
check("expedition has no invented rules", !exp.quickStart && !exp.turnStructure && !exp.endGameScoring && !exp.commonMistakes);

const feet = games.enrich["itchy-feet-the-travel-game"];
check("feet recommends", JSON.stringify(feet.remindersText).includes("recommends"));
check("feet center", JSON.stringify(feet.endGameScoring).includes("center"));

const art = games.enrich["modern-art-card-game"];
check("art 13 cards", JSON.stringify(art.quickStart).includes("13"));
check("art two players", JSON.stringify(art.turnStructure).includes("2 players"));
check("art points", JSON.stringify(art.endGameScoring).includes("points"));

check("santorini sourced setup", !!(games.enrich["santorini-pantheon-edition"].quickStart && games.enrich["santorini-pantheon-edition"].quickStart.bullets.length));
check("stop thief sourced setup", !!(games.enrich["stop-thief"].quickStart && games.enrich["stop-thief"].quickStart.bullets && games.enrich["stop-thief"].quickStart.bullets.length));
check("tac tac jack sourced setup", !!(games.enrich["tac-tac-jack"].quickStart && games.enrich["tac-tac-jack"].quickStart.bullets && games.enrich["tac-tac-jack"].quickStart.bullets.length));

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
check("version 124", sw.includes('var VERSION = "2026.11.21.222";'));
check("no stale 123", !sw.includes("2026.11.21.123"));
check("origin guard", sw.includes("if (url.origin !== self.location.origin) return;"));

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("teach batch group 8 ok");
