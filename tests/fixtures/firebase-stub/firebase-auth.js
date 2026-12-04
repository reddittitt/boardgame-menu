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

function makeUser(raw) {
  var source = raw || {};
  var user = {
    uid: source.uid || "user-1",
    email: source.email || "",
    emailVerified: source.emailVerified === true,
    displayName: source.displayName || ""
  };
  user.reload = function () {
    push("reload", {});
    var next = root().user || {};
    user.uid = next.uid || user.uid;
    if (next.email != null) user.email = next.email;
    user.emailVerified = next.emailVerified === true;
    user.displayName = next.displayName || "";
    return Promise.resolve();
  };
  user.getIdToken = function (force) {
    push("getIdToken", { force: force === true });
    var fail = failure("getIdToken");
    if (fail) return Promise.reject(fail);
    return Promise.resolve("1");
  };
  return user;
}

function remember(raw) {
  var stub = root();
  stub.user = {
    uid: raw.uid || "user-1",
    email: raw.email || "",
    emailVerified: raw.emailVerified === true,
    displayName: raw.displayName || ""
  };
  var user = makeUser(stub.user);
  if (typeof stub.onAuth === "function") stub.onAuth(user);
  return user;
}

export function getAuth() {
  push("getAuth", {});
  return { name: "stub" };
}

export function GoogleAuthProvider() {}

export function onAuthStateChanged(auth, callback) {
  var stub = root();
  stub.onAuth = function (user) { callback(user || null); };
  var current = stub.user ? makeUser(stub.user) : null;
  Promise.resolve().then(function () { callback(current); });
  return function () { if (stub.onAuth) stub.onAuth = null; };
}

export function signInWithPopup() {
  push("signInWithPopup", {});
  var fail = failure("signInWithPopup");
  if (fail) return Promise.reject(fail);
  var stub = root();
  var raw = stub.nextUser || stub.user || { uid: "user-1", email: "", emailVerified: true, displayName: "" };
  return Promise.resolve({ user: remember(raw) });
}

export function signInWithEmailAndPassword(auth, email) {
  push("signInWithEmailAndPassword", { email: email });
  var fail = failure("signInWithEmailAndPassword");
  if (fail) return Promise.reject(fail);
  var stub = root();
  var raw = Object.assign({}, stub.nextUser || stub.user || { uid: "user-1", emailVerified: true, displayName: "" }, { email: email });
  return Promise.resolve({ user: remember(raw) });
}

export function createUserWithEmailAndPassword(auth, email) {
  push("createUserWithEmailAndPassword", { email: email });
  var fail = failure("createUserWithEmailAndPassword");
  if (fail) return Promise.reject(fail);
  return Promise.resolve({ user: remember({ uid: "created-1", email: email, emailVerified: false, displayName: "" }) });
}

export function sendEmailVerification(user) {
  push("sendEmailVerification", { uid: user && user.uid });
  var fail = failure("sendEmailVerification");
  if (fail) return Promise.reject(fail);
  return Promise.resolve();
}

export function sendPasswordResetEmail(auth, email) {
  push("sendPasswordResetEmail", { email: email });
  var fail = failure("sendPasswordResetEmail");
  if (fail) return Promise.reject(fail);
  return Promise.resolve();
}

export function signOut() {
  push("signOut", {});
  var stub = root();
  stub.user = null;
  if (typeof stub.onAuth === "function") stub.onAuth(null);
  return Promise.resolve();
}
