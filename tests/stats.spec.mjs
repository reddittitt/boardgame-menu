import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { expect, test } from "@playwright/test";

const stubDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "fixtures/firebase-stub");
const ARTIFACTS = "/opt/cursor/artifacts";
const OWN_EMAIL = "me@example.test";
const OTHER_EMAIL = "other@example.test";
const OWNER_NAMES = ["Cody", "Zeek", "Tim", "John", "Ryan", "Andrew"];

function stub(extra) {
  return Object.assign({
    user: null,
    nextUser: null,
    allowlist: null,
    profile: null,
    shelves: {},
    stats: {},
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

function fakeDoc() {
  return {
    asOf: "2000-01-01",
    plays: {
      playLogs: 2,
      aliasesApplied: [{
        fromBggId: 270239,
        toBggId: 438924,
        playsMoved: 0,
        reason: "Moonrakers plays count toward Moonrakers: Titan Edition"
      }],
      games: [{ bggId: 13, plays: 2, lastPlayed: "2000-01-02" }]
    },
    spend: {
      currency: "USD",
      games: [
        { bggId: 13, name: "Catan", price: 1, acquired: "2000-01-01" },
        { bggId: 13, name: "Catan", price: 1, acquired: "2000-06-01" },
        { name: "Sample loose", price: 1 }
      ]
    },
    createdAt: { _serverTimestamp: true },
    updatedAt: { _serverTimestamp: true }
  };
}

function otherDoc() {
  const doc = fakeDoc();
  doc.spend.games = [{ name: "OTHERPRIVATE", price: 9, acquired: "1999-01-01" }];
  return doc;
}

async function prepare(page, initial, options) {
  const leaks = [];
  const sdkHits = [];
  const statsFiles = [];
  const flags = { blockSdk: false };
  page.__leaks = leaks;
  page.__sdkHits = sdkHits;
  page.__statsFiles = statsFiles;
  page.__errors = [];
  page.on("pageerror", function (err) { page.__errors.push(String(err)); });
  page.on("request", function (req) {
    if (/\/data\/stats|stats-.*\.json/i.test(req.url())) statsFiles.push(req.url());
  });
  await page.addInitScript(function (state) {
    window.__fbStub = state;
  }, initial);
  if (options && options.hint) {
    await page.addInitScript(function () {
      localStorage.setItem("bgq-auth-hint", "1");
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
  await page.route(/https:\/\/boardgamegeek\.com\//, function (route) { return route.abort(); });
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

function logOf(page, fn) {
  return page.evaluate(function (name) {
    return (window.__fbStub.log || []).filter(function (entry) { return entry.fn === name; });
  }, fn);
}

async function shot(page, file) {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  await page.screenshot({ path: path.join(ARTIFACTS, file), animations: "disabled" });
}

async function setTheme(page, name) {
  await page.evaluate(function (theme) {
    document.documentElement.setAttribute("data-theme", theme);
  }, name);
}

async function textWithoutLinks(page, selector) {
  return page.locator(selector).evaluate(function (root) {
    var clone = root.cloneNode(true);
    Array.prototype.forEach.call(clone.querySelectorAll("a"), function (link) { link.remove(); });
    return clone.innerText || "";
  });
}

function assertNoOwners(text) {
  for (const name of OWNER_NAMES) {
    expect(text, name).not.toMatch(new RegExp("\\b" + name + "\\b"));
  }
}

async function noPageOverflow(page) {
  const box = await page.evaluate(function () {
    return {
      scroll: document.documentElement.scrollWidth,
      inner: window.innerWidth
    };
  });
  expect(box.scroll).toBeLessThanOrEqual(box.inner + 1);
}

test.afterEach(async function ({ page }) {
  expect(page.__leaks || []).toEqual([]);
  expect(page.__errors || []).toEqual([]);
  expect(page.__statsFiles || []).toEqual([]);
});

test("signed-out stats stay behind the gate", async function ({ page }, testInfo) {
  test.setTimeout(60000);
  await prepare(page, stub());
  await page.goto("/#/");
  await page.waitForTimeout(1700);
  expect(page.__sdkHits).toEqual([]);
  await expect(page.locator(".all-games-bar a.stats-entry")).toHaveCount(0);
  await page.goto("/#/stats");
  await expect(page.locator("#stats-gate")).toContainText("Stats are for friends Cody has approved.");
  await expect(page.locator("#stats-gate").getByRole("button", { name: "Sign in" })).toBeVisible();
  await expect(page.locator("#stats-profile")).toHaveCount(0);
  await expect(page.locator(".all-games-bar a.stats-entry")).toHaveCount(0);
  expect(await logOf(page, "getDoc")).toEqual([]);
  expect(page.__sdkHits).toEqual([]);
  const width = testInfo.project.name === "phone" ? "390" : "1280";
  await shot(page, "stats-gate-light-" + width + ".png");
  await setTheme(page, "dark");
  await shot(page, "stats-gate-dark-" + width + ".png");
  await page.locator("#stats-gate").getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator("#account-dialog")).toBeVisible();
});

test("a pending friend sees the waiting note and no stats query", async function ({ page }) {
  test.setTimeout(60000);
  await prepare(page, stub({
    user: approvedUser(),
    allowlist: null
  }), { hint: true });
  await page.goto("/#/stats");
  await expect(page.locator("#stats-gate")).toContainText("Waiting for Cody to approve you.");
  await expect(page.locator("#stats-import-file")).toHaveCount(0);
  await expect(page.locator(".all-games-bar a.stats-entry")).toHaveCount(0);
  const reads = await logOf(page, "getDoc");
  expect(reads.filter(function (entry) { return entry.col === "stats"; })).toEqual([]);
});

test("an approved friend with no import sees the catalog profile only", async function ({ page }, testInfo) {
  test.setTimeout(90000);
  await prepare(page, stub({
    user: approvedUser(),
    allowlist: { approved: true, firstName: "Mina" }
  }), { hint: true });
  await page.goto("/#/stats");
  await expect(page.locator("#stats-page h1")).toHaveText("Stats");
  await expect(page.locator("#stats-profile")).toContainText("Collection at a glance");
  await expect(page.locator("#stats-profile")).toContainText("preordered");
  await expect(page.locator("#stats-plays, #stats-spend, #stats-shame")).toHaveCount(0);
  await expect(page.locator("#stats-empty")).toHaveText("No play or spend data imported yet.");
  await expect(page.locator("label[for='stats-import-file']")).toHaveText("Import my plays and prices");
  await expect(page.locator(".all-games-bar a.stats-entry")).toHaveCount(0);
  await expect(page.locator(".all-games-bar")).not.toContainText("Stats");
  assertNoOwners(await textWithoutLinks(page, "#stats-profile"));
  await page.getByRole("button", { name: "My games", exact: true }).click();
  await expect(page).toHaveURL(/#\/stats\?collection=mine/);
  await expect(page.locator("button[data-collection='mine']")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#stats-import-file").focus();
  await expect(page.locator("#stats-import-file")).toBeFocused();
  const link = page.locator("#stats-profile a").first();
  await link.focus();
  await expect(link).toBeFocused();
  await noPageOverflow(page);
  const width = testInfo.project.name === "phone" ? "390" : "1280";
  await page.locator("#stats-page h1").scrollIntoViewIfNeeded();
  await shot(page, "stats-profile-light-" + width + ".png");
  await setTheme(page, "dark");
  await shot(page, "stats-profile-dark-" + width + ".png");
  const stored = await page.evaluate(function () {
    return JSON.stringify(localStorage) + JSON.stringify(sessionStorage);
  });
  expect(stored).not.toContain("playLogs");
});

test("imported plays, spend, and the shelf of shame render from the owner's document", async function ({ page }, testInfo) {
  test.setTimeout(90000);
  await prepare(page, stub({
    user: approvedUser(),
    allowlist: { approved: true, firstName: "Mina" },
    stats: { "user-1": fakeDoc(), "user-2": otherDoc() }
  }), { hint: true });
  await page.goto("/#/stats");
  await expect(page.locator("#stats-plays")).toContainText("2 plays.");
  await expect(page.locator("#stats-plays")).toContainText("Catan");
  await expect(page.locator("#stats-plays")).toContainText("Jan 2, 2000");
  await expect(page.locator("#stats-spend")).toContainText("$3.00 total");
  await expect(page.locator("#stats-spend")).toContainText("2000");
  await expect(page.locator("#stats-spend")).toContainText("$2.00");
  await expect(page.locator("#stats-spend")).toContainText("Date unknown");
  await expect(page.locator("#stats-spend")).toContainText("2 purchases");
  await expect(page.locator("#stats-spend")).toContainText("Sample loose");
  await expect(page.locator("#stats-spend")).toContainText("Not on BGQuick's catalog yet");
  await expect(page.locator("#stats-spend")).toContainText("Prices exclude shipping and tax.");
  await expect(page.locator("#stats-shame")).toContainText("Shelf of shame");
  await expect(page.locator("#stats-shame")).toContainText("Owned games with no plays logged in BG Stats / BoardGameGeek.");
  await page.locator("#stats-shame summary").click();
  await expect(page.locator("#stats-shame")).toContainText("Azul");
  await expect(page.locator("#stats-shame").getByRole("link", { name: "Catan", exact: true })).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText("OTHERPRIVATE");
  await expect(page.locator("body")).not.toContainText("FAKE");
  const reads = await logOf(page, "getDoc");
  const statsReads = reads.filter(function (entry) { return entry.col === "stats"; });
  expect(statsReads.length).toBeGreaterThan(0);
  expect(statsReads.every(function (entry) { return entry.id === "user-1"; })).toBe(true);
  assertNoOwners(await textWithoutLinks(page, "#stats-private"));
  await noPageOverflow(page);
  const width = testInfo.project.name === "phone" ? "390" : "1280";
  await page.locator("#stats-plays").scrollIntoViewIfNeeded();
  await shot(page, "stats-private-light-" + width + ".png");
  await setTheme(page, "dark");
  await shot(page, "stats-private-dark-" + width + ".png");
  if (testInfo.project.name === "desktop") {
    for (const theme of ["classic", "dark", "darkwood", "neongrid"]) {
      await setTheme(page, theme);
      for (const view of [320, 360, 390, 768, 1280]) {
        await page.setViewportSize({ width: view, height: 800 });
        await noPageOverflow(page);
      }
    }
  }
  const stored = await page.evaluate(function () {
    return JSON.stringify(localStorage) + JSON.stringify(sessionStorage);
  });
  expect(stored).not.toContain("Sample loose");
  expect(stored).not.toContain("2000-01-02");
});

test("import writes only after confirm, and Saved waits for the re-read", async function ({ page }) {
  test.setTimeout(90000);
  await prepare(page, stub({
    user: approvedUser(),
    allowlist: { approved: true, firstName: "Mina" }
  }), { hint: true });
  await page.goto("/#/stats");
  await expect(page.locator("#stats-empty")).toBeVisible();
  const file = {
    asOf: "2000-01-01",
    plays: {
      playLogs: 2,
      aliasesApplied: [{
        fromBggId: 270239,
        toBggId: 438924,
        playsMoved: 0,
        reason: "Moonrakers plays count toward Moonrakers: Titan Edition"
      }],
      games: [{ bggId: 13, plays: 2, lastPlayed: "2000-01-02" }]
    },
    spend: {
      currency: "USD",
      games: [{ bggId: 13, name: "Catan", price: 1, acquired: "2000-01-01" }]
    }
  };
  await page.locator("#stats-import-file").setInputFiles({
    name: "stats-import.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(file))
  });
  await expect(page.locator("#stats-preview")).toContainText("2 play logs");
  await expect(page.locator("#stats-preview")).toContainText("1 game with logged plays");
  await expect(page.locator("#stats-preview")).toContainText("1 spend row");
  await expect(page.locator("#stats-preview")).toContainText("$1.00 total");
  await expect(page.locator("#stats-preview")).toContainText("Saving replaces");
  await expect(page.locator("#stats-preview")).not.toContainText("Catan");
  expect(await logOf(page, "setDoc")).toEqual([]);
  await page.evaluate(function () {
    window.__fbStub.hold = {
      setDoc: new Promise(function (resolve) { window.__fbReleaseSetDoc = resolve; })
    };
  });
  await page.locator("#stats-import-confirm").click();
  await expect.poll(async function () { return (await logOf(page, "setDoc")).length; }).toBe(1);
  await expect(page.locator("#stats-status")).not.toHaveText("Saved.");
  const pending = await logOf(page, "setDoc");
  expect(pending[0].path).toBe("stats/user-1");
  expect(pending[0].data.asOf).toBe("2000-01-01");
  expect(pending[0].data.plays.games[0].bggId).toBe(13);
  expect(pending[0].data.createdAt).toEqual({ _serverTimestamp: true });
  expect(pending[0].data.updatedAt).toEqual({ _serverTimestamp: true });
  await page.evaluate(function () { window.__fbReleaseSetDoc(); });
  await expect(page.locator("#stats-status")).toHaveText("Saved.");
  await expect(page.locator("#stats-spend")).toContainText("$1.00 total");
  await page.locator("#stats-remove").click();
  await page.locator("#stats-remove-confirm").click();
  await expect(page.locator("#stats-empty")).toHaveText("No play or spend data imported yet.");
  await expect(page.locator("#stats-plays")).toHaveCount(0);
  const removed = await logOf(page, "deleteDoc");
  expect(removed.length).toBe(1);
  expect(removed[0].path).toBe("stats/user-1");
});

test("a rejected import does not say Saved and leaves the previous data", async function ({ page }) {
  test.setTimeout(90000);
  await prepare(page, stub({
    user: approvedUser(),
    allowlist: { approved: true, firstName: "Mina" },
    stats: { "user-1": fakeDoc() }
  }), { hint: true });
  await page.goto("/#/stats");
  await expect(page.locator("#stats-spend")).toContainText("$3.00 total");
  await page.evaluate(function () { window.__fbStub.errors.setDoc = "permission-denied"; });
  const file = {
    asOf: "2000-01-01",
    plays: { playLogs: 1, aliasesApplied: [], games: [{ bggId: 13, plays: 9, lastPlayed: "2000-01-02" }] },
    spend: { currency: "USD", games: [{ bggId: 13, name: "Catan", price: 4, acquired: "2000-01-01" }] }
  };
  await page.locator("#stats-import-file").setInputFiles({
    name: "stats-import.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(file))
  });
  await page.locator("#stats-import-confirm").click();
  await expect(page.locator("#stats-status")).toHaveText("Stats aren't switched on yet. Please try again later.");
  await expect(page.locator("#stats-status")).not.toHaveText("Saved.");
  await expect(page.locator("#stats-spend")).toContainText("$3.00 total");
  await expect(page.locator("#stats-plays")).toContainText("2 plays.");
  await expect(page.locator("body")).not.toContainText("permission-denied");
});
