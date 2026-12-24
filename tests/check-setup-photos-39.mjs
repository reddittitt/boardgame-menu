/* Official setup diagrams for four indexed games. Skipped candidates stay absent.
   node tests/check-setup-photos-39.mjs */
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
const official = [
  "wyrmspan",
  "finspan",
  "new-york-zoo",
  "parks-europe"
];
const skipped = [
  "catan",
  "mind-mgmt-the-psychic-espionage-game",
  "mythic-mischief",
  "moonrakers-titan-edition",
  "kingdomino-origins",
  "radlands"
];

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

const pending = execFileSync("git", ["diff", "--name-only", "origin/main"], { cwd: root, encoding: "utf8" }).split("\n").filter(Boolean);
const untracked = execFileSync("git", ["ls-files", "--others", "--exclude-standard"], { cwd: root, encoding: "utf8" }).split("\n").filter(Boolean);
check("no pdf files in this change", [...pending, ...untracked].every((name) => !name.toLowerCase().endsWith(".pdf")));

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const rules = fs.readFileSync(path.join(root, "docs/accounts/firestore.rules"), "utf8");
check("version 181", sw.includes('var VERSION = "2026.11.21.183";'));
check("no stale 179", !sw.includes("2026.11.21.179"));
check("rules version 181", rules.includes("v.183 (VERSION 2026.11.21.183)"));

if (failures.length) {
  console.error(failures.length + " failed");
  process.exit(1);
}
