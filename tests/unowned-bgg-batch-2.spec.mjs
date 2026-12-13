import fs from "fs";
import { expect, test } from "@playwright/test";

const ARTIFACTS = "/opt/cursor/artifacts";
const OWNERS = ["Cody", "Zeek", "Tim", "John", "Ryan", "Andrew"];

async function blockLive(page) {
  await page.route("**/*", function (route) {
    const url = route.request().url();
    if (/boardgamegeek\.com|geekdo-images|geekdo\.com|firebase|googleapis|gstatic|script\.google|\/exec(?:\?|$)/i.test(url)) {
      return route.abort();
    }
    return route.continue();
  });
}

async function openGame(page, slug) {
  await page.goto("/game/" + slug + "/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("h2.title")).toBeVisible();
  await expect(page.locator(".cover img")).toBeVisible();
  await page.locator(".cover img").evaluate((img) => img.complete && img.naturalWidth > 40 ? true : new Promise((resolve) => {
    img.addEventListener("load", () => resolve(true), { once: true });
    img.addEventListener("error", () => resolve(false), { once: true });
  }));
}

async function setTheme(page, theme) {
  await page.evaluate((value) => {
    document.documentElement.setAttribute("data-theme", value);
    try { localStorage.setItem("theme", value); } catch (err) {}
  }, theme);
}

async function overflow(page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

test.use({ serviceWorkers: "block" });

test.beforeEach(async function ({ page }) {
  await blockLive(page);
});

test("unowned pages show sourced facts and no teach or owner", async function ({ page }, testInfo) {
  const width = testInfo.project.name === "phone" ? 390 : 1280;
  await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
  fs.mkdirSync(ARTIFACTS, { recursive: true });

  const games = [
    ["blood-on-the-clocktower", "Blood on the Clocktower", "2022", "5–21 players"],
    ["great-western-trail-new-zealand", "Great Western Trail: New Zealand", "2023", "1–4 players"],
    ["arkham-horror-the-card-game-revised-core-set", "Arkham Horror: The Card Game (Revised Core Set)", "2021", "1–4 players"]
  ];
  for (const [slug, name, year, players] of games) {
    await openGame(page, slug);
    await expect(page.locator("h2.title")).toHaveText(name);
    await expect(page.locator(".unowned-badge")).toHaveText("Not in a collection");
    await expect(page.locator(".unowned-note")).toHaveText("Not in a collection.");
    await expect(page.locator(".detail")).toContainText(year);
    await expect(page.locator(".detail")).toContainText(players);
    const cover = page.locator(".cover img");
    expect(await cover.evaluate((img) => img.naturalWidth)).toBeGreaterThan(40);
    await expect(page.locator("#teach-link, a.teach-open")).toHaveCount(0);
    await expect(page.locator("a.essential-link", { hasText: "Teach it" })).toHaveCount(0);
    await expect(page.locator("#setup-chapter")).toBeHidden();
    await expect(page.locator("#turn-chapter")).toBeHidden();
    await expect(page.locator("#end-chapter")).toBeHidden();
    const text = await page.locator(".detail").evaluate((el) => {
      const copy = el.cloneNode(true);
      copy.querySelectorAll(".group-ratings").forEach((node) => node.remove());
      return copy.innerText;
    });
    for (const owner of OWNERS) expect(text).not.toContain(owner);
    expect(text).not.toContain("View on publisher site");
    expect(await overflow(page)).toBeLessThanOrEqual(1);
  }

  await openGame(page, "great-western-trail-new-zealand");
  await expect(page.locator("h2.title")).not.toHaveText("Great Western Trail");
  await page.goto("/game/great-western-trail/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("h2.title")).toHaveText("Great Western Trail");
  await expect(page.locator(".unowned-badge")).toHaveCount(0);

  await openGame(page, "arkham-horror-the-card-game-revised-core-set");
  await expect(page.locator("h2.title")).not.toHaveText("Arkham Horror: The Card Game");
  await page.goto("/game/arkham-horror-the-card-game/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("h2.title")).toHaveText("Arkham Horror: The Card Game");

  const themes = [["classic", "light"], ["dark", "dark"], ["darkwood", "darkwood"], ["neongrid", "neongrid"]];
  await openGame(page, "blood-on-the-clocktower");
  for (const [theme, label] of themes) {
    await setTheme(page, theme);
    await expect(page.locator(".unowned-badge")).toBeVisible();
    const badge = await page.locator(".unowned-badge").evaluate((el) => {
      const style = getComputedStyle(el);
      return { color: style.color, background: style.backgroundColor, weight: style.fontWeight };
    });
    expect(badge.color).not.toBe(badge.background);
    expect(Number(badge.weight)).toBeGreaterThanOrEqual(700);
    expect(await overflow(page)).toBeLessThanOrEqual(1);
    await page.screenshot({ path: ARTIFACTS + "/unowned-clocktower-" + width + "-" + label + ".png" });
  }
  await openGame(page, "great-western-trail-new-zealand");
  for (const [theme, label] of [["classic", "light"], ["dark", "dark"]]) {
    await setTheme(page, theme);
    await expect(page.locator(".unowned-badge")).toBeVisible();
    expect(await overflow(page)).toBeLessThanOrEqual(1);
    await page.screenshot({ path: ARTIFACTS + "/unowned-gwtnz-" + width + "-" + label + ".png" });
  }
});

test("search finds the game and pickers do not treat it as owned", async function ({ page }) {
  await page.goto("/#/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#search-count")).toHaveText(/\d/);
  await page.locator("#search").fill("Blood on the Clocktower");
  await expect(page.locator('#game-grid a.card[href="/game/blood-on-the-clocktower/"]')).toHaveCount(0);

  await page.locator("header #quick-search-open").click();
  await page.locator("#quick-search-input").fill("Blood on the Clocktower");
  const hit = page.locator('#quick-search-results a[href="/game/blood-on-the-clocktower/"]');
  await expect(hit).toHaveCount(1);
  await expect(hit).toHaveText("Blood on the Clocktower");

  await page.goto("/#/pick?who=cody&q=Clocktower", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#pick-page")).toBeVisible();
  await expect(page.locator('[data-pick-slug="blood-on-the-clocktower"]')).toHaveCount(0);
  await page.goto("/#/pick?who=cody&q=Zealand", { waitUntil: "domcontentloaded" });
  await expect(page.locator('[data-pick-slug="great-western-trail-new-zealand"]')).toHaveCount(0);
  await page.goto("/#/pick?who=cody&q=Revised", { waitUntil: "domcontentloaded" });
  await expect(page.locator('[data-pick-slug="arkham-horror-the-card-game-revised-core-set"]')).toHaveCount(0);

  await page.goto("/#/?who=tim", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#search-count")).toHaveText(/\d/);
  await page.locator("#search").fill("Great Western Trail");
  await expect(page.locator('#game-grid a.card[href="/game/great-western-trail-new-zealand/"]')).toHaveCount(0);
  await expect(page.locator('#game-grid a.card[href="/game/great-western-trail/"]')).toHaveCount(1);

  await page.goto("/#/game/blood-on-the-clocktower", { waitUntil: "domcontentloaded" });
  await expect(page.locator("h2.title")).toHaveText("Blood on the Clocktower");
  await expect(page.locator(".unowned-badge")).toHaveText("Not in a collection");
});
