import fs from "fs";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { expect, test } from "@playwright/test";
import { createBackend } from "./gameday-harness.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const stubDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "fixtures/firebase-stub");
const OWN_EMAIL = "me@example.test";

function stub(extra) {
  return Object.assign({
    user: null,
    nextUser: null,
    allowlist: null,
    profile: null,
    shelves: {},
    stats: {},
    giftLists: {},
    giftClaims: {},
    voteEvents: {},
    errors: {},
    log: []
  }, extra || {});
}

function approvedUser() {
  return {
    uid: "user-1",
    email: OWN_EMAIL,
    emailVerified: true,
    displayName: "Mina Example"
  };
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

function restBody(fields) {
  function value(item) {
    if (typeof item === "string") return { stringValue: item };
    if (typeof item === "boolean") return { booleanValue: item };
    if (typeof item === "number") return { integerValue: String(item) };
    if (Array.isArray(item)) return { arrayValue: { values: item.map(value) } };
    if (item && typeof item === "object") {
      const nested = {};
      Object.keys(item).forEach(function (key) { nested[key] = value(item[key]); });
      return { mapValue: { fields: nested } };
    }
    return { nullValue: null };
  }
  const out = {};
  Object.keys(fields).forEach(function (key) { out[key] = value(fields[key]); });
  return JSON.stringify({ fields: out });
}

async function prepareAccount(page, initial) {
  const leaks = [];
  page.__leaks = leaks;
  page.__errors = [];
  page.on("pageerror", function (err) { page.__errors.push(String(err)); });
  await page.addInitScript(function (state) { window.__fbStub = state; }, initial);
  await page.addInitScript(function () { localStorage.setItem("bgq-auth-hint", "1"); });
  await page.route("**/*script.google.com/**", function (route) { return route.abort(); });
  await page.route("**/*script.googleusercontent.com/**", function (route) { return route.abort(); });
  await page.route(/https:\/\/firestore\.googleapis\.com\//, function (route) {
    leaks.push(route.request().url());
    return route.abort();
  });
  await page.route(/https:\/\/(?!fonts\.)(?:[^/]+\.)?googleapis\.com\//, function (route) {
    leaks.push(route.request().url());
    return route.abort();
  });
  await page.route(/https:\/\/(?:[^/]+\.)?gstatic\.com\//, function (route) {
    const url = route.request().url();
    const name = url.split("?")[0].split("/").pop();
    if (name === "firebase-app.js" || name === "firebase-auth.js" || name === "firebase-firestore.js") {
      return route.fulfill({
        status: 200,
        contentType: "text/javascript; charset=utf-8",
        body: fs.readFileSync(path.join(stubDir, name), "utf8")
      });
    }
    leaks.push(url);
    return route.abort();
  });
}

function logOf(page, fn) {
  return page.evaluate(function (name) {
    return (window.__fbStub.log || []).filter(function (entry) { return entry.fn === name; });
  }, fn);
}

async function setDate(page, value) {
  await page.locator("#vote-date").evaluate(function (el, next) {
    el.value = next;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }, value);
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
      if (url.searchParams.get("view") === "votes") {
        seen.voteGets += 1;
        seen.voteEventIds.push(eventId);
      }
      res.writeHead(200, cors);
      res.end(JSON.stringify(backend.getVotes(eventId)));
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
          seen.voteEventIds.push(body.eventId || "");
        }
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

async function installVoteMock(page) {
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

test.beforeAll(async function () {
  backend = createBackend();
  server = await listen();
  execUrl = "http://127.0.0.1:" + server.address().port + "/exec";
});

test.afterAll(async function () {
  if (server) await new Promise(function (resolve) { server.close(resolve); });
});

test.beforeEach(async function () {
  backend.reset();
  backend.setNow(etMillis("2026-12-09", "10:00"));
  server.seen.voteGets = 0;
  server.seen.votePosts = 0;
  server.seen.live = [];
  server.seen.lastVote = null;
  server.seen.voteEventIds = [];
});

test.afterEach(async function ({ page }) {
  expect(page.__errors || []).toEqual([]);
  expect(page.__leaks || []).toEqual([]);
  expect(server.seen.live).toEqual([]);
});

test("a non-owner sees only the neutral line", async function ({ page }) {
  test.setTimeout(60000);
  await page.clock.install({ time: new Date(etMillis("2026-12-09", "10:00")) });
  await prepareAccount(page, stub({
    user: approvedUser(),
    allowlist: { approved: true, firstName: "Mina" },
    profile: { firstName: "Mina" }
  }));
  await page.goto("/#/vote-builder");
  await expect(page.locator("#vote-builder-gate")).toHaveText("This page is only for the site owner. Sign in from the account button.");
  await expect(page.locator("#vote-title")).toHaveCount(0);
  await expect(page.locator("#vote-save")).toHaveCount(0);
  await expect(page.locator(".all-games-bar")).not.toContainText("Vote builder");
  await expect(page).toHaveTitle("Vote builder · Board Game Quick");
  const reads = (await logOf(page, "getDoc")).concat(await logOf(page, "getDocs")).concat(await logOf(page, "setDoc"));
  expect(reads.filter(function (entry) { return entry.col === "voteEvents" || (entry.path || "").indexOf("voteEvents") !== -1; })).toEqual([]);
});

test("the owner can build, edit, close, and reopen a page", async function ({ page }) {
  test.setTimeout(120000);
  await page.clock.install({ time: new Date(etMillis("2026-12-09", "10:00")) });
  await prepareAccount(page, stub({
    user: approvedUser(),
    allowlist: { approved: true, firstName: "Mina", owner: true },
    profile: { firstName: "Mina" }
  }));
  await page.goto("/#/vote-builder");
  await expect(page.locator("#vote-fixed")).toContainText("Sunday Game Night");
  await expect(page.locator("#vote-pages-empty")).toHaveText("You have no vote pages yet.");
  await expect(page.getByText("Up to 40 people can vote.")).toBeVisible();
  await expect(page.getByText("Preorders are left out.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Cody\u2019s games" })).toHaveAttribute("aria-pressed", "true");
  const listed = await logOf(page, "getDocs");
  expect(listed.some(function (entry) { return entry.col === "voteEvents" && entry.orderField === "eventId" && entry.orderDir === "desc" && entry.limit === 100; })).toBe(true);

  await page.getByRole("button", { name: "4 players", exact: true }).click();
  await expect(page.locator("#vote-match-count")).not.toHaveText("0 games match");
  const remove = page.locator("#vote-pool button").first();
  await expect(remove).toBeVisible();
  const removedName = await remove.getAttribute("aria-label");
  await remove.click();
  await page.locator("#vote-removed summary").click();
  await page.getByRole("button", { name: removedName.replace("Remove ", "Add back ") }).click();
  await expect(page.locator("#vote-removed-summary")).toHaveText("Removed (0)");

  await setDate(page, "2026-12-20");
  await expect(page.locator("#vote-close-note")).toContainText("2:00 PM ET");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator("#vote-share")).toHaveValue(/#\/pick\?who=cody&event=night-2026-12-20$/);
  await expect(page.locator("#vote-results")).toHaveValue(/#\/pick\/results\?who=cody&event=night-2026-12-20$/);
  await expect(page.locator("#vote-until")).toContainText("Friends can vote until 2:00 PM ET on December 20, 2026.");
  const created = (await logOf(page, "setDoc")).filter(function (entry) { return entry.col === "voteEvents"; });
  expect(created[0].id).toBe("night-2026-12-20");
  expect(created[0].data.eventId).toBe("2026-12-20");
  expect(created[0].data.picksMax).toBeGreaterThanOrEqual(1);
  expect(created[0].data.picksMax).toBeLessThanOrEqual(8);
  expect(created[0].data.slugs.length).toBeGreaterThan(0);
  expect(created[0].data.closed).toBe(false);

  await expect(page.locator("#vote-save")).toBeEnabled();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(page.locator("#vote-date")).toBeDisabled();
  await expect(page.locator("#vote-date")).toHaveValue("2026-12-20");
  await expect(page.locator("#vote-hearts-note")).toHaveText("Votes already above this number stay counted.");
  await page.locator("#vote-title").fill("Winter Table");
  await expect(page.locator("#vote-save")).toBeEnabled();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator("#vote-share")).toHaveValue(/event=night-2026-12-20$/);
  await expect(page.locator("#vote-save")).toBeEnabled();
  const edited = (await logOf(page, "setDoc")).filter(function (entry) { return entry.col === "voteEvents" && entry.data && entry.data.title === "Winter Table"; });
  expect(edited.length).toBeGreaterThan(0);
  expect(edited[0].data.eventId).toBe("2026-12-20");
  expect(edited[0].id).toBe("night-2026-12-20");

  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.locator(".vote-page-status")).toHaveText("Closed");
  await page.getByRole("button", { name: "Reopen", exact: true }).click();
  await expect(page.locator(".vote-page-status")).toHaveText("Open");
});

test("a second save keeps the stored createdAt", async function ({ page }) {
  test.setTimeout(120000);
  await page.clock.install({ time: new Date(etMillis("2026-12-09", "10:00")) });
  await prepareAccount(page, stub({
    user: approvedUser(),
    allowlist: { approved: true, firstName: "Mina", owner: true },
    profile: { firstName: "Mina" }
  }));
  await page.goto("/#/vote-builder");
  await expect(page.locator("#vote-fixed")).toContainText("Sunday Game Night");
  await setDate(page, "2026-12-20");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator("#vote-status")).toHaveText("Saved.");
  await expect(page.locator("#vote-save")).toBeEnabled();
  await expect(page.locator(".vote-page-status")).toHaveText("Open");
  const stored = { seconds: 1733760000, nanoseconds: 25 };
  await page.evaluate(function (stamp) {
    window.__fbStub.voteEvents["night-2026-12-20"].createdAt = stamp;
  }, stored);
  await page.locator("#vote-title").fill("Second Save");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator("#vote-status")).toHaveText("Saved.");
  await expect(page.locator("#vote-save")).toBeEnabled();
  const writes = (await logOf(page, "setDoc")).filter(function (entry) { return entry.col === "voteEvents"; });
  expect(writes.length).toBe(2);
  expect(writes[0].data.createdAt._serverTimestamp).toBe(true);
  expect(writes[1].data.createdAt).toEqual(stored);
  expect(writes[1].data.createdAt._serverTimestamp).toBeUndefined();
  expect(writes[1].data.title).toBe("Second Save");
  expect(writes[1].data.eventId).toBe("2026-12-20");
});

test("editing a closed page stays closed", async function ({ page }) {
  test.setTimeout(120000);
  await page.clock.install({ time: new Date(etMillis("2026-12-09", "10:00")) });
  await prepareAccount(page, stub({
    user: approvedUser(),
    allowlist: { approved: true, firstName: "Mina", owner: true },
    profile: { firstName: "Mina" }
  }));
  await page.goto("/#/vote-builder");
  await expect(page.locator("#vote-fixed")).toContainText("Sunday Game Night");
  await setDate(page, "2026-12-20");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator("#vote-save")).toBeEnabled();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.locator(".vote-page-status")).toHaveText("Closed");
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.locator("#vote-title").fill("Still Closed");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator("#vote-status")).toHaveText("Saved.");
  await expect(page.locator("#vote-save")).toBeEnabled();
  await expect(page.locator(".vote-page-status")).toHaveText("Closed");
  const writes = (await logOf(page, "setDoc")).filter(function (entry) { return entry.col === "voteEvents"; });
  const edited = writes[writes.length - 1];
  expect(edited.data.title).toBe("Still Closed");
  expect(edited.data.closed).toBe(true);
  expect(edited.data.eventId).toBe("2026-12-20");
});

test("taken dates, a late date, nine hearts, and a late close are refused", async function ({ page }) {
  test.setTimeout(120000);
  await page.clock.install({ time: new Date(etMillis("2026-12-09", "10:00")) });
  await prepareAccount(page, stub({
    user: approvedUser(),
    allowlist: { approved: true, firstName: "Mina", owner: true },
    profile: { firstName: "Mina" },
    voteEvents: {
      "night-2026-12-20": {
        eventId: "2026-12-20",
        title: "Game Night",
        picksMax: 8,
        slugs: ["azul"],
        closed: false,
        createdAt: { _serverTimestamp: true },
        updatedAt: { _serverTimestamp: true }
      }
    }
  }));
  await page.goto("/#/vote-builder");
  await expect(page.locator("#vote-fixed")).toContainText("Vacation");
  await setDate(page, "2026-12-20");
  await expect(page.locator("#vote-date-error")).toContainText("already has a vote page");
  await setDate(page, "2026-12-19");
  await expect(page.locator("#vote-date-error")).toContainText("Game Day");
  await setDate(page, "2027-01-18");
  await expect(page.locator("#vote-date-error")).toContainText("saved in the code");
  await setDate(page, "2026-12-13");
  await expect(page.locator("#vote-date-error")).toContainText("saved in the code");
  await setDate(page, "2027-01-24");
  await expect(page.locator("#vote-date-error")).toContainText("through");
  await page.locator("#vote-hearts").evaluate(function (el) {
    el.value = "9";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await expect(page.locator("#vote-hearts-error")).toContainText("1 to 8");
  await setDate(page, "2026-12-21");
  await page.locator("#vote-hearts").evaluate(function (el) {
    el.value = "8";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.getByRole("radio", { name: "Close earlier" }).check();
  await page.locator("#vote-close-time").fill("15:00");
  await expect(page.locator("#vote-close-error")).toContainText("2:00 PM ET");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  expect(await logOf(page, "setDoc")).toEqual([]);
});

async function openNight(page, hash, doc, mode) {
  const hits = [];
  page.__firestore = hits;
  await page.addInitScript(function () {
    localStorage.setItem("bgq_picker_picks", JSON.stringify(["azul"]));
    localStorage.setItem("bgq_picker_picks:sunday-dec13", JSON.stringify(["catan"]));
  });
  await installVoteMock(page);
  await page.context().route(/firestore\.googleapis\.com/, async function (route) {
    const url = route.request().url();
    hits.push(url);
    if (mode === "error") return route.abort();
    if (mode === "missing" || url.indexOf("/voteEvents/night-2026-12-20") === -1) {
      return route.fulfill({ status: 404, contentType: "application/json", body: "{}" });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: restBody(doc)
    });
  });
  await page.clock.install({ time: new Date(etMillis("2026-12-09", "10:00")) });
  await page.goto(hash);
  return hits;
}

test("a guest vote page uses the saved title, pool, and hearts cap", async function ({ page }) {
  test.setTimeout(120000);
  const hits = await openNight(page, "/#/pick?who=cody&event=night-2026-12-20", {
    eventId: "2026-12-20",
    title: "Game Night",
    picksMax: 1,
    slugs: ["azul", "catan"],
    closed: false
  });
  await expect(page.locator("h2.title")).toHaveText("Game Night");
  await expect(page).toHaveTitle("Game Night · Board Game Quick");
  await expect(page.locator("#pick-lead")).toContainText("Pick up to 1");
  await expect(page.locator('[data-pick-slug="azul"]')).toHaveCount(1);
  await expect(page.locator('[data-pick-slug="catan"]')).toHaveCount(1);
  await expect(page.locator('[data-pick-slug="gloomhaven"]')).toHaveCount(0);
  await expect(page.locator("#pick-who-label")).toHaveCount(0);
  expect(hits.some(function (url) { return url.indexOf("/voteEvents/night-2026-12-20") !== -1; })).toBe(true);
  const before = hits.length;
  await page.locator("#pick-voter-name").fill("Sam");
  await page.getByRole("button", { name: "Save Azul to your list" }).click();
  await page.getByRole("button", { name: "Save Catan to your list" }).click();
  await expect(page.locator("#pick-share-status")).toHaveText("Pick up to 1 games.");
  await page.getByRole("button", { name: "Save my hearts (1 of 1)", exact: true }).click();
  await expect(page.locator("#pick-share-status")).toHaveText("Saved.");
  expect(server.seen.lastVote.eventId).toBe("2026-12-20");
  expect(server.seen.lastVote.picks).toEqual(["azul"]);
  expect(server.seen.voteEventIds).not.toContain("2027-01-18");
  expect(server.seen.voteEventIds).not.toContain("2026-12-13");
  const drafts = await page.evaluate(function () {
    return {
      vacation: localStorage.getItem("bgq_picker_picks"),
      sunday: localStorage.getItem("bgq_picker_picks:sunday-dec13"),
      night: localStorage.getItem("bgq_picker_picks:night-2026-12-20")
    };
  });
  expect(JSON.parse(drafts.vacation)).toEqual(["azul"]);
  expect(JSON.parse(drafts.sunday)).toEqual(["catan"]);
  expect(JSON.parse(drafts.night)).toContain("azul");
  await page.locator("#pick-results-link").click();
  await expect(page).toHaveTitle("Game Night results · Board Game Quick");
  await expect(page.locator("h2.title")).toHaveText("Game Night results");
  await expect.poll(function () { return hits.length; }).toBeGreaterThan(before);
  await page.goto("/#/pick?who=cody&event=sunday-dec13");
  await expect(page.locator("h2.title")).toHaveText("Sunday Game Night");
  await expect(page).toHaveTitle("Sunday Game Night · Board Game Quick");
  const afterSunday = hits.length;
  await page.goto("/#/pick?who=cody");
  await expect(page.locator("h2.title")).toHaveText("Find a game to play");
  expect(hits.length).toBe(afterSunday);
  expect(server.seen.voteEventIds).toContain("2027-01-18");
});

test("a missing vote page and a failed load do not show another night's votes", async function ({ page }) {
  test.setTimeout(90000);
  backend.post({
    op: "vote",
    eventId: "2027-01-18",
    id: "1".padStart(32, "0"),
    editKey: "2".padStart(32, "0"),
    name: "Alex",
    picks: ["azul"]
  });
  const missing = await openNight(page, "/#/pick?who=cody&event=night-2026-12-20", {}, "missing");
  await expect(page.locator("#pick-page")).toContainText("This game night link isn't active.");
  await expect(page.locator("#pick-page")).not.toContainText("Alex");
  expect(server.seen.voteGets).toBe(0);
  expect(missing.length).toBeGreaterThan(0);

  const bad = [];
  await page.context().unroute(/firestore\.googleapis\.com/);
  await page.context().route(/firestore\.googleapis\.com/, function (route) {
    bad.push(route.request().url());
    return route.abort();
  });
  await page.goto("/#/pick?who=cody&event=night-nope");
  await expect(page.locator("#pick-page")).toContainText("This game night link isn't active.");
  expect(bad).toEqual([]);
  expect(server.seen.voteGets).toBe(0);

  await page.goto("/#/pick?who=cody&event=night-2026-12-21");
  await expect(page.locator("#pick-page")).toContainText("Couldn't load this vote page. Check your connection and try again.");
  await expect(page.locator("#pick-vote-retry")).toBeVisible();
  await expect(page.locator("#pick-page")).not.toContainText("Alex");
  expect(server.seen.voteGets).toBe(0);
  expect(server.seen.voteEventIds).not.toContain("2027-01-18");
});

test("a closed page and an earlier close block save and keep results readable", async function ({ page }) {
  test.setTimeout(120000);
  backend.post({
    op: "vote",
    eventId: "2026-12-20",
    id: "3".padStart(32, "0"),
    editKey: "4".padStart(32, "0"),
    name: "Sam",
    picks: ["azul"]
  });
  await openNight(page, "/#/pick?who=cody&event=night-2026-12-20", {
    eventId: "2026-12-20",
    title: "Game Night",
    picksMax: 8,
    slugs: ["azul", "catan"],
    closed: true
  });
  await expect(page.locator("#pick-vote-closed")).toHaveText("Voting has closed.");
  await expect(page.locator("#pick-save")).toBeHidden();
  await page.locator("#pick-results-link").click();
  await expect(page.locator(".pick-result")).toContainText("Sam");
  await expect(page.locator("#pick-live-list")).toContainText("Azul");

  await page.clock.setFixedTime(new Date(etMillis("2026-12-20", "12:30")));
  backend.setNow(etMillis("2026-12-20", "12:30"));
  await page.context().unroute(/firestore\.googleapis\.com/);
  await page.context().route(/firestore\.googleapis\.com/, function (route) {
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: restBody({
        eventId: "2026-12-20",
        title: "Game Night",
        picksMax: 8,
        slugs: ["azul", "catan"],
        closed: false,
        closesAt: "2026-12-20T12:00"
      })
    });
  });
  await page.goto("/#/pick?who=cody&event=night-2026-12-20");
  await expect(page.locator("#pick-save")).toBeHidden();
  await expect(page.locator("#pick-vote-closed")).toBeVisible();
  await page.goto("/#/pick/results?who=cody&event=night-2026-12-20");
  await expect(page.locator(".pick-result")).toContainText("Sam");
});

function poolLink(page, slug) {
  return page.locator('#vote-pool a[href="/game/' + slug + '/"]');
}

async function ownerPage(page, extra) {
  await page.clock.install({ time: new Date(etMillis("2026-12-09", "10:00")) });
  await prepareAccount(page, stub(Object.assign({
    user: approvedUser(),
    allowlist: { approved: true, firstName: "Mina", owner: true },
    profile: { firstName: "Mina" }
  }, extra || {})));
  await page.goto("/#/vote-builder");
  await expect(page.getByRole("button", { name: "Cody\u2019s games" })).toHaveAttribute("aria-pressed", "true");
}

test("each filter can select more than one option", async function ({ page }) {
  test.setTimeout(120000);
  await ownerPage(page);
  const under = page.getByRole("button", { name: "Under 30 minutes", exact: true });
  const hour = page.getByRole("button", { name: "About an hour, 30 to 60 minutes", exact: true });
  const duel = page.getByRole("button", { name: "Two-player duel", exact: true });
  await under.click();
  await expect(under).toHaveAttribute("aria-pressed", "true");
  await expect(poolLink(page, "codenames")).toHaveCount(1);
  await expect(poolLink(page, "ark-nova")).toHaveCount(0);
  await hour.click();
  await expect(hour).toHaveAttribute("aria-pressed", "true");
  await expect(poolLink(page, "codenames")).toHaveCount(1);
  await expect(poolLink(page, "jaipur")).toHaveCount(1);
  await expect(poolLink(page, "ark-nova")).toHaveCount(0);
  const chip = await under.boundingBox();
  expect(chip.height).toBeGreaterThanOrEqual(44);
  await under.click();
  await hour.click();
  await expect(under).toHaveAttribute("aria-pressed", "false");
  await expect(hour).toHaveAttribute("aria-pressed", "false");
  await expect(poolLink(page, "ark-nova")).toHaveCount(1);
  await expect(page.locator("#vote-pool-note")).toHaveText("Filters changed. Games you removed stay out, and games you added stay in.");

  await under.click();
  await hour.click();
  await duel.click();
  await expect(poolLink(page, "jaipur")).toHaveCount(1);
  await expect(poolLink(page, "codenames")).toHaveCount(0);
  await duel.click();
  await expect(poolLink(page, "codenames")).toHaveCount(1);

  const best = page.getByRole("button", { name: "Best at this count", exact: true });
  await expect(best).toBeDisabled();
  await page.getByRole("button", { name: "2 players", exact: true }).click();
  await expect(best).toBeEnabled();
  await best.click();
  await expect(best).toHaveAttribute("aria-pressed", "true");
  await expect(poolLink(page, "jaipur")).toHaveCount(1);
  await expect(poolLink(page, "catan")).toHaveCount(0);
  await page.getByRole("button", { name: "4 players", exact: true }).click();
  await expect(poolLink(page, "jaipur")).toHaveCount(1);
  await expect(poolLink(page, "catan")).toHaveCount(1);
  await page.getByRole("button", { name: "2 players", exact: true }).click();
  await page.getByRole("button", { name: "4 players", exact: true }).click();
  await expect(best).toBeDisabled();
  await expect(best).toHaveAttribute("aria-pressed", "false");
});

test("whose games is the union of the checked owners", async function ({ page }) {
  test.setTimeout(120000);
  await ownerPage(page);
  const cody = page.getByRole("button", { name: "Cody\u2019s games" });
  const zeek = page.getByRole("button", { name: "Zeek\u2019s games" });
  await expect(zeek).toHaveAttribute("aria-pressed", "false");
  await expect(poolLink(page, "gloomhaven")).toHaveCount(0);
  await expect(poolLink(page, "azul")).toHaveCount(1);
  await expect(poolLink(page, "growing-grounds")).toHaveCount(0);
  await zeek.click();
  await expect(zeek).toHaveAttribute("aria-pressed", "true");
  await expect(poolLink(page, "gloomhaven")).toHaveCount(1);
  await expect(poolLink(page, "catan")).toHaveCount(1);
  await expect(poolLink(page, "growing-grounds")).toHaveCount(0);
  await page.getByRole("button", { name: "Heavy", exact: true }).click();
  await expect(poolLink(page, "gloomhaven")).toHaveCount(1);
  await expect(poolLink(page, "azul")).toHaveCount(0);
  await page.getByRole("button", { name: "Heavy", exact: true }).click();
  await cody.click();
  await expect(cody).toHaveAttribute("aria-pressed", "false");
  await expect(poolLink(page, "jaipur")).toHaveCount(0);
  await expect(poolLink(page, "gloomhaven")).toHaveCount(1);
  await zeek.click();
  await expect(zeek).toHaveAttribute("aria-pressed", "false");
  await expect(poolLink(page, "azul")).toHaveCount(1);
  await expect(poolLink(page, "gloomhaven")).toHaveCount(0);
  await expect(page.locator("#vote-match-count")).not.toHaveText("0 games match");
});

test("editing a saved page keeps a game Cody does not own", async function ({ page }) {
  test.setTimeout(120000);
  await ownerPage(page, {
    voteEvents: {
      "night-2026-12-21": {
        eventId: "2026-12-21",
        title: "Game Night",
        picksMax: 8,
        slugs: ["azul", "gloomhaven"],
        closed: false,
        createdAt: { _serverTimestamp: true },
        updatedAt: { _serverTimestamp: true }
      }
    }
  });
  await page.locator(".vote-page", { hasText: "2026-12-21" }).getByRole("button", { name: "Edit", exact: true }).click();
  await expect(page.getByRole("button", { name: "Cody\u2019s games" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Zeek\u2019s games" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Tim\u2019s games" })).toHaveAttribute("aria-pressed", "false");
  await expect(poolLink(page, "gloomhaven")).toHaveCount(1);
  await page.getByRole("button", { name: "4 players", exact: true }).click();
  await expect(page.locator("#vote-pool-note")).toHaveText("Filters changed. Games you removed stay out, and games you added stay in.");
  await expect(page.getByRole("button", { name: "Zeek\u2019s games" })).toHaveAttribute("aria-pressed", "true");
  await expect(poolLink(page, "gloomhaven")).toHaveCount(1);
});

test("removed and added games stay put when the filters change", async function ({ page }) {
  test.setTimeout(120000);
  await ownerPage(page, {
    voteEvents: {
      "night-2026-12-21": {
        eventId: "2026-12-21",
        title: "Game Night",
        picksMax: 8,
        slugs: ["jaipur", "ark-nova"],
        removed: ["codenames"],
        added: ["ark-nova"],
        criteria: { time: "under30" },
        closed: false,
        createdAt: { _serverTimestamp: true },
        updatedAt: { _serverTimestamp: true }
      }
    }
  });
  await page.locator(".vote-page", { hasText: "2026-12-21" }).getByRole("button", { name: "Edit", exact: true }).click();
  await expect(page.getByRole("button", { name: "Under 30 minutes", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#vote-removed-summary")).toHaveText("Removed (1)");
  await expect(page.locator("#vote-removed-list")).toContainText("Codenames");
  await expect(poolLink(page, "codenames")).toHaveCount(0);
  await expect(poolLink(page, "ark-nova")).toHaveCount(1);
  await page.getByRole("button", { name: "About an hour, 30 to 60 minutes", exact: true }).click();
  await page.getByRole("button", { name: "Under 30 minutes", exact: true }).click();
  await page.getByRole("button", { name: "Under 30 minutes", exact: true }).click();
  await expect(page.locator("#vote-pool-note")).toHaveText("Filters changed. Games you removed stay out, and games you added stay in.");
  await expect(page.locator("#vote-removed-summary")).toHaveText("Removed (1)");
  await expect(page.locator("#vote-removed-list")).toContainText("Codenames");
  await expect(poolLink(page, "codenames")).toHaveCount(0);
  await expect(poolLink(page, "ark-nova")).toHaveCount(1);
});

test("saved filters keep a string for one option and an array for several", async function ({ page }) {
  test.setTimeout(120000);
  await ownerPage(page, {
    voteEvents: {
      "night-2026-12-23": {
        eventId: "2026-12-23",
        title: "Old Night",
        picksMax: 8,
        slugs: ["azul"],
        criteria: { players: "4", time: "30-60", best: true },
        closed: false,
        createdAt: { _serverTimestamp: true },
        updatedAt: { _serverTimestamp: true }
      },
      "night-2026-12-24": {
        eventId: "2026-12-24",
        title: "New Night",
        picksMax: 8,
        slugs: ["azul"],
        criteria: { time: ["under30", "30-60"], difficulty: "easy" },
        closed: false,
        createdAt: { _serverTimestamp: true },
        updatedAt: { _serverTimestamp: true }
      }
    }
  });
  await page.locator(".vote-page", { hasText: "2026-12-23" }).getByRole("button", { name: "Edit", exact: true }).click();
  await expect(page.getByRole("button", { name: "4 players", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "About an hour, 30 to 60 minutes", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Best at this count", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.locator(".vote-page", { hasText: "2026-12-24" }).getByRole("button", { name: "Edit", exact: true }).click();
  await expect(page.getByRole("button", { name: "Under 30 minutes", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "About an hour, 30 to 60 minutes", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Easy", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "4 players", exact: true })).toHaveAttribute("aria-pressed", "false");
});

test("saving writes one option as a string and several as an array", async function ({ page }) {
  test.setTimeout(120000);
  await ownerPage(page);
  await setDate(page, "2026-12-22");
  await page.getByRole("button", { name: "Under 30 minutes", exact: true }).click();
  await page.getByRole("button", { name: "Zeek\u2019s games" }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator("#vote-status")).toHaveText("Saved.");
  const first = (await logOf(page, "setDoc")).filter(function (entry) { return entry.id === "night-2026-12-22"; });
  expect(first[0].data.criteria.time).toBe("under30");
  expect(first[0].data.criteria.owners).toBeUndefined();
  await page.getByRole("button", { name: "About an hour, 30 to 60 minutes", exact: true }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator("#vote-status")).toHaveText("Saved.");
  const second = (await logOf(page, "setDoc")).filter(function (entry) { return entry.id === "night-2026-12-22"; });
  expect(second[second.length - 1].data.criteria.time).toEqual(["under30", "30-60"]);
  expect(second[second.length - 1].data.criteria.owners).toBeUndefined();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(page.getByRole("button", { name: "Under 30 minutes", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "About an hour, 30 to 60 minutes", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("a saved page shows the share and results links", async function ({ page }) {
  test.setTimeout(120000);
  await page.addInitScript(function () {
    window.__shared = [];
    navigator.share = function (data) {
      window.__shared.push(data);
      return Promise.resolve();
    };
  });
  await ownerPage(page);
  await setDate(page, "2026-12-20");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator("#vote-status")).toHaveText("Saved.");
  const origin = new URL(page.url()).origin;
  const share = origin + "/#/pick?who=cody&event=night-2026-12-20";
  const results = origin + "/#/pick/results?who=cody&event=night-2026-12-20";
  await expect(page.locator("#vote-share")).toHaveValue(share);
  await expect(page.locator("#vote-results")).toHaveValue(results);
  await expect(page.locator(".vote-page .vote-link-share")).toHaveValue(share);
  await expect(page.locator(".vote-page .vote-link-results")).toHaveValue(results);
  await page.evaluate(function () {
    window.__copied = [];
    const clipboard = {
      writeText: function (text) {
        window.__copied.push(String(text));
        return Promise.resolve();
      }
    };
    try {
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: clipboard });
    } catch (err) {
      navigator.clipboard.writeText = clipboard.writeText;
    }
  });
  await page.locator("#vote-copy-share").click();
  await expect(page.locator("#vote-share-copied")).toHaveText("Copied");
  await page.locator("#vote-copy-results").click();
  await expect(page.locator("#vote-results-copied")).toHaveText("Copied");
  expect(await page.evaluate(function () { return window.__copied.slice(); })).toEqual([share, results]);
  await page.locator("#vote-do-share").click();
  expect(await page.evaluate(function () { return window.__shared.slice(); })).toEqual([{ title: "Game Night", url: share }]);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(page.locator("#vote-share")).toHaveValue(share);
  await expect(page.locator("#vote-results")).toHaveValue(results);
});

test("a guest vote page can show a game that is not Cody's", async function ({ page }) {
  test.setTimeout(120000);
  await openNight(page, "/#/pick?who=cody&event=night-2026-12-20", {
    eventId: "2026-12-20",
    title: "Game Night",
    picksMax: 8,
    slugs: ["azul", "gloomhaven", "growing-grounds"],
    closed: false
  });
  await expect(page.locator("h2.title")).toHaveText("Game Night");
  await expect(page.locator('[data-pick-slug="azul"]')).toHaveCount(1);
  await expect(page.locator('[data-pick-slug="gloomhaven"]')).toHaveCount(1);
  await expect(page.locator('[data-pick-slug="growing-grounds"]')).toHaveCount(0);
  await expect(page.locator('[data-pick-slug="catan"]')).toHaveCount(0);
  await expect(page.locator("#pick-who-label")).toHaveCount(0);
});

test("the worker does not handle a cross-origin firestore request", async function ({ page }) {
  test.setTimeout(90000);
  await page.context().route(/firestore\.googleapis\.com/, function (route) {
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ probe: "stub-body" })
    });
  });
  await page.goto("/#/");
  await page.waitForFunction(function () { return navigator.serviceWorker && navigator.serviceWorker.controller; });
  const body = await page.evaluate(async function () {
    const res = await fetch("https://firestore.googleapis.com/v1/projects/bgquick-5b632/databases/(default)/documents/voteEvents/night-2099-01-01?key=probe");
    return res.text();
  });
  expect(body).toContain("stub-body");
  expect(body).not.toContain("<html");
  const swText = await page.evaluate(async function () {
    const res = await fetch("./sw.js");
    return res.text();
  });
  const guardAt = swText.indexOf("if (url.origin !== self.location.origin) return;");
  const fetchAt = swText.indexOf('addEventListener("fetch"');
  expect(guardAt).toBeGreaterThan(fetchAt);
  expect(guardAt).toBeLessThan(swText.indexOf("respondWith", fetchAt));
});
