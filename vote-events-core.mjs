/* Pure helpers for game-night vote pages. No DOM and no Firebase. */

export var POOL_CAP = 400;
export var HEARTS_CAP = 8;
export var VOTER_CAP = 40;
export var HORIZON_DAYS = 45;
export var SERVER_CLOSE = "T14:00";
export var TITLE_RE = /^[A-Za-z0-9 .,!&:()'-]{1,40}$/;
export var DATE_RE = /^20[2-9][0-9]-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/;
export var NIGHT_RE = /^night-\d{4}-\d{2}-\d{2}$/;
export var CLOSE_RE = /^20[2-9][0-9]-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}$/;
export var CRITERIA_KEYS = ["players", "time", "difficulty", "kind", "mechanic", "best"];
/* First names from the Whose games filter. Not BoardGameGeek usernames.
   "owners" is kept in memory only. The published rules do not allow that key,
   so criteriaForSave leaves it out. */
export var OWNER_NAMES = ["Cody", "Zeek", "Tim", "John", "Ryan", "Andrew"];

var CRITERIA_ORDER = {
  players: ["1", "2", "3", "4", "5", "6", "7"],
  time: ["under30", "30-60", "60-120", "120"],
  difficulty: ["easy", "medium", "heavy"],
  kind: ["party", "kids", "coop", "strategy", "card", "puzzle", "dice", "word", "duel"],
  owners: OWNER_NAMES
};

var MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

export function isVoteDate(id) {
  if (!DATE_RE.test(String(id || ""))) return false;
  var parts = String(id).split("-").map(Number);
  var dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return dt.getUTCFullYear() === parts[0] && dt.getUTCMonth() === parts[1] - 1 && dt.getUTCDate() === parts[2];
}

export function nightId(date) {
  return isVoteDate(date) ? "night-" + date : "";
}

export function isNightKey(key) {
  var text = String(key || "").trim().toLowerCase();
  if (!NIGHT_RE.test(text)) return "";
  return isVoteDate(text.slice(6)) ? text : "";
}

export function addIsoDays(iso, days) {
  var parts = String(iso || "").split("-").map(Number);
  if (parts.length !== 3 || parts.some(function (n) { return !isFinite(n); })) return "";
  var dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + Number(days || 0)));
  var month = String(dt.getUTCMonth() + 1);
  var day = String(dt.getUTCDate());
  if (month.length < 2) month = "0" + month;
  if (day.length < 2) day = "0" + day;
  return dt.getUTCFullYear() + "-" + month + "-" + day;
}

export function etParts(nowMs) {
  var formatted = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(new Date(nowMs));
  var map = {};
  var i;
  for (i = 0; i < formatted.length; i++) map[formatted[i].type] = formatted[i].value;
  if (map.hour === "24") map.hour = "00";
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour: map.hour,
    minute: map.minute,
    date: map.year + "-" + map.month + "-" + map.day
  };
}

/* closesAt is an Eastern Time wall clock, "YYYY-MM-DDTHH:mm".
   Compare it in America/New_York. Never pass it to Date.parse. */
export function etWallMillis(wall) {
  var text = String(wall || "");
  var match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(text);
  if (!match) return NaN;
  var year = Number(match[1]);
  var month = Number(match[2]);
  var day = Number(match[3]);
  var hour = Number(match[4]);
  var minute = Number(match[5]);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return NaN;
  var offsets = [4, 5, 6];
  var i;
  for (i = 0; i < offsets.length; i++) {
    var utc = Date.UTC(year, month - 1, day, hour + offsets[i], minute);
    var formatted = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23"
    }).formatToParts(new Date(utc));
    var map = {};
    var p;
    for (p = 0; p < formatted.length; p++) map[formatted[p].type] = formatted[p].value;
    var gotHour = map.hour === "24" ? "00" : map.hour;
    var got = map.year + "-" + map.month + "-" + map.day + "T" + gotHour + ":" + map.minute;
    if (got === text) return utc;
  }
  return NaN;
}

export function earlierWall(a, b, wall) {
  var left = String(a || "");
  var right = String(b || "");
  var fn = typeof wall === "function" ? wall : etWallMillis;
  var lm = left ? fn(left) : NaN;
  var rm = right ? fn(right) : NaN;
  var lok = lm === lm;
  var rok = rm === rm;
  if (lok && rok) return lm <= rm ? left : right;
  if (lok) return left;
  if (rok) return right;
  return left || right;
}

export function serverClose(eventId) {
  return isVoteDate(eventId) ? eventId + SERVER_CLOSE : "";
}

export function effectiveClose(doc, wall) {
  if (!doc || !isVoteDate(doc.eventId)) return "";
  var server = serverClose(doc.eventId);
  var extra = typeof doc.closesAt === "string" ? doc.closesAt : "";
  if (!CLOSE_RE.test(extra)) return server;
  return earlierWall(server, extra, wall);
}

export function pageStatus(doc, nowMs, wall) {
  var fn = typeof wall === "function" ? wall : etWallMillis;
  var close = effectiveClose(doc, fn);
  var at = close ? fn(close) : NaN;
  if (at === at && Number(nowMs) >= at) return "Ended";
  if (doc && doc.closed === true) return "Closed";
  return "Open";
}

export function serverWindowOpen(eventId, nowMs, wall) {
  var fn = typeof wall === "function" ? wall : etWallMillis;
  var at = fn(serverClose(eventId));
  if (at !== at) return false;
  return Number(nowMs) < at;
}

export function clockLabel(wallText) {
  var match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(String(wallText || ""));
  if (!match) return "";
  var hour = Number(match[4]);
  var minute = match[5];
  var ap = hour >= 12 ? "PM" : "AM";
  var h12 = hour % 12;
  if (h12 === 0) h12 = 12;
  return h12 + ":" + minute + " " + ap + " ET";
}

export function closePhrase(wallText) {
  var match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(String(wallText || ""));
  if (!match) return "";
  var month = Number(match[2]);
  var day = Number(match[3]);
  var clock = clockLabel(wallText);
  if (!clock || month < 1 || month > 12) return "";
  return clock + " on " + MONTHS[month - 1] + " " + day + ", " + match[1];
}

export function titleProblem(title) {
  var text = String(title == null ? "" : title);
  if (!text) return "Enter a title.";
  if (text !== text.trim()) return "The title can't start or end with a space.";
  if (text.length > 40) return "Keep the title to 40 characters.";
  if (!TITLE_RE.test(text)) return "Use letters, numbers, and simple punctuation.";
  return "";
}

export function heartsProblem(value, poolCount) {
  var n = Number(value);
  if (!isFinite(n) || Math.floor(n) !== n) return "Enter a whole number from 1 to 8.";
  if (n < 1 || n > HEARTS_CAP) return "Hearts per person have to be from 1 to 8.";
  if (poolCount != null && n > poolCount) return "Hearts per person can't be more than the number of games.";
  return "";
}

export function dateWindow(nowMs) {
  var today = etParts(nowMs).date;
  return { min: today, max: addIsoDays(today, HORIZON_DAYS) };
}

export function reservedDateMap(gameDays, pickerVote, existingIds) {
  var map = {};
  (gameDays || []).forEach(function (row) {
    var id = row && (row.date || row.id);
    if (id) map[String(id)] = "That date is already a Game Day.";
  });
  function claim(id) {
    if (id) map[String(id)] = "That date is already used by a vote page saved in the code.";
  }
  if (pickerVote && pickerVote.eventId) claim(pickerVote.eventId);
  if (pickerVote && pickerVote.events) {
    Object.keys(pickerVote.events).forEach(function (key) {
      var row = pickerVote.events[key];
      if (row && row.eventId) claim(row.eventId);
    });
  }
  (existingIds || []).forEach(function (id) {
    if (id && !map[id]) map[id] = "That date already has a vote page.";
  });
  return map;
}

export function nextFreeDate(min, max, reserved) {
  var cursor = min;
  var guard = 0;
  while (cursor && cursor <= max && guard < 60) {
    if (!reserved[cursor]) return cursor;
    cursor = addIsoDays(cursor, 1);
    guard += 1;
  }
  return "";
}

export function dateProblem(date, nowMs, reserved) {
  var text = String(date || "");
  if (!isVoteDate(text)) return "Enter a real date.";
  var window = dateWindow(nowMs);
  if (text < window.min || text > window.max) {
    return "Pick a date from " + window.min + " through " + window.max + ".";
  }
  if (reserved && reserved[text]) {
    var next = nextFreeDate(addIsoDays(text, 1), window.max, reserved) || nextFreeDate(window.min, window.max, reserved);
    var message = reserved[text];
    if (next && next !== text) message += " The next free date is " + next + ".";
    return message;
  }
  return "";
}

export function closesAtProblem(eventId, timeValue, nowMs, wall) {
  var fn = typeof wall === "function" ? wall : etWallMillis;
  if (!timeValue) return "";
  if (!/^\d{2}:\d{2}$/.test(String(timeValue))) return "Enter a time before 2:00 PM ET.";
  if (!isVoteDate(eventId)) return "Pick a date first.";
  var stamp = eventId + "T" + timeValue;
  if (!CLOSE_RE.test(stamp)) return "Enter a time before 2:00 PM ET.";
  var at = fn(stamp);
  var limit = fn(serverClose(eventId));
  if (at !== at || limit !== limit) return "Enter a time before 2:00 PM ET.";
  if (at >= limit) return "That time is not earlier than 2:00 PM ET.";
  if (at <= Number(nowMs)) return "That time has already passed.";
  return "";
}

function criteriaList(value) {
  var list = [];
  if (typeof value === "string") {
    if (value) list.push(value);
  } else if (Array.isArray(value)) {
    value.forEach(function (item) {
      if (typeof item === "string" && item) list.push(item);
    });
  }
  var seen = {};
  var out = [];
  list.forEach(function (item) {
    if (seen[item]) return;
    seen[item] = true;
    out.push(item);
  });
  return out;
}

function orderBy(values, order) {
  if (!order || !order.length) return values.slice();
  var rank = {};
  order.forEach(function (id, index) {
    if (rank[id] == null) rank[id] = index;
  });
  return values.slice().sort(function (a, b) {
    var ia = Object.prototype.hasOwnProperty.call(rank, a) ? rank[a] : 1000000;
    var ib = Object.prototype.hasOwnProperty.call(rank, b) ? rank[b] : 1000000;
    if (ia !== ib) return ia - ib;
    return 0;
  });
}

export function cleanCriteria(raw, orders) {
  var source = raw && typeof raw === "object" ? raw : {};
  var rank = orders || CRITERIA_ORDER;
  var out = {};
  CRITERIA_KEYS.forEach(function (key) {
    if (key === "best") return;
    var values = orderBy(criteriaList(source[key]), rank[key]);
    if (values.length) out[key] = values;
  });
  if (source.best === true && out.players && out.players.length) out.best = true;
  var owners = orderBy(criteriaList(source.owners).filter(function (name) {
    return OWNER_NAMES.indexOf(name) !== -1;
  }), rank.owners || OWNER_NAMES);
  if (owners.length) out.owners = owners;
  return out;
}

/* One checked option is a string, matching pages saved before multi-select.
   Two or more are an array. owners is omitted: the rules' criteria keys do
   not include it, and a write that added the key would be rejected. */
export function criteriaForSave(raw) {
  var clean = cleanCriteria(raw);
  var out = {};
  CRITERIA_KEYS.forEach(function (key) {
    if (key === "best") {
      if (clean.best === true) out.best = true;
      return;
    }
    var values = clean[key];
    if (!values || !values.length) return;
    out[key] = values.length === 1 ? values[0] : values.slice();
  });
  return out;
}

export function cleanSlugList(list) {
  var seen = {};
  var out = [];
  (Array.isArray(list) ? list : []).forEach(function (item) {
    var slug = String(item || "");
    if (!slug || seen[slug] || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return;
    seen[slug] = true;
    out.push(slug);
  });
  return out;
}

export function composePool(games, criteria, removed, added, matches) {
  var test = typeof matches === "function" ? matches : function () { return false; };
  var chosen = cleanCriteria(criteria);
  var drop = {};
  cleanSlugList(removed).forEach(function (slug) { drop[slug] = true; });
  var seen = {};
  var pool = [];
  var bySlug = {};
  (games || []).forEach(function (game) {
    if (!game || !game.slug) return;
    bySlug[game.slug] = game;
    if (seen[game.slug] || drop[game.slug]) return;
    if (!test(game, chosen)) return;
    seen[game.slug] = true;
    pool.push(game.slug);
  });
  cleanSlugList(added).forEach(function (slug) {
    if (seen[slug] || drop[slug]) return;
    var game = bySlug[slug];
    if (!game || !test(game, { owners: OWNER_NAMES.slice() })) return;
    seen[slug] = true;
    pool.push(slug);
  });
  return pool;
}

export function leadFor(picks) {
  var n = Number(picks);
  if (!isFinite(n) || n < 1) n = HEARTS_CAP;
  n = Math.floor(n);
  return "Heart the games you'd like to play. Pick up to " + n + ", save them with your first name, and everyone can see the results.";
}

function decodeValue(value) {
  if (!value || typeof value !== "object") return undefined;
  if (Object.prototype.hasOwnProperty.call(value, "stringValue")) return value.stringValue;
  if (Object.prototype.hasOwnProperty.call(value, "integerValue")) return Number(value.integerValue);
  if (Object.prototype.hasOwnProperty.call(value, "doubleValue")) return Number(value.doubleValue);
  if (Object.prototype.hasOwnProperty.call(value, "booleanValue")) return value.booleanValue === true;
  if (Object.prototype.hasOwnProperty.call(value, "nullValue")) return null;
  if (Object.prototype.hasOwnProperty.call(value, "timestampValue")) return value.timestampValue;
  if (Object.prototype.hasOwnProperty.call(value, "arrayValue")) {
    var values = value.arrayValue && value.arrayValue.values;
    if (!Array.isArray(values)) return [];
    return values.map(decodeValue);
  }
  if (Object.prototype.hasOwnProperty.call(value, "mapValue")) {
    var fields = value.mapValue && value.mapValue.fields;
    var out = {};
    if (fields && typeof fields === "object") {
      Object.keys(fields).forEach(function (key) { out[key] = decodeValue(fields[key]); });
    }
    return out;
  }
  return undefined;
}

export function decodeFirestoreRest(body) {
  if (!body || typeof body !== "object" || !body.fields || typeof body.fields !== "object") return null;
  var out = {};
  Object.keys(body.fields).forEach(function (key) { out[key] = decodeValue(body.fields[key]); });
  return out;
}

export function guestConfig(doc, key) {
  var id = isNightKey(key);
  if (!id || !doc || typeof doc !== "object") return null;
  var eventId = String(doc.eventId || "");
  if (id !== "night-" + eventId || !isVoteDate(eventId)) return null;
  var title = String(doc.title || "").trim();
  if (!TITLE_RE.test(title)) title = "Game Night";
  var picks = Number(doc.picksMax);
  if (!isFinite(picks) || picks < 1) picks = 1;
  picks = Math.floor(picks);
  if (picks > HEARTS_CAP) picks = HEARTS_CAP;
  var slugs = cleanSlugList(doc.slugs).slice(0, POOL_CAP);
  if (!slugs.length) return null;
  var cfg = {
    eventId: eventId,
    picksMax: picks,
    title: title,
    lead: leadFor(picks),
    pool: { slugs: slugs },
    closed: doc.closed === true
  };
  if (typeof doc.closesAt === "string" && CLOSE_RE.test(doc.closesAt)) cfg.closesAt = doc.closesAt;
  return cfg;
}

export function firestoreRestUrl(projectId, apiKey, docId) {
  var id = isNightKey(docId);
  if (!id || !projectId || !apiKey) return "";
  return "https://firestore.googleapis.com/v1/projects/" + projectId +
    "/databases/(default)/documents/voteEvents/" + id + "?key=" + apiKey;
}

export function shareLink(originPath, docId) {
  var id = isNightKey(docId);
  if (!id) return "";
  return String(originPath || "") + "#/pick?who=cody&event=" + id;
}

export function resultsLink(originPath, docId) {
  var id = isNightKey(docId);
  if (!id) return "";
  return String(originPath || "") + "#/pick/results?who=cody&event=" + id;
}

export function saveErrorMessage(code) {
  if (code === "permission-denied") {
    return "This account can't create vote pages. Check that the owner setting is on.";
  }
  return "Couldn't save. Check your connection and try again.";
}

export function fixedPages(pickerVote) {
  var pages = [];
  if (pickerVote && pickerVote.eventId) {
    pages.push({
      key: "",
      title: "Vacation",
      eventId: String(pickerVote.eventId),
      picksMax: pickerVote.picksMax
    });
  }
  if (pickerVote && pickerVote.events) {
    Object.keys(pickerVote.events).forEach(function (key) {
      var row = pickerVote.events[key] || {};
      pages.push({
        key: key,
        title: row.title ? String(row.title) : key,
        eventId: row.eventId ? String(row.eventId) : "",
        picksMax: row.picksMax
      });
    });
  }
  return pages;
}
