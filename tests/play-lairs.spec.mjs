import fs from "fs";
import path from "path";
import { expect, test } from "@playwright/test";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fixture = JSON.parse(fs.readFileSync(path.join(root, "tests/fixtures/lairs-solo-room.json"), "utf8"));
const ARTIFACTS = "/opt/cursor/artifacts";

async function mockRooms(page) {
  await page.route("https://lairs-rooms.bgquick.workers.dev/**", async function (route) {
    const req = route.request();
    const url = new URL(req.url());
    if (req.method() === "OPTIONS") {
      return route.fulfill({
        status: 204,
        headers: {
          "access-control-allow-origin": "http://127.0.0.1:4173",
          "access-control-allow-headers": "Content-Type, Authorization",
          "access-control-allow-methods": "GET, POST, OPTIONS"
        }
      });
    }
    const headers = {
      "content-type": "application/json",
      "access-control-allow-origin": "http://127.0.0.1:4173"
    };
    if (req.method() === "POST" && url.pathname === "/api/rooms") {
      return route.fulfill({ status: 200, headers: headers, body: JSON.stringify(fixture.create) });
    }
    if (url.pathname.indexOf("/api/rooms/") === 0) {
      return route.fulfill({ status: 200, headers: headers, body: JSON.stringify(fixture.get) });
    }
    return route.fulfill({ status: 404, headers: headers, body: JSON.stringify({ error: "missing mock" }) });
  });
}

async function blockExternal(page) {
  const leaked = [];
  await page.route("**/*", function (route) {
    const url = new URL(route.request().url());
    if (url.hostname === "127.0.0.1" || url.hostname === "localhost") return route.continue();
    if (url.hostname === "lairs-rooms.bgquick.workers.dev") return route.fallback();
    if ((page.url() || "").indexOf("/play/lairs") !== -1) {
      leaked.push(route.request().method() + " " + route.request().url());
    }
    return route.abort();
  });
  await mockRooms(page);
  page._leaked = leaked;
}

test.beforeEach(async function ({ page }) {
  const errors = [];
  page.on("pageerror", function (err) { errors.push(String(err)); });
  page.on("console", function (msg) {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page._consoleErrors = errors;
  await blockExternal(page);
});

test.afterEach(async function ({ page }) {
  expect(page._consoleErrors || []).toEqual([]);
  expect(page._leaked || []).toEqual([]);
});

test("Lairs lobby renders and a solo game starts", async function ({ page }, testInfo) {
  await page.goto("/play/lairs/", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "LAIRS" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Play vs AI" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Create friend room" })).toBeVisible();
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  const shot = testInfo.project.name === "phone" ? "play-lairs-lobby-390.png" : "play-lairs-lobby-desktop.png";
  await page.screenshot({ path: path.join(ARTIFACTS, shot), scale: "css" });

  await page.getByRole("button", { name: "Play vs AI" }).click();
  await expect(page.getByText("Build your secret lair", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Seal lair" })).toBeVisible();
  await expect(page).toHaveURL(/\/play\/lairs\/\?room=SMOKE1/);
  const gameShot = testInfo.project.name === "phone" ? "play-lairs-solo-390.png" : "play-lairs-solo-desktop.png";
  await page.screenshot({ path: path.join(ARTIFACTS, gameShot), scale: "css" });
});

test("Lairs game page Play Online opens the hosted app", async function ({ page }, testInfo) {
  await page.goto("/game/lairs/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("h2.title")).toHaveText("Lairs");
  const play = page.locator(".lairs-play-online").getByRole("link", { name: "Play Online", exact: true });
  await expect(play).toHaveAttribute("href", "/play/lairs/");
  await expect(page.locator(".essential-links").getByRole("link", { name: "Rulebook", exact: true })).toBeVisible();
  await expect(page.locator(".essential-links").getByRole("link", { name: "Adventurer's Pack", exact: true })).toBeVisible();
  await expect(page.locator(".essential-links").getByRole("link", { name: "Deeper Dungeons", exact: true })).toBeVisible();
  await expect(page.locator(".essential-links").getByRole("link", { name: "Play Online", exact: true })).toHaveCount(0);
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  const linkShot = testInfo.project.name === "phone" ? "lairs-play-online-390.png" : "lairs-play-online-desktop.png";
  await page.locator(".detail-head-text, .lairs-play-online, .essential-links").first().waitFor();
  await page.locator(".lairs-play-online").screenshot({ path: path.join(ARTIFACTS, linkShot), scale: "css" });
  page._consoleErrors = [];
  await play.click();
  await expect(page.getByRole("heading", { name: "LAIRS" })).toBeVisible();
  await expect(page).toHaveURL(/\/play\/lairs\/?$/);
});
