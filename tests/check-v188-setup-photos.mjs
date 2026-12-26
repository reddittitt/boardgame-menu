/* v.188: verified Charioteer and four-player TMNT setup photos.
   node tests/check-v188-setup-photos.mjs */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];
function check(name, ok) {
  if (!ok) failures.push(name);
  console.log((ok ? "ok " : "FAIL ") + name);
}

function slugify(value) {
  return String(value || "").toLowerCase()
    .replace(/[:'"]/g, "")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function webpSize(buf) {
  if (buf.length < 30) return null;
  if (buf.toString("ascii", 0, 4) !== "RIFF") return null;
  if (buf.toString("ascii", 8, 12) !== "WEBP") return null;
  const fourcc = buf.toString("ascii", 12, 16);
  if (fourcc === "VP8 ") {
    if (buf[23] !== 0x9d || buf[24] !== 0x01 || buf[25] !== 0x2a) return null;
    return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
  }
  if (fourcc === "VP8L") {
    if (buf[20] !== 0x2f) return null;
    const bits = buf.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (fourcc === "VP8X") {
    return {
      width: 1 + buf.readUIntLE(24, 3),
      height: 1 + buf.readUIntLE(27, 3)
    };
  }
  return null;
}

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const open = html.indexOf(">", html.indexOf('<script id="games-json"')) + 1;
const games = JSON.parse(html.slice(open, html.indexOf("</script>", open)));
const catalog = new Set((games.names || []).map(slugify));
const owners = ["Cody", "Zeek", "Tim", "John", "Ryan", "Andrew"];

function checkImage(slug, width, height) {
  const imagePath = path.join(root, "setup-photos", slug + ".webp");
  check(slug + " webp exists", fs.existsSync(imagePath));
  if (!fs.existsSync(imagePath)) return;
  const size = webpSize(fs.readFileSync(imagePath));
  check(slug + " valid webp", !!size);
  check(slug + " size " + width + "x" + height, size && size.width === width && size.height === height);
}

const charioteerSlug = "charioteer";
check(charioteerSlug + " catalog slug", catalog.has(charioteerSlug) && !!games.enrich[charioteerSlug]);
const charioteerPath = path.join(root, "setup-photos", charioteerSlug + ".json");
check(charioteerSlug + " json", fs.existsSync(charioteerPath));
if (fs.existsSync(charioteerPath)) {
  const meta = JSON.parse(fs.readFileSync(charioteerPath, "utf8"));
  const blob = JSON.stringify(meta);
  check(charioteerSlug + " flat json", meta && typeof meta === "object" && !Array.isArray(meta) && !meta.byCount && !meta.byVariant);
  check(charioteerSlug + " src", meta.src === "charioteer.webp");
  check(charioteerSlug + " alt starts with two-player setup", String(meta.alt || "").startsWith("Two-player starting setup of Charioteer"));
  check(charioteerSlug + " credit", meta.credit === "Photo: Nap16 on BoardGameGeek");
  check(charioteerSlug + " href", meta.href === "https://boardgamegeek.com/image/7311512/charioteer");
  check(charioteerSlug + " alt includes credit", String(meta.alt || "").includes("Photo: Nap16 on BoardGameGeek"));
  check(charioteerSlug + " names nobody", owners.every((name) => !new RegExp("\\b" + name + "\\b").test(blob)));
}
checkImage(charioteerSlug, 1600, 1200);

const tmntSlug = "unmatched-adventures-teenage-mutant-ninja-turtles";
check(tmntSlug + " catalog slug", catalog.has(tmntSlug) && !!games.enrich[tmntSlug]);
const tmntPath = path.join(root, "setup-photos", tmntSlug + ".json");
check(tmntSlug + " json", fs.existsSync(tmntPath));
if (fs.existsSync(tmntPath)) {
  const meta = JSON.parse(fs.readFileSync(tmntPath, "utf8"));
  const blob = JSON.stringify(meta);
  check(tmntSlug + " json shape", meta && typeof meta === "object" && !Array.isArray(meta) && meta.byCount && typeof meta.byCount === "object" && !meta.src && !meta.byVariant);
  const counts = Object.keys(meta.byCount || {});
  check(tmntSlug + " only 4 players", counts.length === 1 && counts[0] === "4");
  const photo = meta.byCount && meta.byCount["4"];
  check(tmntSlug + " photo object", photo && typeof photo === "object");
  check(tmntSlug + " src", photo && photo.src === tmntSlug + ".webp");
  check(tmntSlug + " credit", photo && photo.credit === "Photo: Roger_IELLO on BoardGameGeek");
  check(tmntSlug + " href", photo && photo.href === "https://boardgamegeek.com/image/9288283/unmatched-adventures-teenage-mutant-ninja-turtles");
  check(tmntSlug + " alt includes credit", photo && String(photo.alt || "").includes("Photo: Roger_IELLO on BoardGameGeek"));
  check(tmntSlug + " names nobody", owners.every((name) => !new RegExp("\\b" + name + "\\b").test(blob)));
}
checkImage(tmntSlug, 1600, 1067);

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const rules = fs.readFileSync(path.join(root, "docs/accounts/firestore.rules"), "utf8");
check("version 188", sw.includes('var VERSION = "2026.11.21.188";'));
check("no stale 187", !sw.includes("2026.11.21.187"));
check("rules version 188", rules.includes("v.188 (VERSION 2026.11.21.188)"));
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
check("origin guard precedes respondWith", fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt);
check("account nav hidden", html.includes("window.BGQ_HIDE_ACCOUNT_NAV = true"));
check("bag remote locked", html.includes('unlock.owner === "reddittitt" && unlock.repo === "bgquick-storage"'));

if (failures.length) {
  console.error(failures.length + " failed");
  process.exit(1);
}
