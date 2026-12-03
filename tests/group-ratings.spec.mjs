import fs from "fs";
import { expect, test } from "@playwright/test";

const ARTIFACTS = "/opt/cursor/artifacts";
const NAMES = ["Cody", "Zeek", "Tim", "John", "Ryan", "Andrew"];

async function blockLive(page) {
  await page.route("**/*script.google.com/**", function (route) { return route.abort(); });
  await page.route("**/*script.googleusercontent.com/**", function (route) { return route.abort(); });
  await page.route("https://api.github.com/**", function (route) {
    return route.fulfill({ status: 404, contentType: "application/json", body: "{}" });
  });
}

function card(page, slug) {
  return page.locator('#game-grid a.card[href="/game/' + slug + '/"]');
}

async function setTheme(page, theme) {
  await page.evaluate(function (value) {
    document.documentElement.setAttribute("data-theme", value);
  }, theme);
}

function contrast(bg, fg) {
  function channel(value) {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }
  function lum(rgb) {
    const parts = rgb.match(/\d+/g).map(Number);
    return 0.2126 * channel(parts[0]) + 0.7152 * channel(parts[1]) + 0.0722 * channel(parts[2]);
  }
  const lighter = Math.max(lum(bg), lum(fg));
  const darker = Math.min(lum(bg), lum(fg));
  return (lighter + 0.05) / (darker + 0.05);
}

async function expectReadable(square) {
  const colors = await square.evaluate(function (el) {
    const style = getComputedStyle(el);
    return { bg: style.backgroundColor, fg: style.color };
  });
  expect(contrast(colors.bg, colors.fg)).toBeGreaterThanOrEqual(4.5);
  return colors;
}

async function readCardLayout(locator) {
  return locator.evaluate(function (el) {
    const h2 = el.querySelector("h2");
    const thumb = el.querySelector(".thumb");
    const square = el.querySelector(".group-rating");
    const nameBox = h2.getBoundingClientRect();
    const thumbBox = thumb.getBoundingClientRect();
    const squareBox = square.getBoundingClientRect();
    const cardBox = el.getBoundingClientRect();
    return {
      clamp: getComputedStyle(h2).getPropertyValue("-webkit-line-clamp"),
      beside: nameBox.left >= thumbBox.right - 1 && nameBox.top < thumbBox.bottom && nameBox.bottom > thumbBox.top,
      namePastCover: nameBox.bottom - thumbBox.bottom,
      namePastCard: nameBox.right - cardBox.right,
      squareRight: squareBox.left >= nameBox.right - 1 && squareBox.right <= cardBox.right + 1,
      squareInsideCover: squareBox.top >= thumbBox.top - 1 && squareBox.bottom <= thumbBox.bottom + 1,
      height: Math.round(cardBox.height)
    };
  });
}

test.beforeEach(async function ({ page }) {
  await blockLive(page);
});

test("home cards show the group average only when someone rated the game", async function ({ page }, testInfo) {
  await page.goto("/#/");
  await page.addStyleTag({ content: "#game-grid .card { content-visibility: visible; }" });
  const duel = card(page, "7-wonders-duel");
  await expect(duel).toHaveCount(1);
  const square = duel.locator(".group-rating");
  await expect(square).toHaveText("9.0");
  await expect(square).toHaveAttribute("title", "Group rating 9.0 from 3 ratings.");
  await expect(square).toHaveAttribute("aria-label", "Group rating 9.0 from 3 ratings.");
  await expect(duel).toHaveAttribute("title", "7 Wonders Duel");
  await expect(duel).toHaveAccessibleName(/7 Wonders Duel/);
  await expect(duel.locator("h2")).toHaveCSS("-webkit-line-clamp", "2");

  const plain = card(page, "azul-duel");
  await expect(plain).toHaveCount(1);
  await expect(plain.locator(".group-rating")).toHaveCount(0);
  await expect(card(page, "60-second-city").locator(".group-rating")).toHaveCount(0);
  await expect(card(page, "spirit-island").locator(".group-rating")).toHaveText("8.3");
  await expect(card(page, "spirit-island").locator(".group-rating")).toHaveAttribute("title", "Group rating 8.3 from 2 ratings.");
  await expect(card(page, "john-company-second-edition").locator(".group-rating")).toHaveText("9.5");
  await expect(card(page, "moonrakers-titan-edition").locator(".group-rating")).toHaveText("10.0");
  await expect(card(page, "moonrakers-titan-edition").locator(".group-rating")).toHaveAttribute("title", "Group rating 10.0 from 1 rating.");

  await duel.evaluate(function (el) {
    const top = el.getBoundingClientRect().top + window.scrollY - 140;
    window.scrollTo(0, Math.max(0, top));
  });
  await expect(duel).toBeInViewport();
  const light = await readCardLayout(duel);
  expect(light.clamp).toBe("2");
  expect(light.beside).toBe(true);
  expect(light.namePastCover).toBeLessThanOrEqual(1);
  expect(light.namePastCard).toBeLessThanOrEqual(1);
  expect(light.squareRight).toBe(true);
  expect(light.squareInsideCover).toBe(true);
  const lightColors = await expectReadable(square);
  expect(lightColors.bg).toBe("rgb(24, 107, 64)");
  expect(lightColors.fg).toBe("rgb(255, 255, 255)");
  const spiritColors = await expectReadable(card(page, "spirit-island").locator(".group-rating"));
  expect(spiritColors.bg).toBe("rgb(29, 128, 76)");

  const heights = await page.evaluate(function () {
    return Array.prototype.map.call(document.querySelectorAll("#game-grid a.card"), function (el) {
      const rect = el.getBoundingClientRect();
      if (rect.height < 20 || rect.bottom < 0 || rect.top > window.innerHeight) return 0;
      return Math.round(rect.height);
    }).filter(Boolean);
  });
  expect(heights.length).toBeGreaterThan(1);
  expect(Math.max.apply(null, heights) - Math.min.apply(null, heights)).toBeLessThanOrEqual(1);
  const overflow = await page.evaluate(function () {
    return document.documentElement.scrollWidth - document.documentElement.clientWidth;
  });
  expect(overflow).toBeLessThanOrEqual(1);

  if (testInfo.project.name === "phone") {
    fs.mkdirSync(ARTIFACTS, { recursive: true });
    await page.screenshot({ path: ARTIFACTS + "/group-ratings-home-390-light.png" });
  }

  await setTheme(page, "dark");
  const dark = await readCardLayout(duel);
  expect(dark.clamp).toBe("2");
  expect(dark.beside).toBe(true);
  expect(dark.namePastCover).toBeLessThanOrEqual(1);
  expect(dark.squareRight).toBe(true);
  expect(dark.squareInsideCover).toBe(true);
  expect(dark.height).toBe(light.height);
  const darkColors = await expectReadable(square);
  expect(darkColors.bg).toBe("rgb(24, 107, 64)");
  expect(darkColors.fg).toBe("rgb(255, 255, 255)");

  if (testInfo.project.name === "phone") {
    await page.screenshot({ path: ARTIFACTS + "/group-ratings-home-390-dark.png" });
  }
});

test("the game page lists who rated it and skips everyone else", async function ({ page }, testInfo) {
  await page.goto("/game/7-wonders-duel/");
  await expect(page.locator("h2.title")).toHaveText("7 Wonders Duel");
  const section = page.locator(".group-ratings");
  await expect(section).toBeVisible();
  await expect(section.locator("h3")).toHaveText("Group ratings");
  const desc = page.locator(".detail-desc");
  if (await desc.count()) {
    const descBox = await desc.boundingBox();
    const sectionBox = await section.boundingBox();
    expect(sectionBox.y).toBeGreaterThan(descBox.y);
  }
  const items = section.locator("li");
  await expect(items).toHaveCount(3);
  await expect(items.nth(0).locator(".group-ratings-name")).toHaveText("Cody");
  await expect(items.nth(0).locator(".group-rating")).toHaveText("9.0");
  await expect(items.nth(1).locator(".group-ratings-name")).toHaveText("Tim");
  await expect(items.nth(1).locator(".group-rating")).toHaveText("9.0");
  await expect(items.nth(2).locator(".group-ratings-name")).toHaveText("Ryan");
  await expect(items.nth(2).locator(".group-rating")).toHaveText("9.0");
  await expect(section).not.toContainText("Zeek");
  await expect(section).not.toContainText("John");
  await expect(section).not.toContainText("Andrew");
  for (const item of [items.nth(0), items.nth(1), items.nth(2)]) {
    const colors = await expectReadable(item.locator(".group-rating"));
    expect(colors.fg).toBe("rgb(255, 255, 255)");
  }
  const outside = await page.locator(".detail").evaluate(function (el) {
    const clone = el.cloneNode(true);
    clone.querySelectorAll(".group-ratings").forEach(function (node) { node.remove(); });
    return clone.textContent || "";
  });
  expect(outside).not.toMatch(/\b(Cody|Zeek|Tim|John|Ryan|Andrew)\b/);
  expect(outside).not.toContain("Owned by");
  await expect(page.locator(".detail")).not.toContainText("codybumpus");
  await expect(page.locator(".detail")).not.toContainText("BronzeToe");
  await expect(page.locator(".detail")).not.toContainText("flying penguin");
  await expect(page.locator(".detail")).not.toContainText("jjleavelle");
  await expect(page.locator(".detail")).not.toContainText("rholla27");
  await expect(page.locator(".detail")).not.toContainText("foreigner56");
  const overflow = await page.evaluate(function () {
    return document.documentElement.scrollWidth - document.documentElement.clientWidth;
  });
  expect(overflow).toBeLessThanOrEqual(1);

  await section.evaluate(function (el) {
    const top = el.getBoundingClientRect().top + window.scrollY - 72;
    window.scrollTo(0, Math.max(0, top));
  });
  if (testInfo.project.name === "phone") {
    fs.mkdirSync(ARTIFACTS, { recursive: true });
    await page.screenshot({ path: ARTIFACTS + "/group-ratings-game-390-light.png" });
    await setTheme(page, "dark");
    await expect(section).toBeVisible();
    const colors = await expectReadable(items.nth(0).locator(".group-rating"));
    expect(colors.fg).toBe("rgb(255, 255, 255)");
    await page.screenshot({ path: ARTIFACTS + "/group-ratings-game-390-dark.png" });
  }

  await page.goto("/game/azul-duel/");
  await expect(page.locator("h2.title")).toHaveText("Azul Duel");
  await expect(page.locator(".group-ratings")).toHaveCount(0);
  await expect(page.locator(".detail")).not.toContainText("Owned by");

  await page.goto("/game/john-company-second-edition/");
  await expect(page.locator("h2.title")).toHaveText("John Company: Second Edition");
  const company = page.locator(".group-ratings li");
  await expect(company).toHaveCount(2);
  await expect(company.nth(0).locator(".group-ratings-name")).toHaveText("Cody");
  await expect(company.nth(0).locator(".group-rating")).toHaveText("9.0");
  await expect(company.nth(1).locator(".group-ratings-name")).toHaveText("Zeek");
  await expect(company.nth(1).locator(".group-rating")).toHaveText("10.0");

  await page.goto("/#/lists/strategy");
  await expect(page.locator(".list-game a.card").first()).toBeVisible();
  await expect(page.locator(".list-game .group-rating")).toHaveCount(0);

  await page.goto("/#/");
  const toggle = page.locator("#filter-toggle");
  if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.click();
  for (const name of NAMES) {
    await expect(page.getByRole("button", { name: name + "’s games", exact: true })).toBeVisible();
  }
});
