import { expect, test } from "@playwright/test";
import fs from "fs";

test.use({ serviceWorkers: "block" });

const artifacts = "/opt/cursor/artifacts";

function norm(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

async function blockLive(page) {
  await page.route("**/*script.google.com/**", function (route) { return route.abort(); });
  await page.route("**/*script.googleusercontent.com/**", function (route) { return route.abort(); });
  await page.route("**/*firestore.googleapis.com/**", function (route) { return route.abort(); });
  await page.route("**/*boardgamegeek.com/**", function (route) { return route.abort(); });
}

async function stepBodies(page) {
  return page.locator("#teach-script .teach-step .teach-step-body").evaluateAll(function (nodes) {
    return nodes.map(function (node) { return (node.innerText || "").replace(/\s+/g, " ").trim(); });
  });
}

async function currentBody(page) {
  const text = await page.locator("#teach-script .teach-step[data-teach-current='true'] .teach-step-body").innerText();
  return norm(text);
}

async function openSteps(page) {
  await page.locator("#teach-steps").click();
  await expect(page.locator(".teach-page")).toHaveClass(/teach-page--steps/);
  await expect(page.locator("#teach-nav")).toBeVisible();
}

async function drag(page, dx, dy) {
  const box = await page.locator("#teach-script .teach-step[data-teach-current='true'] .teach-step-body").boundingBox();
  if (!box) throw new Error("missing step");
  const view = page.viewportSize() || { width: 1280, height: 800 };
  const y = Math.min(Math.max(box.y + Math.min(48, box.height / 2), 90), view.height - 80);
  const startX = dx < 0 ? box.x + box.width * 0.72 : box.x + box.width * 0.28;
  const endX = Math.max(box.x + 8, Math.min(box.x + box.width - 8, startX + dx));
  const endY = Math.max(8, Math.min(view.height - 8, y + dy));
  await page.mouse.move(startX, y);
  await page.mouse.down();
  await page.mouse.move(endX, endY, { steps: 12 });
  await page.mouse.up();
}

test.beforeEach(async function ({ page }) {
  const live = [];
  const outside = [];
  page.on("request", function (req) {
    const url = req.url();
    if (/script\.google(usercontent)?\.com/i.test(url) || /\/exec(?:\?|$)/.test(url) || /firestore\.googleapis\.com/i.test(url)) {
      live.push(req.method() + " " + url);
    }
    try {
      const host = new URL(url).hostname;
      if (host !== "127.0.0.1" && host !== "localhost") outside.push(host);
    } catch (err) {}
  });
  await blockLive(page);
  page._live = live;
  page._outside = outside;
});

test.afterEach(async function ({ page }) {
  expect(page._live || []).toEqual([]);
  const allowed = {
    "fonts.googleapis.com": true,
    "fonts.gstatic.com": true,
    "cf.geekdo-images.com": true
  };
  for (const host of page._outside || []) expect(allowed[host], host).toBe(true);
});

test("a single script steps through the checklist text", async function ({ page }) {
  await page.goto("/game/7-wonders-duel/#/teach");
  await expect(page.locator("h2.title")).toHaveText("Teach it");
  await expect(page.locator("#teach-link, a.teach-open")).toHaveCount(0);
  const texts = await stepBodies(page);
  expect(texts.length).toBeGreaterThan(1);
  await expect(page.locator("#teach-steps")).toBeVisible();
  const core = await page.evaluate(function () { return window.BGQuickTeachCore && window.BGQuickTeachCore.source; });
  expect(core).toBe("teach-mode-core");

  await openSteps(page);
  await expect(page).toHaveURL(/mode=steps/);
  await expect(page.locator("#teach-step-label")).toHaveText("Step 1 of " + texts.length);
  const lead = norm(await page.locator("#teach-step-heading").innerText());
  await expect(page.locator("#teach-step-status")).toHaveText("Step 1 of " + texts.length + ": " + lead);
  expect(await currentBody(page)).toBe(texts[0]);
  await page.locator("#teach-script .teach-step[data-teach-current='true'] .teach-tick").click();
  await expect(page.locator("#teach-script .teach-step[data-teach-current='true'] .teach-tick")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#teach-show-all").click();
  await expect(page.locator("#teach-script .teach-tick").first()).toHaveAttribute("aria-pressed", "true");
  await page.locator("#teach-script .teach-tick").nth(2).click();
  await openSteps(page);
  await expect(page.locator("#teach-step-label")).toHaveText("Step 1 of " + texts.length);
  await expect(page.locator("#teach-script .teach-step[data-teach-current='true'] .teach-tick")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#teach-next").click();
  await page.locator("#teach-next").click();
  await expect(page.locator("#teach-step-label")).toHaveText("Step 3 of " + texts.length);
  await expect(page.locator("#teach-script .teach-step[data-teach-current='true'] .teach-tick")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#teach-show-all").click();
  await page.locator("#teach-reset").click();
  await expect(page.locator("#teach-progress")).toHaveText("0/" + texts.length + " taught");
  const cleared = await page.evaluate(function () { return sessionStorage.getItem("bgq_teach_step:7-wonders-duel"); });
  expect(cleared).toBeNull();
  await openSteps(page);

  await page.locator("#teach-next").click();
  await expect(page.locator("#teach-step-label")).toHaveText("Step 2 of " + texts.length);
  expect(await currentBody(page)).toBe(texts[1]);
  await page.locator("#teach-back").click();
  await expect(page.locator("#teach-step-label")).toHaveText("Step 1 of " + texts.length);
  await page.locator("#teach-back").click();
  await expect(page.locator("#teach-step-label")).toHaveText("Step 1 of " + texts.length);
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("#teach-step-label")).toHaveText("Step 1 of " + texts.length);
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#teach-step-label")).toHaveText("Step 2 of " + texts.length);
  await page.locator("#teach-next").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#teach-step-label")).toHaveText("Step 3 of " + texts.length);
  await page.locator("#teach-next").focus();
  await page.keyboard.press("Space");
  await expect(page.locator("#teach-step-label")).toHaveText("Step 4 of " + texts.length);

  await drag(page, -180, 6);
  await expect(page.locator("#teach-step-label")).toHaveText("Step 5 of " + texts.length);
  await drag(page, 180, 4);
  await expect(page.locator("#teach-step-label")).toHaveText("Step 4 of " + texts.length);
  await drag(page, 6, 120);
  await expect(page.locator("#teach-step-label")).toHaveText("Step 4 of " + texts.length);

  await page.reload();
  await expect(page.locator("#teach-step-label")).toHaveText("Step 4 of " + texts.length);
  await page.locator("#teach-show-all").click();
  await expect(page.locator(".teach-page")).not.toHaveClass(/teach-page--steps/);
  await expect(page).not.toHaveURL(/mode=steps/);
  await expect(page.locator("#teach-script .teach-tick[aria-pressed='true']")).toHaveCount(0);
  await openSteps(page);
  await expect(page.locator("#teach-step-label")).toHaveText("Step 4 of " + texts.length);
  for (let i = 4; i < texts.length; i++) await page.locator("#teach-next").click();
  await expect(page.locator("#teach-step-label")).toHaveText("Step " + texts.length + " of " + texts.length);
  await expect(page.locator("#teach-next")).toHaveText("Done");
  expect(await currentBody(page)).toBe(texts[texts.length - 1]);
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".teach-page")).not.toHaveClass(/teach-page--steps/);
  await expect(page.locator("#teach-script .teach-step").first()).toBeVisible();
});

test("a count map and an expansion rebuild the same steps", async function ({ page }) {
  await page.goto("/game/7-wonders/#/teach");
  await expect(page.locator("h2.title")).toHaveText("Teach it");
  const two = await stepBodies(page);
  expect(two.length).toBeGreaterThan(1);
  await openSteps(page);
  expect(await currentBody(page)).toBe(two[0]);
  await page.locator("#teach-setup-toggle").click();
  await expect(page.locator("#teach-setup-panel")).toBeVisible();
  await page.locator("#teach-setup-panel .pc-btn[data-count='4']").click();
  await expect(page).toHaveURL(/count=4/);
  await expect(page).toHaveURL(/mode=steps/);
  await expect(page.locator("#teach-step-label")).toContainText("Step 1 of ");
  const fourFirst = await currentBody(page);
  expect(fourFirst).not.toBe(two[0]);
  await page.locator("#teach-show-all").click();
  const four = await stepBodies(page);
  expect(four[0]).toBe(fourFirst);
  expect(four.length).toBeGreaterThan(1);

  const before = four.length;
  await page.locator("#teach-setup-panel, .expansion-controls").locator(".exp-chip", { hasText: "Cities" }).first().click();
  await expect(page.locator(".exp-chip", { hasText: "Cities" }).first()).toHaveAttribute("aria-pressed", "true");
  const withCities = await stepBodies(page);
  expect(withCities.length).toBeGreaterThan(before);
  await openSteps(page);
  for (let i = 0; i < withCities.length; i++) {
    expect(await currentBody(page), "step " + i).toBe(withCities[i]);
    if (i < withCities.length - 1) await page.locator("#teach-next").click();
  }
  await expect(page.locator("#teach-next")).toHaveText("Done");
  await page.locator("#teach-next").click();
  await expect(page.locator("#teach-checklist-bar")).toBeVisible();
  await expect(page.locator(".exp-chip", { hasText: "Cities" }).first()).toHaveAttribute("aria-pressed", "true");
});

test("a game with no script has no stepper", async function ({ page }) {
  await page.goto("/game/7-wonders-duel/");
  const teach = page.getByRole("link", { name: "Teach it" });
  await expect(teach).toBeVisible();
  await expect(teach).not.toHaveAttribute("href", /mode=steps/);
  await expect(page.getByRole("button", { name: "Step by step" })).toHaveCount(0);

  await page.goto("/game/dutch-blitz/#/teach");
  await expect(page.locator("h2.title")).toHaveText("Teach it");
  await expect(page.locator("#teach-steps")).toBeHidden();
  await expect(page.locator("#teach-script")).toContainText("No teaching script for this selection yet.");
  await page.goto("/game/dutch-blitz/#/teach?mode=steps");
  await expect(page.locator("#teach-script")).toContainText("No teaching script for this selection yet.");
  await expect(page.locator("#teach-nav")).toBeHidden();
  await expect(page.locator("#teach-steps")).toBeHidden();
});

test("wake lock is requested only when the box is on and the screen is visible", async function ({ page }) {
  await page.addInitScript(function () {
    var requests = [];
    var releases = [];
    Object.defineProperty(Navigator.prototype, "wakeLock", {
      configurable: true,
      get: function () {
        return {
          request: function (type) {
            requests.push(type);
            return Promise.resolve({
              release: function () {
                releases.push("release");
                return Promise.resolve();
              },
              addEventListener: function () {}
            });
          }
        };
      }
    });
    window.__wake = { requests: requests, releases: releases };
  });
  await page.goto("/game/7-wonders-duel/#/teach?mode=steps");
  await expect(page.locator("#teach-wake-label")).toBeVisible();
  await expect(page.locator("#teach-wake")).not.toBeChecked();
  const idle = await page.evaluate(function () { return window.__wake.requests.slice(); });
  expect(idle).toEqual([]);
  await page.locator("#teach-wake-label").click();
  await expect(page.locator("#teach-wake")).toBeChecked();
  await expect.poll(function () {
    return page.evaluate(function () { return window.__wake.requests.slice(); });
  }).toEqual(["screen"]);

  await page.evaluate(function () {
    var state = "visible";
    Object.defineProperty(Document.prototype, "visibilityState", {
      configurable: true,
      get: function () { return state; }
    });
    window.__setVis = function (value) {
      state = value;
      document.dispatchEvent(new Event("visibilitychange"));
    };
  });
  await page.evaluate(function () { window.__setVis("hidden"); });
  await expect.poll(function () {
    return page.evaluate(function () { return window.__wake.releases.length; });
  }).toBe(1);
  await page.evaluate(function () { window.__setVis("visible"); });
  await expect.poll(function () {
    return page.evaluate(function () { return window.__wake.requests.slice(); });
  }).toEqual(["screen", "screen"]);
  await page.keyboard.press("Escape");
  await expect(page.locator(".teach-page")).not.toHaveClass(/teach-page--steps/);
  await expect.poll(function () {
    return page.evaluate(function () { return window.__wake.releases.length; });
  }).toBe(2);
});

test("wake lock stays hidden when the browser has none", async function ({ page }) {
  await page.addInitScript(function () {
    Object.defineProperty(Navigator.prototype, "wakeLock", {
      configurable: true,
      get: function () { return undefined; }
    });
  });
  await page.goto("/game/7-wonders-duel/#/teach?mode=steps");
  await expect(page.locator("#teach-step-label")).toBeVisible();
  await expect(page.locator("#teach-wake-label")).toBeHidden();
});

test("large type, themes, and narrow screens stay on the page", async function ({ page }) {
  await page.goto("/game/7-wonders-duel/#/teach?mode=steps");
  await expect(page.locator("#teach-step-label")).toBeVisible();
  for (const width of [360, 390, 768, 1280]) {
    await page.setViewportSize({ width: width, height: 800 });
    const report = await page.evaluate(function () {
      var body = document.querySelector(".teach-step[data-teach-current='true'] .teach-step-body");
      var lead = document.querySelector("#teach-step-heading");
      var next = document.getElementById("teach-next");
      var back = document.getElementById("teach-back");
      function box(el) { return el ? el.getBoundingClientRect() : { height: 0, width: 0 }; }
      return {
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        body: body ? parseFloat(getComputedStyle(body).fontSize) : 0,
        lead: lead ? parseFloat(getComputedStyle(lead).fontSize) : 0,
        next: box(next),
        back: box(back)
      };
    });
    expect(report.overflow, String(width)).toBeLessThanOrEqual(1);
    expect(report.body, String(width)).toBeGreaterThanOrEqual(20);
    expect(report.lead, String(width)).toBeGreaterThanOrEqual(28);
    expect(report.next.height).toBeGreaterThanOrEqual(44);
    expect(report.back.height).toBeGreaterThanOrEqual(44);
    if (width >= 1100) expect(report.lead).toBeGreaterThanOrEqual(34);
  }

  await page.setViewportSize({ width: 844, height: 390 });
  const landscape = await page.evaluate(function () {
    var step = document.querySelector(".teach-step[data-teach-current='true']");
    var next = document.getElementById("teach-next");
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      step: step ? step.getBoundingClientRect().height : 0,
      next: next ? next.getBoundingClientRect().top : -1,
      view: window.innerHeight
    };
  });
  expect(landscape.overflow).toBeLessThanOrEqual(1);
  expect(landscape.step).toBeGreaterThan(20);
  expect(landscape.next).toBeGreaterThan(0);
  expect(landscape.next).toBeLessThan(landscape.view);

  for (const theme of ["classic", "dark", "darkwood", "neongrid"]) {
    await page.evaluate(function (name) {
      document.documentElement.setAttribute("data-theme", name);
    }, theme);
    const colors = await page.evaluate(function () {
      var body = document.querySelector(".teach-step-body");
      var style = getComputedStyle(body);
      var pageStyle = getComputedStyle(document.body);
      return { color: style.color, background: pageStyle.backgroundColor };
    });
    expect(colors.color, theme).not.toBe(colors.background);
    await expect(page.locator("#teach-next")).toBeVisible();
  }

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.locator("#teach-next").click();
  await expect(page.locator("#teach-script")).not.toHaveAttribute("data-teach-dir", /.+/);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.locator("#teach-next").click();
  await expect(page.locator("#teach-script")).toHaveAttribute("data-teach-dir", "next");

  await page.emulateMedia({ forcedColors: "active" });
  await expect(page.locator("#teach-next")).toBeVisible();
  await expect(page.locator("#teach-back")).toBeVisible();
  const forced = await page.evaluate(function () {
    return document.documentElement.scrollWidth - document.documentElement.clientWidth;
  });
  expect(forced).toBeLessThanOrEqual(1);
});

test("screenshots of the button, a middle step, and the last step", async function ({ page }, testInfo) {
  test.skip(testInfo.project.name !== "desktop", "captured once with explicit viewports");
  fs.mkdirSync(artifacts, { recursive: true });
  async function shot(name, theme) {
    await page.evaluate(function (value) {
      document.documentElement.setAttribute("data-theme", value);
    }, theme);
    await page.screenshot({ path: artifacts + "/" + name, fullPage: false });
  }
  const views = [
    { width: 390, height: 844, name: "390" },
    { width: 844, height: 390, name: "landscape" },
    { width: 1280, height: 800, name: "1280" }
  ];
  for (const view of views) {
    await page.setViewportSize({ width: view.width, height: view.height });
    await page.goto("/game/7-wonders-duel/#/teach");
    await page.evaluate(function () { sessionStorage.removeItem("bgq_teach_step:7-wonders-duel"); });
    await expect(page.locator("#teach-steps")).toBeVisible();
    await shot("teach-mode-button-" + view.name + "-light.png", "classic");
    await shot("teach-mode-button-" + view.name + "-dark.png", "dark");
    const total = await page.locator("#teach-script .teach-step").count();
    await page.locator("#teach-steps").click();
    await page.locator("#teach-next").click();
    await expect(page.locator("#teach-step-label")).toHaveText("Step 2 of " + total);
    await expect(page.locator(".teach-step[data-teach-current='true']")).toHaveCSS("transform", "none");
    await shot("teach-mode-mid-" + view.name + "-light.png", "classic");
    await shot("teach-mode-mid-" + view.name + "-dark.png", "dark");
    for (let i = 2; i < total; i++) await page.locator("#teach-next").click();
    await expect(page.locator("#teach-next")).toHaveText("Done");
    await expect(page.locator(".teach-step[data-teach-current='true']")).toHaveCSS("transform", "none");
    await shot("teach-mode-last-" + view.name + "-light.png", "classic");
    await shot("teach-mode-last-" + view.name + "-dark.png", "dark");
  }
});

async function clearance(page) {
  return page.evaluate(function () {
    var script = document.getElementById("teach-script");
    var nav = document.querySelector(".teach-nav");
    var body = document.querySelector("#teach-script .teach-step[data-teach-current='true'] .teach-step-body");
    if (script) script.scrollTop = script.scrollHeight;
    var rects = [];
    if (body) {
      var range = document.createRange();
      range.selectNodeContents(body);
      rects = Array.prototype.filter.call(range.getClientRects(), function (rect) {
        return rect.width > 0 && rect.height > 0;
      });
    }
    var last = rects.length ? rects[rects.length - 1] : null;
    var navBox = nav ? nav.getBoundingClientRect() : { top: 0, bottom: 0 };
    var scriptBox = script ? script.getBoundingClientRect() : { bottom: 0 };
    return {
      lastBottom: last ? last.bottom : 0,
      navTop: navBox.top,
      navBottom: navBox.bottom,
      scriptBottom: scriptBox.bottom,
      gap: navBox.top - (last ? last.bottom : 0),
      overflows: !!(script && script.scrollHeight > script.clientHeight + 2),
      view: window.innerHeight
    };
  });
}

test("a long step scrolls fully clear of the Back/Next bar", async function ({ page }, testInfo) {
  test.setTimeout(120000);
  test.skip(testInfo.project.name !== "desktop", "viewports are set in this test");
  fs.mkdirSync(artifacts, { recursive: true });
  await page.addInitScript(function () {
    sessionStorage.removeItem("bgq_teach_step:7-wonders-duel");
    sessionStorage.removeItem("bgq_teach_step:7-wonders");
  });

  async function openLongest(path) {
    await page.goto(path);
    await expect(page.locator("#teach-nav")).toBeVisible();
    const total = await page.locator("#teach-script .teach-step").count();
    let best = { index: 0, length: 0 };
    for (let i = 0; i < total; i++) {
      const length = (await currentBody(page)).length;
      if (length > best.length) best = { index: i, length: length };
      if (i < total - 1) await page.locator("#teach-next").click();
    }
    for (let i = total - 1; i > best.index; i--) await page.locator("#teach-back").click();
    await expect(page.locator("#teach-step-label")).toContainText("Step " + (best.index + 1) + " of ");
    return best;
  }

  const views = [
    { width: 390, height: 844, name: "390" },
    { width: 844, height: 390, name: "landscape" },
    { width: 1280, height: 500, name: "1280-short" }
  ];
  for (const view of views) {
    await page.setViewportSize({ width: view.width, height: view.height });
    await openLongest("/game/7-wonders-duel/#/teach?mode=steps");
    const label = await page.locator("#teach-step-label").innerText();
    const metrics = await clearance(page);
    expect(metrics.overflows, view.name + " " + label).toBe(true);
    expect(metrics.scriptBottom, view.name).toBeLessThanOrEqual(metrics.navTop + 1);
    expect(metrics.lastBottom, view.name).toBeLessThanOrEqual(metrics.navTop - 8);
    expect(metrics.navBottom, view.name).toBeLessThanOrEqual(metrics.view + 1);
    await drag(page, 4, 140);
    await expect(page.locator("#teach-step-label")).toHaveText(label);
    const overflow = await page.evaluate(function () {
      return document.documentElement.scrollWidth - document.documentElement.clientWidth;
    });
    expect(overflow, view.name).toBeLessThanOrEqual(1);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await openLongest("/game/7-wonders/#/teach?mode=steps");
  for (const theme of ["classic", "dark", "darkwood", "neongrid"]) {
    await page.evaluate(function (name) {
      document.documentElement.setAttribute("data-theme", name);
    }, theme);
    const metrics = await clearance(page);
    expect(metrics.lastBottom, theme).toBeLessThanOrEqual(metrics.navTop - 8);
    if (theme === "classic" || theme === "dark") {
      await page.screenshot({
        path: artifacts + "/teach-scroll-390-" + (theme === "classic" ? "light" : "dark") + ".png",
        fullPage: false
      });
    }
  }
  await page.evaluate(function () {
    document.documentElement.setAttribute("data-theme", "classic");
  });
  const hig = await page.evaluate(function () {
    return document.documentElement.getAttribute("data-look");
  });
  expect(hig).toBe("hig");
  await page.screenshot({ path: artifacts + "/teach-scroll-390-hig.png", fullPage: false });

  await page.setViewportSize({ width: 1280, height: 800 });
  await openLongest("/game/7-wonders-duel/#/teach?mode=steps");
  await clearance(page);
  await page.screenshot({ path: artifacts + "/teach-scroll-1280-light.png", fullPage: false });
  await page.evaluate(function () { document.documentElement.setAttribute("data-theme", "dark"); });
  await clearance(page);
  await page.screenshot({ path: artifacts + "/teach-scroll-1280-dark.png", fullPage: false });
});
