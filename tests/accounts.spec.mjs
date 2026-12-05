import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { expect, test } from "@playwright/test";

const stubDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "fixtures/firebase-stub");
const shotDir = "/tmp/bgq-accounts";
const PAGES = [
  { path: "/", name: "home" },
  { path: "/game-day.html", name: "game-day" }
];
const OWN_EMAIL = "me@example.test";
const OTHER_EMAIL = "other@example.test";

function stub(extra) {
  return Object.assign({
    user: null,
    nextUser: null,
    allowlist: null,
    profile: null,
    errors: {},
    log: [],
    otherEmail: OTHER_EMAIL
  }, extra || {});
}

function approvedUser() {
  return {
    uid: "user-1",
    email: OWN_EMAIL,
    emailVerified: true,
    displayName: "Mina Example"
  };
}

async function prepare(page, initial, options) {
  const leaks = [];
  const sdkHits = [];
  const flags = { blockSdk: false };
  page.__leaks = leaks;
  page.__sdkHits = sdkHits;
  page.__flags = flags;
  page.__errors = [];
  page.on("pageerror", function (err) { page.__errors.push(String(err)); });
  await page.addInitScript(function (state) {
    window.__fbStub = state;
  }, initial);
  if (options && options.hint) {
    await page.addInitScript(function () {
      localStorage.setItem("bgq-auth-hint", "1");
    });
  }
  if (options && options.clock) {
    await page.addInitScript(function () {
      var real = Date.now;
      var offset = 0;
      Date.now = function () { return real() + offset; };
      window.__advanceClock = function (ms) { offset += ms; };
    });
  }
  await page.route("**/*script.google.com/**", function (route) { return route.abort(); });
  await page.route("**/*script.googleusercontent.com/**", function (route) { return route.abort(); });
  await page.route(/https:\/\/fonts\.googleapis\.com\//, function (route) {
    return route.fulfill({ status: 200, contentType: "text/css; charset=utf-8", body: "" });
  });
  await page.route(/https:\/\/(?!fonts\.)(?:[^/]+\.)?googleapis\.com\//, function (route) {
    leaks.push(route.request().url());
    return route.abort();
  });
  await page.route(/https:\/\/(?:[^/]+\.)?firebaseapp\.com\//, function (route) {
    leaks.push(route.request().url());
    return route.abort();
  });
  await page.route(/https:\/\/accounts\.google\.com\//, function (route) {
    leaks.push(route.request().url());
    return route.abort();
  });
  await page.route(/https:\/\/apis\.google\.com\//, function (route) {
    leaks.push(route.request().url());
    return route.abort();
  });
  await page.route(/https:\/\/(?:[^/]+\.)?firebaseio\.com\//, function (route) {
    leaks.push(route.request().url());
    return route.abort();
  });
  await page.route(/https:\/\/(?:[^/]+\.)?gstatic\.com\//, function (route) {
    const url = route.request().url();
    if (url.indexOf("https://fonts.gstatic.com/") === 0) return route.abort();
    if (flags.blockSdk) return route.abort();
    const name = url.split("?")[0].split("/").pop();
    if (name === "firebase-app.js" || name === "firebase-auth.js" || name === "firebase-firestore.js") {
      sdkHits.push(url);
      return route.fulfill({
        status: 200,
        contentType: "text/javascript; charset=utf-8",
        body: fs.readFileSync(path.join(stubDir, name), "utf8")
      });
    }
    leaks.push(url);
    return route.abort();
  });
}

async function openAccount(page) {
  await page.locator("#account-open").click();
  await expect(page.locator("#account-dialog")).toBeVisible();
}

function logOf(page, fn) {
  return page.evaluate(function (name) {
    return (window.__fbStub.log || []).filter(function (entry) { return entry.fn === name; });
  }, fn);
}

test.afterEach(async function ({ page }) {
  expect(page.__leaks || []).toEqual([]);
  expect(page.__errors || []).toEqual([]);
});

for (const target of PAGES) {
  test("signed out dialog on " + target.name + " does not load the SDK early", async function ({ page }) {
    test.setTimeout(90000);
    await prepare(page, stub());
    await page.goto(target.path);
    await page.waitForTimeout(1700);
    expect(page.__sdkHits).toEqual([]);
    await expect(page.locator(".account-open-label")).toHaveText("Sign in");
    await expect(page.locator("#account-open")).toHaveAttribute("aria-label", "Sign in");
    await openAccount(page);
    await expect(page.locator("#account-dialog")).toContainText("Continue with Google");
    await expect(page.locator("#account-dialog")).toContainText("or use email");
    await expect(page.locator("#account-email")).toHaveAttribute("autocomplete", "email");
    await expect(page.locator("#account-password")).toHaveAttribute("autocomplete", "current-password");
    await expect(page.locator("#account-dialog")).toContainText("BGQuick works fine without an account. Signing in is for friends Cody has approved.");
    expect(page.__sdkHits.length).toBeGreaterThan(0);
    const text = await page.locator("#account-dialog").innerText();
    expect(text).not.toContain(OTHER_EMAIL);
  });

  test("approved profile save on " + target.name, async function ({ page }) {
    test.setTimeout(90000);
    await prepare(page, stub({
      nextUser: approvedUser(),
      allowlist: { approved: true, firstName: "Ada" }
    }));
    await page.goto(target.path);
    await openAccount(page);
    await page.getByRole("button", { name: "Continue with Google" }).click();
    await expect(page.locator("#account-dialog")).toContainText("You're approved.");
    await expect(page.locator("#account-first-name")).toHaveValue("Ada");
    await expect(page.locator(".account-open-label")).toHaveText("Account");
    await page.locator("#account-first-name").fill("Ada2");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.locator("#account-status")).toHaveText("Please use letters only, up to 24 characters.");
    expect(await logOf(page, "setDoc")).toEqual([]);

    await page.evaluate(function () {
      window.__fbStub.hold = {
        setDoc: new Promise(function (resolve) { window.__fbReleaseSetDoc = resolve; })
      };
    });
    await page.locator("#account-first-name").fill("Mina");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.locator("#account-dialog")).not.toContainText("Saved.");
    await page.evaluate(function () { window.__fbReleaseSetDoc(); });
    await expect(page.locator("#account-status")).toHaveText("Saved.");
    await expect(page.locator("#account-first-name")).toHaveValue("Mina");
    const saved = await logOf(page, "setDoc");
    expect(Object.keys(saved[0].data).sort()).toEqual(["createdAt", "firstName", "updatedAt"]);
    expect(saved[0].data.firstName).toBe("Mina");
    expect(saved[0].data.createdAt).toEqual({ _serverTimestamp: true });
    expect(saved[0].data.updatedAt).toEqual({ _serverTimestamp: true });

    await page.evaluate(function () {
      window.__fbStub.hold = {};
      window.__fbStub.errors.setDoc = "unavailable";
    });
    await page.locator("#account-first-name").fill("Nia");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.locator("#account-status")).toHaveText("Can't reach the sign-in service. Check your connection.");
    await expect(page.locator("#account-status")).not.toHaveText("Saved.");
  });

  test("waiting for approval on " + target.name, async function ({ page }) {
    test.setTimeout(90000);
    await prepare(page, stub({ nextUser: approvedUser(), allowlist: null }));
    await page.goto(target.path);
    await openAccount(page);
    await page.getByRole("button", { name: "Continue with Google" }).click();
    await expect(page.locator("#account-title")).toHaveText("Waiting for Cody to approve you");
    await expect(page.locator("#account-dialog")).toContainText(OWN_EMAIL);
    await expect(page.locator("#account-dialog")).not.toContainText(OTHER_EMAIL);
    await expect(page.locator("#account-first-name")).toHaveCount(0);
    await expect(page.locator("#account-open")).toHaveAttribute("aria-label", "Account, waiting for approval");
    await expect(page.locator(".account-pending-dot")).toBeVisible();
    const before = await logOf(page, "getDoc");
    await page.evaluate(function () {
      window.__fbStub.allowlist = { approved: true, firstName: "Ada" };
    });
    await page.getByRole("button", { name: "Check again" }).click();
    await expect(page.locator("#account-dialog")).toContainText("You're approved.");
    await expect(page.locator("#account-first-name")).toHaveValue("Ada");
    const after = await logOf(page, "getDoc");
    expect(after.filter(function (entry) { return entry.col === "allowlist"; }).length).toBeGreaterThan(
      before.filter(function (entry) { return entry.col === "allowlist"; }).length
    );
  });
}

test("email account verifies, then resend waits and reports too many tries", async function ({ page }) {
  test.setTimeout(90000);
  await prepare(page, stub(), { clock: true });
  await page.goto("/");
  await openAccount(page);
  await page.locator("#account-email").fill("Friend@Example.TEST");
  await page.locator("#account-password").fill("short");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.locator("#account-password")).toHaveAttribute("autocomplete", "new-password");
  await expect(page.locator("#account-status")).toHaveText("Use at least 8 characters.");
  expect(await logOf(page, "createUserWithEmailAndPassword")).toEqual([]);

  await page.locator("#account-password").fill("longenough");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.locator("#account-title")).toHaveText("Check your email");
  await expect(page.locator("#account-dialog")).toContainText("friend@example.test");
  await expect(page.locator("#account-dialog")).toContainText("Tap the link we sent, then come back.");
  await expect.poll(async function () {
    return (await logOf(page, "sendEmailVerification")).length;
  }).toBe(1);
  const created = await logOf(page, "createUserWithEmailAndPassword");
  expect(created[0].email).toBe("friend@example.test");
  expect(await logOf(page, "getDoc")).toEqual([]);

  await page.getByRole("button", { name: "Send it again" }).click();
  expect(await logOf(page, "sendEmailVerification")).toHaveLength(1);
  await expect(page.locator("#account-status")).toHaveText("Please wait a minute before sending it again.");
  await page.evaluate(function () { window.__advanceClock(60000); });
  await page.evaluate(function () {
    window.__fbStub.errors.sendEmailVerification = "auth/too-many-requests";
  });
  await page.getByRole("button", { name: "Send it again" }).click();
  await expect(page.locator("#account-status")).toHaveText("Too many tries. Please wait a few minutes.");
  expect(await logOf(page, "sendEmailVerification")).toHaveLength(2);

  await page.evaluate(function () {
    window.__fbStub.user.emailVerified = true;
    window.__fbStub.allowlist = { approved: true, firstName: "Ada" };
  });
  await page.getByRole("button", { name: "I verified my email" }).click();
  await expect(page.locator("#account-dialog")).toContainText("You're approved.");
  const names = await page.evaluate(function () {
    return window.__fbStub.log.map(function (entry) { return entry.fn; });
  });
  const reloadAt = names.lastIndexOf("reload");
  const tokenAt = names.lastIndexOf("getIdToken");
  expect(reloadAt).toBeGreaterThan(-1);
  expect(tokenAt).toBeGreaterThan(reloadAt);
  const token = await page.evaluate(function () {
    return window.__fbStub.log.filter(function (entry) { return entry.fn === "getIdToken"; }).pop();
  });
  expect(token.force).toBe(true);
});

test("a wrong password uses one message and a reset does not reveal the address", async function ({ page }) {
  test.setTimeout(90000);
  await prepare(page, stub({ errors: { signInWithEmailAndPassword: "auth/wrong-password", sendPasswordResetEmail: "auth/user-not-found" } }));
  await page.goto("/");
  await openAccount(page);
  await page.locator("#account-email").fill("me@example.test");
  await page.locator("#account-password").fill("longenough");
  await page.locator("#account-dialog button[type='submit']").click();
  await expect(page.locator("#account-status")).toHaveText("That email and password didn't match.");
  await expect(page.locator("#account-email")).toBeVisible();
  await page.getByRole("button", { name: "Forgot password?" }).click();
  await expect(page.locator("#account-status")).toHaveText("If that address has an account, a reset email is on its way.");
});

test("a closed Google window points back to email", async function ({ page }) {
  test.setTimeout(90000);
  await prepare(page, stub({ errors: { signInWithPopup: "auth/popup-blocked" } }));
  await page.goto("/");
  await openAccount(page);
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await expect(page.locator("#account-status")).toContainText("email");
  await expect(page.locator("#account-status")).toHaveText("The Google window was closed. You can try again or use email instead.");
  await page.evaluate(function () { window.__fbStub.errors.signInWithPopup = "auth/popup-closed-by-user"; });
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await expect(page.locator("#account-status")).toHaveText("The Google window was closed. You can try again or use email instead.");
});

test("rules that are not published yet stay a plain sentence", async function ({ page }) {
  test.setTimeout(90000);
  await prepare(page, stub({
    nextUser: approvedUser(),
    allowlist: { approved: true, firstName: "Ada" },
    errors: { getDocAllowlist: "permission-denied" }
  }));
  await page.goto("/");
  await openAccount(page);
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await expect(page.locator("#account-status")).toHaveText("Sign-in isn't switched on yet. Please try again later.");
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(page.locator("#account-dialog")).not.toContainText("permission-denied");
});

test("offline sign-in explains itself and leaves the page usable", async function ({ page, context }) {
  test.setTimeout(90000);
  await prepare(page, stub());
  await page.goto("/");
  await expect(page.locator("#account-open")).toBeVisible();
  await context.setOffline(true);
  page.__flags.blockSdk = true;
  await openAccount(page);
  await expect(page.locator("#account-dialog")).toContainText("Sign-in needs an internet connection. The rest of BGQuick works without it.");
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.locator("#account-dialog")).toBeHidden();
  await page.locator("#themeToggle").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("#search")).toBeVisible();
  await context.setOffline(false);
});

test("a blocked SDK import on Game Day shows the same connection message", async function ({ page }) {
  test.setTimeout(90000);
  await prepare(page, stub());
  await page.goto("/game-day.html");
  page.__flags.blockSdk = true;
  await openAccount(page);
  await expect(page.locator("#account-dialog")).toContainText("Sign-in needs an internet connection. The rest of BGQuick works without it.");
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.locator("#account-dialog")).toBeHidden();
  await page.locator("#themeToggle").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("a saved session restores on idle and a missing flag does not", async function ({ page }) {
  test.setTimeout(90000);
  await prepare(page, stub({
    user: approvedUser(),
    allowlist: { approved: true, firstName: "Ada" },
    profile: { firstName: "Ada", createdAt: { seconds: 1 }, updatedAt: { seconds: 1 } }
  }), { hint: true });
  for (const target of PAGES) {
    await page.goto(target.path);
    await expect(page.locator(".account-open-label")).toHaveText("Account");
    await expect.poll(async function () { return page.__sdkHits.length; }).toBeGreaterThan(0);
    const api = await page.evaluate(function () {
      return {
        status: window.BGQAuth.status,
        user: window.BGQAuth.user,
        keys: window.BGQAuth.user ? Object.keys(window.BGQAuth.user).sort() : []
      };
    });
    expect(api.status).toBe("approved");
    expect(api.keys).toEqual(["firstName", "shelfName", "uid"]);
    expect(api.user.firstName).toBe("Ada");
    expect(api.user.shelfName).toBe("Ada");
    expect(JSON.stringify(api)).not.toContain("@");
  }
});

test("without the session flag the SDK stays unloaded", async function ({ page }) {
  test.setTimeout(90000);
  await prepare(page, stub({ user: approvedUser(), allowlist: { approved: true, firstName: "Ada" } }));
  await page.goto("/");
  await page.waitForTimeout(1700);
  expect(page.__sdkHits).toEqual([]);
  await expect(page.locator(".account-open-label")).toHaveText("Sign in");
  const api = await page.evaluate(function () {
    return { status: window.BGQAuth.status, user: window.BGQAuth.user };
  });
  expect(api).toEqual({ status: "signed-out", user: null });
});

test("sign out clears the hint and stored account fields", async function ({ page }) {
  test.setTimeout(90000);
  await prepare(page, stub({
    user: approvedUser(),
    allowlist: { approved: true, firstName: "Ada" }
  }), { hint: true });
  await page.goto("/");
  await expect(page.locator(".account-open-label")).toHaveText("Account");
  await openAccount(page);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.locator(".account-open-label")).toHaveText("Sign in");
  const stored = await page.evaluate(function () {
    function dump(store) {
      var out = {};
      var i;
      for (i = 0; i < store.length; i++) out[store.key(i)] = store.getItem(store.key(i));
      return out;
    }
    return { local: dump(localStorage), session: dump(sessionStorage), status: window.BGQAuth.status, user: window.BGQAuth.user };
  });
  expect(stored.local["bgq-auth-hint"] == null).toBe(true);
  expect(JSON.stringify(stored)).not.toContain(OWN_EMAIL);
  expect(JSON.stringify(stored)).not.toContain("user-1");
  expect(stored.status).toBe("signed-out");
  expect(stored.user).toBeNull();
});

test("Escape closes the dialog and returns focus", async function ({ page }) {
  test.setTimeout(90000);
  await prepare(page, stub());
  for (const target of PAGES) {
    await page.goto(target.path);
    await page.locator("#account-open").focus();
    await openAccount(page);
    const text = await page.locator("#account-dialog").innerText();
    expect(text).not.toContain(OTHER_EMAIL);
    await page.keyboard.press("Escape");
    await expect(page.locator("#account-dialog")).toBeHidden();
    await expect(page.locator("#account-open")).toBeFocused();
  }
});

test("the header stays on one line at phone and desktop widths", async function ({ page }) {
  test.setTimeout(90000);
  await prepare(page, stub());
  for (const target of PAGES) {
    await page.goto(target.path);
    for (const width of [360, 390, 768, 1280]) {
      await page.setViewportSize({ width: width, height: 800 });
      const row = await page.evaluate(function () {
        var actions = document.querySelector(".header-actions");
        var buttons = Array.prototype.map.call(actions.querySelectorAll(":scope > a, :scope > button"), function (el) {
          return el.getBoundingClientRect().top;
        });
        return {
          scroll: document.documentElement.scrollWidth,
          inner: window.innerWidth,
          actionScroll: actions.scrollWidth,
          actionClient: actions.clientWidth,
          tops: buttons,
          headerH: document.querySelector("header").getBoundingClientRect().height
        };
      });
      expect(row.scroll, target.name + " " + width).toBeLessThanOrEqual(row.inner + 1);
      expect(row.actionScroll, target.name + " " + width).toBeLessThanOrEqual(row.actionClient + 1);
      expect(row.headerH, target.name + " " + width).toBeLessThanOrEqual(80);
      const top = row.tops[0];
      row.tops.forEach(function (value) {
        expect(Math.abs(value - top), target.name + " " + width).toBeLessThanOrEqual(1);
      });
    }
  }
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/");
  await openAccount(page);
  const box = await page.locator("#account-dialog").boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(-1);
  expect(box.x + box.width).toBeLessThanOrEqual(321);
  const google = await page.getByRole("button", { name: "Continue with Google" }).boundingBox();
  expect(google.height).toBeGreaterThanOrEqual(44);
});

test("all four themes keep the dialog readable", async function ({ page }, testInfo) {
  test.setTimeout(120000);
  await prepare(page, stub({
    nextUser: approvedUser(),
    allowlist: null
  }));
  await page.goto("/");
  fs.mkdirSync(shotDir, { recursive: true });
  const project = testInfo.project.name;
  async function contrast(fgSelector, bgSelector) {
    return page.evaluate(function (sel) {
      function parse(color) {
        var match = String(color || "").match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
        if (!match) return [0, 0, 0];
        return [Number(match[1]), Number(match[2]), Number(match[3])];
      }
      function channel(value) {
        var x = value / 255;
        return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
      }
      function lum(rgb) {
        return 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
      }
      var fg = parse(getComputedStyle(document.querySelector(sel.fg)).color);
      var bg = parse(getComputedStyle(document.querySelector(sel.bg)).backgroundColor);
      var lighter = Math.max(lum(fg), lum(bg));
      var darker = Math.min(lum(fg), lum(bg));
      return (lighter + 0.05) / (darker + 0.05);
    }, { fg: fgSelector, bg: bgSelector });
  }
  async function redact() {
    await page.evaluate(function () {
      var root = document.getElementById("account-dialog");
      var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      var node;
      while ((node = walker.nextNode())) {
        if (node.nodeValue && node.nodeValue.indexOf("@") !== -1) {
          node.nodeValue = node.nodeValue.replace(/\S+@\S+/g, "your email");
        }
      }
    });
  }
  async function shoot(state) {
    await redact();
    const text = await page.locator("#account-dialog").innerText();
    expect(text).not.toContain("@");
    await page.locator("#account-dialog").screenshot({
      path: path.join(shotDir, project + "-" + state + ".png"),
      animations: "disabled"
    });
  }

  await openAccount(page);
  for (const theme of ["classic", "dark", "darkwood", "neongrid"]) {
    await page.evaluate(function (name) {
      document.documentElement.setAttribute("data-theme", name);
    }, theme);
    expect(await contrast("#account-title", "#account-dialog")).toBeGreaterThanOrEqual(4.5);
    expect(await contrast(".account-primary", ".account-primary")).toBeGreaterThanOrEqual(4.5);
  }
  await page.evaluate(function () { document.documentElement.setAttribute("data-theme", "classic"); });
  await shoot("signed-out");

  await page.getByRole("button", { name: "Continue with Google" }).click();
  await expect(page.locator("#account-title")).toHaveText("Waiting for Cody to approve you");
  await shoot("pending");

  await page.evaluate(function () {
    window.__fbStub.allowlist = { approved: true, firstName: "Ada" };
  });
  await page.getByRole("button", { name: "Check again" }).click();
  await expect(page.locator("#account-dialog")).toContainText("You're approved.");
  await shoot("approved");

  await page.getByRole("button", { name: "Sign out" }).click();
  await page.locator("#account-email").fill("me@example.test");
  await page.locator("#account-password").fill("longenough");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.locator("#account-title")).toHaveText("Check your email");
  await shoot("needs-verify");
});
