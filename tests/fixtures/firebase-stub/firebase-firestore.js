/* Test stand-in. The site never requests this file. */
function root() {
  var stub = window.__fbStub || (window.__fbStub = {});
  if (!Array.isArray(stub.log)) stub.log = [];
  if (!stub.errors || typeof stub.errors !== "object") stub.errors = {};
  if (!stub.shelves || typeof stub.shelves !== "object") stub.shelves = {};
  if (!stub.stats || typeof stub.stats !== "object") stub.stats = {};
  if (!stub.giftLists || typeof stub.giftLists !== "object") stub.giftLists = {};
  if (!stub.giftClaims || typeof stub.giftClaims !== "object") stub.giftClaims = {};
  if (!stub.voteEvents || typeof stub.voteEvents !== "object") stub.voteEvents = {};
  if (!stub.groupPlays || typeof stub.groupPlays !== "object") stub.groupPlays = {};
  if (!stub.loans || typeof stub.loans !== "object") stub.loans = {};
  return stub;
}

function deepCopy(value) {
  if (value == null || typeof value !== "object") return value;
  if (value._serverTimestamp) return { _serverTimestamp: true };
  if (value._op) return { _op: value._op, items: value.items.slice() };
  if (Array.isArray(value)) return value.map(deepCopy);
  var out = {};
  Object.keys(value).forEach(function (key) { out[key] = deepCopy(value[key]); });
  return out;
}

function push(fn, extra) {
  var entry = { fn: fn };
  if (extra) {
    Object.keys(extra).forEach(function (key) { entry[key] = extra[key]; });
  }
  root().log.push(entry);
}

function failure(name) {
  var code = root().errors[name];
  if (!code) return null;
  var error = new Error("stub");
  error.code = code;
  return error;
}

function cloneData(data) {
  var out = {};
  Object.keys(data || {}).forEach(function (key) {
    var value = data[key];
    if (value && value._op) out[key] = { _op: value._op, items: value.items.slice() };
    else if (Array.isArray(value)) out[key] = value.slice();
    else if (value && typeof value === "object") out[key] = Object.assign({}, value);
    else out[key] = value;
  });
  return out;
}

function applyField(current, value) {
  if (value && value._op === "arrayUnion") {
    var next = Array.isArray(current) ? current.slice() : [];
    value.items.forEach(function (item) {
      if (next.indexOf(item) === -1) next.push(item);
    });
    return next;
  }
  if (value && value._op === "arrayRemove") {
    var drop = {};
    value.items.forEach(function (item) { drop[typeof item + ":" + String(item)] = true; });
    return (Array.isArray(current) ? current : []).filter(function (item) {
      return !drop[typeof item + ":" + String(item)];
    });
  }
  if (Array.isArray(value)) return value.slice();
  return value;
}

function shelfCopy(data) {
  if (!data) return undefined;
  var out = Object.assign({}, data);
  if (Array.isArray(out.owned)) out.owned = out.owned.slice();
  if (Array.isArray(out.custom)) out.custom = out.custom.slice();
  return out;
}

export function getFirestore() {
  push("getFirestore", {});
  return { name: "stub" };
}

export function collection(db, name) {
  var ref = { type: "collection", name: name };
  if (arguments.length >= 4) {
    ref.parentId = arguments[2];
    ref.sub = arguments[3];
  }
  return ref;
}

export function limit(count) {
  return { type: "limit", limit: count };
}

export function orderBy(field, direction) {
  return { type: "orderBy", field: field, direction: direction || "asc" };
}

export function query(col) {
  var lim = null;
  var orderField = "";
  var orderDir = "";
  var i;
  for (i = 1; i < arguments.length; i++) {
    if (arguments[i] && arguments[i].type === "limit") lim = arguments[i].limit;
    if (arguments[i] && arguments[i].type === "orderBy") {
      orderField = arguments[i].field || "";
      orderDir = arguments[i].direction || "asc";
    }
  }
  var ref = {
    type: "query",
    name: col && col.name,
    limit: lim,
    parentId: col && col.parentId,
    sub: col && col.sub
  };
  if (orderField) {
    ref.orderField = orderField;
    ref.orderDir = orderDir;
  }
  return ref;
}

export function doc(db, col, id) {
  var parts = [];
  var i;
  for (i = 1; i < arguments.length; i++) parts.push(arguments[i]);
  var ref = { col: col, id: id, path: parts.join("/") };
  if (arguments.length >= 5) {
    ref.sub = arguments[3];
    ref.subId = arguments[4];
  }
  return ref;
}

export function serverTimestamp() {
  return { _serverTimestamp: true };
}

export function arrayUnion() {
  return { _op: "arrayUnion", items: Array.prototype.slice.call(arguments) };
}

export function arrayRemove() {
  return { _op: "arrayRemove", items: Array.prototype.slice.call(arguments) };
}

function mapDocs(table, copy) {
  return Object.keys(table || {}).map(function (id) {
    return {
      id: id,
      data: function () { return copy(table[id]); }
    };
  });
}

export function getDocs(ref) {
  var logged = {
    col: ref && ref.name,
    limit: ref && ref.limit,
    parentId: ref && ref.parentId,
    sub: ref && ref.sub
  };
  if (ref && ref.orderField) {
    logged.orderField = ref.orderField;
    logged.orderDir = ref.orderDir;
  }
  push("getDocs", logged);
  var fail = failure("getDocs");
  if (fail) return Promise.reject(fail);
  var stub = root();
  var hold = stub.hold && stub.hold.getDocs;
  return Promise.resolve(hold).then(function () {
    if (ref && ref.name === "giftLists") {
      return { docs: mapDocs(stub.giftLists, deepCopy) };
    }
    if (ref && ref.name === "voteEvents") {
      var rows = mapDocs(stub.voteEvents, deepCopy);
      if (ref.orderField) {
        rows.sort(function (a, b) {
          var av = String((a.data() || {})[ref.orderField] || "");
          var bv = String((b.data() || {})[ref.orderField] || "");
          var cmp = av < bv ? -1 : av > bv ? 1 : 0;
          return ref.orderDir === "desc" ? -cmp : cmp;
        });
      }
      if (ref.limit) rows = rows.slice(0, ref.limit);
      return { docs: rows };
    }
    if (ref && ref.name === "giftClaims") {
      var bucket = (stub.giftClaims && ref.parentId && stub.giftClaims[ref.parentId]) || {};
      return { docs: mapDocs(bucket, deepCopy) };
    }
    if (ref && ref.name === "groupPlays") {
      var playRows = mapDocs(stub.groupPlays, deepCopy);
      if (ref.limit) playRows = playRows.slice(0, ref.limit);
      return { docs: playRows };
    }
    if (ref && ref.name === "loans") {
      return { docs: [] };
    }
    var shelves = stub.shelves || {};
    var docs = Object.keys(shelves).map(function (id) {
      return {
        id: id,
        data: function () { return shelfCopy(shelves[id]); }
      };
    });
    return { docs: docs };
  });
}

export function getDoc(ref) {
  push("getDoc", { path: ref.path, col: ref.col, id: ref.id });
  var specific = ref.col === "allowlist" ? failure("getDocAllowlist") : ref.col === "users" ? failure("getDocProfile") : ref.col === "shelves" ? failure("getDocShelf") : ref.col === "stats" ? failure("getDocStats") : ref.col === "giftLists" ? failure("getDocGiftList") : ref.col === "groupPlays" ? failure("getDocGroupPlays") : ref.col === "loans" ? failure("getDocLoans") : null;
  var fail = specific || failure("getDoc");
  if (fail) return Promise.reject(fail);
  var stub = root();
  var hold = stub.hold && stub.hold.getDoc;
  return Promise.resolve(hold).then(function () {
    var data = null;
    if (ref.col === "allowlist") data = stub.allowlist || null;
    else if (ref.col === "users") data = stub.profile || null;
    else if (ref.col === "shelves") data = stub.shelves && stub.shelves[ref.id] ? stub.shelves[ref.id] : null;
    else if (ref.col === "stats") data = stub.stats && stub.stats[ref.id] ? stub.stats[ref.id] : null;
    else if (ref.col === "giftLists") data = stub.giftLists && stub.giftLists[ref.id] ? stub.giftLists[ref.id] : null;
    else if (ref.col === "voteEvents") data = stub.voteEvents && stub.voteEvents[ref.id] ? stub.voteEvents[ref.id] : null;
    else if (ref.col === "groupPlays") data = stub.groupPlays && stub.groupPlays[ref.id] ? stub.groupPlays[ref.id] : null;
    else if (ref.col === "loans") data = stub.loans && stub.loans[ref.id] ? stub.loans[ref.id] : null;
    else if (ref.col === "giftClaims" && ref.sub === "items") {
      var claims = stub.giftClaims && stub.giftClaims[ref.id];
      data = claims && claims[ref.subId] ? claims[ref.subId] : null;
    }
    var exists = !!data;
    var nested = ref.col === "stats" || ref.col === "giftLists" || ref.col === "giftClaims" || ref.col === "voteEvents" || ref.col === "groupPlays" || ref.col === "loans";
    var copy = exists ? (nested ? deepCopy(data) : shelfCopy(data)) : undefined;
    return {
      exists: function () { return exists; },
      data: function () { return copy ? (nested ? deepCopy(copy) : shelfCopy(copy)) : undefined; }
    };
  });
}

export function setDoc(ref, data) {
  var logged = ref && (ref.col === "giftLists" || ref.col === "giftClaims" || ref.col === "groupPlays" || ref.col === "loans") ? deepCopy(data) : cloneData(data);
  var entry = { path: ref.path, col: ref.col, id: ref.id, data: logged };
  if (ref && ref.sub) entry.sub = ref.sub;
  if (ref && ref.subId) entry.subId = ref.subId;
  push("setDoc", entry);
  var fail = failure("setDoc");
  if (!fail && ref && ref.col === "giftClaims") fail = failure("setDocClaim");
  if (fail) return Promise.reject(fail);
  var stub = root();
  var hold = stub.hold && stub.hold.setDoc;
  return Promise.resolve(hold).then(function () {
    if (ref.col === "users" && data) {
      stub.profile = {
        firstName: data.firstName,
        createdAt: data.createdAt,
        updatedAt: data.updatedAt
      };
    }
    if (ref.col === "shelves" && data) {
      stub.shelves[ref.id] = {
        firstName: data.firstName,
        owned: Array.isArray(data.owned) ? data.owned.slice() : [],
        custom: Array.isArray(data.custom) ? data.custom.slice() : [],
        createdAt: data.createdAt,
        updatedAt: data.updatedAt
      };
    }
    if (ref.col === "stats" && data) stub.stats[ref.id] = deepCopy(data);
    if (ref.col === "giftLists" && data) {
      stub.giftLists[ref.id] = deepCopy(data);
    }
    if (ref.col === "voteEvents" && data) {
      stub.voteEvents[ref.id] = deepCopy(data);
    }
    if (ref.col === "groupPlays" && data) {
      stub.groupPlays[ref.id] = deepCopy(data);
    }
    if (ref.col === "loans" && data) {
      stub.loans[ref.id] = deepCopy(data);
    }
    if (ref.col === "giftClaims" && ref.sub === "items" && data) {
      var bucket = stub.giftClaims[ref.id] || (stub.giftClaims[ref.id] = {});
      if (bucket[ref.subId]) {
        var existsErr = new Error("stub");
        existsErr.code = "already-exists";
        throw existsErr;
      }
      bucket[ref.subId] = deepCopy(data);
    }
  });
}

export function deleteDoc(ref) {
  var entry = { path: ref.path, col: ref.col, id: ref.id };
  if (ref && ref.sub) entry.sub = ref.sub;
  if (ref && ref.subId) entry.subId = ref.subId;
  push("deleteDoc", entry);
  var fail = failure("deleteDoc");
  if (fail) return Promise.reject(fail);
  var stub = root();
  var hold = stub.hold && stub.hold.deleteDoc;
  return Promise.resolve(hold).then(function () {
    if (ref.col === "stats" && stub.stats) delete stub.stats[ref.id];
    if (ref.col === "groupPlays" && stub.groupPlays) delete stub.groupPlays[ref.id];
    if (ref.col === "loans" && stub.loans) delete stub.loans[ref.id];
    if (ref.col === "giftClaims" && ref.sub === "items" && stub.giftClaims && stub.giftClaims[ref.id]) {
      delete stub.giftClaims[ref.id][ref.subId];
    }
  });
}

export function updateDoc(ref, data) {
  var logged = ref && ref.col === "giftLists" ? deepCopy(data) : cloneData(data);
  push("updateDoc", { path: ref.path, col: ref.col, id: ref.id, data: logged });
  var fail = failure("updateDoc");
  if (fail) return Promise.reject(fail);
  var stub = root();
  var hold = stub.hold && stub.hold.updateDoc;
  return Promise.resolve(hold).then(function () {
    if (ref.col === "giftLists") {
      var list = stub.giftLists[ref.id] ? deepCopy(stub.giftLists[ref.id]) : {};
      Object.keys(data || {}).forEach(function (key) {
        list[key] = deepCopy(data[key]);
      });
      stub.giftLists[ref.id] = list;
      return;
    }
    if (ref.col !== "shelves") return;
    var current = stub.shelves[ref.id] ? shelfCopy(stub.shelves[ref.id]) : {};
    Object.keys(data || {}).forEach(function (key) {
      current[key] = applyField(current[key], data[key]);
    });
    stub.shelves[ref.id] = current;
  });
}
