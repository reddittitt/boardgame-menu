import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { expect, test } from "@playwright/test";

const stubDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "fixtures/firebase-stub");
const shotDir = "/tmp/bgq-shelves";
const OWN_EMAIL = "me@example.test";
const OTHER_EMAIL = "other@example.test";
const JUNK = "JUNKMARKER" + "y".repeat(5000);

function stub(extra) {
  return Object.assign({
    user: null,
    nextUser: null,
    allowlist: null,
    profile: null,
    shelves: {},
    errors: {},
    log: [],
    otherEmail: OTHER_EMAIL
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

async function openMine(page) {
  await page.getByRole("tab", { name: "My shelf" }).click();
  await expect(page.locator("#shelves-mine-search")).toBeVisible();
}

test.afterEach(async function ({ page }) {
  expect(page.__leaks || []).toEqual([]);
  expect(page.__errors || []).toEqual([]);
});

test("signed-out shelves explain themselves and other pages skip the SDK", async function ({ page }) {
  test.setTimeout(45000);
  await prepare(page, stub());
  await page.goto("/#/");
  await page.waitForTimeout(1700);
  expect(page.__sdkHits).toEqual([]);
  await expect(page.locator(".all-games-bar a.shelves-entry")).toHaveCount(0);
  await page.goto("/#/shelves");
  await expect(page.locator(".shelves-page")).toContainText("Shelves are for friends Cody has approved.");
  await expect(page.locator(".shelves-page").getByRole("button", { name: "Sign in" })).toBeVisible();
  await expect(page.getByRole("tab")).toHaveCount(0);
  await expect.poll(function () { return page.__sdkHits.length; }).toBeGreaterThan(0);
  await page.locator(".shelves-page").getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator("#account-dialog")).toBeVisible();
  await expect(page.locator("#account-dialog")).toContainText("Continue with Google");
});

test("a pending friend sees the waiting note and no shelf", async function ({ page }) {
  test.setTimeout(45000);
  await prepare(page, stub({
    user: approvedUser(),
    allowlist: null
  }), { hint: true });
  await page.goto("/#/shelves");
  await expect(page.locator(".shelves-page")).toContainText("Waiting for Cody to approve you.");
  await expect(page.getByRole("tab")).toHaveCount(0);
  await expect(page.locator("#shelves-mine-search")).toHaveCount(0);
  await expect(page.locator(".all-games-bar a.shelves-entry")).toHaveCount(0);
  expect(await logOf(page, "getDocs")).toEqual([]);
});

test("rapid adds become one write, then a rejection rolls the shelf back", async function ({ page }) {
  test.setTimeout(60000);
  await prepare(page, stub({
    user: approvedUser(),
    allowlist: { approved: true, firstName: "Mina" }
  }), { hint: true });
  await page.goto("/#/shelves");
  await openMine(page);
  await page.locator("#shelves-mine-search").fill("a");
  await expect.poll(async function () {
    return page.locator(".shelves-result button", { hasText: "Add" }).count();
  }).toBeGreaterThan(2);

  await page.evaluate(function () {
    window.__fbStub.hold = {
      setDoc: new Promise(function (resolve) { window.__fbReleaseSetDoc = resolve; })
    };
  });
  await page.evaluate(function () {
    var buttons = Array.prototype.filter.call(document.querySelectorAll(".shelves-result button"), function (button) {
      return button.textContent === "Add";
    });
    buttons[0].click();
    buttons[1].click();
    buttons[2].click();
  });
  await expect.poll(async function () { return (await logOf(page, "setDoc")).length; }).toBe(1);
  await expect(page.locator(".shelves-status")).not.toHaveText("Saved.");
  const pending = await logOf(page, "setDoc");
  expect(pending[0].data.owned.length).toBe(3);
  expect(pending[0].data.firstName).toBe("Mina");
  expect(pending[0].data.createdAt).toEqual({ _serverTimestamp: true });
  expect(await logOf(page, "updateDoc")).toEqual([]);
  await page.evaluate(function () { window.__fbReleaseSetDoc(); });
  await expect(page.locator(".shelves-status")).toHaveText("Saved.");

  await page.evaluate(function () { window.__fbStub.hold = {}; });
  await page.locator(".shelves-owned button", { hasText: "Remove" }).first().click();
  await expect.poll(async function () { return (await logOf(page, "updateDoc")).length; }).toBe(1);
  const removed = await logOf(page, "updateDoc");
  expect(removed[0].data.owned._op).toBe("arrayRemove");
  expect(removed[0].data.owned.items.length).toBe(1);
  await expect(page.locator(".shelves-status")).toHaveText("Saved.");

  await page.locator("#shelves-custom-input").fill("Picnic game");
  await page.getByRole("button", { name: "Add custom game" }).click();
  await expect(page.locator(".shelves-custom")).toHaveText("Picnic game");
  await expect(page.locator(".shelves-status")).toHaveText("Saved.");
  const customWrites = await logOf(page, "updateDoc");
  await page.locator("#shelves-custom-input").fill("picnic game");
  await page.getByRole("button", { name: "Add custom game" }).click();
  await expect(page.locator(".shelves-status")).toHaveText("That's already on your shelf.");
  expect(await logOf(page, "updateDoc")).toHaveLength(customWrites.length);

  await page.locator("#shelves-custom-input").fill("<img src=x onerror=alert(1)>");
  await page.getByRole("button", { name: "Add custom game" }).click();
  await expect(page.locator(".shelves-custom").last()).toContainText("onerror");
  expect(await page.locator(".shelves-custom img").count()).toBe(0);
  const shown = await page.locator(".shelves-custom").last().innerHTML();
  expect(shown).not.toContain("<img");
  await expect(page.locator(".shelves-status")).toHaveText("Saved.");

  await page.locator("#shelves-custom-input").fill("Azul");
  await page.getByRole("button", { name: "Add custom game" }).click();
  await expect(page.locator(".shelves-status")).toHaveText("Azul is already on BGQuick.");
  await expect(page.locator(".shelves-custom", { hasText: "Azul" })).toHaveCount(0);

  await page.evaluate(function () { window.__fbStub.errors.updateDoc = "permission-denied"; });
  await page.locator(".shelves-owned button", { hasText: "Remove" }).first().click();
  await expect(page.locator(".shelves-status")).toHaveText("Shelves aren't switched on yet. Please try again later.");
  await expect(page.locator(".shelves-status")).not.toContainText("permission-denied");
  await expect(page.locator(".shelves-status")).not.toHaveText("Saved.");

  await page.evaluate(function () { window.__fbStub.errors.updateDoc = "resource-exhausted"; });
  await page.locator(".shelves-owned button", { hasText: "Remove" }).first().click();
  await expect(page.locator(".shelves-status")).toHaveText("BGQuick has hit its free daily limit. Please try again tomorrow.");

  await page.evaluate(function () { window.__fbStub.errors.updateDoc = "unavailable"; });
  await page.locator(".shelves-owned button", { hasText: "Remove" }).first().click();
  await expect(page.locator(".shelves-status")).toHaveText("Can't reach the shelf service. Check your connection.");
  await page.locator("#themeToggle").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("the Whose games seed is one copy for a listed name and hidden for anyone else", async function ({ page }) {
  test.setTimeout(60000);
  await prepare(page, stub({
    user: approvedUser({ displayName: "Zeek Example" }),
    allowlist: { approved: true, firstName: "Zeek" }
  }), { hint: true });
  await page.goto("/#/shelves");
  const before = await page.locator("#games-json").textContent();
  await openMine(page);
  await expect(page.getByRole("button", { name: "Start from my Whose games list" })).toBeVisible();
  const dialogPromise = new Promise(function (resolve) {
    page.once("dialog", async function (dialog) {
      resolve(dialog.message());
      await dialog.accept();
    });
  });
  await page.getByRole("button", { name: "Start from my Whose games list" }).click();
  const message = await dialogPromise;
  const count = Number((message.match(/^Add (\d+) games you're already listed as owning\? You can remove any of them\.$/) || [])[1]);
  expect(count).toBeGreaterThan(0);
  await expect(page.locator(".shelves-status")).toHaveText("Saved.");
  const saved = await logOf(page, "setDoc");
  expect(saved).toHaveLength(1);
  expect(saved[0].data.owned.length).toBe(count);
  expect(saved[0].data.owned).toContain(155255);
  expect(saved[0].data.owned).not.toContain(173346);
  expect(saved[0].data.firstName).toBe("Zeek");
  expect(await logOf(page, "updateDoc")).toEqual([]);
  expect(await page.locator("#games-json").textContent()).toBe(before);
  await expect(page.getByRole("button", { name: "Start from my Whose games list" })).toHaveCount(0);
});

test("a friend who is not on the Whose games list never sees the seed button", async function ({ page }) {
  test.setTimeout(45000);
  await prepare(page, stub({
    user: approvedUser({ displayName: "Alex Example" }),
    allowlist: { approved: true, firstName: "Alex" }
  }), { hint: true });
  await page.goto("/#/shelves");
  await openMine(page);
  await expect(page.getByRole("button", { name: "Start from my Whose games list" })).toHaveCount(0);
  await expect(page.locator(".shelves-empty")).toContainText("No games on this shelf yet.");
  expect(await logOf(page, "setDoc")).toEqual([]);
  expect(await logOf(page, "updateDoc")).toEqual([]);
});

test("friends' shelves keep real games, ignore junk, and cache the read", async function ({ page }) {
  test.setTimeout(60000);
  await prepare(page, stub({
    user: approvedUser(),
    allowlist: { approved: true, firstName: "Mina" },
    shelves: {
      "user-9": {
        firstName: "Nia",
        owned: [230802, "nope", 999999999],
        custom: ["Picnic game", JUNK]
      },
      "user-1": {
        firstName: "Mina",
        owned: [173346],
        custom: []
      },
      "user-3": {
        firstName: "Ada",
        owned: [173346, 173346, 1.5],
        custom: [42, "  Hive  "]
      }
    }
  }), { hint: true });
  await page.goto("/#/shelves");
  await expect(page.locator(".shelves-person-name")).toHaveCount(3);
  const names = await page.locator(".shelves-person-name").allTextContents();
  expect(names).toEqual(["Ada", "Mina", "Nia"]);
  await expect(page.locator(".shelves-person-name").nth(2)).toHaveText("Nia");
  await expect(page.locator(".shelves-person").nth(1).locator(".shelves-mine-tag")).toHaveText("Mine");
  await expect(page.locator(".shelves-person").nth(2).locator(".shelves-mine-tag")).toHaveCount(0);
  await expect(page.locator(".shelves-person").nth(2).locator(".shelves-person-count")).toHaveText("2 games");
  expect(await logOf(page, "getDocs")).toHaveLength(1);
  const calls = await page.evaluate(function () {
    return window.__fbStub.log.map(function (entry) { return entry.fn; });
  });
  expect(calls).not.toContain("onSnapshot");

  await page.locator(".shelves-person").nth(2).click();
  await expect(page.locator(".shelves-detail-name")).toHaveText("Nia");
  await expect(page.locator(".shelves-person-name")).toHaveCount(0);
  await expect(page.locator("#app")).toContainText("Azul");
  await expect(page.locator(".shelves-custom")).toHaveText("Picnic game");
  await expect(page.locator("#app")).not.toContainText("JUNKMARKER");
  await expect(page.locator("#app")).not.toContainText("7 Wonders Duel");
  expect(await page.locator(".shelves-custom img").count()).toBe(0);
  expect(await logOf(page, "getDocs")).toHaveLength(1);

  await expect(page).toHaveTitle("Shelves · Board Game Quick");
  expect(page.url()).not.toMatch(/Ada|Mina|Nia/);
  const header = await page.locator("header").innerText();
  expect(header).not.toMatch(/\bAda\b|\bMina\b|\bNia\b/);
  const shelfText = await page.locator(".shelves-page").innerText();
  expect(shelfText).not.toMatch(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);

  await page.getByRole("button", { name: "All shelves" }).click();
  await page.locator(".all-games-bar a.home").click();
  await expect(page.locator("#search")).toBeVisible();
  await expect(page.locator(".all-games-bar a.shelves-entry")).toHaveCount(0);
  await page.evaluate(function () { window.location.hash = "#/shelves"; });
  await expect(page.locator(".shelves-person-name").nth(2)).toHaveText("Nia");
  expect(await logOf(page, "getDocs")).toHaveLength(1);
  await page.getByRole("button", { name: "Refresh" }).click();
  await expect.poll(async function () { return (await logOf(page, "getDocs")).length; }).toBe(2);

  await page.goto("/game/azul/");
  await expect(page.locator("h2.title")).toHaveText("Azul");
  expect(await page.title()).not.toMatch(/\bAda\b|\bMina\b|\bNia\b/);
  expect(page.url()).not.toMatch(/Ada|Mina|Nia/);
  expect(await page.locator("header").innerText()).not.toMatch(/\bAda\b|\bMina\b|\bNia\b/);
});

test("signing out drops the shelf from the page", async function ({ page }) {
  test.setTimeout(45000);
  await prepare(page, stub({
    user: approvedUser(),
    allowlist: { approved: true, firstName: "Mina" },
    shelves: {
      "user-1": { firstName: "Mina", owned: [173346], custom: [] },
      "user-9": { firstName: "Nia", owned: [230802], custom: ["Picnic game"] }
    }
  }), { hint: true });
  await page.goto("/#/shelves");
  await expect(page.locator(".shelves-person-name").nth(1)).toHaveText("Nia");
  await page.locator("#account-open").click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.locator(".shelves-page")).toContainText("Shelves are for friends Cody has approved.");
  await expect(page.locator(".shelves-person-name")).toHaveCount(0);
  await expect(page.locator(".shelves-custom")).toHaveCount(0);
  await expect(page.locator("#app")).not.toContainText("Picnic game");
  await expect(page.locator("#app")).not.toContainText("Nia");
  await expect(page.locator(".all-games-bar a.shelves-entry")).toHaveCount(0);
});

test("shelves fit the phone widths and stay readable in every theme", async function ({ page }, testInfo) {
  test.setTimeout(60000);
  await prepare(page, stub({
    user: approvedUser(),
    allowlist: { approved: true, firstName: "Mina" }
  }), { hint: true });
  await page.goto("/#/shelves");
  await expect(page.locator(".all-games-bar a.shelves-entry")).toHaveCount(0);
  await expect(page.locator(".shelves-page h1").first()).toHaveText("Shelves");
  fs.mkdirSync(shotDir, { recursive: true });
  for (const width of [320, 360, 390, 768, 1280]) {
    await page.setViewportSize({ width: width, height: 800 });
    const box = await page.evaluate(function () {
      var nav = document.querySelector(".all-games-bar");
      var refresh = document.querySelector(".shelves-page button");
      return {
        scroll: document.documentElement.scrollWidth,
        inner: window.innerWidth,
        navScroll: nav.scrollWidth,
        navClient: nav.clientWidth,
        refresh: refresh ? refresh.getBoundingClientRect().height : 0
      };
    });
    expect(box.scroll, String(width)).toBeLessThanOrEqual(box.inner + 1);
    expect(box.navScroll, String(width)).toBeLessThanOrEqual(box.navClient + 1);
    expect(box.refresh, String(width)).toBeGreaterThanOrEqual(44);
  }
  await page.setViewportSize({ width: testInfo.project.name === "phone" ? 390 : 1280, height: 800 });
  async function contrast() {
    return page.evaluate(function () {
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
      var fg = parse(getComputedStyle(document.querySelector(".shelves-page h1")).color);
      var bg = parse(getComputedStyle(document.body).backgroundColor);
      var lighter = Math.max(lum(fg), lum(bg));
      var darker = Math.min(lum(fg), lum(bg));
      return (lighter + 0.05) / (darker + 0.05);
    });
  }
  for (const theme of ["classic", "dark", "darkwood", "neongrid"]) {
    await page.evaluate(function (name) {
      document.documentElement.setAttribute("data-theme", name);
    }, theme);
    expect(await contrast(), theme).toBeGreaterThanOrEqual(4.5);
    await page.locator(".shelves-page").screenshot({
      path: path.join(shotDir, testInfo.project.name + "-" + theme + ".png"),
      animations: "disabled"
    });
  }
});

test("a blank allowlist name saves with the profile name", async function ({ page }) {
  test.setTimeout(45000);
  await prepare(page, stub({
    user: approvedUser(),
    allowlist: { approved: true, firstName: "" },
    profile: { firstName: "Mina" }
  }), { hint: true });
  await page.goto("/#/shelves");
  await openMine(page);
  await page.locator("#shelves-mine-search").fill("azul");
  await expect(page.locator(".shelves-result button", { hasText: "Add" }).first()).toBeVisible();
  await page.locator(".shelves-result button", { hasText: "Add" }).first().click();
  await expect(page.locator(".shelves-status")).toHaveText("Saved.");
  const saved = await logOf(page, "setDoc");
  expect(saved.length).toBe(1);
  expect(saved[0].data.firstName).toBe("Mina");
  expect(saved[0].data.owned.length).toBe(1);
});

test("shelf tiles wrap, keep 44px actions, and use wood only on darkwood", async function ({ page }, testInfo) {
  test.skip(testInfo.project.name !== "desktop", "this test sets 320 and 390 itself");
  test.setTimeout(90000);
  const artifacts = "/opt/cursor/artifacts";
  fs.mkdirSync(artifacts, { recursive: true });
  await prepare(page, stub({
    user: approvedUser(),
    allowlist: { approved: true, firstName: "Mina" },
    shelves: {
      "user-1": {
        firstName: "Mina",
        owned: [230802, 13, 2655, 266192, 30549, 148228],
        custom: ["Picnic game", "Camp set"]
      },
      "user-9": {
        firstName: "Nia",
        owned: [230802, 173346],
        custom: ["Picnic game"]
      }
    }
  }), { hint: true });
  await page.goto("/#/shelves");
  await openMine(page);
  await expect(page.locator(".shelves-owned .shelves-tile")).toHaveCount(6);
  await expect(page.locator(".shelves-owned img").first()).toBeVisible();
  await expect(page.locator(".shelves-tile-type.shelves-custom")).toHaveCount(2);
  await expect(page.locator(".shelves-custom img")).toHaveCount(0);
  const remove = page.locator(".shelves-owned button", { hasText: "Remove" }).first();
  const removeBox = await remove.boundingBox();
  expect(removeBox.height).toBeGreaterThanOrEqual(44);
  expect(removeBox.width).toBeGreaterThanOrEqual(44);

  async function columns() {
    return page.locator(".shelves-owned").evaluate(function (root) {
      var tiles = root.querySelectorAll(".shelves-tile");
      var top = tiles[0].getBoundingClientRect().top;
      var count = 0;
      Array.prototype.forEach.call(tiles, function (tile) {
        if (Math.abs(tile.getBoundingClientRect().top - top) < 2) count += 1;
      });
      return count;
    });
  }
  async function overflow() {
    return page.evaluate(function () {
      return document.documentElement.scrollWidth - document.documentElement.clientWidth;
    });
  }
  async function woodOf(selector) {
    return page.locator(selector).first().evaluate(function (el) {
      var style = getComputedStyle(el);
      return {
        bg: style.backgroundColor,
        wood: style.getPropertyValue("--sh-wood-card").trim(),
        accent: style.getPropertyValue("--sh-wood-accent").trim()
      };
    });
  }

  await page.setViewportSize({ width: 320, height: 900 });
  expect(await columns(), "320 columns").toBe(2);
  expect(await overflow(), "320 overflow").toBeLessThanOrEqual(1);
  await page.setViewportSize({ width: 390, height: 1100 });
  expect(await columns(), "390 columns").toBe(3);
  expect(await overflow(), "390 overflow").toBeLessThanOrEqual(1);
  for (const width of [360, 768, 1280]) {
    await page.setViewportSize({ width: width, height: 900 });
    expect(await overflow(), "overflow " + width).toBeLessThanOrEqual(1);
  }

  await page.locator("#shelves-mine-search").fill("azul");
  const accent = page.locator(".shelves-result button", { hasText: "On my shelf" });
  await expect(accent).toHaveAttribute("aria-pressed", "true");
  async function accentPaint() {
    return accent.evaluate(function (el) {
      var style = getComputedStyle(el);
      return { color: style.color, background: style.backgroundColor };
    });
  }
  function contrastRatio(foreground, background) {
    function channel(value) {
      var c = value / 255;
      return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    }
    function lum(color) {
      var parts = String(color).match(/[\d.]+/g);
      if (!parts || parts.length < 3) return null;
      return 0.2126 * channel(Number(parts[0])) + 0.7152 * channel(Number(parts[1])) + 0.0722 * channel(Number(parts[2]));
    }
    var a = lum(foreground);
    var b = lum(background);
    if (a == null || b == null) return 0;
    var lighter = Math.max(a, b);
    var darker = Math.min(a, b);
    return (lighter + 0.05) / (darker + 0.05);
  }

  await page.setViewportSize({ width: 390, height: 1100 });
  for (const theme of ["classic", "dark", "darkwood", "neongrid"]) {
    await page.evaluate(function (name) {
      document.documentElement.setAttribute("data-theme", name);
    }, theme);
    const paint = await accentPaint();
    expect(paint.color, theme).toBe("rgb(21, 16, 13)");
    expect(contrastRatio(paint.color, paint.background), theme + " " + paint.color + " on " + paint.background).toBeGreaterThanOrEqual(4.5);
    if (theme === "darkwood") {
      const tile = await woodOf(".shelves-owned .shelves-tile");
      expect(tile.wood).toBe("#241812");
      expect(tile.accent).toBe("#e9b66a");
      expect(tile.bg).toBe("rgb(36, 24, 18)");
      const body = await page.evaluate(function () {
        var style = getComputedStyle(document.body);
        return { bg: style.backgroundColor, wood: style.getPropertyValue("--sh-wood-card").trim() };
      });
      expect(body.bg).toBe("rgb(0, 0, 0)");
      expect(body.wood).toBe("");
      expect((await woodOf(".shelves-result")).accent).toBe("#e9b66a");
    } else {
      expect((await woodOf(".shelves-owned .shelves-tile")).wood).toBe("");
    }
    await page.locator(".shelves-owned").scrollIntoViewIfNeeded();
    await page.screenshot({
      path: path.join(artifacts, "shelves-mine-390-" + theme + ".png"),
      animations: "disabled"
    });
  }

  await page.setViewportSize({ width: 320, height: 900 });
  await page.evaluate(function () { document.documentElement.setAttribute("data-theme", "classic"); });
  expect(await overflow()).toBeLessThanOrEqual(1);
  await page.screenshot({ path: path.join(artifacts, "shelves-mine-320-classic.png"), animations: "disabled" });
  await page.evaluate(function () { document.documentElement.setAttribute("data-theme", "darkwood"); });
  expect((await woodOf(".shelves-tile-custom")).wood).toBe("#241812");
  expect(await overflow()).toBeLessThanOrEqual(1);
  await page.screenshot({ path: path.join(artifacts, "shelves-mine-320-darkwood.png"), animations: "disabled" });

  await page.setViewportSize({ width: 390, height: 1100 });
  await page.getByRole("tab", { name: "Friends' shelves" }).click();
  await page.locator(".shelves-person", { hasText: "Nia" }).click();
  await expect(page.locator(".shelves-detail-name")).toHaveText("Nia");
  await expect(page.locator(".shelves-tiles .shelves-tile")).toHaveCount(3);
  await expect(page.locator(".shelves-custom")).toHaveText("Picnic game");
  await expect(page.getByRole("button", { name: "Remove" })).toHaveCount(0);
  await expect(page.locator(".shelves-loan-tag")).toHaveCount(0);
  await expect(page.locator(".shelves-loans")).toHaveCount(0);
  await expect(page.locator(".shelves-lent-tag")).toHaveCount(0);
  await expect(page.locator("#app")).not.toContainText("LENT");
  await expect(page.locator("#app")).not.toContainText("On loan");
  await expect(page.locator("#app")).not.toContainText("Available");
  await page.evaluate(function () { document.documentElement.setAttribute("data-theme", "classic"); });
  expect((await woodOf(".shelves-tile")).wood).toBe("");
  await page.screenshot({ path: path.join(artifacts, "shelves-friend-390-classic.png"), animations: "disabled" });
  await page.evaluate(function () { document.documentElement.setAttribute("data-theme", "dark"); });
  await page.screenshot({ path: path.join(artifacts, "shelves-friend-390-dark.png"), animations: "disabled" });
  await page.evaluate(function () { document.documentElement.setAttribute("data-theme", "darkwood"); });
  expect((await woodOf(".shelves-tile")).bg).toBe("rgb(36, 24, 18)");
  await page.screenshot({ path: path.join(artifacts, "shelves-friend-390-darkwood.png"), animations: "disabled" });
  await page.evaluate(function () { document.documentElement.setAttribute("data-theme", "neongrid"); });
  expect((await woodOf(".shelves-tile")).wood).toBe("");
  await page.screenshot({ path: path.join(artifacts, "shelves-friend-390-neongrid.png"), animations: "disabled" });
  expect(await overflow()).toBeLessThanOrEqual(1);
});
