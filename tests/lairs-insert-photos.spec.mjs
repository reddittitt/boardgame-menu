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
  await page.locator('#chapter-pager [aria-label="End of the game"]').click();
  await expect(page.locator("#end-chapter")).toBeVisible();
  await expect(page.locator("#put-away-photos")).toBeVisible();
  await expect(page.locator("#put-it-away")).toHaveCount(1);
  await expect(page.locator("#put-it-away")).toHaveText(/Put it away/);
  await expect(page.locator("#put-away-photos .insert-photos")).toHaveCount(1);
  await expect(page.locator("#put-away-photos .put-away-public")).toHaveCount(0);
  const figures = page.locator("#put-away-photos .insert-photo");
  await expect(figures).toHaveCount(21);
  await expect(page.locator("#put-away-photos figcaption")).toHaveText(captions);
  const imgs = page.locator("#put-away-photos img");
  await expect(imgs).toHaveCount(21);
  await page.waitForFunction(function () {
    return Array.prototype.every.call(document.querySelectorAll("#put-away-photos img"), function (img) {
      return img.complete && img.naturalWidth > 0 && img.getAttribute("loading") === "lazy";
    });
  });
  const layout = await page.evaluate(function () {
    var view = document.documentElement.clientWidth;
    var imgs = Array.prototype.slice.call(document.querySelectorAll("#put-away-photos img"));
    var photosOk = imgs.every(function (img) {
      var rect = img.getBoundingClientRect();
      var ratio = img.clientWidth ? img.clientHeight / img.clientWidth : 0;
      var natural = img.naturalWidth ? img.naturalHeight / img.naturalWidth : 0;
      return rect.width > 100 && rect.left >= -1 && rect.right <= view + 1 && Math.abs(ratio - natural) < 0.03;
    });
    var scoring = document.getElementById("scoring-text");
    var slot = document.getElementById("put-away-photos");
    var credit = document.querySelector(".insert-photos-credit");
    var last = document.querySelector("#put-away-photos .insert-photo:last-of-type");
    return {
      photosOk: photosOk,
      noSideScroll: document.documentElement.scrollWidth <= view + 1,
      afterScoring: !!(scoring && slot && (scoring.compareDocumentPosition(slot) & Node.DOCUMENT_POSITION_FOLLOWING)),
      creditAfterPhotos: !!(last && credit && (last.compareDocumentPosition(credit) & Node.DOCUMENT_POSITION_FOLLOWING)),
      inEndChapter: !!(slot && slot.closest("#end-chapter"))
    };
  });
  expect(layout.photosOk).toBe(true);
  expect(layout.noSideScroll).toBe(true);
  expect(layout.afterScoring).toBe(true);
  expect(layout.creditAfterPhotos).toBe(true);
  expect(layout.inEndChapter).toBe(true);
  const credit = page.locator(".insert-photos-credit a");
  await expect(credit).toHaveText("Insert and photos by BoardGameMeta");
  await expect(credit).toHaveAttribute("href", "https://www.boardgamemeta.com/products/lairs-w-all-expansions-organizer-insert");
  await expect(credit).toHaveAttribute("target", "_blank");
  await expect(credit).toHaveAttribute("rel", "noopener noreferrer");
  await expect(page.locator(".pack-away, .pack-away-photos, .header-bags, #bag-picker, .bag-picker")).toHaveCount(0);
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

test("Lairs end chapter shows the public insert gallery", async function ({ page }) {
  await openLairs(page, "/game/lairs/");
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
});
