/* Batch 9 group polish. Run: node tests/check-teach-batch-group-6.mjs */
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
  "bugs-in-the-kitchen",
  "diamant",
  "dixit-journey",
  "fun-facts",
  "illusion",
  "jungle-speed",
  "loopin-louie",
  "monza",
  "pictures",
  "pit",
  "rack-o",
  "rhino-hero",
  "tapple",
  "the-mind",
  "yahtzee"
];

check("fifteen group games", filled.length === 15);
for (const slug of filled) {
  const game = games.enrich[slug];
  check(slug + " exists", !!game);
  if (!game) continue;
  check(slug + " stays a group game", game.group === true && game.mine !== true);
  const blob = JSON.stringify([
    game.startingResources,
    game.remindersText,
    game.commonMistakes,
    game.firstGameSetup,
    game.endGameScoring
  ]);
  check(slug + " names no owner", !/\b(Cody|Zeek|Tim|John|Ryan|Andrew)\b/.test(blob));
}

const mind = games.enrich["the-mind"];
check("mind two players", JSON.stringify(mind.startingResources).includes("2 players"));
check("mind recommends", JSON.stringify(mind.firstGameSetup).includes("recommends"));
check("mind lowest", JSON.stringify(mind.remindersText).includes("lowest card"));

const bugs = games.enrich["bugs-in-the-kitchen"];
check("bugs five", JSON.stringify(bugs.startingResources).includes("five bug tokens"));
check("bugs grown-up", JSON.stringify(bugs.firstGameSetup).includes("grown-up"));
check("bugs two players", JSON.stringify(bugs.startingResources).includes("two players"));

const rhino = games.enrich["rhino-hero"];
check("rhino five", JSON.stringify(rhino.startingResources).includes("five"));
check("rhino seven", JSON.stringify(rhino.startingResources).includes("seven"));

const pit = games.enrich.pit;
check("pit three suits", JSON.stringify(pit.startingResources).includes("three complete suits"));
check("pit 500", JSON.stringify(pit.remindersText).includes("500 points"));
check("pit bear", JSON.stringify(pit.commonMistakes).includes("Bear"));

const rack = games.enrich["rack-o"];
check("rack 50", JSON.stringify(rack.startingResources).includes("1 to 50"));
check("rack 40", JSON.stringify(rack.startingResources).includes("1 to 40"));
check("rack slot", JSON.stringify(rack.remindersText).includes("same slot") || JSON.stringify(rack.remindersText).includes("slot the old card"));

const yahtzee = games.enrich.yahtzee;
check("yahtzee 13", JSON.stringify(yahtzee.remindersText).includes("13 rounds"));
check("yahtzee 63", JSON.stringify(yahtzee.remindersText).includes("63"));
check("yahtzee zero", JSON.stringify(yahtzee.commonMistakes).includes("zero"));

const dixit = games.enrich["dixit-journey"];
check("dixit 30", JSON.stringify(dixit.endGameScoring).includes("30 points"));
check("dixit sourced setup", !!(dixit.quickStart && dixit.turnStructure && dixit.quickStart.bullets && dixit.quickStart.bullets.length));

const pictures = games.enrich.pictures;
check("pictures five rounds", JSON.stringify(pictures.remindersText).includes("5 rounds"));
check("pictures nine cubes", JSON.stringify(pictures.remindersText).includes("9 color cubes"));

const facts = games.enrich["fun-facts"];
check("facts eight", JSON.stringify(facts.startingResources).includes("8"));
check("facts no sharing", JSON.stringify(facts.remindersText).includes("cannot share"));

const jungle = games.enrich["jungle-speed"];
check("jungle totem", JSON.stringify(jungle.startingResources).includes("totem"));
check("jungle one hand", JSON.stringify(jungle.remindersText).includes("one hand"));
check("jungle old teach kept", !!jungle.teachingScript);

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
check("version 123", sw.includes('var VERSION = "2026.11.21.234";'));
check("no stale 122", !sw.includes("2026.11.21.122"));

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("teach batch group 6 ok");
