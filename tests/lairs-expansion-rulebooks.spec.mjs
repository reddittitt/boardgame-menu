import { expect, test } from "@playwright/test";

const baseRulebook = "https://www.kidstablebg.com/_files/ugd/69e02c_1d9103e6b9d049e2ab142a8f1892b607.pdf";
const packUrl = "https://gamers-hq.de/media/pdf/3c/ac/78/LRS_rules_AdventurersPack_v1-2_web.pdf";
const deeperUrl = "https://www.kidstablebg.com/_files/ugd/69e02c_2b2c37b116bf46f889050443604dfca5.pdf";
const packNote = "If you read them now, you will spoil the surprises for yourself, and probably be a little confused as well. Wait until you\u2019ve opened everything in the right order.";

async function blockLiveWrites(page) {
  await page.route("**/*script.google.com/**", function (route) { return route.abort(); });
  await page.route("**/*script.googleusercontent.com/**", function (route) { return route.abort(); });
}

async function openLairs(page, url) {
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await expect(page.locator("h2.title")).toHaveText("Lairs");
  await expect(page.locator("#chapter-pager")).toBeVisible();
  const links = page.locator(".essential-links");
  await expect(links.getByRole("link", { name: "Rulebook", exact: true })).toHaveAttribute("href", baseRulebook);
  const pack = links.getByRole("link", { name: "Adventurer's Pack", exact: true });
  const deeper = links.getByRole("link", { name: "Deeper Dungeons", exact: true });
  await expect(pack).toHaveAttribute("href", packUrl);
  await expect(deeper).toHaveAttribute("href", deeperUrl);
  await expect(pack).toHaveAttribute("data-check", "rulebook");
  await expect(deeper).toHaveAttribute("data-check", "rulebook");
  const note = page.locator(".essential-notes");
  await expect(note).toBeVisible();
  await expect(note.locator(".essential-note")).toHaveText(packNote);
  await expect(page.locator(".essential-links + .essential-notes")).toHaveCount(1);
  await expect(page.locator("a .essential-note, button .essential-note, #end-chapter .essential-note")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "View on publisher site" })).toHaveCount(0);
  await expect(page.locator(".pack-away-photos, .header-bags, #bag-picker, .bag-picker, #bag-pack")).toHaveCount(0);
  await expect(page.locator(".pack-away:not(.put-away-public)")).toHaveCount(0);
  const layout = await page.evaluate(function (quote) {
    var view = document.documentElement.clientWidth;
    var links = document.querySelector(".essential-links");
    var note = document.querySelector(".essential-notes");
    var quoteEl = document.querySelector(".essential-note");
    var linksRect = links.getBoundingClientRect();
    var noteRect = note.getBoundingClientRect();
    var range = document.createRange();
    range.selectNodeContents(quoteEl);
    var lines = range.getClientRects().length;
    function fits(name) {
      var found = null;
      Array.prototype.forEach.call(links.querySelectorAll("a.essential-link"), function (el) {
        if ((el.textContent || "").trim() === name) found = el;
      });
      if (!found) return false;
      return found.scrollWidth <= found.clientWidth + 1;
    }
    return {
      width: view,
      noSideScroll: document.documentElement.scrollWidth <= view + 1,
      noteInside: noteRect.left >= -1 && noteRect.right <= view + 1,
      quoteInside: quoteEl.scrollWidth <= quoteEl.clientWidth + 1,
      belowLinks: noteRect.top >= linksRect.bottom - 1,
      wrapped: lines > 1,
      quote: (quoteEl.textContent || "").trim() === quote,
      packFits: fits("Adventurer's Pack"),
      deeperFits: fits("Deeper Dungeons")
    };
  }, packNote);
  expect(layout.noSideScroll).toBe(true);
  expect(layout.noteInside).toBe(true);
  expect(layout.quoteInside).toBe(true);
  expect(layout.belowLinks).toBe(true);
  expect(layout.wrapped).toBe(true);
  expect(layout.quote).toBe(true);
  if (layout.width <= 430) {
    expect(layout.packFits).toBe(true);
    expect(layout.deeperFits).toBe(true);
  }
}

test.beforeEach(async function ({ page }) {
  const live = [];
  page.on("request", function (req) {
    if (/script\.google(usercontent)?\.com/i.test(req.url()) || /\/exec(?:\?|$)/.test(req.url())) live.push(req.method() + " " + req.url());
  });
  await blockLiveWrites(page);
  page._livePosts = live;
});

test.afterEach(async function ({ page }) {
  expect(page._livePosts || []).toEqual([]);
});

test("Lairs action row links the expansion rulebooks and shows the spoiler note", async function ({ page }, testInfo) {
  await openLairs(page, "/game/lairs/");
  await expect(page.locator(".rulebook-search")).toBeVisible();
  await expect(page.locator(".essential-links + .essential-notes")).toHaveCount(1);

  if (testInfo.project.name === "phone") {
    const fs = await import("fs");
    fs.mkdirSync("/opt/cursor/artifacts", { recursive: true });
    await page.evaluate(function () {
      var el = document.querySelector(".essential-links");
      var header = document.querySelector("header");
      var top = header ? header.getBoundingClientRect().height : 0;
      var y = el.getBoundingClientRect().top + window.scrollY - top - 8;
      window.scrollTo(0, Math.max(0, y));
    });
    await page.screenshot({ path: "/opt/cursor/artifacts/lairs-expansion-rulebooks-390.png", scale: "css" });
    const clip = await page.evaluate(function () {
      var links = document.querySelector(".essential-links").getBoundingClientRect();
      var note = document.querySelector(".essential-notes").getBoundingClientRect();
      var x = Math.max(0, Math.min(links.left, note.left));
      var y = Math.max(0, Math.min(links.top, note.top));
      var right = Math.min(window.innerWidth, Math.max(links.right, note.right));
      var bottom = Math.max(links.bottom, note.bottom);
      return { x: x, y: y, width: Math.max(1, right - x), height: Math.max(1, bottom - y) };
    });
    await page.screenshot({
      path: "/opt/cursor/artifacts/lairs-expansion-rulebooks-action-row.png",
      clip: clip,
      scale: "css"
    });

    const dialog = page.locator("#rulebook-viewer");
    await page.locator(".essential-links").getByRole("link", { name: "Deeper Dungeons", exact: true }).click();
    await expect(dialog).toBeVisible();
    await expect(page.locator("#rulebook-viewer-title")).toContainText("Deeper Dungeons");
    await page.locator("#rulebook-viewer-close").click();
    await expect(dialog).toBeHidden();

    const popupPromise = page.waitForEvent("popup", { timeout: 8000 }).catch(function () { return null; });
    await page.locator(".essential-links").getByRole("link", { name: "Adventurer's Pack", exact: true }).click();
    await expect(dialog).toBeVisible();
    await expect(page.locator("#rulebook-viewer-title")).toContainText("Adventurer's Pack");
    const popup = await popupPromise;
    if (popup) {
      await popup.close();
    }
    if (await dialog.isVisible()) await page.locator("#rulebook-viewer-close").click();
  }

  await openLairs(page, "/#/game/lairs");
  await openLairs(page, "/?game=lairs");
});
