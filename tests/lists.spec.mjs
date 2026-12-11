import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { expect, test } from "@playwright/test";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ARTIFACTS = "/opt/cursor/artifacts";
const lists = JSON.parse(fs.readFileSync(path.join(root, "data/lists.json"), "utf8"));
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const PEOPLE = ["Cody", "Zeek", "Tim", "John", "Ryan", "Andrew"];

function slugify(value) {
  return String(value || "").toLowerCase()
    .replace(/[:'"]/g, "")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}
function blankFacet(value) {
  const text = String(value == null ? "" : value).trim();
  return !text || /^(none|varies|n\/a|unknown|—|-)$/i.test(text);
}
function playerSpan(value) {
  if (blankFacet(value)) return null;
  const text = String(value).trim();
  const nums = text.match(/\d+/g);
  if (!nums) return null;
  const values = nums.map(Number);
  const min = Math.min(...values);
  let max = Math.max(...values);
  const open = /(\+|or more|and up)/i.test(text);
  if (open) max = Math.max(max, 99);
  return { min, max, open };
}
function countIncluded(span, pick) {
  if (!span || !pick) return false;
  if (String(pick) === "7") return span.max >= 7;
  const n = parseInt(pick, 10);
  if (!n) return false;
  return n >= span.min && n <= span.max;
}
function playMinutes(game, pickedPlayers) {
  if (!blankFacet(game.time)) {
    const text = String(game.time).trim();
    const nums = text.match(/\d+(?:\.\d+)?/g);
    if (nums) {
      const values = nums.map(Number).filter((n) => Number.isFinite(n));
      if (values.length) {
        const min = Math.min(...values);
        const max = Math.max(...values);
        if (/\bper\s+player\b/i.test(text)) {
          const span = playerSpan(game.players);
          const count = pickedPlayers || 0;
          if (count) return { min: min * count, max: max * count };
          if (!span) return null;
          const hi = span.open ? Math.max(span.min, 12) : span.max;
          return { min: min * span.min, max: max * hi };
        }
        return { min, max };
      }
    }
  }
  const bgg = game.bggTime;
  if (!bgg || typeof bgg !== "object") return null;
  const bmin = Number(bgg.min);
  const bmax = Number(bgg.max);
  if (!Number.isFinite(bmin) || !Number.isFinite(bmax) || bmin <= 0 || bmax < bmin) return null;
  return { min: bmin, max: bmax };
}
function weightBand(value) {
  const n = typeof value === "number" ? value : parseFloat(value);
  if (!Number.isFinite(n)) return "";
  if (n < 2) return "light";
  if (n < 2.5) return "medium-light";
  if (n < 3.5) return "medium";
  if (n < 4) return "medium-heavy";
  return "heavy";
}
function timeHits(span, bucket) {
  if (!bucket) return true;
  if (!span || !(span.min <= span.max)) return false;
  if (bucket === "under30") return span.min < 30;
  if (bucket === "30-60") return span.max >= 30 && span.min <= 60;
  if (bucket === "60-120") return span.max >= 60 && span.min <= 120;
  if (bucket === "120") return span.max >= 120;
  return false;
}
function inView(game, view) {
  if (game && game.unowned === true) return view === "all";
  if (view === "group") return game.group === true;
  if (view === "mine") {
    if (game.mine === true) return true;
    if (game.group === true) return false;
    return true;
  }
  return true;
}
function matchesFacets(game, picks) {
  if (picks.players) {
    const source = picks.best ? (game.playerPoll && game.playerPoll.best) : game.players;
    if (!countIncluded(playerSpan(source), picks.players)) return false;
  }
  if (picks.time && !timeHits(playMinutes(game, parseInt(picks.players, 10) || 0), picks.time)) return false;
  if (picks.weight && weightBand(game.weight) !== picks.weight) return false;
  if (picks.who && picks.who.length && !picks.who.some((name) => (game.owners || []).indexOf(name) !== -1)) return false;
  const query = String(picks.q || "").toLowerCase();
  if (query) {
    if (String(game.name || "").toLowerCase().indexOf(query) !== -1) return true;
    const extra = Array.isArray(game.aliases) ? game.aliases : [];
    if (!extra.some((name) => String(name || "").toLowerCase().indexOf(query) !== -1)) return false;
  }
  return true;
}
function orderOwners(list) {
  return PEOPLE.filter((name) => list.indexOf(name) !== -1);
}
function ownersFor(map, bggId) {
  const row = map[String(bggId || "")];
  return Array.isArray(row) ? row.slice() : [];
}

const jsonStart = html.indexOf('<script id="games-json"');
const raw = JSON.parse(html.slice(html.indexOf(">", jsonStart) + 1, html.indexOf("</script>", jsonStart)));
const games = {};
(raw.names || []).forEach((name) => {
  const slug = slugify(name);
  const game = Object.assign({ name, slug }, (raw.enrich && raw.enrich[slug]) || {});
  let gathered = ownersFor(raw.ownersByBggId || {}, game.bggId);
  if (String(game.bggId) === "13") gathered = gathered.concat(ownersFor(raw.ownersByBggId || {}, "152959"));
  if (game.unowned === true) {
    /* not owned */
  } else if (game.mine === true || (game.mine !== true && game.group !== true)) {
    if (gathered.indexOf("Cody") === -1) gathered.push("Cody");
  }
  game.owners = orderOwners(gathered);
  games[slug] = game;
});

function category(id) {
  return lists.categories.find((item) => item.id === id);
}
function rowsFor(id) {
  return category(id).games.map((entry) => {
    const game = games[entry.slug];
    return {
      slug: entry.slug,
      basis: entry.basis,
      name: game.name,
      bggRating: game.bggRating,
      myRating: game.myRating,
      weight: game.weight,
      time: game.time,
      bggTime: game.bggTime,
      players: game.players,
      game
    };
  });
}
function sortMetric(row, sort) {
  if (sort === "rating" || sort === "my") {
    const source = sort === "my" ? row.myRating : row.bggRating;
    const rating = typeof source === "number" ? source : parseFloat(source);
    return Number.isFinite(rating) ? rating : null;
  }
  if (sort === "light") {
    const weight = typeof row.weight === "number" ? row.weight : parseFloat(row.weight);
    return Number.isFinite(weight) ? weight : null;
  }
  if (sort === "time") {
    const span = playMinutes(row, 0);
    if (!span || !(span.min <= span.max)) return null;
    return span.min;
  }
  return null;
}
const BASIS_RANK = { named: 0, similar: 1, criteria: 2 };
function sortedSlugs(id, sort, picks, view) {
  const rows = rowsFor(id).filter((row) => inView(row.game, view) && matchesFacets(row.game, picks));
  rows.sort((a, b) => {
    if (sort === "named") {
      const ra = Object.prototype.hasOwnProperty.call(BASIS_RANK, a.basis) ? BASIS_RANK[a.basis] : 9;
      const rb = Object.prototype.hasOwnProperty.call(BASIS_RANK, b.basis) ? BASIS_RANK[b.basis] : 9;
      if (ra !== rb) return ra - rb;
    } else if (sort === "rating" || sort === "my" || sort === "light" || sort === "time") {
      const va = sortMetric(a, sort);
      const vb = sortMetric(b, sort);
      const ma = va == null;
      const mb = vb == null;
      if (ma !== mb) return ma ? 1 : -1;
      if (!ma && va !== vb) return (sort === "rating" || sort === "my") ? vb - va : va - vb;
    }
    return a.name.localeCompare(b.name);
  });
  return rows.map((row) => row.slug);
}
function pickOneDecimal(value) {
  const n = typeof value === "number" ? value : parseFloat(value);
  if (!Number.isFinite(n)) return "";
  return (Math.round(n * 10) / 10).toFixed(1);
}
function pickBlurbText(game) {
  const picker = game && game.picker;
  if (!picker) return "";
  const desc = picker.desc ? String(picker.desc).trim() : "";
  if (desc) return desc;
  return picker.blurb ? String(picker.blurb).trim() : "";
}
function pickMechanicSlot(game) {
  const mechanic = game && game.picker && game.picker.mechanic ? String(game.picker.mechanic).trim() : "";
  return mechanic || "\u2014";
}
function pickRatingSlot(game) {
  const text = pickOneDecimal(game && game.bggRating);
  return "Rating " + (text || "\u2014") + " / 10";
}
function listsBggRatingSlot(game) {
  const text = pickOneDecimal(game && game.bggRating);
  return "BGG rating " + (text || "\u2014") + " / 10";
}
function listsMyRatingText(value) {
  const n = typeof value === "number" ? value : parseFloat(value);
  if (!Number.isFinite(n)) return "";
  const rounded = Math.round(n * 10) / 10;
  if (Math.abs(rounded - Math.round(rounded)) < 1e-9) return String(Math.round(rounded));
  return rounded.toFixed(1);
}
function listsMyRatingSlot(game) {
  const text = listsMyRatingText(game && game.myRating);
  return "My rating " + (text || "\u2014");
}
function listsRatingsText(game) {
  return listsBggRatingSlot(game) + " \u00b7 " + listsMyRatingSlot(game) + " \u00b7 " + pickCountSlot(game);
}
function pickCountSlot(game) {
  const picker = game && game.picker;
  const box = picker && picker.box ? String(picker.box).trim() : "";
  if (box) {
    const best = picker.best != null ? String(picker.best).trim() : "";
    if (best) return "Players " + box + " \u00b7 Best " + best;
    return "Players " + box;
  }
  const players = game && game.players ? String(game.players).trim() : "";
  if (players) return "Players " + players;
  return "Players \u2014";
}
function indexCount(item) {
  const named = item.counts.named;
  const similar = item.counts.similar;
  let text = item.counts.total + " games";
  if (named + similar > 0) text += " \u00b7 " + named + " on creator lists";
  return text;
}

async function blockLive(page) {
  await page.route("**/*script.google.com/**", (route) => route.abort());
  await page.route("**/*script.googleusercontent.com/**", (route) => route.abort());
}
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
    return empty ? shown === 0 : cards === shown;
  });
}
async function openFilters(page) {
  const toggle = page.locator("#filter-toggle");
  if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.click();
  await expect(page.locator("#catalog-filter-panel")).toBeVisible();
}
async function cardSlugs(page) {
  return page.locator("#game-grid a.card").evaluateAll((els) => els.map((anchor) => {
    const match = (anchor.getAttribute("href") || "").match(/\/game\/([^/]+)\//);
    return match ? decodeURIComponent(match[1]) : "";
  }));
}
async function noOverflow(page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}
function row(page, slug) {
  return page.locator(".list-game").filter({ has: page.locator('a.card[href="/game/' + slug + '/"]') });
}

test.beforeEach(async ({ page }) => {
  await blockLive(page);
});

test("homepage Lists link opens an index of the ten categories", async ({ page }) => {
  await page.goto("/#/");
  const link = page.locator(".all-games-bar a.lists-entry");
  await expect(link).toHaveText("Lists");
  await expect(link).toHaveAttribute("href", "#/lists");
  const box = await link.boundingBox();
  expect(box.height).toBeGreaterThanOrEqual(44);
  await link.click();
  await expect(page).toHaveURL(/#\/lists$/);
  await expect(page.locator("#app h1")).toHaveText("Lists");
  await expect(page.locator(".lists-lead")).toHaveText("Curated groups of games from our collection, with the creator lists behind them. Some cards are games those lists recommend that are not in a collection.");
  await expect(page.locator("a.lists-card")).toHaveCount(10);
  for (const item of lists.categories) {
    const card = page.locator('a.lists-card[href="#/lists/' + item.id + '"]');
    await expect(card.locator("h2")).toHaveText(item.title);
    await expect(card.locator(".lists-count")).toHaveText(indexCount(item));
  }
  await expect(page.locator(".all-games-bar a.lists-entry")).toHaveAttribute("aria-current", "page");
  await page.locator('a.lists-card[href="#/lists/travel"]').click();
  await expect(page).toHaveURL(/#\/lists\/travel$/);
  await expect(page.locator("#app h1")).toHaveText("Travel & Plane Games");
});

test("lists routes, unknown ids, reload, and browser history", async ({ page }) => {
  for (const item of lists.categories) {
    await page.goto("/#/lists/" + item.id);
    await expect(page.locator("#app h1")).toHaveText(item.title);
    await expect(page.locator(".lists-definition")).toHaveText(item.definition);
    await waitForList(page);
  }
  await page.goto("/#/lists/not-a-list");
  await expect(page.locator(".lists-missing")).toHaveText("That list does not exist.");
  await expect(page.locator("#app h1")).toHaveText("Lists");
  await expect(page.locator("a.lists-card")).toHaveCount(10);

  await page.goto("/#/lists");
  await page.reload();
  await expect(page.locator("#app h1")).toHaveText("Lists");
  await expect(page.locator("a.lists-card")).toHaveCount(10);

  await page.locator('a.lists-card[href="#/lists/family"]').click();
  await expect(page.locator("#app h1")).toHaveText("Family & Kids");
  await waitForList(page);
  await page.locator("#game-grid a.card").first().click();
  await expect(page.locator("h2.title")).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/#\/lists\/family$/);
  await expect(page.locator("#app h1")).toHaveText("Family & Kids");
  await page.goBack();
  await expect(page).toHaveURL(/#\/lists$/);
  await expect(page.locator("#app h1")).toHaveText("Lists");
  await page.goForward();
  await expect(page.locator("#app h1")).toHaveText("Family & Kids");
  await page.goForward();
  await expect(page.locator("h2.title")).toBeVisible();
});

test("category pages list the json games", async ({ page }) => {
  await page.goto("/#/lists/travel");
  await waitForList(page);
  await expect(page.locator("#search-count")).toHaveText("85 games");
  expect(await cardSlugs(page)).toEqual(sortedSlugs("travel", "my", {}, "all"));
  await page.goto("/#/lists/family");
  await waitForList(page);
  await expect(page.locator("#search-count")).toHaveText("48 games");
  expect(await cardSlugs(page)).toEqual(sortedSlugs("family", "my", {}, "all"));
  for (const item of lists.categories) {
    if (item.id === "travel" || item.id === "family") continue;
    await page.goto("/#/lists/" + item.id);
    await waitForList(page);
    await expect(page.locator("#search-count")).toHaveText(item.counts.total + " games");
    const slugs = await cardSlugs(page);
    expect(slugs.length).toBe(item.counts.total);
    expect(slugs[0]).toBe(sortedSlugs(item.id, "my", {}, "all")[0]);
    expect(slugs[slugs.length - 1]).toBe(sortedSlugs(item.id, "my", {}, "all")[item.counts.total - 1]);
  }
});

test("category filters stay in the url and off bgq_filters", async ({ page }) => {
  const marker = JSON.stringify({ players: "6", best: true, time: "120", weight: "heavy", who: ["Andrew"], q: "bgq-filters-leak-check" });
  await page.addInitScript((stored) => {
    sessionStorage.setItem("bgq_filters", stored);
  }, marker);
  await page.goto("/#/lists/travel");
  await waitForList(page);
  await expect(page.locator("#search-count")).toHaveText("85 games");
  expect(await page.evaluate(() => sessionStorage.getItem("bgq_filters"))).toBe(marker);

  async function expectFilter(id, picks, view) {
    const expected = sortedSlugs(id, "my", picks, view || "all");
    expect(expected.length).toBeLessThan(category(id).counts.total);
    await expect(page.locator("#search-count")).toHaveText(expected.length + " of " + category(id).counts.total + " games");
    await waitForList(page);
    expect(await cardSlugs(page)).toEqual(expected);
  }

  await openFilters(page);
  await page.getByRole("button", { name: "2 players", exact: true }).click();
  await expect(page).toHaveURL(/players=2/);
  await expectFilter("travel", { players: "2" });
  await page.getByRole("button", { name: "Best at this player count", exact: true }).click();
  await expect(page).toHaveURL(/best=1/);
  await expectFilter("travel", { players: "2", best: true });
  await page.locator("#catalog-clear").click();
  await waitForList(page);
  await expect(page.locator("#search-count")).toHaveText("85 games");
  expect(await cardSlugs(page)).toEqual(sortedSlugs("travel", "my", {}, "all"));

  await openFilters(page);
  await page.getByRole("button", { name: "Under 30 minutes", exact: true }).click();
  await expectFilter("travel", { time: "under30" });
  await page.getByRole("button", { name: "Under 30 minutes", exact: true }).click();
  await page.getByRole("button", { name: "Light weight", exact: true }).click();
  await expectFilter("travel", { weight: "light" });
  await page.getByRole("button", { name: "Light weight", exact: true }).click();
  await page.locator("#search").fill("hive");
  await expectFilter("travel", { q: "hive" });
  await page.locator("#search-clear").click();
  await waitForList(page);

  await page.getByRole("button", { name: "Tim\u2019s games", exact: true }).click();
  await expect(page).toHaveURL(/who=tim/);
  await expectFilter("travel", { who: ["Tim"] });
  await expect(page.locator("#lists-who-hint")).toHaveText("Showing games on this list that Tim also own.");
  await page.locator("#catalog-clear").click();
  await waitForList(page);
  await expect(page.locator("#lists-who-hint")).toBeHidden();

  await page.goto("/#/lists/two-player");
  await waitForList(page);
  await page.locator('.collection-filter button[data-collection="group"]').click();
  await expect(page).toHaveURL(/collection=group/);
  await expectFilter("two-player", {}, "group");
  await page.locator('.collection-filter button[data-collection="mine"]').click();
  await expect(page).toHaveURL(/collection=mine/);
  await waitForList(page);
  const mine = sortedSlugs("two-player", "my", {}, "mine");
  expect(await cardSlugs(page)).toEqual(mine);
  await page.locator('.collection-filter button[data-collection="all"]').click();
  await waitForList(page);
  await expect(page.locator("#search-count")).toHaveText("75 games");

  const url = page.url();
  await page.reload();
  await waitForList(page);
  await expect(page).toHaveURL(url);
  expect(await page.evaluate(() => sessionStorage.getItem("bgq_filters"))).toBe(marker);
});

test("sort options reorder the category and survive a reload", async ({ page }, testInfo) => {
  await page.goto("/#/lists/travel");
  await waitForList(page);
  await expect(page.locator("#lists-sort")).toHaveValue("my");
  await expect(page).not.toHaveURL(/[?&]sort=/);
  expect(await cardSlugs(page)).toEqual(sortedSlugs("travel", "my", {}, "all"));
  const nameOrder = sortedSlugs("travel", "name", {}, "all");
  expect((await cardSlugs(page)).join(",")).not.toBe(nameOrder.join(","));
  if (testInfo.project.name === "phone") {
    fs.mkdirSync(ARTIFACTS, { recursive: true });
    await page.setViewportSize({ width: 390, height: 2200 });
    await page.evaluate(() => {
      const header = document.querySelector("header");
      if (header) header.style.position = "static";
      const games = document.querySelectorAll("#game-grid .list-game");
      Array.prototype.forEach.call(games, function (el, index) { el.hidden = index > 2; });
      window.scrollTo(0, 0);
    });
    const sortBox = await page.locator(".lists-sort-row").boundingBox();
    const lastBox = await page.locator("#game-grid .list-game").nth(2).boundingBox();
    await page.screenshot({
      path: path.join(ARTIFACTS, "lists-travel-my-rating-phone-light.png"),
      clip: {
        x: 0,
        y: Math.max(0, sortBox.y - 8),
        width: 390,
        height: lastBox.y + lastBox.height - Math.max(0, sortBox.y - 8) + 12
      }
    });
    await page.evaluate(() => {
      document.querySelectorAll("#game-grid .list-game").forEach(function (el) { el.hidden = false; });
    });
    await page.setViewportSize({ width: 390, height: 844 });
  }
  for (const sort of ["name", "named", "rating", "light", "time"]) {
    await page.locator("#lists-sort").selectOption(sort);
    await expect(page).toHaveURL(new RegExp("sort=" + sort));
    await waitForList(page);
    const order = await cardSlugs(page);
    expect(order).toEqual(sortedSlugs("travel", sort, {}, "all"));
    expect(order.join(",")).not.toBe(sortedSlugs("travel", "my", {}, "all").join(","));
  }
  await page.reload();
  await waitForList(page);
  await expect(page.locator("#lists-sort")).toHaveValue("time");
  expect(await cardSlugs(page)).toEqual(sortedSlugs("travel", "time", {}, "all"));
  await expect(page).toHaveURL(/sort=time/);
  await page.locator("#lists-sort").selectOption("my");
  await waitForList(page);
  await expect(page).not.toHaveURL(/[?&]sort=/);
  await expect(page.locator("#lists-sort")).toHaveValue("my");
  expect(await cardSlugs(page)).toEqual(sortedSlugs("travel", "my", {}, "all"));
  await page.reload();
  await waitForList(page);
  await expect(page.locator("#lists-sort")).toHaveValue("my");
  await expect(page).not.toHaveURL(/[?&]sort=/);
});

test("a fresh category visit uses my rating even when an older sort is stored", async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem("bgq_lists_return", JSON.stringify({ hash: "#/lists/travel?sort=name", scrollY: 20, at: Date.now() }));
    sessionStorage.setItem("bgq_filters", JSON.stringify({ players: "2", sort: "name" }));
  });
  await page.goto("/#/lists/travel");
  await waitForList(page);
  await expect(page.locator("#lists-sort")).toHaveValue("my");
  await expect(page).not.toHaveURL(/[?&]sort=/);
  expect(await cardSlugs(page)).toEqual(sortedSlugs("travel", "my", {}, "all"));
  expect(await page.evaluate(() => sessionStorage.getItem("bgq_filters"))).toContain("sort");
});

test("notes, credits, and the whose hint", async ({ page }) => {
  await page.goto("/#/lists/travel");
  await waitForList(page);
  const flip = row(page, "flip-7");
  await expect(flip.locator(".list-note").first()).toContainText("On Actualol: 10 Small Games Perfect For Travel (Aug 2025)");
  const link = flip.locator(".list-note a").first();
  await expect(link).toHaveAttribute("href", lists.sources["ACT-TRAVEL"].url);
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener");
  await expect(flip.locator("summary")).toHaveText("+2 more lists");
  await flip.locator("summary").click();
  await expect(flip.locator(".list-note")).toHaveCount(3);

  const hive = row(page, "hive-pocket");
  const similar = await hive.locator(".list-note").first().innerText();
  expect(similar.startsWith("Similar to \u201c")).toBe(true);
  expect(similar.startsWith("On")).toBe(false);
  expect(similar).toContain("Hive Pocket");
  await expect(hive.locator(".list-note").first()).not.toContainText(/^On/);

  await expect(row(page, "castle-combo").locator(".list-note")).toHaveCount(0);
  await expect(page.locator(".lists-rule")).toContainText(category("travel").rule);

  const credits = page.locator(".lists-credits");
  await expect(credits).toHaveJSProperty("open", false);
  await credits.locator("summary").click();
  await expect(credits.locator("a")).toHaveCount(category("travel").sources.length);
  const hrefs = await credits.locator("a").evaluateAll((els) => els.map((anchor) => anchor.getAttribute("href")));
  expect(hrefs.slice().sort()).toEqual(category("travel").sources.map((id) => lists.sources[id].url).slice().sort());
  await expect(credits.getByRole("heading", { name: "Also from sites" })).toBeVisible();
  const pubs = credits.locator("section").last();
  await expect(pubs.locator("h2")).toHaveText("Also from sites");
  await expect(pubs.locator("a")).toHaveCount(3);

  await expect(page.locator(".lists-page")).not.toContainText("View on publisher site");
  const quiet = await page.evaluate(() => {
    const root = document.querySelector(".lists-page").cloneNode(true);
    const facet = root.querySelector('[data-facet="whose"]');
    if (facet) facet.remove();
    const hint = root.querySelector("#lists-who-hint");
    if (hint) hint.remove();
    return root.textContent || "";
  });
  for (const name of PEOPLE) expect(quiet).not.toMatch(new RegExp("\\b" + name + "\\b"));

  await page.goto("/#/lists/gateway");
  await waitForList(page);
  await expect(page.locator(".lists-rule")).toHaveCount(0);
});

test("a game opened from a list returns to that list", async ({ page }) => {
  await page.goto("/#/lists/travel?players=2");
  await waitForList(page);
  const target = await page.evaluate(() => {
    const cards = Array.prototype.slice.call(document.querySelectorAll("#game-grid a.card"));
    const card = cards[cards.length - 1];
    card.scrollIntoView({ block: "center" });
    return { href: card.getAttribute("href"), name: card.querySelector("h2").textContent, y: window.scrollY };
  });
  expect(target.y).toBeGreaterThan(40);
  await page.locator('a.card[href="' + target.href + '"]').click();
  await expect(page.locator("h2.title")).toHaveText(target.name);
  const back = page.locator("a.back-link").first();
  await expect(back).toHaveText("\u2190 Lists");
  const href = await back.getAttribute("href");
  expect(href).toContain("#/lists/travel");
  expect(href).toContain("players=2");
  await expect(page.locator(".all-games-bar")).toBeHidden();
  const stored = await page.evaluate(() => JSON.parse(sessionStorage.getItem("bgq_lists_return")));
  expect(stored.hash).toContain("#/lists/travel");
  expect(stored.hash).toContain("players=2");
  expect(stored.scrollY).toBeGreaterThan(40);
  expect(stored.at).toBeGreaterThan(0);
  await back.click();
  await expect(page.locator("#app h1")).toHaveText("Travel & Plane Games");
  await expect(page).toHaveURL(/players=2/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(40);

  await page.goto("/#/");
  await page.locator('a.card[href="/game/azul/"]').first().click();
  await expect(page.locator("h2.title")).toHaveText("Azul");
  await expect(page.locator("a.back-link").first()).toHaveAttribute("href", "#/");
  await expect(page.locator("a.back-link").first()).toHaveText("\u2190 All games");
});

test("a direct game visit ignores a stored lists return", async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem("bgq_lists_return", JSON.stringify({ hash: "#/lists/travel?players=2", scrollY: 400, at: Date.now() }));
  });
  await page.goto("/game/azul/");
  await expect(page.locator("a.back-link").first()).toHaveAttribute("href", "#/");
  await expect(page.locator(".all-games-bar")).toBeHidden();
});

test("category rows show the picker description and keep list notes", async ({ page }, testInfo) => {
  await page.goto("/#/lists/travel");
  await waitForList(page);
  const flipGame = games["flip-7"];
  const flip = row(page, "flip-7");
  await expect(flip.locator(".pick-blurb")).toHaveText(pickBlurbText(flipGame));
  await expect(flip.locator(".pick-tags")).toHaveText(pickMechanicSlot(flipGame));
  expect(Number.isFinite(flipGame.myRating)).toBe(true);
  await expect(flip.locator(".pick-ratings")).toHaveText(listsRatingsText(flipGame));
  await expect(flip.locator(".pick-ratings")).toContainText("BGG rating");
  await expect(flip.locator(".pick-ratings")).toContainText("My rating " + listsMyRatingText(flipGame.myRating));
  await expect(flip.locator(".sub")).toHaveText("20 min \u2022 2024");
  await expect(flip.locator(".pick-heart")).toHaveCount(0);
  await expect(flip.locator(".list-note").first()).toContainText("On Actualol: 10 Small Games Perfect For Travel (Aug 2025)");

  const hiveGame = games["hive-pocket"];
  const hive = row(page, "hive-pocket");
  await expect(hive.locator(".pick-blurb")).toHaveText(pickBlurbText(hiveGame));
  await expect(hive.locator(".pick-tags")).toHaveText(pickMechanicSlot(hiveGame));
  await expect(hive.locator(".pick-ratings")).toHaveText(listsRatingsText(hiveGame));
  await expect(hive.locator(".list-note").first()).toContainText("Hive Pocket");

  const travelBlurbs = category("travel").games.filter((entry) => pickBlurbText(games[entry.slug])).length;
  await expect(page.locator("#game-grid .pick-blurb")).toHaveCount(travelBlurbs);
  async function descriptionOverflow() {
    return page.evaluate(() => {
      const nodes = document.querySelectorAll("#game-grid .pick-blurb, #game-grid .pick-meta");
      return Array.from(nodes).filter((el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1).map((el) => {
        const card = el.closest(".list-game") && el.closest(".list-game").querySelector("a.card");
        const slug = card ? card.getAttribute("href") : "";
        return slug + " " + el.className;
      });
    });
  }
  await page.evaluate(() => document.documentElement.removeAttribute("data-theme"));
  await noOverflow(page);
  expect(await descriptionOverflow()).toEqual([]);
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
  await noOverflow(page);
  expect(await descriptionOverflow()).toEqual([]);
  await page.evaluate(() => document.documentElement.removeAttribute("data-theme"));

  if (testInfo.project.name === "phone" || testInfo.project.name === "desktop") {
    fs.mkdirSync(ARTIFACTS, { recursive: true });
    const label = testInfo.project.name === "phone" ? "phone" : "desktop";
    async function shoot(theme) {
      await page.evaluate((value) => {
        if (value) document.documentElement.setAttribute("data-theme", value);
        else document.documentElement.removeAttribute("data-theme");
        const header = document.querySelector("header");
        if (header) header.style.position = "static";
        const games = document.querySelectorAll("#game-grid .list-game");
        Array.prototype.forEach.call(games, function (el, index) { el.hidden = index > 3; });
      }, theme);
      const file = "lists-travel-descriptions-" + label + "-" + (theme || "light") + ".png";
      await page.locator("#game-grid").screenshot({ path: path.join(ARTIFACTS, file) });
      await page.evaluate(() => {
        const games = document.querySelectorAll("#game-grid .list-game");
        Array.prototype.forEach.call(games, function (el) { el.hidden = false; });
      });
    }
    await shoot("");
    await shoot("dark");
    await page.evaluate(() => document.documentElement.removeAttribute("data-theme"));
  }

  await page.goto("/#/lists/family");
  await waitForList(page);
  const bluey = games["candy-land-bluey"];
  const blueyRow = row(page, "candy-land-bluey");
  await expect(blueyRow.locator(".pick-blurb")).toHaveText(pickBlurbText(bluey));
  await expect(blueyRow.locator(".pick-ratings")).toHaveText(listsRatingsText(bluey));
  expect(pickCountSlot(bluey)).toBe("Players 2\u20136");
  expect(listsBggRatingSlot(bluey)).toBe("BGG rating \u2014 / 10");
  expect(listsMyRatingSlot(bluey)).toBe("My rating " + listsMyRatingText(bluey.myRating));

  await page.goto("/#/");
  await expect(page.locator("#game-grid a.card").first()).toBeVisible();
  await expect(page.locator("#game-grid .pick-blurb")).toHaveCount(0);
  await expect(page.locator("#game-grid .pick-ratings")).toHaveCount(0);
});

test("picker routes still load", async ({ page }) => {
  await page.goto("/#/pick");
  await expect(page.locator("#pick-page")).toBeVisible();
  await expect(page.locator("h2.title")).toHaveText("Find a game to play");
  await page.goto("/#/pick/results");
  await expect(page.locator("#pick-results")).toBeVisible();
  await expect(page.locator("h2.title")).toHaveText("Vote results");
  await page.goto("/#/night");
  await expect(page.locator(".all-games-bar a.lists-entry")).not.toHaveAttribute("aria-current", "page");
});

test("phone screenshots at 390px", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "phone", "phone screenshots only");
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  await page.goto("/#/");
  await noOverflow(page);
  const listsLink = page.locator(".all-games-bar a.lists-entry");
  const linkBox = await listsLink.boundingBox();
  expect(linkBox.height).toBeGreaterThanOrEqual(44);
  await page.locator(".all-games-bar").screenshot({ path: path.join(ARTIFACTS, "lists-home-bar-phone.png") });

  await listsLink.click();
  await expect(page.locator("a.lists-card")).toHaveCount(10);
  await noOverflow(page);
  await page.screenshot({ path: path.join(ARTIFACTS, "lists-index-phone.png") });

  await page.locator('a.lists-card[href="#/lists/travel"]').click();
  await waitForList(page);
  await noOverflow(page);
  await page.screenshot({ path: path.join(ARTIFACTS, "lists-travel-top-phone.png") });

  await openFilters(page);
  await noOverflow(page);
  const chip = page.locator('.filter-chip[data-facet="players"][data-value="2"]');
  expect((await chip.boundingBox()).height).toBeGreaterThanOrEqual(44);
  expect((await page.locator("#filter-toggle").boundingBox()).height).toBeGreaterThanOrEqual(44);
  expect((await page.locator("#lists-sort").boundingBox()).height).toBeGreaterThanOrEqual(44);
  expect((await page.locator('.collection-filter button[data-collection="all"]').boundingBox()).height).toBeGreaterThanOrEqual(44);
  await page.screenshot({ path: path.join(ARTIFACTS, "lists-travel-filters-phone.png") });

  await page.locator(".lists-credits summary").click();
  await page.locator(".lists-credits").scrollIntoViewIfNeeded();
  await noOverflow(page);
  await page.screenshot({ path: path.join(ARTIFACTS, "lists-travel-credits-phone.png") });

  const hive = row(page, "hive-pocket");
  await hive.scrollIntoViewIfNeeded();
  await noOverflow(page);
  await hive.screenshot({ path: path.join(ARTIFACTS, "lists-travel-similar-phone.png") });

  await hive.locator("a.card").click();
  await expect(page.locator("a.back-link").first()).toHaveText("\u2190 Lists");
  await expect(page.locator(".all-games-bar")).toBeHidden();
  await noOverflow(page);
  await page.screenshot({ path: path.join(ARTIFACTS, "lists-game-back-phone.png") });
});

test("unowned list cards open a real game page without teach content", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const whereReady = page.waitForResponse((res) => res.url().includes("/data/where-to-buy.json"));
  await page.goto("/#/lists/travel");
  await waitForList(page);
  await whereReady;
  await page.locator("#search").fill("Palm Island");
  const card = page.locator("#game-grid .list-game").filter({ hasText: "Palm Island" });
  await expect(card).toHaveCount(1);
  await expect(card.locator(".list-unowned")).toHaveText("Not in a collection");
  await expect(card.locator(".pick-tags")).toHaveCount(0);
  await expect(card).not.toContainText("My rating");
  await expect(card.locator(".list-note a")).toHaveCount(1);
  await expect(card.locator("a.card")).toHaveAttribute("href", /\/game\/palm-island\/?$/);
  await expect(page.locator("#search-count")).toHaveText("1 of 85 games");
  if (testInfo.project.name === "phone") {
    fs.mkdirSync(ARTIFACTS, { recursive: true });
    for (const theme of ["classic", "dark", "darkwood", "neongrid"]) {
      await page.evaluate((value) => {
        document.documentElement.setAttribute("data-theme", value);
        try { localStorage.setItem("theme", value); } catch (err) {}
      }, theme);
      const shot = page.locator("#game-grid .list-game").filter({ hasText: "Palm Island" });
      await expect(shot.locator(".list-unowned")).toBeVisible();
      await shot.locator(".list-unowned").evaluate((el) => el.scrollIntoView({ block: "center" }));
      const label = theme === "classic" ? "light" : theme;
      await page.screenshot({ path: path.join(ARTIFACTS, "lists-unowned-390-" + label + ".png") });
    }
  }
  await card.locator("a.card").click();
  await expect(page).toHaveURL(/\/game\/palm-island\/?$/);
  await expect(page.locator("h2.title")).toHaveText("Palm Island");
  await expect(page.locator(".unowned-badge")).toHaveText("Not in a collection");
  await expect(page.locator(".cover img")).toBeVisible();
  const cover = page.locator(".cover img");
  await expect(cover).toHaveJSProperty("complete", true);
  expect(await cover.evaluate((img) => img.naturalWidth)).toBeGreaterThan(40);
  await expect(page.locator("#teach-link")).toHaveCount(0);
  await expect(page.locator("a.essential-link", { hasText: "Teach it" })).toHaveCount(0);
  await page.goto("/#/");
  await page.locator("#search").fill("Palm Island");
  await expect(page.locator("#game-grid")).toContainText("No games match");
  await expect(page.locator("#game-grid a.card")).toHaveCount(0);
});

test("unowned co-op and party cards show the marker without empty picker fields", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const shots = [
    ["co-op", "The Gang", "lists-unowned-coop-390"],
    ["party", "Decrypto", "lists-unowned-party-390"]
  ];
  for (const [id, name, file] of shots) {
    await page.goto("/#/lists/" + id);
    await waitForList(page);
    await page.locator("#search").fill(name);
    const card = page.locator("#game-grid .list-game").filter({ hasText: name });
    await expect(card).toHaveCount(1);
    await expect(card.locator(".list-unowned")).toHaveText("Not in a collection");
    await expect(card.locator(".list-note a")).toHaveCount(1);
    await expect(card.locator(".pick-tags")).toHaveCount(0);
    await expect(card).not.toContainText("My rating");
    await expect(card.locator(".pick-ratings")).toContainText("BGG rating");
    await expect(card.locator(".pick-ratings")).toContainText("Players");
    if (testInfo.project.name !== "phone") continue;
    fs.mkdirSync(ARTIFACTS, { recursive: true });
    for (const theme of ["classic", "darkwood"]) {
      await page.evaluate((value) => {
        document.documentElement.setAttribute("data-theme", value);
        try { localStorage.setItem("theme", value); } catch (err) {}
      }, theme);
      const shot = page.locator("#game-grid .list-game").filter({ hasText: name });
      await expect(shot.locator(".list-unowned")).toBeVisible();
      await shot.locator("a.card").evaluate((el) => new Promise((resolve) => {
        const finish = () => requestAnimationFrame(() => requestAnimationFrame(resolve));
        if (parseFloat(getComputedStyle(el).opacity) > 0.9) finish();
        else {
          el.addEventListener("animationend", finish, { once: true });
          setTimeout(finish, 500);
        }
      }));
      await shot.locator(".list-unowned").evaluate((el) => el.scrollIntoView({ block: "center" }));
      const label = theme === "classic" ? "light" : theme;
      const target = path.join(ARTIFACTS, file + "-" + label + ".png");
      await page.screenshot({ path: target, animations: "disabled" });
      expect(fs.statSync(target).size).toBeGreaterThan(40000);
    }
  }
});
