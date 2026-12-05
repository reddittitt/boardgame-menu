import { expect, test } from "@playwright/test";

const ARTIFACTS = "/opt/cursor/artifacts";
const OWNERS = ["Cody", "Zeek", "Tim", "John", "Ryan", "Andrew"];
const EVERDELL = [
  "Bellfaire",
  "Pearlbrook",
  "Spirecrest",
  "Newleaf",
  "Mistwood",
  "Everdell: Extra! Extra!",
  "Everdell: Legends",
  "Everdell: Rugwort Pack"
];
const TITAN = [
  "Binding Ties",
  "Overload",
  "Nomad",
  "Moonrakers: Celestial Crew Cards",
  "Moonrakers: Dark Matter",
  "Moonrakers: Frontier",
  "Moonrakers: Gencon 2025 Promo Crew Cards",
  "Moonrakers: Intrepid",
  "Moonrakers: Marauders",
  "Moonrakers: Starfall",
  "Moonrakers: The Endless",
  "Moonrakers: The Shard",
  "Moonrakers: Vanguard Micro-expansion"
];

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
    return empty ? shown === 0 : cards === shown && shown > 0;
  });
}

function card(page, slug) {
  return page.locator('a.card[href="/game/' + slug + '/"]');
}

function roster(page) {
  return page.locator("#expansions-section");
}

async function finishCardFade(page) {
  await page.evaluate(() => {
    document.querySelectorAll(".fade-in").forEach((el) => {
      el.getAnimations().forEach((anim) => anim.finish());
    });
  });
}

async function noPageOverflow(page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
}

async function openGame(page, slug) {
  await page.goto("/game/" + slug + "/");
  await page.waitForSelector("h2.title");
}

async function gotoWho(page, url, name) {
  const hits = [];
  function onRequest(req) {
    if (req.url().includes("/data/similar")) hits.push(req.url());
  }
  page.on("request", onRequest);
  await page.goto(url);
  await page.waitForFunction(function (expected) {
    try {
      const raw = sessionStorage.getItem("bgq_filters");
      if (!raw) return false;
      const who = JSON.parse(raw).who;
      return Array.isArray(who) && who.length === 1 && who[0] === expected;
    } catch (err) {
      return false;
    }
  }, name, { timeout: 2000 });
  page.off("request", onRequest);
  expect(hits).toEqual([]);
}

async function expectNoChips(locator) {
  await expect(locator.locator(".card-exps, .card-exp, .exp-roster")).toHaveCount(0);
}

test("catalog, lists, and picker cards omit expansion chips", async ({ page }) => {
  await page.goto("/#/?q=Everdell%3A%20The%20Complete%20Collection");
  await waitForList(page);
  const ever = card(page, "everdell-the-complete-collection");
  await expect(ever).toHaveCount(1);
  await expectNoChips(ever);
  await expect(ever).not.toContainText("Bellfaire");
  await noPageOverflow(page);

  await page.goto("/#/?q=Moonrakers%3A%20Titan");
  await waitForList(page);
  const titan = card(page, "moonrakers-titan-edition");
  await expect(titan).toHaveCount(1);
  await expectNoChips(titan);
  await expect(titan).not.toContainText("Binding Ties");
  await noPageOverflow(page);

  await page.goto("/#/?q=Azul%20Duel");
  await waitForList(page);
  await expect(card(page, "azul-duel")).toHaveCount(1);
  await expectNoChips(card(page, "azul-duel"));

  await page.goto("/#/lists/two-player?q=Complete%20Collection");
  await waitForList(page);
  await expectNoChips(card(page, "everdell-the-complete-collection"));
  await noPageOverflow(page);

  await page.goto("/#/pick?who=cody");
  const pickEver = page.locator('[data-pick-slug="everdell-the-complete-collection"]');
  await expect(pickEver).toHaveCount(1);
  await pickEver.scrollIntoViewIfNeeded();
  await expectNoChips(pickEver);
  await expect(pickEver).not.toContainText("Bellfaire");
  const pickTitan = page.locator('[data-pick-slug="moonrakers-titan-edition"]');
  await pickTitan.scrollIntoViewIfNeeded();
  await expectNoChips(pickTitan);
  await expect(page.locator('[data-pick-slug="azul-duel"] .card-exps, [data-pick-slug="azul-duel"] .exp-roster')).toHaveCount(0);
  await expect(page.locator('[data-pick-slug="moonrakers"]')).toHaveCount(0);
  await noPageOverflow(page);

  const heart = page.locator('[data-pick-slug="azul"] .pick-heart');
  await heart.scrollIntoViewIfNeeded();
  await heart.click();
  await expect(heart).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "Results", exact: true }).click();
  await expect(page).toHaveURL(/#\/pick\/results/);
  await expect(page.locator("#pick-results, .pick-results")).toBeVisible();
  await page.goto("/#/pick?who=cody");
  await page.locator('[data-pick-slug="azul"] a.pick-card-link').click();
  await expect(page.locator("a.back-link").first()).toHaveText("← Find a game");
  await page.locator("a.back-link").first().click();
  await expect(page).toHaveURL(/#\/pick/);
  await expect(page.locator("h2.title")).toHaveText("Find a game to play");

  await page.goto("/#/lists/two-player?q=Complete%20Collection");
  await waitForList(page);
  await card(page, "everdell-the-complete-collection").click();
  await expect(page.locator("a.back-link").first()).toHaveText("← Lists");
  await page.locator("a.back-link").first().click();
  await expect(page).toHaveURL(/#\/lists\/two-player/);
  await expect(page.locator(".all-games-bar a.bags-entry")).toHaveCount(0);
  await expect(page.locator("header a.header-bags")).toHaveCount(0);
});

test("game page lists every expansion with its symbol and full name", async ({ page }, testInfo) => {
  const wide = testInfo.project.name === "desktop";
  await openGame(page, "everdell-the-complete-collection");
  const ever = roster(page);
  await expect(ever).toBeVisible();
  await expect(ever.locator("h3")).toHaveText("Expansions");
  await expect(ever.locator(".exp-roster-name")).toHaveText(EVERDELL);
  await expect(ever.locator(".exp-roster-symbol")).toHaveCount(EVERDELL.length);
  await expect(ever.locator(".exp-roster-glyph")).toHaveCount(0);
  await expect(ever.locator("svg").first()).toHaveAttribute("fill", "currentColor");
  await expect(ever.locator("img")).toHaveCount(0);
  for (const owner of OWNERS) await expect(ever).not.toContainText(owner);
  const symbol = await ever.locator(".exp-roster-symbol").first().boundingBox();
  expect(symbol.height).toBeGreaterThanOrEqual(20);
  expect(symbol.height).toBeLessThanOrEqual(24);
  expect(symbol.width).toBeGreaterThanOrEqual(20);
  const columns = await ever.locator(".exp-roster").evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").filter(Boolean).length);
  expect(columns).toBe(wide ? 2 : 1);
  await noPageOverflow(page);

  await openGame(page, "moonrakers-titan-edition");
  const titan = roster(page);
  await expect(titan.locator(".exp-roster-name")).toHaveText(TITAN);
  await expect(titan.locator(".exp-roster-symbol")).toHaveCount(TITAN.length - 1);
  await expect(titan.locator(".exp-roster-glyph")).toHaveCount(1);
  await expect(titan.locator("svg").first()).toHaveAttribute("fill", "currentColor");
  const wideMark = await titan.locator(".exp-roster-symbol").first().boundingBox();
  expect(wideMark.height).toBeGreaterThanOrEqual(20);
  expect(wideMark.height).toBeLessThanOrEqual(24);
  expect(wideMark.width).toBeGreaterThan(wideMark.height);
  for (const owner of OWNERS) await expect(titan).not.toContainText(owner);
  await noPageOverflow(page);

  await openGame(page, "azul-duel");
  await expect(page.locator("h2.title")).toHaveText("Azul Duel");
  await expect(roster(page)).toHaveCount(0);
  await noPageOverflow(page);
});

test("whose games keeps ownership on the game page", async ({ page }) => {
  await gotoWho(page, "/#/?who=zeek&q=Azul", "Zeek");
  await waitForList(page);
  const azul = card(page, "azul");
  await expect(azul).toHaveCount(1);
  await expectNoChips(azul);
  await expect(azul).not.toContainText("Crystal Mosaic");
  await expect(azul).not.toContainText("Joker Tiles");
  await openGame(page, "azul");
  await expect(page.locator("h2.title")).toHaveText("Azul");
  await expect(roster(page)).toHaveCount(0);

  await gotoWho(page, "/#/?who=cody", "Cody");
  await openGame(page, "azul");
  await expect.poll(async function () {
    return page.evaluate(function () {
      const raw = sessionStorage.getItem("bgq_filters");
      return raw ? JSON.parse(raw).who : [];
    });
  }).toEqual(["Cody"]);
  await expect(roster(page).locator(".exp-roster-name")).toHaveText(["Azul: Crystal Mosaic"]);
  await expect(roster(page)).not.toContainText("Joker Tiles");

  await gotoWho(page, "/#/?who=john", "John");
  await openGame(page, "everdell-the-complete-collection");
  await expect(roster(page).locator(".exp-roster-name")).toHaveText(EVERDELL);
  const rowText = await roster(page).innerText();
  for (const owner of OWNERS) expect(rowText).not.toContain(owner);

  await gotoWho(page, "/#/?who=tim", "Tim");
  await openGame(page, "sea-salt-and-paper-includes-expansions-extra-salt-and-extra-pepper");
  await expect(roster(page).locator(".exp-roster-name")).toHaveText(["Extra Salt", "Extra Pepper"]);
  await expect(roster(page).locator(".exp-roster-symbol")).toHaveCount(1);
  await expect(roster(page).locator(".exp-roster-glyph")).toHaveCount(1);
  await noPageOverflow(page);
});

async function shotPage(page, slug, file) {
  await openGame(page, slug);
  const section = roster(page);
  await expect(section).toBeVisible();
  await section.scrollIntoViewIfNeeded();
  await page.screenshot({ path: ARTIFACTS + "/" + file + ".png" });
  await section.screenshot({ path: ARTIFACTS + "/" + file + "-section.png" });
}

test("390px game pages and a chipless home card", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "phone", "390px shots");
  await page.goto("/#/?q=Everdell%3A%20The%20Complete%20Collection");
  await waitForList(page);
  await finishCardFade(page);
  const everCard = card(page, "everdell-the-complete-collection");
  await expectNoChips(everCard);
  await everCard.screenshot({ path: ARTIFACTS + "/home-card-no-chips-390.png" });
  await shotPage(page, "everdell-the-complete-collection", "everdell-expansions-light-390");
  await shotPage(page, "moonrakers-titan-edition", "titan-expansions-light-390");
});

test("dark theme keeps expansion symbols readable", async ({ page }, testInfo) => {
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  await openGame(page, "everdell-the-complete-collection");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const section = roster(page);
  await expect(section).toBeVisible();
  const colors = await section.locator(".exp-roster-name").first().evaluate((el) => {
    const style = getComputedStyle(el);
    const svg = el.parentElement.querySelector("svg");
    const mark = getComputedStyle(svg);
    return { color: style.color, bg: getComputedStyle(el.closest("article")).backgroundColor, fill: svg.getAttribute("fill"), mark: mark.color };
  });
  expect(colors.fill).toBe("currentColor");
  expect(colors.color).not.toBe(colors.bg);
  expect(colors.mark).toBe(colors.color);
  await noPageOverflow(page);
  if (testInfo.project.name !== "phone") return;
  await section.scrollIntoViewIfNeeded();
  await page.screenshot({ path: ARTIFACTS + "/everdell-expansions-dark-390.png" });
  await section.screenshot({ path: ARTIFACTS + "/everdell-expansions-dark-390-section.png" });
  await shotPage(page, "moonrakers-titan-edition", "titan-expansions-dark-390");
});

const WAVE_PAGES = [
  ["7-wonders-second-edition", "glyph"],
  ["7-wonders-duel", "symbols"],
  ["ark-nova", "glyph"],
  ["parks", "glyph"],
  ["the-quacks-of-quedlinburg", "symbols"],
  ["sea-salt-and-paper-includes-expansions-extra-salt-and-extra-pepper", "glyph"],
  ["seti", "glyph"]
];

test("printed marks show on the seven game pages", async ({ page }) => {
  for (const [slug, kind] of WAVE_PAGES) {
    await openGame(page, slug);
    const section = roster(page);
    await expect(section).toBeVisible();
    await expect(section.locator(".exp-roster-symbol").first()).toBeVisible();
    if (kind === "glyph") await expect(section.locator(".exp-roster-glyph").first()).toBeVisible();
    if (kind === "symbols") await expect(section.locator(".exp-roster-glyph")).toHaveCount(0);
    const text = await section.innerText();
    for (const owner of OWNERS) expect(text).not.toContain(owner);
    await noPageOverflow(page);
  }
});
