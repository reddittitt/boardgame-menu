#!/usr/bin/env node
/* Encrypt the 2027 goals plan for bgquick. Plain Node 18+, no extra packages.
   Usage: GOALS_PASSPHRASE=... node tools/goals-encrypt.mjs --in <dir> --out data/goals-2027.enc.json
   Reads collection-2027.json, ten-by-ten.json, and plan-2027.json from <dir>.
   Never prints the passphrase. */

import fs from "fs";
import path from "path";
import { encryptJson, GOALS_ITERATIONS } from "../goals-crypto.mjs";
import { buildGoalsPayload, expansionMapFromThings } from "../goals-core.mjs";

function argValue(flag) {
  var idx = process.argv.indexOf(flag);
  if (idx < 0 || idx + 1 >= process.argv.length) return "";
  return process.argv[idx + 1];
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

var inDir = argValue("--in");
var outFile = argValue("--out");
if (!inDir || !outFile) fail("Usage: node tools/goals-encrypt.mjs --in <dir> --out <file>");

var passphrase = process.env.GOALS_PASSPHRASE;
if (!passphrase) fail("GOALS_PASSPHRASE is required");

var collectionPath = path.join(inDir, "collection-2027.json");
var tenPath = path.join(inDir, "ten-by-ten.json");
var planPath = path.join(inDir, "plan-2027.json");
if (!fs.existsSync(collectionPath) || !fs.existsSync(tenPath) || !fs.existsSync(planPath)) {
  fail("The input directory must contain collection-2027.json, ten-by-ten.json, and plan-2027.json");
}

var collection = readJson(collectionPath);
var tenByTen = readJson(tenPath);
var plan = readJson(planPath);
var expansions = {};
var thingsPath = path.join(inDir, "things.json");
if (fs.existsSync(thingsPath)) {
  expansions = expansionMapFromThings(readJson(thingsPath), collection.games || []);
}

var payload = buildGoalsPayload(collection, tenByTen, plan, {
  expansions: expansions,
  arrivedIds: { 256589: true }
});

var envelope = await encryptJson(passphrase, payload);
if (envelope.iter < GOALS_ITERATIONS) fail("KDF iterations too low");
fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify(envelope) + "\n");
console.log("Wrote encrypted goals file");
