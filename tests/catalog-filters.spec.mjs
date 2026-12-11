import { expect, test } from "@playwright/test";
import fs from "fs";
import path from "path";

async function waitForList(page) {
  await page.waitForFunction(() => {
    const count = document.getElementById("search-count");
    const grid = document.getElementById("game-grid");
    if (!count || !grid) return false;
    const split = (count.textContent || "").match(/(\d+)\s+owned,\s+(\d+)\s+preordered/);
    const match = (count.textContent || "").match(/^(\d+)/);
    if (!split && !match) return false;
    const shown = split ? Number(split[1]) + Number(split[2]) : Number(match[1]);
    const cards = grid.querySelectorAll("a.card").length;
    const empty = grid.querySelector(".empty-note");
    return empty ? shown === 0 : cards === shown;
  });
}

async function openFilters(page) {
  const toggle = page.locator("#filter-toggle");
  if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.click();
  await expect(page.locator("#catalog-filter-panel")).toBeVisible();
}

function card(page, slug) {
  return page.locator('a.card[href="/game/' + slug + '/"]');
}

async function expectFullCatalog(page, total) {
  const text = (await page.locator("#search-count").innerText()).trim();
  const split = text.match(/^(\d+) owned, (\d+) preordered$/);
  if (split) {
    expect(Number(split[1]) + Number(split[2])).toBe(total);
    return;
  }
  expect(text).toBe(total + " games");
}

async function expectNarrowedCatalog(page) {
  const text = (await page.locator("#search-count").innerText()).trim();
  const split = text.match(/^(\d+) owned, (\d+) preordered$/);
  const cards = await page.locator("#game-grid a.card").count();
  if (split) {
    expect(Number(split[1]) + Number(split[2])).toBe(cards);
    expect(cards).toBeLessThan(786);
    return;
  }
  expect(text).toContain("of 786");
}

test.beforeEach(async ({ page }) => {
  await page.goto("/#/");
  await waitForList(page);
});

test("player, time, and weight chips filter the list and combine with search", async ({ page }) => {
  await expectFullCatalog(page, 786);
  await expect(page.locator("#catalog-filter-panel")).toBeHidden();
  const searchSize = await page.locator("#search").evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(searchSize).toBeGreaterThanOrEqual(16);

  await openFilters(page);
  const chipSize = await page.locator('.filter-chip[data-value="2"]').evaluate((el) => {
    return parseFloat(getComputedStyle(el).fontSize);
  });
  expect(chipSize).toBeGreaterThanOrEqual(16);

  await page.getByRole("button", { name: "2 players", exact: true }).click();
  await waitForList(page);
  await expectNarrowedCatalog(page);
  await expect(card(page, "patchwork")).toHaveCount(1);
  await expect(card(page, "azul")).toHaveCount(1);
  await expect(card(page, "flip-7")).toHaveCount(0);
  await expect(page.locator("#filter-summary")).toHaveText("2 players");
  await expect(page).toHaveURL(/players=2/);

  const selected = page.locator('.filter-chip[data-facet="players"][data-value="2"]');
  await expect(selected).toHaveAttribute("aria-pressed", "true");
  const paint = await selected.evaluate((el) => {
    const before = getComputedStyle(el, "::before");
    return {
      text: el.textContent,
      color: getComputedStyle(el).color,
      background: before.backgroundColor,
      content: before.content,
    };
  });
  expect(paint.text).toBe("2");
  expect(paint.color).toBe("rgb(255, 255, 255)");
  expect(paint.background).toContain("0, 122, 255");
  expect(paint.content).not.toMatch(/✓|✔|check/i);

  await page.getByRole("button", { name: "4 players", exact: true }).click();
  await waitForList(page);
  await expect(selected).toHaveAttribute("aria-pressed", "false");
  await expect(card(page, "patchwork")).toHaveCount(0);
  await expect(card(page, "azul")).toHaveCount(1);
  await expect(card(page, "7-wonders")).toHaveCount(1);

  await page.getByRole("button", { name: "Best at this player count", exact: true }).click();
  await waitForList(page);
  await expect(page.locator("#filter-summary")).toHaveText("Best at 4");
  await expect(card(page, "7-wonders")).toHaveCount(1);
  await expect(card(page, "azul")).toHaveCount(0);

  await page.getByRole("button", { name: "4 players", exact: true }).click();
  await page.getByRole("button", { name: "7 or more players", exact: true }).click();
  await waitForList(page);
  await expect(card(page, "codenames")).toHaveCount(1);
  await expect(card(page, "flip-7")).toHaveCount(0);
  await expect(card(page, "cascadia")).toHaveCount(0);

  await page.getByRole("button", { name: "Best at this player count", exact: true }).click();
  await page.getByRole("button", { name: "7 or more players", exact: true }).click();
  await page.getByRole("button", { name: "Under 30 minutes", exact: true }).click();
  await waitForList(page);
  await expect(card(page, "codenames")).toHaveCount(1);
  await expect(card(page, "patchwork")).toHaveCount(1);
  await expect(card(page, "jaipur")).toHaveCount(0);
  await expect(card(page, "azul")).toHaveCount(0);

  await page.getByRole("button", { name: "Under 30 minutes", exact: true }).click();
  await page.getByRole("button", { name: "30 to 60 minutes", exact: true }).click();
  await waitForList(page);
  await expect(card(page, "jaipur")).toHaveCount(1);
  await expect(card(page, "azul")).toHaveCount(1);
  await expect(card(page, "codenames")).toHaveCount(0);
  await expect(card(page, "marvel-villainous")).toHaveCount(1);

  await page.getByRole("button", { name: "2 players", exact: true }).click();
  await waitForList(page);
  await expect(card(page, "marvel-villainous")).toHaveCount(1);
  await page.getByRole("button", { name: "30 to 60 minutes", exact: true }).click();
  await page.getByRole("button", { name: "60 to 120 minutes", exact: true }).click();
  await waitForList(page);
  await expect(card(page, "marvel-villainous")).toHaveCount(0);
  await page.getByRole("button", { name: "2 players", exact: true }).click();
  await page.getByRole("button", { name: "4 players", exact: true }).click();
  await waitForList(page);
  await expect(card(page, "marvel-villainous")).toHaveCount(1);

  await page.getByRole("button", { name: "4 players", exact: true }).click();
  await page.getByRole("button", { name: "60 to 120 minutes", exact: true }).click();
  await page.getByRole("button", { name: "2 hours or more", exact: true }).click();
  await waitForList(page);
  await expect(card(page, "john-company-second-edition")).toHaveCount(1);
  await expect(card(page, "azul")).toHaveCount(0);

  await page.getByRole("button", { name: "2 hours or more", exact: true }).click();
  await page.getByRole("button", { name: "Light weight", exact: true }).click();
  await waitForList(page);
  await expect(card(page, "azul")).toHaveCount(1);
  await expect(card(page, "7-wonders")).toHaveCount(0);
  await expect(card(page, "chess")).toHaveCount(0);
  await expect(card(page, "sea-salt-and-paper")).toHaveCount(0);

  await page.getByRole("button", { name: "Light weight", exact: true }).click();
  await page.getByRole("button", { name: "Medium-light weight", exact: true }).click();
  await waitForList(page);
  await expect(card(page, "7-wonders")).toHaveCount(1);
  await expect(card(page, "azul")).toHaveCount(0);

  await page.getByRole("button", { name: "Medium-light weight", exact: true }).click();
  await page.getByRole("button", { name: "Medium-heavy weight", exact: true }).click();
  await waitForList(page);
  await expect(card(page, "chess")).toHaveCount(1);
  await expect(card(page, "john-company-second-edition")).toHaveCount(0);
  await expect(card(page, "spirit-island")).toHaveCount(0);

  await page.getByRole("button", { name: "Medium-heavy weight", exact: true }).click();
  await page.getByRole("button", { name: "Heavy weight", exact: true }).click();
  await waitForList(page);
  await expectNarrowedCatalog(page);
  await expect(card(page, "john-company-second-edition")).toHaveCount(1);
  await expect(card(page, "spirit-island")).toHaveCount(1);
  await expect(card(page, "chess")).toHaveCount(0);

  await page.getByRole("button", { name: "Heavy weight", exact: true }).click();
  await page.getByRole("button", { name: "2 players", exact: true }).click();
  await page.getByRole("button", { name: "Under 30 minutes", exact: true }).click();
  await page.getByRole("button", { name: "Light weight", exact: true }).click();
  await waitForList(page);
  await expect(card(page, "patchwork")).toHaveCount(1);
  await expect(card(page, "codenames")).toHaveCount(1);
  await expect(card(page, "kingdomino")).toHaveCount(1);
  await expect(card(page, "azul")).toHaveCount(0);

  await page.getByLabel("Search games").fill("azul");
  await waitForList(page);
  await expect(card(page, "azul")).toHaveCount(0);
  await expect(card(page, "patchwork")).toHaveCount(0);
  await expect(page.locator("#search-count")).toHaveText("0 of 786 games");

  await page.getByRole("button", { name: "Under 30 minutes", exact: true }).click();
  await page.getByRole("button", { name: "Light weight", exact: true }).click();
  await page.getByRole("button", { name: "2 players", exact: true }).click();
  await waitForList(page);
  await expect(card(page, "azul")).toHaveCount(1);
  await expect(card(page, "codenames")).toHaveCount(0);

  await page.getByLabel("Search games").fill("houdini");
  await waitForList(page);
  await expect(card(page, "unmatched")).toHaveCount(1);

  await page.locator("#search-clear").click();
  await waitForList(page);
  await expect(page.getByLabel("Search games")).toHaveValue("");
  await expect(card(page, "unmatched")).toHaveCount(1);
  await expect(card(page, "azul")).toHaveCount(1);
  await expect(page).not.toHaveURL(/q=/);

  await page.getByRole("button", { name: "2 players", exact: true }).click();
  await page.locator("#catalog-clear").click();
  await waitForList(page);
  await expectFullCatalog(page, 786);
  await expect(page.locator("#catalog-clear")).toBeHidden();
  await expect(page).not.toHaveURL(/players=|time=|weight=|best=|who=|q=/);
  await expect(card(page, "suburbia")).toHaveCount(1);
  await expect(card(page, "guess-in-10-animal-planet")).toHaveCount(1);
});

test("Any keeps games that are missing a value, and a note counts the ones a filter hides", async ({ page }) => {
  await expect(page.locator("#filter-hidden")).toBeHidden();
  await expect(page.locator('.filter-chip[data-facet="players"][data-value=""]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('.filter-chip[data-facet="time"][data-value=""]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('.filter-chip[data-facet="weight"][data-value=""]')).toHaveAttribute("aria-pressed", "true");

  await openFilters(page);
  const any = page.getByRole("button", { name: "Any player count", exact: true });
  const anyBox = await any.boundingBox();
  expect(anyBox.height).toBeGreaterThanOrEqual(44);
  const anySize = await any.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(anySize).toBeGreaterThanOrEqual(16);

  await expect(card(page, "suburbia")).toHaveCount(1);
  await expect(card(page, "guess-in-10-animal-planet")).toHaveCount(1);
  await expect(card(page, "jenga-maker")).toHaveCount(1);
  await expect(card(page, "sea-salt-and-paper")).toHaveCount(1);

  await page.getByRole("button", { name: "4 players", exact: true }).click();
  await waitForList(page);
  await expect(card(page, "suburbia")).toHaveCount(0);
  await expect(card(page, "azul")).toHaveCount(1);
  await expect(page.locator("#filter-hidden")).toHaveText("1 game hidden (no player count)");
  await expect(any).toHaveAttribute("aria-pressed", "false");
  await expect(page).toHaveURL(/players=4/);
  await expect(page).not.toHaveURL(/hidden=/);

  await any.click();
  await waitForList(page);
  await expect(any).toHaveAttribute("aria-pressed", "true");
  await expect(card(page, "suburbia")).toHaveCount(1);
  await expect(page.locator("#filter-hidden")).toBeHidden();
  await expect(page).not.toHaveURL(/players=/);

  await page.getByRole("button", { name: "Under 30 minutes", exact: true }).click();
  await waitForList(page);
  await expect(card(page, "guess-in-10-animal-planet")).toHaveCount(0);
  await expect(card(page, "jenga-maker")).toHaveCount(0);
  await expect(card(page, "suburbia")).toHaveCount(0);
  await expect(page.locator("#filter-hidden")).toHaveText("2 games hidden (no play time)");

  await page.getByRole("button", { name: "Any play time", exact: true }).click();
  await page.getByRole("button", { name: "Light weight", exact: true }).click();
  await waitForList(page);
  await expect(card(page, "sea-salt-and-paper")).toHaveCount(0);
  await expect(card(page, "azul")).toHaveCount(1);
  await expect(card(page, "suburbia")).toHaveCount(0);
  await expect(page.locator("#filter-hidden")).toHaveText("24 games hidden (no weight)");

  await page.getByLabel("Search games").fill("sea salt");
  await waitForList(page);
  await expect(page.locator("#search-count")).toHaveText("0 of 786 games");
  await expect(page.locator("#filter-hidden")).toHaveText("2 games hidden (no weight)");
  await expect(page.locator("#filter-hidden")).not.toContainText(/Cody|Zeek|Tim|John|Ryan|Andrew/);

  await page.locator("#search-clear").click();
  await page.getByRole("button", { name: "Any weight", exact: true }).click();
  await page.getByRole("button", { name: "2 players", exact: true }).click();
  await page.getByRole("button", { name: "Under 30 minutes", exact: true }).click();
  await page.getByRole("button", { name: "Light weight", exact: true }).click();
  await waitForList(page);
  await expect(page.locator("#filter-hidden")).toHaveText("12 games hidden (no play time or weight)");
  await expect(page.locator("#filter-summary")).toHaveText("2 players · Under 30 min · Light");

  await page.getByRole("button", { name: "Cody’s games", exact: true }).click();
  await waitForList(page);
  const note = page.locator("#filter-hidden");
  await expect(note).toHaveText("7 games hidden (no weight)");
  await expect(note).not.toContainText(/Cody|Zeek|Tim|John|Ryan|Andrew/);
  await expect(page.locator("#game-grid")).not.toContainText(/Cody|Zeek|Tim|John|Ryan|Andrew/);
  await expect(page).toHaveURL(/players=2/);
  await expect(page).toHaveURL(/time=under30/);
  await expect(page).toHaveURL(/weight=light/);
  await expect(page).toHaveURL(/who=cody/);

  await page.reload();
  await waitForList(page);
  await expect(page.locator("#filter-summary")).toHaveText("2 players · Under 30 min · Light · Cody");
  await expect(note).toHaveText("7 games hidden (no weight)");
  await expect(page.locator("#filter-hidden")).not.toContainText(/Cody|Zeek|Tim|John|Ryan|Andrew/);
});

test("missing fields stay listed until that filter is on", async ({ page }) => {
  await openFilters(page);
  await expect(card(page, "suburbia")).toHaveCount(1);
  await expect(card(page, "guess-in-10-animal-planet")).toHaveCount(1);
  await expect(card(page, "sea-salt-and-paper")).toHaveCount(1);

  await page.getByRole("button", { name: "60 to 120 minutes", exact: true }).click();
  await waitForList(page);
  await expect(card(page, "suburbia")).toHaveCount(1);
  await expect(card(page, "guess-in-10-animal-planet")).toHaveCount(0);

  await page.getByRole("button", { name: "60 to 120 minutes", exact: true }).click();
  await page.getByRole("button", { name: "3 players", exact: true }).click();
  await waitForList(page);
  await expect(card(page, "suburbia")).toHaveCount(0);
  await expect(card(page, "guess-in-10-animal-planet")).toHaveCount(1);

  await page.getByRole("button", { name: "Best at this player count", exact: true }).click();
  await waitForList(page);
  await expect(card(page, "suburbia")).toHaveCount(1);
  await expect(page.locator("#filter-hidden")).toHaveText("55 games hidden (no best player count)");

  await page.getByRole("button", { name: "3 players", exact: true }).click();
  await page.getByRole("button", { name: "Light weight", exact: true }).click();
  await waitForList(page);
  await expect(card(page, "sea-salt-and-paper")).toHaveCount(0);
  await expect(card(page, "azul")).toHaveCount(1);
});

test("filters survive a game page and a direct link", async ({ page }) => {
  await openFilters(page);
  await page.getByRole("button", { name: "4 players", exact: true }).click();
  await waitForList(page);
  await card(page, "7-wonders").click();
  await expect(page.locator("h2.title")).toHaveText("7 Wonders");
  await expect(page.getByRole("link", { name: "Teach it" })).toBeVisible();
  await page.getByRole("link", { name: "Teach it" }).click();
  await expect(page.locator("h2.title")).toHaveText("Teach it");
  await page.locator(".back-link").first().click();
  await expect(page.locator("h2.title")).toHaveText("7 Wonders");
  await page.locator(".back-link").first().click();
  await waitForList(page);
  await expect(page).toHaveURL(/players=4/);
  await expect(page.locator("#filter-summary")).toHaveText("4 players");
  await expect(card(page, "7-wonders")).toHaveCount(1);
  await expect(card(page, "patchwork")).toHaveCount(0);

  await page.reload();
  await waitForList(page);
  await expect(page.locator("#filter-summary")).toHaveText("4 players");
  await expect(card(page, "patchwork")).toHaveCount(0);

  await page.goto("/#/?players=2&time=under30&weight=light&q=king");
  await waitForList(page);
  await expect(page.getByLabel("Search games")).toHaveValue("king");
  await expect(card(page, "kingdomino")).toHaveCount(1);
  await expect(card(page, "azul")).toHaveCount(0);
});

test("the filter row stays in the viewport width", async ({ page }, testInfo) => {
  await openFilters(page);
  await page.getByRole("button", { name: "2 players", exact: true }).click();
  await page.getByRole("button", { name: "Under 30 minutes", exact: true }).click();
  await page.getByRole("button", { name: "Medium-light weight", exact: true }).click();
  await waitForList(page);
  const overflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth - document.documentElement.clientWidth;
  });
  expect(overflow).toBeLessThanOrEqual(1);
  const gridTop = await page.locator("#game-grid").evaluate((el) => el.getBoundingClientRect().top);
  if (testInfo.project.name === "phone") {
    await page.locator("#filter-toggle").click();
    await expect(page.locator("#catalog-filter-panel")).toBeHidden();
    const collapsedTop = await page.locator("#game-grid").evaluate((el) => el.getBoundingClientRect().top);
    expect(collapsedTop).toBeLessThan(520);
    expect(collapsedTop).toBeLessThan(gridTop);
  }
});

test("phone screenshots of Any and the hidden-count note", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "phone", "phone screenshots only");
  const dir = "/opt/cursor/artifacts";
  fs.mkdirSync(dir, { recursive: true });
  await openFilters(page);
  await page.screenshot({ path: path.join(dir, "filters-any-phone.png") });
  await page.getByRole("button", { name: "2 players", exact: true }).click();
  await page.getByRole("button", { name: "Under 30 minutes", exact: true }).click();
  await page.getByRole("button", { name: "Light weight", exact: true }).click();
  await waitForList(page);
  await expect(page.locator("#filter-hidden")).toHaveText("12 games hidden (no play time or weight)");
  await page.locator("#filter-hidden").scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(dir, "filters-hidden-note-phone.png") });
  await page.locator("#filter-toggle").click();
  await expect(page.locator("#catalog-filter-panel")).toBeHidden();
  await page.screenshot({ path: path.join(dir, "filters-hidden-summary-phone.png") });
});

test("phone filter screenshots", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "phone", "phone screenshots only");
  const dir = path.join(process.cwd(), "test-results", "filter-screens");
  fs.mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: path.join(dir, "filters-phone-collapsed.png") });
  await openFilters(page);
  await page.screenshot({ path: path.join(dir, "filters-phone-open.png") });
  await page.getByRole("button", { name: "4 players", exact: true }).click();
  await page.getByRole("button", { name: "30 to 60 minutes", exact: true }).click();
  await page.getByRole("button", { name: "Light weight", exact: true }).click();
  await waitForList(page);
  await page.screenshot({ path: path.join(dir, "filters-phone-selected.png") });
  await page.locator("#filter-toggle").click();
  await page.screenshot({ path: path.join(dir, "filters-phone-summary.png") });
});

test("offline list still filters and the worker skips other origins", async ({ page, context }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one offline pass");
  const swText = await page.evaluate(async () => {
    const res = await fetch("./sw.js");
    return res.text();
  });
  expect(swText).toContain("url.origin !== self.location.origin");
  expect(swText).toContain('VERSION = "2026.11.21.106"');

  await page.waitForFunction(async () => {
    const ready = await navigator.serviceWorker.ready;
    if (!ready.active) return false;
    const cache = await caches.open("bgquick-shell-2026.11.21.106");
    const keys = await cache.keys();
    return keys.some((req) => /index\.html/.test(req.url));
  });

  await context.setOffline(true);
  const cross = await page.evaluate(async () => {
    try {
      const res = await fetch("https://example.com/bgquick-probe");
      const text = await res.text();
      return { failed: false, status: res.status, type: res.type, looksLikeApp: text.includes("Board Game Quick") };
    } catch (err) {
      return { failed: true, name: err.name };
    }
  });
  expect(cross.failed).toBe(true);

  await page.reload();
  await waitForList(page);
  await expectFullCatalog(page, 786);
  await openFilters(page);
  await page.getByRole("button", { name: "2 players", exact: true }).click();
  await waitForList(page);
  await expectNarrowedCatalog(page);
  await expect(card(page, "patchwork")).toHaveCount(1);
  await expect(card(page, "flip-7")).toHaveCount(0);
  await page.getByLabel("Search games").fill("patch");
  await waitForList(page);
  await expect(card(page, "patchwork")).toHaveCount(1);
  await expect(card(page, "azul")).toHaveCount(0);
});

const RATING_OVERRIDES = {
  "moonrakers-titan-edition": { bggId: "270239", rating: 10 },
  "air-land-and-sea-critters-at-war": { bggId: "247367", rating: 7 },
  "critters-at-war-flies-lies-and-supplies": { bggId: "358981", rating: 7 },
};
const RATING_MEMBERS = ["m1", "m2", "m3", "m4", "m5", "m6"];

function slugifyName(value) {
  return String(value).toLowerCase().replace(/[:'"]/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function roundRating(value) {
  const n = Number(value);
  if (!isFinite(n) || n <= 0) return null;
  return Math.round((n + 1e-9) * 10) / 10;
}

function weightBandOf(value) {
  const n = Number(value);
  if (!isFinite(n)) return "";
  if (n < 2) return "light";
  if (n < 2.5) return "medium-light";
  if (n < 3.5) return "medium";
  if (n < 4) return "medium-heavy";
  return "heavy";
}

function inCatalogView(game, view) {
  if (view === "group") return game.group === true;
  if (view === "mine") {
    if (game.mine === true) return true;
    if (game.group === true) return false;
    return true;
  }
  return true;
}

async function ratingCatalog(page) {
  const catalog = await page.evaluate(() => JSON.parse(document.getElementById("games-json").textContent));
  const ratings = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data/group-ratings.json"), "utf8"));
  const games = catalog.names.map((name) => {
    const slug = slugifyName(name);
    const game = Object.assign({ name, slug }, catalog.enrich[slug] || {});
    const override = RATING_OVERRIDES[slug];
    if (override) game.myRating = override.rating;
    game.lookupId = override && override.bggId ? override.bggId : (game.bggId ? String(game.bggId) : "");
    return game;
  }).filter((game) => game.unowned !== true);
  function groupAverage(game) {
    const id = game.lookupId;
    if (!id) return null;
    const rows = [];
    RATING_MEMBERS.forEach((member) => {
      const book = ratings[member];
      if (!book || !Object.prototype.hasOwnProperty.call(book, id)) return;
      const n = Number(book[id]);
      if (!isFinite(n) || n <= 0) return;
      rows.push(n);
    });
    if (!rows.length) return null;
    return roundRating(rows.reduce((sum, n) => sum + n, 0) / rows.length);
  }
  function shown(game, source) {
    if (source === "group") return groupAverage(game);
    if (source === "my") return roundRating(game.myRating);
    if (source === "bgg") return roundRating(game.bggRating);
    return null;
  }
  return { games, shown };
}

function passesRating(shown, min) {
  if (shown == null) return false;
  if (min == null || min === "") return true;
  return shown >= Number(min);
}

async function listedSlugs(page) {
  return page.locator("#game-grid a.card").evaluateAll((els) => {
    return els.map((el) => {
      const href = el.getAttribute("href") || "";
      const match = href.match(/\/game\/([^/]+)/);
      return match ? match[1] : "";
    }).filter(Boolean);
  });
}

function expectSameSlugs(actual, expected) {
  const left = actual.slice().sort();
  const right = expected.slice().sort();
  expect(left).toEqual(right);
}

test("rating source and minimum filter All Games", async ({ page }) => {
  const { games, shown } = await ratingCatalog(page);
  const people = /Cody|Zeek|Tim|John|Ryan|Andrew/;
  await openFilters(page);
  const ratingFacet = page.locator('.catalog-facet[data-facet="rating"]');
  await expect(ratingFacet).toBeVisible();
  await expect(ratingFacet).not.toContainText(people);
  await expect(page.getByRole("button", { name: "Cody’s games", exact: true })).toBeVisible();

  const thresholds = page.locator('.filter-chip[data-facet="min"]');
  await expect(thresholds).toHaveCount(7);
  const thresholdCount = await thresholds.count();
  for (let i = 0; i < thresholdCount; i++) {
    await expect(thresholds.nth(i)).toHaveAttribute("aria-disabled", "true");
  }
  await expect(page.locator("#rating-min-hint")).toHaveText("Choose a rating source first.");
  const eight = page.getByRole("button", { name: "At least 8", exact: true });
  await eight.click({ force: true });
  await waitForList(page);
  await expectFullCatalog(page, 786);
  await expect(page).not.toHaveURL(/min=/);
  await expect(eight).toHaveAttribute("aria-disabled", "true");

  const chipBox = await page.getByRole("button", { name: "My rating", exact: true }).boundingBox();
  expect(chipBox.height).toBeGreaterThanOrEqual(44);
  const chipSize = await page.getByRole("button", { name: "Rating from the group", exact: true }).evaluate((el) => {
    return parseFloat(getComputedStyle(el).fontSize);
  });
  expect(chipSize).toBeGreaterThanOrEqual(16);

  await page.getByRole("button", { name: "Rating from the group", exact: true }).click();
  await waitForList(page);
  await expect(thresholds.first()).not.toHaveAttribute("aria-disabled", "true");
  await expect(page.locator("#rating-min-hint")).toBeHidden();
  await expect(page.locator("#filter-summary")).toHaveText("Group rating (any)");
  await expect(page).toHaveURL(/rate=group/);
  await expect(page).not.toHaveURL(/min=/);

  const withSquare = games.filter((game) => shown(game, "group") != null).map((game) => game.slug);
  expectSameSlugs(await listedSlugs(page), withSquare);
  const hiddenGroup = games.length - withSquare.length;
  const hiddenLabel = hiddenGroup === 1 ? "1 game hidden" : hiddenGroup + " games hidden";
  await expect(page.locator("#filter-hidden")).toHaveText(hiddenLabel + " (no group rating yet)");
  const squares = await page.locator("#game-grid .group-rating").allTextContents();
  expect(squares.length).toBe(withSquare.length);

  await eight.click();
  await waitForList(page);
  await expect(page.locator("#filter-summary")).toHaveText("Group rating 8+");
  await expect(page).toHaveURL(/rate=group/);
  await expect(page).toHaveURL(/min=8/);
  await expect(page.getByRole("button", { name: "Rating from the group", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(eight).toHaveAttribute("aria-pressed", "true");
  const groupEight = games.filter((game) => passesRating(shown(game, "group"), "8")).map((game) => game.slug);
  const groupBelow = games.filter((game) => {
    const value = shown(game, "group");
    return value != null && value < 8;
  }).map((game) => game.slug);
  expect(groupEight.length).toBeGreaterThan(0);
  expect(groupBelow.length).toBeGreaterThan(0);
  expectSameSlugs(await listedSlugs(page), groupEight);
  const shownSquares = await page.locator("#game-grid .group-rating").evaluateAll((els) => {
    return els.map((el) => ({
      slug: ((el.closest("a.card") || {}).getAttribute("href") || "").match(/\/game\/([^/]+)/)[1],
      text: (el.textContent || "").trim(),
    }));
  });
  expect(shownSquares.length).toBe(groupEight.length);
  const bySlug = {};
  games.forEach((game) => { bySlug[game.slug] = game; });
  shownSquares.forEach((row) => {
    expect(parseFloat(row.text)).toBeGreaterThanOrEqual(8);
    expect(row.text).toBe(shown(bySlug[row.slug], "group").toFixed(1));
  });
  for (const slug of groupBelow.slice(0, 3)) await expect(card(page, slug)).toHaveCount(0);
});

test("my rating and BGG rating thresholds, then Any clears them", async ({ page }) => {
  const { games, shown } = await ratingCatalog(page);
  const bySlug = {};
  games.forEach((game) => { bySlug[game.slug] = game; });
  await openFilters(page);
  await page.getByRole("button", { name: "Rating from the group", exact: true }).click();
  await page.getByRole("button", { name: "At least 8", exact: true }).click();
  await waitForList(page);
  const thresholds = page.locator('.filter-chip[data-facet="min"]');
  const eight = page.getByRole("button", { name: "At least 8", exact: true });

  await page.getByRole("button", { name: "My rating", exact: true }).click();
  await waitForList(page);
  await expect(page.locator("#filter-summary")).toHaveText("My rating 8+");
  await expect(page).toHaveURL(/rate=my/);
  await expect(page).toHaveURL(/min=8/);
  await expect(eight).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "At least 9", exact: true }).click();
  await waitForList(page);
  await expect(page.locator("#filter-summary")).toHaveText("My rating 9+");
  const myNine = games.filter((game) => passesRating(shown(game, "my"), "9")).map((game) => game.slug);
  expectSameSlugs(await listedSlugs(page), myNine);
  expect(shown(bySlug["moonrakers-titan-edition"], "my")).toBe(10);
  await expect(card(page, "moonrakers-titan-edition")).toHaveCount(1);
  expect(shown(bySlug["air-land-and-sea-critters-at-war"], "my")).toBe(7);
  await expect(card(page, "air-land-and-sea-critters-at-war")).toHaveCount(0);
  await expect(card(page, "critters-at-war-flies-lies-and-supplies")).toHaveCount(0);
  const missingMy = games.filter((game) => shown(game, "my") == null);
  expect(missingMy.length).toBeGreaterThan(0);
  await expect(card(page, missingMy[0].slug)).toHaveCount(0);
  const hiddenMy = games.length - myNine.length;
  await expect(page.locator("#filter-hidden")).toHaveText(
    (missingMy.length === 1 ? "1 game hidden" : missingMy.length + " games hidden") + " (no my rating yet)"
  );
  expect(hiddenMy).toBeGreaterThan(missingMy.length);

  await page.getByRole("button", { name: "BGG rating", exact: true }).click();
  await waitForList(page);
  await expect(eight).not.toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/min=9/);
  await expect(page.locator("#filter-summary")).toHaveText("BGG rating 9+");
  const bggNine = games.filter((game) => passesRating(shown(game, "bgg"), "9")).map((game) => game.slug);
  expectSameSlugs(await listedSlugs(page), bggNine);
  const missingBgg = games.filter((game) => shown(game, "bgg") == null);
  expect(missingBgg.length).toBeGreaterThan(0);
  await expect(card(page, missingBgg[0].slug)).toHaveCount(0);
  await expect(page.locator("#filter-hidden")).toHaveText(missingBgg.length + " games hidden (no BGG rating yet)");

  await page.getByRole("button", { name: "At least 8", exact: true }).click();
  await waitForList(page);
  await expect(page.locator("#filter-summary")).toHaveText("BGG rating 8+");
  const bggEight = games.filter((game) => passesRating(shown(game, "bgg"), "8")).map((game) => game.slug);
  const bggAbove = games.find((game) => passesRating(shown(game, "bgg"), "8"));
  const bggBelow = games.find((game) => {
    const value = shown(game, "bgg");
    return value != null && value < 8;
  });
  expect(bggAbove && bggBelow).toBeTruthy();
  expectSameSlugs(await listedSlugs(page), bggEight);
  await expect(card(page, bggAbove.slug)).toHaveCount(1);
  await expect(card(page, bggBelow.slug)).toHaveCount(0);
  await expect(card(page, missingBgg[0].slug)).toHaveCount(0);

  await page.getByRole("button", { name: "Any rating source", exact: true }).click();
  await waitForList(page);
  await expectFullCatalog(page, 786);
  await expect(page.locator("#filter-hidden")).toBeHidden();
  await expect(page).not.toHaveURL(/rate=|min=/);
  await expect(thresholds.first()).toHaveAttribute("aria-disabled", "true");
});

test("rating filter composes with weight, players, search, and the collection toggle", async ({ page }) => {
  const { games, shown } = await ratingCatalog(page);
  const bySlug = {};
  games.forEach((game) => { bySlug[game.slug] = game; });
  await openFilters(page);
  await page.getByRole("button", { name: "Rating from the group", exact: true }).click();
  await page.getByRole("button", { name: "At least 8", exact: true }).click();
  await page.getByRole("button", { name: "Light weight", exact: true }).click();
  await waitForList(page);
  const lightRated = games.filter((game) => {
    return passesRating(shown(game, "group"), "8") && weightBandOf(game.weight) === "light";
  }).map((game) => game.slug);
  expect(lightRated.length).toBeGreaterThan(0);
  expectSameSlugs(await listedSlugs(page), lightRated);
  const query = bySlug[lightRated[0]].name;
  await page.getByLabel("Search games").fill(query);
  await waitForList(page);
  const searched = await listedSlugs(page);
  expect(searched).toContain(lightRated[0]);
  searched.forEach((slug) => expect(lightRated).toContain(slug));
  await page.locator("#search-clear").click();
  await waitForList(page);

  await page.getByRole("button", { name: "2 players", exact: true }).click();
  await waitForList(page);
  const withPlayers = await listedSlugs(page);
  withPlayers.forEach((slug) => expect(lightRated).toContain(slug));
  expect(withPlayers.length).toBeLessThanOrEqual(lightRated.length);
  await expect(card(page, "flip-7")).toHaveCount(0);
  if (lightRated.includes("patchwork")) await expect(card(page, "patchwork")).toHaveCount(1);
  await page.getByRole("button", { name: "2 players", exact: true }).click();
  await page.getByRole("button", { name: "Light weight", exact: true }).click();
  await waitForList(page);

  await page.locator('.collection-filter button[data-collection="group"]').click();
  await waitForList(page);
  const groupScoped = games.filter((game) => inCatalogView(game, "group") && passesRating(shown(game, "group"), "8"));
  expectSameSlugs(await listedSlugs(page), groupScoped.map((game) => game.slug));
  await expect(page.locator("#search-count")).toContainText("group games");
  await expect(page).toHaveURL(/collection=group/);
  await page.locator('.collection-filter button[data-collection="mine"]').click();
  await waitForList(page);
  const mineScoped = games.filter((game) => inCatalogView(game, "mine") && passesRating(shown(game, "group"), "8"));
  expectSameSlugs(await listedSlugs(page), mineScoped.map((game) => game.slug));
  await page.locator('.collection-filter button[data-collection="all"]').click();
  await waitForList(page);

  await page.locator("#catalog-clear").click();
  await waitForList(page);
  await expect(page.locator("#filter-toggle")).toBeFocused();
  await expectFullCatalog(page, 786);
  await expect(page.locator("#catalog-clear")).toBeHidden();
  await expect(page).not.toHaveURL(/rate=|min=|players=|weight=/);
  await expect(page.getByRole("button", { name: "Any rating source", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("rating filters round-trip through the hash, reload, and back", async ({ page }) => {
  const { games, shown } = await ratingCatalog(page);
  await page.goto("/#/?rate=group&min=8");
  await waitForList(page);
  await expect(page.locator("#filter-summary")).toHaveText("Group rating 8+");
  const expected = games.filter((game) => passesRating(shown(game, "group"), "8")).map((game) => game.slug);
  expectSameSlugs(await listedSlugs(page), expected);
  await page.reload();
  await waitForList(page);
  await expect(page.locator("#filter-summary")).toHaveText("Group rating 8+");
  await openFilters(page);
  await expect(page.getByRole("button", { name: "Rating from the group", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "At least 8", exact: true })).toHaveAttribute("aria-pressed", "true");
  expectSameSlugs(await listedSlugs(page), expected);

  await openFilters(page);
  await card(page, expected[0]).click();
  await expect(page.locator("h2.title")).toBeVisible();
  await page.goBack();
  await waitForList(page);
  await expect(page).toHaveURL(/rate=group/);
  await expect(page).toHaveURL(/min=8/);
  await expect(card(page, expected[0])).toHaveCount(1);
  await expect(page.locator("#filter-summary")).toHaveText("Group rating 8+");

  await page.goto("/#/?rate=nope&min=8");
  await waitForList(page);
  await expectFullCatalog(page, 786);
  await expect(page).not.toHaveURL(/rate=|min=/);

  await page.goto("/#/?min=9");
  await waitForList(page);
  await expectFullCatalog(page, 786);
  await expect(page).not.toHaveURL(/min=/);

  await page.goto("/#/?rate=group&min=3");
  await waitForList(page);
  await expect(page.locator("#filter-summary")).toHaveText("Group rating (any)");
  await expect(page).toHaveURL(/rate=group/);
  await expect(page).not.toHaveURL(/min=/);
  const anyGroup = games.filter((game) => shown(game, "group") != null).map((game) => game.slug);
  expectSameSlugs(await listedSlugs(page), anyGroup);

  await page.goto("/#/?rate=bgg&min=8.0");
  await waitForList(page);
  await expect(page.locator("#filter-summary")).toHaveText("BGG rating (any)");
  await expect(page).not.toHaveURL(/min=/);
});

test("a failed group-ratings fetch does not empty the list", async ({ browser }) => {
  const context = await browser.newContext({
    baseURL: "http://127.0.0.1:4173",
    serviceWorkers: "block",
    viewport: { width: 1280, height: 800 },
  });
  const page = await context.newPage();
  await page.route("**/data/group-ratings.json", (route) => route.abort());
  await page.goto("/#/?rate=group&min=8");
  await waitForList(page);
  const { games, shown } = await ratingCatalog(page);
  await expect(page.locator("#rating-load-status")).toHaveText("Group ratings couldn't load, so this filter is off.");
  await expect(page.locator("#game-grid a.card")).toHaveCount(786);
  await expectFullCatalog(page, 786);
  await expect(card(page, "azul")).toHaveCount(1);
  await expect(page.locator("#rating-load-status")).not.toContainText(/Cody|Zeek|Tim|John|Ryan|Andrew/);

  await openFilters(page);
  await page.getByRole("button", { name: "My rating", exact: true }).click();
  await page.getByRole("button", { name: "At least 9", exact: true }).click();
  await waitForList(page);
  const myNine = games.filter((game) => passesRating(shown(game, "my"), "9")).map((game) => game.slug);
  expectSameSlugs(await listedSlugs(page), myNine);
  await expect(card(page, "moonrakers-titan-edition")).toHaveCount(1);
  await expect(card(page, "air-land-and-sea-critters-at-war")).toHaveCount(0);
  await expect(page.locator("#rating-load-status")).toHaveText("Group ratings couldn't load, so this filter is off.");

  await page.getByRole("button", { name: "BGG rating", exact: true }).click();
  await page.getByRole("button", { name: "At least 8", exact: true }).click();
  await waitForList(page);
  const bggEight = games.filter((game) => passesRating(shown(game, "bgg"), "8")).map((game) => game.slug);
  expect(bggEight.length).toBeGreaterThan(0);
  expectSameSlugs(await listedSlugs(page), bggEight);
  await expect(page.locator("#filter-summary")).toHaveText("BGG rating 8+");
  await context.close();
});

test("rating rows fit a narrow screen", async ({ page }) => {
  for (const width of [320, 360, 390, 768]) {
    await page.setViewportSize({ width, height: 800 });
    await openFilters(page);
    await page.getByRole("button", { name: "Rating from the group", exact: true }).click();
    await page.getByRole("button", { name: "At least 7.5", exact: true }).click();
    await waitForList(page);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, String(width)).toBeLessThanOrEqual(1);
    const box = await page.getByRole("button", { name: "My rating", exact: true }).boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(44);
    await page.locator("#catalog-clear").click();
    await waitForList(page);
  }
});

test("rating filter screenshots", async ({ page }, testInfo) => {
  const dir = "/opt/cursor/artifacts";
  fs.mkdirSync(dir, { recursive: true });
  const width = testInfo.project.name === "phone" ? 390 : 1280;
  await page.setViewportSize({ width, height: 1600 });
  await openFilters(page);
  await page.getByRole("button", { name: "Rating from the group", exact: true }).click();
  await page.getByRole("button", { name: "At least 8", exact: true }).click();
  await waitForList(page);
  await expect(page.locator("#filter-summary")).toBeHidden();
  await page.locator('.catalog-facet[data-facet="rating"]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(dir, "rating-filter-" + width + "-light.png") });
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
  await page.screenshot({ path: path.join(dir, "rating-filter-" + width + "-dark.png") });
});
