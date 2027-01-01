/* Counting and view helpers for the private 2027 goals page. No DOM. */

export var UNPAIRED_MESSAGE = "This plan is only available on a paired device";
export var MOONRAKERS_FROM = 270239;
export var MOONRAKERS_TO = 438924;
export var TEN_TARGET = 10;
export var PLAYS_START = "2027-01-01";

export function unpairedView() {
  return {
    message: UNPAIRED_MESSAGE,
    passphraseLabel: "Passphrase",
    submitLabel: "Open on this device"
  };
}

export function asId(value) {
  var n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function isoDate(value) {
  var text = String(value || "");
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : "";
}

export function monthKey(iso) {
  var date = isoDate(iso);
  return date ? date.slice(0, 7) : "";
}

export function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function buildIdIndex(payload) {
  var games = payload && payload.collection && Array.isArray(payload.collection.games)
    ? payload.collection.games
    : [];
  var expansions = payload && payload.expansions && typeof payload.expansions === "object"
    ? payload.expansions
    : {};
  var aliases = payload && payload.aliases && typeof payload.aliases === "object"
    ? payload.aliases
    : {};
  var primaryById = {};
  var gameByPrimary = {};
  games.forEach(function (game) {
    var primary = asId(game && game.bggId);
    if (!primary) return;
    gameByPrimary[primary] = game;
    var ids = Array.isArray(game.bggIds) && game.bggIds.length ? game.bggIds : [primary];
    ids.forEach(function (id) {
      var n = asId(id);
      if (n) primaryById[n] = primary;
    });
    primaryById[primary] = primary;
  });
  return {
    games: games,
    gameByPrimary: gameByPrimary,
    primaryById: primaryById,
    expansions: expansions,
    aliases: aliases
  };
}

export function canonicalGameId(bggId, index) {
  var id = asId(bggId);
  if (!id || !index) return 0;
  if (id === MOONRAKERS_FROM) id = MOONRAKERS_TO;
  var alias = index.aliases[String(id)] != null ? index.aliases[String(id)] : index.aliases[id];
  if (alias) id = asId(alias) || id;
  var expansion = index.expansions[String(id)] != null ? index.expansions[String(id)] : index.expansions[id];
  if (expansion) id = asId(expansion) || id;
  if (id === MOONRAKERS_FROM) id = MOONRAKERS_TO;
  return index.primaryById[id] || 0;
}

export function qualifyingPlays(playsDoc) {
  var rows = playsDoc && Array.isArray(playsDoc.plays) ? playsDoc.plays : [];
  var seen = {};
  var out = [];
  rows.forEach(function (row) {
    if (!row || typeof row !== "object") return;
    var id = String(row.id || "");
    if (!id || seen[id]) return;
    seen[id] = true;
    var date = isoDate(row.date);
    if (!date || date < PLAYS_START) return;
    if (row.codyPlayed !== true) return;
    var qty = Number(row.quantity);
    if (!Number.isFinite(qty) || qty < 1) qty = 1;
    out.push({
      id: id,
      date: date,
      quantity: Math.floor(qty),
      incomplete: row.incomplete === true,
      bggId: asId(row.bggId),
      name: String(row.name || "")
    });
  });
  return out;
}

export function playCountsByGame(payload, playsDoc) {
  var index = buildIdIndex(payload);
  var plays = qualifyingPlays(playsDoc);
  var once = {};
  var qty = {};
  var dates = {};
  plays.forEach(function (play) {
    var gameId = canonicalGameId(play.bggId, index);
    if (!gameId) return;
    once[gameId] = true;
    qty[gameId] = (qty[gameId] || 0) + play.quantity;
    if (!dates[gameId]) dates[gameId] = [];
    dates[gameId].push(play.date);
  });
  return { index: index, once: once, qty: qty, dates: dates, plays: plays };
}

export function gameArrived(game) {
  if (!game) return false;
  if (game.preordered === true || game.status === "preordered") return false;
  return true;
}

export function arrivalNote(game) {
  if (gameArrived(game)) return "";
  var when = game && game.expectedArrival ? String(game.expectedArrival) : "";
  return when ? "arriving " + when : "arrival date unknown";
}

export function activeTenByTen(payload, swaps) {
  var ten = payload && payload.tenByTen ? payload.tenByTen : {};
  var main = Array.isArray(ten.main) ? ten.main.slice() : [];
  var reserves = Array.isArray(ten.reserves) ? ten.reserves.slice() : [];
  var chosen = swaps && typeof swaps === "object" ? swaps : {};
  var usedReserves = {};
  var rows = main.map(function (game) {
    var mainId = asId(game && game.bggId);
    var swapId = asId(chosen[String(mainId)] || chosen[mainId]);
    var reserve = null;
    if (swapId) {
      reserve = reserves.find(function (row) { return asId(row.bggId) === swapId; }) || null;
    }
    if (reserve && !usedReserves[swapId]) {
      usedReserves[swapId] = true;
      return {
        bggId: asId(reserve.bggId),
        name: reserve.name,
        bggIds: reserve.bggIds || [reserve.bggId],
        swappedFrom: mainId,
        swappedFromName: game.name,
        role: "main"
      };
    }
    return {
      bggId: mainId,
      name: game.name,
      bggIds: game.bggIds || [game.bggId],
      swappedFrom: 0,
      swappedFromName: "",
      role: "main"
    };
  });
  return { rows: rows, reserves: reserves, usedReserves: usedReserves };
}

export function tenByTenProgress(payload, playsDoc, swaps) {
  var counts = playCountsByGame(payload, playsDoc);
  var active = activeTenByTen(payload, swaps);
  var rows = active.rows.map(function (game) {
    var primary = canonicalGameId(game.bggId, counts.index) || asId(game.bggId);
    var n = counts.qty[primary] || 0;
    if (!n && Array.isArray(game.bggIds)) {
      game.bggIds.forEach(function (id) {
        var mapped = canonicalGameId(id, counts.index) || asId(id);
        if (mapped !== primary) n += counts.qty[mapped] || 0;
      });
    }
    var capped = Math.min(TEN_TARGET, n);
    return {
      bggId: game.bggId,
      name: game.name,
      plays: n,
      shown: capped,
      target: TEN_TARGET,
      swappedFrom: game.swappedFrom,
      swappedFromName: game.swappedFromName
    };
  });
  var total = rows.reduce(function (sum, row) { return sum + row.shown; }, 0);
  return {
    rows: rows,
    reserves: active.reserves,
    usedReserves: active.usedReserves,
    total: total,
    target: rows.length * TEN_TARGET
  };
}

export function collectionProgress(payload, playsDoc) {
  var counts = playCountsByGame(payload, playsDoc);
  var games = counts.index.games;
  var played = 0;
  var remaining = [];
  games.forEach(function (game) {
    var id = asId(game.bggId);
    if (counts.once[id]) {
      played += 1;
      return;
    }
    remaining.push(game);
  });
  return {
    played: played,
    total: games.length,
    remaining: remaining,
    counts: counts
  };
}

var WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function weekdayName(iso) {
  var date = isoDate(iso);
  if (!date) return "";
  var parts = date.split("-");
  var dt = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
  return WEEKDAYS[dt.getUTCDay()] || "";
}

export function normalizeSlot(slot, catalog) {
  var src = slot && typeof slot === "object" ? slot : {};
  var meta = catalog && src.slot && catalog[src.slot] && typeof catalog[src.slot] === "object"
    ? catalog[src.slot]
    : {};
  var length = src.length || src.window || meta.length || meta.window || "";
  if (!length && src.plannedMinutes) length = String(src.plannedMinutes) + " min";
  var day = src.day || meta.day || weekdayName(src.date) || "";
  var conflict = src.conflictNote || src.conflict || meta.conflictNote || meta.conflict || "";
  var dateNote = src.dateNote || meta.dateNote || "";
  return {
    id: src.slot || "",
    name: src.name || src.label || meta.name || meta.label || src.slot || "Session",
    day: day,
    date: src.date || "",
    start: src.start || src.date || "",
    end: src.endDate || src.end || "",
    endDate: src.endDate || src.end || "",
    days: Array.isArray(src.days) ? src.days : [],
    players: src.players || src.playerCount || meta.players || meta.playerCount || "",
    length: length,
    flexible: src.flexible === true || meta.flexible === true,
    conflictNote: conflict ? String(conflict) : "",
    dateNote: dateNote ? String(dateNote) : "",
    dateStatus: src.dateStatus || meta.dates || "",
    open: src.open || "",
    skipped: src.skipped === true,
    skipReason: src.skipReason || "",
    games: Array.isArray(src.games) ? src.games : []
  };
}

export function plannedSlotForGame(payload, game) {
  var weeks = payload && payload.plan && Array.isArray(payload.plan.weeks) ? payload.plan.weeks : [];
  var ids = {};
  var list = Array.isArray(game.bggIds) && game.bggIds.length ? game.bggIds : [game.bggId];
  list.forEach(function (id) { ids[asId(id)] = true; });
  ids[asId(game.bggId)] = true;
  for (var w = 0; w < weeks.length; w++) {
    var slots = Array.isArray(weeks[w].slots) ? weeks[w].slots : [];
    for (var s = 0; s < slots.length; s++) {
      var games = Array.isArray(slots[s].games) ? slots[s].games : [];
      for (var g = 0; g < games.length; g++) {
        if (ids[asId(games[g].bggId)]) {
          var view = normalizeSlot(slots[s], payload.plan && payload.plan.slots);
          return {
            slot: view.id,
            label: view.name,
            week: weeks[w].week,
            start: weeks[w].start
          };
        }
      }
    }
  }
  return { slot: "", label: "Not on the plan yet", week: 0, start: "" };
}

export function remainingBySlot(payload, playsDoc) {
  var progress = collectionProgress(payload, playsDoc);
  var groups = [];
  var byLabel = {};
  progress.remaining.forEach(function (game) {
    var plan = plannedSlotForGame(payload, game);
    var label = plan.label;
    if (!byLabel[label]) {
      byLabel[label] = { label: label, slot: plan.slot, games: [] };
      groups.push(byLabel[label]);
    }
    byLabel[label].games.push({
      bggId: game.bggId,
      name: game.name,
      arrived: gameArrived(game),
      arrival: arrivalNote(game),
      missed: gameArrived(game)
    });
  });
  return groups;
}

export function findWeek(payload, today) {
  var weeks = payload && payload.plan && Array.isArray(payload.plan.weeks) ? payload.plan.weeks : [];
  var date = isoDate(today);
  for (var i = 0; i < weeks.length; i++) {
    var start = isoDate(weeks[i].start);
    var end = isoDate(weeks[i].end);
    if (start && end && date >= start && date <= end) return weeks[i];
  }
  return weeks[0] || null;
}

export function upcomingWeeks(payload, today) {
  var weeks = payload && payload.plan && Array.isArray(payload.plan.weeks) ? payload.plan.weeks : [];
  var current = findWeek(payload, today);
  var start = current ? isoDate(current.end) : isoDate(today);
  return weeks.filter(function (week) {
    return isoDate(week.start) > start;
  });
}

export function playedThisWeek(payload, playsDoc, week, game) {
  if (!week) return false;
  var counts = playCountsByGame(payload, playsDoc);
  var ids = Array.isArray(game.bggIds) && game.bggIds.length ? game.bggIds : [game.bggId];
  var start = isoDate(week.start);
  var end = isoDate(week.end);
  for (var i = 0; i < ids.length; i++) {
    var primary = canonicalGameId(ids[i], counts.index) || asId(ids[i]);
    var dates = counts.dates[primary] || [];
    for (var d = 0; d < dates.length; d++) {
      if (dates[d] >= start && dates[d] <= end) return true;
    }
  }
  var primaryGame = canonicalGameId(game.bggId, counts.index) || asId(game.bggId);
  var own = counts.dates[primaryGame] || [];
  for (var j = 0; j < own.length; j++) {
    if (own[j] >= start && own[j] <= end) return true;
  }
  return false;
}

export function currentCheckpoint(payload, today) {
  var monthly = payload && payload.plan && payload.plan.checkpoints && Array.isArray(payload.plan.checkpoints.monthly)
    ? payload.plan.checkpoints.monthly
    : [];
  var date = isoDate(today) || PLAYS_START;
  var current = monthly[0] || null;
  for (var i = 0; i < monthly.length; i++) {
    var asOf = isoDate(monthly[i].asOf);
    if (asOf && date.slice(0, 7) === asOf.slice(0, 7)) return monthly[i];
    if (asOf && asOf < date) current = monthly[i];
  }
  return current;
}

export function expectedByDate(payload, today, field) {
  var monthly = payload && payload.plan && payload.plan.checkpoints && Array.isArray(payload.plan.checkpoints.monthly)
    ? payload.plan.checkpoints.monthly
    : [];
  var date = isoDate(today) || PLAYS_START;
  var year = Number(date.slice(0, 4));
  var month = Number(date.slice(5, 7));
  var day = Number(date.slice(8, 10));
  var prev = 0;
  var target = 0;
  var found = false;
  monthly.forEach(function (row, idx) {
    var asOf = isoDate(row.asOf);
    if (!asOf) return;
    if (asOf.slice(0, 7) === date.slice(0, 7)) {
      target = Number(row[field]) || 0;
      if (idx > 0) prev = Number(monthly[idx - 1][field]) || 0;
      found = true;
    }
  });
  if (!found) {
    var last = monthly[monthly.length - 1];
    return last ? Number(last[field]) || 0 : 0;
  }
  var dim = daysInMonth(year, month);
  var frac = dim > 1 ? (day - 1) / (dim - 1) : 1;
  if (day <= 1) frac = 0;
  if (day >= dim) frac = 1;
  return prev + (target - prev) * frac;
}

export function paceStatus(actual, expected) {
  var a = Number(actual) || 0;
  var e = Number(expected) || 0;
  if (a > e + 0.51) return "ahead";
  if (a + 0.51 < e) return "behind";
  return "on pace";
}

export function headerProgress(payload, playsDoc, swaps, today) {
  var collection = collectionProgress(payload, playsDoc);
  var ten = tenByTenProgress(payload, playsDoc, swaps);
  var playExpected = expectedByDate(payload, today, "plannedGamesPlayedAtLeastOnce");
  var tenExpected = expectedByDate(payload, today, "plannedTenByTenPlays");
  return {
    played: collection.played,
    total: collection.total,
    playStatus: paceStatus(collection.played, playExpected),
    playExpected: playExpected,
    tenTotal: ten.total,
    tenTarget: ten.target || 100,
    tenStatus: paceStatus(ten.total, tenExpected),
    tenExpected: tenExpected,
    checkpoint: currentCheckpoint(payload, today)
  };
}

export function heavyOrLong(game) {
  if (!game) return false;
  if (game.heavyOrLong === true) return true;
  var size = String(game.sizeLengthClass || "");
  if (size.indexOf("heavy") !== -1 || size.indexOf("long") !== -1) return true;
  if (game.weightClass === "heavy" || game.lengthClass === "long") return true;
  return false;
}

export function formatUpdated(iso) {
  var text = String(iso || "");
  if (!text) return "";
  var date = new Date(text);
  if (isNaN(date.getTime())) return text;
  return date.toLocaleString();
}

export function normalizePlan(plan) {
  var src = plan && typeof plan === "object" ? plan : {};
  var catalog = src.slots && typeof src.slots === "object" ? src.slots : {};
  var weeks = Array.isArray(src.weeks) ? src.weeks.map(function (week) {
    return {
      week: week.week,
      start: week.start,
      end: week.end,
      catchUpBuffer: week.catchUpBuffer === true,
      note: week.note || "",
      slots: (Array.isArray(week.slots) ? week.slots : []).map(function (slot) {
        var view = normalizeSlot(slot, catalog);
        return {
          slot: view.id,
          name: view.name,
          label: view.name,
          day: view.day,
          date: view.date,
          start: slot.start || "",
          end: view.endDate || slot.end || "",
          endDate: view.endDate || "",
          days: view.days,
          players: view.players,
          length: view.length,
          plannedMinutes: slot.plannedMinutes || null,
          flexible: view.flexible,
          conflictNote: view.conflictNote,
          dateNote: view.dateNote,
          dateStatus: view.dateStatus,
          open: view.open,
          skipped: view.skipped,
          skipReason: view.skipReason,
          games: view.games
        };
      })
    };
  }) : [];
  return {
    slots: catalog,
    weeks: weeks,
    checkpoints: src.checkpoints ? src.checkpoints : { monthly: [] }
  };
}

export function buildGoalsPayload(collection, tenByTen, plan, extras) {
  extras = extras || {};
  var games = Array.isArray(collection && collection.games) ? collection.games : [];
  var cleaned = games.map(function (game) {
    var arrivedOverride = extras.arrivedIds && extras.arrivedIds[asId(game.bggId)];
    var preordered = arrivedOverride ? false : game.preordered === true;
    var status = arrivedOverride ? "owned" : (game.status || (preordered ? "preordered" : "owned"));
    return {
      bggId: asId(game.bggId),
      name: String(game.name || ""),
      bggIds: Array.isArray(game.bggIds) ? game.bggIds.map(asId).filter(Boolean) : [asId(game.bggId)],
      status: status,
      preordered: preordered,
      expectedArrival: preordered ? (game.expectedArrival || null) : null,
      weightClass: game.weightClass || "",
      lengthClass: game.lengthClass || "",
      sizeLengthClass: game.sizeLengthClass || "",
      maxMinutes: game.maxMinutes || null,
      minPlayers: game.minPlayers || null,
      maxPlayers: game.maxPlayers || null,
      siteSlug: game.siteSlug || ""
    };
  });
  function packTen(list) {
    return (Array.isArray(list) ? list : []).map(function (game) {
      var id = asId(game.bggId);
      var match = cleaned.find(function (row) {
        return row.bggId === id || (row.bggIds || []).indexOf(id) !== -1;
      });
      return {
        bggId: id,
        name: String(game.name || (match && match.name) || ""),
        bggIds: match ? match.bggIds : [id],
        target: TEN_TARGET
      };
    });
  }
  var expansions = extras.expansions && typeof extras.expansions === "object" ? extras.expansions : {};
  cleaned.forEach(function (game) {
    var src = games.find(function (row) { return asId(row.bggId) === game.bggId; });
    var incoming = src && Array.isArray(src.incomingExpansions) ? src.incomingExpansions : [];
    incoming.forEach(function (exp) {
      var expId = asId(exp && exp.bggId);
      if (expId) expansions[String(expId)] = game.bggId;
    });
  });
  return {
    v: 1,
    kind: "goals-2027",
    collection: { games: cleaned },
    tenByTen: {
      main: packTen(tenByTen && tenByTen.main),
      reserves: packTen(tenByTen && tenByTen.reserves)
    },
    plan: normalizePlan(plan),
    expansions: expansions,
    aliases: { "270239": 438924 }
  };
}

export function expansionMapFromThings(things, games) {
  var map = {};
  if (!things || typeof things !== "object") return map;
  var owned = {};
  (Array.isArray(games) ? games : []).forEach(function (game) {
    var ids = Array.isArray(game.bggIds) && game.bggIds.length ? game.bggIds : [game.bggId];
    ids.forEach(function (id) { owned[asId(id)] = asId(game.bggId); });
    owned[asId(game.bggId)] = asId(game.bggId);
  });
  Object.keys(owned).forEach(function (id) {
    var thing = things[id] || things[String(id)];
    var expansions = thing && Array.isArray(thing.expansions) ? thing.expansions : [];
    expansions.forEach(function (row) {
      var expId = asId(Array.isArray(row) ? row[0] : row && row.bggId);
      if (expId && !owned[expId]) map[String(expId)] = owned[id];
    });
  });
  return map;
}
