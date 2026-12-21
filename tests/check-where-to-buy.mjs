/* Where-to-buy data and page wiring. Run: node tests/check-where-to-buy.mjs */
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const dataPath = path.join(root, "data", "where-to-buy.json");
const dataBytes = fs.readFileSync(dataPath);
const data = JSON.parse(dataBytes.toString("utf8"));
const failures = [];

function assert(cond, message) {
  if (!cond) failures.push(message);
}

function slugify(value) {
  return String(value || "").toLowerCase()
    .replace(/[:'"]/g, "")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

const FILE_SHA = "86918a9981af89d0a9cbc23279600fd8cf51530d01db74dfdab3ae423b1f43a9";
assert(crypto.createHash("sha256").update(dataBytes).digest("hex") === FILE_SHA, "where-to-buy.json bytes changed");
assert(data.currency === "USD", "currency");
assert(data.priceIncludesShipping === false, "shipping flag");
assert(Array.isArray(data.storePreference), "store preference");
assert(data.storePreference.join("|") === "GameNerdz|Noble Knight|Gamers Guild|Miniature Market|CoolStuffInc|Amazon|Target", "store preference order");
assert(data.checkedAt === "2026-12-20T19:21:18-05:00", "file checkedAt");
assert(data.games && typeof data.games === "object" && !Array.isArray(data.games), "games object");

const slugs = Object.keys(data.games);
assert(slugs.length === 33, "game count " + slugs.length);

const jsonStart = html.indexOf('<script id="games-json"');
const raw = JSON.parse(html.slice(html.indexOf(">", jsonStart) + 1, html.indexOf("</script>", jsonStart)));
const catalog = new Set((raw.names || []).map(slugify));
const lists = JSON.parse(fs.readFileSync(path.join(root, "data", "lists.json"), "utf8"));
const twoPlayer = new Set((lists.categories.find((category) => category.id === "two-player").games || []).map((game) => game.slug));
const hosts = new Set(["www.gamenerdz.com", "www.nobleknight.com", "www.miniaturemarket.com"]);
const offset = /(?:Z|[+-]\d{2}:\d{2})$/;

slugs.forEach((slug) => {
  const game = data.games[slug];
  assert(catalog.has(slug), slug + " is not a catalog slug");
  assert(game.slug === slug, slug + " slug field");
  assert(typeof game.name === "string" && game.name.trim(), slug + " name");
  assert(typeof game.bggId === "number", slug + " bggId");
  if (Object.prototype.hasOwnProperty.call(game, "compareUrl")) {
    assert(typeof game.compareUrl === "string" && game.compareUrl.startsWith("https://boardgameprices.com/"), slug + " compareUrl");
    assert(!/[?&#](?:tag|ref|utm_)/i.test(game.compareUrl), slug + " compare affiliate");
    assert(!/\/item\/go(?:[/?#]|$)/i.test(game.compareUrl), slug + " compare item go");
  }
  assert(Array.isArray(game.offers) && game.offers.length > 0, slug + " offers");
  const seen = {};
  let cheapestNew = null;
  game.offers.forEach((offer) => {
    const key = offer.store + ":" + offer.condition;
    assert(!seen[key], slug + " duplicate " + key);
    seen[key] = true;
    assert(data.storePreference.indexOf(offer.store) !== -1, slug + " store " + offer.store);
    assert(offer.condition === "new" || offer.condition === "used", slug + " condition");
    assert(typeof offer.price === "number" && offer.price > 0, slug + " price");
    assert(offer.currency === "USD", slug + " currency");
    assert(offer.inStock === true, slug + " inStock");
    assert(offset.test(String(offer.checkedAt || "")), slug + " checkedAt " + offer.checkedAt);
    assert(typeof offer.title === "string" && offer.title.trim(), slug + " title");
    assert(typeof offer.url === "string" && offer.url.startsWith("https://"), slug + " url");
    const host = new URL(offer.url).host;
    assert(hosts.has(host), slug + " host " + host);
    assert(!/[?&#](?:tag|ref|utm_)/i.test(offer.url), slug + " affiliate " + offer.url);
    assert(!/\/item\/go(?:[/?#]|$)/i.test(offer.url), slug + " item go " + offer.url);
    if (offer.quantity != null) assert(Number.isInteger(offer.quantity) && offer.quantity > 0, slug + " quantity");
    if (offer.msrp != null) assert(typeof offer.msrp === "number" && offer.msrp > 0, slug + " msrp");
    if (offer.notes != null) {
      assert(Array.isArray(offer.notes), slug + " notes");
      offer.notes.forEach((note) => assert(typeof note === "string" && note.trim(), slug + " blank note"));
    }
    if (offer.condition === "new" && (cheapestNew == null || offer.price < cheapestNew)) cheapestNew = offer.price;
  });
  game.offers.forEach((offer) => {
    if (offer.condition === "used" && cheapestNew != null) {
      assert(offer.price < cheapestNew, slug + " used " + offer.price + " is not cheaper than " + cheapestNew);
    }
  });
});

const offList = slugs.filter((slug) => !twoPlayer.has(slug)).sort();
assert(offList.join("|") === "everdell|moonrakers-titan-edition", "priced games off the two-player list " + offList.join(","));

assert(!html.includes("gamenerdz.com"), "page does not name GameNerdz hosts");
assert(!html.includes("nobleknight.com"), "page does not name Noble Knight hosts");
assert(!html.includes("miniaturemarket.com"), "page does not name Miniature Market hosts");
assert(!html.includes("boardgameprices.com"), "page does not name BoardGamePrices hosts");
assert(html.includes('"/data/where-to-buy.json"'), "page reads the price file");
assert(html.includes("Where to buy"), "section heading");
assert(html.includes("Prices are the item price and don\\u2019t include shipping."), "shipping line");
assert(html.includes("Compare more prices on BoardGamePrices"), "optional compare link text");
assert(html.includes('rel="noopener"'), "store links use noopener");
assert(html.includes("id=\"where-to-buy-slot\""), "game page slot");
assert(html.includes("whereToBuyFromHtml(g)"), "list row asks for the from line");

const buyAt = html.indexOf("gameExpansionsHtml(g, readStoredFilters().who)");
const afterExpansions = html.slice(buyAt, html.indexOf("componentsHtml", buyAt));
assert(afterExpansions.includes("where-to-buy-slot"), "where to buy follows the expansions list");
const listRow = html.slice(html.indexOf("function listRow("), html.indexOf("function hapticTap("));
assert(!listRow.includes("wtb-from") && !listRow.includes("where-to-buy") && !listRow.includes("Where to buy"), "all games cards are unchanged");
const listsCard = html.slice(html.indexOf("function listsCategoryCard("), html.indexOf("function listsCreditsHtml("));
assert(listsCard.includes("whereToBuyFromHtml(g)"), "lists card includes the from line");
assert(listsCard.includes("data-pack-slug"), "pack swipe row remains");
assert(!listsCard.includes("target="), "lists card does not nest a link");
assert(!listsCard.includes("group-rating") && !listsCard.includes("groupRating"), "list cards do not grow a rating square");

assert(sw.includes('var VERSION = "2026.11.21.151";'), "service worker version");
assert(sw.includes("./data/where-to-buy.json"), "price file is in the shell with the other data files");
const fetchAt = sw.indexOf('addEventListener("fetch"');
const originAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
assert(originAt > fetchAt && originAt < sw.indexOf("respondWith", fetchAt), "cross-origin fetch returns before respondWith");

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("where to buy ok (" + slugs.length + " games)");
