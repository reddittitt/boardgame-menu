/* Owner-only builder for game-night vote pages. Guests never open this script's Firebase calls. */
(function () {
  "use strict";

  var core = null;
  var ctx = null;
  var listening = false;
  var built = false;
  var generation = 0;
  var pages = [];
  var fixed = [];
  var gameDays = [];
  var pickerVote = null;
  var editingId = "";
  var storedCreatedAt = null;
  var criteria = { owners: ["Cody"] };
  var removed = [];
  var added = [];
  var frozen = null;
  var filtersTouched = false;
  var saving = false;
  var searchValue = "";

  function el(tag, attrs, text) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        if (key === "className") node.className = attrs[key];
        else node.setAttribute(key, attrs[key]);
      });
    }
    if (text != null) node.textContent = text;
    return node;
  }

  function onPage() {
    var raw = (window.location.hash || "").replace(/^#\/?/, "").split("?")[0];
    return (raw.split("/")[0] || "").toLowerCase() === "vote-builder";
  }

  function isOwner() {
    return !!(window.BGQAuth && window.BGQAuth.isOwner === true);
  }

  function games() {
    return ctx && Array.isArray(ctx.games) ? ctx.games : [];
  }

  function matches(game, chosen) {
    if (!ctx || typeof ctx.matches !== "function") return false;
    return ctx.matches(game, chosen || {});
  }

  function playableProbe() {
    return { owners: core && core.OWNER_NAMES ? core.OWNER_NAMES.slice() : ["Cody"] };
  }

  function isPlayable(game) {
    return matches(game, playableProbe());
  }

  function ownersForSavedPool(slugs) {
    var extra = {};
    core.cleanSlugList(slugs).forEach(function (slug) {
      var game = bySlug(slug);
      if (!game || !isPlayable(game)) return;
      var owners = Array.isArray(game.owners) ? game.owners : [];
      if (owners.indexOf("Cody") !== -1) return;
      owners.forEach(function (name) { extra[name] = true; });
    });
    var chosen = ["Cody"];
    (core.OWNER_NAMES || []).forEach(function (name) {
      if (name !== "Cody" && extra[name]) chosen.push(name);
    });
    return chosen;
  }

  function rowsFor(facet) {
    if (!ctx) return [];
    if (facet === "players") return ctx.playerRows || [];
    if (facet === "time") return ctx.timeRows || [];
    if (facet === "difficulty") return ctx.difficultyRows || [];
    if (facet === "kind") return ctx.kindRows || [];
    if (facet === "mechanic") return ctx.mechanicRows || [];
    if (facet === "owners") {
      return (ctx.ownerNames || []).map(function (name) {
        return [name, name, name + "\u2019s games"];
      });
    }
    return [];
  }

  function rowIds(facet) {
    var ids = [];
    rowsFor(facet).forEach(function (row) {
      if (row && row[0]) ids.push(row[0]);
    });
    return ids;
  }

  function criteriaOrders() {
    return {
      players: rowIds("players"),
      time: rowIds("time"),
      difficulty: rowIds("difficulty"),
      kind: rowIds("kind"),
      mechanic: rowIds("mechanic"),
      owners: rowIds("owners")
    };
  }

  function selected(facet) {
    var value = criteria[facet];
    if (!Array.isArray(value)) return [];
    return value;
  }

  function hasPlayers() {
    return selected("players").length > 0;
  }

  function wall(value) {
    if (ctx && typeof ctx.etWallMillis === "function") return ctx.etWallMillis(value);
    return core ? core.etWallMillis(value) : NaN;
  }

  function bySlug(slug) {
    var list = games();
    var i;
    for (i = 0; i < list.length; i++) {
      if (list[i] && list[i].slug === slug) return list[i];
    }
    return null;
  }

  function originPath() {
    return window.location.origin + (window.location.pathname || "/");
  }

  function ensureStyles() {
    if (document.getElementById("vote-builder-styles")) return;
    var style = document.createElement("style");
    style.id = "vote-builder-styles";
    style.textContent = [
      ".vote-builder{min-width:0;max-width:100%;overflow-wrap:anywhere}",
      ".vote-builder h1{margin:0 0 8px;font-size:1.6rem;color:var(--fg,#111)}",
      ".vote-builder h2{margin:20px 0 8px;font-size:1.2rem;color:var(--fg,#111)}",
      ".vote-builder p{margin:0 0 12px;line-height:1.4;color:var(--fg,#111)}",
      ".vote-builder .vote-note{color:var(--muted,#3a3a3a)}",
      ".vote-builder button,.vote-builder input,.vote-builder a{box-sizing:border-box}",
      ".vote-builder button,.vote-builder input{min-height:44px;font:inherit;font-size:16px;color:var(--fg,#111)}",
      ".vote-builder button{padding:8px 12px;border-radius:12px;border:1px solid var(--border,#dcdce6);background:var(--card,#fff);cursor:pointer}",
      ".vote-builder button:disabled{cursor:default;opacity:.55}",
      ".vote-builder input{width:100%;max-width:100%;padding:8px 12px;border-radius:10px;border:1px solid var(--border,#dcdce6);background:var(--card,#fff)}",
      ".vote-builder button:focus-visible,.vote-builder input:focus-visible,.vote-builder a:focus-visible{outline:3px solid var(--brand,#0b63ff);outline-offset:2px}",
      ".vote-primary{background:var(--fg,#111);color:var(--bg,#fff);border-color:var(--fg,#111)}",
      ".vote-field{display:flex;flex-direction:column;gap:4px;margin:0 0 12px;font-weight:650}",
      ".vote-error{margin:0;font-weight:650}",
      ".vote-error:empty{display:none}",
      ".vote-status{font-weight:650}",
      ".vote-status:empty{display:none}",
      ".vote-pages,.vote-pool,.vote-removed,.vote-add-results,.vote-fixed{display:flex;flex-direction:column;gap:8px;margin:0;padding:0;list-style:none}",
      ".vote-page,.vote-pool-row,.vote-fixed-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:8px;border:1px solid var(--border,#dcdce6);border-radius:12px;background:var(--card,#fff)}",
      ".vote-page-copy,.vote-pool-copy{flex:1 1 180px;min-width:0}",
      ".vote-page-title,.vote-pool-name{font-weight:750}",
      ".vote-actions{display:flex;flex-wrap:wrap;gap:8px}",
      ".vote-facet{position:relative}",
      ".vote-chips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}",
      ".vote-chip[aria-pressed='true']{background:var(--fg,#111);color:var(--bg,#fff);border-color:var(--fg,#111)}",
      ".vote-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}",
      ".vote-link{display:flex;flex-direction:column;gap:4px;flex:1 1 100%;min-width:0}",
      ".vote-link-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}",
      ".vote-copied{font-weight:650}",
      ".vote-copied:empty{display:none}",
      ".vote-cover{width:48px;height:48px;object-fit:cover;border-radius:8px;background:var(--border,#dcdce6)}",
      ".vote-choice{display:flex;align-items:center;gap:8px;min-height:44px;margin:0 0 8px}",
      ".vote-choice input{width:auto;min-height:44px;min-width:44px}",
      "@media (max-width:400px){.vote-page,.vote-pool-row{flex-direction:column;align-items:stretch}.vote-actions button,.vote-pool-row button{width:100%}}",
      "@media (prefers-reduced-motion:reduce){.vote-builder,.vote-builder *{transition:none !important;animation:none !important}}"
    ].join("");
    document.head.appendChild(style);
  }

  function showGate() {
    built = false;
    if (!ctx || !ctx.appEl) return;
    ensureStyles();
    ctx.appEl.replaceChildren();
    var page = el("article", { className: "vote-builder", id: "vote-builder" });
    page.appendChild(el("p", { id: "vote-builder-gate" }, "This page is only for the site owner. Sign in from the account button."));
    ctx.appEl.appendChild(page);
  }

  function field(id, label, input) {
    var wrap = el("label", { className: "vote-field", for: id }, label);
    input.id = id;
    wrap.appendChild(input);
    return wrap;
  }

  function chipButton(facet, value, label, pressed, aria) {
    var button = el("button", {
      type: "button",
      className: "vote-chip",
      "data-facet": facet,
      "data-value": value,
      "aria-pressed": pressed ? "true" : "false",
      "aria-label": aria || label
    }, label);
    button.addEventListener("click", function () { onChip(facet, value); });
    return button;
  }

  function chipRow(title, id, facet, rows) {
    var group = el("div", { className: "vote-facet" });
    group.appendChild(el("span", { className: "pick-label", id: id }, title));
    var hintId = id + "-hint";
    group.appendChild(el("span", { className: "vote-sr", id: hintId }, "Choose any."));
    var box = el("div", {
      className: "vote-chips",
      role: "group",
      "aria-labelledby": id,
      "aria-describedby": hintId
    });
    var chosen = selected(facet);
    (rows || []).forEach(function (row) {
      if (!row || !row[0]) return;
      var label = facet === "owners" ? row[1] : (row[2] || row[1]);
      var aria = facet === "owners" ? row[1] + "\u2019s games" : (row[2] || row[1]);
      box.appendChild(chipButton(facet, row[0], label, chosen.indexOf(row[0]) !== -1, aria));
    });
    if (facet === "players") {
      var best = chipButton("best", "1", "Best at this count", criteria.best === true && hasPlayers());
      best.disabled = !hasPlayers();
      box.appendChild(best);
    }
    group.appendChild(box);
    return group;
  }

  function showShell() {
    built = true;
    ensureStyles();
    ctx.appEl.replaceChildren();
    var page = el("article", { className: "vote-builder", id: "vote-builder" });
    page.appendChild(el("h1", {}, "Vote builder"));
    page.appendChild(el("p", { className: "vote-note" }, "Up to 40 people can vote."));

    page.appendChild(el("h2", {}, "Your vote pages"));
    page.appendChild(el("p", { id: "vote-pages-empty", className: "vote-note" }, "You have no vote pages yet."));
    page.appendChild(el("div", { id: "vote-pages", className: "vote-pages" }));
    page.appendChild(el("h2", {}, "Set in the code"));
    page.appendChild(el("p", { className: "vote-note" }, "These pages are edited in the repo. They close on their own at 2:00 PM ET on their date."));
    page.appendChild(el("div", { id: "vote-fixed", className: "vote-fixed" }));

    page.appendChild(el("h2", { id: "vote-form-heading" }, "Create a vote page"));
    var title = el("input", { type: "text", maxlength: "40", autocomplete: "off", value: "Game Night" });
    page.appendChild(field("vote-title", "Title", title));
    page.appendChild(el("p", { id: "vote-title-error", className: "vote-error", role: "alert" }));

    var date = el("input", { type: "date" });
    var window = core.dateWindow(Date.now());
    date.min = window.min;
    date.max = window.max;
    page.appendChild(field("vote-date", "Date", date));
    var dateLock = el("p", { id: "vote-date-lock", className: "vote-note" }, "The date can't change. Votes are stored by this date.");
    dateLock.hidden = true;
    page.appendChild(dateLock);
    page.appendChild(el("p", { id: "vote-date-error", className: "vote-error", role: "alert" }));
    page.appendChild(el("p", { id: "vote-close-note", className: "vote-note" }, "Voting closes at 2:00 PM ET on this date."));

    var hearts = el("input", { type: "number", min: "1", max: "8", inputmode: "numeric", value: "8" });
    page.appendChild(field("vote-hearts", "Hearts per person", hearts));
    var heartsNote = el("p", { id: "vote-hearts-note", className: "vote-note" }, "Votes already above this number stay counted.");
    heartsNote.hidden = true;
    page.appendChild(heartsNote);
    page.appendChild(el("p", { id: "vote-hearts-error", className: "vote-error", role: "alert" }));

    page.appendChild(el("p", { className: "vote-field" }, "Close voting"));
    var def = el("input", { type: "radio", name: "vote-close", value: "default" });
    def.checked = true;
    var defLabel = el("label", { className: "vote-choice" }, "2:00 PM ET on the date");
    defLabel.insertBefore(def, defLabel.firstChild);
    page.appendChild(defLabel);
    var early = el("input", { type: "radio", name: "vote-close", value: "earlier" });
    var earlyLabel = el("label", { className: "vote-choice" }, "Close earlier");
    earlyLabel.insertBefore(early, earlyLabel.firstChild);
    page.appendChild(earlyLabel);
    var time = el("input", { type: "time" });
    var timeField = field("vote-close-time", "Earlier close, Eastern Time", time);
    timeField.id = "vote-close-time-field";
    timeField.hidden = true;
    page.appendChild(timeField);
    page.appendChild(el("p", { id: "vote-close-error", className: "vote-error", role: "alert" }));

    page.appendChild(el("h2", {}, "Games"));
    page.appendChild(chipRow("Whose games", "vote-owners-label", "owners", rowsFor("owners")));
    page.appendChild(el("p", { className: "vote-note" }, "Preorders are left out."));
    page.appendChild(chipRow("Players", "vote-players-label", "players", ctx.playerRows));
    page.appendChild(chipRow("Play time", "vote-time-label", "time", ctx.timeRows));
    page.appendChild(chipRow("Difficulty", "vote-difficulty-label", "difficulty", ctx.difficultyRows));
    page.appendChild(chipRow("Kind of game", "vote-kind-label", "kind", ctx.kindRows));
    var mechanic = el("details", { id: "vote-mechanic" });
    var summary = el("summary", {}, "Mechanic");
    mechanic.appendChild(summary);
    mechanic.appendChild(chipRow("Mechanic", "vote-mechanic-label", "mechanic", ctx.mechanicRows));
    page.appendChild(mechanic);
    page.appendChild(el("p", { id: "vote-match-count" }, "0 games match"));
    page.appendChild(el("p", { id: "vote-pool-note", className: "vote-note" }));
    page.appendChild(el("p", { id: "vote-pool-error", className: "vote-error", role: "alert" }));
    page.appendChild(el("div", { id: "vote-pool", className: "vote-pool" }));
    var removedDetails = el("details", { id: "vote-removed" });
    removedDetails.appendChild(el("summary", { id: "vote-removed-summary" }, "Removed (0)"));
    removedDetails.appendChild(el("div", { id: "vote-removed-list", className: "vote-removed" }));
    page.appendChild(removedDetails);

    var search = el("input", { type: "search", autocomplete: "off" });
    page.appendChild(field("vote-add-search", "Add a game", search));
    page.appendChild(el("div", { id: "vote-add-results", className: "vote-add-results" }));

    var save = el("button", { type: "button", className: "vote-primary", id: "vote-save" }, "Save");
    save.addEventListener("click", onSave);
    page.appendChild(save);
    page.appendChild(el("p", { id: "vote-status", className: "vote-status", role: "status" }));
    page.appendChild(el("p", { id: "vote-until" }));

    var share = el("input", { type: "text", readonly: "readonly" });
    var shareField = field("vote-share", "Share link", share);
    shareField.id = "vote-share-field";
    shareField.hidden = true;
    page.appendChild(shareField);
    var copyShare = el("button", { type: "button", id: "vote-copy-share", "aria-label": "Copy share link" }, "Copy");
    copyShare.hidden = true;
    copyShare.addEventListener("click", function () {
      copyText(document.getElementById("vote-share"), document.getElementById("vote-share-copied"));
    });
    page.appendChild(copyShare);
    var doShare = el("button", { type: "button", id: "vote-do-share", "aria-label": "Share link" }, "Share");
    doShare.hidden = true;
    doShare.addEventListener("click", shareCurrent);
    page.appendChild(doShare);
    page.appendChild(el("span", { id: "vote-share-copied", className: "vote-copied", role: "status" }));
    var results = el("input", { type: "text", readonly: "readonly" });
    var resultsField = field("vote-results", "Results link", results);
    resultsField.id = "vote-results-field";
    resultsField.hidden = true;
    page.appendChild(resultsField);
    var copyResults = el("button", { type: "button", id: "vote-copy-results", "aria-label": "Copy results link" }, "Copy");
    copyResults.hidden = true;
    copyResults.addEventListener("click", function () {
      copyText(document.getElementById("vote-results"), document.getElementById("vote-results-copied"));
    });
    page.appendChild(copyResults);
    page.appendChild(el("span", { id: "vote-results-copied", className: "vote-copied", role: "status" }));

    title.addEventListener("input", refreshChecks);
    date.addEventListener("input", refreshChecks);
    hearts.addEventListener("input", refreshChecks);
    def.addEventListener("change", refreshChecks);
    early.addEventListener("change", refreshChecks);
    time.addEventListener("input", refreshChecks);
    search.addEventListener("input", function () {
      searchValue = search.value || "";
      paintAddResults();
    });
    ctx.appEl.appendChild(page);
    refreshPool();
    refreshChecks();
  }

  function currentPool() {
    if (!filtersTouched && frozen) {
      var drop = {};
      removed.forEach(function (slug) { drop[slug] = true; });
      var pool = frozen.filter(function (slug) { return !drop[slug] && bySlug(slug); });
      added.forEach(function (slug) {
        if (drop[slug] || pool.indexOf(slug) !== -1) return;
        var game = bySlug(slug);
        if (game && isPlayable(game)) pool.push(slug);
      });
      return pool;
    }
    return core.composePool(games(), criteria, removed, added, matches);
  }

  function matchCount() {
    var n = 0;
    games().forEach(function (game) {
      if (matches(game, criteria)) n += 1;
    });
    return n;
  }

  function metaLine(game) {
    var parts = [];
    var players = game.picker && game.picker.box ? String(game.picker.box) : (game.players ? String(game.players) : "");
    if (players) parts.push(players);
    if (game.time) parts.push(String(game.time));
    if (game.weight != null && String(game.weight) !== "") parts.push("Difficulty " + game.weight);
    return parts.join(" · ");
  }

  function paintPool() {
    var pool = currentPool();
    var list = document.getElementById("vote-pool");
    var count = document.getElementById("vote-match-count");
    var note = document.getElementById("vote-pool-note");
    var summary = document.getElementById("vote-removed-summary");
    var removedList = document.getElementById("vote-removed-list");
    if (!list || !count) return;
    var matched = matchCount();
    count.textContent = matched === 1 ? "1 game matches" : matched + " games match";
    if (note) {
      note.textContent = filtersTouched ? "Filters changed. Games you removed stay out, and games you added stay in." : "";
    }
    list.replaceChildren();
    pool.forEach(function (slug) {
      var game = bySlug(slug);
      if (!game) return;
      var row = el("div", { className: "vote-pool-row" });
      var img = el("img", { className: "vote-cover", alt: "", width: "48", height: "48" });
      if (ctx.coverUrl) img.src = ctx.coverUrl(slug);
      row.appendChild(img);
      var copy = el("div", { className: "vote-pool-copy" });
      var name = el("div", { className: "vote-pool-name" });
      if (ctx.gameHref) {
        var link = el("a", { href: ctx.gameHref(slug) });
        link.textContent = game.name || slug;
        name.appendChild(link);
      } else {
        name.textContent = game.name || slug;
      }
      copy.appendChild(name);
      copy.appendChild(el("div", { className: "vote-note" }, metaLine(game)));
      row.appendChild(copy);
      var button = el("button", { type: "button", "aria-label": "Remove " + (game.name || slug) }, "Remove");
      button.addEventListener("click", function () { removeSlug(slug); });
      row.appendChild(button);
      list.appendChild(row);
    });
    if (summary) summary.textContent = "Removed (" + removed.length + ")";
    if (removedList) {
      removedList.replaceChildren();
      removed.forEach(function (slug) {
        var game = bySlug(slug);
        var row = el("div", { className: "vote-pool-row" });
        row.appendChild(el("div", { className: "vote-pool-name" }, game && game.name ? game.name : slug));
        var back = el("button", { type: "button", "aria-label": "Add back " + ((game && game.name) || slug) }, "Add back");
        back.addEventListener("click", function () { addBack(slug); });
        row.appendChild(back);
        removedList.appendChild(row);
      });
    }
    var cap = document.getElementById("vote-pool-error");
    if (cap) {
      if (pool.length > core.POOL_CAP) cap.textContent = "More than 400 games match. Narrow the filters before saving.";
      else if (!pool.length) cap.textContent = "Add at least one game before saving.";
      else cap.textContent = "";
    }
    var hearts = document.getElementById("vote-hearts");
    if (hearts && pool.length > 0 && pool.length < 8) hearts.max = String(pool.length);
    else if (hearts) hearts.max = "8";
    paintAddResults();
    refreshChecks();
  }

  function paintAddResults() {
    var box = document.getElementById("vote-add-results");
    if (!box) return;
    box.replaceChildren();
    var query = String(searchValue || "").trim().toLowerCase();
    if (!query) return;
    var pool = currentPool();
    var shown = 0;
    games().forEach(function (game) {
      if (shown >= 30) return;
      if (!game || pool.indexOf(game.slug) !== -1) return;
      if (!isPlayable(game)) return;
      if (String(game.name || "").toLowerCase().indexOf(query) === -1) return;
      shown += 1;
      var row = el("div", { className: "vote-pool-row" });
      row.appendChild(el("div", { className: "vote-pool-name" }, game.name || game.slug));
      var button = el("button", { type: "button", "aria-label": "Add " + (game.name || game.slug) }, "Add");
      button.addEventListener("click", function () { addSlug(game.slug); });
      row.appendChild(button);
      box.appendChild(row);
    });
  }

  function refreshPool() {
    paintPool();
  }

  function onChip(facet, value) {
    filtersTouched = true;
    frozen = null;
    if (facet === "best") {
      if (!hasPlayers()) return;
      criteria.best = criteria.best !== true;
    } else {
      var list = selected(facet).slice();
      var at = list.indexOf(value);
      if (at === -1) list.push(value);
      else list.splice(at, 1);
      if (list.length) criteria[facet] = list;
      else delete criteria[facet];
      if (facet === "players" && !hasPlayers()) delete criteria.best;
    }
    criteria = core.cleanCriteria(criteria, criteriaOrders());
    syncChips();
    refreshPool();
  }

  function syncChips() {
    Array.prototype.forEach.call(document.querySelectorAll("#vote-builder .vote-chip"), function (button) {
      var facet = button.getAttribute("data-facet");
      var value = button.getAttribute("data-value") || "";
      var on = facet === "best" ? criteria.best === true && hasPlayers() : selected(facet).indexOf(value) !== -1;
      button.setAttribute("aria-pressed", on ? "true" : "false");
      if (facet === "best") button.disabled = !hasPlayers();
    });
    var mechanic = document.getElementById("vote-mechanic");
    if (mechanic && selected("mechanic").length) mechanic.open = true;
  }

  function removeSlug(slug) {
    if (added.indexOf(slug) !== -1) added = added.filter(function (item) { return item !== slug; });
    if (removed.indexOf(slug) === -1) removed.push(slug);
    if (frozen) frozen = frozen.filter(function (item) { return item !== slug; });
    refreshPool();
  }

  function addBack(slug) {
    removed = removed.filter(function (item) { return item !== slug; });
    var base = filtersTouched ? core.composePool(games(), criteria, [], [], matches) : (frozen || []);
    if (base.indexOf(slug) === -1 && added.indexOf(slug) === -1) added.push(slug);
    if (frozen && frozen.indexOf(slug) === -1) frozen.push(slug);
    refreshPool();
  }

  function addSlug(slug) {
    if (removed.indexOf(slug) !== -1) {
      addBack(slug);
      return;
    }
    if (added.indexOf(slug) === -1) added.push(slug);
    if (!filtersTouched && frozen && frozen.indexOf(slug) === -1) frozen.push(slug);
    searchValue = "";
    var search = document.getElementById("vote-add-search");
    if (search) search.value = "";
    refreshPool();
  }

  function readForm() {
    var title = document.getElementById("vote-title");
    var date = document.getElementById("vote-date");
    var hearts = document.getElementById("vote-hearts");
    var early = document.querySelector("input[name='vote-close'][value='earlier']");
    var time = document.getElementById("vote-close-time");
    return {
      title: title ? title.value : "",
      date: date ? date.value : "",
      hearts: hearts ? hearts.value : "",
      early: !!(early && early.checked),
      time: time ? time.value : ""
    };
  }

  function problemsFor(form, pool) {
    var reserved = core.reservedDateMap(gameDays, pickerVote, pages.map(function (doc) {
      return doc.id === editingId ? "" : doc.eventId;
    }).filter(Boolean));
    return {
      title: core.titleProblem(form.title),
      date: editingId ? "" : core.dateProblem(form.date, Date.now(), reserved),
      hearts: core.heartsProblem(form.hearts, pool.length),
      close: form.early ? core.closesAtProblem(form.date || (editingId ? editingId.slice(6) : ""), form.time, Date.now(), wall) : "",
      pool: pool.length > core.POOL_CAP || pool.length < 1
    };
  }

  function refreshChecks() {
    if (!core || !document.getElementById("vote-builder")) return;
    var form = readForm();
    var pool = currentPool();
    var problems = problemsFor(form, pool);
    var titleError = document.getElementById("vote-title-error");
    var dateError = document.getElementById("vote-date-error");
    var heartsError = document.getElementById("vote-hearts-error");
    var closeError = document.getElementById("vote-close-error");
    if (titleError) titleError.textContent = problems.title;
    if (dateError) dateError.textContent = problems.date;
    if (heartsError) heartsError.textContent = problems.hearts;
    if (closeError) closeError.textContent = problems.close;
    var timeField = document.getElementById("vote-close-time-field");
    if (timeField) timeField.hidden = !form.early;
    var note = document.getElementById("vote-close-note");
    if (note) {
      var eventId = form.date || (editingId ? editingId.slice(6) : "");
      var stamp = form.early && form.time && !problems.close ? eventId + "T" + form.time : core.serverClose(eventId);
      var phrase = stamp ? core.clockLabel(stamp) : "";
      note.textContent = phrase ? "Voting closes at " + phrase + " on this date." : "Voting closes at 2:00 PM ET on this date.";
    }
    var save = document.getElementById("vote-save");
    if (save) save.disabled = saving || problems.pool;
  }

  function copyText(input, note) {
    var text = input ? input.value || "" : "";
    var done = function (ok) {
      if (note) note.textContent = ok ? "Copied" : "Select the link and copy it.";
      if (!ok && input) {
        try { input.focus(); input.select(); } catch (err) {}
      }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
      return;
    }
    done(false);
  }

  function shareCurrent() {
    if (!navigator.share) return;
    var input = document.getElementById("vote-share");
    var title = document.getElementById("vote-title");
    var url = input ? input.value : "";
    if (!url) return;
    var job = navigator.share({
      title: title && title.value ? title.value.trim() : "Game Night",
      url: url
    });
    if (job && typeof job.catch === "function") job.catch(function () {});
  }

  function showLinks(docId, closesAt) {
    var share = document.getElementById("vote-share");
    var results = document.getElementById("vote-results");
    var shareField = document.getElementById("vote-share-field");
    var resultsField = document.getElementById("vote-results-field");
    var copyShare = document.getElementById("vote-copy-share");
    var copyResults = document.getElementById("vote-copy-results");
    var until = document.getElementById("vote-until");
    var shareUrl = core.shareLink(originPath(), docId);
    var resultsUrl = core.resultsLink(originPath(), docId);
    if (share) share.value = shareUrl;
    if (results) results.value = resultsUrl;
    if (shareField) shareField.hidden = false;
    if (resultsField) resultsField.hidden = false;
    if (copyShare) copyShare.hidden = false;
    if (copyResults) copyResults.hidden = false;
    var doShare = document.getElementById("vote-do-share");
    if (doShare) doShare.hidden = !navigator.share;
    if (until) {
      var phrase = core.closePhrase(closesAt);
      until.textContent = phrase ? "Friends can vote until " + phrase + "." : "";
    }
  }

  function findPage(id) {
    var i;
    for (i = 0; i < pages.length; i++) {
      if (pageDocId(pages[i]) === id) return pages[i];
    }
    return null;
  }

  function onSave() {
    if (saving || !core) return;
    var form = readForm();
    var pool = currentPool();
    var problems = problemsFor(form, pool);
    refreshChecks();
    if (problems.title || problems.date || problems.hearts || problems.close || problems.pool) return;
    var eventId = editingId ? editingId.slice(6) : form.date;
    var docId = core.nightId(eventId);
    var editing = editingId;
    saving = true;
    var status = document.getElementById("vote-status");
    if (status) status.textContent = "Saving…";
    var save = document.getElementById("vote-save");
    if (save) save.disabled = true;
    var ready = editing ? loadAll() : Promise.resolve();
    ready.then(function () {
      if (!onPage()) return null;
      var savedRow = editing ? findPage(editing) : null;
      if (editing && !savedRow) {
        saving = false;
        if (status) status.textContent = "Still loading this page. Try again in a moment.";
        refreshChecks();
        return null;
      }
      var data = {
        eventId: eventId,
        title: form.title.trim(),
        picksMax: Number(form.hearts),
        slugs: pool.slice(0, core.POOL_CAP),
        closed: savedRow ? savedRow.closed === true : false,
        createdAt: savedRow ? savedRow.createdAt : null,
        updatedAt: null
      };
      var chosen = core.criteriaForSave(criteria);
      if (Object.keys(chosen).length) data.criteria = chosen;
      if (added.length) data.added = added.slice();
      if (removed.length) data.removed = removed.slice();
      if (form.early && form.time) data.closesAt = eventId + "T" + form.time;
      return window.BGQAuth.firestore().then(function (handle) {
        data.updatedAt = handle.fs.serverTimestamp();
        if (!editing) data.createdAt = handle.fs.serverTimestamp();
        return handle.fs.setDoc(handle.fs.doc(handle.db, "voteEvents", docId), data).then(function () {
          return { docId: docId, closesAt: data.closesAt || core.serverClose(eventId) };
        });
      });
    }).then(function (saved) {
      if (!saved || !onPage()) return;
      if (status) status.textContent = "Saved.";
      editingId = saved.docId;
      storedCreatedAt = null;
      var date = document.getElementById("vote-date");
      if (date) {
        date.value = saved.docId.slice(6);
        date.disabled = true;
      }
      var lock = document.getElementById("vote-date-lock");
      if (lock) lock.hidden = false;
      var heartsNote = document.getElementById("vote-hearts-note");
      if (heartsNote) heartsNote.hidden = false;
      var heading = document.getElementById("vote-form-heading");
      if (heading) heading.textContent = "Edit this vote page";
      showLinks(saved.docId, saved.closesAt);
      return loadAll();
    }).then(function () {
      saving = false;
      refreshChecks();
    }).catch(function (err) {
      saving = false;
      if (status) status.textContent = core.saveErrorMessage(err && err.code);
      refreshChecks();
    });
  }

  function pageDocId(doc) {
    return doc.id || core.nightId(doc.eventId);
  }

  function linkLine(label, url, opts) {
    opts = opts || {};
    var wrap = el("div", { className: "vote-link" });
    wrap.appendChild(el("span", { className: "vote-link-label" }, label));
    var input = el("input", {
      type: "text",
      readonly: "readonly",
      "aria-label": label,
      className: opts.inputClass || ""
    });
    input.value = url || "";
    wrap.appendChild(input);
    var actions = el("div", { className: "vote-link-actions" });
    var note = el("span", { className: "vote-copied", role: "status" });
    var copy = el("button", { type: "button", "aria-label": "Copy " + label.toLowerCase() }, "Copy");
    copy.addEventListener("click", function () { copyText(input, note); });
    actions.appendChild(copy);
    if (opts.share && navigator.share) {
      var share = el("button", { type: "button", "aria-label": "Share link" }, "Share");
      share.addEventListener("click", function () {
        if (!navigator.share || !input.value) return;
        var job = navigator.share({ title: opts.title || "Game Night", url: input.value });
        if (job && typeof job.catch === "function") job.catch(function () {});
      });
      actions.appendChild(share);
    }
    actions.appendChild(note);
    wrap.appendChild(actions);
    return wrap;
  }

  function paintPages() {
    var box = document.getElementById("vote-pages");
    var empty = document.getElementById("vote-pages-empty");
    if (!box) return;
    box.replaceChildren();
    if (empty) empty.hidden = pages.length > 0;
    pages.forEach(function (doc) {
      var row = el("div", { className: "vote-page" });
      var copy = el("div", { className: "vote-page-copy" });
      copy.appendChild(el("div", { className: "vote-page-title" }, doc.title || "Game Night"));
      var status = core.pageStatus(doc, Date.now(), wall);
      var detail = (doc.eventId || "") + " · " + (Array.isArray(doc.slugs) ? doc.slugs.length : 0) + " games · " + (doc.picksMax || "") + " hearts per person";
      copy.appendChild(el("div", {}, detail));
      copy.appendChild(el("div", { className: "vote-page-status" }, status));
      row.appendChild(copy);
      var docId = pageDocId(doc);
      row.appendChild(linkLine("Share link", core.shareLink(originPath(), docId), {
        share: true,
        title: doc.title || "Game Night",
        inputClass: "vote-link-share"
      }));
      row.appendChild(linkLine("Results link", core.resultsLink(originPath(), docId), {
        inputClass: "vote-link-results"
      }));
      var actions = el("div", { className: "vote-actions" });
      var edit = el("button", { type: "button" }, "Edit");
      edit.addEventListener("click", function () { startEdit(doc); });
      actions.appendChild(edit);
      if (status !== "Ended" || doc.closed === true) {
        var openWindow = core.serverWindowOpen(doc.eventId, Date.now(), wall);
        if (doc.closed === true && openWindow) {
          actions.appendChild(toggleButton(doc, false, "Reopen"));
        } else if (doc.closed !== true && status === "Open") {
          actions.appendChild(toggleButton(doc, true, "Close"));
        }
      }
      row.appendChild(actions);
      box.appendChild(row);
    });
  }

  function linkButton(label, url) {
    var button = el("button", { type: "button" }, label);
    button.addEventListener("click", function () {
      var status = document.getElementById("vote-status");
      var done = function (ok) {
        if (status) status.textContent = ok ? "Copied" : "Select the link and copy it.";
        if (!ok) {
          var share = document.getElementById("vote-share");
          var shareField = document.getElementById("vote-share-field");
          if (share && shareField) {
            share.value = url;
            shareField.hidden = false;
            try { share.focus(); share.select(); } catch (err) {}
          }
        }
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () { done(true); }, function () { done(false); });
        return;
      }
      done(false);
    });
    return button;
  }

  function toggleButton(doc, closed, label) {
    var button = el("button", { type: "button" }, label);
    button.addEventListener("click", function () { setClosed(doc, closed); });
    return button;
  }

  function setClosed(doc, closed) {
    if (saving) return;
    var docId = pageDocId(doc);
    var data = {
      eventId: doc.eventId,
      title: doc.title,
      picksMax: doc.picksMax,
      slugs: Array.isArray(doc.slugs) ? doc.slugs.slice() : [],
      closed: closed,
      createdAt: doc.createdAt,
      updatedAt: null
    };
    var chosen = core.criteriaForSave(doc.criteria);
    if (Object.keys(chosen).length) data.criteria = chosen;
    if (Array.isArray(doc.added) && doc.added.length) data.added = doc.added.slice();
    if (Array.isArray(doc.removed) && doc.removed.length) data.removed = doc.removed.slice();
    if (doc.closesAt) data.closesAt = doc.closesAt;
    saving = true;
    var status = document.getElementById("vote-status");
    if (status) status.textContent = "Saving…";
    window.BGQAuth.firestore().then(function (handle) {
      data.updatedAt = handle.fs.serverTimestamp();
      return handle.fs.setDoc(handle.fs.doc(handle.db, "voteEvents", docId), data);
    }).then(function () {
      saving = false;
      if (status) status.textContent = closed ? "Voting is closed." : "Voting is open.";
      return loadAll();
    }).catch(function (err) {
      saving = false;
      if (status) status.textContent = core.saveErrorMessage(err && err.code);
    });
  }

  function startEdit(doc) {
    editingId = pageDocId(doc);
    storedCreatedAt = doc.createdAt;
    criteria = core.cleanCriteria(doc.criteria || {}, criteriaOrders());
    criteria.owners = ownersForSavedPool(doc.slugs);
    criteria = core.cleanCriteria(criteria, criteriaOrders());
    removed = core.cleanSlugList(doc.removed);
    added = core.cleanSlugList(doc.added);
    frozen = core.cleanSlugList(doc.slugs).filter(function (slug) {
      var game = bySlug(slug);
      return !!(game && isPlayable(game));
    });
    filtersTouched = false;
    var title = document.getElementById("vote-title");
    var date = document.getElementById("vote-date");
    var hearts = document.getElementById("vote-hearts");
    if (title) title.value = doc.title || "Game Night";
    if (date) {
      date.value = doc.eventId || "";
      date.disabled = true;
    }
    if (hearts) hearts.value = String(doc.picksMax || 8);
    var lock = document.getElementById("vote-date-lock");
    if (lock) lock.hidden = false;
    var heartsNote = document.getElementById("vote-hearts-note");
    if (heartsNote) heartsNote.hidden = false;
    var early = document.querySelector("input[name='vote-close'][value='earlier']");
    var def = document.querySelector("input[name='vote-close'][value='default']");
    var time = document.getElementById("vote-close-time");
    if (doc.closesAt && String(doc.closesAt).indexOf("T") !== -1) {
      if (early) early.checked = true;
      if (time) time.value = String(doc.closesAt).split("T")[1] || "";
    } else {
      if (def) def.checked = true;
      if (time) time.value = "";
    }
    var heading = document.getElementById("vote-form-heading");
    if (heading) heading.textContent = "Edit this vote page";
    syncChips();
    refreshPool();
    showLinks(editingId, doc.closesAt || core.serverClose(doc.eventId));
    var formHeading = document.getElementById("vote-form-heading");
    if (formHeading && formHeading.scrollIntoView) {
      try { formHeading.scrollIntoView({ block: "start" }); } catch (err) { formHeading.scrollIntoView(); }
    }
  }

  function paintFixed() {
    var box = document.getElementById("vote-fixed");
    if (!box || !core) return;
    box.replaceChildren();
    core.fixedPages(pickerVote).forEach(function (page) {
      var row = el("div", { className: "vote-fixed-row" });
      var copy = el("div", { className: "vote-pool-copy" });
      copy.appendChild(el("div", { className: "vote-page-title" }, page.title));
      copy.appendChild(el("div", {}, (page.eventId || "") + (page.picksMax != null ? " · " + page.picksMax + " hearts per person" : "")));
      row.appendChild(copy);
      var share = page.key
        ? originPath() + "#/pick?who=cody&event=" + encodeURIComponent(page.key)
        : originPath() + "#/pick?who=cody";
      var results = page.key
        ? originPath() + "#/pick/results?who=cody&event=" + encodeURIComponent(page.key)
        : originPath() + "#/pick/results?who=cody";
      row.appendChild(linkButton("Copy share link for " + page.title, share));
      row.appendChild(linkButton("Copy results link for " + page.title, results));
      box.appendChild(row);
    });
  }

  function loadAll() {
    var gen = ++generation;
    return Promise.all([
      window.BGQAuth.firestore().then(function (handle) {
        var fs = handle.fs;
        var query = fs.query(
          fs.collection(handle.db, "voteEvents"),
          fs.orderBy("eventId", "desc"),
          fs.limit(100)
        );
        return fs.getDocs(query).then(function (snap) {
          return (snap.docs || []).map(function (doc) {
            var data = doc.data() || {};
            data.id = doc.id;
            return data;
          });
        });
      }),
      fetch("./data/picker-vote.json", { cache: "no-store" }).then(function (res) { return res.json(); }),
      fetch("./data/game-days.json", { cache: "no-store" }).then(function (res) { return res.json(); })
    ]).then(function (result) {
      if (gen !== generation || !onPage() || !isOwner()) return;
      pages = result[0];
      pickerVote = result[1] && typeof result[1] === "object" ? result[1] : {};
      gameDays = result[2] && Array.isArray(result[2].dates) ? result[2].dates : [];
      fixed = core.fixedPages(pickerVote);
      paintPages();
      paintFixed();
      refreshChecks();
    }).catch(function (err) {
      if (gen !== generation || !onPage()) return;
      var status = document.getElementById("vote-status");
      if (status) status.textContent = core.saveErrorMessage(err && err.code);
    });
  }

  function paint() {
    if (!onPage()) return;
    document.title = "Vote builder \u00b7 Board Game Quick";
    if (!isOwner()) {
      showGate();
      return;
    }
    ensureCore().then(function () {
      if (!onPage() || !isOwner()) return;
      if (!built) {
        showShell();
        loadAll();
      }
    }).catch(function () {
      if (!onPage()) return;
      showGate();
    });
  }

  function ensureCore() {
    if (core) return Promise.resolve(core);
    return import("./vote-events-core.mjs").then(function (mod) {
      core = mod;
      return core;
    });
  }

  function ensureListen() {
    if (listening || !window.BGQAuth || typeof window.BGQAuth.subscribe !== "function") return;
    listening = true;
    window.BGQAuth.subscribe(function () { paint(); });
  }

  window.BGQVoteBuilder = {
    render: function (next) {
      if (next) ctx = next;
      ensureListen();
      if (window.BGQAuth && window.BGQAuth.whenReady) window.BGQAuth.whenReady.then(paint);
      else paint();
    }
  };
})();
