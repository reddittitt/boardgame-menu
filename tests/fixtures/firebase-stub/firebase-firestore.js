/* Test stand-in. The site never requests this file. */
function root() {
  var stub = window.__fbStub || (window.__fbStub = {});
  if (!Array.isArray(stub.log)) stub.log = [];
  if (!stub.errors || typeof stub.errors !== "object") stub.errors = {};
  if (!stub.shelves || typeof stub.shelves !== "object") stub.shelves = {};
  if (!stub.stats || typeof stub.stats !== "object") stub.stats = {};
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
  return { type: "collection", name: name };
}

export function limit(count) {
  return { type: "limit", limit: count };
}

export function query(col) {
  var lim = null;
  var i;
  for (i = 1; i < arguments.length; i++) {
    if (arguments[i] && arguments[i].type === "limit") lim = arguments[i].limit;
  }
  return { type: "query", name: col && col.name, limit: lim };
}

export function doc(db, col, id) {
  return { col: col, id: id, path: col + "/" + id };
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

export function getDocs(ref) {
  push("getDocs", { col: ref && ref.name, limit: ref && ref.limit });
  var fail = failure("getDocs");
  if (fail) return Promise.reject(fail);
  var stub = root();
  var hold = stub.hold && stub.hold.getDocs;
  return Promise.resolve(hold).then(function () {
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
  var specific = ref.col === "allowlist" ? failure("getDocAllowlist") : ref.col === "users" ? failure("getDocProfile") : ref.col === "shelves" ? failure("getDocShelf") : ref.col === "stats" ? failure("getDocStats") : null;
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
    var exists = !!data;
    var copy = exists ? (ref.col === "stats" ? deepCopy(data) : shelfCopy(data)) : undefined;
    return {
      exists: function () { return exists; },
      data: function () { return copy ? (ref.col === "stats" ? deepCopy(copy) : shelfCopy(copy)) : undefined; }
    };
  });
}

export function setDoc(ref, data) {
  push("setDoc", { path: ref.path, col: ref.col, id: ref.id, data: cloneData(data) });
  var fail = failure("setDoc");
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
  });
}

export function deleteDoc(ref) {
  push("deleteDoc", { path: ref.path, col: ref.col, id: ref.id });
  var fail = failure("deleteDoc");
  if (fail) return Promise.reject(fail);
  var stub = root();
  var hold = stub.hold && stub.hold.deleteDoc;
  return Promise.resolve(hold).then(function () {
    if (ref.col === "stats" && stub.stats) delete stub.stats[ref.id];
  });
}

export function updateDoc(ref, data) {
  push("updateDoc", { path: ref.path, col: ref.col, id: ref.id, data: cloneData(data) });
  var fail = failure("updateDoc");
  if (fail) return Promise.reject(fail);
  var stub = root();
  var hold = stub.hold && stub.hold.updateDoc;
  return Promise.resolve(hold).then(function () {
    if (ref.col !== "shelves") return;
    var current = stub.shelves[ref.id] ? shelfCopy(stub.shelves[ref.id]) : {};
    Object.keys(data || {}).forEach(function (key) {
      current[key] = applyField(current[key], data[key]);
    });
    stub.shelves[ref.id] = current;
  });
}
