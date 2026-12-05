import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { expect, test } from "@playwright/test";

const stubDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "fixtures/firebase-stub");
const ARTIFACTS = "/opt/cursor/artifacts";
const OWN_EMAIL = "me@example.test";
const NIA_EMAIL = "nia@example.test";
const ZEEK_EMAIL = "zeek@example.test";

function stub(extra) {
  return Object.assign({
    user: null,
    nextUser: null,
    allowlist: null,
    profile: null,
    shelves: {},
    giftLists: {},
    giftClaims: {},
    errors: {},
    log: []
  }, extra || {});
}

function approvedUser(extra) {
  return Object.assign({
    uid: "user-1",
    email: OWN_EMAIL,
    emailVerified: true,
    displayName: "Mina Example"
  }, extra || {});
}

async function prepare(page, initial, options) {
  const leaks = [];
  const sdkHits = [];
  const flags = { blockSdk: false };
  page.__leaks = leaks;
  page.__sdkHits = sdkHits;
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

function logOf(page, fn) {
  return page.evaluate(function (name) {
    return (window.__fbStub.log || []).filter(function (entry) { return entry.fn === name; });
  }, fn);
}

async function become(page, person) {
  await page.evaluate(function (next) {
    window.__fbStub.user = {
      uid: next.uid,
      email: next.email,
      emailVerified: true,
      displayName: next.firstName
    };
    window.__fbStub.allowlist = { approved: true, firstName: next.firstName };
    window.__fbStub.profile = { firstName: next.firstName };
    if (typeof window.__fbStub.onAuth === "function") {
      window.__fbStub.onAuth({
        uid: next.uid,
        email: next.email,
        emailVerified: true,
        displayName: next.firstName,
        reload: function () { return Promise.resolve(); },
        getIdToken: function () { return Promise.resolve("1"); }
      });
    }
  }, person);
}

async function shot(page, file) {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  await page.locator(".gifts-page").screenshot({ path: path.join(ARTIFACTS, file), animations: "disabled" });
}

async function setTheme(page, name) {
  await page.evaluate(function (theme) {
    document.documentElement.setAttribute("data-theme", theme);
  }, name);
}

test.afterEach(async function ({ page }) {
  expect(page.__leaks || []).toEqual([]);
  expect(page.__errors || []).toEqual([]);
});

test("signed-out visitors cannot open gift lists", async function ({ page }) {
  test.setTimeout(60000);
  await prepare(page, stub());
  await page.goto("/#/");
  await page.waitForTimeout(1700);
  expect(page.__sdkHits).toEqual([]);
  await expect(page.locator(".all-games-bar a.gifts-entry")).toHaveCount(0);
  await page.goto("/#/gifts");
  await expect(page.locator("#gifts-gate")).toContainText("Gift lists are for friends Cody has approved.");
  await expect(page.locator("#gifts-gate").getByRole("button", { name: "Sign in" })).toBeVisible();
  await expect(page.locator("#gifts-search")).toHaveCount(0);
  await expect(page.locator(".all-games-bar a.gifts-entry")).toHaveCount(0);
  expect(await logOf(page, "getDocs")).toEqual([]);
  await page.locator("#gifts-gate").getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator("#account-dialog")).toBeVisible();
});

test("a pending friend sees the waiting note and no list query", async function ({ page }) {
  test.setTimeout(60000);
  await prepare(page, stub({
    user: approvedUser(),
    allowlist: null
  }), { hint: true });
  await page.goto("/#/gifts");
  await expect(page.locator("#gifts-gate")).toContainText("Waiting for Cody to approve you.");
  await expect(page.locator("#gifts-search")).toHaveCount(0);
  await expect(page.locator(".all-games-bar a.gifts-entry")).toHaveCount(0);
  expect(await logOf(page, "getDocs")).toEqual([]);
});

test("an unverified account cannot open gift lists", async function ({ page }) {
  test.setTimeout(60000);
  await prepare(page, stub({
    user: approvedUser({ emailVerified: false }),
    allowlist: { approved: true, firstName: "Mina" }
  }), { hint: true });
  await page.goto("/#/gifts");
  await expect(page.locator("#gifts-gate")).toContainText("Verify your email before using gift lists.");
  await expect(page.locator("#gifts-search")).toHaveCount(0);
  await expect(page.locator(".gifts-claim-label")).toHaveCount(0);
  expect(await logOf(page, "getDocs")).toEqual([]);
});

test("approved friends edit a list, claim it, and hide claims from the owner", async function ({ page }, testInfo) {
  test.setTimeout(120000);
  const width = testInfo.project.name === "phone" ? 390 : 1280;
  await page.setViewportSize({ width: width, height: width === 390 ? 844 : 800 });
  await prepare(page, stub({
    user: approvedUser(),
    allowlist: { approved: true, firstName: "Mina" },
    profile: { firstName: "Mina" },
    shelves: {
      "user-2": { firstName: "Nia", owned: [], custom: [] },
      "user-3": { firstName: "Zeek", owned: [], custom: [] }
    }
  }), { hint: true });
  await page.goto("/#/gifts");
  await expect(page.locator(".all-games-bar a.gifts-entry")).toHaveText("Gift lists");
  await expect(page.locator(".all-games-bar a.gifts-entry")).toHaveAttribute("aria-current", "page");
  await expect(page.locator("h2", { hasText: "Mina's list" })).toBeVisible();
  await expect(page.locator(".gifts-empty")).toContainText("You haven't added anything yet.");
  await expect(page.locator("a.gifts-person", { hasText: "Nia" })).toContainText("No list yet");
  await page.locator("a.gifts-person", { hasText: "Nia" }).click();
  await expect(page.locator(".gifts-empty")).toHaveText("This friend hasn't made a list yet.");
  expect((await logOf(page, "getDocs")).filter(function (entry) { return entry.col === "giftClaims"; })).toEqual([]);
  await page.locator("a.gifts-back").click();
  await expect(page.locator("#gifts-search")).toBeVisible();

  await page.locator("#gifts-search").fill("azul");
  await expect(page.locator(".gifts-result button", { hasText: "Add" }).first()).toBeVisible();
  await page.locator(".gifts-result button", { hasText: "Add" }).first().click();
  await expect(page.locator(".gifts-status")).toHaveText("Saved.");
  const created = await logOf(page, "setDoc");
  expect(created).toHaveLength(1);
  expect(created[0].col).toBe("giftLists");
  expect(created[0].data.firstName).toBe("Mina");
  expect(created[0].data.createdAt).toEqual({ _serverTimestamp: true });
  expect(created[0].data.items && Object.keys(created[0].data.items).length).toBe(1);
  const catalogItem = Object.values(created[0].data.items)[0];
  expect(catalogItem.bggId).toBeGreaterThan(0);
  expect(catalogItem.slug).toBeTruthy();
  expect(catalogItem.claimerUid).toBeUndefined();

  await page.locator("#gifts-custom-name").fill("Spare meeples box");
  await page.getByRole("button", { name: "Add custom wish" }).click();
  await expect.poll(async function () { return (await logOf(page, "updateDoc")).length; }).toBe(1);
  await expect(page.locator(".gifts-custom")).toHaveText("Spare meeples box");
  const note = page.locator(".gifts-row", { hasText: "Spare meeples box" }).locator("input");
  await note.fill("the wooden one");
  await expect.poll(async function () { return (await logOf(page, "updateDoc")).length; }).toBe(2);
  await expect(page.locator(".gifts-status")).toHaveText("Saved.");
  const saved = await logOf(page, "updateDoc");
  const notes = Object.values(saved[1].data.items).map(function (item) { return item.note || ""; });
  expect(notes).toContain("the wooden one");
  await expect(page.locator(".gifts-items a.card").first()).toHaveAttribute("href", /\/game\//);
  await expect(page.locator(".gifts-claim-label")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Claim", exact: true })).toHaveCount(0);
  await expect(page.locator("#gifts-page")).not.toContainText("Claimed");
  const lists = (await logOf(page, "getDocs")).filter(function (entry) { return entry.col === "giftLists"; });
  expect(lists.length).toBeGreaterThan(0);
  expect(lists.every(function (entry) { return entry.limit <= 50; })).toBe(true);
  const box = await page.evaluate(function () {
    var button = document.querySelector("#gifts-page button");
    return {
      scroll: document.documentElement.scrollWidth,
      inner: window.innerWidth,
      navScroll: document.querySelector(".all-games-bar").scrollWidth,
      navClient: document.querySelector(".all-games-bar").clientWidth,
      button: button ? button.getBoundingClientRect().height : 0
    };
  });
  expect(box.scroll).toBeLessThanOrEqual(box.inner + 1);
  expect(box.navScroll).toBeLessThanOrEqual(box.navClient + 1);
  expect(box.button).toBeGreaterThanOrEqual(44);

  await setTheme(page, "classic");
  await shot(page, "gifts-owner-light-" + width + ".png");
  await setTheme(page, "dark");
  await shot(page, "gifts-owner-dark-" + width + ".png");
  for (const theme of ["classic", "dark", "darkwood", "neongrid"]) {
    await setTheme(page, theme);
    const ratio = await page.evaluate(function () {
      function parse(color) {
        var match = String(color || "").match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
        if (!match) return [255, 255, 255];
        return [Number(match[1]), Number(match[2]), Number(match[3])];
      }
      function channel(value) {
        var x = value / 255;
        return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
      }
      function lum(rgb) {
        return 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
      }
      var fg = parse(getComputedStyle(document.querySelector(".gifts-page h1")).color);
      var bg = parse(getComputedStyle(document.body).backgroundColor);
      var lighter = Math.max(lum(fg), lum(bg));
      var darker = Math.min(lum(fg), lum(bg));
      return (lighter + 0.05) / (darker + 0.05);
    });
    expect(ratio, theme).toBeGreaterThanOrEqual(4.5);
  }
  await setTheme(page, "classic");

  await become(page, { uid: "user-2", email: NIA_EMAIL, firstName: "Nia" });
  await page.evaluate(function () { window.location.hash = "#/gifts/user-1"; });
  await expect(page.locator("h2", { hasText: "Mina's list" })).toBeVisible();
  await expect(page.locator(".gifts-note")).toHaveText("the wooden one");
  await expect(page.locator(".gifts-items a.card").first()).toBeVisible();
  await page.getByRole("button", { name: "Claim", exact: true }).first().click();
  await expect(page.locator(".gifts-claim-label").first()).toHaveText("You claimed this");
  await expect(page.locator(".gifts-status")).toHaveText("You claimed this.");
  const claimWrite = (await logOf(page, "setDoc")).filter(function (entry) { return entry.col === "giftClaims"; }).pop();
  expect(claimWrite.id).toBe("user-1");
  expect(claimWrite.data.claimerUid).toBe("user-2");
  expect(claimWrite.subId).toBeTruthy();

  await become(page, { uid: "user-3", email: ZEEK_EMAIL, firstName: "Zeek" });
  await expect(page.locator(".gifts-claim-label").first()).toHaveText("Claimed");
  await expect(page.locator("#gifts-page")).not.toContainText("Nia");
  await expect(page.locator("#gifts-page")).not.toContainText("You claimed");
  await expect(page.locator("#gifts-page")).not.toContainText("user-2");
  await expect(page.getByRole("button", { name: "Unclaim" })).toHaveCount(0);
  const claimReads = (await logOf(page, "getDocs")).filter(function (entry) { return entry.col === "giftClaims"; });
  expect(claimReads.length).toBeGreaterThan(0);
  expect(claimReads.every(function (entry) { return entry.limit <= 200 && entry.parentId === "user-1"; })).toBe(true);
  if (width === 1280) await shot(page, "gifts-claim-light-1280.png");
  else {
    await setTheme(page, "dark");
    await shot(page, "gifts-claim-dark-390.png");
    await setTheme(page, "classic");
  }

  await become(page, { uid: "user-2", email: NIA_EMAIL, firstName: "Nia" });
  await expect(page.locator(".gifts-claim-label").first()).toHaveText("You claimed this");
  await page.getByRole("button", { name: "Unclaim" }).click();
  await expect(page.locator(".gifts-status")).toHaveText("Claim removed.");
  await expect(page.locator(".gifts-claim-label")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Claim", exact: true }).first()).toBeVisible();

  await become(page, { uid: "user-3", email: ZEEK_EMAIL, firstName: "Zeek" });
  await expect(page.getByRole("button", { name: "Claim", exact: true }).first()).toBeVisible();
  await page.evaluate(function (claim) {
    var bucket = window.__fbStub.giftClaims[claim.listId] || (window.__fbStub.giftClaims[claim.listId] = {});
    bucket[claim.itemId] = {
      claimerUid: "user-2",
      createdAt: { _serverTimestamp: true },
      updatedAt: { _serverTimestamp: true }
    };
  }, { listId: "user-1", itemId: claimWrite.subId });
  await page.getByRole("button", { name: "Claim", exact: true }).first().click();
  await expect(page.locator(".gifts-status")).toHaveText("Someone else claimed that.");
  await expect(page.locator(".gifts-claim-label").first()).toHaveText("Claimed");
  await expect(page.locator("#gifts-page")).not.toContainText("Nia");

  const customId = await page.evaluate(function () {
    var list = window.__fbStub.giftLists["user-1"];
    var items = list && list.items ? list.items : {};
    return Object.keys(items).filter(function (id) { return items[id] && items[id].name === "Spare meeples box"; })[0] || "";
  });
  expect(customId).toBeTruthy();
  await page.evaluate(function () { window.__fbStub.errors.setDocClaim = "permission-denied"; });
  await page.getByRole("button", { name: "Claim", exact: true }).click();
  await expect(page.locator(".gifts-status")).toHaveText("Gift lists aren't switched on yet. Please try again later.");
  await page.evaluate(function (itemId) {
    var bucket = window.__fbStub.giftClaims["user-1"] || (window.__fbStub.giftClaims["user-1"] = {});
    bucket[itemId] = {
      claimerUid: "user-2",
      createdAt: { _serverTimestamp: true },
      updatedAt: { _serverTimestamp: true }
    };
  }, customId);
  await page.getByRole("button", { name: "Claim", exact: true }).click();
  await expect(page.locator(".gifts-status")).toHaveText("Someone else already claimed that");
  await expect(page.locator(".gifts-row", { hasText: "Spare meeples box" }).locator(".gifts-claim-label")).toHaveText("Claimed");
  await expect(page.locator("#gifts-page")).not.toContainText("Nia");
  await expect(page.locator("#gifts-page")).not.toContainText("user-2");
  const deniedReads = await logOf(page, "getDoc");
  expect(deniedReads.some(function (entry) {
    return String(entry.path || "").indexOf("giftClaims/user-1/items/" + customId) !== -1;
  })).toBe(true);
  await page.evaluate(function () { delete window.__fbStub.errors.setDocClaim; });

  await page.evaluate(function () { window.__fbStub.log = []; });
  await become(page, { uid: "user-1", email: OWN_EMAIL, firstName: "Mina" });
  await expect(page.locator("#gifts-search")).toBeVisible();
  await expect(page.locator(".gifts-custom")).toHaveText("Spare meeples box");
  await expect(page.locator(".gifts-claim-label")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Claim", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Unclaim" })).toHaveCount(0);
  await expect(page.locator("#gifts-page")).not.toContainText("Claimed");
  await expect(page.locator("#gifts-page")).not.toContainText("You claimed");
  const ownerDocs = await logOf(page, "getDocs");
  const ownerGets = await logOf(page, "getDoc");
  const ownerSets = await logOf(page, "setDoc");
  const ownerDeletes = await logOf(page, "deleteDoc");
  function claims(entries) {
    return entries.filter(function (entry) {
      return entry.col === "giftClaims" || String(entry.path || "").indexOf("giftClaims") !== -1;
    });
  }
  expect(claims(ownerDocs)).toEqual([]);
  expect(claims(ownerGets)).toEqual([]);
  expect(claims(ownerSets)).toEqual([]);
  expect(claims(ownerDeletes)).toEqual([]);
});
