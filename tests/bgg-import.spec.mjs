import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { expect, test } from "@playwright/test";

const stubDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "fixtures/firebase-stub");
const shotDir = "/opt/cursor/artifacts";
const OWN_EMAIL = "me@example.test";
const OTHER_EMAIL = "other@example.test";
const NAME = ["zz", "imp", "991"].join("");

function stub(extra) {
  return Object.assign({
    user: null,
    nextUser: null,
    allowlist: null,
    profile: null,
    shelves: {},
    errors: {},
    log: [],
    otherEmail: OTHER_EMAIL
  }, extra || {});
}

function approvedUser(extra) {
  return Object.assign({
    uid: "user-1",
    email: OWN_EMAIL,
    emailVerified: true,
    displayName: "Mina Example"
  }, extra || {});
}

async function prepare(page, initial) {
  const leaks = [];
  const bggHits = [];
  const requests = [];
  const consoleText = [];
  const flags = { blockSdk: false };
  const state = { reply: function () { return { ok: false, code: "bgg_error", error: "SECRET_SERVER_TEXT" }; } };
  page.__leaks = leaks;
  page.__bggHits = bggHits;
  page.__requests = requests;
  page.__consoleText = consoleText;
  page.__importState = state;
  page.__errors = [];
  page.on("pageerror", function (err) { page.__errors.push(String(err)); });
  page.on("console", function (msg) { consoleText.push(msg.text()); });
  await page.addInitScript(function (seed) {
    window.__fbStub = seed;
    const orig = window.fetch;
    window.__importFetches = [];
    window.fetch = function (input, init) {
      const url = typeof input === "string" ? input : (input && input.url) || "";
      if (String(url).indexOf("action=bggcollection") !== -1) {
        window.__importFetches.push({
          url: String(url),
          method: init && init.method,
          credentials: init && init.credentials,
          cache: init && init.cache,
          headers: init && init.headers ? init.headers : null,
          at: Date.now()
        });
      }
      return orig.apply(this, arguments);
    };
  }, initial);
  await page.addInitScript(function () {
    localStorage.setItem("bgq-auth-hint", "1");
  });
  await page.route(/boardgamegeek\.com/i, function (route) {
    bggHits.push(route.request().url());
    return route.abort();
  });
  await page.route(/https:\/\/script\.google(?:usercontent)?\.com\//, function (route) {
    const url = route.request().url();
    if (!/\/macros\/s\/[^/]+\/exec/.test(url)) {
      leaks.push(url);
      return route.abort();
    }
    requests.push(url);
    const next = state.reply(url);
    if (next === "abort") return route.abort();
    if (next && next.raw) {
      return route.fulfill({ status: 200, contentType: "text/plain", body: String(next.raw) });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(next)
    });
  });
  await page.route(/https:\/\/fonts\.googleapis\.com\//, function (route) {
    return route.fulfill({ status: 200, contentType: "text/css; charset=utf-8", body: "" });
  });
  await page.route(/https:\/\/(?!fonts\.)(?:[^/]+\.)?googleapis\.com\//, function (route) {
    leaks.push(route.request().url());
    return route.abort();
  });
  await page.route(/https:\/\/(?:[^/]+\.)?firebaseapp\.com\//, function (route) {
    leaks.push(route.request().url());
    return route.abort();
  });
  await page.route(/https:\/\/accounts\.google\.com\//, function (route) {
    leaks.push(route.request().url());
    return route.abort();
  });
  await page.route(/https:\/\/apis\.google\.com\//, function (route) {
    leaks.push(route.request().url());
    return route.abort();
  });
  await page.route(/https:\/\/(?:[^/]+\.)?firebaseio\.com\//, function (route) {
    leaks.push(route.request().url());
    return route.abort();
  });
  await page.route(/https:\/\/(?:[^/]+\.)?gstatic\.com\//, function (route) {
    const url = route.request().url();
    if (url.indexOf("https://fonts.gstatic.com/") === 0) return route.abort();
    if (flags.blockSdk) return route.abort();
    const file = url.split("?")[0].split("/").pop();
    if (file === "firebase-app.js" || file === "firebase-auth.js" || file === "firebase-firestore.js") {
      return route.fulfill({
        status: 200,
        contentType: "text/javascript; charset=utf-8",
        body: fs.readFileSync(path.join(stubDir, file), "utf8")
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

async function openMine(page) {
  await page.goto("/#/shelves");
  await page.getByRole("tab", { name: "My shelf" }).click();
  await expect(page.locator("#bgg-import-name")).toBeVisible();
}

async function catalogSample(page) {
  return page.evaluate(function () {
    const raw = JSON.parse(document.getElementById("games-json").textContent);
    const rows = [];
    raw.names.forEach(function (name) {
      const slug = String(name).toLowerCase().replace(/[:'"]/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
      const game = raw.enrich[slug] || {};
      const id = Number(game.bggId);
      if (!id || id === 13 || game.unowned === true) return;
      rows.push({ bggId: id, name: name });
    });
    const catanSlug = "catan";
    const catan = raw.enrich[catanSlug] || {};
    return { rows: rows.slice(0, 6), catan: String(catan.name || "Catan") };
  });
}

async function storedBlob(page) {
  return page.evaluate(async function () {
    const cachesText = [];
    if (window.caches) {
      const names = await caches.keys();
      for (let i = 0; i < names.length; i++) {
        cachesText.push(names[i]);
        const cache = await caches.open(names[i]);
        const keys = await cache.keys();
        keys.forEach(function (req) { cachesText.push(req.url); });
      }
    }
    return {
      local: JSON.stringify(localStorage),
      session: JSON.stringify(sessionStorage),
      cookie: document.cookie,
      title: document.title,
      href: location.href,
      text: document.body.innerText,
      log: JSON.stringify(window.__fbStub && window.__fbStub.log || []),
      caches: cachesText.join("\n")
    };
  });
}

async function assertNameGone(page, name) {
  const blob = await storedBlob(page);
  ["local", "session", "cookie", "title", "href", "text", "log", "caches"].forEach(function (key) {
    expect(blob[key], key).not.toContain(name);
  });
  expect(page.__consoleText.join("\n")).not.toContain(name);
  await expect(page.locator("#bgg-import-name")).toHaveValue("");
}

test.afterEach(async function ({ page }) {
  expect(page.__leaks || []).toEqual([]);
  expect(page.__bggHits || []).toEqual([]);
  expect(page.__errors || []).toEqual([]);
});

test("import is only on your own shelf", async function ({ page }) {
  test.setTimeout(25000);
  await prepare(page, stub());
  await page.goto("/#/shelves");
  await expect(page.locator(".shelves-page")).toContainText("Shelves are for friends Cody has approved.");
  await expect(page.locator("#bgg-import-name")).toHaveCount(0);
});

test("a pending friend does not see the import", async function ({ page }) {
  test.setTimeout(25000);
  await prepare(page, stub({ user: approvedUser(), allowlist: null }));
  await page.goto("/#/shelves");
  await expect(page.locator(".shelves-page")).toContainText("Waiting for Cody to approve you.");
  await expect(page.locator("#bgg-import-name")).toHaveCount(0);
});

test("a friend's shelf has no import", async function ({ page }) {
  test.setTimeout(25000);
  await prepare(page, stub({
    user: approvedUser(),
    allowlist: { approved: true, firstName: "Mina" },
    shelves: {
      "user-1": { firstName: "Mina", owned: [173346], custom: [] },
      "user-9": { firstName: "Nia", owned: [230802], custom: ["Picnic game"] }
    }
  }));
  await page.goto("/#/shelves");
  await page.locator(".shelves-person").nth(1).click();
  await expect(page.locator(".shelves-detail-name")).toBeVisible();
  await expect(page.locator("#bgg-import-name")).toHaveCount(0);
  await expect(page.locator(".bgg-import")).toHaveCount(0);
});

test("preview counts a collection and merge writes once", async function ({ page }) {
  test.setTimeout(30000);
  const kept = 230802;
  await prepare(page, stub({
    user: approvedUser(),
    allowlist: { approved: true, firstName: "Mina" },
    shelves: {
      "user-1": { firstName: "Mina", owned: [kept], custom: ["Handmade game"] }
    }
  }));
  await openMine(page);
  await expect(page.locator(".bgg-import")).toContainText("Collection data from BoardGameGeek.");
  await expect(page.locator(".bgg-import")).toContainText("Your username isn't saved or shown.");
  const sample = await catalogSample(page);
  const picked = sample.rows.filter(function (row) { return row.bggId !== kept; }).slice(0, 5);
  expect(picked.length).toBe(5);
  const games = picked.map(function (row) { return { bggId: row.bggId, name: row.name }; });
  games.push({ bggId: 152959, name: "Settlers" });
  games.push({ bggId: 910001, name: "Quilt night" });
  games.push({ bggId: 910002, name: "Paper boats" });
  page.__importState.reply = function () {
    return { ok: true, status: "done", count: games.length, games: games, truncated: false, error: "SECRET_SERVER_TEXT" };
  };
  const before = await logOf(page, "updateDoc");
  await page.locator("#bgg-import-name").fill(NAME);
  await page.locator("#bgg-import-go").click();
  await expect(page.locator("#bgg-import-status")).toContainText("Found 8 games you own on BGG.");
  await expect(page.locator("#bgg-import-status")).toContainText("6 are on BGQuick (6 new to your shelf).");
  await expect(page.locator("#bgg-import-status")).toContainText("2 aren't on BGQuick yet (2 new).");
  await expect(page.locator("#bgg-import-status")).not.toContainText("won't fit");
  await expect(page.locator("#bgg-import-add")).toBeChecked();
  await expect(page.locator("#app")).not.toContainText("SECRET_SERVER_TEXT");
  expect(await logOf(page, "updateDoc")).toHaveLength(before.length);
  expect(await logOf(page, "setDoc")).toEqual([]);
  const fetches = await page.evaluate(function () { return window.__importFetches; });
  expect(fetches).toHaveLength(1);
  expect(fetches[0].method).toBe("GET");
  expect(fetches[0].credentials).toBe("omit");
  expect(fetches[0].cache).toBe("no-store");
  expect(fetches[0].headers).toBeNull();
  expect(fetches[0].url).toContain("action=bggcollection");
  expect(fetches[0].url).toContain("username=" + encodeURIComponent(NAME));
  expect(page.__requests).toHaveLength(1);
  await assertNameGone(page, NAME);
  if (test.info().project.name === "desktop") {
    fs.mkdirSync(shotDir, { recursive: true });
    await page.locator("#bgg-import-save").scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(shotDir, "bgg-import-preview.png") });
  }
  await page.evaluate(function () {
    window.__fbStub.hold = {
      updateDoc: new Promise(function (resolve) { window.__fbReleaseUpdate = resolve; })
    };
  });
  await page.locator("#bgg-import-save").click();
  await expect.poll(async function () { return (await logOf(page, "updateDoc")).length; }).toBe(1);
  await expect(page.locator(".shelves-status")).not.toHaveText("Saved.");
  const write = (await logOf(page, "updateDoc"))[0];
  expect(write.data.owned._op).toBe("arrayUnion");
  expect(write.data.owned.items).toHaveLength(6);
  expect(write.data.owned.items).toContain(13);
  picked.forEach(function (row) { expect(write.data.owned.items).toContain(row.bggId); });
  expect(write.data.custom._op).toBe("arrayUnion");
  expect(write.data.custom.items.slice().sort()).toEqual(["Paper boats", "Quilt night"]);
  expect(JSON.stringify(write)).not.toContain(NAME);
  await page.evaluate(function () { window.__fbReleaseUpdate(); });
  await expect(page.locator(".shelves-status")).toHaveText("Saved.");
  await expect(page.locator(".shelves-custom", { hasText: "Handmade game" })).toBeVisible();
  await expect(page.locator(".shelves-custom", { hasText: "Quilt night" })).toBeVisible();
  await expect(page.locator("#app")).toContainText(sample.catan);
  await assertNameGone(page, NAME);
});

test("replace asks before it removes hand-added games", async function ({ page }) {
  test.setTimeout(30000);
  await prepare(page, stub({
    user: approvedUser(),
    allowlist: { approved: true, firstName: "Mina" },
    shelves: {
      "user-1": { firstName: "Mina", owned: [230802], custom: ["Handmade game"] }
    }
  }));
  await openMine(page);
  const sample = await catalogSample(page);
  const picked = sample.rows.filter(function (row) { return row.bggId !== 230802; }).slice(0, 1);
  page.__importState.reply = function () {
    return {
      ok: true,
      status: "done",
      games: [{ bggId: picked[0].bggId, name: picked[0].name }, { bggId: 910003, name: "Paper boats" }]
    };
  };
  await page.locator("#bgg-import-name").fill(NAME);
  await page.locator("#bgg-import-go").click();
  await expect(page.locator("#bgg-import-status")).toContainText("Found 2 games");
  await page.locator("#bgg-import-replace").check();
  if (test.info().project.name === "desktop") {
    fs.mkdirSync(shotDir, { recursive: true });
    await page.locator("#bgg-import-save").scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(shotDir, "bgg-import-replace.png") });
  }
  const before = (await logOf(page, "updateDoc")).length;
  page.once("dialog", async function (dialog) {
    expect(dialog.message()).toBe("Replace my shelf with this list? This removes 2 games you added by hand.");
    await dialog.dismiss();
  });
  await page.locator("#bgg-import-save").click();
  expect(await logOf(page, "updateDoc")).toHaveLength(before);
  await expect(page.locator("#bgg-import-save")).toBeVisible();
  page.once("dialog", async function (dialog) {
    expect(dialog.message()).toContain("removes 2 games you added by hand");
    await dialog.accept();
  });
  await page.locator("#bgg-import-save").click();
  await expect(page.locator(".shelves-status")).toHaveText("Saved.");
  const writes = await logOf(page, "updateDoc");
  expect(writes).toHaveLength(1);
  expect(Array.isArray(writes[0].data.owned)).toBe(true);
  expect(writes[0].data.owned).toEqual([picked[0].bggId]);
  expect(writes[0].data.custom).toEqual(["Paper boats"]);
  await expect(page.locator(".shelves-custom", { hasText: "Handmade game" })).toHaveCount(0);
  await expect(page.locator("#app")).not.toContainText("Azul");
  await assertNameGone(page, NAME);
});

test("queued replies retry, then stop, and cancel leaves the page", async function ({ page }) {
  test.setTimeout(30000);
  await prepare(page, stub({
    user: approvedUser(),
    allowlist: { approved: true, firstName: "Mina" },
    shelves: { "user-1": { firstName: "Mina", owned: [], custom: [] } }
  }));
  await openMine(page);
  await page.clock.install();
  let queued = 0;
  page.__importState.reply = function () {
    queued += 1;
    if (queued < 3) return { ok: true, status: "queued", retryAfterSeconds: 5 };
    return { ok: true, status: "done", games: [{ bggId: 230802, name: "Azul" }] };
  };
  await page.locator("#bgg-import-name").fill(NAME);
  await page.locator("#bgg-import-go").click();
  await expect(page.locator("#bgg-import-status")).toHaveText("BGG is preparing your collection. Trying again in a few seconds...");
  if (test.info().project.name === "desktop") {
    fs.mkdirSync(shotDir, { recursive: true });
    await page.locator("#bgg-import-status").scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(shotDir, "bgg-import-queued.png") });
  }
  await page.clock.fastForward(5000);
  await expect.poll(function () { return page.__requests.length; }).toBe(2);
  await page.clock.fastForward(5000);
  await expect(page.locator("#bgg-import-status")).toContainText("Found 1 games you own on BGG.");
  const stamps = await page.evaluate(function () { return window.__importFetches.map(function (row) { return row.at; }); });
  expect(stamps).toHaveLength(3);
  expect(stamps[1] - stamps[0]).toBeGreaterThanOrEqual(5000);
  expect(stamps[2] - stamps[1]).toBeGreaterThanOrEqual(5000);
  await assertNameGone(page, NAME);
});

test("a queued collection stops after six tries and cancel stops it sooner", async function ({ page }) {
  test.setTimeout(30000);
  await prepare(page, stub({
    user: approvedUser(),
    allowlist: { approved: true, firstName: "Mina" },
    shelves: { "user-1": { firstName: "Mina", owned: [], custom: [] } }
  }));
  await openMine(page);
  await page.clock.install();
  page.__importState.reply = function () { return { ok: true, status: "queued", retryAfterSeconds: 5 }; };
  await page.locator("#bgg-import-name").fill(NAME);
  await page.locator("#bgg-import-go").click();
  await expect(page.locator("#bgg-import-status")).toContainText("preparing your collection");
  await page.locator("#bgg-import-cancel").click();
  const stopped = page.__requests.length;
  await page.clock.fastForward(30000);
  expect(page.__requests.length).toBe(stopped);
  await expect(page.locator("#bgg-import-status")).toHaveText("");
  await assertNameGone(page, NAME);

  await page.locator("#bgg-import-name").fill(NAME);
  await page.locator("#bgg-import-go").click();
  await expect(page.locator("#bgg-import-status")).toContainText("preparing your collection");
  for (let n = 0; n < 6; n++) await page.clock.fastForward(5000);
  await expect(page.locator("#bgg-import-status")).toHaveText("BGG is taking a while. Please try again in a minute.");
  const finished = page.__requests.length;
  await page.clock.fastForward(20000);
  expect(page.__requests.length).toBe(finished);
  expect(finished - stopped).toBe(6);
  await assertNameGone(page, NAME);
});

test("leaving shelves cancels a queued import", async function ({ page }) {
  test.setTimeout(30000);
  await prepare(page, stub({
    user: approvedUser(),
    allowlist: { approved: true, firstName: "Mina" },
    shelves: { "user-1": { firstName: "Mina", owned: [], custom: [] } }
  }));
  await openMine(page);
  await page.clock.install();
  page.__importState.reply = function () { return { ok: true, status: "busy", retryAfterSeconds: 5 }; };
  await page.locator("#bgg-import-name").fill(NAME);
  await page.locator("#bgg-import-go").click();
  await expect(page.locator("#bgg-import-status")).toContainText("preparing your collection");
  const count = page.__requests.length;
  await page.locator(".all-games-bar a.home").click();
  await expect(page.locator("#search")).toBeVisible();
  await page.clock.fastForward(20000);
  expect(page.__requests.length).toBe(count);
});

test("import errors use friendly copy", async function ({ page }) {
  test.setTimeout(30000);
  await prepare(page, stub({
    user: approvedUser(),
    allowlist: { approved: true, firstName: "Mina" },
    shelves: { "user-1": { firstName: "Mina", owned: [], custom: [] } }
  }));
  await openMine(page);
  const cases = [
    [{ ok: false, code: "invalid_username", error: "SECRET_SERVER_TEXT" }, "That doesn't look like a BGG username."],
    [{ ok: false, code: "not_found", error: "SECRET_SERVER_TEXT" }, "We couldn't find that BGG collection. Check the spelling, and that your collection is public."],
    [{ ok: false, code: "rate_limited", error: "SECRET_SERVER_TEXT" }, "Lots of imports right now. Please try again in a few minutes."],
    [{ ok: false, code: "not_configured", error: "SECRET_SERVER_TEXT" }, "Importing from BGG isn't switched on yet."],
    [{ ok: false, code: "bgg_denied", error: "SECRET_SERVER_TEXT" }, "BGG didn't accept the request. Please tell Cody."],
    [{ ok: false, code: "bgg_error", error: "SECRET_SERVER_TEXT" }, "BGG isn't answering right now. Try again later."]
  ];
  for (let i = 0; i < cases.length; i++) {
    page.__importState.reply = function () { return cases[i][0]; };
    await page.locator("#bgg-import-name").fill(NAME);
    await page.locator("#bgg-import-go").click();
    await expect(page.locator("#bgg-import-status")).toHaveText(cases[i][1]);
    await expect(page.locator("#app")).not.toContainText("SECRET_SERVER_TEXT");
    await assertNameGone(page, NAME);
  }
  page.__importState.reply = function () { return "abort"; };
  await page.locator("#bgg-import-name").fill(NAME);
  await page.locator("#bgg-import-go").click();
  await expect(page.locator("#bgg-import-status")).toHaveText("Can't reach the import service. Check your connection.");
  await assertNameGone(page, NAME);
  page.__importState.reply = function () { return { raw: "not-json" }; };
  await page.locator("#bgg-import-name").fill(NAME);
  await page.locator("#bgg-import-go").click();
  await expect(page.locator("#bgg-import-status")).toHaveText("Can't reach the import service. Check your connection.");
  await assertNameGone(page, NAME);
  const requestsBefore = page.__requests.length;
  await page.locator("#bgg-import-name").fill("ab");
  await page.locator("#bgg-import-go").click();
  await expect(page.locator("#bgg-import-status")).toHaveText("That doesn't look like a BGG username.");
  expect(page.__requests.length).toBe(requestsBefore);
  await expect(page.locator("#bgg-import-name")).toHaveValue("");
});

test("offline import explains that it cannot connect", async function ({ page }) {
  test.setTimeout(25000);
  await prepare(page, stub({
    user: approvedUser(),
    allowlist: { approved: true, firstName: "Mina" },
    shelves: { "user-1": { firstName: "Mina", owned: [], custom: [] } }
  }));
  await openMine(page);
  const before = page.__requests.length;
  await page.context().setOffline(true);
  await page.locator("#bgg-import-name").fill(NAME);
  await page.locator("#bgg-import-go").click();
  await expect(page.locator("#bgg-import-status")).toHaveText("Can't reach the import service. Check your connection.");
  expect(page.__requests.length).toBe(before);
  await assertNameGone(page, NAME);
});

test("import keeps only rows that fit and ignores hostile ones", async function ({ page }) {
  test.setTimeout(30000);
  const customs = [];
  for (let n = 1; n <= 198; n++) customs.push("Extra " + n);
  await prepare(page, stub({
    user: approvedUser(),
    allowlist: { approved: true, firstName: "Mina" },
    shelves: { "user-1": { firstName: "Mina", owned: [230802], custom: customs } }
  }));
  await openMine(page);
  page.__importState.reply = function () {
    return {
      ok: true,
      status: "done",
      games: [
        { bggId: "13", name: "Catan" },
        { bggId: -2, name: "Negative" },
        { bggId: 910010, name: "<img src=x onerror=alert(1)>" },
        { bggId: 910011, name: "Y".repeat(5000) },
        { bggId: 910010, name: "<img src=x onerror=alert(1)>" },
        { bggId: 910012, name: "Paper boats" },
        { bggId: 910013, name: "Quilt night" },
        { bggId: 910014, name: "One more game" }
      ]
    };
  };
  await page.locator("#bgg-import-name").fill(NAME);
  await page.locator("#bgg-import-go").click();
  await expect(page.locator("#bgg-import-status")).toContainText("won't fit");
  await expect(page.locator("#bgg-import-status")).toContainText("200 extra games");
  await expect(page.locator(".shelves-custom img")).toHaveCount(0);
  await page.locator("#bgg-import-save").click();
  await expect(page.locator(".shelves-status")).toHaveText("Saved.");
  const write = (await logOf(page, "updateDoc"))[0];
  expect(write.data.custom._op).toBe("arrayUnion");
  expect(write.data.custom.items).toHaveLength(2);
  await expect(page.locator(".shelves-custom", { hasText: "onerror" })).toBeVisible();
  const html = await page.locator(".shelves-custom", { hasText: "onerror" }).innerHTML();
  expect(html).not.toContain("<img");
  expect(await page.locator(".shelves-custom").count()).toBe(200);
  const ownedCap = await page.evaluate(async function () {
    const core = await import("./shelves-core.mjs");
    const shelf = { owned: [1, 2], custom: [] };
    const catalog = { 1: { name: "One" }, 2: { name: "Two" }, 3: { name: "Three" }, 4: { name: "Four" } };
    const match = core.matchImport([
      { bggId: 3, name: "Three" },
      { bggId: 4, name: "Four" }
    ], catalog, shelf, { owned: 3, custom: 200 });
    return core.applyImport(shelf, match, "add").owned;
  });
  expect(ownedCap).toEqual([1, 2, 3]);
  await assertNameGone(page, NAME);
});

test("a rejected import save does not say it saved", async function ({ page }) {
  test.setTimeout(25000);
  await prepare(page, stub({
    user: approvedUser(),
    allowlist: { approved: true, firstName: "Mina" },
    shelves: { "user-1": { firstName: "Mina", owned: [230802], custom: ["Handmade game"] } }
  }));
  await openMine(page);
  page.__importState.reply = function () {
    return { ok: true, status: "done", games: [{ bggId: 910020, name: "Paper boats" }] };
  };
  await page.locator("#bgg-import-name").fill(NAME);
  await page.locator("#bgg-import-go").click();
  await expect(page.locator("#bgg-import-save")).toBeVisible();
  await page.evaluate(function () { window.__fbStub.errors.updateDoc = "permission-denied"; });
  await page.locator("#bgg-import-save").click();
  await expect(page.locator(".shelves-status")).toHaveText("Saving is switched off until Cody updates the sign-in rules.");
  await expect(page.locator(".shelves-status")).not.toHaveText("Saved.");
  await expect(page.locator(".shelves-custom", { hasText: "Paper boats" })).toHaveCount(0);
  await expect(page.locator(".shelves-custom", { hasText: "Handmade game" })).toBeVisible();
  await assertNameGone(page, NAME);
});

test("import fits a narrow phone and stays readable in every theme", async function ({ page }) {
  test.setTimeout(30000);
  await prepare(page, stub({
    user: approvedUser(),
    allowlist: { approved: true, firstName: "Mina" },
    shelves: { "user-1": { firstName: "Mina", owned: [], custom: [] } }
  }));
  await openMine(page);
  page.__importState.reply = function () {
    return { ok: true, status: "done", games: [{ bggId: 230802, name: "Azul" }, { bggId: 910030, name: "Paper boats" }] };
  };
  await page.locator("#bgg-import-name").fill(NAME);
  await page.locator("#bgg-import-go").click();
  await expect(page.locator("#bgg-import-save")).toBeVisible();
  for (const width of [360, 390]) {
    await page.setViewportSize({ width: width, height: 800 });
    const overflow = await page.evaluate(function () {
      return document.documentElement.scrollWidth - document.documentElement.clientWidth;
    });
    expect(overflow).toBeLessThanOrEqual(1);
  }
  for (const theme of ["classic", "dark", "darkwood", "neongrid"]) {
    await page.evaluate(function (name) {
      document.documentElement.setAttribute("data-theme", name);
    }, theme);
    const colors = await page.locator(".bgg-import h2").evaluate(function (node) {
      function paint(el) {
        const style = getComputedStyle(el);
        if (style.backgroundColor && style.backgroundColor !== "rgba(0, 0, 0, 0)" && style.backgroundColor !== "transparent") {
          return style.backgroundColor;
        }
        return el.parentElement ? paint(el.parentElement) : style.backgroundColor;
      }
      const style = getComputedStyle(node);
      return { color: style.color, background: paint(node) };
    });
    expect(colors.color).not.toBe(colors.background);
    const ratio = contrast(colors.color, colors.background);
    expect(ratio).toBeGreaterThan(3);
  }
  await assertNameGone(page, NAME);
});

function contrast(fg, bg) {
  function lum(text) {
    const parts = String(text).match(/\d+(\.\d+)?/g) || ["0", "0", "0"];
    const channels = parts.slice(0, 3).map(function (value) {
      const c = Number(value) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  }
  const a = lum(fg);
  const b = lum(bg);
  const light = Math.max(a, b);
  const dark = Math.min(a, b);
  return (light + 0.05) / (dark + 0.05);
}
