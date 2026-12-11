/* Shelves for approved friends. Firestore is read only while this page is open. */
(function () {
  "use strict";

  var CACHE_MS = 5 * 60 * 1000;
  var WRITE_MS = 600;
  var SEARCH_CAP = 30;
  var core = null;
  var games = [];
  var gamesReady = false;
  var byId = {};
  var knownIds = {};
  var coverFor = function () { return ""; };
  var hrefFor = function (slug) { return "/game/" + slug + "/"; };
  var cache = null;
  var inflight = null;
  var confirmed = null;
  var optimistic = null;
  var timer = null;
  var writing = false;
  var dirty = false;
  var tab = "friends";
  var openId = "";
  var mineQuery = "";
  var friendQuery = "";
  var customDraft = "";
  var catalogOffer = null;
  var statusText = "";
  var errorMessage = "";
  var importStatus = "";
  var importPreview = null;
  var importMode = "add";
  var importBusy = false;
  var importTimer = null;
  var importAbort = null;
  var importGen = 0;
  var importSave = false;
  var importEndpoint = "";
  var unownedIds = {};
  var loansItems = [];
  var loansReady = false;
  var loansDocExists = false;
  var loansCreatedAt = null;
  var loansError = "";
  var loanStatus = "";
  var loanNameDraft = "";
  var loanGameKey = "";
  var loanWriting = false;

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

  function isShelves() {
    var raw = (window.location.hash || "").replace(/^#\/?/, "").split("?")[0];
    var first = (raw.split("/")[0] || "").toLowerCase();
    return first === "shelves";
  }

  function ensureStyles() {
    if (document.getElementById("shelves-styles")) return;
    var style = document.createElement("style");
    style.id = "shelves-styles";
    style.textContent = [
      ".shelves-page{min-width:0;max-width:100%;overflow-wrap:anywhere}",
      ".shelves-page h1{margin:0 0 8px;font-size:1.6rem;color:var(--fg,#111)}",
      ".shelves-page h2,.shelves-page h3{margin:0 0 8px;color:var(--fg,#111)}",
      ".shelves-top,.shelves-tabs,.shelves-person{display:flex;flex-wrap:wrap;gap:8px;align-items:center;min-width:0;max-width:100%}",
      ".shelves-top{justify-content:space-between;margin-bottom:8px}",
      ".shelves-tabs{margin:0 0 12px}",
      ".shelves-page button,.shelves-page input{box-sizing:border-box;min-height:44px;font:inherit;color:var(--fg,#111)}",
      ".shelves-page button{padding:8px 12px;border-radius:12px;border:1px solid var(--border,#dcdce6);background:var(--card,#fff);cursor:pointer}",
      ".shelves-page input{width:100%;padding:8px 12px;border-radius:10px;border:1px solid var(--border,#dcdce6);background:var(--card,#fff);font-size:16px}",
      ".shelves-page button:focus-visible,.shelves-page input:focus-visible,.shelves-page a:focus-visible{outline:3px solid var(--brand,#0b63ff);outline-offset:2px}",
      ".shelves-tab[aria-selected='true']{background:var(--fg,#111);color:var(--bg,#fff);border-color:var(--fg,#111)}",
      ".shelves-primary{background:var(--fg,#111);color:var(--bg,#fff);border-color:var(--fg,#111)}",
      ".shelves-status{margin:0 0 12px;font-weight:650;color:var(--fg,#111)}",
      ".shelves-status:empty{display:none}",
      ".shelves-copy,.shelves-empty,.shelves-note{margin:0 0 12px;color:var(--fg,#111);line-height:1.4}",
      ".shelves-note{color:var(--muted,#3a3a3a)}",
      ".shelves-people{display:flex;flex-direction:column;gap:8px;margin:0;padding:0;list-style:none;min-width:0}",
      ".shelves-page .shelves-person{width:100%;text-align:left;justify-content:space-between;border-radius:16px;padding:10px 12px}",
      ".shelves-person-name{font-weight:750}",
      ".shelves-person-count{color:var(--muted,#3a3a3a)}",
      ".shelves-mine-tag{border:1px solid var(--border,#dcdce6);border-radius:999px;padding:2px 8px;font-size:.85rem}",
      ".shelves-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:10px;margin:0 0 12px;padding:0;list-style:none;min-width:0;max-width:100%}",
      ".shelves-tile{display:flex;flex-direction:column;gap:8px;min-width:0;max-width:100%;margin:0;padding:8px;box-sizing:border-box;border-radius:16px;border:1px solid var(--border,#dcdce6);background:var(--card,#fff);color:var(--fg,#111)}",
      ".shelves-tile-link{display:flex;flex-direction:column;gap:6px;min-width:0;flex:1 1 auto;color:inherit;text-decoration:none}",
      ".shelves-tile-cover{display:block;position:relative;width:100%;aspect-ratio:3/4;border-radius:12px;overflow:hidden;background:color-mix(in srgb,var(--fg,#111) 8%,transparent)}",
      ".shelves-tile-cover img{width:100%;height:100%;object-fit:cover;display:block}",
      ".shelves-tile-cover-empty{display:flex;align-items:center;justify-content:center;background:color-mix(in srgb,var(--accent,#0b63ff) 18%,var(--card,#fff))}",
      ".shelves-tile-mark{font-family:Merriweather,Georgia,serif;font-size:1.6rem;font-weight:700;color:var(--fg,#111)}",
      ".shelves-tile-name{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-clamp:2;overflow:hidden;min-height:calc(1.2em * 2);font-family:Merriweather,Georgia,serif;font-size:.95rem;font-weight:700;line-height:1.2;overflow-wrap:anywhere}",
      ".shelves-tile-type{box-sizing:border-box;width:100%;aspect-ratio:3/4;margin:0;padding:12px;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;border-radius:12px;background:color-mix(in srgb,var(--accent,#0b63ff) 22%,var(--card,#fff));color:var(--fg,#111);font-family:Merriweather,Georgia,serif;font-weight:700;font-size:1.05rem;line-height:1.25;overflow-wrap:anywhere}",
      ".shelves-tile button{width:100%;min-width:44px;min-height:44px;padding:8px 6px;font-size:16px;line-height:1.15;white-space:normal}",
      ".shelves-tile button[aria-pressed='true']{background:var(--accent,#007aff);color:#15100d;border-color:transparent;font-weight:750}",
      ".shelves-loans{margin:16px 0 0;padding:12px;border-radius:16px;border:1px solid var(--border,#dcdce6);background:var(--card,#fff);min-width:0;max-width:100%;box-sizing:border-box}",
      ".shelves-loans h2{font-size:1.15rem}",
      ".shelves-loan-list{display:flex;flex-direction:column;gap:8px;margin:0 0 12px;padding:0;list-style:none;min-width:0;max-width:100%}",
      ".shelves-loan{display:flex;flex-wrap:wrap;gap:8px;align-items:center;min-width:0;max-width:100%;margin:0;padding:8px;box-sizing:border-box;border-radius:12px;border:1px solid var(--border,#dcdce6)}",
      ".shelves-loan-name{flex:1 1 10rem;min-width:0;font-weight:750;overflow-wrap:anywhere}",
      ".shelves-loan-actions{display:flex;flex-wrap:wrap;gap:8px;flex:1 1 100%;min-width:0}",
      ".shelves-loan-actions button{flex:1 1 8rem}",
      ".shelves-loan-form{display:flex;flex-direction:column;gap:8px;min-width:0;max-width:100%}",
      ".shelves-page select{box-sizing:border-box;width:100%;min-width:0;max-width:100%;min-height:44px;padding:8px 12px;border-radius:10px;border:1px solid var(--border,#dcdce6);background:var(--card,#fff);color:var(--fg,#111);font:inherit;font-size:16px}",
      ".shelves-loan-status{margin:0 0 12px;font-weight:650}",
      ".shelves-loan-status:empty{display:none}",
      ".shelves-loans-empty{margin:0 0 12px}",
      ".shelves-lent-tag{display:inline-flex;align-items:center;min-height:28px;padding:2px 8px;border-radius:999px;background:var(--fg,#111);color:var(--bg,#fff);font-weight:750;letter-spacing:.04em;font-size:.8rem}",
      ".shelves-loan-tag{display:inline-flex;align-items:center;align-self:flex-start;min-height:24px;padding:2px 8px;border-radius:999px;border:1px solid var(--border,#dcdce6);font-size:.8rem;font-weight:700}",
      ".shelves-loan-tag-out{background:var(--fg,#111);color:var(--bg,#fff);border-color:transparent}",
      ".shelves-page button.shelves-loan-accent{background:var(--fg,#111);color:var(--bg,#fff);border-color:var(--fg,#111);font-weight:750}",
      ".shelves-field{display:flex;flex-direction:column;gap:4px;margin:12px 0;font-weight:650;min-width:0;max-width:100%}",
      ".bgg-import{margin:16px 0 0;min-width:0;max-width:100%}",
      ".bgg-import h2{font-size:1.15rem}",
      ".bgg-import-actions,.bgg-import-choices{display:flex;flex-wrap:wrap;gap:8px;align-items:center;min-width:0;max-width:100%}",
      ".bgg-import-choice{display:flex;gap:8px;align-items:flex-start;max-width:100%;font-weight:500}",
      ".bgg-import-choice span{min-width:0}",
      ".bgg-import-status:empty{display:none}",
      ":root[data-theme='darkwood'] .shelves-tile,:root[data-theme='darkwood'] .shelves-person{--sh-wood-bg:#15100d;--sh-wood-card:#241812;--sh-wood-fg:#f1e7d8;--sh-wood-muted:#e4d5be;--sh-wood-border:#3a2920;--sh-wood-btn:#2f2018;--sh-wood-brand:#d1a15b;--sh-wood-accent:#e9b66a;--bg:var(--sh-wood-bg);--fg:var(--sh-wood-fg);--muted:var(--sh-wood-muted);--card:var(--sh-wood-btn);--border:var(--sh-wood-border);--brand:var(--sh-wood-brand);--accent:var(--sh-wood-accent);background:var(--sh-wood-card);color:var(--sh-wood-fg);border-color:var(--sh-wood-border)}",
      ":root[data-theme='darkwood'] .shelves-tile button[aria-pressed='true']{background:var(--sh-wood-accent);color:var(--sh-wood-bg);border-color:transparent}",
      ":root[data-theme='darkwood'] .shelves-loans,:root[data-theme='darkwood'] .shelves-loan{--sh-wood-bg:#15100d;--sh-wood-card:#241812;--sh-wood-fg:#f1e7d8;--sh-wood-muted:#e4d5be;--sh-wood-border:#3a2920;--sh-wood-btn:#2f2018;--sh-wood-brand:#d1a15b;--sh-wood-accent:#e9b66a;--bg:var(--sh-wood-bg);--fg:var(--sh-wood-fg);--muted:var(--sh-wood-muted);--card:var(--sh-wood-btn);--border:var(--sh-wood-border);--brand:var(--sh-wood-brand);--accent:var(--sh-wood-accent);background:var(--sh-wood-card);color:var(--sh-wood-fg);border-color:var(--sh-wood-border)}",
      ":root[data-theme='darkwood'] .shelves-loan{background:var(--sh-wood-btn)}",
      ":root[data-theme='darkwood'] .shelves-page button.shelves-loan-accent,:root[data-theme='darkwood'] .shelves-lent-tag,:root[data-theme='darkwood'] .shelves-loan-tag-out{background:#e9b66a;color:#15100d;border-color:transparent}",
      "@media (prefers-reduced-motion:reduce){.shelves-page,.shelves-page *{transition:none !important;animation:none !important}}",
      "@media (forced-colors:active){.shelves-tile,.shelves-person,.shelves-loans,.shelves-loan,.shelves-tile button,.shelves-loan-actions button,.shelves-tile-cover,.shelves-tile-type,.shelves-lent-tag,.shelves-loan-tag{border:1px solid ButtonText;forced-color-adjust:auto}.shelves-tile button[aria-pressed='true'],.shelves-loan-accent,.shelves-lent-tag,.shelves-loan-tag-out{background:Highlight;color:HighlightText}}"
    ].join("");
    document.head.appendChild(style);
  }

  function rebuildIndex() {
    byId = {};
    knownIds = {};
    games.forEach(function (game) {
      if (!game) return;
      var id = Number(game.bggId);
      if (!Number.isFinite(id) || Math.floor(id) !== id) return;
      knownIds[id] = true;
      byId[id] = game;
    });
  }

  function ensureCore() {
    if (core) return Promise.resolve(core);
    return import(new URL("shelves-core.mjs", document.baseURI).href).then(function (mod) {
      core = mod;
      return core;
    });
  }

  function syncNav(approved) {
    if (window.BGQ_HIDE_ACCOUNT_NAV) approved = false;
    var bar = document.querySelector(".all-games-bar");
    if (!bar) return;
    var link = bar.querySelector("a.shelves-entry");
    if (!approved) {
      if (link) link.remove();
      return;
    }
    if (!link) {
      link = document.createElement("a");
      link.className = "shelves-entry";
      link.href = "#/shelves";
      link.textContent = "Shelves";
      var night = bar.querySelector("a.night-entry:not(.pick-entry)");
      if (night) bar.insertBefore(link, night);
      else bar.appendChild(link);
    }
    if (isShelves()) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }

  function dropCache() {
    cache = null;
    inflight = null;
    confirmed = null;
    optimistic = null;
    openId = "";
    dirty = false;
    writing = false;
    catalogOffer = null;
    statusText = "";
    errorMessage = "";
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    cancelImport();
    importStatus = "";
    importPreview = null;
    importSave = false;
    loansItems = [];
    loansReady = false;
    loansDocExists = false;
    loansCreatedAt = null;
    loansError = "";
    loanStatus = "";
    loanNameDraft = "";
    loanGameKey = "";
    loanWriting = false;
  }

  function sameList(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    var i;
    for (i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) return false;
    }
    return true;
  }

  function copyState(state) {
    return {
      owned: state && Array.isArray(state.owned) ? state.owned.slice() : [],
      custom: state && Array.isArray(state.custom) ? state.custom.slice() : []
    };
  }

  function rowsFromSnap(snap) {
    var rows = [];
    var docs = snap && Array.isArray(snap.docs) ? snap.docs : [];
    docs.forEach(function (docSnap) {
      var data = docSnap && typeof docSnap.data === "function" ? docSnap.data() : null;
      var norm = core.normalizeShelf(data, knownIds);
      if (!norm.firstName) return;
      rows.push({
        id: String(docSnap.id || ""),
        firstName: norm.firstName,
        owned: norm.owned,
        custom: norm.custom
      });
    });
    rows.sort(function (a, b) {
      return a.firstName.localeCompare(b.firstName, undefined, { sensitivity: "base" }) || a.id.localeCompare(b.id);
    });
    return rows;
  }

  function applyRows(rows) {
    cache = { at: Date.now(), rows: rows };
    errorMessage = "";
    var uid = window.BGQAuth && window.BGQAuth.user ? window.BGQAuth.user.uid : "";
    var mine = null;
    rows.forEach(function (row) {
      if (row.id === uid) mine = row;
    });
    if (!dirty && !writing) {
      confirmed = mine
        ? { owned: mine.owned.slice(), custom: mine.custom.slice(), exists: true }
        : { owned: [], custom: [], exists: false };
      optimistic = copyState(confirmed);
    }
    if (openId && !rows.some(function (row) { return row.id === openId; })) openId = "";
  }

  function upsertCache(uid, name, state) {
    if (!cache) cache = { at: Date.now(), rows: [] };
    var rows = cache.rows.filter(function (row) { return row.id !== uid; });
    if (name) {
      rows.push({
        id: uid,
        firstName: name,
        owned: state.owned.slice(),
        custom: state.custom.slice()
      });
    }
    rows.sort(function (a, b) {
      return a.firstName.localeCompare(b.firstName, undefined, { sensitivity: "base" }) || a.id.localeCompare(b.id);
    });
    cache.rows = rows;
    cache.at = cache.at || Date.now();
  }

  function loadAndPaint(force) {
    if (!force && cache && loansReady && Date.now() - cache.at < CACHE_MS) {
      paint();
      return Promise.resolve();
    }
    if (!force && inflight) return inflight;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      var offline = new Error("unavailable");
      offline.code = "unavailable";
      if (!cache) errorMessage = core.shelfErrorMessage(offline.code);
      else statusText = core.shelfErrorMessage(offline.code);
      if (!loansReady) loansError = core.loanErrorMessage(offline.code);
      paint();
      return Promise.reject(offline);
    }
    var request = window.BGQAuth.firestore().then(function (handle) {
      return handle.fs.getDocs(handle.fs.query(handle.fs.collection(handle.db, "shelves"), handle.fs.limit(50)));
    }).then(function (snap) {
      if (!isShelves() || !window.BGQAuth || window.BGQAuth.status !== "approved") return;
      applyRows(rowsFromSnap(snap));
      return loadLoans();
    }).then(function () {
      if (inflight === request) inflight = null;
      if (!isShelves() || !window.BGQAuth || window.BGQAuth.status !== "approved") return;
      if (!cache) return;
      paint();
    }).catch(function (err) {
      if (inflight === request) inflight = null;
      if (!isShelves() || !window.BGQAuth || window.BGQAuth.status !== "approved") return;
      var message = core.shelfErrorMessage(err && err.code);
      if (!cache) errorMessage = message;
      else statusText = message;
      loansReady = true;
      paint();
    });
    if (!force) inflight = request;
    return request;
  }

  function payloadFor(handle, target) {
    var name = window.BGQAuth.user.shelfName || "";
    var diff = core.diffShelf(confirmed || { owned: [], custom: [] }, target);
    if (!confirmed || !confirmed.exists) {
      return {
        mode: "set",
        data: {
          firstName: name,
          owned: target.owned.slice(),
          custom: target.custom.slice(),
          createdAt: handle.fs.serverTimestamp(),
          updatedAt: handle.fs.serverTimestamp()
        }
      };
    }
    var data = { firstName: name, updatedAt: handle.fs.serverTimestamp() };
    if (diff.ownedAdd.length && !diff.ownedRemove.length) data.owned = handle.fs.arrayUnion.apply(null, diff.ownedAdd);
    else if (diff.ownedRemove.length && !diff.ownedAdd.length) data.owned = handle.fs.arrayRemove.apply(null, diff.ownedRemove);
    else if (diff.ownedAdd.length || diff.ownedRemove.length) data.owned = target.owned.slice();
    if (diff.customAdd.length && !diff.customRemove.length) data.custom = handle.fs.arrayUnion.apply(null, diff.customAdd);
    else if (diff.customRemove.length && !diff.customAdd.length) data.custom = handle.fs.arrayRemove.apply(null, diff.customRemove);
    else if (diff.customAdd.length || diff.customRemove.length) data.custom = target.custom.slice();
    return { mode: "update", data: data };
  }

  function doWrite(target) {
    var uid = window.BGQAuth.user.uid;
    var name = window.BGQAuth.user.shelfName || "";
    return window.BGQAuth.firestore().then(function (handle) {
      var ref = handle.fs.doc(handle.db, "shelves", uid);
      var payload = payloadFor(handle, target);
      var write = payload.mode === "set" ? handle.fs.setDoc(ref, payload.data) : handle.fs.updateDoc(ref, payload.data);
      return write.then(function () {
        return handle.fs.getDoc(ref);
      }).then(function (snap) {
        var data = snap && typeof snap.exists === "function" && snap.exists() ? snap.data() : null;
        var got = core.normalizeShelf(data || {}, knownIds);
        if (!sameList(got.owned, target.owned) || !sameList(got.custom, target.custom)) {
          var mismatch = new Error("mismatch");
          mismatch.code = "unavailable";
          throw mismatch;
        }
        confirmed = { owned: got.owned.slice(), custom: got.custom.slice(), exists: true };
        if (!dirty) optimistic = copyState(confirmed);
        upsertCache(uid, name || got.firstName, confirmed);
      });
    });
  }

  function failWrite(err) {
    writing = false;
    dirty = false;
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    optimistic = copyState(confirmed || { owned: [], custom: [] });
    var denied = err && (err.code === "permission-denied" || err.code === "firestore/permission-denied");
    if (importSave && denied) statusText = "Saving is switched off until Cody updates the sign-in rules.";
    else statusText = core.shelfErrorMessage(err && err.code);
    importSave = false;
    paint();
  }

  function flush() {
    timer = null;
    if (writing) return;
    if (!dirty || !optimistic || !window.BGQAuth || window.BGQAuth.status !== "approved") return;
    var target = copyState(optimistic);
    var diff = core.diffShelf(confirmed || { owned: [], custom: [] }, target);
    if (!diff.ownedAdd.length && !diff.ownedRemove.length && !diff.customAdd.length && !diff.customRemove.length) {
      dirty = false;
      return;
    }
    dirty = false;
    writing = true;
    doWrite(target).then(function () {
      writing = false;
      importSave = false;
      if (!isShelves() || !window.BGQAuth || window.BGQAuth.status !== "approved") return;
      if (dirty) {
        schedule();
        return;
      }
      statusText = "Saved.";
      paint();
    }).catch(function (err) {
      if (!isShelves() || !window.BGQAuth || window.BGQAuth.status !== "approved") {
        writing = false;
        return;
      }
      failWrite(err);
    });
  }

  function schedule() {
    dirty = true;
    statusText = "";
    if (timer) clearTimeout(timer);
    timer = setTimeout(flush, WRITE_MS);
  }

  function toggleOwned(id) {
    if (!optimistic) return;
    var owned = optimistic.owned.slice();
    var at = owned.indexOf(id);
    if (at === -1) {
      if (owned.length >= 1000) {
        statusText = "A shelf can hold 1,000 catalog games.";
        paint();
        return;
      }
      owned.push(id);
    } else {
      owned.splice(at, 1);
    }
    optimistic.owned = owned;
    catalogOffer = null;
    schedule();
    paint();
  }

  function removeCustom(name) {
    if (!optimistic) return;
    optimistic.custom = optimistic.custom.filter(function (item) { return item !== name; });
    schedule();
    paint();
  }

  function addCustom(raw) {
    if (!optimistic || !core) return;
    var cleaned = core.cleanCustomGame(raw);
    if (!cleaned) {
      statusText = "Enter a game name.";
      catalogOffer = null;
      paint();
      return;
    }
    var match = core.catalogMatch(games, cleaned);
    if (match) {
      statusText = match.name + " is already on BGQuick.";
      catalogOffer = match;
      paint();
      return;
    }
    var key = cleaned.toLowerCase();
    if (optimistic.custom.some(function (item) { return item.toLowerCase() === key; })) {
      statusText = "That's already on your shelf.";
      catalogOffer = null;
      paint();
      return;
    }
    if (optimistic.custom.length >= core.CUSTOM_CAP) {
      statusText = "You can add up to " + core.CUSTOM_CAP + " games that aren't on BGQuick.";
      catalogOffer = null;
      paint();
      return;
    }
    optimistic.custom = optimistic.custom.concat([cleaned]);
    customDraft = "";
    catalogOffer = null;
    schedule();
    paint();
  }

  function canSeed() {
    if (!core || !optimistic || !window.BGQAuth || !window.BGQAuth.user) return false;
    var name = window.BGQAuth.user.shelfName || "";
    if (core.OWNER_NAMES.indexOf(name) === -1) return false;
    return optimistic.owned.length === 0 && optimistic.custom.length === 0;
  }

  function seed() {
    if (!canSeed()) return;
    var name = window.BGQAuth.user.shelfName;
    var picked = core.seedFromOwners(name, games);
    var ids = [];
    var seen = {};
    picked.forEach(function (game) {
      var id = Number(game.bggId);
      if (!Number.isFinite(id) || seen[id] || !knownIds[id]) return;
      seen[id] = true;
      ids.push(id);
    });
    if (ids.length > 1000) ids = ids.slice(0, 1000);
    var message = "Add " + ids.length + " games you're already listed as owning? You can remove any of them.";
    if (!window.confirm(message)) return;
    optimistic.owned = ids;
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    schedule();
    paint();
  }

  function initialFor(name) {
    var text = String(name || "").trim();
    return text ? text.charAt(0).toUpperCase() : "?";
  }

  function gameCard(game) {
    var name = game.name || game.slug;
    var link = el("a", { className: "shelves-tile-link", href: hrefFor(game.slug) });
    var cover = el("span", { className: "shelves-tile-cover" });
    var src = coverFor(game.slug);
    function markEmpty() {
      cover.classList.add("shelves-tile-cover-empty");
      if (!cover.querySelector(".shelves-tile-mark")) {
        cover.appendChild(el("span", { className: "shelves-tile-mark", "aria-hidden": "true" }, initialFor(name)));
      }
    }
    if (src) {
      var img = document.createElement("img");
      img.alt = "";
      img.loading = "lazy";
      img.decoding = "async";
      img.src = src;
      img.addEventListener("error", function () {
        img.remove();
        markEmpty();
      });
      cover.appendChild(img);
    } else {
      markEmpty();
    }
    link.appendChild(cover);
    link.appendChild(el("span", { className: "shelves-tile-name" }, name));
    return link;
  }

  function customTile(name, onRemove, tag) {
    var tile = el("li", { className: "shelves-tile shelves-tile-custom" });
    tile.appendChild(el("p", { className: "shelves-tile-type shelves-custom" }, name));
    if (tag) tile.appendChild(tag);
    if (onRemove) tile.appendChild(onRemove);
    return tile;
  }

  function loadLoans() {
    var uid = window.BGQAuth && window.BGQAuth.user ? window.BGQAuth.user.uid : "";
    if (!uid || !core) {
      loansReady = true;
      return Promise.resolve();
    }
    return window.BGQAuth.firestore().then(function (handle) {
      return handle.fs.getDoc(handle.fs.doc(handle.db, "loans", uid));
    }).then(function (snap) {
      var data = snap && typeof snap.exists === "function" && snap.exists() ? snap.data() : null;
      loansDocExists = !!data;
      loansCreatedAt = data && data.createdAt != null ? data.createdAt : null;
      loansItems = core.normalizeLoans(data || {}, optimistic || { owned: [], custom: [] }, unownedIds);
      loansError = "";
      loansReady = true;
    }).catch(function (err) {
      loansItems = [];
      loansDocExists = false;
      loansCreatedAt = null;
      loansError = core.loanErrorMessage(err && err.code);
      loansReady = true;
    });
  }

  function shownLoans() {
    if (!core) return [];
    return core.normalizeLoans({ items: core.loansToMap(loansItems) }, optimistic || { owned: [], custom: [] }, unownedIds);
  }

  function loanTag(key) {
    var rows = shownLoans();
    var out = false;
    var i;
    for (i = 0; i < rows.length; i++) {
      if (rows[i].key === key) out = true;
    }
    return el("span", {
      className: "shelves-loan-tag" + (out ? " shelves-loan-tag-out" : "")
    }, out ? "On loan" : "Available");
  }

  function loanChoices() {
    var choices = [];
    if (!optimistic || !core) return choices;
    optimistic.owned.forEach(function (id) {
      var game = byId[id];
      if (!core.gameCanBeLoaned(game, optimistic)) return;
      if (unownedIds[String(id)]) return;
      choices.push({ key: String(id), title: game.name || game.slug || String(id) });
    });
    optimistic.custom.forEach(function (name) {
      if (!core.customCanBeLoaned(name, optimistic)) return;
      choices.push({ key: name, title: name });
    });
    return choices;
  }

  function titleForLoan(key) {
    if (/^(0|[1-9][0-9]{0,11})$/.test(key)) {
      var game = byId[Number(key)];
      if (game && game.name) return game.name;
    }
    return key;
  }

  function writeLoans(nextItems, message) {
    if (loanWriting || !core || !window.BGQAuth || !window.BGQAuth.user) return;
    var uid = window.BGQAuth.user.uid;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      loanStatus = core.loanErrorMessage("unavailable");
      paint();
      return;
    }
    loanWriting = true;
    loanStatus = "";
    window.BGQAuth.firestore().then(function (handle) {
      var ref = handle.fs.doc(handle.db, "loans", uid);
      if (!nextItems.length) {
        if (!loansDocExists) {
          loansItems = [];
          loanStatus = message;
          return;
        }
        return handle.fs.deleteDoc(ref).then(function () {
          loansDocExists = false;
          loansCreatedAt = null;
          loansItems = [];
          loanStatus = message;
        });
      }
      var data = {
        items: core.loansToMap(nextItems),
        updatedAt: handle.fs.serverTimestamp()
      };
      data.createdAt = loansDocExists && loansCreatedAt != null ? loansCreatedAt : handle.fs.serverTimestamp();
      return handle.fs.setDoc(ref, data).then(function () {
        return handle.fs.getDoc(ref);
      }).then(function (snap) {
        var raw = snap && typeof snap.exists === "function" && snap.exists() ? snap.data() : null;
        var got = core.normalizeLoans(raw || {}, optimistic || { owned: [], custom: [] }, unownedIds);
        if (!raw || !core.sameLoans(got, nextItems)) {
          var mismatch = new Error("mismatch");
          mismatch.code = "unavailable";
          throw mismatch;
        }
        loansDocExists = true;
        loansCreatedAt = raw.createdAt != null ? raw.createdAt : loansCreatedAt;
        loansItems = got;
        loansError = "";
        loanNameDraft = "";
        loanStatus = message;
      });
    }).catch(function (err) {
      loanStatus = core.loanErrorMessage(err && err.code);
    }).then(function () {
      loanWriting = false;
      if (!isShelves() || !window.BGQAuth || window.BGQAuth.status !== "approved") return;
      paint();
    });
  }

  function clearLoan(key, message) {
    var next = shownLoans().filter(function (item) { return item.key !== key; });
    writeLoans(next, message);
  }

  function markLent() {
    if (!core || !optimistic || loanWriting) return;
    var key = loanGameKey;
    var name = core.loanBorrowerName(loanNameDraft);
    if (!key || core.loanKeyForShelf(key, optimistic) !== key || unownedIds[key]) {
      loanStatus = "Choose a game on your shelf.";
      paint();
      return;
    }
    if (!name) {
      loanStatus = loanNameDraft.trim() ? "Use a first name, up to 24 letters." : "Enter a first name.";
      paint();
      return;
    }
    var current = shownLoans();
    var existing = null;
    current.forEach(function (item) { if (item.key === key) existing = item; });
    var lentAt = existing && existing.borrowerName === name ? existing.lentAt : core.todayStamp();
    if (!lentAt) {
      loanStatus = core.loanErrorMessage("unavailable");
      paint();
      return;
    }
    if (existing && existing.borrowerName === name && existing.lentAt === lentAt) {
      loanStatus = "That's already saved.";
      paint();
      return;
    }
    var next = current.filter(function (item) { return item.key !== key; });
    if (!existing && next.length >= core.LOAN_CAP) {
      loanStatus = "You can track up to " + core.LOAN_CAP + " loans.";
      paint();
      return;
    }
    next.push({ key: key, borrowerName: name, lentAt: lentAt });
    writeLoans(next, "Saved.");
  }

  function paintLoans(panel) {
    var card = el("section", { className: "shelves-loans", "aria-label": "My loans" });
    card.appendChild(el("h2", null, "My loans"));
    card.appendChild(el("p", { className: "shelves-loan-status", "aria-live": "polite" }, loanStatus));
    if (loansError) card.appendChild(el("p", { className: "shelves-note" }, loansError));
    if (!loansReady && !loansError) {
      card.appendChild(el("p", { className: "shelves-note" }, "Loading your loans."));
      panel.appendChild(card);
      return;
    }
    var rows = shownLoans();
    if (!rows.length) {
      card.appendChild(el("p", { className: "shelves-loans-empty" }, "Nothing is out right now."));
    } else {
      var list = el("ul", { className: "shelves-loan-list" });
      rows.forEach(function (row) {
        var item = el("li", { className: "shelves-loan" });
        item.appendChild(el("span", { className: "shelves-lent-tag" }, "LENT"));
        item.appendChild(el("span", { className: "shelves-loan-name" }, titleForLoan(row.key) + " · " + row.borrowerName));
        var actions = el("div", { className: "shelves-loan-actions" });
        var returned = el("button", { type: "button" }, "Returned");
        var cancel = el("button", { type: "button" }, "Cancel");
        if (loanWriting) {
          returned.disabled = true;
          cancel.disabled = true;
        }
        returned.addEventListener("click", function () { clearLoan(row.key, "Marked returned."); });
        cancel.addEventListener("click", function () { clearLoan(row.key, "Cleared."); });
        actions.appendChild(returned);
        actions.appendChild(cancel);
        item.appendChild(actions);
        list.appendChild(item);
      });
      card.appendChild(list);
    }
    var choices = loanChoices();
    if (!choices.length) {
      card.appendChild(el("p", { className: "shelves-note" }, "Add a game to your shelf before you mark one lent."));
    } else {
      var form = el("div", { className: "shelves-loan-form" });
      var gameLabel = el("label", { className: "shelves-field" }, "Game");
      var select = el("select", { id: "shelves-loan-game" });
      var selected = loanGameKey;
      var selectedOk = choices.some(function (choice) { return choice.key === selected; });
      if (!selectedOk) selected = choices[0].key;
      loanGameKey = selected;
      choices.forEach(function (choice) {
        var option = el("option", { value: choice.key }, choice.title);
        if (choice.key === selected) option.selected = true;
        select.appendChild(option);
      });
      select.addEventListener("change", function () { loanGameKey = select.value; });
      gameLabel.appendChild(select);
      var nameLabel = el("label", { className: "shelves-field" }, "First name");
      var input = el("input", { id: "shelves-loan-name", type: "text", maxlength: "24", autocomplete: "off" });
      input.value = loanNameDraft;
      input.addEventListener("input", function () { loanNameDraft = input.value; });
      input.addEventListener("keydown", function (event) {
        if (event.key !== "Enter") return;
        event.preventDefault();
        loanNameDraft = input.value;
        loanGameKey = select.value;
        markLent();
      });
      nameLabel.appendChild(input);
      var save = el("button", { type: "button", id: "shelves-loan-save", className: "shelves-loan-accent" }, "Mark lent");
      if (loanWriting) save.disabled = true;
      save.addEventListener("click", function () {
        loanNameDraft = input.value;
        loanGameKey = select.value;
        markLent();
      });
      form.appendChild(gameLabel);
      form.appendChild(nameLabel);
      form.appendChild(save);
      card.appendChild(form);
    }
    panel.appendChild(card);
  }

  function restoreFocus(focusId, focusPos) {
    if (!focusId) return;
    var next = document.getElementById(focusId);
    if (!next) return;
    try { next.focus(); } catch (err) {}
    if (focusPos != null && next.setSelectionRange) {
      try { next.setSelectionRange(focusPos, focusPos); } catch (err2) {}
    }
  }

  function gatePanel(mode) {
    var section = el("section", { className: "shelves-page" });
    section.appendChild(el("h1", null, "Shelves"));
    if (mode === "pending") {
      section.appendChild(el("p", { className: "shelves-copy" }, "Waiting for Cody to approve you."));
      return section;
    }
    section.appendChild(el("p", { className: "shelves-copy" }, "Shelves are for friends Cody has approved."));
    var signIn = el("button", { type: "button", className: "shelves-primary" }, "Sign in");
    signIn.addEventListener("click", function () {
      var opener = document.getElementById("account-open");
      if (opener) opener.click();
    });
    section.appendChild(signIn);
    return section;
  }

  function errorPanel(message) {
    var section = el("section", { className: "shelves-page" });
    section.appendChild(el("h1", null, "Shelves"));
    section.appendChild(el("p", { className: "shelves-status", "aria-live": "polite" }, message));
    var refresh = el("button", { type: "button" }, "Refresh");
    refresh.addEventListener("click", function () {
      errorMessage = "";
      loadAndPaint(true);
    });
    section.appendChild(refresh);
    return section;
  }

  function countLabel(row) {
    var count = row.owned.length + row.custom.length;
    return count === 1 ? "1 game" : count + " games";
  }

  function paintFriends(panel) {
    var rows = cache && cache.rows ? cache.rows : [];
    if (openId) {
      var row = null;
      rows.forEach(function (item) { if (item.id === openId) row = item; });
      if (!row) openId = "";
      else {
        paintDetail(panel, row);
        return;
      }
    }
    if (!rows.length) {
      panel.appendChild(el("p", { className: "shelves-empty" }, "No games on this shelf yet."));
      return;
    }
    var list = el("div", { className: "shelves-people" });
    var uid = window.BGQAuth.user ? window.BGQAuth.user.uid : "";
    rows.forEach(function (row) {
      var button = el("button", { type: "button", className: "shelves-person" });
      button.appendChild(el("span", { className: "shelves-person-name" }, row.firstName));
      button.appendChild(el("span", { className: "shelves-person-count" }, countLabel(row)));
      if (row.id === uid) button.appendChild(el("span", { className: "shelves-mine-tag" }, "Mine"));
      button.addEventListener("click", function () {
        openId = row.id;
        friendQuery = "";
        paint();
      });
      list.appendChild(button);
    });
    panel.appendChild(list);
  }

  function paintDetail(panel, row) {
    var back = el("button", { type: "button" }, "All shelves");
    back.addEventListener("click", function () {
      openId = "";
      friendQuery = "";
      paint();
    });
    panel.appendChild(back);
    panel.appendChild(el("h2", { className: "shelves-detail-name" }, row.firstName));
    panel.appendChild(el("p", { className: "shelves-note" }, countLabel(row)));
    var search = el("input", { id: "shelves-friend-search", type: "search", "aria-label": "Search this shelf" });
    search.value = friendQuery;
    search.addEventListener("input", function () {
      friendQuery = search.value;
      paint();
    });
    panel.appendChild(search);
    var needle = core.foldShelfText(friendQuery);
    var owned = row.owned.filter(function (id) {
      var game = byId[id];
      if (!game) return false;
      if (!needle) return true;
      return core.foldShelfText(game.name).indexOf(needle) !== -1;
    });
    var custom = row.custom.filter(function (name) {
      if (!needle) return true;
      return core.foldShelfText(name).indexOf(needle) !== -1;
    });
    if (!owned.length && !custom.length) {
      panel.appendChild(el("p", { className: "shelves-empty" }, "No games on this shelf yet."));
      return;
    }
    if (owned.length) {
      var grid = el("div", { className: "shelves-tiles" });
      owned.forEach(function (id) {
        var game = byId[id];
        if (!game) return;
        var tile = el("div", { className: "shelves-tile" });
        tile.appendChild(gameCard(game));
        grid.appendChild(tile);
      });
      panel.appendChild(grid);
    }
    if (custom.length) {
      panel.appendChild(el("h3", null, "Not in BGQuick's catalog yet"));
      var list = el("ul", { className: "shelves-custom-list shelves-tiles" });
      custom.forEach(function (name) {
        list.appendChild(customTile(name));
      });
      panel.appendChild(list);
    }
  }

  function endpointOpen(url) {
    var u = String(url || "").trim();
    if (!u || /PASTE|REPLACE|YOUR_/i.test(u)) return false;
    if (/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec\/?$/.test(u)) return true;
    if (/^http:\/\/(127\.0\.0\.1|localhost):\d+\/exec\/?$/.test(u)) return true;
    return false;
  }

  function gameDayEndpoint() {
    if (importEndpoint) return Promise.resolve(importEndpoint);
    return fetch("./data/game-days.json", { cache: "no-store", credentials: "same-origin" }).then(function (res) {
      if (!res.ok) throw new Error("config");
      return res.json();
    }).then(function (data) {
      var url = String(data && data.endpoint || "").trim();
      if (!endpointOpen(url)) return "";
      importEndpoint = url;
      return url;
    }).catch(function () { return ""; });
  }

  function cancelImport() {
    importGen += 1;
    importBusy = false;
    if (importAbort) {
      try { importAbort.abort(); } catch (err) {}
      importAbort = null;
    }
    if (importTimer) {
      clearTimeout(importTimer);
      importTimer = null;
    }
  }

  function finishImport(gen, message, preview) {
    if (gen !== importGen) return;
    importBusy = false;
    importAbort = null;
    if (importTimer) {
      clearTimeout(importTimer);
      importTimer = null;
    }
    importPreview = preview || null;
    importStatus = message || "";
    if (typeof performance !== "undefined" && performance.clearResourceTimings) {
      try { performance.clearResourceTimings(); } catch (err) {}
    }
    paint();
  }

  function retryWait(seconds) {
    var wait = Number(seconds);
    if (!isFinite(wait)) wait = 5;
    if (wait < 5) wait = 5;
    if (wait > 15) wait = 15;
    return wait * 1000;
  }

  function startImport() {
    if (importBusy || !core) return;
    var field = document.getElementById("bgg-import-name");
    var typed = field ? field.value : "";
    if (field) field.value = "";
    var name = core.validBggUsername(typed);
    typed = "";
    if (!name) {
      importPreview = null;
      importStatus = core.importErrorMessage("invalid_username");
      paint();
      return;
    }
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      name = "";
      importPreview = null;
      importStatus = "Can't reach the import service. Check your connection.";
      paint();
      return;
    }
    importGen += 1;
    var gen = importGen;
    importBusy = true;
    importPreview = null;
    importMode = "add";
    importStatus = "Looking up your collection...";
    paint();
    var attempts = 0;
    var started = Date.now();
    var controller = typeof AbortController === "function" ? new AbortController() : null;
    importAbort = controller;
    function stop(message, preview) {
      name = "";
      finishImport(gen, message, preview);
    }
    gameDayEndpoint().then(function (endpoint) {
      if (gen !== importGen) return;
      if (!endpoint) {
        stop(core.importErrorMessage("not_configured"));
        return;
      }
      function run() {
        if (gen !== importGen) return;
        if (attempts >= 6 || Date.now() - started >= 60000) {
          stop("BGG is taking a while. Please try again in a minute.");
          return;
        }
        attempts += 1;
        var url = endpoint + (endpoint.indexOf("?") === -1 ? "?" : "&") + "action=bggcollection&username=" + encodeURIComponent(name);
        var init = { method: "GET", cache: "no-store", credentials: "omit" };
        if (controller) init.signal = controller.signal;
        fetch(url, init).then(function (res) {
          return res.json();
        }).then(function (payload) {
          if (gen !== importGen) return;
          url = "";
          var status = payload && payload.status;
          if (status === "queued" || status === "busy") {
            if (attempts >= 6 || Date.now() - started >= 60000) {
              stop("BGG is taking a while. Please try again in a minute.");
              return;
            }
            importStatus = "BGG is preparing your collection. Trying again in a few seconds...";
            paint();
            importTimer = setTimeout(function () {
              importTimer = null;
              run();
            }, retryWait(payload && payload.retryAfterSeconds));
            return;
          }
          if (status === "done") {
            var shelf = optimistic || { owned: [], custom: [] };
            var match = core.matchImport(payload.games, byId, shelf, { owned: core.OWNED_CAP, custom: core.CUSTOM_CAP });
            importMode = "add";
            stop(core.importPreviewText(match), match.found ? match : null);
            return;
          }
          stop(core.importErrorMessage(payload && payload.code));
        }).catch(function () {
          if (gen !== importGen) return;
          url = "";
          stop("Can't reach the import service. Check your connection.");
        });
      }
      run();
    }).catch(function () {
      stop("Can't reach the import service. Check your connection.");
    });
  }

  function saveImport() {
    if (!importPreview || !importPreview.found || !optimistic || importBusy || !core) return;
    var mode = importMode === "replace" ? "replace" : "add";
    if (mode === "replace") {
      var removed = core.importRemovalCount(optimistic, importPreview);
      var noun = removed === 1 ? "game" : "games";
      if (!window.confirm("Replace my shelf with this list? This removes " + removed + " " + noun + " you added by hand.")) return;
    }
    var next = core.applyImport(optimistic, importPreview, mode);
    var diff = core.diffShelf(optimistic, next);
    if (!diff.ownedAdd.length && !diff.ownedRemove.length && !diff.customAdd.length && !diff.customRemove.length) return;
    optimistic.owned = next.owned.slice();
    optimistic.custom = next.custom.slice();
    importPreview = null;
    importStatus = "";
    importSave = true;
    schedule();
    paint();
  }

  function paintMine(panel) {
    var search = el("input", { id: "shelves-mine-search", type: "search", "aria-label": "Search the catalog" });
    search.value = mineQuery;
    search.addEventListener("input", function () {
      mineQuery = search.value;
      paint();
    });
    panel.appendChild(search);
    var hits = mineQuery ? core.searchCatalog(games, mineQuery).slice(0, SEARCH_CAP) : [];
    if (hits.length) {
      var results = el("div", { className: "shelves-results shelves-tiles" });
      hits.forEach(function (game) {
        var id = Number(game.bggId);
        var on = optimistic.owned.indexOf(id) !== -1;
        var row = el("div", { className: "shelves-tile shelves-result" });
        row.appendChild(gameCard(game));
        var button = el("button", { type: "button", "aria-pressed": on ? "true" : "false" }, on ? "On my shelf" : "Add");
        button.addEventListener("click", function () { toggleOwned(id); });
        row.appendChild(button);
        results.appendChild(row);
      });
      panel.appendChild(results);
    }
    if (canSeed()) {
      var seedButton = el("button", { type: "button", className: "shelves-primary shelves-seed" }, "Start from my Whose games list");
      seedButton.addEventListener("click", seed);
      panel.appendChild(seedButton);
    }
    panel.appendChild(el("h2", null, "On my shelf"));
    if (!optimistic.owned.length && !optimistic.custom.length) {
      panel.appendChild(el("p", { className: "shelves-empty" }, "No games on this shelf yet."));
    } else {
      if (optimistic.owned.length) {
        var owned = el("div", { className: "shelves-owned shelves-tiles" });
        optimistic.owned.forEach(function (id) {
          var game = byId[id];
          if (!game) return;
          var row = el("div", { className: "shelves-tile" });
          row.appendChild(gameCard(game));
          row.appendChild(loanTag(String(id)));
          var remove = el("button", { type: "button", "aria-label": "Remove " + (game.name || "") }, "Remove");
          remove.addEventListener("click", function () { toggleOwned(id); });
          row.appendChild(remove);
          owned.appendChild(row);
        });
        panel.appendChild(owned);
      }
      if (optimistic.custom.length) {
        panel.appendChild(el("h3", null, "Not in BGQuick's catalog yet"));
        var customs = el("ul", { className: "shelves-custom-list shelves-tiles" });
        optimistic.custom.forEach(function (name) {
          var removeCustomButton = el("button", { type: "button", "aria-label": "Remove " + name }, "Remove");
          removeCustomButton.addEventListener("click", function () { removeCustom(name); });
          customs.appendChild(customTile(name, removeCustomButton, loanTag(name)));
        });
        panel.appendChild(customs);
      }
    }
    var field = el("label", { className: "shelves-field" }, "Add a game that isn't on BGQuick");
    var input = el("input", { id: "shelves-custom-input", type: "text", maxlength: "60", autocomplete: "off" });
    input.value = customDraft;
    input.addEventListener("input", function () { customDraft = input.value; });
    field.appendChild(input);
    panel.appendChild(field);
    var add = el("button", { type: "button" }, "Add custom game");
    add.addEventListener("click", function () { addCustom(customDraft); });
    panel.appendChild(add);
    if (catalogOffer) {
      var offer = el("button", { type: "button", className: "shelves-primary" }, "Add " + catalogOffer.name);
      var offerId = Number(catalogOffer.bggId);
      offer.addEventListener("click", function () {
        customDraft = "";
        catalogOffer = null;
        if (optimistic.owned.indexOf(offerId) === -1) toggleOwned(offerId);
        else paint();
      });
      panel.appendChild(offer);
    }
    var box = el("section", { className: "bgg-import", "aria-label": "Import from BGG" });
    box.appendChild(el("h2", null, "Import from BGG"));
    var label = el("label", { className: "shelves-field", for: "bgg-import-name" }, "BoardGameGeek username");
    var nameInput = el("input", {
      id: "bgg-import-name",
      name: "bgg-collection",
      type: "text",
      autocomplete: "off",
      autocapitalize: "none",
      spellcheck: "false"
    });
    label.appendChild(nameInput);
    box.appendChild(label);
    var actions = el("div", { className: "bgg-import-actions" });
    var importButton = el("button", { type: "button", id: "bgg-import-go" }, "Import from BGG");
    if (importBusy) importButton.disabled = true;
    importButton.addEventListener("click", startImport);
    actions.appendChild(importButton);
    if (importBusy) {
      var cancelWait = el("button", { type: "button", id: "bgg-import-cancel" }, "Cancel");
      cancelWait.addEventListener("click", function () {
        cancelImport();
        importStatus = "";
        importPreview = null;
        paint();
      });
      actions.appendChild(cancelWait);
    }
    box.appendChild(actions);
    box.appendChild(el("p", { className: "shelves-note" }, "We only look at the games you own. Your username isn't saved or shown. Collection data from BoardGameGeek."));
    box.appendChild(el("p", { id: "bgg-import-status", className: "bgg-import-status", "aria-live": "polite" }, importStatus));
    if (importPreview && importPreview.found) {
      var choices = el("div", { className: "bgg-import-choices" });
      var addLabel = el("label", { className: "bgg-import-choice" });
      var addRadio = el("input", { type: "radio", name: "bgg-import-mode", id: "bgg-import-add", value: "add" });
      addRadio.checked = importMode !== "replace";
      addRadio.addEventListener("change", function () { importMode = "add"; });
      addLabel.appendChild(addRadio);
      addLabel.appendChild(el("span", null, "Add to my shelf (keeps what's already there)"));
      var replaceLabel = el("label", { className: "bgg-import-choice" });
      var replaceRadio = el("input", { type: "radio", name: "bgg-import-mode", id: "bgg-import-replace", value: "replace" });
      replaceRadio.checked = importMode === "replace";
      replaceRadio.addEventListener("change", function () { importMode = "replace"; });
      replaceLabel.appendChild(replaceRadio);
      replaceLabel.appendChild(el("span", null, "Replace my shelf with this list"));
      choices.appendChild(addLabel);
      choices.appendChild(replaceLabel);
      box.appendChild(choices);
      var saveRow = el("div", { className: "bgg-import-actions" });
      var saveButton = el("button", { type: "button", id: "bgg-import-save", className: "shelves-primary" }, "Save to my shelf");
      saveButton.addEventListener("click", saveImport);
      var cancelPreview = el("button", { type: "button", id: "bgg-import-dismiss" }, "Cancel");
      cancelPreview.addEventListener("click", function () {
        importPreview = null;
        importStatus = "";
        importMode = "add";
        paint();
      });
      saveRow.appendChild(saveButton);
      saveRow.appendChild(cancelPreview);
      box.appendChild(saveRow);
    }
    panel.appendChild(box);
    paintLoans(panel);
  }

  function shelvesPanel() {
    var section = el("section", { className: "shelves-page" });
    var top = el("div", { className: "shelves-top" });
    top.appendChild(el("h1", null, "Shelves"));
    var refresh = el("button", { type: "button" }, "Refresh");
    refresh.addEventListener("click", function () { loadAndPaint(true); });
    top.appendChild(refresh);
    section.appendChild(top);
    var tabs = el("div", { className: "shelves-tabs", role: "tablist", "aria-label": "Shelves" });
    var friendsTab = el("button", {
      type: "button",
      className: "shelves-tab",
      role: "tab",
      id: "shelves-tab-friends",
      "aria-selected": tab === "friends" ? "true" : "false",
      "aria-controls": "shelves-panel-friends"
    }, "Friends' shelves");
    var mineTab = el("button", {
      type: "button",
      className: "shelves-tab",
      role: "tab",
      id: "shelves-tab-mine",
      "aria-selected": tab === "mine" ? "true" : "false",
      "aria-controls": "shelves-panel-mine"
    }, "My shelf");
    friendsTab.addEventListener("click", function () { tab = "friends"; paint(); });
    mineTab.addEventListener("click", function () { tab = "mine"; paint(); });
    tabs.appendChild(friendsTab);
    tabs.appendChild(mineTab);
    section.appendChild(tabs);
    section.appendChild(el("p", { className: "shelves-status", "aria-live": "polite" }, statusText));
    var friendsPanel = el("div", { id: "shelves-panel-friends", role: "tabpanel" });
    var minePanel = el("div", { id: "shelves-panel-mine", role: "tabpanel" });
    if (tab !== "friends") friendsPanel.hidden = true;
    if (tab !== "mine") minePanel.hidden = true;
    if (tab === "friends") paintFriends(friendsPanel);
    if (tab === "mine") paintMine(minePanel);
    section.appendChild(friendsPanel);
    section.appendChild(minePanel);
    return section;
  }

  function paint() {
    ensureStyles();
    var app = document.getElementById("app");
    if (!app || !isShelves()) return;
    var focus = document.activeElement;
    var focusId = focus && focus.id ? focus.id : "";
    var focusPos = focus && typeof focus.selectionStart === "number" ? focus.selectionStart : null;
    var status = window.BGQAuth ? window.BGQAuth.status : "signed-out";
    app.replaceChildren();
    if (status === "pending") {
      app.appendChild(gatePanel("pending"));
      return;
    }
    if (status !== "approved") {
      app.appendChild(gatePanel("signed-out"));
      return;
    }
    if (errorMessage && !cache) {
      app.appendChild(errorPanel(errorMessage));
      return;
    }
    if (!cache || !optimistic) {
      var waiting = el("section", { className: "shelves-page" });
      waiting.appendChild(el("h1", null, "Shelves"));
      app.appendChild(waiting);
      return;
    }
    app.appendChild(shelvesPanel());
    restoreFocus(focusId, focusPos);
  }

  function showShelves() {
    if (!window.BGQAuth) {
      paint();
      return;
    }
    window.BGQAuth.whenReady.then(function () {
      if (!isShelves()) return;
      var status = window.BGQAuth.status;
      syncNav(status === "approved");
      if (status === "pending") {
        paint();
        return;
      }
      if (status !== "approved") {
        paint();
        window.BGQAuth.firestore().catch(function (err) {
          if (!isShelves() || !window.BGQAuth || window.BGQAuth.status === "approved" || window.BGQAuth.status === "pending") return;
          if (err && err.code === "unavailable") {
            errorMessage = core ? core.shelfErrorMessage("unavailable") : "Can't reach the shelf service. Check your connection.";
            var app = document.getElementById("app");
            if (!app) return;
            ensureStyles();
            app.replaceChildren(errorPanel(errorMessage));
          }
        });
        return;
      }
      ensureCore().then(function () {
        if (!isShelves() || window.BGQAuth.status !== "approved") return;
        return loadAndPaint(false);
      }).catch(function () {
        errorMessage = "Can't reach the shelf service. Check your connection.";
        paint();
      });
    });
  }

  function onAuth() {
    var approved = window.BGQAuth && window.BGQAuth.status === "approved";
    syncNav(approved);
    if (!isShelves()) return;
    if (!approved) {
      dropCache();
      paint();
      return;
    }
    if (!gamesReady) return;
    showShelves();
  }

  window.BGQShelves = {
    render: function (ctx) {
      if (ctx && Array.isArray(ctx.games)) {
        unownedIds = {};
        games = [];
        ctx.games.forEach(function (game) {
          if (!game) return;
          var id = Number(game.bggId);
          if (game.unowned === true) {
            if (Number.isFinite(id)) unownedIds[String(id)] = true;
            return;
          }
          games.push(game);
        });
        rebuildIndex();
        gamesReady = true;
      }
      if (ctx && typeof ctx.coverUrl === "function") coverFor = ctx.coverUrl;
      if (ctx && typeof ctx.gameHref === "function") hrefFor = ctx.gameHref;
      syncNav(window.BGQAuth && window.BGQAuth.status === "approved");
      if (!isShelves()) return;
      document.title = "Shelves · Board Game Quick";
      showShelves();
    }
  };

  function boot() {
    syncNav(window.BGQAuth && window.BGQAuth.status === "approved");
    if (window.BGQAuth && typeof window.BGQAuth.subscribe === "function") window.BGQAuth.subscribe(onAuth);
    window.addEventListener("hashchange", function () {
      if (isShelves()) return;
      cancelImport();
      importStatus = "";
      importPreview = null;
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
