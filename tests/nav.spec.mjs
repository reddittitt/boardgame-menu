import fs from "fs";
import path from "path";
import { expect, test } from "@playwright/test";

const ARTIFACTS = "/opt/cursor/artifacts";
const PUBLIC = ["All Games", "Lists", "Game Night", "Game Picker"];
const TOKEN = {
  owner: "reddittitt",
  repo: "bgquick-storage",
  token: "bgq_test_token_not_a_real_secret_01"
};

async function blockLive(page) {
  await page.route("**/*script.google.com/**", function (route) { return route.abort(); });
  await page.route("**/*script.googleusercontent.com/**", function (route) { return route.abort(); });
  await page.route("https://api.github.com/**", function (route) {
    return route.fulfill({ status: 404, contentType: "application/json", body: "{}" });
  });
}

async function barState(page) {
  return page.evaluate(function () {
    var nav = document.querySelector(".all-games-bar");
    var header = document.querySelector("header");
    var navBox = nav.getBoundingClientRect();
    var links = Array.prototype.map.call(nav.querySelectorAll("a"), function (el) {
      var range = document.createRange();
      range.selectNodeContents(el);
      var text = range.getBoundingClientRect();
      var box = el.getBoundingClientRect();
      var style = getComputedStyle(el);
      return {
        label: (el.textContent || "").replace(/\s+/g, " ").trim(),
        boxH: box.height,
        boxW: box.width,
        lines: range.getClientRects().length,
        textLeft: text.left,
        textRight: text.right,
        insideNav: text.left >= navBox.left - 1 && text.right <= navBox.right + 1,
        insideLink: text.left >= box.left - 0.5 && text.right <= box.right + 0.5,
        nowrap: style.whiteSpace,
        bg: style.backgroundColor,
        current: el.getAttribute("aria-current"),
        bags: el.classList.contains("bags-entry")
      };
    });
    var minGap = Infinity;
    for (var i = 1; i < links.length; i++) {
      minGap = Math.min(minGap, links[i].textLeft - links[i - 1].textRight);
    }
    return {
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      navH: navBox.height,
      navScroll: nav.scrollWidth,
      navClient: nav.clientWidth,
      headerH: header.getBoundingClientRect().height,
      headerText: header.innerText,
      links: links,
      minGap: minGap
    };
  });
}

async function shotChrome(page, file) {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  const clip = await page.evaluate(function () {
    var header = document.querySelector("header").getBoundingClientRect();
    var bar = document.querySelector(".all-games-bar").getBoundingClientRect();
    var top = Math.max(0, Math.min(header.top, bar.top));
    var bottom = Math.max(header.bottom, bar.bottom);
    return {
      x: 0,
      y: top,
      width: Math.floor(window.innerWidth),
      height: Math.min(window.innerHeight, Math.ceil(bottom - top) + 8)
    };
  });
  await page.screenshot({ path: path.join(ARTIFACTS, file), clip: clip, animations: "disabled" });
}

test.beforeEach(async function ({ page }) {
  await blockLive(page);
});

test("the public nav is one row and the header stays a single line", async function ({ page }, testInfo) {
  const width = testInfo.project.name === "phone" ? 390 : 1280;
  const routes = [
    { hash: "/#/", current: "All Games", file: "nav-home-" + width + ".png" },
    { hash: "/#/?who=cody", current: "All Games", file: "" },
    { hash: "/#/lists", current: "Lists", file: "nav-lists-" + width + ".png" },
    { hash: "/#/lists/travel", current: "Lists", file: "" },
    { hash: "/#/pick?who=cody", current: "Game Picker", file: "nav-pick-" + width + ".png" },
    { hash: "/#/pick/results", current: "Game Picker", file: "" },
    { hash: "/#/night", current: "Game Night", file: "nav-night-" + width + ".png" }
  ];
  for (const route of routes) {
    await page.goto(route.hash);
    await expect(page.locator("nav.all-games-bar")).toBeVisible();
    const state = await barState(page);
    expect(state.scrollWidth).toBeLessThanOrEqual(state.innerWidth);
    expect(state.navH).toBeGreaterThanOrEqual(44);
    expect(state.navH).toBeLessThanOrEqual(52);
    expect(state.navScroll).toBeLessThanOrEqual(state.navClient + 1);
    expect(state.headerH).toBeGreaterThanOrEqual(56);
    expect(state.headerH).toBeLessThanOrEqual(80);
    expect(state.headerText).not.toMatch(/Game night/i);
    expect(state.headerText).not.toContain("What should we play?");
    expect(state.headerText).not.toContain("New to games? Find one to play");
    const labels = state.links.map(function (link) { return link.label; });
    expect(labels).toEqual(PUBLIC);
    expect(state.minGap).toBeGreaterThan(0);
    const current = state.links.filter(function (link) { return link.current === "page"; });
    expect(current.map(function (link) { return link.label; })).toEqual([route.current]);
    const currentBg = current[0].bg;
    const other = state.links.find(function (link) { return link.label !== route.current; });
    expect(currentBg).not.toBe(other.bg);
    for (const link of state.links) {
      expect(link.lines).toBe(1);
      expect(link.nowrap).toBe("nowrap");
      expect(link.boxH).toBeGreaterThanOrEqual(44);
      expect(link.boxW).toBeGreaterThanOrEqual(44);
      expect(link.insideNav).toBe(true);
      expect(link.insideLink).toBe(true);
      expect(link.label === "What should we play?" || link.label === "New to games? Find one to play").toBe(false);
    }
    if (route.file) await shotChrome(page, route.file);
  }

  await page.goto("/#/");
  const font = await page.locator("a.pick-entry").evaluate(function (el) {
    return parseFloat(getComputedStyle(el).fontSize);
  });
  expect(font).toBe(width === 390 ? 14 : 16);
  for (const sel of ['header a.toggle[href="./game-day.html"]', "#quick-search-open", "#account-open", "#themeToggle"]) {
    const box = await page.locator(sel).boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  const logo = await page.locator(".header-logo").boundingBox();
  expect(logo.x).toBeGreaterThanOrEqual(0);
  expect(logo.x + logo.width).toBeLessThanOrEqual(width + 1);
});

test("a game from All Games, Lists, or the picker hides the bar and comes back", async function ({ page }) {
  await page.goto("/#/");
  await page.locator('a.card[href="/game/azul/"]').first().click();
  await expect(page.locator("h2.title")).toHaveText("Azul");
  await expect(page.locator(".all-games-bar")).toBeHidden();
  await expect(page.locator("a.back-link").first()).toHaveText("\u2190 All games");
  await page.locator("#teach-link").click();
  await expect(page.locator("h2.title")).toHaveText("Teach it");
  await expect(page.locator(".all-games-bar")).toBeHidden();
  await page.goto("/#/");
  await expect(page.locator(".all-games-bar a.home")).toHaveAttribute("aria-current", "page");

  await page.goto("/#/lists/travel");
  await expect(page.locator(".all-games-bar a.lists-entry")).toHaveAttribute("aria-current", "page");
  await page.waitForFunction(function () {
    return document.querySelectorAll("#game-grid a.card").length > 3;
  });
  const listTarget = await page.evaluate(function () {
    var cards = Array.prototype.slice.call(document.querySelectorAll("#game-grid a.card"));
    var card = cards[cards.length - 1];
    card.scrollIntoView({ block: "center" });
    return { href: card.getAttribute("href"), name: card.querySelector("h2").textContent, y: window.scrollY };
  });
  expect(listTarget.y).toBeGreaterThan(40);
  await page.locator('a.card[href="' + listTarget.href + '"]').click();
  await expect(page.locator("h2.title")).toHaveText(listTarget.name);
  await expect(page.locator(".all-games-bar")).toBeHidden();
  await expect(page.locator("a.back-link").first()).toHaveText("\u2190 Lists");
  await page.locator("a.back-link").first().click();
  await expect(page.locator("#app h1")).toHaveText("Travel & Plane Games");
  await expect.poll(function () { return page.evaluate(function () { return window.scrollY; }); }).toBeGreaterThan(40);
  await expect(page.locator(".all-games-bar")).toBeVisible();

  await page.goto("/#/pick?who=cody&time=30-60");
  await expect(page.locator(".pick-card").nth(8)).toBeVisible();
  const pickTarget = await page.evaluate(function () {
    var cards = Array.prototype.slice.call(document.querySelectorAll(".pick-card"));
    var card = cards[Math.min(8, cards.length - 1)];
    card.scrollIntoView({ block: "center" });
    return { slug: card.getAttribute("data-pick-slug"), y: window.scrollY };
  });
  expect(pickTarget.y).toBeGreaterThan(80);
  const pickName = await page.locator('[data-pick-slug="' + pickTarget.slug + '"] .pick-name').innerText();
  await page.locator('[data-pick-slug="' + pickTarget.slug + '"] a.pick-card-link').click();
  await expect(page.locator("h2.title")).toHaveText(pickName);
  await expect(page.locator(".all-games-bar")).toBeHidden();
  await expect(page.locator("a.back-link").first()).toHaveText("\u2190 Find a game");
  await page.locator("a.back-link").first().click();
  await expect(page.locator("h2.title")).toHaveText("Find a game to play");
  await expect.poll(function () { return page.evaluate(function () { return window.scrollY; }); }).toBeGreaterThan(40);
  await expect(page.locator(".all-games-bar")).toBeVisible();
  await expect(page.locator("a.pick-entry")).toHaveAttribute("aria-current", "page");
});

test("Bags is injected only when the owner is unlocked", async function ({ page }, testInfo) {
  await page.goto("/#/");
  await expect(page.locator("header a.header-bags")).toHaveCount(0);
  await expect(page.locator(".all-games-bar a.bags-entry")).toHaveCount(0);
  await expect(page.locator("#bag-pack, .bag-pack")).toHaveCount(0);
  const locked = (await page.locator("header").innerText()) + "\n" + (await page.locator(".all-games-bar").innerText());
  expect(locked).not.toMatch(/\bBags\b/);
  expect(locked).not.toMatch(/\bPack\b/);

  await page.evaluate(function (saved) {
    localStorage.setItem("bgqStorage", JSON.stringify(saved));
  }, TOKEN);
  await page.reload();
  await expect(page.locator("header a.header-bags")).toHaveCount(0);
  await expect(page.locator(".all-games-bar a.bags-entry")).toHaveText("Bags");
  const open = await barState(page);
  expect(open.headerText).not.toMatch(/\bBags\b/);
  expect(open.scrollWidth).toBeLessThanOrEqual(open.innerWidth);
  expect(open.headerH).toBeGreaterThanOrEqual(56);
  expect(open.headerH).toBeLessThanOrEqual(80);
  expect(open.navH).toBeLessThanOrEqual(52);
  expect(open.links.map(function (link) { return link.label; })).toEqual(PUBLIC.concat(["Bags"]));
  const logo = await page.locator(".header-logo").boundingBox();
  expect(logo.x).toBeGreaterThanOrEqual(0);
  if (testInfo.project.name === "phone") await shotChrome(page, "nav-bags-390.png");

  await page.goto("/#/bags");
  await expect(page.locator("h2.title")).toHaveText("Bags");
  await expect(page.locator("header a.header-bags")).toHaveCount(0);
  await expect(page.locator(".all-games-bar")).toBeVisible();
  await expect(page.locator(".all-games-bar a.bags-entry")).toHaveAttribute("aria-current", "page");
  await expect(page.locator("a.back-link").first()).toHaveText("\u2190 All games");
});

test("the dark theme keeps the selected segment distinct", async function ({ page }, testInfo) {
  await page.addInitScript(function () { localStorage.setItem("theme", "dark"); });
  await page.goto("/#/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("nav.all-games-bar")).toBeVisible();
  const colors = await page.evaluate(function () {
    var current = document.querySelector('.all-games-bar a[aria-current="page"]');
    var other = document.querySelector(".all-games-bar a:not([aria-current])");
    var nav = document.querySelector(".all-games-bar");
    return {
      current: getComputedStyle(current).backgroundColor,
      other: getComputedStyle(other).backgroundColor,
      track: getComputedStyle(nav).backgroundColor
    };
  });
  expect(colors.current).not.toBe(colors.other);
  expect(colors.current).not.toBe(colors.track);
  const state = await barState(page);
  expect(state.scrollWidth).toBeLessThanOrEqual(state.innerWidth);
  expect(state.navH).toBeLessThanOrEqual(52);
  if (testInfo.project.name === "phone") await shotChrome(page, "nav-home-dark-390.png");
});
