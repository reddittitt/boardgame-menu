/* v.188: verified two-player Charioteer and four-player TMNT setup photos.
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

const photos = {
  charioteer: {
    count: "2",
    width: 1600,
    height: 1200,
    credit: "Photo: Nap16 on BoardGameGeek",
    href: "https://boardgamegeek.com/image/7311512/charioteer"
  },
  "unmatched-adventures-teenage-mutant-ninja-turtles": {
    count: "4",
    width: 1600,
    height: 1067,
    credit: "Photo: Roger_IELLO on BoardGameGeek",
    href: "https://boardgamegeek.com/image/9288283/unmatched-adventures-teenage-mutant-ninja-turtles"
  }
};

for (const [slug, expect] of Object.entries(photos)) {
  check(slug + " catalog slug", catalog.has(slug) && !!games.enrich[slug]);
  const metaPath = path.join(root, "setup-photos", slug + ".json");
  const imagePath = path.join(root, "setup-photos", slug + ".webp");
  check(slug + " json", fs.existsSync(metaPath));
  check(slug + " webp exists", fs.existsSync(imagePath));
  if (!fs.existsSync(metaPath) || !fs.existsSync(imagePath)) continue;

  const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
  const blob = JSON.stringify(meta);
  check(slug + " json shape", meta && typeof meta === "object" && !Array.isArray(meta) && meta.byCount && typeof meta.byCount === "object" && !meta.src && !meta.byVariant);
  const counts = Object.keys(meta.byCount || {});
  check(slug + " only " + expect.count + " players", counts.length === 1 && counts[0] === expect.count);
  const photo = meta.byCount && meta.byCount[expect.count];
  check(slug + " photo object", photo && typeof photo === "object");
  check(slug + " src", photo && photo.src === slug + ".webp");
  check(slug + " credit", photo && photo.credit === expect.credit);
  check(slug + " href", photo && photo.href === expect.href);
  check(slug + " alt includes credit", photo && String(photo.alt || "").includes(expect.credit));
  check(slug + " names nobody", owners.every((name) => !new RegExp("\\b" + name + "\\b").test(blob)));

  const image = fs.readFileSync(imagePath);
  const size = webpSize(image);
  check(slug + " valid webp", !!size);
  check(slug + " size " + expect.width + "x" + expect.height, size && size.width === expect.width && size.height === expect.height);
}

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
