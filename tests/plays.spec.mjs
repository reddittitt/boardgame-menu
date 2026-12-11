import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { expect, test } from "@playwright/test";

const stubDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "fixtures/firebase-stub");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ARTIFACTS = "/opt/cursor/artifacts";
const OWN_EMAIL = "me@example.test";

function stub(extra) {
  return Object.assign({
    user: null,
    nextUser: null,
    allowlist: null,
    profile: null,
    shelves: {},
    stats: {},
    groupPlays: {},
    errors: {},
    log: []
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

function samplePlay(extra) {
  return Object.assign({
    name: "Lantern Rally",
    playedOn: "2026-12-19",
    durationMinutes: 30,
    eventId: "2026-12-19",
    players: [{ name: "Nia", score: 8, winner: true }],
    createdBy: "other-user",
    createdAt: { _serverTimestamp: true },
    updatedAt: { _serverTimestamp: true }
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
  page.on("request", function (req) {
    const url = req.url();
    if (/script\.google(usercontent)?\.com/i.test(url)) leaks.push(url);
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

async function closeGameDayEndpoint(page) {
  await page.route("**/data/game-days.json", async function (route) {
    const data = JSON.parse(fs.readFileSync(path.join(root, "data/game-days.json"), "utf8"));
    data.endpoint = "";
    await route.fulfill({
      status: 200,
      contentType: "application/json; charset=utf-8",
      body: JSON.stringify(data)
    });
  });
}

function logOf(page, fn) {
  return page.evaluate(function (name) {
    return (window.__fbStub.log || []).filter(function (entry) { return entry.fn === name; });
  }, fn);
}

async function shot(page, file, locator) {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  if (locator) {
    await page.evaluate(function () {
      var header = document.querySelector("header");
      if (header) header.style.visibility = "hidden";
    });
  }
  const target = locator || page;
  await target.screenshot({ path: path.join(ARTIFACTS, file), animations: "disabled" });
  if (locator) {
    await page.evaluate(function () {
      var header = document.querySelector("header");
      if (header) header.style.visibility = "";
    });
  }
}

async function setTheme(page, name) {
  await page.evaluate(function (theme) {
    document.documentElement.setAttribute("data-theme", theme);
  }, name);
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
});

test("signed-out plays stay behind the gate", async function ({ page }, testInfo) {
  test.setTimeout(90000);
  await prepare(page, stub());
  await page.goto("/#/plays");
  await expect(page.locator("#plays-gate")).toContainText("Your plays are for friends Cody has approved.");
  await expect(page.locator("#plays-page").getByRole("button", { name: "Sign in" })).toBeVisible();
  await expect(page.locator("#plays-form")).toHaveCount(0);
  await expect(page.locator(".all-games-bar a.plays-entry")).toHaveCount(0);
  expect(await logOf(page, "getDocs")).toEqual([]);
  expect(page.__sdkHits).toEqual([]);
  const width = testInfo.project.name === "phone" ? "390" : "1280";
  await shot(page, "plays-gate-classic-" + width + ".png");
  await page.locator("#plays-page").getByRole("button", { name: "Sign in" }).click();
  await expect(page.locator("#account-dialog")).toBeVisible();
});

test("a pending friend sees the waiting note and no play query", async function ({ page }) {
  test.setTimeout(90000);
  await prepare(page, stub({
    user: approvedUser(),
    allowlist: null
  }), { hint: true });
  await page.goto("/#/plays");
  await expect(page.locator("#plays-gate")).toContainText("Waiting for Cody to approve you.");
  await expect(page.locator("#plays-form")).toHaveCount(0);
  const reads = await logOf(page, "getDocs");
  expect(reads.filter(function (entry) { return entry.col === "groupPlays"; })).toEqual([]);
});

test("an approved friend logs a play with scores and a winner", async function ({ page }, testInfo) {
  test.setTimeout(120000);
  await prepare(page, stub({
    user: approvedUser(),
    allowlist: { approved: true, firstName: "Mina" },
    groupPlays: {
      abcdefghij1234567890: samplePlay()
    }
  }), { hint: true });
  await page.goto("/#/plays");
  await expect(page.locator("#plays-form")).toBeVisible();
  await expect(page.locator("#plays-list")).toContainText("Lantern Rally");
  await expect(page.locator("#plays-list")).toContainText("Winner");
  await expect(page.locator("#plays-list .plays-delete")).toHaveCount(0);
  await expect(page.locator(".all-games-bar")).not.toContainText("Your plays");
  const reads = await logOf(page, "getDocs");
  expect(reads.some(function (entry) { return entry.col === "groupPlays" && entry.limit === 100; })).toBe(true);

  await page.locator("#account-open").click();
  await expect(page.locator("#account-dialog a[href='#/plays']")).toHaveText("Your plays");
  await page.locator("#account-dialog").getByRole("button", { name: "Close" }).click();

  await page.locator("#plays-game").fill("Catan");
  await page.locator("#plays-date").fill("2026-12-19");
  await page.locator("#plays-duration").fill("90");
  await page.locator("#plays-event").selectOption("2026-12-19");
  await page.locator(".plays-player-name").nth(0).fill("Mina");
  await page.locator(".plays-player-score").nth(0).fill("10");
  await page.locator(".plays-player-winner").nth(0).check();
  await page.locator(".plays-player-name").nth(1).fill("Nia");
  await page.locator(".plays-player-score").nth(1).fill("4");
  await page.locator("#plays-save").click();
  await expect(page.locator("#plays-status")).toContainText("Play saved.");
  const card = page.locator("#plays-list .plays-log-card").filter({ hasText: "Catan" });
  await expect(card).toContainText("Dec 19");
  await expect(card).toContainText("90 min");
  await expect(card).toContainText("Mina");
  await expect(card).toContainText("Nia");
  await expect(card).toContainText("Winner");
  await expect(card).toContainText("10");
  await expect(card).toContainText("4");
  await expect(card.locator("img.plays-cover")).toHaveAttribute("src", /catan\.webp/);
  await expect(card.locator(".plays-avatar").nth(0)).toHaveText("M");
  const saveBox = await page.locator("#plays-save").boundingBox();
  expect(saveBox.height).toBeGreaterThanOrEqual(44);
  const winnerBox = await card.locator(".plays-winner").boundingBox();
  expect(winnerBox.height).toBeLessThanOrEqual(32);

  const writes = await logOf(page, "setDoc");
  const playWrite = writes.filter(function (entry) { return entry.col === "groupPlays"; }).pop();
  expect(playWrite.data.createdBy).toBe("user-1");
  expect(playWrite.data.slug).toBe("catan");
  expect(playWrite.data.players[0].name).toBe("Mina");
  expect(JSON.stringify(playWrite.data)).not.toContain("@");
  expect(playWrite.data.email).toBeUndefined();

  const pageShot = page.locator("#plays-page");
  if (testInfo.project.name === "desktop") {
    for (const theme of ["classic", "dark", "darkwood", "neongrid"]) {
      await setTheme(page, theme);
      await shot(page, "plays-" + theme + "-1280.png", pageShot);
    }
    await setTheme(page, "darkwood");
    const colors = await page.locator("#plays-save").evaluate(function (node) {
      const style = getComputedStyle(node);
      return { color: style.color, background: style.backgroundColor };
    });
    expect(colors.color).toBe("rgb(21, 16, 13)");
    expect(colors.background).toBe("rgb(233, 182, 106)");
    await setTheme(page, "classic");
    const classic = await page.locator("#plays-save").evaluate(function (node) {
      return getComputedStyle(node).backgroundColor;
    });
    expect(classic).not.toBe("rgb(233, 182, 106)");
    for (const width of [320, 360, 390, 768, 1280]) {
      await page.setViewportSize({ width: width, height: 800 });
      await noPageOverflow(page);
    }
    await page.setViewportSize({ width: 320, height: 800 });
    await setTheme(page, "darkwood");
    await shot(page, "plays-darkwood-320.png", pageShot);
  } else {
    await setTheme(page, "darkwood");
    await noPageOverflow(page);
    await shot(page, "plays-darkwood-390.png", pageShot);
    const colors = await page.locator("#plays-save").evaluate(function (node) {
      const style = getComputedStyle(node);
      return { color: style.color, background: style.backgroundColor };
    });
    expect(colors.color).toBe("rgb(21, 16, 13)");
    expect(colors.background).toBe("rgb(233, 182, 106)");
  }

  await page.locator("#plays-game").fill("Secret");
  await page.locator(".plays-player-name").nth(0).fill("me@example.test");
  await page.locator("#plays-save").click();
  await expect(page.locator("#plays-status")).toContainText("first name");
  const afterBad = await logOf(page, "setDoc");
  expect(afterBad.filter(function (entry) { return entry.col === "groupPlays"; }).length).toBe(1);

  await card.locator(".plays-delete").click();
  await card.locator(".plays-delete").click();
  await expect(page.locator("#plays-list")).not.toContainText("Catan");
  await expect(page.locator("#plays-list")).toContainText("Lantern Rally");
});

test("game day shows plays for the open night", async function ({ page }, testInfo) {
  test.setTimeout(120000);
  await prepare(page, stub({
    user: approvedUser(),
    allowlist: { approved: true, firstName: "Mina" },
    groupPlays: {
      abcdefghij1234567890: samplePlay(),
      othernight1234567890: samplePlay({
        name: "Quiet Final",
        eventId: "2026-11-21",
        playedOn: "2026-11-21",
        players: [{ name: "Sol", score: 2 }]
      })
    }
  }), { hint: true });
  await closeGameDayEndpoint(page);
  await page.goto("/game-day.html?on=2026-12-11");
  await expect(page.locator("#gd-date")).toBeVisible();
  const host = page.locator("#gd-plays");
  await expect(host).toBeVisible();
  await expect(host).toContainText("Lantern Rally");
  await expect(host).toContainText("Winner");
  await expect(host).toContainText("Nia");
  await expect(host).not.toContainText("Quiet Final");
  await expect(host.locator("a.plays-log-link")).toHaveAttribute("href", /\.\/#\/plays\?event=2026-12-19/);
  await expect(page.locator(".all-games-bar a.plays-entry")).toHaveCount(0);
  const reads = await logOf(page, "getDocs");
  expect(reads.some(function (entry) { return entry.col === "groupPlays" && entry.limit === 100; })).toBe(true);
  expect(reads.filter(function (entry) { return entry.col === "stats"; })).toEqual([]);
  const width = testInfo.project.name === "phone" ? "390" : "1280";
  await setTheme(page, "darkwood");
  await host.scrollIntoViewIfNeeded();
  await noPageOverflow(page);
  await shot(page, "plays-gameday-darkwood-" + width + ".png", host);
  if (testInfo.project.name === "desktop") {
    for (const theme of ["classic", "dark", "neongrid"]) {
      await setTheme(page, theme);
      await host.scrollIntoViewIfNeeded();
      await shot(page, "plays-gameday-" + theme + "-1280.png", host);
    }
    await page.setViewportSize({ width: 320, height: 800 });
    await setTheme(page, "darkwood");
    await noPageOverflow(page);
  }
});
