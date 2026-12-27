/* Owner data and the people filter. Run: node tests/check-whose-games.mjs */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const night = fs.readFileSync(path.join(root, "game-night.js"), "utf8");
const failures = [];

function assert(cond, message) {
  if (!cond) failures.push(message);
}

function slugify(value) {
  return String(value).toLowerCase().replace(/[:'"]/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

const jsonStart = html.indexOf('<script id="games-json"');
const json = JSON.parse(html.slice(html.indexOf(">", jsonStart) + 1, html.indexOf("</script>", jsonStart)));
const OWNER_NAMES = ["Cody", "Zeek", "Tim", "John", "Ryan", "Andrew"];
const map = json.ownersByBggId || {};

function ownersFor(id) {
  const row = map[String(id || "")];
  return Array.isArray(row) ? row.slice() : [];
}
function orderOwners(list) {
  return OWNER_NAMES.filter((name) => list.includes(name));
}

const games = {};
for (const name of json.names) {
  const slug = slugify(name);
  const game = Object.assign({ name, slug }, json.enrich[slug] || {});
  let gathered = ownersFor(game.bggId);
  if (String(game.bggId) === "13") gathered = gathered.concat(ownersFor("152959"));
  if (game.unowned === true) {
    /* cited, not owned */
  } else if (game.mine === true || (game.mine !== true && game.group !== true)) {
    if (!gathered.includes("Cody")) gathered.push("Cody");
  }
  game.owners = orderOwners(gathered);
  games[slug] = game;
}

assert(json.names.length === 912, "catalog size " + json.names.length);
const unownedRows = Object.values(games).filter((game) => game.unowned === true);
assert(unownedRows.length === 119, "unowned rows " + unownedRows.length);
assert(unownedRows.every((game) => game.owners.length === 0 && game.mine !== true && game.group !== true), "unowned rows have no owner");
assert(sw.includes('var VERSION = "2026.11.21.201"'), "service worker version");
assert(html.includes('data-facet="whose"'), "whose facet");
assert(html.includes("Whose games"), "whose label");
assert(html.includes('matchesOwners'), "owner match");
assert(night.includes('facet === "who"'), "night who facet");
assert(night.includes('params.set("who"'), "night shareable who");
assert(!html.includes("Owned by"), "no Owned by line");

const added = [
  "60-second-city",
  "a-game-of-thrones-the-board-game-second-edition",
  "arkham-horror",
  "brian-boru-high-king-of-ireland",
  "chaos-in-the-old-world",
  "coffee-rush",
  "coup",
  "doomlings",
  "galaxy-trucker",
  "garden-guests",
  "gloomhaven",
  "gloomhaven-jaws-of-the-lion",
  "horrified-american-monsters",
  "hummingbirds",
  "inis",
  "mage-knight-board-game",
  "monopoly-deal-no-mercy",
  "pax-pamir",
  "star-wars-rebellion",
  "summoner-wars-master-set",
  "t-i-m-e-stories",
  "the-lord-of-the-rings",
  "the-uzzle",
  "ticket-to-ride-legacy-legends-of-the-west",
  "twilight-imperium-fourth-edition",
  "twilight-struggle",
  "undaunted-stalingrad",
  "war-of-the-ring-second-edition",
  "warhammer-underworlds-shadespire",
  "wavelength",
  "zoo-vadis"
];
assert(added.length === 31, "added list");
for (const slug of added) {
  const game = games[slug];
  assert(!!game, "missing " + slug);
  if (!game) continue;
  assert(game.group === true, slug + " group");
  const indexedNow = new Set(["star-wars-rebellion","summoner-wars-master-set","t-i-m-e-stories","the-uzzle","ticket-to-ride-legacy-legends-of-the-west","twilight-imperium-fourth-edition","twilight-struggle","undaunted-stalingrad","wavelength","brian-boru-high-king-of-ireland","galaxy-trucker","garden-guests","horrified-american-monsters","hummingbirds"]);
  if (indexedNow.has(slug)) assert(game.rulesStatus !== "pending" && game.rulebookSearchable === true, slug + " indexed");
  else assert(game.rulesStatus === "pending", slug + " pending");
  assert(!!game.bggId && !!game.players && !!game.time && !!game.year, slug + " essentials");
  assert(typeof game.weight === "number", slug + " weight");
  assert(/^https:\/\/cf\.geekdo-images\.com\//.test(game.cover || ""), slug + " cover");
  assert(game.owners.length === 1 && game.owners[0] === "Zeek", slug + " owners " + game.owners.join(","));
  assert(game.mine !== true, slug + " is not mine");
}

assert(!json.names.includes("The Settlers of Catan"), "no duplicate Catan page");
assert(games.catan.bggId === "13", "catan keeps id 13");
assert(games.catan.owners.includes("Zeek") && games.catan.owners.includes("Cody"), "catan owners " + games.catan.owners.join(","));
assert(games["pax-pamir"].bggId === "155255", "pax pamir first");
assert(games["pax-pamir-second-edition"].bggId === "256960", "pax pamir second");
assert(games["the-lord-of-the-rings"].bggId === "823", "lotr 2000");
assert(games["the-lord-of-the-rings"].year === "2000", "lotr year");
const otherLotr = Object.values(games).filter((game) => /lord of the rings/i.test(game.name) && game.slug !== "the-lord-of-the-rings");
assert(otherLotr.length > 0, "other lord of the rings pages stay");
assert(otherLotr.every((game) => game.bggId !== "823"), "other lotr pages are different games");

const hiveIds = (games.hive.expansions || []).map((exp) => String(exp.bggId));
for (const id of ["70704", "30323", "139666"]) assert(hiveIds.includes(id), "hive expansion " + id);
const spiritIds = (games["spirit-island"].expansions || []).map((exp) => String(exp.bggId));
assert(spiritIds.includes("356510"), "feather and flame");
assert(spiritIds.includes("367498"), "horizons chip stays");
assert(spiritIds.includes("193065") && spiritIds.includes("262722") && spiritIds.includes("365137"), "spirit expansions stay");
assert((games["sky-team"].expansions || []).some((exp) => String(exp.bggId) === "423177"), "turbulence stays nested");

for (const title of [
  "Hive: The Ladybug",
  "Hive: The Mosquito",
  "Hive: The Pillbug",
  "Sky Team: Turbulence",
  "Spirit Island: Feather & Flame",
  "Spirit Island: Branch & Claw",
  "Spirit Island: Jagged Earth",
  "Spirit Island: Nature Incarnate"
]) {
  assert(!json.names.includes(title), "expansion is not a page: " + title);
}

assert(!games["7-wonders"].owners.includes("Cody"), "Armada does not make 7 Wonders Cody's");
assert(games["7-wonders"].owners.includes("Zeek"), "Zeek owns 7 Wonders");
assert(!games["hive-pocket"].owners.includes("Zeek"), "Pillbug does not make Hive Pocket Zeek's");
assert(games.hive.owners.includes("Zeek"), "Zeek owns Hive");

const counts = {};
for (const name of OWNER_NAMES) counts[name] = 0;
for (const game of Object.values(games)) {
  for (const name of game.owners) counts[name] += 1;
}
assert(counts.Cody === 202, "Cody " + counts.Cody);
assert(counts.Zeek === 72, "Zeek " + counts.Zeek);
assert(counts.Tim === 480, "Tim " + counts.Tim);
assert(counts.John === 134, "John " + counts.John);
assert(counts.Ryan === 39, "Ryan " + counts.Ryan);
assert(counts.Andrew === 13, "Andrew " + counts.Andrew);

const myGames = Object.values(games).filter((game) => game.unowned !== true && (game.mine === true || (game.mine !== true && game.group !== true)));
assert(myGames.length === 202, "My games " + myGames.length);
assert(myGames.length === counts.Cody, "My games matches Cody " + myGames.length);
assert(myGames.every((game) => game.owners.includes("Cody")), "every My games entry includes Cody");
for (const slug of ["just-one", "so-clover"]) {
  assert(games[slug].group === true && games[slug].mine === true, slug + " mine and group");
  assert(games[slug].owners.includes("Cody"), slug + " Cody preorder");
  assert(myGames.includes(games[slug]), slug + " is in My games");
}
assert(games["just-one"].owners.includes("Tim") && games["just-one"].owners.includes("John") && games["just-one"].owners.includes("Ryan"), "just one other owners");
assert(games["so-clover"].owners.includes("Tim"), "so clover Tim");
const blank = games["blank-slate"];
assert(!!blank && blank.bggId === "254188" && blank.mine === true && blank.group !== true, "blank slate row");
assert(blank.players === "3–8" && blank.time === "20–35" && blank.year === "2018", "blank slate essentials");
assert(myGames.includes(blank) && blank.owners.length === 1 && blank.owners[0] === "Cody", "blank slate owners");
assert(map["254188"] && map["254188"].length === 1 && map["254188"][0] === "Cody", "blank slate owner map");
const jabble = games["jibber-jabble"];
assert(!!jabble && jabble.bggId === "466909" && jabble.mine === true, "jibber jabble " + (jabble && jabble.bggId));
assert(jabble.players === "3–10" && jabble.time === "15" && jabble.year === "2026", "jibber jabble essentials");
assert(myGames.includes(jabble) && jabble.owners.length === 1 && jabble.owners[0] === "Cody", "jibber jabble owners");
assert(Object.values(games).every((game) => String(game.bggId || "") !== "438964"), "2024 jibber jabble is a different game");
const road = games["catan-on-the-road"];
assert(!!road && road.bggId === "464675" && road.mine === true && road.group !== true, "on the road row");
assert(road.players === "3–4" && road.time === "15" && road.year === "2026", "on the road essentials");
assert(myGames.includes(road) && road.owners.length === 1 && road.owners[0] === "Cody", "on the road owners");
assert(map["464675"] && map["464675"].length === 1 && map["464675"][0] === "Cody", "on the road owner map");
assert(!road.expansions, "on the road has no expansion chips");
const skulls = games["skulls-of-sedlec-essential-collection"];
assert(!!skulls && skulls.bggId === "440875" && skulls.mine === true && skulls.group !== true, "skulls row");
assert(skulls.players === "1–4" && skulls.time === "20" && skulls.year === "2025", "skulls essentials");
assert(myGames.includes(skulls) && skulls.owners.length === 1 && skulls.owners[0] === "Cody", "skulls owners");
assert(map["440875"] && map["440875"].length === 1 && map["440875"][0] === "Cody", "skulls owner map");
const veg = games["vegetable-stock"];
assert(!!veg && veg.bggId === "328211" && veg.mine === true && veg.group !== true, "vegetable row");
assert(veg.players === "2–6" && veg.time === "10–15" && veg.year === "2019", "vegetable essentials");
assert(myGames.includes(veg) && veg.owners.length === 1 && veg.owners[0] === "Cody", "vegetable owners");
assert(map["328211"] && map["328211"].length === 1 && map["328211"][0] === "Cody", "vegetable stock owner map");
const duck = games["duck-and-cover"];
assert(duck.mine === true && duck.group === true && duck.bggId === "422019", "duck row");
assert(myGames.includes(duck) && duck.owners.includes("Cody") && duck.owners.includes("Tim"), "duck owners " + duck.owners.join(","));
assert(map["422019"] && map["422019"].length === 2 && map["422019"][0] === "Cody" && map["422019"][1] === "Tim", "duck map is Cody and Tim");
const mind = games["mind-mgmt-the-psychic-espionage-game"];
assert(!!mind && mind.bggId === "284653" && mind.mine === true && mind.group !== true, "mind mgmt row");
assert(mind.players === "1–5" && mind.time === "60" && mind.year === "2021", "mind mgmt essentials");
assert(myGames.includes(mind) && mind.owners.length === 1 && mind.owners[0] === "Cody", "mind mgmt owners");
assert(map["284653"] && map["284653"].length === 1 && map["284653"][0] === "Cody", "mind mgmt owner map");
const chariot = games.charioteer;
assert(chariot.mine === true && chariot.group === true && chariot.bggId === "339289", "charioteer row");
assert(myGames.includes(chariot) && chariot.owners.includes("Cody") && chariot.owners.includes("John"), "charioteer owners " + chariot.owners.join(","));
assert(map["339289"] && map["339289"].length === 2 && map["339289"][0] === "Cody" && map["339289"][1] === "John", "charioteer map is Cody and John");
const wyrm = games.wyrmspan;
assert(!!wyrm && wyrm.bggId === "410201" && wyrm.mine === true && wyrm.group !== true, "wyrmspan row");
assert(wyrm.players === "1–5" && wyrm.time === "90" && wyrm.year === "2024", "wyrmspan essentials");
assert(myGames.includes(wyrm) && wyrm.owners.includes("Cody"), "wyrmspan owners " + wyrm.owners.join(","));
assert(map["410201"] && map["410201"].length === 1 && map["410201"][0] === "Cody", "wyrmspan owner map");
const winter = games["coffee-rush-winter"];
assert(!!winter && winter.bggId === "462564" && winter.mine === true && winter.group !== true, "coffee rush winter row");
assert(winter.players === "2–4" && winter.time === "30–40" && winter.year === "2026", "coffee rush winter essentials");
assert(myGames.includes(winter) && winter.owners.length === 1 && winter.owners[0] === "Cody", "coffee rush winter owners");
assert(!map["462564"], "coffee rush winter is not named in the owner map");
assert(winter.cover === "covers/coffee-rush-winter.webp", "coffee rush winter cover");
for (const slug of ["magical-athlete-second-wind", "mythic-mischief"]) {
  assert(games[slug].mine === true, slug + " mine");
  assert(games[slug].owners.includes("Cody"), slug + " Cody owns");
  assert(myGames.includes(games[slug]), slug + " is in My games");
}
assert(map["342894"] && map["342894"].includes("Cody"), "mythic mischief owners");
assert(map["482837"] && map["482837"].includes("Cody") && map["482837"].length === 1, "second wind owners");
assert(map["402247"] && map["402247"].length === 1 && map["402247"][0] === "Cody", "appendix a owners");
assert(!json.names.some((name) => slugify(name) === "mythic-mischief-appendix-a"), "appendix a is not a page");

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("whose games data ok (" + json.names.length + " games)");
