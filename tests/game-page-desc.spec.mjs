import fs from "fs";
import { expect, test } from "@playwright/test";

const ARTIFACTS = "/opt/cursor/artifacts";
/* Wordmark ink in the official SVG spans about 23.9 units of the 76-unit artboard. */
const WORDMARK_RATIO = 23.9 / 76;

async function blockLive(page) {
  await page.route("**/*script.google.com/**", function (route) { return route.abort(); });
  await page.route("**/*script.googleusercontent.com/**", function (route) { return route.abort(); });
  await page.route("https://api.github.com/**", function (route) {
    return route.fulfill({ status: 404, contentType: "application/json", body: "{}" });
  });
}

async function catalogDesc(page, slug) {
  return page.evaluate(function (key) {
    const json = JSON.parse(document.getElementById("games-json").textContent);
    const picker = json.enrich[key] && json.enrich[key].picker;
    return picker && picker.desc ? String(picker.desc) : "";
  }, slug);
}

async function expectNoOverflow(page) {
  const size = await page.evaluate(function () {
    return {
      scroll: document.documentElement.scrollWidth,
      inner: window.innerWidth
    };
  });
  expect(size.scroll).toBeLessThanOrEqual(size.inner + 1);
}

async function expectLegibleMark(page) {
  const mark = page.locator("footer.site-footer img.bgg-mark:visible");
  await expect(mark).toHaveCount(1);
  await expect(mark).toBeVisible();
  const box = await mark.boundingBox();
  expect(box).toBeTruthy();
  const textPx = box.height * WORDMARK_RATIO;
  expect(textPx).toBeGreaterThanOrEqual(24);
  expect(textPx).toBeLessThanOrEqual(32.5);
}

test.beforeEach(async function ({ page }) {
  await blockLive(page);
});

test("a game page shows its existing picker description near the top", async function ({ page }, testInfo) {
  await page.goto("/game/azul/");
  await expect(page.locator("h2.title")).toHaveText("Azul");
  const expected = await catalogDesc(page, "azul");
  expect(expected.split(". ").length).toBe(2);
  const desc = page.locator(".detail-head-text .detail-desc");
  await expect(desc).toBeVisible();
  await expect(desc).toHaveText(expected);
  const title = await page.locator("h2.title").boundingBox();
  const box = await desc.boundingBox();
  const viewport = page.viewportSize();
  expect(box.y).toBeGreaterThan(title.y);
  expect(box.y + box.height).toBeLessThan(viewport.height + 160);
  await expectNoOverflow(page);
  await expect(page.locator(".site-footer-credit")).toHaveText("Game data from BoardGameGeek.");
  await expect(page.locator("footer.site-footer a.site-footer-bgg")).toHaveAttribute("href", "https://boardgamegeek.com");
  await expect(page.locator(".bgg-mark--for-light")).toBeVisible();
  await expect(page.locator(".bgg-mark--for-dark")).toBeHidden();
  await expectLegibleMark(page);

  if (testInfo.project.name === "phone") {
    fs.mkdirSync(ARTIFACTS, { recursive: true });
    await page.screenshot({ path: ARTIFACTS + "/game-page-desc-azul-390-light.png" });
    await page.locator("footer.site-footer").scrollIntoViewIfNeeded();
    await page.locator("footer.site-footer").screenshot({ path: ARTIFACTS + "/bgg-footer-azul-390-light.png" });
    await page.evaluate(function () { window.scrollTo(0, 0); });
    await page.evaluate(function () { document.documentElement.setAttribute("data-theme", "dark"); });
    await expect(page.locator(".bgg-mark--for-dark")).toBeVisible();
    await expect(page.locator(".bgg-mark--for-light")).toBeHidden();
    await expect(desc).toBeVisible();
    await expectNoOverflow(page);
    await expectLegibleMark(page);
    await page.screenshot({ path: ARTIFACTS + "/game-page-desc-azul-390-dark.png" });
    await page.locator("footer.site-footer").scrollIntoViewIfNeeded();
    await page.locator("footer.site-footer").screenshot({ path: ARTIFACTS + "/bgg-footer-azul-390-dark.png" });
  } else {
    await page.evaluate(function () { document.documentElement.setAttribute("data-theme", "dark"); });
    await expect(page.locator(".bgg-mark--for-dark")).toBeVisible();
    await expect(desc).toBeVisible();
    await expectNoOverflow(page);
    await expectLegibleMark(page);
  }
});

test("a blurb-only game page has no description", async function ({ page }) {
  await page.goto("/game/wyrmspan/");
  await expect(page.locator("h2.title")).toHaveText("Wyrmspan");
  await expect(page.locator(".detail-desc")).toHaveCount(0);
  const blurb = await page.evaluate(function () {
    const json = JSON.parse(document.getElementById("games-json").textContent);
    const picker = json.enrich.wyrmspan && json.enrich.wyrmspan.picker;
    return picker && picker.blurb ? String(picker.blurb) : "";
  });
  expect(blurb).toBe("Fill three caves with dragons over four rounds, and finish with the most points.");
  await expect(page.locator(".detail-head")).not.toContainText(blurb);
  await expect(page.locator("footer.site-footer")).toBeVisible();
});

test("Game Day credits BoardGameGeek in the footer", async function ({ page }, testInfo) {
  await page.goto("/game-day.html");
  await expect(page.locator("h1")).toHaveText("Board Game Quick");
  await expect(page.locator(".site-footer-credit")).toHaveText("Game data from BoardGameGeek.");
  await expect(page.locator("footer.site-footer a.site-footer-bgg")).toHaveAttribute("href", "https://boardgamegeek.com");
  await expect(page.locator(".bgg-mark--for-light")).toBeVisible();
  await expectNoOverflow(page);
  await expectLegibleMark(page);
  if (testInfo.project.name === "phone") {
    fs.mkdirSync(ARTIFACTS, { recursive: true });
    await page.locator("footer.site-footer").screenshot({ path: ARTIFACTS + "/bgg-footer-gameday-390-light.png" });
    await page.evaluate(function () { document.documentElement.setAttribute("data-theme", "dark"); });
    await expect(page.locator(".bgg-mark--for-dark")).toBeVisible();
    await expect(page.locator(".bgg-mark--for-light")).toBeHidden();
    await expectNoOverflow(page);
    await expectLegibleMark(page);
    await page.locator("footer.site-footer").screenshot({ path: ARTIFACTS + "/bgg-footer-gameday-390-dark.png" });
  }

  await page.goto("/offline.html");
  await expect(page.locator("h1")).toHaveText("You're offline");
  await expect(page.locator(".site-footer-credit")).toHaveText("Game data from BoardGameGeek.");
  await expect(page.locator("footer.site-footer a.site-footer-bgg")).toHaveAttribute("href", "https://boardgamegeek.com");
  await expectNoOverflow(page);
  await expectLegibleMark(page);
});
