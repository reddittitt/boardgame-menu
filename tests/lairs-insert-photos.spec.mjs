import { expect, test } from "@playwright/test";

const captions = [
  "Packed box, top view",
  "All trays laid out",
  "Yellow player tray closeup",
  "Wall trays",
  "Blue doors and room cards tray",
  "Blue round module tray",
  "Loot bag, stands, and cubes",
  "Black tokens and minis tray",
  "Character tray open",
  "Character tray with player board",
  "Character tray in the box",
  "Box layer: walls, trackers, and hourglass",
  "Box layer: room tiles and stands",
  "Box layer: player trays",
  "Boards tray, dungeon map sliding in",
  "Boards tray, dungeon map seated",
  "Boards tray, player screens",
  "Pads and pencils tray",
  "Rulebooks in the boards tray",
  "Box top, pads and markers",
  "Empty optional board trays"
];

async function blockLiveWrites(page) {
  await page.route("**/*script.google.com/**", function (route) { return route.abort(); });
  await page.route("**/*script.googleusercontent.com/**", function (route) { return route.abort(); });
}

async function openLairs(page, url) {
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await expect(page.locator("h2.title")).toHaveText("Lairs");
  await expect(page.locator('#chapter-pager [aria-current="true"]')).toHaveAttribute("aria-label", "Set up");
  const putAway = page.locator("section.put-away-public#put-it-away");
  await expect(putAway).toHaveCount(1);
  await expect(page.locator("#put-it-away")).toHaveCount(1);
  await expect(page.getByRole("heading", { name: "Put it away", exact: true })).toHaveCount(1);
  await expect(putAway.locator(".pack-away-title")).toHaveText("Put it away");
  await expect(page.locator(".essential-links [data-put-away-jump]")).toHaveCount(1);
  const gallery = putAway.locator("#put-away-photos .insert-photos");
  await expect(gallery).toHaveCount(1);
  await expect(putAway.locator(".insert-photo")).toHaveCount(21);
  await expect(putAway.locator("figcaption")).toHaveText(captions);
  const imgs = putAway.locator("img");
  await expect(imgs).toHaveCount(21);
  await putAway.scrollIntoViewIfNeeded();
  await putAway.locator(".insert-photo").last().scrollIntoViewIfNeeded();
  await page.waitForFunction(function () {
    return Array.prototype.every.call(document.querySelectorAll(".put-away-public img"), function (img) {
      return img.complete && img.naturalWidth > 0 && img.getAttribute("loading") === "lazy";
    });
  });
  const layout = await page.evaluate(function () {
    var view = document.documentElement.clientWidth;
    var section = document.querySelector(".put-away-public");
    var deck = document.getElementById("chapter-deck");
    var end = document.getElementById("end-chapter");
    var imgs = Array.prototype.slice.call(document.querySelectorAll(".put-away-public .insert-photo img"));
    var photosOk = imgs.every(function (img) {
      var rect = img.getBoundingClientRect();
      var ratio = img.clientWidth ? img.clientHeight / img.clientWidth : 0;
      var natural = img.naturalWidth ? img.naturalHeight / img.naturalWidth : 0;
      return rect.width > 100 && rect.left >= -1 && rect.right <= view + 1 && Math.abs(ratio - natural) < 0.03;
    });
    var credit = section && section.querySelector(".insert-photos-credit");
    var last = section && section.querySelector(".insert-photo:last-of-type");
    var headings = Array.prototype.filter.call(document.querySelectorAll("h1, h2, h3, h4"), function (el) {
      return (el.textContent || "").trim() === "Put it away";
    });
    return {
      photosOk: photosOk,
      noSideScroll: document.documentElement.scrollWidth <= view + 1,
      afterDeck: !!(section && deck && (deck.compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING)),
      creditAfterPhotos: !!(last && credit && (last.compareDocumentPosition(credit) & Node.DOCUMENT_POSITION_FOLLOWING)),
      inEndChapter: !!(section && section.closest("#end-chapter")),
      endHasGallery: !!(end && end.querySelector(".insert-photo, .insert-photos, #put-away-photos")),
      endSaysPutAway: !!(end && /Put it away/.test(end.textContent || "")),
      oneHeading: headings.length === 1,
      headingInSection: !!(headings[0] && section && section.contains(headings[0]))
    };
  });
  expect(layout.photosOk).toBe(true);
  expect(layout.noSideScroll).toBe(true);
  expect(layout.afterDeck).toBe(true);
  expect(layout.creditAfterPhotos).toBe(true);
  expect(layout.inEndChapter).toBe(false);
  expect(layout.endHasGallery).toBe(false);
  expect(layout.endSaysPutAway).toBe(false);
  expect(layout.oneHeading).toBe(true);
  expect(layout.headingInSection).toBe(true);
  const credit = page.locator(".put-away-public .insert-photos-credit a");
  await expect(credit).toHaveText("Insert and photos by BoardGameMeta");
  await expect(credit).toHaveAttribute("href", "https://www.boardgamemeta.com/products/lairs-w-all-expansions-organizer-insert");
  await expect(credit).toHaveAttribute("target", "_blank");
  await expect(credit).toHaveAttribute("rel", "noopener noreferrer");
  await expect(page.locator(".pack-away-photos, .header-bags, #bag-picker, .bag-picker, #bag-pack")).toHaveCount(0);
  await expect(page.locator(".pack-away:not(.put-away-public)")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "View on publisher site" })).toHaveCount(0);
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

test("Lairs page-bottom Put it away shows the public insert gallery", async function ({ page }, testInfo) {
  await openLairs(page, "/game/lairs/");
  if (testInfo.project.name === "phone") {
    const fs = await import("fs");
    fs.mkdirSync("/opt/cursor/artifacts", { recursive: true });
    const putAway = page.locator("#put-it-away");
    await putAway.scrollIntoViewIfNeeded();
    await page.screenshot({ path: "/opt/cursor/artifacts/lairs-put-away-viewport.png", scale: "css" });
    await putAway.screenshot({ path: "/opt/cursor/artifacts/lairs-put-away-page-bottom.png", scale: "css" });
    await page.locator('#chapter-pager [aria-label="End of the game"]').click();
    await expect(page.locator("#end-chapter")).toBeVisible();
    await expect(page.locator("#end-chapter")).not.toContainText("Put it away");
    await expect(page.locator("#end-chapter .insert-photo, #end-chapter #put-away-photos")).toHaveCount(0);
    await expect(page.locator(".put-away-public")).toBeVisible();
    await page.locator("#end-chapter").screenshot({ path: "/opt/cursor/artifacts/lairs-end-chapter-without-put-away.png", scale: "css" });
    await page.locator('#chapter-pager [aria-label="Set up"]').click();
  }
  const first = page.locator(".insert-photo-open").first();
  const src = await first.getAttribute("data-url");
  await first.click();
  const dialog = page.locator("#aid-lightbox");
  await expect(dialog).toBeVisible();
  const zoom = dialog.locator("img");
  await expect(zoom).toHaveAttribute("src", src);
  await expect(zoom).not.toHaveAttribute("loading", "lazy");
  await expect(page.locator("#aid-lightbox-title")).toHaveText("Packed box, top view");
  await page.locator("#aid-lightbox-close").click();
  await expect(dialog).toBeHidden();

  await page.locator(".insert-photo-open").nth(1).focus();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeVisible();
  await expect(page.locator("#aid-lightbox-title")).toHaveText("All trays laid out");
  await page.locator("#aid-lightbox-close").click();
  await expect(dialog).toBeHidden();

  await openLairs(page, "/#/game/lairs");
  await openLairs(page, "/?game=lairs");
});
