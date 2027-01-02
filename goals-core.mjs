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
      name: String(row.name || ""),
      source: row.source === "device" ? "device" : "sync"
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

var tenByTenMemo = { payload: null, playsKey: "", today: "", value: null, builds: 0 };

export function resetTenByTenCache() {
  tenByTenMemo = { payload: null, playsKey: "", today: "", value: null, builds: 0 };
}

export function tenByTenCacheBuildCount() {
  return tenByTenMemo.builds;
}

function playsCacheKey(playsDoc) {
  var rows = playsDoc && Array.isArray(playsDoc.plays) ? playsDoc.plays : [];
  return JSON.stringify(rows);
}

function rankingPayload(payload, original) {
  return original && original.tenByTen ? original : payload;
}

function cloneTenEntry(game) {
  var packed = {
    bggId: asId(game && game.bggId),
    name: game && game.name,
    bggIds: Array.isArray(game && game.bggIds) && game.bggIds.length ? game.bggIds.map(asId) : [asId(game && game.bggId)],
    target: game && game.target
  };
  if (game && Array.isArray(game.tenByTenBggIds)) packed.tenByTenBggIds = game.tenByTenBggIds.map(asId);
  return packed;
}

function tenByTenCountedPlays(game, counts) {
  var primary = canonicalGameId(game.bggId, counts.index) || asId(game.bggId);
  var n = counts.qty[primary] || 0;
  if (Array.isArray(game.tenByTenBggIds)) {
    n = 0;
    counts.plays.forEach(function (play) {
      if (canonicalGameId(play.bggId, counts.index) === primary &&
          tenByTenAccepts(game, play.bggId, counts.index)) n += play.quantity;
    });
  } else if (!n && Array.isArray(game.bggIds)) {
    game.bggIds.forEach(function (id) {
      var mapped = canonicalGameId(id, counts.index) || asId(id);
      if (mapped !== primary) n += counts.qty[mapped] || 0;
    });
  }
  return n;
}

function plannedTenByTenPlays(payload, game, index) {
  var primary = canonicalGameId(game.bggId, index) || asId(game.bggId);
  var n = 0;
  var weeks = payload && payload.plan && Array.isArray(payload.plan.weeks) ? payload.plan.weeks : [];
  weeks.forEach(function (week) {
    (week.slots || []).forEach(function (slot) {
      var slotIds = {};
      function take(planned) {
        var id = asId(planned && planned.bggId);
        if (!id) return;
        var plannedPrimary = canonicalGameId(planned.bggId, index) || id;
        if (plannedPrimary !== primary) return;
        if (!tenByTenAccepts(game, planned.bggId, index)) return;
        n += 1;
      }
      (slot.games || []).forEach(function (planned) {
        slotIds[asId(planned && planned.bggId)] = true;
        take(planned);
      });
      (slot.days || []).forEach(function (day) {
        (day.games || []).forEach(function (planned) {
          if (slotIds[asId(planned && planned.bggId)]) return;
          take(planned);
        });
      });
    });
  });
  return n;
}

function copyTenSplit(split) {
  return {
    main: (split.main || []).map(cloneTenEntry),
    reserves: (split.reserves || []).map(cloneTenEntry)
  };
}

export function rankedTenByTen(payload, playsDoc, today, original) {
  var source = rankingPayload(payload, original);
  var date = isoDate(today) || "";
  var playsKey = playsCacheKey(playsDoc);
  if (
    tenByTenMemo.value &&
    tenByTenMemo.payload === source &&
    tenByTenMemo.playsKey === playsKey &&
    tenByTenMemo.today === date
  ) {
    return copyTenSplit(tenByTenMemo.value);
  }
  var ten = source && source.tenByTen ? source.tenByTen : {};
  var storedMain = Array.isArray(ten.main) ? ten.main : [];
  var storedReserves = Array.isArray(ten.reserves) ? ten.reserves : [];
  var pool = storedMain.concat(storedReserves);
  var counts = playCountsByGame(source, playsDoc || { plays: [] });
  var ranked = pool.map(function (game, order) {
    return {
      game: game,
      order: order,
      plays: tenByTenCountedPlays(game, counts),
      planned: plannedTenByTenPlays(source, game, counts.index)
    };
  }).sort(function (a, b) {
    if (a.plays !== b.plays) return b.plays - a.plays;
    if (a.planned !== b.planned) return b.planned - a.planned;
    return a.order - b.order;
  });
  var value = {
    main: ranked.slice(0, 10).map(function (row) { return cloneTenEntry(row.game); }),
    reserves: ranked.slice(10).map(function (row) { return cloneTenEntry(row.game); })
  };
  tenByTenMemo = {
    payload: source,
    playsKey: playsKey,
    today: date,
    value: value,
    builds: tenByTenMemo.builds + 1
  };
  return copyTenSplit(value);
}

export function activeTenByTen(payload, swaps, playsDoc, today, original) {
  var split = rankedTenByTen(payload, playsDoc, today, original);
  var main = split.main;
  var reserves = split.reserves;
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
  rows.forEach(function (row) {
    var sourceList = row.swappedFrom ? reserves : main;
    var source = sourceList.find(function (item) { return asId(item.bggId) === row.bggId; });
    if (source && Array.isArray(source.tenByTenBggIds)) {
      row.tenByTenBggIds = source.tenByTenBggIds.map(asId);
    }
  });
  return { rows: rows, reserves: reserves, usedReserves: usedReserves };
}

export function memberGameId(bggId, index) {
  // Resolve the actual member (including its expansions) without combining the play-once group.
  var id = asId(bggId);
  if (!id || !index) return 0;
  if (id === MOONRAKERS_FROM) id = MOONRAKERS_TO;
  var alias = index.aliases[String(id)] != null ? index.aliases[String(id)] : index.aliases[id];
  if (alias) id = asId(alias) || id;
  var expansion = index.expansions[String(id)] != null ? index.expansions[String(id)] : index.expansions[id];
  if (expansion) id = asId(expansion) || id;
  if (id === MOONRAKERS_FROM) id = MOONRAKERS_TO;
  return id;
}

export function tenByTenAccepts(game, bggId, index) {
  return !game || !Array.isArray(game.tenByTenBggIds) ||
    game.tenByTenBggIds.map(asId).indexOf(memberGameId(bggId, index)) !== -1;
}

export function restrictedTenByTen(payload, bggId, swaps, playsDoc, today, original) {
  var index = buildIdIndex(payload);
  var primary = canonicalGameId(bggId, index) || asId(bggId);
  return activeTenByTen(payload, swaps, playsDoc, today, original).rows.find(function (row) {
    return Array.isArray(row.tenByTenBggIds) &&
      (canonicalGameId(row.bggId, index) || asId(row.bggId)) === primary;
  }) || null;
}

export function tenByTenProgress(payload, playsDoc, swaps, today, original) {
  var source = rankingPayload(payload, original);
  var counts = playCountsByGame(source, playsDoc);
  var active = activeTenByTen(source, swaps, playsDoc, today, source);
  var rows = active.rows.map(function (game) {
    var n = tenByTenCountedPlays(game, counts);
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

export function fourWeekPlan(payload, playsDoc, today, offPlanPlays, originalPayload) {
  var weeks = payload && payload.plan && Array.isArray(payload.plan.weeks) ? payload.plan.weeks : [];
  var current = findWeek(payload, today);
  var startIdx = 0;
  if (current) {
    startIdx = weeks.findIndex(function (week) { return week === current || (week.week === current.week && week.start === current.start); });
    if (startIdx < 0) startIdx = 0;
  }
  return weeks.slice(startIdx, startIdx + 4).map(function (week, idx) {
    return {
      week: week.week,
      start: week.start,
      end: week.end,
      catchUpBuffer: week.catchUpBuffer === true,
      note: week.note || "",
      current: idx === 0,
      tiles: weekTiles(payload, playsDoc, week, today, offPlanPlays, { splitDays: true, original: originalPayload || payload })
    };
  });
}

function addDays(iso, days) {
  var parts = String(iso || "").split("-");
  var dt = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]) + days));
  return dt.toISOString().slice(0, 10);
}

export function mondayOf(iso) {
  var date = isoDate(iso);
  if (!date) return "";
  var parts = date.split("-");
  var dt = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
  var day = dt.getUTCDay();
  var diff = day === 0 ? -6 : 1 - day;
  dt.setUTCDate(dt.getUTCDate() + diff);
  return dt.toISOString().slice(0, 10);
}

export function trackStatus(actual, expected) {
  var a = Number(actual) || 0;
  var e = Number(expected) || 0;
  if (a + 0.001 >= e) return "On track";
  if (e - a <= 1) return "Slightly behind";
  return "Behind";
}

function plannedSessions(planPayload, playsDoc, original) {
  var weeks = planPayload && planPayload.plan && Array.isArray(planPayload.plan.weeks) ? planPayload.plan.weeks : [];
  var sessions = [];
  weeks.forEach(function (week) {
    weekTiles(planPayload, playsDoc, week, week.end, [], { splitDays: true, original: original || planPayload }).forEach(function (tile) {
      if (tile.offPlan || tile.skipped) return;
      var date = isoDate(tile.date);
      if (!date) return;
      (tile.games || []).forEach(function (game) {
        sessions.push({ date: date, game: game, tile: tile });
      });
    });
  });
  return sessions;
}

function sessionsIn(sessions, start, end) {
  return sessions.filter(function (row) { return row.date >= start && row.date <= end; });
}

function playsInRange(playsDoc, start, end) {
  return qualifyingPlays(playsDoc).filter(function (play) {
    return play.date >= start && play.date <= end;
  });
}

function firstPlayDates(payload, playsDoc) {
  var counts = playCountsByGame(payload, playsDoc);
  var first = {};
  Object.keys(counts.dates).forEach(function (id) {
    var dates = (counts.dates[id] || []).slice().sort();
    if (dates.length) first[id] = dates[0];
  });
  return { counts: counts, first: first };
}

function assignSessions(sessions, plays, index, payload, swaps, playsDoc, today, original) {
  var rows = [];
  sessions.forEach(function (row) {
    var id = canonicalGameId(row.game.bggId, index) || asId(row.game.bggId);
    if (!id) return;
    rows.push({
      date: row.date,
      game: row.game,
      tile: row.tile,
      id: id,
      satisfied: false
    });
  });
  var units = [];
  plays.forEach(function (play) {
    var id = canonicalGameId(play.bggId, index) || asId(play.bggId);
    if (!id) return;
    var qty = play.quantity || 1;
    for (var i = 0; i < qty; i++) units.push({ id: id, date: play.date, rawId: play.bggId });
  });
  units.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  var restricted = payload ? activeTenByTen(payload, swaps, playsDoc, today, original).rows.filter(function (row) {
    return Array.isArray(row.tenByTenBggIds);
  }) : [];
  units.forEach(function (play) {
    var open = rows.filter(function (row) {
      if (row.id !== play.id || row.satisfied) return false;
      if (row.game.tenByTen === true || String(row.game.purpose || "").indexOf("10x10") === 0) {
        var tenRow = restricted.find(function (item) {
          return (canonicalGameId(item.bggId, index) || asId(item.bggId)) === row.id;
        });
        if (tenRow && !tenByTenAccepts(tenRow, play.rawId, index)) return false;
      }
      return true;
    });
    var same = open.filter(function (row) { return row.date === play.date; });
    var earlier = open.filter(function (row) { return row.date < play.date; }).sort(function (a, b) {
      return a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
    });
    var later = open.filter(function (row) { return row.date > play.date; }).sort(function (a, b) {
      return a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
    });
    var pick = same[0] || earlier[0] || later[0];
    if (pick) pick.satisfied = true;
  });
  return rows;
}

function remainingFromAssignment(assigned, start, end, today) {
  return assigned.filter(function (row) {
    return !row.satisfied && row.date >= today && row.date >= start && row.date <= end;
  }).sort(function (a, b) {
    return a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
  });
}

function periodCard(live, playsDoc, swaps, today, start, end, original, label, baselineSessions, liveSessions, assigned) {
  var past = end < today;
  var base = sessionsIn(baselineSessions, start, end);
  var liveRows = sessionsIn(liveSessions, start, end);
  var plannedRows = past ? base : base.filter(function (row) { return row.date <= today; }).concat(liveRows.filter(function (row) { return row.date > today; }));
  var planned = plannedRows.length;
  var expected = base.filter(function (row) { return row.date <= today; }).length;
  var plays = playsInRange(playsDoc, start, end);
  var actual = plays.reduce(function (sum, play) { return sum + play.quantity; }, 0);
  var info = firstPlayDates(live, playsDoc);
  var tenIds = tenIdSet(original || live, swaps, playsDoc, today, original);
  var plannedNewIds = {};
  var plannedTen = 0;
  plannedRows.forEach(function (row) {
    var id = canonicalGameId(row.game.bggId, info.counts.index) || asId(row.game.bggId);
    if (!id) return;
    var first = info.first[id];
    if (!first || first >= start) plannedNewIds[id] = true;
    if (tenIds[id]) plannedTen += 1;
  });
  var playedNew = 0;
  Object.keys(info.first).forEach(function (id) {
    if (info.first[id] >= start && info.first[id] <= end) playedNew += 1;
  });
  var actualTen = 0;
  var activeTen = activeTenByTen(original || live, swaps, playsDoc, today, original).rows;
  plays.forEach(function (play) {
    var id = canonicalGameId(play.bggId, info.counts.index) || asId(play.bggId);
    var tenRow = activeTen.find(function (row) {
      return (canonicalGameId(row.bggId, info.counts.index) || asId(row.bggId)) === id;
    });
    if (tenIds[id] && tenByTenAccepts(tenRow, play.bggId, info.counts.index)) actualTen += play.quantity;
  });
  var remaining = remainingFromAssignment(assigned, start, end, today).map(function (row) {
    return {
      bggId: row.id,
      name: (catalogGameById(live, row.id) || row.game).name || row.game.name,
      date: row.date,
      tile: row.tile
    };
  });
  var status = trackStatus(actual, expected);
  return {
    label: label,
    start: start,
    end: end,
    planned: planned,
    actual: actual,
    expected: expected,
    status: status,
    plannedNew: Object.keys(plannedNewIds).length,
    playedNew: playedNew,
    plannedTen: plannedTen,
    actualTen: actualTen,
    remaining: remaining,
    percent: planned > 0 ? Math.round((actual / planned) * 100) : (actual > 0 ? 100 : 0),
    expectedPercent: planned > 0 ? Math.max(0, Math.min(100, (expected / planned) * 100)) : 0
  };
}

var paceCache = { key: "", value: null, builds: 0 };

export function paceBuildCount() {
  return paceCache.builds;
}

export function resetPaceCache() {
  paceCache = { key: "", value: null, builds: 0 };
}

function paceCacheKey(live, playsDoc, swaps, today, original) {
  return JSON.stringify({
    today: today,
    swaps: swaps || {},
    plays: playsDoc && playsDoc.plays ? playsDoc.plays : [],
    live: live && live.plan ? live.plan.weeks : [],
    original: original && original.plan ? original.plan.weeks : []
  });
}

export function paceTracker(live, playsDoc, swaps, today, original) {
  var key = paceCacheKey(live, playsDoc, swaps, today, original);
  if (paceCache.key === key && paceCache.value) return paceCache.value;
  var date = isoDate(today) || PLAYS_START;
  var baseline = original || live;
  var baselineSessions = plannedSessions(baseline, playsDoc, baseline);
  var liveSessions = plannedSessions(live, playsDoc, baseline);
  var assigned = assignSessions(liveSessions, qualifyingPlays(playsDoc), buildIdIndex(live), live, swaps, playsDoc, date, baseline);
  var weekStart = mondayOf(date);
  var weekEnd = addDays(weekStart, 6);
  var monthStart = date.slice(0, 7) + "-01";
  var monthEnd = date.slice(0, 7) + "-" + String(daysInMonth(Number(date.slice(0, 4)), Number(date.slice(5, 7)))).padStart(2, "0");
  var year = date.slice(0, 4);
  var months = [];
  for (var m = 1; m <= 12; m++) {
    var monthKeyName = year + "-" + String(m).padStart(2, "0");
    var start = monthKeyName + "-01";
    var end = monthKeyName + "-" + String(daysInMonth(Number(year), m)).padStart(2, "0");
    months.push(periodCard(live, playsDoc, swaps, date, start, end, baseline, monthKeyName, baselineSessions, liveSessions, assigned));
  }
  var weeks = [];
  for (var i = 7; i >= 0; i--) {
    var startW = addDays(weekStart, -7 * i);
    weeks.push(periodCard(live, playsDoc, swaps, date, startW, addDays(startW, 6), baseline, startW, baselineSessions, liveSessions, assigned));
  }
  var value = {
    week: periodCard(live, playsDoc, swaps, date, weekStart, weekEnd, baseline, "This week", baselineSessions, liveSessions, assigned),
    month: periodCard(live, playsDoc, swaps, date, monthStart, monthEnd, baseline, "This month", baselineSessions, liveSessions, assigned),
    months: months,
    weeks: weeks
  };
  paceCache = { key: key, value: value, builds: paceCache.builds + 1 };
  return value;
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

export function headerProgress(payload, playsDoc, swaps, today, original) {
  var collection = collectionProgress(payload, playsDoc);
  var ten = tenByTenProgress(payload, playsDoc, swaps, today, original);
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
      var packed = {
        bggId: id,
        name: String(game.name || (match && match.name) || ""),
        bggIds: match ? match.bggIds : [id],
        target: TEN_TARGET
      };
      if (Array.isArray(game.tenByTenBggIds)) packed.tenByTenBggIds = game.tenByTenBggIds.map(asId);
      return packed;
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
    // Keep the member that owns the expansion; canonicalGameId still maps it to the group.
    ids.forEach(function (id) { owned[asId(id)] = asId(id); });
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

function playMatchKey(play, index, payload, playsDoc, today) {
  var id = index ? (canonicalGameId(play && play.bggId, index) || asId(play && play.bggId)) : asId(play && play.bggId);
  var date = isoDate(play && play.date);
  if (!id || !date) return "";
  if (payload) {
    var restricted = activeTenByTen(payload, {}, playsDoc, today, payload).rows.find(function (row) {
      return Array.isArray(row.tenByTenBggIds) &&
        (canonicalGameId(row.bggId, index) || asId(row.bggId)) === id;
    });
    if (restricted) return id + "|" + date + "|" + (tenByTenAccepts(restricted, play.bggId, index) ? "10" : "once");
  }
  return id + "|" + date;
}

function playQuantity(play) {
  var qty = Number(play && play.quantity);
  if (!Number.isFinite(qty) || qty < 1) qty = 1;
  return Math.floor(qty);
}

export function mergePlayDocs(synced, localPlays, payload, today) {
  var base = synced && typeof synced === "object" ? synced : { plays: [], updated: "" };
  var rows = Array.isArray(base.plays) ? base.plays.slice() : [];
  var index = payload ? buildIdIndex(payload) : null;
  var pool = {};
  var provisional = {
    plays: rows.concat((Array.isArray(localPlays) ? localPlays : []).map(function (row) {
      if (!row || typeof row !== "object") return row;
      return Object.assign({}, row, { codyPlayed: true, source: "device" });
    }))
  };
  qualifyingPlays({ plays: rows }).forEach(function (play) {
    if (play.source === "device") return;
    var key = playMatchKey(play, index, payload, provisional, today);
    if (!key) return;
    pool[key] = (pool[key] || 0) + play.quantity;
  });
  (Array.isArray(localPlays) ? localPlays : []).forEach(function (row) {
    if (!row || typeof row !== "object") return;
    var local = {
      id: String(row.id || ""),
      date: row.date,
      quantity: playQuantity(row),
      incomplete: row.incomplete === true,
      bggId: row.bggId,
      name: row.name,
      codyPlayed: true,
      source: "device"
    };
    var key = playMatchKey(local, index, payload, provisional, today);
    var available = key ? (pool[key] || 0) : 0;
    if (available > 0) {
      var used = Math.min(available, local.quantity);
      pool[key] = available - used;
      local.quantity -= used;
    }
    if (local.quantity > 0) rows.push(local);
  });
  return { plays: rows, updated: base.updated || "" };
}

export function localPlaysForGame(payload, localPlays, game) {
  var index = payload ? buildIdIndex(payload) : null;
  var want = index ? (canonicalGameId(game && game.bggId, index) || asId(game && game.bggId)) : asId(game && game.bggId);
  return (Array.isArray(localPlays) ? localPlays : []).filter(function (row) {
    if (!row) return false;
    var got = index ? (canonicalGameId(row.bggId, index) || asId(row.bggId)) : asId(row.bggId);
    return want && got === want;
  });
}

export function gameInitials(name) {
  var parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
}

export function tileHue(id) {
  var n = asId(id) || 1;
  return (n * 47) % 360;
}

export function localCoverPath(game) {
  var slug = String(game && game.siteSlug || "").trim().toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return "";
  var ext = LOCAL_COVERS[slug];
  if (!ext) return "";
  return "./covers/" + slug + "." + ext;
}

export function catalogGameById(payload, bggId) {
  var index = buildIdIndex(payload);
  var primary = canonicalGameId(bggId, index) || asId(bggId);
  return index.gameByPrimary[primary] || null;
}

export function weightLengthBadge(game) {
  if (!game) return "";
  var bits = [];
  if (game.weightClass) bits.push(String(game.weightClass));
  if (game.lengthClass) bits.push(String(game.lengthClass));
  if (!bits.length && game.sizeLengthClass) bits.push(String(game.sizeLengthClass).replace(/-/g, " · "));
  var minutes = Number(game.minutes) || Number(game.maxMinutes) || 0;
  if (minutes) bits.push(minutes + " min");
  return bits.join(" · ");
}

export function ringProgress(payload, playsDoc, swaps, today, original) {
  var header = headerProgress(payload, playsDoc, swaps, today, original);
  var total = Number(header.total) || 0;
  var played = Number(header.played) || 0;
  var expected = Number(header.playExpected) || 0;
  var percent = total > 0 ? Math.round((played / total) * 100) : 0;
  var expectedPercent = total > 0 ? Math.max(0, Math.min(100, (expected / total) * 100)) : 0;
  var tenTarget = Number(header.tenTarget) || 0;
  var tenTotal = Number(header.tenTotal) || 0;
  return {
    played: played,
    total: total,
    percent: percent,
    expected: expected,
    expectedPercent: expectedPercent,
    status: header.playStatus,
    tenTotal: tenTotal,
    tenTarget: tenTarget,
    tenPercent: tenTarget > 0 ? Math.round((tenTotal / tenTarget) * 100) : 0,
    tenExpected: Number(header.tenExpected) || 0,
    tenStatus: header.tenStatus,
    checkpoint: header.checkpoint
  };
}

export function tenByTenBoard(payload, playsDoc, swaps, today, original) {
  var ten = tenByTenProgress(payload, playsDoc, swaps, today, original);
  var rows = ten.rows.map(function (row) {
    var pips = [];
    for (var i = 0; i < TEN_TARGET; i++) {
      pips.push({ index: i, filled: i < row.shown });
    }
    return {
      bggId: row.bggId,
      name: row.name,
      plays: row.plays,
      shown: row.shown,
      target: row.target,
      swappedFrom: row.swappedFrom,
      swappedFromName: row.swappedFromName,
      pips: pips
    };
  });
  return {
    rows: rows,
    reserves: ten.reserves,
    usedReserves: ten.usedReserves,
    total: ten.total,
    target: ten.target
  };
}

function gameIds(game) {
  var ids = Array.isArray(game && game.bggIds) && game.bggIds.length ? game.bggIds.slice() : [];
  if (game && game.bggId) ids.push(game.bggId);
  return ids.map(asId).filter(Boolean);
}

function playsForGame(payload, playsDoc, game) {
  var counts = playCountsByGame(payload, playsDoc);
  var seen = {};
  var dates = [];
  var qty = 0;
  gameIds(game).forEach(function (id) {
    var primary = canonicalGameId(id, counts.index) || id;
    if (seen[primary]) return;
    seen[primary] = true;
    qty += counts.qty[primary] || 0;
    (counts.dates[primary] || []).forEach(function (date) { dates.push(date); });
  });
  dates.sort();
  return { qty: qty, dates: dates, once: qty > 0 };
}

export function nextPlannedDate(payload, game, today, original) {
  var weeks = payload && payload.plan && Array.isArray(payload.plan.weeks) ? payload.plan.weeks : [];
  var date = isoDate(today);
  var index = buildIdIndex(payload);
  var want = canonicalGameId(game && game.bggId, index) || asId(game && game.bggId);
  for (var w = 0; w < weeks.length; w++) {
    var tiles = weekTiles(payload, { plays: [] }, weeks[w], date, [], { splitDays: true, original: original || payload });
    for (var t = 0; t < tiles.length; t++) {
      var tileDate = isoDate(tiles[t].date);
      if (date && tileDate && tileDate < date) continue;
      var games = tiles[t].games || [];
      for (var g = 0; g < games.length; g++) {
        var got = canonicalGameId(games[g].bggId, index) || asId(games[g].bggId);
        if (got === want) return tileDate;
      }
    }
  }
  return "";
}

function gameMatchId(game) {
  return asId(game && game.bggId);
}

function findOriginalSlot(originalPayload, week, slot, idx) {
  var weeks = originalPayload && originalPayload.plan && Array.isArray(originalPayload.plan.weeks)
    ? originalPayload.plan.weeks
    : [];
  var match = weeks.find(function (row) {
    return row && week && row.week === week.week && row.start === week.start;
  });
  if (!match || !Array.isArray(match.slots)) return null;
  return match.slots[idx] || match.slots.find(function (row) {
    return row && slot && row.slot === slot.slot && (row.date || "") === (slot.date || "");
  }) || null;
}

function reconcileTripSlot(slot, originalSlot) {
  var live = Array.isArray(slot && slot.games) ? slot.games.slice() : [];
  var liveIds = {};
  live.forEach(function (game) { liveIds[gameMatchId(game)] = true; });
  var originalGames = originalSlot && Array.isArray(originalSlot.games) ? originalSlot.games : live;
  var originalIds = {};
  originalGames.forEach(function (game) { originalIds[gameMatchId(game)] = true; });
  var days = Array.isArray(slot && slot.days) && slot.days.length
    ? slot.days
    : (originalSlot && Array.isArray(originalSlot.days) ? originalSlot.days : []);
  var assigned = {};
  var dayRows = days.map(function (day) {
    var games = (Array.isArray(day.games) ? day.games : []).filter(function (game) {
      var id = gameMatchId(game);
      if (!id) return false;
      if (liveIds[id]) return true;
      return !originalIds[id];
    }).map(function (game) {
      var id = gameMatchId(game);
      var liveGame = live.find(function (row) { return gameMatchId(row) === id; });
      return liveGame || game;
    });
    games.forEach(function (game) { assigned[gameMatchId(game)] = true; });
    return { day: day, games: games };
  });
  var anytime = live.filter(function (game) { return !assigned[gameMatchId(game)]; });
  return { days: dayRows, anytime: anytime, live: live };
}

function slotGames(slot, originalSlot) {
  var days = Array.isArray(slot && slot.days) ? slot.days : [];
  if (!days.length && !(originalSlot && Array.isArray(originalSlot.days) && originalSlot.days.length)) {
    return Array.isArray(slot && slot.games) ? slot.games.slice() : [];
  }
  var trip = reconcileTripSlot(slot, originalSlot);
  var games = [];
  trip.days.forEach(function (row) {
    row.games.forEach(function (game) {
      if (!games.some(function (item) { return gameMatchId(item) === gameMatchId(game); })) games.push(game);
    });
  });
  trip.anytime.forEach(function (game) {
    if (!games.some(function (item) { return gameMatchId(item) === gameMatchId(game); })) games.push(game);
  });
  return games;
}

function tileFromSlot(payload, playsDoc, week, view, games, idx, extra) {
  extra = extra || {};
  var playedFlags = games.map(function (game) {
    var restricted = (game.tenByTen === true || String(game.purpose || "").indexOf("10x10") === 0)
      ? restrictedTenByTen(payload, game.bggId, {}, playsDoc, extra.today, extra.original) : null;
    if (!restricted || !week) return playedThisWeek(payload, playsDoc, week, game);
    var index = buildIdIndex(payload);
    return qualifyingPlays(playsDoc).some(function (play) {
      return play.date >= week.start && play.date <= week.end &&
        canonicalGameId(play.bggId, index) === (canonicalGameId(game.bggId, index) || asId(game.bggId)) &&
        tenByTenAccepts(restricted, play.bggId, index);
    });
  });
  var state = "planned";
  if (view.skipped) state = "skipped";
  else if (!games.length) state = "free";
  else if (playedFlags.length && playedFlags.every(Boolean)) state = "done";
  var first = games[0] || null;
  var catalogGame = first ? catalogGameById(payload, first.bggId) : null;
  var badgeSource = catalogGame || first;
  return {
    key: extra.key || [week.week, view.id, extra.date || view.date || "", idx].join("|"),
    kind: extra.kind || "slot",
    slotId: view.id,
    name: extra.name || view.name,
    day: extra.day || view.day,
    date: extra.date || view.date,
    endDate: extra.endDate || view.endDate,
    length: view.length,
    players: view.players,
    flexible: view.flexible,
    conflictNote: view.conflictNote,
    dateNote: view.dateNote,
    skipped: view.skipped,
    skipReason: view.skipReason,
    open: view.open,
    games: games,
    state: state,
    badge: weightLengthBadge(badgeSource) || view.length || "",
    movedFrom: games.map(function (game) { return game.movedFrom || ""; }).filter(Boolean)[0] || "",
    offPlan: false,
    hold: view.skipped === true
  };
}

export function weekTiles(payload, playsDoc, week, today, offPlanPlays, options) {
  var tiles = [];
  if (!week) return tiles;
  options = options || {};
  var catalog = payload && payload.plan ? payload.plan.slots : {};
  (week.slots || []).forEach(function (slot, idx) {
    var view = normalizeSlot(slot, catalog);
    var originalSlot = findOriginalSlot(options.original, week, slot, idx);
    var days = Array.isArray(view.days) ? view.days : [];
    if (options.splitDays && days.length) {
      var trip = reconcileTripSlot(slot, originalSlot);
      trip.days.forEach(function (row, dayIdx) {
        var day = row.day || {};
        var dayDate = isoDate(day.date) || view.date;
        tiles.push(tileFromSlot(payload, playsDoc, week, view, row.games, idx + "-" + dayIdx, {
          key: [week.week, view.id, dayDate || "", idx, dayIdx].join("|"),
          kind: "trip-day",
          name: view.name + (day.day ? " · day " + day.day : ""),
          day: weekdayName(dayDate) || view.day,
          date: dayDate,
          endDate: dayDate,
          today: today,
          original: options.original || payload
        }));
      });
      if (trip.anytime.length) {
        tiles.push(tileFromSlot(payload, playsDoc, week, view, trip.anytime, idx + "-any", {
          key: [week.week, view.id, "anytime", idx].join("|"),
          kind: "trip-any",
          name: "Anytime on the trip",
          today: today,
          original: options.original || payload,
          day: view.day,
          date: view.date,
          endDate: view.date
        }));
      }
      return;
    }
    tiles.push(tileFromSlot(payload, playsDoc, week, view, slotGames(slot, originalSlot), idx, {
      today: today,
      original: options.original || payload
    }));
  });
  var start = isoDate(week.start);
  var end = isoDate(week.end);
  (Array.isArray(offPlanPlays) ? offPlanPlays : []).forEach(function (play, idx) {
    if (!play || !isoDate(play.date) || play.date < start || play.date > end) return;
    var catalogGame = catalogGameById(payload, play.bggId);
    tiles.push({
      key: "off|" + (play.id || idx),
      kind: "off-plan",
      slotId: "",
      name: (catalogGame && catalogGame.name) || play.name || "Off-plan play",
      day: weekdayName(play.date),
      date: play.date,
      endDate: "",
      length: "",
      players: "",
      flexible: false,
      conflictNote: "",
      dateNote: "",
      skipped: false,
      skipReason: "",
      open: "",
      games: [{ bggId: play.bggId, name: (catalogGame && catalogGame.name) || play.name }],
      state: "done",
      badge: weightLengthBadge(catalogGame),
      movedFrom: "",
      offPlan: true
    });
  });
  void today;
  return tiles;
}

export function tileDetail(payload, playsDoc, tile, today, original) {
  var games = tile && Array.isArray(tile.games) ? tile.games : [];
  var rows = games.map(function (game) {
    var catalog = catalogGameById(payload, game.bggId) || game;
    var history = playsForGame(payload, playsDoc, catalog);
    var why = [];
    if (game.purpose) why.push(String(game.purpose));
    if (tile && tile.name) why.push("Slotted for " + tile.name);
    if (tile && tile.day) why.push(tile.day);
    if (tile && tile.length) why.push(tile.length);
    if (tile && tile.flexible) why.push("Flexible slot");
    if (game.movedFrom) why.push("Moved from " + game.movedFrom);
    if (tile && tile.offPlan) why.push("Played off-plan");
    if (game.tenByTen) why.push("Counts toward 10x10");
    return {
      bggId: catalog.bggId || game.bggId,
      name: catalog.name || game.name,
      plays: history.qty,
      dates: history.dates,
      why: why.join(" · "),
      nextDate: nextPlannedDate(payload, catalog, today, original),
      badge: weightLengthBadge(catalog) || weightLengthBadge(game),
      siteSlug: catalog.siteSlug || "",
      tenByTen: game.tenByTen === true
    };
  });
  return {
    title: tile && tile.name ? tile.name : "Session",
    state: tile && tile.state ? tile.state : "planned",
    date: tile && tile.date ? tile.date : "",
    day: tile && tile.day ? tile.day : "",
    length: tile && tile.length ? tile.length : "",
    players: tile && tile.players ? tile.players : "",
    conflictNote: tile && tile.conflictNote ? tile.conflictNote : "",
    dateNote: tile && tile.dateNote ? tile.dateNote : "",
    skipReason: tile && tile.skipReason ? tile.skipReason : "",
    open: tile && tile.open ? tile.open : "",
    games: rows
  };
}

export function slotShortName(label) {
  var text = String(label || "").trim();
  if (!text) return "";
  var lower = text.toLowerCase();
  var cut = text.length;
  [" with ", " for ", " ("].forEach(function (token) {
    var idx = lower.indexOf(token);
    if (idx >= 0 && idx < cut) cut = idx;
  });
  return text.slice(0, cut).trim() || text;
}

export function slotCompanion(label) {
  var text = String(label || "").trim();
  if (!text) return "";
  var lower = text.toLowerCase();
  var withIdx = lower.indexOf(" with ");
  var forIdx = lower.indexOf(" for ");
  var raw = "";
  var fromFor = false;
  if (withIdx >= 0 && (forIdx < 0 || withIdx <= forIdx)) raw = text.slice(withIdx + 6);
  else if (forIdx >= 0) {
    raw = text.slice(forIdx + 5);
    fromFor = true;
  } else return "";
  raw = raw.replace(/\s*\([^)]*\)\s*$/g, "").trim();
  if (fromFor) raw = String(raw.split(",")[0] || "").trim();
  raw = raw.replace(/^the\s+/i, "").trim();
  return raw;
}

function weekdayRank(iso) {
  var order = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  var idx = order.indexOf(weekdayName(iso));
  return idx < 0 ? 7 : idx;
}

function catalogLabel(payload, slotId, fallback) {
  var catalog = payload && payload.plan && payload.plan.slots ? payload.plan.slots : {};
  var meta = slotId && catalog[slotId] && typeof catalog[slotId] === "object" ? catalog[slotId] : {};
  return meta.label || meta.name || fallback || "";
}

function originalWeekMatch(original, week) {
  var weeks = original && original.plan && Array.isArray(original.plan.weeks) ? original.plan.weeks : [];
  return weeks.find(function (row) {
    return row && week && row.week === week.week && row.start === week.start;
  }) || null;
}

export function planNightSlots(payload) {
  var weeks = payload && payload.plan && Array.isArray(payload.plan.weeks) ? payload.plan.weeks : [];
  var catalog = payload && payload.plan ? payload.plan.slots : {};
  var byId = {};
  var list = [];
  weeks.forEach(function (week) {
    (week.slots || []).forEach(function (slot) {
      var view = normalizeSlot(slot, catalog);
      if (!view.id) return;
      if (!byId[view.id]) {
        var label = catalogLabel(payload, view.id, view.name);
        byId[view.id] = {
          id: view.id,
          label: label,
          shortName: slotShortName(label),
          companion: slotCompanion(label),
          firstDate: isoDate(view.date) || "",
          nights: 0,
          dates: {}
        };
        list.push(byId[view.id]);
      }
      var dates = [];
      if (Array.isArray(view.days) && view.days.length) {
        view.days.forEach(function (day) {
          var dayDate = isoDate(day && day.date);
          if (dayDate) dates.push(dayDate);
        });
      }
      if (!dates.length && isoDate(view.date)) dates.push(isoDate(view.date));
      dates.forEach(function (date) {
        if (!byId[view.id].dates[date]) {
          byId[view.id].dates[date] = true;
          byId[view.id].nights += 1;
        }
        if (!byId[view.id].firstDate || date < byId[view.id].firstDate) byId[view.id].firstDate = date;
      });
    });
  });
  list.forEach(function (slot) { delete slot.dates; });
  list.sort(function (a, b) {
    var rank = weekdayRank(a.firstDate) - weekdayRank(b.firstDate);
    if (rank) return rank;
    if (a.firstDate !== b.firstDate) return a.firstDate < b.firstDate ? -1 : 1;
    return String(a.shortName).localeCompare(String(b.shortName));
  });
  return list;
}

export function companionGroups(payload) {
  var groups = [];
  var byName = {};
  planNightSlots(payload).forEach(function (slot) {
    if (!slot.companion) return;
    if (!byName[slot.companion]) {
      byName[slot.companion] = { name: slot.companion, slotIds: [] };
      groups.push(byName[slot.companion]);
    }
    if (byName[slot.companion].slotIds.indexOf(slot.id) === -1) {
      byName[slot.companion].slotIds.push(slot.id);
    }
  });
  return groups;
}

export function defaultNightSlotId(slots) {
  var best = null;
  (Array.isArray(slots) ? slots : []).forEach(function (slot) {
    if (!best || slot.nights > best.nights) best = slot;
  });
  return best ? best.id : "";
}

function nightStatus(tile, today, games) {
  var rows = Array.isArray(games) ? games : [];
  if (!rows.length) return tile && tile.skipped ? "none" : "free";
  var playedCount = rows.filter(function (game) { return game && game.status === "played"; }).length;
  if (playedCount === rows.length || (tile && tile.state === "done" && playedCount === rows.length)) return "played";
  var date = isoDate(tile && tile.date);
  var past = date && isoDate(today) && date < isoDate(today);
  if (playedCount > 0 && past) return "partial";
  if (tile && tile.state === "done") return "played";
  if (past) return "missed";
  return "upcoming";
}

function gameNightStatus(payload, playsDoc, week, game, tile, today, original) {
  if (!game) return nightStatus(tile, today);
  var restricted = (game.tenByTen === true || String(game.purpose || "").indexOf("10x10") === 0)
    ? restrictedTenByTen(payload, game.bggId, {}, playsDoc, today, original) : null;
  var played = false;
  if (!restricted || !week) played = playedThisWeek(payload, playsDoc, week, game);
  else {
    var index = buildIdIndex(payload);
    played = qualifyingPlays(playsDoc).some(function (play) {
      return play.date >= week.start && play.date <= week.end &&
        canonicalGameId(play.bggId, index) === (canonicalGameId(game.bggId, index) || asId(game.bggId)) &&
        tenByTenAccepts(restricted, play.bggId, index);
    });
  }
  if (played) return "played";
  var date = isoDate(tile && tile.date);
  if (date && isoDate(today) && date < isoDate(today)) return "missed";
  return "upcoming";
}

function nightGameRow(payload, game, status) {
  var catalog = catalogGameById(payload, game && game.bggId) || game || {};
  return {
    bggId: catalog.bggId || (game && game.bggId) || 0,
    name: catalog.name || (game && game.name) || "",
    minutes: Number(game && game.minutes) || 0,
    tenByTen: game && game.tenByTen === true,
    siteSlug: catalog.siteSlug || "",
    cover: localCoverPath(catalog),
    status: status
  };
}

export function yearNightView(live, playsDoc, today, original, filter) {
  original = original || live;
  filter = filter || {};
  var slots = planNightSlots(original.plan ? original : live);
  var groups = companionGroups(original.plan ? original : live);
  var slotIds = {};
  if (filter.slotId) slotIds[filter.slotId] = true;
  else if (filter.companion) {
    var group = groups.find(function (row) { return row.name === filter.companion; });
    (group ? group.slotIds : []).forEach(function (id) { slotIds[id] = true; });
  }
  var liveWeeks = live && live.plan && Array.isArray(live.plan.weeks) ? live.plan.weeks : [];
  var nights = [];
  var todayIso = isoDate(today);
  liveWeeks.forEach(function (week) {
    var origWeek = originalWeekMatch(original, week) || week;
    var liveTiles = weekTiles(live, playsDoc, week, today, [], { splitDays: true, original: original });
    var origTiles = weekTiles(original, playsDoc, origWeek, today, [], { splitDays: true, original: original });
    var chosen = [];
    origTiles.forEach(function (tile) {
      var date = isoDate(tile && tile.date);
      if (date && todayIso && date <= todayIso) chosen.push({ tile: tile, payload: original, week: origWeek });
    });
    liveTiles.forEach(function (tile) {
      var date = isoDate(tile && tile.date);
      if (!date || !todayIso || date > todayIso) chosen.push({ tile: tile, payload: live, week: week });
    });
    chosen.forEach(function (row) {
      var tile = row.tile;
      var srcPayload = row.payload;
      var srcWeek = row.week;
      if (!tile || tile.offPlan || !tile.slotId) return;
      if ((filter.slotId || filter.companion) && !slotIds[tile.slotId]) return;
      var date = isoDate(tile.date);
      if (!date || date.slice(0, 4) !== "2027") return;
      var label = catalogLabel(original, tile.slotId, tile.name);
      var games = (tile.games || []).map(function (game) {
        return nightGameRow(srcPayload, game, gameNightStatus(srcPayload, playsDoc, srcWeek, game, tile, today, original));
      });
      var slotMinutes = 0;
      (srcWeek.slots || []).forEach(function (slot) {
        if (slot && slot.slot === tile.slotId && (!slot.date || slot.date === date || (slot.endDate && date >= slot.date && date <= slot.endDate))) {
          slotMinutes = Number(slot.plannedMinutes) || slotMinutes;
        }
      });
      var gameMinutes = games.reduce(function (sum, game) { return sum + (game.minutes || 0); }, 0);
      nights.push({
        key: tile.key,
        slotId: tile.slotId,
        shortName: slotShortName(label),
        label: label,
        companion: slotCompanion(label),
        date: date,
        day: tile.day || weekdayName(date),
        minutes: gameMinutes || slotMinutes,
        plannedMinutes: slotMinutes || gameMinutes,
        games: games,
        tenByTen: games.some(function (game) { return game.tenByTen; }),
        status: nightStatus(tile, today, games),
        tile: tile
      });
    });
  });
  nights.sort(function (a, b) {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    return String(a.shortName).localeCompare(String(b.shortName));
  });
  var plannedPlays = 0;
  var playsDone = 0;
  var counts = {};
  var gameOrder = [];
  nights.forEach(function (night) {
    night.games.forEach(function (game) {
      plannedPlays += 1;
      if (game.status === "played") playsDone += 1;
      var key = String(game.bggId || game.name);
      if (!counts[key]) {
        counts[key] = { bggId: game.bggId, name: game.name, count: 0 };
        gameOrder.push(key);
      }
      counts[key].count += 1;
    });
  });
  var gameCounts = gameOrder.map(function (key) { return counts[key]; }).sort(function (a, b) {
    if (b.count !== a.count) return b.count - a.count;
    return String(a.name).localeCompare(String(b.name));
  });
  return {
    slots: slots,
    groups: groups,
    defaultSlotId: defaultNightSlotId(slots),
    nights: nights,
    summary: {
      nights: nights.length,
      plannedPlays: plannedPlays,
      playsDone: playsDone,
      games: gameCounts
    }
  };
}

export function filterWeeksByCompanion(weeks, payload, companion) {
  if (!companion) return Array.isArray(weeks) ? weeks : [];
  var ids = {};
  companionGroups(payload).forEach(function (group) {
    if (group.name !== companion) return;
    group.slotIds.forEach(function (id) { ids[id] = true; });
  });
  return (Array.isArray(weeks) ? weeks : []).map(function (week) {
    return Object.assign({}, week, {
      tiles: (week.tiles || []).filter(function (tile) {
        return tile && tile.slotId && ids[tile.slotId];
      })
    });
  });
}

function yearDays(year) {
  var days = [];
  var cursor = new Date(Date.UTC(year, 0, 1));
  while (cursor.getUTCFullYear() === year) {
    var iso = cursor.toISOString().slice(0, 10);
    days.push(iso);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}

export function heatmapBuckets(playsDoc, year) {
  var y = Number(year) || 2027;
  var counts = {};
  qualifyingPlays(playsDoc).forEach(function (play) {
    if (play.date.slice(0, 4) !== String(y)) return;
    counts[play.date] = (counts[play.date] || 0) + play.quantity;
  });
  var days = yearDays(y).map(function (date) {
    var n = counts[date] || 0;
    var level = 0;
    if (n >= 4) level = 4;
    else if (n === 3) level = 3;
    else if (n === 2) level = 2;
    else if (n === 1) level = 1;
    return { date: date, count: n, level: level, weekday: weekdayName(date) };
  });
  var max = days.reduce(function (hi, day) { return Math.max(hi, day.count); }, 0);
  return { year: y, days: days, max: max, total: days.reduce(function (sum, day) { return sum + day.count; }, 0) };
}

export function monthStrip(payload, today) {
  var weeks = payload && payload.plan && Array.isArray(payload.plan.weeks) ? payload.plan.weeks : [];
  var monthly = payload && payload.plan && payload.plan.checkpoints && Array.isArray(payload.plan.checkpoints.monthly)
    ? payload.plan.checkpoints.monthly
    : [];
  var date = isoDate(today) || PLAYS_START;
  var year = date.slice(0, 4);
  var months = [];
  for (var m = 1; m <= 12; m++) {
    var key = year + "-" + String(m).padStart(2, "0");
    var catchUp = weeks.filter(function (week) {
      return week.catchUpBuffer === true && monthKey(week.start) === key;
    }).map(function (week) {
      return { week: week.week, start: week.start, end: week.end };
    });
    var checkpoint = monthly.find(function (row) { return monthKey(row.asOf) === key; }) || null;
    months.push({
      key: key,
      month: m,
      current: date.slice(0, 7) === key,
      catchUp: catchUp,
      quarterly: catchUp.length > 0 && (m === 3 || m === 6 || m === 9 || m === 12),
      checkpoint: checkpoint ? {
        asOf: checkpoint.asOf,
        plannedGamesPlayedAtLeastOnce: checkpoint.plannedGamesPlayedAtLeastOnce,
        plannedTenByTenPlays: checkpoint.plannedTenByTenPlays
      } : null
    });
  }
  return months;
}

function tenIdSet(payload, swaps, playsDoc, today, original) {
  var ids = {};
  var board = tenByTenProgress(payload, playsDoc || { plays: [] }, swaps, today, original);
  var index = buildIdIndex(payload);
  board.rows.forEach(function (row) {
    var id = canonicalGameId(row.bggId, index) || asId(row.bggId);
    if (id) ids[id] = true;
  });
  return ids;
}

export function collectionTiles(payload, playsDoc, swaps, filters, today, original) {
  filters = filters || {};
  var counts = playCountsByGame(payload, playsDoc);
  var tenIds = tenIdSet(payload, swaps, playsDoc, today, original);
  var query = String(filters.search || "").trim().toLowerCase();
  var games = counts.index.games.map(function (game) {
    var id = asId(game.bggId);
    var played = !!counts.once[id];
    return {
      bggId: id,
      name: game.name,
      played: played,
      plays: counts.qty[id] || 0,
      preordered: game.preordered === true || game.status === "preordered",
      arrived: gameArrived(game),
      arrival: arrivalNote(game),
      heavyOrLong: heavyOrLong(game),
      tenByTen: !!tenIds[id],
      badge: weightLengthBadge(game),
      siteSlug: game.siteSlug || "",
      initials: gameInitials(game.name),
      hue: tileHue(id),
      cover: localCoverPath(game)
    };
  });
  return games.filter(function (game) {
    if (filters.unplayed && game.played) return false;
    if (filters.heavyLong && !game.heavyOrLong) return false;
    if (filters.preordered && !game.preordered) return false;
    if (filters.tenByTen && !game.tenByTen) return false;
    if (query && String(game.name || "").toLowerCase().indexOf(query) === -1) return false;
    return true;
  });
}

var localPlaySeq = 0;

function localPlaySuffix() {
  localPlaySeq += 1;
  var rand = "";
  try {
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      var buf = new Uint8Array(4);
      crypto.getRandomValues(buf);
      rand = Array.prototype.map.call(buf, function (byte) {
        return byte.toString(16).padStart(2, "0");
      }).join("");
    }
  } catch (err) {
    rand = "";
  }
  if (!rand) rand = Math.random().toString(16).slice(2, 10);
  return String(Date.now()) + "-" + localPlaySeq + "-" + rand;
}

export function makeLocalPlay(game, date) {
  var id = asId(game && game.bggId);
  var when = isoDate(date) || PLAYS_START;
  return {
    id: "local-" + when + "-" + id + "-" + localPlaySuffix(),
    date: when,
    quantity: 1,
    incomplete: false,
    bggId: id,
    name: String(game && game.name || ""),
    codyPlayed: true,
    source: "device"
  };
}

export var LOCAL_COVERS = {
  "20-strong": "webp",
  "7-wonders-architects": "webp",
  "7-wonders-dice": "webp",
  "7-wonders-duel": "webp",
  "7-wonders-second-edition": "webp",
  "7-wonders": "webp",
  "a-gest-of-robin-hood": "webp",
  "a-place-for-all-my-books": "webp",
  "acquire": "webp",
  "aeon-trespass-odyssey": "webp",
  "age-of-innovation": "webp",
  "agent-avenue": "webp",
  "air-land-and-sea-critters-at-war": "webp",
  "air-land-sea-critters-at-war": "webp",
  "altera": "webp",
  "an-infamous-traffic-second-edition": "webp",
  "anachrony": "webp",
  "android-netrunner": "webp",
  "annulet": "webp",
  "archduke": "webp",
  "arcs": "webp",
  "ark-nova": "webp",
  "arkham-horror-the-card-game-revised-core-set": "webp",
  "arkham-horror-the-card-game": "webp",
  "azul-duel": "webp",
  "azul": "webp",
  "backgammon": "webp",
  "bad-company": "webp",
  "barony": "webp",
  "barrage": "webp",
  "blokus": "webp",
  "blood-on-the-clocktower": "webp",
  "bomb-busters": "webp",
  "boreal": "webp",
  "brass-birmingham": "webp",
  "brass-lancashire": "webp",
  "brass-pittsburgh": "webp",
  "brick-like-this": "webp",
  "brink": "webp",
  "burgle-bros-2-the-casino-capers": "webp",
  "burgle-bros-3-future-flip": "webp",
  "burgle-bros": "webp",
  "camel-up-the-card-game": "webp",
  "camel-up": "webp",
  "candy-land-bluey": "webp",
  "cant-stop": "webp",
  "caper-europe": "webp",
  "captain-flip": "webp",
  "cartographers": "webp",
  "castle-combo": "webp",
  "catan-on-the-road": "webp",
  "catan": "webp",
  "catch-sketch": "webp",
  "catch-the-moon": "webp",
  "caylus-1303": "webp",
  "celestia": "webp",
  "century-golem-edition": "webp",
  "chess": "webp",
  "chronicles-of-crime": "webp",
  "civolution": "webp",
  "clank-catacombs": "webp",
  "clank-legacy-acquisitions-incorporated": "webp",
  "clans-of-caledonia": "webp",
  "codenames": "webp",
  "coffee-rush-winter": "webp",
  "coin-age": "webp",
  "concordia": "webp",
  "container": "webp",
  "corps-of-discovery-duo": "webp",
  "corps-of-discovery-ultimate-edition": "webp",
  "cover-your-assets": "webp",
  "cozy-stickerville": "webp",
  "critters-at-war-flies-lies-and-supplies": "webp",
  "cryptid": "webp",
  "cthulhu-death-may-die": "webp",
  "cubeo": "webp",
  "cult-following": "webp",
  "darwins-journey": "webp",
  "decrypto": "webp",
  "deep-regrets": "webp",
  "dice-of-pirates": "webp",
  "dice-throne": "webp",
  "dont-get-got": "webp",
  "dorfromantik-the-board-game": "webp",
  "dragon-castle": "webp",
  "dune-imperium-uprising": "webp",
  "dune-imperium": "webp",
  "dungeon-fighter": "webp",
  "dutch-blitz": "webp",
  "earth": "webp",
  "eclipse-second-dawn-for-the-galaxy": "webp",
  "endeavor-deep-sea": "webp",
  "eternal-decks": "webp",
  "everdell-journeys": "webp",
  "everdell": "webp",
  "exploding-minions": "webp",
  "explorers-of-navoria": "webp",
  "final-girl-core-box": "webp",
  "finspan": "webp",
  "fire-tower": "webp",
  "five-crowns": "webp",
  "flamecraft": "webp",
  "flamme-rouge": "webp",
  "flip-7": "webp",
  "fliptoons-season-2": "webp",
  "fliptoons": "webp",
  "fog-of-love": "webp",
  "food-chain-island": "webp",
  "food-chain-magnate": "webp",
  "for-sale-autorama": "webp",
  "for-sale": "webp",
  "forbidden-island": "webp",
  "forest-shuffle": "webp",
  "foundations-of-metropolis": "webp",
  "fractured-sky": "webp",
  "frosthaven": "webp",
  "gaia-project": "webp",
  "galactic-cruise": "webp",
  "gather-an-everdell-card-game": "webp",
  "gatsby": "webp",
  "gloomhaven-buttons-and-bugs": "webp",
  "got-five": "webp",
  "graft": "webp",
  "great-western-trail-new-zealand": "webp",
  "great-western-trail-second-edition": "webp",
  "growing-grounds": "webp",
  "gruntz": "webp",
  "hanabi": "webp",
  "harmonies": "webp",
  "harvest": "webp",
  "heat-pedal-to-the-metal": "webp",
  "hegemony-lead-your-class-to-victory": "webp",
  "hive-pocket": "webp",
  "honors-end": "webp",
  "hot-streak": "webp",
  "hypothetically": "webp",
  "iki": "webp",
  "inheritors": "webp",
  "inhuman-conditions": "webp",
  "inkling": "webp",
  "jaipur": "webp",
  "john-company-second-edition": "webp",
  "jungo": "webp",
  "kinfire-delve-vainglorys-grotto": "webp",
  "kingdom-death-monster": "webp",
  "kingdomino-origins": "webp",
  "kingdomino": "webp",
  "klask": "webp",
  "lairs": "webp",
  "le-havre": "webp",
  "light-speed-arena": "webp",
  "lisboa": "webp",
  "long-shot": "webp",
  "lost-cities": "webp",
  "magic-maze-pocket": "webp",
  "magical-athlete-second-wind": "webp",
  "magical-athlete": "webp",
  "mansions-of-madness-second-edition": "webp",
  "marvel-champions-the-card-game": "webp",
  "marvel-villainous": "webp",
  "masques": "webp",
  "mechs-vs-minions": "webp",
  "men-nefer": "webp",
  "mindbug-first-contact": "webp",
  "mini-rogue": "webp",
  "money": "webp",
  "monkey-palace": "webp",
  "monopoly-deal": "webp",
  "moon-colony-bloodbath": "webp",
  "moon": "webp",
  "moonrakers-titan-edition": "webp",
  "moonrakers": "webp",
  "moonrollers": "webp",
  "mountain-goats-legacy": "webp",
  "my-gold-mine": "webp",
  "my-lil-everdell": "webp",
  "mycelia": "webp",
  "mythic-mischief-vol-II": "webp",
  "mythic-mischief-vol-ii": "webp",
  "mythic-mischief": "webp",
  "new-york-zoo": "webp",
  "night-at-the-zoo": "webp",
  "nimalia": "webp",
  "oath": "webp",
  "oathsworn-into-the-deepwood": "webp",
  "obsession": "webp",
  "on-mars": "webp",
  "one-deck-dungeon": "webp",
  "onitama": "webp",
  "ostia-mariner-edition": "webp",
  "paladins-of-the-west-kingdom": "webp",
  "palm-island": "webp",
  "pan-am": "webp",
  "pandemic-legacy-season-0": "webp",
  "pandemic-legacy-season-1": "webp",
  "pandemic-legacy-season-2": "webp",
  "pandemic": "webp",
  "parks-europe": "webp",
  "parks-second-edition": "webp",
  "parks": "webp",
  "patchwork": "webp",
  "patterns": "webp",
  "pillars-of-fate": "webp",
  "play-nine": "webp",
  "point-city": "webp",
  "point-galaxy": "webp",
  "point-salad": "webp",
  "prey-another-day": "webp",
  "project-elite": "webp",
  "project-l": "webp",
  "ra-the-dice-game": "webp",
  "raccoon-tycoon": "webp",
  "radlands": "webp",
  "rage": "webp",
  "rallyman-gt": "webp",
  "ravine": "webp",
  "rebel-princess-deluxe-edition": "webp",
  "revive": "webp",
  "rival-cities": "webp",
  "rook": "webp",
  "root": "webp",
  "rummikub": "webp",
  "sagrada": "webp",
  "sail": "webp",
  "scales-of-fate": "webp",
  "scout": "webp",
  "sea-salt-and-paper": "webp",
  "sequence": "webp",
  "seti": "webp",
  "shallow-regrets": "webp",
  "shobu": "webp",
  "similo": "webp",
  "skip-bo": "webp",
  "skulls-of-sedlec-essential-collection": "webp",
  "sky-team": "webp",
  "slay-the-spire-the-board-game": "webp",
  "sleeping-gods": "webp",
  "sniper-elite-the-board-game": "webp",
  "soar": "webp",
  "solstis": "webp",
  "space-base": "webp",
  "spicy": "webp",
  "splendor-duel": "webp",
  "splendor": "webp",
  "spots": "webp",
  "square-one": "webp",
  "star-wars-imperial-assault": "webp",
  "star-wars-the-deckbuilding-game": "webp",
  "star-wars-villainous": "webp",
  "startups": "webp",
  "stella-dixit-universe": "webp",
  "stomp-the-plank": "webp",
  "survive-the-island": "webp",
  "tacta": "webp",
  "tag-team-arthurs-legacy": "webp",
  "tag-team-snk-arcade-legends": "webp",
  "tag-team": "webp",
  "tak": "webp",
  "take-time": "webp",
  "targi": "webp",
  "tenby": "webp",
  "tend": "webp",
  "terra-mystica": "webp",
  "thats-not-a-hat": "webp",
  "the-architects-of-amytis": "webp",
  "the-castles-of-burgundy-the-dice-game": "webp",
  "the-crew-journey-to-the-ends-of-the-earth": "webp",
  "the-crew-mission-deep-sea": "webp",
  "the-crew-the-quest-for-planet-nine": "webp",
  "the-fellowship-of-the-ring-trick-taking-game": "webp",
  "the-fox-in-the-forest": "webp",
  "the-gang": "webp",
  "the-lord-of-the-rings-duel-for-middle-earth": "webp",
  "the-lord-of-the-rings-the-fellowship-of-the-ring-trick-taking-game": "webp",
  "the-old-kings-crown": "webp",
  "the-quacks-of-quedlinburg": "jpg",
  "the-two-towers-trick-taking-game": "webp",
  "the-vale-of-eternity": "webp",
  "the-white-castle": "webp",
  "through-the-ages-a-new-story-of-civilization": "webp",
  "thunder-road-ignition": "webp",
  "thunder-road-vendetta-maximum-chrome": "webp",
  "thunder-road-vendetta": "webp",
  "thunder-road": "webp",
  "ticket-to-ride-first-journey-u-s": "webp",
  "ticket-to-ride": "webp",
  "time-to-panic": "webp",
  "tiny-epic-galaxies": "webp",
  "tiny-towns": "webp",
  "too-many-bones": "webp",
  "toy-battle": "webp",
  "trek-12-himalaya": "webp",
  "trio": "webp",
  "turing-machine": "webp",
  "typeset": "webp",
  "underwater-cities": "webp",
  "unicorn-glitterluck-cloud-stacking": "webp",
  "unmatched-adventures-tales-to-amaze": "webp",
  "unmatched-adventures-teenage-mutant-ninja-turtles": "webp",
  "unmatched-battle-of-legends-volume-one": "webp",
  "unmatched-brains-and-brawn": "webp",
  "unmatched-houdini-vs-the-genie": "webp",
  "unmatched-stars-and-stripes": "webp",
  "unmatched": "webp",
  "vegetable-stock": "webp",
  "vinhos-deluxe-edition": "webp",
  "viticulture-essential-edition": "webp",
  "voidfall": "webp",
  "wandering-towers": "webp",
  "war-of-the-ring-the-card-game": "webp",
  "watergate": "webp",
  "welcome-to-the-moon": "webp",
  "wingspan-pocket": "webp",
  "wingspan": "webp",
  "winnie-the-pooh-serious-detective": "webp",
  "wizard": "webp",
  "wondrous-creatures": "webp",
  "wyrmspan": "webp",
  "zenith": "webp",
};
