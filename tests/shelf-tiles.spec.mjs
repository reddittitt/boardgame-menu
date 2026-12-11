import fs from "fs";
import path from "path";
import { expect, test } from "@playwright/test";

const artifacts = "/opt/cursor/artifacts";

async function blockLive(page) {
  await page.route("**/*script.google.com/**", function (route) { return route.abort(); });
  await page.route("**/*script.googleusercontent.com/**", function (route) { return route.abort(); });
  await page.route("https://api.github.com/**", function (route) {
    return route.fulfill({ status: 404, contentType: "application/json", body: "{}" });
  });
}

async function setTheme(page, theme) {
  await page.evaluate(function (name) {
    document.documentElement.setAttribute("data-theme", name);
  }, theme);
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

async function chipPaint(locator) {
  return locator.evaluate(function (el) {
    const style = getComputedStyle(el);
    const before = getComputedStyle(el, "::before");
    const beforeBg = before.backgroundColor || "";
    const beforePaints = beforeBg !== "rgba(0, 0, 0, 0)" && beforeBg !== "transparent";
    return {
      color: style.color,
      background: beforePaints ? beforeBg : style.backgroundColor,
      wood: style.getPropertyValue("--sh-wood-card").trim(),
      accent: style.getPropertyValue("--sh-wood-accent").trim()
    };
  });
}

test.beforeEach(async function ({ page }) {
  await blockLive(page);
});

test("whose chips and group ratings pick up wood only on darkwood", async function ({ page }, testInfo) {
  test.skip(testInfo.project.name !== "desktop", "this test sets 320 and 390 itself");
  test.setTimeout(180000);
  fs.mkdirSync(artifacts, { recursive: true });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#/");
  const toggle = page.locator("#filter-toggle");
  if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.click();
  const whose = page.locator('.catalog-facet[data-facet="whose"]');
  await expect(whose).toBeVisible();
  const zeek = page.getByRole("button", { name: "Zeek’s games", exact: true });
  const players = page.locator('.filter-chip[data-facet="players"][data-value="2"]');
  await zeek.click();
  await players.click();

  async function overflow() {
    return page.evaluate(function () {
      return document.documentElement.scrollWidth - document.documentElement.clientWidth;
    });
  }

  for (const theme of ["classic", "dark", "darkwood", "neongrid"]) {
    await setTheme(page, theme);
    const who = await chipPaint(zeek);
    const player = await chipPaint(players);
    if (theme === "darkwood") {
      expect(who.color).toBe("rgb(21, 16, 13)");
      expect(who.accent).toBe("#e9b66a");
      expect(who.background).toBe("rgb(233, 182, 106)");
      expect(contrastRatio(who.color, who.background)).toBeGreaterThanOrEqual(4.5);
      expect(player.wood).toBe("");
      expect(player.color).toBe("rgb(255, 255, 255)");
    } else {
      expect(who.wood).toBe("");
      expect(who.color).toBe("rgb(255, 255, 255)");
    }
    expect(await overflow(), theme).toBeLessThanOrEqual(1);
    await whose.screenshot({
      path: path.join(artifacts, "whose-chips-390-" + theme + ".png"),
      animations: "disabled"
    });
  }

  await page.setViewportSize({ width: 320, height: 700 });
  await setTheme(page, "darkwood");
  expect(await overflow()).toBeLessThanOrEqual(1);
  await whose.screenshot({
    path: path.join(artifacts, "whose-chips-320-darkwood.png"),
    animations: "disabled"
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/game/7-wonders-duel/");
  const section = page.locator(".group-ratings");
  await expect(section).toBeVisible();
  await expect(section.locator(".group-ratings-name").first()).toHaveText("Cody");
  for (const theme of ["classic", "dark", "darkwood", "neongrid"]) {
    await setTheme(page, theme);
    const row = section.locator("li").first();
    const surface = await row.evaluate(function (el) {
      const style = getComputedStyle(el);
      return {
        bg: style.backgroundColor,
        color: style.color,
        wood: style.getPropertyValue("--sh-wood-card").trim()
      };
    });
    const square = await section.locator(".group-rating").first().evaluate(function (el) {
      const style = getComputedStyle(el);
      return { bg: style.backgroundColor, color: style.color };
    });
    expect(contrastRatio(square.color, square.bg)).toBeGreaterThanOrEqual(4.5);
    if (theme === "darkwood") {
      expect(surface.wood).toBe("#241812");
      expect(surface.bg).toBe("rgb(36, 24, 18)");
      expect(surface.color).toBe("rgb(241, 231, 216)");
      expect(contrastRatio(surface.color, surface.bg)).toBeGreaterThanOrEqual(4.5);
    } else {
      expect(surface.wood).toBe("");
    }
    await section.scrollIntoViewIfNeeded();
    await section.screenshot({
      path: path.join(artifacts, "group-ratings-section-390-" + theme + ".png"),
      animations: "disabled"
    });
  }

  await page.setViewportSize({ width: 320, height: 700 });
  await setTheme(page, "classic");
  expect(await overflow()).toBeLessThanOrEqual(1);
  const catalogWood = await page.evaluate(function () {
    return getComputedStyle(document.body).getPropertyValue("--sh-wood-card").trim();
  });
  expect(catalogWood).toBe("");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#/night");
  await setTheme(page, "darkwood");
  const nightZeek = page.getByRole("button", { name: "Zeek’s games", exact: true });
  await nightZeek.click();
  const nightWho = await chipPaint(nightZeek);
  expect(nightWho.color).toBe("rgb(21, 16, 13)");
  expect(nightWho.background).toBe("rgb(233, 182, 106)");
  expect(contrastRatio(nightWho.color, nightWho.background)).toBeGreaterThanOrEqual(4.5);
  const nightPlayers = page.getByRole("button", { name: "4 players", exact: true });
  await nightPlayers.click();
  const nightPlayer = await chipPaint(nightPlayers);
  expect(nightPlayer.wood).toBe("");
  expect(nightPlayer.color).toBe("rgb(255, 255, 255)");
  await page.locator(".gn-chips", { has: nightZeek }).screenshot({
    path: path.join(artifacts, "whose-chips-night-390-darkwood.png"),
    animations: "disabled"
  });

  await page.goto("/#/pick");
  await setTheme(page, "darkwood");
  const pickZeek = page.getByRole("button", { name: "Zeek’s games", exact: true });
  await expect(pickZeek).toBeVisible();
  await pickZeek.click();
  const pickWho = await chipPaint(pickZeek);
  expect(pickWho.color).toBe("rgb(21, 16, 13)");
  expect(pickWho.background).toBe("rgb(233, 182, 106)");
  expect(contrastRatio(pickWho.color, pickWho.background)).toBeGreaterThanOrEqual(4.5);
  await page.locator(".pick-chips", { has: pickZeek }).screenshot({
    path: path.join(artifacts, "whose-chips-pick-390-darkwood.png"),
    animations: "disabled"
  });

  await page.goto("/#/");
  await setTheme(page, "darkwood");
  await page.locator("#play-tonight-open").click();
  const tonightZeek = page.getByRole("button", { name: "Tonight, Zeek’s games", exact: true });
  await tonightZeek.click();
  const tonightWho = await chipPaint(tonightZeek);
  expect(tonightWho.color).toBe("rgb(21, 16, 13)");
  expect(tonightWho.background).toBe("rgb(233, 182, 106)");
  expect(contrastRatio(tonightWho.color, tonightWho.background)).toBeGreaterThanOrEqual(4.5);
  const tonightPlayers = page.getByRole("button", { name: "Tonight, 2 players", exact: true });
  await tonightPlayers.click();
  const tonightPlayer = await chipPaint(tonightPlayers);
  expect(tonightPlayer.wood).toBe("");
  expect(tonightPlayer.color).toBe("rgb(255, 255, 255)");
  await page.locator(".play-tonight-chips", { has: tonightZeek }).screenshot({
    path: path.join(artifacts, "whose-chips-tonight-390-darkwood.png"),
    animations: "disabled"
  });
});
