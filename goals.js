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
  var LOCAL_ID = "local-plays";

  var cryptoMod = null;
  var core = null;
  var replanMod = null;
  var replanImpl = null;
  var renderGen = 0;
  var playsVersion = 0;
  var replanMemo = { plan: null, playsVersion: -1, today: "", swapsKey: "", model: null, builds: 0 };
  var state = {
    paired: false,
    unlocked: false,
    error: "",
    payload: null,
    plays: null,
    swaps: {},
    localPlays: [],
    key: null,
    tab: "week",
    filters: { unplayed: false, heavyLong: false, preordered: false, tenByTen: false, search: "" },
    sheet: null,
    undo: null,
    monthFocus: "",
    paceFocus: "",
    paceDetails: false,
    sheetOpen: false,
    weekOpen: null,
    loggedGame: null,
    nightSlot: "",
    nightWith: "",
    aheadWith: "",
    nightsReady: false,
    nightCountsOpen: false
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

  function reducedMotion() {
    try {
      return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch (err) {
      return false;
    }
  }

  function ensureStyles() {
    if (document.getElementById("goals-styles")) return;
    var style = document.createElement("style");
    style.id = "goals-styles";
    style.textContent = [
      ".goals-page{min-width:0;max-width:100%;overflow-wrap:anywhere;color:var(--fg,#111);padding:0 0 88px}",
      ".goals-page h1{margin:0 0 8px;font-size:1.55rem;letter-spacing:-.02em}",
      ".goals-page h2{margin:0 0 10px;font-size:1.12rem}",
      ".goals-page h3{margin:12px 0 6px;font-size:1rem}",
      ".goals-page p{margin:0 0 8px;line-height:1.4}",
      ".goals-page button,.goals-page summary,.goals-page input,.goals-page select,.goals-sheet button,.goals-sheet input,.goals-undo button{box-sizing:border-box;min-width:44px;min-height:44px;font:inherit;color:var(--fg,#111)}",
      ".goals-page button,.goals-sheet button,.goals-undo button{padding:8px 12px;border-radius:14px;border:1px solid var(--border,#dcdce6);background:var(--card,#fff);cursor:pointer}",
      ".goals-page input,.goals-page select,.goals-sheet input{width:100%;padding:8px 10px;border-radius:12px;border:1px solid var(--border,#dcdce6);background:var(--card,#fff);font-size:16px}",
      ".goals-page button:focus-visible,.goals-page a:focus-visible,.goals-page summary:focus-visible,.goals-page input:focus-visible,.goals-page select:focus-visible,.goals-sheet button:focus-visible,.goals-undo button:focus-visible{outline:3px solid var(--brand,#0b63ff);outline-offset:2px}",
      ".goals-card{background:var(--card,#fff);border:1px solid var(--border,#e6e6ef);border-radius:20px;padding:14px;margin:0 0 12px;box-shadow:0 10px 24px color-mix(in srgb,var(--fg,#111) 6%,transparent)}",
      ".goals-muted{color:var(--muted,#3a3a3a);font-size:.9rem}",
      ".goals-status{font-weight:650}",
      ".goals-hero{display:grid;grid-template-columns:132px minmax(0,1fr);gap:14px;align-items:center}",
      ".goals-ring{width:132px;height:132px;position:relative}",
      ".goals-ring svg{width:132px;height:132px;transform:rotate(-90deg)}",
      ".goals-ring-track,.goals-ring-fill{fill:none;stroke-width:10}",
      ".goals-ring-track{stroke:color-mix(in srgb,var(--border,#dcdce6) 80%,var(--fg,#111) 8%)}",
      ".goals-ring-fill{stroke:var(--brand,#0b63ff);stroke-linecap:round;transition:stroke-dashoffset .7s cubic-bezier(.2,.8,.2,1)}",
      ".goals-ring-pace{fill:var(--fg,#111);stroke:var(--card,#fff);stroke-width:2}",
      ".goals-ring-core{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;pointer-events:none}",
      ".goals-ring-core strong{font-size:1.35rem;font-variant-numeric:tabular-nums;line-height:1}",
      ".goals-ring-core span{font-size:.78rem;color:var(--muted,#3a3a3a)}",
      ".goals-pace{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;font-weight:700;font-size:.82rem;border:1px solid var(--border,#dcdce6)}",
      ".goals-pace[data-pace=ahead]{background:color-mix(in srgb,#1f8a4c 18%,var(--card,#fff));color:#146c38}",
      ".goals-pace[data-pace=behind]{background:color-mix(in srgb,#b42318 16%,var(--card,#fff));color:#8f1d14}",
      ".goals-pace[data-pace='on pace']{background:color-mix(in srgb,var(--brand,#0b63ff) 14%,var(--card,#fff))}",
      ".goals-kicker{margin:0 0 4px;font-size:.78rem;letter-spacing:.08em;text-transform:uppercase;color:var(--muted,#3a3a3a);font-weight:700}",
      ".goals-mini{display:flex;justify-content:space-between;gap:8px;margin-top:8px;font-variant-numeric:tabular-nums}",
      ".goals-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px;position:sticky;top:0;z-index:3;padding:6px 0;background:color-mix(in srgb,var(--bg,#f6f7fb) 88%,transparent)}",
      ".goals-tabs button{flex:1 1 30%;min-width:0;min-height:44px;padding:8px 6px;border-radius:12px;font-size:.78rem;font-weight:700}",
      ".goals-tabs button[aria-selected=true]{background:var(--fg,#111);color:var(--bg,#fff);border-color:var(--fg,#111)}",
      ".goals-board{display:flex;flex-direction:column;gap:10px}",
      ".goals-board-row{display:grid;grid-template-columns:minmax(0,1fr);gap:6px;padding:8px;border-radius:16px;background:color-mix(in srgb,var(--bg,#f6f7fb) 70%,var(--card,#fff));border:1px solid var(--border,#e6e6ef)}",
      ".goals-board-head{display:flex;justify-content:space-between;gap:8px;align-items:center}",
      ".goals-board-name{font-weight:700;min-width:0}",
      ".goals-pips{display:grid;grid-template-columns:repeat(10,minmax(0,1fr));gap:4px}",
      ".goals-pip{aspect-ratio:1;border-radius:999px;border:1.5px solid color-mix(in srgb,var(--fg,#111) 28%,var(--border,#dcdce6));background:color-mix(in srgb,var(--card,#fff) 55%,var(--border,#dcdce6));transform:scale(.92)}",
      ".goals-pip.is-on{background:var(--brand,#0b63ff);border-color:var(--brand,#0b63ff);transform:scale(1);box-shadow:0 0 0 2px color-mix(in srgb,var(--brand,#0b63ff) 22%,transparent)}",
      ".goals-pace-grid{display:grid;grid-template-columns:1fr;gap:10px;margin:0 0 12px}",
      ".goals-pace-details summary{display:flex;align-items:center;min-height:44px;font-weight:750;cursor:pointer}",
      ".goals-pace-card{background:var(--card,#fff);border:1px solid var(--border,#e6e6ef);border-radius:20px;padding:12px}",
      ".goals-pace-top{display:flex;justify-content:space-between;gap:8px;align-items:center}",
      ".goals-track{position:relative;height:12px;border-radius:999px;background:color-mix(in srgb,var(--border,#dcdce6) 80%,var(--card,#fff));margin:8px 0}",
      ".goals-track > span{display:block;height:100%;border-radius:999px;background:var(--brand,#0b63ff)}",
      ".goals-track > i{position:absolute;top:-3px;width:3px;height:18px;background:var(--fg,#111);border-radius:2px}",
      ".goals-chip[data-track='On track']{background:#146c38;color:#fff;border-color:#146c38}",
      ".goals-chip[data-track='Slightly behind']{background:#8a4b08;color:#fff;border-color:#8a4b08}",
      ".goals-chip[data-track='Behind']{background:#8f1d14;color:#fff;border-color:#8f1d14}",
      ".goals-mini-tiles{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}",
      ".goals-mini-tiles button{min-height:44px;padding:6px 10px}",
      ".goals-strip{display:flex;gap:6px;overflow-x:auto;padding:4px 0 8px;-webkit-overflow-scrolling:touch}",
      ".goals-strip button{flex:0 0 auto;min-width:44px;min-height:64px;padding:6px;display:flex;flex-direction:column;justify-content:flex-end;gap:4px}",
      ".goals-mini-bar{display:flex;align-items:flex-end;gap:2px;height:28px}",
      ".goals-mini-bar b,.goals-mini-bar em{display:block;width:8px;border-radius:3px 3px 0 0}",
      ".goals-mini-bar b{background:var(--brand,#0b63ff)}",
      ".goals-mini-bar em{background:color-mix(in srgb,var(--fg,#111) 28%,var(--card,#fff))}",
      "@media (min-width:720px){.goals-pace-grid{grid-template-columns:1fr 1fr}}",
      ".goals-week{display:flex;flex-direction:column;gap:10px}",
      ".goals-weeks{display:flex;flex-direction:column;gap:10px}",
      ".goals-week-block{border:1px solid var(--border,#e6e6ef);border-radius:16px;padding:8px;background:color-mix(in srgb,var(--bg,#f6f7fb) 55%,var(--card,#fff))}",
      ".goals-week-block summary{display:flex;align-items:center;gap:8px;min-height:44px;font-weight:750;cursor:pointer;list-style:none}",
      ".goals-week-block summary::-webkit-details-marker{display:none}",
      ".goals-week-block summary::before{content:'▸';display:inline-flex;align-items:center;justify-content:center;width:44px;min-height:44px;flex:0 0 44px}",
      ".goals-week-block[open] summary::before{content:'▾'}",
      ".goals-week-scroll{display:flex;flex-direction:column;gap:10px;max-width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch}",
      ".goals-tile{display:grid;grid-template-columns:64px minmax(0,1fr);gap:10px;align-items:start;width:100%;text-align:left;padding:10px;border-radius:18px;min-height:76px}",
      ".goals-tile[data-state=done]{border-color:color-mix(in srgb,#1f8a4c 50%,var(--border,#dcdce6));background:color-mix(in srgb,#1f8a4c 10%,var(--card,#fff))}",
      ".goals-tile[data-state=planned]{background:var(--card,#fff)}",
      ".goals-tile[data-state=free]{border-style:dashed}",
      ".goals-tile[data-state=skipped]{opacity:.72}",
      ".goals-art{width:64px;height:64px;border-radius:14px;overflow:hidden;display:flex;align-items:center;justify-content:center;font-weight:800;color:#fff;position:relative;flex:0 0 auto}",
      ".goals-art img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}",
      ".goals-art span{position:relative;z-index:1}",
      ".goals-art.has-cover span{visibility:hidden}",
      ".goals-tile-copy{min-width:0}",
      ".goals-tile-copy strong{display:block}",
      ".goals-badge,.goals-chip{display:inline-flex;align-items:center;min-height:24px;padding:2px 8px;border-radius:999px;border:1px solid var(--border,#dcdce6);font-size:.74rem;font-weight:700;margin:2px 4px 0 0}",
      ".goals-chip[data-state=done]{background:#146c38;color:#fff;border-color:#146c38}",
      ".goals-chip[data-state=planned]{background:color-mix(in srgb,var(--brand,#0b63ff) 16%,var(--card,#fff))}",
      ".goals-chip[data-state=free]{background:color-mix(in srgb,var(--fg,#111) 8%,var(--card,#fff))}",
      ".goals-heat-wrap{overflow-x:auto;-webkit-overflow-scrolling:touch;padding-bottom:6px}",
      ".goals-heat{display:grid;grid-auto-flow:column;grid-template-rows:repeat(7,14px);gap:3px;width:max-content}",
      ".goals-heat i{width:14px;height:14px;border-radius:3px;background:color-mix(in srgb,var(--fg,#111) 12%,var(--card,#fff));display:block;border:1px solid color-mix(in srgb,var(--fg,#111) 10%,transparent)}",
      ".goals-heat i[data-level='1']{background:color-mix(in srgb,var(--brand,#0b63ff) 35%,var(--card,#fff))}",
      ".goals-heat i[data-level='2']{background:color-mix(in srgb,var(--brand,#0b63ff) 55%,var(--card,#fff))}",
      ".goals-heat i[data-level='3']{background:color-mix(in srgb,var(--brand,#0b63ff) 75%,var(--card,#fff))}",
      ".goals-heat i[data-level='4']{background:var(--brand,#0b63ff)}",
      ".goals-months{display:flex;gap:8px;overflow-x:auto;padding:4px 0 8px;-webkit-overflow-scrolling:touch}",
      ".goals-month{flex:0 0 auto;min-width:72px;min-height:72px;border-radius:16px;padding:8px;display:flex;flex-direction:column;justify-content:space-between}",
      ".goals-month[aria-current=true]{border-color:var(--brand,#0b63ff);box-shadow:0 0 0 2px color-mix(in srgb,var(--brand,#0b63ff) 30%,transparent)}",
      ".goals-month .mark{font-size:.7rem;font-weight:700}",
      ".goals-filters{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 10px}",
      ".goals-filters button[aria-pressed=true]{background:var(--fg,#111);color:var(--bg,#fff);border-color:var(--fg,#111)}",
      ".goals-nights{display:flex;flex-direction:column;gap:10px}",
      ".goals-night{display:flex;flex-direction:column;gap:8px;padding:10px;border-radius:16px;border:1px solid var(--border,#e6e6ef);background:color-mix(in srgb,var(--bg,#f6f7fb) 55%,var(--card,#fff))}",
      ".goals-night-head{display:flex;justify-content:space-between;gap:8px;align-items:flex-start;flex-wrap:wrap}",
      ".goals-night-game{display:grid;grid-template-columns:36px minmax(0,1fr);gap:8px;align-items:center;width:100%;text-align:left;padding:8px;border-radius:14px;min-height:52px}",
      ".goals-night-game .goals-art{width:36px;height:36px;border-radius:10px}",
      ".goals-chip-scroll{position:relative;max-width:100%;min-width:0;margin:0 0 10px}",
      ".goals-chip-row{display:flex;flex-wrap:wrap;gap:8px;margin:0;max-width:100%;min-width:0}",
      ".goals-chip-row button{min-height:44px;min-width:44px;padding:8px 12px;border-radius:999px}",
      ".goals-chip-row button[aria-pressed=true]{background:var(--fg,#111);color:var(--bg,#fff);border-color:var(--fg,#111)}",
      ".goals-game-counts{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px;align-items:center}",
      ".goals-game-counts button{min-height:44px}",
      "@media (max-width:430px){.goals-page{max-width:100%;overflow-x:clip}.goals-card,#goals-panel{max-width:100%}.goals-chip-scroll{overflow:hidden}.goals-chip-scroll:before,.goals-chip-scroll:after{content:'';position:absolute;top:0;bottom:0;width:18px;pointer-events:none;z-index:1;opacity:0}.goals-chip-scroll[data-fade-left=true]:before,.goals-chip-scroll[data-fade-right=true]:after{opacity:1}.goals-chip-scroll:before{left:0;background:linear-gradient(to right,var(--card,#fff),transparent)}.goals-chip-scroll:after{right:0;background:linear-gradient(to left,var(--card,#fff),transparent)}.goals-chip-row{flex-wrap:nowrap;overflow-x:auto;scroll-snap-type:x proximity;scroll-padding-inline:18px;padding-inline:18px;-webkit-overflow-scrolling:touch;scrollbar-width:none}.goals-chip-row::-webkit-scrollbar{display:none;height:0}.goals-chip-row button{flex:0 0 auto;scroll-snap-align:start;white-space:nowrap}}",
      ".goals-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}",
      ".goals-game{display:flex;flex-direction:column;gap:8px;padding:10px;border-radius:18px;min-height:148px;text-align:left}",
      ".goals-game[data-played=true]{background:color-mix(in srgb,#1f8a4c 10%,var(--card,#fff))}",
      ".goals-game .goals-art{width:100%;height:92px;border-radius:14px}",
      ".goals-sheet-back{position:fixed;inset:0;background:color-mix(in srgb,#000 46%,transparent);z-index:20;display:flex;align-items:flex-end;justify-content:center}",
      ".goals-sheet{width:min(560px,100%);max-height:86vh;overflow:auto;background:var(--card,#fff);color:var(--fg,#111);border-radius:22px 22px 0 0;padding:16px 16px 28px;box-shadow:0 -12px 40px color-mix(in srgb,#000 24%,transparent)}",
      ".goals-sheet.has-undo{padding-bottom:96px}",
      ".goals-sheet p{margin:0 0 8px;line-height:1.4}",
      ".goals-sheet h2{margin:4px 0 10px;font-size:1.12rem}",
      ".goals-sheet .goals-card{background:var(--card,#fff);border:1px solid var(--border,#e6e6ef);border-radius:20px;padding:14px;margin:0 0 12px}",
      ".goals-sheet .goals-actions button,.goals-sheet > button{width:100%}",
      ".goals-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}",
      ".goals-undo{position:fixed;left:12px;right:12px;bottom:12px;z-index:25;display:flex;justify-content:space-between;align-items:center;gap:8px;padding:10px 12px;border-radius:16px;background:var(--fg,#111);color:var(--bg,#fff)}",
      ".goals-undo button{background:var(--bg,#fff);color:var(--fg,#111);min-width:44px;min-height:44px}",
      ".goals-swap{flex:1 1 12rem;min-width:0}",
      "@media (min-width:720px){.goals-grid{grid-template-columns:repeat(4,minmax(0,1fr))}.goals-hero{grid-template-columns:160px 1fr}.goals-ring,.goals-ring svg{width:160px;height:160px}}",
      "@media (prefers-reduced-motion:no-preference){.goals-pip.is-on{animation:goals-pop .38s cubic-bezier(.2,.9,.2,1) both}.goals-tile,.goals-game,.goals-month{transition:transform .16s ease,box-shadow .16s ease}.goals-tile:active,.goals-game:active,.goals-month:active{transform:scale(.98)}.goals-sheet:not(.is-open){animation:goals-up .28s ease both}}",
      "@keyframes goals-pop{from{transform:scale(.4);opacity:.2}to{transform:scale(1);opacity:1}}",
      "@keyframes goals-up{from{transform:translateY(24px);opacity:.4}to{transform:translateY(0);opacity:1}}",
      "@media (prefers-reduced-motion:reduce){.goals-page,.goals-page *,.goals-sheet-back,.goals-sheet-back *{transition:none !important;animation:none !important}}",
      ":root[data-theme=dark] .goals-pace[data-pace=ahead],:root[data-theme=darkwood] .goals-pace[data-pace=ahead],:root[data-theme=neongrid] .goals-pace[data-pace=ahead]{color:#b7f0cb}",
      ":root[data-theme=dark] .goals-pace[data-pace=behind],:root[data-theme=darkwood] .goals-pace[data-pace=behind],:root[data-theme=neongrid] .goals-pace[data-pace=behind]{color:#ffc9c4}"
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

  function clearPaceCache() {
    if (core && typeof core.resetPaceCache === "function") core.resetPaceCache();
    if (core && typeof core.resetTenByTenCache === "function") core.resetTenByTenCache();
  }

  function bumpPlaysVersion() {
    playsVersion += 1;
  }

  function clearReplanCache() {
    replanMemo = { plan: null, playsVersion: -1, today: "", swapsKey: "", model: null, builds: 0 };
  }

  function replanBuildCount() {
    return replanMemo.builds;
  }

  function clearSheet() {
    var oldSheet = document.querySelector(".goals-sheet-back");
    if (oldSheet) oldSheet.remove();
    var undo = document.querySelector(".goals-undo");
    if (undo) undo.remove();
  }

  function paintUnpaired(appEl, message) {
    clearPaceCache();
    clearReplanCache();
    clearSheet();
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

  function livePlays() {
    return core.mergePlayDocs(state.plays || { plays: [], updated: "" }, state.localPlays || [], state.payload, todayIso());
  }

  function liveModel() {
    var payload = state.payload;
    var today = todayIso();
    var swapsKey = JSON.stringify(state.swaps || {});
    if (
      replanMemo.model &&
      replanMemo.plan === payload &&
      replanMemo.playsVersion === playsVersion &&
      replanMemo.today === today &&
      replanMemo.swapsKey === swapsKey
    ) {
      return replanMemo.model;
    }
    var plays = livePlays();
    var schedule = replanImpl || replanMod.replanSchedule;
    replanMemo.builds += 1;
    var replanned = schedule(payload, plays, { today: today, swaps: state.swaps });
    var live = Object.assign({}, payload, { plan: Object.assign({}, payload.plan, { weeks: replanned.weeks }) });
    var model = { payload: payload, plays: plays, today: today, replanned: replanned, live: live, nightViews: {} };
    replanMemo = {
      plan: payload,
      playsVersion: playsVersion,
      today: today,
      swapsKey: swapsKey,
      model: model,
      builds: replanMemo.builds
    };
    return model;
  }

  function artNode(game, sizeClass) {
    var wrap = el("div", { className: "goals-art" + (sizeClass ? " " + sizeClass : "") });
    var hue = core.tileHue(game && game.bggId);
    wrap.style.background = "linear-gradient(145deg,hsl(" + hue + " 62% 42%),hsl(" + ((hue + 38) % 360) + " 58% 28%))";
    var initials = el("span", null, core.gameInitials(game && game.name));
    wrap.appendChild(initials);
    var cover = core.localCoverPath(game);
    if (cover) {
      var img = el("img", { alt: "", src: cover });
      img.addEventListener("load", function () {
        wrap.classList.add("has-cover");
        initials.hidden = true;
      });
      img.addEventListener("error", function () {
        if (img.parentNode) img.parentNode.removeChild(img);
      });
      wrap.appendChild(img);
    }
    return wrap;
  }

  function ringNode(ring) {
    var size = 132;
    var r = 52;
    var c = 2 * Math.PI * r;
    var pct = Math.max(0, Math.min(100, ring.percent));
    var dash = (pct / 100) * c;
    var pace = Math.max(0, Math.min(100, ring.expectedPercent));
    var angle = (pace / 100) * 2 * Math.PI;
    var px = 66 + r * Math.cos(angle);
    var py = 66 + r * Math.sin(angle);
    var box = el("div", {
      className: "goals-ring",
      role: "img",
      "aria-label": ring.played + " of " + ring.total + " games played, " + ring.percent + " percent, " + ring.status
    });
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 132 132");
    svg.setAttribute("aria-hidden", "true");
    function circle(cls, extra) {
      var node = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      node.setAttribute("cx", "66");
      node.setAttribute("cy", "66");
      node.setAttribute("r", String(r));
      node.setAttribute("class", cls);
      if (extra) Object.keys(extra).forEach(function (key) { node.setAttribute(key, extra[key]); });
      return node;
    }
    svg.appendChild(circle("goals-ring-track"));
    var fill = circle("goals-ring-fill", {
      "stroke-dasharray": String(c),
      "stroke-dashoffset": String(c - dash)
    });
    svg.appendChild(fill);
    var marker = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    marker.setAttribute("class", "goals-ring-pace");
    marker.setAttribute("cx", String(px));
    marker.setAttribute("cy", String(py));
    marker.setAttribute("r", "5");
    svg.appendChild(marker);
    box.appendChild(svg);
    var coreEl = el("div", { className: "goals-ring-core" });
    coreEl.appendChild(el("strong", null, String(ring.played)));
    coreEl.appendChild(el("span", null, "of " + ring.total));
    coreEl.appendChild(el("span", null, ring.percent + "%"));
    box.appendChild(coreEl);
    void size;
    return box;
  }

  function stateLabel(tileState) {
    if (tileState === "done") return "Done";
    if (tileState === "free") return "Free";
    if (tileState === "skipped") return "Skipped";
    return "Planned";
  }

  function openSheet(appEl, tile, model) {
    state.sheet = { tile: tile };
    state.sheetOpen = false;
    paintUnlocked(appEl);
    void model;
  }

  function closeSheet(appEl) {
    state.sheet = null;
    state.sheetOpen = false;
    state.loggedGame = null;
    paintUnlocked(appEl);
  }

  function currentSheetTile(model) {
    var tile = state.sheet && state.sheet.tile;
    if (!tile) return null;
    if (tile.key) {
      var week = core.findWeek(model.live, model.today);
      var tiles = core.weekTiles(model.live, model.plays, week, model.today, model.replanned.offPlanPlays, { original: model.payload });
      var found = tiles.find(function (row) { return row.key === tile.key; });
      if (found && (!state.loggedGame || (found.games || []).some(function (game) { return String(game.bggId) === String(state.loggedGame.bggId); }))) return found;
      var ahead = core.fourWeekPlan(model.live, model.plays, model.today, model.replanned.offPlanPlays, model.payload);
      for (var i = 0; i < ahead.length; i++) {
        found = (ahead[i].tiles || []).find(function (row) { return row.key === tile.key; });
        if (found && (!state.loggedGame || (found.games || []).some(function (game) { return String(game.bggId) === String(state.loggedGame.bggId); }))) return found;
      }
    }
    if (state.loggedGame) {
      return Object.assign({}, tile, {
        state: "done",
        games: [{ bggId: state.loggedGame.bggId, name: state.loggedGame.name }]
      });
    }
    var game = tile.games && tile.games[0];
    if (game) {
      var catalog = core.catalogGameById(model.payload, game.bggId) || game;
      var shelf = core.collectionTiles(model.payload, model.plays, state.swaps, {}, model.today, model.payload);
      var hit = shelf.find(function (row) { return String(row.bggId) === String(catalog.bggId || game.bggId); });
      if (hit) {
        return Object.assign({}, tile, {
          state: hit.played ? "done" : "planned",
          games: [{ bggId: hit.bggId, name: hit.name, siteSlug: hit.siteSlug }]
        });
      }
    }
    return tile;
  }

  function paintSheet(appEl, model) {
    if (!state.sheet || !state.sheet.tile) return;
    var tile = currentSheetTile(model);
    state.sheet.tile = tile;
    var detail = core.tileDetail(model.live, model.plays, tile, model.today, model.payload);
    var back = el("div", { className: "goals-sheet-back", role: "presentation" });
    back.addEventListener("click", function (event) {
      if (event.target === back) closeSheet(appEl);
    });
    var sheet = el("div", {
      className: "goals-sheet" + (state.sheetOpen ? " is-open" : "") + (state.undo ? " has-undo" : ""),
      role: "dialog",
      "aria-modal": "true",
      "aria-labelledby": "goals-sheet-title"
    });
    sheet.appendChild(el("p", { className: "goals-kicker" }, (detail.day || "Session") + (detail.date ? " · " + detail.date : "")));
    sheet.appendChild(el("h2", { id: "goals-sheet-title" }, detail.title));
    sheet.appendChild(el("p", { className: "goals-chip", "data-state": detail.state }, stateLabel(detail.state)));
    if (detail.length) sheet.appendChild(el("p", { className: "goals-muted" }, detail.length));
    if (detail.players) sheet.appendChild(el("p", { className: "goals-muted" }, String(detail.players) + " players"));
    if (detail.conflictNote) sheet.appendChild(el("p", { className: "goals-status" }, detail.conflictNote));
    if (detail.dateNote) sheet.appendChild(el("p", { className: "goals-status" }, detail.dateNote));
    if (detail.skipReason) sheet.appendChild(el("p", { className: "goals-muted" }, detail.skipReason));
    if (detail.open) sheet.appendChild(el("p", { className: "goals-muted" }, detail.open));
    if (!detail.games.length) {
      sheet.appendChild(el("p", { className: "goals-muted" }, "This slot is free. Pick a game that fits the night."));
    }
    detail.games.forEach(function (game) {
      var card = el("div", { className: "goals-card" });
      var top = el("div", { className: "goals-board-head" });
      top.appendChild(artNode(game));
      var copy = el("div", { className: "goals-tile-copy" });
      copy.appendChild(el("strong", null, game.name));
      if (game.badge) copy.appendChild(el("span", { className: "goals-badge" }, game.badge));
      top.appendChild(copy);
      card.appendChild(top);
      card.appendChild(el("p", { className: "goals-status" }, game.plays ? game.plays + " play" + (game.plays === 1 ? "" : "s") + " so far" : "No plays yet"));
      if (game.dates.length) card.appendChild(el("p", { className: "goals-muted" }, game.dates.join(", ")));
      card.appendChild(el("p", null, game.why || "On this week's plan"));
      card.appendChild(el("p", { className: "goals-muted" }, game.nextDate ? "Next planned date " + game.nextDate : "No later date on the plan"));
      var log = el("button", { type: "button" }, "Log a play on this device");
      log.setAttribute("aria-label", "Log a device-only play of " + game.name);
      log.addEventListener("click", function () {
        logLocalPlay(appEl, game);
      });
      card.appendChild(log);
      card.appendChild(el("p", { className: "goals-muted" }, "On-device plays stay here and stay separate from synced plays."));
      core.localPlaysForGame(model.payload, state.localPlays, game).forEach(function (play) {
        var row = el("div", { className: "goals-actions" });
        row.appendChild(el("span", { className: "goals-muted" }, "On this device · " + play.date));
        var remove = el("button", { type: "button" }, "Remove");
        remove.setAttribute("aria-label", "Remove the device-only play of " + game.name + " on " + play.date);
        remove.addEventListener("click", function () {
          removeLocalPlay(appEl, play.id);
        });
        row.appendChild(remove);
        card.appendChild(row);
      });
      sheet.appendChild(card);
    });
    var close = el("button", { type: "button" }, "Close");
    close.addEventListener("click", function () { closeSheet(appEl); });
    sheet.appendChild(close);
    back.appendChild(sheet);
    document.body.appendChild(back);
    if (!state.sheetOpen) close.focus();
    state.sheetOpen = true;
  }

  function logLocalPlay(appEl, game) {
    var play = core.makeLocalPlay(game, todayIso());
    state.localPlays = (state.localPlays || []).concat([play]);
    bumpPlaysVersion();
    state.undo = play;
    state.loggedGame = { bggId: game.bggId, name: game.name };
    saveLocalPlays().then(function () { paintUnlocked(appEl); });
  }

  function removeLocalPlay(appEl, playId) {
    state.localPlays = (state.localPlays || []).filter(function (row) { return row.id !== playId; });
    bumpPlaysVersion();
    if (state.undo && state.undo.id === playId) state.undo = null;
    saveLocalPlays().then(function () { paintUnlocked(appEl); });
  }

  function undoLocalPlay(appEl) {
    if (!state.undo) return;
    var id = state.undo.id;
    state.localPlays = (state.localPlays || []).filter(function (row) { return row.id !== id; });
    bumpPlaysVersion();
    state.undo = null;
    state.loggedGame = null;
    saveLocalPlays().then(function () { paintUnlocked(appEl); });
  }

  function paintHero(page, model) {
    var ring = core.ringProgress(model.payload, model.plays, state.swaps, model.today, model.payload);
    var head = el("div", { className: "goals-card" });
    var hero = el("div", { className: "goals-hero" });
    hero.appendChild(ringNode(ring));
    var copy = el("div");
    copy.appendChild(el("p", { className: "goals-kicker" }, "Play everything once"));
    copy.appendChild(el("p", { className: "goals-status" }, "Played " + ring.played + " of " + ring.total));
    var pace = el("span", { className: "goals-pace", "data-pace": ring.status }, ring.status);
    copy.appendChild(pace);
    copy.appendChild(el("p", { className: "goals-muted" }, "Pace marker sits at " + Math.round(ring.expected) + " games for today"));
    if (model.replanned.changed) copy.appendChild(el("p", { className: "goals-muted" }, "Pace recalculated from plays"));
    var ten = el("div", { className: "goals-mini" });
    ten.appendChild(el("span", null, "10x10"));
    ten.appendChild(el("strong", null, ring.tenTotal + " of " + ring.tenTarget));
    copy.appendChild(ten);
    copy.appendChild(el("p", { className: "goals-muted" }, ring.tenStatus + " for this month's checkpoint"));
    if (state.plays && state.plays.updated) {
      copy.appendChild(el("p", { className: "goals-muted" }, "Plays updated " + core.formatUpdated(state.plays.updated)));
    }
    if ((state.localPlays || []).length) {
      copy.appendChild(el("p", { className: "goals-muted" }, state.localPlays.length + " on-device play" + (state.localPlays.length === 1 ? "" : "s") + " included"));
    }
    hero.appendChild(copy);
    head.appendChild(hero);
    page.appendChild(head);
  }

  function paceCard(card, model, appEl) {
    var box = el("div", { className: "goals-pace-card" });
    var top = el("div", { className: "goals-pace-top" });
    top.appendChild(el("h2", null, card.label));
    top.appendChild(el("span", {
      className: "goals-chip",
      "data-track": card.status,
      "aria-label": card.status + ", " + card.actual + " plays done of " + card.planned + " planned, " + card.expected + " expected by today"
    }, card.status));
    box.appendChild(top);
    box.appendChild(el("p", { className: "goals-status" }, card.actual + " of " + card.planned + " plays"));
    var track = el("div", {
      className: "goals-track",
      role: "img",
      "aria-label": card.actual + " completed of " + card.planned + " planned, expected by today " + card.expected
    });
    var fill = el("span");
    fill.style.width = Math.max(0, Math.min(100, card.percent)) + "%";
    var mark = el("i");
    mark.style.left = "calc(" + card.expectedPercent + "% - 1px)";
    track.appendChild(fill);
    track.appendChild(mark);
    box.appendChild(track);
    box.appendChild(el("p", { className: "goals-muted" }, "Expected by today: " + card.expected));
    box.appendChild(el("p", { className: "goals-muted" }, "New games " + card.playedNew + " of " + card.plannedNew + " planned"));
    box.appendChild(el("p", { className: "goals-muted" }, "10x10 plays " + card.actualTen + " of " + card.plannedTen + " planned"));
    return box;
  }

  function remainingBlock(card, model, appEl) {
    var box = el("div", { className: "goals-pace-card" });
    box.appendChild(el("h2", null, card.label + " remaining"));
    if (!card.remaining.length) {
      box.appendChild(el("p", { className: "goals-muted" }, "No remaining planned games"));
      return box;
    }
    var tiles = el("div", { className: "goals-mini-tiles" });
    card.remaining.forEach(function (game) {
      var btn = el("button", { type: "button", "aria-label": game.name + ", still planned" + (game.date ? " on " + game.date : "") }, game.name);
      btn.addEventListener("click", function () {
        openSheet(appEl, game.tile, model);
      });
      tiles.appendChild(btn);
    });
    box.appendChild(tiles);
    return box;
  }

  function miniBar(actual, planned) {
    var wrap = el("span", { className: "goals-mini-bar", "aria-hidden": "true" });
    var a = el("b");
    var p = el("em");
    var max = Math.max(actual, planned, 1);
    a.style.height = Math.round((actual / max) * 28) + "px";
    p.style.height = Math.round((planned / max) * 28) + "px";
    wrap.appendChild(a);
    wrap.appendChild(p);
    return wrap;
  }

  function readPaceDetails() {
    try { return localStorage.getItem("bgq-goals-pace-details") === "1"; } catch (err) { return false; }
  }

  function writePaceDetails(on) {
    state.paceDetails = !!on;
    try { localStorage.setItem("bgq-goals-pace-details", on ? "1" : "0"); } catch (err) {}
  }

  function paintPace(page, model, appEl) {
    if (!state.paceDetailsReady) {
      state.paceDetails = readPaceDetails();
      state.paceDetailsReady = true;
    }
    var pace = core.paceTracker(model.live, model.plays, state.swaps, model.today, model.payload);
    var grid = el("div", { className: "goals-pace-grid" });
    grid.appendChild(paceCard(pace.week, model, appEl));
    grid.appendChild(paceCard(pace.month, model, appEl));
    page.appendChild(grid);

    var details = el("details", { className: "goals-card goals-pace-details" });
    details.open = !!state.paceDetails;
    details.addEventListener("toggle", function () {
      if (details.open === state.paceDetails) return;
      writePaceDetails(details.open);
      paintUnlocked(appEl);
    });
    details.appendChild(el("summary", null, "Details"));
    if (state.paceDetails) {
      var legend = el("p", { className: "goals-muted" }, "Blue bars are actual plays. Gray bars are planned plays.");
      details.appendChild(legend);
      var monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      details.appendChild(el("h2", null, "Months"));
      var monthStrip = el("div", { className: "goals-strip", role: "list" });
      pace.months.forEach(function (card, idx) {
        var btn = el("button", {
          type: "button",
          "aria-label": monthNames[idx] + ", " + card.actual + " actual, " + card.planned + " planned, " + card.status
        });
        btn.appendChild(miniBar(card.actual, card.planned));
        btn.appendChild(el("span", null, monthNames[idx]));
        btn.addEventListener("click", function () {
          state.paceFocus = "month:" + card.label;
          paintUnlocked(appEl);
        });
        monthStrip.appendChild(btn);
      });
      details.appendChild(monthStrip);
      details.appendChild(el("h2", null, "Recent weeks"));
      var weekStrip = el("div", { className: "goals-strip", role: "list" });
      pace.weeks.forEach(function (card) {
        var btn = el("button", {
          type: "button",
          "aria-label": "Week of " + card.start + ", " + card.actual + " actual, " + card.planned + " planned, " + card.status
        });
        btn.appendChild(miniBar(card.actual, card.planned));
        btn.appendChild(el("span", null, card.start.slice(5)));
        btn.addEventListener("click", function () {
          state.paceFocus = "week:" + card.start;
          paintUnlocked(appEl);
        });
        weekStrip.appendChild(btn);
      });
      details.appendChild(weekStrip);
      if (state.paceFocus) {
        var kind = state.paceFocus.split(":")[0];
        var key = state.paceFocus.slice(kind.length + 1);
        var focus = kind === "month"
          ? pace.months.find(function (card) { return card.label === key; })
          : pace.weeks.find(function (card) { return card.start === key; });
        if (focus) details.appendChild(paceCard(focus, model, appEl));
      }
      details.appendChild(remainingBlock(pace.week, model, appEl));
      details.appendChild(remainingBlock(pace.month, model, appEl));
    }
    page.appendChild(details);
  }

  function safeDecode(value) {
    try { return decodeURIComponent(String(value || "")); } catch (err) { return null; }
  }

  function goalsHashQuery() {
    var raw = window.location.hash || "";
    var q = raw.indexOf("?");
    if (q < 0) return {};
    var out = {};
    raw.slice(q + 1).split("&").forEach(function (part) {
      var pair = part.split("=");
      if (!pair[0]) return;
      var key = safeDecode(pair[0]);
      var value = safeDecode(pair.slice(1).join("=") || "");
      if (key == null || value == null || !key) return;
      out[key] = value;
    });
    return out;
  }

  function cachedNightView(model, filter) {
    if (!model.nightViews) model.nightViews = {};
    var key = JSON.stringify({
      slotId: filter && filter.slotId ? filter.slotId : "",
      companion: filter && filter.companion ? filter.companion : ""
    });
    if (!model.nightViews[key]) {
      model.nightViews[key] = core.yearNightView(model.live, model.plays, model.today, model.payload, filter || {});
    }
    return model.nightViews[key];
  }

  function narrowGoals() {
    try { return window.matchMedia && window.matchMedia("(max-width: 430px)").matches; } catch (err) { return true; }
  }

  function updateChipFades(row) {
    var shell = row && row.parentNode;
    if (!shell || !shell.classList || !shell.classList.contains("goals-chip-scroll")) return;
    var max = Math.max(0, row.scrollWidth - row.clientWidth);
    var left = row.scrollLeft > 1;
    var right = max > 1 && row.scrollLeft < max - 1;
    shell.setAttribute("data-fade-left", left ? "true" : "false");
    shell.setAttribute("data-fade-right", right ? "true" : "false");
  }

  function chipOffsetLeft(row, chip) {
    if (chip.offsetParent === row) return chip.offsetLeft;
    return chip.getBoundingClientRect().left - row.getBoundingClientRect().left + row.scrollLeft;
  }

  function chipSnapTarget(row, chip) {
    var style = window.getComputedStyle(row);
    var pad = parseFloat(style.paddingLeft) || 0;
    var snapPad = parseFloat(style.scrollPaddingInlineStart || style.scrollPaddingLeft) || 0;
    var max = Math.max(0, row.scrollWidth - row.clientWidth);
    var target = chipOffsetLeft(row, chip) - pad - snapPad;
    if (target < 0) target = 0;
    if (target > max) target = max;
    return target;
  }

  function chipClearOfFades(row, chip) {
    var rowBox = row.getBoundingClientRect();
    var chipBox = chip.getBoundingClientRect();
    var shell = row.parentNode;
    var fade = 18;
    var leftInset = shell && shell.getAttribute("data-fade-left") === "true" ? fade : 0;
    var rightInset = shell && shell.getAttribute("data-fade-right") === "true" ? fade : 0;
    return chipBox.left >= rowBox.left + leftInset - 1 && chipBox.right <= rowBox.right - rightInset + 1;
  }

  function setChipRowScroll(row, target) {
    var max = Math.max(0, row.scrollWidth - row.clientWidth);
    if (target < 0) target = 0;
    if (target > max) target = max;
    row.scrollLeft = target;
    if (Math.abs(row.scrollLeft - target) > 1) {
      row.style.scrollSnapType = "none";
      row.scrollLeft = target;
      requestAnimationFrame(function () {
        row.style.scrollSnapType = "";
      });
    }
  }

  function revealSelectedChips(root) {
    var scope = root || document;
    var rows = scope.querySelectorAll(".goals-chip-row");
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var selected = row.querySelector("button[aria-pressed=true]");
      if (selected) setChipRowScroll(row, chipSnapTarget(row, selected));
      updateChipFades(row);
      if (selected && !chipClearOfFades(row, selected)) {
        var fade = 18;
        var chipLeft = chipOffsetLeft(row, selected);
        var chipRight = chipLeft + selected.offsetWidth;
        var next = row.scrollLeft;
        if (chipLeft < row.scrollLeft + fade) next = chipLeft - fade;
        if (chipRight > next + row.clientWidth - fade) next = chipRight - row.clientWidth + fade;
        setChipRowScroll(row, next);
        updateChipFades(row);
      }
      if (selected) {
        (function (boundRow, boundChip) {
          requestAnimationFrame(function () {
            var target = chipSnapTarget(boundRow, boundChip);
            if (Math.abs(boundRow.scrollLeft - target) > 1 || !chipClearOfFades(boundRow, boundChip)) {
              boundRow.style.scrollSnapType = "none";
              setChipRowScroll(boundRow, target);
              if (!chipClearOfFades(boundRow, boundChip)) {
                var fade = 18;
                var chipLeft = chipOffsetLeft(boundRow, boundChip);
                var chipRight = chipLeft + boundChip.offsetWidth;
                var next = boundRow.scrollLeft;
                if (chipLeft < boundRow.scrollLeft + fade) next = chipLeft - fade;
                if (chipRight > next + boundRow.clientWidth - fade) next = chipRight - boundRow.clientWidth + fade;
                boundRow.scrollLeft = next;
              }
              updateChipFades(boundRow);
              requestAnimationFrame(function () {
                boundRow.style.scrollSnapType = "";
                updateChipFades(boundRow);
              });
            } else {
              updateChipFades(boundRow);
            }
          });
        })(row, selected);
      }
      if (!row.getAttribute("data-fade-bound")) {
        row.setAttribute("data-fade-bound", "1");
        row.addEventListener("scroll", function (event) { updateChipFades(event.currentTarget); });
      }
    }
  }

  function readNightsPref() {
    try { return JSON.parse(localStorage.getItem("bgq-goals-nights") || "null"); } catch (err) { return null; }
  }

  function writeNightsPref() {
    var pref = {
      tab: state.tab,
      nightSlot: state.nightSlot || "",
      nightWith: state.nightWith || "",
      aheadWith: state.aheadWith || ""
    };
    try { localStorage.setItem("bgq-goals-nights", JSON.stringify(pref)); } catch (err) {}
    var params = [];
    if (state.tab && state.tab !== "week") params.push("tab=" + encodeURIComponent(state.tab));
    if (state.tab === "nights" && state.nightWith) params.push("with=" + encodeURIComponent(state.nightWith));
    else if (state.tab === "nights" && state.nightSlot) params.push("slot=" + encodeURIComponent(state.nightSlot));
    if (state.tab === "ahead" && state.aheadWith) params.push("with=" + encodeURIComponent(state.aheadWith));
    var next = "#/goals" + (params.length ? "?" + params.join("&") : "");
    if ((window.location.hash || "") !== next) {
      try { history.replaceState(null, "", next); } catch (err) {}
    }
  }

  function restoreNightsPref(model) {
    if (state.nightsReady) return;
    state.nightsReady = true;
    var hash = goalsHashQuery();
    var pref = readNightsPref() || {};
    var tab = hash.tab || pref.tab || state.tab;
    if (["week", "ahead", "nights", "board", "year", "shelf"].indexOf(tab) !== -1) state.tab = tab;
    state.nightSlot = hash.slot || pref.nightSlot || "";
    state.nightWith = hash.with && (hash.tab === "nights" || (!hash.tab && tab === "nights")) ? hash.with : (pref.nightWith || "");
    state.aheadWith = hash.with && (hash.tab === "ahead" || tab === "ahead") ? hash.with : (pref.aheadWith || "");
    var view = cachedNightView(model, {});
    var slotIds = {};
    view.slots.forEach(function (slot) { slotIds[slot.id] = true; });
    var groupNames = {};
    view.groups.forEach(function (group) { groupNames[group.name] = true; });
    if (state.nightSlot && !slotIds[state.nightSlot]) state.nightSlot = "";
    if (state.nightWith && !groupNames[state.nightWith]) state.nightWith = "";
    if (state.aheadWith && !groupNames[state.aheadWith]) state.aheadWith = "";
    if (!state.nightWith && !state.nightSlot) state.nightSlot = view.defaultSlotId;
  }

  function nightStatusLabel(status) {
    if (status === "played") return "Played";
    if (status === "partial") return "Partly played";
    if (status === "missed") return "Missed";
    if (status === "free") return "Free";
    if (status === "none") return "No games";
    return "Upcoming";
  }

  function nightChipState(status) {
    if (status === "played") return "done";
    if (status === "missed") return "free";
    if (status === "free" || status === "none") return "free";
    return "planned";
  }

  function paintChipRow(label, items, selected, onPick) {
    var shell = el("div", { className: "goals-chip-scroll" });
    var wrap = el("div", { className: "goals-chip-row", role: "group", "aria-label": label });
    items.forEach(function (item) {
      var btn = el("button", {
        type: "button",
        "aria-pressed": selected === item.id ? "true" : "false"
      }, item.label);
      btn.addEventListener("click", function () { onPick(item.id); });
      wrap.appendChild(btn);
    });
    shell.appendChild(wrap);
    return shell;
  }

  function paintTabs(page, appEl) {
    var tabs = el("div", { className: "goals-tabs", role: "tablist", "aria-label": "Goals views" });
    [
      ["week", "Week"],
      ["ahead", "4 weeks"],
      ["nights", "Nights"],
      ["board", "10x10"],
      ["year", "Year"],
      ["shelf", "Shelf"]
    ].forEach(function (pair) {
      var btn = el("button", {
        type: "button",
        role: "tab",
        id: "goals-tab-" + pair[0],
        "aria-selected": state.tab === pair[0] ? "true" : "false",
        "aria-controls": "goals-panel"
      }, pair[1]);
      btn.addEventListener("click", function () {
        state.tab = pair[0];
        writeNightsPref();
        paintUnlocked(appEl);
      });
      tabs.appendChild(btn);
    });
    page.appendChild(tabs);
  }

  function paintWeek(panel, model, appEl) {
    var week = core.findWeek(model.live, model.today);
    panel.appendChild(el("h2", null, "This week"));
    if (!week) {
      panel.appendChild(el("p", { className: "goals-muted" }, "No planned week for today."));
      return;
    }
    panel.appendChild(el("p", { className: "goals-muted" }, week.start + " to " + week.end));
    if (week.catchUpBuffer) panel.appendChild(el("p", { className: "goals-muted" }, "Catch-up week"));
    if (week.note) panel.appendChild(el("p", { className: "goals-muted" }, week.note));
    var list = el("div", { className: "goals-week" });
    core.weekTiles(model.live, model.plays, week, model.today, model.replanned.offPlanPlays, { original: model.payload }).forEach(function (tile) {
      list.appendChild(tileButton(tile, model, appEl));
    });
    panel.appendChild(list);
  }

  function tileButton(tile, model, appEl) {
    var btn = el("button", {
      type: "button",
      className: "goals-tile",
      "data-state": tile.state,
      "aria-label": tile.name + ", " + stateLabel(tile.state) + (tile.date ? ", " + tile.date : "")
    });
    var rawGame = tile.games[0] || { name: tile.name, bggId: tile.slotId };
    var game = core.catalogGameById(model.payload, rawGame.bggId) || rawGame;
    btn.appendChild(artNode(game));
    var copy = el("div", { className: "goals-tile-copy" });
    var emptyLabel = tile.skipped ? tile.name : (tile.open || "Free pick");
    copy.appendChild(el("strong", null, tile.games.length ? tile.games.map(function (row) { return row.name; }).join(", ") : emptyLabel));
    copy.appendChild(el("div", { className: "goals-muted" }, [tile.day, tile.date, tile.name].filter(Boolean).join(" · ")));
    copy.appendChild(el("span", { className: "goals-chip", "data-state": tile.state === "free" ? "free" : tile.state }, tile.state === "free" ? "Free pick" : stateLabel(tile.state)));
    if (tile.badge) copy.appendChild(el("span", { className: "goals-badge" }, tile.badge));
    if (tile.flexible) copy.appendChild(el("span", { className: "goals-badge" }, "flexible"));
    if (tile.skipped) copy.appendChild(el("span", { className: "goals-badge" }, "hold"));
    if (tile.movedFrom) copy.appendChild(el("span", { className: "goals-badge" }, "moved from " + tile.movedFrom));
    if (tile.offPlan) copy.appendChild(el("span", { className: "goals-badge" }, "Played off-plan"));
    if (tile.skipReason) copy.appendChild(el("p", { className: "goals-muted" }, tile.skipReason));
    if (tile.dateNote) copy.appendChild(el("p", { className: "goals-status" }, tile.dateNote));
    if (tile.conflictNote) copy.appendChild(el("p", { className: "goals-status" }, tile.conflictNote));
    btn.appendChild(copy);
    btn.addEventListener("click", function () { openSheet(appEl, tile, model); });
    return btn;
  }

  function paintAhead(panel, model, appEl) {
    panel.appendChild(el("h2", null, "Next 4 weeks"));
    var groups = core.companionGroups(model.payload);
    if (groups.length) {
      var withItems = [{ id: "", label: "All" }].concat(groups.map(function (group) {
        return { id: group.name, label: group.name };
      }));
      panel.appendChild(el("p", { className: "goals-kicker" }, "With"));
      panel.appendChild(paintChipRow("Filter by who you play with", withItems, state.aheadWith || "", function (id) {
        state.aheadWith = id;
        writeNightsPref();
        paintUnlocked(appEl);
      }));
    }
    var weeks = core.filterWeeksByCompanion(
      core.fourWeekPlan(model.live, model.plays, model.today, model.replanned.offPlanPlays, model.payload),
      model.payload,
      state.aheadWith
    );
    if (!weeks.length) {
      panel.appendChild(el("p", { className: "goals-muted" }, "No planned weeks from today."));
      return;
    }
    if (!state.weekOpen) {
      state.weekOpen = {};
      var firstBusy = weeks.findIndex(function (week) { return (week.tiles || []).length > 0; });
      weeks.forEach(function (week, idx) {
        var open = idx === 0 || idx === 1;
        if (firstBusy > 0) open = idx === firstBusy || idx === firstBusy + 1;
        state.weekOpen[week.start] = open;
      });
    }
    var wrap = el("div", { className: "goals-weeks" });
    weeks.forEach(function (week) {
      var block = el("details", { className: "goals-week-block" });
      block.open = !!state.weekOpen[week.start];
      block.addEventListener("toggle", function () {
        state.weekOpen[week.start] = block.open;
      });
      var label = (week.current ? "This week · " : "") + week.start + " to " + week.end;
      block.appendChild(el("summary", null, label));
      if (week.catchUpBuffer) block.appendChild(el("p", { className: "goals-muted" }, "Catch-up week"));
      if (week.note) block.appendChild(el("p", { className: "goals-muted" }, week.note));
      var list = el("div", { className: "goals-week-scroll" });
      if (!week.tiles.length) list.appendChild(el("p", { className: "goals-muted" }, state.aheadWith ? "No matching sessions this week." : "No sessions this week."));
      week.tiles.forEach(function (tile) {
        list.appendChild(tileButton(tile, model, appEl));
      });
      block.appendChild(list);
      wrap.appendChild(block);
    });
    panel.appendChild(wrap);
  }

  function paintNights(panel, model, appEl) {
    panel.appendChild(el("h2", null, "Nights"));
    var preview = cachedNightView(model, {});
    if (!preview.slots.length) {
      panel.appendChild(el("p", { className: "goals-muted" }, "No scheduled nights on this plan."));
      return;
    }
    panel.appendChild(paintChipRow("Scheduled nights", preview.slots.map(function (slot) {
      return { id: slot.id, label: slot.shortName };
    }), state.nightWith ? "" : state.nightSlot, function (id) {
      state.nightSlot = id;
      state.nightWith = "";
      writeNightsPref();
      paintUnlocked(appEl);
    }));
    if (preview.groups.length) {
      panel.appendChild(el("p", { className: "goals-kicker" }, "With"));
      panel.appendChild(paintChipRow("Who you play with", preview.groups.map(function (group) {
        return { id: group.name, label: group.name };
      }), state.nightWith, function (id) {
        state.nightWith = state.nightWith === id ? "" : id;
        if (state.nightWith) state.nightSlot = "";
        else if (!state.nightSlot) state.nightSlot = preview.defaultSlotId;
        writeNightsPref();
        paintUnlocked(appEl);
      }));
    }
    var view = cachedNightView(model, state.nightWith
      ? { companion: state.nightWith }
      : { slotId: state.nightSlot });
    var summary = view.summary;
    panel.appendChild(el("p", { className: "goals-status" },
      summary.nights + " night" + (summary.nights === 1 ? "" : "s") +
      " · " + summary.plannedPlays + " planned play" + (summary.plannedPlays === 1 ? "" : "s") +
      " · " + summary.playsDone + " done so far"));
    if (summary.games.length) {
      var counts = el("div", { className: "goals-game-counts" });
      var collapseCounts = narrowGoals() && summary.games.length > 3 && !state.nightCountsOpen;
      var shownGames = collapseCounts ? summary.games.slice(0, 3) : summary.games;
      shownGames.forEach(function (game) {
        counts.appendChild(el("span", { className: "goals-badge" }, game.name + " x" + game.count));
      });
      if (narrowGoals() && summary.games.length > 3) {
        var toggle = el("button", { type: "button" }, state.nightCountsOpen ? "Show less" : "Show all");
        toggle.addEventListener("click", function () {
          state.nightCountsOpen = !state.nightCountsOpen;
          paintUnlocked(appEl);
        });
        counts.appendChild(toggle);
      }
      panel.appendChild(counts);
    }
    if (!view.nights.length) {
      panel.appendChild(el("p", { className: "goals-muted" }, "No scheduled dates for this filter."));
      return;
    }
    var list = el("div", { className: "goals-nights" });
    view.nights.forEach(function (night) {
      var row = el("div", { className: "goals-night", "data-status": night.status });
      var head = el("div", { className: "goals-night-head" });
      var title = night.date + (state.nightWith ? " · " + night.shortName : "");
      head.appendChild(el("strong", null, title));
      head.appendChild(el("span", {
        className: "goals-chip",
        "data-state": nightChipState(night.status)
      }, nightStatusLabel(night.status)));
      row.appendChild(head);
      if (night.minutes) row.appendChild(el("p", { className: "goals-muted" }, night.minutes + " min"));
      if (!night.games.length) {
        row.appendChild(el("p", { className: "goals-muted" }, night.tile && night.tile.skipped ? "Hold" : "Free pick"));
      }
      night.games.forEach(function (game) {
        var btn = el("button", {
          type: "button",
          className: "goals-night-game",
          "aria-label": game.name + ", " + nightStatusLabel(game.status) + ", " + night.date
        });
        var catalog = core.catalogGameById(model.payload, game.bggId) || game;
        btn.appendChild(artNode(catalog));
        var copy = el("div", { className: "goals-tile-copy" });
        copy.appendChild(el("strong", null, game.name));
        var meta = [];
        if (game.minutes) meta.push(game.minutes + " min");
        meta.push(nightStatusLabel(game.status));
        copy.appendChild(el("div", { className: "goals-muted" }, meta.join(" · ")));
        if (game.tenByTen) copy.appendChild(el("span", { className: "goals-badge" }, "10x10"));
        btn.appendChild(copy);
        btn.addEventListener("click", function () {
          openSheet(appEl, night.tile, model);
        });
        row.appendChild(btn);
      });
      list.appendChild(row);
    });
    panel.appendChild(list);
  }

  function paintBoard(panel, model, appEl) {
    var board = core.tenByTenBoard(model.payload, model.plays, state.swaps, model.today, model.payload);
    panel.appendChild(el("h2", null, "10x10"));
    panel.appendChild(el("p", { className: "goals-muted" }, board.total + " of " + board.target + " plays"));
    var wrap = el("div", { className: "goals-board" });
    board.rows.forEach(function (row) {
      var line = el("div", { className: "goals-board-row" });
      var head = el("div", { className: "goals-board-head" });
      var name = el("div", { className: "goals-board-name" }, row.name);
      if (row.swappedFromName) name.appendChild(el("span", { className: "goals-muted" }, " (swapped in for " + row.swappedFromName + ")"));
      head.appendChild(name);
      head.appendChild(el("div", { className: "goals-status" }, row.shown + " of 10"));
      line.appendChild(head);
      var pips = el("div", {
        className: "goals-pips",
        role: "img",
        "aria-label": row.name + " " + row.shown + " of 10 plays"
      });
      row.pips.forEach(function (pip, idx) {
        var dot = el("span", { className: "goals-pip" + (pip.filled ? " is-on" : "") });
        if (!reducedMotion()) dot.style.animationDelay = (idx * 28) + "ms";
        pips.appendChild(dot);
      });
      line.appendChild(pips);
      var select = el("select", { className: "goals-swap", "aria-label": "Swap " + row.name });
      var keep = el("option", { value: "" }, row.swappedFrom ? "Restore original" : "Keep this game");
      select.appendChild(keep);
      board.reserves.forEach(function (reserve) {
        var id = String(reserve.bggId);
        if (board.usedReserves[reserve.bggId] && String(row.bggId) !== id) return;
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
      wrap.appendChild(line);
    });
    panel.appendChild(wrap);
    var details = el("details");
    details.appendChild(el("summary", null, "Reserves"));
    board.reserves.forEach(function (reserve) {
      var line = el("div", { className: "goals-board-head" });
      line.appendChild(el("div", { className: "goals-board-name" }, reserve.name));
      line.appendChild(el("div", { className: "goals-muted" }, "optional swap"));
      details.appendChild(line);
    });
    panel.appendChild(details);
  }

  function paintYear(panel, model, appEl) {
    panel.appendChild(el("h2", null, "2027 plays"));
    var heat = core.heatmapBuckets(model.plays, 2027);
    panel.appendChild(el("p", { className: "goals-muted" }, heat.total + " plays logged across the year"));
    var scroller = el("div", { className: "goals-heat-wrap" });
    var grid = el("div", {
      className: "goals-heat",
      role: "img",
      "aria-label": "Calendar heatmap of plays in 2027, " + heat.total + " plays"
    });
    var firstWeekday = heat.days.length ? new Date(heat.days[0].date + "T00:00:00Z").getUTCDay() : 0;
    for (var pad = 0; pad < firstWeekday; pad++) grid.appendChild(el("i", { "aria-hidden": "true" }));
    heat.days.forEach(function (day) {
      var cell = el("i", { "data-level": String(day.level), title: day.date + ": " + day.count });
      grid.appendChild(cell);
    });
    scroller.appendChild(grid);
    panel.appendChild(scroller);

    panel.appendChild(el("h2", null, "Months"));
    var strip = el("div", { className: "goals-months", role: "list" });
    var months = core.monthStrip(model.live, model.today);
    months.forEach(function (month) {
      var btn = el("button", {
        type: "button",
        className: "goals-month",
        role: "listitem",
        "aria-current": month.current ? "true" : "false",
        "aria-label": month.key + (month.catchUp.length ? ", catch-up week" : "") + (month.checkpoint ? ", checkpoint" : "")
      });
      btn.appendChild(el("strong", null, month.key.slice(5)));
      if (month.quarterly || month.catchUp.length) btn.appendChild(el("span", { className: "mark" }, "Catch-up"));
      if (month.checkpoint) btn.appendChild(el("span", { className: "mark" }, "Checkpoint"));
      btn.addEventListener("click", function () {
        state.monthFocus = month.key;
        paintUnlocked(appEl);
      });
      strip.appendChild(btn);
    });
    panel.appendChild(strip);
    var focus = state.monthFocus || model.today.slice(0, 7);
    var focusMonth = months.find(function (row) { return row.key === focus; }) || months[0];
    if (focusMonth) {
      var note = el("div", { className: "goals-card" });
      note.appendChild(el("p", { className: "goals-status" }, focusMonth.key));
      if (focusMonth.checkpoint) {
        note.appendChild(el("p", { className: "goals-muted" }, "Checkpoint " + focusMonth.checkpoint.asOf + ": " + focusMonth.checkpoint.plannedGamesPlayedAtLeastOnce + " games, " + focusMonth.checkpoint.plannedTenByTenPlays + " 10x10 plays"));
      } else {
        note.appendChild(el("p", { className: "goals-muted" }, "No monthly checkpoint on this strip."));
      }
      if (focusMonth.catchUp.length) {
        focusMonth.catchUp.forEach(function (week) {
          note.appendChild(el("p", null, "Catch-up week " + week.start + " to " + week.end));
        });
      }
      panel.appendChild(note);
    }
  }

  function paintShelf(panel, model, appEl) {
    panel.appendChild(el("h2", null, "Collection"));
    var search = el("input", {
      type: "search",
      value: state.filters.search || "",
      placeholder: "Search games",
      "aria-label": "Search collection"
    });
    search.addEventListener("input", function () {
      state.filters.search = search.value;
      paintUnlocked(appEl);
      var again = appEl.querySelector("input[type=search]");
      if (again) {
        again.focus();
        again.setSelectionRange(again.value.length, again.value.length);
      }
    });
    panel.appendChild(search);
    var filters = el("div", { className: "goals-filters" });
    [
      ["unplayed", "Unplayed"],
      ["heavyLong", "Heavy / long"],
      ["preordered", "Preordered"],
      ["tenByTen", "10x10"]
    ].forEach(function (pair) {
      var btn = el("button", {
        type: "button",
        "aria-pressed": state.filters[pair[0]] ? "true" : "false"
      }, pair[1]);
      btn.addEventListener("click", function () {
        state.filters[pair[0]] = !state.filters[pair[0]];
        paintUnlocked(appEl);
      });
      filters.appendChild(btn);
    });
    panel.appendChild(filters);
    var tiles = core.collectionTiles(model.payload, model.plays, state.swaps, state.filters, model.today, model.payload);
    panel.appendChild(el("p", { className: "goals-muted" }, tiles.length + " games"));
    var grid = el("div", { className: "goals-grid" });
    tiles.forEach(function (game) {
      var btn = el("button", {
        type: "button",
        className: "goals-game",
        "data-played": game.played ? "true" : "false",
        "aria-label": game.name + (game.played ? ", played" : ", unplayed")
      });
      btn.appendChild(artNode(game));
      btn.appendChild(el("strong", null, game.name));
      btn.appendChild(el("span", { className: "goals-chip", "data-state": game.played ? "done" : "planned" }, game.played ? "Played" : "Unplayed"));
      if (game.badge) btn.appendChild(el("span", { className: "goals-badge" }, game.badge));
      if (game.preordered) btn.appendChild(el("span", { className: "goals-badge" }, game.arrival || "preordered"));
      if (game.tenByTen) btn.appendChild(el("span", { className: "goals-badge" }, "10x10"));
      btn.addEventListener("click", function () {
        openSheet(appEl, {
          name: game.name,
          day: "",
          date: "",
          length: game.badge,
          players: "",
          state: game.played ? "done" : "planned",
          games: [{ bggId: game.bggId, name: game.name }],
          offPlan: false
        }, model);
      });
      grid.appendChild(btn);
    });
    panel.appendChild(grid);
  }

  function paintUnlocked(appEl) {
    var model = liveModel();
    restoreNightsPref(model);
    appEl.replaceChildren();
    var page = el("div", { className: "goals-page" });
    page.appendChild(el("h1", null, "2027 Goals"));
    paintHero(page, model);
    paintPace(page, model, appEl);
    paintTabs(page, appEl);
    var panel = el("div", { className: "goals-card", id: "goals-panel", role: "tabpanel" });
    if (state.tab === "board") paintBoard(panel, model, appEl);
    else if (state.tab === "ahead") paintAhead(panel, model, appEl);
    else if (state.tab === "nights") paintNights(panel, model, appEl);
    else if (state.tab === "year") paintYear(panel, model, appEl);
    else if (state.tab === "shelf") paintShelf(panel, model, appEl);
    else paintWeek(panel, model, appEl);
    page.appendChild(panel);

    var forget = el("div", { className: "goals-actions" });
    var forgetBtn = el("button", { type: "button" }, "Forget this device");
    forgetBtn.addEventListener("click", function () {
      forgetDevice(appEl);
    });
    forget.appendChild(forgetBtn);
    page.appendChild(forget);
    appEl.appendChild(page);
    revealSelectedChips(page);
    var oldSheet = document.querySelector(".goals-sheet-back");
    if (oldSheet) oldSheet.remove();
    paintSheet(appEl, model);
    if (state.undo) {
      var bar = el("div", { className: "goals-undo", role: "status" });
      bar.appendChild(el("span", null, "Logged on this device"));
      var undo = el("button", { type: "button" }, "Undo");
      undo.addEventListener("click", function () { undoLocalPlay(appEl); });
      bar.appendChild(undo);
      appEl.appendChild(bar);
    }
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

  function saveLocalPlays() {
    if (!state.key) return Promise.resolve();
    return cryptoMod.encryptWithKey(state.key, state.localPlays || []).then(function (blob) {
      return idbSet(LOCAL_ID, blob);
    });
  }

  function loadLocalPlays() {
    if (!state.key) return Promise.resolve([]);
    return idbGet(LOCAL_ID).then(function (blob) {
      if (!blob) return [];
      return cryptoMod.decryptWithKey(blob, state.key).catch(function () { return []; });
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
      bumpPlaysVersion();
      state.unlocked = true;
      state.paired = true;
      return Promise.all([loadSwaps(), loadLocalPlays()]);
    }).then(function (pair) {
      state.swaps = pair[0] && typeof pair[0] === "object" && !Array.isArray(pair[0]) ? pair[0] : {};
      state.localPlays = Array.isArray(pair[1]) ? pair[1] : [];
      bumpPlaysVersion();
      if (!isGoals()) return;
      document.title = "2027 Goals · Board Game Quick";
      try { paintUnlocked(appEl); } catch (err) { paintUnpaired(appEl, ""); }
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
    state.localPlays = [];
    state.undo = null;
    state.sheet = null;
    state.sheetOpen = false;
    state.loggedGame = null;
    state.weekOpen = null;
    state.nightSlot = "";
    state.nightWith = "";
    state.aheadWith = "";
    state.nightsReady = false;
    state.unlocked = false;
    state.paired = false;
    try { localStorage.removeItem("bgq-goals-nights"); } catch (err) {}
    clearPaceCache();
    clearReplanCache();
    Promise.all([idbDel(KEY_ID), idbDel(SWAP_ID), idbDel(LOCAL_ID)]).catch(function () {}).then(function () {
      document.title = "Board Game Quick";
      paintUnpaired(appEl, "");
    });
  }

  function leaveGoals() {
    state.sheet = null;
    state.sheetOpen = false;
    state.undo = null;
    state.loggedGame = null;
    state.nightsReady = false;
    clearPaceCache();
    clearReplanCache();
    clearSheet();
  }

  if (!window.BGQGoalsHashBound) {
    window.BGQGoalsHashBound = true;
    window.addEventListener("hashchange", function () {
      if (!isGoals()) leaveGoals();
    });
  }

  function render(opts) {
    var appEl = opts && opts.appEl ? opts.appEl : document.getElementById("app");
    if (!appEl) return;
    if (!isGoals()) {
      leaveGoals();
      return;
    }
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
        return Promise.all([idbDel(KEY_ID), idbDel(SWAP_ID), idbDel(LOCAL_ID)]).then(function () {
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
    unpairedMessage: UNPAIRED,
    replanBuildCount: replanBuildCount,
    setReplanSchedule: function (fn) {
      replanImpl = typeof fn === "function" ? fn : null;
      clearReplanCache();
    }
  };
})();
