import fs from "fs";
import path from "path";
import { expect, test } from "@playwright/test";

const ARTIFACTS = "/opt/cursor/artifacts";
const TOKEN = {
  owner: "reddittitt",
  repo: "bgquick-storage",
  token: "bgq_test_token_not_a_real_secret_01"
};
const ROUTES = [
  { url: "/#/", name: "home", shot: "header-home" },
  { url: "/#/lists", name: "lists", shot: "header-lists" },
  { url: "/#/lists/travel", name: "lists-travel", shot: "" },
  { url: "/#/night", name: "night", shot: "header-night" },
  { url: "/#/pick", name: "pick", shot: "header-pick" },
  { url: "/#/pick/results", name: "pick-results", shot: "" },
  { url: "/game/azul/", name: "game", shot: "" },
  { url: "/game/azul/#/teach", name: "teach", shot: "" },
  { url: "/game-day.html", name: "gameday", shot: "header-gameday" }
];

function near(actual, expected, label) {
  for (const key of ["x", "y", "width", "height"]) {
    expect(Math.abs(actual[key] - expected[key]), label + " " + key + " " + JSON.stringify(actual) + " vs " + JSON.stringify(expected)).toBeLessThanOrEqual(1);
  }
}

async function blockLive(page) {
  await page.route("**/*script.google.com/**", function (route) { return route.abort(); });
  await page.route("**/*script.googleusercontent.com/**", function (route) { return route.abort(); });
  await page.route("https://api.github.com/**", function (route) {
    return route.fulfill({ status: 404, contentType: "application/json", body: "{}" });
  });
}

async function readChrome(page) {
  return page.evaluate(function () {
    function box(el) {
      var rect = el.getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    }
    var header = document.querySelector("header");
    var wrap = header.querySelector(".wrap");
    var controls = Array.prototype.map.call(header.querySelectorAll(".header-actions > a, .header-actions > button"), function (el) {
      var label = (el.textContent || "").replace(/\s+/g, " ").trim();
      if (!label) label = (el.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim();
      if (label === "Jump to a game") label = "search";
      return { label: label, current: el.getAttribute("aria-current") };
    });
    var title = header.querySelector("h1");
    return {
      controls: controls.map(function (item) { return item.label; }),
      gameDayCurrent: (controls.find(function (item) { return item.label === "Game Day"; }) || {}).current || "",
      bagsInHeader: header.querySelectorAll(".header-bags, a.header-bags").length,
      headerText: (header.innerText || "").replace(/\s+/g, " ").trim(),
      headerH: header.getBoundingClientRect().height,
      wrapH: wrap.getBoundingClientRect().height,
      logo: box(header.querySelector(".header-logo")),
      title: box(title),
      gameDay: box(header.querySelector('.header-actions a.toggle')),
      search: box(header.querySelector("#quick-search-open")),
      theme: box(header.querySelector("#themeToggle")),
      account: box(header.querySelector("#account-open")),
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth
    };
  });
}

async function shotChrome(page, file) {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  const clip = await page.evaluate(function () {
    var header = document.querySelector("header").getBoundingClientRect();
    var bar = document.querySelector(".all-games-bar");
    var top = header.top;
    var bottom = header.bottom;
    if (bar) {
      var shown = getComputedStyle(bar).display !== "none" && bar.getBoundingClientRect().height > 0;
      if (shown) {
        var barBox = bar.getBoundingClientRect();
        top = Math.min(top, barBox.top);
        bottom = Math.max(bottom, barBox.bottom);
      }
    }
    return {
      x: 0,
      y: Math.max(0, Math.floor(top)),
      width: Math.floor(window.innerWidth),
      height: Math.min(window.innerHeight, Math.ceil(bottom - top) + 8)
    };
  });
  await page.screenshot({ path: path.join(ARTIFACTS, file), clip: clip, animations: "disabled" });
}

async function openRoute(page, url) {
  await page.goto(url);
  if (url.indexOf("game-day") !== -1) {
    await expect(page.locator("header #quick-search-open")).toBeVisible();
    return;
  }
  await page.waitForFunction(function () {
    return document.body.hasAttribute("data-section");
  });
  await expect(page.locator("header #quick-search-open")).toBeVisible();
  await page.evaluate(function () { window.scrollTo(0, 0); });
}

test.beforeEach(async function ({ page }) {
  await blockLive(page);
});

test("the header is the same on every page and Bags stays in the bar", async function ({ page }, testInfo) {
  test.setTimeout(240000);
  const width = testInfo.project.name === "phone" ? 390 : 1280;
  let home = null;
  for (const route of ROUTES) {
    await openRoute(page, route.url);
    const chrome = await readChrome(page);
    expect(chrome.controls, route.name).toEqual(["Game Day", "search", "Sign in", "Theme"]);
    expect(chrome.bagsInHeader, route.name).toBe(0);
    expect(chrome.headerText, route.name).not.toMatch(/\bBags\b/);
    expect(chrome.headerText, route.name).not.toMatch(/\bAll Games\b/);
    expect(chrome.scrollWidth, route.name).toBeLessThanOrEqual(chrome.innerWidth + 1);
    if (route.name === "gameday") expect(chrome.gameDayCurrent).toBe("page");
    else expect(chrome.gameDayCurrent).toBe("");
    if (!home) home = chrome;
    else {
      expect(Math.abs(chrome.headerH - home.headerH), route.name + " header").toBeLessThanOrEqual(1);
      expect(Math.abs(chrome.wrapH - home.wrapH), route.name + " wrap").toBeLessThanOrEqual(1);
      near(chrome.logo, home.logo, route.name + " logo");
      near(chrome.gameDay, home.gameDay, route.name + " Game Day");
      near(chrome.search, home.search, route.name + " search");
      near(chrome.theme, home.theme, route.name + " Theme");
      near(chrome.account, home.account, route.name + " account");
      if (home.title.width > 10) near(chrome.title, home.title, route.name + " title");
      else expect(chrome.title.width, route.name + " title").toBeLessThanOrEqual(2);
    }
    expect(chrome.headerH).toBeGreaterThanOrEqual(56);
    expect(chrome.headerH).toBeLessThanOrEqual(80);
    expect(chrome.gameDay.height).toBeGreaterThanOrEqual(44);
    expect(chrome.search.height).toBeGreaterThanOrEqual(44);
    expect(chrome.theme.height).toBeGreaterThanOrEqual(44);
    expect(chrome.account.height).toBeGreaterThanOrEqual(44);
    if (route.shot) await shotChrome(page, route.shot + "-" + width + ".png");
    if (route.name === "gameday") {
      await page.locator("#quick-search-open").click();
      const dialog = page.locator("#quick-search");
      await expect(dialog).toBeVisible();
      await dialog.getByLabel("Type a game name").fill("azul");
      await expect(dialog.getByRole("option", { name: "Azul", exact: true })).toBeVisible({ timeout: 30000 });
      await page.locator("#quick-search-close").click();
      await expect(dialog).toBeHidden();
      await page.locator("#themeToggle").click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      await page.evaluate(function () { localStorage.removeItem("theme"); });
    }
  }

  await page.goto("/#/bags");
  await expect(page).toHaveURL(/#\/$/);
  await expect(page.getByRole("heading", { name: "Bags" })).toHaveCount(0);
  await expect(page.locator("#search")).toBeVisible();
  await expect(page.locator("header .header-bags, .all-games-bar a.bags-entry")).toHaveCount(0);

  await page.evaluate(function (saved) {
    localStorage.setItem("bgqStorage", JSON.stringify(saved));
  }, TOKEN);
  let unlockedHome = null;
  for (const route of ROUTES) {
    await openRoute(page, route.url);
    const chrome = await readChrome(page);
    expect(chrome.controls, "unlocked " + route.name).toEqual(["Game Day", "search", "Sign in", "Theme"]);
    expect(chrome.bagsInHeader, "unlocked " + route.name).toBe(0);
    expect(chrome.headerText, "unlocked " + route.name).not.toMatch(/\bBags\b/);
    if (route.name !== "gameday") {
      await expect(page.locator(".all-games-bar a.bags-entry")).toHaveCount(1);
    }
    if (!unlockedHome) unlockedHome = chrome;
    else {
      expect(Math.abs(chrome.headerH - unlockedHome.headerH), "unlocked " + route.name).toBeLessThanOrEqual(1);
      expect(Math.abs(chrome.wrapH - unlockedHome.wrapH), "unlocked " + route.name).toBeLessThanOrEqual(1);
      near(chrome.logo, unlockedHome.logo, "unlocked " + route.name + " logo");
      near(chrome.gameDay, unlockedHome.gameDay, "unlocked " + route.name + " Game Day");
      near(chrome.search, unlockedHome.search, "unlocked " + route.name + " search");
      near(chrome.theme, unlockedHome.theme, "unlocked " + route.name + " Theme");
      near(chrome.account, unlockedHome.account, "unlocked " + route.name + " account");
    }
    if (route.name === "home") await shotChrome(page, "header-home-unlocked-" + width + ".png");
  }
  near(unlockedHome.logo, home.logo, "unlock logo");
  near(unlockedHome.gameDay, home.gameDay, "unlock Game Day");
  near(unlockedHome.search, home.search, "unlock search");
  near(unlockedHome.theme, home.theme, "unlock Theme");
  near(unlockedHome.account, home.account, "unlock account");

  await page.goto("/#/bags");
  await expect(page.locator("h2.title")).toHaveText("Bags");
  await expect(page.locator("header .header-bags")).toHaveCount(0);
  const chip = page.locator(".all-games-bar a.bags-entry");
  await expect(chip).toHaveCount(1);
  await expect(chip).toBeVisible();
  await expect(chip).toHaveAttribute("aria-current", "page");
  await expect(page.locator(".all-games-bar")).toBeVisible();
  await shotChrome(page, "header-bags-unlocked-" + width + ".png");

  const bar = await page.evaluate(function () {
    var nav = document.querySelector(".all-games-bar");
    var navBox = nav.getBoundingClientRect();
    var links = Array.prototype.map.call(nav.querySelectorAll("a"), function (el) {
      var range = document.createRange();
      range.selectNodeContents(el);
      var text = range.getBoundingClientRect();
      var box = el.getBoundingClientRect();
      var style = getComputedStyle(el);
      return {
        label: (el.textContent || "").replace(/\s+/g, " ").trim(),
        top: box.top,
        boxH: box.height,
        lines: range.getClientRects().length,
        nowrap: style.whiteSpace,
        ellipsis: style.textOverflow,
        font: parseFloat(style.fontSize),
        insideNav: text.left >= navBox.left - 1 && text.right <= navBox.right + 1,
        insideLink: text.left >= box.left - 0.5 && text.right <= box.right + 0.5
      };
    });
    return {
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      navScroll: nav.scrollWidth,
      navClient: nav.clientWidth,
      links: links
    };
  });
  expect(bar.links.map(function (link) { return link.label; })).toEqual(["All Games", "Lists", "Game Night", "Game Picker", "Bags"]);
  expect(bar.scrollWidth).toBeLessThanOrEqual(bar.innerWidth + 1);
  expect(bar.navScroll).toBeLessThanOrEqual(bar.navClient + 1);
  const top = bar.links[0].top;
  for (const link of bar.links) {
    expect(Math.abs(link.top - top)).toBeLessThanOrEqual(1);
    expect(link.lines).toBe(1);
    expect(link.nowrap).toBe("nowrap");
    expect(link.boxH).toBeGreaterThanOrEqual(44);
    expect(link.font).toBeGreaterThanOrEqual(14);
    expect(link.ellipsis).not.toBe("ellipsis");
    expect(link.insideNav).toBe(true);
    expect(link.insideLink).toBe(true);
  }
  if (width === 390) expect(bar.innerWidth).toBe(390);
});
