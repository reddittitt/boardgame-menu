/* Pure shelf helpers. No DOM and no Firebase, so Node tests can import this file. */
import { cleanFirstName } from "./auth-core.mjs";

export var OWNER_NAMES = ["Cody", "Zeek", "Tim", "John", "Ryan", "Andrew"];
export var LOAN_CAP = 200;
export var OWNED_CAP = 1000;
export var CUSTOM_CAP = 200;
export var CUSTOM_MAX = 60;

var catalogGames = [];

export function useCatalog(list) {
  catalogGames = Array.isArray(list) ? list : [];
}

export function foldShelfText(value) {
  var text = String(value == null ? "" : value);
  try { text = text.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  catch (err) {}
  text = text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
  return text;
}

export function cleanCustomGame(value) {
  var text = String(value == null ? "" : value);
  var i;
  for (i = 0; i < text.length; i++) {
    var code = text.charCodeAt(i);
    if (code < 32 || code === 127) return "";
  }
  text = text.replace(/[<>]/g, "");
  text = text.trim().replace(/\s+/g, " ");
  if (!text || text.length > CUSTOM_MAX) return "";
  return text;
}

function knownHas(knownIds, num) {
  if (!knownIds) return false;
  if (typeof knownIds.has === "function" && !Array.isArray(knownIds)) {
    return knownIds.has(num) || knownIds.has(String(num));
  }
  if (Array.isArray(knownIds)) return knownIds.indexOf(num) !== -1 || knownIds.indexOf(String(num)) !== -1;
  return !!knownIds[num] || !!knownIds[String(num)];
}

export function normalizeShelf(raw, knownIds) {
  var doc = raw && typeof raw === "object" ? raw : {};
  var owned = [];
  var seen = {};
  var list = Array.isArray(doc.owned) ? doc.owned : [];
  var i;
  for (i = 0; i < list.length; i++) {
    var id = list[i];
    if (typeof id !== "number" || !Number.isFinite(id) || Math.floor(id) !== id || id < 0) continue;
    if (!knownHas(knownIds, id) || seen[id]) continue;
    seen[id] = true;
    owned.push(id);
    if (owned.length >= OWNED_CAP) break;
  }
  var custom = [];
  var customSeen = {};
  var customs = Array.isArray(doc.custom) ? doc.custom : [];
  for (i = 0; i < customs.length; i++) {
    if (typeof customs[i] !== "string") continue;
    var cleaned = cleanCustomGame(customs[i]);
    if (!cleaned) continue;
    var key = cleaned.toLowerCase();
    if (customSeen[key]) continue;
    customSeen[key] = true;
    custom.push(cleaned);
    if (custom.length >= CUSTOM_CAP) break;
  }
  var firstName = "";
  if (typeof doc.firstName === "string") {
    var name = doc.firstName.trim().replace(/\s+/g, " ");
    if (name.length > 24) name = name.slice(0, 24).trim();
    if (name && name.indexOf("@") === -1 && name.indexOf("<") === -1 && name.indexOf(">") === -1) firstName = name;
  }
  return { firstName: firstName, owned: owned, custom: custom };
}

function listDiff(before, after) {
  var inBefore = {};
  var inAfter = {};
  var add = [];
  var remove = [];
  var i;
  var left = Array.isArray(before) ? before : [];
  var right = Array.isArray(after) ? after : [];
  for (i = 0; i < left.length; i++) inBefore[String(left[i])] = true;
  for (i = 0; i < right.length; i++) inAfter[String(right[i])] = true;
  for (i = 0; i < right.length; i++) {
    if (!inBefore[String(right[i])] && add.indexOf(right[i]) === -1) add.push(right[i]);
  }
  for (i = 0; i < left.length; i++) {
    if (!inAfter[String(left[i])] && remove.indexOf(left[i]) === -1) remove.push(left[i]);
  }
  return { add: add, remove: remove };
}

export function diffShelf(before, after) {
  var owned = listDiff(before && before.owned, after && after.owned);
  var custom = listDiff(before && before.custom, after && after.custom);
  return {
    ownedAdd: owned.add,
    ownedRemove: owned.remove,
    customAdd: custom.add,
    customRemove: custom.remove
  };
}

export function searchCatalog(games, query) {
  var source = Array.isArray(games) ? games : catalogGames;
  var needle = foldShelfText(query);
  if (!needle) return [];
  var hits = [];
  var i;
  for (i = 0; i < source.length; i++) {
    var game = source[i];
    if (!game || game.unowned === true) continue;
    var name = foldShelfText(game.name);
    var matched = name.indexOf(needle) !== -1;
    var aliases = game.aliases;
    if (!matched && Array.isArray(aliases)) {
      var a;
      for (a = 0; a < aliases.length; a++) {
        if (foldShelfText(aliases[a]).indexOf(needle) !== -1) {
          matched = true;
          break;
        }
      }
    }
    if (matched) hits.push(game);
  }
  hits.sort(function (a, b) {
    var aStart = foldShelfText(a.name).indexOf(needle) === 0 ? 0 : 1;
    var bStart = foldShelfText(b.name).indexOf(needle) === 0 ? 0 : 1;
    if (aStart !== bStart) return aStart - bStart;
    return String(a.name || "").localeCompare(String(b.name || ""));
  });
  return hits;
}

export function catalogMatch(games, query) {
  var source = Array.isArray(games) ? games : catalogGames;
  var needle = foldShelfText(query);
  if (!needle) return null;
  var i;
  for (i = 0; i < source.length; i++) {
    if (source[i] && source[i].unowned !== true && foldShelfText(source[i].name) === needle) return source[i];
  }
  return null;
}

function seedOwners(game) {
  /* Same rule as BGQPreordered.playOwners: a preordered game is not Cody's to seed. */
  var owners = game && Array.isArray(game.owners) ? game.owners.slice() : [];
  if (game && game.preordered) {
    return owners.filter(function (owner) { return owner !== "Cody"; });
  }
  return owners;
}

export function seedFromOwners(name, games) {
  if (OWNER_NAMES.indexOf(name) === -1) return [];
  var source = arguments.length > 1 ? games : catalogGames;
  if (!Array.isArray(source)) return [];
  var out = [];
  var seen = {};
  var i;
  for (i = 0; i < source.length; i++) {
    var game = source[i];
    if (!game || game.unowned === true || seedOwners(game).indexOf(name) === -1) continue;
    var id = Number(game.bggId);
    if (!Number.isFinite(id) || Math.floor(id) !== id || seen[id]) continue;
    seen[id] = true;
    out.push(game);
  }
  return out;
}

export function shelfErrorMessage(code) {
  var text = typeof code === "string" ? code : "";
  if (text === "permission-denied" || text === "firestore/permission-denied") {
    return "Shelves aren't switched on yet. Please try again later.";
  }
  if (text === "resource-exhausted" || text === "firestore/resource-exhausted") {
    return "BGQuick has hit its free daily limit. Please try again tomorrow.";
  }
  return "Can't reach the shelf service. Check your connection.";
}

export function validBggUsername(raw) {
  var text = String(raw == null ? "" : raw);
  if (text !== text.trim()) return "";
  if (text.length < 3 || text.length > 30) return "";
  if (!/^[A-Za-z0-9_.\-]+( [A-Za-z0-9_.\-]+)*$/.test(text)) return "";
  return text;
}

export function importErrorMessage(code) {
  if (code === "invalid_username") return "That doesn't look like a BGG username.";
  if (code === "not_found") return "We couldn't find that BGG collection. Check the spelling, and that your collection is public.";
  if (code === "rate_limited") return "Lots of imports right now. Please try again in a few minutes.";
  if (code === "not_configured") return "Importing from BGG isn't switched on yet.";
  if (code === "bgg_denied") return "BGG didn't accept the request. Please tell Cody.";
  if (code === "bgg_error") return "BGG isn't answering right now. Try again later.";
  return "Can't reach the import service. Check your connection.";
}

function importPositiveId(value) {
  if (typeof value !== "number" || !Number.isFinite(value) || Math.floor(value) !== value || value <= 0) return 0;
  return value;
}

function importCatalogGame(catalogByBggId, id) {
  if (!catalogByBggId || !id) return null;
  if (catalogByBggId[id]) return catalogByBggId[id];
  if (catalogByBggId[String(id)]) return catalogByBggId[String(id)];
  return null;
}

export function matchImport(games, catalogByBggId, shelf, cap) {
  var ownedCap = OWNED_CAP;
  var customCap = CUSTOM_CAP;
  if (typeof cap === "number" && cap > 0) customCap = cap;
  else if (cap && typeof cap === "object") {
    if (typeof cap.owned === "number" && cap.owned > 0) ownedCap = cap.owned;
    if (typeof cap.custom === "number" && cap.custom > 0) customCap = cap.custom;
  }
  var source = Array.isArray(games) ? games : [];
  var rows = [];
  var seenId = {};
  var i;
  for (i = 0; i < source.length; i++) {
    if (rows.length >= 1500) break;
    var item = source[i];
    if (!item || typeof item !== "object") continue;
    var id = importPositiveId(item.bggId);
    if (!id || seenId[id]) continue;
    var name = cleanCustomGame(item.name);
    if (!name) continue;
    seenId[id] = true;
    rows.push({ bggId: id, name: name });
  }
  var shelfOwned = shelf && Array.isArray(shelf.owned) ? shelf.owned : [];
  var shelfCustom = shelf && Array.isArray(shelf.custom) ? shelf.custom : [];
  var haveOwned = {};
  var haveCustom = {};
  for (i = 0; i < shelfOwned.length; i++) haveOwned[shelfOwned[i]] = true;
  for (i = 0; i < shelfCustom.length; i++) haveCustom[String(shelfCustom[i]).toLowerCase()] = true;
  var catalogNames = {};
  if (catalogByBggId && typeof catalogByBggId === "object") {
    Object.keys(catalogByBggId).forEach(function (key) {
      var game = catalogByBggId[key];
      var label = game && typeof game === "object" ? foldShelfText(game.name) : "";
      if (label) catalogNames[label] = true;
    });
  }
  var catalogIds = [];
  var catalogSeen = {};
  var ownedAdd = [];
  var customNames = [];
  var customAdd = [];
  var customSeen = {};
  var customTotal = 0;
  var overflow = 0;
  var ownedRoom = ownedCap - shelfOwned.length;
  var customRoom = customCap - shelfCustom.length;
  if (ownedRoom < 0) ownedRoom = 0;
  if (customRoom < 0) customRoom = 0;
  for (i = 0; i < rows.length; i++) {
    var row = rows[i];
    var mapped = row.bggId === 152959 ? 13 : row.bggId;
    if (importCatalogGame(catalogByBggId, mapped)) {
      if (!catalogSeen[mapped]) {
        catalogSeen[mapped] = true;
        catalogIds.push(mapped);
        if (!haveOwned[mapped] && ownedAdd.length < ownedRoom) ownedAdd.push(mapped);
      }
      continue;
    }
    var folded = foldShelfText(row.name);
    if (folded && catalogNames[folded]) continue;
    var key = row.name.toLowerCase();
    if (customSeen[key]) continue;
    customSeen[key] = true;
    customTotal += 1;
    customNames.push(row.name);
    if (haveCustom[key]) continue;
    if (customAdd.length < customRoom) customAdd.push(row.name);
    else overflow += 1;
  }
  return {
    found: rows.length,
    catalog: catalogIds.length,
    catalogNew: ownedAdd.length,
    custom: customTotal,
    customNew: customAdd.length,
    customOverflow: overflow,
    customCap: customCap,
    ownedAdd: ownedAdd,
    customAdd: customAdd,
    replaceOwned: catalogIds.slice(0, ownedCap),
    replaceCustom: customNames.slice(0, customCap)
  };
}

export function applyImport(shelf, match, mode) {
  var plan = match && typeof match === "object" ? match : {};
  if (mode === "replace") {
    return {
      owned: Array.isArray(plan.replaceOwned) ? plan.replaceOwned.slice() : [],
      custom: Array.isArray(plan.replaceCustom) ? plan.replaceCustom.slice() : []
    };
  }
  var owned = shelf && Array.isArray(shelf.owned) ? shelf.owned.slice() : [];
  var custom = shelf && Array.isArray(shelf.custom) ? shelf.custom.slice() : [];
  var ownedSeen = {};
  var customSeen = {};
  var i;
  for (i = 0; i < owned.length; i++) ownedSeen[owned[i]] = true;
  var adding = Array.isArray(plan.ownedAdd) ? plan.ownedAdd : [];
  for (i = 0; i < adding.length; i++) {
    if (ownedSeen[adding[i]] || owned.length >= OWNED_CAP) continue;
    ownedSeen[adding[i]] = true;
    owned.push(adding[i]);
  }
  for (i = 0; i < custom.length; i++) customSeen[String(custom[i]).toLowerCase()] = true;
  var names = Array.isArray(plan.customAdd) ? plan.customAdd : [];
  for (i = 0; i < names.length; i++) {
    var key = String(names[i]).toLowerCase();
    if (customSeen[key] || custom.length >= CUSTOM_CAP) continue;
    customSeen[key] = true;
    custom.push(names[i]);
  }
  return { owned: owned, custom: custom };
}

export function importRemovalCount(shelf, match) {
  var next = applyImport(shelf, match, "replace");
  var keepOwned = {};
  var keepCustom = {};
  var n = 0;
  var i;
  for (i = 0; i < next.owned.length; i++) keepOwned[next.owned[i]] = true;
  for (i = 0; i < next.custom.length; i++) keepCustom[String(next.custom[i]).toLowerCase()] = true;
  var owned = shelf && Array.isArray(shelf.owned) ? shelf.owned : [];
  var custom = shelf && Array.isArray(shelf.custom) ? shelf.custom : [];
  for (i = 0; i < owned.length; i++) if (!keepOwned[owned[i]]) n += 1;
  for (i = 0; i < custom.length; i++) if (!keepCustom[String(custom[i]).toLowerCase()]) n += 1;
  return n;
}

var LOAN_DATE_RE = /^20[2-9][0-9]-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/;
var LOAN_ID_RE = /^(0|[1-9][0-9]{0,11})$/;
var LOAN_KEY_BAD = /[.*[\]/]/;

export function loanKeyOk(key) {
  if (typeof key !== "string") return false;
  if (!key || key.length > CUSTOM_MAX) return false;
  if (LOAN_KEY_BAD.test(key)) return false;
  if (key.indexOf("@") !== -1) return false;
  var i;
  for (i = 0; i < key.length; i++) {
    var code = key.charCodeAt(i);
    if (code < 32 || code === 127) return false;
  }
  return true;
}

export function validLoanDate(value) {
  return typeof value === "string" && LOAN_DATE_RE.test(value);
}

export function todayStamp(now) {
  var d = now instanceof Date ? now : new Date();
  if (!d || Number.isNaN(d.getTime())) return "";
  function two(n) { return (n < 10 ? "0" : "") + n; }
  var text = d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate());
  return validLoanDate(text) ? text : "";
}

export function loanBorrowerName(value) {
  return cleanFirstName(value);
}

function shelfIdSet(shelf) {
  var owned = {};
  var list = shelf && Array.isArray(shelf.owned) ? shelf.owned : [];
  var i;
  for (i = 0; i < list.length; i++) owned[String(list[i])] = true;
  return owned;
}

function shelfCustomSet(shelf) {
  var custom = {};
  var list = shelf && Array.isArray(shelf.custom) ? shelf.custom : [];
  var i;
  for (i = 0; i < list.length; i++) custom[list[i]] = true;
  return custom;
}

export function loanKeyForShelf(key, shelf) {
  if (!loanKeyOk(key)) return "";
  var owned = shelfIdSet(shelf);
  var custom = shelfCustomSet(shelf);
  if (LOAN_ID_RE.test(key)) return owned[key] ? key : "";
  return custom[key] ? key : "";
}

export function gameCanBeLoaned(game, shelf) {
  if (!game || game.unowned === true) return false;
  var id = Number(game.bggId);
  if (!Number.isFinite(id) || Math.floor(id) !== id || id < 0) return false;
  return loanKeyForShelf(String(id), shelf) === String(id);
}

export function customCanBeLoaned(name, shelf) {
  if (LOAN_ID_RE.test(String(name == null ? "" : name))) return false;
  return loanKeyForShelf(name, shelf) === name;
}

function blockedLoanKey(key, blockedIds) {
  if (!blockedIds) return false;
  if (typeof blockedIds.has === "function" && !Array.isArray(blockedIds)) {
    return blockedIds.has(key) || blockedIds.has(Number(key));
  }
  return !!blockedIds[key] || !!blockedIds[String(key)];
}

export function normalizeLoans(raw, shelf, blockedIds) {
  var doc = raw && typeof raw === "object" ? raw : {};
  var items = doc.items && typeof doc.items === "object" && !Array.isArray(doc.items) ? doc.items : {};
  var out = [];
  Object.keys(items).forEach(function (key) {
    if (blockedLoanKey(key, blockedIds)) return;
    if (loanKeyForShelf(key, shelf) !== key) return;
    var item = items[key];
    if (!item || typeof item !== "object" || Array.isArray(item)) return;
    var name = loanBorrowerName(item.borrowerName);
    var lentAt = validLoanDate(item.lentAt) ? item.lentAt : "";
    if (!name || !lentAt) return;
    out.push({ key: key, borrowerName: name, lentAt: lentAt });
  });
  out.sort(function (a, b) {
    if (a.lentAt !== b.lentAt) return a.lentAt < b.lentAt ? 1 : -1;
    if (a.borrowerName !== b.borrowerName) return a.borrowerName < b.borrowerName ? -1 : 1;
    return a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
  });
  if (out.length > LOAN_CAP) out = out.slice(0, LOAN_CAP);
  return out;
}

export function loansToMap(items) {
  var map = {};
  var list = Array.isArray(items) ? items : [];
  var i;
  for (i = 0; i < list.length && Object.keys(map).length < LOAN_CAP; i++) {
    var item = list[i];
    if (!item || loanKeyOk(item.key) !== true) continue;
    var name = loanBorrowerName(item.borrowerName);
    var lentAt = validLoanDate(item.lentAt) ? item.lentAt : "";
    if (!name || !lentAt) continue;
    map[item.key] = { borrowerName: name, lentAt: lentAt };
  }
  return map;
}

export function sameLoans(a, b) {
  var left = Array.isArray(a) ? a : [];
  var right = Array.isArray(b) ? b : [];
  if (left.length !== right.length) return false;
  var byKey = {};
  var i;
  for (i = 0; i < left.length; i++) byKey[left[i].key] = left[i];
  for (i = 0; i < right.length; i++) {
    var item = right[i];
    var other = byKey[item.key];
    if (!other || other.borrowerName !== item.borrowerName || other.lentAt !== item.lentAt) return false;
  }
  return true;
}

export function loanErrorMessage(code) {
  var text = typeof code === "string" ? code : "";
  if (text === "permission-denied" || text === "firestore/permission-denied") {
    return "The lent-to list isn't switched on yet. Please try again later.";
  }
  if (text === "resource-exhausted" || text === "firestore/resource-exhausted") {
    return "BGQuick has hit its free daily limit. Please try again tomorrow.";
  }
  return "Can't reach the shelf service. Check your connection.";
}

export function importPreviewText(match) {
  if (!match || !match.found) return "That collection has no owned games, or it's private.";
  var text = "Found " + match.found + " games you own on BGG. " +
    match.catalog + " are on BGQuick (" + match.catalogNew + " new to your shelf). " +
    match.custom + " aren't on BGQuick yet (" + match.customNew + " new";
  if (match.customOverflow) {
    text += "; " + match.customOverflow + " won't fit because a shelf can hold " + match.customCap + " extra games";
  }
  text += ").";
  return text;
}
