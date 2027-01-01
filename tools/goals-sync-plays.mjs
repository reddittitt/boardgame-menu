#!/usr/bin/env node
/* Fetch 2027 plays from BGG and write ciphertext. Plain Node 18+, no extra packages.
   Usage: GOALS_PASSPHRASE=... plus the BGG application token in the environment.
   Optional --force rewrites even when the play digest is unchanged.
   Never prints either secret. */

import { createHash } from "crypto";
import fs from "fs";
import path from "path";
import { encryptJson, parseEnvelope } from "../goals-crypto.mjs";

var BGG_USER = ["cody", "bumpus"].join("");
var PLAYS_URL = "https://boardgamegeek.com/xmlapi2/plays?username=" + BGG_USER + "&mindate=2027-01-01";
var TOKEN_ENV = ["BGG", "API", "TOKEN"].join("_");
var PAGE_SIZE = 100;
var MAX_RETRY = 12;

function argValue(flag) {
  var idx = process.argv.indexOf(flag);
  if (idx < 0 || idx + 1 >= process.argv.length) return "";
  return process.argv[idx + 1];
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

function sleep(ms) {
  return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

function decodeXml(text) {
  return String(text || "")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function attr(tag, name) {
  var re = new RegExp("\\b" + name + '="([^"]*)"', "i");
  var match = String(tag || "").match(re);
  return match ? decodeXml(match[1]) : "";
}

export function codyIsPlayer(players) {
  return (Array.isArray(players) ? players : []).some(function (player) {
    var username = String(player.username || "").trim().toLowerCase();
    var name = String(player.name || "").trim();
    if (username === BGG_USER) return true;
    if (name === "Cody" || name.toLowerCase() === "cody") return true;
    if (/^cody\b/i.test(name)) return true;
    return false;
  });
}

export function parsePlaysXml(xml) {
  var text = String(xml || "");
  var totalMatch = text.match(/<plays\b[^>]*\btotal="(\d+)"/i);
  var total = totalMatch ? Number(totalMatch[1]) : 0;
  var plays = [];
  var playRe = /<play\b([^>]*)>([\s\S]*?)<\/play>/gi;
  var match;
  while ((match = playRe.exec(text))) {
    var head = match[1];
    var body = match[2];
    var itemMatch = body.match(/<item\b([^>]*)\/?>/i);
    var itemTag = itemMatch ? itemMatch[1] : "";
    var players = [];
    var playerRe = /<player\b([^>]*)\/?>/gi;
    var playerMatch;
    while ((playerMatch = playerRe.exec(body))) {
      players.push({
        username: attr(playerMatch[1], "username"),
        name: attr(playerMatch[1], "name")
      });
    }
    var quantity = Number(attr(head, "quantity") || "1");
    if (!Number.isFinite(quantity) || quantity < 1) quantity = 1;
    var incompleteRaw = attr(head, "incomplete");
    plays.push({
      id: attr(head, "id"),
      date: attr(head, "date"),
      quantity: Math.floor(quantity),
      incomplete: incompleteRaw === "1" || incompleteRaw.toLowerCase() === "true",
      bggId: Number(attr(itemTag, "objectid") || "0"),
      name: attr(itemTag, "name"),
      codyPlayed: codyIsPlayer(players)
    });
  }
  return { total: total, plays: plays };
}

async function fetchPage(token, page, subtype) {
  var url = PLAYS_URL + "&page=" + page;
  if (subtype) url += "&subtype=" + encodeURIComponent(subtype);
  var attempt = 0;
  while (attempt < MAX_RETRY) {
    attempt += 1;
    var res = await fetch(url, {
      headers: {
        Authorization: "Bearer " + token,
        Accept: "application/xml"
      }
    });
    if (res.status === 202 || res.status === 429) {
      await sleep(Math.min(30000, 1500 * attempt));
      continue;
    }
    if (!res.ok) fail("BGG plays request failed");
    return await res.text();
  }
  fail("BGG plays request failed");
}

async function fetchAll(token, subtype) {
  var first = parsePlaysXml(await fetchPage(token, 1, subtype));
  var plays = first.plays.slice();
  var total = first.total || first.plays.length;
  var pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  for (var page = 2; page <= pages; page++) {
    var next = parsePlaysXml(await fetchPage(token, page, subtype));
    plays = plays.concat(next.plays);
    if (next.plays.length < PAGE_SIZE) break;
  }
  return plays;
}

function dedupe(plays) {
  var seen = {};
  var out = [];
  plays.forEach(function (play) {
    var id = String(play.id || "");
    if (!id || seen[id]) return;
    seen[id] = true;
    out.push({
      id: id,
      date: play.date,
      quantity: play.quantity,
      incomplete: play.incomplete === true,
      bggId: play.bggId,
      name: play.name,
      codyPlayed: play.codyPlayed === true
    });
  });
  return out;
}

export function playsDigest(plays) {
  var rows = (Array.isArray(plays) ? plays : []).map(function (play) {
    var quantity = Number(play && play.quantity);
    if (!Number.isFinite(quantity) || quantity < 1) quantity = 1;
    return [String((play && play.id) || ""), String((play && play.date) || ""), String(Math.floor(quantity))].join("\t");
  }).sort();
  return createHash("sha256").update(rows.join("\n")).digest("hex");
}

export function readPlaysDigest(file) {
  if (!file || !fs.existsSync(file)) return "";
  try {
    var obj = JSON.parse(fs.readFileSync(file, "utf8"));
    return obj && typeof obj.digest === "string" ? obj.digest : "";
  } catch (err) {
    return "";
  }
}

export async function writeEncryptedPlays(opts) {
  var outFile = opts && opts.outFile;
  var plays = opts && Array.isArray(opts.plays) ? opts.plays : [];
  var passphrase = opts && opts.passphrase;
  var salt = opts && opts.salt;
  var force = opts && opts.force === true;
  var digest = playsDigest(plays);
  if (!force && readPlaysDigest(outFile) === digest && digest) {
    return { wrote: false, digest: digest };
  }
  var payload = {
    v: 1,
    kind: "goals-2027-plays",
    updated: new Date().toISOString(),
    plays: plays
  };
  var envelope = await encryptJson(passphrase, payload, salt || undefined);
  envelope.digest = digest;
  fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify(envelope) + "\n");
  return { wrote: true, digest: digest };
}

function saltFromPlanFile(outFile) {
  var candidates = [
    path.join(path.dirname(path.resolve(outFile)), "goals-2027.enc.json"),
    path.resolve("data/goals-2027.enc.json")
  ];
  for (var i = 0; i < candidates.length; i++) {
    if (!fs.existsSync(candidates[i])) continue;
    try {
      var envelope = parseEnvelope(fs.readFileSync(candidates[i], "utf8"));
      return envelope.salt;
    } catch (err) {}
  }
  return "";
}

var isDirect = process.argv[1] && path.basename(process.argv[1]) === "goals-sync-plays.mjs";
if (isDirect) {
  var outFile = argValue("--out");
  if (!outFile) fail("Usage: node tools/goals-sync-plays.mjs --out <file> [--force]");
  var passphrase = process.env.GOALS_PASSPHRASE;
  var token = process.env[TOKEN_ENV];
  if (!passphrase) fail("GOALS_PASSPHRASE is required");
  if (!token) fail("BGG application token is required");

  var basePlays = await fetchAll(token, "");
  var expansionPlays = await fetchAll(token, "boardgameexpansion");
  var plays = dedupe(basePlays.concat(expansionPlays));
  var digest = playsDigest(plays);
  var force = process.argv.indexOf("--force") >= 0;
  if (!force && readPlaysDigest(outFile) === digest && digest) {
    console.log("Plays digest unchanged");
    process.exit(0);
  }
  var salt = saltFromPlanFile(outFile);
  var result = await writeEncryptedPlays({
    outFile: outFile,
    plays: plays,
    passphrase: passphrase,
    salt: salt || undefined,
    force: true
  });
  if (!result.wrote) fail("Encrypted plays file was not written");
  console.log("Wrote encrypted plays file");
}
