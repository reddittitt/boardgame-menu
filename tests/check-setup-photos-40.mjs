/* Official setup diagrams for Batch SP2, plus Coffee Rush: Winter leaving preorders.
   node tests/check-setup-photos-40.mjs */
import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];
function check(name, ok) {
  if (!ok) failures.push(name);
  console.log((ok ? "ok " : "FAIL ") + name);
}

const owners = ["Cody", "Zeek", "Tim", "John", "Ryan", "Andrew"];
const official = ["duck-and-cover"];
const skipped = [
  "coffee-rush-winter",
  "charioteer",
  "catan-on-the-road",
  "cozy-stickerville",
  "for-sale-autorama",
  "ostia-mariner-edition",
  "jibber-jabble",
  "fractured-sky",
  "fire-tower"
];
const kept = ["wyrmspan", "finspan", "new-york-zoo", "parks-europe"];

for (const slug of official) {
  const metaPath = path.join(root, "setup-photos", slug + ".json");
  const imagePath = path.join(root, "setup-photos", slug + ".webp");
  check(slug + " json", fs.existsSync(metaPath));
  check(slug + " webp", fs.existsSync(imagePath) && fs.statSync(imagePath).size > 8000);
  if (!fs.existsSync(metaPath)) continue;
  const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
  const blob = JSON.stringify(meta);
  check(slug + " src", meta.src === slug + ".webp");
  check(slug + " alt names the diagram", String(meta.alt || "").startsWith("Setup diagram from the "));
  check(slug + " has no link", !meta.href && !meta.credit && !/https?:/i.test(blob));
  check(slug + " names nobody", owners.every((name) => !new RegExp("\\b" + name + "\\b").test(blob)));
}

for (const slug of skipped) {
  check(slug + " json absent", !fs.existsSync(path.join(root, "setup-photos", slug + ".json")));
  check(slug + " webp absent", !fs.existsSync(path.join(root, "setup-photos", slug + ".webp")));
}

for (const slug of kept) {
  check(slug + " json stays", fs.existsSync(path.join(root, "setup-photos", slug + ".json")));
  check(slug + " webp stays", fs.existsSync(path.join(root, "setup-photos", slug + ".webp")) && fs.statSync(path.join(root, "setup-photos", slug + ".webp")).size > 8000);
}

const parks = JSON.parse(fs.readFileSync(path.join(root, "setup-photos", "parks-europe.json"), "utf8"));
check("parks europe alt names the Chalet", String(parks.alt || "").includes("Chalet") && !String(parks.alt || "").includes("canteen"));

const preordered = JSON.parse(fs.readFileSync(path.join(root, "data/preordered.json"), "utf8"));
check("coffee rush winter left preorders", Array.isArray(preordered.ids) && !preordered.ids.includes(462564));
check("preorder asOf", preordered.asOf === "2026-12-24");

const pending = execFileSync("git", ["diff", "--name-only", "origin/main"], { cwd: root, encoding: "utf8" }).split("\n").filter(Boolean);
const untracked = execFileSync("git", ["ls-files", "--others", "--exclude-standard"], { cwd: root, encoding: "utf8" }).split("\n").filter(Boolean);
check("no pdf files in this change", [...pending, ...untracked].every((name) => !name.toLowerCase().endsWith(".pdf")));

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const rules = fs.readFileSync(path.join(root, "docs/accounts/firestore.rules"), "utf8");
check("version 181", sw.includes('var VERSION = "2026.11.21.187";'));
check("no stale 180", !sw.includes("2026.11.21.180"));
check("rules version 181", rules.includes("v.187 (VERSION 2026.11.21.187)"));
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
check("origin guard precedes respondWith", fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt);

if (failures.length) {
  console.error(failures.length + " failed");
  process.exit(1);
}
