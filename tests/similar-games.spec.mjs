import fs from "fs";
import { expect, test } from "@playwright/test";
import { cardsFor, loadSimilarModel } from "./similar-expect.mjs";

const ARTIFACTS = "/opt/cursor/artifacts";
const model = loadSimilarModel();

async function blockLive(page) {
  await page.route("**/*script.google.com/**", function (route) { return route.abort(); });
  await page.route("**/*script.googleusercontent.com/**", function (route) { return route.abort(); });
  await page.route("https://api.github.com/**", function (route) {
    return route.fulfill({ status: 404, contentType: "application/json", body: "{}" });
  });
}

function watchBgg(page) {
  const banned = [];
  page.on("request", function (req) {
    const url = req.url();
    if (/api\.geekdo\.com|xmlapi2|boardgamegeek\.com\/api|geekitem\/recs/i.test(url)) banned.push(url);
  });
  return banned;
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

test.beforeEach(async function ({ page }) {
  await blockLive(page);
});

test("Azul lists up to six BoardGameGeek recommendations", async function ({ page }, testInfo) {
  const banned = watchBgg(page);
  const expected = cardsFor(model, "azul");
  expect(expected.length).toBeGreaterThan(0);
  expect(expected.length).toBeLessThanOrEqual(6);
  expect(expected.some(function (card) { return card.href.startsWith("/game/"); })).toBe(true);

  await page.goto("/game/azul/");
  await expect(page.locator("h2.title")).toHaveText("Azul");
  const section = page.locator(".also-enjoy");
  await expect(section).toBeVisible();
  await expect(section.locator("h3")).toHaveText("You may also enjoy");
  const cards = section.locator(".also-card");
  await expect(cards).toHaveCount(expected.length);
  for (let i = 0; i < expected.length; i++) {
    const card = cards.nth(i);
    const want = expected[i];
    await expect(card).toHaveAttribute("href", want.href);
    await expect(card.locator(".also-card-name")).toHaveText(want.name);
    await expect(card.locator(".also-card-meta")).toHaveText(want.meta);
    if (want.flag) await expect(card.locator(".also-card-flag")).toHaveText(want.flag);
    else await expect(card.locator(".also-card-flag")).toHaveCount(0);
    if (want.external) {
      await expect(card).toHaveAttribute("target", "_blank");
      expect(want.href.startsWith("https://boardgamegeek.com/boardgame/")).toBe(true);
    }
    const src = await card.locator("img").getAttribute("src");
    if (want.cover) expect(src).toBe(want.cover);
  }
  expect(banned).toEqual([]);

  const place = await page.evaluate(function () {
    function top(el) {
      return el ? el.getBoundingClientRect().top + window.scrollY : null;
    }
    return {
      desc: top(document.querySelector(".detail-desc")),
      section: top(document.querySelector(".also-enjoy")),
      deck: top(document.querySelector("#chapter-deck")),
      deeper: top(document.querySelector("#go-deeper"))
    };
  });
  expect(place.section).toBeGreaterThan(place.desc);
  expect(place.deck).toBeGreaterThan(place.section);
  if (place.deeper != null) expect(place.deeper).toBeGreaterThan(place.section);
  await expectNoOverflow(page);
  await expect(section).not.toContainText("Owned by");

  await section.scrollIntoViewIfNeeded();
  if (testInfo.project.name === "phone") {
    fs.mkdirSync(ARTIFACTS, { recursive: true });
    await page.screenshot({ path: ARTIFACTS + "/similar-games-azul-390-light.png" });
    await section.screenshot({ path: ARTIFACTS + "/similar-games-azul-section-390-light.png" });
    await page.evaluate(function () { document.documentElement.setAttribute("data-theme", "dark"); });
    await expect(section).toBeVisible();
    await expectNoOverflow(page);
    await page.screenshot({ path: ARTIFACTS + "/similar-games-azul-390-dark.png" });
    await section.screenshot({ path: ARTIFACTS + "/similar-games-azul-section-390-dark.png" });
  } else {
    await page.evaluate(function () { document.documentElement.setAttribute("data-theme", "dark"); });
    await expect(section).toBeVisible();
    await expectNoOverflow(page);
  }
});

test("an off-catalog recommendation links to BoardGameGeek", async function ({ page }, testInfo) {
  const slug = model.order.find(function (key) {
    return cardsFor(model, key).some(function (card) { return card.flag === "Not in a collection"; });
  });
  expect(slug).toBeTruthy();
  const expected = cardsFor(model, slug).filter(function (card) { return card.flag === "Not in a collection"; })[0];
  await page.goto("/game/" + slug + "/");
  await expect(page.locator("h2.title")).toHaveText(model.games[slug].name);
  const card = page.locator(".also-card", { hasText: "Not in a collection" }).first();
  await expect(card).toBeVisible();
  await expect(card).toHaveAttribute("href", expected.href);
  await expect(card.locator(".also-card-meta")).toHaveText("BGG fans also like");
  await expect(card.locator(".also-card-name")).toHaveText(expected.name);
  const box = await card.boundingBox();
  const viewport = page.viewportSize();
  expect(box.x).toBeGreaterThanOrEqual(-1);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 1);
  await expectNoOverflow(page);
  if (testInfo.project.name === "phone") {
    fs.mkdirSync(ARTIFACTS, { recursive: true });
    await card.scrollIntoViewIfNeeded();
    await page.screenshot({ path: ARTIFACTS + "/similar-games-unowned-390-light.png" });
    await card.screenshot({ path: ARTIFACTS + "/similar-games-unowned-card-390-light.png" });
    await page.evaluate(function () { document.documentElement.setAttribute("data-theme", "dark"); });
    await expect(card).toBeVisible();
    await expectNoOverflow(page);
    await page.screenshot({ path: ARTIFACTS + "/similar-games-unowned-390-dark.png" });
    await card.screenshot({ path: ARTIFACTS + "/similar-games-unowned-card-390-dark.png" });
  }
});

test("Annulet has no similar-games section", async function ({ page }) {
  expect(cardsFor(model, "annulet")).toEqual([]);
  const pending = page.waitForResponse(function (res) { return res.url().includes("/data/similar/annulet.json"); });
  await page.goto("/game/annulet/");
  await pending;
  await expect(page.locator("h2.title")).toHaveText(model.games.annulet.name);
  await expect(page.locator(".also-enjoy")).toHaveCount(0);
  await expect(page.locator(".detail")).not.toContainText("You may also enjoy");
});

test("a game with no recs and no shared picker data has no section", async function ({ page }) {
  const slug = model.order.find(function (key) {
    const game = model.games[key];
    const mechanic = game.picker && game.picker.mechanic;
    const kinds = game.picker && Array.isArray(game.picker.kinds) && game.picker.kinds.length;
    return game.bggId && !mechanic && !kinds;
  });
  expect(slug).toBeTruthy();
  await page.route("**/data/similar/" + slug + ".json", async function (route) {
    await route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
  });
  const pending = page.waitForResponse(function (res) { return res.url().includes("/data/similar/" + slug + ".json"); });
  await page.goto("/game/" + slug + "/");
  await pending;
  await expect(page.locator("h2.title")).toHaveText(model.games[slug].name);
  await expect(page.locator(".also-enjoy")).toHaveCount(0);
});
