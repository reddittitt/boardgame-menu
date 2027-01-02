/* Batch P4-A: expansion guides, Cody component lists, and first-player rules.
   Run: node tests/check-p4a-guides-components-fp.mjs */
import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];
function check(name, ok) {
  if (!ok) failures.push(name);
  console.log((ok ? "ok " : "FAIL ") + name);
}

const guideGames = [
  "codenames",
  "kingdomino",
  "radlands",
  "tend",
  "fractured-sky",
  "growing-grounds",
  "unmatched-adventures-teenage-mutant-ninja-turtles",
  "explorers-of-navoria",
  "star-wars-villainous"
];

const componentAdded = [
  "bohnanza",
  "moonrakers-titan-edition",
  "rage",
  "sky-team",
  "spot-it",
  "turing-machine",
  "1754-conquest-the-french-and-indian-war",
  "arboretum",
  "brass-pittsburgh",
  "deadwood-1876",
  "fugitive",
  "horrified-american-monsters",
  "hue",
  "itchy-feet-the-travel-game",
  "lie"
];

const componentSkipped = {
  archduke: "rulebooks/index/archduke.json has no component list",
  "azul-duel": "rulebooks/index/azul-duel.json has setup steps but no component list",
  "hive-pocket": "rulebooks/index/hive-pocket.json has no component list",
  "play-nine": "rulebooks/index/play-nine.json has no component list",
  "shallow-regrets": "rulebooks/index/shallow-regrets.json COMPONENTS heading is unreadable",
  oath: "rulebooks/index/oath.json has no component list",
  unmatched: "rulebooks/index/unmatched.json has no component list"
};

const firstAdded = ["castles-of-mad-king-ludwig-collectors-edition", "pachisi", "anomia-party-edition", "moonrakers-titan-edition", "sail", "rallyman-gt", "qe", "kelp-shark-vs-octopus", "roll-through-the-ages-the-bronze-age", "everdell-duo", "the-search-for-lost-species", "santorini-pantheon-edition", "fleet-the-dice-game-second-edition", "doomtown-reloaded", "hollywood-1947", "bear-raid", "ragnarocks", "avant-carde", "fiction", "catacombs-and-castles", "tetrarchia", "ai-space-puzzle", "psychic-pizza-deliverers-go-to-the-ghost-town", "braintopia", "kraken-attack", "shh", "pharaohs-gulo-gulo", "pick-a-pepper", "forbidden-bridge", "domain", "smash-up-disney-edition","ultimatch","disney-mickey-and-the-beanstalk","clue-junior-the-case-of-the-broken-toy","memory","checkers","rococo-deluxe-edition","suburbia-collectors-edition","stockpile-epic-edition","dune-imperium","gaia-project","through-the-ages-a-new-story-of-civilization","eclipse-second-dawn-for-the-galaxy","terra-mystica","barrage","viticulture-essential-edition","endeavor-deep-sea","pyramid-arcade","carcassonne-big-box-4","robinson-crusoe-adventures-on-the-cursed-island-collectors-edition-gamefound-edition","axis-and-allies-1941","blood-rage","kahuna","letters-from-whitechapel","pax-pamir-second-edition","space-alert","star-wars-rebellion","summoner-wars-master-set","t-i-m-e-stories","ticket-to-ride-legacy-legends-of-the-west","twilight-imperium-fourth-edition","twilight-struggle","undaunted-stalingrad","trains-rising-sun","the-ark-of-the-covenant","stop-thief","pyramid-poker","patrician-towers-of-influence","taj","fly"];

const firstSkipped = {
  "chronicles-of-crime": "fully cooperative; the indexed rules have no first-player rule",
  graft: "players choose and reveal cards simultaneously; no first-player rule",
  "hive-pocket": "play begins with one player placing a piece, but the index never says who starts",
  ravine: "foraging is simultaneous and the game begins by drawing a Night card",
  tend: "all players use the shared task deck simultaneously",
  "time-to-panic": "turns move clockwise, but the index never says who takes the first turn",
  "turing-machine": "players compose proposals and question Verifiers simultaneously",
  "vinhos-deluxe-edition": "the indexed pages never say how the starting player order is chosen",
  "welcome-to-the-moon": "each turn is simultaneous",
  "7-wonders-second-edition": "cards are played simultaneously each Age",
  "7-wonders-dice": "each player simultaneously takes one of three actions",
  "burgle-bros": "rulebooks/index/burgle-bros.json is a German index, not the English edition",
  cartographers: "players draw on their maps at the same time; no first-player rule",
  "for-sale-autorama": "the index never says who opens the first Advisor auction",
  inkling: "players arrange ink cards and guess during shared phases; no first-player rule",
  "light-speed-arena": "players reveal spaceship tiles simultaneously",
  "magic-maze-pocket": "heroes act simultaneously in real time",
  "moon-colony-bloodbath": "players follow Progress-card instructions simultaneously",
  "tag-team": "both players flip and resolve Fight cards simultaneously",
  "duck-and-cover": "all players simultaneously move the card the Captain reads",
  "spot-it": "the mini-games are simultaneous",
  "the-uzzle": "players race at the same time to match a pattern; no first-player rule",
  "wavelength": "the indexed rules never say how the opening team is chosen"
};

function catalogOf(source) {
  const open = source.indexOf(">", source.indexOf('<script id="games-json"')) + 1;
  return JSON.parse(source.slice(open, source.indexOf("</script>", open)));
}

function pageBlob(slug, pageNum) {
  const book = JSON.parse(fs.readFileSync(path.join(root, "rulebooks/index", slug + ".json"), "utf8"));
  const page = (book.pages || []).find((item) => item.page === pageNum);
  if (!page) return "";
  const raw = (page.lines || []).map((line) => String(line || "").replace(/\u0007/g, "").trim()).filter(Boolean).join(" ");
  const parts = [];
  (page.lines || []).forEach((line) => {
    let text = String(line || "").replace(/\u0007/g, "").trim();
    if (!text) return;
    if (parts.length && /[A-Za-z]-$/.test(parts[parts.length - 1]) && /^[a-z]/.test(text)) {
      parts[parts.length - 1] = parts[parts.length - 1].slice(0, -1) + text;
      return;
    }
    parts.push(text);
  });
  return (raw + " " + parts.join(" ")).replace(/\s+/g, " ").trim().toLowerCase();
}

function words(value, hyphenSplit) {
  let text = String(value || "").toLowerCase().replace(/[\u2018\u2019]/g, "'");
  if (hyphenSplit) text = text.replace(/-/g, " ");
  return text.replace(/[^a-z0-9']+/g, " ").trim().split(/\s+/).filter(Boolean);
}

function indexWords(slug, hyphenSplit) {
  const file = path.join(root, "rulebooks/index", slug + ".json");
  if (!fs.existsSync(file)) return [];
  const dataIndex = JSON.parse(fs.readFileSync(file, "utf8"));
  let text = (dataIndex.pages || []).map((page) => (page.lines || []).join(" ")).join(" ");
  text = text.replace(/\u0007/g, " ");
  return words(text, hyphenSplit);
}

function copiedFromIndex(text, blobWords, hyphenSplitText) {
  const tw = words(text, hyphenSplitText);
  if (tw.length <= 8) return false;
  const gram = new Set();
  for (let i = 0; i + 9 <= blobWords.length; i++) gram.add(blobWords.slice(i, i + 9).join(" "));
  for (let i = 0; i + 9 <= tw.length; i++) {
    if (gram.has(tw.slice(i, i + 9).join(" "))) return true;
  }
  return false;
}

function paraphrases(slug, text) {
  if (!fs.existsSync(path.join(root, "rulebooks/index", slug + ".json"))) return true;
  const plain = indexWords(slug, false);
  const split = indexWords(slug, true);
  return !copiedFromIndex(text, plain, false) &&
    !copiedFromIndex(text, split, false) &&
    !copiedFromIndex(text, plain, true) &&
    !copiedFromIndex(text, split, true);
}

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const now = catalogOf(html);
const previousHtml = execFileSync("git", ["show", "origin/main:index.html"], { cwd: root, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
const prev = catalogOf(previousHtml);
const guides = JSON.parse(fs.readFileSync(path.join(root, "expansion-guides.json"), "utf8"));
const previousGuides = JSON.parse(execFileSync("git", ["show", "origin/main:expansion-guides.json"], { cwd: root, encoding: "utf8", maxBuffer: 8 * 1024 * 1024 }));
const components = JSON.parse(fs.readFileSync(path.join(root, "components.json"), "utf8"));
const previousComponents = JSON.parse(execFileSync("git", ["show", "origin/main:components.json"], { cwd: root, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 }));
const firstPlayer = JSON.parse(fs.readFileSync(path.join(root, "first-player.json"), "utf8"));
const previousFirst = JSON.parse(execFileSync("git", ["show", "origin/main:first-player.json"], { cwd: root, encoding: "utf8" }));

check("pre-existing expansion guides unchanged", Object.keys(previousGuides).every((slug) => JSON.stringify(guides[slug]) === JSON.stringify(previousGuides[slug])));
check("no unexpected new expansion guides", Object.keys(guides).every((slug) => previousGuides[slug] || guideGames.includes(slug)));
check("lairs stays absent from expansion guides", !guides.lairs && !previousGuides.lairs);

for (const slug of guideGames) {
  const game = now.enrich[slug];
  const page = guides[slug];
  check(slug + " guide exists", !!page);
  if (!page || !game) continue;
  check(slug + " storedInBaseBox", page.storedInBaseBox === !!game.mine);
  const names = (game.expansions || []).map((exp) => exp && exp.name).filter(Boolean);
  check(slug + " covers every catalog expansion", names.every((name) => page.expansions && page.expansions[name]));
  for (const name of names) {
    const entry = page.expansions[name];
    check(slug + " / " + name + " adds", typeof entry.adds === "string" && entry.adds.trim().length >= 40);
    check(slug + " / " + name + " source", entry.source === "BoardGameGeek" || entry.source === "Rulebook");
    check(slug + " / " + name + " sourceUrl", /^https:\/\//.test(entry.sourceUrl || ""));
    ["firstPlay", "players", "combines"].forEach((key) => {
      if (entry[key] == null) return;
      check(slug + " / " + name + " " + key, typeof entry[key] === "string" && entry[key].trim().length >= 12);
    });
    const blob = JSON.stringify(entry);
    check(slug + " / " + name + " no owner name", !/cody/i.test(blob));
    check(slug + " / " + name + " no index jargon", !/\b(OCR|index)\b/i.test(blob));
    check(slug + " / " + name + " paraphrases rulebook", paraphrases(slug, entry.adds) && paraphrases(slug, entry.firstPlay || "") && paraphrases(slug, entry.players || "") && paraphrases(slug, entry.combines || ""));
  }
}

check("pre-existing component keys unchanged", Object.keys(previousComponents).every((slug) => slug === "the-crew-journey-to-the-ends-of-the-earth" || slug === "unicorn-glitterluck-cloud-stacking" || JSON.stringify(components[slug]) === JSON.stringify(previousComponents[slug])));
check("no unexpected new component keys", Object.keys(components).every((slug) => previousComponents[slug] || componentAdded.includes(slug) || ["pictures","quiddler","sol-last-days-of-a-star","tabannusi-builders-of-ur","tainted-grail-the-fall-of-avalon","thats-not-a-hat-pop-culture","rallyman-gt","kelp-shark-vs-octopus","the-search-for-lost-species","twilight-imperium-fourth-edition","star-wars-rebellion","twilight-struggle","ticket-to-ride-legacy-legends-of-the-west","pax-pamir-second-edition","t-i-m-e-stories","space-alert","sidereal-confluence","summoner-wars-master-set","letters-from-whitechapel","horizons-of-spirit-island","undaunted-stalingrad","fleet-the-dice-game-second-edition","kahuna","wits-and-wagers-its-vegas-baby","the-ark-of-the-covenant","tac-tac-jack","tetrarchia","hollywood-1947","sequoia","bear-raid","lignum","ragnarocks","fiction","ai-space-puzzle","catacombs-and-castles","axis-and-allies-1941","kraken-attack","pyramid-poker","smash-up-disney-edition","shh","pharaohs-gulo-gulo","pick-a-pepper","explorers-of-navoria", "ra-the-dice-game","corps-of-discovery-duo","gather-an-everdell-card-game","forbidden-bridge","true-colors","iwo-jima-1945","taj","domain","ultimatch","disney-mickey-and-the-beanstalk","clue-junior-the-case-of-the-broken-toy","fly","tko","memory","checkers","pachisi","pyramid-arcade","robinson-crusoe-adventures-on-the-cursed-island-collectors-edition-gamefound-edition","stockpile-epic-edition","dune-imperium","gaia-project","slay-the-spire-the-board-game","eclipse-second-dawn-for-the-galaxy","terra-mystica","barrage","viticulture-essential-edition","endeavor-deep-sea"].includes(slug)));
check("lairs stays absent from components", !components.lairs && !previousComponents.lairs);

for (const slug of componentAdded) {
  const entry = components[slug];
  check(slug + " component list exists", !!entry);
  if (!entry) continue;
  check(slug + " component source rulebook", entry.source === "rulebook");
  check(slug + " component origin", entry.origin === "rulebooks/index/" + slug + ".json");
  const book = JSON.parse(fs.readFileSync(path.join(root, entry.origin), "utf8"));
  check(slug + " index slug matches", book.slug === slug);
  const page = (book.pages || []).find((item) => item.page === entry.page);
  check(slug + " component page in index", !!page);
  const cited = new Set((page && page.lines) || []);
  check(slug + " component items", Array.isArray(entry.items) && entry.items.length > 0);
  (entry.items || []).forEach((item, index) => {
    check(slug + " item " + index + " name", !!(item && typeof item.name === "string" && item.name.trim()));
    check(slug + " item " + index + " lines", !!(item && Array.isArray(item.lines) && item.lines.length > 0));
    (item.lines || []).forEach((line) => check(slug + " item " + index + " line on cited page", cited.has(line)));
  });
}

for (const slug of Object.keys(componentSkipped)) {
  check(slug + " component stays absent", !components[slug] && !previousComponents[slug]);
}

check("pre-existing first-player keys unchanged", Object.keys(previousFirst).every((slug) => slug === "the-crew-journey-to-the-ends-of-the-earth" || slug === "unicorn-glitterluck-cloud-stacking" || JSON.stringify(firstPlayer[slug]) === JSON.stringify(previousFirst[slug])));
check("no unexpected new first-player keys", Object.keys(firstPlayer).every((slug) => previousFirst[slug] || firstAdded.includes(slug) || slug === "cant-stop" || slug === "explorers-of-navoria" || slug === "corps-of-discovery-duo" || slug === "ra-the-dice-game" || slug === "gather-an-everdell-card-game" || slug === "true-colors" || slug === "dune-imperium" || slug === "gaia-project" || slug === "through-the-ages-a-new-story-of-civilization" || slug === "eclipse-second-dawn-for-the-galaxy" || slug === "terra-mystica" || slug === "barrage" || slug === "viticulture-essential-edition" || slug === "endeavor-deep-sea"));
check("first-player keys stay sorted", JSON.stringify(Object.keys(firstPlayer)) === JSON.stringify(Object.keys(firstPlayer).slice().sort()));
check("lairs stays absent from first-player.json", !Object.prototype.hasOwnProperty.call(firstPlayer, "lairs"));

for (const slug of firstAdded) {
  const row = firstPlayer[slug];
  check(slug + " first-player exists", !!row);
  if (!row) continue;
  check(slug + " first-player was missing before or already on main", !previousFirst[slug] || JSON.stringify(previousFirst[slug]) === JSON.stringify(row));
  check(slug + " first-player text", typeof row.text === "string" && row.text.trim().length > 10);
  check(slug + " first-player query", typeof row.query === "string" && row.query.trim().length > 5);
  check(slug + " first-player page", Number.isInteger(row.page) && row.page >= 1);
  check(slug + " first-player from index", row.from === "index");
  check(slug + " first-player not a win condition", !/\bfirst player to\b/i.test(row.text));
  check(slug + " first-player one sentence", (row.text.match(/[.!?]/g) || []).length === 1 && /[.!?]$/.test(row.text.trim()));
  check(slug + " first-player query on page", pageBlob(slug, row.page).includes(String(row.query).toLowerCase()));
  check(slug + " first-player paraphrases", paraphrases(slug, row.text));
  check(slug + " first-player has no index jargon", !/\b(OCR|index)\b/i.test(row.text));
}

for (const slug of Object.keys(firstSkipped)) {
  check(slug + " first-player stays absent", !firstPlayer[slug] && !previousFirst[slug]);
}

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const rules = fs.readFileSync(path.join(root, "docs/accounts/firestore.rules"), "utf8");
check("version 179", sw.includes('var VERSION = "2026.11.21.237";'));
check("no stale 178", !sw.includes("2026.11.21.178"));
check("rules version 179", rules.includes("v.237 (VERSION 2026.11.21.237)"));
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
check("origin guard", fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt);
check("account nav hidden", html.includes("window.BGQ_HIDE_ACCOUNT_NAV = true"));
check("bag remote locked", html.includes('unlock.owner === "reddittitt" && unlock.repo === "bgquick-storage"'));
check("lairs enrich untouched", JSON.stringify(now.enrich.lairs) === JSON.stringify(prev.enrich.lairs));
check("index.html otherwise unchanged", (() => {
  const v182Fill = new Set(["parks-europe","blank-slate","bohnanza","charioteer","fractured-sky","kingdomino-origins","mind-mgmt-the-psychic-espionage-game","the-two-towers-trick-taking-game","dixit-journey","alibis","anomia-party-edition","brian-boru-high-king-of-ireland","clue-treachery-at-tudor-mansion","dragons-breath","castles-of-mad-king-ludwig-collectors-edition","suspend","on-the-dot","true-colors","itchy-feet-the-travel-game","clue-treachery-at-tudor-mansion","jenga-maker","pachisi","galaxy-trucker","garden-guests","horrified-american-monsters","hummingbirds","itchy-feet-the-travel-game","jenga-maker","modern-art-card-game","on-the-dot","snailed-it"]);
  const keys = ["quickStart","turnStructure","endOfGame","endGameScoring","commonMistakes","rulesGlossary","startingResources","teachingScript"];
  const left = JSON.parse(JSON.stringify(now));
  const right = JSON.parse(JSON.stringify(prev));
  for (const slug of v182Fill) {
    if (!left.enrich[slug] || !right.enrich[slug]) return false;
    keys.forEach((key) => {
      delete left.enrich[slug][key];
      delete right.enrich[slug][key];
    });
  }
  const v183Fill = ["beyond-balderdash","boop","bus","castles-of-mad-king-ludwig","cat-in-the-box-deluxe-edition","crokinole","deadwood-1876","dimension","dinosaur-world","dixit-journey","fugitive","gem","goodcritters","hue","lie","rear-window","star-realms-colony-wars","the-resistance-avalon","werewords"];
  for (const slug of v183Fill) {
    if (!left.enrich[slug] || !right.enrich[slug]) return false;
    delete left.enrich[slug].commonMistakes;
    delete left.enrich[slug].rulesGlossary;
    delete right.enrich[slug].commonMistakes;
    delete right.enrich[slug].rulesGlossary;
  }
  const v186Fill = ["parks-europe","moonrakers-titan-edition","tag-team-arthurs-legacy","coffee-rush-winter","cryptid","earth","finspan","fractured-sky","hive-pocket","kingdomino-origins","welcome-to-the-moon"];
  for (const slug of v186Fill) {
    if (!left.enrich[slug] || !right.enrich[slug]) return false;
    delete left.enrich[slug].scoringSummary;
    delete left.enrich[slug].howToPlayVideo;
    delete left.enrich[slug].firstGameSetup;
    delete right.enrich[slug].scoringSummary;
    delete right.enrich[slug].howToPlayVideo;
    delete right.enrich[slug].firstGameSetup;
  }

  const v189Fill = ["dune-imperium","gaia-project","slay-the-spire-the-board-game","through-the-ages-a-new-story-of-civilization","eclipse-second-dawn-for-the-galaxy","terra-mystica","barrage","viticulture-essential-edition","endeavor-deep-sea","terraforming-mars","spirit-island","the-castles-of-burgundy","great-western-trail","nemesis","a-feast-for-odin","scythe","lost-ruins-of-arnak","orl-ans","kanban-ev","crokinole","puerto-rico","cascadia","caverna-the-cave-farmers","agricola","power-grid","tzolkin-the-mayan-calendar","the-gallerist","maracaibo","race-for-the-galaxy","five-tribes-the-djinns-of-naqala","el-grande","clank-a-deck-building-adventure","teotihuacan-city-of-gods","robinson-crusoe-adventures-on-the-cursed-island","tigris-and-euphrates","raiders-of-the-north-sea","tainted-grail-the-fall-of-avalon","dominion","mombasa","iberia","planet-unknown","the-7th-continent","roll-for-the-galaxy","star-realms","ticket-to-ride-europe","the-lord-of-the-rings-the-card-game","thats-pretty-clever","sherlock-holmes-consulting-detective-the-thames-murders-and-other-cases","memoir-44","cosmic-encounter","sekigahara-the-unification-of-japan","castles-of-mad-king-ludwig","the-resistance-avalon","carcassonne","horrified","captain-sonar","tichu","camel-up-second-edition","star-realms-colony-wars","my-city","distilled","calico","near-and-far","dinosaur-island","western-legends","isle-of-skye-from-chieftain-to-king","deception-murder-in-hong-kong","battle-line","hive","lewis-and-clark-the-expedition","wayfarers-of-the-south-tigris","dixit-odyssey","love-letter","cat-in-the-box-deluxe-edition","survive-escape-from-atlantis","small-world","tekhenu-obelisk-of-the-sun","for-northwood-a-solo-trick-taking-game","dixit","mission-red-planet-second-third-edition","arboretum","ready-set-bet","carpe-diem","ezra-and-nehemiah","mysterium","harry-potter-hogwarts-battle","agricola-all-creatures-big-and-small","the-resistance","twice-as-clever","notre-dame","the-pillars-of-the-earth","boonlake","skull","the-loop","through-the-desert","high-society","no-thanks","the-lord-of-the-rings-the-confrontation","stockpile","aquatica","quadropolis","friday","shadows-over-camelot","forbidden-desert","galaxy-trucker-second-edition","junk-art","raptor","sushi-go","blackout-hong-kong","1775-rebellion","take-5","karuba","the-grizzled","atlantis-rising-second-edition","freedom-the-underground-railroad","carcassonne-hunters-and-gatherers","windmill-valley","queendomino","colosseum","medici","the-7th-citadel","silver-and-gold","a-fake-artist-goes-to-new-york","magic-maze","mr-jack","photosynthesis","trains","the-magnificent","shakespeare","oh-my-goods","menara","carcassonne-the-castle","onirim-second-edition","wits-and-wagers","clever-cubed","bang-the-dice-game","trismegistus-the-ultimate-formula","the-networks-primetime","smash-up-awesome-level-9000","my-little-scythe","co-second-chance","kanagawa","red7","disney-villainous-the-worst-takes-it-all","qwixx","exit-the-game-the-secret-lab","werewords","fugitive","dinosaur-world","the-thing-the-boardgame","the-lost-expedition","tang-garden","qwirkle","outfoxed","grove-9-card-solitaire-game","sabika","pictomania-second-edition","carcassonne-the-city","cockroach-poker","spyfall","zooloretto","catacombs-third-edition","meeple-circus","orchard-9-card-solitaire-game","hey-thats-my-fish","ticket-to-ride-london","rivals-for-catan","icecool","two-rooms-and-a-boom","archaeology-the-new-expedition","smash-up-science-fiction-double-feature","worlds-fair-1893","tsuro","mr-jack-pocket","boop","smash-up","encyclopedia","cockroach-poker-royal","coconuts","smash-up-pretty-pretty-smash-up","things-in-rings","animal-upon-animal","smash-up-monster-smash","trails","lacuna","mists-over-carcassonne","wild-space","blokus-duo","steam-park","new-york-1901","1812-the-invasion-of-canada","on-tour","liberty-or-death-the-american-insurrection","cloudage","cartagena","stroganov","guildhall","sol-last-days-of-a-star","smash-up-its-your-fault","dark-moon","after-the-empire","salem-1692","star-trek-catan","rummikub","land-vs-sea","scotland-yard","kites","fireball-island-the-curse-of-vul-kar","gingerbread-house","dixit-disney-edition","coraquest","joraku","rear-window","viral","bandu","tides-of-time","tabannusi-builders-of-ur","blokus-3d","blokus-trigon","planet","marabunta","icecool2","adventure-land","factory-funner","abandon-all-artichokes","rush-m-d","beyond-balderdash","5-minute-mystery","otys","the-ancient-world-second-edition","labyrinth","capital-lux","babel","unlock-mystery-adventures-the-house-on-the-hill","petrichor","smash-up-the-obligatory-cthulhu-set","memoarrr","machi-koro-legacy","space-cadets-dice-duel","smash-up-cease-and-desist","tiny-epic-western","nevsky-teutons-and-rus-in-collision-1240-1242","cytosis-a-cell-biology-board-game","match-of-the-century","the-chameleon","exit-the-game-theft-on-the-mississippi","taco-cat-goat-cheese-pizza","scrabble","votes-for-women","cuzco","1754-conquest-the-french-and-indian-war","dimension","goodcritters","carcassonne-star-wars","ghosts-of-christmas","forbidden-jungle","comancher-a-the-rise-and-fall-of-the-comanche-empire","pente","now-boarding","sleeping-queens","whale-riders","scattergories","exit-the-game-the-house-of-riddles","deliverance","kings-forge","asante","my-farm-shop","tybor-the-builder","smash-up-big-in-japan","boggle","trash-pandas","smash-up-what-were-we-thinking","shake-that-city","9-lives","10-days-in-europe","stratego","mississippi-queen","forbidden-sky","sorry-sliders","10-days-in-the-usa","carcassonne-wheel-of-fortune","exit-the-game-the-stormy-flight","gobblet","star-fluxx","carcassonne-over-hill-and-dale","carcassonne-the-discovery","dandelions","thats-not-a-hat-pop-culture","dont-l-l-a-m-a-dice","tianxia","nyakuza","rat-a-tat-cat","deadwood-1876","all-bridges-burning-red-revolt-and-white-guard-in-finland-1917-1918","clue-master-detective","almoravid-reconquista-and-riposte-in-spain-1085-1086","nocturne","smash-up-munchkin","calavera","exploding-kittens","dragonrealm","cloud-city","cellulose-a-plant-cell-biology-game","rolling-america","quiddler","smash-up-that-70s-expansion","exit-the-game-the-disappearance-of-sherlock-holmes","catan-junior","smash-up-oops-you-did-it-again","rent-a-hero","smash-up-marvel","smash-up-world-tour-international-incident","banish-the-snakes-a-game-of-st-patrick-in-ireland","smash-up-world-tour-culture-shock","iota","13-dead-end-drive","vivid-memories","costa-rica","frogriders","blink","hue","oz-fluxx","slingz","bus","super-kawaii-pets","the-number","once-upon-a-castle","exit-the-game-the-magical-academy","math-fluxx","catan-dice-game","gem","upwords","lie","in-the-palm-of-your-hand","exit-the-game-prison-break","smash-up-excellent-movies-dudes","fluxx","thats-a-question","scrabble-slam","castle-panic-big-box","suburbia"];
  const v189Keys = ["rulebook","rulebookPublisher","rulebookSearchable","quickStart","turnStructure","endOfGame","endGameScoring","rulesStatus"];
  for (const slug of v189Fill) {
    if (!left.enrich[slug] || !right.enrich[slug]) return false;
    v189Keys.forEach((key) => { delete left.enrich[slug][key]; delete right.enrich[slug][key]; });
  }
  ["star-realms","ticket-to-ride-europe","the-lord-of-the-rings-the-card-game","thats-pretty-clever","sherlock-holmes-consulting-detective-the-thames-murders-and-other-cases","memoir-44","cosmic-encounter","sekigahara-the-unification-of-japan","castles-of-mad-king-ludwig","the-resistance-avalon","carcassonne","horrified","captain-sonar","tichu","camel-up-second-edition","star-realms-colony-wars","my-city","distilled","calico","near-and-far","dinosaur-island","western-legends","isle-of-skye-from-chieftain-to-king","deception-murder-in-hong-kong"].forEach((slug) => {
    if (left.enrich[slug]) delete left.enrich[slug].startingResources;
    if (right.enrich[slug]) delete right.enrich[slug].startingResources;
  });
  ["battle-line","hive","lewis-and-clark-the-expedition","wayfarers-of-the-south-tigris","dixit-odyssey","love-letter","cat-in-the-box-deluxe-edition","survive-escape-from-atlantis","small-world","tekhenu-obelisk-of-the-sun","for-northwood-a-solo-trick-taking-game","dixit","mission-red-planet-second-third-edition","arboretum","ready-set-bet","carpe-diem","ezra-and-nehemiah","mysterium","harry-potter-hogwarts-battle","agricola-all-creatures-big-and-small","the-resistance","twice-as-clever","notre-dame","the-pillars-of-the-earth"].forEach((slug) => {
    if (left.enrich[slug]) delete left.enrich[slug].startingResources;
    if (right.enrich[slug]) delete right.enrich[slug].startingResources;
  });
  ["boonlake","skull","the-loop","through-the-desert","high-society","no-thanks","the-lord-of-the-rings-the-confrontation","stockpile","aquatica","quadropolis","friday","shadows-over-camelot","forbidden-desert","galaxy-trucker-second-edition","junk-art","raptor","sushi-go","blackout-hong-kong","1775-rebellion","take-5","karuba","the-grizzled","atlantis-rising-second-edition","freedom-the-underground-railroad","carcassonne-hunters-and-gatherers","windmill-valley","queendomino","colosseum","medici","the-7th-citadel","silver-and-gold","a-fake-artist-goes-to-new-york","magic-maze","mr-jack","photosynthesis","trains","the-magnificent","shakespeare","oh-my-goods","menara","carcassonne-the-castle","onirim-second-edition","wits-and-wagers","clever-cubed","bang-the-dice-game","trismegistus-the-ultimate-formula","the-networks-primetime","smash-up-awesome-level-9000","my-little-scythe","co-second-chance","kanagawa","red7","disney-villainous-the-worst-takes-it-all","qwixx","exit-the-game-the-secret-lab","werewords","fugitive","dinosaur-world","the-thing-the-boardgame","the-lost-expedition","tang-garden","qwirkle","outfoxed","grove-9-card-solitaire-game","sabika","pictomania-second-edition","carcassonne-the-city","cockroach-poker","spyfall","zooloretto","catacombs-third-edition","meeple-circus","orchard-9-card-solitaire-game","hey-thats-my-fish","ticket-to-ride-london","rivals-for-catan","icecool","two-rooms-and-a-boom","archaeology-the-new-expedition","smash-up-science-fiction-double-feature","worlds-fair-1893","tsuro","mr-jack-pocket","boop","smash-up","encyclopedia","cockroach-poker-royal","coconuts","smash-up-pretty-pretty-smash-up","things-in-rings","animal-upon-animal","smash-up-monster-smash","trails","lacuna","mists-over-carcassonne","wild-space","blokus-duo","steam-park","new-york-1901","1812-the-invasion-of-canada","on-tour","liberty-or-death-the-american-insurrection","cloudage","cartagena","stroganov","guildhall","sol-last-days-of-a-star","smash-up-its-your-fault","dark-moon","after-the-empire","salem-1692","star-trek-catan","rummikub","land-vs-sea","scotland-yard","kites","fireball-island-the-curse-of-vul-kar","gingerbread-house","dixit-disney-edition","coraquest","joraku","rear-window","viral","bandu","tides-of-time","tabannusi-builders-of-ur","blokus-3d","blokus-trigon","planet","marabunta","icecool2","adventure-land","factory-funner","abandon-all-artichokes","rush-m-d","beyond-balderdash","5-minute-mystery","otys","the-ancient-world-second-edition","labyrinth","capital-lux","babel","unlock-mystery-adventures-the-house-on-the-hill","petrichor","smash-up-the-obligatory-cthulhu-set","memoarrr","machi-koro-legacy","space-cadets-dice-duel","smash-up-cease-and-desist","tiny-epic-western","nevsky-teutons-and-rus-in-collision-1240-1242","cytosis-a-cell-biology-board-game","match-of-the-century","the-chameleon","exit-the-game-theft-on-the-mississippi","taco-cat-goat-cheese-pizza","scrabble","votes-for-women","cuzco","1754-conquest-the-french-and-indian-war","dimension","goodcritters","carcassonne-star-wars","ghosts-of-christmas","forbidden-jungle","comancher-a-the-rise-and-fall-of-the-comanche-empire","pente","now-boarding","sleeping-queens","whale-riders","scattergories","exit-the-game-the-house-of-riddles","deliverance","kings-forge","asante","my-farm-shop","tybor-the-builder","smash-up-big-in-japan","boggle","trash-pandas","smash-up-what-were-we-thinking","shake-that-city","9-lives","10-days-in-europe","stratego","mississippi-queen","forbidden-sky","sorry-sliders","10-days-in-the-usa","carcassonne-wheel-of-fortune","exit-the-game-the-stormy-flight","gobblet","star-fluxx","carcassonne-over-hill-and-dale","carcassonne-the-discovery","dandelions","thats-not-a-hat-pop-culture","dont-l-l-a-m-a-dice","tianxia","nyakuza","rat-a-tat-cat","deadwood-1876","all-bridges-burning-red-revolt-and-white-guard-in-finland-1917-1918","clue-master-detective","almoravid-reconquista-and-riposte-in-spain-1085-1086","nocturne","smash-up-munchkin","calavera","exploding-kittens","dragonrealm","cloud-city","cellulose-a-plant-cell-biology-game","rolling-america","quiddler","smash-up-that-70s-expansion","exit-the-game-the-disappearance-of-sherlock-holmes","catan-junior","smash-up-oops-you-did-it-again","rent-a-hero","smash-up-marvel","smash-up-world-tour-international-incident","banish-the-snakes-a-game-of-st-patrick-in-ireland","smash-up-world-tour-culture-shock","iota","13-dead-end-drive","vivid-memories","costa-rica","frogriders","blink","hue","oz-fluxx","slingz","bus","super-kawaii-pets","the-number","once-upon-a-castle","exit-the-game-the-magical-academy","math-fluxx","catan-dice-game","gem","upwords","lie","in-the-palm-of-your-hand","exit-the-game-prison-break","smash-up-excellent-movies-dudes","fluxx","thats-a-question","scrabble-slam","castle-panic-big-box","suburbia"].forEach((slug) => {
    if (left.enrich[slug]) delete left.enrich[slug].startingResources;
    if (right.enrich[slug]) delete right.enrich[slug].startingResources;
  });
  delete left.enrich["rallyman-gt"];
  delete right.enrich["rallyman-gt"];
  ["qe","dixit-journey","a-gentle-rain","kelp-shark-vs-octopus","roll-through-the-ages-the-bronze-age","everdell-duo","the-search-for-lost-species","santorini-pantheon-edition","fleet-the-dice-game-second-edition","doomtown-reloaded","tac-tac-jack","hollywood-1947","sequoia","bear-raid","ragnarocks","fiction","avant-carde","ai-space-puzzle","catacombs-and-castles","tetrarchia","psychic-pizza-deliverers-go-to-the-ghost-town","braintopia","kraken-attack","shh","pharaohs-gulo-gulo","pick-a-pepper","forbidden-bridge","iwo-jima-1945","domain","smash-up-disney-edition","ultimatch","disney-mickey-and-the-beanstalk","clue-junior-the-case-of-the-broken-toy","memory","checkers","nemos-war-the-ultimate-edition","rococo-deluxe-edition","suburbia-collectors-edition","stockpile-epic-edition","dune-imperium","gaia-project","slay-the-spire-the-board-game","through-the-ages-a-new-story-of-civilization","eclipse-second-dawn-for-the-galaxy","terra-mystica","barrage","viticulture-essential-edition","endeavor-deep-sea","terraforming-mars","spirit-island","the-castles-of-burgundy","great-western-trail","nemesis","a-feast-for-odin","scythe","lost-ruins-of-arnak","orl-ans","kanban-ev","crokinole","puerto-rico","cascadia","caverna-the-cave-farmers","agricola","power-grid","tzolkin-the-mayan-calendar","the-gallerist","maracaibo","race-for-the-galaxy","five-tribes-the-djinns-of-naqala","el-grande","clank-a-deck-building-adventure","teotihuacan-city-of-gods","robinson-crusoe-adventures-on-the-cursed-island","tigris-and-euphrates","raiders-of-the-north-sea","tainted-grail-the-fall-of-avalon","dominion","mombasa","iberia","planet-unknown","the-7th-continent","roll-for-the-galaxy","pyramid-arcade","carcassonne-big-box-4","robinson-crusoe-adventures-on-the-cursed-island-collectors-edition-gamefound-edition","axis-and-allies-1941","blood-rage","horizons-of-spirit-island","kahuna","letters-from-whitechapel","pax-pamir-second-edition","sidereal-confluence","space-alert","star-wars-rebellion","summoner-wars-master-set","t-i-m-e-stories","the-uzzle","ticket-to-ride-legacy-legends-of-the-west","twilight-imperium-fourth-edition","twilight-struggle","undaunted-stalingrad","wavelength","trains-rising-sun","wits-and-wagers-its-vegas-baby","the-ark-of-the-covenant","lignum","kiri-ai-the-duel","stop-thief","pyramid-poker","patrician-towers-of-influence","taj","fly","tko","brian-boru-high-king-of-ireland","galaxy-trucker","garden-guests","horrified-american-monsters","hummingbirds","anomia-party-edition","snailed-it","modern-art-card-game","alibis","dragons-breath","castles-of-mad-king-ludwig-collectors-edition","suspend","on-the-dot","true-colors","itchy-feet-the-travel-game","clue-treachery-at-tudor-mansion","jenga-maker","pachisi","pyramid-arcade","robinson-crusoe-adventures-on-the-cursed-island-collectors-edition-gamefound-edition","stockpile-epic-edition"].forEach((slug) => { delete left.enrich[slug]; delete right.enrich[slug]; });
  if (left.enrich["raiders-of-scythia"] && right.enrich["raiders-of-scythia"]) {
    delete left.enrich["raiders-of-scythia"].startingResources;
    delete right.enrich["raiders-of-scythia"].startingResources;
  }
  if (left.enrich["kelp-shark-vs-octopus"] && right.enrich["kelp-shark-vs-octopus"]) {
    delete left.enrich["kelp-shark-vs-octopus"].expansions;
    delete right.enrich["kelp-shark-vs-octopus"].expansions;
  }
    const v208Drop = ["a-place-for-all-my-books", "altera", "annulet", "brass-pittsburgh", "candy-land-bluey", "cant-stop", "catan-on-the-road", "coffee-rush-winter", "corps-of-discovery-duo", "everdell-journeys", "explorers-of-navoria", "ra-the-dice-game", "finspan", "fliptoons-season-2", "fractured-sky", "gather-an-everdell-card-game", "growing-grounds", "hypothetically", "kingdomino-origins", "my-lil-everdell", "night-at-the-zoo", "ostia-mariner-edition", "parks-europe", "radlands", "rage", "sea-salt-and-paper-includes-expansions-extra-salt-and-extra-pepper", "soar", "tag-team-arthurs-legacy", "tag-team-snk-arcade-legends", "thunder-road-ignition", "unmatched-adventures-teenage-mutant-ninja-turtles", "vegetable-stock", "wingspan-pocket", "wyrmspan"];
  v208Drop.forEach((slug) => { delete left.enrich[slug]; delete right.enrich[slug]; });
  ["acquire","archduke","backgammon","burgle-bros-3-future-flip","century-golem-edition","chronicles-of-crime","cover-your-assets","deep-regrets","explorers-of-navoria","five-crowns","for-sale","forest-shuffle","fractured-sky","graft","jaipur","monopoly-deal","moonrakers-titan-edition","moonrollers","my-lil-everdell","new-york-zoo","pan-am","parks-second-edition","pillars-of-fate","play-nine","raccoon-tycoon","rage","ravine","sail","scales-of-fate","sequence","shallow-regrets","survive-the-island","tag-team-arthurs-legacy","the-crew-journey-to-the-ends-of-the-earth","time-to-panic","unicorn-glitterluck-cloud-stacking","unmatched-adventures-teenage-mutant-ninja-turtles","wandering-towers","watergate"].forEach((slug) => { delete left.enrich[slug]; delete right.enrich[slug]; });
  ["blank-slate","bohnanza","kelp-shark-vs-octopus","raiders-of-scythia","the-two-towers-trick-taking-game","vinhos-deluxe-edition","a-gest-of-robin-hood","blokus","caper-europe","fire-tower","men-nefer","money","monkey-palace","mythic-mischief","parks-second-edition","the-old-kings-crown","winnie-the-pooh-serious-detective"].forEach((slug) => { delete left.enrich[slug]; delete right.enrich[slug]; });
  return JSON.stringify(left) === JSON.stringify(right);
})());

if (failures.length) {
  console.error(failures.length + " failed\n" + failures.join("\n"));
  process.exit(1);
}
console.log("p4a guides components first-player ok (" + guideGames.length + " guides, " + componentAdded.length + " components, " + firstAdded.length + " first-player)");
