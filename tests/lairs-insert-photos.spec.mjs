import { expect, test } from "@playwright/test";

async function blockLiveWrites(page) {
  await page.route("**/*script.google.com/**", function (route) { return route.abort(); });
  await page.route("**/*script.googleusercontent.com/**", function (route) { return route.abort(); });
}

async function openLairs(page, url) {
  const pending = page.waitForResponse(function (res) {
    return res.url().includes("/insert-photos/lairs.json");
  });
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await expect(page.locator("h2.title")).toHaveText("Lairs");
  await expect(page.locator('#chapter-pager [aria-current="true"]')).toHaveAttribute("aria-label", "Set up");
  const response = await pending;
  expect(response.status()).toBe(404);
  await expect(page.locator(".insert-photo, #put-away-photos, .insert-photos, .insert-photos-credit")).toHaveCount(0);
  await expect(page.getByText("BoardGameMeta")).toHaveCount(0);
  await expect(page.locator('a[href*="boardgamemeta.com"]')).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Put it away", exact: true })).toHaveCount(0);
  await expect(page.locator(".put-away-public, #put-it-away")).toHaveCount(0);
  await expect(page.locator(".essential-links [data-put-away-jump]")).toHaveCount(0);
  await expect(page.locator(".pack-away-photos, .header-bags, #bag-picker, .bag-picker, #bag-pack")).toHaveCount(0);
  await expect(page.locator(".pack-away")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "View on publisher site" })).toHaveCount(0);
  const layout = await page.evaluate(function () {
    var view = document.documentElement.clientWidth;
    var end = document.getElementById("end-chapter");
    var body = document.querySelector(".detail-body");
    return {
      noSideScroll: document.documentElement.scrollWidth <= view + 1,
      endHasGallery: !!(end && end.querySelector(".insert-photo, .insert-photos, #put-away-photos")),
      endSaysPutAway: !!(end && /Put it away/.test(end.textContent || "")),
      bodyHasCredit: !!(body && /BoardGameMeta|boardgamemeta\.com/.test(body.textContent || ""))
    };
  });
  expect(layout.noSideScroll).toBe(true);
  expect(layout.endHasGallery).toBe(false);
  expect(layout.endSaysPutAway).toBe(false);
  expect(layout.bodyHasCredit).toBe(false);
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

test("Lairs page does not show the public BoardGameMeta insert gallery", async function ({ page }, testInfo) {
  await openLairs(page, "/game/lairs/");
  if (testInfo.project.name === "phone") {
    const fs = await import("fs");
    fs.mkdirSync("/opt/cursor/artifacts", { recursive: true });
    await page.evaluate(function () {
      var body = document.querySelector(".detail-body");
      if (body) body.lastElementChild.scrollIntoView(false);
    });
    await page.screenshot({ path: "/opt/cursor/artifacts/lairs-no-public-insert-gallery.png", scale: "css" });
    await page.locator('#chapter-pager [aria-label="End of the game"]').click();
    await expect(page.locator("#end-chapter")).toBeVisible();
    await expect(page.locator("#end-chapter")).not.toContainText("Put it away");
    await expect(page.locator("#end-chapter .insert-photo, #end-chapter #put-away-photos")).toHaveCount(0);
    await page.locator("#end-chapter").screenshot({ path: "/opt/cursor/artifacts/lairs-end-chapter-without-gallery.png", scale: "css" });
    await page.locator('#chapter-pager [aria-label="Set up"]').click();
    await expect(page.locator('#chapter-pager [aria-current="true"]')).toHaveAttribute("aria-label", "Set up");
  }
  await openLairs(page, "/#/game/lairs");
  await openLairs(page, "/?game=lairs");
});
