/* Header account button and dialog. Firebase loads only after a saved
   session hint, or when this button is opened. */
(function () {
  "use strict";

  var HINT = "bgq-auth-hint";
  var VERIFY_WAIT = 60000;
  var button = document.getElementById("account-open");
  if (!button) return;

  var dialog = null;
  var titleEl = null;
  var statusEl = null;
  var bodyEl = null;
  var sdk = null;
  var sdkPromise = null;
  var firebaseUser = null;
  var allowlistDoc = null;
  var profileDoc = null;
  var status = "signed-out";
  var statusError = null;
  var savedName = "";
  var generation = 0;
  var justCreated = false;
  var verifySentAt = null;
  var listeners = [];
  var readySettled = false;
  var readyResolve = function () {};
  var whenReady = new Promise(function (resolve) { readyResolve = resolve; });

  var api = {
    status: "signed-out",
    user: null,
    isOwner: false,
    whenReady: whenReady,
    subscribe: function (fn) {
      if (typeof fn !== "function") return function () {};
      listeners.push(fn);
      return function () {
        var index = listeners.indexOf(fn);
        if (index !== -1) listeners.splice(index, 1);
      };
    }
  };
  window.BGQAuth = api;

  function settleReady() {
    if (readySettled) return;
    readySettled = true;
    readyResolve();
  }

  function readHint() {
    try { return localStorage.getItem(HINT) === "1"; }
    catch (err) { return false; }
  }

  function writeHint() {
    try { localStorage.setItem(HINT, "1"); }
    catch (err) {}
  }

  function clearHint() {
    try { localStorage.removeItem(HINT); }
    catch (err) {}
  }

  function assetUrl(path) {
    return new URL(path, document.baseURI).href;
  }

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

  function injectStyles() {
    if (document.getElementById("account-dialog-styles")) return;
    var style = document.createElement("style");
    style.id = "account-dialog-styles";
    style.textContent = [
      ".account-dialog{width:min(420px,calc(100vw - 24px));max-height:min(640px,calc(100vh - 24px));max-height:min(640px,calc(100dvh - 24px));margin:auto;padding:0;border:1px solid var(--border,#dcdce6);border-radius:16px;background:var(--bg,#fff);color:var(--fg,#111);box-sizing:border-box;overflow:auto}",
      ".account-dialog::backdrop{background:rgba(0,0,0,.45)}",
      ".account-card{display:flex;flex-direction:column;gap:12px;padding:16px;box-sizing:border-box}",
      ".account-card h2{margin:0;font-size:1.25rem;line-height:1.3;color:var(--fg,#111)}",
      ".account-copy,.account-fine,.account-status{margin:0;color:var(--fg,#111)}",
      ".account-fine{color:var(--muted,#3a3a3a);font-size:.85rem;line-height:1.4}",
      ".account-status{font-weight:650}",
      ".account-status:empty{display:none}",
      ".account-own-email{font-weight:650;overflow-wrap:anywhere}",
      ".account-field{display:flex;flex-direction:column;gap:4px;font-weight:650;font-size:.95rem}",
      ".account-field input{width:100%;box-sizing:border-box;min-height:44px;padding:8px 12px;border-radius:10px;border:1px solid var(--border,#dcdce6);background:var(--card,#fff);color:var(--fg,#111);font:inherit;font-size:16px;font-weight:400}",
      ".account-actions,.account-form{display:flex;flex-direction:column;gap:8px}",
      ".account-btn,.account-link{min-height:44px;padding:8px 12px;border-radius:12px;font:inherit;font-weight:650;cursor:pointer;box-sizing:border-box}",
      ".account-btn{width:100%;border:1px solid var(--border,#dcdce6);background:var(--card,#fff);color:var(--fg,#111)}",
      ".account-primary{background:var(--fg,#111);color:var(--bg,#fff);border-color:var(--fg,#111)}",
      ".account-link{width:auto;padding-left:0;padding-right:0;border:0;background:transparent;color:var(--fg,#111);text-align:left;text-decoration:underline}",
      ".account-divider{display:flex;align-items:center;gap:8px;color:var(--muted,#3a3a3a);font-size:.85rem}",
      ".account-divider::before,.account-divider::after{content:\"\";flex:1;height:1px;background:var(--border,#dcdce6)}",
      "@media (prefers-reduced-motion:reduce){.account-dialog,.account-dialog *{transition:none !important;animation:none !important}}"
    ].join("");
    document.head.appendChild(style);
  }

  function ensureDialog() {
    if (dialog) return;
    injectStyles();
    dialog = el("dialog", {
      id: "account-dialog",
      className: "account-dialog",
      "aria-labelledby": "account-title"
    });
    var card = el("div", { className: "account-card" });
    titleEl = el("h2", { id: "account-title" }, "Sign in");
    statusEl = el("p", { id: "account-status", className: "account-status", "aria-live": "polite" });
    bodyEl = el("div", { id: "account-body" });
    card.appendChild(titleEl);
    card.appendChild(statusEl);
    card.appendChild(bodyEl);
    dialog.appendChild(card);
    dialog.addEventListener("close", function () {
      try { button.focus(); } catch (err) {}
    });
    document.body.appendChild(dialog);
  }

  function updateHeader() {
    var label = button.querySelector(".account-open-label");
    var dot = button.querySelector(".account-pending-dot");
    var signedIn = !!firebaseUser && status !== "signed-out";
    var text = signedIn ? "Account" : "Sign in";
    if (label) label.textContent = text;
    button.setAttribute("aria-label", status === "pending" ? "Account, waiting for approval" : text);
    if (dot) dot.hidden = status !== "pending";
  }

  function publish() {
    var signedIn = !!firebaseUser && (status === "approved" || status === "pending" || status === "needs-verify");
    var shelfName = "";
    if (status === "approved" && sdk && sdk.core) shelfName = sdk.core.shelfNameFrom(allowlistDoc, profileDoc);
    api.status = status;
    api.isOwner = status === "approved" && !!(allowlistDoc && allowlistDoc.owner === true);
    api.user = signedIn ? {
      uid: firebaseUser.uid,
      firstName: status === "approved" ? (savedName || "") : "",
      shelfName: status === "approved" ? shelfName : ""
    } : null;
    updateHeader();
    try {
      window.dispatchEvent(new CustomEvent("bgq-auth-change", { detail: { status: status } }));
    } catch (err) {}
    listeners.slice().forEach(function (fn) {
      try { fn({ status: status, user: api.user }); }
      catch (err) {}
    });
  }

  function setStatus(next) {
    status = next;
    publish();
    render();
  }

  function messageFor(err) {
    var code = err && typeof err.code === "string" ? err.code : "";
    var text = sdk && sdk.core ? sdk.core.friendlyAuthError(code) : "Something went wrong. Please try again.";
    if (code && text === "Something went wrong. Please try again.") {
      try { console.warn(code); } catch (e) {}
    }
    return text;
  }

  function closeButton() {
    var close = el("button", { type: "button", className: "account-btn" }, "Close");
    close.addEventListener("click", function () {
      if (dialog && dialog.open) dialog.close();
    });
    return close;
  }

  function signOutButton() {
    var node = el("button", { type: "button", className: "account-btn" }, "Sign out");
    node.addEventListener("click", onSignOut);
    return node;
  }

  function showConnectionProblem() {
    ensureDialog();
    try { if (!dialog.open) dialog.showModal(); } catch (err) {}
    dialog.setAttribute("data-account-state", "offline");
    titleEl.textContent = "Sign in";
    statusEl.textContent = "";
    bodyEl.replaceChildren();
    bodyEl.appendChild(el("p", { className: "account-copy" }, "Sign-in needs an internet connection. The rest of BGQuick works without it."));
    bodyEl.appendChild(closeButton());
  }

  function emailValue() {
    var node = document.getElementById("account-email");
    return node ? String(node.value || "").trim().toLowerCase() : "";
  }

  function passwordValue() {
    var node = document.getElementById("account-password");
    return node ? String(node.value || "") : "";
  }

  function onGoogle() {
    if (!sdk) return;
    var provider = new sdk.authMod.GoogleAuthProvider();
    sdk.authMod.signInWithPopup(sdk.auth, provider).catch(function (err) {
      if (statusEl) statusEl.textContent = messageFor(err);
    });
  }

  function onEmailSignIn() {
    if (!sdk) return;
    var email = emailValue();
    if (!sdk.core.isValidEmail(email)) {
      statusEl.textContent = "Enter an email address.";
      return;
    }
    sdk.authMod.signInWithEmailAndPassword(sdk.auth, email, passwordValue()).catch(function (err) {
      if (statusEl) statusEl.textContent = messageFor(err);
    });
  }

  function onCreate() {
    if (!sdk) return;
    var password = document.getElementById("account-password");
    if (password) password.setAttribute("autocomplete", "new-password");
    var problem = sdk.core.passwordProblem(passwordValue());
    if (problem) {
      statusEl.textContent = problem;
      return;
    }
    var email = emailValue();
    if (!sdk.core.isValidEmail(email)) {
      statusEl.textContent = "Enter an email address.";
      return;
    }
    justCreated = true;
    sdk.authMod.createUserWithEmailAndPassword(sdk.auth, email, passwordValue()).catch(function (err) {
      justCreated = false;
      if (statusEl) statusEl.textContent = messageFor(err);
    });
  }

  function onForgot() {
    if (!sdk) return;
    var email = emailValue();
    if (!sdk.core.isValidEmail(email)) {
      statusEl.textContent = "Enter an email address.";
      return;
    }
    var done = function () {
      if (statusEl) statusEl.textContent = "If that address has an account, a reset email is on its way.";
    };
    sdk.authMod.sendPasswordResetEmail(sdk.auth, email).then(done, done);
  }

  function onVerified() {
    if (!firebaseUser || !sdk) return;
    statusEl.textContent = "";
    firebaseUser.reload().then(function () {
      return firebaseUser.getIdToken(true);
    }).then(function () {
      applySession(firebaseUser);
    }).catch(function (err) {
      if (statusEl) statusEl.textContent = messageFor(err);
    });
  }

  function sendVerify() {
    if (!firebaseUser || !sdk) return Promise.resolve();
    if (verifySentAt != null && Date.now() - verifySentAt < VERIFY_WAIT) {
      if (statusEl) statusEl.textContent = "Please wait a minute before sending it again.";
      return Promise.resolve();
    }
    verifySentAt = Date.now();
    return sdk.authMod.sendEmailVerification(firebaseUser).then(function () {
      if (status === "needs-verify" && statusEl && !statusEl.textContent) {
        statusEl.textContent = "Sent. Check your email.";
      }
    }).catch(function (err) {
      if (statusEl) statusEl.textContent = messageFor(err);
    });
  }

  function onSignOut() {
    clearHint();
    savedName = "";
    profileDoc = null;
    allowlistDoc = null;
    if (!sdk) {
      firebaseUser = null;
      statusError = null;
      setStatus("signed-out");
      return;
    }
    sdk.authMod.signOut(sdk.auth).catch(function (err) {
      statusError = err;
      setStatus("error");
    });
  }

  function onTryAgain() {
    if (firebaseUser) applySession(firebaseUser);
    else {
      statusError = null;
      setStatus("signed-out");
    }
  }

  function onSave() {
    if (!sdk || !firebaseUser) return;
    var input = document.getElementById("account-first-name");
    var cleaned = sdk.core.cleanFirstName(input ? input.value : "");
    if (!cleaned) {
      statusEl.textContent = "Please use letters only, up to 24 characters.";
      return;
    }
    var data = profileDoc ? {
      firstName: cleaned,
      createdAt: profileDoc.createdAt,
      updatedAt: sdk.fsMod.serverTimestamp()
    } : {
      firstName: cleaned,
      createdAt: sdk.fsMod.serverTimestamp(),
      updatedAt: sdk.fsMod.serverTimestamp()
    };
    statusEl.textContent = "";
    var ref = sdk.fsMod.doc(sdk.db, "users", firebaseUser.uid);
    sdk.fsMod.setDoc(ref, data).then(function () {
      return sdk.fsMod.getDoc(ref);
    }).then(function (snap) {
      var stored = snap && typeof snap.exists === "function" && snap.exists() ? (snap.data() || {}) : null;
      profileDoc = stored;
      var shown = stored && sdk.core.cleanFirstName(stored.firstName);
      if (!shown) shown = cleaned;
      savedName = shown;
      if (input) input.value = shown;
      if (statusEl) statusEl.textContent = "Saved.";
      publish();
    }).catch(function (err) {
      if (statusEl) statusEl.textContent = messageFor(err);
    });
  }

  function buildSignedOut() {
    titleEl.textContent = "Sign in";
    var google = el("button", { type: "button", className: "account-btn account-primary" }, "Continue with Google");
    google.addEventListener("click", onGoogle);
    var form = el("form", { className: "account-form" });
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      onEmailSignIn();
    });
    var emailLabel = el("label", { className: "account-field" }, "Email");
    var email = el("input", { id: "account-email", type: "email", autocomplete: "email", inputmode: "email" });
    emailLabel.appendChild(email);
    var passwordLabel = el("label", { className: "account-field" }, "Password");
    var password = el("input", { id: "account-password", type: "password", autocomplete: "current-password" });
    passwordLabel.appendChild(password);
    var signIn = el("button", { type: "submit", className: "account-btn" }, "Sign in");
    var create = el("button", { type: "button", className: "account-btn" }, "Create account");
    create.addEventListener("click", onCreate);
    var forgot = el("button", { type: "button", className: "account-link" }, "Forgot password?");
    forgot.addEventListener("click", onForgot);
    form.appendChild(emailLabel);
    form.appendChild(passwordLabel);
    form.appendChild(signIn);
    form.appendChild(create);
    form.appendChild(forgot);
    bodyEl.appendChild(google);
    bodyEl.appendChild(el("p", { className: "account-divider" }, "or use email"));
    bodyEl.appendChild(form);
    bodyEl.appendChild(el("p", { className: "account-fine" }, "BGQuick works fine without an account. Signing in is for friends Cody has approved."));
    bodyEl.appendChild(closeButton());
  }

  function buildNeedsVerify() {
    titleEl.textContent = "Check your email";
    var address = firebaseUser && firebaseUser.email ? firebaseUser.email : "";
    bodyEl.appendChild(el("p", { className: "account-copy account-own-email" }, address));
    bodyEl.appendChild(el("p", { className: "account-copy" }, "Tap the link we sent, then come back."));
    var verified = el("button", { type: "button", className: "account-btn account-primary" }, "I verified my email");
    verified.addEventListener("click", onVerified);
    var again = el("button", { type: "button", className: "account-btn" }, "Send it again");
    again.addEventListener("click", function () { sendVerify(); });
    bodyEl.appendChild(verified);
    bodyEl.appendChild(again);
    bodyEl.appendChild(signOutButton());
    bodyEl.appendChild(closeButton());
  }

  function buildPending() {
    titleEl.textContent = "Waiting for Cody to approve you";
    var sentence = el("p", { className: "account-copy" });
    sentence.appendChild(document.createTextNode("You're signed in as "));
    sentence.appendChild(el("em", { className: "account-own-email" }, firebaseUser && firebaseUser.email ? firebaseUser.email : ""));
    sentence.appendChild(document.createTextNode(". Cody approves friends by hand, so this can take a little while. Everything on BGQuick still works in the meantime."));
    bodyEl.appendChild(sentence);
    var again = el("button", { type: "button", className: "account-btn account-primary" }, "Check again");
    again.addEventListener("click", onTryAgain);
    bodyEl.appendChild(again);
    bodyEl.appendChild(signOutButton());
    bodyEl.appendChild(closeButton());
  }

  function buildApproved() {
    titleEl.textContent = "Your account";
    bodyEl.appendChild(el("p", { className: "account-copy" }, "You're approved."));
    var label = el("label", { className: "account-field" }, "First name");
    var input = el("input", {
      id: "account-first-name",
      type: "text",
      autocomplete: "given-name",
      maxlength: "24"
    });
    input.value = savedName || "";
    label.appendChild(input);
    var save = el("button", { type: "button", className: "account-btn account-primary" }, "Save");
    save.addEventListener("click", onSave);
    bodyEl.appendChild(label);
    bodyEl.appendChild(save);
    var playsHref = /game-day\.html$/i.test(window.location.pathname || "") ? "./#/plays" : "#/plays";
    bodyEl.appendChild(el("a", { className: "account-link", href: playsHref }, "Your plays"));
    bodyEl.appendChild(signOutButton());
    bodyEl.appendChild(closeButton());
  }

  function buildError() {
    titleEl.textContent = "Sign in";
    statusEl.textContent = messageFor(statusError);
    var again = el("button", { type: "button", className: "account-btn account-primary" }, "Try again");
    again.addEventListener("click", onTryAgain);
    bodyEl.appendChild(again);
    if (firebaseUser) bodyEl.appendChild(signOutButton());
    bodyEl.appendChild(closeButton());
  }

  function render() {
    if (!dialog || !dialog.open) return;
    var mode = status;
    if (dialog.getAttribute("data-account-state") === mode) return;
    dialog.setAttribute("data-account-state", mode);
    statusEl.textContent = "";
    bodyEl.replaceChildren();
    if (mode === "needs-verify") buildNeedsVerify();
    else if (mode === "pending") buildPending();
    else if (mode === "approved") buildApproved();
    else if (mode === "error") buildError();
    else buildSignedOut();
  }

  function readDocs(user, gen) {
    var email = String(user.email || "").trim().toLowerCase();
    if (!email) {
      statusError = { code: "" };
      setStatus("error");
      settleReady();
      return;
    }
    sdk.fsMod.getDoc(sdk.fsMod.doc(sdk.db, "allowlist", email)).then(function (snap) {
      if (gen !== generation) return null;
      allowlistDoc = snap && typeof snap.exists === "function" && snap.exists() ? (snap.data() || {}) : null;
      return sdk.fsMod.getDoc(sdk.fsMod.doc(sdk.db, "users", user.uid));
    }).then(function (snap) {
      if (gen !== generation || !snap) return;
      profileDoc = snap && typeof snap.exists === "function" && snap.exists() ? (snap.data() || {}) : null;
      statusError = null;
      var next = sdk.core.accountStatus({
        user: { emailVerified: user.emailVerified === true },
        allowlistDoc: allowlistDoc,
        error: null
      });
      if (next === "approved") savedName = sdk.core.profileSeed(allowlistDoc, profileDoc, user.displayName);
      setStatus(next);
      settleReady();
    }).catch(function (err) {
      if (gen !== generation) return;
      allowlistDoc = null;
      statusError = err && typeof err.code === "string" ? err : { code: "unavailable" };
      setStatus("error");
      settleReady();
    });
  }

  function applySession(user) {
    var gen = ++generation;
    firebaseUser = user || null;
    if (!firebaseUser) {
      allowlistDoc = null;
      profileDoc = null;
      savedName = "";
      statusError = null;
      clearHint();
      setStatus("signed-out");
      settleReady();
      return;
    }
    writeHint();
    if (firebaseUser.emailVerified !== true) {
      allowlistDoc = null;
      profileDoc = null;
      statusError = null;
      setStatus("needs-verify");
      settleReady();
      if (justCreated) {
        justCreated = false;
        sendVerify();
      }
      return;
    }
    justCreated = false;
    readDocs(firebaseUser, gen);
  }

  function importSdk() {
    return import(assetUrl("auth-config.mjs")).then(function (configMod) {
      return import(assetUrl("auth-core.mjs")).then(function (core) {
        var base = configMod.FIREBASE_SDK;
        return Promise.all([
          import(base + "/firebase-app.js"),
          import(base + "/firebase-auth.js"),
          import(base + "/firebase-firestore.js")
        ]).then(function (mods) {
          var appMod = mods[0];
          var authMod = mods[1];
          var fsMod = mods[2];
          var app = appMod.initializeApp(configMod.FIREBASE_CONFIG);
          var auth = authMod.getAuth(app);
          sdk = {
            core: core,
            authMod: authMod,
            fsMod: fsMod,
            auth: auth,
            db: fsMod.getFirestore(app)
          };
          authMod.onAuthStateChanged(auth, function (user) {
            try { applySession(user); }
            catch (err) {}
          });
          return sdk;
        });
      });
    });
  }

  function loadSdk() {
    if (sdkPromise) return sdkPromise;
    sdkPromise = importSdk().catch(function (err) {
      sdkPromise = null;
      throw err;
    });
    return sdkPromise;
  }

  api.firestore = function () {
    return loadSdk().catch(function () {
      var err = new Error("unavailable");
      err.code = "unavailable";
      throw err;
    }).then(function () {
      return whenReady;
    }).then(function () {
      if (status !== "approved" || !sdk) {
        var err = new Error("not-approved");
        err.code = status === "approved" ? "unavailable" : "not-approved";
        throw err;
      }
      return { db: sdk.db, fs: sdk.fsMod };
    });
  };

  function openAccount() {
    ensureDialog();
    try { if (!dialog.open) dialog.showModal(); } catch (err) {}
    loadSdk().then(function () {
      render();
    }).catch(function () {
      showConnectionProblem();
    });
  }

  button.addEventListener("click", function () {
    try { openAccount(); }
    catch (err) {
      try { showConnectionProblem(); } catch (err2) {}
    }
  });

  function boot() {
    if (!readHint()) {
      setStatus("signed-out");
      settleReady();
      return;
    }
    var start = function () {
      loadSdk().catch(function () { settleReady(); });
    };
    if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(start, { timeout: 1500 });
    else window.setTimeout(start, 1);
  }

  if (document.readyState === "complete") boot();
  else window.addEventListener("load", boot);
})();
