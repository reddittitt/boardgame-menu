/* Pure shelf helpers. No DOM and no Firebase, so Node tests can import this file. */

export var OWNER_NAMES = ["Cody", "Zeek", "Tim", "John", "Ryan", "Andrew"];
export var OWNED_CAP = 1000;
export var CUSTOM_CAP = 40;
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
    if (!game) continue;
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
    if (source[i] && foldShelfText(source[i].name) === needle) return source[i];
  }
  return null;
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
    if (!game || !Array.isArray(game.owners) || game.owners.indexOf(name) === -1) continue;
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
