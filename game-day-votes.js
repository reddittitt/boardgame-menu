/* Game Day votes. Pure helpers plus a fetch wrapper.
   Nothing here touches the network or storage unless a caller passes it in.
   Loaded by game-day.html. Callers pass fetch and storage in. */
(function (root) {
  var KEY_NAME = "bgq-gameday-key";
  var NAME_MAX = 24;
  var PICKS_MAX = 8;
  var SLUG_MAX = 80;

  function cleanVoterName(raw) {
    var name = String(raw || "").replace(/\s+/g, " ").trim();
    if (!name) return "";
    if (name.length > NAME_MAX) name = name.slice(0, NAME_MAX).trim();
    return name;
  }

  function endpointOpen(url) {
    var u = String(url || "").trim();
    if (!u || /PASTE|REPLACE|YOUR_/i.test(u)) return false;
    if (/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec\/?$/.test(u)) return true;
    if (/^http:\/\/(127\.0\.0\.1|localhost):\d+\/exec\/?$/.test(u)) return true;
    return false;
  }

  function looksLikePhone(text) {
    var digits = String(text || "").replace(/\D/g, "");
    if (digits.length >= 10) return true;
    if (/\(\d{3}\)/.test(text)) return true;
    if (/\d{3}[-.\s]\d{3}[-.\s]\d{4}/.test(text)) return true;
    return false;
  }

  function voteNamePrefixProblem(text) {
    var first = String(text == null ? "" : text).charAt(0);
    if (first === "=" || first === "+" || first === "-" || first === "@" || first === "\t" || first === "\r") {
      return "That text isn't allowed.";
    }
    return "";
  }

  function voterNameProblem(name) {
    var raw = String(name == null ? "" : name);
    var prefix = voteNamePrefixProblem(raw);
    if (prefix) return prefix;
    var cleaned = cleanVoterName(raw);
    prefix = voteNamePrefixProblem(cleaned);
    if (prefix) return prefix;
    if (!cleaned) return "Enter your first name.";
    if (cleaned.length > NAME_MAX) return "That text is too long.";
    if (cleaned.indexOf("@") !== -1 || /mailto:/i.test(cleaned)) return "Leave out email addresses.";
    if (looksLikePhone(cleaned)) return "Leave out phone numbers.";
    if (/[<>]/.test(cleaned) || /^[=+]/.test(cleaned)) return "That text isn't allowed.";
    if (!/[A-Za-z]/.test(cleaned) && !/[^\u0000-\u007f]/.test(cleaned)) return "Use letters in that name.";
    return "";
  }

  function resolvePickCap(max) {
    if (max == null || max === "") return PICKS_MAX;
    var n = Number(max);
    if (!isFinite(n) || n < 1) return PICKS_MAX;
    n = Math.floor(n);
    if (n > 100) n = 100;
    return n;
  }

  function picksCapMessage(cap) {
    if (cap === PICKS_MAX) return "Pick up to 8 games.";
    return "Pick up to " + cap + " games.";
  }

  function parsePicks(raw, known, max) {
    var cap = resolvePickCap(max);
    var parts;
    if (Object.prototype.toString.call(raw) === "[object Array]") parts = raw;
    else parts = String(raw == null ? "" : raw).split(",");
    var seen = {};
    var next = [];
    var i;
    for (i = 0; i < parts.length; i++) {
      if (next.length >= cap) break;
      var slug = String(parts[i] == null ? "" : parts[i]).trim().toLowerCase();
      if (!slug || seen[slug]) continue;
      if (slug.length > SLUG_MAX || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) continue;
      if (typeof known === "function" && !known(slug)) continue;
      seen[slug] = true;
      next.push(slug);
    }
    return next;
  }

  function rawPickCount(raw) {
    if (Object.prototype.toString.call(raw) === "[object Array]") return raw.length;
    if (raw == null || raw === "") return 0;
    if (typeof raw !== "string") return 0;
    var parts = raw.split(",");
    var n = 0;
    var i;
    for (i = 0; i < parts.length; i++) {
      if (String(parts[i] || "").trim()) n += 1;
    }
    return n;
  }

  function votesUrl(endpoint, eventId) {
    var base = String(endpoint || "").trim();
    var bare = base.split("?")[0];
    if (!endpointOpen(bare)) return "";
    var join = base.indexOf("?") === -1 ? "?" : "&";
    return base + join + "event=" + encodeURIComponent(eventId) + "&view=votes";
  }

  function parseVotesPayload(payload, known, max) {
    var source = payload && Object.prototype.toString.call(payload.votes) === "[object Array]" ? payload.votes : null;
    var votes = [];
    var i;
    if (source) {
      for (i = 0; i < source.length; i++) {
        var row = source[i];
        if (!row || typeof row !== "object") continue;
        var id = String(row.id || "");
        if (!/^[a-f0-9]{32}$/.test(id)) continue;
        var name = cleanVoterName(row.name);
        if (!name) continue;
        var picks = parsePicks(row.picks, known, max);
        if (!picks.length) continue;
        votes.push({ id: id, name: name, picks: picks });
      }
    }
    return {
      ready: !!source,
      open: !!(payload && payload.open),
      closesAt: payload && payload.closesAt ? String(payload.closesAt) : "",
      closesLabel: payload && payload.closesLabel ? String(payload.closesLabel) : "",
      votes: votes
    };
  }

  function tally(votes, nameOf) {
    var by = {};
    var order = [];
    var list = Object.prototype.toString.call(votes) === "[object Array]" ? votes : [];
    var i;
    for (i = 0; i < list.length; i++) {
      var vote = list[i];
      var picks = vote && vote.picks ? vote.picks : [];
      var j;
      for (j = 0; j < picks.length; j++) {
        var slug = String(picks[j] || "");
        if (!slug) continue;
        if (!by[slug]) {
          by[slug] = { slug: slug, count: 0, names: [] };
          order.push(slug);
        }
        by[slug].count += 1;
        by[slug].names.push(vote.name);
      }
    }
    var rows = [];
    for (i = 0; i < order.length; i++) rows.push(by[order[i]]);
    rows.sort(function (a, b) {
      if (b.count !== a.count) return b.count - a.count;
      var an = typeof nameOf === "function" ? nameOf(a.slug) : a.slug;
      var bn = typeof nameOf === "function" ? nameOf(b.slug) : b.slug;
      var byName = String(an || "").localeCompare(String(bn || ""), undefined, { sensitivity: "base" });
      if (byName) return byName;
      if (a.slug < b.slug) return -1;
      if (a.slug > b.slug) return 1;
      return 0;
    });
    return rows;
  }

  function storageGet(storage, name) {
    try {
      var value = storage.getItem(name);
      return value == null ? "" : String(value);
    } catch (e) {
      return "";
    }
  }

  function storageSet(storage, name, value) {
    try { storage.setItem(name, value); } catch (e) {}
  }

  function storageRemove(storage, name) {
    try { storage.removeItem(name); } catch (e) {}
  }

  function randomId() {
    var cryptoObj = root && root.crypto;
    var out = "";
    var i;
    if (cryptoObj && typeof cryptoObj.getRandomValues === "function" && typeof root.Uint8Array === "function") {
      var bytes = new root.Uint8Array(16);
      cryptoObj.getRandomValues(bytes);
      for (i = 0; i < bytes.length; i++) {
        var hex = bytes[i].toString(16);
        out += hex.length < 2 ? "0" + hex : hex;
      }
      return out;
    }
    for (i = 0; i < 32; i++) out += Math.floor(Math.random() * 16).toString(16);
    return out;
  }

  function deviceKey(storage) {
    var key = storageGet(storage, KEY_NAME);
    if (/^[a-f0-9]{32}$/.test(key)) return key;
    key = randomId();
    storageSet(storage, KEY_NAME, key);
    return key;
  }

  function voteStorageName(eventId) {
    return "bgq-gameday-vote-" + eventId;
  }

  function storedVoteId(storage, eventId) {
    var id = storageGet(storage, voteStorageName(eventId));
    return /^[a-f0-9]{32}$/.test(id) ? id : "";
  }

  function rememberVote(storage, eventId, id) {
    if (!/^[a-f0-9]{32}$/.test(String(id || ""))) return;
    storageSet(storage, voteStorageName(eventId), String(id));
  }

  function forgetVote(storage, eventId) {
    storageRemove(storage, voteStorageName(eventId));
  }

  function readBody(res, fallback) {
    if (!res || typeof res.text !== "function") return Promise.resolve({ ok: false, error: fallback });
    return res.text().then(function (text) {
      try { return JSON.parse(text); }
      catch (e) { return { ok: false, error: fallback }; }
    });
  }

  function callFetch(fetchFn, url, options) {
    return Promise.resolve().then(function () {
      return fetchFn(url, options);
    });
  }

  function withParsed(payload, eventId, picksMax) {
    var parsed = parseVotesPayload(payload, null, picksMax);
    parsed.ok = true;
    parsed.eventId = payload && payload.eventId ? String(payload.eventId) : eventId;
    return parsed;
  }

  function loadVotes(fetchFn, endpoint, eventId, known, picksMax) {
    var url = votesUrl(endpoint, eventId);
    if (!url) return Promise.resolve({ ok: false, error: "Voting isn't open yet." });
    return callFetch(fetchFn, url, { method: "GET", cache: "no-store", credentials: "omit" }).then(function (res) {
      return readBody(res, "Votes couldn't be loaded.");
    }).then(function (payload) {
      if (!payload || payload.ok === false) {
        return { ok: false, error: (payload && payload.error) || "Votes couldn't be loaded." };
      }
      var parsed = parseVotesPayload(payload, known, picksMax);
      parsed.ok = true;
      parsed.eventId = payload.eventId ? String(payload.eventId) : String(eventId || "");
      return parsed;
    }).catch(function () {
      return { ok: false, error: "Votes couldn't be loaded." };
    });
  }

  var UNCONFIRMED_VOTE = "We couldn't confirm your vote saved. Please try again in a minute.";

  function confirmSaved(result, id, name) {
    if (!result || result.ok !== true) return false;
    var votes = result.votes || [];
    var wantedId = String(id || "");
    var wantedName = cleanVoterName(name).toLowerCase();
    var i;
    for (i = 0; i < votes.length; i++) {
      var row = votes[i] || {};
      if (wantedId && String(row.id || "") === wantedId) return true;
      var rowName = cleanVoterName(row.name).toLowerCase();
      if (wantedName && rowName === wantedName) return true;
    }
    return false;
  }

  function unconfirmedVote() {
    return { ok: false, error: UNCONFIRMED_VOTE, unconfirmed: true };
  }

  function postVote(fetchFn, endpoint, payload, fallback, picksMax) {
    var url = String(endpoint || "").trim();
    if (!endpointOpen(url)) return Promise.resolve({ ok: false, error: "Voting isn't open yet." });
    return callFetch(fetchFn, url, {
      method: "POST",
      cache: "no-store",
      credentials: "omit",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: JSON.stringify(payload)
    }).then(function (res) {
      return readBody(res, fallback);
    }).then(function (data) {
      if (!data || data.ok !== true) return { ok: false, error: (data && data.error) || fallback };
      return withParsed(data, payload.eventId, picksMax);
    }).catch(function () {
      return { ok: false, error: fallback };
    });
  }

  function validEventId(eventId) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(eventId)) return false;
    var parts = eventId.split("-");
    var year = Number(parts[0]);
    var month = Number(parts[1]);
    var day = Number(parts[2]);
    if (year < 2020 || year > 2100) return false;
    var dt = new Date(Date.UTC(year, month - 1, day));
    return dt.getUTCFullYear() === year && dt.getUTCMonth() === month - 1 && dt.getUTCDate() === day;
  }

  function saveVote(fetchFn, endpoint, body) {
    var source = body && typeof body === "object" ? body : {};
    var eventId = String(source.eventId || "").trim();
    if (!validEventId(eventId)) return Promise.resolve({ ok: false, error: "Pick an event." });
    var nameError = voterNameProblem(source.name);
    if (nameError) return Promise.resolve({ ok: false, error: nameError });
    var name = cleanVoterName(source.name);
    var cap = resolvePickCap(source.picksMax);
    if (rawPickCount(source.picks) > cap) return Promise.resolve({ ok: false, error: picksCapMessage(cap) });
    var picks = parsePicks(source.picks, null, cap);
    if (!picks.length) return Promise.resolve({ ok: false, error: "Pick at least one game." });
    var editKey = String(source.editKey == null ? "" : source.editKey).trim();
    if (!/^[a-f0-9]{32}$/.test(editKey)) return Promise.resolve({ ok: false, error: "That update didn't make sense." });
    var id = String(source.id == null ? "" : source.id).trim();
    if (id && !/^[a-f0-9]{32}$/.test(id)) return Promise.resolve({ ok: false, error: "That update didn't make sense." });
    return postVote(fetchFn, endpoint, {
      op: "vote",
      eventId: eventId,
      id: id,
      editKey: editKey,
      name: name,
      picks: picks
    }, "That didn't save. Check the connection and try again.", cap).then(function (result) {
      if (!result || result.ok !== true) return result;
      if (confirmSaved(result, id, name)) return result;
      return loadVotes(fetchFn, endpoint, eventId, null, cap).then(function (loaded) {
        if (confirmSaved(loaded, id, name)) return loaded;
        return unconfirmedVote();
      });
    });
  }

  /* closesAt is an Eastern Time wall clock, "YYYY-MM-DDTHH:mm".
     Compare it in America/New_York. Never pass it to Date.parse. */
  function etWallMillis(wall) {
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

  function closesAtReached(closesAt, nowMs) {
    var at = etWallMillis(closesAt);
    if (at !== at) return false;
    var now = Number(nowMs);
    if (now !== now) return false;
    return now >= at;
  }

  function pollDelay(failures) {
    var n = Number(failures);
    if (!isFinite(n) || n < 0) n = 0;
    n = Math.floor(n);
    var delay = 30000;
    var i;
    for (i = 0; i < n && delay < 180000; i++) delay *= 2;
    if (delay > 180000) delay = 180000;
    return delay;
  }

  function updatedAgoText(ageMs) {
    var ms = Number(ageMs);
    if (!isFinite(ms) || ms < 0) ms = 0;
    var sec = Math.floor(ms / 1000);
    if (sec < 10) return "Updated just now.";
    if (sec < 60) return "Updated " + sec + (sec === 1 ? " second" : " seconds") + " ago.";
    var min = Math.floor(sec / 60);
    if (min < 60) return "Updated " + min + (min === 1 ? " minute" : " minutes") + " ago.";
    var hr = Math.floor(min / 60);
    return "Updated " + hr + (hr === 1 ? " hour" : " hours") + " ago.";
  }

  function clearVote(fetchFn, endpoint, body) {
    var source = body && typeof body === "object" ? body : {};
    var eventId = String(source.eventId || "").trim();
    if (!validEventId(eventId)) return Promise.resolve({ ok: false, error: "Pick an event." });
    var editKey = String(source.editKey == null ? "" : source.editKey).trim();
    var id = String(source.id == null ? "" : source.id).trim();
    if (!/^[a-f0-9]{32}$/.test(editKey) || !/^[a-f0-9]{32}$/.test(id)) {
      return Promise.resolve({ ok: false, error: "That update didn't make sense." });
    }
    return postVote(fetchFn, endpoint, {
      op: "unvote",
      eventId: eventId,
      id: id,
      editKey: editKey
    }, "That didn't save. Check the connection and try again.", resolvePickCap(source.picksMax)).then(function (result) {
      if (!result || result.ok !== true) return result;
      if (!confirmSaved(result, id, "")) return result;
      return loadVotes(fetchFn, endpoint, eventId, null, resolvePickCap(source.picksMax)).then(function (loaded) {
        if (loaded && loaded.ok === true && !confirmSaved(loaded, id, "")) return loaded;
        return unconfirmedVote();
      });
    });
  }

  root.GameDayVotes = {
    cleanVoterName: cleanVoterName,
    parsePicks: parsePicks,
    votesUrl: votesUrl,
    parseVotesPayload: parseVotesPayload,
    tally: tally,
    deviceKey: deviceKey,
    storedVoteId: storedVoteId,
    rememberVote: rememberVote,
    forgetVote: forgetVote,
    loadVotes: loadVotes,
    confirmSaved: confirmSaved,
    saveVote: saveVote,
    clearVote: clearVote,
    etWallMillis: etWallMillis,
    closesAtReached: closesAtReached,
    pollDelay: pollDelay,
    updatedAgoText: updatedAgoText
  };
})(this);
