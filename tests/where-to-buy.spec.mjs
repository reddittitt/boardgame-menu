import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { expect, test } from "@playwright/test";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ARTIFACTS = "/opt/cursor/artifacts";
const SHIPPING = "Prices are the item price and don\u2019t include shipping.";
const NO_OFFERS = [
  "agent-avenue",
  "chess",
  "backgammon",
  "lairs",
  "sea-salt-and-paper-includes-expansions-extra-salt-and-extra-pepper"
];
const DROPPED = [
  "gruntz",
  "sail",
  "air-land-and-sea-critters-at-war",
  "ark-nova",
  "hive-pocket",
  "onitama"
];

function slugify(value) {
  return String(value || "").toLowerCase()
    .replace(/[:'"]/g, "")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

const twoPlayerTotal = JSON.parse(fs.readFileSync(path.join(root, "data", "lists.json"), "utf8"))
  .categories.find((item) => item.id === "two-player").counts.total;

function ratingOrder() {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const lists = JSON.parse(fs.readFileSync(path.join(root, "data", "lists.json"), "utf8"));
  const jsonStart = html.indexOf('<script id="games-json"');
  const raw = JSON.parse(html.slice(html.indexOf(">", jsonStart) + 1, html.indexOf("</script>", jsonStart)));
  const games = {};
  (raw.names || []).forEach((name) => {
    const slug = slugify(name);
    games[slug] = Object.assign({ name, slug }, (raw.enrich && raw.enrich[slug]) || {});
  });
  const category = lists.categories.find((item) => item.id === "two-player");
  const rows = category.games.map((entry) => games[entry.slug]);
  rows.sort((a, b) => {
    const ra = typeof a.bggRating === "number" ? a.bggRating : parseFloat(a.bggRating);
    const rb = typeof b.bggRating === "number" ? b.bggRating : parseFloat(b.bggRating);
    const ma = !Number.isFinite(ra);
    const mb = !Number.isFinite(rb);
    if (ma !== mb) return ma ? 1 : -1;
    if (!ma && ra !== rb) return rb - ra;
    return a.name.localeCompare(b.name);
  });
  return rows.map((game) => game.slug);
}

async function blockLive(page) {
  await page.route("**/*script.google.com/**", (route) => route.abort());
  await page.route("**/*script.googleusercontent.com/**", (route) => route.abort());
  await page.route("https://api.github.com/**", (route) => route.fulfill({
    status: 404,
    contentType: "application/json",
    body: "{}"
  }));
}

function watchStores(page) {
  const banned = [];
  page.on("request", (req) => {
    const url = req.url();
    if (/gamenerdz\.com|nobleknight\.com|miniaturemarket\.com|boardgameprices\.com|coolstuffinc\.com|amazon\.com|target\.com/i.test(url)) {
      banned.push(url);
    }
  });
  return banned;
}

function watchConsole(page) {
  const errors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(String(err)));
  return errors;
}

async function expectNoOverflow(page) {
  const size = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    inner: window.innerWidth
  }));
  expect(size.scroll).toBeLessThanOrEqual(size.inner + 1);
}

async function setTheme(page, theme) {
  await page.evaluate((value) => {
    if (value) document.documentElement.setAttribute("data-theme", value);
    else document.documentElement.removeAttribute("data-theme");
  }, theme);
}

async function shot(page, name) {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  await page.screenshot({ path: path.join(ARTIFACTS, name + ".png") });
}

function widthName(testInfo) {
  return testInfo.project.name === "phone" ? "390" : "1280";
}

async function cardSlugs(page) {
  return page.locator("#game-grid a.card").evaluateAll((els) => els.map((el) => {
    const href = el.getAttribute("href") || "";
    const match = href.match(/\/game\/([^/]+)\//);
    return match ? match[1] : href;
  }));
}

test.beforeEach(async ({ page }) => {
  await blockLive(page);
});

test("two-player list shows a from price without changing order", async ({ page }, testInfo) => {
  const banned = watchStores(page);
  const errors = watchConsole(page);
  const expected = ratingOrder();
  expect(expected).toHaveLength(twoPlayerTotal);
  const pending = page.waitForResponse((res) => res.url().includes("/data/where-to-buy.json") && res.ok());
  await page.goto("/#/lists/two-player?sort=rating");
  await pending;
  await expect(page.locator("#search-count")).toHaveText(twoPlayerTotal + " games");
  await expect(page).toHaveURL(/#\/lists\/two-player\?sort=rating/);
  expect(await cardSlugs(page)).toEqual(expected);
  await expect(page.locator("#game-grid a.card a")).toHaveCount(0);
  await expect(page.locator('a.card[href="/game/azul/"] .wtb-from')).toHaveText("From $38.95 \u00b7 Where to buy");
  await expect(page.locator('a.card[href="/game/everdell-the-complete-collection/"] .wtb-from')).toHaveText("From $349.99 \u00b7 Where to buy");
  await expect(page.locator('a.card[href="/game/splendor-duel/"] .wtb-from')).toHaveText("From $26.39 \u00b7 Where to buy");
  await expect(page.locator('a.card[href="/game/the-fox-in-the-forest/"] .wtb-from')).toHaveText("Used from $11.00 \u00b7 Where to buy");
  await expect(page.locator('a.card[href="/game/hanabi/"] .wtb-from')).toHaveText("From $10.47 \u00b7 Where to buy");
  await expect(page.locator('a.card[href="/game/patchwork/"] .wtb-from')).toHaveText("Used from $34.00 \u00b7 Where to buy");
  await expect(page.locator('a.card[href="/game/scales-of-fate/"] .wtb-from')).toHaveText("Used from $35.00 \u00b7 Where to buy");
  for (const slug of DROPPED) {
    const card = page.locator('a.card[href="/game/' + slug + '/"]');
    await expect(card).toHaveCount(1);
    await expect(card.locator(".wtb-from")).toHaveCount(0);
  }
  const azulFollows = await page.locator('a.card[href="/game/azul/"]').evaluate((el) => {
    const sub = el.querySelector(".sub");
    const from = el.querySelector(".wtb-from");
    return !!(sub && from && from.closest(".metaWrap") && sub.nextElementSibling === from);
  });
  expect(azulFollows).toBe(true);
  for (const slug of NO_OFFERS) {
    await expect(page.locator('a.card[href="/game/' + slug + '/"] .wtb-from')).toHaveCount(0);
  }
  const lines = await page.locator(".wtb-from").allTextContents();
  expect(lines.length).toBe(31);
  lines.forEach((line) => {
    expect(line).toMatch(/^(From|Used from) \$[\d,]+\.\d{2} \u00b7 Where to buy$/);
    expect(line).not.toMatch(/GameNerdz|Noble Knight|Miniature Market|Gamers Guild/);
  });
  const critters = page.locator('a.card[href="/game/critters-at-war-flies-lies-and-supplies/"]');
  await critters.scrollIntoViewIfNeeded();
  const crittersBox = await critters.boundingBox();
  const sea = page.locator('a.card[href="/game/sea-salt-and-paper-includes-expansions-extra-salt-and-extra-pepper/"]');
  await sea.scrollIntoViewIfNeeded();
  const seaBox = await sea.boundingBox();
  const viewport = page.viewportSize();
  expect(crittersBox.x).toBeGreaterThanOrEqual(-1);
  expect(crittersBox.x + crittersBox.width).toBeLessThanOrEqual(viewport.width + 1);
  expect(seaBox.x + seaBox.width).toBeLessThanOrEqual(viewport.width + 1);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expectNoOverflow(page);
  await shot(page, "where-to-buy-list-" + widthName(testInfo) + "-light");
  await setTheme(page, "dark");
  await expect(page.locator('a.card[href="/game/azul/"] .wtb-from')).toBeVisible();
  await expectNoOverflow(page);
  await shot(page, "where-to-buy-list-" + widthName(testInfo) + "-dark");
  await setTheme(page, "");

  await page.locator("#lists-sort").selectOption("name");
  await expect(page).toHaveURL(/sort=name/);
  await expect(page.locator("#game-grid .list-game")).toHaveCount(twoPlayerTotal);
  await expect(page.locator('a.card[href="/game/azul/"] .wtb-from')).toHaveText("From $38.95 \u00b7 Where to buy");
  await expect(page.locator('a.card[href="/game/chess/"] .wtb-from')).toHaveCount(0);
  expect(banned).toEqual([]);
  expect(errors).toEqual([]);
});

test("a failed price file leaves the list unchanged", async ({ page }) => {
  await page.addInitScript(() => {
    const orig = window.fetch.bind(window);
    window.fetch = function (input, init) {
      const url = typeof input === "string" ? input : (input && input.url) || "";
      if (String(url).indexOf("where-to-buy.json") !== -1) return Promise.reject(new TypeError("where to buy"));
      return orig(input, init);
    };
  });
  await page.goto("/#/lists/two-player?sort=rating");
  await expect(page.locator("#search-count")).toHaveText(twoPlayerTotal + " games");
  await expect(page.locator("#game-grid .list-game")).toHaveCount(twoPlayerTotal);
  await page.evaluate(() => new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  }));
  await expect(page.locator(".wtb-from")).toHaveCount(0);
  await expect(page.locator("#where-to-buy")).toHaveCount(0);
  await expect(page.locator(".lists-status")).toHaveCount(0);
  expect(await cardSlugs(page)).toEqual(ratingOrder());
});

async function openGame(page, slug) {
  const pending = page.waitForResponse((res) => res.url().includes("/data/where-to-buy.json") && res.ok());
  await page.goto("/game/" + slug + "/");
  await pending;
  await expect(page.locator("h2.title")).toBeVisible();
}

async function alignBuy(page) {
  async function place() {
    await page.evaluate(() => {
      const el = document.getElementById("where-to-buy");
      const header = document.querySelector("header");
      const mini = document.getElementById("mini-bar");
      const miniH = mini && !mini.hidden ? mini.getBoundingClientRect().height : 0;
      const offset = (header ? header.getBoundingClientRect().height : 0) + miniH + 12;
      const y = el.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo(0, Math.max(0, y));
    });
  }
  await place();
  await page.evaluate(() => new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  }));
  await place();
}

test("game pages list dated store prices and skip games with no offers", async ({ page }, testInfo) => {
  const banned = watchStores(page);
  const errors = watchConsole(page);
  const width = widthName(testInfo);

  await openGame(page, "azul");
  await expect(page.locator("h2.title")).toHaveText("Azul");
  const azul = page.locator("#where-to-buy .where-to-buy-offer");
  await expect(azul).toHaveCount(2);
  await expect(page.locator("#where-to-buy-heading")).toHaveText("Where to buy");
  await expect(page.locator(".where-to-buy-ship")).toHaveText(SHIPPING);
  await expect(page.getByText("Compare more prices on BoardGamePrices")).toHaveCount(0);
  await expect(azul.nth(0).locator(".where-to-buy-store")).toHaveText("Noble Knight");
  await expect(azul.nth(0).locator(".where-to-buy-price")).toHaveText("$38.95");
  await expect(azul.nth(0).locator(".where-to-buy-msrp")).toHaveText("$39.99");
  await expect(azul.nth(0).locator(".where-to-buy-stock")).toHaveText("In stock");
  await expect(azul.nth(0).locator(".where-to-buy-when")).toHaveText("as of Dec 27, 2026, 7:20 PM ET");
  await expect(azul.nth(0).locator(".where-to-buy-condition")).toHaveCount(0);
  await expect(azul.nth(0).locator(".where-to-buy-title")).toHaveText("Azul (2nd Edition)");
  await expect(azul.nth(0).locator("a")).toHaveAttribute("href", "https://www.nobleknight.com/P/2147740367/Azul");
  await expect(azul.nth(0).locator("a")).toHaveAttribute("target", "_blank");
  await expect(azul.nth(0).locator("a")).toHaveAttribute("rel", "noopener");
  await expect(azul.nth(1).locator(".where-to-buy-store")).toHaveText("Noble Knight");
  await expect(azul.nth(1).locator(".where-to-buy-condition")).toHaveText("Used, EX/NM");
  await expect(azul.nth(1).locator(".where-to-buy-price")).toHaveText("$32.00");
  await expect(azul.nth(1).locator(".where-to-buy-title")).toHaveText("Azul (2nd Edition)");
  const place = await page.evaluate(() => {
    function top(sel) {
      const el = document.querySelector(sel);
      return el ? el.getBoundingClientRect().top + window.scrollY : null;
    }
    return {
      also: top(".also-enjoy"),
      exp: top("#expansions-section"),
      buy: top("#where-to-buy")
    };
  });
  expect(place.buy).toBeGreaterThan(place.also);
  if (place.exp != null) expect(place.buy).toBeGreaterThan(place.exp);
  await alignBuy(page);
  await expectNoOverflow(page);
  await shot(page, "where-to-buy-azul-" + width + "-light");
  await setTheme(page, "dark");
  await expect(page.locator("#where-to-buy")).toBeVisible();
  await expectNoOverflow(page);
  await shot(page, "where-to-buy-azul-" + width + "-dark");

  await openGame(page, "pandemic");
  const pandemic = page.locator("#where-to-buy .where-to-buy-offer");
  await expect(pandemic).toHaveCount(2);
  await expect(pandemic.nth(0).locator(".where-to-buy-price")).toHaveText("$45.95");
  await expect(pandemic.nth(0).locator(".where-to-buy-title")).toHaveText("Pandemic (2nd Edition)");
  await expect(pandemic.nth(1).locator(".where-to-buy-condition")).toHaveText("Used, NM");
  await expect(pandemic.nth(1).locator(".where-to-buy-price")).toHaveText("$40.00");

  await openGame(page, "patchwork");
  await expect(page.locator("h2.title")).toHaveText("Patchwork");
  const patchwork = page.locator("#where-to-buy .where-to-buy-offer");
  await expect(patchwork).toHaveCount(1);
  await expect(patchwork.locator(".where-to-buy-condition")).toHaveText("Used, VG+/NM");
  await expect(patchwork.locator(".where-to-buy-price")).toHaveText("$34.00");
  await expect(patchwork.locator(".where-to-buy-store")).toHaveText("Noble Knight");
  await alignBuy(page);
  await expectNoOverflow(page);
  await setTheme(page, "");
  await shot(page, "where-to-buy-patchwork-" + width + "-light");
  await setTheme(page, "dark");
  await expect(page.locator("#where-to-buy")).toBeVisible();
  await expectNoOverflow(page);
  await shot(page, "where-to-buy-patchwork-" + width + "-dark");
  await setTheme(page, "");
  for (const slug of ["gruntz", "sail", "air-land-and-sea-critters-at-war", "ark-nova", "hive-pocket", "onitama"]) {
    await openGame(page, slug);
    await expect(page.locator("h2.title")).toBeVisible();
    await expect(page.locator("#where-to-buy")).toHaveCount(0);
    await expect(page.locator(".detail")).not.toContainText("Where to buy");
  }

  await openGame(page, "splendor-duel");
  const splendor = page.locator("#where-to-buy .where-to-buy-offer");
  await expect(splendor).toHaveCount(2);
  await expect(splendor.nth(0).locator(".where-to-buy-store")).toHaveText("GameNerdz");
  await expect(splendor.nth(0).locator(".where-to-buy-price")).toHaveText("$26.39");
  await expect(splendor.nth(0).locator(".where-to-buy-stock")).toHaveText("118 in stock");
  await expect(splendor.nth(1).locator(".where-to-buy-store")).toHaveText("Noble Knight");
  await expect(splendor.nth(1).locator(".where-to-buy-price")).toHaveText("$29.95");

  await openGame(page, "the-fox-in-the-forest");
  const fox = page.locator("#where-to-buy .where-to-buy-offer");
  await expect(fox).toHaveCount(1);
  await expect(fox.locator(".where-to-buy-condition")).toHaveText("Used, Fair/NM");
  await expect(fox.locator(".where-to-buy-price")).toHaveText("$11.00");
  await expect(fox.locator(".where-to-buy-store")).toHaveText("Noble Knight");

  await openGame(page, "hanabi");
  const hanabi = page.locator("#where-to-buy .where-to-buy-offer");
  await expect(hanabi).toHaveCount(1);
  await expect(hanabi.locator(".where-to-buy-store")).toHaveText("GameNerdz");
  await expect(hanabi.locator(".where-to-buy-price")).toHaveText("$10.47");
  await expect(hanabi.locator(".where-to-buy-stock")).toHaveText("4 in stock");

  await openGame(page, "scales-of-fate");
  const scales = page.locator("#where-to-buy .where-to-buy-offer");
  await expect(scales).toHaveCount(1);
  await expect(scales.locator(".where-to-buy-condition")).toHaveText("Used, NM");
  await expect(scales.locator(".where-to-buy-price")).toHaveText("$35.00");
  await expect(scales.locator(".where-to-buy-store")).toHaveText("Noble Knight");

  await openGame(page, "pillars-of-fate");
  const pillars = page.locator("#where-to-buy .where-to-buy-offer");
  await expect(pillars).toHaveCount(4);
  expect(await pillars.locator(".where-to-buy-store").allTextContents()).toEqual([
    "GameNerdz",
    "Noble Knight",
    "Noble Knight",
    "Miniature Market"
  ]);
  expect(await pillars.locator(".where-to-buy-price").allTextContents()).toEqual(["$29.99", "$29.99", "$25.00", "$29.99"]);
  await expect(pillars.nth(2).locator(".where-to-buy-condition")).toHaveText("Used, NM");
  await expect(pillars.nth(0).locator(".where-to-buy-title")).toHaveText("Pillars of Fate (Limited Edition)");

  await openGame(page, "ticket-to-ride");
  const ticket = page.locator("#where-to-buy .where-to-buy-offer");
  await expect(ticket).toHaveCount(1);
  await expect(ticket.nth(0).locator(".where-to-buy-store")).toHaveText("GameNerdz");
  await expect(ticket.nth(0).locator(".where-to-buy-title")).toHaveText("Ticket to Ride (Refresh)");
  await expect(ticket.nth(0).locator(".where-to-buy-stock")).toHaveText("137 in stock");
  await expect(ticket.nth(0).locator(".where-to-buy-price")).toHaveText("$39.99");
  await alignBuy(page);
  await setTheme(page, "");
  await expectNoOverflow(page);
  await shot(page, "where-to-buy-ticket-to-ride-" + width + "-light");
  await setTheme(page, "dark");
  await expectNoOverflow(page);
  await shot(page, "where-to-buy-ticket-to-ride-" + width + "-dark");

  await openGame(page, "sea-salt-and-paper-includes-expansions-extra-salt-and-extra-pepper");
  await expect(page.locator("h2.title")).toContainText("Sea Salt");
  await expect(page.locator("#where-to-buy")).toHaveCount(0);
  await openGame(page, "chess");
  await expect(page.locator("h2.title")).toHaveText("Chess");
  await expect(page.locator("#where-to-buy")).toHaveCount(0);
  await expect(page.locator(".detail")).not.toContainText("Where to buy");

  await page.goto("/#/game/azul");
  await expect(page.locator("h2.title")).toHaveText("Azul");
  await expect(page.locator("#where-to-buy .where-to-buy-price").first()).toHaveText("$38.95");
  const links = await page.locator("#where-to-buy a").evaluateAll((els) => els.map((el) => el.getAttribute("href") || ""));
  links.forEach((href) => {
    expect(href.startsWith("https://")).toBe(true);
    expect(href).not.toMatch(/[?&#](?:tag|ref|utm_)/i);
    expect(href).not.toMatch(/\/item\/go/);
  });
  expect(banned).toEqual([]);
  const relevant = errors.filter((text) => !/Failed to load resource|CORS policy/i.test(text));
  expect(relevant).toEqual([]);
});
