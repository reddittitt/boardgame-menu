/* Private 2027 goals page. Ciphertext is fetched from this origin only.
   Nothing from the plan is rendered until decryption succeeds. */
(function () {
  "use strict";

  var UNPAIRED = "This plan is only available on a paired device";
  var PLAN_URL = "./data/goals-2027.enc.json";
  var PLAYS_URL = "./data/goals-2027-plays.enc.json";
  var DB_NAME = "bgq-goals-2027";
  var DB_VERSION = 1;
  var STORE = "kv";
  var KEY_ID = "device-key";
  var SWAP_ID = "swaps";

  var cryptoMod = null;
  var core = null;
  var replanMod = null;
  var renderGen = 0;
  var state = {
    paired: false,
    unlocked: false,
    error: "",
    payload: null,
    plays: null,
    swaps: {},
    key: null
  };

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

  function isGoals() {
    var raw = (window.location.hash || "").replace(/^#\/?/, "").split("?")[0];
    return (raw.split("/")[0] || "").toLowerCase() === "goals";
  }

  function todayIso() {
    var now = new Date();
    var y = now.getFullYear();
    var m = String(now.getMonth() + 1).padStart(2, "0");
    var d = String(now.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + d;
  }

  function ensureStyles() {
    if (document.getElementById("goals-styles")) return;
    var style = document.createElement("style");
    style.id = "goals-styles";
    style.textContent = [
      ".goals-page{min-width:0;max-width:100%;overflow-wrap:anywhere;color:var(--fg,#111);padding:0 0 24px}",
      ".goals-page h1{margin:0 0 8px;font-size:1.6rem}",
      ".goals-page h2{margin:18px 0 8px;font-size:1.15rem}",
      ".goals-page h3{margin:12px 0 6px;font-size:1rem}",
      ".goals-page p{margin:0 0 8px;line-height:1.4}",
      ".goals-page button,.goals-page summary,.goals-page input,.goals-page select{box-sizing:border-box;min-height:44px;font:inherit;color:var(--fg,#111)}",
      ".goals-page button{padding:8px 12px;border-radius:12px;border:1px solid var(--border,#dcdce6);background:var(--card,#fff);cursor:pointer}",
      ".goals-page input,.goals-page select{width:100%;padding:8px 10px;border-radius:12px;border:1px solid var(--border,#dcdce6);background:var(--card,#fff)}",
      ".goals-page button:focus-visible,.goals-page a:focus-visible,.goals-page summary:focus-visible,.goals-page input:focus-visible,.goals-page select:focus-visible{outline:3px solid var(--brand,#0b63ff);outline-offset:2px}",
      ".goals-card{background:var(--card,#fff);border:1px solid var(--border,#e6e6ef);border-radius:16px;padding:12px;margin:0 0 12px}",
      ".goals-muted{color:var(--muted,#3a3a3a);font-size:.9rem}",
      ".goals-status{font-weight:650}",
      ".goals-bar-track{height:10px;border-radius:999px;background:var(--border,#dcdce6);overflow:hidden;margin:6px 0}",
      ".goals-bar-fill{display:block;height:100%;background:var(--fg,#111);border-radius:999px}",
      ".goals-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border,#e6e6ef)}",
      ".goals-row:last-child{border-bottom:0}",
      ".goals-name{flex:1 1 10rem;min-width:0}",
      ".goals-count{font-variant-numeric:tabular-nums;font-weight:650}",
      ".goals-tag{display:inline-block;margin-left:6px;padding:1px 6px;border-radius:999px;border:1px solid var(--border,#dcdce6);font-size:.75rem}",
      ".goals-check{color:var(--brand,#0b63ff);font-weight:700;margin-right:4px}",
      ".goals-list{margin:0;padding:0;list-style:none}",
      ".goals-list li{margin:0 0 6px}",
      ".goals-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}",
      ".goals-swap{flex:1 1 12rem;min-width:0}"
    ].join("");
    document.head.appendChild(style);
  }

  function loadModules() {
    if (cryptoMod && core) return Promise.resolve();
    return Promise.all([
      import("./goals-crypto.mjs"),
      import("./goals-core.mjs"),
      import("./goals-replan.mjs")
    ]).then(function (mods) {
      cryptoMod = mods[0];
      core = mods[1];
      replanMod = mods[2];
    });
  }

  function openDb() {
    return new Promise(function (resolve, reject) {
      var req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }

  function idbGet(key) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE, "readonly");
        var req = tx.objectStore(STORE).get(key);
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(req.error); };
      });
    });
  }

  function idbSet(key, value) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).put(value, key);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { reject(tx.error); };
      });
    });
  }

  function idbDel(key) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).delete(key);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { reject(tx.error); };
      });
    });
  }

  function fetchEnvelope(url) {
    return fetch(url, { credentials: "same-origin", cache: "no-store" }).then(function (res) {
      if (!res.ok) throw new Error("missing");
      return res.json();
    }).then(function (json) {
      return cryptoMod.parseEnvelope(json);
    });
  }

  function paintUnpaired(appEl, message) {
    appEl.replaceChildren();
    var page = el("div", { className: "goals-page" });
    var card = el("div", { className: "goals-card" });
    card.appendChild(el("p", { className: "goals-status" }, UNPAIRED));
    if (message) card.appendChild(el("p", { className: "goals-muted" }, message));
    var form = el("form");
    var label = el("label", { for: "goals-passphrase" }, "Passphrase");
    var input = el("input", {
      id: "goals-passphrase",
      name: "passphrase",
      type: "password",
      autocomplete: "off",
      autocapitalize: "off",
      spellcheck: "false"
    });
    var actions = el("div", { className: "goals-actions" });
    var submit = el("button", { type: "submit" }, "Open on this device");
    actions.appendChild(submit);
    form.appendChild(label);
    form.appendChild(input);
    form.appendChild(actions);
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      pairDevice(appEl, input.value);
    });
    card.appendChild(form);
    page.appendChild(card);
    appEl.appendChild(page);
  }

  function bar(fill, total) {
    var track = el("div", { className: "goals-bar-track" });
    var inner = el("span", { className: "goals-bar-fill" });
    var pct = total > 0 ? Math.max(0, Math.min(100, (fill / total) * 100)) : 0;
    inner.style.width = pct + "%";
    track.appendChild(inner);
    return track;
  }

  function gameTags(game) {
    var tags = [];
    if (core.heavyOrLong(game)) {
      if (game.weightClass === "heavy" || String(game.sizeLengthClass || "").indexOf("heavy") !== -1) tags.push("heavy");
      if (game.lengthClass === "long" || String(game.sizeLengthClass || "").indexOf("long") !== -1 || game.heavyOrLong) {
        if (tags.indexOf("long") === -1 && (game.lengthClass === "long" || String(game.sizeLengthClass || "").indexOf("long") !== -1 || game.heavyOrLong)) {
          tags.push(game.heavyOrLong && tags.indexOf("heavy") === -1 && tags.indexOf("long") === -1 ? "heavy/long" : "long");
        }
      }
    }
    return tags;
  }

  function appendTags(node, game) {
    gameTags(game).forEach(function (tag) {
      node.appendChild(el("span", { className: "goals-tag" }, tag));
    });
  }

  function slotMetaLine(view) {
    var bits = [];
    if (view.day) bits.push(view.day);
    if (view.date && (view.endDate || view.end) && (view.endDate || view.end) !== view.date) {
      bits.push(view.date + " to " + (view.endDate || view.end));
    } else if (view.date) bits.push(view.date);
    else if (view.start && view.end) bits.push(view.start + " to " + view.end);
    else if (view.start) bits.push(view.start);
    if (view.players) bits.push(/^\d+$/.test(String(view.players)) ? view.players + " players" : String(view.players));
    if (view.length) bits.push(view.length);
    return bits.join(" · ");
  }

  function appendSlot(parent, slot, payload, plays, week, showChecks) {
    var view = core.normalizeSlot(slot, payload.plan && payload.plan.slots);
    parent.appendChild(el("h3", null, view.name));
    var meta = slotMetaLine(view);
    if (meta) parent.appendChild(el("p", { className: "goals-muted" }, meta));
    if (view.flexible) parent.appendChild(el("p", { className: "goals-muted" }, "Flexible slot"));
    if (view.conflictNote) parent.appendChild(el("p", { className: "goals-status" }, view.conflictNote));
    if (view.dateNote) parent.appendChild(el("p", { className: "goals-status" }, view.dateNote));
    if (view.skipped) parent.appendChild(el("p", { className: "goals-muted" }, view.skipReason || "Skipped"));
    if (!view.date && view.dateStatus) parent.appendChild(el("p", { className: "goals-muted" }, view.dateStatus));
    else if (view.dateStatus && /TBD/i.test(view.dateStatus)) parent.appendChild(el("p", { className: "goals-muted" }, view.dateStatus));
      if (view.open) parent.appendChild(el("p", { className: "goals-muted" }, view.open));
    var list = el("ul", { className: "goals-list" });
    (view.games || []).forEach(function (game) {
      var item = el("li");
      if (showChecks && core.playedThisWeek(payload, plays, week, game)) {
        item.appendChild(el("span", { className: "goals-check" }, "✓"));
      }
      item.appendChild(document.createTextNode(game.name));
      if (game.movedFrom) item.appendChild(el("span", { className: "goals-muted" }, " moved from " + game.movedFrom));
      appendTags(item, game);
      list.appendChild(item);
    });
    parent.appendChild(list);
    (view.days || []).forEach(function (day) {
      var dayBlock = el("div");
      dayBlock.appendChild(el("p", { className: "goals-muted" }, (day.date || ("Day " + day.day))));
      var dayList = el("ul", { className: "goals-list" });
      (day.games || []).forEach(function (game) {
        var item = el("li", null, game.name);
        appendTags(item, game);
        dayList.appendChild(item);
      });
      dayBlock.appendChild(dayList);
      parent.appendChild(dayBlock);
    });
  }

  function paintUnlocked(appEl) {
    var payload = state.payload;
    var plays = state.plays || { plays: [], updated: "" };
    var today = todayIso();
    var replanned = replanMod.replanSchedule(payload, plays, { today: today, swaps: state.swaps });
    var live = Object.assign({}, payload, { plan: Object.assign({}, payload.plan, { weeks: replanned.weeks }) });
    var header = replanned.pace;
    var ten = core.tenByTenProgress(payload, plays, state.swaps);
    var week = core.findWeek(live, today);
    var upcoming = core.upcomingWeeks(live, today);
    var remaining = core.remainingBySlot(live, plays);

    appEl.replaceChildren();
    var page = el("div", { className: "goals-page" });
    page.appendChild(el("h1", null, "2027 Goals"));

    var head = el("div", { className: "goals-card" });
    head.appendChild(el("p", { className: "goals-status" }, "Played " + header.played + " of " + header.total));
    head.appendChild(bar(header.played, header.total));
    head.appendChild(el("p", { className: "goals-muted" }, header.playStatus + " for this month's checkpoint"));
    if (replanned.changed) head.appendChild(el("p", { className: "goals-muted" }, "Pace recalculated from plays"));
    head.appendChild(el("p", { className: "goals-status" }, "10x10: " + header.tenTotal + " of " + header.tenTarget));
    head.appendChild(bar(header.tenTotal, header.tenTarget));
    head.appendChild(el("p", { className: "goals-muted" }, header.tenStatus + " for this month's checkpoint"));
    if (plays.updated) {
      head.appendChild(el("p", { className: "goals-muted" }, "Plays updated " + core.formatUpdated(plays.updated)));
    }
    page.appendChild(head);

    var tenCard = el("div", { className: "goals-card" });
    tenCard.appendChild(el("h2", null, "10x10"));
    ten.rows.forEach(function (row) {
      var line = el("div", { className: "goals-row" });
      var name = el("div", { className: "goals-name" }, row.name);
      if (row.swappedFromName) name.appendChild(el("span", { className: "goals-muted" }, " (swapped in for " + row.swappedFromName + ")"));
      line.appendChild(name);
      line.appendChild(el("div", { className: "goals-count" }, row.shown + " of 10"));
      var select = el("select", { className: "goals-swap", "aria-label": "Swap " + row.name });
      var keep = el("option", { value: "" }, row.swappedFrom ? "Restore original" : "Keep this game");
      select.appendChild(keep);
      ten.reserves.forEach(function (reserve) {
        var id = String(reserve.bggId);
        if (ten.usedReserves[reserve.bggId] && String(row.bggId) !== id) return;
        var opt = el("option", { value: id }, reserve.name + " (optional swap)");
        if (String(row.bggId) === id) opt.selected = true;
        select.appendChild(opt);
      });
      select.addEventListener("change", function () {
        var mainId = String(row.swappedFrom || row.bggId);
        if (!select.value) delete state.swaps[mainId];
        else state.swaps[mainId] = Number(select.value);
        saveSwaps().then(function () { paintUnlocked(appEl); });
      });
      line.appendChild(select);
      tenCard.appendChild(line);
    });
    tenCard.appendChild(el("h3", null, "Reserves"));
    ten.reserves.forEach(function (reserve) {
      var line = el("div", { className: "goals-row" });
      line.appendChild(el("div", { className: "goals-name" }, reserve.name));
      line.appendChild(el("div", { className: "goals-muted" }, "optional swap"));
      tenCard.appendChild(line);
    });
    page.appendChild(tenCard);

    var weekCard = el("div", { className: "goals-card" });
    weekCard.appendChild(el("h2", null, "This week"));
    if (!week) {
      weekCard.appendChild(el("p", { className: "goals-muted" }, "No planned week for today."));
    } else {
      weekCard.appendChild(el("p", { className: "goals-muted" }, week.start + " to " + week.end));
      if (week.catchUpBuffer) weekCard.appendChild(el("p", { className: "goals-muted" }, "Catch-up week"));
      if (week.note) weekCard.appendChild(el("p", { className: "goals-muted" }, week.note));
      (week.slots || []).forEach(function (slot) {
        appendSlot(weekCard, slot, payload, plays, week, true);
      });
      (replanned.offPlanPlays || []).filter(function (play) {
        return week && play.date >= week.start && play.date <= week.end;
      }).forEach(function (play) {
        var line = el("p", null, play.name + " ");
        line.appendChild(el("span", { className: "goals-tag" }, "Played off-plan"));
        weekCard.appendChild(line);
      });
    }
    page.appendChild(weekCard);

    var upcomingCard = el("div", { className: "goals-card" });
    upcomingCard.appendChild(el("h2", null, "Upcoming weeks"));
    var months = {};
    var monthOrder = [];
    upcoming.forEach(function (item) {
      var key = core.monthKey(item.start) || "later";
      if (!months[key]) {
        months[key] = [];
        monthOrder.push(key);
      }
      months[key].push(item);
    });
    monthOrder.forEach(function (key) {
      var details = el("details");
      details.appendChild(el("summary", null, key));
      months[key].forEach(function (item) {
        var block = el("div");
        block.appendChild(el("p", { className: "goals-status" }, "Week of " + item.start));
        if (item.catchUpBuffer) block.appendChild(el("p", { className: "goals-muted" }, "Catch-up week"));
        (item.slots || []).forEach(function (slot) {
          appendSlot(block, slot, payload, plays, item, false);
        });
        details.appendChild(block);
      });
      upcomingCard.appendChild(details);
    });
    page.appendChild(upcomingCard);

    var remainCard = el("div", { className: "goals-card" });
    remainCard.appendChild(el("h2", null, "Not played yet"));
    remaining.forEach(function (group) {
      remainCard.appendChild(el("h3", null, group.label));
      var list = el("ul", { className: "goals-list" });
      group.games.forEach(function (game) {
        var item = el("li", null, game.name);
        if (!game.arrived) item.appendChild(el("span", { className: "goals-muted" }, " — " + game.arrival));
        list.appendChild(item);
      });
      remainCard.appendChild(list);
    });
    page.appendChild(remainCard);

    var forget = el("div", { className: "goals-actions" });
    var forgetBtn = el("button", { type: "button" }, "Forget this device");
    forgetBtn.addEventListener("click", function () {
      forgetDevice(appEl);
    });
    forget.appendChild(forgetBtn);
    page.appendChild(forget);
    appEl.appendChild(page);
  }

  function saveSwaps() {
    if (!state.key) return Promise.resolve();
    return cryptoMod.encryptWithKey(state.key, state.swaps || {}).then(function (blob) {
      return idbSet(SWAP_ID, blob);
    });
  }

  function loadSwaps() {
    if (!state.key) return Promise.resolve({});
    return idbGet(SWAP_ID).then(function (blob) {
      if (!blob) return {};
      return cryptoMod.decryptWithKey(blob, state.key).catch(function () { return {}; });
    });
  }

  function unlockWithKey(appEl, key) {
    state.key = key;
    return Promise.all([
      fetchEnvelope(PLAN_URL),
      fetchEnvelope(PLAYS_URL).catch(function () { return null; })
    ]).then(function (files) {
      return cryptoMod.decryptEnvelope(files[0], key).then(function (payload) {
        var playsJob = files[1]
          ? cryptoMod.decryptEnvelope(files[1], key).catch(function () {
            return { plays: [], updated: "" };
          })
          : Promise.resolve({ plays: [], updated: "" });
        return Promise.resolve(playsJob).then(function (plays) {
          return { payload: payload, plays: plays && Array.isArray(plays.plays) ? plays : { plays: [], updated: "" } };
        });
      });
    }).then(function (data) {
      state.payload = data.payload;
      state.plays = data.plays || { plays: [], updated: "" };
      state.unlocked = true;
      state.paired = true;
      return loadSwaps();
    }).then(function (swaps) {
      state.swaps = swaps && typeof swaps === "object" ? swaps : {};
      if (!isGoals()) return;
      document.title = "2027 Goals · Board Game Quick";
      paintUnlocked(appEl);
    });
  }

  function pairDevice(appEl, passphrase) {
    var secret = String(passphrase || "");
    paintUnpaired(appEl, "");
    loadModules().then(function () {
      return fetchEnvelope(PLAN_URL).then(function (planEnv) {
        return cryptoMod.keyFromPassphrase(secret, planEnv).then(function (key) {
          return cryptoMod.decryptEnvelope(planEnv, key).then(function () {
            return idbSet(KEY_ID, key).then(function () { return key; });
          });
        });
      });
    }).then(function (key) {
      secret = "";
      return unlockWithKey(appEl, key);
    }).catch(function () {
      secret = "";
      state.unlocked = false;
      paintUnpaired(appEl, "That passphrase did not open the plan.");
    });
  }

  function forgetDevice(appEl) {
    state.key = null;
    state.payload = null;
    state.plays = null;
    state.swaps = {};
    state.unlocked = false;
    state.paired = false;
    Promise.all([idbDel(KEY_ID), idbDel(SWAP_ID)]).catch(function () {}).then(function () {
      document.title = "Board Game Quick";
      paintUnpaired(appEl, "");
    });
  }

  function render(opts) {
    var appEl = opts && opts.appEl ? opts.appEl : document.getElementById("app");
    if (!appEl) return;
    ensureStyles();
    var gen = ++renderGen;
    document.title = "Board Game Quick";
    paintUnpaired(appEl, "");
    loadModules().then(function () {
      return idbGet(KEY_ID);
    }).then(function (key) {
      if (gen !== renderGen || !isGoals()) return;
      if (!key) {
        paintUnpaired(appEl, "");
        return;
      }
      return unlockWithKey(appEl, key).catch(function () {
        return Promise.all([idbDel(KEY_ID), idbDel(SWAP_ID)]).then(function () {
          if (gen !== renderGen || !isGoals()) return;
          paintUnpaired(appEl, "");
        });
      });
    }).catch(function () {
      if (gen !== renderGen || !isGoals()) return;
      paintUnpaired(appEl, "");
    });
  }

  window.BGQGoals = {
    render: render,
    unpairedMessage: UNPAIRED
  };
})();
