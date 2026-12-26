/* Expansion symbols on game pages. Run: node tests/check-expansion-badges.mjs */
import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];

function assert(cond, message) {
  if (!cond) failures.push(message);
}

function parseGames(html) {
  const jsonStart = html.indexOf('<script id="games-json"');
  return JSON.parse(html.slice(html.indexOf(">", jsonStart) + 1, html.indexOf("</script>", jsonStart)));
}

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const start = html.indexOf("/* expansion-badges:start */");
const end = html.indexOf("/* expansion-badges:end */");
assert(start > 0 && end > start, "badge helpers are marked in index.html");
const api = new Function(
  html.slice(start, end) +
    "\nreturn { expansionShortLabel, visibleExpansionList, gameExpansionsHtml };"
)();

const oldHtml = execFileSync("git", ["show", "origin/main:index.html"], {
  cwd: root,
  encoding: "utf8",
  maxBuffer: 32 * 1024 * 1024
});
const json = parseGames(html);
const oldJson = parseGames(oldHtml);
const OWNER_NAMES = ["Cody", "Zeek", "Tim", "John", "Ryan", "Andrew"];
const map = json.ownersByBggId || {};

function ownersFor(id) {
  const row = map[String(id || "")];
  return Array.isArray(row) ? row.slice() : [];
}
function orderOwners(list) {
  return OWNER_NAMES.filter((name) => list.includes(name));
}
function slugify(value) {
  return String(value).toLowerCase().replace(/[:'"]/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

const games = {};
for (const name of json.names) {
  const slug = slugify(name);
  const game = Object.assign({ name, slug }, json.enrich[slug] || {});
  let gathered = ownersFor(game.bggId);
  if (String(game.bggId) === "13") gathered = gathered.concat(ownersFor("152959"));
  if (game.unowned !== true && (game.mine === true || (game.mine !== true && game.group !== true))) {
    if (!gathered.includes("Cody")) gathered.push("Cody");
  }
  game.owners = orderOwners(gathered);
  (game.expansions || []).forEach((exp) => {
    if (!exp || typeof exp !== "object") return;
    const expOwners = orderOwners(ownersFor(exp.bggId));
    if (expOwners.length) exp.owners = expOwners;
  });
  games[slug] = game;
}

const ever = "Everdell: The Complete Collection";
assert(api.expansionShortLabel(ever, "Pearlbrook") === "Pearlbrook", "Pearlbrook");
assert(api.expansionShortLabel(ever, "Spirecrest") === "Spirecrest", "Spirecrest");
assert(api.expansionShortLabel(ever, "Bellfaire") === "Bellfaire", "Bellfaire");
assert(api.expansionShortLabel(ever, "Newleaf") === "Newleaf", "Newleaf");
assert(api.expansionShortLabel(ever, "Mistwood") === "Mistwood", "Mistwood");
assert(api.expansionShortLabel(ever, "Everdell: Extra! Extra!") === "Extra! Extra!", "Extra! Extra!");
assert(api.expansionShortLabel(ever, "Everdell: Legends") === "Legends", "Legends");
assert(api.expansionShortLabel(ever, "Everdell: Rugwort Pack") === "Rugwort Pack", "Rugwort Pack");
assert(api.expansionShortLabel("Ark Nova", "Ark Nova: Zoo Map Pack 1") === "Zoo Map Pack 1", "Zoo Map Pack 1");
assert(api.expansionShortLabel("Ark Nova", "Marine Worlds") === "Marine Worlds", "Marine Worlds");
assert(api.expansionShortLabel("Wingspan", "Europe Expansion") === "Europe", "Europe Expansion");
assert(api.expansionShortLabel("FlipToons: Season 2", "FlipToons: Big Button 2 Mini-Expansion") === "Big Button 2", "Big Button 2");
assert(api.expansionShortLabel("FlipToons: Season 2", "FlipToons: Big Button Mini-Expansion") === "Big Button", "Big Button");
assert(api.expansionShortLabel("Rebel Princess: Deluxe Edition", "Rebel Princess: Deluxe Edition – Beauty") === "Beauty", "Beauty");
assert(api.expansionShortLabel("Moonrakers: Titan Edition", "Binding Ties") === "Binding Ties", "Binding Ties");
assert(api.expansionShortLabel("Root", "Riverfolk Expansion") === "Riverfolk", "Riverfolk");
assert(api.expansionShortLabel("7 Wonders (Second Edition)", "7 Wonders: Manneken Pis") === "Manneken Pis", "Manneken Pis");
assert(api.expansionShortLabel("Moonrakers: Titan Edition", "Moonrakers: Vanguard Micro-expansion") === "Vanguard Micro-expansion", "Vanguard stays");
assert(api.expansionShortLabel("Root", "Root: Homeland Hirelings Pack") === "Homeland Hirelings Pack", "long label is not renamed");
assert(api.expansionShortLabel("Wandering Towers", "Mini-Spell Expansion #1") === "Mini-Spell Expansion #1", "numbered mini-spell");

function section(game, who) {
  return api.gameExpansionsHtml(game, who);
}
function rosterNames(htmlRow) {
  return [...String(htmlRow || "").matchAll(/class="exp-roster-name">([^<]*)</g)].map((match) =>
    match[1].replace(/&quot;/g, '"').replace(/&gt;/g, ">").replace(/&lt;/g, "<").replace(/&amp;/g, "&")
  );
}

assert(section(games.azul, ["Cody"]).includes("Azul: Crystal Mosaic"), "Cody's Azul lists Crystal Mosaic");
assert(!section(games.azul, ["Cody"]).includes("Joker Tiles"), "Cody's Azul hides Tim's Joker Tiles");
assert(section(games.azul, ["Zeek"]) === "", "Zeek's Azul has no section");
assert(section(games["azul-duel"], ["Cody"]) === "", "Azul Duel has no section");
assert(section(games.catan, ["Cody"]).includes("Catan: 5-6 Player Expansion"), "Cody's Catan lists the 5-6 player box");
assert(!section(games.catan, ["Cody"]).includes("Cities"), "Cody's Catan hides the other boxes");
assert(!section(games.catan, ["Cody"]).includes("Seafarers"), "Cody's Catan hides Seafarers");
assert(rosterNames(section(games.finspan, [])).join("|") === "Sharks & Reefs", "a single expansion still lists");
assert(api.visibleExpansionList(games["wingspan-asia"], []).length === 0, "Wingspan Asia does not list the other regions");
assert(section(games["wingspan-asia"], []) === "", "Wingspan Asia has no section");

const everdellNames = [
  "Bellfaire",
  "Pearlbrook",
  "Spirecrest",
  "Newleaf",
  "Mistwood",
  "Everdell: Extra! Extra!",
  "Everdell: Legends",
  "Everdell: Rugwort Pack"
];
const everdell = api.visibleExpansionList(games["everdell-the-complete-collection"], ["Cody"]);
assert(everdell.map((exp) => exp.name).join("|") === everdellNames.join("|"), "Everdell Complete for Cody is " + everdell.map((exp) => exp.name).join(", "));
assert(everdell.some((exp) => exp.owners && exp.owners.includes("John") && !exp.owners.includes("Cody")), "John-logged Everdell expansions stay visible");
const everHtml = section(games["everdell-the-complete-collection"], ["Cody"]);
assert(rosterNames(everHtml).join("|") === everdellNames.join("|"), "Everdell section is " + rosterNames(everHtml).join(", "));
assert(!everHtml.includes("card-exp-more"), "Everdell section truncates with +N");
assert(everHtml.includes('fill="currentColor"'), "Everdell symbols use currentColor");

const titanNeed = [
  "Binding Ties",
  "Overload",
  "Nomad",
  "Moonrakers: Celestial Crew Cards",
  "Moonrakers: Dark Matter",
  "Moonrakers: Frontier",
  "Moonrakers: Gencon 2025 Promo Crew Cards",
  "Moonrakers: Intrepid",
  "Moonrakers: Marauders",
  "Moonrakers: Starfall",
  "Moonrakers: The Endless",
  "Moonrakers: The Shard",
  "Moonrakers: Vanguard Micro-expansion"
];
const titan = api.visibleExpansionList(games["moonrakers-titan-edition"], ["Cody"]).map((exp) => exp.name);
for (const name of titanNeed) assert(titan.includes(name), "Titan missing " + name);
assert(titan.length === titanNeed.length, "Titan count " + titan.length);
assert(!(games.moonrollers.expansions || []).some((exp) => exp.name === "Moonrakers: Intrepid"), "moonrollers still lists Intrepid");
assert((games["moonrakers-titan-edition"].expansions || []).some((exp) => exp.name === "Moonrakers: Intrepid" && String(exp.bggId) === "426274" && exp.rulesStatus === "pending"), "Intrepid kept its record");

const appendixIds = new Set([
  "378839", "316382", "450196", "468181", "440640", "468426", "466234", "472690",
  "366450", "366451", "366452", "465741", "420719", "334486", "287576", "388566",
  "311441", "452647", "456246", "474854", "468034", "445594", "407444", "424408",
  "452127", "426274", "433335", "409045", "367402", "333584", "460741", "402247",
  "470816", "439774", "264344", "462460", "463577", "478119", "463578", "477842",
  "477856", "463639", "326937", "325635", "274638", "482446",
  "422233", "387836", "417130", "411026", "421463", "429397",
  "299685", "272113", "271854", "272058", "271856", "289748",
  "405987", "405986"
]);
const originalIds = new Set();
for (const game of Object.values(oldJson.enrich || {})) {
  for (const exp of game.expansions || []) {
    if (exp && exp.bggId) originalIds.add(String(exp.bggId));
  }
}
for (const game of Object.values(json.enrich || {})) {
  for (const exp of game.expansions || []) {
    if (!exp || !exp.bggId) continue;
    const id = String(exp.bggId);
    assert(/^\d+$/.test(id), "non-numeric bggId " + id);
    assert(originalIds.has(id) || appendixIds.has(id), "invented bggId " + id + " on " + exp.name);
  }
}

const whos = [null, ...OWNER_NAMES.map((name) => [name])];
for (const game of Object.values(games)) {
  for (const who of whos) {
    const htmlRow = api.gameExpansionsHtml(game, who);
    const shown = api.visibleExpansionList(game, who);
    if (!shown.length) {
      assert(htmlRow === "", game.slug + " showed an empty section");
      continue;
    }
    assert(htmlRow.startsWith('<section class="game-section" id="expansions-section"'), game.slug + " section markup");
    assert(rosterNames(htmlRow).join("|") === shown.map((exp) => exp.name).join("|"), game.slug + " truncated or renamed an expansion");
    assert(!/\b(Cody|Zeek|Tim|John|Ryan|Andrew)\b/.test(htmlRow), game.slug + " prints an owner");
    assert(!htmlRow.includes("<img"), game.slug + " section uses a thumbnail");
    assert(!htmlRow.includes("covers/expansions/"), game.slug + " section hotlinks a cover");
    assert(!htmlRow.includes("card-exp"), game.slug + " still renders a card chip");
    const sourced = shown.filter((exp) => exp.symbolSource);
    const plain = shown.filter((exp) => !exp.symbolSource);
    if (sourced.length) assert(htmlRow.includes("exp-roster-symbol"), game.slug + " hid a sourced symbol");
    if (plain.length) assert(htmlRow.includes("exp-roster-glyph"), game.slug + " hid the generic mark");
    if (!sourced.length) assert(!htmlRow.includes("exp-roster-symbol"), game.slug + " drew a symbol without a source");
    assert(htmlRow.includes('fill="currentColor"'), game.slug + " symbol is not currentColor");
    assert(htmlRow.includes('height="22"'), game.slug + " symbol is not 22px");
  }
}
const listFn = html.slice(html.indexOf("function listRow("), html.indexOf("function hapticTap("));
assert(listFn.includes("function listRow(") && !listFn.includes("card-exp") && !listFn.includes("gameExpansionsHtml"), "home cards still render expansion chips");
const pickFn = html.slice(html.indexOf("function pickCard("), html.indexOf("/* picker-votes:start */"));
assert(pickFn.includes("function pickCard(") && !pickFn.includes("card-exp") && !pickFn.includes("gameExpansionsHtml"), "picker cards still render expansion chips");
assert(html.includes("gameExpansionsHtml(g, readStoredFilters().who)"), "game page does not list expansions");

for (const game of Object.values(json.enrich || {})) {
  for (const exp of game.expansions || []) {
    if (!exp || typeof exp !== "object") continue;
    assert(Object.prototype.hasOwnProperty.call(exp, "symbolSource"), (game.bggId || exp.name) + " missing symbolSource");
    const source = exp.symbolSource;
    assert(source === null || /^https:\/\//.test(String(source)), exp.name + " symbolSource " + source);
    if (source) {
      assert(typeof exp.symbol === "string" && /<(path|circle|rect|polygon|polyline|line|ellipse|g)\b/.test(exp.symbol), exp.name + " sourced symbol is not svg");
      assert(exp.symbol.includes("currentColor"), exp.name + " symbol is not single-color");
    }
    if (!source) assert(exp.symbol == null && exp.symbolBox == null, exp.name + " has a symbol without a source");
  }
}
const drawn = api.gameExpansionsHtml({
  name: "Sample",
  slug: "sample",
  expansions: [
    { name: "Marked", symbol: '<circle cx="10" cy="10" r="3"/>', symbolSource: "https://example.com/symbol" },
    { name: "Plain", symbolSource: null }
  ]
}, null);
assert(drawn.includes("<circle"), "a sourced symbol is drawn");
assert(drawn.includes("exp-roster-glyph"), "an unsourced expansion keeps the generic mark");
assert(drawn.includes('fill="currentColor"'), "drawn symbols set fill to currentColor");
assert(rosterNames(drawn).join("|") === "Marked|Plain", "both expansions are listed");
assert(!html.includes("covers/expansions/"), "thumbnail files are still referenced");
const everdellIds = ["289057", "259996", "289056", "332390", "332397", "297973", "297972", "261142"];
const everdellSource = "https://boardgamegeek.com/thread/2963938/article/41089713#41089713";
for (const exp of games["everdell-the-complete-collection"].expansions) {
  assert(everdellIds.includes(String(exp.bggId)), "unexpected Everdell expansion " + exp.name);
  assert(exp.symbolSource === everdellSource, exp.name + " source");
  assert(api.gameExpansionsHtml({ name: "Sample", slug: "sample", expansions: [exp, { name: "Other", symbolSource: null }] }, null).includes("exp-roster-symbol"), exp.name + " does not draw");
}
const titanExps = games["moonrakers-titan-edition"].expansions;
const vanguard = titanExps.find((exp) => /Vanguard/.test(exp.name));
assert(vanguard && vanguard.symbolSource === null && vanguard.symbol == null, "Vanguard stays generic");
const moonSource = "https://boardgamegeek.com/filepage/251303/key-for-each-of-the-expansions";
for (const exp of titanExps) {
  if (exp === vanguard) continue;
  assert(exp.symbolSource === moonSource, exp.name + " moon source");
  assert(exp.symbolBox && exp.symbolBox !== "0 0 20 20", exp.name + " keeps a wide mark");
}
assert(games.azul.expansions.every((exp) => exp.symbolSource === null), "other games stay generic");

const keptMarks = ["everdell", "everdell-the-complete-collection", "moonrakers", "moonrakers-titan-edition"];
for (const slug of keptMarks) {
  const now = (json.enrich[slug].expansions || []).map((exp) => [exp.name, exp.bggId || "", exp.symbolSource, exp.symbolBox || "", exp.symbol || ""]);
  const before = (oldJson.enrich[slug].expansions || []).map((exp) => [exp.name, exp.bggId || "", exp.symbolSource, exp.symbolBox || "", exp.symbol || ""]);
  assert(JSON.stringify(now) === JSON.stringify(before), slug + " marks changed");
}

const wave = [
  ["7-wonders-second-edition", "316382", "https://play.7wonders-online.com/assets/rules/2nd/armada-rules.pdf", "0 0 32 54", false],
  ["7-wonders-duel", "202976", "https://cdn.svc.asmodee.net/production-rprod/storage/downloads/games/7wonders-duel-pantheon/en/7dpa-rules-en-1624535175WPszB.pdf", "0 0 62 58", false],
  ["7-wonders-duel", "309116", "https://cdn.svc.asmodee.net/production-rprod/storage/downloads/games/7wonders-duel-agora/en/7dag-rules-en-1624535505VDrdL.pdf", "0 0 36 37", false],
  ["ark-nova", "368966", "https://cdn.meepletron.com/rulebooks/ark-nova-marine-worlds/ark-nova-marine-worlds-rulebook.pdf", "0 0 120 170", true],
  ["parks", "298729", "https://gamers-hq.de/media/pdf/e6/4c/b7/Parks_Nightfall_Rules_in_English.pdf", "0 0 50 50", true],
  ["the-quacks-of-quedlinburg", "269259", "https://www.schmidtspiele.de/files/Retail/300dpi_JPG/88319_Alchemisten_GB_web.pdf", "0 0 64 54", false],
  ["the-quacks-of-quedlinburg", "316597", "https://www.schmidtspiele.de/files/Retail/300dpi_JPG/88319_Alchemisten_GB_web.pdf", "0 0 64 56", true],
  ["seti", "445048", "https://filemanager.czechgames.com/storage/files/seti-space-agencies/rules/SE2%20rulebook%20EN%2016.pdf", "0 0 112 114", false]
];
for (const [slug, id, source, box, holes] of wave) {
  const exp = games[slug].expansions.find((item) => String(item.bggId) === id);
  assert(exp, slug + " missing " + id);
  assert(exp.symbolSource === source, exp.name + " source");
  assert(exp.symbolBox === box, exp.name + " box " + exp.symbolBox);
  assert((exp.symbol.match(/<path\b/g) || []).length === 1, exp.name + " is not one path");
  assert(exp.symbol.startsWith("<path ") && exp.symbol.endsWith("/>"), exp.name + " path shape");
  assert(!holes === !exp.symbol.includes('fill-rule="evenodd"'), exp.name + " even-odd " + holes);
  const drawnOne = api.gameExpansionsHtml({ name: "Sample", slug: "sample", expansions: [exp, { name: "Other", symbolSource: null }] }, null);
  assert(drawnOne.includes("exp-roster-symbol") && drawnOne.includes("exp-roster-glyph"), exp.name + " did not mix a traced mark with the generic glyph");
}
const saltGame = games["sea-salt-and-paper-includes-expansions-extra-salt-and-extra-pepper"];
const extraSalt = saltGame.expansions.find((exp) => exp.name === "Extra Salt");
const extraPepper = saltGame.expansions.find((exp) => exp.name === "Extra Pepper");
assert(extraSalt.symbolSource === "https://studiobombyx.com/assets/EXTRA_SALT_rules_EN.pdf", "Extra Salt source");
assert(extraSalt.symbolBox === "0 0 72 68", "Extra Salt box");
assert(!extraSalt.symbol.includes("evenodd"), "Extra Salt is a filled star");
assert(extraPepper.symbolSource === null && extraPepper.symbol == null, "Extra Pepper stays generic");
assert(!games["sea-salt-and-paper"].expansions || games["sea-salt-and-paper"].expansions.length === 0, "base Sea Salt card has no separate expansion list");
const genericNames = {
  "7-wonders-second-edition": ["Edifice", "7 Wonders: Manneken Pis", "7 Wonders: The Great Wall"],
  "ark-nova": ["Ark Nova: Zoo Map Pack 1", "Ark Nova: Zoo Map Pack 2"],
  parks: ["Wildlife"],
  seti: ["SETI: Search for Extraterrestrial Intelligence – Gateway to Mars Promo Card"]
};
for (const [slug, names] of Object.entries(genericNames)) {
  for (const name of names) {
    const exp = games[slug].expansions.find((item) => item.name === name);
    assert(exp && exp.symbolSource === null && exp.symbol == null, name + " should stay generic");
  }
}
assert(!games["7-wonders-second-edition"].expansions.some((exp) => exp.name === "Cities"), "Cities was not attached to Second Edition");
const firstCities = games["7-wonders"].expansions.find((exp) => exp.name === "Cities");
const firstArmada = games["7-wonders"].expansions.find((exp) => exp.name === "Armada");
assert(firstCities.symbolSource === null && firstArmada.symbolSource === null, "first-edition 7 Wonders marks stay generic");
assert(games["7-wonders-second-edition"].expansions.some((exp) => exp.name === "Armada" && exp.symbolSource && String(exp.bggId) === "316382"), "Armada trident is on the Second Edition card");

let versionHits = "";
try {
  versionHits = execFileSync("rg", ["-n", "--glob", "!.git", "2026\\.11\\.21\\.72"], {
    cwd: root,
    encoding: "utf8"
  });
} catch (err) {
  if (err.status !== 1) throw err;
  versionHits = err.stdout || "";
}
assert(!String(versionHits).trim(), "leftover .72 pin\n" + versionHits);

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("expansion badges ok");
