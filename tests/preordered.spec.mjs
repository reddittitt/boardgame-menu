import fs from "fs";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { expect, test } from "@playwright/test";
import { createBackend } from "./gameday-harness.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const artifacts = "/opt/cursor/artifacts";
const stubDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "fixtures/firebase-stub");
const PEOPLE = ["Cody", "Zeek", "Tim", "John", "Ryan", "Andrew"];
const CODY_ONLY = { slug: "jibber-jabble", id: 466909, name: "Jibber Jabble" };
const SHARED = { slug: "azul", id: 230802, name: "Azul" };
const GROUP_ONLY = { slug: "archduke", id: 332943, name: "Archduke" };
const FIXTURE_IDS = [CODY_ONLY.id, SHARED.id, GROUP_ONLY.id];

test.use({ serviceWorkers: "block" });

function slugify(value) {
  return String(value).toLowerCase().replace(/[:'"]/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function catalogGames() {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const jsonStart = html.indexOf('<script id="games-json"');
  const json = JSON.parse(html.slice(html.indexOf(">", jsonStart) + 1, html.indexOf("</script>", jsonStart)));
  const map = json.ownersByBggId || {};
  function ownersFor(id) {
    const row = map[String(id || "")];
    return Array.isArray(row) ? row.slice() : [];
  }
  return json.names.map(function (name) {
    const slug = slugify(name);
    const game = Object.assign({ name: name, slug: slug }, (json.enrich && json.enrich[slug]) || {});
    let gathered = ownersFor(game.bggId);
    if (String(game.bggId) === "13") gathered = gathered.concat(ownersFor("152959"));
    if (game.unowned !== true && (game.mine === true || (game.mine !== true && game.group !== true))) {
      if (!gathered.includes("Cody")) gathered.push("Cody");
    }
    game.owners = PEOPLE.filter(function (person) { return gathered.includes(person); });
    return game;
  }).filter(function (game) { return game.unowned !== true; });
}

const games = catalogGames();
function gameBySlug(slug) {
  return games.find(function (game) { return game.slug === slug; });
}
for (const row of [CODY_ONLY, SHARED, GROUP_ONLY]) {
  const game = gameBySlug(row.slug);
  if (!game || Number(game.bggId) !== row.id) throw new Error("fixture game missing: " + row.slug);
}

function inMine(game) {
  if (game.mine === true) return true;
  if (game.group === true) return false;
  return true;
}

async function waitForList(page) {
  await page.waitForFunction(function () {
    const count = document.getElementById("search-count");
    const grid = document.getElementById("game-grid");
    if (!count || !grid) return false;
    const text = count.textContent || "";
    const split = text.match(/(\d+)\s+owned,\s+(\d+)\s+preordered/);
    const match = text.match(/^(\d+)/);
    if (!split && !match) return false;
    const shown = split ? Number(split[1]) + Number(split[2]) : Number(match[1]);
    const cards = grid.querySelectorAll("a.card").length;
    const empty = grid.querySelector(".empty-note");
    return empty ? shown === 0 : cards === shown;
  });
}

async function fulfillPreordered(page, ids) {
  await page.unroute("**/data/preordered.json").catch(function () {});
  await page.route("**/data/preordered.json", async function (route) {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "cache-control": "no-store" },
      body: JSON.stringify({
        asOf: "2026-12-05",
        source: "BoardGameGeek collection, preordered flag (read-only)",
        ids: ids
      })
    });
  });
}

function card(page, slug) {
  return page.locator('#game-grid a.card[href="/game/' + slug + '/"]');
}

let backend;
let server;
let execUrl;

function listen() {
  const seen = { live: [] };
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
      res.writeHead(200, cors);
      res.end(JSON.stringify(votes ? backend.getVotes(eventId) : backend.get(eventId)));
      return;
    }
    if (req.method === "POST" && url.pathname === "/exec") {
      let raw = "";
      req.on("data", function (chunk) { raw += chunk; });
      req.on("end", function () {
        res.writeHead(200, cors);
        res.end(JSON.stringify(backend.handlePost({ postData: { contents: raw } })));
      });
      return;
    }
    res.writeHead(404, cors);
    res.end(JSON.stringify({ ok: false }));
  });
  srv.seen = seen;
  return new Promise(function (resolve) {
    srv.listen(0, "127.0.0.1", function () { resolve(srv); });
  });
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

async function installExec(page) {
  await page.route(/script\.google(usercontent)?\.com/i, function (route) {
    server.seen.live.push(route.request().method() + " " + route.request().url());
    return route.abort();
  });
  await page.route("**/data/game-days.json", async function (route) {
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

test.beforeAll(async function () {
  backend = createBackend();
  server = await listen();
  execUrl = "http://127.0.0.1:" + server.address().port + "/exec";
  fs.mkdirSync(artifacts, { recursive: true });
});

test.afterAll(async function () {
  if (server) await new Promise(function (resolve) { server.close(resolve); });
});

test.beforeEach(async function ({ page }) {
  backend.reset();
  backend.setNow(etMillis("2026-12-04", "12:00"));
  server.seen.live = [];
  await page.route(/script\.google(usercontent)?\.com/i, function (route) {
    server.seen.live.push(route.request().method() + " " + route.request().url());
    return route.abort();
  });
});

test.afterEach(function () {
  expect(server.seen.live).toEqual([]);
});

test("my games splits owned and preordered, and a shared game stays owned in the group", async function ({ page }) {
  await fulfillPreordered(page, FIXTURE_IDS);
  await page.goto("/#/?collection=mine");
  await waitForList(page);
  const mine = games.filter(inMine);
  const minePre = mine.filter(function (game) { return FIXTURE_IDS.includes(Number(game.bggId)); });
  await expect(page.locator("#catalog-owned-heading")).toContainText("Owned");
  await expect(page.locator("#catalog-owned-heading")).toContainText(String(mine.length - minePre.length));
  await expect(page.locator("#catalog-preordered-heading")).toContainText("Preordered");
  await expect(page.locator("#catalog-preordered-heading")).toContainText(String(minePre.length));
  await expect(page.locator("#search-count")).toHaveText((mine.length - minePre.length) + " owned, " + minePre.length + " preordered");
  await expect(page.locator(".catalog-preordered-note")).toHaveText("Ordered, not here yet. Status from BoardGameGeek, as of Dec 5.");
  await expect(page.locator('[data-catalog-section="preordered"] a.card[href="/game/jibber-jabble/"] .preordered-badge')).toHaveText("Preordered");
  await expect(page.locator('[data-catalog-section="preordered"] a.card[href="/game/azul/"]')).toHaveCount(1);
  await expect(page.locator('[data-catalog-section="owned"] a.card[href="/game/azul/"]')).toHaveCount(0);
  const overflow = await page.evaluate(function () {
    return document.documentElement.scrollWidth - document.documentElement.clientWidth;
  });
  expect(overflow).toBeLessThanOrEqual(1);

  await page.locator('.collection-filter button[data-collection="group"]').click();
  await waitForList(page);
  await expect(page.locator('[data-catalog-section="owned"] a.card[href="/game/azul/"]')).toHaveCount(1);
  await expect(page.locator('[data-catalog-section="preordered"] a.card[href="/game/azul/"]')).toHaveCount(0);
  await expect(page.locator('[data-catalog-section="owned"] a.card[href="/game/azul/"] .preordered-badge')).toHaveCount(0);
  await expect(page.locator('[data-catalog-section="preordered"] a.card[href="/game/archduke/"] .preordered-badge')).toHaveText("Preordered");
  await expect(card(page, "jibber-jabble")).toHaveCount(0);
});

test("an empty preordered file keeps today's grid", async function ({ page }) {
  await fulfillPreordered(page, []);
  await page.goto("/#/");
  await waitForList(page);
  await expect(page.locator("#catalog-owned-heading")).toHaveCount(0);
  await expect(page.locator("#catalog-preordered-heading")).toHaveCount(0);
  await expect(page.locator("#search-count")).toHaveText("787 games");
  await expect(page.locator("#game-grid.grid > a.card").first()).toBeVisible();
});

test("a preordered game page shows the badge and one sentence", async function ({ page }) {
  await fulfillPreordered(page, FIXTURE_IDS);
  await page.goto("/game/jibber-jabble/");
  await expect(page.locator("h2.title")).toHaveText("Jibber Jabble");
  await expect(page.locator(".title-row .preordered-badge")).toHaveText("Preordered");
  await expect(page.locator(".preordered-note")).toHaveText("Ordered, not here yet.");
  await expect(page.locator(".detail")).not.toContainText("View on publisher site");
  const overflow = await page.evaluate(function () {
    return document.documentElement.scrollWidth - document.documentElement.clientWidth;
  });
  expect(overflow).toBeLessThanOrEqual(1);
});

test("the picker offers a shared preorder only for the other owner", async function ({ page }) {
  await fulfillPreordered(page, FIXTURE_IDS);
  await installExec(page);
  await page.addInitScript(function (slug) {
    localStorage.setItem("bgq_picker_picks", JSON.stringify([slug]));
  }, CODY_ONLY.slug);
  await page.goto("/#/pick?who=cody");
  await expect(page.locator('[data-pick-slug="jibber-jabble"]')).toHaveCount(0);
  await expect(page.locator('[data-pick-slug="archduke"]')).toHaveCount(0);
  await expect(page.locator('[data-pick-slug="azul"]')).toHaveCount(0);
  await expect(page.locator('[data-pick-slug="just-one"]')).toHaveCount(1);
  await page.getByRole("button", { name: "Your list", exact: true }).click();
  await expect(page.locator('[data-pick-slug="jibber-jabble"]')).toHaveCount(1);

  backend.setNow(etMillis("2026-12-04", "12:00"));
  const saved = backend.post({
    op: "vote",
    eventId: "2027-01-18",
    id: hexId(4),
    editKey: hexId(804),
    name: "Sam",
    picks: [CODY_ONLY.slug]
  });
  expect(saved.ok).toBe(true);
  await page.goto("/#/pick/results?who=cody");
  await expect(page.locator('#pick-live-list [data-pick-slug="jibber-jabble"]')).toBeVisible();
  await expect(page.locator('#pick-live-list [data-pick-slug="jibber-jabble"] .pick-result-names')).toHaveText("Sam");

  await page.goto("/#/pick?who=cody,zeek");
  await expect(page.locator('[data-pick-slug="azul"]')).toHaveCount(1);
  await expect(page.locator('[data-pick-slug="jibber-jabble"]')).toHaveCount(0);
});

async function recordTonight(page) {
  await page.evaluate(function () {
    sessionStorage.removeItem("bgq_play_tonight");
    window.__tonight = [];
    var night = window.BGQuickNight;
    var orig = night.tonightPicks;
    night.tonightPicks = function (matches, packed) {
      window.__tonight = matches.map(function (game) { return game.slug; });
      return orig(matches, packed);
    };
  });
  await page.locator("#play-tonight-open").click();
  await page.locator('#play-tonight [data-facet="players"][data-value="4"]').click();
  await page.locator('#play-tonight [data-facet="time"][data-value="under30"]').click();
  return page.evaluate(function () { return window.__tonight; });
}

test("play tonight includes a short game until it is preordered", async function ({ page }) {
  await fulfillPreordered(page, []);
  await page.goto("/#/");
  await waitForList(page);
  const pool = await recordTonight(page);
  expect(pool).toContain("jibber-jabble");
  expect(pool).toContain("just-one");
});

test("play tonight and game night pools skip a cody-only preorder", async function ({ page }) {
  await fulfillPreordered(page, FIXTURE_IDS);
  await page.goto("/#/");
  await waitForList(page);
  const pool = await recordTonight(page);
  expect(pool).not.toContain("jibber-jabble");
  expect(pool).not.toContain("archduke");
  expect(pool).toContain("just-one");

  await page.goto("/#/night");
  await page.locator("#gn-search").fill("Jibber Jabble");
  await expect(page.locator("#gn-results")).toContainText("No games match that search.");
  await page.locator("#gn-search").fill("Azul");
  await expect(page.locator('#gn-results [data-add="azul"]')).toBeVisible();
  await page.getByRole("button", { name: "Cody’s games", exact: true }).click();
  await page.locator("#gn-search").fill("Azul");
  await expect(page.locator('#gn-results [data-add="azul"]')).toHaveCount(0);
  await page.getByRole("button", { name: "Zeek’s games", exact: true }).click();
  await page.locator("#gn-search").fill("Azul");
  await expect(page.locator('#gn-results [data-add="azul"]')).toBeVisible();
});

test("the game day ballot does not offer a preordered game that already has a heart", async function ({ page }) {
  await fulfillPreordered(page, FIXTURE_IDS);
  await installExec(page);
  backend.setNow(etMillis("2026-12-19", "10:00"));
  const saved = backend.post({
    op: "vote",
    eventId: "2026-12-19",
    id: hexId(9),
    editKey: hexId(809),
    name: "Sam",
    picks: [CODY_ONLY.slug, "azul"]
  });
  expect(saved.ok).toBe(true);
  await page.goto("/game-day.html?on=2026-12-18#vote");
  await expect(page.locator("#gd-vote-counts")).toContainText("Jibber Jabble");
  await page.locator("#gd-vote-search").fill("Jibber Jabble");
  await expect(page.locator('#gd-ballot [data-vote-heart="jibber-jabble"]')).toHaveCount(0);
  await expect(page.locator("#gd-vote-none")).toBeVisible();
  await page.locator("#gd-vote-search").fill("Azul");
  await expect(page.locator('#gd-ballot [data-vote-heart="azul"]')).toBeVisible();
});

test("a shelf seed skips cody's preorders and keeps another owner's copy", async function ({ page }) {
  test.setTimeout(60000);
  await page.addInitScript(function (state) { window.__fbStub = state; }, {
    user: { uid: "user-1", email: "me@example.test", emailVerified: true, displayName: "Cody Example" },
    nextUser: null,
    allowlist: { approved: true, firstName: "Cody" },
    profile: null,
    shelves: {},
    errors: {},
    log: [],
    otherEmail: "other@example.test"
  });
  await page.addInitScript(function () { localStorage.setItem("bgq-auth-hint", "1"); });
  await page.route(/https:\/\/(?:[^/]+\.)?gstatic\.com\//, function (route) {
    const name = route.request().url().split("?")[0].split("/").pop();
    if (name === "firebase-app.js" || name === "firebase-auth.js" || name === "firebase-firestore.js") {
      return route.fulfill({
        status: 200,
        contentType: "text/javascript; charset=utf-8",
        body: fs.readFileSync(path.join(stubDir, name), "utf8")
      });
    }
    return route.abort();
  });
  await fulfillPreordered(page, FIXTURE_IDS);
  await page.goto("/#/shelves");
  await page.getByRole("tab", { name: "My shelf" }).click();
  const dialog = new Promise(function (resolve) {
    page.once("dialog", async function (box) {
      resolve(box.message());
      await box.accept();
    });
  });
  await page.getByRole("button", { name: "Start from my Whose games list" }).click();
  await dialog;
  await expect(page.locator(".shelves-status")).toHaveText("Saved.");
  const saved = await page.evaluate(function () {
    return (window.__fbStub.log || []).filter(function (entry) { return entry.fn === "setDoc"; });
  });
  expect(saved[0].data.owned).not.toContain(CODY_ONLY.id);
  expect(saved[0].data.owned).not.toContain(SHARED.id);
  expect(saved[0].data.owned).not.toContain(GROUP_ONLY.id);
  expect(saved[0].data.owned).toContain(254640);
});

test("zeek's shelf still seeds a preorder he owns", async function ({ page }) {
  test.setTimeout(60000);
  await page.addInitScript(function (state) { window.__fbStub = state; }, {
    user: { uid: "user-2", email: "zeek@example.test", emailVerified: true, displayName: "Zeek Example" },
    nextUser: null,
    allowlist: { approved: true, firstName: "Zeek" },
    profile: null,
    shelves: {},
    errors: {},
    log: [],
    otherEmail: "other@example.test"
  });
  await page.addInitScript(function () { localStorage.setItem("bgq-auth-hint", "1"); });
  await page.route(/https:\/\/(?:[^/]+\.)?gstatic\.com\//, function (route) {
    const name = route.request().url().split("?")[0].split("/").pop();
    if (name === "firebase-app.js" || name === "firebase-auth.js" || name === "firebase-firestore.js") {
      return route.fulfill({
        status: 200,
        contentType: "text/javascript; charset=utf-8",
        body: fs.readFileSync(path.join(stubDir, name), "utf8")
      });
    }
    return route.abort();
  });
  await fulfillPreordered(page, FIXTURE_IDS);
  await page.goto("/#/shelves");
  await page.getByRole("tab", { name: "My shelf" }).click();
  page.once("dialog", function (box) { return box.accept(); });
  await page.getByRole("button", { name: "Start from my Whose games list" }).click();
  await expect(page.locator(".shelves-status")).toHaveText("Saved.");
  const saved = await page.evaluate(function () {
    return (window.__fbStub.log || []).filter(function (entry) { return entry.fn === "setDoc"; });
  });
  expect(saved[0].data.owned).toContain(SHARED.id);
  expect(saved[0].data.owned).not.toContain(CODY_ONLY.id);
});

test("a failed preordered fetch hides nothing and says so", async function ({ page }) {
  await page.route("**/data/preordered.json", function (route) { return route.abort(); });
  await page.goto("/#/?collection=mine");
  await waitForList(page);
  await expect(page.locator("#catalog-preordered-heading")).toHaveCount(0);
  await expect(page.locator("#search-count")).toHaveText("193 of my games");
  await expect(card(page, "jibber-jabble")).toHaveCount(1);
  await expect(page.locator("#preordered-status")).toHaveText("Preordered status couldn't load");
  await installExec(page);
  await page.goto("/#/pick?who=cody");
  await expect(page.locator("#pick-preordered-status")).toHaveText("Preordered status couldn't load");
  await expect(page.locator('[data-pick-slug="jibber-jabble"]')).toHaveCount(1);
  await expect(page.locator('[data-pick-slug="just-one"]')).toHaveCount(1);
});

test("screenshots of my games, a preordered page, and the picker note", async function ({ page }, testInfo) {
  await installExec(page);
  const width = testInfo.project.name === "phone" ? "390" : "1280";
  async function shot(name, theme) {
    await page.evaluate(function (value) {
      if (value) document.documentElement.setAttribute("data-theme", value);
      else document.documentElement.removeAttribute("data-theme");
    }, theme);
    await page.screenshot({ path: path.join(artifacts, name), fullPage: false });
  }
  await page.goto("/#/?collection=mine");
  await waitForList(page);
  await page.addStyleTag({ content: "#game-grid .card { content-visibility: visible; }" });
  await expect(page.locator("#catalog-preordered-heading")).toBeVisible();
  await expect(page.locator('[data-catalog-section="preordered"] .preordered-badge').first()).toBeVisible();
  await page.locator("#catalog-preordered-heading").evaluate(function (el) {
    var header = document.querySelector("header");
    var top = el.getBoundingClientRect().top + window.scrollY - ((header ? header.offsetHeight : 0) + 16);
    window.scrollTo(0, top > 0 ? top : 0);
  });
  await shot("preordered-my-games-" + width + "-light.png", "");
  await shot("preordered-my-games-" + width + "-dark.png", "dark");
  await page.goto("/game/growing-grounds/");
  await expect(page.locator(".title-row .preordered-badge")).toHaveText("Preordered");
  await shot("preordered-game-" + width + "-light.png", "");
  await shot("preordered-game-" + width + "-dark.png", "dark");
  await page.route("**/data/preordered.json", function (route) { return route.abort(); });
  await page.goto("/#/pick?who=cody");
  await expect(page.locator("#pick-preordered-status")).toHaveText("Preordered status couldn't load");
  await page.locator("#pick-preordered-status").evaluate(function (el) {
    el.scrollIntoView({ block: "center", inline: "nearest" });
  });
  await shot("preordered-picker-note-" + width + "-light.png", "");
  await shot("preordered-picker-note-" + width + "-dark.png", "dark");
});
