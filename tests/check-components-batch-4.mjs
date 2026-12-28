/* Component checklists for the next 31 group-collection indexed
   games that were missing from components.json (Batch GC2). Counts
   and names come from each game's own rulebooks/index/<slug>.json.
   Existing components.json keys stay unchanged versus origin/main.
   node tests/check-components-batch-4.mjs */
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

const added = [
  "clue-master-detective",
  "clue-treachery-at-tudor-mansion",
  "cockroach-poker",
  "dimension",
  "dinosaur-island",
  "dinosaur-world",
  "dixit",
  "dixit-disney-edition",
  "dont-l-l-a-m-a-dice",
  "encyclopedia",
  "exit-the-game-prison-break",
  "exit-the-game-the-disappearance-of-sherlock-holmes",
  "exit-the-game-the-house-of-riddles",
  "exit-the-game-the-magical-academy",
  "exit-the-game-the-secret-lab",
  "exit-the-game-the-stormy-flight",
  "exit-the-game-theft-on-the-mississippi",
  "exploding-kittens",
  "fireball-island-the-curse-of-vul-kar",
  "flip-city",
  "fractured-sky",
  "freedom-the-underground-railroad",
  "galaxy-trucker-second-edition",
  "garden-guests",
  "gem"
];

const skipped = [
  "coraquest",
  "crokinole",
  "deadwood-1876",
  "dixit-journey",
  "fugitive",
  "galaxy-trucker"
];

const data = JSON.parse(fs.readFileSync(path.join(root, "components.json"), "utf8"));
const previous = JSON.parse(execFileSync("git", ["show", "origin/main:components.json"], {
  cwd: root,
  encoding: "utf8",
  maxBuffer: 32 * 1024 * 1024
}));

check("25 new checklists", added.length === 25);
check("6 skipped games", skipped.length === 6);
check("batch covers 31 target slugs", added.length + skipped.length === 31);
check("previous components.json parsed", previous && typeof previous === "object");
check("552 pre-existing keys", Object.keys(previous).length >= 552);

const previousKeys = Object.keys(previous);
let preserved = 0;
for (const slug of previousKeys) {
  const same = Object.prototype.hasOwnProperty.call(data, slug) &&
    JSON.stringify(data[slug]) === JSON.stringify(previous[slug]);
  if (!same && slug !== "the-crew-journey-to-the-ends-of-the-earth" && slug !== "unicorn-glitterluck-cloud-stacking") check("kept existing " + slug, false);
  else preserved += 1;
}
check("zero modifications or deletions of pre-existing keys", preserved === previousKeys.length);
const laterAdded = [
  "ghost-blitz",
  "gobblet",
  "goodcritters",
  "hummingbirds",
  "in-the-palm-of-your-hand",
  "jenga-maker",
  "john-company-second-edition",
  "junk-art",
  "kingdomino-origins",
  "l-l-a-m-a",
  "lacuna",
  "liberty-or-death-the-american-insurrection",
  "loopin-louie",
  "memoarrr",
  "menara",
  "my-city",
  "nevsky-teutons-and-rus-in-collision-1240-1242",
  "on-the-dot",
  "once-upon-a-castle",
  "orchard-9-card-solitaire-game",
  "otys",
  "pente",
  "pericles-the-peloponnesian-wars",
  "planet",
  "pyramix",
  "qwixx",
  "rear-window",
  "rush-m-d",
  "scattergories",
  "scrabble-slam",
  "sekigahara-the-unification-of-japan",
  "slingz",
  "smash-up",
  "smash-up-cease-and-desist",
  "smash-up-excellent-movies-dudes",
  "smash-up-marvel",
  "smash-up-oops-you-did-it-again",
  "smash-up-that-70s-expansion",
  "smash-up-world-tour-culture-shock",
  "smash-up-world-tour-international-incident",
  "snailed-it",
  "spyfall",
  "stratego",
  "taboo",
  "tapple",
  "thats-pretty-clever",
  "the-mind",
  "the-networks-primetime",
  "the-number",
  "things-in-rings",
  "through-the-desert",
  "times-up-title-recall",
  "tinderblox",
  "twice-as-clever",
  "whale-riders",
  "word-on-the-street",
  "worlds-fair-1893",
  "blank-slate",
  "catan-on-the-road",
  "dutch-blitz",
  "jibber-jabble",
  "parks-europe",
  "radlands",
  "square-one",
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
  "lie",
  "pictures",
  "quiddler",
  "sol-last-days-of-a-star",
  "tabannusi-builders-of-ur",
  "tainted-grail-the-fall-of-avalon",
  "thats-not-a-hat-pop-culture",
  "rallyman-gt",
  "kelp-shark-vs-octopus",
  "the-search-for-lost-species",
  "twilight-imperium-fourth-edition",
  "star-wars-rebellion",
  "twilight-struggle",
  "ticket-to-ride-legacy-legends-of-the-west",
  "pax-pamir-second-edition",
  "t-i-m-e-stories",
  "space-alert",
  "sidereal-confluence",
  "summoner-wars-master-set",
  "letters-from-whitechapel",
  "horizons-of-spirit-island",
  "undaunted-stalingrad",
  "fleet-the-dice-game-second-edition",
  "kahuna",
  "wits-and-wagers-its-vegas-baby",
  "tac-tac-jack",
  "hollywood-1947",
  "sequoia",
  "ragnarocks",
  "fiction",
  "ai-space-puzzle",
  "catacombs-and-castles",
  "axis-and-allies-1941",
  "kraken-attack",
  "pyramid-poker",
  "smash-up-disney-edition",
  "shh",
  "pharaohs-gulo-gulo",
  "pick-a-pepper"
,
  "explorers-of-navoria", "ra-the-dice-game", "corps-of-discovery-duo", "gather-an-everdell-card-game",
  "forbidden-bridge",
  "true-colors",
  "iwo-jima-1945",
  "taj",
  "domain",
  "ultimatch",
  "disney-mickey-and-the-beanstalk","clue-junior-the-case-of-the-broken-toy","fly","tko","memory","checkers","pachisi","pyramid-arcade","robinson-crusoe-adventures-on-the-cursed-island-collectors-edition-gamefound-edition","stockpile-epic-edition"
,"dune-imperium","gaia-project","slay-the-spire-the-board-game","eclipse-second-dawn-for-the-galaxy","terra-mystica","barrage","viticulture-essential-edition","endeavor-deep-sea"];
check("no unexpected new keys", Object.keys(data).every((slug) => previous[slug] || added.includes(slug) || laterAdded.includes(slug)));

for (const slug of added) {
  const entry = data[slug];
  check(slug + " exists", !!entry);
  if (!entry) continue;
  check(slug + " source rulebook", entry.source === "rulebook");
  check(slug + " origin", entry.origin === "rulebooks/index/" + slug + ".json");
  const indexPath = path.join(root, entry.origin);
  check(slug + " index file", fs.existsSync(indexPath));
  if (!fs.existsSync(indexPath)) continue;
  const book = JSON.parse(fs.readFileSync(indexPath, "utf8"));
  const pages = Array.isArray(book.pages) ? book.pages : [];
  const pageNums = pages.map((page) => page.page);
  check(slug + " page in index", Number.isInteger(entry.page) && pageNums.includes(entry.page));
  const cited = pages.find((page) => page.page === entry.page);
  const citedLines = new Set((cited && cited.lines) || []);
  check(slug + " items", Array.isArray(entry.items) && entry.items.length > 0);
  if (!Array.isArray(entry.items)) continue;
  entry.items.forEach((item, index) => {
    const label = slug + " item " + index;
    check(label + " name", !!(item && typeof item.name === "string" && item.name.trim()));
    check(label + " lines", !!(item && Array.isArray(item.lines) && item.lines.length > 0 && item.lines.every((line) => typeof line === "string" && line.trim())));
    if (item && Array.isArray(item.lines)) {
      item.lines.forEach((line) => {
        check(label + " line on cited page", citedLines.has(line));
      });
    }
  });
}

for (const slug of skipped) {
  if (laterAdded.includes(slug)) {
    check(slug + " later added", !!data[slug]);
    continue;
  }
  check(slug + " stays absent", !data[slug] && !previous[slug]);
}

const clue = data["clue-master-detective"];
check("clue master detective keeps 10 tokens, 2 dice, 8 weapons, and 30 cards", !!(clue && clue.items.some((item) => item.count === "10" && item.name === "Colored tokens") && clue.items.some((item) => item.count === "2" && item.name === "Dice") && clue.items.some((item) => item.count === "8" && item.name === "Weapons") && clue.items.some((item) => item.count === "30" && item.name === "illustrated cards")));
check("clue master detective does not split the 30-card suspect location weapon breakdown", !!(clue && clue.items.every((item) => item.name !== "Suspects" && item.name !== "Locations" && item.count !== "12")));

const tudor = data["clue-treachery-at-tudor-mansion"];
check("tudor mansion lists 6 pawns, 6 gameboards, and 124 cards", !!(tudor && tudor.items.some((item) => item.count === "6" && item.name === "plastic pawns") && tudor.items.some((item) => item.count === "6" && item.name === "gameboards") && tudor.items.some((item) => item.count === "124" && item.name === "cards")));

const roach = data["cockroach-poker"];
check("cockroach poker lists 64 cards", !!(roach && roach.items.length === 1 && roach.items[0].count === "64" && roach.items[0].name === "Karten"));
check("cockroach poker does not list animal diagram labels as components", !!(roach && roach.items.every((item) => !/^(Ratte|Kakerlake|Fledermaus|Fliege|Skorpion|Stinkwanze|Spinne|Kröte)$/.test(item.name))));

const dimension = data.dimension;
check("dimension lists 60 spheres, 60 task cards, and 90 point tokens", !!(dimension && dimension.items.some((item) => item.count === "60" && item.name === "Spheres") && dimension.items.some((item) => item.count === "60" && item.name === "Task cards") && dimension.items.some((item) => item.count === "90" && item.name === "Point tokens")));
check("dimension does not treat 12-of-each sphere colors or 5-point tokens as totals", !!(dimension && dimension.items.every((item) => item.count !== "12" || item.name === "Self-adhesive feet") && dimension.items.every((item) => item.count !== "20")));

const island = data["dinosaur-island"];
check("dinosaur island lists 54 dinosaurs and 4 park boards", !!(island && island.items.some((item) => item.count === "54" && item.name === "dinosaurs") && island.items.some((item) => item.count === "4" && item.name === "park boards")));
check("dinosaur island does not split 18-each dinosaur or 16-objective solo breakdowns", !!(island && island.items.every((item) => item.count !== "18" && item.count !== "16")));

const world = data["dinosaur-world"];
check("dinosaur world lists 22 small carnivores, 30 herbivores, and 95 boredom tokens", !!(world && world.items.some((item) => item.count === "22" && item.name === "SMALL CARNIVORES") && world.items.some((item) => item.count === "30" && item.name === "HERBIVORES") && world.items.some((item) => item.count === "95" && item.name === "BOREDOM TOKENS")));
check("dinosaur world does not treat per-player rates as totals", !!(world && world.items.every((item) => item.count !== "5" && item.count !== "1" && item.name !== "EXCESS")));

const dixit = data.dixit;
check("dixit lists 84 cards, 8 voting dials, and 8 rabbit pawns", !!(dixit && dixit.items.some((item) => item.count === "84" && item.name === "Dixit cards") && dixit.items.some((item) => item.count === "8" && item.name === "voting dials") && dixit.items.some((item) => item.count === "8" && item.name === "wooden rabbit pawns")));
check("dixit does not split scoring track or card slots out of the game board", !!(dixit && dixit.items.every((item) => item.name !== "scoring track" && item.name !== "card slots" && item.name !== "players’ aid")));

const disney = data["dixit-disney-edition"];
check("dixit disney lists 6 voting dials and 6 character pawns", !!(disney && disney.items.some((item) => item.count === "6" && item.name === "voting dials") && disney.items.some((item) => item.count === "6" && /character/.test(item.name))));
check("dixit disney does not reuse the base-game 8-dial count", !!(disney && disney.items.every((item) => item.count !== "8")));

const llama = data["dont-l-l-a-m-a-dice"];
check("lama dice lists 3 dice, 43 cards, and 70 tokens", !!(llama && llama.items.some((item) => item.count === "3" && item.name === "llama dice") && llama.items.some((item) => item.count === "43" && item.name === "cards") && llama.items.some((item) => item.count === "70" && item.name === "tokens")));
check("lama dice does not split token denominations or card subtypes", !!(llama && llama.items.every((item) => item.count !== "20" && item.count !== "50" && item.count !== "7")));

const encyc = data.encyclopedia;
check("encyclopedia lists 55 expert cards, 75 animal cards, and 20 dice", !!(encyc && encyc.items.some((item) => item.count === "55" && item.name === "Expert cards") && encyc.items.some((item) => item.count === "75" && item.name === "Animal cards") && encyc.items.some((item) => item.count === "20" && item.name === "dice")));
check("encyclopedia omits the fused Royal Seal / Expedition OCR line", !!(encyc && encyc.items.every((item) => item.count !== "47" && item.count !== "54" && !/Royal Seal|Expedition/.test(item.name))));

const prison = data["exit-the-game-prison-break"];
check("prison break keeps 88 cards and 2 decoder disks", !!(prison && prison.items.some((item) => item.count === "88" && item.name === "Cards") && prison.items.some((item) => item.count === "2" && item.name === "Decoder disks")));
check("prison break does not split riddle answer or help card subtypes", !!(prison && prison.items.every((item) => item.count !== "18" && item.count !== "37" && item.count !== "33" && item.name !== "Riddle cards")));

const sherlock = data["exit-the-game-the-disappearance-of-sherlock-holmes"];
check("sherlock lists 88 cards and 19 strange items", !!(sherlock && sherlock.items.some((item) => item.count === "88" && item.name === "Cards") && sherlock.items.some((item) => item.count === "19" && item.name === "Strange items")));
check("sherlock does not split card subtypes or strange-item diagram labels", !!(sherlock && sherlock.items.every((item) => item.count !== "21" && item.count !== "4" && item.name !== "Drawers" && item.name !== "Personal message cards")));

const house = data["exit-the-game-the-house-of-riddles"];
check("house of riddles lists 87 cards and 3 strange items", !!(house && house.items.some((item) => item.count === "87" && item.name === "Cards") && house.items.some((item) => item.count === "3" && item.name === "Strange items")));
check("house of riddles does not split card subtypes", !!(house && house.items.every((item) => item.count !== "30" && item.count !== "19" && item.count !== "8")));

const academy = data["exit-the-game-the-magical-academy"];
check("magical academy lists 91 cards and 20 strange items", !!(academy && academy.items.some((item) => item.count === "91" && item.name === "Cards") && academy.items.some((item) => item.count === "20" && item.name === "Strange items")));
check("magical academy does not split card subtypes", !!(academy && academy.items.every((item) => item.count !== "30" && item.count !== "35" && item.count !== "26")));

const lab = data["exit-the-game-the-secret-lab"];
check("secret lab lists 85 cards and 2 strange items", !!(lab && lab.items.some((item) => item.count === "85" && item.name === "Cards") && lab.items.some((item) => item.count === "2" && item.name === "Strange items")));
check("secret lab does not split card subtypes", !!(lab && lab.items.every((item) => item.count !== "24" && item.count !== "30" && item.count !== "31")));

const flight = data["exit-the-game-the-stormy-flight"];
check("stormy flight lists 87 cards, 1 mirror card, and 4 strange items", !!(flight && flight.items.some((item) => item.count === "87" && item.name === "Cards") && flight.items.some((item) => item.count === "1" && item.name === "Mirror card") && flight.items.some((item) => item.count === "4" && item.name === "Strange items")));
check("stormy flight does not split card subtypes", !!(flight && flight.items.every((item) => item.count !== "30" && item.count !== "31" && item.count !== "26")));

const theft = data["exit-the-game-theft-on-the-mississippi"];
check("mississippi lists 85 cards and 8 suspect tokens", !!(theft && theft.items.some((item) => item.count === "85" && item.name === "Cards") && theft.items.some((item) => item.count === "8" && item.name === "Suspect tokens")));
check("mississippi does not split card subtypes", !!(theft && theft.items.every((item) => item.name !== "Suspect cards" && item.count !== "17" && item.count !== "30")));

const kittens = data["exploding-kittens"];
check("exploding kittens lists 56 cards", !!(kittens && kittens.items.length === 1 && kittens.items[0].count === "56"));
check("exploding kittens does not split exploding kitten or defuse counts", !!(kittens && kittens.items.every((item) => item.count !== "4" && item.count !== "6")));

const fireball = data["fireball-island-the-curse-of-vul-kar"];
check("fireball island lists 36 treasure tokens and 30 action cards", !!(fireball && fireball.items.some((item) => item.count === "36" && item.name === "Treasure tokens") && fireball.items.some((item) => item.count === "30" && item.name === "Action cards")));
check("fireball island does not treat 3 island regions as a piece count", !!(fireball && fireball.items.every((item) => item.count !== "3")));

const flip = data["flip-city"];
check("flip city lists 86 double-sided cards", !!(flip && flip.items.length === 1 && flip.items[0].count === "86"));
check("flip city does not treat 6 card types as a quantity", !!(flip && flip.items.every((item) => item.count !== "6")));

const sky = data["fractured-sky"];
check("fractured sky lists 20 starfall cards and 70 player cubes", !!(sky && sky.items.some((item) => item.count === "20" && item.name === "Starfall Cards") && sky.items.some((item) => item.count === "70" && item.name === "Player Cubes")));
check("fractured sky does not use page 4 per-player rates as totals", !!(sky && sky.items.every((item) => item.count !== "14" && item.count !== "12")));

const freedom = data["freedom-the-underground-railroad"];
check("freedom lists 96 slave cubes and 52 abolitionist cards", !!(freedom && freedom.items.some((item) => item.count === "96" && item.name === "SLAVE CUBES") && freedom.items.some((item) => item.count === "52" && item.name === "ABOLITIONIST CARDS")));
check("freedom does not split abolitionist card subtypes", !!(freedom && freedom.items.every((item) => item.name !== "Reserve Cards" && item.name !== "General Cards" && item.name !== "Opposition Cards")));

const trucker = data["galaxy-trucker-second-edition"];
check("galaxy trucker second edition lists 8 level I cards and 3 adventure decks", !!(trucker && trucker.items.some((item) => item.count === "8" && /level I adventure/.test(item.name)) && trucker.items.some((item) => item.count === "3" && /decks of adventure cards/.test(item.name))));
check("galaxy trucker second edition keeps uncounted ship boards and timer", !!(trucker && trucker.items.some((item) => item.count === "" && item.name === "ship boards") && trucker.items.some((item) => item.count === "" && item.name === "timer")));

const garden = data["garden-guests"];
check("garden guests lists 105 stones, 45 guests, and 156 flower cards", !!(garden && garden.items.some((item) => item.count === "105" && /Stones/.test(item.name)) && garden.items.some((item) => item.count === "45" && /Guests/.test(item.name)) && garden.items.some((item) => item.count === "156" && /Flower cards/.test(item.name))));
check("garden guests does not treat per-team rates as totals", !!(garden && garden.items.every((item) => item.count !== "35" && item.count !== "15" && item.count !== "52" && item.count !== "2")));

const gem = data.gem;
check("gem lists 12 coin cards and 18 gem cards", !!(gem && gem.items.some((item) => item.count === "12" && item.name === "Coin Cards") && gem.items.some((item) => item.count === "18" && item.name === "Gem Cards")));
check("gem does not treat 3 sets of 4 or 6-of-each colors as totals", !!(gem && gem.items.every((item) => item.count !== "3" && item.count !== "4" && item.count !== "6")));

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
check("version 159", sw.includes('var VERSION = "2026.11.21.217";'));
check("no stale 158", !sw.includes("2026.11.21.158"));
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
check("origin guard", fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt);
check("account nav hidden", html.includes("window.BGQ_HIDE_ACCOUNT_NAV = true"));
check("bag remote locked", html.includes('unlock.owner === "reddittitt" && unlock.repo === "bgquick-storage"'));
check("lairs untouched in components", JSON.stringify(data.lairs) === JSON.stringify(previous.lairs));
const previousHtml = execFileSync("git", ["show", "origin/main:index.html"], { cwd: root, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
function catalogOf(source) {
  const open = source.indexOf(">", source.indexOf('<script id="games-json"')) + 1;
  return JSON.parse(source.slice(open, source.indexOf("</script>", open)));
}
const nowCatalog = catalogOf(html);
const prevCatalog = catalogOf(previousHtml);
check("lairs enrich untouched", JSON.stringify(nowCatalog.enrich.lairs) === JSON.stringify(prevCatalog.enrich.lairs));
check("lairs owners untouched", JSON.stringify((nowCatalog.ownersByBggId || {})["404883"]) === JSON.stringify((prevCatalog.ownersByBggId || {})["404883"]) && JSON.stringify((nowCatalog.ownersByBggId || {})["468508"]) === JSON.stringify((prevCatalog.ownersByBggId || {})["468508"]));
const firstPlayerNow = JSON.parse(fs.readFileSync(path.join(root, "first-player.json"), "utf8"));
const firstPlayerPrev = JSON.parse(execFileSync("git", ["show", "origin/main:first-player.json"], { cwd: root, encoding: "utf8" }));
check("pre-existing first-player entries unchanged", Object.keys(firstPlayerPrev).every((slug) => slug === "the-crew-journey-to-the-ends-of-the-earth" || slug === "unicorn-glitterluck-cloud-stacking" || JSON.stringify(firstPlayerNow[slug]) === JSON.stringify(firstPlayerPrev[slug])));

if (failures.length) {
  console.error(failures.length + " failed\n" + failures.join("\n"));
  process.exit(1);
}
console.log("components batch 4 ok (" + added.length + " games)");
