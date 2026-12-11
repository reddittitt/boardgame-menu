/* Group play log for approved friends. Firestore is read only while a plays view is open. */
(function () {
  "use strict";

  var CACHE_MS = 5 * 60 * 1000;
  var core = null;
  var games = [];
  var coverFor = function () { return ""; };
  var hrefFor = function (slug) { return "#/game/" + slug; };
  var cache = null;
  var inflight = null;
  var statusText = "";
  var errorMessage = "";
  var dates = [];
  var datesReady = false;
  var editingId = "";
  var editingCreatedAt = null;
  var draftSlug = "";
  var draftBggId = "";
  var busy = false;
  var eventCtx = null;
  var eventKey = "";

  function el(tag, attrs, text) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        if (key === "className") node.className = attrs[key];
        else if (key === "hidden") node.hidden = !!attrs[key];
        else node.setAttribute(key, attrs[key]);
      });
    }
    if (text != null) node.textContent = text;
    return node;
  }

  function isPlays() {
    var raw = (window.location.hash || "").replace(/^#\/?/, "").split("?")[0];
    var first = (raw.split("/")[0] || "").toLowerCase();
    return first === "plays";
  }

  function eventFromHash() {
    var q = ((window.location.hash || "").split("?")[1]) || "";
    var id = "";
    try { id = new URLSearchParams(q).get("event") || ""; }
    catch (err) { id = ""; }
    return core && core.validDate(id) ? id : "";
  }

  function ensureStyles() {
    if (document.getElementById("plays-styles")) return;
    var style = document.createElement("style");
    style.id = "plays-styles";
    style.textContent = [
      ".plays-page,.plays-card,.gd-plays{min-width:0;max-width:100%;box-sizing:border-box;overflow-wrap:anywhere}",
      ".plays-page h1{margin:0 0 8px;font-size:1.6rem;color:var(--fg,#111)}",
      ".plays-page h2,.plays-card h2,.plays-card h3,.gd-plays h2{margin:0 0 8px;color:var(--fg,#111)}",
      ".plays-copy,.plays-empty,.plays-note{margin:0 0 12px;color:var(--fg,#111);line-height:1.4}",
      ".plays-note{color:var(--muted,#3a3a3a)}",
      ".plays-status{margin:0 0 12px;font-weight:650;color:var(--fg,#111)}",
      ".plays-status:empty{display:none}",
      ".plays-page button,.plays-page input,.plays-page select,.gd-plays button,.gd-plays a.plays-log-link{box-sizing:border-box;min-height:44px;font:inherit}",
      ".plays-page button,.gd-plays button{padding:8px 12px;border-radius:12px;border:1px solid var(--border,#dcdce6);background:var(--card,#fff);color:var(--fg,#111);cursor:pointer}",
      ".plays-page input,.plays-page select{width:100%;padding:8px 12px;border-radius:10px;border:1px solid var(--border,#dcdce6);background:var(--card,#fff);color:var(--fg,#111);font-size:16px}",
      ".plays-page button:focus-visible,.plays-page input:focus-visible,.plays-page select:focus-visible,.plays-page a:focus-visible,.gd-plays a:focus-visible,.gd-plays button:focus-visible{outline:3px solid var(--brand,#0b63ff);outline-offset:2px}",
      ".plays-accent{background:var(--fg,#111);color:var(--bg,#fff);border-color:var(--fg,#111)}",
      ".plays-form,.plays-list{display:flex;flex-direction:column;gap:12px;min-width:0}",
      ".plays-card{border:1px solid var(--border,#dcdce6);border-radius:16px;background:var(--card,#fff);color:var(--fg,#111);padding:12px}",
      ".plays-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;min-width:0}",
      ".plays-field{display:flex;flex-direction:column;gap:4px;min-width:0;font-weight:650}",
      ".plays-players-edit{display:flex;flex-direction:column;gap:8px;margin:8px 0}",
      ".plays-player-edit{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end;min-width:0}",
      ".plays-player-edit .plays-field{flex:1 1 140px}",
      ".plays-win{flex:0 0 auto;display:flex;align-items:center;gap:8px;min-height:44px;font-weight:650;white-space:nowrap;overflow-wrap:normal}",
      ".plays-player-name,.plays-winner,.plays-date{overflow-wrap:break-word;white-space:normal}",
      ".plays-suggest{display:flex;flex-direction:column;gap:4px;margin:4px 0 0;padding:0;list-style:none}",
      ".plays-suggest button{width:100%;text-align:left}",
      ".plays-card-top{display:flex;gap:12px;align-items:flex-start;min-width:0}",
      ".plays-date{margin:0;font-weight:750}",
      ".plays-cover{width:72px;height:96px;object-fit:cover;border-radius:8px;flex:0 0 auto;background:var(--border,#dcdce6)}",
      ".plays-cover-empty{display:inline-flex;align-items:center;justify-content:center;font-weight:750}",
      ".plays-card-copy{flex:1 1 120px;min-width:0}",
      ".plays-card-copy h3{overflow-wrap:anywhere}",
      ".plays-card-copy a{color:inherit}",
      ".plays-duration{margin:0;color:var(--muted,#3a3a3a)}",
      ".plays-people{display:flex;flex-direction:column;gap:8px;margin:12px 0 0;padding:0;list-style:none}",
      ".plays-player{display:flex;flex-wrap:wrap;align-items:center;gap:8px;min-width:0}",
      ".plays-avatar{width:36px;height:36px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;font-size:13px;font-weight:750;background:var(--border,#dcdce6);color:var(--fg,#111)}",
      ".plays-player-name{font-weight:650;min-width:0}",
      ".plays-winner{display:inline-flex;align-items:center;gap:4px;font-weight:750}",
      ".plays-track{flex:1 1 72px;min-width:48px;height:10px;border-radius:999px;background:var(--border,#dcdce6);overflow:hidden}",
      ".plays-fill{display:block;height:100%;background:var(--brand,#0b63ff)}",
      ".plays-score{min-width:2.5ch;text-align:right;font-variant-numeric:tabular-nums;font-weight:700}",
      ".plays-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}",
      ".plays-log-link{display:inline-flex;align-items:center;min-height:44px;padding:8px 0;color:var(--fg,#111)}",
      ".gd-plays .plays-card{margin-top:8px}",
      "@media (max-width:390px){.plays-cover{width:56px;height:74px}.plays-card-top{gap:8px}}",
      "@media (prefers-reduced-motion:reduce){.plays-page,.plays-page *,.gd-plays,.gd-plays *{transition:none !important;animation:none !important}}",
      ":root[data-theme=\"darkwood\"] .plays-card,:root[data-theme=\"darkwood\"] .gd-plays,:root[data-theme=\"darkwood\"] #gd-plays{",
      "--gd-wood-bg:#15100d;--gd-wood-card:#241812;--gd-wood-fg:#f1e7d8;--gd-wood-muted:#e4d5be;--gd-wood-border:#3a2920;--gd-wood-btn:#2f2018;--gd-wood-brand:#d1a15b;--gd-wood-accent:#e9b66a;",
      "--bg:var(--gd-wood-bg);--fg:var(--gd-wood-fg);--muted:var(--gd-wood-muted);--card:var(--gd-wood-card);--border:var(--gd-wood-border);--brand:var(--gd-wood-brand);--accent:var(--gd-wood-accent);",
      "background:var(--gd-wood-card);color:var(--gd-wood-fg);border-color:var(--gd-wood-border)}",
      ":root[data-theme=\"darkwood\"] .plays-card .plays-accent,:root[data-theme=\"darkwood\"] .gd-plays .plays-accent,:root[data-theme=\"darkwood\"] #gd-plays .plays-accent{background:#e9b66a;color:#15100d;border-color:#e9b66a}",
      ":root[data-theme=\"darkwood\"] .plays-card .plays-fill,:root[data-theme=\"darkwood\"] .gd-plays .plays-fill{background:var(--gd-wood-accent,#e9b66a)}"
    ].join("");
    document.head.appendChild(style);
  }

  function ensureCore() {
    if (core) return Promise.resolve(core);
    return import(new URL("plays-core.mjs", document.baseURI).href).then(function (mod) {
      core = mod;
      return core;
    });
  }

  function authStatus() {
    return window.BGQAuth && window.BGQAuth.status ? window.BGQAuth.status : "signed-out";
  }

  function whenAuth() {
    if (window.BGQAuth && window.BGQAuth.whenReady && typeof window.BGQAuth.whenReady.then === "function") {
      return window.BGQAuth.whenReady;
    }
    return Promise.resolve();
  }

  function gameLink(slug) {
    if (document.getElementById("gd") && !document.getElementById("app")) {
      return "./#/game/" + encodeURIComponent(slug);
    }
    return hrefFor(slug);
  }

  function myUid() {
    return window.BGQAuth && window.BGQAuth.user ? window.BGQAuth.user.uid : "";
  }

  function safeCover(value) {
    var text = String(value || "").trim();
    if (!text || /^(javascript|data|vbscript):/i.test(text)) return "";
    if (/^https?:\/\//i.test(text)) return text;
    if (text.indexOf("..") !== -1) return "";
    if (text.charAt(0) === "/") return "." + text;
    return "./" + text.replace(/^\.\//, "");
  }

  function artFor(play, list) {
    var source = Array.isArray(list) ? list : games;
    var game = null;
    if (play && play.slug) {
      var i;
      for (i = 0; i < source.length; i++) {
        if (source[i] && source[i].slug === play.slug) {
          game = source[i];
          break;
        }
      }
    }
    if (!game && core) game = core.matchCatalog(source, play && play.name);
    if (game && typeof coverFor === "function" && game.slug && !game.cover) {
      var fromFn = coverFor(game.slug);
      if (fromFn) return String(fromFn);
    }
    if (game && game.cover) return safeCover(game.cover);
    if (play && play.slug && typeof coverFor === "function") {
      var fallback = coverFor(play.slug);
      if (fallback) return String(fallback);
    }
    return "";
  }

  function rowsFromSnap(snap) {
    var rows = [];
    var docs = snap && Array.isArray(snap.docs) ? snap.docs : [];
    docs.forEach(function (docSnap) {
      var data = docSnap && typeof docSnap.data === "function" ? docSnap.data() : null;
      var play = core.normalizePlay(data, docSnap && docSnap.id);
      if (!play) return;
      rows.push({
        play: play,
        createdAt: data && data.createdAt != null ? data.createdAt : null
      });
    });
    return core.sortPlays(rows.map(function (row) { return row.play; })).map(function (play) {
      var createdAt = null;
      rows.forEach(function (row) {
        if (row.play.id === play.id) createdAt = row.createdAt;
      });
      return { play: play, createdAt: createdAt };
    });
  }

  function loadPlays(force) {
    if (!force && cache && Date.now() - cache.at < CACHE_MS) return Promise.resolve(cache.rows);
    if (inflight) return inflight;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      var offline = new Error("unavailable");
      offline.code = "unavailable";
      return Promise.reject(offline);
    }
    var request = window.BGQAuth.firestore().then(function (handle) {
      return handle.fs.getDocs(handle.fs.query(handle.fs.collection(handle.db, "groupPlays"), handle.fs.limit(core.LIST_LIMIT)));
    }).then(function (snap) {
      if (inflight === request) inflight = null;
      var rows = rowsFromSnap(snap);
      cache = { at: Date.now(), rows: rows };
      errorMessage = "";
      return rows;
    }).catch(function (err) {
      if (inflight === request) inflight = null;
      throw err;
    });
    inflight = request;
    return request;
  }

  function loadDates() {
    if (datesReady) return Promise.resolve(dates);
    return fetch(new URL("data/game-days.json", document.baseURI).href, { credentials: "same-origin", cache: "no-store" }).then(function (res) {
      if (!res.ok) throw new Error("dates");
      return res.json();
    }).then(function (data) {
      var list = data && Array.isArray(data.dates) ? data.dates : [];
      dates = list.filter(function (row) {
        return row && core.validDate(row.id);
      }).map(function (row) { return row.id; });
      datesReady = true;
      return dates;
    }).catch(function () {
      datesReady = true;
      dates = [];
      return dates;
    });
  }

  function blankDraft() {
    editingId = "";
    editingCreatedAt = null;
    draftSlug = "";
    draftBggId = "";
  }

  function playerFields(host, count) {
    host.replaceChildren();
    var n = count > 0 ? count : 2;
    var i;
    for (i = 0; i < n; i++) host.appendChild(playerEditor("", "", false));
  }

  function playerEditor(name, score, winner) {
    var row = el("div", { className: "plays-player-edit" });
    var nameLabel = el("label", { className: "plays-field" }, "First name");
    var nameInput = el("input", { className: "plays-player-name", type: "text", maxlength: "24", autocomplete: "off" });
    nameInput.value = name || "";
    nameLabel.appendChild(nameInput);
    var scoreLabel = el("label", { className: "plays-field" }, "Score");
    var scoreInput = el("input", { className: "plays-player-score", type: "text", inputmode: "numeric", maxlength: "6", autocomplete: "off" });
    scoreInput.value = score == null || score === "" ? "" : String(score);
    scoreLabel.appendChild(scoreInput);
    var win = el("label", { className: "plays-win" });
    var box = el("input", { className: "plays-player-winner", type: "checkbox" });
    if (winner) box.checked = true;
    win.appendChild(box);
    win.appendChild(document.createTextNode(" Winner"));
    var remove = el("button", { type: "button", className: "plays-remove-player" }, "Remove");
    remove.addEventListener("click", function () {
      var parent = row.parentNode;
      row.remove();
      if (parent && !parent.querySelector(".plays-player-edit")) parent.appendChild(playerEditor("", "", false));
    });
    row.appendChild(nameLabel);
    row.appendChild(scoreLabel);
    row.appendChild(win);
    row.appendChild(remove);
    return row;
  }

  function readPlayerRows(host) {
    var rows = [];
    Array.prototype.forEach.call(host.querySelectorAll(".plays-player-edit"), function (row) {
      var name = row.querySelector(".plays-player-name");
      var score = row.querySelector(".plays-player-score");
      var win = row.querySelector(".plays-player-winner");
      rows.push({
        name: name ? name.value : "",
        score: score ? score.value : "",
        winner: !!(win && win.checked)
      });
    });
    return rows;
  }

  function applyMatch(nameInput, suggest) {
    if (!core) return;
    var matched = core.matchCatalog(games, nameInput.value);
    if (matched && matched.slug) {
      draftSlug = String(matched.slug);
      draftBggId = matched.bggId == null ? "" : String(matched.bggId);
      if (matched.name && matched.name !== nameInput.value) nameInput.value = matched.name;
    }
    suggest.replaceChildren();
    var hits = core.searchCatalog(games, nameInput.value, 6);
    hits.forEach(function (game) {
      if (!game || !game.name) return;
      var item = el("li");
      var button = el("button", { type: "button" }, game.name);
      button.addEventListener("click", function () {
        nameInput.value = game.name;
        draftSlug = game.slug ? String(game.slug) : "";
        draftBggId = game.bggId == null ? "" : String(game.bggId);
        suggest.replaceChildren();
      });
      item.appendChild(button);
      suggest.appendChild(item);
    });
  }

  function cardArticle(row, list, mine) {
    var play = row.play;
    var card = el("article", { className: "plays-card plays-log-card" });
    var top = el("div", { className: "plays-card-top" });
    top.appendChild(el("p", { className: "plays-date" }, core.dateBadge(play.playedOn)));
    var src = artFor(play, list);
    if (src) {
      var img = el("img", { className: "plays-cover", alt: "", width: "72", height: "96" });
      img.src = src;
      img.addEventListener("error", function () { img.remove(); });
      top.appendChild(img);
    } else {
      top.appendChild(el("span", { className: "plays-cover plays-cover-empty", "aria-hidden": "true" }, core.initials(play.name)));
    }
    var copy = el("div", { className: "plays-card-copy" });
    var title = el("h3");
    if (play.slug) {
      var link = el("a", { href: gameLink(play.slug) }, play.name);
      title.appendChild(link);
    } else title.textContent = play.name;
    copy.appendChild(title);
    var duration = core.durationLabel(play.durationMinutes);
    if (duration) copy.appendChild(el("p", { className: "plays-duration" }, duration));
    top.appendChild(copy);
    card.appendChild(top);
    var people = el("ol", { className: "plays-people" });
    var scale = core.scoreScale(play.players);
    play.players.forEach(function (player) {
      var item = el("li", { className: "plays-player" });
      item.appendChild(el("span", { className: "plays-avatar", "aria-hidden": "true" }, core.initials(player.name)));
      item.appendChild(el("span", { className: "plays-player-name" }, player.name));
      if (player.winner) {
        var crown = el("span", { className: "plays-winner" });
        crown.appendChild(el("span", { "aria-hidden": "true" }, "\u265B"));
        crown.appendChild(document.createTextNode(" Winner"));
        item.appendChild(crown);
      }
      if (scale.any) {
        var track = el("span", { className: "plays-track", "aria-hidden": "true" });
        var fill = el("span", { className: "plays-fill" });
        var pct = typeof player.score === "number" ? core.scorePercent(player.score, scale.max) : 0;
        fill.style.width = pct + "%";
        track.appendChild(fill);
        item.appendChild(track);
        if (typeof player.score === "number") item.appendChild(el("span", { className: "plays-score" }, String(player.score)));
      }
      people.appendChild(item);
    });
    card.appendChild(people);
    if (mine && play.createdBy && play.createdBy === myUid()) {
      var actions = el("div", { className: "plays-actions" });
      var edit = el("button", { type: "button", className: "plays-edit" }, "Edit");
      edit.addEventListener("click", function () { startEdit(row); });
      var remove = el("button", { type: "button", className: "plays-delete" }, "Delete");
      remove.addEventListener("click", function () {
        if (remove.getAttribute("data-confirm") === "yes") {
          removePlay(play.id);
          return;
        }
        remove.setAttribute("data-confirm", "yes");
        remove.textContent = "Confirm delete";
      });
      actions.appendChild(edit);
      actions.appendChild(remove);
      card.appendChild(actions);
    }
    return card;
  }

  function startEdit(row) {
    if (!isPlays()) return;
    editingId = row.play.id;
    editingCreatedAt = row.createdAt;
    draftSlug = row.play.slug || "";
    draftBggId = row.play.bggId || "";
    var form = document.getElementById("plays-form");
    if (!form) return;
    var name = document.getElementById("plays-game");
    var date = document.getElementById("plays-date");
    var duration = document.getElementById("plays-duration");
    var event = document.getElementById("plays-event");
    var host = document.getElementById("plays-player-edits");
    if (name) name.value = row.play.name;
    if (date) date.value = row.play.playedOn;
    if (duration) duration.value = row.play.durationMinutes ? String(row.play.durationMinutes) : "";
    if (event) event.value = row.play.eventId || "";
    if (host) {
      host.replaceChildren();
      row.play.players.forEach(function (player) {
        host.appendChild(playerEditor(player.name, player.score, player.winner === true));
      });
    }
    var save = document.getElementById("plays-save");
    if (save) save.textContent = "Save changes";
    statusText = "Editing " + row.play.name + ".";
    var status = document.getElementById("plays-status");
    if (status) status.textContent = statusText;
    try { if (name) name.focus(); } catch (err) {}
  }

  function removePlay(id) {
    if (!id || busy) return;
    busy = true;
    statusText = "";
    window.BGQAuth.firestore().then(function (handle) {
      return handle.fs.deleteDoc(handle.fs.doc(handle.db, "groupPlays", id));
    }).then(function () {
      busy = false;
      if (cache && Array.isArray(cache.rows)) {
        cache.rows = cache.rows.filter(function (row) { return row.play.id !== id; });
      }
      if (editingId === id) blankDraft();
      statusText = "Play deleted.";
      paintPage();
      paintEventFromCache();
    }).catch(function (err) {
      busy = false;
      statusText = core.playErrorMessage(err && err.code);
      paintPage();
    });
  }

  function savePlay(form) {
    if (busy || !core) return;
    var name = document.getElementById("plays-game");
    var date = document.getElementById("plays-date");
    var duration = document.getElementById("plays-duration");
    var event = document.getElementById("plays-event");
    var host = document.getElementById("plays-player-edits");
    var typed = name ? name.value : "";
    var matched = core.matchCatalog(games, typed);
    var slug = draftSlug;
    var bggId = draftBggId;
    var gameName = typed;
    if (matched && matched.name && core.foldName(matched.name) === core.foldName(typed)) {
      gameName = matched.name;
      slug = matched.slug ? String(matched.slug) : slug;
      bggId = matched.bggId == null || matched.bggId === "" ? bggId : String(matched.bggId);
    } else if (slug) {
      var still = false;
      games.forEach(function (game) {
        if (game && game.slug === slug && core.foldName(game.name) === core.foldName(typed)) still = true;
      });
      if (!still) {
        slug = "";
        bggId = "";
      }
    }
    var built = core.playForWrite({
      name: gameName,
      playedOn: date ? date.value : "",
      durationMinutes: duration ? duration.value : "",
      eventId: event ? event.value : "",
      slug: slug,
      bggId: bggId,
      players: readPlayerRows(host)
    });
    var status = document.getElementById("plays-status");
    if (!built.ok) {
      statusText = built.error;
      if (status) status.textContent = statusText;
      return;
    }
    busy = true;
    statusText = "";
    if (status) status.textContent = "";
    window.BGQAuth.firestore().then(function (handle) {
      var id = editingId || core.newPlayId();
      var payload = {
        name: built.play.name,
        playedOn: built.play.playedOn,
        players: built.play.players,
        createdBy: myUid(),
        updatedAt: handle.fs.serverTimestamp()
      };
      if (built.play.slug) payload.slug = built.play.slug;
      if (built.play.bggId) payload.bggId = built.play.bggId;
      if (built.play.durationMinutes) payload.durationMinutes = built.play.durationMinutes;
      if (built.play.eventId) payload.eventId = built.play.eventId;
      payload.createdAt = editingId && editingCreatedAt != null ? editingCreatedAt : handle.fs.serverTimestamp();
      return handle.fs.setDoc(handle.fs.doc(handle.db, "groupPlays", id), payload).then(function () {
        return id;
      });
    }).then(function () {
      busy = false;
      blankDraft();
      statusText = "Play saved.";
      return loadPlays(true);
    }).then(function () {
      paintPage();
      paintEventFromCache();
    }).catch(function (err) {
      busy = false;
      statusText = core.playErrorMessage(err && err.code);
      var node = document.getElementById("plays-status");
      if (node) node.textContent = statusText;
    });
  }

  function formCard() {
    var form = el("form", { id: "plays-form", className: "plays-card plays-form" });
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      savePlay(form);
    });
    form.appendChild(el("h2", null, editingId ? "Edit play" : "Log a play"));
    var grid = el("div", { className: "plays-grid" });
    var nameLabel = el("label", { className: "plays-field" }, "Game");
    var name = el("input", { id: "plays-game", type: "text", maxlength: "80", autocomplete: "off" });
    nameLabel.appendChild(name);
    var suggest = el("ul", { className: "plays-suggest" });
    name.addEventListener("input", function () {
      draftSlug = "";
      draftBggId = "";
      applyMatch(name, suggest);
    });
    var dateLabel = el("label", { className: "plays-field" }, "Date");
    var date = el("input", { id: "plays-date", type: "date" });
    date.value = core.isoDate(new Date());
    dateLabel.appendChild(date);
    var durationLabel = el("label", { className: "plays-field" }, "Minutes");
    var duration = el("input", { id: "plays-duration", type: "text", inputmode: "numeric", maxlength: "4", autocomplete: "off" });
    durationLabel.appendChild(duration);
    var eventLabel = el("label", { className: "plays-field" }, "Game day");
    var event = el("select", { id: "plays-event" });
    event.appendChild(el("option", { value: "" }, "None"));
    dates.forEach(function (id) {
      event.appendChild(el("option", { value: id }, id));
    });
    var preset = eventFromHash();
    if (preset && dates.indexOf(preset) === -1) event.appendChild(el("option", { value: preset }, preset));
    if (preset) event.value = preset;
    eventLabel.appendChild(event);
    grid.appendChild(nameLabel);
    grid.appendChild(dateLabel);
    grid.appendChild(durationLabel);
    grid.appendChild(eventLabel);
    form.appendChild(grid);
    form.appendChild(suggest);
    var editors = el("div", { id: "plays-player-edits", className: "plays-players-edit" });
    playerFields(editors, 2);
    form.appendChild(editors);
    var add = el("button", { type: "button", id: "plays-add-player" }, "Add player");
    add.addEventListener("click", function () {
      if (editors.querySelectorAll(".plays-player-edit").length >= core.PLAYER_CAP) return;
      editors.appendChild(playerEditor("", "", false));
    });
    form.appendChild(add);
    var save = el("button", { type: "submit", id: "plays-save", className: "plays-accent" }, editingId ? "Save changes" : "Save play");
    form.appendChild(save);
    return form;
  }

  function gate(mode) {
    var section = el("section", { id: "plays-page", className: "plays-page" });
    section.appendChild(el("h1", null, "Your plays"));
    if (mode === "pending") {
      section.appendChild(el("p", { id: "plays-gate", className: "plays-copy" }, "Waiting for Cody to approve you."));
      return section;
    }
    section.appendChild(el("p", { id: "plays-gate", className: "plays-copy" }, "Your plays are for friends Cody has approved."));
    var signIn = el("button", { type: "button", className: "plays-accent" }, "Sign in");
    signIn.addEventListener("click", function () {
      var opener = document.getElementById("account-open");
      if (opener) opener.click();
    });
    section.appendChild(signIn);
    return section;
  }

  function paintPage() {
    ensureStyles();
    if (!isPlays()) return;
    var app = document.getElementById("app");
    if (!app) return;
    var status = authStatus();
    document.title = "Your plays \u00b7 Board Game Quick";
    app.replaceChildren();
    if (status === "pending") {
      app.appendChild(gate("pending"));
      return;
    }
    if (status !== "approved") {
      app.appendChild(gate("signed-out"));
      return;
    }
    if (errorMessage && !cache) {
      var problem = el("section", { id: "plays-page", className: "plays-page" });
      problem.appendChild(el("h1", null, "Your plays"));
      problem.appendChild(el("p", { id: "plays-status", className: "plays-status", "aria-live": "polite" }, errorMessage));
      var retry = el("button", { type: "button", className: "plays-accent" }, "Try again");
      retry.addEventListener("click", function () {
        errorMessage = "";
        showPlays(true);
      });
      problem.appendChild(retry);
      app.appendChild(problem);
      return;
    }
    var section = el("section", { id: "plays-page", className: "plays-page" });
    section.appendChild(el("h1", null, "Your plays"));
    section.appendChild(el("p", { className: "plays-copy" }, "A shared log for this group. First names only."));
    section.appendChild(el("p", { id: "plays-status", className: "plays-status", "aria-live": "polite" }, statusText));
    if (!cache) {
      section.appendChild(el("p", { className: "plays-note" }, "Loading plays\u2026"));
      app.appendChild(section);
      return;
    }
    section.appendChild(formCard());
    var list = el("div", { id: "plays-list", className: "plays-list" });
    var rows = cache.rows || [];
    if (!rows.length) list.appendChild(el("p", { className: "plays-empty" }, "No plays yet. Log the first one above."));
    rows.forEach(function (row) { list.appendChild(cardArticle(row, games, true)); });
    section.appendChild(list);
    app.appendChild(section);
  }

  function showPlays(force) {
    if (!isPlays()) return;
    ensureStyles();
    whenAuth().then(function () {
      if (!isPlays()) return;
      if (authStatus() !== "approved") {
        paintPage();
        return null;
      }
      if (!cache) paintPage();
      return ensureCore();
    }).then(function (readyCore) {
      if (!isPlays() || authStatus() !== "approved") return;
      return loadDates();
    }).then(function () {
      if (!isPlays() || authStatus() !== "approved") return;
      return loadPlays(!!force);
    }).then(function () {
      if (!isPlays() || authStatus() !== "approved") return;
      paintPage();
    }).catch(function (err) {
      if (!isPlays()) return;
      errorMessage = core ? core.playErrorMessage(err && err.code) : "Can't reach the play log. Check your connection.";
      if (!cache) paintPage();
      else {
        statusText = errorMessage;
        paintPage();
      }
    });
  }

  function paintEventFromCache() {
    if (!eventCtx || !eventCtx.host || !eventCtx.host.isConnected) return;
    mountEvent(eventCtx);
  }

  function eventLink(eventId) {
    var href = "./#/plays";
    if (eventId) href += "?event=" + encodeURIComponent(eventId);
    return el("a", { className: "plays-log-link", href: href }, "Log a play");
  }

  function mountEvent(ctx) {
    if (!ctx || !ctx.host) return;
    eventCtx = {
      eventId: ctx.eventId || "",
      host: ctx.host,
      games: Array.isArray(ctx.games) ? ctx.games : games
    };
    if (ctx.host) ctx.host.__bgqGames = eventCtx.games;
    ensureStyles();
    var host = ctx.host;
    var eventId = eventCtx.eventId;
    if (!eventId) {
      host.hidden = true;
      host.replaceChildren();
      eventKey = "";
      return;
    }
    host.hidden = false;
    whenAuth().then(function () {
      if (!eventCtx || eventCtx.host !== host || eventCtx.eventId !== eventId) return null;
      if (!window.BGQAuth) {
        host.replaceChildren(el("h2", null, "Your plays"));
        return null;
      }
      var status = authStatus();
      if (status !== "approved") {
        var key = "gate:" + status + ":" + eventId;
        if (eventKey === key && host.childElementCount) return null;
        eventKey = key;
        host.replaceChildren();
        host.appendChild(el("h2", null, "Your plays"));
        var note = status === "pending"
          ? "Waiting for Cody to approve you."
          : "Your plays are for friends Cody has approved.";
        host.appendChild(el("p", { className: "plays-copy" }, note));
        if (status !== "pending") {
          var signIn = el("button", { type: "button", className: "plays-accent" }, "Sign in");
          signIn.addEventListener("click", function () {
            var opener = document.getElementById("account-open");
            if (opener) opener.click();
          });
          host.appendChild(signIn);
        }
        return null;
      }
      return ensureCore().then(function () { return loadPlays(false); });
    }).then(function (rows) {
      if (!rows) return;
      if (!eventCtx || eventCtx.host !== host || eventCtx.eventId !== eventId) return;
      if (authStatus() !== "approved") return;
      var plays = core.playsForEvent(rows.map(function (row) { return row.play; }), eventId);
      var stamp = eventId + ":" + plays.map(function (play) {
        return play.id + ":" + play.players.length;
      }).join(",");
      if (eventKey === stamp && host.querySelector(".plays-log-card, .plays-empty")) return;
      eventKey = stamp;
      host.replaceChildren();
      host.appendChild(el("h2", null, "Your plays"));
      host.appendChild(el("p", { id: "gd-plays-status", className: "plays-status", "aria-live": "polite" }, statusText));
      if (!plays.length) host.appendChild(el("p", { className: "plays-empty" }, "No plays logged for this night yet."));
      var byId = {};
      rows.forEach(function (row) { byId[row.play.id] = row; });
      plays.forEach(function (play) {
        host.appendChild(cardArticle(byId[play.id] || { play: play, createdAt: null }, eventCtx.games, false));
      });
      host.appendChild(eventLink(eventId));
    }).catch(function (err) {
      if (!eventCtx || eventCtx.host !== host) return;
      eventKey = "";
      host.replaceChildren();
      host.appendChild(el("h2", null, "Your plays"));
      host.appendChild(el("p", { className: "plays-status", "aria-live": "polite" }, core.playErrorMessage(err && err.code)));
    });
  }

  function onAuth() {
    eventKey = "";
    if (isPlays()) showPlays(false);
    else if (eventCtx && eventCtx.host && eventCtx.host.isConnected) mountEvent(eventCtx);
  }

  window.BGQPlays = {
    render: function (ctx) {
      if (ctx && Array.isArray(ctx.games)) games = ctx.games;
      if (ctx && typeof ctx.coverUrl === "function") coverFor = ctx.coverUrl;
      if (ctx && typeof ctx.gameHref === "function") hrefFor = ctx.gameHref;
      if (!isPlays()) return;
      showPlays(false);
    },
    mountEvent: mountEvent
  };

  function boot() {
    if (window.BGQAuth && typeof window.BGQAuth.subscribe === "function") window.BGQAuth.subscribe(onAuth);
    var host = document.getElementById("gd-plays");
    if (host) {
      mountEvent({
        eventId: host.getAttribute("data-event-id") || "",
        host: host,
        games: host.__bgqGames || []
      });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
