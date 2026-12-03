import { expect, test } from "@playwright/test";

const ARTIFACTS = "/opt/cursor/artifacts";
const OWNERS = ["Cody", "Zeek", "Tim", "John", "Ryan", "Andrew"];

async function waitForList(page) {
  await page.waitForFunction(() => {
    const count = document.getElementById("search-count");
    const grid = document.getElementById("game-grid");
    if (!count || !grid) return false;
    const match = (count.textContent || "").match(/^(\d+)/);
    if (!match) return false;
    const shown = Number(match[1]);
    const cards = grid.querySelectorAll("a.card").length;
    const empty = grid.querySelector(".empty-note");
    return empty ? shown === 0 : cards === shown && shown > 0;
  });
}

function card(page, slug) {
  return page.locator('a.card[href="/game/' + slug + '/"]');
}

async function revealMore(card) {
  const more = card.locator(".card-exp-more");
  if (await more.count()) {
    await more.evaluate((el) => {
      const tip = document.createElement("span");
      tip.setAttribute("data-shot-tip", "1");
      tip.textContent = el.getAttribute("title");
      tip.style.cssText = "display:block;margin-top:6px;font-size:12px;font-weight:650;line-height:1.35;white-space:normal;color:inherit;";
      (el.closest("a.card") || el.parentElement).appendChild(tip);
    });
  }
}

async function finishCardFade(page) {
  await page.evaluate(() => {
    document.querySelectorAll(".fade-in").forEach((el) => {
      el.getAnimations().forEach((anim) => anim.finish());
    });
  });
}

async function noPageOverflow(page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

async function chipsStayInCard(boxCard) {
  const box = await boxCard.boundingBox();
  expect(box).toBeTruthy();
  const chips = boxCard.locator(".card-exp");
  const count = await chips.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i++) {
    const chip = await chips.nth(i).boundingBox();
    expect(chip.x).toBeGreaterThanOrEqual(box.x - 1);
    expect(chip.x + chip.width).toBeLessThanOrEqual(box.x + box.width + 1);
  }
}

test("catalog, lists, and picker show expansion badges", async ({ page }, testInfo) => {
  const wide = testInfo.project.name === "desktop";
  const listLimit = wide ? 6 : 4;
  const pickLimit = wide ? 6 : 3;

  await page.goto("/#/?q=Everdell%3A%20The%20Complete%20Collection");
  await waitForList(page);
  const ever = card(page, "everdell-the-complete-collection");
  await expect(ever).toHaveCount(1);
  const everChips = ever.locator(".card-exp:not(.card-exp-more)");
  await expect(everChips).toHaveCount(listLimit);
  await expect(ever.locator(".card-exp-more")).toHaveCount(1);
  await expect(everChips.nth(0)).toHaveAttribute("title", "Bellfaire");
  await everChips.nth(0).hover();
  await expect(everChips.nth(0)).toHaveAttribute("title", "Bellfaire");
  const everRest = (await ever.locator(".card-exp-more").getAttribute("title")).split(", ");
  const everShown = await everChips.evaluateAll((els) => els.map((el) => el.getAttribute("title")));
  expect(everShown.concat(everRest)).toEqual([
    "Bellfaire",
    "Pearlbrook",
    "Spirecrest",
    "Newleaf",
    "Mistwood",
    "Everdell: Extra! Extra!",
    "Everdell: Legends",
    "Everdell: Rugwort Pack"
  ]);
  await expect(ever.locator(".card-exps")).not.toContainText(/Cody|Zeek|Tim|John|Ryan|Andrew/);
  await expect(ever.locator(".card-exp img")).toHaveCount(0);
  await expect(ever.locator(".card-exp-symbol").first()).toBeVisible();
  await expect(ever.locator(".card-exp-glyph")).toHaveCount(0);
  await chipsStayInCard(ever);
  await noPageOverflow(page);

  await page.goto("/#/?q=Moonrakers%3A%20Titan");
  await waitForList(page);
  const titan = card(page, "moonrakers-titan-edition");
  await expect(titan).toHaveCount(1);
  const titanNames = await titan.locator(".card-exp").evaluateAll((els) => els.map((el) => el.getAttribute("title")).join("\n"));
  for (const name of ["Binding Ties", "Overload", "Nomad", "Moonrakers: Intrepid", "Moonrakers: Vanguard Micro-expansion"]) {
    expect(titanNames).toContain(name);
  }
  await expect(titan.locator(".card-exp-symbol").first()).toBeVisible();
  await expect(titan.locator(".card-exp-more")).toHaveCount(1);
  await chipsStayInCard(titan);
  await noPageOverflow(page);

  await page.goto("/#/?q=Azul%20Duel");
  await waitForList(page);
  await expect(card(page, "azul-duel")).toHaveCount(1);
  await expect(card(page, "azul-duel").locator(".card-exps")).toHaveCount(0);

  await page.goto("/#/lists/two-player?q=Complete%20Collection");
  await waitForList(page);
  const listed = card(page, "everdell-the-complete-collection");
  await expect(listed.locator(".card-exp:not(.card-exp-more)")).toHaveCount(listLimit);
  await expect(listed.locator(".card-exp-more")).toHaveAttribute("title", /Rugwort Pack/);
  await chipsStayInCard(listed);
  await noPageOverflow(page);

  await page.goto("/#/pick?who=cody");
  await expect(page.locator('[data-pick-slug="everdell-the-complete-collection"]')).toHaveCount(1);
  const pickEver = page.locator('[data-pick-slug="everdell-the-complete-collection"]');
  await pickEver.scrollIntoViewIfNeeded();
  await expect(pickEver.locator(".card-exp:not(.card-exp-more)")).toHaveCount(pickLimit);
  await expect(pickEver.locator(".card-exp").first()).toHaveAttribute("title", "Bellfaire");
  const pickTitan = page.locator('[data-pick-slug="moonrakers-titan-edition"]');
  await pickTitan.scrollIntoViewIfNeeded();
  await expect(pickTitan.locator(".card-exps")).toHaveCount(1);
  const pickTitanText = await pickTitan.locator(".card-exp").evaluateAll((els) => els.map((el) => el.getAttribute("title")).join("\n"));
  expect(pickTitanText).toContain("Moonrakers: Intrepid");
  expect(pickTitanText).toContain("Moonrakers: Vanguard Micro-expansion");
  await expect(page.locator('[data-pick-slug="azul-duel"] .card-exps')).toHaveCount(0);
  await expect(page.locator('[data-pick-slug="moonrakers"]')).toHaveCount(0);
  await noPageOverflow(page);

  const shot = testInfo.project.name === "phone" ? "390" : "1280";
  await page.goto("/#/?q=Everdell%3A%20The%20Complete%20Collection");
  await waitForList(page);
  await finishCardFade(page);
  if (shot === "390") await revealMore(card(page, "everdell-the-complete-collection"));
  await page.screenshot({ path: ARTIFACTS + "/expansions-everdell-" + shot + ".png" });
  await page.goto("/#/?q=Moonrakers%3A%20Titan");
  await waitForList(page);
  await finishCardFade(page);
  if (shot === "390") await revealMore(card(page, "moonrakers-titan-edition"));
  await page.screenshot({ path: ARTIFACTS + "/expansions-titan-" + shot + ".png" });
  await page.goto("/#/pick?who=cody");
  const shotEver = page.locator('[data-pick-slug="everdell-the-complete-collection"]');
  await shotEver.scrollIntoViewIfNeeded();
  await shotEver.screenshot({ path: ARTIFACTS + "/expansions-pick-everdell-" + shot + ".png" });
  const shotTitan = page.locator('[data-pick-slug="moonrakers-titan-edition"]');
  await shotTitan.scrollIntoViewIfNeeded();
  await shotTitan.screenshot({ path: ARTIFACTS + "/expansions-pick-titan-" + shot + ".png" });

  const heart = page.locator('[data-pick-slug="azul"] .pick-heart');
  await heart.scrollIntoViewIfNeeded();
  await heart.click();
  await expect(heart).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "Results", exact: true }).click();
  await expect(page).toHaveURL(/#\/pick\/results/);
  await expect(page.locator("#pick-results, .pick-results")).toBeVisible();
  await page.goto("/#/pick?who=cody");
  await page.locator('[data-pick-slug="azul"] a.pick-card-link').click();
  await expect(page.locator("a.back-link").first()).toHaveText("← Find a game");
  await page.locator("a.back-link").first().click();
  await expect(page).toHaveURL(/#\/pick/);
  await expect(page.locator("h2.title")).toHaveText("Find a game to play");

  await page.goto("/#/lists/two-player?q=Complete%20Collection");
  await waitForList(page);
  await card(page, "everdell-the-complete-collection").click();
  await expect(page.locator("a.back-link").first()).toHaveText("← Lists");
  await page.locator("a.back-link").first().click();
  await expect(page).toHaveURL(/#\/lists\/two-player/);
  await expect(page.locator(".all-games-bar a.bags-entry")).toHaveCount(0);
  await expect(page.locator("header a.header-bags")).toHaveCount(0);
});

test("whose games does not print owners or leak another person's expansions", async ({ page }) => {
  await page.goto("/#/?who=zeek&q=Azul");
  await waitForList(page);
  const azul = card(page, "azul");
  await expect(azul).toHaveCount(1);
  await expect(azul.locator(".card-exps")).toHaveCount(0);
  await expect(azul).not.toContainText("Crystal Mosaic");
  await expect(azul).not.toContainText("Joker Tiles");

  await page.goto("/#/?who=john&q=Complete%20Collection");
  await waitForList(page);
  const ever = card(page, "everdell-the-complete-collection");
  await expect(ever.locator(".card-exps")).toHaveCount(1);
  const names = await ever.locator(".card-exp").evaluateAll((els) => els.map((el) => el.getAttribute("title")).join("\n"));
  expect(names).toContain("Bellfaire");
  expect(names).toContain("Everdell: Rugwort Pack");
  const rowText = await ever.locator(".card-exps").innerText();
  for (const owner of OWNERS) expect(rowText).not.toContain(owner);

  await page.goto("/#/?who=tim&q=Includes%20Expansions");
  await waitForList(page);
  const salt = card(page, "sea-salt-and-paper-includes-expansions-extra-salt-and-extra-pepper");
  await expect(salt.locator(".card-exps")).toHaveCount(1);
  const saltNames = await salt.locator(".card-exp").evaluateAll((els) => els.map((el) => el.getAttribute("title")));
  expect(saltNames).toEqual(["Extra Salt", "Extra Pepper"]);

  await noPageOverflow(page);
});

test("dark theme keeps expansion chips readable", async ({ page }, testInfo) => {
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  await page.goto("/#/?q=Everdell%3A%20The%20Complete%20Collection");
  await waitForList(page);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await finishCardFade(page);
  const chip = card(page, "everdell-the-complete-collection").locator(".card-exp").first();
  const colors = await chip.evaluate((el) => {
    const style = getComputedStyle(el);
    return { color: style.color, border: style.borderTopColor, bg: style.backgroundColor };
  });
  expect(colors.color).not.toBe(colors.bg);
  expect(colors.border).not.toBe("rgba(0, 0, 0, 0)");
  await noPageOverflow(page);
  const suffix = testInfo.project.name === "phone" ? "390" : "1280";
  if (suffix === "390") await revealMore(card(page, "everdell-the-complete-collection"));
  await page.screenshot({ path: ARTIFACTS + "/expansions-everdell-dark-" + suffix + ".png" });
  await page.goto("/#/?q=Moonrakers%3A%20Titan");
  await waitForList(page);
  await finishCardFade(page);
  if (suffix === "390") await revealMore(card(page, "moonrakers-titan-edition"));
  await page.screenshot({ path: ARTIFACTS + "/expansions-titan-dark-" + suffix + ".png" });
});

const WAVE_CARDS = [
  ["7-wonders-second-edition", "7 Wonders (Second Edition)", "7w-2e", "glyph"],
  ["7-wonders-duel", "7 Wonders Duel", "7w-duel", "symbols"],
  ["ark-nova", "Ark Nova", "ark-nova", "glyph"],
  ["parks", "PARKS", "parks", "glyph"],
  ["the-quacks-of-quedlinburg", "Quacks of Quedlinburg", "quacks", "symbols"],
  ["sea-salt-and-paper-includes-expansions-extra-salt-and-extra-pepper", "Includes Expansions", "sea-salt", "glyph"],
  ["seti", "SETI", "seti", "glyph"]
];

async function shotWave(page, theme) {
  for (const [slug, query, file, kind] of WAVE_CARDS) {
    await page.goto("/#/?q=" + encodeURIComponent(query));
    await waitForList(page);
    const box = card(page, slug);
    await expect(box).toHaveCount(1);
    await box.scrollIntoViewIfNeeded();
    await expect(box.locator(".card-exp-symbol").first()).toBeVisible();
    if (kind === "glyph") await expect(box.locator(".card-exp-glyph").first()).toBeVisible();
    if (kind === "symbols") await expect(box.locator(".card-exp-glyph")).toHaveCount(0);
    await expect(box.locator(".card-exps")).not.toContainText(/Cody|Zeek|Tim|John|Ryan|Andrew/);
    await chipsStayInCard(box);
    await finishCardFade(page);
    const suffix = theme === "dark" ? "-dark-390" : "-390";
    await box.screenshot({ path: ARTIFACTS + "/expansions-" + file + suffix + ".png" });
  }
}

test("printed marks show on the seven game cards", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "phone", "390px card shots");
  await shotWave(page, "light");
});

test("printed marks stay visible on dark 390px cards", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "phone", "390px card shots");
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  await page.goto("/#/?q=Ark%20Nova");
  await waitForList(page);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await shotWave(page, "dark");
});
