/* Host the static Lairs app at /play/lairs/ and keep existing Lairs page data.
   node tests/check-play-lairs.mjs */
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

const playIndex = path.join(root, "play/lairs/index.html");
const playNext = path.join(root, "play/lairs/_next");
check("play/lairs/index.html exists", fs.existsSync(playIndex));
check("play/lairs/_next exists", fs.existsSync(playNext) && fs.statSync(playNext).isDirectory());
check(".nojekyll exists", fs.existsSync(path.join(root, ".nojekyll")));

const playHtml = fs.existsSync(playIndex) ? fs.readFileSync(playIndex, "utf8") : "";
check("play index uses /play/lairs/_next assets", playHtml.includes("/play/lairs/_next/"));
check("play index is the Lairs app", playHtml.includes("<title>Lairs</title>") && playHtml.includes("Unrolling the map"));

const pageJsDir = path.join(root, "play/lairs/_next/static/chunks/app");
const pageJs = fs.existsSync(pageJsDir)
  ? fs.readdirSync(pageJsDir).filter((name) => name.startsWith("page-") && name.endsWith(".js"))
  : [];
const pageText = pageJs.map((name) => fs.readFileSync(path.join(pageJsDir, name), "utf8")).join("\n");
check("play app talks to the rooms worker", pageText.includes("https://lairs-rooms.bgquick.workers.dev"));
check("play app has Play vs AI", pageText.includes("Play vs AI"));

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
check("Lairs page links Play Online to /play/lairs/",
  html.includes('game.slug === "lairs"') &&
  html.includes('"/play/lairs/"') &&
  html.includes("Play Online") &&
  html.includes('class="lairs-play-online"'));

const open = html.indexOf(">", html.indexOf('<script id="games-json"')) + 1;
const data = JSON.parse(html.slice(open, html.indexOf("</script>", open)));
const lairs = data.enrich.lairs;
const baseRulebook = "https://www.kidstablebg.com/_files/ugd/69e02c_1d9103e6b9d049e2ab142a8f1892b607.pdf";
const packUrl = "https://gamers-hq.de/media/pdf/3c/ac/78/LRS_rules_AdventurersPack_v1-2_web.pdf";
const deeperUrl = "https://www.kidstablebg.com/_files/ugd/69e02c_2b2c37b116bf46f889050443604dfca5.pdf";
check("base rulebook stays official", lairs.rulebook === baseRulebook);
check("exactly two extra essentials", Array.isArray(lairs.extraEssentials) && lairs.extraEssentials.length === 2);
check("Adventurer's Pack link stays", lairs.extraEssentials[0] && lairs.extraEssentials[0].url === packUrl);
check("Deeper Dungeons link stays", lairs.extraEssentials[1] && lairs.extraEssentials[1].url === deeperUrl);
check("setup photo stays", fs.existsSync(path.join(root, "setup-photos/lairs.webp")) && fs.existsSync(path.join(root, "setup-photos/lairs.json")));
check("insert gallery stays off", !fs.existsSync(path.join(root, "insert-photos")));

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
check("service worker version", sw.includes('var VERSION = "2026.11.21.188";'));
const fetchAt = sw.indexOf('self.addEventListener("fetch"');
const respondAt = sw.indexOf("respondWith", fetchAt);
const originAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const playAt = sw.indexOf('if (url.pathname === "/play" || url.pathname.indexOf("/play/") === 0) return;', fetchAt);
check("other origins return before respondWith", fetchAt > 0 && originAt > fetchAt && originAt < respondAt);
check("/play/ requests pass through before respondWith", playAt > originAt && playAt < respondAt);

check("account nav hidden", html.includes("window.BGQ_HIDE_ACCOUNT_NAV = true"));
check("bag remote locked", html.includes('unlock.owner === "reddittitt" && unlock.repo === "bgquick-storage"'));

const added = execSync("git diff --name-only --diff-filter=A origin/main && git ls-files --others --exclude-standard", {
  cwd: root,
  encoding: "utf8"
});
const pdfs = added.split("\n").map((name) => name.trim()).filter((name) => /\.pdf$/i.test(name));
check("no new pdf in the diff", pdfs.length === 0);

const selfText = fs.readFileSync(fileURLToPath(import.meta.url), "utf8");
check("check stays offline", !/\bfetch\s*\(/.test(selfText));

if (failures.length) {
  console.error(failures.length + " failed");
  process.exit(1);
}
console.log("check-play-lairs ok");
