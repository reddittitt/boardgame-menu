/* Gift lists for approved friends. Claims are a separate read, and only for someone else's list. */
(function () {
  "use strict";

  var CACHE_MS = 5 * 60 * 1000;
  var WRITE_MS = 600;
  var SEARCH_CAP = 30;
  var core = null;
  var games = [];
  var gamesReady = false;
  var byId = {};
  var coverFor = function () { return ""; };
  var hrefFor = function (slug) { return "/game/" + slug + "/"; };
  var cache = null;
  var inflight = null;
  var confirmed = null;
  var optimistic = null;
  var claims = {};
  var claimsFor = "";
  var claimsReady = true;
  var timer = null;
  var writing = false;
  var dirty = false;
  var claimBusy = false;
  var searchQuery = "";
  var customName = "";
  var noteDrafts = {};
  var catalogOffer = null;
  var statusText = "";
  var errorMessage = "";
  var seenUid = "";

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

  function isGifts() {
    var raw = (window.location.hash || "").replace(/^#\/?/, "").split("?")[0];
    return (raw.split("/")[0] || "").toLowerCase() === "gifts";
  }

  function uidFromHash() {
    var raw = (window.location.hash || "").replace(/^#\/?/, "").split("?")[0];
    var parts = raw.split("/");
    if ((parts[0] || "").toLowerCase() !== "gifts") return "";
    var id = parts[1] || "";
    try { id = decodeURIComponent(id); }
    catch (err) { return ""; }
    if (!id || !/^[A-Za-z0-9_-]{1,128}$/.test(id)) return "";
    return id;
  }

  function myUid() {
    return window.BGQAuth && window.BGQAuth.user ? window.BGQAuth.user.uid : "";
  }

  function myName() {
    return window.BGQAuth && window.BGQAuth.user ? (window.BGQAuth.user.shelfName || "") : "";
  }

  function approved() {
    return window.BGQAuth && window.BGQAuth.status === "approved";
  }

  function ensureStyles() {
    if (document.getElementById("gifts-styles")) return;
    var style = document.createElement("style");
    style.id = "gifts-styles";
    style.textContent = [
      ".gifts-page{min-width:0;max-width:100%;overflow-wrap:anywhere}",
      ".gifts-page h1{margin:0 0 8px;font-size:1.6rem;color:var(--fg,#111)}",
      ".gifts-page h2,.gifts-page h3{margin:16px 0 8px;color:var(--fg,#111)}",
      ".gifts-top,.gifts-row,.gifts-custom-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;min-width:0;max-width:100%}",
      ".gifts-top{justify-content:space-between;margin-bottom:8px}",
      ".gifts-page button,.gifts-page input,.gifts-person{box-sizing:border-box;min-height:44px;font:inherit;color:var(--fg,#111)}",
      ".gifts-page button{padding:8px 12px;border-radius:12px;border:1px solid var(--border,#dcdce6);background:var(--card,#fff);cursor:pointer}",
      ".gifts-page input{width:100%;max-width:100%;padding:8px 12px;border-radius:10px;border:1px solid var(--border,#dcdce6);background:var(--card,#fff);font-size:16px}",
      ".gifts-page button:focus-visible,.gifts-page input:focus-visible,.gifts-page a:focus-visible{outline:3px solid var(--brand,#0b63ff);outline-offset:2px}",
      ".gifts-primary{background:var(--fg,#111);color:var(--bg,#fff);border-color:var(--fg,#111)}",
      ".gifts-status{margin:0 0 12px;font-weight:650;color:var(--fg,#111)}",
      ".gifts-status:empty{display:none}",
      ".gifts-copy,.gifts-empty,.gifts-note{margin:0 0 12px;color:var(--fg,#111);line-height:1.4}",
      ".gifts-note{color:var(--muted,#3a3a3a)}",
      ".gifts-people,.gifts-results,.gifts-items{display:flex;flex-direction:column;gap:8px;margin:0;padding:0;list-style:none;min-width:0}",
      ".gifts-person{display:flex;width:100%;text-align:left;justify-content:space-between;align-items:center;gap:8px;padding:8px 12px;border-radius:12px;border:1px solid var(--border,#dcdce6);background:var(--card,#fff);text-decoration:none}",
      ".gifts-person-name{font-weight:750}",
      ".gifts-person-count{color:var(--muted,#3a3a3a)}",
      ".gifts-row .card{flex:1 1 auto;min-width:0}",
      ".gifts-custom{margin:0;color:var(--fg,#111);font-weight:650}",
      ".gifts-claim-label{font-weight:750}",
      ".gifts-field{display:flex;flex-direction:column;gap:4px;margin:12px 0;font-weight:650}",
      ".gifts-back{display:inline-flex;align-items:center}",
      "@media (max-width:400px){.gifts-row{flex-direction:column;align-items:stretch}.gifts-row button{width:100%}}",
      "@media (prefers-reduced-motion:reduce){.gifts-page,.gifts-page *{transition:none !important;animation:none !important}}"
    ].join("");
    document.head.appendChild(style);
  }

  function rebuildIndex() {
    byId = {};
    games.forEach(function (game) {
      if (!game) return;
      var id = Number(game.bggId);
      if (!Number.isFinite(id) || Math.floor(id) !== id) return;
      byId[id] = game;
    });
    if (core) coreKnown();
  }

  function coreKnown() {
    return byId;
  }

  function ensureCore() {
    if (core) return Promise.resolve(core);
    return import(new URL("gifts-core.mjs", document.baseURI).href).then(function (mod) {
      core = mod;
      return core;
    });
  }

  function syncNav(isApproved) {
    if (window.BGQ_HIDE_ACCOUNT_NAV) isApproved = false;
    var bar = document.querySelector(".all-games-bar");
    if (!bar) return;
    var link = bar.querySelector("a.gifts-entry");
    if (!isApproved) {
      if (link) link.remove();
      return;
    }
    if (!link) {
      link = document.createElement("a");
      link.className = "gifts-entry";
      link.href = "#/gifts";
      link.textContent = "Gift lists";
      var shelves = bar.querySelector("a.shelves-entry");
      var stats = bar.querySelector("a.stats-entry");
      if (shelves && stats) bar.insertBefore(link, stats);
      else if (shelves && shelves.nextSibling) bar.insertBefore(link, shelves.nextSibling);
      else if (shelves) bar.appendChild(link);
      else {
        var night = bar.querySelector("a.night-entry:not(.pick-entry)");
        if (night) bar.insertBefore(link, night);
        else bar.appendChild(link);
      }
    }
    if (isGifts()) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }

  function dropCache() {
    cache = null;
    inflight = null;
    confirmed = null;
    optimistic = null;
    claims = {};
    claimsFor = "";
    claimsReady = true;
    dirty = false;
    writing = false;
    claimBusy = false;
    catalogOffer = null;
    statusText = "";
    errorMessage = "";
    noteDrafts = {};
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  }

  function copyItem(item) {
    return {
      id: item.id,
      kind: item.kind,
      bggId: item.bggId || 0,
      slug: item.slug || "",
      name: item.name || "",
      note: item.note || ""
    };
  }

  function copyItems(items) {
    return (items || []).map(copyItem);
  }

  function rowsFromListSnap(snap) {
    var rows = [];
    var docs = snap && Array.isArray(snap.docs) ? snap.docs : [];
    docs.forEach(function (docSnap) {
      var data = docSnap && typeof docSnap.data === "function" ? docSnap.data() : null;
      var norm = core.normalizeGiftList(data, coreKnown());
      if (!norm.firstName) return;
      rows.push({
        id: String(docSnap.id || ""),
        firstName: norm.firstName,
        items: norm.items
      });
    });
    return rows;
  }

  function rowsFromShelfSnap(snap) {
    var rows = [];
    var docs = snap && Array.isArray(snap.docs) ? snap.docs : [];
    docs.forEach(function (docSnap) {
      var data = docSnap && typeof docSnap.data === "function" ? docSnap.data() : null;
      var name = core.cleanListName(data && data.firstName);
      var id = String(docSnap && docSnap.id || "");
      if (!id || !name) return;
      rows.push({ id: id, firstName: name });
    });
    return rows;
  }

  function sortFriends(rows) {
    rows.sort(function (a, b) {
      return a.firstName.localeCompare(b.firstName, undefined, { sensitivity: "base" }) || a.id.localeCompare(b.id);
    });
    return rows;
  }

  function applyLists(listSnap, shelfSnap) {
    var lists = rowsFromListSnap(listSnap);
    var names = {};
    rowsFromShelfSnap(shelfSnap).forEach(function (row) { names[row.id] = row.firstName; });
    lists.forEach(function (row) { names[row.id] = row.firstName; });
    var uid = myUid();
    var mineRow = null;
    lists.forEach(function (row) { if (row.id === uid) mineRow = row; });
    if (!dirty && !writing) {
      confirmed = mineRow
        ? { items: copyItems(mineRow.items), exists: true }
        : { items: [], exists: false };
      optimistic = { items: copyItems(confirmed.items) };
    }
    var friends = [];
    Object.keys(names).forEach(function (id) {
      if (!id || id === uid || !names[id]) return;
      var list = null;
      lists.forEach(function (row) { if (row.id === id) list = row; });
      friends.push({
        id: id,
        firstName: names[id],
        hasList: !!list,
        items: list ? copyItems(list.items) : []
      });
    });
    cache = { at: Date.now(), lists: lists, friends: sortFriends(friends) };
    errorMessage = "";
  }

  function findFriend(id) {
    var found = null;
    if (!cache || !cache.friends) return null;
    cache.friends.forEach(function (row) { if (row.id === id) found = row; });
    return found;
  }

  /* The owner returns before this read. A friend reads only someone else's claims. */
  function claimsQuery(handle, listUid) {
    var uid = myUid();
    if (!listUid || listUid === uid) return Promise.resolve(null);
    var ref = handle.fs.collection(handle.db, "giftClaims", listUid, "items");
    return handle.fs.getDocs(handle.fs.query(ref, handle.fs.limit(200)));
  }

  function claimRef(handle, listUid, itemId) {
    var uid = myUid();
    if (!listUid || listUid === uid || !itemId) return null;
    return handle.fs.doc(handle.db, "giftClaims", listUid, "items", itemId);
  }

  function claimsFromSnap(snap) {
    var out = {};
    var docs = snap && Array.isArray(snap.docs) ? snap.docs : [];
    docs.forEach(function (docSnap) {
      var data = docSnap && typeof docSnap.data === "function" ? docSnap.data() : null;
      var id = String(docSnap && docSnap.id || "");
      var who = data && typeof data.claimerUid === "string" ? data.claimerUid : "";
      if (id && who) out[id] = who;
    });
    return out;
  }

  function ensureClaims() {
    var open = uidFromHash();
    var uid = myUid();
    if (!open || open === uid) {
      claims = {};
      claimsFor = "";
      claimsReady = true;
      return Promise.resolve();
    }
    if (claimsReady && claimsFor === open) return Promise.resolve();
    var row = findFriend(open);
    if (!row || !row.hasList || !row.items.length) {
      claims = {};
      claimsFor = open;
      claimsReady = true;
      return Promise.resolve();
    }
    claimsReady = false;
    return window.BGQAuth.firestore().then(function (handle) {
      return claimsQuery(handle, open);
    }).then(function (snap) {
      if (uidFromHash() !== open || !approved()) return;
      claims = claimsFromSnap(snap);
      claimsFor = open;
      claimsReady = true;
    }).catch(function (err) {
      if (uidFromHash() !== open || !approved()) return;
      claims = {};
      claimsFor = open;
      claimsReady = true;
      statusText = core.giftErrorMessage(err && err.code);
    });
  }

  function loadAndPaint(force) {
    if (!force && cache && Date.now() - cache.at < CACHE_MS) {
      return ensureClaims().then(function () {
        if (isGifts() && approved()) paint();
      });
    }
    if (!force && inflight) return inflight;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      var offline = new Error("unavailable");
      offline.code = "unavailable";
      if (!cache) errorMessage = core.giftErrorMessage(offline.code);
      else statusText = core.giftErrorMessage(offline.code);
      paint();
      return Promise.reject(offline);
    }
    var request = window.BGQAuth.firestore().then(function (handle) {
      return handle.fs.getDocs(handle.fs.query(handle.fs.collection(handle.db, "giftLists"), handle.fs.limit(50))).then(function (listSnap) {
        return handle.fs.getDocs(handle.fs.query(handle.fs.collection(handle.db, "shelves"), handle.fs.limit(50))).then(function (shelfSnap) {
          return { listSnap: listSnap, shelfSnap: shelfSnap };
        });
      });
    }).then(function (loaded) {
      if (inflight === request) inflight = null;
      if (!isGifts() || !approved()) return;
      applyLists(loaded.listSnap, loaded.shelfSnap);
      claimsReady = false;
      claimsFor = "";
      return ensureClaims();
    }).then(function () {
      if (!isGifts() || !approved()) return;
      paint();
    }).catch(function (err) {
      if (inflight === request) inflight = null;
      if (!isGifts() || !approved()) return;
      var message = core.giftErrorMessage(err && err.code);
      if (!cache) errorMessage = message;
      else statusText = message;
      paint();
    });
    if (!force) inflight = request;
    return request;
  }

  function payloadFor(handle, target) {
    var name = myName();
    var data = {
      firstName: name,
      items: core.itemsToMap(target.items),
      updatedAt: handle.fs.serverTimestamp()
    };
    if (!confirmed || !confirmed.exists) {
      data.createdAt = handle.fs.serverTimestamp();
      return { mode: "set", data: data };
    }
    return { mode: "update", data: data };
  }

  function doWrite(target) {
    var uid = myUid();
    var name = myName();
    return window.BGQAuth.firestore().then(function (handle) {
      var ref = handle.fs.doc(handle.db, "giftLists", uid);
      var payload = payloadFor(handle, target);
      var write = payload.mode === "set" ? handle.fs.setDoc(ref, payload.data) : handle.fs.updateDoc(ref, payload.data);
      return write.then(function () {
        return handle.fs.getDoc(ref);
      }).then(function (snap) {
        var data = snap && typeof snap.exists === "function" && snap.exists() ? snap.data() : null;
        var got = core.normalizeGiftList(data || {}, coreKnown());
        if (!core.sameGiftItems(got.items, target.items)) {
          var mismatch = new Error("mismatch");
          mismatch.code = "unavailable";
          throw mismatch;
        }
        confirmed = { items: copyItems(got.items), exists: true };
        if (!dirty) optimistic = { items: copyItems(confirmed.items) };
        if (cache) {
          var lists = (cache.lists || []).filter(function (row) { return row.id !== uid; });
          if (name || got.firstName) {
            lists.push({ id: uid, firstName: name || got.firstName, items: copyItems(confirmed.items) });
          }
          cache.lists = lists;
          cache.at = cache.at || Date.now();
        }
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
    optimistic = { items: copyItems(confirmed ? confirmed.items : []) };
    statusText = core.giftErrorMessage(err && err.code);
    paint();
  }

  function flush() {
    timer = null;
    if (writing) return;
    if (!dirty || !optimistic || !approved()) return;
    if (!myName()) {
      dirty = false;
      statusText = "Add your first name in your account before saving a list.";
      paint();
      return;
    }
    var target = { items: copyItems(optimistic.items) };
    if (core.sameGiftItems(confirmed ? confirmed.items : [], target.items)) {
      dirty = false;
      return;
    }
    dirty = false;
    writing = true;
    doWrite(target).then(function () {
      writing = false;
      if (!isGifts() || !approved()) return;
      if (dirty) {
        schedule();
        return;
      }
      statusText = "Saved.";
      paint();
    }).catch(function (err) {
      if (!isGifts() || !approved()) {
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

  function findOptimistic(id) {
    var found = null;
    if (!optimistic) return null;
    optimistic.items.forEach(function (item) { if (item.id === id) found = item; });
    return found;
  }

  function onNote(id, raw) {
    var item = findOptimistic(id);
    if (!item || !core) return;
    noteDrafts[id] = raw;
    var cleaned = core.cleanNote(raw);
    if (cleaned == null) {
      statusText = "Keep the note short, and leave out email addresses.";
      var live = document.querySelector(".gifts-status");
      if (live) live.textContent = statusText;
      return;
    }
    delete noteDrafts[id];
    item.note = cleaned;
    schedule();
  }

  function removeItem(id) {
    if (!optimistic) return;
    optimistic.items = optimistic.items.filter(function (item) { return item.id !== id; });
    delete noteDrafts[id];
    schedule();
    paint();
  }

  function addCatalog(game) {
    if (!optimistic || !core || !game) return;
    var idNum = Number(game.bggId);
    if (!Number.isFinite(idNum) || Math.floor(idNum) !== idNum) return;
    var id = core.catalogItemId(idNum);
    if (optimistic.items.some(function (item) { return item.id === id || (item.kind === "catalog" && item.bggId === idNum); })) {
      statusText = "That's already on your list.";
      catalogOffer = null;
      paint();
      return;
    }
    if (optimistic.items.length >= core.ITEM_CAP) {
      statusText = "A list can hold 200 wishes.";
      paint();
      return;
    }
    optimistic.items = optimistic.items.concat([copyItem({
      id: id,
      kind: "catalog",
      bggId: idNum,
      slug: game.slug,
      name: game.name || "",
      note: ""
    })]);
    searchQuery = "";
    catalogOffer = null;
    schedule();
    paint();
  }

  function addCustom(raw) {
    if (!optimistic || !core) return;
    var cleaned = core.cleanCustomName(raw);
    if (!cleaned) {
      statusText = "Enter a name without an email address.";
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
    if (optimistic.items.some(function (item) { return item.kind === "custom" && item.name.toLowerCase() === key; })) {
      statusText = "That's already on your list.";
      catalogOffer = null;
      paint();
      return;
    }
    if (optimistic.items.length >= core.ITEM_CAP) {
      statusText = "A list can hold 200 wishes.";
      catalogOffer = null;
      paint();
      return;
    }
    var used = {};
    optimistic.items.forEach(function (item) { used[item.id] = true; });
    optimistic.items = optimistic.items.concat([copyItem({
      id: core.newCustomId(used),
      kind: "custom",
      name: cleaned,
      note: ""
    })]);
    customName = "";
    catalogOffer = null;
    schedule();
    paint();
  }

  function claimItem(itemId) {
    var open = uidFromHash();
    if (claimBusy || !open || open === myUid() || !itemId) return;
    claimBusy = true;
    statusText = "";
    window.BGQAuth.firestore().then(function (handle) {
      var ref = claimRef(handle, open, itemId);
      if (!ref) return null;
      return handle.fs.setDoc(ref, {
        claimerUid: myUid(),
        createdAt: handle.fs.serverTimestamp(),
        updatedAt: handle.fs.serverTimestamp()
      });
    }).then(function (wrote) {
      claimBusy = false;
      if (!isGifts() || !approved()) return;
      if (wrote === null) return;
      claims[itemId] = myUid();
      claimsFor = open;
      claimsReady = true;
      statusText = "You claimed this.";
      paint();
    }).catch(function (err) {
      claimBusy = false;
      if (!isGifts() || !approved()) return;
      var code = err && err.code;
      if (code === "already-exists" || code === "firestore/already-exists") {
        claimsReady = false;
        claimsFor = "";
        ensureClaims().then(function () {
          var who = claims[itemId] || "";
          statusText = who === myUid() ? "You claimed this." : "Someone else claimed that.";
          paint();
        });
        return;
      }
      if (code === "permission-denied" || code === "firestore/permission-denied") {
        var deniedList = open;
        window.BGQAuth.firestore().then(function (handle) {
          var ref = claimRef(handle, deniedList, itemId);
          if (!ref) return null;
          return handle.fs.getDoc(ref);
        }).then(function (snap) {
          if (!isGifts() || !approved() || uidFromHash() !== deniedList) return;
          var exists = snap && typeof snap.exists === "function" && snap.exists();
          if (exists) {
            var data = typeof snap.data === "function" ? snap.data() : null;
            var who = data && typeof data.claimerUid === "string" ? data.claimerUid : "";
            if (who) claims[itemId] = who;
            claimsFor = deniedList;
            claimsReady = true;
            statusText = "Someone else already claimed that";
            paint();
            return;
          }
          statusText = core.giftErrorMessage(code);
          paint();
        }).catch(function () {
          if (!isGifts() || !approved()) return;
          statusText = core.giftErrorMessage(code);
          paint();
        });
        return;
      }
      statusText = core.giftErrorMessage(code);
      paint();
    });
  }

  function unclaimItem(itemId) {
    var open = uidFromHash();
    if (claimBusy || !open || open === myUid() || !itemId) return;
    claimBusy = true;
    window.BGQAuth.firestore().then(function (handle) {
      var ref = claimRef(handle, open, itemId);
      if (!ref) return null;
      return handle.fs.deleteDoc(ref);
    }).then(function (wrote) {
      claimBusy = false;
      if (!isGifts() || !approved() || wrote === null) return;
      delete claims[itemId];
      statusText = "Claim removed.";
      paint();
    }).catch(function (err) {
      claimBusy = false;
      if (!isGifts() || !approved()) return;
      statusText = core.giftErrorMessage(err && err.code);
      paint();
    });
  }

  function gameCard(game) {
    var link = el("a", { className: "card", href: hrefFor(game.slug) });
    var thumb = el("div", { className: "thumb" });
    var img = document.createElement("img");
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";
    var src = coverFor(game.slug);
    if (src) img.src = src;
    img.addEventListener("error", function () { thumb.style.display = "none"; });
    thumb.appendChild(img);
    var meta = el("div", { className: "metaWrap" });
    meta.appendChild(el("h2", null, game.name || game.slug));
    link.appendChild(thumb);
    link.appendChild(meta);
    return link;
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
    var section = el("section", { className: "gifts-page", id: "gifts-gate" });
    section.appendChild(el("h1", null, "Gift lists"));
    if (mode === "pending") {
      section.appendChild(el("p", { className: "gifts-copy" }, "Waiting for Cody to approve you."));
      return section;
    }
    if (mode === "verify") {
      section.appendChild(el("p", { className: "gifts-copy" }, "Verify your email before using gift lists."));
      return section;
    }
    section.appendChild(el("p", { className: "gifts-copy" }, "Gift lists are for friends Cody has approved."));
    var signIn = el("button", { type: "button", className: "gifts-primary" }, "Sign in");
    signIn.addEventListener("click", function () {
      var opener = document.getElementById("account-open");
      if (opener) opener.click();
    });
    section.appendChild(signIn);
    return section;
  }

  function errorPanel(message) {
    var section = el("section", { className: "gifts-page" });
    section.appendChild(el("h1", null, "Gift lists"));
    section.appendChild(el("p", { className: "gifts-status", "aria-live": "polite" }, message));
    var refresh = el("button", { type: "button" }, "Refresh");
    refresh.addEventListener("click", function () {
      errorMessage = "";
      loadAndPaint(true);
    });
    section.appendChild(refresh);
    return section;
  }

  function countLabel(row) {
    if (!row.hasList) return "No list yet";
    var count = row.items.length;
    if (!count) return "No wishes yet";
    return count === 1 ? "1 wish" : count + " wishes";
  }

  function paintFriends(panel) {
    panel.appendChild(el("h2", null, "Friends' lists"));
    var rows = cache && cache.friends ? cache.friends : [];
    if (!rows.length) {
      panel.appendChild(el("p", { className: "gifts-empty" }, "No friends have a list yet."));
      return;
    }
    var list = el("div", { className: "gifts-people" });
    rows.forEach(function (row) {
      var link = el("a", { className: "gifts-person", href: "#/gifts/" + encodeURIComponent(row.id) });
      link.appendChild(el("span", { className: "gifts-person-name" }, row.firstName));
      link.appendChild(el("span", { className: "gifts-person-count" }, countLabel(row)));
      list.appendChild(link);
    });
    panel.appendChild(list);
  }

  function paintOwnerItems(panel) {
    var items = optimistic ? optimistic.items : [];
    if (!items.length) {
      panel.appendChild(el("p", { className: "gifts-empty" }, "You haven't added anything yet."));
    } else {
      var list = el("div", { className: "gifts-items" });
      items.forEach(function (item) {
        var row = el("div", { className: "gifts-row" });
        if (item.kind === "catalog") {
          var game = byId[item.bggId] || { slug: item.slug, name: item.name, bggId: item.bggId };
          row.appendChild(gameCard(game));
        } else {
          row.appendChild(el("p", { className: "gifts-custom" }, item.name));
        }
        var note = el("input", {
          id: "gifts-note-" + item.id,
          type: "text",
          maxlength: String(core.NOTE_MAX),
          "aria-label": "Note for " + (item.name || "this wish")
        });
        note.value = noteDrafts[item.id] != null ? noteDrafts[item.id] : (item.note || "");
        note.addEventListener("input", function () { onNote(item.id, note.value); });
        row.appendChild(note);
        var remove = el("button", { type: "button", "aria-label": "Remove " + (item.name || "wish") }, "Remove");
        remove.addEventListener("click", function () { removeItem(item.id); });
        row.appendChild(remove);
        list.appendChild(row);
      });
      panel.appendChild(list);
    }
  }

  function paintEditor(panel) {
    var title = myName() ? myName() + "'s list" : "Your list";
    panel.appendChild(el("h2", null, title));
    var search = el("input", { id: "gifts-search", type: "search", "aria-label": "Search the catalog" });
    search.value = searchQuery;
    search.addEventListener("input", function () {
      searchQuery = search.value;
      paint();
    });
    panel.appendChild(search);
    var hits = searchQuery ? core.searchCatalog(games, searchQuery).slice(0, SEARCH_CAP) : [];
    if (hits.length) {
      var results = el("div", { className: "gifts-results" });
      hits.forEach(function (game) {
        var row = el("div", { className: "gifts-row gifts-result" });
        row.appendChild(gameCard(game));
        var button = el("button", { type: "button" }, "Add");
        button.addEventListener("click", function () { addCatalog(game); });
        row.appendChild(button);
        results.appendChild(row);
      });
      panel.appendChild(results);
    }
    paintOwnerItems(panel);
    var field = el("label", { className: "gifts-field", for: "gifts-custom-name" }, "Add a wish that isn't on BGQuick");
    var input = el("input", { id: "gifts-custom-name", type: "text", maxlength: String(core.CUSTOM_MAX), autocomplete: "off" });
    input.value = customName;
    input.addEventListener("input", function () { customName = input.value; });
    field.appendChild(input);
    panel.appendChild(field);
    var add = el("button", { type: "button" }, "Add custom wish");
    add.addEventListener("click", function () { addCustom(customName); });
    panel.appendChild(add);
    if (catalogOffer) {
      var offer = el("button", { type: "button", className: "gifts-primary" }, "Add " + catalogOffer.name);
      var offered = catalogOffer;
      offer.addEventListener("click", function () {
        customName = "";
        catalogOffer = null;
        addCatalog(offered);
      });
      panel.appendChild(offer);
    }
  }

  function paintFriend(panel, row) {
    var back = el("a", { className: "gifts-back", href: "#/gifts" }, "All gift lists");
    panel.appendChild(back);
    if (!row || !row.hasList) {
      if (row && row.firstName) panel.appendChild(el("h2", null, row.firstName + "'s list"));
      panel.appendChild(el("p", { className: "gifts-empty" }, "This friend hasn't made a list yet."));
      return;
    }
    panel.appendChild(el("h2", null, row.firstName + "'s list"));
    if (!row.items.length) {
      panel.appendChild(el("p", { className: "gifts-empty" }, "This friend hasn't added anything yet."));
      return;
    }
    if (!claimsReady) {
      panel.appendChild(el("p", { className: "gifts-note" }, "Checking which wishes are still open."));
    }
    var list = el("div", { className: "gifts-items" });
    var open = uidFromHash();
    row.items.forEach(function (item) {
      var line = el("div", { className: "gifts-row" });
      if (item.kind === "catalog") {
        var game = byId[item.bggId] || { slug: item.slug, name: item.name, bggId: item.bggId };
        line.appendChild(gameCard(game));
      } else {
        line.appendChild(el("p", { className: "gifts-custom" }, item.name));
      }
      if (item.note) line.appendChild(el("p", { className: "gifts-note" }, item.note));
      if (claimsReady) {
        var state = core.claimPresentation(claims[item.id] || "", myUid(), open);
        if (state.label) line.appendChild(el("span", { className: "gifts-claim-label" }, state.label));
        if (state.canClaim) {
          var claimBtn = el("button", { type: "button" }, "Claim");
          claimBtn.addEventListener("click", function () { claimItem(item.id); });
          line.appendChild(claimBtn);
        }
        if (state.canUnclaim) {
          var unclaimBtn = el("button", { type: "button" }, "Unclaim");
          unclaimBtn.addEventListener("click", function () { unclaimItem(item.id); });
          line.appendChild(unclaimBtn);
        }
      }
      list.appendChild(line);
    });
    panel.appendChild(list);
  }

  function pagePanel() {
    var section = el("section", { className: "gifts-page", id: "gifts-page" });
    var open = uidFromHash();
    var mine = !open || open === myUid();
    var top = el("div", { className: "gifts-top" });
    top.appendChild(el("h1", null, "Gift lists"));
    var refresh = el("button", { type: "button" }, "Refresh");
    refresh.addEventListener("click", function () { loadAndPaint(true); });
    top.appendChild(refresh);
    section.appendChild(top);
    section.appendChild(el("p", { className: "gifts-status", "aria-live": "polite" }, statusText));
    if (mine && open) {
      var back = el("a", { className: "gifts-back", href: "#/gifts" }, "All gift lists");
      section.appendChild(back);
    }
    if (mine) paintEditor(section);
    else paintFriend(section, findFriend(open));
    if (!open) paintFriends(section);
    if (mine) document.title = "Gift lists · Board Game Quick";
    else {
      var row = findFriend(open);
      document.title = (row && row.firstName ? row.firstName + "'s list · " : "Gift lists · ") + "Board Game Quick";
    }
    return section;
  }

  function paint() {
    ensureStyles();
    var app = document.getElementById("app");
    if (!app || !isGifts()) return;
    var focus = document.activeElement;
    var focusId = focus && focus.id ? focus.id : "";
    var focusPos = focus && typeof focus.selectionStart === "number" ? focus.selectionStart : null;
    var status = window.BGQAuth ? window.BGQAuth.status : "signed-out";
    app.replaceChildren();
    if (status === "pending") {
      app.appendChild(gatePanel("pending"));
      return;
    }
    if (status === "needs-verify") {
      app.appendChild(gatePanel("verify"));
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
      var waiting = el("section", { className: "gifts-page" });
      waiting.appendChild(el("h1", null, "Gift lists"));
      app.appendChild(waiting);
      return;
    }
    app.appendChild(pagePanel());
    restoreFocus(focusId, focusPos);
  }

  function showGifts() {
    if (!window.BGQAuth) {
      paint();
      return;
    }
    window.BGQAuth.whenReady.then(function () {
      if (!isGifts()) return;
      var status = window.BGQAuth.status;
      syncNav(status === "approved");
      if (status === "pending" || status === "needs-verify") {
        paint();
        return;
      }
      if (status !== "approved") {
        paint();
        window.BGQAuth.firestore().catch(function (err) {
          if (!isGifts() || !window.BGQAuth || window.BGQAuth.status === "approved" || window.BGQAuth.status === "pending") return;
          if (err && err.code === "unavailable") {
            errorMessage = core ? core.giftErrorMessage("unavailable") : "Can't reach the gift list service. Check your connection.";
            var app = document.getElementById("app");
            if (!app) return;
            ensureStyles();
            app.replaceChildren(errorPanel(errorMessage));
          }
        });
        return;
      }
      ensureCore().then(function () {
        if (!isGifts() || window.BGQAuth.status !== "approved") return;
        return loadAndPaint(false);
      }).catch(function () {
        errorMessage = "Can't reach the gift list service. Check your connection.";
        paint();
      });
    });
  }

  function onAuth() {
    var isApproved = approved();
    syncNav(isApproved);
    var uid = myUid();
    if (!isGifts()) {
      if (!isApproved) dropCache();
      seenUid = uid;
      return;
    }
    if (!isApproved) {
      dropCache();
      seenUid = "";
      paint();
      return;
    }
    if (seenUid && uid && seenUid !== uid) dropCache();
    seenUid = uid;
    if (!gamesReady) return;
    showGifts();
  }

  window.BGQGifts = {
    render: function (ctx) {
      if (ctx && Array.isArray(ctx.games)) {
        games = ctx.games;
        rebuildIndex();
        gamesReady = true;
      }
      if (ctx && typeof ctx.coverUrl === "function") coverFor = ctx.coverUrl;
      if (ctx && typeof ctx.gameHref === "function") hrefFor = ctx.gameHref;
      syncNav(approved());
      if (!isGifts()) return;
      document.title = "Gift lists · Board Game Quick";
      showGifts();
    }
  };

  function boot() {
    syncNav(approved());
    if (window.BGQAuth && typeof window.BGQAuth.subscribe === "function") window.BGQAuth.subscribe(onAuth);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
