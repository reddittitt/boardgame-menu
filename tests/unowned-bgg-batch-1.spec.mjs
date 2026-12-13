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
    ["gaia-project", "Gaia Project", "2017", "1–4 players"],
    ["great-western-trail-second-edition", "Great Western Trail: Second Edition", "2021", "1–4 players"],
    ["pandemic-legacy-season-1", "Pandemic Legacy: Season 1", "2015", "2–4 players"]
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

  await openGame(page, "great-western-trail-second-edition");
  await expect(page.locator("h2.title")).not.toHaveText("Great Western Trail");
  await page.goto("/game/great-western-trail/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("h2.title")).toHaveText("Great Western Trail");
  await expect(page.locator(".unowned-badge")).toHaveCount(0);

  const themes = width === 390
    ? [["classic", "light"], ["dark", "dark"], ["darkwood", "darkwood"], ["neongrid", "neongrid"]]
    : [["classic", "light"], ["dark", "dark"], ["darkwood", "darkwood"], ["neongrid", "neongrid"]];
  await openGame(page, "gaia-project");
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
    await page.screenshot({ path: ARTIFACTS + "/unowned-gaia-" + width + "-" + label + ".png" });
  }
  await openGame(page, "great-western-trail-second-edition");
  for (const [theme, label] of [["classic", "light"], ["dark", "dark"]]) {
    await setTheme(page, theme);
    await expect(page.locator(".unowned-badge")).toBeVisible();
    expect(await overflow(page)).toBeLessThanOrEqual(1);
    await page.screenshot({ path: ARTIFACTS + "/unowned-gwt2e-" + width + "-" + label + ".png" });
  }
});

test("search finds the game and pickers do not treat it as owned", async function ({ page }) {
  await page.goto("/#/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#search-count")).toHaveText(/\d/);
  await page.locator("#search").fill("Gaia Project");
  await expect(page.locator('#game-grid a.card[href="/game/gaia-project/"]')).toHaveCount(0);

  await page.locator("header #quick-search-open").click();
  await page.locator("#quick-search-input").fill("Gaia Project");
  const hit = page.locator('#quick-search-results a[href="/game/gaia-project/"]');
  await expect(hit).toHaveCount(1);
  await expect(hit).toHaveText("Gaia Project");

  await page.goto("/#/pick?who=cody&q=Gaia", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#pick-page")).toBeVisible();
  await expect(page.locator('[data-pick-slug="gaia-project"]')).toHaveCount(0);
  await expect(page.locator('[data-pick-slug="dune-imperium"]')).toHaveCount(0);
  await expect(page.locator('[data-pick-slug="great-western-trail-second-edition"]')).toHaveCount(0);

  await page.goto("/#/?who=tim", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#search-count")).toHaveText(/\d/);
  await page.locator("#search").fill("Great Western Trail");
  await expect(page.locator('#game-grid a.card[href="/game/great-western-trail-second-edition/"]')).toHaveCount(0);
  await expect(page.locator('#game-grid a.card[href="/game/great-western-trail/"]')).toHaveCount(1);

  await page.goto("/#/game/gaia-project", { waitUntil: "domcontentloaded" });
  await expect(page.locator("h2.title")).toHaveText("Gaia Project");
  await expect(page.locator(".unowned-badge")).toHaveText("Not in a collection");
});
