/* Batch 8 owned polish. Run: node tests/check-teach-batch-mine-23.mjs
   This file does not contact YouTube. The title and channel were confirmed
   with oEmbed before they were written into the catalog. */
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

const blank = games.enrich["blank-slate"];
const video = blank && blank.howToPlayVideo;
check("blank slate stays owned", !!blank && blank.mine === true);
check("blank slate video url", video && video.url === "https://www.youtube.com/watch?v=om_O_8KAo2E");
check("blank slate video title", video && video.title === "Blank Slate - How To Play");
check("blank slate video channel", video && video.channel === "Watch It Played");
check("blank slate rulebook indexed", !!(blank.rulebook && blank.rulebookSearchable === true));
check("blank slate still scores 25", typeof blank.scoringSummary === "string" && blank.scoringSummary.includes("25"));
check("blank slate now has a teach script", !!(blank && blank.teachingScript && Array.isArray(blank.teachingScript.bullets)));

const mythic = games.enrich["mythic-mischief"];
const mistakes = JSON.stringify(mythic && mythic.commonMistakes);
check("mythic stays owned", !!mythic && mythic.mine === true);
check("mythic cannot stop", mistakes.includes("cannot stop on their space"));
check("mythic tomekeeper", mistakes.includes("may not move through the Tomekeeper"));
check("mythic bookshelves", mistakes.includes("may not move through Bookshelves"));
check("mythic cut off", mistakes.includes("never be completely cut off"));
check("mythic old first game kept", JSON.stringify(mythic.firstGameSetup).includes("does not recommend"));
check("mythic names no owner", !/\b(Cody|Zeek|Tim|John|Ryan|Andrew)\b/.test(mistakes));

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
check("version 121", sw.includes('var VERSION = "2026.11.21.183";'));
check("no stale 120", !sw.includes("2026.11.21.120"));

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("teach batch mine 23 ok");
