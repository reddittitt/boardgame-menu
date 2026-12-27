/* Batch 10 group rulebooks. Run: node tests/check-teach-batch-group-7.mjs */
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
  "alibis",
  "anomia-party-edition",
  "garden-guests",
  "hummingbirds",
  "jenga-maker",
  "snailed-it"
];
const linkedOnly = ["doomlings", "forbidden-bridge"];

check("six filled games", filled.length === 6);
for (const slug of filled.concat(linkedOnly)) {
  const game = games.enrich[slug];
  check(slug + " exists", !!game);
  if (!game) continue;
  check(slug + " stays a group game", game.group === true && game.mine !== true);
  check(slug + " has an https rulebook", /^https:\/\//.test(String(game.rulebook || "")));
  check(slug + " publisher url matches", game.rulebookPublisher === game.rulebook);
  const blob = JSON.stringify([
    game.quickStart,
    game.turnStructure,
    game.endGameScoring,
    game.remindersText,
    game.commonMistakes
  ]);
  check(slug + " names no owner", !/\b(Cody|Zeek|Tim|John|Ryan|Andrew)\b/.test(blob));
}

const anomia = games.enrich["anomia-party-edition"];
check("anomia suggests", JSON.stringify(anomia.remindersText).includes("suggests"));
check("anomia most cards", JSON.stringify(anomia.endGameScoring).includes("most cards"));

const jenga = games.enrich["jenga-maker"];
check("jenga three builds", JSON.stringify(jenga.endGameScoring).includes("three builds"));
check("jenga other ways", JSON.stringify(jenga.remindersText).includes("2-player mode"));

const snailed = games.enrich["snailed-it"];
check("snailed points", JSON.stringify(snailed.endGameScoring).includes("points"));
check("snailed may agree", JSON.stringify(snailed.remindersText).includes("may agree"));

const garden = games.enrich["garden-guests"];
check("garden board first", garden.quickStart.bullets[0].lead === "Board" && garden.quickStart.bullets[0].text === "Place the board on the table in between all of the players." && garden.quickStart.bullets[0].source.page === 2 && garden.quickStart.bullets[0].source.query === "Place the board on the table in between all of the players");
check("garden seven cards", JSON.stringify(garden.quickStart).includes("draws 7"));
check("garden silence", JSON.stringify(garden.commonMistakes).includes("not allowed to consult"));

const birds = games.enrich.hummingbirds;
check("birds points", JSON.stringify(birds.endGameScoring).includes("points"));
check("birds suggests", JSON.stringify(birds.remindersText).includes("suggests"));

const alibis = games.enrich.alibis;
check("alibis two or three", JSON.stringify(alibis.remindersText).includes("2 or 3 players"));
check("alibis heat", JSON.stringify(alibis.endGameScoring).includes("heat"));

check("doomlings has no invented setup", !games.enrich.doomlings.quickStart && !games.enrich.doomlings.turnStructure);
check("forbidden bridge sourced setup", !!(games.enrich["forbidden-bridge"].quickStart && games.enrich["forbidden-bridge"].quickStart.bullets && games.enrich["forbidden-bridge"].quickStart.bullets.length));

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
check("version 124", sw.includes('var VERSION = "2026.11.21.197";'));
check("no stale 123", !sw.includes("2026.11.21.123"));
check("origin guard", sw.includes("if (url.origin !== self.location.origin) return;"));

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("teach batch group 7 ok");
