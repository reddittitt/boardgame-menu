/* Preordered base games. Read-only snapshot in data/preordered.json.
   Classic script, loaded by index.html and game-day.html.
   If the file cannot be loaded, has() is false for every id (fail open)
   and failed() is true so pickers can say so. */
(function (root) {
  "use strict";

  var data = { asOf: "", source: "", ids: [] };
  var idSet = {};
  var failed = false;

  function playOwners(game) {
    var owners = game && Array.isArray(game.owners) ? game.owners.slice() : [];
    if (game && game.preordered) {
      var next = [];
      var i;
      for (i = 0; i < owners.length; i++) {
        if (owners[i] !== "Cody") next.push(owners[i]);
      }
      return next;
    }
    return owners;
  }

  function remember(parsed) {
    var ids = parsed && Array.isArray(parsed.ids) ? parsed.ids : null;
    var asOf = parsed && typeof parsed.asOf === "string" ? parsed.asOf : "";
    if (!ids || !/^\d{4}-\d{2}-\d{2}$/.test(asOf)) {
      failed = true;
      return;
    }
    var next = {};
    var clean = [];
    var i;
    for (i = 0; i < ids.length; i++) {
      var id = ids[i];
      if (typeof id !== "number" || !isFinite(id) || Math.floor(id) !== id || id <= 0 || next[id]) {
        failed = true;
        return;
      }
      next[id] = true;
      clean.push(id);
    }
    data = {
      asOf: asOf,
      source: parsed && typeof parsed.source === "string" ? parsed.source : "",
      ids: clean
    };
    idSet = next;
    failed = false;
  }

  function has(bggId) {
    if (failed) return false;
    var key = String(bggId == null ? "" : bggId).trim();
    if (!key) return false;
    var num = Number(key);
    if (!isFinite(num)) return false;
    return !!idSet[num];
  }

  function asOf() {
    return failed ? "" : String(data.asOf || "");
  }

  function ids() {
    return failed ? [] : data.ids.slice();
  }

  function dataUrl() {
    var path = (root.location && root.location.pathname) || "/";
    var base = String(path)
      .replace(/\/index\.html$/i, "")
      .replace(/\/game\/[^/]+\/index\.html$/i, "")
      .replace(/\/game\/[^/]+\/?$/i, "")
      .replace(/\/[^/]*\.html$/i, "")
      .replace(/\/$/, "");
    return (base || "") + "/data/preordered.json";
  }

  var ready;
  if (!root.document || typeof root.fetch !== "function") {
    ready = Promise.resolve();
  } else {
    ready = root.fetch(dataUrl(), { credentials: "same-origin", cache: "no-store" }).then(function (res) {
      if (!res || !res.ok) throw new Error("preordered");
      return res.json();
    }).then(function (parsed) {
      remember(parsed);
    }).catch(function () {
      failed = true;
      data = { asOf: "", source: "", ids: [] };
      idSet = {};
    });
  }

  var api = {
    ready: ready,
    has: has,
    asOf: asOf,
    ids: ids,
    playOwners: playOwners,
    failed: function () { return failed; }
  };
  root.BGQPreordered = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
