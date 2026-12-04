/* Test stand-in. The site never requests this file. */
function root() {
  var stub = window.__fbStub || (window.__fbStub = {});
  if (!Array.isArray(stub.log)) stub.log = [];
  if (!stub.errors || typeof stub.errors !== "object") stub.errors = {};
  return stub;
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

export function getFirestore() {
  push("getFirestore", {});
  return { name: "stub" };
}

export function doc(db, col, id) {
  return { col: col, id: id, path: col + "/" + id };
}

export function serverTimestamp() {
  return { _serverTimestamp: true };
}

export function getDoc(ref) {
  push("getDoc", { path: ref.path, col: ref.col, id: ref.id });
  var specific = ref.col === "allowlist" ? failure("getDocAllowlist") : failure("getDocProfile");
  var fail = specific || failure("getDoc");
  if (fail) return Promise.reject(fail);
  var stub = root();
  var hold = stub.hold && stub.hold.getDoc;
  return Promise.resolve(hold).then(function () {
    var data = null;
    if (ref.col === "allowlist") data = stub.allowlist || null;
    else if (ref.col === "users") data = stub.profile || null;
    var exists = !!data;
    var copy = exists ? Object.assign({}, data) : undefined;
    return {
      exists: function () { return exists; },
      data: function () { return copy ? Object.assign({}, copy) : undefined; }
    };
  });
}

export function setDoc(ref, data) {
  push("setDoc", { path: ref.path, col: ref.col, id: ref.id, data: data });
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
  });
}
