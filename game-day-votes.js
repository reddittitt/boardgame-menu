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

  function parsePicks(raw, known) {
    var parts;
    if (Object.prototype.toString.call(raw) === "[object Array]") parts = raw;
    else parts = String(raw == null ? "" : raw).split(",");
    var seen = {};
    var next = [];
    var i;
    for (i = 0; i < parts.length; i++) {
      if (next.length >= PICKS_MAX) break;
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

  function parseVotesPayload(payload, known) {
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
        var picks = parsePicks(row.picks, known);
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

  function withParsed(payload, eventId) {
    var parsed = parseVotesPayload(payload);
    parsed.ok = true;
    parsed.eventId = payload && payload.eventId ? String(payload.eventId) : eventId;
    return parsed;
  }

  function loadVotes(fetchFn, endpoint, eventId, known) {
    var url = votesUrl(endpoint, eventId);
    if (!url) return Promise.resolve({ ok: false, error: "Voting isn't open yet." });
    return callFetch(fetchFn, url, { method: "GET", cache: "no-store", credentials: "omit" }).then(function (res) {
      return readBody(res, "Votes couldn't be loaded.");
    }).then(function (payload) {
      if (!payload || payload.ok === false) {
        return { ok: false, error: (payload && payload.error) || "Votes couldn't be loaded." };
      }
      var parsed = parseVotesPayload(payload, known);
      parsed.ok = true;
      parsed.eventId = payload.eventId ? String(payload.eventId) : String(eventId || "");
      return parsed;
    }).catch(function () {
      return { ok: false, error: "Votes couldn't be loaded." };
    });
  }

  function postVote(fetchFn, endpoint, payload, fallback) {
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
      if (!data || data.ok === false) return { ok: false, error: (data && data.error) || fallback };
      return withParsed(data, payload.eventId);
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
    if (rawPickCount(source.picks) > PICKS_MAX) return Promise.resolve({ ok: false, error: "Pick up to 8 games." });
    var picks = parsePicks(source.picks);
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
    }, "That didn't save. Check the connection and try again.");
  }

  var POLL_BASE_MS = 30000;
  var POLL_MAX_MS = 120000;
  var VISIBLE_FRESH_MS = 2000;

  function nextPollDelay(failures) {
    var n = Number(failures);
    if (!isFinite(n) || n < 0) n = 0;
    n = Math.floor(n);
    var delay = POLL_BASE_MS;
    var i;
    for (i = 0; i < n; i++) {
      if (delay >= POLL_MAX_MS) return POLL_MAX_MS;
      delay = delay * 2;
    }
    if (delay > POLL_MAX_MS) return POLL_MAX_MS;
    return delay;
  }

  function pollRetryNote(delayMs) {
    if (Number(delayMs) >= POLL_MAX_MS) return "Couldn't refresh. Trying again in a couple of minutes.";
    return "Couldn't refresh. Trying again in a minute.";
  }

  function updatedAgoLabel(elapsedMs) {
    var elapsed = Number(elapsedMs);
    if (!isFinite(elapsed) || elapsed < 0) elapsed = 0;
    var sec = Math.floor(elapsed / 1000);
    if (sec < 10) return "Updated just now.";
    if (sec < 60) return "Updated " + sec + " seconds ago.";
    var min = Math.floor(sec / 60);
    if (min < 60) return min === 1 ? "Updated 1 minute ago." : "Updated " + min + " minutes ago.";
    var hr = Math.floor(min / 60);
    return hr === 1 ? "Updated 1 hour ago." : "Updated " + hr + " hours ago.";
  }

  /* closesAt is an America/New_York wall time, YYYY-MM-DDTHH:mm, not a UTC instant. */
  function closesAtMillis(closesAt) {
    var text = String(closesAt || "").trim();
    var match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(text);
    if (!match) return null;
    var year = Number(match[1]);
    var month = Number(match[2]);
    var day = Number(match[3]);
    var hour = Number(match[4]);
    var minute = Number(match[5]);
    var second = match[6] ? Number(match[6]) : 0;
    if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 59) return null;
    var target = match[1] + "-" + match[2] + "-" + match[3] + " " + match[4] + ":" + match[5];
    var utc = Date.UTC(year, month - 1, day, hour, minute, second);
    var fmt;
    try {
      fmt = new Intl.DateTimeFormat("en-US", {
        timeZone: "America/New_York",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
      });
    } catch (e) {
      return null;
    }
    function wall(ms) {
      var bag = {};
      fmt.formatToParts(new Date(ms)).forEach(function (part) {
        if (part.type !== "literal") bag[part.type] = part.value;
      });
      var h = bag.hour === "24" ? "00" : bag.hour;
      return bag.year + "-" + bag.month + "-" + bag.day + " " + h + ":" + bag.minute;
    }
    var i;
    for (i = 0; i < 4; i++) {
      var shown = wall(utc);
      if (shown === target) return utc;
      var shownMatch = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(shown);
      if (!shownMatch) return null;
      var shownUtc = Date.UTC(Number(shownMatch[1]), Number(shownMatch[2]) - 1, Number(shownMatch[3]), Number(shownMatch[4]), Number(shownMatch[5]), second);
      var targetUtc = Date.UTC(year, month - 1, day, hour, minute, second);
      utc += targetUtc - shownUtc;
    }
    return wall(utc) === target ? utc : null;
  }

  function clockReachedClose(closesAt, nowMs) {
    var at = closesAtMillis(closesAt);
    var now = Number(nowMs);
    if (at == null || !isFinite(now)) return false;
    return now >= at;
  }

  function visibleRefreshDue(lastMs, nowMs) {
    var last = Number(lastMs);
    var now = Number(nowMs);
    if (!isFinite(last) || last <= 0) return true;
    if (!isFinite(now)) return true;
    return (now - last) > VISIBLE_FRESH_MS;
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
    }, "That didn't save. Check the connection and try again.");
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
    saveVote: saveVote,
    clearVote: clearVote,
    POLL_BASE_MS: POLL_BASE_MS,
    POLL_MAX_MS: POLL_MAX_MS,
    VISIBLE_FRESH_MS: VISIBLE_FRESH_MS,
    nextPollDelay: nextPollDelay,
    pollRetryNote: pollRetryNote,
    updatedAgoLabel: updatedAgoLabel,
    closesAtMillis: closesAtMillis,
    clockReachedClose: clockReachedClose,
    visibleRefreshDue: visibleRefreshDue
  };
})(this);
