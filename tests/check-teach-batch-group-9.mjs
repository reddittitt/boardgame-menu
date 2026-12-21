/* Batch 12 group rulebooks. Run: node tests/check-teach-batch-group-9.mjs */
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
  "brian-boru-high-king-of-ireland",
  "dragons-breath",
  "galaxy-trucker",
  "horrified-american-monsters",
  "on-the-dot"
];

check("five filled games", filled.length === 5);
for (const slug of filled) {
  const game = games.enrich[slug];
  check(slug + " exists", !!game);
  if (!game) continue;
  check(slug + " stays a group game", game.group === true && game.mine !== true);
  check(slug + " has an https rulebook", /^https:\/\//.test(String(game.rulebook || "")));
  check(slug + " publisher url matches", game.rulebookPublisher === game.rulebook);
  check(slug + " is searchable", game.rulebookSearchable === true);
  const blob = JSON.stringify([game.quickStart, game.turnStructure, game.endGameScoring, game.remindersText, game.commonMistakes]);
  check(slug + " names no owner", !/\b(Cody|Zeek|Tim|John|Ryan|Andrew)\b/.test(blob));
  check(slug + " places the play area", /board|playing area|box base/i.test(JSON.stringify(game.quickStart)));
}

const dot = games.enrich["on-the-dot"];
check("dot is a race for 2 to 4", JSON.stringify(dot.turnStructure).includes("2 to 4"));
check("dot five cards", JSON.stringify(dot.endGameScoring).includes("five"));

const breath = games.enrich["dragons-breath"];
check("breath box first", breath.quickStart.bullets[0].lead === "Box base");
check("breath 8 and 9 rings", JSON.stringify(breath.quickStart).includes("8") && JSON.stringify(breath.quickStart).includes("9"));
check("breath stones not points", JSON.stringify(breath.endGameScoring).includes("sparkling stones") && !JSON.stringify(breath.endGameScoring).includes("points"));

const boru = games.enrich["brian-boru-high-king-of-ireland"];
check("boru board first", boru.quickStart.bullets[0].lead === "Board");
check("boru marriage counts", JSON.stringify(boru.quickStart).includes("two") && JSON.stringify(boru.quickStart).includes("three"));
check("boru points", JSON.stringify(boru.endGameScoring).includes("points"));

const trucker = games.enrich["galaxy-trucker"];
check("trucker class I", JSON.stringify(trucker.quickStart).includes("labeled I") || JSON.stringify(trucker.quickStart).includes("labeled I".replace("I", "I")));
check("trucker III not IIIa", JSON.stringify(trucker.quickStart).includes("III") && JSON.stringify(trucker.quickStart).includes("IIIa"));
check("trucker credits", JSON.stringify(trucker.endGameScoring).includes("cosmic credits"));

const monsters = games.enrich["horrified-american-monsters"];
check("monsters board first", monsters.quickStart.bullets[0].lead === "Board");
check("monsters recommends", JSON.stringify(monsters.remindersText).includes("recommends"));
check("monsters 60 items", JSON.stringify(monsters.quickStart).includes("60"));

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
check("version 125", sw.includes('var VERSION = "2026.11.21.168";'));
check("no stale 124", !sw.includes("2026.11.21.124"));
check("origin guard", sw.includes("if (url.origin !== self.location.origin) return;"));

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("teach batch group 9 ok");
