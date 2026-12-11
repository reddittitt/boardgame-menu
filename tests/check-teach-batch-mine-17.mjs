/* Batch 1 content fill: Cody-owned games that were missing How you win or Set up
   and had an official rulebook that could be read. Run: node tests/check-teach-batch-mine-17.mjs */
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

const filled = ["jibber-jabble", "radlands", "square-one"];
const stillShells = ["growing-grounds", "candy-land-bluey", "magical-athlete-second-wind", "mountain-goats-legacy"];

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
  for (const key of Object.keys(value)) {
    if (/^\d+$/.test(key) || key === "*") walk(value[key], visit);
  }
}

check("three games in this batch", filled.length === 3);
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
  check(slug + " turn", !contentIsEmpty(game.turnStructure));
  check(slug + " end", !contentIsEmpty(game.endOfGame));
  check(slug + " scoring", !contentIsEmpty(game.endGameScoring));
  check(slug + " mistakes", !contentIsEmpty(game.commonMistakes));
  check(slug + " reminders", !contentIsEmpty(game.remindersText));
  check(slug + " glossary", Array.isArray(game.rulesGlossary) && game.rulesGlossary.every((row) => row.term && row.desc));
  check(slug + " not pending", game.rulesStatus !== "pending");
  let sourced = 0;
  const fields = ["teachingScript", "quickStart", "setupByPlayerCount", "playerCountSetup", "turnStructure", "endOfGame", "endGameScoring", "commonMistakes", "firstGameSetup", "remindersText", "startingResources"];
  for (const field of fields) walk(game[field], (row) => { if (row.source) sourced += 1; });
  check(slug + " has no rulebook chip without an index", sourced === 0);
  const blob = JSON.stringify(fields.map((field) => game[field]));
  check(slug + " names no owner", !/\b(Cody|Zeek|Tim|John|Ryan|Andrew)\b/.test(blob));
}

const jab = games.enrich["jibber-jabble"];
check("jibber id", jab.bggId === "466909");
check("jibber rulebook url", jab.rulebook === "https://assets.allplay.com/board-games-jibber-jabble-rulebook-link.pdf");
check("jibber rank", JSON.stringify(jab.scoringSummary).includes("Legendary Letterer") && JSON.stringify(jab.endGameScoring).includes("Dizzy Dabbler"));

const rad = games.enrich.radlands;
check("radlands id", rad.bggId === "329082");
check("radlands rulebook", rad.rulebook === "https://cdn.shopify.com/s/files/1/0246/2190/8043/files/Radlands_Rulebook_Booklet_2.1.pdf");
check("radlands first camps", JSON.stringify(rad.firstGameSetup).includes("Arcade, Victory Totem, and Mercenary Camp") && JSON.stringify(rad.firstGameSetup).includes("Garage, Railgun, and Supply Depot"));
check("radlands draw", JSON.stringify(rad.endOfGame).includes("draw"));
check("radlands expansion untouched", (rad.expansions || []).some((exp) => String(exp.bggId) === "422233" && exp.rulebook === "https://roxley.com/radlands-rulebook"));

const square = games.enrich["square-one"];
check("square one id", square.bggId === "416232");
check("square one rulebook", square.rulebook === "https://drive.google.com/uc?export=download&id=1DiIlx_Ovy4wTDDMOcUjAt8z1S28Uqqo9");
const counts = square.setupByPlayerCount || {};
check("square one black decks", JSON.stringify(counts["2"]).includes("14") && JSON.stringify(counts["3"]).includes("16") && JSON.stringify(counts["4"]).includes("20") && JSON.stringify(counts["1"]).includes("12"));
check("square one no invented first game", contentIsEmpty(square.firstGameSetup));

for (const slug of stillShells) {
  const game = games.enrich[slug];
  check(slug + " still has no how you win", contentIsEmpty(game.scoringSummary) && contentIsEmpty(game.endGameScoring));
  check(slug + " still has no set up", contentIsEmpty(game.quickStart) && contentIsEmpty(game.setupByPlayerCount) && contentIsEmpty(game.playerCountSetup));
  check(slug + " still has no teach", contentIsEmpty(game.teachingScript));
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("teach batch mine 17 ok");
