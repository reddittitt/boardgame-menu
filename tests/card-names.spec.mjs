import fs from "fs";
import { expect, test } from "@playwright/test";

const ARTIFACTS = "/opt/cursor/artifacts";
const LONG = "Everdell: The Complete Collection";

async function blockLive(page) {
  await page.route("**/*script.google.com/**", function (route) { return route.abort(); });
  await page.route("**/*script.googleusercontent.com/**", function (route) { return route.abort(); });
  await page.route("https://api.github.com/**", function (route) {
    return route.fulfill({ status: 404, contentType: "application/json", body: "{}" });
  });
}

async function setTheme(page, theme) {
  await page.evaluate(function (value) {
    document.documentElement.setAttribute("data-theme", value);
  }, theme);
}

async function visibleCardHeights(page) {
  return page.evaluate(function () {
    return Array.prototype.map.call(document.querySelectorAll("#game-grid a.card"), function (el) {
      var rect = el.getBoundingClientRect();
      if (rect.height < 20 || rect.bottom < 0 || rect.top > window.innerHeight) return 0;
      return Math.round(rect.height);
    }).filter(Boolean);
  });
}

test.beforeEach(async function ({ page }) {
  await blockLive(page);
});

test("home grid names stay on two lines beside the cover", async function ({ page }, testInfo) {
  await page.goto("/#/");
  await page.addStyleTag({ content: "#game-grid .card { content-visibility: visible; }" });
  const card = page.locator("#game-grid a.card[title='" + LONG + "']");
  await expect(card).toHaveCount(1);
  await card.evaluate(function (el) {
    var top = el.getBoundingClientRect().top + window.scrollY - 140;
    window.scrollTo(0, Math.max(0, top));
  });
  await expect(card).toBeInViewport();
  const heading = card.locator("h2");
  await expect(heading).toHaveText(LONG);
  await expect(card).toHaveAttribute("title", LONG);
  await expect(card).toHaveAccessibleName(new RegExp(LONG.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));

  async function readLayout() {
    return card.evaluate(function (el) {
      var h2 = el.querySelector("h2");
      var thumb = el.querySelector(".thumb");
      var style = getComputedStyle(h2);
      var nameBox = h2.getBoundingClientRect();
      var thumbBox = thumb.getBoundingClientRect();
      var cardBox = el.getBoundingClientRect();
      return {
        clamp: style.getPropertyValue("-webkit-line-clamp"),
        beside: nameBox.left >= thumbBox.right - 1 && nameBox.top < thumbBox.bottom && nameBox.bottom > thumbBox.top,
        namePastCover: nameBox.bottom - thumbBox.bottom,
        namePastCard: nameBox.right - cardBox.right
      };
    });
  }

  const light = await readLayout();
  expect(light.clamp).toBe("2");
  expect(light.beside).toBe(true);
  expect(light.namePastCover).toBeLessThanOrEqual(1);
  expect(light.namePastCard).toBeLessThanOrEqual(1);
  const lightHeights = await visibleCardHeights(page);
  expect(lightHeights.length).toBeGreaterThan(1);
  expect(Math.max.apply(null, lightHeights) - Math.min.apply(null, lightHeights)).toBeLessThanOrEqual(1);
  const overflow = await page.evaluate(function () {
    return document.documentElement.scrollWidth - document.documentElement.clientWidth;
  });
  expect(overflow).toBeLessThanOrEqual(1);

  if (testInfo.project.name === "phone") {
    fs.mkdirSync(ARTIFACTS, { recursive: true });
    await page.screenshot({ path: ARTIFACTS + "/card-names-home-390-light.png" });
  }

  await setTheme(page, "dark");
  const dark = await readLayout();
  expect(dark.clamp).toBe("2");
  expect(dark.beside).toBe(true);
  expect(dark.namePastCover).toBeLessThanOrEqual(1);
  expect(dark.namePastCard).toBeLessThanOrEqual(1);
  const darkHeights = await visibleCardHeights(page);
  expect(darkHeights.length).toBeGreaterThan(1);
  expect(Math.max.apply(null, darkHeights) - Math.min.apply(null, darkHeights)).toBeLessThanOrEqual(1);

  if (testInfo.project.name === "phone") {
    await page.screenshot({ path: ARTIFACTS + "/card-names-home-390-dark.png" });
  }

  await card.click();
  await expect(page.locator("h2.title")).toHaveText(LONG);
  await expect(page.locator("h2.title")).not.toHaveCSS("-webkit-line-clamp", "2");
});

test("list and picker names use the same two-line clamp", async function ({ page }) {
  await page.goto("/#/lists/strategy");
  const listCard = page.locator(".list-game a.card").first();
  await expect(listCard).toBeVisible();
  const listName = listCard.locator("h2");
  const listTitle = await listCard.getAttribute("title");
  await expect(listName).toHaveText(listTitle);
  const listLayout = await listCard.evaluate(function (el) {
    var h2 = el.querySelector("h2");
    var thumb = el.querySelector(".thumb");
    var nameBox = h2.getBoundingClientRect();
    var thumbBox = thumb.getBoundingClientRect();
    return {
      clamp: getComputedStyle(h2).getPropertyValue("-webkit-line-clamp"),
      beside: nameBox.left >= thumbBox.right - 1 && nameBox.bottom <= thumbBox.bottom + 1
    };
  });
  expect(listLayout.clamp).toBe("2");
  expect(listLayout.beside).toBe(true);

  await page.goto("/#/pick?who=cody");
  await expect(page.locator(".pick-name").first()).toBeVisible();
  const pick = await page.evaluate(function () {
    var names = Array.prototype.slice.call(document.querySelectorAll(".pick-card .pick-name"));
    names.sort(function (a, b) { return b.textContent.length - a.textContent.length; });
    var el = names[0];
    var cover = el.closest(".pick-card").querySelector(".pick-cover");
    var nameBox = el.getBoundingClientRect();
    var coverBox = cover.getBoundingClientRect();
    var line = parseFloat(getComputedStyle(el).lineHeight) || 21;
    return {
      text: (el.textContent || "").trim(),
      title: el.getAttribute("title"),
      clamp: getComputedStyle(el).getPropertyValue("-webkit-line-clamp"),
      lines: Math.round(el.getBoundingClientRect().height / line),
      beside: nameBox.left >= coverBox.right - 1,
      past: nameBox.bottom - coverBox.bottom
    };
  });
  expect(pick.text.length).toBeGreaterThan(40);
  expect(pick.title).toBe(pick.text);
  expect(pick.clamp).toBe("2");
  expect(pick.lines).toBeLessThanOrEqual(2);
  expect(pick.beside).toBe(true);
  expect(pick.past).toBeLessThanOrEqual(1);
});
