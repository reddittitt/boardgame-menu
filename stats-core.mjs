/* Collection stats and the private import shape. No DOM and no Firebase. */

export var MOONRAKERS_FROM = 270239;
export var MOONRAKERS_TO = 438924;
export var MOONRAKERS_REASON = "Moonrakers plays count toward Moonrakers: Titan Edition";
export var PLAYS_CAP = 2000;
export var SPEND_CAP = 500;
export var ALIAS_CAP = 20;

/* Same three owner-confirmed ratings as index.html. Tests assert they match. */
export var MY_RATING_OVERRIDES = {
  "moonrakers-titan-edition": { bggId: "270239", rating: 10 },
  "air-land-and-sea-critters-at-war": { bggId: "247367", rating: 7 },
  "critters-at-war-flies-lies-and-supplies": { bggId: "358981", rating: 7 }
};

export var WEIGHT_BANDS = [
  ["light", "Light"],
  ["medium-light", "Medium-light"],
  ["medium", "Medium"],
  ["medium-heavy", "Medium-heavy"],
  ["heavy", "Heavy"]
];

export var TIME_BUCKETS = [
  ["under30", "Under 30 min"],
  ["30-60", "30\u201360 min"],
  ["60-120", "60\u2013120 min"],
  ["120", "2h+"]
];

export var KIND_ROWS = [
  ["party", "Party"],
  ["kids", "Kids"],
  ["coop", "Cooperative"],
  ["strategy", "Strategy"],
  ["card", "Card game"],
  ["puzzle", "Puzzle / tile"],
  ["dice", "Dice"],
  ["word", "Trivia / word"],
  ["duel", "Two-player duel"]
];

export var IMPORT_INVALID = "That file isn't a play and spend import.";
export var IMPORT_EMPTY = "No play or spend data imported yet.";
export var PRICES_NOTE = "Prices exclude shipping and tax.";
export var SHAME_NOTE = "Owned games with no plays logged in BG Stats / BoardGameGeek.";
export var NOT_SWITCHED_ON = "Stats aren't switched on yet. Please try again later.";
export var DATE_UNKNOWN = "Date unknown";
export var NOT_ON_CATALOG = "Not on BGQuick's catalog yet";

var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function statsErrorMessage(code) {
  var text = String(code || "");
  if (text.indexOf("permission-denied") !== -1) return NOT_SWITCHED_ON;
  return "Can't reach the stats service. Check your connection.";
}

export function contentIsEmpty(value) {
  if (value == null) return true;
  if (typeof value === "string") return !String(value).trim();
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === "object") {
    if (isCountKeyed(value)) {
      return !Object.keys(value).some(function (key) { return !contentIsEmpty(value[key]); });
    }
    if (value.lead && String(value.lead).trim()) return false;
    if (value.text && String(value.text).trim()) return false;
    if (Array.isArray(value.bullets) && value.bullets.length) return false;
    if (value.details && !contentIsEmpty(value.details)) return false;
    return true;
  }
  return true;
}

function isCountKeyed(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  var keys = Object.keys(value);
  if (!keys.length) return false;
  if (keys.some(function (key) { return key === "lead" || key === "text" || key === "bullets" || key === "details"; })) return false;
  return keys.every(function (key) { return /^\d+$/.test(key) || key === "*"; });
}

export function blankFacet(value) {
  var text = String(value == null ? "" : value).trim();
  return !text || /^(none|varies|n\/a|unknown|—|-)$/i.test(text);
}

export function playerSpan(value) {
  if (blankFacet(value)) return null;
  var text = String(value).trim();
  var nums = text.match(/\d+/g);
  if (!nums) return null;
  var values = nums.map(Number);
  var min = Math.min.apply(null, values);
  var max = Math.max.apply(null, values);
  var open = /(\+|or more|and up)/i.test(text);
  if (open) max = Math.max(max, 99);
  return { min: min, max: max, open: open };
}

export function countIncluded(span, pick) {
  if (!span || !pick) return false;
  if (String(pick) === "7") return span.max >= 7;
  var n = parseInt(pick, 10);
  if (!n) return false;
  return n >= span.min && n <= span.max;
}

export function playMinutes(game, pickedPlayers) {
  if (!game) return null;
  if (!blankFacet(game.time)) {
    var text = String(game.time).trim();
    var nums = text.match(/\d+(?:\.\d+)?/g);
    if (nums) {
      var values = nums.map(Number).filter(function (n) { return isFinite(n); });
      if (values.length) {
        var min = Math.min.apply(null, values);
        var max = Math.max.apply(null, values);
        if (/\bper\s+player\b/i.test(text)) {
          var span = playerSpan(game.players);
          var count = pickedPlayers || 0;
          if (count) return { min: min * count, max: max * count };
          if (!span) return null;
          var hi = span.open ? Math.max(span.min, 12) : span.max;
          return { min: min * span.min, max: max * hi };
        }
        return { min: min, max: max };
      }
    }
  }
  var bgg = game.bggTime;
  if (!bgg || typeof bgg !== "object") return null;
  var bmin = Number(bgg.min);
  var bmax = Number(bgg.max);
  if (!isFinite(bmin) || !isFinite(bmax) || bmin <= 0 || bmax < bmin) return null;
  return { min: bmin, max: bmax };
}

export function weightBand(value) {
  var n = typeof value === "number" ? value : parseFloat(value);
  if (!isFinite(n)) return "";
  if (n < 2) return "light";
  if (n < 2.5) return "medium-light";
  if (n < 3.5) return "medium";
  if (n < 4) return "medium-heavy";
  return "heavy";
}

export function timeHits(span, bucket) {
  if (!bucket) return true;
  if (!span || !(span.min <= span.max)) return false;
  var min = span.min;
  var max = span.max;
  if (bucket === "under30") return min < 30;
  if (bucket === "30-60") return max >= 30 && min <= 60;
  if (bucket === "60-120") return max >= 60 && min <= 120;
  if (bucket === "120") return max >= 120;
  return false;
}

export function mechanicSlug(label) {
  return String(label || "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export function inCollectionView(game, view) {
  var mode = view === "all" || view === "group" || view === "mine" ? view : "group";
  if (!game || game.unowned === true) return false;
  if (mode === "group") return game.group === true;
  if (mode === "mine") {
    if (game.mine === true) return true;
    if (game.group === true) return false;
    return true;
  }
  return true;
}

export function isPreordered(game) {
  return !!(game && game.preordered);
}

export function ownedInView(games, view) {
  var out = [];
  (games || []).forEach(function (game) {
    if (game && inCollectionView(game, view) && !isPreordered(game)) out.push(game);
  });
  return out;
}

export function myOwnedGames(games) {
  return ownedInView(games, "mine");
}

function byName(a, b) {
  var cmp = String(a.name || "").localeCompare(String(b.name || ""), undefined, { sensitivity: "base" });
  if (cmp) return cmp;
  return String(a.slug || "").localeCompare(String(b.slug || ""));
}

export function coverageLine(have, total) {
  return have + " of " + total + " games have this data";
}

export function preorderedLine(count) {
  return count + " preordered";
}

function safeLinkUrl(url) {
  var text = String(url || "").trim();
  if (!text || /^(javascript|data|vbscript):/i.test(text)) return "";
  return text;
}

export function hasRulebook(game) {
  return !!(game && !contentIsEmpty(game.rulebook));
}

export function hasTeachingScript(game) {
  if (!game) return false;
  if (!contentIsEmpty(game.teachingScript)) return true;
  var exps = Array.isArray(game.expansions) ? game.expansions : [];
  var i;
  for (i = 0; i < exps.length; i++) {
    if (exps[i] && !contentIsEmpty(exps[i].teachingScript)) return true;
  }
  var chars = Array.isArray(game.characters) ? game.characters : [];
  for (i = 0; i < chars.length; i++) {
    if (chars[i] && String(chars[i].name || "").trim() && !contentIsEmpty(chars[i].teachingScript)) return true;
  }
  return false;
}

export function hasHowToPlay(game) {
  if (!game) return false;
  var video = game.howToPlayVideo;
  if (video && typeof video === "object" && safeLinkUrl(video.url)) return true;
  if (typeof video === "string" && safeLinkUrl(video)) return true;
  if (safeLinkUrl(game.youtube)) return true;
  return false;
}

export function plausibleYear(value) {
  var text = String(value == null ? "" : value).trim();
  if (!/^\d{3,4}$/.test(text)) return 0;
  var year = parseInt(text, 10);
  if (year < 1000 || year > 2100) return 0;
  return year;
}

export function myRatingOf(game, overrides) {
  var map = overrides || MY_RATING_OVERRIDES;
  var slug = game && game.slug;
  if (slug && map[slug] && isFinite(Number(map[slug].rating))) return Number(map[slug].rating);
  var raw = game && game.myRating;
  var n = typeof raw === "number" ? raw : parseFloat(raw);
  return isFinite(n) ? n : 0;
}

export function ratingBucket(value) {
  var n = Number(value);
  if (!isFinite(n) || n < 1 || n > 10) return 0;
  var bucket = Math.round(n);
  if (bucket < 1) return 1;
  if (bucket > 10) return 10;
  return bucket;
}

export function bggHalf(value) {
  var n = typeof value === "number" ? value : parseFloat(value);
  if (!isFinite(n) || n <= 0 || n > 10) return 0;
  var half = Math.round((n + 1e-9) * 2) / 2;
  if (half < 0.5) return 0.5;
  if (half > 10) return 10;
  return half;
}

export function groupLookupId(game, overrides) {
  var map = overrides || MY_RATING_OVERRIDES;
  var slug = game && game.slug;
  if (slug && map[slug] && map[slug].bggId) return String(map[slug].bggId);
  return game && game.bggId ? String(game.bggId) : "";
}

export function hasGroupRating(game, groupRatings, memberIds, overrides) {
  var id = groupLookupId(game, overrides);
  if (!id || !groupRatings) return false;
  var ids = Array.isArray(memberIds) && memberIds.length ? memberIds : Object.keys(groupRatings);
  var i;
  for (i = 0; i < ids.length; i++) {
    var book = groupRatings[ids[i]];
    if (!book || typeof book !== "object") continue;
    if (!Object.prototype.hasOwnProperty.call(book, id)) continue;
    var n = typeof book[id] === "number" ? book[id] : parseFloat(book[id]);
    if (isFinite(n) && n > 0) return true;
  }
  return false;
}

export function hasBggRating(game) {
  return bggHalf(game && game.bggRating) > 0;
}

function finiteWeight(game) {
  var n = game && (typeof game.weight === "number" ? game.weight : parseFloat(game.weight));
  return isFinite(n) ? n : null;
}

function bggRankOf(game) {
  var n = game && (typeof game.bggRank === "number" ? game.bggRank : parseFloat(game.bggRank));
  if (!isFinite(n) || n <= 0) return 0;
  return n;
}

function numericId(value) {
  var n = typeof value === "number" ? value : (typeof value === "string" && /^\d+$/.test(value) ? Number(value) : NaN);
  if (!isFinite(n) || Math.floor(n) !== n || n <= 0) return 0;
  return n;
}

export function collectionProfile(games, view, opts) {
  opts = opts || {};
  var mode = view === "all" || view === "group" || view === "mine" ? view : "group";
  var owned = ownedInView(games, mode);
  var total = owned.length;
  var overrides = opts.overrides || MY_RATING_OVERRIDES;
  var ratings = opts.groupRatings || {};
  var memberIds = opts.memberIds || [];
  var expansions = 0;
  var rulebook = 0;
  var teaching = 0;
  var video = 0;
  var myHave = 0;
  var groupHave = 0;
  var bggHave = 0;
  var yearSkipped = 0;
  var decades = {};
  var oldest = null;
  var newest = null;
  var weightHave = 0;
  var weightCounts = {};
  var lightest = null;
  var heaviest = null;
  var playerHave = 0;
  var support = { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0, "6": 0, "7": 0 };
  var best = { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0, "6": 0, "7": 0 };
  var timeHave = 0;
  var timeCounts = {};
  var myHist = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  var bggCounts = {};
  var bggTop = [];
  var myTop = [];
  var pickerHave = 0;
  var mechanicCounts = {};
  var kindCounts = {};
  var shared = 0;
  var only = 0;
  WEIGHT_BANDS.forEach(function (row) { weightCounts[row[0]] = 0; });
  TIME_BUCKETS.forEach(function (row) { timeCounts[row[0]] = 0; });

  owned.forEach(function (game) {
    var exps = Array.isArray(game.expansions) ? game.expansions.length : 0;
    expansions += exps;
    if (hasRulebook(game)) rulebook += 1;
    if (hasTeachingScript(game)) teaching += 1;
    if (hasHowToPlay(game)) video += 1;
    var mineRating = myRatingOf(game, overrides);
    var mineBucket = ratingBucket(mineRating);
    if (mineBucket) {
      myHave += 1;
      myHist[mineBucket] += 1;
      myTop.push({ slug: game.slug, name: game.name || game.slug, rating: mineBucket });
    }
    if (hasGroupRating(game, ratings, memberIds, overrides)) groupHave += 1;
    var half = bggHalf(game.bggRating);
    if (half) {
      bggHave += 1;
      bggCounts[half] = (bggCounts[half] || 0) + 1;
    }
    var rank = bggRankOf(game);
    if (rank) bggTop.push({ slug: game.slug, name: game.name || game.slug, rank: rank });

    var year = plausibleYear(game.year);
    if (!year) yearSkipped += 1;
    else {
      var decade = Math.floor(year / 10) * 10;
      decades[decade] = (decades[decade] || 0) + 1;
      var yearRow = { slug: game.slug, name: game.name || game.slug, year: year };
      if (!oldest || year < oldest.year || (year === oldest.year && byName(yearRow, oldest) < 0)) oldest = yearRow;
      if (!newest || year > newest.year || (year === newest.year && byName(yearRow, newest) < 0)) newest = yearRow;
    }

    var band = weightBand(game.weight);
    var weight = finiteWeight(game);
    if (band && weight != null) {
      weightHave += 1;
      weightCounts[band] += 1;
      var weightRow = { slug: game.slug, name: game.name || game.slug, weight: weight };
      if (!lightest || weight < lightest.weight || (weight === lightest.weight && byName(weightRow, lightest) < 0)) lightest = weightRow;
      if (!heaviest || weight > heaviest.weight || (weight === heaviest.weight && byName(weightRow, heaviest) < 0)) heaviest = weightRow;
    }

    var span = playerSpan(game.players);
    if (span) {
      playerHave += 1;
      ["1", "2", "3", "4", "5", "6", "7"].forEach(function (pick) {
        if (countIncluded(span, pick)) support[pick] += 1;
      });
    }
    var bestSpan = playerSpan(game.playerPoll && game.playerPoll.best);
    if (bestSpan) {
      ["1", "2", "3", "4", "5", "6", "7"].forEach(function (pick) {
        if (countIncluded(bestSpan, pick)) best[pick] += 1;
      });
    }

    var minutes = playMinutes(game, 0);
    if (minutes) {
      timeHave += 1;
      TIME_BUCKETS.forEach(function (row) {
        if (timeHits(minutes, row[0])) timeCounts[row[0]] += 1;
      });
    }

    if (game.picker && typeof game.picker === "object") {
      pickerHave += 1;
      var mechanic = game.picker.mechanic ? String(game.picker.mechanic).trim() : "";
      if (mechanic) mechanicCounts[mechanic] = (mechanicCounts[mechanic] || 0) + 1;
      var kinds = Array.isArray(game.picker.kinds) ? game.picker.kinds : [];
      kinds.forEach(function (kind) {
        var id = String(kind || "").trim();
        if (id) kindCounts[id] = (kindCounts[id] || 0) + 1;
      });
    }

    var owners = Array.isArray(game.owners) ? game.owners.length : 0;
    if (owners > 1) shared += 1;
    else if (owners === 1) only += 1;
  });

  myTop.sort(function (a, b) {
    if (b.rating !== a.rating) return b.rating - a.rating;
    return byName(a, b);
  });
  bggTop.sort(function (a, b) {
    if (a.rank !== b.rank) return a.rank - b.rank;
    return byName(a, b);
  });

  var decadeRows = Object.keys(decades).map(function (key) {
    var start = Number(key);
    return { decade: start, label: start + "s", count: decades[start] };
  }).sort(function (a, b) { return a.decade - b.decade; });

  var halfKeys = Object.keys(bggCounts).map(Number).sort(function (a, b) { return a - b; });
  var bggRows = [];
  if (halfKeys.length) {
    var cursor = halfKeys[0];
    var lastHalf = halfKeys[halfKeys.length - 1];
    var guard = 0;
    while (cursor <= lastHalf + 1e-9 && guard < 40) {
      var rounded = Math.round(cursor * 2) / 2;
      bggRows.push({ half: rounded, label: rounded.toFixed(1), count: bggCounts[rounded] || 0 });
      cursor = Math.round((rounded + 0.5) * 2) / 2;
      guard += 1;
    }
  }

  var kindLabels = {};
  KIND_ROWS.forEach(function (row) { kindLabels[row[0]] = row[1]; });
  var kindRows = KIND_ROWS.filter(function (row) { return kindCounts[row[0]]; }).map(function (row) {
    return { id: row[0], label: row[1], count: kindCounts[row[0]] };
  });
  Object.keys(kindCounts).sort().forEach(function (id) {
    if (kindLabels[id]) return;
    kindRows.push({ id: id, label: id, count: kindCounts[id] });
  });

  var mechanicRows = Object.keys(mechanicCounts).map(function (label) {
    return { label: label, slug: mechanicSlug(label), count: mechanicCounts[label] };
  }).sort(function (a, b) {
    return a.label.localeCompare(b.label, undefined, { sensitivity: "base" });
  });

  var notRated = myOwnedGames(games).filter(function (game) {
    return !ratingBucket(myRatingOf(game, overrides));
  }).map(function (game) {
    return { slug: game.slug, name: game.name || game.slug };
  }).sort(byName);

  return {
    view: mode,
    games: total,
    preordered: (games || []).filter(function (game) {
      return game && inCollectionView(game, mode) && isPreordered(game);
    }).length,
    expansions: expansions,
    rulebook: { have: rulebook, of: total, line: coverageLine(rulebook, total) },
    teachingScript: { have: teaching, of: total, line: coverageLine(teaching, total) },
    howToPlayVideo: { have: video, of: total, line: coverageLine(video, total) },
    myRating: { have: myHave, of: total, line: coverageLine(myHave, total) },
    groupRating: { have: groupHave, of: total, line: coverageLine(groupHave, total) },
    bggRating: { have: bggHave, of: total, line: coverageLine(bggHave, total) },
    years: {
      skipped: yearSkipped,
      decades: decadeRows,
      oldest: oldest,
      newest: newest,
      line: coverageLine(total - yearSkipped, total)
    },
    weight: {
      have: weightHave,
      of: total,
      line: coverageLine(weightHave, total),
      bands: WEIGHT_BANDS.map(function (row) {
        return { id: row[0], label: row[1], count: weightCounts[row[0]] };
      }),
      lightest: lightest,
      heaviest: heaviest
    },
    players: {
      have: playerHave,
      of: total,
      line: coverageLine(playerHave, total),
      counts: ["1", "2", "3", "4", "5", "6", "7"].map(function (pick) {
        return {
          count: pick,
          label: pick === "7" ? "7+" : pick,
          support: support[pick],
          best: best[pick]
        };
      })
    },
    time: {
      have: timeHave,
      of: total,
      line: coverageLine(timeHave, total),
      buckets: TIME_BUCKETS.map(function (row) {
        return { id: row[0], label: row[1], count: timeCounts[row[0]] };
      })
    },
    ratings: {
      my: myHist,
      myHave: myHave,
      bgg: bggRows,
      bggHave: bggHave,
      bggTop: bggTop.slice(0, 5),
      myTop: myTop.slice(0, 5),
      groupHave: groupHave,
      groupOf: total,
      groupLine: coverageLine(groupHave, total)
    },
    mechanics: {
      have: pickerHave,
      of: total,
      line: coverageLine(pickerHave, total),
      mechanics: mechanicRows,
      kinds: kindRows
    },
    notRated: notRated,
    overlap: {
      shared: shared,
      only: only,
      sharedLine: shared + " games are owned by more than one person",
      onlyLine: only + " games are owned by only one person"
    }
  };
}

function laterDate(a, b) {
  if (!a) return b || "";
  if (!b) return a;
  return a > b ? a : b;
}

function earlierDate(a, b) {
  if (!a) return b || "";
  if (!b) return a;
  return a < b ? a : b;
}

function cleanText(value, max) {
  var text = String(value == null ? "" : value);
  var i;
  for (i = 0; i < text.length; i++) {
    var code = text.charCodeAt(i);
    if (code < 32 || code === 127) return "";
  }
  text = text.trim().replace(/\s+/g, " ");
  if (!text) return "";
  if (text.length > max) text = text.slice(0, max).trim();
  return text;
}

function isoDate(value) {
  var text = String(value == null ? "" : value).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return "";
  var month = Number(text.slice(5, 7));
  var day = Number(text.slice(8, 10));
  if (month < 1 || month > 12 || day < 1 || day > 31) return "";
  return text;
}

function wholeNumber(value) {
  if (typeof value !== "number" || !isFinite(value) || Math.floor(value) !== value) return null;
  return value;
}

export function applyMoonrakersAlias(plays) {
  var src = plays && typeof plays === "object" ? plays : {};
  var games = Array.isArray(src.games) ? src.games.map(function (row) {
    return { bggId: row.bggId, plays: row.plays, lastPlayed: row.lastPlayed || "" };
  }) : [];
  var aliases = Array.isArray(src.aliasesApplied) ? src.aliasesApplied.map(function (row) {
    return {
      fromBggId: row.fromBggId,
      toBggId: row.toBggId,
      playsMoved: row.playsMoved,
      reason: row.reason || ""
    };
  }) : [];
  var merged = {};
  var order = [];
  games.forEach(function (row) {
    var id = row.bggId;
    if (!merged[id]) {
      merged[id] = { bggId: id, plays: 0, lastPlayed: "" };
      order.push(id);
    }
    merged[id].plays += row.plays;
    merged[id].lastPlayed = laterDate(merged[id].lastPlayed, row.lastPlayed);
  });
  var from = merged[MOONRAKERS_FROM];
  var moved = from ? from.plays : 0;
  if (from) {
    if (!merged[MOONRAKERS_TO]) {
      merged[MOONRAKERS_TO] = { bggId: MOONRAKERS_TO, plays: 0, lastPlayed: "" };
      order.push(MOONRAKERS_TO);
    }
    merged[MOONRAKERS_TO].plays += from.plays;
    merged[MOONRAKERS_TO].lastPlayed = laterDate(merged[MOONRAKERS_TO].lastPlayed, from.lastPlayed);
    delete merged[MOONRAKERS_FROM];
  }
  var nextGames = [];
  order.forEach(function (id) {
    if (merged[id]) nextGames.push(merged[id]);
  });
  var found = false;
  aliases = aliases.map(function (row) {
    if (row.fromBggId === MOONRAKERS_FROM && row.toBggId === MOONRAKERS_TO) {
      found = true;
      if (moved) return {
        fromBggId: row.fromBggId,
        toBggId: row.toBggId,
        playsMoved: moved,
        reason: row.reason || MOONRAKERS_REASON
      };
    }
    return row;
  });
  if (moved && !found && aliases.length < ALIAS_CAP) {
    aliases.push({
      fromBggId: MOONRAKERS_FROM,
      toBggId: MOONRAKERS_TO,
      playsMoved: moved,
      reason: MOONRAKERS_REASON
    });
  }
  return {
    playLogs: src.playLogs,
    aliasesApplied: aliases,
    games: nextGames
  };
}

export function normalizeStats(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  var asOf = isoDate(raw.asOf);
  if (!asOf || String(raw.asOf).length > 32) return null;
  var plays = raw.plays;
  var spend = raw.spend;
  if (!plays || typeof plays !== "object" || Array.isArray(plays)) return null;
  if (!spend || typeof spend !== "object" || Array.isArray(spend)) return null;
  var playLogs = wholeNumber(plays.playLogs);
  if (playLogs == null || playLogs < 0) return null;
  var aliasSrc = Array.isArray(plays.aliasesApplied) ? plays.aliasesApplied : null;
  var playSrc = Array.isArray(plays.games) ? plays.games : null;
  if (!aliasSrc || !playSrc) return null;
  if (aliasSrc.length > ALIAS_CAP || playSrc.length > PLAYS_CAP) return null;
  var aliases = [];
  var i;
  for (i = 0; i < aliasSrc.length; i++) {
    var alias = aliasSrc[i];
    if (!alias || typeof alias !== "object") continue;
    var fromId = wholeNumber(alias.fromBggId);
    var toId = wholeNumber(alias.toBggId);
    var moved = wholeNumber(alias.playsMoved);
    var reason = cleanText(alias.reason, 200);
    if (fromId == null || fromId <= 0 || toId == null || toId <= 0 || moved == null || moved < 0 || !reason) continue;
    aliases.push({ fromBggId: fromId, toBggId: toId, playsMoved: moved, reason: reason });
  }
  var playRows = [];
  for (i = 0; i < playSrc.length; i++) {
    var play = playSrc[i];
    if (!play || typeof play !== "object") continue;
    var bggId = wholeNumber(play.bggId);
    var count = wholeNumber(play.plays);
    if (bggId == null || bggId <= 0 || count == null || count < 0) continue;
    var last = play.lastPlayed == null || play.lastPlayed === "" ? "" : isoDate(play.lastPlayed);
    if (play.lastPlayed != null && play.lastPlayed !== "" && !last) continue;
    playRows.push({ bggId: bggId, plays: count, lastPlayed: last });
  }
  var currency = cleanText(spend.currency, 8);
  if (!currency) return null;
  var spendSrc = Array.isArray(spend.games) ? spend.games : null;
  if (!spendSrc || spendSrc.length > SPEND_CAP) return null;
  var spendRows = [];
  for (i = 0; i < spendSrc.length; i++) {
    var row = spendSrc[i];
    if (!row || typeof row !== "object") continue;
    var price = typeof row.price === "number" ? row.price : NaN;
    if (!isFinite(price) || price < 0) continue;
    var name = row.name == null || row.name === "" ? "" : cleanText(row.name, 120);
    if (row.name != null && row.name !== "" && !name) continue;
    var id = row.bggId == null || row.bggId === "" ? 0 : wholeNumber(row.bggId);
    if (row.bggId != null && row.bggId !== "" && (id == null || id <= 0)) continue;
    var acquired = row.acquired == null || row.acquired === "" ? "" : isoDate(row.acquired);
    if (row.acquired != null && row.acquired !== "" && !acquired) continue;
    if (!id && !name) continue;
    var kept = { name: name, price: Math.round(price * 100) / 100 };
    if (id) kept.bggId = id;
    if (acquired) kept.acquired = acquired;
    spendRows.push(kept);
  }
  var normalized = applyMoonrakersAlias({
    playLogs: playLogs,
    aliasesApplied: aliases,
    games: playRows
  });
  return {
    asOf: asOf,
    plays: normalized,
    spend: { currency: currency, games: spendRows }
  };
}

export function sameStats(a, b) {
  if (!a || !b) return false;
  return JSON.stringify(a) === JSON.stringify(b);
}

export function sumPlays(plays) {
  var total = 0;
  var games = plays && Array.isArray(plays.games) ? plays.games : [];
  games.forEach(function (row) { total += row.plays || 0; });
  return total;
}

export function formatMoney(amount, currency) {
  var n = Number(amount);
  if (!isFinite(n)) return "";
  var text = (Math.round(n * 100) / 100).toFixed(2);
  if (!currency || currency === "USD") return "$" + text;
  return text + " " + currency;
}

export function formatDate(iso) {
  var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  if (!match) return "";
  var month = MONTHS[parseInt(match[2], 10) - 1];
  var day = parseInt(match[3], 10);
  if (!month || !day) return "";
  return month + " " + day + ", " + match[1];
}

export function previewFrom(doc) {
  if (!doc) return null;
  var sum = sumPlays(doc.plays);
  var rows = doc.spend && Array.isArray(doc.spend.games) ? doc.spend.games : [];
  var cents = 0;
  rows.forEach(function (row) { cents += Math.round(Number(row.price) * 100); });
  return {
    playLogs: doc.plays.playLogs,
    playGames: doc.plays.games.length,
    playSum: sum,
    spendRows: rows.length,
    grand: cents / 100,
    currency: doc.spend.currency
  };
}

function plural(count, one, many) {
  return count + " " + (count === 1 ? one : many);
}

export function previewText(preview) {
  if (!preview) return "";
  return plural(preview.playLogs, "play log", "play logs") + ". " +
    plural(preview.playGames, "game", "games") + " with logged plays. " +
    plural(preview.spendRows, "spend row", "spend rows") + ". " +
    formatMoney(preview.grand, preview.currency) +
    " total. Saving replaces any play and spend data already imported.";
}

export function playsTotalText(sum, logs) {
  if (logs != null && Number(logs) !== sum) return sum + " plays (" + logs + " play logs).";
  return sum + " plays.";
}

function foldName(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}

export function groupSpend(rows) {
  var list = Array.isArray(rows) ? rows : [];
  var groups = {};
  var order = [];
  var yearlyMap = {};
  var unknown = 0;
  var grand = 0;
  list.forEach(function (row) {
    var cents = Math.round(Number(row.price) * 100);
    if (!isFinite(cents)) return;
    grand += cents;
    var year = row.acquired ? row.acquired.slice(0, 4) : "";
    if (!year) unknown += cents;
    else yearlyMap[year] = (yearlyMap[year] || 0) + cents;
    var key = row.bggId ? "id:" + row.bggId : "name:" + foldName(row.name);
    if (!groups[key]) {
      groups[key] = {
        bggId: row.bggId || 0,
        name: row.name || "",
        cents: 0,
        acquired: "",
        purchases: 0
      };
      order.push(key);
    }
    var group = groups[key];
    group.cents += cents;
    group.purchases += 1;
    if (!group.name && row.name) group.name = row.name;
    if (row.acquired) group.acquired = earlierDate(group.acquired, row.acquired);
  });
  var yearly = Object.keys(yearlyMap).sort().map(function (year) {
    return { year: year, label: year, total: yearlyMap[year] / 100 };
  });
  if (unknown) yearly.push({ year: "", label: DATE_UNKNOWN, total: unknown / 100 });
  return {
    grand: grand / 100,
    yearly: yearly,
    groups: order.map(function (key) {
      var group = groups[key];
      return {
        bggId: group.bggId,
        name: group.name,
        price: group.cents / 100,
        acquired: group.acquired,
        purchases: group.purchases
      };
    })
  };
}

export function playIndex(plays) {
  var map = {};
  var games = plays && Array.isArray(plays.games) ? plays.games : [];
  games.forEach(function (row) {
    if (!row || !row.bggId) return;
    map[row.bggId] = row;
  });
  return map;
}

export function shelfOfShame(games, plays) {
  var index = playIndex(plays);
  return myOwnedGames(games).filter(function (game) {
    var id = numericId(game.bggId);
    var row = id ? index[id] : null;
    return !(row && row.plays > 0);
  }).map(function (game) {
    return { slug: game.slug, name: game.name || game.slug, bggId: numericId(game.bggId) };
  }).sort(byName);
}

export function playedMineCount(games, plays) {
  var index = playIndex(plays);
  var count = 0;
  myOwnedGames(games).forEach(function (game) {
    var id = numericId(game.bggId);
    var row = id ? index[id] : null;
    if (row && row.plays > 0) count += 1;
  });
  return count;
}

export function pricedMineCount(games, spendGames) {
  var ids = {};
  (spendGames || []).forEach(function (row) {
    if (row && row.bggId) ids[row.bggId] = true;
  });
  var count = 0;
  myOwnedGames(games).forEach(function (game) {
    var id = numericId(game.bggId);
    if (id && ids[id]) count += 1;
  });
  return count;
}

export function catalogById(games) {
  var map = {};
  (games || []).forEach(function (game) {
    var id = numericId(game && game.bggId);
    if (id && !map[id]) map[id] = game;
  });
  return map;
}

export function missingPlayLabel(id) {
  return "BGG id " + id + ", not on BGQuick yet";
}
