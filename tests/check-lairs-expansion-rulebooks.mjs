/* Lairs expansion rulebooks stay official links, with the Adventurer's Pack spoiler note visible.
   node tests/check-lairs-expansion-rulebooks.mjs */
import { execSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];
function check(name, ok) {
  if (!ok) failures.push(name);
  console.log((ok ? "ok " : "FAIL ") + name);
}

const baseRulebook = "https://www.kidstablebg.com/_files/ugd/69e02c_1d9103e6b9d049e2ab142a8f1892b607.pdf";
const packUrl = "https://gamers-hq.de/media/pdf/3c/ac/78/LRS_rules_AdventurersPack_v1-2_web.pdf";
const deeperUrl = "https://www.kidstablebg.com/_files/ugd/69e02c_2b2c37b116bf46f889050443604dfca5.pdf";
const packNote = "If you read them now, you will spoil the surprises for yourself, and probably be a little confused as well. Wait until you\u2019ve opened everything in the right order.";

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const open = html.indexOf(">", html.indexOf('<script id="games-json"')) + 1;
const data = JSON.parse(html.slice(open, html.indexOf("</script>", open)));
const lairs = data.enrich.lairs;

check("base rulebook is official v1.2", lairs.rulebook === baseRulebook);
check("exactly two extra essentials", Array.isArray(lairs.extraEssentials) && lairs.extraEssentials.length === 2);
const pack = lairs.extraEssentials && lairs.extraEssentials[0];
const deeper = lairs.extraEssentials && lairs.extraEssentials[1];
check("Adventurer's Pack label, url, and kind",
  !!pack && pack.label === "Adventurer's Pack" && pack.url === packUrl && pack.kind === "rulebook");
check("Adventurer's Pack spoiler note", !!pack && pack.note === packNote && pack.note.includes("\u2019") && !pack.note.includes("you've"));
check("Deeper Dungeons label, url, and kind",
  !!deeper && deeper.label === "Deeper Dungeons" && deeper.url === deeperUrl && deeper.kind === "rulebook" && !deeper.note);

const renderAt = html.indexOf("function renderEssentialLinks");
const renderEnd = html.indexOf("function renderEssentialNotes", renderAt);
const renderFn = html.slice(renderAt, renderEnd);
const notesAt = html.indexOf("function renderEssentialNotes");
const notesEnd = html.indexOf("\n  var appEl", notesAt);
const notesFn = html.slice(notesAt, notesEnd);
const linkAt = html.indexOf("function renderEssentialLink");
const linkFn = html.slice(linkAt, html.indexOf("function isYouTubeUrl", linkAt));
check("kind rulebook sets data-check",
  linkFn.includes('data-check="rulebook"') &&
  renderFn.includes('String(item.kind || "") === "rulebook"'));
check("renders a visible note from extraEssentials",
  notesFn.includes("item.note") &&
  notesFn.includes('class="essential-note"') &&
  notesFn.includes('class="essential-notes"') &&
  !notesFn.includes("essential-notes\" hidden") &&
  renderFn.includes("renderEssentialNotes(game)") &&
  renderFn.includes('class="essential-links"') &&
  renderFn.includes("+ notes"));
check("no publisher-site link", !html.includes("View on publisher site"));

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const fetchAt = sw.indexOf('self.addEventListener("fetch"');
const respondAt = sw.indexOf("respondWith", fetchAt);
const originAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
check("other origins return before respondWith", fetchAt > 0 && originAt > fetchAt && originAt < respondAt);

const added = execSync("git diff --name-only --diff-filter=A origin/main && git ls-files --others --exclude-standard", {
  cwd: root,
  encoding: "utf8"
});
const pdfs = added.split("\n").map((name) => name.trim()).filter((name) => /\.pdf$/i.test(name));
check("no new pdf in the diff", pdfs.length === 0);

if (failures.length) {
  console.error(failures.length + " failed");
  process.exit(1);
}
console.log("check-lairs-expansion-rulebooks ok");
