/* Monthly Game Day. Dates and food rules come from data/game-days.json.
   RSVPs, food claims, and table sign-ups go to the Apps Script /exec URL.
   The edit key stays in localStorage and is never shown. */
(function (root) {
  var LOCATION_BEFORE = "Location shared after you RSVP";
  var LOCATION_AFTER = "CRPC";
  var KEY_NAME = "bgq-gameday-key";
  var EXPERIENCE_LABELS = {
    "new": "New to it",
    played: "Played before",
    teach: "Can teach"
  };
  var START_TIMES = [
    "15:00", "15:30", "16:00", "16:30", "17:00", "17:30",
    "18:00", "18:30", "19:00", "19:30", "20:00", "20:30"
  ];
  var OWNER_NAMES = ["Cody", "Zeek", "Tim", "John", "Ryan", "Andrew"];
  var BALLOT_PAGE = 40;
  var VOTER_NAMES_KEY = "bgq-gameday-voter-names";
  var VOTER_NAMES_MAX = 12;
  var CLOSED_FALLBACK = "Voting closed at 2:00 PM ET";
  var POLL_BASE_MS = 30000;
  var STAMP_EVERY_MS = 15000;
  var VISIBLE_REFRESH_MS = 2000;
  var POLL_RETRY_NOTE = "Couldn't refresh. Trying again in a minute.";

  function pad(n) {
    return (n < 10 ? "0" : "") + n;
  }

  function validDate(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
    var p = iso.split("-");
    var dt = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    return dt.getUTCFullYear() === +p[0] && dt.getUTCMonth() === +p[1] - 1 && dt.getUTCDate() === +p[2];
  }

  function formatDate(iso) {
    var p = String(iso || "").split("-");
    var dt = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    try {
      return new Intl.DateTimeFormat("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC"
      }).format(dt);
    } catch (e) {
      return iso;
    }
  }

  function formatNum(n) {
    if (!isFinite(n)) return "0";
    if (Math.abs(n - Math.round(n)) < 1e-6) return String(Math.round(n));
    return String(Math.round(n * 10) / 10);
  }

  function endpointOpen(url) {
    var u = String(url || "").trim();
    if (!u || /PASTE|REPLACE|YOUR_/i.test(u)) return false;
    if (/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec\/?$/.test(u)) return true;
    if (/^http:\/\/(127\.0\.0\.1|localhost):\d+\/exec\/?$/.test(u)) return true;
    return false;
  }


  function payloadHasTables(payload) {
    return !!(payload && Object.prototype.hasOwnProperty.call(payload, "tables"));
  }

  function parseConfig(raw) {
    var data = raw && typeof raw === "object" ? raw : {};
    var dates = [];
    var list = Array.isArray(data.dates) ? data.dates : [];
    list.forEach(function (item) {
      var date = typeof item === "string" ? item : item && item.date;
      var id = typeof item === "string" ? item : item && (item.id || item.date);
      var note = item && typeof item === "object" ? String(item.note || "") : "";
      date = String(date || "");
      id = String(id || "");
      if (!validDate(date)) return;
      if (!/^[a-z0-9-]{1,40}$/.test(id)) return;
      dates.push({ id: id, date: date, note: note.slice(0, 160) });
    });
    dates.sort(function (a, b) {
      if (a.date < b.date) return -1;
      if (a.date > b.date) return 1;
      return 0;
    });
    var food = data.food && typeof data.food === "object" ? data.food : {};
    var kid = Number(food.kidWeight);
    var maybe = Number(food.maybeWeight);
    if (!isFinite(kid) || kid < 0) kid = 0.5;
    if (!isFinite(maybe) || maybe < 0) maybe = 0.5;
    var items = [];
    (Array.isArray(food.items) ? food.items : []).forEach(function (item) {
      if (!item || !/^[a-z0-9-]{1,40}$/.test(String(item.id || ""))) return;
      var every = Number(item.every);
      var amount = Number(item.amount);
      if (!(every > 0) || !(amount > 0)) return;
      items.push({
        id: String(item.id),
        label: String(item.label || item.id).slice(0, 80),
        every: every,
        amount: amount,
        unit: String(item.unit || "item").slice(0, 40),
        unitPlural: String(item.unitPlural || "").slice(0, 40)
      });
    });
    return {
      endpoint: String(data.endpoint || "").trim(),
      timeLabel: String(data.timeLabel || "3:00–9:00 PM").slice(0, 40),
      dates: dates,
      food: { kidWeight: kid, maybeWeight: maybe, items: items }
    };
  }

  function nextDate(dates, today) {
    var i;
    for (i = 0; i < dates.length; i++) {
      if (dates[i].date >= today) return dates[i];
    }
    return null;
  }

  function foodPeople(rsvps, rules) {
    var kid = rules && isFinite(Number(rules.kidWeight)) ? Number(rules.kidWeight) : 0.5;
    var maybe = rules && isFinite(Number(rules.maybeWeight)) ? Number(rules.maybeWeight) : 0.5;
    if (kid < 0) kid = 0.5;
    if (maybe < 0) maybe = 0.5;
    var people = 0;
    (rsvps || []).forEach(function (row) {
      var weight = row.status === "going" ? 1 : row.status === "maybe" ? maybe : 0;
      if (!weight) return;
      people += weight * ((Number(row.adults) || 0) + kid * (Number(row.kids) || 0));
    });
    return { people: people, kidWeight: kid, maybeWeight: maybe };
  }

  function suggestedCount(item, people) {
    if (!(people > 0) || !item) return 0;
    return Math.ceil((people / item.every) * item.amount - 1e-9);
  }

  function unitName(item, n) {
    if (n === 1) return item.unit;
    return item.unitPlural || item.unit + "s";
  }

  function suggestionLine(item, people) {
    var count = suggestedCount(item, people);
    var label = item.label;
    if (!(people > 0)) {
      if (item.every === 1) return label + ": about " + formatNum(item.amount) + " per person. Waiting on RSVPs to estimate a count.";
      return label + ": " + formatNum(item.amount) + " " + unitName(item, item.amount) + " for every " + formatNum(item.every) + " people. Waiting on RSVPs to estimate a count.";
    }
    if (item.every === 1) return label + ": about " + formatNum(item.amount) + " per person, so ~" + count + " " + unitName(item, count);
    return label + ": " + count + " " + unitName(item, count) + " for " + formatNum(people) + " people";
  }

  function plural(n, one, many) {
    return n + " " + (n === 1 ? one : many);
  }

  function totalsText(rsvps) {
    var going = [];
    var maybe = [];
    var i;
    for (i = 0; i < rsvps.length; i++) {
      if (rsvps[i].status === "going") going.push(rsvps[i]);
      else if (rsvps[i].status === "maybe") maybe.push(rsvps[i]);
    }
    if (!rsvps.length) return "Nobody has RSVPed yet.";
    var adults = 0;
    var kids = 0;
    going.forEach(function (row) {
      adults += row.adults;
      kids += row.kids;
    });
    var parts = [
      plural(going.length, "family", "families") + " going",
      plural(adults, "adult", "adults"),
      plural(kids, "kid", "kids"),
      plural(adults + kids, "person", "people")
    ];
    if (maybe.length) parts.push(plural(maybe.length, "family", "families") + " maybe");
    return parts.join(" · ");
  }

  function foodIntro(stats) {
    var half = Math.abs(stats.kidWeight - 0.5) < 1e-6;
    var kidPhrase = half ? "Kids count as half an adult for food." : "Kids count as " + formatNum(stats.kidWeight) + " of an adult for food.";
    if (!(stats.people > 0)) return "Quantities scale with RSVPs. " + kidPhrase;
    return "Planning food for about " + formatNum(stats.people) + " people. " + kidPhrase;
  }

  function experienceLabel(code) {
    return EXPERIENCE_LABELS[code] || "";
  }

  function playerSpan(value) {
    if (value == null || value === "") return null;
    var text = String(value).trim();
    if (!text || /^(none|varies)$/i.test(text)) return null;
    var nums = text.match(/\d+/g);
    if (!nums) return null;
    var values = nums.map(Number);
    var min = Math.min.apply(null, values);
    var max = Math.max.apply(null, values);
    var open = /(\+|or more|and up)/i.test(text);
    if (open) max = Math.max(max, 99);
    return { min: min, max: max, open: open };
  }

  function maxPlayersFromGame(game) {
    if (!game || typeof game !== "object") return null;
    var span = playerSpan(game.players);
    if (span && !span.open) return span.max;
    var rec = playerSpan(game.playerPoll && game.playerPoll.recommended);
    if (rec && !rec.open) return rec.max;
    if (span && span.open) return Math.min(Math.max(span.min, 4), 12);
    if (rec) return Math.min(rec.max, 12);
    return null;
  }

  function formatStartTime(value) {
    var text = String(value || "");
    if (!/^\d{2}:\d{2}$/.test(text)) return text;
    var hour = Number(text.slice(0, 2));
    var minute = text.slice(3);
    var suffix = hour >= 12 ? "PM" : "AM";
    var twelve = hour % 12;
    if (twelve === 0) twelve = 12;
    return twelve + ":" + minute + " " + suffix;
  }

  function needsTeacher(players) {
    var list = players || [];
    var i;
    for (i = 0; i < list.length; i++) {
      if (list[i] && list[i].experience === "teach") return false;
    }
    return list.length > 0;
  }

  function seatsTaken(table) {
    return table && Array.isArray(table.players) ? table.players.length : 0;
  }

  function tableFull(table) {
    if (!table) return false;
    var seats = Number(table.seats) || 0;
    return seats > 0 && seatsTaken(table) >= seats;
  }

  function filterGames(games, query) {
    var q = String(query || "").trim().toLowerCase();
    var list = Array.isArray(games) ? games : [];
    if (!q) return list.slice(0, 12);
    var out = [];
    var i;
    for (i = 0; i < list.length; i++) {
      var name = String(list[i].name || "");
      if (name.toLowerCase().indexOf(q) !== -1) out.push(list[i]);
      if (out.length >= 12) break;
    }
    return out;
  }

  function ownersForId(map, bggId) {
    var row = map && map[String(bggId || "")];
    return Array.isArray(row) ? row.slice() : [];
  }

  function orderOwners(list) {
    var source = Array.isArray(list) ? list : [];
    var seen = {};
    var next = [];
    OWNER_NAMES.forEach(function (name) {
      if (source.indexOf(name) !== -1 && !seen[name]) {
        seen[name] = true;
        next.push(name);
      }
    });
    return next;
  }

  function resolveOwners(game, map) {
    var gathered = ownersForId(map, game && game.bggId);
    if (String(game && game.bggId) === "13") gathered = gathered.concat(ownersForId(map, "152959"));
    if (game && game.unowned === true) return orderOwners(gathered);
    if (game && (game.mine === true || (game.mine !== true && game.group !== true))) {
      if (gathered.indexOf("Cody") === -1) gathered.push("Cody");
    }
    return orderOwners(gathered);
  }

  function parseCatalog(raw) {
    var data = raw && typeof raw === "object" ? raw : {};
    var enrich = data.enrich && typeof data.enrich === "object" ? data.enrich : {};
    var map = data.ownersByBggId && typeof data.ownersByBggId === "object" ? data.ownersByBggId : {};
    var names = Array.isArray(data.names) ? data.names : [];
    var out = [];
    names.forEach(function (name) {
      var title = String(name || "").trim();
      if (!title) return;
      var slug = title.toLowerCase().replace(/[:'"]/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
      var game = Object.assign({ name: title, slug: slug }, enrich[slug] || {});
      if (game.unowned === true) return;
      var row = {
        name: title,
        slug: slug,
        aliases: Array.isArray(game.aliases) ? game.aliases.slice() : [],
        players: game.players || "",
        playerPoll: game.playerPoll || null,
        maxPlayers: maxPlayersFromGame(game),
        bggId: game.bggId == null || game.bggId === "" ? "" : String(game.bggId),
        owners: resolveOwners(game, map)
      };
      var preApi = root.BGQPreordered;
      var preOk = !!(preApi && typeof preApi.has === "function" && !(typeof preApi.failed === "function" && preApi.failed()));
      row.preordered = !!(preOk && preApi.has(row.bggId));
      if (Object.prototype.hasOwnProperty.call(game, "group")) row.group = game.group;
      if (Object.prototype.hasOwnProperty.call(game, "mine")) row.mine = game.mine;
      if (game.cover) row.cover = String(game.cover);
      if (game.weight != null && game.weight !== "") row.weight = game.weight;
      if (game.time != null && String(game.time).trim() !== "") row.time = String(game.time).trim().slice(0, 40);
      out.push(row);
    });
    return out;
  }

  function ballotFitsSize(game, size) {
    var key = String(size || "all");
    if (!key || key === "all") return true;
    var span = playerSpan(game && game.players);
    if (!span) return true;
    if (key === "6+") return span.max >= 6;
    var count = Number(key);
    if (!isFinite(count)) return true;
    return span.min <= count && count <= span.max;
  }

  function ballotQueryMatch(game, query) {
    var q = String(query || "").trim().toLowerCase();
    if (!q) return true;
    if (String(game && game.name || "").toLowerCase().indexOf(q) !== -1) return true;
    var aliases = game && game.aliases;
    if (!Array.isArray(aliases)) return false;
    var i;
    for (i = 0; i < aliases.length; i++) {
      if (String(aliases[i] || "").toLowerCase().indexOf(q) !== -1) return true;
    }
    return false;
  }

  function playOwners(game) {
    if (root.BGQPreordered && typeof root.BGQPreordered.playOwners === "function") {
      return root.BGQPreordered.playOwners(game);
    }
    var owners = game && Array.isArray(game.owners) ? game.owners.slice() : [];
    if (game && game.preordered) {
      return owners.filter(function (name) { return name !== "Cody"; });
    }
    return owners;
  }

  function ballotOwnerMatch(game, selected) {
    var owners = playOwners(game);
    var list = Array.isArray(selected) ? selected : [];
    var i;
    for (i = 0; i < list.length; i++) {
      if (owners.indexOf(list[i]) !== -1) return true;
    }
    return false;
  }

  function sortBallot(games, countOf) {
    return (Array.isArray(games) ? games.slice() : []).sort(function (a, b) {
      var ac = typeof countOf === "function" ? Number(countOf(a && a.slug)) || 0 : 0;
      var bc = typeof countOf === "function" ? Number(countOf(b && b.slug)) || 0 : 0;
      if (bc !== ac) return bc - ac;
      var byName = String(a && a.name || "").localeCompare(String(b && b.name || ""), undefined, { sensitivity: "base" });
      if (byName) return byName;
      var as = String(a && a.slug || "");
      var bs = String(b && b.slug || "");
      if (as < bs) return -1;
      if (as > bs) return 1;
      return 0;
    });
  }

  function ballotGames(games, options) {
    var opts = options || {};
    var selected = Array.isArray(opts.owners) ? opts.owners : [];
    var draft = {};
    var picked = Array.isArray(opts.draft) ? opts.draft : [];
    var i;
    for (i = 0; i < picked.length; i++) draft[picked[i]] = true;
    var hearted = [];
    var rest = [];
    var list = Array.isArray(games) ? games : [];
    for (i = 0; i < list.length; i++) {
      var game = list[i];
      if (!game || !game.slug) continue;
      if (draft[game.slug]) {
        hearted.push(game);
        continue;
      }
      if (!selected.length) continue;
      if (!ballotOwnerMatch(game, selected)) continue;
      if (!ballotFitsSize(game, opts.size)) continue;
      if (!ballotQueryMatch(game, opts.query)) continue;
      rest.push(game);
    }
    return sortBallot(hearted, opts.countOf).concat(sortBallot(rest, opts.countOf));
  }

  function voteClosedCopy(label) {
    var text = String(label || "").trim();
    if (!text) return CLOSED_FALLBACK;
    return "Voting closed at " + text;
  }

  root.GameDay = {
    parseConfig: parseConfig,
    foodPeople: foodPeople,
    suggestedCount: suggestedCount,
    suggestionLine: suggestionLine,
    totalsText: totalsText,
    nextDate: nextDate,
    formatDate: formatDate,
    endpointOpen: endpointOpen,
    payloadHasTables: payloadHasTables,
    validDate: validDate,
    experienceLabel: experienceLabel,
    playerSpan: playerSpan,
    maxPlayersFromGame: maxPlayersFromGame,
    formatStartTime: formatStartTime,
    needsTeacher: needsTeacher,
    seatsTaken: seatsTaken,
    tableFull: tableFull,
    filterGames: filterGames,
    parseCatalog: parseCatalog,
    ballotFitsSize: ballotFitsSize,
    ballotQueryMatch: ballotQueryMatch,
    ballotOwnerMatch: ballotOwnerMatch,
    sortBallot: sortBallot,
    ballotGames: ballotGames,
    voteClosedCopy: voteClosedCopy,
    OWNER_NAMES: OWNER_NAMES,
    BALLOT_PAGE: BALLOT_PAGE,
    START_TIMES: START_TIMES,
    EXPERIENCE_LABELS: EXPERIENCE_LABELS
  };

  if (!root.document) return;

  var state = {
    config: null,
    event: null,
    open: false,
    rsvps: [],
    food: [],
    tables: [],
    tablesReady: false,
    catalog: [],
    loaded: false,
    loadError: ""
  };
  var ui = { editingId: "", error: "", status: "", saving: false, gameQuery: "", pickedMax: null, touched: false, actionHost: null, statusTimer: 0 };
  var drafts = {};
  var voteGen = 0;
  var votePoll = {
    timer: 0,
    closeTimer: 0,
    stampTimer: 0,
    delay: POLL_BASE_MS,
    failures: 0,
    inflight: false,
    stopped: true,
    finalArmed: false,
    lastSuccessAt: 0,
    domKey: ""
  };
  var vote = {
    ready: false,
    loaded: false,
    loadError: "",
    open: true,
    closesAt: "",
    closesLabel: "",
    votes: [],
    authoritative: [],
    draft: [],
    name: "",
    savedId: "",
    savedPicks: [],
    savedName: "",
    error: "",
    status: "",
    saving: false,
    owners: OWNER_NAMES.slice(),
    size: "all",
    query: "",
    limit: BALLOT_PAGE,
    touched: false,
    focusError: false,
    hashDone: false,
    updatedAt: 0,
    pollNote: ""
  };
  var mainEl = document.getElementById("gd");

  function pageToday() {
    var on = "";
    try { on = new URLSearchParams(window.location.search).get("on") || ""; } catch (e) {}
    if (validDate(on)) return on;
    var d = new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function randomId() {
    var bytes = new Uint8Array(16);
    if (root.crypto && root.crypto.getRandomValues) root.crypto.getRandomValues(bytes);
    else {
      for (var i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    var out = "";
    for (var j = 0; j < bytes.length; j++) out += bytes[j].toString(16).padStart(2, "0");
    return out;
  }

  function storageGet(name) {
    try { return localStorage.getItem(name) || ""; } catch (e) { return ""; }
  }

  function storageSet(name, value) {
    try { localStorage.setItem(name, value); } catch (e) {}
  }

  function storageRemove(name) {
    try { localStorage.removeItem(name); } catch (e) {}
  }

  function deviceKey() {
    var key = storageGet(KEY_NAME);
    if (/^[a-f0-9]{32}$/.test(key)) return key;
    key = randomId();
    storageSet(KEY_NAME, key);
    return key;
  }

  function rsvpStorageName(eventId) {
    return "bgq-gameday-rsvp-" + eventId;
  }

  function storedRsvpId(eventId) {
    var id = storageGet(rsvpStorageName(eventId));
    return /^[a-f0-9]{32}$/.test(id) ? id : "";
  }

  function rememberRsvp(eventId, id) {
    storageSet(rsvpStorageName(eventId), id);
  }

  function forgetRsvp(eventId) {
    storageRemove(rsvpStorageName(eventId));
  }

  function foodStorageName(eventId) {
    return "bgq-gameday-food-" + eventId;
  }

  function storedFoodIds(eventId) {
    try {
      var raw = JSON.parse(storageGet(foodStorageName(eventId)) || "[]");
      if (!Array.isArray(raw)) return [];
      return raw.filter(function (id) { return /^[a-f0-9]{32}$/.test(id); });
    } catch (e) {
      return [];
    }
  }

  function rememberFood(eventId, id) {
    var ids = storedFoodIds(eventId);
    if (ids.indexOf(id) === -1) ids.push(id);
    storageSet(foodStorageName(eventId), JSON.stringify(ids));
  }

  function forgetFood(eventId, id) {
    var ids = storedFoodIds(eventId).filter(function (item) { return item !== id; });
    storageSet(foodStorageName(eventId), JSON.stringify(ids));
  }

  function tableStorageName(eventId) {
    return "bgq-gameday-tables-" + eventId;
  }

  function storedTableSeats(eventId) {
    try {
      var raw = JSON.parse(storageGet(tableStorageName(eventId)) || "{}");
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
      var out = {};
      Object.keys(raw).forEach(function (tableId) {
        if (/^[a-f0-9]{32}$/.test(tableId) && /^[a-f0-9]{32}$/.test(String(raw[tableId] || ""))) {
          out[tableId] = String(raw[tableId]);
        }
      });
      return out;
    } catch (e) {
      return {};
    }
  }

  function rememberTableSeat(eventId, tableId, playerId) {
    var map = storedTableSeats(eventId);
    map[tableId] = playerId;
    storageSet(tableStorageName(eventId), JSON.stringify(map));
  }

  function forgetTableSeat(eventId, tableId) {
    var map = storedTableSeats(eventId);
    delete map[tableId];
    storageSet(tableStorageName(eventId), JSON.stringify(map));
  }

  function rsvpIdFor(eventId) {
    var saved = storedRsvpId(eventId);
    if (saved) return saved;
    var key = "rsvp:" + eventId;
    if (!drafts[key]) drafts[key] = randomId();
    return drafts[key];
  }

  function looksLikePhone(text) {
    var digits = String(text || "").replace(/\D/g, "");
    if (digits.length >= 10) return true;
    if (/\(\d{3}\)/.test(text)) return true;
    if (/\d{3}[-.\s]\d{3}[-.\s]\d{4}/.test(text)) return true;
    return false;
  }

  function scrub(value) {
    return String(value == null ? "" : value).replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  }

  function textProblem(text) {
    if (text.indexOf("@") !== -1 || /mailto:/i.test(text)) return "Leave out email addresses.";
    if (looksLikePhone(text)) return "Leave out phone numbers.";
    if (/[<>]/.test(text) || /^[=+]/.test(text)) return "That text isn't allowed.";
    return "";
  }

  function asRsvp(raw) {
    if (!raw || typeof raw !== "object") return null;
    var status = raw.status === "going" || raw.status === "maybe" || raw.status === "no" ? raw.status : "";
    var id = String(raw.id || "");
    if (!status || !/^[a-f0-9]{16,32}$/.test(id)) return null;
    var adults = Math.floor(Number(raw.adults));
    var kids = Math.floor(Number(raw.kids));
    if (!isFinite(adults) || adults < 0) adults = 0;
    if (!isFinite(kids) || kids < 0) kids = 0;
    return {
      id: id,
      family: String(raw.family || "").slice(0, 80),
      adults: Math.min(40, adults),
      kids: Math.min(40, kids),
      status: status,
      note: String(raw.note || "").slice(0, 280)
    };
  }

  function asClaim(raw) {
    if (!raw || typeof raw !== "object") return null;
    var id = String(raw.id || "");
    var itemId = String(raw.itemId || "");
    if (!/^[a-f0-9]{16,32}$/.test(id)) return null;
    if (!/^[a-z0-9-]{1,40}$/.test(itemId)) return null;
    var quantity = Math.floor(Number(raw.quantity));
    if (!isFinite(quantity) || quantity < 0) quantity = 0;
    return {
      id: id,
      itemId: itemId,
      name: String(raw.name || "").slice(0, 80),
      bringing: String(raw.bringing || "").slice(0, 140),
      quantity: Math.min(500, quantity)
    };
  }

  function asSeat(raw) {
    if (!raw || typeof raw !== "object") return null;
    var id = String(raw.id || "");
    var experience = String(raw.experience || "");
    if (!/^[a-f0-9]{16,32}$/.test(id)) return null;
    if (!EXPERIENCE_LABELS[experience]) return null;
    return {
      id: id,
      name: String(raw.name || "").slice(0, 80),
      experience: experience
    };
  }

  function asTable(raw) {
    if (!raw || typeof raw !== "object") return null;
    var id = String(raw.id || "");
    if (!/^[a-f0-9]{16,32}$/.test(id)) return null;
    var seats = Math.floor(Number(raw.seats));
    if (!isFinite(seats) || seats < 1) seats = 1;
    if (seats > 20) seats = 20;
    var startTime = String(raw.startTime || "");
    if (START_TIMES.indexOf(startTime) === -1) startTime = startTime.slice(0, 5);
    return {
      id: id,
      game: String(raw.game || "").slice(0, 80),
      startTime: startTime,
      seats: seats,
      players: (raw.players || []).map(asSeat).filter(Boolean)
    };
  }

  function ownRsvp() {
    if (!state.event) return null;
    var id = storedRsvpId(state.event.id);
    if (!id) return null;
    var i;
    for (i = 0; i < state.rsvps.length; i++) {
      if (state.rsvps[i].id === id) return state.rsvps[i];
    }
    return null;
  }

  function revealed() {
    return !!storedRsvpId(state.event && state.event.id);
  }

  function statusLabel(status) {
    if (status === "maybe") return "Maybe";
    if (status === "no") return "Can't make it";
    return "Going";
  }

  function sortedRsvps() {
    var order = { going: 0, maybe: 1, no: 2 };
    return state.rsvps.slice().sort(function (a, b) {
      var diff = (order[a.status] || 9) - (order[b.status] || 9);
      if (diff) return diff;
      return a.family.localeCompare(b.family);
    });
  }

  function claimsFor(itemId) {
    return state.food.filter(function (claim) { return claim.itemId === itemId; });
  }

  function haveQty(claims) {
    return claims.reduce(function (sum, claim) { return sum + (Number(claim.quantity) || 0); }, 0);
  }

  function upcoming() {
    var today = pageToday();
    return state.config.dates.filter(function (item) { return item.date >= today; });
  }

  function chooseEvent() {
    var dates = upcoming();
    var requested = "";
    try { requested = new URLSearchParams(window.location.search).get("date") || ""; } catch (e) {}
    var i;
    if (requested) {
      for (i = 0; i < dates.length; i++) {
        if (dates[i].id === requested || dates[i].date === requested) return dates[i];
      }
    }
    return dates[0] || null;
  }

  function mountPlays(event) {
    var host = document.getElementById("gd-plays");
    if (!host) return;
    var eventId = event && event.id ? String(event.id) : "";
    host.setAttribute("data-event-id", eventId);
    host.__bgqGames = state.catalog || [];
    if (window.BGQPlays && typeof window.BGQPlays.mountEvent === "function") {
      window.BGQPlays.mountEvent({
        eventId: eventId,
        host: host,
        games: host.__bgqGames
      });
    }
  }

  function playLinks() {
    return (
      '<section class="gd-card gd-surface" id="gd-play">' +
        "<h2>What we might play</h2>" +
        "<p>A picker for the night is a later project. These open the All Games filters.</p>" +
        '<nav class="gd-links" aria-label="All Games filters">' +
          '<a href="./#/?players=6">6 players</a>' +
          '<a href="./#/?time=60-120">60–120 minutes</a>' +
          '<a href="./#/?weight=light">Light games</a>' +
          '<a href="./#/?collection=group">Group games</a>' +
          '<a href="./#/">All games</a>' +
        "</nav>" +
      "</section>"
    );
  }

  function experienceChoices(name, selected) {
    var codes = ["new", "played", "teach"];
    return (
      '<div class="gd-choices" role="group" aria-label="Experience with this game">' +
        codes.map(function (code) {
          return (
            '<button type="button" class="gd-choice" data-exp-group="' + name + '" data-experience="' + code + '" aria-pressed="' +
            (selected === code ? "true" : "false") + '">' + EXPERIENCE_LABELS[code] + "</button>"
          );
        }).join("") +
      "</div>"
    );
  }

  function startTimeOptions(selected) {
    return START_TIMES.map(function (value) {
      var sel = value === selected ? " selected" : "";
      return '<option value="' + value + '"' + sel + ">" + escapeHtml(formatStartTime(value)) + "</option>";
    }).join("");
  }

  function gameSuggestions() {
    var matches = filterGames(state.catalog, ui.gameQuery);
    if (!matches.length) return '<p class="gd-muted" id="gd-game-suggestions">No catalog match — you can still type a game name.</p>';
    return (
      '<ul class="gd-suggest-list" id="gd-game-suggestions">' +
        matches.map(function (game) {
          var max = game.maxPlayers != null ? ' data-max="' + game.maxPlayers + '"' : "";
          return '<li><button type="button" class="gd-game-pick" data-game="' + escapeHtml(game.name) + '"' + max + ">" + escapeHtml(game.name) +
            (game.maxPlayers != null ? ' <span class="gd-muted">· up to ' + game.maxPlayers + "</span>" : "") +
            "</button></li>";
        }).join("") +
      "</ul>"
    );
  }

  function nominateForm() {
    var seatsDefault = ui.pickedMax != null ? String(ui.pickedMax) : "4";
    return (
      '<form id="gd-nominate" class="gd-card gd-surface">' +
        "<h3>Nominate a table</h3>" +
        '<p class="gd-muted">Host a game at a set time. You take the first seat.</p>' +
        '<label class="gd-field">Your first name <input name="name" required maxlength="80" autocomplete="given-name" autocapitalize="words"></label>' +
        '<label class="gd-field">Game <input id="gd-game" name="game" required maxlength="80" autocomplete="off" list="gd-game-list" placeholder="Search or type a game" value="' + escapeHtml(ui.gameQuery) + '"></label>' +
        '<datalist id="gd-game-list"></datalist>' +
        gameSuggestions() +
        '<label class="gd-field">Start time <select name="startTime" required>' + startTimeOptions("15:00") + "</select></label>" +
        '<label class="gd-field">Seats <input name="seats" inputmode="numeric" type="number" min="1" max="20" step="1" value="' + escapeHtml(seatsDefault) + '"></label>' +
        '<p class="gd-muted">Includes you. Default is the game\'s max player count when we know it.</p>' +
        '<label class="gd-field">Your experience</label>' +
        experienceChoices("nominate", "teach") +
        '<button type="submit">Nominate table</button>' +
      "</form>"
    );
  }

  function tableCard(table, ownSeats, index) {
    var taken = seatsTaken(table);
    var full = tableFull(table);
    var ownId = ownSeats[table.id] || "";
    var mine = ownId && table.players.some(function (p) { return p.id === ownId; });
    var teacher = needsTeacher(table.players);
    var number = (Number(index) || 0) + 1;
    var seatsLabel = taken + " / " + table.seats + " seats";
    var status = full
      ? '<p class="gd-full">Full · ' + escapeHtml(seatsLabel) + "</p>"
      : '<p class="gd-open-seats">' + escapeHtml(seatsLabel) + "</p>";
    var badge = teacher ? '<p class="gd-badge" role="status">Needs a teacher</p>' : "";
    var people = table.players.map(function (player) {
      var yours = mine && player.id === ownId ? ' <span class="gd-yours">You</span>' : "";
      return (
        '<li class="gd-seat">' +
          '<span class="gd-avatar" aria-hidden="true">' + escapeHtml(nameInitials(player.name)) + "</span>" +
          '<span class="gd-seat-name">' + escapeHtml(player.name) + yours + "</span>" +
          '<span class="gd-seat-exp">' + escapeHtml(experienceLabel(player.experience)) + "</span>" +
        "</li>"
      );
    }).join("");
    var actions = "";
    if (mine) {
      actions = '<button type="button" class="gd-leave" data-leave-table="' + escapeHtml(table.id) + '">Leave table</button>';
    } else if (!full && state.open) {
      actions =
        '<form class="gd-join" data-table="' + escapeHtml(table.id) + '">' +
          '<label class="gd-field">Your first name <input name="name" required maxlength="80" autocomplete="given-name" autocapitalize="words"></label>' +
          '<label class="gd-field">Your experience</label>' +
          experienceChoices("join-" + table.id, "new") +
          '<button type="submit">Join table</button>' +
        "</form>";
    }
    return (
      '<section class="gd-card gd-table gd-surface" id="table-' + escapeHtml(table.id) + '" data-full="' + (full ? "true" : "false") + '" data-table-number="' + number + '">' +
        '<div class="gd-table-layout">' +
          tableSeatsMarkup(taken, table.seats) +
          '<div class="gd-table-copy">' +
            "<h3>" + escapeHtml("Table " + number + " " + table.game) + "</h3>" +
            '<p class="gd-table-time">' + escapeHtml(formatStartTime(table.startTime)) + "</p>" +
            status +
            badge +
            (people ? '<ul class="gd-seats">' + people + "</ul>" : "") +
            actions +
          "</div>" +
        "</div>" +
      "</section>"
    );
  }

  function tablesSection() {
    if (!state.open || (state.loaded && !state.tablesReady)) {
      return (
        '<section class="gd-card gd-surface" id="gd-tables">' +
          "<h2>Tables</h2>" +
          '<p id="gd-tables-soon" role="status">Table sign-ups open soon</p>' +
          "<p class=\"gd-muted\">Nominate a game, set a start time, and let people claim seats — including who can teach.</p>" +
        "</section>"
      );
    }
    if (!state.loaded && !state.loadError) {
      return '<section class="gd-card gd-surface" id="gd-tables"><h2>Tables</h2><p>Loading tables…</p></section>';
    }
    var ownSeats = state.event ? storedTableSeats(state.event.id) : {};
    var cards = state.tables.map(function (table, index) { return tableCard(table, ownSeats, index); }).join("");
    var empty = state.tables.length ? "" : '<p class="gd-muted" id="gd-tables-empty">No tables yet. Nominate one below.</p>';
    return (
      '<section id="gd-tables">' +
        "<h2>Tables</h2>" +
        "<p>Want to play something specific? Nominate a table or join one that still has seats.</p>" +
        '<p id="gd-tables-error" role="alert">' + escapeHtml(ui.error) + "</p>" +
        '<p id="gd-tables-status" role="status">' + escapeHtml(ui.status) + "</p>" +
        empty +
        cards +
        nominateForm() +
      "</section>"
    );
  }

  function datePicker(dates, selected) {
    if (dates.length < 2) return "";
    var options = dates.map(function (item) {
      var sel = item.id === selected.id ? " selected" : "";
      return '<option value="' + escapeHtml(item.id) + '"' + sel + ">" + escapeHtml(formatDate(item.date)) + "</option>";
    }).join("");
    return '<label class="gd-field">Date <select id="gd-date-select">' + options + "</select></label>";
  }

  function statusMark(value) {
    if (value === "going") {
      return '<svg class="gd-status-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12.5l4.2 4.2L19 7.2" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"></path></svg>';
    }
    if (value === "no") {
      return '<svg class="gd-status-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 7l10 10M17 7L7 17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"></path></svg>';
    }
    return "";
  }

  function choiceButton(value, label, pressed) {
    return '<button type="button" class="gd-choice" data-status="' + value + '" aria-pressed="' + (pressed ? "true" : "false") + '">' + statusMark(value) + label + "</button>";
  }

  function nameInitials(name) {
    var parts = String(name || "").trim().split(/\s+/).filter(Boolean);
    var skippedThe = parts.length > 0 && parts[0].toLowerCase() === "the";
    if (skippedThe) parts = parts.slice(1);
    if (!parts.length) return "";
    var letters = parts.length === 1
      ? (skippedThe ? parts[0].charAt(0) : parts[0].slice(0, 2))
      : parts[0].charAt(0) + parts[1].charAt(0);
    return letters.toUpperCase();
  }

  function initialsMarkup(names, label) {
    var list = [];
    var i;
    for (i = 0; i < (names || []).length; i++) {
      var name = String(names[i] || "").trim();
      if (name) list.push(name);
    }
    if (!list.length) return "";
    var shown = list.slice(0, 5);
    var extra = list.length - shown.length;
    var bubbles = shown.map(function (name) {
      return '<span class="gd-avatar">' + escapeHtml(nameInitials(name)) + "</span>";
    }).join("");
    if (extra > 0) bubbles += '<span class="gd-avatar gd-avatar-more">+' + extra + "</span>";
    return '<div class="gd-initials" role="img" aria-label="' + escapeHtml(label || "Initials") + '">' + bubbles + "</div>";
  }

  function goingCountLine(rsvps) {
    var match = /(\d+) (?:person|people)\b/.exec(totalsText(rsvps || []));
    if (!match) return "";
    return match[1] + " going";
  }

  function goingSummary() {
    if (!state.loaded) return "";
    var going = sortedRsvps().filter(function (row) {
      return row.status === "going" && row.family;
    }).map(function (row) { return row.family; });
    var line = goingCountLine(state.rsvps);
    var stack = initialsMarkup(going, "Going families");
    if (!line && !stack) return "";
    return (
      '<div class="gd-going">' +
        stack +
        (line ? '<p class="gd-going-count">' + escapeHtml(line) + "</p>" : "") +
      "</div>"
    );
  }

  function metaChip(text) {
    return '<span class="gd-meta-chip">' + escapeHtml(text) + "</span>";
  }

  function playerCountChip(game) {
    var text = String(game && game.players || "").trim();
    if (!text || /^(none|varies)$/i.test(text)) return "";
    if (/player/i.test(text)) return metaChip(text);
    return metaChip(text + " players");
  }

  function playTimeChip(game) {
    var text = String(game && game.time || "").trim();
    if (!text || /^(none|varies)$/i.test(text)) return "";
    if (/min/i.test(text)) return metaChip(text);
    return metaChip(text + " min");
  }

  function tableSeatsMarkup(taken, seats) {
    var total = Math.max(0, Math.floor(Number(seats) || 0));
    var filled = Math.max(0, Math.min(Math.floor(Number(taken) || 0), total));
    var dot = total > 12 ? 4.5 : total > 8 ? 5.5 : 6.5;
    var parts = [
      '<svg class="gd-table-svg" viewBox="0 0 120 120" data-taken="' + filled + '" data-seats="' + total + '" aria-hidden="true" focusable="false">',
      '<circle class="gd-table-top" cx="60" cy="60" r="28"></circle>'
    ];
    var i;
    for (i = 0; i < total; i++) {
      var angle = (-Math.PI / 2) + (i * 2 * Math.PI / total);
      var x = (60 + Math.cos(angle) * 46).toFixed(2);
      var y = (60 + Math.sin(angle) * 46).toFixed(2);
      var cls = i < filled ? "gd-seat-dot gd-seat-dot-taken" : "gd-seat-dot gd-seat-dot-open";
      parts.push('<circle class="' + cls + '" cx="' + x + '" cy="' + y + '" r="' + dot + '"></circle>');
    }
    parts.push("</svg>");
    return '<div class="gd-table-visual">' + parts.join("") + "</div>";
  }

  function rsvpForm(mine) {
    var status = mine ? mine.status : "going";
    var family = mine ? mine.family : "";
    var adults = mine ? String(mine.adults) : "2";
    var kids = mine ? String(mine.kids) : "0";
    var note = mine ? mine.note : "";
    return (
      '<form id="gd-form" class="gd-card">' +
        "<h2>" + (mine ? "Your RSVP" : "RSVP") + "</h2>" +
        '<div class="gd-choices gd-rsvp-choices" role="group" aria-label="Are you coming?">' +
          choiceButton("going", "Going", status === "going") +
          choiceButton("maybe", "Maybe", status === "maybe") +
          choiceButton("no", "Can't make it", status === "no") +
        "</div>" +
        '<label class="gd-field">Family name <input id="gd-family" name="family" required maxlength="80" autocomplete="off" autocapitalize="words" value="' + escapeHtml(family) + '"></label>' +
        '<div class="gd-counts">' +
          '<label class="gd-field">Adults <input id="gd-adults" name="adults" inputmode="numeric" type="number" min="0" max="40" step="1" value="' + escapeHtml(adults) + '"></label>' +
          '<label class="gd-field">Kids <input id="gd-kids" name="kids" inputmode="numeric" type="number" min="0" max="40" step="1" value="' + escapeHtml(kids) + '"></label>' +
        "</div>" +
        '<label class="gd-field">Note <textarea id="gd-note" name="note" maxlength="280" rows="2" placeholder="Optional">' + escapeHtml(note) + "</textarea></label>" +
        '<button type="submit" id="gd-save">' + (mine ? "Update RSVP" : "Save RSVP") + "</button>" +
      "</form>"
    );
  }

  function rsvpList(mine) {
    var rows = sortedRsvps();
    if (!rows.length) return "";
    var items = rows.map(function (row) {
      var yours = mine && row.id === mine.id ? ' <span class="gd-yours">Your RSVP</span>' : "";
      var counts = row.adults + row.kids > 0
        ? " · " + plural(row.adults, "adult", "adults") + " · " + plural(row.kids, "kid", "kids")
        : "";
      var note = row.note ? '<p class="gd-note">' + escapeHtml(row.note) + "</p>" : "";
      return (
        "<li>" +
          '<p class="gd-family">' + escapeHtml(row.family) + yours + "</p>" +
          "<p>" + escapeHtml(statusLabel(row.status) + counts) + "</p>" +
          note +
        "</li>"
      );
    }).join("");
    return '<section class="gd-card gd-surface" id="gd-list"><h2>RSVPs</h2><ul>' + items + "</ul></section>";
  }

  function claimLine(claim, item, own) {
    var actions = "";
    if (own) {
      actions =
        '<span class="gd-claim-actions">' +
          '<button type="button" data-edit="' + escapeHtml(claim.id) + '">Update</button>' +
          '<button type="button" data-remove="' + escapeHtml(claim.id) + '">Remove</button>' +
        "</span>";
    }
    return "<li><span>" + escapeHtml(claim.name) + " — " + escapeHtml(claim.bringing) + ", " + claim.quantity + " " + escapeHtml(unitName(item, claim.quantity)) + "</span>" + actions + "</li>";
  }

  function foodCard(item, people, ownIds, familyName) {
    var claims = claimsFor(item.id);
    var want = suggestedCount(item, people);
    var have = haveQty(claims);
    var left = Math.max(0, want - have);
    var cover = "Unclaimed";
    if (claims.length && want > 0 && left <= 0) cover = "Covered";
    else if (claims.length && left > 0) cover = "Still needed: ~" + left + " " + unitName(item, left);
    else if (claims.length) cover = "Signed up";
    var editing = null;
    var i;
    for (i = 0; i < claims.length; i++) {
      if (claims[i].id === ui.editingId) editing = claims[i];
    }
    var lines = claims.map(function (claim) {
      return claimLine(claim, item, ownIds.indexOf(claim.id) !== -1);
    }).join("");
    var name = editing ? editing.name : familyName;
    var bringing = editing ? editing.bringing : "";
    var quantity = editing ? String(editing.quantity) : "";
    var howMany = "How many " + (item.unitPlural || item.unit) + "?";
    var form =
      '<form class="gd-claim" data-item="' + escapeHtml(item.id) + '"' + (editing ? ' data-claim="' + escapeHtml(editing.id) + '"' : "") + ">" +
        '<label class="gd-field">Your name <input name="name" maxlength="80" autocomplete="off" autocapitalize="words" value="' + escapeHtml(name) + '"></label>' +
        '<label class="gd-field">What you\'re bringing <input name="bringing" maxlength="140" autocomplete="off" value="' + escapeHtml(bringing) + '"></label>' +
        '<label class="gd-field">' + escapeHtml(howMany) + ' <input name="quantity" inputmode="numeric" type="number" min="1" max="500" step="1" value="' + escapeHtml(quantity) + '"></label>' +
        '<button type="submit">' + (editing ? "Update this" : "I'll bring this") + "</button>" +
      "</form>";
    return (
      '<section class="gd-card gd-item gd-food-card gd-surface" id="food-' + escapeHtml(item.id) + '">' +
        "<h3>" + escapeHtml(item.label) + "</h3>" +
        '<p class="gd-suggest">' + escapeHtml(suggestionLine(item, people)) + "</p>" +
        '<p class="gd-cover">' + escapeHtml(cover) + "</p>" +
        (lines ? "<ul>" + lines + "</ul>" : "") +
        (state.open ? form : "") +
      "</section>"
    );
  }

  function gapSummary(items, people) {
    var unclaimed = [];
    var short = [];
    items.forEach(function (item) {
      var claims = claimsFor(item.id);
      var want = suggestedCount(item, people);
      var have = haveQty(claims);
      if (!claims.length) unclaimed.push(item.label);
      else if (want > have) short.push(item.label + " (~" + (want - have) + " " + unitName(item, want - have) + ")");
    });
    var unclaimedText = unclaimed.length
      ? "Still unclaimed: " + unclaimed.join(", ")
      : "Still unclaimed: nothing. Every item has someone signed up.";
    var shortHtml = short.length ? '<p id="gd-short">Still short: ' + escapeHtml(short.join(", ")) + "</p>" : '<p id="gd-short" hidden></p>';
    return '<div id="gd-gaps" class="gd-gaps"><p id="gd-unclaimed">' + escapeHtml(unclaimedText) + "</p>" + shortHtml + "</div>";
  }

  function votesApi() {
    return root.GameDayVotes || null;
  }

  function pageFetch(url, options) {
    return fetch(url, options);
  }

  function copyVote(row) {
    return { id: row.id, name: row.name, picks: row.picks.slice() };
  }

  function knownSlug(slug) {
    var i;
    for (i = 0; i < state.catalog.length; i++) {
      if (state.catalog[i].slug === slug) return true;
    }
    return false;
  }

  function nameOfSlug(slug) {
    var i;
    for (i = 0; i < state.catalog.length; i++) {
      if (state.catalog[i].slug === slug) return state.catalog[i].name;
    }
    return "";
  }

  function heartCountMap() {
    var api = votesApi();
    var map = {};
    if (!api) return map;
    var rows = api.tally(vote.votes, nameOfSlug);
    var i;
    for (i = 0; i < rows.length; i++) map[rows[i].slug] = rows[i].count;
    return map;
  }

  function heartWord(count) {
    return count === 1 ? "1 heart" : count + " hearts";
  }

  function readRecentNames() {
    var api = votesApi();
    if (!api) return [];
    var raw = [];
    try { raw = JSON.parse(localStorage.getItem(VOTER_NAMES_KEY) || "[]"); } catch (e) { raw = []; }
    if (!Array.isArray(raw)) return [];
    var out = [];
    var seen = {};
    var i;
    for (i = 0; i < raw.length; i++) {
      var name = api.cleanVoterName(raw[i]);
      if (!name) continue;
      var key = name.toLowerCase();
      if (seen[key]) continue;
      seen[key] = true;
      out.push(name);
      if (out.length >= VOTER_NAMES_MAX) break;
    }
    return out;
  }

  function rememberRecentName(name) {
    var api = votesApi();
    if (!api) return;
    var clean = api.cleanVoterName(name);
    if (!clean) return;
    var next = [clean];
    var seen = {};
    seen[clean.toLowerCase()] = true;
    var prior = readRecentNames();
    var i;
    for (i = 0; i < prior.length; i++) {
      var key = prior[i].toLowerCase();
      if (seen[key]) continue;
      seen[key] = true;
      next.push(prior[i]);
      if (next.length >= VOTER_NAMES_MAX) break;
    }
    try { localStorage.setItem(VOTER_NAMES_KEY, JSON.stringify(next)); } catch (e) {}
  }

  function resetVote() {
    finishVotePolling();
    voteGen += 1;
    votePoll.inflight = false;
    votePoll.failures = 0;
    votePoll.delay = POLL_BASE_MS;
    votePoll.domKey = "";
    votePoll.lastSuccessAt = 0;
    vote.ready = false;
    vote.loaded = false;
    vote.loadError = "";
    vote.open = true;
    vote.closesAt = "";
    vote.closesLabel = "";
    vote.votes = [];
    vote.authoritative = [];
    vote.draft = [];
    vote.name = "";
    vote.savedId = "";
    vote.savedPicks = [];
    vote.savedName = "";
    vote.error = "";
    vote.status = "";
    vote.saving = false;
    vote.owners = OWNER_NAMES.slice();
    vote.size = "all";
    vote.query = "";
    vote.limit = BALLOT_PAGE;
    vote.touched = false;
    vote.focusError = false;
    vote.updatedAt = 0;
    vote.pollNote = "";
  }

  function syncDraftFromStored() {
    var api = votesApi();
    if (!api || !state.event) return;
    var id = api.storedVoteId(localStorage, state.event.id);
    var row = null;
    var i;
    for (i = 0; i < vote.votes.length; i++) {
      if (vote.votes[i].id === id) row = vote.votes[i];
    }
    if (!id || !row) {
      if (id) api.forgetVote(localStorage, state.event.id);
      vote.savedId = "";
      vote.savedPicks = [];
      vote.savedName = "";
      vote.draft = [];
      vote.name = "";
      return;
    }
    vote.savedId = row.id;
    vote.savedPicks = row.picks.slice();
    vote.savedName = row.name;
    vote.draft = row.picks.slice();
    vote.name = row.name;
  }

  function draftChanged() {
    var api = votesApi();
    var name = api ? api.cleanVoterName(vote.name) : String(vote.name || "").trim();
    if (!vote.savedId) return true;
    if (name.toLowerCase() !== String(vote.savedName || "").toLowerCase()) return true;
    if (vote.draft.join(",") !== vote.savedPicks.join(",")) return true;
    return false;
  }

  function canSaveVote() {
    var api = votesApi();
    if (vote.saving || !vote.open || !vote.ready || !api) return false;
    if (!api.cleanVoterName(vote.name) || !vote.draft.length) return false;
    if (!draftChanged()) return false;
    return true;
  }

  function ballotRows() {
    var counts = heartCountMap();
    return ballotGames(state.catalog, {
      owners: vote.owners,
      size: vote.size,
      query: vote.query,
      draft: vote.draft,
      countOf: function (slug) { return counts[slug] || 0; }
    });
  }

  function coverSrc(cover) {
    var text = String(cover || "").trim();
    if (!text || /^(javascript|data|vbscript):/i.test(text)) return "";
    if (/^https?:\/\//i.test(text)) return text;
    if (text.charAt(0) === "/") return "." + text;
    return "./" + text.replace(/^\.\//, "");
  }

  function voteChip(attrs, label, pressed) {
    return '<button type="button" class="gd-vote-chip" ' + attrs + ' aria-pressed="' + (pressed ? "true" : "false") + '">' + escapeHtml(label) + "</button>";
  }

  function ballotHtml() {
    var rows = ballotRows();
    var shown = rows.slice(0, vote.limit);
    var counts = heartCountMap();
    var parts = [];
    if (!vote.owners.length) {
      parts.push('<p id="gd-vote-empty" role="status">Select at least one shelf</p>');
    }
    if (!shown.length && vote.owners.length) {
      parts.push('<p id="gd-vote-none" class="gd-muted">No games match.</p>');
    }
    var i;
    for (i = 0; i < shown.length; i++) {
      var game = shown[i];
      var pressed = vote.draft.indexOf(game.slug) !== -1;
      var label = (pressed ? "Remove heart from " : "Heart ") + game.name;
      var count = counts[game.slug] || 0;
      var src = game.cover ? coverSrc(game.cover) : "";
      var cover = src
        ? '<img class="gd-vote-cover" alt="" width="72" height="96" src="' + escapeHtml(src) + '">'
        : '<span class="gd-vote-cover gd-vote-cover-empty" aria-hidden="true"></span>';
      var facts = playerCountChip(game) + playTimeChip(game);
      var countLine = '<p class="gd-vote-row-count">' + escapeHtml(heartWord(count)) + "</p>";
      parts.push(
        '<article class="gd-vote-row gd-vote-card gd-surface" data-slug="' + escapeHtml(game.slug) + '">' +
          cover +
          '<div class="gd-vote-row-body">' +
            '<p class="gd-vote-name">' + escapeHtml(game.name) + "</p>" +
            (facts ? '<p class="gd-vote-facts">' + facts + "</p>" : "") +
            countLine +
          "</div>" +
          '<button type="button" class="gd-vote-heart" data-vote-heart="' + escapeHtml(game.slug) + '" aria-pressed="' + (pressed ? "true" : "false") + '" aria-label="' + escapeHtml(label) + '"' + (vote.saving ? " disabled" : "") + ">" +
            (pressed ? "\u2665" : "\u2661") +
          "</button>" +
        "</article>"
      );
    }
    if (rows.length > shown.length) {
      parts.push('<button type="button" id="gd-vote-more">Show more</button>');
    }
    return '<div id="gd-ballot">' + parts.join("") + "</div>";
  }

  function countsHtml() {
    var api = votesApi();
    var rows = api ? api.tally(vote.votes, nameOfSlug) : [];
    var visible = [];
    var i;
    for (i = 0; i < rows.length; i++) {
      var title = nameOfSlug(rows[i].slug);
      if (!title) continue;
      visible.push({ name: title, count: rows[i].count, names: rows[i].names });
    }
    var people = vote.votes.length;
    var summary = people
      ? (people === 1 ? "1 person voted." : people + " people voted.")
      : "No hearts yet. Be the first to vote.";
    var items = visible.map(function (row) {
      var who = row.names && row.names.length ? " · " + row.names.join(", ") : "";
      var marks = row.names && row.names.length
        ? '<span class="gd-tally-who">' + row.names.map(function (name) {
            return '<span class="gd-avatar gd-avatar-inline" aria-hidden="true">' + escapeHtml(nameInitials(name)) + "</span>";
          }).join("") + "</span>"
        : "";
      return "<li>" + escapeHtml(row.name + " — " + heartWord(row.count) + who) + marks + "</li>";
    }).join("");
    return (
      '<section id="gd-vote-counts">' +
        "<h3>Current hearts</h3>" +
        '<p id="gd-vote-asof" class="gd-muted">' + escapeHtml(asofText()) + "</p>" +
        '<p id="gd-vote-people">' + escapeHtml(summary) + "</p>" +
        (items ? "<ol>" + items + "</ol>" : "") +
      "</section>"
    );
  }

  function footerHtml() {
    if (!vote.open || !vote.ready) return "";
    var saveLabel = "Save my hearts (" + vote.draft.length + " of 8)";
    var remove = vote.savedId
      ? '<button type="button" id="gd-vote-clear"' + (vote.saving ? " disabled" : "") + ">Remove my vote</button>"
      : "";
    return (
      '<div class="gd-vote-footer">' +
        '<div class="gd-vote-footer-inner">' +
          '<button type="button" id="gd-vote-save"' + (canSaveVote() ? "" : " disabled") + ">" + escapeHtml(saveLabel) + "</button>" +
          remove +
          '<p id="gd-vote-status" role="status">' + escapeHtml(vote.status) + "</p>" +
        "</div>" +
      "</div>"
    );
  }

  function voteErrorHtml() {
    return '<p id="gd-vote-error" role="alert" tabindex="-1">' + escapeHtml(vote.error) + "</p>";
  }

  function voteSection(stats) {
    var heading = '<h2 id="gd-vote-heading" tabindex="-1">Vote on games</h2>';
    if (!state.open) {
      return (
        '<section class="gd-card gd-vote-board gd-surface" id="gd-vote" aria-busy="false">' +
          heading +
          '<p id="gd-vote-closed-endpoint" class="gd-muted">Voting isn\'t open yet.</p>' +
        "</section>"
      );
    }
    if (!votesApi()) {
      return (
        '<section class="gd-card gd-vote-board gd-surface" id="gd-vote" aria-busy="false">' +
          heading +
          '<p id="gd-vote-error" role="alert" tabindex="-1">Votes couldn\'t be loaded.</p>' +
        "</section>"
      );
    }
    if (vote.loadError) {
      return (
        '<section class="gd-card gd-vote-board gd-surface" id="gd-vote" aria-busy="false">' +
          heading +
          '<p id="gd-vote-error" role="alert" tabindex="-1">' + escapeHtml(vote.loadError) + "</p>" +
          '<button type="button" id="gd-vote-retry">Try again</button>' +
        "</section>"
      );
    }
    if (!vote.loaded) {
      return '<section class="gd-card gd-vote-board gd-surface" id="gd-vote" aria-busy="true">' + heading + "<p>Loading votes…</p></section>";
    }
    if (!vote.ready) {
      return (
        '<section class="gd-card gd-vote-board gd-surface" id="gd-vote" aria-busy="false">' +
          heading +
          '<p id="gd-vote-soon" role="status">Voting opens after the next update.</p>' +
        "</section>"
      );
    }
    if (!vote.open) {
      return (
        '<section class="gd-card gd-vote-board gd-surface" id="gd-vote" aria-busy="' + (vote.saving ? "true" : "false") + '">' +
          heading +
          '<p id="gd-vote-final" class="gd-badge">Final</p>' +
          '<p id="gd-vote-closed" role="status">' + escapeHtml(voteClosedCopy(vote.closesLabel)) + "</p>" +
          '<p id="gd-vote-tables" class="gd-muted"><a href="#gd-tables">Turn the top games into tables</a></p>' +
          voteErrorHtml() +
          countsHtml() +
        "</section>"
      );
    }
    var people = stats && isFinite(stats.people) ? formatNum(stats.people) : "0";
    var owners = OWNER_NAMES.map(function (name) {
      return voteChip('data-vote-owner="' + escapeHtml(name) + '"', name, vote.owners.indexOf(name) !== -1);
    }).join("");
    var sizes = [
      ["all", "All"],
      ["2", "2"],
      ["3", "3"],
      ["4", "4"],
      ["5", "5"],
      ["6+", "6+"]
    ].map(function (pair) {
      return voteChip('data-vote-size="' + pair[0] + '"', pair[1], vote.size === pair[0]);
    }).join("");
    var recent = readRecentNames();
    var recentHtml = recent.length
      ? '<div class="gd-choices" role="group" aria-label="Recent names">' + recent.map(function (name) {
          return voteChip('data-vote-recent="' + escapeHtml(name) + '"', name, false);
        }).join("") + "</div>"
      : "";
    return (
      '<section class="gd-card gd-vote-board gd-vote-open gd-surface" id="gd-vote" aria-busy="' + (vote.saving ? "true" : "false") + '">' +
        heading +
        '<p id="gd-vote-headcount" class="gd-muted">About ' + escapeHtml(people) + " people so far, at tables of whatever size you pick</p>" +
        '<label class="gd-field">Your first name. <input id="gd-vote-name" name="voter" maxlength="24" autocomplete="given-name" autocapitalize="words" value="' + escapeHtml(vote.name) + '"></label>' +
        recentHtml +
        '<p class="gd-field" id="gd-vote-shelves-label">Shelves coming</p>' +
        '<div class="gd-choices" role="group" aria-labelledby="gd-vote-shelves-label">' + owners + "</div>" +
        '<p class="gd-field" id="gd-vote-size-label">Table size</p>' +
        '<div class="gd-choices" role="group" aria-labelledby="gd-vote-size-label">' + sizes + "</div>" +
        '<label class="gd-field">Search games <input id="gd-vote-search" type="search" maxlength="80" autocomplete="off" value="' + escapeHtml(vote.query) + '"></label>' +
        preorderedStatusHtml() +
        ballotHtml() +
        voteErrorHtml() +
        countsHtml() +
        '<div id="gd-vote-spacer" aria-hidden="true"></div>' +
        footerHtml() +
      "</section>"
    );
  }

  function refreshBallot() {
    captureVoteFields();
    var focusSlug = "";
    var focusId = "";
    var active = document.activeElement;
    if (active && active.getAttribute) {
      focusSlug = active.getAttribute("data-vote-heart") || "";
      focusId = active.id || "";
    }
    var host = document.getElementById("gd-ballot");
    if (!host) {
      render();
      restoreVoteFocus(focusSlug, focusId);
      return;
    }
    var wrap = document.createElement("div");
    wrap.innerHTML = ballotHtml();
    host.replaceWith(wrap.firstChild);
    var counts = document.getElementById("gd-vote-counts");
    if (counts) {
      var countWrap = document.createElement("div");
      countWrap.innerHTML = countsHtml();
      counts.replaceWith(countWrap.firstChild);
    }
    var footer = document.querySelector(".gd-vote-footer");
    var nextFooter = footerHtml();
    if (footer && nextFooter) {
      var footerWrap = document.createElement("div");
      footerWrap.innerHTML = nextFooter;
      footer.replaceWith(footerWrap.firstChild);
    } else if (!footer && nextFooter) {
      var section = document.getElementById("gd-vote");
      if (section) section.insertAdjacentHTML("beforeend", nextFooter);
    }
    var sectionBusy = document.getElementById("gd-vote");
    if (sectionBusy) sectionBusy.setAttribute("aria-busy", vote.saving ? "true" : "false");
    rememberVoteDom();
    restoreVoteFocus(focusSlug, focusId);
  }

  function applyVotePayload(result) {
    vote.ready = !!result.ready;
    vote.open = !!result.open;
    vote.closesAt = result && result.closesAt ? String(result.closesAt) : "";
    vote.closesLabel = result.closesLabel || "";
    vote.votes = (result.votes || []).map(copyVote);
    vote.authoritative = vote.votes.map(copyVote);
    vote.loaded = true;
    vote.loadError = "";
  }

  function matchSavedId(result, name) {
    var api = votesApi();
    var cleaned = api ? api.cleanVoterName(name).toLowerCase() : "";
    var votes = result && result.votes ? result.votes : [];
    var i;
    for (i = 0; i < votes.length; i++) {
      if (String(votes[i].name || "").toLowerCase() === cleaned && cleaned) return votes[i].id;
    }
    var prev = api && state.event ? api.storedVoteId(localStorage, state.event.id) : "";
    for (i = 0; i < votes.length; i++) {
      if (prev && votes[i].id === prev) return prev;
    }
    return "";
  }

  function optimisticVotes(name, picks) {
    var api = votesApi();
    var cleaned = api ? api.cleanVoterName(name) : String(name || "").trim();
    var id = vote.savedId || (api && state.event ? api.storedVoteId(localStorage, state.event.id) : "") || "";
    var next = [];
    var replaced = false;
    var i;
    for (i = 0; i < vote.authoritative.length; i++) {
      var row = vote.authoritative[i];
      if (id && row.id === id) {
        next.push({ id: id, name: cleaned, picks: picks.slice() });
        replaced = true;
      } else {
        next.push(copyVote(row));
      }
    }
    if (!replaced) next.push({ id: id || "pending", name: cleaned, picks: picks.slice() });
    return next;
  }

  function documentVisible() {
    if (!document.visibilityState) return true;
    return document.visibilityState === "visible";
  }

  function clearPollTimer() {
    if (!votePoll.timer) return;
    clearTimeout(votePoll.timer);
    votePoll.timer = 0;
  }

  function clearCloseTimer() {
    if (!votePoll.closeTimer) return;
    clearTimeout(votePoll.closeTimer);
    votePoll.closeTimer = 0;
  }

  function asofText() {
    if (vote.pollNote) return vote.pollNote;
    var api = votesApi();
    var age = vote.updatedAt ? Date.now() - vote.updatedAt : 0;
    if (api && api.updatedAgoText) return api.updatedAgoText(age);
    return "Updated just now.";
  }

  function paintUpdatedStamp() {
    var el = document.getElementById("gd-vote-asof");
    if (!el) return;
    var next = asofText();
    if (el.textContent !== next) el.textContent = next;
  }

  function startStampTimer() {
    if (votePoll.stampTimer) return;
    function tick() {
      votePoll.stampTimer = setTimeout(function () {
        votePoll.stampTimer = 0;
        paintUpdatedStamp();
        if (vote.loaded) tick();
      }, STAMP_EVERY_MS);
    }
    tick();
  }

  function stopStampTimer() {
    if (!votePoll.stampTimer) return;
    clearTimeout(votePoll.stampTimer);
    votePoll.stampTimer = 0;
  }

  function finishVotePolling() {
    votePoll.stopped = true;
    votePoll.finalArmed = false;
    clearPollTimer();
    clearCloseTimer();
  }

  function captureVoteFields() {
    var nameInput = document.getElementById("gd-vote-name");
    var searchInput = document.getElementById("gd-vote-search");
    if (nameInput) vote.name = nameInput.value;
    if (searchInput) vote.query = searchInput.value;
  }

  function restoreVoteFocus(slug, id) {
    var next = null;
    if (slug) next = document.querySelector('[data-vote-heart="' + String(slug).replace(/"/g, "") + '"]');
    else if (id === "gd-vote-more" || id === "gd-vote-save" || id === "gd-vote-clear" || id === "gd-vote-name" || id === "gd-vote-search") {
      next = document.getElementById(id);
    }
    if (!next || next === document.activeElement) return;
    try { next.focus({ preventScroll: true }); }
    catch (err) {
      try { next.focus(); } catch (e) {}
    }
  }

  function voteDomKey() {
    return [
      vote.open ? "1" : "0",
      vote.savedId,
      vote.draft.join(","),
      vote.query,
      vote.owners.join(","),
      vote.size,
      String(vote.limit),
      vote.saving ? "1" : "0",
      vote.status,
      vote.error,
      vote.votes.map(function (row) { return row.id + "\n" + row.name + "\n" + row.picks.join("."); }).join("/")
    ].join("|");
  }

  function rememberVoteDom() {
    votePoll.domKey = voteDomKey();
  }

  function noteVotesFresh() {
    var api = votesApi();
    vote.updatedAt = Date.now();
    vote.pollNote = "";
    votePoll.lastSuccessAt = vote.updatedAt;
    votePoll.failures = 0;
    votePoll.delay = api && api.pollDelay ? api.pollDelay(0) : POLL_BASE_MS;
  }

  function clockSaysClosed() {
    var api = votesApi();
    if (!api || !api.closesAtReached || !vote.closesAt) return false;
    return api.closesAtReached(vote.closesAt, Date.now());
  }

  function schedulePoll(delay) {
    clearPollTimer();
    if (votePoll.stopped || !vote.ready || !vote.open || !state.open) return;
    var wait = delay > 0 ? delay : 0;
    votePoll.timer = setTimeout(onPollTick, wait);
  }

  function scheduleCloseTimer() {
    clearCloseTimer();
    var api = votesApi();
    if (votePoll.stopped || !vote.ready || !vote.open || !vote.closesAt || !api || !api.etWallMillis) return;
    var at = api.etWallMillis(vote.closesAt);
    if (at !== at) return;
    var delay = at - Date.now();
    if (delay <= 0) {
      votePoll.finalArmed = true;
      clearPollTimer();
      if (!votePoll.inflight && !vote.saving && documentVisible()) pollVotes();
      return;
    }
    votePoll.closeTimer = setTimeout(onCloseClock, delay);
  }

  function onCloseClock() {
    votePoll.closeTimer = 0;
    if (votePoll.stopped || !vote.open) return;
    votePoll.finalArmed = true;
    clearPollTimer();
    if (!documentVisible() || vote.saving || votePoll.inflight) return;
    pollVotes();
  }

  function onPollTick() {
    votePoll.timer = 0;
    if (votePoll.stopped || !documentVisible()) return;
    if (vote.saving || votePoll.inflight) {
      schedulePoll(votePoll.delay || POLL_BASE_MS);
      return;
    }
    pollVotes();
  }

  function failVotePoll() {
    var api = votesApi();
    votePoll.failures += 1;
    votePoll.delay = api && api.pollDelay ? api.pollDelay(votePoll.failures) : 60000;
    vote.pollNote = POLL_RETRY_NOTE;
    paintUpdatedStamp();
    if (!votePoll.stopped && documentVisible()) schedulePoll(votePoll.delay);
  }

  function syncNameInput() {
    var nameInput = document.getElementById("gd-vote-name");
    if (!nameInput || document.activeElement === nameInput) return;
    if (nameInput.value !== vote.name) nameInput.value = vote.name;
  }

  function paintLiveVote() {
    var key = voteDomKey();
    if (key === votePoll.domKey && document.getElementById("gd-ballot")) {
      paintUpdatedStamp();
      return;
    }
    if (!vote.open || !document.getElementById("gd-ballot")) {
      render();
      paintUpdatedStamp();
      return;
    }
    refreshBallot();
    paintUpdatedStamp();
  }

  function pollVotes() {
    var api = votesApi();
    if (!api || !state.event || !state.config || !state.open) return;
    if (votePoll.stopped || !vote.ready || !vote.loaded || !vote.open) return;
    if (vote.saving || votePoll.inflight) return;
    if (!documentVisible()) return;
    var gen = voteGen;
    votePoll.inflight = true;
    api.loadVotes(pageFetch, state.config.endpoint, state.event.id, knownSlug).then(function (result) {
      votePoll.inflight = false;
      if (gen !== voteGen || vote.saving) return;
      if (!result || result.ok === false || !result.ready) {
        failVotePoll();
        return;
      }
      var wasOpen = vote.open;
      var touched = vote.touched;
      captureVoteFields();
      applyVotePayload(result);
      if (!touched) {
        syncDraftFromStored();
        syncNameInput();
      } else {
        vote.touched = true;
      }
      var armed = votePoll.finalArmed;
      noteVotesFresh();
      var payloadClosed = !vote.open;
      var clockClosed = clockSaysClosed();
      if (payloadClosed || !wasOpen) {
        finishVotePolling();
        render();
        startStampTimer();
        return;
      }
      if (clockClosed || armed) {
        finishVotePolling();
        paintLiveVote();
        startStampTimer();
        return;
      }
      paintLiveVote();
      if (documentVisible()) {
        schedulePoll(POLL_BASE_MS);
        scheduleCloseTimer();
      }
      startStampTimer();
    });
  }

  function armVotePolling() {
    var api = votesApi();
    clearPollTimer();
    clearCloseTimer();
    if (!vote.ready || !state.open || !state.event || !api) {
      finishVotePolling();
      return;
    }
    if (!vote.open) {
      finishVotePolling();
      startStampTimer();
      return;
    }
    votePoll.stopped = false;
    startStampTimer();
    if (clockSaysClosed()) {
      votePoll.finalArmed = true;
      if (documentVisible() && !vote.saving && !votePoll.inflight) pollVotes();
      return;
    }
    if (documentVisible()) schedulePoll(POLL_BASE_MS);
    scheduleCloseTimer();
  }

  function refreshBecauseShown() {
    if (!documentVisible()) return;
    if (votePoll.stopped || !vote.ready || !vote.loaded || !state.open || !vote.open) {
      startStampTimer();
      return;
    }
    startStampTimer();
    if (clockSaysClosed()) {
      votePoll.finalArmed = true;
      clearPollTimer();
      if (!vote.saving && !votePoll.inflight) pollVotes();
      return;
    }
    var age = Date.now() - (votePoll.lastSuccessAt || 0);
    if (age > VISIBLE_REFRESH_MS) {
      if (!vote.saving && !votePoll.inflight) pollVotes();
      else schedulePoll(votePoll.delay || POLL_BASE_MS);
    } else if (!votePoll.timer) {
      schedulePoll(POLL_BASE_MS);
    }
    scheduleCloseTimer();
  }

  function onVoteVisibility() {
    if (!documentVisible()) {
      clearPollTimer();
      clearCloseTimer();
      return;
    }
    refreshBecauseShown();
  }

  function onVotePageHide() {
    clearPollTimer();
    clearCloseTimer();
    stopStampTimer();
  }

  function loadVotes() {
    var api = votesApi();
    finishVotePolling();
    var gen = ++voteGen;
    votePoll.inflight = false;
    if (!state.open || !state.event || !api) {
      vote.loaded = false;
      vote.ready = false;
      render();
      return Promise.resolve();
    }
    var showLoading = !!(vote.loadError || vote.loaded);
    vote.loadError = "";
    vote.loaded = false;
    if (showLoading) render();
    return api.loadVotes(pageFetch, state.config.endpoint, state.event.id, knownSlug).then(function (result) {
      if (gen !== voteGen) return;
      if (!result || result.ok === false) {
        vote.loaded = false;
        vote.ready = false;
        vote.loadError = (result && result.error) || "Votes couldn't be loaded.";
        finishVotePolling();
        render();
        return;
      }
      applyVotePayload(result);
      if (!vote.touched) syncDraftFromStored();
      noteVotesFresh();
      render();
      armVotePolling();
    });
  }

  function onVoteSave() {
    var api = votesApi();
    var nameInput = document.getElementById("gd-vote-name");
    if (nameInput) vote.name = nameInput.value;
    if (!api || vote.saving || !canSaveVote() || !state.event) return;
    var name = vote.name;
    var picks = vote.draft.slice();
    var previous = vote.authoritative.map(copyVote);
    var gen = voteGen;
    vote.votes = optimisticVotes(name, picks);
    vote.saving = true;
    vote.error = "";
    vote.status = "";
    refreshBallot();
    api.saveVote(pageFetch, state.config.endpoint, {
      eventId: state.event.id,
      id: api.storedVoteId(localStorage, state.event.id) || "",
      editKey: api.deviceKey(localStorage),
      name: name,
      picks: picks
    }).then(function (result) {
      if (gen !== voteGen) return;
      vote.saving = false;
      if (!result || result.ok !== true || result.unconfirmed) {
        vote.votes = previous.map(copyVote);
        vote.authoritative = previous.map(copyVote);
        vote.error = (result && result.error) || "That didn't save. Check the connection and try again.";
        vote.status = "";
        if (vote.error === "Voting for this game day has closed.") {
          vote.open = false;
          if (!vote.closesLabel) vote.closesLabel = "2:00 PM ET";
          finishVotePolling();
        }
        vote.focusError = true;
        render();
        return;
      }
      applyVotePayload(result);
      noteVotesFresh();
      var id = matchSavedId(result, name);
      if (id) {
        api.rememberVote(localStorage, state.event.id, id);
        vote.savedId = id;
      }
      var saved = null;
      var i;
      for (i = 0; i < vote.votes.length; i++) {
        if (vote.votes[i].id === vote.savedId) saved = vote.votes[i];
      }
      vote.savedName = saved ? saved.name : api.cleanVoterName(name);
      vote.savedPicks = saved ? saved.picks.slice() : picks.slice();
      vote.draft = vote.savedPicks.slice();
      vote.name = vote.savedName;
      vote.touched = false;
      vote.error = "";
      vote.status = "Hearts saved.";
      rememberRecentName(vote.name);
      render();
      armVotePolling();
    });
  }

  function onVoteClear() {
    var api = votesApi();
    if (!api || vote.saving || !state.event || !vote.savedId) return;
    var previous = vote.authoritative.map(copyVote);
    var id = vote.savedId;
    var gen = voteGen;
    vote.votes = previous.filter(function (row) { return row.id !== id; });
    vote.saving = true;
    vote.error = "";
    vote.status = "";
    refreshBallot();
    api.clearVote(pageFetch, state.config.endpoint, {
      eventId: state.event.id,
      id: id,
      editKey: api.deviceKey(localStorage)
    }).then(function (result) {
      if (gen !== voteGen) return;
      vote.saving = false;
      if (!result || result.ok !== true || result.unconfirmed) {
        vote.votes = previous.map(copyVote);
        vote.authoritative = previous.map(copyVote);
        vote.error = (result && result.error) || "That didn't save. Check the connection and try again.";
        vote.status = "";
        if (vote.error === "Voting for this game day has closed.") {
          vote.open = false;
          if (!vote.closesLabel) vote.closesLabel = "2:00 PM ET";
          finishVotePolling();
        }
        vote.focusError = true;
        render();
        return;
      }
      applyVotePayload(result);
      noteVotesFresh();
      api.forgetVote(localStorage, state.event.id);
      vote.savedId = "";
      vote.savedPicks = [];
      vote.savedName = "";
      vote.draft = [];
      vote.error = "";
      vote.status = "Vote removed.";
      render();
      armVotePolling();
    });
  }

  function toggleHeart(slug) {
    if (vote.saving || !vote.open || !vote.ready) return;
    var idx = vote.draft.indexOf(slug);
    if (idx !== -1) {
      vote.draft.splice(idx, 1);
      vote.status = "";
    } else if (vote.draft.length >= 8) {
      vote.status = "Pick up to 8 games.";
    } else {
      vote.draft.push(slug);
      vote.status = "";
    }
    vote.touched = true;
    refreshBallot();
  }

  function focusVoteError() {
    var el = document.getElementById("gd-vote-error");
    if (!el || !el.textContent) return false;
    if (!fieldOffscreen(el)) return false;
    if (el.scrollIntoView) el.scrollIntoView({ block: "center" });
    try { el.focus({ preventScroll: true }); }
    catch (err) {
      try { el.focus(); } catch (e) {}
    }
    return true;
  }

  function focusVoteHash() {
    if (vote.hashDone) return;
    if (vote.touched) {
      vote.hashDone = true;
      return;
    }
    var hash = "";
    try { hash = window.location.hash || ""; } catch (e) {}
    if (hash !== "#vote") return;
    var heading = document.getElementById("gd-vote-heading");
    if (!heading) return;
    vote.hashDone = true;
    var header = document.querySelector("header");
    var headerH = header && header.getBoundingClientRect ? header.getBoundingClientRect().height : 0;
    var section = document.getElementById("gd-vote") || heading;
    var top = section.getBoundingClientRect().top + window.scrollY - headerH - 8;
    window.scrollTo(0, Math.max(0, top));
    try { heading.focus({ preventScroll: true }); }
    catch (err) {
      try { heading.focus(); } catch (e) {}
    }
  }

  function render() {
    ui.touched = false;
    var scrollY = 0;
    try { scrollY = window.scrollY || 0; } catch (e) {}
    if (!state.config) {
      mainEl.innerHTML = '<p role="alert">Game Day couldn\'t be loaded.</p>';
      return;
    }
    var event = state.event;
    if (!event) {
      mainEl.innerHTML =
        '<section class="gd-card gd-event-card gd-surface" id="gd-event">' +
          '<p class="gd-kicker">Monthly Game Day</p>' +
          "<h2>The next date isn't posted yet.</h2>" +
        "</section>" +
        playLinks();
      return;
    }
    var mine = state.loaded ? ownRsvp() : null;
    var stats = foodPeople(state.rsvps, state.config.food);
    var location = revealed() ? LOCATION_AFTER : LOCATION_BEFORE;
    var closed = state.open ? "" : '<p id="gd-closed" role="status">RSVPs aren\'t open yet.</p>';
    var live = "";
    var listHtml = "";
    if (state.open && state.loaded) {
      live =
        '<p id="gd-totals" tabindex="-1">' + escapeHtml(totalsText(state.rsvps)) + "</p>" +
        '<p id="gd-error" role="alert">' + escapeHtml(ui.error) + "</p>" +
        rsvpForm(mine);
      listHtml = rsvpList(mine);
    } else if (state.open && state.loadError) {
      live =
        '<p id="gd-error" role="alert">' + escapeHtml(state.loadError) + "</p>" +
        '<button type="button" id="gd-retry">Try again</button>';
    } else if (state.open) {
      live = "<p>Loading RSVPs…</p>";
    }
    var items = state.config.food.items.map(function (item) {
      return foodCard(item, stats.people, storedFoodIds(event.id), mine ? mine.family : "");
    }).join("");
    var note = event.note ? '<p class="gd-muted">' + escapeHtml(event.note) + "</p>" : "";
    mainEl.innerHTML =
      '<section class="gd-card gd-event-card gd-surface" id="gd-event">' +
        '<p class="gd-kicker">Monthly Game Day</p>' +
        '<h2 id="gd-date">' + escapeHtml(formatDate(event.date)) + "</h2>" +
        note +
        '<p id="gd-time">' + escapeHtml(state.config.timeLabel) + "</p>" +
        '<p id="gd-location">' + escapeHtml(location) + "</p>" +
        goingSummary() +
        datePicker(upcoming(), event) +
        closed +
        live +
      "</section>" +
      listHtml +
      voteSection(stats) +
      tablesSection() +
      '<section class="gd-food gd-card gd-surface" id="gd-food">' +
        "<h2>Food</h2>" +
        '<p id="gd-food-intro">' + escapeHtml(foodIntro(stats)) + "</p>" +
        gapSummary(state.config.food.items, stats.people) +
        items +
      "</section>" +
      '<section class="gd-plays gd-card gd-surface" id="gd-plays" hidden></section>' +
      playLinks();
    fillGameDatalist();
    mountPlays(event);
    if (scrollY) window.scrollTo(0, scrollY);
    if (vote.focusError) {
      vote.focusError = false;
      focusVoteError();
    }
    rememberVoteDom();
  }

  function fillGameDatalist() {
    var list = document.getElementById("gd-game-list");
    if (!list) return;
    list.innerHTML = state.catalog.slice(0, 200).map(function (game) {
      return '<option value="' + escapeHtml(game.name) + '"></option>';
    }).join("");
  }

  function intersectsViewport(el) {
    if (!el || !el.getBoundingClientRect) return false;
    var rect = el.getBoundingClientRect();
    if (rect.width <= 0 && rect.height <= 0) return false;
    var height = window.innerHeight || document.documentElement.clientHeight || 0;
    var width = window.innerWidth || document.documentElement.clientWidth || 0;
    return rect.bottom > 0 && rect.top < height && rect.right > 0 && rect.left < width;
  }

  function fieldOffscreen(field) {
    return !intersectsViewport(field);
  }

  function firstInvalidControl(form) {
    var controls = form && form.elements;
    if (!controls) return null;
    var i;
    for (i = 0; i < controls.length; i++) {
      var control = controls[i];
      if (control && control.willValidate && !control.validity.valid) return control;
    }
    return null;
  }

  function placeTablesError(tablesError) {
    var host = ui.actionHost;
    var tables = document.getElementById("gd-tables");
    if (!tablesError || !tables || !host || !tables.contains(host)) return;
    var anchor = host.closest ? (host.closest("form") || host) : host;
    if (!anchor || !anchor.parentNode || anchor === tablesError) return;
    if (tablesError.contains && tablesError.contains(anchor)) return;
    anchor.parentNode.insertBefore(tablesError, anchor);
  }

  function clearStatusNow() {
    ui.status = "";
    if (ui.statusTimer) {
      clearTimeout(ui.statusTimer);
      ui.statusTimer = 0;
    }
    var node = document.getElementById("gd-tables-status");
    if (node) node.textContent = "";
  }

  function clearStatusSoon() {
    if (ui.statusTimer) clearTimeout(ui.statusTimer);
    if (!ui.status) {
      ui.statusTimer = 0;
      return;
    }
    ui.statusTimer = setTimeout(function () {
      ui.statusTimer = 0;
      ui.status = "";
      var node = document.getElementById("gd-tables-status");
      if (node) node.textContent = "";
    }, 4000);
  }

  function showError(message) {
    ui.error = message || "";
    if (ui.error) clearStatusNow();
    var mainError = document.getElementById("gd-error");
    var tables = document.getElementById("gd-tables");
    var tablesError = document.getElementById("gd-tables-error");
    if (!mainError && !tablesError) {
      render();
      mainError = document.getElementById("gd-error");
      tables = document.getElementById("gd-tables");
      tablesError = document.getElementById("gd-tables-error");
    }
    var tablesAction = !!(ui.actionHost && tables && tables.contains(ui.actionHost));
    var tablesOnScreen = intersectsViewport(tables);
    var mirror = !!(tablesError && ui.error && (tablesAction || tablesOnScreen));
    if (mainError) mainError.textContent = ui.error;
    if (tablesError) {
      if (mirror && tablesAction) placeTablesError(tablesError);
      tablesError.textContent = mirror ? ui.error : "";
    }
    if (!ui.error) return;
    var target = null;
    if (tablesAction && tablesError) target = tablesError;
    else if (mainError && mainError.textContent) target = mainError;
    else if (tablesError && tablesError.textContent) target = tablesError;
    if (target && typeof target.scrollIntoView === "function") target.scrollIntoView({ block: "center" });
  }

  function controlIsDirty(field) {
    if (!field || field.disabled) return false;
    if (field.tagName === "SELECT") {
      var options = field.options || [];
      var j;
      for (j = 0; j < options.length; j++) {
        if (options[j].selected !== options[j].defaultSelected) return true;
      }
      return false;
    }
    if (field.type === "checkbox" || field.type === "radio") return field.checked !== field.defaultChecked;
    if (typeof field.defaultValue === "string") return field.value !== field.defaultValue;
    return false;
  }

  function formHasUnsavedInput() {
    if (ui.touched) return true;
    if (!mainEl) return false;
    var fields = mainEl.querySelectorAll("input, textarea, select");
    var i;
    for (i = 0; i < fields.length; i++) {
      if (controlIsDirty(fields[i])) return true;
    }
    return false;
  }

  function readJson(res, fallback) {
    return res.text().then(function (text) {
      try { return JSON.parse(text); }
      catch (e) { return { ok: false, error: fallback }; }
    });
  }

  function loadRsvps() {
    if (!state.open || !state.event) {
      state.loaded = false;
      render();
      return Promise.resolve();
    }
    var url = state.config.endpoint + (state.config.endpoint.indexOf("?") >= 0 ? "&" : "?") + "event=" + encodeURIComponent(state.event.id);
    var fallback = "RSVPs couldn't be loaded. Check the connection and try again.";
    return fetch(url, { method: "GET", cache: "no-store", credentials: "omit" }).then(function (res) {
      return readJson(res, fallback);
    }).then(function (payload) {
      if (!payload || payload.ok === false) {
        state.loaded = false;
        state.loadError = (payload && payload.error) || "RSVPs couldn't be loaded. Check the connection and try again.";
        render();
        return;
      }
      state.loadError = "";
      state.rsvps = (payload.rsvps || []).map(asRsvp).filter(Boolean);
      state.food = (payload.food || []).map(asClaim).filter(Boolean);
      state.tablesReady = payloadHasTables(payload);
      state.tables = state.tablesReady ? (payload.tables || []).map(asTable).filter(Boolean) : [];
      state.loaded = true;
      var stored = storedRsvpId(state.event.id);
      if (stored && !state.rsvps.some(function (row) { return row.id === stored; })) forgetRsvp(state.event.id);
      syncOwnTableSeats();
      render();
    }).catch(function () {
      state.loaded = false;
      state.loadError = "RSVPs couldn't be loaded. Check the connection and try again.";
      render();
    });
  }

  function send(body) {
    return fetch(state.config.endpoint, {
      method: "POST",
      cache: "no-store",
      credentials: "omit",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: JSON.stringify(body)
    }).then(function (res) {
      return readJson(res, "That didn't save. If this keeps happening, deploy the web app as Anyone.");
    }).catch(function () {
      return { ok: false, error: "That didn't save. Check the connection and try again." };
    });
  }

  function applyPayload(payload) {
    state.rsvps = (payload.rsvps || []).map(asRsvp).filter(Boolean);
    state.food = (payload.food || []).map(asClaim).filter(Boolean);
    state.tablesReady = payloadHasTables(payload);
    state.tables = state.tablesReady ? (payload.tables || []).map(asTable).filter(Boolean) : [];
    syncOwnTableSeats();
    state.loaded = true;
    state.loadError = "";
  }

  function syncOwnTableSeats() {
    if (!state.event) return;
    var map = storedTableSeats(state.event.id);
    var changed = false;
    Object.keys(map).forEach(function (tableId) {
      var table = state.tables.filter(function (row) { return row.id === tableId; })[0];
      if (!table || !table.players.some(function (p) { return p.id === map[tableId]; })) {
        delete map[tableId];
        changed = true;
      }
    });
    if (changed) storageSet(tableStorageName(state.event.id), JSON.stringify(map));
  }

  function currentStatus() {
    var pressed = document.querySelector(".gd-choice[aria-pressed='true']");
    var status = pressed ? pressed.getAttribute("data-status") : "going";
    if (status !== "going" && status !== "maybe" && status !== "no") return "going";
    return status;
  }

  function onRsvpSubmit(form) {
    ui.actionHost = form;
    var family = scrub(form.family.value);
    var note = scrub(form.note.value);
    var problem = textProblem(family) || textProblem(note);
    if (!family) {
      showError("Enter a family name.");
      return;
    }
    if (family.length > 80 || note.length > 280) {
      showError("That text is too long.");
      return;
    }
    if (problem) {
      showError(problem);
      return;
    }
    if (!/[A-Za-z]/.test(family) && !/[^\u0000-\u007f]/.test(family)) {
      showError("Use letters in that name.");
      return;
    }
    var adultsText = String(form.adults.value == null ? "" : form.adults.value).trim();
    var kidsText = String(form.kids.value == null ? "" : form.kids.value).trim();
    if (adultsText === "") adultsText = "0";
    if (kidsText === "") kidsText = "0";
    if (!/^\d+$/.test(adultsText) || !/^\d+$/.test(kidsText)) {
      showError("Use whole numbers for adults and kids.");
      return;
    }
    var adults = parseInt(adultsText, 10);
    var kids = parseInt(kidsText, 10);
    if (adults > 40 || kids > 40) {
      showError("Use whole numbers for adults and kids.");
      return;
    }
    var status = currentStatus();
    if (status !== "no" && adults + kids < 1) {
      showError("Add at least one person.");
      return;
    }
    var eventId = state.event.id;
    var id = rsvpIdFor(eventId);
    ui.saving = true;
    form.querySelector("button[type=submit]").disabled = true;
    showError("");
    send({
      op: "rsvp",
      eventId: eventId,
      id: id,
      editKey: deviceKey(),
      family: family,
      adults: adults,
      kids: kids,
      status: status,
      note: note
    }).then(function (payload) {
      ui.saving = false;
      if (!payload || payload.ok === false) {
        showError((payload && payload.error) || "That didn't save. Try again.");
        var button = form.querySelector("button[type=submit]");
        if (button) button.disabled = false;
        return;
      }
      rememberRsvp(eventId, id);
      ui.error = "";
      applyPayload(payload);
      render();
    });
  }

  function onFoodSubmit(form) {
    ui.actionHost = form;
    var itemId = form.getAttribute("data-item") || "";
    var name = scrub(form.name.value);
    var bringing = scrub(form.bringing.value);
    var problem = textProblem(name) || textProblem(bringing);
    if (!name) {
      showError("Enter your name.");
      return;
    }
    if (!bringing) {
      showError("Say what you're bringing.");
      return;
    }
    if (problem) {
      showError(problem);
      return;
    }
    var qtyText = String(form.quantity.value == null ? "" : form.quantity.value).trim();
    if (!/^\d+$/.test(qtyText) || parseInt(qtyText, 10) < 1 || parseInt(qtyText, 10) > 500) {
      showError("Enter how many you're bringing.");
      return;
    }
    var existing = form.getAttribute("data-claim") || "";
    var draftKey = state.event.id + ":" + itemId;
    if (!existing) {
      if (!drafts[draftKey]) drafts[draftKey] = randomId();
      existing = drafts[draftKey];
    }
    ui.saving = true;
    form.querySelector("button[type=submit]").disabled = true;
    showError("");
    send({
      op: "food",
      eventId: state.event.id,
      id: existing,
      editKey: deviceKey(),
      itemId: itemId,
      name: name,
      bringing: bringing,
      quantity: parseInt(qtyText, 10)
    }).then(function (payload) {
      ui.saving = false;
      if (!payload || payload.ok === false) {
        showError((payload && payload.error) || "That didn't save. Try again.");
        var button = form.querySelector("button[type=submit]");
        if (button) button.disabled = false;
        return;
      }
      rememberFood(state.event.id, existing);
      delete drafts[draftKey];
      ui.editingId = "";
      ui.error = "";
      applyPayload(payload);
      render();
    });
  }

  function onRemove(id) {
    if (ui.saving) return;
    ui.actionHost = document.getElementById("gd-food");
    ui.saving = true;
    send({
      op: "unclaim",
      eventId: state.event.id,
      id: id,
      editKey: deviceKey()
    }).then(function (payload) {
      ui.saving = false;
      if (!payload || payload.ok === false) {
        showError((payload && payload.error) || "That didn't save. Try again.");
        return;
      }
      forgetFood(state.event.id, id);
      if (ui.editingId === id) ui.editingId = "";
      ui.error = "";
      applyPayload(payload);
      render();
    });
  }

  function chosenExperience(group) {
    var pressed = document.querySelector('.gd-choice[data-exp-group="' + group + '"][aria-pressed="true"]');
    var value = pressed ? pressed.getAttribute("data-experience") : "";
    return EXPERIENCE_LABELS[value] ? value : "";
  }

  function validatePerson(name) {
    name = scrub(name);
    if (!name) return { error: "Enter your first name." };
    if (name.length > 80) return { error: "That text is too long." };
    var problem = textProblem(name);
    if (problem) return { error: problem };
    if (!/[A-Za-z]/.test(name) && !/[^\u0000-\u007f]/.test(name)) return { error: "Use letters in that name." };
    return { value: name };
  }

  function onNominate(form) {
    ui.actionHost = form;
    var person = validatePerson(form.name.value);
    if (person.error) {
      showError(person.error);
      return;
    }
    var game = scrub(form.game.value);
    if (!game) {
      showError("Enter a game.");
      return;
    }
    if (game.length > 80) {
      showError("That text is too long.");
      return;
    }
    var gameProblem = textProblem(game);
    if (gameProblem) {
      showError(gameProblem);
      return;
    }
    var startTime = String(form.startTime.value || "");
    if (START_TIMES.indexOf(startTime) === -1) {
      showError("Pick a start time.");
      return;
    }
    var seatsText = String(form.seats.value == null ? "" : form.seats.value).trim();
    if (!/^\d+$/.test(seatsText) || parseInt(seatsText, 10) < 1 || parseInt(seatsText, 10) > 20) {
      showError("Enter how many seats the table has.");
      return;
    }
    var experience = chosenExperience("nominate");
    if (!experience) {
      showError("Pick New to it, Played before, or Can teach.");
      return;
    }
    var tableId = randomId();
    var playerId = randomId();
    var submit = form.querySelector("button[type=submit]");
    ui.saving = true;
    if (submit) submit.disabled = true;
    showError("");
    send({
      op: "nominate",
      eventId: state.event.id,
      id: tableId,
      playerId: playerId,
      editKey: deviceKey(),
      game: game,
      startTime: startTime,
      seats: parseInt(seatsText, 10),
      name: person.value,
      experience: experience
    }).then(function (payload) {
      ui.saving = false;
      if (!payload || payload.ok === false) {
        showError((payload && payload.error) || "That didn't save. Try again.");
        if (submit) submit.disabled = false;
        return;
      }
      rememberTableSeat(state.event.id, tableId, playerId);
      ui.gameQuery = "";
      ui.pickedMax = null;
      ui.error = "";
      ui.status = "Table added";
      ui.actionHost = null;
      applyPayload(payload);
      render();
      var card = document.getElementById("table-" + tableId);
      var statusEl = document.getElementById("gd-tables-status");
      var reveal = card || statusEl;
      if (reveal && reveal.scrollIntoView) reveal.scrollIntoView({ block: "center" });
      clearStatusSoon();
    });
  }

  function onJoin(form) {
    ui.actionHost = form;
    var tableId = form.getAttribute("data-table") || "";
    var person = validatePerson(form.name.value);
    if (person.error) {
      showError(person.error);
      return;
    }
    var experience = chosenExperience("join-" + tableId);
    if (!experience) {
      showError("Pick New to it, Played before, or Can teach.");
      return;
    }
    var playerId = randomId();
    var submit = form.querySelector("button[type=submit]");
    ui.saving = true;
    if (submit) submit.disabled = true;
    showError("");
    send({
      op: "join",
      eventId: state.event.id,
      tableId: tableId,
      id: playerId,
      editKey: deviceKey(),
      name: person.value,
      experience: experience
    }).then(function (payload) {
      ui.saving = false;
      if (!payload || payload.ok === false) {
        showError((payload && payload.error) || "That didn't save. Try again.");
        if (submit) submit.disabled = false;
        return;
      }
      rememberTableSeat(state.event.id, tableId, playerId);
      ui.error = "";
      applyPayload(payload);
      render();
    });
  }

  function onLeaveTable(tableId, button) {
    if (ui.saving) return;
    ui.actionHost = button || document.getElementById("gd-tables");
    var map = storedTableSeats(state.event.id);
    var playerId = map[tableId] || "";
    ui.saving = true;
    if (button) button.disabled = true;
    send({
      op: "leave",
      eventId: state.event.id,
      tableId: tableId,
      id: playerId,
      editKey: deviceKey()
    }).then(function (payload) {
      ui.saving = false;
      if (!payload || payload.ok === false) {
        showError((payload && payload.error) || "That didn't save. Try again.");
        if (button) button.disabled = false;
        return;
      }
      forgetTableSeat(state.event.id, tableId);
      ui.error = "";
      applyPayload(payload);
      render();
    });
  }

  function lookupMaxPlayers(name) {
    var needle = String(name || "").trim().toLowerCase();
    if (!needle) return null;
    var i;
    for (i = 0; i < state.catalog.length; i++) {
      if (String(state.catalog[i].name || "").toLowerCase() === needle) return state.catalog[i].maxPlayers;
    }
    return null;
  }

  mainEl.addEventListener("submit", function (event) {
    var form = event.target;
    if (!form || !mainEl.contains(form)) return;
    event.preventDefault();
    if (ui.saving) return;
    if (form.id === "gd-form") onRsvpSubmit(form);
    else if (form.id === "gd-nominate") onNominate(form);
    else if (form.classList.contains("gd-claim")) onFoodSubmit(form);
    else if (form.classList.contains("gd-join")) onJoin(form);
  });

  mainEl.addEventListener("invalid", function (event) {
    var field = event.target;
    if (!field || !mainEl.contains(field) || !field.form) return;
    var first = firstInvalidControl(field.form);
    if (!first || first !== field || !fieldOffscreen(first)) return;
    window.requestAnimationFrame(function () {
      if (!first.isConnected) return;
      if (first.scrollIntoView) first.scrollIntoView({ block: "center" });
      try { first.focus({ preventScroll: true }); }
      catch (err) {
        try { first.focus(); } catch (e) {}
      }
    });
  }, true);

  mainEl.addEventListener("click", function (event) {
    var heart = event.target.closest ? event.target.closest("[data-vote-heart]") : null;
    if (heart && mainEl.contains(heart)) {
      toggleHeart(heart.getAttribute("data-vote-heart") || "");
      return;
    }
    var ownerChip = event.target.closest ? event.target.closest("[data-vote-owner]") : null;
    if (ownerChip && mainEl.contains(ownerChip)) {
      var ownerName = ownerChip.getAttribute("data-vote-owner") || "";
      if (vote.owners.indexOf(ownerName) === -1) vote.owners.push(ownerName);
      else vote.owners = vote.owners.filter(function (name) { return name !== ownerName; });
      vote.owners = OWNER_NAMES.filter(function (name) { return vote.owners.indexOf(name) !== -1; });
      vote.limit = BALLOT_PAGE;
      ownerChip.setAttribute("aria-pressed", vote.owners.indexOf(ownerName) === -1 ? "false" : "true");
      refreshBallot();
      return;
    }
    var sizeChip = event.target.closest ? event.target.closest("[data-vote-size]") : null;
    if (sizeChip && mainEl.contains(sizeChip)) {
      vote.size = sizeChip.getAttribute("data-vote-size") || "all";
      vote.limit = BALLOT_PAGE;
      Array.prototype.forEach.call(sizeChip.parentNode.querySelectorAll("[data-vote-size]"), function (other) {
        other.setAttribute("aria-pressed", other === sizeChip ? "true" : "false");
      });
      refreshBallot();
      return;
    }
    var recentChip = event.target.closest ? event.target.closest("[data-vote-recent]") : null;
    if (recentChip && mainEl.contains(recentChip)) {
      vote.name = recentChip.getAttribute("data-vote-recent") || "";
      vote.touched = true;
      var nameInput = document.getElementById("gd-vote-name");
      if (nameInput) nameInput.value = vote.name;
      refreshBallot();
      return;
    }
    if (event.target.id === "gd-vote-more") {
      vote.limit += BALLOT_PAGE;
      refreshBallot();
      return;
    }
    if (event.target.id === "gd-vote-save") {
      onVoteSave();
      return;
    }
    if (event.target.id === "gd-vote-clear") {
      onVoteClear();
      return;
    }
    if (event.target.id === "gd-vote-retry") {
      loadVotes();
      return;
    }
    var choice = event.target.closest ? event.target.closest(".gd-choice") : null;
    if (choice && mainEl.contains(choice)) {
      var wasPressed = choice.getAttribute("aria-pressed") === "true";
      var groupName = choice.getAttribute("data-exp-group");
      var siblings = groupName
        ? choice.parentNode.querySelectorAll('.gd-choice[data-exp-group="' + groupName + '"]')
        : choice.parentNode.querySelectorAll(".gd-choice");
      Array.prototype.forEach.call(siblings, function (other) {
        other.setAttribute("aria-pressed", other === choice ? "true" : "false");
      });
      if (!wasPressed && choice.closest && choice.closest("form")) ui.touched = true;
      return;
    }
    var pick = event.target.closest ? event.target.closest(".gd-game-pick") : null;
    if (pick) {
      var gameInput = document.getElementById("gd-game");
      var seatsInput = document.querySelector("#gd-nominate input[name='seats']");
      var name = pick.getAttribute("data-game") || "";
      var max = pick.getAttribute("data-max");
      ui.gameQuery = name;
      ui.pickedMax = max ? Number(max) : null;
      if (gameInput) gameInput.value = name;
      if (seatsInput && ui.pickedMax != null) seatsInput.value = String(ui.pickedMax);
      var suggestions = document.getElementById("gd-game-suggestions");
      if (suggestions) {
        var wrap = document.createElement("div");
        wrap.innerHTML = gameSuggestions();
        suggestions.replaceWith(wrap.firstChild);
      }
      return;
    }
    var edit = event.target.closest ? event.target.closest("[data-edit]") : null;
    if (edit) {
      ui.editingId = edit.getAttribute("data-edit") || "";
      ui.error = "";
      render();
      return;
    }
    var remove = event.target.closest ? event.target.closest("[data-remove]") : null;
    if (remove) {
      onRemove(remove.getAttribute("data-remove") || "");
      return;
    }
    var leave = event.target.closest ? event.target.closest("[data-leave-table]") : null;
    if (leave) {
      onLeaveTable(leave.getAttribute("data-leave-table") || "", leave);
      return;
    }
    if (event.target.id === "gd-retry") loadRsvps();
  });

  mainEl.addEventListener("input", function (event) {
    if (event.target.id === "gd-vote-search") {
      vote.query = event.target.value || "";
      vote.limit = BALLOT_PAGE;
      refreshBallot();
      return;
    }
    if (event.target.id === "gd-vote-name") {
      vote.name = event.target.value || "";
      vote.touched = true;
      refreshBallot();
      return;
    }
    if (event.target.id !== "gd-game") return;
    ui.gameQuery = event.target.value || "";
    ui.pickedMax = lookupMaxPlayers(ui.gameQuery);
    var seatsInput = document.querySelector("#gd-nominate input[name='seats']");
    if (seatsInput && ui.pickedMax != null && document.activeElement === event.target) {
      seatsInput.value = String(ui.pickedMax);
    }
    var suggestions = document.getElementById("gd-game-suggestions");
    if (!suggestions) return;
    var wrap = document.createElement("div");
    wrap.innerHTML = gameSuggestions();
    suggestions.replaceWith(wrap.firstChild);
  });

  mainEl.addEventListener("change", function (event) {
    if (event.target.id !== "gd-date-select") return;
    var id = event.target.value;
    var dates = upcoming();
    var i;
    for (i = 0; i < dates.length; i++) {
      if (dates[i].id === id) {
        state.event = dates[i];
        state.rsvps = [];
        state.food = [];
        state.tables = [];
        state.tablesReady = false;
        state.loaded = false;
        ui.editingId = "";
        ui.error = "";
        ui.status = "";
        ui.actionHost = null;
        if (ui.statusTimer) {
          clearTimeout(ui.statusTimer);
          ui.statusTimer = 0;
        }
        ui.gameQuery = "";
        ui.pickedMax = null;
        resetVote();
        try {
          var url = new URL(window.location.href);
          url.searchParams.set("date", id);
          history.replaceState(null, "", url.pathname + url.search + url.hash);
        } catch (e) {}
        render();
        loadRsvps();
        loadVotes();
        return;
      }
    }
  });

  function initTheme() {
    var themes = ["classic", "dark", "darkwood", "neongrid"];
    var saved = storageGet("theme");
    var theme = themes.indexOf(saved) === -1 ? "classic" : saved;
    document.documentElement.setAttribute("data-theme", theme);
    var button = document.getElementById("themeToggle");
    if (!button) return;
    button.addEventListener("click", function () {
      var current = document.documentElement.getAttribute("data-theme") || "classic";
      var idx = themes.indexOf(current);
      theme = themes[(idx + 1) % themes.length];
      document.documentElement.setAttribute("data-theme", theme);
      storageSet("theme", theme);
    });
  }

  function registerSw() {
    if (!("serviceWorker" in navigator)) return;
    var waitingWorker = null;
    var pendingRemote = "";
    var lastProbe = 0;
    var updateApplied = false;
    var activeRegistration = null;
    function showUpdateBanner() {
      var bar = document.getElementById("app-update");
      if (bar) bar.hidden = false;
    }
    function swRegisterUrl() {
      try {
        var saved = localStorage.getItem("bgq_sw_script");
        if (saved && /^\.\/sw\.js\?v=[A-Za-z0-9._-]+$/.test(saved)) return saved;
      } catch (err) {}
      return "./sw.js";
    }
    function versionFromScript(text) {
      var match = String(text || "").match(/var VERSION = "([^"]+)"/);
      return match ? match[1] : "";
    }
    function controllerVersion() {
      return new Promise(function (resolve) {
        var worker = navigator.serviceWorker.controller;
        if (!worker) { resolve(""); return; }
        var timer = setTimeout(function () {
          navigator.serviceWorker.removeEventListener("message", onMsg);
          resolve("");
        }, 1500);
        function onMsg(event) {
          var data = event.data || {};
          if (data.type !== "VERSION") return;
          clearTimeout(timer);
          navigator.serviceWorker.removeEventListener("message", onMsg);
          resolve(data.version || "");
        }
        navigator.serviceWorker.addEventListener("message", onMsg);
        try { worker.postMessage({ type: "GET_VERSION" }); }
        catch (err) {
          clearTimeout(timer);
          resolve("");
        }
      });
    }
    function considerRemote(remote) {
      if (!remote) return;
      controllerVersion().then(function (current) {
        if (!current || remote === current) {
          pendingRemote = "";
          return;
        }
        pendingRemote = remote;
        showUpdateBanner();
      });
    }
    function probeRemoteVersion() {
      if (!navigator.serviceWorker.controller) return;
      var now = Date.now();
      if (now - lastProbe < 2000) return;
      lastProbe = now;
      fetch("./sw.js?bgq-check=" + now, { cache: "no-store", credentials: "same-origin" })
        .then(function (res) { return res && res.ok ? res.text() : ""; })
        .then(function (text) { considerRemote(versionFromScript(text)); })
        .catch(function () {});
    }
    var updateWait = false;
    function applyUpdate() {
      if (updateApplied) return;
      if (ui.saving) {
        if (updateWait) return;
        updateWait = true;
        var waitTimer = setInterval(function () {
          if (ui.saving) return;
          clearInterval(waitTimer);
          updateWait = false;
          applyUpdate();
        }, 150);
        return;
      }
      if (formHasUnsavedInput()) {
        var reloadAnyway = false;
        try { reloadAnyway = window.confirm("You have unsaved Game Day details. Reload anyway?"); }
        catch (err) { reloadAnyway = false; }
        if (!reloadAnyway) return;
      }
      updateApplied = true;
      var target = pendingRemote;
      if (waitingWorker) {
        waitingWorker.postMessage({ type: "SKIP_WAITING" });
        setTimeout(function () { window.location.reload(); }, 400);
        return;
      }
      if (!target) {
        window.location.reload();
        return;
      }
      var scriptUrl = "./sw.js?v=" + encodeURIComponent(target);
      try { localStorage.setItem("bgq_sw_script", scriptUrl); } catch (err) {}
      try { sessionStorage.setItem("bgq_updated_to", target); } catch (err) {}
      navigator.serviceWorker.register(scriptUrl, { updateViaCache: "none" }).then(function (reg) {
        var worker = reg.installing || reg.waiting;
        if (worker) worker.postMessage({ type: "SKIP_WAITING" });
      }).catch(function () {});
      setTimeout(function () { window.location.reload(); }, 1500);
    }
    function prompt(worker) {
      if (!worker || !navigator.serviceWorker.controller) return;
      waitingWorker = worker;
      showUpdateBanner();
      var refresh = document.getElementById("app-update-refresh");
      if (refresh) refresh.onclick = applyUpdate;
    }
    function watch(worker) {
      if (!worker) return;
      if (worker.state === "installed") prompt(worker);
      worker.addEventListener("statechange", function () {
        if (worker.state === "installed") prompt(worker);
      });
    }
    var refresh = document.getElementById("app-update-refresh");
    if (refresh) refresh.onclick = applyUpdate;
    navigator.serviceWorker.register(swRegisterUrl(), { updateViaCache: "none" }).then(function (reg) {
      activeRegistration = reg;
      watch(reg.installing);
      watch(reg.waiting);
      reg.addEventListener("updatefound", function () { watch(reg.installing); });
      var wanted = "";
      try { wanted = sessionStorage.getItem("bgq_updated_to") || ""; } catch (err) {}
      if (wanted) {
        var pending = reg.installing || reg.waiting;
        if (pending && pending.state === "installed") pending.postMessage({ type: "SKIP_WAITING" });
      }
      setTimeout(probeRemoteVersion, 5000);
    }).catch(function () {});
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      var wanted = "";
      try { wanted = sessionStorage.getItem("bgq_updated_to") || ""; } catch (err) {}
      if (!wanted) return;
      try { sessionStorage.removeItem("bgq_updated_to"); } catch (err) {}
      window.location.reload();
    });
    window.addEventListener("focus", function () {
      if (activeRegistration) activeRegistration.update().catch(function () {});
      probeRemoteVersion();
    });
  }

  function watchUpdateToast() {
    var bar = document.getElementById("app-update");
    if (!bar) return;
    function sync() {
      document.documentElement.classList.toggle("gd-update-open", !bar.hidden);
    }
    sync();
    if (window.MutationObserver) {
      var observer = new MutationObserver(sync);
      observer.observe(bar, { attributes: true, attributeFilter: ["hidden"] });
    }
  }

  function syncOfflineFlag() {
    var el = document.getElementById("offline-flag");
    if (!el) return;
    el.hidden = navigator.onLine !== false;
  }

  function preorderedStatusHtml() {
    var api = root.BGQPreordered;
    if (api && !(typeof api.failed === "function" && api.failed())) return "";
    return '<p id="gd-preordered-status" class="gd-muted" role="status" aria-live="polite">Preordered status couldn\'t load</p>';
  }

  function loadCatalog() {
    var ready = root.BGQPreordered && root.BGQPreordered.ready ? root.BGQPreordered.ready : Promise.resolve();
    return ready.catch(function () {}).then(function () {
      return fetch("./index.html", { credentials: "same-origin" });
    }).then(function (res) {
      if (!res.ok) throw new Error("catalog");
      return res.text();
    }).then(function (html) {
      var start = html.indexOf('<script id="games-json"');
      if (start < 0) return;
      var open = html.indexOf(">", start);
      var close = html.indexOf("</script>", open);
      if (open < 0 || close < 0) return;
      state.catalog = parseCatalog(JSON.parse(html.slice(open + 1, close)));
      refreshQuickSearch();
    }).catch(function () {
      state.catalog = [];
      refreshQuickSearch();
    });
  }

  function quickSearchGames(query) {
    var q = String(query || "").trim().toLowerCase();
    if (!q) return [];
    var games = (state.catalog || []).filter(function (game) {
      if (!game) return false;
      if (String(game.name || "").toLowerCase().indexOf(q) !== -1) return true;
      var aliases = game.aliases;
      return Array.isArray(aliases) && aliases.some(function (name) {
        return String(name || "").toLowerCase().indexOf(q) !== -1;
      });
    });
    games.sort(function (a, b) {
      var aStart = String(a.name || "").toLowerCase().indexOf(q) === 0 ? 0 : 1;
      var bStart = String(b.name || "").toLowerCase().indexOf(q) === 0 ? 0 : 1;
      if (aStart !== bStart) return aStart - bStart;
      return String(a.name || "").localeCompare(String(b.name || ""));
    });
    return games.slice(0, 12);
  }

  function paintQuickSearch(query) {
    var list = document.getElementById("quick-search-results");
    if (!list) return;
    var games = quickSearchGames(query);
    list.innerHTML = games.map(function (game) {
      return '<li role="presentation"><a role="option" href="./game/' + escapeHtml(game.slug) + '/">' + escapeHtml(game.name) + "</a></li>";
    }).join("");
  }

  function refreshQuickSearch() {
    var input = document.getElementById("quick-search-input");
    if (input) paintQuickSearch(input.value);
  }

  function openQuickSearch() {
    var dialog = document.getElementById("quick-search");
    var input = document.getElementById("quick-search-input");
    if (!dialog || !input) return;
    input.value = "";
    paintQuickSearch("");
    if (typeof dialog.showModal === "function") {
      try { dialog.showModal(); } catch (err) { dialog.setAttribute("open", ""); }
    } else dialog.setAttribute("open", "");
    input.focus();
  }

  function bindQuickSearch() {
    var openBtn = document.getElementById("quick-search-open");
    var dialog = document.getElementById("quick-search");
    var input = document.getElementById("quick-search-input");
    var closeBtn = document.getElementById("quick-search-close");
    if (!openBtn || !dialog || !input || openBtn.getAttribute("data-bound") === "1") return;
    openBtn.setAttribute("data-bound", "1");
    openBtn.addEventListener("click", openQuickSearch);
    if (closeBtn) closeBtn.addEventListener("click", function () {
      if (typeof dialog.close === "function") dialog.close();
      else dialog.removeAttribute("open");
    });
    input.addEventListener("input", function () { paintQuickSearch(input.value); });
    input.addEventListener("keydown", function (event) {
      var options = Array.prototype.slice.call(dialog.querySelectorAll(".quick-search-results a"));
      var current = dialog.querySelector(".quick-search-results a[aria-selected='true']");
      var index = current ? options.indexOf(current) : -1;
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        if (!options.length) return;
        index += event.key === "ArrowDown" ? 1 : -1;
        if (index < 0) index = options.length - 1;
        if (index >= options.length) index = 0;
        options.forEach(function (option, i) { option.setAttribute("aria-selected", i === index ? "true" : "false"); });
        return;
      }
      if (event.key === "Enter") {
        var chosen = current || options[0];
        if (!chosen) return;
        event.preventDefault();
        chosen.click();
      }
    });
  }

  function init() {
    bindQuickSearch();
    initTheme();
    document.addEventListener("visibilitychange", onVoteVisibility);
    window.addEventListener("pagehide", onVotePageHide);
    window.addEventListener("pageshow", refreshBecauseShown);
    window.addEventListener("online", syncOfflineFlag);
    window.addEventListener("offline", syncOfflineFlag);
    syncOfflineFlag();
    Promise.all([
      fetch("./data/game-days.json", { cache: "no-store", credentials: "same-origin" }).then(function (res) {
        if (!res.ok) throw new Error("config");
        return res.json();
      }),
      loadCatalog()
    ]).then(function (results) {
      state.config = parseConfig(results[0]);
      state.event = chooseEvent();
      state.open = endpointOpen(state.config.endpoint);
      render();
      watchUpdateToast();
      registerSw();
      return Promise.all([loadRsvps(), loadVotes()]).then(function () {
        focusVoteHash();
      });
    }).catch(function () {
      state.config = null;
      render();
      watchUpdateToast();
      registerSw();
    });
  }

  init();
})(typeof window !== "undefined" ? window : globalThis);
