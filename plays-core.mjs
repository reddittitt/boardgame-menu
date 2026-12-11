/* Pure group-play helpers. No DOM and no Firebase, so Node tests can import this file. */
import { cleanFirstName } from "./auth-core.mjs";

export var PLAYER_CAP = 12;
export var NAME_MAX = 80;
export var LIST_LIMIT = 100;
export var DURATION_MAX = 1440;

var DATE_RE = /^20[2-9][0-9]-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/;
var SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
var BGG_RE = /^[1-9][0-9]{0,11}$/;
var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function validDate(value) {
  return typeof value === "string" && DATE_RE.test(value);
}

export function cleanGameName(value) {
  var text = String(value == null ? "" : value);
  var i;
  for (i = 0; i < text.length; i++) {
    var code = text.charCodeAt(i);
    if (code < 32 || code === 127) return "";
  }
  text = text.replace(/[<>]/g, "").trim().replace(/\s+/g, " ");
  if (!text || text.length > NAME_MAX) return "";
  if (text.indexOf("@") !== -1) return "";
  return text;
}

export function cleanSlug(value) {
  var text = String(value == null ? "" : value).trim();
  if (!text || text.length > NAME_MAX) return "";
  if (!SLUG_RE.test(text)) return "";
  return text;
}

export function cleanBggId(value) {
  var text = String(value == null ? "" : value).trim();
  if (!BGG_RE.test(text)) return "";
  return text;
}

export function cleanDuration(value) {
  if (value == null || value === "") return 0;
  var n = typeof value === "number" ? value : Number(String(value).trim());
  if (!Number.isFinite(n) || Math.floor(n) !== n) return 0;
  if (n < 1 || n > DURATION_MAX) return 0;
  return n;
}

export function cleanScore(value) {
  if (value == null || value === "") return null;
  var n = typeof value === "number" ? value : Number(String(value).trim());
  if (!Number.isFinite(n) || Math.floor(n) !== n) return null;
  if (n < -9999 || n > 99999) return null;
  return n;
}

export function playerName(value) {
  return cleanFirstName(value);
}

function readPlayers(list, strict) {
  if (!Array.isArray(list)) return strict ? null : [];
  if (list.length > PLAYER_CAP) return null;
  var out = [];
  var i;
  for (i = 0; i < list.length; i++) {
    var row = list[i];
    if (!row || typeof row !== "object" || Array.isArray(row)) {
      if (strict) return null;
      continue;
    }
    var raw = String(row.name == null ? "" : row.name).trim();
    var named = playerName(row.name);
    var hasScore = !(row.score == null || row.score === "");
    var marked = row.winner === true;
    if (!raw && !hasScore && !marked) continue;
    if (!named) return null;
    var player = { name: named };
    if (hasScore) {
      var score = cleanScore(row.score);
      if (score == null) return null;
      player.score = score;
    }
    if (marked) player.winner = true;
    out.push(player);
  }
  if (out.length > PLAYER_CAP) return null;
  if (!out.length) return strict ? null : [];
  return out;
}

export function playForWrite(input) {
  var src = input && typeof input === "object" ? input : {};
  var name = cleanGameName(src.name);
  if (!name) return { ok: false, error: "Enter a game name." };
  if (!validDate(src.playedOn)) return { ok: false, error: "Enter a date as YYYY-MM-DD." };
  var players = readPlayers(src.players, true);
  if (!players) {
    return { ok: false, error: "Add a first name for each player. Letters only, up to 24 characters." };
  }
  var play = { name: name, playedOn: src.playedOn, players: players };
  if (src.slug) {
    var slug = cleanSlug(src.slug);
    if (!slug) return { ok: false, error: "That game link isn't valid." };
    play.slug = slug;
  }
  if (src.bggId != null && src.bggId !== "") {
    var bggId = cleanBggId(src.bggId);
    if (!bggId) return { ok: false, error: "That game id isn't valid." };
    play.bggId = bggId;
  }
  if (src.durationMinutes != null && src.durationMinutes !== "") {
    var mins = cleanDuration(src.durationMinutes);
    if (!mins) return { ok: false, error: "Duration must be 1 to 1440 minutes." };
    play.durationMinutes = mins;
  }
  if (src.eventId) {
    if (!validDate(src.eventId)) return { ok: false, error: "That game day isn't a date." };
    play.eventId = src.eventId;
  }
  return { ok: true, play: play };
}

export function normalizePlay(raw, id) {
  if (!raw || typeof raw !== "object") return null;
  var name = cleanGameName(raw.name);
  if (!name || !validDate(raw.playedOn)) return null;
  var players = readPlayers(raw.players, false);
  if (!players || !players.length) return null;
  var play = {
    id: typeof id === "string" ? id : "",
    name: name,
    playedOn: raw.playedOn,
    players: players,
    createdBy: typeof raw.createdBy === "string" ? raw.createdBy : ""
  };
  var slug = cleanSlug(raw.slug);
  if (slug) play.slug = slug;
  var bggId = cleanBggId(raw.bggId);
  if (bggId) play.bggId = bggId;
  if (raw.durationMinutes != null && raw.durationMinutes !== "") {
    var mins = cleanDuration(raw.durationMinutes);
    if (mins) play.durationMinutes = mins;
  }
  if (validDate(raw.eventId)) play.eventId = raw.eventId;
  return play;
}

export function foldName(value) {
  return String(value == null ? "" : value).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}

export function matchCatalog(games, query) {
  var needle = foldName(query);
  if (!needle || !Array.isArray(games)) return null;
  var i;
  for (i = 0; i < games.length; i++) {
    if (games[i] && foldName(games[i].name) === needle) return games[i];
  }
  return null;
}

export function searchCatalog(games, query, cap) {
  var needle = foldName(query);
  if (!needle || !Array.isArray(games)) return [];
  var limit = typeof cap === "number" && cap > 0 ? cap : 8;
  var hits = [];
  var i;
  for (i = 0; i < games.length; i++) {
    var game = games[i];
    if (!game || foldName(game.name).indexOf(needle) === -1) continue;
    hits.push(game);
  }
  hits.sort(function (a, b) {
    var aStart = foldName(a.name).indexOf(needle) === 0 ? 0 : 1;
    var bStart = foldName(b.name).indexOf(needle) === 0 ? 0 : 1;
    if (aStart !== bStart) return aStart - bStart;
    return String(a.name || "").localeCompare(String(b.name || ""));
  });
  return hits.slice(0, limit);
}

export function initials(name) {
  var parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  var letters = "";
  var i;
  for (i = 0; i < parts.length && letters.length < 2; i++) {
    letters += parts[i].charAt(0).toUpperCase();
  }
  return letters || "?";
}

export function scoreScale(players) {
  var max = 0;
  var any = false;
  var list = Array.isArray(players) ? players : [];
  var i;
  for (i = 0; i < list.length; i++) {
    if (typeof list[i].score !== "number") continue;
    any = true;
    if (list[i].score > max) max = list[i].score;
  }
  return { any: any, max: max };
}

export function scorePercent(score, max) {
  if (typeof score !== "number" || !(max > 0) || score <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((score / max) * 100)));
}

export function dateBadge(iso) {
  var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  if (!match) return "";
  var month = MONTHS[Number(match[2]) - 1] || "";
  if (!month) return "";
  return month + " " + Number(match[3]);
}

export function durationLabel(minutes) {
  if (typeof minutes !== "number" || minutes < 1) return "";
  return minutes === 1 ? "1 min" : minutes + " min";
}

export function sortPlays(plays) {
  return (Array.isArray(plays) ? plays.slice() : []).sort(function (a, b) {
    var left = a && a.playedOn || "";
    var right = b && b.playedOn || "";
    if (left !== right) return left < right ? 1 : -1;
    var name = String(a && a.name || "").localeCompare(String(b && b.name || ""));
    if (name) return name;
    return String(a && a.id || "").localeCompare(String(b && b.id || ""));
  });
}

export function playsForEvent(plays, eventId) {
  if (!validDate(eventId)) return [];
  return sortPlays((Array.isArray(plays) ? plays : []).filter(function (play) {
    return play && play.eventId === eventId;
  }));
}

export function isoDate(date) {
  var d = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  function pad(n) { return n < 10 ? "0" + n : String(n); }
  var iso = d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  return validDate(iso) ? iso : "";
}

export function newPlayId(bytes) {
  var alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  var raw = bytes;
  if (!raw || raw.length < 20) {
    raw = new Uint8Array(20);
    if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(raw);
    else {
      var i;
      for (i = 0; i < raw.length; i++) raw[i] = Math.floor(Math.random() * 256);
    }
  }
  var out = "";
  var n;
  for (n = 0; n < 20; n++) out += alphabet[raw[n] % alphabet.length];
  return out;
}

export function playErrorMessage(code) {
  var text = typeof code === "string" ? code : "";
  if (text === "permission-denied" || text === "firestore/permission-denied") {
    return "The play log isn't switched on yet. Please try again later.";
  }
  if (text === "resource-exhausted" || text === "firestore/resource-exhausted") {
    return "BGQuick has hit its free daily limit. Please try again tomorrow.";
  }
  return "Can't reach the play log. Check your connection.";
}
