import { expect, test } from "@playwright/test";
import fs from "fs";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { createBackend } from "./gameday-harness.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ON = "/game-day.html?on=2026-11-20";
const artifacts = "/opt/cursor/artifacts";

let backend;
let server;
let execUrl;

function listen() {
  const seen = { options: 0, types: [], votePosts: 0, voteGets: 0, snapGets: 0, live: [], guard: false };
  const srv = http.createServer(function (req, res) {
    const url = new URL(req.url, "http://127.0.0.1");
    const cors = {
      "access-control-allow-origin": "*",
      "cache-control": "no-store",
      "content-type": "application/json; charset=utf-8"
    };
    if (req.method === "OPTIONS") {
      seen.options += 1;
      res.writeHead(405, cors);
      res.end();
      return;
    }
    if (req.method === "GET" && url.pathname === "/exec") {
      const eventId = url.searchParams.get("event") || "";
      const votes = url.searchParams.get("view") === "votes";
      if (votes) seen.voteGets += 1;
      else seen.snapGets += 1;
      res.writeHead(200, cors);
      res.end(JSON.stringify(votes ? backend.getVotes(eventId) : backend.get(eventId)));
      return;
    }
    if (req.method === "POST" && url.pathname === "/exec") {
      seen.types.push(req.headers["content-type"] || "");
      let raw = "";
      req.on("data", function (chunk) { raw += chunk; });
      req.on("end", function () {
        try {
          const body = JSON.parse(raw);
          if (body && (body.op === "vote" || body.op === "unvote")) seen.votePosts += 1;
        } catch (err) {}
        res.writeHead(200, cors);
        res.end(JSON.stringify(backend.handlePost({ postData: { contents: raw } })));
      });
      return;
    }
    res.writeHead(404, cors);
    res.end(JSON.stringify({ ok: false, error: "Missing." }));
  });
  srv.seen = seen;
  return new Promise(function (resolve) {
    srv.listen(0, "127.0.0.1", function () { resolve(srv); });
  });
}

const PUBLISHED_ENDPOINT = JSON.parse(fs.readFileSync(path.join(root, "data/game-days.json"), "utf8")).endpoint;

async function fulfillGameDays(route, endpoint) {
  const data = JSON.parse(fs.readFileSync(path.join(root, "data/game-days.json"), "utf8"));
  data.endpoint = endpoint;
  await route.fulfill({
    status: 200,
    contentType: "application/json",
    headers: { "cache-control": "no-store" },
    body: JSON.stringify(data)
  });
}

async function guardLiveHosts(page) {
  server.seen.guard = true;
  page.on("request", function (req) {
    if (/script\.google(usercontent)?\.com/i.test(req.url())) {
      server.seen.live.push(req.method() + " " + req.url());
    }
  });
  await page.context().route(/script\.google(usercontent)?\.com/i, function (route) {
    return route.abort("blockedbyclient");
  });
}

async function installMock(page) {
  await guardLiveHosts(page);
  await page.context().route("**/data/game-days.json", async function (route) {
    await fulfillGameDays(route, execUrl);
  });
}

async function installClosedMock(page) {
  await guardLiveHosts(page);
  await page.context().route("**/data/game-days.json", async function (route) {
    await fulfillGameDays(route, "");
  });
}

async function installPublishedEndpointMock(page, seen) {
  await page.route("**/data/game-days.json", async function (route) {
    await fulfillGameDays(route, PUBLISHED_ENDPOINT);
  });
  await page.route("**/macros/s/*/exec**", async function (route) {
    const req = route.request();
    const url = new URL(req.url());
    seen.method = req.method();
    seen.event = url.searchParams.get("event") || "";
    seen.href = url.origin + url.pathname;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: {
        "access-control-allow-origin": "*",
        "cache-control": "no-store"
      },
      body: JSON.stringify({ ok: true, eventId: "2026-11-21", rsvps: [], food: [] })
    });
  });
}

async function waitForList(page) {
  await page.waitForFunction(function () {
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

test.beforeAll(async function () {
  backend = createBackend();
  server = await listen();
  execUrl = "http://127.0.0.1:" + server.address().port + "/exec";
  fs.mkdirSync(artifacts, { recursive: true });
});

test.afterAll(async function () {
  if (server) await new Promise(function (resolve) { server.close(resolve); });
});

test.beforeEach(function () {
  backend.reset();
  server.seen.options = 0;
  server.seen.types = [];
  server.seen.votePosts = 0;
  server.seen.voteGets = 0;
  server.seen.snapGets = 0;
  server.seen.live = [];
  server.seen.guard = false;
});

test.afterEach(function () {
  if (server && server.seen.guard) {
    expect(server.seen.live).toEqual([]);
  }
});

test("closed page shows the next Saturday and keeps the location private", async function ({ page }, testInfo) {
  await installClosedMock(page);
  await page.goto(ON);
  await expect(page.locator("#gd-date")).toHaveText("Saturday, November 21, 2026");
  await expect(page.locator("#gd-time")).toHaveText("3:00–9:00 PM");
  await expect(page.locator("#gd-location")).toHaveText("Location shared after you RSVP");
  await expect(page.getByText("CRPC", { exact: true })).toHaveCount(0);
  await expect(page.locator("#gd-closed")).toHaveText("RSVPs aren't open yet.");
  await expect(page.getByRole("button", { name: "Save RSVP" })).toHaveCount(0);
  await expect(page.locator('input[type="email"], input[type="tel"]')).toHaveCount(0);
  await expect(page.getByLabel(/phone|email/i)).toHaveCount(0);
  await expect(page.locator("#gd-tables-soon")).toHaveText("Table sign-ups open soon");
  await expect(page.locator("#food-drinks")).toContainText("about 2 per person");
  await expect(page.locator("#food-drinks")).toContainText("Waiting on RSVPs");
  await expect(page.locator("#gd-play")).toContainText("All Games filters");

  const selectSize = await page.locator("#gd-date-select").evaluate(function (el) {
    return parseFloat(getComputedStyle(el).fontSize);
  });
  expect(selectSize).toBeGreaterThanOrEqual(16);

  if (testInfo.project.name === "phone") {
    await page.locator("#gd-tables").scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(artifacts, "game-day-tables-empty-phone.png") });
  }

  await page.getByLabel("Date").selectOption("2026-12-19");
  await expect(page.locator("#gd-date")).toHaveText("Saturday, December 19, 2026");
  await expect(page.getByText("Third Saturday. The 26th is Christmas weekend.")).toBeVisible();

  await page.getByRole("link", { name: "Group games" }).click();
  await waitForList(page);
  await expect(page).toHaveURL(/collection=group/);
  await expect(page.locator('.collection-filter button[data-collection="group"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#search-count")).toContainText("group");
});

test("published endpoint opens RSVPs and loads event 2026-11-21 from a mocked fetch", async function ({ page }, testInfo) {
  const seen = { method: "", event: "", href: "" };
  await installPublishedEndpointMock(page, seen);
  await page.goto(ON);
  await expect(page.locator("#gd-form")).toBeVisible();
  await expect(page.locator("#gd-closed")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Save RSVP" })).toBeVisible();
  await expect(page.locator("#gd-location")).toHaveText("Location shared after you RSVP");
  await expect(page.locator("#food-drinks")).toContainText("Waiting on RSVPs");
  await expect(page.locator("#gd-tables-soon")).toHaveText("Table sign-ups open soon");
  await expect(page.locator("#gd-nominate")).toHaveCount(0);
  await expect.poll(function () { return seen.method; }).toBe("GET");
  expect(seen.event).toBe("2026-11-21");
  expect(seen.href).toBe(PUBLISHED_ENDPOINT);
  if (testInfo.project.name === "phone") {
    await page.screenshot({ path: path.join(artifacts, "game-day-rsvps-open-phone.png"), fullPage: true });
  }
});

test("home and header link to Game Day", async function ({ page }, testInfo) {
  await page.route("**/macros/s/*/exec**", async function (route) {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: {
        "access-control-allow-origin": "*",
        "cache-control": "no-store"
      },
      body: JSON.stringify({ ok: true, eventId: "2026-11-21", rsvps: [], food: [] })
    });
  });
  await page.goto("/#/");
  await waitForList(page);
  await expect(page.getByRole("link", { name: "Game Day", exact: true })).toBeVisible();
  await expect(page.locator(".game-day-entry")).toContainText("3–9 PM");
  await expect(page.locator(".game-day-entry")).toContainText("RSVP, vote on games, and sign up for food");
  if (testInfo.project.name === "phone") {
    await page.screenshot({ path: path.join(artifacts, "game-day-home-phone.png") });
  }
  await page.locator(".game-day-entry").click();
  await expect(page).toHaveURL(/game-day\.html#vote/);
  await expect(page.locator(".gd-kicker")).toHaveText("Monthly Game Day");
  await expect(page.locator("#gd-form")).toBeVisible();

  await page.goto("/#/game/azul");
  await expect(page.locator("h2.title")).toHaveText("Azul");
  await expect(page.getByRole("link", { name: "Game Day", exact: true })).toBeVisible();
});

test("a family can RSVP, edit, and sign up for food", async function ({ page, browser }, testInfo) {
  await installMock(page);
  await page.goto(ON);
  await expect(page.locator("#gd-form")).toBeVisible();
  await page.waitForFunction(function () {
    return navigator.serviceWorker && navigator.serviceWorker.controller;
  });

  const going = page.getByRole("button", { name: "Going", exact: true });
  const paint = await going.evaluate(function (el) {
    const before = getComputedStyle(el, "::before");
    return {
      text: el.textContent,
      color: getComputedStyle(el).color,
      background: before.backgroundColor,
      content: before.content
    };
  });
  expect(paint.text).toBe("Going");
  expect(paint.color).toBe("rgb(255, 255, 255)");
  expect(paint.background).toContain("0, 122, 255");
  expect(paint.content).not.toMatch(/✓|✔|check/i);

  const familySize = await page.getByLabel("Family name").evaluate(function (el) {
    return parseFloat(getComputedStyle(el).fontSize);
  });
  expect(familySize).toBeGreaterThanOrEqual(16);

  await page.getByLabel("Family name").fill("The Garcias");
  await page.getByLabel("Adults").fill("10");
  await page.getByLabel("Kids").fill("10");
  await page.getByLabel("Note").fill("We'll bring a game");
  await page.getByRole("button", { name: "Save RSVP" }).click();
  await expect(page.locator("#gd-totals")).toHaveText("1 family going · 10 adults · 10 kids · 20 people");
  await expect(page.locator("#gd-location")).toHaveText("CRPC");
  await expect(page.locator("#gd-list")).toContainText("The Garcias");
  await expect(page.locator("#gd-list")).toContainText("Your RSVP");
  await expect(page.locator("#gd-list")).toContainText("We'll bring a game");
  await expect(page.locator("#food-drinks")).toContainText("about 2 per person, so ~30 cans");
  await expect(page.locator("#food-snacks")).toContainText("4 bags for 15 people");
  await expect(page.locator("#gd-food-intro")).toContainText("about 15 people");

  const drinks = page.locator("#food-drinks");
  await drinks.getByLabel("Your name").fill("The Garcias");
  await drinks.getByLabel("What you're bringing").fill("seltzer");
  await drinks.getByLabel("How many cans?").fill("12");
  await drinks.getByRole("button", { name: "I'll bring this" }).click();
  await expect(drinks).toContainText("The Garcias — seltzer, 12 cans");
  await expect(drinks).toContainText("Still needed: ~18 cans");
  await expect(page.locator("#gd-unclaimed")).toContainText("Snacks");
  await expect(page.locator("#gd-unclaimed")).not.toContainText("Drinks");
  await expect(page.locator("#gd-short")).toHaveText("Still short: Drinks (~18 cans)");
  await expect(page.locator("body")).not.toContainText(/@|555-|street|avenue/i);

  if (testInfo.project.name === "phone") {
    const overflow = await page.evaluate(function () {
      return document.documentElement.scrollWidth - document.documentElement.clientWidth;
    });
    expect(overflow).toBeLessThanOrEqual(1);
    await page.screenshot({ path: path.join(artifacts, "game-day-phone.png"), fullPage: true });
  }

  const leak = await page.evaluate(async function (family) {
    const key = localStorage.getItem("bgq-gameday-key") || "";
    if (document.documentElement.innerHTML.includes(key)) return "edit key is in the page";
    const names = await caches.keys();
    for (const name of names) {
      const cache = await caches.open(name);
      for (const req of await cache.keys()) {
        if (new URL(req.url).origin !== location.origin) return "cached cross-origin " + req.url;
        if (req.url.includes("/exec")) return "cached exec " + req.url;
        const res = await cache.match(req);
        const text = await res.text();
        if (text.includes(family) || (key && text.includes(key))) return "cached rsvp in " + req.url;
      }
    }
    return "";
  }, "The Garcias");
  expect(leak).toBe("");
  expect(server.seen.options).toBe(0);
  expect(server.seen.types.length).toBeGreaterThan(0);
  expect(server.seen.types.every(function (type) { return /text\/plain/i.test(type); })).toBe(true);

  await page.getByLabel("Adults").fill("8");
  await page.getByRole("button", { name: "Update RSVP" }).click();
  await expect(page.locator("#gd-totals")).toHaveText("1 family going · 8 adults · 10 kids · 18 people");
  await expect(page.locator("#gd-list")).toContainText("The Garcias");
  await expect(page.locator("#food-drinks")).toContainText("Still needed: ~14 cans");

  const other = await browser.newContext();
  const page2 = await other.newPage();
  await installMock(page2);
  await page2.goto(ON);
  await expect(page2.locator("#gd-list")).toContainText("The Garcias");
  await expect(page2.locator("#gd-location")).toHaveText("Location shared after you RSVP");
  await expect(page2.getByText("CRPC", { exact: true })).toHaveCount(0);
  await expect(page2.getByText("Your RSVP")).toHaveCount(0);
  await expect(page2.locator("#food-drinks")).toContainText("seltzer");
  await other.close();
});

test("tables can be nominated, joined, marked full, and flagged for a teacher", async function ({ page, browser }, testInfo) {
  await installMock(page);
  await page.goto(ON);
  await expect(page.locator("#gd-nominate")).toBeVisible();
  await expect(page.locator("#gd-tables-soon")).toHaveCount(0);

  const nominate = page.locator("#gd-nominate");
  await nominate.getByLabel("Your first name").fill("Riley");
  await nominate.locator("#gd-game").fill("Catan");
  await nominate.getByLabel("Start time").selectOption("16:00");
  await nominate.getByLabel("Seats").fill("4");
  await nominate.getByRole("button", { name: "Can teach", exact: true }).click();
  await nominate.getByRole("button", { name: "Nominate table" }).click();

  const openTable = page.locator(".gd-table").filter({ hasText: "Catan" });
  await expect(openTable).toContainText("1 / 4 seats");
  await expect(openTable).toContainText("Riley");
  await expect(openTable).toContainText("Can teach");
  await expect(openTable.locator(".gd-badge")).toHaveCount(0);

  if (testInfo.project.name === "phone") {
    await openTable.scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(artifacts, "game-day-tables-open-phone.png") });
  }

  const again = page.locator("#gd-nominate");
  await again.getByLabel("Your first name").fill("Alex");
  await again.locator("#gd-game").fill("Azul");
  await again.getByLabel("Start time").selectOption("15:00");
  await again.getByLabel("Seats").fill("2");
  await again.getByRole("button", { name: "Played before", exact: true }).click();
  await again.getByRole("button", { name: "Nominate table" }).click();

  const needsTeacher = page.locator(".gd-table").filter({ hasText: "Azul" });
  await expect(needsTeacher).toContainText("1 / 2 seats");
  await expect(needsTeacher).toContainText("Alex");
  await expect(needsTeacher.locator(".gd-badge")).toHaveText("Needs a teacher");

  if (testInfo.project.name === "phone") {
    await needsTeacher.scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(artifacts, "game-day-tables-needs-teacher-phone.png") });
  }

  const other = await browser.newContext();
  const page2 = await other.newPage();
  await installMock(page2);
  await page2.goto(ON);
  const join = page2.locator(".gd-table").filter({ hasText: "Azul" }).locator(".gd-join");
  await expect(join).toBeVisible();
  await join.getByLabel("Your first name").fill("Sam");
  await join.getByRole("button", { name: "New to it", exact: true }).click();
  await join.getByRole("button", { name: "Join table" }).click();
  const full = page2.locator(".gd-table").filter({ hasText: "Azul" });
  await expect(full).toContainText("Full · 2 / 2 seats");
  await expect(full.getByRole("button", { name: "Join table" })).toHaveCount(0);
  await expect(full.locator(".gd-badge")).toHaveText("Needs a teacher");
  await expect(page2.locator(".gd-table").filter({ hasText: "Catan" }).locator(".gd-badge")).toHaveCount(0);

  if (testInfo.project.name === "phone") {
    await full.scrollIntoViewIfNeeded();
    await page2.screenshot({ path: path.join(artifacts, "game-day-tables-full-phone.png") });
  }

  await page2.getByRole("button", { name: "Leave table" }).click();
  await expect(page2.locator(".gd-table").filter({ hasText: "Azul" })).toContainText("1 / 2 seats");
  await other.close();
});

test("contact details are rejected and a decline is not a headcount", async function ({ page }) {
  await installMock(page);
  await page.goto(ON);
  await expect(page.locator("#gd-form")).toBeVisible();
  await page.getByLabel("Family name").fill("Pat a@example.com");
  await page.getByLabel("Adults").fill("2");
  await page.getByRole("button", { name: "Save RSVP" }).click();
  await expect(page.locator("#gd-error")).toHaveText("Leave out email addresses.");
  await expect(page.locator("#gd-list")).toHaveCount(0);

  await page.getByLabel("Family name").fill("The Ngs");
  await page.getByLabel("Note").fill("Text 555-123-4567");
  await page.getByRole("button", { name: "Save RSVP" }).click();
  await expect(page.locator("#gd-error")).toHaveText("Leave out phone numbers.");

  await page.getByLabel("Note").fill("");
  await page.getByLabel("Adults").fill("4");
  await page.getByLabel("Kids").fill("1");
  await page.getByRole("button", { name: "Can't make it", exact: true }).click();
  await page.getByRole("button", { name: "Save RSVP" }).click();
  await expect(page.locator("#gd-location")).toHaveText("CRPC");
  await expect(page.locator("#gd-totals")).toHaveText("0 families going · 0 adults · 0 kids · 0 people");
  await expect(page.locator("#gd-list")).toContainText("The Ngs");
  await expect(page.locator("#gd-list")).toContainText("Can't make it");
  await expect(page.locator("#food-snacks")).toContainText("Waiting on RSVPs");
});

function execFulfillHeaders() {
  return {
    "access-control-allow-origin": "*",
    "cache-control": "no-store"
  };
}

async function installNominateMock(page, onPost) {
  const live = [];
  page.on("request", function (req) {
    if (/script\.google(usercontent)?\.com/i.test(req.url())) live.push(req.method() + " " + req.url());
  });
  await page.route(/script\.google(usercontent)?\.com/i, function (route) {
    return route.abort();
  });
  await page.route("**/data/game-days.json", async function (route) {
    await fulfillGameDays(route, execUrl);
  });
  await page.route(function (url) {
    return url.href.indexOf(execUrl) === 0;
  }, async function (route) {
    const req = route.request();
    if (/script\.google(usercontent)?\.com/i.test(req.url())) {
      await route.abort();
      return;
    }
    if (req.method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: execFulfillHeaders(),
        body: JSON.stringify({ ok: true, eventId: "2026-11-21", rsvps: [], food: [], tables: [] })
      });
      return;
    }
    if (req.method() === "POST") {
      let body = {};
      try { body = JSON.parse(req.postData() || "{}"); }
      catch (err) { body = {}; }
      await onPost(route, body);
      return;
    }
    await route.abort();
  });
  return live;
}

async function fillNominate(page) {
  const nominate = page.locator("#gd-nominate");
  await expect(nominate).toBeVisible();
  await nominate.getByLabel("Your first name").fill("Riley");
  await nominate.locator("#gd-game").fill("Catan");
  await nominate.getByLabel("Start time").selectOption("16:00");
  await nominate.getByLabel("Seats").fill("4");
  await nominate.getByRole("button", { name: "Can teach", exact: true }).click();
  return nominate;
}

async function expectInViewport(locator) {
  await expect(locator).toBeVisible();
  const box = await locator.boundingBox();
  const view = locator.page().viewportSize();
  expect(box).toBeTruthy();
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(view.height + 1);
  expect(box.x + box.width).toBeLessThanOrEqual(view.width + 1);
}

function tableSnapshot(body) {
  return {
    ok: true,
    eventId: body.eventId || "2026-11-21",
    rsvps: [],
    food: [],
    tables: [{
      id: body.id,
      game: body.game,
      startTime: body.startTime,
      seats: body.seats,
      players: [{ id: body.playerId, name: body.name, experience: body.experience }]
    }]
  };
}

test("nominate posts the table, then shows the card without an error", async function ({ page }, testInfo) {
  let posted = null;
  const live = await installNominateMock(page, async function (route, body) {
    posted = body;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: execFulfillHeaders(),
      body: JSON.stringify(tableSnapshot(body))
    });
  });
  await page.goto(ON);
  const nominate = await fillNominate(page);
  await nominate.getByRole("button", { name: "Nominate table" }).click();

  await expect(page.locator(".gd-table").filter({ hasText: "Catan" })).toBeVisible();
  await expect(page.locator("#gd-tables-status")).toHaveText("Table added");
  await expect(page.locator("#gd-error")).toBeHidden();
  await expect(page.locator("#gd-tables-error")).toBeHidden();
  expect(posted).toMatchObject({
    op: "nominate",
    eventId: "2026-11-21",
    name: "Riley",
    game: "Catan",
    startTime: "16:00",
    seats: 4,
    experience: "teach"
  });
  expect(posted.id).toMatch(/^[a-f0-9]{32}$/);
  expect(posted.playerId).toMatch(/^[a-f0-9]{32}$/);
  expect(live).toEqual([]);

  if (testInfo.project.name === "phone") {
    await page.evaluate(function () {
      var status = document.getElementById("gd-tables-status");
      var header = document.querySelector("header");
      if (!status) return;
      var headerH = header ? header.getBoundingClientRect().height : 0;
      var top = status.getBoundingClientRect().top + window.scrollY - headerH - 8;
      window.scrollTo(0, Math.max(0, top));
    });
    await page.screenshot({ path: path.join(artifacts, "game-day-nominate-success-phone.png") });
  }
});

test("a failed nominate keeps the form and shows the error in view", async function ({ page }, testInfo) {
  const live = await installNominateMock(page, async function (route) {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: execFulfillHeaders(),
      body: JSON.stringify({ ok: false, error: "Something went wrong. Try again." })
    });
  });
  await page.goto(ON);
  const nominate = await fillNominate(page);
  await nominate.getByRole("button", { name: "Nominate table" }).click();

  const alert = page.locator("#gd-tables-error");
  await expect(alert).toHaveText("Something went wrong. Try again.");
  await expect(page.locator("#gd-error")).toHaveText("Something went wrong. Try again.");
  await expectInViewport(alert);
  await expect(nominate.getByLabel("Your first name")).toHaveValue("Riley");
  await expect(nominate.locator("#gd-game")).toHaveValue("Catan");
  await expect(nominate.getByLabel("Start time")).toHaveValue("16:00");
  await expect(nominate.getByLabel("Seats")).toHaveValue("4");
  await expect(nominate.getByRole("button", { name: "Can teach", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(nominate.getByRole("button", { name: "Nominate table" })).toBeEnabled();
  await expect(page.locator(".gd-table")).toHaveCount(0);
  expect(live).toEqual([]);

  if (testInfo.project.name === "phone") {
    await page.screenshot({ path: path.join(artifacts, "game-day-nominate-error-phone.png") });
  }
});

test("the update toast sits at the bottom and a nominate click still posts", async function ({ page }) {
  let posted = null;
  const dialogs = [];
  page.on("dialog", async function (dialog) {
    dialogs.push(dialog.message());
    await dialog.dismiss();
  });
  const live = await installNominateMock(page, async function (route, body) {
    posted = body;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: execFulfillHeaders(),
      body: JSON.stringify(tableSnapshot(body))
    });
  });
  await page.goto(ON);
  const nominate = await fillNominate(page);
  await page.evaluate(function () { window.__gdBoot = "stay"; });
  await page.evaluate(function () {
    document.getElementById("app-update").hidden = false;
  });
  await expect(page.locator("html")).toHaveClass(/gd-update-open/);

  const hit = await page.evaluate(function () {
    var button = document.querySelector("#gd-nominate button[type=submit]");
    button.scrollIntoView({ block: "end", inline: "nearest" });
    var rect = button.getBoundingClientRect();
    var x = rect.left + rect.width / 2;
    var y = rect.top + rect.height / 2;
    var top = document.elementsFromPoint(x, y)[0];
    var toast = document.getElementById("app-update").getBoundingClientRect();
    return {
      x: x,
      y: y,
      topIsButton: top === button,
      topId: top ? top.id : "",
      topTag: top ? top.tagName : "",
      buttonBottom: rect.bottom,
      toastTop: toast.top,
      viewHeight: window.innerHeight
    };
  });
  if (!hit.topIsButton) throw new Error("nominate button covered: " + JSON.stringify(hit));
  expect(hit.toastTop).toBeGreaterThan(hit.viewHeight * 0.5);
  expect(hit.buttonBottom).toBeLessThanOrEqual(hit.toastTop + 1);

  await page.mouse.click(hit.x, hit.y);
  await expect.poll(function () { return posted && posted.op; }).toBe("nominate");
  expect(posted).toMatchObject({
    op: "nominate",
    name: "Riley",
    game: "Catan",
    startTime: "16:00",
    seats: 4,
    experience: "teach"
  });
  expect(await page.evaluate(function () { return window.__gdBoot; })).toBe("stay");
  expect(dialogs).toEqual([]);
  expect(live).toEqual([]);
  await expect(nominate).toBeVisible();
});

function etMillis(date, hm) {
  const parts = date.split("-").map(Number);
  const clock = hm.split(":").map(Number);
  const offsets = [4, 5, 6];
  for (let i = 0; i < offsets.length; i++) {
    const utc = Date.UTC(parts[0], parts[1] - 1, parts[2], clock[0] + offsets[i], clock[1]);
    const formatted = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23"
    }).formatToParts(new Date(utc));
    const map = {};
    formatted.forEach(function (part) { map[part.type] = part.value; });
    let hour = map.hour;
    if (hour === "24") hour = "00";
    if (map.year + "-" + map.month + "-" + map.day + " " + hour + ":" + map.minute === date + " " + hm) return utc;
  }
  throw new Error("no Eastern Time instant for " + date + " " + hm);
}

function hexId(n) {
  return n.toString(16).padStart(32, "0");
}

const VOTE_ON = "/game-day.html?on=2026-12-18";

function openVoteClock() {
  backend.setNow(etMillis("2026-12-19", "10:00"));
}

function seedVote(n, name, picks) {
  const saved = backend.post({
    op: "vote",
    eventId: "2026-12-19",
    id: hexId(n),
    editKey: hexId(800 + n),
    name: name,
    picks: picks
  });
  expect(saved.ok, JSON.stringify(saved)).toBe(true);
  return saved;
}

async function heartGame(page, name) {
  await page.locator("#gd-vote-search").fill(name);
  await page.getByRole("button", { name: "Heart " + name, exact: true }).click();
}

async function setTheme(page, theme) {
  await page.evaluate(function (value) {
    if (value) document.documentElement.setAttribute("data-theme", value);
    else document.documentElement.removeAttribute("data-theme");
  }, theme);
}

async function shootVote(page, filename) {
  await page.evaluate(function () {
    var footer = document.querySelector(".gd-vote-footer");
    var last = document.querySelector("#gd-ballot .gd-vote-row:last-child");
    var vote = document.getElementById("gd-vote");
    var header = document.querySelector("header");
    var headerH = header ? header.getBoundingClientRect().height : 0;
    if (last && footer) {
      last.scrollIntoView({ block: "end", inline: "nearest" });
    } else if (vote) {
      var top = vote.getBoundingClientRect().top + window.scrollY - headerH - 8;
      window.scrollTo(0, Math.max(0, top));
    }
  });
  await page.screenshot({ path: path.join(artifacts, filename) });
  const overflow = await page.evaluate(function () {
    return document.documentElement.scrollWidth - document.documentElement.clientWidth;
  });
  expect(overflow).toBeLessThanOrEqual(1);
}

test("an old vote script says voting opens after the next update", async function ({ page }) {
  openVoteClock();
  await installMock(page);
  await page.route("**/exec**", async function (route) {
    const url = new URL(route.request().url());
    if (url.searchParams.get("view") === "votes") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: execFulfillHeaders(),
        body: JSON.stringify({ ok: true, eventId: "2026-12-19", rsvps: [], food: [], tables: [] })
      });
      return;
    }
    await route.continue();
  });
  await page.goto(VOTE_ON);
  await expect(page.locator("#gd-vote-soon")).toHaveText("Voting opens after the next update.");
  await expect(page.locator("#gd-vote-save")).toHaveCount(0);
  await expect(page.locator(".gd-vote-heart")).toHaveCount(0);
  await expect(page.locator("#gd-form")).toBeVisible();
});

test("a failed vote load can be retried without reloading RSVPs", async function ({ page }) {
  openVoteClock();
  await installMock(page);
  let failVotes = true;
  let voteFetches = 0;
  let snapFetches = 0;
  await page.route("**/exec**", async function (route) {
    const url = new URL(route.request().url());
    if (url.searchParams.get("view") === "votes") {
      voteFetches += 1;
      if (failVotes) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          headers: execFulfillHeaders(),
          body: JSON.stringify({ ok: false, error: "Votes couldn't be loaded." })
        });
        return;
      }
    } else if (route.request().method() === "GET") {
      snapFetches += 1;
    }
    await route.continue();
  });
  await page.goto(VOTE_ON);
  await expect(page.locator("#gd-vote-error")).toHaveText("Votes couldn't be loaded.");
  await expect(page.locator("#gd-vote-save")).toHaveCount(0);
  const snaps = snapFetches;
  failVotes = false;
  await page.locator("#gd-vote-retry").click();
  await expect(page.locator("#gd-vote-name")).toBeVisible();
  expect(voteFetches).toBe(2);
  expect(snapFetches).toBe(snaps);
});

test("a voter can heart two games, save, and reload the same hearts", async function ({ page }, testInfo) {
  openVoteClock();
  seedVote(1, "Priya", ["catan"]);
  await installMock(page);
  await page.goto(VOTE_ON);
  await expect(page.locator("#gd-vote-name")).toBeVisible();
  const nameSize = await page.locator("#gd-vote-name").evaluate(function (el) {
    return parseFloat(getComputedStyle(el).fontSize);
  });
  expect(nameSize).toBeGreaterThanOrEqual(16);
  await page.locator("#gd-vote-name").fill("Alex");
  await heartGame(page, "Azul");
  await heartGame(page, "Just One");
  await page.locator("#gd-vote-search").fill("zzzz");
  await expect(page.locator("#gd-vote-save")).toHaveText("Save my hearts (2 of 8)");
  await expect(page.locator("#gd-vote-counts")).toContainText("Priya");
  await expect(page.locator("#gd-vote-counts")).toContainText("Catan");
  await expect(page.locator(".gd-vote-row")).toHaveCount(2);
  const rowText = (await page.locator(".gd-vote-row").allTextContents()).join("\n");
  expect(rowText).not.toMatch(/owns/i);
  await expect(page.locator("#gd-vote")).not.toContainText("View on publisher");
  await expect(page.locator("#gd-location")).toHaveText("Location shared after you RSVP");
  const hrefs = await page.locator("#gd-vote a").evaluateAll(function (els) {
    return els.map(function (el) { return el.getAttribute("href") || ""; });
  });
  expect(hrefs.join(" ")).not.toMatch(/tag=|utm_|[?&]ref=/);

  if (testInfo.project.name === "phone") {
    await setTheme(page, "");
    await shootVote(page, "game-day-vote-open-light.png");
    await setTheme(page, "dark");
    await shootVote(page, "game-day-vote-open-dark.png");
    await setTheme(page, "");
  }

  const posts = server.seen.votePosts;
  await page.locator("#gd-vote-save").click();
  await expect(page.locator("#gd-vote-counts")).toContainText("Alex");
  await expect(page.locator("#gd-vote-counts")).toContainText("Azul");
  await expect(page.locator("#gd-vote-counts")).toContainText("Just One");
  await expect(page.locator("#gd-vote-counts")).toContainText("1 heart");
  await expect(page.locator("#gd-vote-error")).toBeHidden();
  expect(server.seen.votePosts).toBe(posts + 1);
  expect(server.seen.options).toBe(0);
  expect(server.seen.types.some(function (type) { return /text\/plain/i.test(type); })).toBe(true);

  if (testInfo.project.name === "phone") {
    await shootVote(page, "game-day-vote-saved-light.png");
    await setTheme(page, "dark");
    await shootVote(page, "game-day-vote-saved-dark.png");
    await setTheme(page, "");
  }

  await page.reload();
  await expect(page.locator("#gd-vote-name")).toHaveValue("Alex");
  await expect(page.locator('.gd-vote-heart[aria-label="Remove heart from Azul"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('.gd-vote-heart[aria-label="Remove heart from Just One"]')).toHaveAttribute("aria-pressed", "true");
  const heartSize = await page.locator(".gd-vote-heart").first().evaluate(function (el) {
    const box = el.getBoundingClientRect();
    return { width: box.width, height: box.height };
  });
  expect(heartSize.width).toBeGreaterThanOrEqual(44);
  expect(heartSize.height).toBeGreaterThanOrEqual(44);
});

test("changing hearts and removing a vote updates the counts", async function ({ page }) {
  openVoteClock();
  seedVote(2, "Priya", ["catan"]);
  await installMock(page);
  const dialogs = [];
  page.on("dialog", async function (dialog) {
    dialogs.push(dialog.message());
    await dialog.dismiss();
  });
  await page.goto(VOTE_ON);
  await page.locator("#gd-vote-name").fill("Alex");
  await heartGame(page, "Azul");
  await heartGame(page, "Just One");
  await page.locator("#gd-vote-save").click();
  await expect(page.locator("#gd-vote-counts")).toContainText("Just One");

  await page.getByRole("button", { name: "Remove heart from Just One", exact: true }).click();
  await heartGame(page, "Catan");
  await page.locator("#gd-vote-save").click();
  await expect(page.locator("#gd-vote-counts")).toContainText("Azul");
  await expect(page.locator("#gd-vote-counts")).toContainText("Catan");
  await expect(page.locator("#gd-vote-counts")).not.toContainText("Just One");
  await expect(page.locator("#gd-vote-counts")).toContainText("2 hearts");

  await page.locator("#gd-vote-clear").click();
  await expect(page.locator("#gd-vote-status")).toHaveText("Vote removed.");
  await expect(page.locator("#gd-vote-name")).toHaveValue("Alex");
  await expect(page.locator('.gd-vote-heart[aria-pressed="true"]')).toHaveCount(0);
  await expect(page.locator("#gd-vote-counts")).not.toContainText("Alex");
  await expect(page.locator("#gd-vote-counts")).toContainText("Priya");
  expect(dialogs).toEqual([]);
  const stored = await page.evaluate(function () {
    return localStorage.getItem("bgq-gameday-vote-2026-12-19") || "";
  });
  expect(stored).toBe("");
});

test("a ninth heart is blocked and does not save", async function ({ page }) {
  openVoteClock();
  await installMock(page);
  await page.goto(VOTE_ON);
  await expect(page.locator("#gd-vote-name")).toBeVisible();
  for (let i = 0; i < 8; i++) {
    await page.locator('#gd-ballot .gd-vote-heart[aria-pressed="false"]').first().click();
  }
  await expect(page.locator('#gd-ballot .gd-vote-heart[aria-pressed="true"]')).toHaveCount(8);
  await expect(page.locator("#gd-vote-save")).toHaveText("Save my hearts (8 of 8)");
  const posts = server.seen.votePosts;
  await page.locator('#gd-ballot .gd-vote-heart[aria-pressed="false"]').first().click();
  await expect(page.locator("#gd-vote-status")).toHaveText("Pick up to 8 games.");
  await expect(page.locator('#gd-ballot .gd-vote-heart[aria-pressed="true"]')).toHaveCount(8);
  expect(server.seen.votePosts).toBe(posts);
});

test("a taken first name is rejected and the other vote stays", async function ({ page }, testInfo) {
  openVoteClock();
  seedVote(3, "Sam", ["azul"]);
  await installMock(page);
  await page.goto(VOTE_ON);
  await page.locator("#gd-vote-name").fill("Sam");
  await heartGame(page, "Just One");
  await page.locator("#gd-vote-save").click();
  await expect(page.locator("#gd-vote-error")).toHaveText("That name is taken. Add a last initial.");
  await expect(page.locator("#gd-vote-counts")).toContainText("Sam");
  await expect(page.locator("#gd-vote-counts")).toContainText("Azul");
  await expect(page.locator("#gd-vote-counts")).not.toContainText("Just One");
  await expect(page.locator("#gd-vote-name")).toHaveValue("Sam");
  await expect(page.locator('.gd-vote-heart[aria-label="Remove heart from Just One"]')).toHaveAttribute("aria-pressed", "true");
  if (testInfo.project.name === "phone") {
    await setTheme(page, "");
    await shootVote(page, "game-day-vote-name-taken-light.png");
  }
});

test("voting is closed at 2:00 PM ET and a late save says so", async function ({ page }, testInfo) {
  openVoteClock();
  seedVote(4, "Sam", ["azul"]);
  backend.setNow(etMillis("2026-12-19", "14:00"));
  await installMock(page);
  await page.goto(VOTE_ON);
  await expect(page.locator("#gd-vote-closed")).toHaveText("Voting closed at 2:00 PM ET");
  await expect(page.locator("#gd-vote-save")).toHaveCount(0);
  await expect(page.locator(".gd-vote-heart")).toHaveCount(0);
  await expect(page.locator("#gd-vote-counts")).toContainText("Azul");
  await expect(page.locator("#gd-vote-counts")).toContainText("Sam");
  await expect(page.locator("#gd-vote-final")).toHaveText("Final");
  await expect(page.locator("#gd-vote-asof")).toHaveText(/Updated /);
  await expect(page.locator("#gd-vote-tables a")).toHaveAttribute("href", "#gd-tables");
  if (testInfo.project.name === "phone") {
    await setTheme(page, "");
    await shootVote(page, "game-day-vote-closed-light.png");
    await shootVote(page, "game-day-vote-live-final-light.png");
    await setTheme(page, "dark");
    await shootVote(page, "game-day-vote-closed-dark.png");
    await shootVote(page, "game-day-vote-live-final-dark.png");
    await setTheme(page, "");
  }
});

test("a stale open form reports that voting has closed", async function ({ page }) {
  openVoteClock();
  await installMock(page);
  await page.goto(VOTE_ON);
  await page.locator("#gd-vote-name").fill("Alex");
  await heartGame(page, "Azul");
  backend.setNow(etMillis("2026-12-19", "14:00"));
  await page.locator("#gd-vote-save").click();
  await expect(page.locator("#gd-vote-error")).toHaveText("Voting for this game day has closed.");
  await expect(page.locator("#gd-vote-closed")).toHaveText("Voting closed at 2:00 PM ET");
  await expect(page.locator("#gd-vote-save")).toHaveCount(0);
  await expect(page.locator("#gd-vote-counts")).toContainText("No hearts yet");
});

test("the vote hash scrolls to the vote heading", async function ({ page }) {
  openVoteClock();
  await installMock(page);
  await page.goto(VOTE_ON + "#vote");
  await expect(page.locator("#gd-vote-heading")).toBeFocused();
  const place = await page.evaluate(function () {
    const header = document.querySelector("header").getBoundingClientRect();
    const vote = document.getElementById("gd-vote").getBoundingClientRect();
    return { headerBottom: header.bottom, voteTop: vote.top };
  });
  expect(place.voteTop).toBeGreaterThanOrEqual(place.headerBottom - 2);
  expect(place.voteTop).toBeLessThan(place.headerBottom + 24);
});

function flushNetwork() {
  return new Promise(function (resolve) { setTimeout(resolve, 400); });
}

async function hideVoteTab(page) {
  await page.evaluate(function () {
    Object.defineProperty(document, "hidden", { configurable: true, get: function () { return true; } });
    Object.defineProperty(document, "visibilityState", { configurable: true, get: function () { return "hidden"; } });
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

async function showVoteTab(page) {
  await page.evaluate(function () {
    Object.defineProperty(document, "hidden", { configurable: true, get: function () { return false; } });
    Object.defineProperty(document, "visibilityState", { configurable: true, get: function () { return "visible"; } });
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

async function shootCounts(page, filename) {
  await page.evaluate(function () {
    var counts = document.getElementById("gd-vote-counts");
    if (counts && counts.scrollIntoView) counts.scrollIntoView({ block: "end", inline: "nearest" });
  });
  await page.screenshot({ path: path.join(artifacts, filename) });
}

test("a poll shows another voter's heart without clearing the draft", async function ({ page }, testInfo) {
  openVoteClock();
  seedVote(11, "Priya", ["catan"]);
  await installMock(page);
  await page.clock.install();
  await page.goto(VOTE_ON);
  await expect(page.locator("#gd-vote-counts")).toContainText("Priya");
  await expect(page.locator("#gd-vote-asof")).toHaveText("Updated just now.");
  expect(await page.locator("#gd-vote-asof").getAttribute("aria-live")).toBeNull();
  await page.locator("#gd-vote-name").fill("Alex");
  await heartGame(page, "Azul");
  await page.locator("#gd-vote-name").focus();
  const gets = server.seen.voteGets;
  seedVote(12, "Jordan", ["azul"]);
  await page.clock.fastForward(30000);
  await expect(page.locator("#gd-vote-counts")).toContainText("Jordan");
  await expect(page.locator("#gd-vote-counts")).toContainText("Azul — 1 heart · Jordan");
  await expect(page.locator("#gd-vote-name")).toHaveValue("Alex");
  await expect(page.locator("#gd-vote-name")).toBeFocused();
  await expect(page.locator("#gd-vote-search")).toHaveValue("Azul");
  await expect(page.locator('.gd-vote-heart[aria-label="Remove heart from Azul"]')).toHaveAttribute("aria-pressed", "true");
  expect(server.seen.voteGets).toBe(gets + 1);
  if (testInfo.project.name === "phone") {
    await page.setViewportSize({ width: 390, height: 844 });
    await setTheme(page, "");
    await shootCounts(page, "game-day-vote-live-poll-light.png");
    await setTheme(page, "dark");
    await shootCounts(page, "game-day-vote-live-poll-dark.png");
  }
});

test("a hidden tab does not poll until it is visible again", async function ({ page }) {
  openVoteClock();
  seedVote(13, "Priya", ["catan"]);
  await installMock(page);
  await page.clock.install();
  await page.goto(VOTE_ON);
  await expect(page.locator("#gd-vote-name")).toBeVisible();
  const before = server.seen.voteGets;
  await hideVoteTab(page);
  await page.clock.fastForward(35000);
  await flushNetwork();
  expect(server.seen.voteGets).toBe(before);
  await showVoteTab(page);
  await expect.poll(function () { return server.seen.voteGets; }).toBe(before + 1);
  await page.clock.fastForward(5000);
  await flushNetwork();
  expect(server.seen.voteGets).toBe(before + 1);
});

test("a failed poll keeps the counts and backs off past 30 seconds", async function ({ page }) {
  openVoteClock();
  seedVote(14, "Priya", ["catan"]);
  await installMock(page);
  let fail = false;
  let voteTries = 0;
  await page.route("**/exec**", async function (route) {
    const url = new URL(route.request().url());
    if (url.searchParams.get("view") === "votes") {
      voteTries += 1;
      if (fail) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          headers: execFulfillHeaders(),
          body: JSON.stringify({ ok: false, error: "Votes couldn't be loaded." })
        });
        return;
      }
    }
    await route.continue();
  });
  await page.clock.install();
  await page.goto(VOTE_ON);
  await expect(page.locator("#gd-vote-counts")).toContainText("Priya");
  await page.locator("#gd-vote-name").fill("Alex");
  await heartGame(page, "Azul");
  const loadedTries = voteTries;
  fail = true;
  await page.clock.fastForward(30000);
  await expect(page.locator("#gd-vote-asof")).toHaveText("Couldn't refresh. Trying again in a minute.");
  await expect(page.locator("#gd-vote-counts")).toContainText("Priya");
  await expect(page.locator("#gd-vote-counts")).toContainText("Catan");
  await expect(page.locator("#gd-vote-name")).toHaveValue("Alex");
  await expect(page.locator("#gd-vote-save")).toBeVisible();
  await expect(page.locator("#gd-vote-closed")).toHaveCount(0);
  await expect(page.locator("#gd-vote-error")).toBeHidden();
  expect(voteTries).toBe(loadedTries + 1);
  await page.clock.fastForward(30000);
  await flushNetwork();
  expect(voteTries).toBe(loadedTries + 1);
  await page.clock.fastForward(30000);
  await expect.poll(function () { return voteTries; }).toBe(loadedTries + 2);
  await expect(page.locator("#gd-vote-name")).toHaveValue("Alex");
  await expect(page.locator('.gd-vote-heart[aria-label="Remove heart from Azul"]')).toHaveAttribute("aria-pressed", "true");
});

test("closing the poll does one final refresh and then stops", async function ({ page }) {
  openVoteClock();
  seedVote(15, "Sam", ["azul"]);
  await installMock(page);
  await page.clock.install();
  await page.goto(VOTE_ON);
  await expect(page.locator("#gd-vote-save")).toBeVisible();
  await expect(page.locator("#gd-vote-counts")).toContainText("Sam");
  const before = server.seen.voteGets;
  backend.setNow(etMillis("2026-12-19", "14:00"));
  await page.clock.fastForward(30000);
  await expect(page.locator("#gd-vote-final")).toHaveText("Final");
  await expect(page.locator("#gd-vote-closed")).toHaveText("Voting closed at 2:00 PM ET");
  await expect(page.locator("#gd-vote-save")).toHaveCount(0);
  await expect(page.locator(".gd-vote-heart")).toHaveCount(0);
  await expect(page.locator("#gd-vote-counts")).toContainText("Azul");
  await expect(page.locator("#gd-vote-counts")).toContainText("Sam");
  expect(server.seen.voteGets - before).toBe(1);
  const after = server.seen.voteGets;
  await page.clock.fastForward(120000);
  await flushNetwork();
  expect(server.seen.voteGets).toBe(after);
});

test("the Eastern Time close does one final refresh", async function ({ page }) {
  const start = etMillis("2026-12-19", "13:59") + (40 * 1000);
  backend.setNow(start);
  seedVote(16, "Sam", ["azul"]);
  await installMock(page);
  await page.clock.install({ time: new Date(start) });
  await page.goto(VOTE_ON);
  await expect(page.locator("#gd-vote-save")).toBeVisible();
  const before = server.seen.voteGets;
  backend.setNow(etMillis("2026-12-19", "14:00"));
  await page.clock.fastForward(25000);
  await expect(page.locator("#gd-vote-final")).toHaveText("Final");
  await expect(page.locator("#gd-vote-closed")).toHaveText("Voting closed at 2:00 PM ET");
  await expect(page.locator("#gd-vote-save")).toHaveCount(0);
  await expect(page.locator("#gd-vote-counts")).toContainText("Sam");
  expect(server.seen.voteGets - before).toBeLessThanOrEqual(1);
  expect(server.seen.voteGets).toBeGreaterThan(before);
  const after = server.seen.voteGets;
  await page.clock.fastForward(90000);
  await flushNetwork();
  expect(server.seen.voteGets).toBe(after);
});

test("changing the date stops the previous vote poll", async function ({ page }) {
  backend.setNow(etMillis("2026-11-21", "10:00"));
  await installMock(page);
  const events = [];
  page.on("request", function (req) {
    const url = req.url();
    if (url.indexOf("view=votes") === -1) return;
    events.push(new URL(url).searchParams.get("event"));
  });
  await page.clock.install({ time: new Date(etMillis("2026-11-21", "10:00")) });
  await page.goto("/game-day.html?on=2026-11-20");
  await expect(page.locator("#gd-vote-name")).toBeVisible();
  expect(events.filter(function (id) { return id === "2026-11-21"; })).toEqual(["2026-11-21"]);
  await page.locator("#gd-date-select").evaluate(function (select) {
    select.value = "2026-12-19";
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await expect(page.locator("#gd-date")).toHaveText("Saturday, December 19, 2026");
  await expect(page.locator("#gd-vote-name")).toBeVisible();
  await page.clock.fastForward(35000);
  await flushNetwork();
  expect(events.filter(function (id) { return id === "2026-11-21"; })).toEqual(["2026-11-21"]);
  expect(events.filter(function (id) { return id === "2026-12-19"; }).length).toBeGreaterThanOrEqual(1);
});

test("the sticky save footer does not cover the last ballot row", async function ({ page }, testInfo) {
  await page.setViewportSize({ width: 390, height: 844 });
  openVoteClock();
  await installMock(page);
  await page.clock.install();
  await page.goto(VOTE_ON);
  await page.locator("#gd-vote-name").fill("Alex");
  await heartGame(page, "Azul");
  await page.locator("#gd-vote-save").click();
  await expect(page.locator("#gd-vote-clear")).toBeVisible();
  await expect(page.locator("#gd-vote-status")).toHaveText("Hearts saved.");
  await page.locator("#gd-vote-search").fill("");
  await expect(page.locator("#gd-ballot .gd-vote-row")).toHaveCount(40);
  await expect(page.locator("#gd-vote-asof")).toHaveText(/Updated /);
  await expect(page.locator("#gd-vote-counts")).toContainText("Alex");

  async function assertClear() {
    await page.evaluate(function () {
      var rows = document.querySelectorAll("#gd-ballot .gd-vote-row");
      var last = rows[rows.length - 1];
      if (last && last.scrollIntoView) last.scrollIntoView({ block: "end", inline: "nearest" });
    });
    const box = await page.evaluate(function () {
      var rows = Array.prototype.slice.call(document.querySelectorAll("#gd-ballot .gd-vote-row"));
      var footer = document.querySelector(".gd-vote-footer");
      var footerBox = footer.getBoundingClientRect();
      var visible = rows.filter(function (row) {
        var rect = row.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && rect.bottom > 1 && rect.top < window.innerHeight - 1;
      });
      var last = visible[visible.length - 1];
      var rect = last ? last.getBoundingClientRect() : { bottom: 0 };
      return {
        rowBottom: rect.bottom,
        footerTop: footerBox.top,
        sticky: getComputedStyle(footer).position,
        count: visible.length,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        look: document.documentElement.getAttribute("data-look")
      };
    });
    expect(box.look).toBe("hig");
    expect(box.sticky).toBe("sticky");
    expect(box.count).toBeGreaterThan(0);
    expect(box.rowBottom).toBeLessThanOrEqual(box.footerTop + 1);
    expect(box.overflow).toBeLessThanOrEqual(1);
  }

  await setTheme(page, "");
  await assertClear();
  if (testInfo.project.name === "phone") {
    await page.screenshot({ path: path.join(artifacts, "game-day-vote-live-open-light.png") });
  }
  await setTheme(page, "dark");
  await assertClear();
  if (testInfo.project.name === "phone") {
    await page.screenshot({ path: path.join(artifacts, "game-day-vote-live-open-dark.png") });
  }
});

test("voter names in the counts cannot inject markup", async function ({ page }) {
  openVoteClock();
  await installMock(page);
  await page.route("**/exec**", async function (route) {
    const url = new URL(route.request().url());
    if (url.searchParams.get("view") === "votes") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: execFulfillHeaders(),
        body: JSON.stringify({
          ok: true,
          eventId: "2026-12-19",
          open: true,
          closesAt: "2026-12-19T14:00",
          closesLabel: "2:00 PM ET",
          votes: [{ id: hexId(19), name: "Sam<img/src=x>", picks: ["azul"] }]
        })
      });
      return;
    }
    await route.continue();
  });
  await page.goto(VOTE_ON);
  await expect(page.locator("#gd-vote-counts")).toContainText("Sam<img/src=x>");
  await expect(page.locator("#gd-vote-counts img")).toHaveCount(0);
  await expect(page.locator("#gd-vote-counts script")).toHaveCount(0);
  const html = await page.locator("#gd-vote-counts").innerHTML();
  expect(html).toContain("Sam&lt;img/src=x&gt;");
  expect(html).not.toContain("<img");
});

const UNCONFIRMED = "We couldn't confirm your vote saved. Please try again in a minute.";

function voteBody(votes) {
  return {
    ok: true,
    eventId: "2026-12-19",
    open: true,
    closesAt: "2026-12-19T14:00",
    closesLabel: "2:00 PM ET",
    votes: votes
  };
}

test("a save response with no vote does not say hearts saved", async function ({ page }) {
  openVoteClock();
  await installMock(page);
  await page.clock.install();
  const seen = { posts: 0, confirmGets: 0 };
  await page.route("**/exec**", async function (route) {
    const req = route.request();
    if (req.method() === "POST") {
      seen.posts += 1;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: execFulfillHeaders(),
        body: JSON.stringify(voteBody([]))
      });
      return;
    }
    if (seen.posts > 0 && req.method() === "GET" && new URL(req.url()).searchParams.get("view") === "votes") {
      seen.confirmGets += 1;
    }
    await route.continue();
  });
  await page.goto(VOTE_ON);
  await page.locator("#gd-vote-name").fill("Alex");
  await heartGame(page, "Azul");
  await page.locator("#gd-vote-save").click();
  await expect(page.locator("#gd-vote-error")).toHaveText(UNCONFIRMED);
  await expect(page.locator("#gd-vote-status")).not.toHaveText("Hearts saved.");
  await expect(page.locator("#gd-vote-name")).toHaveValue("Alex");
  await expect(page.locator('.gd-vote-heart[aria-label="Remove heart from Azul"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#gd-vote-counts")).not.toContainText("Alex");
  const stored = await page.evaluate(function () { return localStorage.getItem("bgq-gameday-vote-2026-12-19"); });
  expect(stored).toBeNull();
  expect(seen.posts).toBe(1);
  expect(seen.confirmGets).toBe(1);
});

test("a save response that includes the vote says hearts saved", async function ({ page }) {
  openVoteClock();
  await installMock(page);
  await page.clock.install();
  const id = hexId(21);
  let posts = 0;
  let getsAfter = 0;
  await page.route("**/exec**", async function (route) {
    const req = route.request();
    if (req.method() === "POST") {
      posts += 1;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: execFulfillHeaders(),
        body: JSON.stringify(voteBody([{ id: id, name: "Alex", picks: ["azul"] }]))
      });
      return;
    }
    if (posts > 0 && req.method() === "GET") getsAfter += 1;
    await route.continue();
  });
  await page.goto(VOTE_ON);
  await page.locator("#gd-vote-name").fill("Alex");
  await heartGame(page, "Azul");
  await page.locator("#gd-vote-save").click();
  await expect(page.locator("#gd-vote-status")).toHaveText("Hearts saved.");
  await expect(page.locator("#gd-vote-error")).toHaveText("");
  const stored = await page.evaluate(function () { return localStorage.getItem("bgq-gameday-vote-2026-12-19"); });
  expect(stored).toBe(id);
  expect(posts).toBe(1);
  expect(getsAfter).toBe(0);
});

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

async function expectDarkwoodContrast(page) {
  const selectors = [
    ".gd-choice[aria-pressed='true']",
    "#gd-save",
    ".gd-vote-chip[aria-pressed='true']",
    ".gd-vote-heart[aria-pressed='true']",
    "#gd-vote-save"
  ];
  for (const selector of selectors) {
    const count = await page.locator(selector).count();
    expect(count, selector).toBeGreaterThan(0);
    const samples = await page.locator(selector).evaluateAll(function (els) {
      return els.map(function (el) {
        const style = getComputedStyle(el);
        const before = getComputedStyle(el, "::before");
        const image = style.backgroundImage || "";
        const beforeImage = before.backgroundImage || "";
        const beforeBg = before.backgroundColor || "";
        const beforePaints = beforeBg !== "rgba(0, 0, 0, 0)" && beforeBg !== "transparent";
        const gradient = image.indexOf("gradient") !== -1 || beforeImage.indexOf("gradient") !== -1;
        return {
          color: style.color,
          background: style.backgroundColor,
          pseudo: beforePaints || gradient
        };
      });
    });
    samples.forEach(function (sample) {
      if (sample.pseudo) {
        expect(sample.color, selector).toBe("rgb(21, 16, 13)");
        return;
      }
      expect(contrastRatio(sample.color, sample.background), selector + " " + sample.color + " on " + sample.background).toBeGreaterThanOrEqual(4.5);
    });
  }
}

test("game day cards show seats, initials, and the wood palette only on darkwood", async function ({ page }, testInfo) {
  test.skip(testInfo.project.name !== "desktop", "this test sets 320 and 390 itself");
  openVoteClock();
  await installMock(page);
  await page.goto(VOTE_ON);
  await expect(page.locator(".gd-event-card")).toBeVisible();
  await expect(page.locator(".gd-kicker")).toHaveText("Monthly Game Day");
  await expect(page.locator("#gd-date")).toHaveText("Saturday, December 19, 2026");
  await expect(page.locator("#gd-time")).toHaveText("3:00–9:00 PM");
  await expect(page.locator("#gd-location")).toHaveText("Location shared after you RSVP");

  const going = page.getByRole("button", { name: "Going", exact: true });
  await expect(going).toHaveAttribute("aria-pressed", "true");
  await expect(going.locator("svg")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Maybe", exact: true })).toBeVisible();
  const decline = page.getByRole("button", { name: "Can't make it", exact: true });
  await expect(decline.locator("svg")).toHaveCount(1);
  const goingBox = await going.boundingBox();
  expect(goingBox.height).toBeGreaterThanOrEqual(44);
  expect(goingBox.width).toBeGreaterThanOrEqual(44);

  await page.getByLabel("Family name").fill("The Garcias");
  await page.getByLabel("Adults").fill("2");
  await page.getByLabel("Kids").fill("1");
  await page.getByRole("button", { name: "Save RSVP" }).click();
  await expect(page.locator("#gd-totals")).toHaveText("1 family going · 2 adults · 1 kid · 3 people");
  await expect(page.locator(".gd-going-count")).toHaveText("3 going");
  await expect(page.locator("#gd-list .gd-family")).toContainText("The Garcias");
  await expect(page.locator(".gd-going .gd-avatar")).toHaveText("G");

  await page.locator("#gd-vote-name").fill("Alex");
  await heartGame(page, "Azul");
  const azul = page.locator(".gd-vote-row").filter({ has: page.locator('[aria-label="Remove heart from Azul"]') });
  await expect(azul.locator(".gd-vote-cover")).toBeVisible();
  await expect(azul).toContainText("2\u20134 players");
  await expect(azul).toContainText("30\u201345 min");
  await expect(azul.locator(".gd-vote-heart")).toHaveText("\u2665");
  await expect(azul.locator(".gd-vote-row-count")).toHaveText("0 hearts");
  await expect(azul).not.toContainText(/Cody|Zeek|Tim|John|Ryan|Andrew/);

  const nominate = page.locator("#gd-nominate");
  await nominate.getByLabel("Your first name").fill("Riley");
  await nominate.locator("#gd-game").fill("Catan");
  await nominate.getByLabel("Start time").selectOption("16:00");
  await nominate.getByLabel("Seats").fill("4");
  await nominate.getByRole("button", { name: "Can teach", exact: true }).click();
  await nominate.getByRole("button", { name: "Nominate table" }).click();
  const table = page.locator(".gd-table").filter({ hasText: "Catan" });
  await expect(table.locator("h3")).toHaveText("Table 1 Catan");
  await expect(table).toContainText("1 / 4 seats");
  await expect(table).toContainText("Riley");
  await expect(table).toContainText("Can teach");
  await expect(table.locator(".gd-seat .gd-avatar")).toHaveText("RI");
  await expect(table.locator(".gd-seat-dot")).toHaveCount(4);
  await expect(table.locator(".gd-seat-dot-taken")).toHaveCount(1);
  await expect(table.locator(".gd-seat-dot-open")).toHaveCount(3);
  await expect(table.locator(".gd-table-svg")).toHaveAttribute("data-taken", "1");
  await expect(table.locator(".gd-table-svg")).toHaveAttribute("data-seats", "4");
  await expect(table).not.toContainText(/Cody|Zeek|Tim|John|Ryan|Andrew/);
  await expect(page.locator("#food-drinks")).toContainText("about 2 per person");
  await expect(page.locator("#food-drinks")).toHaveClass(/gd-food-card/);

  async function overflow() {
    return page.evaluate(function () {
      return document.documentElement.scrollWidth - document.documentElement.clientWidth;
    });
  }
  async function surface(selector) {
    return page.locator(selector).first().evaluate(function (el) {
      const style = getComputedStyle(el);
      return {
        bg: style.backgroundColor,
        wood: style.getPropertyValue("--gd-wood-card").trim(),
        brand: style.getPropertyValue("--gd-wood-brand").trim()
      };
    });
  }
  async function expectWood(on) {
    const card = await surface(".gd-event-card");
    const body = await page.evaluate(function () {
      const style = getComputedStyle(document.body);
      return { bg: style.backgroundColor, wood: style.getPropertyValue("--gd-wood-card").trim() };
    });
    const headerWood = await page.locator("header").evaluate(function (el) {
      return getComputedStyle(el).getPropertyValue("--gd-wood-brand").trim();
    });
    if (on) {
      expect(card.wood).toBe("#241812");
      expect(card.brand).toBe("#d1a15b");
      expect(card.bg).toBe("rgb(36, 24, 18)");
      expect(body.wood).toBe("");
      expect(body.bg).toBe("rgb(0, 0, 0)");
      expect(headerWood).toBe("");
      expect((await surface(".gd-vote-row")).wood).toBe("#241812");
      expect((await surface(".gd-table")).bg).toBe("rgb(36, 24, 18)");
      expect((await surface("#food-drinks")).wood).toBe("#241812");
    } else {
      expect(card.wood).toBe("");
      expect(card.bg).not.toBe("rgb(36, 24, 18)");
    }
  }

  for (const width of [320, 360, 390, 768, 1280]) {
    await page.setViewportSize({ width: width, height: 800 });
    expect(await overflow(), "overflow at " + width).toBeLessThanOrEqual(1);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await setTheme(page, "classic");
  await expectWood(false);
  await page.screenshot({ path: path.join(artifacts, "game-day-cards-390-light.png"), fullPage: true });
  await setTheme(page, "dark");
  await expectWood(false);
  expect((await surface(".gd-event-card")).bg).toBe("rgb(28, 28, 30)");
  await page.screenshot({ path: path.join(artifacts, "game-day-cards-390-dark.png"), fullPage: true });
  await setTheme(page, "darkwood");
  await expectWood(true);
  await expectDarkwoodContrast(page);
  await page.screenshot({ path: path.join(artifacts, "game-day-cards-390-darkwood.png"), fullPage: true });
  await setTheme(page, "neongrid");
  await expectWood(false);
  expect((await surface(".gd-event-card")).bg).toBe("rgb(28, 28, 30)");
  await page.screenshot({ path: path.join(artifacts, "game-day-cards-390-neongrid.png"), fullPage: true });
  await page.emulateMedia({ forcedColors: "active" });
  await page.screenshot({ path: path.join(artifacts, "game-day-cards-390-contrast.png"), fullPage: true });
  await page.emulateMedia({ forcedColors: "none" });

  await setTheme(page, "classic");
  await page.setViewportSize({ width: 320, height: 700 });
  expect(await overflow()).toBeLessThanOrEqual(1);
  await page.screenshot({ path: path.join(artifacts, "game-day-cards-320-light.png"), fullPage: true });
  await setTheme(page, "dark");
  await page.screenshot({ path: path.join(artifacts, "game-day-cards-320-dark.png"), fullPage: true });
  await setTheme(page, "darkwood");
  await expectWood(true);
  await page.screenshot({ path: path.join(artifacts, "game-day-cards-320-darkwood.png"), fullPage: true });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#/");
  await waitForList(page);
  await setTheme(page, "darkwood");
  expect((await surface(".game-day-entry")).wood).toBe("#241812");
  expect((await surface(".game-day-entry")).bg).toBe("rgb(36, 24, 18)");
  const catalogWood = await page.locator("a.card").first().evaluate(function (el) {
    return getComputedStyle(el).getPropertyValue("--gd-wood-card").trim();
  });
  expect(catalogWood).toBe("");
  const entry = await page.locator(".game-day-entry").boundingBox();
  expect(entry.x).toBeGreaterThanOrEqual(0);
  expect(entry.x + entry.width).toBeLessThanOrEqual(391);
});
