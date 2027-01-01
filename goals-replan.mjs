/* Recompute the 2027 schedule from the decrypted plan and actual plays.
   Pure functions only. No DOM, no network, no storage. */

import {
  asId,
  buildIdIndex,
  canonicalGameId,
  collectionProgress,
  headerProgress,
  heavyOrLong,
  isoDate,
  normalizeSlot,
  playCountsByGame,
  tenByTenProgress
} from "./goals-core.mjs";

export var OPEN_SLOT = "Open – free pick";

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function parsePlayerRange(text) {
  var raw = String(text || "");
  var plus = raw.match(/(\d+)\s*\+|(\d+)\s*or more/i);
  if (plus) return { min: Number(plus[1] || plus[2]), max: 99 };
  var range = raw.match(/(\d+)\s*[-–]\s*(\d+)/);
  if (range) return { min: Number(range[1]), max: Number(range[2]) };
  var one = raw.match(/(\d+)/);
  if (one) return { min: Number(one[1]), max: Number(one[1]) };
  return { min: 1, max: 99 };
}

function parseWindowLimits(text, slot) {
  var raw = String(text || "");
  var max = Number(slot && slot.maxMinutes) || 0;
  var extended = Number(slot && slot.extendedMaxMinutes) || 0;
  var once = slot && slot.extendedOnceAMonth === true;
  if (!max) {
    var usually = raw.match(/usually up to\s*(\d+)/i) || raw.match(/up to\s*(\d+)/i);
    var range = raw.match(/(\d+)\s*[-–]\s*(\d+)\s*min/i);
    var hours = raw.match(/(\d+(?:\.\d+)?)\s*hours?/i);
    var about = raw.match(/about\s*(\d+)\s*min/i);
    if (usually) max = Number(usually[1]);
    else if (range) max = Number(range[2]);
    else if (about) max = Number(about[1]);
    else if (hours) max = Math.round(Number(hours[1]) * 60);
    else if (slot && slot.plannedMinutes) max = Number(slot.plannedMinutes) || 0;
  }
  if (!extended) {
    var rare = raw.match(/(\d+)\s*minutes?/i);
    if (/90/.test(raw) && /once a month|occasionally|rarely/i.test(raw)) {
      extended = 90;
      once = true;
    } else if (rare && Number(rare[1]) > max) {
      extended = Number(rare[1]);
    }
  }
  if (!max) max = 240;
  return { maxMinutes: max, extendedMaxMinutes: extended, extendedOnceAMonth: once };
}

export function slotLimits(slot, catalog) {
  var view = normalizeSlot(slot, catalog);
  var meta = catalog && slot && catalog[slot.slot] ? catalog[slot.slot] : {};
  var players = parsePlayerRange(view.players || meta.players || "");
  var limits = parseWindowLimits(view.length || meta.window || "", Object.assign({}, meta, slot, view));
  return {
    view: view,
    playersMin: players.min,
    playersMax: players.max,
    maxMinutes: limits.maxMinutes,
    extendedMaxMinutes: limits.extendedMaxMinutes,
    extendedOnceAMonth: limits.extendedOnceAMonth
  };
}

function gameMinutes(game, catalogGame) {
  return Number(game && game.minutes) || Number(catalogGame && catalogGame.maxMinutes) || Number(game && game.maxMinutes) || 0;
}

function gamePlayerRange(game, catalogGame) {
  if (catalogGame && catalogGame.minPlayers && catalogGame.maxPlayers) {
    return { min: Number(catalogGame.minPlayers), max: Number(catalogGame.maxPlayers) };
  }
  return parsePlayerRange((game && game.players) || "");
}

function arrivalDate(game) {
  if (!game) return "";
  if (game.preordered !== true && game.status !== "preordered") return "";
  var raw = String(game.expectedArrival || "");
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  if (/^\d{4}-\d{2}$/.test(raw)) return raw + "-01";
  return "9999-12-31";
}

export function gameFitsSlot(game, catalogGame, limits, weekHasHeavy, monthExtendedUsed) {
  if (!game || !limits) return false;
  var arrive = arrivalDate(catalogGame || game);
  var slotDate = isoDate(limits.view.date || limits.view.start);
  if (arrive && slotDate && arrive > slotDate) return false;
  if (arrive === "9999-12-31") return false;
  var players = gamePlayerRange(game, catalogGame);
  if (players.max < limits.playersMin || players.min > limits.playersMax) return false;
  var minutes = gameMinutes(game, catalogGame);
  var fitsNormal = !minutes || minutes <= limits.maxMinutes;
  var fitsExtended = limits.extendedMaxMinutes && minutes <= limits.extendedMaxMinutes && !monthExtendedUsed;
  if (!fitsNormal && !fitsExtended) return false;
  var heavy = heavyOrLong(game) || heavyOrLong(catalogGame);
  if (heavy && weekHasHeavy) return false;
  return true;
}

function tenIds(payload, swaps) {
  var ten = tenByTenProgress(payload, { plays: [] }, swaps);
  var ids = {};
  ten.rows.forEach(function (row) { ids[asId(row.bggId)] = true; });
  return ids;
}

function gameKey(payload, bggId) {
  var index = buildIdIndex(payload);
  return canonicalGameId(bggId, index) || asId(bggId);
}

function catalogGame(payload, bggId) {
  var index = buildIdIndex(payload);
  var primary = canonicalGameId(bggId, index) || asId(bggId);
  return index.gameByPrimary[primary] || null;
}

function weekHasHeavy(week, skip) {
  var found = false;
  (week.slots || []).forEach(function (slot) {
    (slot.games || []).forEach(function (game) {
      if (skip && skip(game, slot)) return;
      if (heavyOrLong(game)) found = true;
    });
  });
  return found;
}

function monthKey(date) {
  return String(date || "").slice(0, 7);
}

function slotUsesExtended(slot, limits, payload) {
  return (slot.games || []).some(function (game) {
    var catalog = catalogGame(payload, game.bggId);
    var minutes = gameMinutes(game, catalog);
    return limits.extendedMaxMinutes && minutes > limits.maxMinutes && minutes <= limits.extendedMaxMinutes;
  });
}

function plannedEntries(weeks) {
  var entries = [];
  weeks.forEach(function (week, wi) {
    (week.slots || []).forEach(function (slot, si) {
      (slot.games || []).forEach(function (game, gi) {
        entries.push({ week: week, wi: wi, slot: slot, si: si, game: game, gi: gi, date: isoDate(slot.date || week.start) });
      });
    });
  });
  return entries;
}

function removeGameAt(slot, index) {
  slot.games.splice(index, 1);
}

function futureSlots(weeks, today) {
  var out = [];
  weeks.forEach(function (week) {
    (week.slots || []).forEach(function (slot) {
      var date = isoDate(slot.date || week.start);
      if (date && date >= today) out.push({ week: week, slot: slot, date: date });
    });
  });
  return out;
}

function nextUnplayed(payload, playsDoc, weeks, today, limits, week, monthExtendedUsed) {
  var progress = collectionProgress(payload, playsDoc);
  var scheduled = {};
  weeks.forEach(function (item) {
    (item.slots || []).forEach(function (slot) {
      var date = isoDate(slot.date || item.start);
      if (date && date >= today) {
        (slot.games || []).forEach(function (game) {
          scheduled[gameKey(payload, game.bggId)] = true;
        });
      }
    });
  });
  var heavy = weekHasHeavy(week);
  for (var i = 0; i < progress.remaining.length; i++) {
    var game = progress.remaining[i];
    var key = gameKey(payload, game.bggId);
    if (scheduled[key]) continue;
    var planned = {
      bggId: game.bggId,
      name: game.name,
      minutes: game.maxMinutes,
      players: (game.minPlayers || 1) + "-" + (game.maxPlayers || 99),
      sizeLengthClass: game.sizeLengthClass,
      weightClass: game.weightClass,
      lengthClass: game.lengthClass,
      heavyOrLong: heavyOrLong(game)
    };
    if (gameFitsSlot(planned, game, limits, heavy, monthExtendedUsed)) return planned;
  }
  return null;
}

function laterPlannedFit(payload, playsDoc, weeks, today, fromDate, limits, week, monthExtendedUsed) {
  var progress = collectionProgress(payload, playsDoc);
  var played = {};
  progress.counts.index.games.forEach(function (game) {
    if (progress.counts.once[asId(game.bggId)]) played[asId(game.bggId)] = true;
  });
  var heavy = weekHasHeavy(week);
  var found = null;
  weeks.forEach(function (item) {
    (item.slots || []).forEach(function (slot) {
      var date = isoDate(slot.date || item.start);
      if (!date || date <= fromDate) return;
      (slot.games || []).forEach(function (game, gi) {
        if (found) return;
        if (item.catchUpBuffer || game.movedFrom) return;
        var key = gameKey(payload, game.bggId);
        if (played[key] && !(game.tenByTen)) return;
        if (gameFitsSlot(game, catalogGame(payload, game.bggId), limits, heavy, monthExtendedUsed)) {
          found = { slot: slot, index: gi, game: game };
        }
      });
    });
  });
  return found;
}

export function replanSchedule(payload, playsDoc, options) {
  options = options || {};
  var today = isoDate(options.today) || isoDate(new Date().toISOString().slice(0, 10));
  var swaps = options.swaps || {};
  var plan = payload && payload.plan ? payload.plan : { weeks: [], slots: {} };
  var weeks = clone(plan.weeks || []);
  var catalog = plan.slots || {};
  var counts = playCountsByGame(payload, playsDoc);
  var ten = tenIds(payload, swaps);
  var offPlan = [];
  var changed = false;

  counts.plays.forEach(function (play) {
    var key = gameKey(payload, play.bggId);
    if (!key) return;
    var week = weeks.find(function (item) {
      return isoDate(item.start) <= play.date && play.date <= isoDate(item.end);
    });
    var scheduled = false;
    if (week) {
      (week.slots || []).forEach(function (slot) {
        (slot.games || []).forEach(function (game) {
          if (gameKey(payload, game.bggId) === key) scheduled = true;
        });
      });
    }
    if (!scheduled) {
      offPlan.push({
        id: play.id,
        date: play.date,
        bggId: key,
        name: (catalogGame(payload, key) || {}).name || play.name
      });
    }
  });

  var playsByGame = {};
  counts.plays.forEach(function (play) {
    var key = gameKey(payload, play.bggId);
    if (!key) return;
    if (!playsByGame[key]) playsByGame[key] = [];
    playsByGame[key].push(play);
  });

  Object.keys(playsByGame).forEach(function (key) {
    var id = Number(key);
    var plays = playsByGame[key].slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    var entries = plannedEntries(weeks).filter(function (entry) {
      return gameKey(payload, entry.game.bggId) === id;
    }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    if (!entries.length) return;
    if (ten[id]) {
      var retire = plays.reduce(function (sum, play) { return sum + (play.quantity || 1); }, 0);
      var future = entries.filter(function (entry) { return entry.date >= today; });
      while (retire > 0 && future.length) {
        var last = future.pop();
        var idx = last.slot.games.indexOf(last.game);
        if (idx >= 0) {
          removeGameAt(last.slot, idx);
          changed = true;
        }
        retire -= 1;
      }
    } else if (counts.once[id]) {
      entries.forEach(function (entry) {
        if (entry.date > plays[0].date) {
          var idx = entry.slot.games.indexOf(entry.game);
          if (idx >= 0) {
            removeGameAt(entry.slot, idx);
            changed = true;
          }
        }
      });
    }
  });

  weeks.forEach(function (week) {
    (week.slots || []).forEach(function (slot) {
      var date = isoDate(slot.date || week.start);
      if (!date || date >= today) return;
      var kept = [];
      (slot.games || []).forEach(function (game) {
        var key = gameKey(payload, game.bggId);
        var playedByDate = (playsByGame[key] || []).some(function (play) { return play.date <= date; });
        if (playedByDate) {
          kept.push(game);
          return;
        }
        var moved = false;
        var candidates = [];
        weeks.forEach(function (item) {
          (item.slots || []).forEach(function (next) {
            var nextDate = isoDate(next.date || item.start);
            if (nextDate && nextDate >= today) candidates.push({ week: item, slot: next, date: nextDate });
          });
        });
        candidates.sort(function (a, b) {
          var ac = a.week.catchUpBuffer ? 0 : 1;
          var bc = b.week.catchUpBuffer ? 0 : 1;
          if (ac !== bc) return ac - bc;
          if (a.date === b.date) return 0;
          return a.date < b.date ? -1 : 1;
        });
        for (var i = 0; i < candidates.length; i++) {
          var limits = slotLimits(candidates[i].slot, catalog);
          var monthUsed = false;
          weeks.forEach(function (item) {
            if (monthKey(item.start) !== monthKey(candidates[i].date)) return;
            (item.slots || []).forEach(function (other) {
              if (slotUsesExtended(other, limits, payload)) monthUsed = true;
            });
          });
          if (!gameFitsSlot(game, catalogGame(payload, game.bggId), limits, weekHasHeavy(candidates[i].week), monthUsed)) continue;
          var copy = clone(game);
          copy.movedFrom = date;
          candidates[i].slot.games = candidates[i].slot.games || [];
          candidates[i].slot.games.push(copy);
          moved = true;
          changed = true;
          break;
        }
        if (!moved) kept.push(game);
      });
      slot.games = kept;
    });
  });

  futureSlots(weeks, today).forEach(function (item) {
    if ((item.slot.games || []).length) return;
    var limits = slotLimits(item.slot, catalog);
    var monthUsed = false;
    weeks.forEach(function (week) {
      if (monthKey(week.start) !== monthKey(item.date)) return;
      (week.slots || []).forEach(function (slot) {
        if (slotUsesExtended(slot, limits, payload)) monthUsed = true;
      });
    });
    var pulled = laterPlannedFit(payload, playsDoc, weeks, today, item.date, limits, item.week, monthUsed);
    if (pulled) {
      var moved = pulled.slot.games.splice(pulled.index, 1)[0];
      item.slot.games = [moved];
      item.slot.open = "";
      changed = true;
      return;
    }
    var fill = nextUnplayed(payload, playsDoc, weeks, today, limits, item.week, monthUsed);
    if (fill) {
      item.slot.games = [fill];
      item.slot.open = "";
      changed = true;
      return;
    }
    item.slot.open = OPEN_SLOT;
    changed = true;
  });

  var live = clone(payload);
  live.plan = { slots: catalog, weeks: weeks, checkpoints: plan.checkpoints };
  var pace = headerProgress(live, playsDoc, swaps, today);
  return {
    weeks: weeks,
    offPlanPlays: offPlan,
    pace: pace,
    changed: changed,
    openLabel: OPEN_SLOT
  };
}
