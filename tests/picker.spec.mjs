import fs from "fs";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { expect, test } from "@playwright/test";
import { createBackend } from "./gameday-harness.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const ARTIFACTS = "/opt/cursor/artifacts";
const PICK_MECHANICS = [
  "Action points",
  "Area control",
  "Bidding & betting",
  "Deck building",
  "Deduction & guessing",
  "Dexterity",
  "Drafting",
  "Engine building",
  "Hand management",
  "Piece movement",
  "Push your luck",
  "Racing",
  "Roll and write",
  "Set collection",
  "Tile & pattern building",
  "Trick-taking",
  "Worker placement"
];
const PICK_RATING_DASH = new Set([
  "air-land-and-sea-critters-at-war",
  "candy-land-bluey",
  "critters-at-war-flies-lies-and-supplies",
  "explorers-of-navoria",
  "finspan",
  "catan-on-the-road",
  "fractured-sky",
  "parks-europe",
  "radlands"
]);

function sentenceParts(text) {
  return String(text || "").trim().split(/(?<=[.!?])\s+(?=[A-Z“"])/).filter(Boolean);
}

let backend;
let server;
let execUrl;

function listen() {
  const seen = { voteGets: 0, votePosts: 0, live: [], lastVote: null, voteEventIds: [] };
  const srv = http.createServer(function (req, res) {
    const url = new URL(req.url, "http://127.0.0.1");
    const cors = {
      "access-control-allow-origin": "*",
      "cache-control": "no-store",
      "content-type": "application/json; charset=utf-8"
    };
    if (req.method === "GET" && url.pathname === "/exec") {
      const eventId = url.searchParams.get("event") || "";
      const votes = url.searchParams.get("view") === "votes";
      if (votes) {
        seen.voteGets += 1;
        seen.voteEventIds.push(eventId);
      }
      res.writeHead(200, cors);
      res.end(JSON.stringify(votes ? backend.getVotes(eventId) : backend.get(eventId)));
      return;
    }
    if (req.method === "POST" && url.pathname === "/exec") {
      let raw = "";
      req.on("data", function (chunk) { raw += chunk; });
      req.on("end", function () {
        let body = null;
        try { body = JSON.parse(raw); } catch (err) { body = null; }
        if (body && (body.op === "vote" || body.op === "unvote")) {
          seen.votePosts += 1;
          seen.lastVote = body;
        }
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

async function freezePickerClock(page, date, hm) {
  await page.clock.install({ time: new Date(etMillis(date, hm)) });
}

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

function seedVacation(n, name, picks) {
  const saved = backend.post({
    op: "vote",
    eventId: "2027-01-18",
    id: hexId(n),
    editKey: hexId(800 + n),
    name: name,
    picks: picks
  });
  expect(saved.ok, JSON.stringify(saved)).toBe(true);
  return saved;
}

async function hidePickTab(page) {
  await page.evaluate(function () {
    Object.defineProperty(document, "hidden", { configurable: true, get: function () { return true; } });
    Object.defineProperty(document, "visibilityState", { configurable: true, get: function () { return "hidden"; } });
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

async function showPickTab(page) {
  await page.evaluate(function () {
    Object.defineProperty(document, "hidden", { configurable: true, get: function () { return false; } });
    Object.defineProperty(document, "visibilityState", { configurable: true, get: function () { return "visible"; } });
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

async function installPickerMock(page) {
  const context = page.context();
  await context.route(/script\.google(usercontent)?\.com/i, function (route) {
    server.seen.live.push(route.request().method() + " " + route.request().url());
    return route.abort();
  });
  await context.route("**/data/game-days.json", async function (route) {
    const data = JSON.parse(fs.readFileSync(path.join(root, "data/game-days.json"), "utf8"));
    data.endpoint = execUrl;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "cache-control": "no-store" },
      body: JSON.stringify(data)
    });
  });
}

async function blockLive(page) {
  await installPickerMock(page);
}

test.beforeAll(async function () {
  backend = createBackend();
  server = await listen();
  execUrl = "http://127.0.0.1:" + server.address().port + "/exec";
  fs.mkdirSync(ARTIFACTS, { recursive: true });
});

test.afterAll(async function () {
  if (server) await new Promise(function (resolve) { server.close(resolve); });
});

test.beforeEach(async function ({ page }) {
  backend.reset();
  backend.setNow(etMillis("2026-12-04", "12:00"));
  server.seen.voteGets = 0;
  server.seen.votePosts = 0;
  server.seen.live = [];
  server.seen.lastVote = null;
  server.seen.voteEventIds = [];
  await installPickerMock(page);
});

test.afterEach(function () {
  expect(server.seen.live).toEqual([]);
});

async function clickHeart(page, name) {
  const button = page.getByRole("button", { name: name, exact: true });
  await button.evaluate(function (el) { el.scrollIntoView({ block: "center" }); });
  await button.click();
}

test("opening the picker defaults to Cody", async function ({ page }) {
  await page.goto("/#/pick");
  await expect(page.locator("h2.title")).toHaveText("Find a game to play");
  await expect(page.locator("#pick-lead")).toHaveText(
    "Heart the games you'd like to try. Save them with your first name so everyone can see the results."
  );
  await expect(page).toHaveURL(/#\/pick\?who=cody$/);
  await expect(page.getByRole("button", { name: "Cody\u2019s games" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "4 players", exact: true })).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("#pick-count")).toHaveText("No games on your list yet");
  const name = page.getByRole("textbox", { name: "Your name" });
  await expect(name).toHaveValue("");
  await expect(name).toHaveAttribute("placeholder", "Sam");
  await expect(name).toHaveAttribute("maxlength", "24");
  await expect(name).toHaveAttribute("autocomplete", "name");
  await expect(name).toHaveAttribute("enterkeyhint", "done");
  await expect(page.locator('[aria-labelledby="pick-who-label"]')).not.toContainText("Your name");
});

test("a search-string owner link becomes the hash picker", async function ({ page }) {
  await page.goto("/?pick&owner=cody");
  await expect(page).toHaveURL(/#\/pick\?who=cody$/);
  await expect(page).not.toHaveURL(/owner=/);
  await expect(page.locator("h2.title")).toHaveText("Find a game to play");
});

test("whose games is a union and changes the list", async function ({ page }) {
  await page.goto("/#/pick?who=cody");
  const codyCount = await page.locator(".pick-card").count();
  expect(codyCount).toBeGreaterThan(100);
  await expect(page.locator('[data-pick-slug="gloomhaven"]')).toHaveCount(0);
  await page.getByRole("button", { name: "Zeek\u2019s games" }).click();
  await expect(page).toHaveURL(/who=cody(?:%2C|,)zeek/);
  await expect(page.locator('[data-pick-slug="gloomhaven"]')).toHaveCount(1);
  const both = await page.locator(".pick-card").count();
  expect(both).toBeGreaterThan(codyCount);
});

test("player, time, difficulty, and kind chips filter and survive reload", async function ({ page }) {
  await page.goto("/#/pick?who=cody");
  const all = await page.locator(".pick-card").count();
  await page.getByRole("button", { name: "4 players", exact: true }).click();
  await expect(page).toHaveURL(/players=4/);
  const atFour = await page.locator(".pick-card").count();
  expect(atFour).toBeGreaterThan(0);
  expect(atFour).toBeLessThan(all);
  await page.reload();
  await expect(page.getByRole("button", { name: "4 players", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".pick-card")).toHaveCount(atFour);

  await page.getByRole("button", { name: "4 players", exact: true }).click();
  await expect(page).not.toHaveURL(/players=/);
  await page.getByRole("button", { name: "About an hour, 30 to 60 minutes", exact: true }).click();
  await expect(page).toHaveURL(/time=30-60/);
  const hour = await page.locator(".pick-card").count();
  expect(hour).toBeGreaterThan(0);
  expect(hour).toBeLessThan(all);
  await page.reload();
  await expect(page.getByRole("button", { name: "About an hour, 30 to 60 minutes", exact: true })).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "Any play time", exact: true }).click();
  await page.getByRole("button", { name: "Easy", exact: true }).click();
  await expect(page).toHaveURL(/difficulty=easy/);
  await expect(page.locator('[data-pick-slug="azul"]')).toBeVisible();
  await expect(page.locator("#pick-hidden")).toContainText(/games? hidden/);
  const easy = await page.locator(".pick-card").count();
  await page.getByRole("button", { name: "Heavy", exact: true }).click();
  await expect(page).toHaveURL(/difficulty=heavy/);
  await expect(page.locator('[data-pick-slug="azul"]')).toHaveCount(0);
  expect(await page.locator(".pick-card").count()).not.toBe(easy);
  await page.getByRole("button", { name: "Medium", exact: true }).click();
  await expect(page).toHaveURL(/difficulty=medium/);
  await page.reload();
  await expect(page.getByRole("button", { name: "Medium", exact: true })).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "Any difficulty", exact: true }).click();
  await page.getByRole("button", { name: "Card game", exact: true }).click();
  await expect(page).toHaveURL(/kind=card/);
  await expect(page.locator('[data-pick-slug="jaipur"]')).toBeVisible();
  await expect(page.locator('[data-pick-slug="azul"]')).toHaveCount(0);
  const cards = await page.locator(".pick-card").count();
  await page.reload();
  await expect(page.getByRole("button", { name: "Card game", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".pick-card")).toHaveCount(cards);
  await expect(page.locator("#pick-hidden")).toHaveText("");
});

test("a sourced card shows the cover, blurb, and seven categories", async function ({ page }) {
  await page.goto("/#/pick?who=cody");
  const card = page.locator('[data-pick-slug="azul"]');
  await card.scrollIntoViewIfNeeded();
  await expect(card.locator(".pick-name")).toHaveText("Azul");
  await expect(card.locator(".pick-blurb")).toHaveText("You are decorating a Portuguese palace with colorful ceramic tiles, taking tiles from shared piles and fitting them into patterns on your board. It feels like a pretty puzzle where grabbing the tiles you want also leaves your opponents the leftovers.");
  await expect(card.locator(".pick-tags")).toHaveText("Puzzle / tile \u00b7 Competitive \u00b7 Tile & pattern building \u00b7 30\u201345 min");
  await expect(card.locator(".pick-ratings")).toHaveText("Difficulty 1.8 / 5 \u00b7 Rating 7.6 / 10 \u00b7 Players 2\u20134 \u00b7 Best 2");
  const azulMeta = (await card.locator(".pick-meta").allTextContents()).join(" ");
  expect(azulMeta).not.toMatch(/\b(Easy|Medium|Heavy)\b/);
  expect(azulMeta).not.toContain("BGG");
  expect(azulMeta).not.toContain("Recommended");
  await expect(card.locator("img")).toHaveAttribute("src", /azul/);
  await expect(card.locator("a.pick-card-link")).toHaveAttribute("href", /\/game\/azul\//);
  const jaipur = page.locator('[data-pick-slug="jaipur"]');
  await expect(jaipur.locator(".pick-tags")).toHaveText("Card game \u00b7 Two-player duel \u00b7 Set collection \u00b7 30 min");
  await expect(jaipur.locator(".pick-ratings")).toHaveText("Difficulty 1.5 / 5 \u00b7 Rating 7.4 / 10 \u00b7 Players 2 \u00b7 Best 2");
  const pandemic = page.locator('[data-pick-slug="pandemic"]');
  await expect(pandemic.locator(".pick-tags")).toHaveText("Strategy \u00b7 Cooperative \u00b7 Set collection \u00b7 45 min");
  await expect(pandemic.locator(".pick-ratings")).toHaveText("Difficulty 2.4 / 5 \u00b7 Rating 7.4 / 10 \u00b7 Players 2\u20134 \u00b7 Best 4");
  const sky = page.locator('[data-pick-slug="sky-team"]');
  await expect(sky.locator(".pick-tags")).toHaveText("Puzzle / tile \u00b7 Cooperative duo \u00b7 Worker placement \u00b7 20 min");
  await expect(sky.locator(".pick-ratings")).toHaveText("Difficulty 2.0 / 5 \u00b7 Rating 7.9 / 10 \u00b7 Players 2 \u00b7 Best 2");
});

test("hearts, the shortlist, and the copied link", async function ({ page }) {
  await page.goto("/#/pick?who=cody");
  await clickHeart(page, "Save Azul to your list");
  await clickHeart(page, "Save Jaipur to your list");
  await expect(page.getByRole("button", { name: "Remove Azul from your list" })).toHaveAttribute("aria-pressed", "true");
  const stored = await page.evaluate(function () { return localStorage.getItem("bgq_picker_picks"); });
  expect(JSON.parse(stored)).toEqual(["azul", "jaipur"]);
  await expect(page).toHaveURL(/picks=azul(?:%2C|,)jaipur/);

  await page.getByRole("button", { name: "4 players", exact: true }).click();
  await page.getByRole("button", { name: "Your list", exact: true }).click();
  await expect(page.locator(".pick-name")).toHaveText(["Azul", "Jaipur"]);
  await expect(page.locator("#pick-count")).toHaveText("2 games you'd like");

  await page.locator("#pick-voter-name").fill("Sam");
  await expect(page).not.toHaveURL(/voter=/);
  await page.getByRole("button", { name: "Copy link" }).click();
  const shared = await page.locator("#pick-share-url").innerText();
  expect(shared).toContain("#/pick?");
  expect(shared).toContain("who=cody");
  expect(shared).not.toContain("voter=");
  expect(shared).not.toContain("azul");
  expect(shared).not.toContain("jaipur");
  expect(shared).not.toContain("players=");
  expect(shared).not.toContain("pool=");
  expect(shared).not.toContain("event=");
  await expect(page.locator("#pick-share-status")).toHaveText(/Link copied\.|Select the link below and copy it\./);
  await expect(page.locator("#pick-footer")).not.toContainText("Cody");
  await expect(page).not.toHaveURL(/voter=/);

  const fresh = await page.context().browser().newContext();
  const page2 = await fresh.newPage();
  await blockLive(page2);
  await page2.addInitScript(function () {
    localStorage.setItem("bgq_picker_picks", JSON.stringify(["catan"]));
  });
  await page2.goto("/#/pick?who=cody&picks=azul,jaipur");
  await expect(page2.locator("h2.title")).toHaveText("Find a game to play");
  await expect(page2.locator("#pick-vote-banner")).toHaveCount(0);
  await expect(page2.locator(".pick-name")).toHaveText(["Azul", "Jaipur"]);
  const kept = await page2.evaluate(function () { return localStorage.getItem("bgq_picker_picks"); });
  expect(kept).toContain("catan");
  expect(kept).not.toContain("azul");
  await fresh.close();
});

test("the home bar opens the picker", async function ({ page }) {
  await page.goto("/#/");
  const link = page.locator("a.pick-entry");
  await expect(link).toHaveText("Game Picker");
  await expect(link).toBeVisible();
  const size = await link.evaluate(function (el) { return parseFloat(getComputedStyle(el).fontSize); });
  const width = page.viewportSize().width;
  if (width <= 400) expect(size).toBe(14);
  else if (width >= 1280) expect(size).toBe(16);
  else expect(size).toBeGreaterThanOrEqual(14);
  await link.click();
  await expect(page).toHaveURL(/#\/pick\?who=cody/);
  await expect(page.locator("h2.title")).toHaveText("Find a game to play");
  await expect(page.locator("a.pick-entry")).toHaveAttribute("aria-current", "page");
  await expect(page.locator(".all-games-bar")).toBeVisible();

  await page.goto("/#/pick/results");
  await expect(page.locator("#pick-results")).toBeVisible();
  await expect(page.locator("a.pick-entry")).toHaveAttribute("aria-current", "page");
  await expect(page.locator(".all-games-bar")).toBeVisible();
});

test("a game page follows a picker link in the app", async function ({ page }) {
  await page.goto("/game/azul/");
  await expect(page.locator("h2.title")).toHaveText("Azul");
  await page.locator("a.pick-entry").evaluate(function (el) { el.click(); });
  await expect(page).toHaveURL(/\/#\/pick/);
  await expect(page).not.toHaveURL(/\/game\/azul/);
  await expect(page.locator("h2.title")).toHaveText("Find a game to play");
});

test("the phone page has no horizontal overflow and a visible footer", async function ({ page }, testInfo) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#/pick?who=cody");
  const overflow = await page.evaluate(function () {
    return document.documentElement.scrollWidth - document.documentElement.clientWidth;
  });
  expect(overflow).toBeLessThanOrEqual(1);
  const wrapped = await page.locator(".pick-chips").evaluateAll(function (rows) {
    return rows.every(function (el) { return el.scrollWidth <= el.clientWidth + 1; });
  });
  expect(wrapped).toBe(true);
  const chip = await page.getByRole("button", { name: "4 players", exact: true }).boundingBox();
  expect(chip.height).toBeGreaterThanOrEqual(44);
  expect(chip.width).toBeGreaterThanOrEqual(44);
  const heart = page.locator(".pick-heart").first();
  await heart.evaluate(function (el) { el.scrollIntoView({ block: "center" }); });
  const heartBox = await heart.boundingBox();
  expect(heartBox.height).toBeGreaterThanOrEqual(44);
  expect(heartBox.width).toBeGreaterThanOrEqual(44);
  const footer = await page.locator("#pick-footer").boundingBox();
  expect(footer.y).toBeGreaterThan(500);
  expect(footer.y + footer.height).toBeLessThanOrEqual(844 + 1);
  await expect(page.locator("#pick-footer")).toBeVisible();
  await expect(page.locator("#pick-save")).toBeHidden();
  await expect(page.getByRole("button", { name: "Send my picks", exact: true })).toHaveCount(0);
  const lines = await page.locator(".pick-card").evaluateAll(function (cards) {
    return cards.map(function (card) {
      return Array.prototype.map.call(card.querySelectorAll(".pick-meta"), function (el) {
        return (el.textContent || "").trim();
      });
    });
  });
  expect(lines.length).toBeGreaterThan(100);
  for (const pair of lines) {
    expect(pair).toHaveLength(2);
    expect(pair[0].split(" \u00b7 ")).toHaveLength(4);
    expect(pair[1]).toMatch(/^Difficulty (?:\d+\.\d|\u2014) \/ 5 \u00b7 Rating (?:\d+\.\d|\u2014) \/ 10 \u00b7 Players /);
    expect(pair[1]).not.toContain("BGG");
    expect(pair[1]).not.toContain("Recommended");
    expect(pair.join(" ")).not.toMatch(/\b(Easy|Medium|Heavy)\b/);
  }
  await expect(page.locator('[data-pick-slug="azul"]')).toHaveCount(1);
  await expect(page.locator('[data-pick-slug="lairs"]')).toHaveCount(1);
  await expect(page.locator('[data-pick-slug="brass-pittsburgh"]')).toHaveCount(0);
  await expect(page.locator('[data-pick-slug="moonrakers"]')).toHaveCount(0);

  if (testInfo.project.name === "phone") {
    await page.evaluate(function () { window.scrollTo(0, 0); });
    await page.screenshot({ path: ARTIFACTS + "/picker-filters-phone.png" });
    const card = page.locator('[data-pick-slug="azul"]');
    await card.evaluate(function (el) { el.scrollIntoView({ block: "center" }); });
    await card.screenshot({ path: ARTIFACTS + "/picker-card-phone.png" });
  }

  await clickHeart(page, "Save Azul to your list");
  const save = page.getByRole("button", { name: /Save my hearts \(1 of 100\)/ });
  await expect(save).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy link", exact: true })).toBeVisible();
  await expect(page.locator("#pick-footer")).not.toContainText("Cody");
  const sent = await save.boundingBox();
  const listed = await page.getByRole("button", { name: "Your list", exact: true }).boundingBox();
  const copied = await page.getByRole("button", { name: "Copy link", exact: true }).boundingBox();
  for (const box of [sent, listed, copied]) {
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
  }
  const withSend = await page.locator("#pick-footer").boundingBox();
  expect(withSend.y).toBeGreaterThan(400);
  expect(withSend.y + withSend.height).toBeLessThanOrEqual(844 + 1);
  const overflowAfter = await page.evaluate(function () {
    return document.documentElement.scrollWidth - document.documentElement.clientWidth;
  });
  expect(overflowAfter).toBeLessThanOrEqual(1);

  if (testInfo.project.name === "phone") {
    await page.locator("#pick-footer").screenshot({ path: ARTIFACTS + "/picker-footer-send-phone.png" });
    await page.getByRole("button", { name: "Your list", exact: true }).click();
    await page.evaluate(function () { window.scrollTo(0, 0); });
    await page.screenshot({ path: ARTIFACTS + "/picker-shortlist-phone.png" });
    await page.locator('[data-pick-slug="azul"] a.pick-card-link').click();
    await expect(page.locator("a.back-link").first()).toHaveText("\u2190 Find a game");
    const gameOverflow = await page.evaluate(function () {
      return document.documentElement.scrollWidth - document.documentElement.clientWidth;
    });
    expect(gameOverflow).toBeLessThanOrEqual(1);
    await page.screenshot({ path: ARTIFACTS + "/picker-back-link-phone.png" });
  }
});

test("the longest blurb is fully visible at 390px", async function ({ page }) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#/pick?who=cody");
  await expect(page.locator(".pick-blurb").first()).toBeVisible();
  const measured = await page.evaluate(function () {
    function measure(el) {
      var style = getComputedStyle(el);
      return {
        text: (el.textContent || "").trim(),
        scroll: el.scrollHeight,
        client: el.clientHeight,
        lineClamp: style.getPropertyValue("-webkit-line-clamp"),
        textOverflow: style.textOverflow,
        overflowY: style.overflowY,
        maxHeight: style.maxHeight
      };
    }
    var blurbs = Array.prototype.slice.call(document.querySelectorAll(".pick-blurb"));
    blurbs.sort(function (a, b) {
      return (b.textContent || "").length - (a.textContent || "").length;
    });
    var blurb = blurbs[0];
    var card = blurb.closest(".pick-card");
    return {
      blurb: measure(blurb),
      name: Object.assign(measure(card.querySelector(".pick-name")), {
        title: card.querySelector(".pick-name").getAttribute("title")
      }),
      metas: Array.prototype.map.call(card.querySelectorAll(".pick-meta"), measure)
    };
  });
  expect(measured.blurb.text.length).toBeGreaterThan(80);
  expect(measured.blurb.scroll).toBeLessThanOrEqual(measured.blurb.client);
  expect(measured.blurb.lineClamp === "none" || measured.blurb.lineClamp === "").toBe(true);
  expect(measured.blurb.textOverflow).not.toBe("ellipsis");
  expect(measured.blurb.overflowY).not.toBe("hidden");
  expect(measured.blurb.maxHeight).toBe("none");
  expect(measured.metas.length).toBe(2);
  for (const part of measured.metas) {
    /* Field-link hit slop paints outside the line. The words themselves stay unclipped. */
    expect(part.overflowY).toBe("visible");
    expect(part.client).toBeGreaterThan(0);
    expect(part.lineClamp === "none" || part.lineClamp === "").toBe(true);
    expect(part.textOverflow).not.toBe("ellipsis");
    expect(part.maxHeight).toBe("none");
  }
  expect(measured.name.lineClamp).toBe("2");
  expect(measured.name.title).toBe(measured.name.text);
  expect(measured.name.client).toBeLessThanOrEqual(42);
  const heart = await page.locator(".pick-heart").first().boundingBox();
  expect(heart.height).toBeGreaterThanOrEqual(44);
  expect(heart.width).toBeGreaterThanOrEqual(44);
});

test("a locked visit has no pack or bags controls in the picker", async function ({ page }) {
  await page.goto("/#/pick?who=cody");
  await expect(page.locator("#pick-page .bag-swipe, #pick-page .bag-pack, #pick-page [data-pack-slug], #pick-page #bag-pack")).toHaveCount(0);
  const text = await page.locator("#pick-page").evaluate(function (el) {
    var copy = el.cloneNode(true);
    copy.querySelectorAll(".card-exps").forEach(function (node) { node.remove(); });
    return copy.innerText;
  });
  expect(text).not.toMatch(/\bPack\b/);
  expect(text).not.toMatch(/\bBags\b/);
  await expect(page.locator(".all-games-bar a.bags-entry")).toHaveCount(0);
});

test("preordered and unowned games stay off Cody's list", async function ({ page }) {
  await page.goto("/#/pick?who=cody");
  for (const slug of [
    "brass-pittsburgh",
    "growing-grounds",
    "wyrmspan",
    "john-company-second-edition",
    "moonrakers",
    "marvel-villainous",
    "spot-it",
    "sea-salt-and-paper",
    "air-land-and-sea"
  ]) {
    await expect(page.locator('[data-pick-slug="' + slug + '"]')).toHaveCount(0);
  }
  await expect(page.locator('[data-pick-slug="jibber-jabble"]')).toHaveCount(1);
  for (const slug of ["just-one", "so-clover", "blank-slate", "magical-athlete-second-wind", "mythic-mischief"]) {
    await expect(page.locator('[data-pick-slug="' + slug + '"]')).toHaveCount(1);
  }
  await expect(page.locator('[data-pick-slug="mythic-mischief-appendix-a"]')).toHaveCount(0);
  await expect(page.locator('[data-pick-slug="magical-athlete"]')).toHaveCount(1);
  await expect(page.locator('[data-pick-slug="tag-team"]')).toHaveCount(1);
  await expect(page.locator('[data-pick-slug="tend"]')).toHaveCount(1);
  await expect(page.locator('[data-pick-slug="moonrakers-titan-edition"]')).toHaveCount(1);
  await expect(page.locator('[data-pick-slug="lairs"]')).toHaveCount(1);
  for (const slug of [
    "altera",
    "annulet",
    "honors-end",
    "corps-of-discovery-ultimate-edition",
    "everdell-journeys",
    "gather-an-everdell-card-game",
    "an-infamous-traffic-second-edition",
    "tag-team-snk-arcade-legends",
    "unmatched-adventures-teenage-mutant-ninja-turtles"
  ]) {
    await expect(page.locator('[data-pick-slug="' + slug + '"]')).toHaveCount(0);
  }
  await expect(page.locator(".pick-card")).toHaveCount(173);
  const tags = await page.locator(".pick-tags").allTextContents();
  expect(tags).toHaveLength(173);
  for (const line of tags) {
    const parts = line.split(" \u00b7 ");
    expect(parts).toHaveLength(4);
    expect(parts[0]).not.toContain("\u2014");
    expect(parts[1]).not.toContain("\u2014");
    expect(parts[2]).not.toContain("\u2014");
  }
  await expect(page.locator('[data-pick-slug="burgle-bros-3-future-flip"] .pick-tags')).toHaveText(/^Strategy \u00b7 Cooperative \u00b7 /);
  await expect(page.locator('[data-pick-slug="candy-land-bluey"] .pick-tags')).toHaveText(/^Kids \u00b7 Competitive \u00b7 /);
  await expect(page.locator('[data-pick-slug="square-one"] .pick-tags')).toHaveText(/^Puzzle \/ tile \u00b7 Competitive \u00b7 /);
  await expect(page.locator('[data-pick-slug="parks-europe"] .pick-tags')).toHaveText(/^Strategy \u00b7 Competitive \u00b7 /);
  for (const slug of ["burgle-bros-3-future-flip", "candy-land-bluey", "square-one", "parks-europe"]) {
    const blurb = page.locator('[data-pick-slug="' + slug + '"] .pick-blurb');
    await expect(blurb).toHaveCount(1);
    expect(sentenceParts(await blurb.innerText())).toHaveLength(2);
  }
  await page.getByRole("button", { name: "Kids", exact: true }).click();
  await expect(page).toHaveURL(/kind=kids/);
  await expect(page.locator(".pick-card")).toHaveCount(1);
  await expect(page.locator('[data-pick-slug="candy-land-bluey"]')).toHaveCount(1);
  await page.goto("/#/pick?who=tim");
  await expect(page.locator('[data-pick-slug="spot-it"]')).toHaveCount(1);
  await expect(page.locator('[data-pick-slug="moonrakers"]')).toHaveCount(0);
  const spot = page.locator('[data-pick-slug="spot-it"]');
  await expect(spot.locator(".pick-blurb")).toHaveText("Be the fastest to spot the one matching symbol shared by two cards and call that symbol out.");
  await expect(spot.locator(".pick-tags")).toContainText("\u00b7 \u2014 \u00b7");
  const spotRatings = await spot.locator(".pick-ratings").innerText();
  expect(spotRatings).toMatch(/Players 2\u20138$/);
  expect(spotRatings).not.toContain("Best");
  expect(spotRatings).not.toContain("Recommended");
  expect(spotRatings).not.toContain("BGG");
  expect(spotRatings).toContain("Rating ");
});

test("opening a picker card comes back to that list", async function ({ page }) {
  await page.goto("/#/pick?who=cody&time=30-60");
  await expect(page.locator(".pick-card").nth(8)).toBeVisible();
  const target = await page.evaluate(function () {
    var cards = Array.prototype.slice.call(document.querySelectorAll(".pick-card"));
    var card = cards[Math.min(8, cards.length - 1)];
    card.scrollIntoView({ block: "center" });
    return { slug: card.getAttribute("data-pick-slug"), y: window.scrollY };
  });
  expect(target.y).toBeGreaterThan(80);
  const name = await page.locator('[data-pick-slug="' + target.slug + '"] .pick-name').innerText();
  await clickHeart(page, "Save " + name + " to your list");
  const y = await page.evaluate(function (slug) {
    var card = document.querySelector('[data-pick-slug="' + slug + '"]');
    card.scrollIntoView({ block: "center" });
    return window.scrollY;
  }, target.slug);
  expect(y).toBeGreaterThan(80);
  await page.locator('[data-pick-slug="' + target.slug + '"] a.pick-card-link').click();
  await expect(page.locator("h2.title")).toHaveText(name);
  const back = page.locator("a.back-link").first();
  await expect(back).toHaveText("\u2190 Find a game");
  const href = await back.getAttribute("href");
  expect(href).toContain("#/pick?");
  expect(href).toContain("who=cody");
  expect(href).toContain("time=30-60");
  expect(href).toContain(target.slug);
  await expect(page.locator(".all-games-bar")).toBeHidden();
  await back.click();
  await expect(page.locator("h2.title")).toHaveText("Find a game to play");
  await expect(page).toHaveURL(/time=30-60/);
  await expect(page).toHaveURL(new RegExp("picks=[^&]*" + target.slug));
  await expect.poll(function () { return page.evaluate(function () { return window.scrollY; }); }).toBeGreaterThan(40);

  await page.locator('[data-pick-slug="' + target.slug + '"] a.pick-card-link').click();
  await expect(page.locator("h2.title")).toHaveText(name);
  await page.goBack();
  await expect(page.locator("h2.title")).toHaveText("Find a game to play");
  await expect(page).toHaveURL(/time=30-60/);
  await expect(page).toHaveURL(new RegExp(target.slug));
  await expect.poll(function () { return page.evaluate(function () { return window.scrollY; }); }).toBeGreaterThan(40);
});

test("a game opened outside the picker still goes back to all games", async function ({ page }) {
  await page.goto("/#/");
  await page.locator('a[href$="/game/azul/"]').first().click();
  await expect(page.locator("h2.title")).toHaveText("Azul");
  await expect(page.locator("a.back-link").first()).toHaveText("\u2190 All games");
  await expect(page.locator("a.back-link").first()).toHaveAttribute("href", "#/");
  await page.locator("a.back-link").first().click();
  await expect(page).toHaveURL(/#\/$/);
  await expect(page.locator("h2.title")).toHaveCount(0);

  await page.evaluate(function () {
    sessionStorage.setItem("bgq_picker_return", JSON.stringify({ hash: "#/pick?who=cody&time=under30", scrollY: 500 }));
  });
  await page.goto("/game/azul/");
  await expect(page.locator("a.back-link").first()).toHaveText("\u2190 All games");
  await expect(page.locator("a.back-link").first()).toHaveAttribute("href", "#/");
  await expect(page.locator(".all-games-bar")).toBeHidden();
});

async function pageOverflow(page) {
  return page.evaluate(function () {
    return document.documentElement.scrollWidth - document.documentElement.clientWidth;
  });
}

test("a typed name is remembered without using game night storage", async function ({ page }) {
  await page.goto("/#/pick?who=cody");
  await expect(page.locator("#pick-voter-name")).toHaveValue("");
  await page.locator("#pick-voter-name").fill("Sam");
  await page.locator("#pick-voter-name").blur();
  await page.reload();
  await expect(page.locator("#pick-voter-name")).toHaveValue("Sam");
  await page.locator("#pick-voter-name").fill("Jo");
  await page.locator("#pick-voter-name").blur();
  await page.reload();
  await expect(page.locator("#pick-voter-name")).toHaveValue("Jo");
  await page.getByRole("button", { name: "Sam", exact: true }).click();
  await expect(page.locator("#pick-voter-name")).toHaveValue("Sam");
  const stored = await page.evaluate(function () {
    return {
      voter: JSON.parse(localStorage.getItem("bgq_picker_voter_names") || "null"),
      night: localStorage.getItem("bgq_night_names")
    };
  });
  expect(stored.night).toBeNull();
  expect(stored.voter[0]).toBe("Sam");
  expect(stored.voter).toContain("Jo");
});

test("a named voter saves two hearts and the results show that name", async function ({ page }) {
  await page.addInitScript(function () { localStorage.setItem("theme", "classic"); });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#/pick?who=cody");
  await page.locator("#pick-voter-name").fill("Sam");
  await clickHeart(page, "Save Azul to your list");
  await clickHeart(page, "Save Jaipur to your list");
  const save = page.getByRole("button", { name: "Save my hearts (2 of 100)", exact: true });
  await expect(save).toBeVisible();
  await expect(page.getByRole("button", { name: "Send my picks", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Add to results", exact: true })).toHaveCount(0);
  await page.evaluate(function () { document.documentElement.setAttribute("data-theme", "classic"); });
  await page.locator("#pick-voter-name").evaluate(function (el) { el.scrollIntoView({ block: "center" }); });
  await page.screenshot({ path: ARTIFACTS + "/picker-live-save-light.png" });
  await save.click();
  await expect(page.locator("#pick-share-status")).toHaveText("Saved.");
  expect(server.seen.lastVote.eventId).toBe("2027-01-18");
  expect(server.seen.lastVote.op).toBe("vote");
  expect(server.seen.lastVote.picks).toEqual(["azul", "jaipur"]);
  expect(server.seen.lastVote.name).toBe("Sam");
  expect(server.seen.votePosts).toBe(1);
  const days = JSON.parse(fs.readFileSync(path.join(root, "data/game-days.json"), "utf8"));
  expect(days.dates.some(function (row) { return row.id === "2027-01-18" || row.date === "2027-01-18"; })).toBe(false);

  await page.evaluate(function () {
    localStorage.removeItem("bgq_picker_picks");
    localStorage.removeItem("bgq_picker_voter_names");
  });
  await page.reload();
  await expect(page.locator("#pick-voter-name")).toHaveValue("Sam");
  await expect(page.locator('[data-pick-heart="azul"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('[data-pick-heart="jaipur"]')).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("link", { name: "Results", exact: true }).click();
  await expect(page.locator("h2.title")).toHaveText("Vote results");
  await expect(page.locator('[data-pick-slug="azul"] .pick-result-names')).toHaveText("Sam");
  await expect(page.locator('[data-pick-slug="jaipur"] .pick-result-names')).toHaveText("Sam");
  await expect(page.locator('[data-pick-slug="azul"] .pick-result-count')).toHaveText("1 heart");
  await expect(page.locator('[data-pick-slug="jaipur"] .pick-result-count')).toHaveText("1 heart");
  await expect(page.locator("#pick-vote-asof")).toHaveText(/Updated /);
  await expect(page.locator("#pick-results")).not.toContainText("game day");
  await expect(page.locator("#pick-results")).not.toContainText("There is no server");
  await expect(page.locator("#pick-results")).not.toContainText("publisher");
  const namesHtml = await page.locator('[data-pick-slug="azul"] .pick-result-names').innerHTML();
  expect(namesHtml).toBe("Sam");
  await page.screenshot({ path: ARTIFACTS + "/picker-live-results-light.png" });
  const last = page.locator(".pick-result").last();
  await last.scrollIntoViewIfNeeded();
  const covered = await last.evaluate(function (el) {
    var rect = el.getBoundingClientRect();
    if (rect.bottom > window.innerHeight + 1) return "below";
    var hit = document.elementFromPoint(rect.left + 20, Math.min(rect.bottom - 2, window.innerHeight - 2));
    if (!hit) return "";
    return el.contains(hit) ? "" : (hit.id || hit.className || hit.tagName);
  });
  expect(covered).toBe("");
});

test("nine hearts save and the 101st does not post", async function ({ page }) {
  test.setTimeout(120000);
  await page.goto("/#/pick?who=cody");
  const slugs = await page.locator(".pick-card").evaluateAll(function (cards) {
    return cards.map(function (card) {
      return {
        slug: card.getAttribute("data-pick-slug"),
        name: (card.querySelector(".pick-name").textContent || "").trim()
      };
    });
  });
  expect(slugs.length).toBeGreaterThan(100);
  await page.evaluate(function (list) {
    localStorage.setItem("bgq_picker_picks", JSON.stringify(list));
  }, slugs.slice(0, 9).map(function (row) { return row.slug; }));
  await page.reload();
  await page.locator("#pick-voter-name").fill("Sam");
  await page.getByRole("button", { name: "Save my hearts (9 of 100)", exact: true }).click();
  await expect(page.locator("#pick-share-status")).toHaveText("Saved.");
  expect(server.seen.lastVote.picks).toHaveLength(9);
  expect(server.seen.votePosts).toBe(1);

  await page.evaluate(function (list) {
    localStorage.setItem("bgq_picker_picks", JSON.stringify(list));
    var keys = [];
    for (var i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i));
    keys.forEach(function (key) {
      if (key && key.indexOf("bgq-gameday-vote-") === 0) localStorage.removeItem(key);
    });
  }, slugs.slice(0, 100).map(function (row) { return row.slug; }));
  await page.reload();
  await expect(page.locator("#pick-vote-asof")).toHaveText(/Updated /);
  const posts = server.seen.votePosts;
  const extra = slugs[100];
  await clickHeart(page, "Save " + extra.name + " to your list");
  await expect(page.locator("#pick-share-status")).toHaveText("Pick up to 100 games.");
  expect(server.seen.votePosts).toBe(posts);
  expect(await page.evaluate(function () { return JSON.parse(localStorage.getItem("bgq_picker_picks")).length; })).toBe(100);
});

test("an ineligible slug is dropped on save and in the results", async function ({ page }) {
  await page.goto("/#/pick?who=cody");
  await page.evaluate(function () {
    localStorage.setItem("bgq_picker_picks", JSON.stringify(["azul", "spot-it", "gloomhaven", "jaipur"]));
  });
  await page.reload();
  await page.locator("#pick-voter-name").fill("Sam & Jo");
  await page.getByRole("button", { name: /Save my hearts \(2 of 100\)/ }).click();
  await expect(page.locator("#pick-share-status")).toHaveText("Saved.");
  expect(server.seen.lastVote.picks).toEqual(["azul", "jaipur"]);
  expect(server.seen.lastVote.name).toBe("Sam & Jo");
  await page.goto("/#/pick/results?who=cody");
  await expect(page.locator('[data-pick-slug="azul"] .pick-result-names')).toHaveText("Sam & Jo");
  const html = await page.locator('[data-pick-slug="azul"] .pick-result-names').innerHTML();
  expect(html).toBe("Sam &amp; Jo");
  await expect(page.locator('[data-pick-slug="spot-it"]')).toHaveCount(0);
  await expect(page.locator('[data-pick-slug="gloomhaven"]')).toHaveCount(0);
  await expect(page.locator("#pick-results")).not.toContainText("publisher");
});

test("a second voter appears on the next poll without wiping a draft", async function ({ page }) {
  seedVacation(11, "Priya", ["catan"]);
  await page.clock.install();
  await page.goto("/#/pick?who=cody");
  await expect(page.locator("#pick-live-summary")).toContainText("Priya");
  await page.locator("#pick-voter-name").fill("Alex");
  await page.getByRole("button", { name: "4 players", exact: true }).click();
  await clickHeart(page, "Save Azul to your list");
  await page.evaluate(function () { window.scrollTo(0, 420); });
  const gets = server.seen.voteGets;
  seedVacation(12, "Jordan", ["azul"]);
  await page.clock.fastForward(30000);
  await expect(page.locator("#pick-live-summary")).toContainText("Jordan");
  await expect(page.locator("#pick-voter-name")).toHaveValue("Alex");
  await expect(page.locator('[data-pick-heart="azul"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/players=4/);
  expect(await page.evaluate(function () { return window.scrollY; })).toBeGreaterThan(100);
  expect(server.seen.voteGets).toBe(gets + 1);
});

test("a hidden picker tab does not poll until it is shown", async function ({ page }) {
  seedVacation(13, "Priya", ["catan"]);
  await page.clock.install();
  await page.goto("/#/pick/results?who=cody");
  await expect(page.locator("#pick-live-list")).toContainText("Priya");
  const before = server.seen.voteGets;
  await hidePickTab(page);
  await page.clock.fastForward(35000);
  await new Promise(function (resolve) { setTimeout(resolve, 400); });
  expect(server.seen.voteGets).toBe(before);
  await showPickTab(page);
  await expect.poll(function () { return server.seen.voteGets; }).toBe(before + 1);
  await page.clock.fastForward(5000);
  await new Promise(function (resolve) { setTimeout(resolve, 400); });
  expect(server.seen.voteGets).toBe(before + 1);
});

test("voting stops after one refresh at close and shows Final", async function ({ page }) {
  await page.addInitScript(function () { localStorage.setItem("theme", "classic"); });
  await page.setViewportSize({ width: 390, height: 844 });
  seedVacation(15, "Sam", ["azul"]);
  await page.clock.install();
  await page.goto("/#/pick/results?who=cody");
  await expect(page.locator("#pick-live-list")).toContainText("Sam");
  const before = server.seen.voteGets;
  backend.setNow(etMillis("2027-01-18", "14:00"));
  await page.clock.fastForward(30000);
  await expect(page.locator("#pick-vote-final")).toBeVisible();
  await expect(page.locator("#pick-vote-final")).toHaveText("Final");
  await expect(page.locator("#pick-vote-closed")).toHaveText("Voting closed at 2:00 PM ET");
  await expect(page.locator("#pick-vote-closed")).not.toContainText(/game day/i);
  await expect(page.locator("#pick-live-list")).toContainText("Sam");
  expect(server.seen.voteGets - before).toBe(1);
  const after = server.seen.voteGets;
  await page.clock.fastForward(120000);
  await new Promise(function (resolve) { setTimeout(resolve, 400); });
  expect(server.seen.voteGets).toBe(after);
  await page.evaluate(function () { document.documentElement.setAttribute("data-theme", "classic"); });
  await page.screenshot({ path: ARTIFACTS + "/picker-live-final-light.png" });
});

test("a taken name and a closed vote do not say game day", async function ({ page }) {
  await page.goto("/#/pick?who=cody");
  await page.locator("#pick-voter-name").fill("Sam");
  await clickHeart(page, "Save Azul to your list");
  await page.getByRole("button", { name: /Save my hearts \(1 of 100\)/ }).click();
  await expect(page.locator("#pick-share-status")).toHaveText("Saved.");

  const fresh = await page.context().browser().newContext();
  const page2 = await fresh.newPage();
  await blockLive(page2);
  await page2.goto("/#/pick?who=cody");
  await page2.locator("#pick-voter-name").fill("Sam");
  await page2.locator('[data-pick-heart="azul"]').evaluate(function (el) { el.scrollIntoView({ block: "center" }); });
  await page2.locator('[data-pick-heart="azul"]').click();
  await page2.getByRole("button", { name: /Save my hearts \(1 of 100\)/ }).click();
  await expect(page2.locator("#pick-share-status")).toHaveText("That name is taken. Add a last initial.");
  await expect(page2.locator("#pick-share-status")).not.toContainText(/game day/i);
  await fresh.close();

  backend.setNow(etMillis("2027-01-18", "14:00"));
  await page.locator("#pick-share-status").evaluate(function (el) { el.textContent = ""; });
  await page.getByRole("button", { name: /Save my hearts/ }).click();
  await expect(page.locator("#pick-share-status")).toHaveText("Voting has closed.");
  await expect(page.locator("#pick-share-status")).not.toContainText(/game day/i);
  await expect(page.locator("#pick-vote-closed")).toHaveText("Voting closed at 2:00 PM ET");
  await expect(page.locator("#pick-vote-final")).toBeVisible();
  await expect(page.locator("#pick-save")).toBeHidden();
});

test("an old send-back link does not add a vote", async function ({ page }) {
  await page.addInitScript(function () {
    localStorage.setItem("bgq_picker_picks", JSON.stringify(["catan"]));
  });
  await page.goto("/#/pick?who=cody&voter=Sam&picks=azul,jaipur");
  await expect(page.locator("#pick-vote-banner")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Add to results", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Send my picks", exact: true })).toHaveCount(0);
  await expect(page).not.toHaveURL(/voter=/);
  await expect(page).not.toHaveURL(/picks=/);
  await expect(page.locator('[data-pick-heart="azul"]')).toHaveAttribute("aria-pressed", "false");
  expect(JSON.parse(await page.evaluate(function () { return localStorage.getItem("bgq_picker_picks"); }))).toEqual(["catan"]);
  expect(await page.evaluate(function () { return localStorage.getItem("bgq_picker_votes"); })).toBeNull();
  await expect(page.locator("#pick-page")).not.toContainText("send the list back");
});

test("every Cody card shows a two-sentence blurb, mechanic, and players", async function ({ page }) {
  await page.goto("/#/pick?who=cody");
  await expect(page.locator(".pick-card")).toHaveCount(173);
  const rows = await page.locator(".pick-card").evaluateAll(function (cards) {
    return cards.map(function (card) {
      function text(sel) {
        var el = card.querySelector(sel);
        return el ? (el.textContent || "").trim() : "";
      }
      function slots(sel) {
        return Array.prototype.map.call(card.querySelectorAll(sel + " .pick-slot"), function (el) {
          return (el.textContent || "").trim();
        });
      }
      return {
        slug: card.getAttribute("data-pick-slug"),
        blurb: text(".pick-blurb"),
        tags: text(".pick-tags"),
        ratings: text(".pick-ratings"),
        tagSlots: slots(".pick-tags"),
        ratingSlots: slots(".pick-ratings")
      };
    });
  });
  expect(rows).toHaveLength(173);
  const typeRe = "(?:Party|Kids|Trivia / word|Puzzle / tile|Dice|Strategy|Card game)";
  const styleRe = "(?:Cooperative duo|Cooperative|Two-player duel|Competitive)";
  const mechanicRe = "(?:" + PICK_MECHANICS.map(function (label) {
    return label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }).join("|") + ")";
  const tagOrder = new RegExp("^" + typeRe + " \\u00b7 " + styleRe + " \\u00b7 " + mechanicRe + " \\u00b7 \\S.+$");
  const ratingOrder = /^Difficulty (?:\d\.\d|\u2014) \/ 5 \u00b7 Rating (?:\d\.\d|\u2014) \/ 10 \u00b7 Players \d+(?:\u2013\d+)?(?: \u00b7 Best .+)?$/;
  const seen = new Set();
  const noBest = new Set(["soar", "candy-land-bluey", "hypothetically", "catan-on-the-road"]);
  for (const row of rows) {
    expect(sentenceParts(row.blurb), row.slug).toHaveLength(2);
    expect(row.tagSlots, row.slug).toHaveLength(4);
    expect(row.ratingSlots, row.slug).toHaveLength(3);
    expect(row.tags, row.slug).toMatch(tagOrder);
    expect(row.ratings, row.slug).toMatch(ratingOrder);
    expect(row.tagSlots[2], row.slug).not.toBe("\u2014");
    expect(PICK_MECHANICS, row.slug).toContain(row.tagSlots[2]);
    seen.add(row.tagSlots[2]);
    expect(row.ratings, row.slug).not.toContain("BGG");
    expect(row.ratings, row.slug).not.toContain("Recommended");
    expect(row.blurb + " " + row.tags, row.slug).not.toContain("BGG");
    expect(row.ratings, row.slug).not.toMatch(/Best \u2014/);
    if (PICK_RATING_DASH.has(row.slug)) {
      expect(row.ratings, row.slug).toContain("Rating \u2014 / 10");
    } else {
      expect(row.ratings, row.slug).toMatch(/Rating \d\.\d \/ 10/);
    }
    if (noBest.has(row.slug)) {
      expect(row.ratings, row.slug).toMatch(/Players \d+(?:\u2013\d+)?$/);
      expect(row.ratings, row.slug).not.toContain("Best");
    } else {
      expect(row.ratings, row.slug).toMatch(/Players \d+(?:\u2013\d+)? \u00b7 Best \S/);
    }
    expect(row.ratingSlots[0], row.slug).toMatch(/^Difficulty /);
    expect(row.ratingSlots[1], row.slug).toMatch(/^Rating /);
    expect(row.ratingSlots[2], row.slug).toMatch(/^Players /);
  }
  expect(seen).toEqual(new Set(PICK_MECHANICS));
  const bySlug = Object.fromEntries(rows.map(function (row) { return [row.slug, row]; }));
  expect(bySlug["moonrakers-titan-edition"].ratings).toContain("Best 4");
  expect(bySlug["kingdomino-origins"].ratings).toMatch(/Difficulty \d\.\d \/ 5 \u00b7 Rating \d\.\d \/ 10/);
  expect(bySlug["kingdomino-origins"].ratings).not.toContain("\u2014");
});

test("the players filter follows the box count on the card", async function ({ page }) {
  for (const count of ["3", "4", "5", "6", "7"]) {
    await page.goto("/#/pick?who=cody&players=" + count);
    await expect(page.locator('[data-pick-slug="flip-7"]')).toHaveCount(1);
  }
  for (const count of ["1", "2"]) {
    await page.goto("/#/pick?who=cody&players=" + count);
    await expect(page.locator('[data-pick-slug="flip-7"]')).toHaveCount(0);
  }
  await page.goto("/#/pick?who=cody&players=2");
  await expect(page.locator('[data-pick-slug="camel-up"]')).toHaveCount(1);
  await expect(page.locator('[data-pick-slug="flip-7"]')).toHaveCount(0);
  await page.goto("/#/pick?who=cody");
  await page.getByRole("button", { name: "2 players", exact: true }).click();
  await expect(page).toHaveURL(/players=2/);
  await expect(page.locator('[data-pick-slug="camel-up"]')).toHaveCount(1);
  await page.getByRole("button", { name: "1 player", exact: true }).click();
  await expect(page).toHaveURL(/players=1/);
  await expect(page.locator('[data-pick-slug="camel-up"]')).toHaveCount(0);
  await page.getByRole("button", { name: "Easy", exact: true }).click();
  await expect(page.locator("#pick-hidden")).toContainText(/games? hidden/);
  await expect(page.locator("#pick-hidden")).toContainText("difficulty");
});

test("picker cards stay inside a 390px screen and lists still open", async function ({ page }, testInfo) {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#/pick?who=cody");
  await expect(page.locator(".pick-card")).toHaveCount(173);
  const layout = await page.evaluate(function () {
    var problems = [];
    var cards = Array.prototype.slice.call(document.querySelectorAll(".pick-card"));
    cards.forEach(function (card) {
      var slug = card.getAttribute("data-pick-slug") || "";
      if (card.scrollWidth > card.clientWidth + 1) problems.push(slug + " card");
      [".pick-name", ".pick-blurb", ".pick-tags", ".pick-ratings"].forEach(function (sel) {
        var el = card.querySelector(sel);
        if (!el) {
          if (sel !== ".pick-blurb") problems.push(slug + " missing " + sel);
          return;
        }
        if (el.scrollWidth > el.clientWidth + 1) problems.push(slug + " " + sel);
      });
      Array.prototype.forEach.call(card.querySelectorAll(".pick-slot"), function (slot) {
        if (slot.getClientRects().length !== 1) problems.push(slug + " split " + (slot.textContent || "").trim());
      });
    });
    return {
      problems: problems,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      cards: cards.length
    };
  });
  expect(layout.cards).toBe(173);
  expect(layout.scrollWidth).toBeLessThanOrEqual(layout.innerWidth);
  expect(layout.problems).toEqual([]);

  if (testInfo.project.name === "phone") {
    await page.evaluate(function () { window.scrollTo(0, 0); });
    await page.screenshot({ path: ARTIFACTS + "/picker-cody-top-phone.png" });
    for (const slug of ["acquire", "the-fellowship-of-the-ring-trick-taking-game", "azul", "soar"]) {
      const card = page.locator('[data-pick-slug="' + slug + '"]');
      await card.evaluate(function (el) { el.scrollIntoView({ block: "center" }); });
      await card.screenshot({ path: ARTIFACTS + "/picker-card-" + slug + "-phone.png" });
    }
  }

  await page.goto("/#/lists/travel");
  await expect(page.locator("#app h1")).toHaveText("Travel & Plane Games");
  await expect(page.locator("#game-grid a.card").first()).toBeVisible();
  const listOverflow = await page.evaluate(function () {
    return document.documentElement.scrollWidth <= window.innerWidth;
  });
  expect(listOverflow).toBe(true);

  await page.goto("/#/pick?who=cody");
  await page.locator('[data-pick-slug="azul"] a.pick-card-link').click();
  await expect(page.locator("h2.title")).toHaveText("Azul");
  await expect(page.locator("a.back-link").first()).toHaveText("\u2190 Find a game");
  await page.locator("a.back-link").first().click();
  await expect(page.locator("h2.title")).toHaveText("Find a game to play");
  await expect(page).toHaveURL(/#\/pick\?who=cody/);
  await expect(page.locator('[data-pick-slug="azul"]')).toHaveCount(1);
});

const UNCONFIRMED = "We couldn't confirm your vote saved. Please try again in a minute.";

function pickerVoteBody(votes) {
  return {
    ok: true,
    eventId: "2027-01-18",
    open: true,
    closesAt: "2027-01-18T14:00",
    closesLabel: "2:00 PM ET",
    votes: votes
  };
}

function corsHeaders() {
  return {
    "access-control-allow-origin": "*",
    "cache-control": "no-store"
  };
}

test("a vacation save with no vote does not say saved", async function ({ page }) {
  const seen = { posts: 0, confirmGets: 0 };
  await page.route("**/exec**", async function (route) {
    const req = route.request();
    if (req.method() === "POST") {
      seen.posts += 1;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: corsHeaders(),
        body: JSON.stringify(pickerVoteBody([]))
      });
      return;
    }
    if (seen.posts > 0 && req.method() === "GET" && new URL(req.url()).searchParams.get("view") === "votes") {
      seen.confirmGets += 1;
    }
    await route.continue();
  });
  await page.goto("/#/pick?who=cody");
  await page.locator("#pick-voter-name").fill("Sam");
  await clickHeart(page, "Save Azul to your list");
  await page.getByRole("button", { name: "Save my hearts (1 of 100)", exact: true }).click();
  await expect(page.locator("#pick-share-status")).toHaveText(UNCONFIRMED);
  await expect(page.locator("#pick-share-status")).not.toHaveText("Saved.");
  await expect(page.locator('[data-pick-heart="azul"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#pick-voter-name")).toHaveValue("Sam");
  const stored = await page.evaluate(function () { return localStorage.getItem("bgq-gameday-vote-2027-01-18"); });
  expect(stored).toBeNull();
  expect(seen.posts).toBe(1);
  expect(seen.confirmGets).toBe(1);
});

test("a vacation save that includes the vote says saved", async function ({ page }) {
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
        headers: corsHeaders(),
        body: JSON.stringify(pickerVoteBody([{ id: id, name: "Sam", picks: ["azul"] }]))
      });
      return;
    }
    if (posts > 0 && req.method() === "GET") getsAfter += 1;
    await route.continue();
  });
  await page.goto("/#/pick?who=cody");
  await page.locator("#pick-voter-name").fill("Sam");
  await clickHeart(page, "Save Azul to your list");
  await page.getByRole("button", { name: "Save my hearts (1 of 100)", exact: true }).click();
  await expect(page.locator("#pick-share-status")).toHaveText("Saved.");
  const stored = await page.evaluate(function () { return localStorage.getItem("bgq-gameday-vote-2027-01-18"); });
  expect(stored).toBe(id);
  expect(posts).toBe(1);
  expect(getsAfter).toBe(0);
});

function fieldLink(page, slug, name) {
  return page.locator('[data-pick-slug="' + slug + '"]').getByRole("link", { name: name, exact: true });
}

test("card fields filter the picker and leave the vote alone", async function ({ page }) {
  await page.goto("/#/pick?who=cody&difficulty=easy");
  await page.locator("#pick-voter-name").fill("Sam");
  await clickHeart(page, "Save Sagrada to your list");
  const draft = fieldLink(page, "sagrada", "Show games with mechanic Drafting");
  await expect(draft).toHaveAttribute("href", /who=cody/);
  await expect(draft).toHaveAttribute("href", /difficulty=easy/);
  await expect(draft).toHaveAttribute("href", /mechanic=drafting/);
  await expect(draft).toHaveAttribute("href", /picks=sagrada/);
  await draft.click();
  await expect(page).toHaveURL(/mechanic=drafting/);
  await expect(page).toHaveURL(/difficulty=easy/);
  await expect(page).toHaveURL(/who=cody/);
  await expect(page).toHaveURL(/picks=sagrada/);
  await expect(page).not.toHaveURL(/voter=/);
  await expect(page.locator("#pick-voter-name")).toHaveValue("Sam");
  await expect(page.locator("#pick-count")).toHaveText("1 game you'd like");
  await expect(page.locator('[data-pick-heart="sagrada"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('[data-pick-slug="sagrada"]')).toHaveCount(1);
  await expect(page.locator('[data-pick-slug="azul"]')).toHaveCount(0);
  await expect(page.locator("#pick-mechanic")).toHaveJSProperty("open", true);
  const draftChip = page.getByRole("button", { name: "Drafting", exact: true });
  await expect(draftChip).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#pick-summary")).toBeFocused();

  await fieldLink(page, "sagrada", "Show games with mechanic Drafting").click();
  await expect(page).not.toHaveURL(/mechanic=/);
  await expect(page).toHaveURL(/difficulty=easy/);
  await expect(draftChip).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator('[data-pick-slug="azul"]')).toHaveCount(1);

  await page.goto("/#/pick?who=cody");
  await fieldLink(page, "jaipur", "Show Card game games").click();
  await expect(page).toHaveURL(/kind=card/);
  await expect(page).toHaveURL(/who=cody/);
  await expect(page.locator('[data-pick-slug="jaipur"]')).toHaveCount(1);
  await expect(page.locator('[data-pick-slug="azul"]')).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Card game", exact: true })).toHaveAttribute("aria-pressed", "true");

  await page.goto("/#/pick?who=cody");
  const azulStyle = page.locator('[data-pick-slug="azul"] .pick-tags .pick-slot').nth(1);
  await expect(azulStyle).toHaveText("Competitive");
  await expect(azulStyle.locator("a")).toHaveCount(0);
  await fieldLink(page, "pandemic", "Show Cooperative games").click();
  await expect(page).toHaveURL(/kind=coop/);
  await expect(page.locator('[data-pick-slug="pandemic"]')).toHaveCount(1);
  await expect(page.locator('[data-pick-slug="azul"]')).toHaveCount(0);
  await page.goto("/#/pick?who=cody");
  const duo = page.locator('[data-pick-slug="sky-team"] .pick-tags .pick-slot').nth(1);
  await expect(duo).toHaveText("Cooperative duo");
  await expect(duo.locator("a")).toHaveCount(1);
  await duo.locator("a").click();
  await expect(page).toHaveURL(/kind=coop/);
  await expect(page.locator('[data-pick-slug="sky-team"]')).toHaveCount(1);
  await expect(page.locator('[data-pick-slug="azul"]')).toHaveCount(0);

  await page.goto("/#/pick?who=cody");
  await fieldLink(page, "forest-shuffle", "Show games around 60 minutes").click();
  await expect(page).toHaveURL(/time=30-60/);
  await expect(page).not.toHaveURL(/time=60(?:&|$)/);
  await expect(page.locator('[data-pick-slug="forest-shuffle"]')).toHaveCount(1);
  await expect(page.locator('[data-pick-slug="flip-7"]')).toHaveCount(0);
  await expect(page.getByRole("button", { name: "About an hour, 30 to 60 minutes", exact: true })).toHaveAttribute("aria-pressed", "true");

  await page.goto("/#/pick?who=cody");
  const azulRatings = page.locator('[data-pick-slug="azul"] .pick-ratings');
  await expect(azulRatings).toHaveText("Difficulty 1.8 / 5 \u00b7 Rating 7.6 / 10 \u00b7 Players 2\u20134 \u00b7 Best 2");
  await expect(azulRatings.locator(".pick-slot").nth(1).locator("a")).toHaveCount(0);
  await fieldLink(page, "azul", "Show easy games").click();
  await expect(page).toHaveURL(/difficulty=easy/);
  await expect(page.locator('[data-pick-slug="azul"]')).toHaveCount(1);
  await expect(page.locator('[data-pick-slug="brass-birmingham"]')).toHaveCount(0);

  await page.goto("/#/pick?who=cody");
  await fieldLink(page, "azul", "Show games for 4 players").click();
  await expect(page).toHaveURL(/players=4/);
  await expect(page).not.toHaveURL(/best=/);
  await expect(page.locator('[data-pick-slug="azul"]')).toHaveCount(1);
  await expect(page.locator('[data-pick-slug="jaipur"]')).toHaveCount(0);
  await expect(page.locator('[data-pick-slug="flip-7"]')).toHaveCount(1);

  await page.goto("/#/pick?who=cody");
  await fieldLink(page, "flip-7", "Show games for 7 or more players").click();
  await expect(page).toHaveURL(/players=7/);
  await expect(page.locator('[data-pick-slug="flip-7"]')).toHaveCount(1);
  await expect(page.locator('[data-pick-slug="azul"]')).toHaveCount(0);

  await page.goto("/#/pick?who=cody");
  await fieldLink(page, "azul", "Show games best at 2 players").click();
  await expect(page).toHaveURL(/best=1/);
  await expect(page).toHaveURL(/players=2/);
  await expect(page.locator('[data-pick-slug="azul"]')).toHaveCount(1);
  await expect(page.locator('[data-pick-slug="pandemic"]')).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Best at this count", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "2 players", exact: true })).toHaveAttribute("aria-pressed", "true");

  await page.goto("/#/pick?who=cody");
  await fieldLink(page, "foundations-of-metropolis", "Show games best at 3 players").click();
  await expect(page).toHaveURL(/best=1/);
  await expect(page).toHaveURL(/players=3/);
  await expect(page.locator('[data-pick-slug="foundations-of-metropolis"]')).toHaveCount(1);
  await expect(page.locator('[data-pick-slug="azul"]')).toHaveCount(0);
  await page.goto("/#/pick?who=cody");
  await fieldLink(page, "foundations-of-metropolis", "Show games best at 4 players").click();
  await expect(page).toHaveURL(/players=4/);
  await expect(page.locator('[data-pick-slug="foundations-of-metropolis"]')).toHaveCount(1);
  await expect(page.locator('[data-pick-slug="azul"]')).toHaveCount(0);

  await page.goto("/#/pick?who=cody");
  await fieldLink(page, "kingdomino", "Show games best at 2 players").click();
  await expect(page.locator('[data-pick-slug="kingdomino"]')).toHaveCount(1);
  await expect(page.locator('[data-pick-slug="flamecraft"]')).toHaveCount(0);
  await expect(page.locator('[data-pick-slug="foundations-of-metropolis"]')).toHaveCount(0);
  await page.goto("/#/pick?who=cody");
  await fieldLink(page, "flamecraft", "Show games best at 3 players").click();
  await expect(page.locator('[data-pick-slug="flamecraft"]')).toHaveCount(1);
  await expect(page.locator('[data-pick-slug="kingdomino"]')).toHaveCount(0);
  await expect(page.locator('[data-pick-slug="foundations-of-metropolis"]')).toHaveCount(1);
});

test("unknown drill-down params drop, and hearts survive a shortlist drill", async function ({ page }) {
  await page.goto("/#/pick?who=cody&mechanic=not-a-real-mechanic&players=4");
  await expect(page).not.toHaveURL(/mechanic=/);
  await expect(page).toHaveURL(/players=4/);
  await page.goto("/#/pick?who=cody&best=1");
  await expect(page).not.toHaveURL(/best=/);
  await expect(page.getByRole("button", { name: "Best at this count", exact: true })).toBeDisabled();
  await page.goto("/#/pick?who=cody&players=4&best=1");
  await expect(page).toHaveURL(/best=1/);
  await expect(page.locator("#pick-hidden")).toContainText("best player count");
  await expect(page.locator('[data-pick-slug="soar"]')).toHaveCount(0);
  await page.goto("/#/pick?who=tim&mechanic=drafting");
  await expect(page.locator("#pick-hidden")).toContainText("mechanic");
  await expect(page.locator('[data-pick-slug="spot-it"]')).toHaveCount(0);
  await expect(page.locator('[data-pick-slug="sagrada"]')).toHaveCount(1);

  await page.goto("/#/pick?who=cody&difficulty=easy");
  await fieldLink(page, "azul", "Show games with mechanic Tile & pattern building").click();
  await expect(page).toHaveURL(/mechanic=tile-and-pattern-building/);
  await expect(page).toHaveURL(/difficulty=easy/);
  await page.reload();
  await expect(page).toHaveURL(/mechanic=tile-and-pattern-building/);
  await expect(page.locator("#pick-mechanic")).toHaveJSProperty("open", true);
  await expect(page.getByRole("button", { name: "Tile & pattern building", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.goBack();
  await expect(page).not.toHaveURL(/mechanic=/);
  await expect(page).toHaveURL(/difficulty=easy/);
  await page.goForward();
  await expect(page).toHaveURL(/mechanic=tile-and-pattern-building/);
  await expect(page.getByRole("button", { name: "Tile & pattern building", exact: true })).toHaveAttribute("aria-pressed", "true");

  await page.goto("/#/pick?who=cody");
  await page.locator("#pick-voter-name").fill("Sam");
  await clickHeart(page, "Save Azul to your list");
  await page.getByRole("button", { name: "Your list", exact: true }).click();
  await expect(page.locator(".pick-name")).toHaveText(["Azul"]);
  await fieldLink(page, "azul", "Show easy games").click();
  await expect(page.getByRole("button", { name: "Your list", exact: true })).toHaveAttribute("aria-pressed", "false");
  await expect(page).toHaveURL(/difficulty=easy/);
  await expect(page).toHaveURL(/picks=azul/);
  await expect(page.locator("#pick-voter-name")).toHaveValue("Sam");
  await expect(page.locator('[data-pick-heart="azul"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#pick-count")).toHaveText("1 game you'd like");
  expect(await page.locator(".pick-card").count()).toBeGreaterThan(1);

  await fieldLink(page, "azul", "Show games with mechanic Tile & pattern building").click();
  await expect(page).toHaveURL(/mechanic=tile-and-pattern-building/);
  await expect(page).toHaveURL(/difficulty=easy/);
  const stored = await page.evaluate(function () { return JSON.parse(localStorage.getItem("bgq_picker_picks") || "null"); });
  expect(stored).toEqual(["azul"]);
  await page.locator('[data-pick-slug="azul"] a.pick-card-link').click();
  await expect(page.locator("h2.title")).toHaveText("Azul");
  const back = page.locator("a.back-link").first();
  await expect(back).toHaveText("\u2190 Find a game");
  expect(await back.getAttribute("href")).toContain("mechanic=tile-and-pattern-building");
  expect(await back.getAttribute("href")).toContain("difficulty=easy");
  await back.click();
  await expect(page.locator("h2.title")).toHaveText("Find a game to play");
  await expect(page).toHaveURL(/mechanic=tile-and-pattern-building/);
  await expect(page).toHaveURL(/difficulty=easy/);
  await expect(page.locator('[data-pick-heart="azul"]')).toHaveAttribute("aria-pressed", "true");
});

test("field links are in reading order and are not nested", async function ({ page }) {
  await page.goto("/#/pick?who=cody");
  const nested = await page.evaluate(function () {
    return Array.prototype.some.call(document.querySelectorAll("a"), function (anchor) {
      return !!anchor.querySelector("a");
    });
  });
  expect(nested).toBe(false);
  const card = page.locator('[data-pick-slug="azul"]');
  await card.scrollIntoViewIfNeeded();
  await card.locator("a.pick-card-link").focus();
  await page.keyboard.press("Tab");
  await expect(fieldLink(page, "azul", "Show Puzzle / tile games")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(fieldLink(page, "azul", "Show games with mechanic Tile & pattern building")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(fieldLink(page, "azul", "Show games around 30\u201345 minutes")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(fieldLink(page, "azul", "Show easy games")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#pick-summary")).toBeFocused();
  await expect(page).toHaveURL(/difficulty=easy/);

  await page.goto("/#/lists/travel");
  await expect(page.locator("#game-grid a.card").first()).toBeVisible();
  await expect(page.locator("#game-grid a.pick-field-link")).toHaveCount(0);
  await expect(page.locator("#game-grid .pick-tags a")).toHaveCount(0);
});

test("drill-down cards and the mechanic row at phone and desktop sizes", async function ({ page }, testInfo) {
  test.skip(testInfo.project.name !== "desktop", "both widths are captured in the desktop project");
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  const shots = [
    [390, "classic", "light"],
    [390, "dark", "dark"],
    [1280, "classic", "light"],
    [1280, "dark", "dark"]
  ];
  for (const [width, theme, label] of shots) {
    await page.setViewportSize({ width: width, height: width === 390 ? 844 : 800 });
    await page.goto("/#/pick?who=cody");
    await page.evaluate(function (name) {
      document.documentElement.setAttribute("data-theme", name);
    }, theme);
    const card = page.locator('[data-pick-slug="azul"]');
    await card.evaluate(function (el) { el.scrollIntoView({ block: "center" }); });
    await card.screenshot({ path: ARTIFACTS + "/picker-drill-card-" + width + "-" + label + ".png" });
    await page.goto("/#/pick?who=cody&mechanic=drafting");
    await page.evaluate(function (name) {
      document.documentElement.setAttribute("data-theme", name);
    }, theme);
    await expect(page.locator("#pick-mechanic")).toHaveJSProperty("open", true);
    await expect(page.getByRole("button", { name: "Drafting", exact: true })).toHaveAttribute("aria-pressed", "true");
    await page.evaluate(function () { window.scrollTo(0, 0); });
    await page.locator("#pick-mechanic").screenshot({ path: ARTIFACTS + "/picker-drill-mechanic-" + width + "-" + label + ".png" });
    await page.evaluate(function () {
      var list = document.getElementById("pick-list");
      var header = document.querySelector("header");
      var bar = document.querySelector(".all-games-bar");
      var offset = (header ? header.offsetHeight : 0) + (bar ? bar.offsetHeight : 0);
      var top = list.getBoundingClientRect().top + window.scrollY - offset - 8;
      window.scrollTo(0, top > 0 ? top : 0);
    });
    await page.screenshot({ path: ARTIFACTS + "/picker-drill-list-" + width + "-" + label + ".png" });
    const overflow = await page.evaluate(function () {
      return document.documentElement.scrollWidth - document.documentElement.clientWidth;
    });
    expect(overflow).toBeLessThanOrEqual(1);
  }
  for (const width of [320, 360, 768]) {
    await page.setViewportSize({ width: width, height: 800 });
    await page.goto("/#/pick?who=cody&mechanic=drafting");
    const overflow = await page.evaluate(function () {
      return document.documentElement.scrollWidth - document.documentElement.clientWidth;
    });
    expect(overflow, "width " + width).toBeLessThanOrEqual(1);
  }
});

test("drill-down field links are at least 44px and do not overlap", async function ({ page }, testInfo) {
  test.skip(testInfo.project.name !== "desktop", "viewports are set in this test");
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  await page.setViewportSize({ width: 390, height: 844 });
  for (const theme of ["classic", "dark"]) {
    await page.goto("/#/pick?who=cody");
    await page.evaluate(function (name) {
      document.documentElement.setAttribute("data-theme", name);
    }, theme);
    await expect(page.locator("#pick-list a.pick-field-link").first()).toBeVisible();
    const report = await page.evaluate(function () {
      var links = Array.prototype.slice.call(document.querySelectorAll("#pick-list a.pick-field-link"));
      var boxes = links.map(function (el) {
        var box = el.getBoundingClientRect();
        return { top: box.top, bottom: box.bottom, left: box.left, right: box.right, h: box.height };
      });
      var short = 0;
      var overlap = 0;
      boxes.forEach(function (box) {
        if (box.h < 43.5) short += 1;
      });
      for (var i = 0; i < boxes.length; i++) {
        for (var j = i + 1; j < boxes.length; j++) {
          var a = boxes[i];
          var b = boxes[j];
          var x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
          var y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          if (x > 1 && y > 1) overlap += 1;
        }
      }
      return { count: boxes.length, short: short, overlap: overlap };
    });
    expect(report.count, theme).toBeGreaterThan(10);
    expect(report.short, theme).toBe(0);
    expect(report.overlap, theme).toBe(0);
    const card = page.locator('[data-pick-slug="azul"]');
    await card.evaluate(function (el) { el.scrollIntoView({ block: "center" }); });
    await card.screenshot({
      path: ARTIFACTS + "/picker-hit-390-" + (theme === "classic" ? "light" : "dark") + ".png"
    });
  }
  const overflow = await page.evaluate(function () {
    return document.documentElement.scrollWidth - document.documentElement.clientWidth;
  });
  expect(overflow).toBeLessThanOrEqual(1);
});

test("the vacation picker is unchanged when no event is set", async function ({ page }) {
  seedVacation(21, "Alex", ["azul"]);
  await page.addInitScript(function () {
    localStorage.setItem("bgq_picker_picks", JSON.stringify(["catan"]));
  });
  await page.goto("/#/pick?who=cody");
  await expect(page.locator("h2.title")).toHaveText("Find a game to play");
  await expect(page).toHaveTitle("Find a game to play \u00b7 Board Game Quick");
  await expect(page).toHaveURL(/#\/pick\?who=cody$/);
  await expect(page).not.toHaveURL(/event=/);
  await expect(page.locator("#pick-lead")).toHaveText("Heart the games you'd like to try. Save them with your first name so everyone can see the results.");
  await expect(page.locator("#pick-who-label")).toHaveText("Whose games");
  await expect(page.locator(".pick-card")).toHaveCount(173);
  await expect(page.locator('[data-pick-slug="spot-it"]')).toHaveCount(0);
  await expect(page.locator('[data-pick-slug="catan"]')).toHaveCount(1);
  await expect(page.locator('[data-pick-heart="catan"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Save my hearts (1 of 100)", exact: true })).toBeVisible();
  await expect(page.locator("#pick-live-summary")).toContainText("Alex");
  await expect(page.locator("#pick-live-summary")).toContainText("Azul");
  await expect(page.locator("#pick-results-link")).toHaveAttribute("href", "#/pick/results?who=cody");
  expect(server.seen.voteEventIds).toContain("2027-01-18");
  expect(server.seen.voteEventIds).not.toContain("2026-12-13");
  const drafts = await page.evaluate(function () {
    return {
      vacation: localStorage.getItem("bgq_picker_picks"),
      night: localStorage.getItem("bgq_picker_picks:sunday-dec13")
    };
  });
  expect(JSON.parse(drafts.vacation)).toEqual(["catan"]);
  expect(drafts.night).toBeNull();
  await page.getByRole("button", { name: "Copy link", exact: true }).click();
  const shared = await page.locator("#pick-share-url").innerText();
  expect(shared).toContain("#/pick?who=cody");
  expect(shared).not.toContain("event=");
  await page.locator("#pick-results-link").click();
  await expect(page.locator("h2.title")).toHaveText("Vote results");
  await expect(page).toHaveTitle("Vote results \u00b7 Board Game Quick");
  await expect(page).not.toHaveURL(/event=/);
  await expect(page.locator('[data-pick-slug="azul"] .pick-result-names')).toHaveText("Alex");
  await expect(page.locator("a.back-link")).toHaveAttribute("href", "#/pick?who=cody");
});

test("sunday game night has its own pool, title, and eight-heart cap", async function ({ page }) {
  await freezePickerClock(page, "2026-12-04", "12:00");
  await page.goto("/#/pick?who=cody&event=sunday-dec13");
  await expect(page.locator("h2.title")).toHaveText("Sunday Game Night");
  await expect(page).toHaveTitle("Sunday Game Night \u00b7 Board Game Quick");
  await expect(page.locator("#pick-lead")).toHaveText("Heart the games you'd like to play on Sunday. Pick up to 8, save them with your first name, and everyone can see the results.");
  await expect(page.locator("#pick-who-label")).toHaveCount(0);
  await expect(page.locator("#pick-players-label")).toHaveText("Players");
  await expect(page.locator("#pick-time-label")).toHaveText("Time");
  await expect(page.locator("#pick-difficulty-label")).toHaveText("Difficulty");
  await expect(page.locator("#pick-kind-label")).toHaveText("Kind of game");
  await expect(page.locator("#pick-mechanic-label")).toHaveText("Mechanic");
  await expect(page.locator("#pick-q")).toHaveCount(1);
  for (const slug of ["codenames", "just-one", "azul", "ticket-to-ride"]) {
    await expect(page.locator('[data-pick-slug="' + slug + '"]')).toHaveCount(1);
  }
  for (const slug of [
    "catan", "jaipur", "brass-pittsburgh", "growing-grounds", "radlands", "gloomhaven",
    "agent-avenue", "archduke", "blokus", "brick-like-this", "camel-up-the-card-game",
    "century-golem-edition", "cozy-stickerville", "dutch-blitz", "five-crowns", "forest-shuffle",
    "kingdomino-origins", "money", "monkey-palace", "my-lil-everdell", "mycelia", "pandemic",
    "rage", "ravine", "sequence", "spot-it", "ticket-to-ride-first-journey-u-s",
    "unicorn-glitterluck-cloud-stacking"
  ]) {
    await expect(page.locator('[data-pick-slug="' + slug + '"]')).toHaveCount(0);
  }
  const count = await page.locator(".pick-card").count();
  expect(count).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Heavy", exact: true }).click();
  await expect(page.locator(".pick-empty")).toHaveText("No games match.");
  await expect(page).toHaveURL(/event=sunday-dec13/);
  expect(server.seen.voteEventIds).toContain("2026-12-13");
  expect(server.seen.voteEventIds).not.toContain("2027-01-18");
});

test("an unknown game night link does not open the vacation votes", async function ({ page }) {
  seedVacation(22, "Alex", ["azul"]);
  await page.goto("/#/pick?who=cody&event=not-a-night");
  await expect(page.locator("#pick-page")).toContainText("This game night link isn't active.");
  await expect(page.locator('#pick-page a[href="#/"]')).toHaveCount(1);
  await expect(page.locator("h2.title")).toHaveCount(0);
  await expect(page.locator("#pick-page")).not.toContainText("Alex");
  await expect(page.locator("#pick-page")).not.toContainText("Find a game to play");
  await expect(page.locator("#pick-page")).not.toContainText("Sunday Game Night");
  expect(server.seen.voteGets).toBe(0);
  expect(server.seen.votePosts).toBe(0);
  expect(server.seen.voteEventIds).toEqual([]);
});

test("game night keeps event in the url and stores a separate draft", async function ({ page }) {
  await freezePickerClock(page, "2026-12-04", "12:00");
  await page.addInitScript(function () {
    localStorage.setItem("bgq_picker_picks", JSON.stringify(["azul", "catan"]));
  });
  await page.goto("/?pick=1&who=cody&event=sunday-dec13");
  await expect(page).toHaveURL(/#\/pick\?/);
  await expect(page).toHaveURL(/event=sunday-dec13/);
  await expect(page.locator("h2.title")).toHaveText("Sunday Game Night");
  await page.goto("/#/pick?who=zeek&event=Sunday-Dec13");
  await expect(page).toHaveURL(/who=cody/);
  await expect(page).toHaveURL(/event=sunday-dec13/);
  await expect(page).not.toHaveURL(/zeek/i);
  await expect(page.locator('[data-pick-heart="azul"]')).toHaveAttribute("aria-pressed", "false");
  const before = await page.evaluate(function () {
    return localStorage.getItem("bgq_picker_picks");
  });
  expect(JSON.parse(before)).toEqual(["azul", "catan"]);
  expect(await page.evaluate(function () { return localStorage.getItem("bgq_picker_picks:sunday-dec13"); })).toBeNull();
  await clickHeart(page, "Save Azul to your list");
  await page.getByRole("button", { name: "4 players", exact: true }).click();
  await expect(page).toHaveURL(/players=4/);
  await expect(page).toHaveURL(/event=sunday-dec13/);
  await page.reload();
  await expect(page).toHaveURL(/players=4/);
  await expect(page).toHaveURL(/event=sunday-dec13/);
  await expect(page.locator("h2.title")).toHaveText("Sunday Game Night");
  await expect(page.locator('[data-pick-heart="azul"]')).toHaveAttribute("aria-pressed", "true");
  const after = await page.evaluate(function () {
    return {
      vacation: localStorage.getItem("bgq_picker_picks"),
      night: localStorage.getItem("bgq_picker_picks:sunday-dec13")
    };
  });
  expect(JSON.parse(after.vacation)).toEqual(["azul", "catan"]);
  expect(JSON.parse(after.night)).toEqual(["azul"]);
  await expect(page.locator("#pick-results-link")).toHaveAttribute("href", "#/pick/results?who=cody&event=sunday-dec13");
  await page.getByRole("button", { name: "Copy link", exact: true }).click();
  const shared = await page.locator("#pick-share-url").innerText();
  expect(shared).toContain("who=cody");
  expect(shared).toContain("event=sunday-dec13");
  expect(shared).not.toContain("players=");
  await page.locator("#pick-results-link").click();
  await expect(page).toHaveURL(/#\/pick\/results\?who=cody&event=sunday-dec13$/);
  await expect(page).toHaveTitle("Game night results \u00b7 Board Game Quick");
  await expect(page.locator("h2.title")).toHaveText("Vote results");
  await expect(page.locator("a.back-link")).toHaveAttribute("href", "#/pick?who=cody&event=sunday-dec13");
  await page.locator("a.back-link").click();
  await expect(page.locator("h2.title")).toHaveText("Sunday Game Night");
  await expect(page).toHaveURL(/event=sunday-dec13/);
});

test("game night votes stay in their own event", async function ({ page }) {
  seedVacation(23, "Alex", ["azul"]);
  await freezePickerClock(page, "2026-12-04", "12:00");
  await page.goto("/#/pick?who=cody&event=sunday-dec13");
  await expect(page.locator("h2.title")).toHaveText("Sunday Game Night");
  await expect(page.locator("#pick-live-summary")).not.toContainText("Alex");
  await page.locator("#pick-voter-name").fill("Sam");
  await clickHeart(page, "Save Codenames to your list");
  await page.getByRole("button", { name: "Save my hearts (1 of 8)", exact: true }).click();
  await expect(page.locator("#pick-share-status")).toHaveText("Saved.");
  expect(server.seen.lastVote.eventId).toBe("2026-12-13");
  expect(server.seen.lastVote.op).toBe("vote");
  expect(server.seen.lastVote.picks).toEqual(["codenames"]);
  expect(server.seen.lastVote.name).toBe("Sam");
  expect(server.seen.voteEventIds).toContain("2026-12-13");
  expect(server.seen.voteEventIds).not.toContain("2027-01-18");
  const voteKeys = await page.evaluate(function () {
    var out = [];
    for (var i = 0; i < localStorage.length; i++) {
      var key = localStorage.key(i);
      if (key && key.indexOf("bgq-gameday-vote-") === 0) out.push(key);
    }
    return out;
  });
  expect(voteKeys).toContain("bgq-gameday-vote-2026-12-13");
  expect(voteKeys).not.toContain("bgq-gameday-vote-2027-01-18");

  await page.goto("/#/pick?who=cody");
  await expect(page.locator("h2.title")).toHaveText("Find a game to play");
  await expect(page.locator("#pick-live-summary")).toContainText("Alex");
  await expect(page.locator("#pick-live-summary")).not.toContainText("Sam");
  await expect(page.locator('[data-pick-heart="codenames"]')).toHaveAttribute("aria-pressed", "false");
  expect(server.seen.voteEventIds).toContain("2027-01-18");
  await page.goto("/#/pick/results?who=cody");
  await expect(page.locator('[data-pick-slug="azul"] .pick-result-names')).toHaveText("Alex");
  await expect(page.locator('[data-pick-slug="codenames"]')).toHaveCount(0);
  await page.goto("/#/pick/results?who=cody&event=sunday-dec13");
  await expect(page).toHaveTitle("Game night results \u00b7 Board Game Quick");
  await expect(page.locator('[data-pick-slug="codenames"] .pick-result-names')).toHaveText("Sam");
  await expect(page.locator('[data-pick-slug="azul"]')).toHaveCount(0);
  await expect(page.locator("#pick-live-list")).not.toContainText("Alex");
});

test("a ninth game night heart is refused", async function ({ page }) {
  await freezePickerClock(page, "2026-12-04", "12:00");
  await page.goto("/#/pick?who=cody&event=sunday-dec13");
  await expect(page.locator("h2.title")).toHaveText("Sunday Game Night");
  const cards = await page.locator(".pick-card").evaluateAll(function (nodes) {
    return nodes.map(function (card) {
      return {
        slug: card.getAttribute("data-pick-slug"),
        name: (card.querySelector(".pick-name").textContent || "").trim()
      };
    });
  });
  expect(cards.length).toBeGreaterThan(8);
  await page.evaluate(function (list) {
    localStorage.setItem("bgq_picker_picks:sunday-dec13", JSON.stringify(list));
  }, cards.slice(0, 8).map(function (card) { return card.slug; }));
  await page.reload();
  await expect(page.getByRole("button", { name: "Save my hearts (8 of 8)", exact: true })).toBeVisible();
  const posts = server.seen.votePosts;
  const extra = cards[8];
  await clickHeart(page, "Save " + extra.name + " to your list");
  await expect(page.locator("#pick-share-status")).toHaveText("Pick up to 8 games.");
  await expect(page.locator('[data-pick-heart="' + extra.slug + '"]')).toHaveAttribute("aria-pressed", "false");
  expect(server.seen.votePosts).toBe(posts);
  const kept = await page.evaluate(function () {
    return {
      vacation: localStorage.getItem("bgq_picker_picks"),
      night: JSON.parse(localStorage.getItem("bgq_picker_picks:sunday-dec13") || "null").length
    };
  });
  expect(kept.vacation).toBeNull();
  expect(kept.night).toBe(8);
});

test("game night shows voting closed and does not allow Save", async function ({ page }) {
  backend.setNow(etMillis("2026-12-13", "14:00"));
  await freezePickerClock(page, "2026-12-13", "14:00");
  await page.addInitScript(function () {
    localStorage.setItem("bgq_picker_picks:sunday-dec13", JSON.stringify(["azul"]));
  });
  await page.goto("/#/pick?who=cody&event=sunday-dec13");
  await expect(page.locator("h2.title")).toHaveText("Sunday Game Night");
  await expect(page.locator("#pick-vote-closed")).toHaveText("Voting closed at 2:00 PM ET");
  await expect(page.locator("#pick-save")).toBeHidden();
  expect(server.seen.votePosts).toBe(0);
  expect(server.seen.voteEventIds).toContain("2026-12-13");
  await clickHeart(page, "Save Codenames to your list");
  await expect(page.locator("#pick-save")).toBeHidden();
  expect(server.seen.votePosts).toBe(0);
});

async function delayPickerVote(page) {
  await page.route("**/data/picker-vote.json", async function (route) {
    await new Promise(function (resolve) { setTimeout(resolve, 3000); });
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "cache-control": "no-store" },
      body: fs.readFileSync(path.join(root, "data/picker-vote.json"), "utf8")
    });
  });
}

function waitForPickerVote(page) {
  return page.waitForResponse(function (response) {
    return response.url().indexOf("/data/picker-vote.json") !== -1;
  });
}

async function settlePickerVote() {
  await new Promise(function (resolve) { setTimeout(resolve, 250); });
}

test("a late game night results load does not retitle vacation results", async function ({ page }) {
  await delayPickerVote(page);
  const configReady = waitForPickerVote(page);
  await page.goto("/#/pick/results?who=cody&event=sunday-dec13");
  await expect(page.locator("#pick-page .pick-lead")).toHaveText("Loading\u2026");
  await page.evaluate(function () {
    window.location.hash = "#/pick/results?who=cody";
  });
  await expect(page).toHaveURL(/#\/pick\/results\?who=cody$/);
  await expect(page).toHaveTitle("Vote results \u00b7 Board Game Quick");
  await expect(page.locator("h2.title")).toHaveText("Vote results");
  await configReady;
  await settlePickerVote();
  await expect(page).toHaveURL(/#\/pick\/results\?who=cody$/);
  await expect(page).not.toHaveURL(/event=/);
  await expect(page).toHaveTitle("Vote results \u00b7 Board Game Quick");
  await expect(page.locator("h2.title")).toHaveText("Vote results");
});

test("a late game night picker load does not pull the url off results", async function ({ page }) {
  await delayPickerVote(page);
  const configReady = waitForPickerVote(page);
  await page.goto("/#/pick?who=cody&event=sunday-dec13");
  await expect(page.locator("#pick-page .pick-lead")).toHaveText("Loading\u2026");
  await page.evaluate(function () {
    window.location.hash = "#/pick/results?who=cody&event=sunday-dec13";
  });
  await expect(page).toHaveURL(/#\/pick\/results\?who=cody&event=sunday-dec13$/);
  await configReady;
  await settlePickerVote();
  await expect(page).toHaveURL(/#\/pick\/results\?who=cody&event=sunday-dec13$/);
  await expect(page).not.toHaveURL(/#\/pick\?/);
  await expect(page).toHaveTitle("Game night results \u00b7 Board Game Quick");
  await expect(page.locator("h2.title")).toHaveText("Vote results");
  await expect(page.locator("#pick-results")).toHaveCount(1);
});
