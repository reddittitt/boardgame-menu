/* Mirrors the game-page "You may also enjoy" rules in index.html. */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const SIMILAR_CAP = 6;
const KIND_ROWS = [
  ["party", "Party"],
  ["kids", "Kids"],
  ["coop", "Cooperative"],
  ["strategy", "Strategy"],
  ["card", "Card game"],
  ["puzzle", "Puzzle / tile"],
  ["dice", "Dice"],
  ["word", "Trivia / word"],
  ["duel", "Two-player duel"]
];
const HREF_RE = /^\/boardgame\/\d+\/[a-z0-9-]+$/i;
const IMAGE_RE = /^https:\/\/cf\.geekdo-images\.com\/[A-Za-z0-9_@./:=()+-]+$/;

export function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[:'"]/g, "")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function kindsOf(game) {
  return game && game.picker && Array.isArray(game.picker.kinds) ? game.picker.kinds : [];
}
function mechanicOf(game) {
  return game && game.picker && game.picker.mechanic ? String(game.picker.mechanic).trim() : "";
}
function kindPhrase(source, other) {
  const a = kindsOf(source);
  const b = kindsOf(other);
  for (const row of KIND_ROWS) {
    if (a.includes(row[0]) && b.includes(row[0])) return "Same kind: " + row[1];
  }
  return "";
}
function why(source, other, fromBgg) {
  const parts = [];
  if (fromBgg) parts.push("BGG fans also like");
  const mechanic = mechanicOf(source);
  const otherMechanic = mechanicOf(other);
  if (mechanic && otherMechanic && mechanic === otherMechanic) parts.push("Same mechanic: " + mechanic);
  if (!fromBgg) {
    const kind = other ? kindPhrase(source, other) : "";
    if (kind) parts.push(kind);
  }
  return parts.join(". ");
}
function coverUrl(game) {
  if (game.coverUrl) return String(game.coverUrl);
  if (game.cover) {
    const c = String(game.cover).trim();
    if (/^https?:\/\//i.test(c)) return c;
    if (/\.(png|jpe?g|webp|gif|avif|svg)$/i.test(c)) return "/" + c.replace(/^\//, "");
  }
  return "/covers/" + game.slug + ".webp";
}

export function loadSimilarModel() {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const jsonStart = html.indexOf('<script id="games-json"');
  const json = JSON.parse(html.slice(html.indexOf(">", jsonStart) + 1, html.indexOf("</script>", jsonStart)));
  const dir = path.join(root, "data", "similar");
  const meta = JSON.parse(fs.readFileSync(path.join(dir, "_meta.json"), "utf8"));
  const games = {};
  const order = [];
  for (const name of json.names || []) {
    const slug = slugify(name);
    const game = Object.assign({ name: name, slug: slug }, (json.enrich && json.enrich[slug]) || {});
    games[slug] = game;
    order.push(slug);
  }
  const slugById = {};
  const byId = {};
  order.forEach(function (slug) {
    const id = games[slug].bggId ? String(games[slug].bggId) : "";
    if (id && !slugById[id]) slugById[id] = slug;
    const rows = JSON.parse(fs.readFileSync(path.join(dir, slug + ".json"), "utf8"));
    if (id) byId[id] = rows;
  });
  return { games, order, slugById, similar: Object.assign({}, meta, { byId: byId }), owners: json.ownersByBggId || {} };
}

export function cardsFor(model, slug) {
  const game = model.games[slug];
  const cards = [];
  if (!game || !game.bggId) return cards;
  const used = {};
  used[slug] = true;
  const rows = model.similar.byId && Array.isArray(model.similar.byId[String(game.bggId)])
    ? model.similar.byId[String(game.bggId)]
    : [];
  rows.forEach(function (row) {
    if (cards.length >= SIMILAR_CAP || !row || typeof row !== "object") return;
    const id = String(row.id || "").trim();
    if (!/^\d+$/.test(id) || id === String(game.bggId)) return;
    const name = String(row.name || "").replace(/\s+/g, " ").trim();
    if (!name || name.length > 180) return;
    const href = String(row.href || "").trim();
    if (!HREF_RE.test(href)) return;
    let target = model.slugById[id] || "";
    if (target && !model.games[target]) target = "";
    if (target && used[target]) return;
    if (target) {
      used[target] = true;
      const other = model.games[target];
      cards.push({
        name: other.name || name,
        href: "/game/" + target + "/",
        cover: coverUrl(other),
        flag: "",
        meta: why(game, other, true) || "BGG fans also like",
        fallback: false,
        external: false
      });
      return;
    }
    if (used["bgg:" + id]) return;
    used["bgg:" + id] = true;
    const owners = model.owners[id];
    const image = IMAGE_RE.test(String(row.image || "")) ? String(row.image) : "";
    cards.push({
      name: name,
      href: "https://boardgamegeek.com" + href,
      cover: image,
      flag: Array.isArray(owners) && owners.length ? "" : "Not in a collection",
      meta: "BGG fans also like",
      fallback: false,
      external: true
    });
  });
  if (cards.length >= SIMILAR_CAP) return cards;
  const extra = [];
  model.order.forEach(function (otherSlug) {
    if (used[otherSlug]) return;
    const other = model.games[otherSlug];
    if (!other || !other.name) return;
    const mechanic = mechanicOf(game);
    const same = !!(mechanic && mechanicOf(other) === mechanic);
    const kind = kindPhrase(game, other);
    if (!same && !kind) return;
    extra.push({ slug: otherSlug, name: other.name, score: same ? 2 : 1 });
  });
  extra.sort(function (a, b) {
    if (b.score !== a.score) return b.score - a.score;
    return a.name < b.name ? -1 : (a.name > b.name ? 1 : 0);
  });
  extra.forEach(function (item) {
    if (cards.length >= SIMILAR_CAP) return;
    const other = model.games[item.slug];
    const meta = why(game, other, false);
    if (!meta) return;
    used[item.slug] = true;
    cards.push({
      name: other.name,
      href: "/game/" + item.slug + "/",
      cover: coverUrl(other),
      flag: "",
      meta: meta,
      fallback: true,
      external: false
    });
  });
  return cards;
}
