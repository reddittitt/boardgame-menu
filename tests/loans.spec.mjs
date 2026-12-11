import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { expect, test } from "@playwright/test";

const stubDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "fixtures/firebase-stub");
const artifacts = "/opt/cursor/artifacts";
const OWN_EMAIL = "me@example.test";

function stub(extra) {
  return Object.assign({
    user: null,
    nextUser: null,
    allowlist: null,
    profile: null,
    shelves: {},
    loans: {},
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

async function prepare(page, initial) {
  const leaks = [];
  const flags = { blockSdk: false };
  page.__leaks = leaks;
  page.__errors = [];
  page.on("pageerror", function (err) { page.__errors.push(String(err)); });
  await page.addInitScript(function (state) {
    window.__fbStub = state;
  }, initial);
  await page.addInitScript(function () {
    localStorage.setItem("bgq-auth-hint", "1");
  });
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

function contrastRatio(foreground, background) {
  function channel(value) {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }
  function lum(color) {
    const parts = String(color).match(/[\d.]+/g);
    if (!parts || parts.length < 3) return null;
    return 0.2126 * channel(Number(parts[0])) + 0.7152 * channel(Number(parts[1])) + 0.0722 * channel(Number(parts[2]));
  }
  const a = lum(foreground);
  const b = lum(background);
  if (a == null || b == null) return 0;
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
}

test.afterEach(async function ({ page }) {
  expect(page.__leaks || []).toEqual([]);
  expect(page.__errors || []).toEqual([]);
});

test("the lent-to list stays on my shelf and off a friend's view", async function ({ page }, testInfo) {
  test.skip(testInfo.project.name !== "desktop", "this test sets 320 and 390 itself");
  test.setTimeout(120000);
  fs.mkdirSync(artifacts, { recursive: true });
  await prepare(page, stub({
    user: approvedUser(),
    allowlist: { approved: true, firstName: "Mina" },
    shelves: {
      "user-1": {
        firstName: "Mina",
        owned: [230802, 173346],
        custom: ["Picnic game"]
      },
      "user-9": {
        firstName: "Nia",
        owned: [230802],
        custom: ["Picnic game"],
        borrowerName: "Willa"
      }
    },
    loans: {
      "user-1": {
        items: {
          "230802": { borrowerName: "Willa", lentAt: "2026-12-01", note: "hidden" }
        },
        createdAt: "kept-stamp",
        updatedAt: "old"
      },
      "user-9": {
        items: {
          "230802": { borrowerName: "Secret", lentAt: "2026-12-01" }
        }
      }
    }
  }));

  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto("/#/shelves");
  await expect(page.locator(".shelves-person-name").nth(1)).toHaveText("Nia");
  await expect(page.locator("#app")).not.toContainText("Willa");
  await expect(page.locator("#app")).not.toContainText("Secret");
  await expect(page.locator(".shelves-loans")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Borrow", exact: true })).toHaveCount(0);

  await page.locator(".shelves-person", { hasText: "Nia" }).click();
  await expect(page.locator(".shelves-detail-name")).toHaveText("Nia");
  await expect(page.locator(".shelves-loan-tag")).toHaveCount(0);
  await expect(page.locator(".shelves-lent-tag")).toHaveCount(0);
  await expect(page.locator("#app")).not.toContainText("Willa");
  await expect(page.locator("#app")).not.toContainText("LENT");
  await expect(page.locator("#app")).not.toContainText("On loan");
  await expect(page.locator("#app")).not.toContainText("Available");
  await expect(page.locator("#app")).not.toContainText("My loans");
  await expect(page.getByRole("button", { name: "Returned" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Borrow", exact: true })).toHaveCount(0);

  await page.getByRole("button", { name: "All shelves" }).click();
  await page.locator(".shelves-person", { hasText: "Mina" }).click();
  await expect(page.locator(".shelves-detail-name")).toHaveText("Mina");
  await expect(page.locator(".shelves-loan-tag")).toHaveCount(0);
  await expect(page.locator("#app")).not.toContainText("Willa");
  await expect(page.locator(".shelves-loans")).toHaveCount(0);

  await page.getByRole("tab", { name: "My shelf" }).click();
  const card = page.locator(".shelves-loans");
  await expect(card).toBeVisible();
  await expect(card.locator(".shelves-lent-tag")).toHaveText("LENT");
  await expect(card).toContainText("Azul");
  await expect(card).toContainText("Willa");
  await expect(card.getByRole("button", { name: "Returned" })).toBeVisible();
  await expect(card.getByRole("button", { name: "Cancel" })).toBeVisible();
  const azul = page.locator(".shelves-owned .shelves-tile", { hasText: "Azul" });
  await expect(azul.locator(".shelves-loan-tag")).toHaveText("On loan");
  await expect(page.locator(".shelves-owned .shelves-tile", { hasText: "7 Wonders Duel" }).locator(".shelves-loan-tag")).toHaveText("Available");
  await expect(page.locator(".shelves-tile-custom .shelves-loan-tag")).toHaveText("Available");
  await expect(page.locator("#shelves-loan-game option", { hasText: "Barony" })).toHaveCount(0);

  const reads = await page.evaluate(function () {
    return (window.__fbStub.log || []).filter(function (entry) {
      return entry.fn === "getDoc" && entry.col === "loans";
    });
  });
  expect(reads.length).toBeGreaterThan(0);
  expect(reads.every(function (entry) { return entry.id === "user-1"; })).toBe(true);
  const lists = await page.evaluate(function () {
    return (window.__fbStub.log || []).filter(function (entry) { return entry.fn === "getDocs"; });
  });
  expect(lists.every(function (entry) { return entry.col === "shelves"; })).toBe(true);

  const before = await page.evaluate(function () {
    return (window.__fbStub.log || []).filter(function (entry) { return entry.fn === "setDoc"; }).length;
  });
  await page.locator("#shelves-loan-name").fill("sam@example.test");
  await page.locator("#shelves-loan-save").click();
  await expect(page.locator(".shelves-loan-status")).toHaveText("Use a first name, up to 24 letters.");
  await page.locator("#shelves-loan-name").fill("Sam2");
  await page.locator("#shelves-loan-save").click();
  await expect(page.locator(".shelves-loan-status")).toHaveText("Use a first name, up to 24 letters.");
  const afterInvalid = await page.evaluate(function () {
    return (window.__fbStub.log || []).filter(function (entry) { return entry.fn === "setDoc"; }).length;
  });
  expect(afterInvalid).toBe(before);

  await page.locator("#shelves-loan-game").selectOption({ label: "Picnic game" });
  await page.locator("#shelves-loan-name").fill("Sam");
  await page.locator("#shelves-loan-save").click();
  await expect(page.locator(".shelves-loan-status")).toHaveText("Saved.");
  await expect(page.locator(".shelves-loan", { hasText: "Picnic game" })).toContainText("Sam");
  await expect(page.locator(".shelves-tile-custom .shelves-loan-tag")).toHaveText("On loan");
  const saved = await page.evaluate(function () {
    return (window.__fbStub.log || []).filter(function (entry) { return entry.fn === "setDoc" && entry.col === "loans"; });
  });
  expect(saved).toHaveLength(1);
  expect(saved[0].id).toBe("user-1");
  expect(saved[0].data.createdAt).toBe("kept-stamp");
  expect(saved[0].data.items["230802"].borrowerName).toBe("Willa");
  expect(saved[0].data.items["230802"].lentAt).toBe("2026-12-01");
  expect(saved[0].data.items["Picnic game"].borrowerName).toBe("Sam");
  expect(saved[0].data.items["Picnic game"].lentAt).toMatch(/^20[2-9][0-9]-\d{2}-\d{2}$/);
  expect(saved[0].data.items["230802"].note).toBeUndefined();
  const shelfWrites = await page.evaluate(function () {
    return (window.__fbStub.log || []).filter(function (entry) {
      return (entry.fn === "setDoc" || entry.fn === "updateDoc") && entry.col === "shelves";
    });
  });
  expect(shelfWrites).toEqual([]);
  const storedShelf = await page.evaluate(function () { return window.__fbStub.shelves["user-1"]; });
  expect(storedShelf.borrowerName).toBeUndefined();
  expect(JSON.stringify(storedShelf)).not.toContain("Willa");
  expect(JSON.stringify(storedShelf)).not.toContain("Sam");

  async function overflow() {
    return page.evaluate(function () {
      return document.documentElement.scrollWidth - document.documentElement.clientWidth;
    });
  }
  async function paintOf(selector) {
    return page.locator(selector).first().evaluate(function (el) {
      const style = getComputedStyle(el);
      return {
        color: style.color,
        background: style.backgroundColor,
        wood: style.getPropertyValue("--sh-wood-card").trim(),
        accent: style.getPropertyValue("--sh-wood-accent").trim()
      };
    });
  }

  for (const theme of ["classic", "dark", "darkwood", "neongrid"]) {
    await page.evaluate(function (name) {
      document.documentElement.setAttribute("data-theme", name);
    }, theme);
    const tag = await paintOf(".shelves-lent-tag");
    const button = await paintOf("#shelves-loan-save");
    const cardPaint = await paintOf(".shelves-loans");
    expect(contrastRatio(tag.color, tag.background), theme + " tag").toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(button.color, button.background), theme + " button").toBeGreaterThanOrEqual(4.5);
    expect(tag.color, theme + " tag text").not.toBe("rgb(255, 255, 255)");
    expect(button.color, theme + " button text").not.toBe("rgb(255, 255, 255)");
    if (theme === "darkwood") {
      expect(tag.color).toBe("rgb(21, 16, 13)");
      expect(tag.background).toBe("rgb(233, 182, 106)");
      expect(button.color).toBe("rgb(21, 16, 13)");
      expect(button.background).toBe("rgb(233, 182, 106)");
      expect(cardPaint.wood).toBe("#241812");
      expect(cardPaint.accent).toBe("#e9b66a");
      expect(cardPaint.background).toBe("rgb(36, 24, 18)");
      const body = await page.evaluate(function () {
        const style = getComputedStyle(document.body);
        return {
          bg: style.backgroundColor,
          wood: style.getPropertyValue("--sh-wood-card").trim()
        };
      });
      expect(body.bg).toBe("rgb(0, 0, 0)");
      expect(body.wood).toBe("");
    } else {
      expect(cardPaint.wood).toBe("");
      expect(tag.background).not.toBe("rgb(233, 182, 106)");
    }
    expect(await overflow(), theme).toBeLessThanOrEqual(1);
    await card.scrollIntoViewIfNeeded();
    await card.screenshot({
      path: path.join(artifacts, "loans-card-390-" + theme + ".png"),
      animations: "disabled"
    });
  }

  await page.evaluate(function () { document.documentElement.setAttribute("data-theme", "darkwood"); });
  const returnedBox = await card.getByRole("button", { name: "Returned" }).first().boundingBox();
  const markBox = await page.locator("#shelves-loan-save").boundingBox();
  expect(returnedBox.height).toBeGreaterThanOrEqual(44);
  expect(returnedBox.width).toBeGreaterThanOrEqual(44);
  expect(markBox.height).toBeGreaterThanOrEqual(44);
  await page.locator(".shelves-owned").scrollIntoViewIfNeeded();
  await page.locator(".shelves-owned").screenshot({
    path: path.join(artifacts, "loans-own-tiles-390-darkwood.png"),
    animations: "disabled"
  });

  for (const width of [320, 360, 390, 768, 1280]) {
    await page.setViewportSize({ width: width, height: 900 });
    expect(await overflow(), "overflow " + width).toBeLessThanOrEqual(1);
  }
  await page.setViewportSize({ width: 320, height: 700 });
  await card.scrollIntoViewIfNeeded();
  expect(await overflow()).toBeLessThanOrEqual(1);
  await card.screenshot({
    path: path.join(artifacts, "loans-card-320-darkwood.png"),
    animations: "disabled"
  });

  await page.setViewportSize({ width: 390, height: 900 });
  await card.locator(".shelves-loan", { hasText: "Azul" }).getByRole("button", { name: "Returned" }).click();
  await expect(page.locator(".shelves-loan-status")).toHaveText("Marked returned.");
  await expect(page.locator(".shelves-loan", { hasText: "Azul" })).toHaveCount(0);
  await expect(azul.locator(".shelves-loan-tag")).toHaveText("Available");
  await expect(page.locator(".shelves-loan", { hasText: "Picnic game" })).toContainText("Sam");

  await card.locator(".shelves-loan", { hasText: "Picnic game" }).getByRole("button", { name: "Cancel" }).click();
  await expect(page.locator(".shelves-loan-status")).toHaveText("Cleared.");
  await expect(page.locator(".shelves-loans-empty")).toHaveText("Nothing is out right now.");
  await expect(page.locator(".shelves-tile-custom .shelves-loan-tag")).toHaveText("Available");
  const removed = await page.evaluate(function () {
    return {
      deletes: (window.__fbStub.log || []).filter(function (entry) { return entry.fn === "deleteDoc" && entry.col === "loans"; }),
      left: window.__fbStub.loans["user-1"] || null
    };
  });
  expect(removed.deletes).toHaveLength(1);
  expect(removed.deletes[0].id).toBe("user-1");
  expect(removed.left).toBeNull();

  await page.getByRole("tab", { name: "Friends' shelves" }).click();
  await page.getByRole("button", { name: "All shelves" }).click();
  await page.locator(".shelves-person", { hasText: "Nia" }).click();
  await expect(page.locator(".shelves-detail-name")).toHaveText("Nia");
  await expect(page.locator("#app")).not.toContainText("Sam");
  await expect(page.locator("#app")).not.toContainText("Willa");
  await expect(page.locator(".shelves-loans")).toHaveCount(0);
  await page.locator(".shelves-tiles").first().screenshot({
    path: path.join(artifacts, "loans-friend-390-darkwood.png"),
    animations: "disabled"
  });
});
