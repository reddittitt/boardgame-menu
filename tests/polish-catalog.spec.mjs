import { expect, test } from "@playwright/test";
import fs from "fs";

test.use({ serviceWorkers: "block" });

const artifacts = "/opt/cursor/artifacts";

async function blockLive(page) {
  await page.route("**/*script.google.com/**", function (route) { return route.abort(); });
  await page.route("**/*script.googleusercontent.com/**", function (route) { return route.abort(); });
  await page.route("**/*firestore.googleapis.com/**", function (route) { return route.abort(); });
  await page.route("**/*boardgamegeek.com/**", function (route) { return route.abort(); });
}

test.beforeEach(async function ({ page }) {
  const live = [];
  page.on("request", function (req) {
    const url = req.url();
    if (/script\.google(usercontent)?\.com/i.test(url) || /\/exec(?:\?|$)/.test(url) || /firestore\.googleapis\.com/i.test(url)) {
      live.push(req.method() + " " + url);
    }
  });
  await blockLive(page);
  page._live = live;
});

test.afterEach(async function ({ page }) {
  expect(page._live || []).toEqual([]);
});

async function coverLoaded(page) {
  const cover = page.locator("figure.cover img");
  await expect(cover).toBeVisible();
  await expect.poll(async function () {
    return cover.evaluate(function (img) { return img.naturalWidth; });
  }).toBeGreaterThan(20);
}

test("An Infamous Traffic shows 2027, its time, and a cover", async function ({ page }, testInfo) {
  test.skip(testInfo.project.name !== "desktop", "viewports are set in this test");
  fs.mkdirSync(artifacts, { recursive: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/game/an-infamous-traffic-second-edition/");
  await expect(page.locator("h2.title")).toHaveText("An Infamous Traffic: Second Edition");
  await expect(page.locator(".game-meta-bar")).toContainText("2027");
  await expect(page.locator(".game-meta-bar")).toContainText("1–5");
  await expect(page.locator(".game-meta-bar")).toContainText("60–120");
  await expect(page.locator(".game-meta-bar")).not.toContainText("📅0");
  await expect(page.locator(".title-row .preordered-badge")).toHaveText("Preordered");
  await coverLoaded(page);
  await expect(page.locator("#teach-link")).toHaveCount(0);
  await page.screenshot({ path: artifacts + "/infamous-page-390-light.png", fullPage: false });
  await page.evaluate(function () { document.documentElement.setAttribute("data-theme", "dark"); });
  await page.screenshot({ path: artifacts + "/infamous-page-390-dark.png", fullPage: false });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(function () { document.documentElement.setAttribute("data-theme", "classic"); });
  await page.screenshot({ path: artifacts + "/infamous-page-1280-light.png", fullPage: false });
  await page.evaluate(function () { document.documentElement.setAttribute("data-theme", "dark"); });
  await page.screenshot({ path: artifacts + "/infamous-page-1280-dark.png", fullPage: false });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(function () { document.documentElement.setAttribute("data-theme", "classic"); });
  await page.goto("/#/?q=An%20Infamous%20Traffic");
  const card = page.locator('[data-catalog-section="preordered"] a.card[href="/game/an-infamous-traffic-second-edition/"]');
  await expect(card).toBeVisible();
  await expect(card.locator(".preordered-badge")).toHaveText("Preordered");
  await expect(card.locator(".sub")).toContainText("2027");
  await expect(card.locator(".sub")).toContainText("60–120");
  await expect(card.locator(".sub")).not.toContainText("• 0");
  const thumb = card.locator(".thumb img");
  await expect.poll(async function () {
    return thumb.evaluate(function (img) { return img.naturalWidth; });
  }).toBeGreaterThan(20);
  await card.screenshot({ path: artifacts + "/infamous-card-390-light.png" });
});

test("Unmatched Adventures TMNT keeps its catalog row and shows the IELLO rules", async function ({ page }, testInfo) {
  test.skip(testInfo.project.name !== "desktop", "viewports are set in this test");
  fs.mkdirSync(artifacts, { recursive: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/game/unmatched-adventures-teenage-mutant-ninja-turtles/");
  await expect(page.locator("h2.title")).toHaveText("Unmatched Adventures: Teenage Mutant Ninja Turtles");
  await expect(page.locator(".game-meta-bar")).toContainText("2025");
  await expect(page.locator(".game-meta-bar")).toContainText("1–4");
  await expect(page.locator(".game-meta-bar")).toContainText("20–40");
  await expect(page.locator(".title-row .preordered-badge")).toHaveText("Preordered");
  await coverLoaded(page);
  await expect(page.locator("#teach-link")).toHaveCount(0);
  await expect(page.locator("#setup-chapter")).toContainText("Shredder");
  await expect(page.locator("#setup-chapter")).toContainText("Krang");
  await expect(page.locator("#turn-chapter")).toContainText("Initiative");
  await expect(page.locator("#end-chapter")).toContainText("heroes win");
  await expect(page.locator('a[href*="UMA-TMNT-Adventures_Rules_EN_Light.pdf"]').first()).toBeVisible();
  await expect(page.locator('a[href*="UMA-TMNT_Set-rules_EN_Light.pdf"]').first()).toBeVisible();
  await expect(page.locator('a[href="https://www.youtube.com/watch?v=vjTPhHymmJg"]').first()).toBeVisible();
  const body = await page.locator(".detail").innerText();
  expect(body).not.toMatch(/teaching script/i);
  await page.screenshot({ path: artifacts + "/tmnt-page-390-light.png", fullPage: false });
  await page.evaluate(function () { document.documentElement.setAttribute("data-theme", "dark"); });
  await page.screenshot({ path: artifacts + "/tmnt-page-390-dark.png", fullPage: false });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/#/game/unmatched-adventures-teenage-mutant-ninja-turtles");
  await expect(page.locator("h2.title")).toHaveText("Unmatched Adventures: Teenage Mutant Ninja Turtles");
  await expect(page.locator(".game-meta-bar")).toContainText("2025");
  await coverLoaded(page);
  await page.evaluate(function () { document.documentElement.setAttribute("data-theme", "classic"); });
  await page.screenshot({ path: artifacts + "/tmnt-page-1280-light.png", fullPage: false });
  await page.evaluate(function () { document.documentElement.setAttribute("data-theme", "dark"); });
  await page.screenshot({ path: artifacts + "/tmnt-page-1280-dark.png", fullPage: false });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(function () { document.documentElement.setAttribute("data-theme", "classic"); });
  await page.goto("/#/?q=Teenage%20Mutant%20Ninja%20Turtles");
  const card = page.locator('[data-catalog-section="preordered"] a.card[href="/game/unmatched-adventures-teenage-mutant-ninja-turtles/"]');
  await expect(card).toBeVisible();
  await expect(card.locator(".preordered-badge")).toHaveText("Preordered");
  await expect(card.locator(".sub")).toContainText("2025");
  await expect(card.locator(".sub")).toContainText("1–4");
  await expect(card.locator(".sub")).toContainText("20–40");
  const thumb = card.locator(".thumb img");
  await expect.poll(async function () {
    return thumb.evaluate(function (img) { return img.naturalWidth; });
  }).toBeGreaterThan(20);
  await card.screenshot({ path: artifacts + "/tmnt-card-390-light.png" });
  await page.evaluate(function () { document.documentElement.setAttribute("data-theme", "dark"); });
  await card.screenshot({ path: artifacts + "/tmnt-card-390-dark.png" });
});
