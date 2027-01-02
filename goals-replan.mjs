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
  tenByTenProgress,
  restrictedTenByTen,
  tenByTenAccepts
} from "./goals-core.mjs";

export var OPEN_SLOT = "Open – free pick";

var SLOT_LIMITS = {
  tuesday: { maxMinutes: 60 },
  wednesdayCouples: { maxMinutes: 60, extendedMaxMinutes: 90, extendedOnceAMonth: true },
  weeknight: { maxMinutes: 60, noHeavyOrLong: true },
  fridayMora: { maxMinutes: 120 },
  saturdayMorning: { maxMinutes: 180 },
  gameDay: { maxMinutes: 360 },
  mountainTrip: { maxMinutes: 360 }
};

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

export function slotLimits(slot, catalog) {
  var view = normalizeSlot(slot, catalog);
  var meta = catalog && slot && catalog[slot.slot] ? catalog[slot.slot] : {};
  var players = parsePlayerRange(view.players || meta.players || "");
  var typed = SLOT_LIMITS[view.id] || {};
  var max = Number(slot && slot.maxMinutes) || Number(meta.maxMinutes) || typed.maxMinutes || 0;
  return {
    view: view,
    playersMin: players.min,
    playersMax: players.max,
    maxMinutes: max || 60,
    extendedMaxMinutes: Number(slot && slot.extendedMaxMinutes) || typed.extendedMaxMinutes || 0,
    extendedOnceAMonth: (slot && slot.extendedOnceAMonth === true) || typed.extendedOnceAMonth === true,
    noHeavyOrLong: typed.noHeavyOrLong === true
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

export function gameFitsSlot(game, catalogGame, limits, weekHasHeavy, monthExtendedUsed, allowOpen) {
  if (!game || !limits) return false;
  if (limits.view && limits.view.skipped) return false;
  if (limits.view && limits.view.open && !allowOpen) return false;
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
  if (limits.noHeavyOrLong && (heavy || (catalogGame && catalogGame.lengthClass === "long") || minutes > 60)) return false;
  if (heavy && weekHasHeavy) return false;
  return true;
}

function tenIds(payload, swaps, playsDoc, today) {
  var ten = tenByTenProgress(payload, playsDoc || { plays: [] }, swaps, today);
  var index = buildIdIndex(payload);
  var ids = {};
  ten.rows.forEach(function (row) {
    var id = canonicalGameId(row.bggId, index) || asId(row.bggId);
    if (id) ids[id] = true;
  });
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

function weekHasHeavy(week) {
  var found = false;
  (week.slots || []).forEach(function (slot) {
    (slot.games || []).forEach(function (game) {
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
  weeks.forEach(function (week) {
    (week.slots || []).forEach(function (slot) {
      (slot.games || []).forEach(function (game) {
        entries.push({ week: week, slot: slot, game: game, date: isoDate(slot.date || week.start) });
      });
    });
  });
  return entries;
}

function slotKey(week, slot) {
  return [week.week, slot.slot, slot.date || ""].join("|");
}

function snapshotSlots(weeks) {
  var map = {};
  weeks.forEach(function (week) {
    (week.slots || []).forEach(function (slot) {
      map[slotKey(week, slot)] = JSON.stringify({
        games: slot.games || [],
        open: slot.open || ""
      });
    });
  });
  return map;
}

function changedSlotCount(before, weeks) {
  var after = snapshotSlots(weeks);
  var keys = {};
  Object.keys(before).forEach(function (key) { keys[key] = true; });
  Object.keys(after).forEach(function (key) { keys[key] = true; });
  var n = 0;
  Object.keys(keys).forEach(function (key) {
    if (before[key] !== after[key]) n += 1;
  });
  return n;
}

function originallyOpen(slot, week) {
  if (!slot) return true;
  if (slot.skipped === true) return true;
  if (week && week.catchUpBuffer) return true;
  if (slot.open) return true;
  return !(slot.games && slot.games.length);
}

function playCount(plays) {
  return (plays || []).reduce(function (sum, play) { return sum + (play.quantity || 1); }, 0);
}

function nextUnplayed(payload, playsDoc, weeks, limits, week, monthExtendedUsed) {
  var progress = collectionProgress(payload, playsDoc);
  var scheduled = {};
  weeks.forEach(function (item) {
    (item.slots || []).forEach(function (slot) {
      (slot.games || []).forEach(function (game) {
        scheduled[gameKey(payload, game.bggId)] = true;
      });
      (slot.days || []).forEach(function (day) {
        (day.games || []).forEach(function (game) {
          scheduled[gameKey(payload, game.bggId)] = true;
        });
      });
      void slot;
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

export function replanSchedule(payload, playsDoc, options) {
  options = options || {};
  var today = isoDate(options.today) || isoDate(new Date().toISOString().slice(0, 10));
  var swaps = options.swaps || {};
  var plan = payload && payload.plan ? payload.plan : { weeks: [], slots: {} };
  var weeks = clone(plan.weeks || []);
  var catalog = plan.slots || {};
  var before = snapshotSlots(weeks);
  var counts = playCountsByGame(payload, playsDoc);
  var ten = tenIds(payload, swaps, playsDoc, today);
  var offPlan = [];
  var freed = {};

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

  if (!counts.plays.length) {
    var unchanged = clone(payload);
    unchanged.plan = { slots: catalog, weeks: weeks, checkpoints: plan.checkpoints };
    return {
      weeks: weeks,
      offPlanPlays: offPlan,
      pace: headerProgress(payload, playsDoc, swaps, today, payload),
      changed: false,
      changedSlots: 0,
      openLabel: OPEN_SLOT
    };
  }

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
    if (ten[Number(key)]) {
      var restricted = restrictedTenByTen(payload, Number(key), swaps, playsDoc, today);
      if (restricted) {
        var countIndex = buildIdIndex(payload);
        var eligible = [];
        plays.forEach(function (play) {
          if (tenByTenAccepts(restricted, play.bggId, countIndex)) eligible.push(play);
        });
        // Fellowship satisfies the play-once group, but every scheduled Two Towers session is a 10x10 session.
        plays = eligible;
        if (!plays.length) return;
      }
    }
    var entries = plannedEntries(weeks).filter(function (entry) {
      return gameKey(payload, entry.game.bggId) === id;
    }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    if (!entries.length) return;
    if (ten[id]) {
      var retire = playCount(plays);
      var future = entries.filter(function (entry) { return entry.date > plays[0].date; });
      while (retire > 0 && future.length) {
        var last = future.pop();
        var idx = last.slot.games.indexOf(last.game);
        if (idx >= 0) {
          last.slot.games.splice(idx, 1);
          freed[slotKey(last.week, last.slot)] = true;
        }
        retire -= 1;
      }
    } else {
      entries.forEach(function (entry) {
        if (entry.date > plays[0].date) {
          var idx = entry.slot.games.indexOf(entry.game);
          if (idx >= 0) {
            entry.slot.games.splice(idx, 1);
            freed[slotKey(entry.week, entry.slot)] = true;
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
        var plays = playsByGame[key] || [];
        var restricted = ten[key] ? restrictedTenByTen(payload, key, swaps, playsDoc, today) : null;
        if (restricted) {
          var countIndex = buildIdIndex(payload);
          plays = plays.filter(function (play) { return tenByTenAccepts(restricted, play.bggId, countIndex); });
        }
        var count = playCount(plays);
        var satisfied = ten[key] ? count >= 10 || count > 0 : count > 0;
        if (satisfied) {
          kept.push(game);
          return;
        }
        var moved = false;
        var candidates = [];
        weeks.forEach(function (item) {
          if (!item.catchUpBuffer) return;
          (item.slots || []).forEach(function (next) {
            var nextDate = isoDate(next.date || item.start);
            if (nextDate && nextDate >= today && !next.skipped) {
              candidates.push({ week: item, slot: next, date: nextDate });
            }
          });
        });
        if (!candidates.length) {
          weeks.forEach(function (item) {
            (item.slots || []).forEach(function (next) {
              var nextDate = isoDate(next.date || item.start);
              if (nextDate && nextDate >= today && !next.skipped && !originallyOpen(next, item)) {
                candidates.push({ week: item, slot: next, date: nextDate });
              }
            });
          });
        }
        candidates.sort(function (a, b) {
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
          if (!gameFitsSlot(game, catalogGame(payload, game.bggId), limits, weekHasHeavy(candidates[i].week), monthUsed, true)) continue;
          var copy = clone(game);
          copy.movedFrom = date;
          candidates[i].slot.games = candidates[i].slot.games || [];
          candidates[i].slot.games.push(copy);
          candidates[i].slot.open = "";
          moved = true;
          break;
        }
        if (!moved) kept.push(game);
      });
      slot.games = kept;
    });
  });

  weeks.forEach(function (week) {
    (week.slots || []).forEach(function (slot) {
      var key = slotKey(week, slot);
      if (!freed[key]) return;
      if (slot.skipped || week.catchUpBuffer) return;
      if ((slot.games || []).length) return;
      var date = isoDate(slot.date || week.start);
      var limits = slotLimits(slot, catalog);
      var monthUsed = false;
      weeks.forEach(function (item) {
        if (monthKey(item.start) !== monthKey(date)) return;
        (item.slots || []).forEach(function (other) {
          if (slotUsesExtended(other, limits, payload)) monthUsed = true;
        });
      });
      var fill = nextUnplayed(payload, playsDoc, weeks, limits, week, monthUsed);
      if (fill) slot.games = [fill];
      else slot.open = OPEN_SLOT;
    });
  });

  var live = clone(payload);
  live.plan = { slots: catalog, weeks: weeks, checkpoints: plan.checkpoints };
  var changedSlots = changedSlotCount(before, weeks);
  return {
    weeks: weeks,
    offPlanPlays: offPlan,
    pace: headerProgress(payload, playsDoc, swaps, today, payload),
    changed: changedSlots > 0,
    changedSlots: changedSlots,
    openLabel: OPEN_SLOT
  };
}
