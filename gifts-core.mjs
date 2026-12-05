/* Pure gift-list helpers. No DOM and no Firebase, so Node tests can import this file. */

export var ITEM_CAP = 200;
export var NOTE_MAX = 140;
export var CUSTOM_MAX = 60;

export function foldGiftText(value) {
  var text = String(value == null ? "" : value);
  try { text = text.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  catch (err) {}
  text = text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
  return text;
}

export function cleanCustomName(value) {
  var text = String(value == null ? "" : value);
  var i;
  for (i = 0; i < text.length; i++) {
    var code = text.charCodeAt(i);
    if (code < 32 || code === 127) return "";
  }
  text = text.replace(/[<>]/g, "");
  text = text.trim().replace(/\s+/g, " ");
  if (!text || text.length > CUSTOM_MAX) return "";
  if (text.indexOf("@") !== -1) return "";
  return text;
}

/* Empty is a valid note. null means the note is not allowed. */
export function cleanNote(value) {
  if (value == null || value === "") return "";
  var text = String(value);
  var i;
  for (i = 0; i < text.length; i++) {
    var code = text.charCodeAt(i);
    if (code < 32 || code === 127) return null;
  }
  text = text.replace(/[<>]/g, "");
  text = text.trim().replace(/\s+/g, " ");
  if (!text) return "";
  if (text.indexOf("@") !== -1) return null;
  if (text.length > NOTE_MAX) return null;
  return text;
}

export function cleanListName(value) {
  if (typeof value !== "string") return "";
  var name = value.trim().replace(/\s+/g, " ");
  if (name.length > 24) name = name.slice(0, 24).trim();
  if (!name) return "";
  if (/[@<>/0-9]/.test(name)) return "";
  return name;
}

export function catalogItemId(bggId) {
  return "b" + String(bggId);
}

export function newCustomId(used) {
  var alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  var n;
  var i;
  for (n = 0; n < 8; n++) {
    var id = "c";
    for (i = 0; i < 8; i++) id += alphabet.charAt(Math.floor(Math.random() * alphabet.length));
    if (!used || !used[id]) return id;
  }
  return "c" + Date.now().toString(36);
}

function gameById(known, bggId) {
  if (!known) return null;
  if (typeof known.get === "function" && !Array.isArray(known)) {
    return known.get(bggId) || known.get(String(bggId)) || null;
  }
  if (Array.isArray(known)) {
    var i;
    for (i = 0; i < known.length; i++) {
      if (known[i] && Number(known[i].bggId) === bggId) return known[i];
    }
    return null;
  }
  return known[bggId] || known[String(bggId)] || null;
}

function validItemId(id) {
  return typeof id === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(id);
}

function noteFrom(value) {
  if (!value || value.note == null || value.note === "") return "";
  var cleaned = cleanNote(value.note);
  return typeof cleaned === "string" ? cleaned : "";
}

export function normalizeGiftItem(id, value, known) {
  if (!validItemId(id) || !value || typeof value !== "object" || Array.isArray(value)) return null;
  var note = noteFrom(value);
  var bggId = value.bggId;
  if (typeof bggId === "number" && Number.isFinite(bggId) && Math.floor(bggId) === bggId && bggId > 0) {
    var game = gameById(known, bggId);
    if (!game || !game.slug) return null;
    return {
      id: id,
      kind: "catalog",
      bggId: bggId,
      slug: String(game.slug),
      name: String(game.name || ""),
      note: note
    };
  }
  var name = cleanCustomName(value.name);
  if (!name) return null;
  return { id: id, kind: "custom", name: name, note: note };
}

export function normalizeGiftList(raw, known) {
  var doc = raw && typeof raw === "object" ? raw : {};
  var items = [];
  var seen = {};
  var map = doc.items && typeof doc.items === "object" && !Array.isArray(doc.items) ? doc.items : {};
  Object.keys(map).forEach(function (id) {
    if (items.length >= ITEM_CAP || seen[id]) return;
    var item = normalizeGiftItem(id, map[id], known);
    if (!item) return;
    if (item.kind === "catalog" && seen["bgg:" + item.bggId]) return;
    seen[id] = true;
    if (item.kind === "catalog") seen["bgg:" + item.bggId] = true;
    items.push(item);
  });
  items.sort(function (a, b) {
    var an = foldGiftText(a.name || a.slug);
    var bn = foldGiftText(b.name || b.slug);
    if (an !== bn) return an < bn ? -1 : 1;
    return a.id < b.id ? -1 : 1;
  });
  return { firstName: cleanListName(doc.firstName), items: items };
}

export function itemsToMap(items) {
  var map = {};
  var list = Array.isArray(items) ? items : [];
  var i;
  for (i = 0; i < list.length; i++) {
    var item = list[i];
    if (!item || !validItemId(item.id)) continue;
    var value;
    if (item.kind === "catalog") {
      if (typeof item.bggId !== "number" || !item.slug) continue;
      value = { bggId: item.bggId, slug: item.slug };
    } else {
      var name = cleanCustomName(item.name);
      if (!name) continue;
      value = { name: name };
    }
    var note = cleanNote(item.note);
    if (typeof note === "string" && note) value.note = note;
    map[item.id] = value;
  }
  return map;
}

export function sameGiftItems(a, b) {
  var left = Array.isArray(a) ? a : [];
  var right = Array.isArray(b) ? b : [];
  if (left.length !== right.length) return false;
  var byId = {};
  var i;
  for (i = 0; i < left.length; i++) byId[left[i].id] = left[i];
  for (i = 0; i < right.length; i++) {
    var item = right[i];
    var got = byId[item.id];
    if (!got || got.kind !== item.kind) return false;
    if ((got.note || "") !== (item.note || "")) return false;
    if (item.kind === "catalog") {
      if (got.bggId !== item.bggId || got.slug !== item.slug) return false;
    } else if (got.name !== item.name) return false;
  }
  return true;
}

export function claimLabel(claimerUid, viewerUid) {
  if (!claimerUid) return "";
  if (viewerUid && claimerUid === viewerUid) return "You claimed this";
  return "Claimed";
}

/* The list owner gets no label and no buttons, even if a claimer id is passed in. */
export function claimPresentation(claimerUid, viewerUid, listUid) {
  if (!viewerUid || !listUid || viewerUid === listUid) {
    return { label: "", canClaim: false, canUnclaim: false };
  }
  var label = claimLabel(claimerUid, viewerUid);
  if (!label) return { label: "", canClaim: true, canUnclaim: false };
  if (label === "You claimed this") return { label: label, canClaim: false, canUnclaim: true };
  return { label: "Claimed", canClaim: false, canUnclaim: false };
}

export function searchCatalog(games, query) {
  var source = Array.isArray(games) ? games : [];
  var needle = foldGiftText(query);
  if (!needle) return [];
  var hits = [];
  var i;
  for (i = 0; i < source.length; i++) {
    var game = source[i];
    if (!game) continue;
    var matched = foldGiftText(game.name).indexOf(needle) !== -1;
    var aliases = game.aliases;
    if (!matched && Array.isArray(aliases)) {
      var a;
      for (a = 0; a < aliases.length; a++) {
        if (foldGiftText(aliases[a]).indexOf(needle) !== -1) {
          matched = true;
          break;
        }
      }
    }
    if (matched) hits.push(game);
  }
  hits.sort(function (a, b) {
    var aStart = foldGiftText(a.name).indexOf(needle) === 0 ? 0 : 1;
    var bStart = foldGiftText(b.name).indexOf(needle) === 0 ? 0 : 1;
    if (aStart !== bStart) return aStart - bStart;
    return String(a.name || "").localeCompare(String(b.name || ""));
  });
  return hits;
}

export function catalogMatch(games, query) {
  var source = Array.isArray(games) ? games : [];
  var needle = foldGiftText(query);
  if (!needle) return null;
  var i;
  for (i = 0; i < source.length; i++) {
    if (source[i] && foldGiftText(source[i].name) === needle) return source[i];
  }
  return null;
}

export function giftErrorMessage(code) {
  var text = typeof code === "string" ? code : "";
  if (text === "permission-denied" || text === "firestore/permission-denied") {
    return "Gift lists aren't switched on yet. Please try again later.";
  }
  if (text === "resource-exhausted" || text === "firestore/resource-exhausted") {
    return "BGQuick has hit its free daily limit. Please try again tomorrow.";
  }
  return "Can't reach the gift list service. Check your connection.";
}
