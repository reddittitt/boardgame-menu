/* Curated lists. Run: node tests/check-lists.mjs */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const listsText = fs.readFileSync(path.join(root, "data/lists.json"), "utf8");
const lists = JSON.parse(listsText);
const failures = [];

function assert(cond, message) {
  if (!cond) failures.push(message);
}

const IDS = ["travel", "outdoor", "two-player", "co-op", "family", "party", "gateway", "quick", "strategy", "solo"];
const TOTALS = [85, 26, 75, 39, 48, 41, 53, 60, 42, 21];
const BASIS = {
  travel: [68, 1, 16],
  outdoor: [17, 1, 8],
  "two-player": [62, 1, 12],
  "co-op": [26, 0, 13],
  family: [19, 2, 27],
  party: [19, 0, 22],
  gateway: [51, 2, 0],
  quick: [41, 0, 19],
  strategy: [29, 0, 13],
  solo: [3, 0, 18]
};
const SIMILAR_SLUGS = ["camel-up", "survive-the-island", "hive-pocket"];
const CREATORS = ["Actualol", "Board Game Hangover", "The Dice Tower", "Shut Up & Sit Down", "Rahdo Runs Through", "Meeple University"];

assert(Array.isArray(lists.categories) && lists.categories.length === 10, "10 categories");
assert(lists.categories.map((category) => category.id).join(",") === IDS.join(","), "category ids " + lists.categories.map((category) => category.id).join(","));

let memberships = 0;
const distinct = new Set();
const similarSeen = new Set();
const namedForbidden = new Set();
lists.categories.forEach((category, index) => {
  const games = category.games || [];
  const seen = new Set();
  const counts = { named: 0, similar: 0, criteria: 0 };
  assert(category.counts && category.counts.total === games.length, category.id + " total " + games.length);
  games.forEach((game) => {
    assert(!seen.has(game.slug), category.id + " duplicate " + game.slug);
    seen.add(game.slug);
    distinct.add(game.slug);
    memberships += 1;
    counts[game.basis] = (counts[game.basis] || 0) + 1;
    const cited = Array.isArray(game.lists) ? game.lists : [];
    if (game.basis === "named" || game.basis === "similar") {
      assert(cited.length >= 1, category.id + " " + game.slug + " needs lists");
    } else if (game.basis === "criteria") {
      assert(cited.length === 0, category.id + " " + game.slug + " criteria has lists");
    } else {
      assert(false, category.id + " bad basis " + game.basis);
    }
    cited.forEach((item) => {
      assert(lists.sources[item.source], category.id + " missing source " + item.source);
      assert((category.sources || []).indexOf(item.source) !== -1, category.id + " cites " + item.source + " outside its sources");
      if (game.basis === "similar") assert(String(item.listed_as || "").trim(), category.id + " " + game.slug + " similar listed_as");
    });
    if (game.basis === "similar") similarSeen.add(game.slug);
    if (game.basis === "named" && SIMILAR_SLUGS.indexOf(game.slug) !== -1) namedForbidden.add(category.id + ":" + game.slug);
  });
  assert(category.counts.named === counts.named, category.id + " named " + counts.named);
  assert(category.counts.similar === counts.similar, category.id + " similar " + counts.similar);
  assert(category.counts.criteria === counts.criteria, category.id + " criteria " + counts.criteria);
  assert(category.counts.total === TOTALS[index], category.id + " expected total " + TOTALS[index]);
  const table = BASIS[category.id];
  assert(counts.named === table[0] && counts.similar === table[1] && counts.criteria === table[2], category.id + " basis table");
  const used = {};
  games.forEach((game) => (game.lists || []).forEach((item) => { used[item.source] = true; }));
  (category.sources || []).forEach((id) => {
    assert(lists.sources[id], category.id + " source missing " + id);
    assert(used[id], category.id + " source never cited " + id);
  });
  assert(!String(category.definition || "").includes("\n"), category.id + " definition is one line");
  assert(!String(category.rule || "").includes("\n"), category.id + " rule is one line");
});
assert(memberships === 490, "memberships " + memberships);
assert(distinct.size === 264, "distinct " + distinct.size);
assert(namedForbidden.size === 0, "named entries for similar slugs " + [...namedForbidden].join(","));
SIMILAR_SLUGS.forEach((slug) => assert(similarSeen.has(slug), "similar missing " + slug));
[...similarSeen].forEach((slug) => assert(SIMILAR_SLUGS.indexOf(slug) !== -1, "unexpected similar " + slug));

const creators = new Set(Object.values(lists.sources).map((source) => source.creator));
CREATORS.forEach((name) => assert(creators.has(name), "missing creator " + name));
Object.entries(lists.sources).forEach(([id, source]) => {
  assert(String(source.url || "").startsWith("https://"), id + " url");
  assert(String(source.title || "").trim(), id + " title");
  assert(source.kind === "creator" || source.kind === "publication", id + " kind " + source.kind);
});

const ownerMatch = html.match(/var OWNER_NAMES = (\[[^\]]+\])/);
assert(ownerMatch, "OWNER_NAMES");
const ownerNames = JSON.parse(ownerMatch[1]);
ownerNames.forEach((name) => {
  const pattern = new RegExp("\\b" + name + "\\b");
  assert(!pattern.test(listsText), "owner name in lists.json: " + name);
});
assert(!listsText.includes("View on publisher site"), "publisher link text");

function slugify(value) {
  return String(value || "").toLowerCase()
    .replace(/[:'"]/g, "")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}
const jsonStart = html.indexOf('<script id="games-json"');
const open = html.indexOf(">", jsonStart) + 1;
const raw = JSON.parse(html.slice(open, html.indexOf("</script>", open)));
const known = new Set((raw.names || []).map(slugify));
[...distinct].forEach((slug) => assert(known.has(slug), "slug missing from games-json " + slug));

const ratingOverrides = {
  "moonrakers-titan-edition": { bggId: "270239", rating: 10 },
  "air-land-and-sea-critters-at-war": { bggId: "247367", rating: 7 },
  "critters-at-war-flies-lies-and-supplies": { bggId: "358981", rating: 7 }
};
Object.entries(ratingOverrides).forEach(([slug, override]) => {
  assert(raw.enrich[slug].myRating === override.rating, slug + " myRating " + raw.enrich[slug].myRating);
  assert(String(raw.enrich[slug].bggId) !== override.bggId, slug + " override should not be its own id");
  assert(html.includes('"' + slug + '": { bggId: "' + override.bggId + '", rating: ' + override.rating + " }"), slug + " override map");
});
assert((html.match(/MY_RATING_OVERRIDES = \{[\s\S]*?\};/) || [""])[0].match(/bggId:/g).length === 3, "only the three rating overrides");

const excludeStart = html.indexOf("var PICK_CODY_VACATION_EXCLUDE = {");
const excludeEnd = html.indexOf("};", excludeStart);
const excluded = new Set([...html.slice(excludeStart, excludeEnd).matchAll(/"([a-z0-9-]+)"\s*:/g)].map((match) => match[1]));
assert(excluded.size === 25, "vacation exclude size " + excluded.size);
[...distinct].forEach((slug) => assert(!excluded.has(slug), "list slug is vacation-excluded " + slug));

const start = html.indexOf("/* lists:start */");
const end = html.indexOf("/* lists:end */");
assert(start > 0 && end > start, "lists helpers are marked");
const source = html.slice(start, end);
const api = new Function(source + "\nreturn { listsIndexCountText, listsNoteLines, listsSorted, listsCategoryRows, listsBasisCounts, listsWhoHint, listsRuleText, listsCreditGroups };")();

const named = api.listsNoteLines({
  basis: "named",
  lists: [{ source: "ACT-SMALL" }]
}, lists.sources);
assert(named.length === 1 && named[0].text.indexOf("On Actualol: ") === 0, "named note " + (named[0] && named[0].text));
assert(named[0].text.indexOf(lists.sources["ACT-SMALL"].title) !== -1, "named title");

const similar = api.listsNoteLines({
  basis: "similar",
  lists: [{ source: "SUSD-HIVE", listed_as: "Hive Pocket" }, { source: "POLYGON", listed_as: "Hive Pocket" }]
}, lists.sources);
assert(similar.length === 2, "similar lines");
assert(similar[0].text.indexOf("Similar to \u201cHive Pocket\u201d on ") === 0, "similar note " + similar[0].text);
assert(similar[0].text.indexOf("On ") !== 0, "similar does not start with On");
assert(similar.every((line) => line.text.indexOf("On ") !== 0), "no similar line starts with On");
assert(api.listsNoteLines({ basis: "criteria" }, lists.sources).length === 0, "criteria note");
assert(api.listsNoteLines({ basis: "criteria", lists: [{ source: "ACT-SMALL" }] }, lists.sources).length === 0, "criteria ignores lists");

const rows = [
  { name: "B", basis: "criteria", bggRating: 7, weight: 3, time: "60" },
  { name: "A", basis: "named", bggRating: 5, weight: 1, time: "20" },
  { name: "C", basis: "similar", bggRating: null, weight: null, time: "" },
  { name: "D", basis: "named", bggRating: 9, weight: 2, time: "10" }
];
function order(sort) {
  return api.listsSorted(rows, sort).map((row) => row.name).join("");
}
assert(order("name") === "ABCD", "name sort " + order("name"));
assert(order("") === "ABCD", "default sort " + order(""));
assert(order("named") === "ADCB", "named sort " + order("named"));
assert(order("rating") === "DBAC", "rating sort " + order("rating"));
assert(order("my") === "ABCD", "my rating with none falls back to name " + order("my"));
const rated = [
  { name: "B", myRating: 7 },
  { name: "A", myRating: 9 },
  { name: "C" },
  { name: "D", myRating: 9 },
  { name: "E", myRating: "nope" }
];
assert(api.listsSorted(rated, "my").map((row) => row.name).join("") === "ADBCE", "my rating sort " + api.listsSorted(rated, "my").map((row) => row.name).join(""));
assert(order("light") === "ADBC", "light sort " + order("light"));
assert(order("time") === "DABC", "time sort " + order("time"));

const travel = lists.categories[0];
assert(api.listsIndexCountText(travel) === "85 games \u00b7 68 on creator lists", "travel count text " + api.listsIndexCountText(travel));
assert(api.listsIndexCountText({ counts: { total: 4, named: 0, similar: 0 } }) === "4 games", "no creator count");
lists.categories.forEach((category) => {
  assert(api.listsIndexCountText(category) === category.counts.total + " games \u00b7 " + category.counts.named + " on creator lists", category.id + " index text");
  const basis = api.listsBasisCounts(category.games);
  assert(basis.total === category.counts.total && basis.named === category.counts.named && basis.similar === category.counts.similar && basis.criteria === category.counts.criteria, category.id + " helper counts");
});
assert(api.listsWhoHint([]) === "", "empty hint");
assert(api.listsWhoHint(["Tim"]) === "Showing games on this list that Tim also own.", "tim hint");
assert(api.listsWhoHint(["Zeek", "Tim"]) === "Showing games on this list that Zeek or Tim also own.", "two hint");
assert(api.listsRuleText(lists.categories.find((category) => category.id === "gateway")) === "", "gateway rule line");
assert(api.listsRuleText(travel).indexOf("Games without an \"On \u2026\" note were added because they fit the rule. ") === 0, "travel rule line");
assert(api.listsRuleText(travel).endsWith(travel.rule), "travel rule verbatim");
const credits = api.listsCreditGroups(lists.categories.find((category) => category.id === "travel"), lists.sources);
assert(credits.publications.length === 3, "travel publications " + credits.publications.length);
assert(credits.creators.length > 0, "travel creators");
assert(credits.publications.every((item) => lists.sources[item.id].kind === "publication"), "publication group");

function walk(dir, found) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
    if (entry.name === ".git" || entry.name === "node_modules") return;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, found);
    else if (entry.isFile()) {
      const body = fs.readFileSync(full);
      const plain = Buffer.from(["2026", "11", "21", "66"].join("."));
      const escaped = Buffer.from(["2026", "11", "21", "66"].join("\\."));
      if (body.includes(plain) || body.includes(escaped)) found.push(path.relative(root, full));
    }
  });
}
const record = JSON.parse(fs.readFileSync(path.join(root, "data/lists-unowned-sources.json"), "utf8"));
const catalog = {};
(raw.names || []).forEach((name) => {
  const slug = slugify(name);
  catalog[slug] = Object.assign({ name, slug }, raw.enrich[slug] || {});
});
function pollHas(text, count) {
  const value = String(text == null ? "" : text).trim();
  if (!value || /none/i.test(value)) return false;
  return value.split(/[,;/]| and /i).some((part) => {
    const nums = part.match(/\d+/g);
    if (!nums) return false;
    const values = nums.map(Number);
    return count >= Math.min(...values) && count <= Math.max(...values);
  });
}
function maxPlayers(game) {
  const nums = String(game.players || "").match(/\d+/g);
  if (!nums) return null;
  return Math.max(...nums.map(Number));
}
function maxMinutes(game) {
  const nums = String(game.time || "").match(/\d+(?:\.\d+)?/g);
  if (nums && nums.length) return Math.max(...nums.map(Number));
  const max = game.bggTime && Number(game.bggTime.max);
  return Number.isFinite(max) ? max : null;
}
function weightOf(game) {
  const weight = Number(game.weight);
  return Number.isFinite(weight) ? weight : null;
}
/* A dedicated list for that category can name a game that a gift guide could not. */
const SINGLE_PURPOSE = {
  travel: ["ACT-SMALL", "ACT-TRAVEL", "BGH-CAR", "BGH-SMALL", "BOARDALONE", "DT-PORT17", "POLYGON", "RAHDO-TRAVEL", "SUSD-HIVE", "TTOH"],
  quick: ["ACT-SMALL", "BGH-30", "BGH-SMALL", "DT-FILLER", "DT-LUNCH"],
  gateway: ["ACT-GATEWAY", "DT-GATE", "DT-INTRO"],
  strategy: ["BGH-EURO11", "BGH-EURO26", "BGH-RESMGMT", "DT-ECON", "DT-EURO19", "DT-WP"],
  "two-player": ["ACT-COUPLES", "ACT-COUPLESG", "BGH-2P", "DT-2PYEAR", "DT-ADV2", "DT-CAS2A", "DT-CAS2B", "DT-CAS2C", "MU-2P", "RAHDO-COUPLES", "SUSD-2P", "SUSD-GFT"],
  party: ["DT-PARTY"]
};
const GATES = {
  travel: (game) => {
    const time = maxMinutes(game);
    const weight = weightOf(game);
    return time != null && weight != null && time <= 60 && weight <= 2.4;
  },
  quick: (game) => {
    const time = maxMinutes(game);
    const weight = weightOf(game);
    return time != null && weight != null && time <= 30 && weight <= 2.3;
  },
  gateway: (game) => {
    const weight = weightOf(game);
    return weight != null && weight <= 2.5;
  },
  strategy: (game) => {
    const weight = weightOf(game);
    return weight != null && weight >= 2.2;
  },
  party: (game) => {
    const players = maxPlayers(game);
    const weight = weightOf(game);
    return players != null && weight != null && players >= 5 && weight <= 2.5;
  },
  "two-player": (game) => {
    const poll = game.playerPoll || {};
    return pollHas(poll.best, 2) || pollHas(poll.recommended, 2);
  }
};
lists.categories.forEach((category) => {
  const bucket = (record.listAdds && record.listAdds[category.id]) || {};
  const fresh = new Set([...(bucket.new || []), ...(bucket.extraCitations || [])]);
  const onList = new Set((category.games || []).map((game) => game.slug));
  fresh.forEach((slug) => assert(onList.has(slug), category.id + " new membership missing " + slug));
  if (category.id === "co-op") {
    const evidence = bucket.coop || {};
    fresh.forEach((slug) => assert(evidence[slug] === true, "co-op mechanic evidence " + slug));
    Object.keys(evidence).forEach((slug) => {
      assert(fresh.has(slug), "co-op evidence is not a new co-op membership " + slug);
      assert(evidence[slug] === true, "co-op evidence " + slug);
    });
  }
  const gate = GATES[category.id];
  if (!gate) return;
  const single = new Set(SINGLE_PURPOSE[category.id] || []);
  (category.games || []).forEach((game) => {
    if (!fresh.has(game.slug)) return;
    const sources = (game.lists || []).map((item) => item.source);
    if (sources.some((id) => single.has(id))) return;
    const row = catalog[game.slug];
    assert(row && gate(row), category.id + " gate " + game.slug + " " + sources.join(","));
  });
});
const catalogOnlyUnowned = new Set([
  "age-of-innovation",
  "anachrony",
  "android-netrunner",
  "arkham-horror-the-card-game",
  "arkham-horror-the-card-game-revised-core-set",
  "barrage",
  "blood-on-the-clocktower",
  "brass-lancashire",
  "clank-catacombs",
  "clank-legacy-acquisitions-incorporated",
  "clans-of-caledonia",
  "concordia",
  "cthulhu-death-may-die",
  "darwins-journey",
  "eclipse-second-dawn-for-the-galaxy",
  "final-girl-core-box",
  "food-chain-magnate",
  "gaia-project",
  "galactic-cruise",
  "great-western-trail-new-zealand",
  "great-western-trail-second-edition",
  "hegemony-lead-your-class-to-victory",
  "kingdom-death-monster",
  "le-havre",
  "lisboa",
  "mansions-of-madness-second-edition",
  "marvel-champions-the-card-game",
  "mechs-vs-minions",
  "oathsworn-into-the-deepwood",
  "obsession",
  "on-mars",
  "pandemic-legacy-season-0",
  "pandemic-legacy-season-1",
  "pandemic-legacy-season-2",
  "revive",
  "slay-the-spire-the-board-game",
  "sleeping-gods",
  "star-wars-imperial-assault",
  "terra-mystica",
  "the-white-castle",
  "through-the-ages-a-new-story-of-civilization",
  "too-many-bones",
  "underwater-cities",
  "viticulture-essential-edition",
  "voidfall"
]);
Object.entries(raw.enrich || {}).forEach(([slug, game]) => {
  if (!game || game.unowned !== true) return;
  if (catalogOnlyUnowned.has(slug)) {
    assert(!distinct.has(slug), "popular unowned stub was added to a list " + slug);
    return;
  }
  assert(distinct.has(slug), "unowned game is on no list " + slug);
});

const stale = [];
walk(root, stale);
assert(stale.length === 0, "old version pin " + stale.join(", "));

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("ok lists");
