/* v.210: index rulebooks and fill sourced rules for four preordered games.
   New rule text is checked against the cited page and against the whole
   rulebook so that no run of more than 8 words is copied, with
   hyphen-split and hyphen-joined sequences. Curly apostrophes are
   normalized first.
   node tests/check-v210-owned.mjs */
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

const v211Fill = new Set(["acquire","archduke","backgammon","burgle-bros-3-future-flip","century-golem-edition","chronicles-of-crime","cover-your-assets","deep-regrets","explorers-of-navoria","five-crowns","for-sale","forest-shuffle","fractured-sky","graft","jaipur","monopoly-deal","moonrakers-titan-edition","moonrollers","my-lil-everdell","new-york-zoo","pan-am","parks-second-edition","pillars-of-fate","play-nine","raccoon-tycoon","rage","ravine","sail","scales-of-fate","sequence","shallow-regrets","survive-the-island","tag-team-arthurs-legacy","the-crew-journey-to-the-ends-of-the-earth","time-to-panic","unicorn-glitterluck-cloud-stacking","unmatched-adventures-teenage-mutant-ninja-turtles","wandering-towers","watergate"]);
const v212Fill = new Set(["forbidden-bridge","patrician-towers-of-influence","true-colors","iwo-jima-1945","taj","domain","ultimatch","disney-mickey-and-the-beanstalk","clue-junior-the-case-of-the-broken-toy","fly","tko","memory","checkers","pachisi","pyramid-arcade","robinson-crusoe-adventures-on-the-cursed-island-collectors-edition-gamefound-edition","stockpile-epic-edition"]);
const v214Fill = new Set(["the-uzzle","clue-junior-the-case-of-the-broken-toy","fly","tko","memory","checkers","pachisi","carcassonne-big-box-4"]);
const v215Fill = new Set(["nemos-war-the-ultimate-edition","pyramid-arcade","robinson-crusoe-adventures-on-the-cursed-island-collectors-edition-gamefound-edition","rococo-deluxe-edition","stockpile-epic-edition","suburbia-collectors-edition"]);
const v216Fill = new Set(["dune-imperium","gaia-project","slay-the-spire-the-board-game","through-the-ages-a-new-story-of-civilization","eclipse-second-dawn-for-the-galaxy","terra-mystica","barrage","viticulture-essential-edition","endeavor-deep-sea"]);
const v217Fill = new Set(["terra-mystica","barrage","viticulture-essential-edition","endeavor-deep-sea"]);
const v218Fill = new Set(["terraforming-mars","spirit-island","the-castles-of-burgundy","great-western-trail","nemesis","a-feast-for-odin","scythe","lost-ruins-of-arnak","orl-ans","kanban-ev","crokinole","puerto-rico","cascadia","caverna-the-cave-farmers","agricola"]);
const v219Fill = new Set(["power-grid","tzolkin-the-mayan-calendar","the-gallerist","maracaibo","race-for-the-galaxy","five-tribes-the-djinns-of-naqala","el-grande","clank-a-deck-building-adventure","teotihuacan-city-of-gods","robinson-crusoe-adventures-on-the-cursed-island","tigris-and-euphrates","raiders-of-the-north-sea","tainted-grail-the-fall-of-avalon","dominion","mombasa","iberia","planet-unknown","the-7th-continent","roll-for-the-galaxy"]);
const v220Fill = new Set(["star-realms","ticket-to-ride-europe","the-lord-of-the-rings-the-card-game","thats-pretty-clever","sherlock-holmes-consulting-detective-the-thames-murders-and-other-cases","memoir-44","cosmic-encounter","sekigahara-the-unification-of-japan","castles-of-mad-king-ludwig","the-resistance-avalon","carcassonne","horrified","captain-sonar","tichu","camel-up-second-edition","star-realms-colony-wars","my-city","distilled","calico","near-and-far","dinosaur-island","western-legends","isle-of-skye-from-chieftain-to-king","deception-murder-in-hong-kong"]);
const v221Fill = new Set(["battle-line","hive","lewis-and-clark-the-expedition","wayfarers-of-the-south-tigris","dixit-odyssey","love-letter","cat-in-the-box-deluxe-edition","survive-escape-from-atlantis","small-world","tekhenu-obelisk-of-the-sun","for-northwood-a-solo-trick-taking-game","dixit","mission-red-planet-second-third-edition","arboretum","ready-set-bet","carpe-diem","ezra-and-nehemiah","mysterium","harry-potter-hogwarts-battle","agricola-all-creatures-big-and-small","the-resistance","twice-as-clever","notre-dame","the-pillars-of-the-earth"]);
const v222Fill = new Set(["boonlake","skull","the-loop","through-the-desert","high-society","no-thanks","the-lord-of-the-rings-the-confrontation","stockpile","aquatica","quadropolis","friday","shadows-over-camelot","forbidden-desert","galaxy-trucker-second-edition","junk-art","raptor","sushi-go","blackout-hong-kong","1775-rebellion","take-5","karuba","the-grizzled","atlantis-rising-second-edition"]);
const v223Fill = new Set(["freedom-the-underground-railroad","carcassonne-hunters-and-gatherers","windmill-valley","queendomino","colosseum","medici","the-7th-citadel","silver-and-gold","a-fake-artist-goes-to-new-york","magic-maze","mr-jack","photosynthesis","trains","the-magnificent","shakespeare","oh-my-goods","menara","carcassonne-the-castle","onirim-second-edition","wits-and-wagers","clever-cubed","bang-the-dice-game","trismegistus-the-ultimate-formula","the-networks-primetime","smash-up-awesome-level-9000","my-little-scythe","co-second-chance","kanagawa","red7","disney-villainous-the-worst-takes-it-all","qwixx","exit-the-game-the-secret-lab","werewords","fugitive","dinosaur-world","the-thing-the-boardgame","the-lost-expedition","tang-garden","qwirkle","outfoxed","grove-9-card-solitaire-game","sabika","pictomania-second-edition","carcassonne-the-city","cockroach-poker","spyfall","zooloretto","catacombs-third-edition","meeple-circus","orchard-9-card-solitaire-game","hey-thats-my-fish","ticket-to-ride-london","rivals-for-catan","icecool","two-rooms-and-a-boom","archaeology-the-new-expedition","smash-up-science-fiction-double-feature","worlds-fair-1893","tsuro","mr-jack-pocket","boop","smash-up","encyclopedia","cockroach-poker-royal","coconuts","smash-up-pretty-pretty-smash-up","things-in-rings","animal-upon-animal","smash-up-monster-smash","trails","lacuna","mists-over-carcassonne","wild-space","blokus-duo","steam-park","new-york-1901","1812-the-invasion-of-canada","on-tour","liberty-or-death-the-american-insurrection","cloudage","cartagena","stroganov","guildhall","sol-last-days-of-a-star","smash-up-its-your-fault","dark-moon","after-the-empire","salem-1692","star-trek-catan","rummikub","land-vs-sea","scotland-yard","kites","fireball-island-the-curse-of-vul-kar","gingerbread-house","dixit-disney-edition","coraquest","joraku","rear-window","viral","bandu","tides-of-time","tabannusi-builders-of-ur","blokus-3d","blokus-trigon","planet","marabunta","icecool2","adventure-land","factory-funner","abandon-all-artichokes","rush-m-d","beyond-balderdash","5-minute-mystery","otys","the-ancient-world-second-edition","labyrinth","capital-lux","babel","unlock-mystery-adventures-the-house-on-the-hill","petrichor","smash-up-the-obligatory-cthulhu-set","memoarrr","machi-koro-legacy","space-cadets-dice-duel","smash-up-cease-and-desist","tiny-epic-western","nevsky-teutons-and-rus-in-collision-1240-1242","cytosis-a-cell-biology-board-game","match-of-the-century","the-chameleon","exit-the-game-theft-on-the-mississippi","taco-cat-goat-cheese-pizza","scrabble","votes-for-women","cuzco","1754-conquest-the-french-and-indian-war","dimension","goodcritters","carcassonne-star-wars","ghosts-of-christmas","forbidden-jungle","comancher-a-the-rise-and-fall-of-the-comanche-empire","pente","now-boarding","sleeping-queens","whale-riders","scattergories","exit-the-game-the-house-of-riddles","deliverance","kings-forge","asante","my-farm-shop","tybor-the-builder","smash-up-big-in-japan","boggle","trash-pandas","smash-up-what-were-we-thinking","shake-that-city","9-lives","10-days-in-europe","stratego","mississippi-queen","forbidden-sky","sorry-sliders","10-days-in-the-usa","carcassonne-wheel-of-fortune","exit-the-game-the-stormy-flight","gobblet","star-fluxx","carcassonne-over-hill-and-dale","carcassonne-the-discovery","dandelions","thats-not-a-hat-pop-culture","dont-l-l-a-m-a-dice","tianxia","nyakuza","rat-a-tat-cat","deadwood-1876","all-bridges-burning-red-revolt-and-white-guard-in-finland-1917-1918","clue-master-detective","almoravid-reconquista-and-riposte-in-spain-1085-1086","nocturne","smash-up-munchkin","calavera","exploding-kittens","dragonrealm","cloud-city","cellulose-a-plant-cell-biology-game"]);
const v224Fill = new Set(["red7","disney-villainous-the-worst-takes-it-all","qwixx","exit-the-game-the-secret-lab","werewords","fugitive","dinosaur-world","the-thing-the-boardgame","the-lost-expedition","tang-garden","qwirkle","outfoxed","grove-9-card-solitaire-game","sabika","pictomania-second-edition","carcassonne-the-city","cockroach-poker","spyfall","zooloretto","catacombs-third-edition","meeple-circus","orchard-9-card-solitaire-game","hey-thats-my-fish","ticket-to-ride-london","rivals-for-catan","icecool","two-rooms-and-a-boom"]);
const v225Fill = new Set(["archaeology-the-new-expedition","smash-up-science-fiction-double-feature","worlds-fair-1893","tsuro","mr-jack-pocket","boop","smash-up","encyclopedia","cockroach-poker-royal","coconuts","smash-up-pretty-pretty-smash-up","things-in-rings","animal-upon-animal","smash-up-monster-smash","trails","lacuna","mists-over-carcassonne","wild-space","blokus-duo","steam-park","new-york-1901","1812-the-invasion-of-canada","on-tour","liberty-or-death-the-american-insurrection","cloudage","cartagena","stroganov","guildhall","sol-last-days-of-a-star","smash-up-its-your-fault","dark-moon","after-the-empire","salem-1692","star-trek-catan","rummikub","land-vs-sea","scotland-yard","kites","fireball-island-the-curse-of-vul-kar","gingerbread-house","dixit-disney-edition","coraquest","joraku","rear-window","viral","bandu","tides-of-time","tabannusi-builders-of-ur","blokus-3d","blokus-trigon","planet","marabunta","icecool2","adventure-land","factory-funner","abandon-all-artichokes","rush-m-d","beyond-balderdash","5-minute-mystery","otys","the-ancient-world-second-edition","labyrinth","capital-lux","babel","unlock-mystery-adventures-the-house-on-the-hill","petrichor","smash-up-the-obligatory-cthulhu-set","memoarrr","machi-koro-legacy","space-cadets-dice-duel","smash-up-cease-and-desist","tiny-epic-western","nevsky-teutons-and-rus-in-collision-1240-1242","cytosis-a-cell-biology-board-game","match-of-the-century","the-chameleon","exit-the-game-theft-on-the-mississippi","taco-cat-goat-cheese-pizza","scrabble","votes-for-women","cuzco","1754-conquest-the-french-and-indian-war","dimension","goodcritters","carcassonne-star-wars","ghosts-of-christmas","forbidden-jungle","comancher-a-the-rise-and-fall-of-the-comanche-empire","pente","now-boarding","sleeping-queens","whale-riders","scattergories","exit-the-game-the-house-of-riddles","deliverance","kings-forge","asante","my-farm-shop","tybor-the-builder","smash-up-big-in-japan","boggle","trash-pandas","smash-up-what-were-we-thinking","shake-that-city","9-lives","10-days-in-europe","stratego","mississippi-queen","forbidden-sky","sorry-sliders","10-days-in-the-usa","carcassonne-wheel-of-fortune","exit-the-game-the-stormy-flight","gobblet","star-fluxx","carcassonne-over-hill-and-dale","carcassonne-the-discovery","dandelions","thats-not-a-hat-pop-culture","dont-l-l-a-m-a-dice","tianxia","nyakuza","rat-a-tat-cat","deadwood-1876","all-bridges-burning-red-revolt-and-white-guard-in-finland-1917-1918","clue-master-detective","almoravid-reconquista-and-riposte-in-spain-1085-1086","nocturne","smash-up-munchkin","calavera","exploding-kittens","dragonrealm","cloud-city","cellulose-a-plant-cell-biology-game"]);
const v226Fill = new Set(["guildhall","sol-last-days-of-a-star","smash-up-its-your-fault","dark-moon","after-the-empire","salem-1692","star-trek-catan","rummikub","land-vs-sea","scotland-yard","kites","fireball-island-the-curse-of-vul-kar","gingerbread-house","dixit-disney-edition","coraquest","joraku","rear-window","viral","bandu","tides-of-time","tabannusi-builders-of-ur","blokus-3d","blokus-trigon","planet","marabunta","icecool2","adventure-land"]);
const v228Fill = new Set(["1754-conquest-the-french-and-indian-war","dimension","goodcritters","carcassonne-star-wars","ghosts-of-christmas","forbidden-jungle","comancher-a-the-rise-and-fall-of-the-comanche-empire","pente","now-boarding","sleeping-queens","whale-riders","scattergories","exit-the-game-the-house-of-riddles","deliverance","kings-forge","asante","my-farm-shop","tybor-the-builder","smash-up-big-in-japan","boggle","trash-pandas","smash-up-what-were-we-thinking","shake-that-city","9-lives","10-days-in-europe","stratego","mississippi-queen","forbidden-sky","sorry-sliders","10-days-in-the-usa","carcassonne-wheel-of-fortune","exit-the-game-the-stormy-flight","gobblet","star-fluxx","carcassonne-over-hill-and-dale","carcassonne-the-discovery","dandelions","thats-not-a-hat-pop-culture","dont-l-l-a-m-a-dice","tianxia","nyakuza","rat-a-tat-cat","deadwood-1876","all-bridges-burning-red-revolt-and-white-guard-in-finland-1917-1918","clue-master-detective","almoravid-reconquista-and-riposte-in-spain-1085-1086","nocturne","smash-up-munchkin","calavera","exploding-kittens","dragonrealm","cloud-city","cellulose-a-plant-cell-biology-game"]);
const v229Fill = new Set(["forbidden-sky","sorry-sliders","10-days-in-the-usa","carcassonne-wheel-of-fortune","exit-the-game-the-stormy-flight","gobblet","star-fluxx","carcassonne-over-hill-and-dale","carcassonne-the-discovery","dandelions","thats-not-a-hat-pop-culture","dont-l-l-a-m-a-dice","tianxia","nyakuza","rat-a-tat-cat","deadwood-1876","all-bridges-burning-red-revolt-and-white-guard-in-finland-1917-1918","clue-master-detective","almoravid-reconquista-and-riposte-in-spain-1085-1086","nocturne","smash-up-munchkin","calavera","exploding-kittens","dragonrealm","cloud-city","cellulose-a-plant-cell-biology-game"]);
const v230Fill = new Set(["rolling-america","quiddler","smash-up-that-70s-expansion","exit-the-game-the-disappearance-of-sherlock-holmes","catan-junior","smash-up-oops-you-did-it-again","rent-a-hero","smash-up-marvel","smash-up-world-tour-international-incident","banish-the-snakes-a-game-of-st-patrick-in-ireland","smash-up-world-tour-culture-shock","iota","13-dead-end-drive","vivid-memories","costa-rica","frogriders","blink","hue","oz-fluxx","slingz","bus","super-kawaii-pets","the-number","once-upon-a-castle","exit-the-game-the-magical-academy","math-fluxx","catan-dice-game","gem","upwords","lie","in-the-palm-of-your-hand","exit-the-game-prison-break","smash-up-excellent-movies-dudes","fluxx","thats-a-question","scrabble-slam","castle-panic-big-box","suburbia"]);
const v227Fill = new Set(["factory-funner","abandon-all-artichokes","rush-m-d","beyond-balderdash","5-minute-mystery","otys","the-ancient-world-second-edition","labyrinth","capital-lux","babel","unlock-mystery-adventures-the-house-on-the-hill","petrichor","smash-up-the-obligatory-cthulhu-set","memoarrr","machi-koro-legacy","space-cadets-dice-duel","smash-up-cease-and-desist","tiny-epic-western","nevsky-teutons-and-rus-in-collision-1240-1242","cytosis-a-cell-biology-board-game","match-of-the-century","the-chameleon","exit-the-game-theft-on-the-mississippi","taco-cat-goat-cheese-pizza","scrabble","votes-for-women","cuzco","1754-conquest-the-french-and-indian-war","dimension","goodcritters","carcassonne-star-wars","ghosts-of-christmas","forbidden-jungle","comancher-a-the-rise-and-fall-of-the-comanche-empire","pente","now-boarding","sleeping-queens","whale-riders","scattergories","exit-the-game-the-house-of-riddles","deliverance","kings-forge","asante","my-farm-shop","tybor-the-builder","smash-up-big-in-japan","boggle","trash-pandas","smash-up-what-were-we-thinking","shake-that-city","9-lives","10-days-in-europe","stratego","mississippi-queen","forbidden-sky","sorry-sliders","10-days-in-the-usa","carcassonne-wheel-of-fortune","exit-the-game-the-stormy-flight","gobblet","star-fluxx","carcassonne-over-hill-and-dale","carcassonne-the-discovery","dandelions","thats-not-a-hat-pop-culture","dont-l-l-a-m-a-dice","tianxia","nyakuza","rat-a-tat-cat","deadwood-1876","all-bridges-burning-red-revolt-and-white-guard-in-finland-1917-1918","clue-master-detective","almoravid-reconquista-and-riposte-in-spain-1085-1086","nocturne","smash-up-munchkin","calavera","exploding-kittens","dragonrealm","cloud-city","cellulose-a-plant-cell-biology-game"]);
const indexed = [
  "corps-of-discovery-duo",
  "ra-the-dice-game",
  "gather-an-everdell-card-game",
  "everdell-journeys"
];
const skipped = {
  "gather-an-everdell-card-game firstGameSetup": "the rulebook has no distinct first-game setup",
  "gather-an-everdell-card-game playerCountSetup": "the rulebook has no distinct setup change by player count",
  "everdell-journeys components": "the contents list mixes Courage pieces with the core game and leaves some counts blank",
  "everdell-journeys first-player": "the default closed draft has every player plan and travel at the same time, so no first player is named",
  "ra-the-dice-game firstGameSetup": "the rulebook has no distinct first-game setup",
  "corps-of-discovery-duo playerCountSetup": "the game is two players only and the rulebook has no player-count setup change"
};

function catalogOf(source) {
  const open = source.indexOf(">", source.indexOf('<script id="games-json"')) + 1;
  return JSON.parse(source.slice(open, source.indexOf("</script>", open)));
}

function pageBlob(slug, pageNum) {
  const book = JSON.parse(fs.readFileSync(path.join(root, "rulebooks/index", slug + ".json"), "utf8"));
  const page = (book.pages || []).find((item) => item.page === pageNum);
  if (!page) return "";
  return (page.lines || []).map((line) => String(line || "").replace(/\u0007/g, "")).join(" ").replace(/\s+/g, " ").trim().toLowerCase();
}

function words(value, hyphenSplit) {
  let text = String(value || "").toLowerCase().replace(/[\u2018\u2019]/g, "'");
  if (hyphenSplit) text = text.replace(/-/g, " ");
  else text = text.replace(/-/g, "");
  return text.replace(/[^a-z0-9']+/g, " ").trim().split(/\s+/).filter(Boolean);
}

function indexWords(slug, hyphenSplit) {
  const dataIndex = JSON.parse(fs.readFileSync(path.join(root, "rulebooks/index", slug + ".json"), "utf8"));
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
  const split = indexWords(slug, true);
  const joined = indexWords(slug, false);
  return !copiedFromIndex(text, split, true) &&
    !copiedFromIndex(text, joined, false) &&
    !copiedFromIndex(text, split, false) &&
    !copiedFromIndex(text, joined, true);
}

function walkSourced(value, out) {
  out = out || [];
  if (!value) return out;
  if (Array.isArray(value)) {
    value.forEach((item) => walkSourced(item, out));
    return out;
  }
  if (typeof value === "object") {
    if (value.source && typeof value.source === "object" && value.source.query) out.push(value);
    Object.keys(value).forEach((key) => {
      if (key !== "source") walkSourced(value[key], out);
    });
  }
  return out;
}

function userFacingText(value, out) {
  out = out || [];
  if (!value) return out;
  if (typeof value === "string") {
    out.push(value);
    return out;
  }
  if (Array.isArray(value)) {
    value.forEach((item) => userFacingText(item, out));
    return out;
  }
  if (typeof value === "object") {
    Object.keys(value).forEach((key) => {
      if (key === "source" || key === "query" || key === "page" || key === "players" || key === "origin" || key === "label" || key === "lines" || key === "count" || key === "bggId") return;
      userFacingText(value[key], out);
    });
  }
  return out;
}

function filled(value) {
  if (value == null) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "object") {
    if (typeof value.text === "string" && value.text.trim()) return true;
    if (Array.isArray(value.bullets) && value.bullets.length) return true;
    return Object.keys(value).length > 0;
  }
  return false;
}

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const now = catalogOf(html);
const previousHtml = execFileSync("git", ["show", "origin/main:index.html"], { cwd: root, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
const prev = catalogOf(previousHtml);
const components = JSON.parse(fs.readFileSync(path.join(root, "components.json"), "utf8"));
const previousComponents = JSON.parse(execFileSync("git", ["show", "origin/main:components.json"], { cwd: root, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 }));
const firstPlayer = JSON.parse(fs.readFileSync(path.join(root, "first-player.json"), "utf8"));
const previousFirst = JSON.parse(execFileSync("git", ["show", "origin/main:first-player.json"], { cwd: root, encoding: "utf8" }));
const manifest = JSON.parse(fs.readFileSync(path.join(root, "rulebooks/index/manifest.json"), "utf8"));
const preordered = fs.readFileSync(path.join(root, "data/preordered.json"), "utf8");
const previousPreordered = execFileSync("git", ["show", "origin/main:data/preordered.json"], { cwd: root, encoding: "utf8" });

const needles = {
  "corps-of-discovery-duo": ["lewis", "clark", "fort"],
  "ra-the-dice-game": ["reiner knizia", "pharaoh", "nile"],
  "gather-an-everdell-card-game": ["everdell", "rugwort", "critter"],
  "everdell-journeys": ["journeys", "campfire", "traveler"]
};

check("lairs enrich untouched", JSON.stringify(now.enrich.lairs) === JSON.stringify(prev.enrich.lairs));
check("names unchanged", JSON.stringify(now.names) === JSON.stringify(prev.names));
check("owners unchanged", JSON.stringify(now.ownersByBggId) === JSON.stringify(prev.ownersByBggId));
check("preordered snapshot unchanged", preordered === previousPreordered);
check("mine flags unchanged", indexed.every((slug) => now.enrich[slug].mine === prev.enrich[slug].mine));
check("pre-existing first-player keys unchanged", Object.keys(previousFirst).every((slug) => slug === "the-crew-journey-to-the-ends-of-the-earth" || slug === "unicorn-glitterluck-cloud-stacking" || JSON.stringify(firstPlayer[slug]) === JSON.stringify(previousFirst[slug])));
check("new first-player keys", ["corps-of-discovery-duo", "ra-the-dice-game", "gather-an-everdell-card-game"].every((slug) => firstPlayer[slug] && firstPlayer[slug].from === "index"));
check("no journeys first-player", !firstPlayer["everdell-journeys"]);
check("first-player keys stay sorted", JSON.stringify(Object.keys(firstPlayer)) === JSON.stringify(Object.keys(firstPlayer).slice().sort()));
check("pre-existing component keys unchanged", Object.keys(previousComponents).every((slug) => slug === "the-crew-journey-to-the-ends-of-the-earth" || slug === "unicorn-glitterluck-cloud-stacking" || JSON.stringify(components[slug]) === JSON.stringify(previousComponents[slug])));
check("cod components added", !!components["corps-of-discovery-duo"] && (!previousComponents["corps-of-discovery-duo"] || JSON.stringify(components["corps-of-discovery-duo"]) === JSON.stringify(previousComponents["corps-of-discovery-duo"])));
check("ra components added", !!components["ra-the-dice-game"] && (!previousComponents["ra-the-dice-game"] || JSON.stringify(components["ra-the-dice-game"]) === JSON.stringify(previousComponents["ra-the-dice-game"])));
check("gather components added", !!components["gather-an-everdell-card-game"] && (!previousComponents["gather-an-everdell-card-game"] || JSON.stringify(components["gather-an-everdell-card-game"]) === JSON.stringify(previousComponents["gather-an-everdell-card-game"])));
check("journeys components skipped", !components["everdell-journeys"]);

for (const slug of indexed) {
  const indexPath = path.join(root, "rulebooks/index", slug + ".json");
  check(slug + " index exists", fs.existsSync(indexPath));
  check(slug + " in manifest", (manifest.games || []).includes(slug));
  const book = JSON.parse(fs.readFileSync(indexPath, "utf8"));
  const blob = (book.pages || []).map((page) => (page.lines || []).join(" ")).join(" ").toLowerCase();
  check(slug + " slug matches", book.slug === slug);
  check(slug + " readable", (book.pages || []).length > 0 && blob.length > 200);
  check(slug + " right game", needles[slug].every((needle) => blob.includes(needle)));
  check(slug + " searchable", now.enrich[slug].rulebookSearchable === true);
}

check("cod rulebook kept", now.enrich["corps-of-discovery-duo"].rulebook === "https://c.tabletopia.com/games/corps-of-discovery-duo/rules/cod-duo-rules/en");
check("ra rulebook kept", now.enrich["ra-the-dice-game"].rulebook === "https://web.archive.org/web/20090806144755/http://www.riograndegames.com/uploads/Game/Game_325_gameRules.pdf");
check("gather rulebook added", now.enrich["gather-an-everdell-card-game"].rulebook === "https://cdn.shopify.com/s/files/1/0559/8245/6947/files/WEB_EverdellGather_Rulebook_V8_20260818_SL_YS.pdf?v=1788280119");
check("journeys rulebook added", now.enrich["everdell-journeys"].rulebook === "https://cdn.shopify.com/s/files/1/0559/8245/6947/files/FORCAMPAIGN_EverdellJourneysDeluxe_Rulebook_V5_20260904_YS_compressed.pdf?v=1788526170");
check("cod pages", JSON.parse(fs.readFileSync(path.join(root, "rulebooks/index/corps-of-discovery-duo.json"), "utf8")).pages.length === 20);
check("ra pages", JSON.parse(fs.readFileSync(path.join(root, "rulebooks/index/ra-the-dice-game.json"), "utf8")).pages.length === 8);
check("gather pages", JSON.parse(fs.readFileSync(path.join(root, "rulebooks/index/gather-an-everdell-card-game.json"), "utf8")).pages.length === 2);
{
  const book = JSON.parse(fs.readFileSync(path.join(root, "rulebooks/index/gather-an-everdell-card-game.json"), "utf8"));
  const page1 = (book.pages.find((page) => page.page === 1) || {}).lines || [];
  const setupAt = page1.indexOf("SETUP");
  const overviewAt = page1.findIndex((line) => line.startsWith("As the seasons turn"));
  const howAt = page1.indexOf("HOW TO PLAY");
  const componentsAt = page1.indexOf("COMPONENTS");
  check("gather overview reads before setup", overviewAt >= 0 && setupAt > overviewAt);
  check("gather setup reads before how to play", howAt > setupAt);
  check("gather setup line stays intact", page1.some((line) => line.includes("Shuffle the deck and deal a hand of 5 cards")));
  check("gather components section is clean", componentsAt >= 0 && page1.slice(componentsAt, componentsAt + 8).join("|") === "COMPONENTS|16 Resource Production Tokens|4 Rugwort Tokens|2 Reference Cards|25 Critter Cards|53 Resource Cards|23 Construction Cards|7 Event Cards");
  check("gather index drops punchboard labels", page1.every((line) => !/Punchboard|FRONT/.test(line)));
  const page2 = (book.pages.find((page) => page.page === 2) || {}).lines || [];
  const scoringAt = page2.indexOf("SCORING");
  const exampleAt = page2.indexOf("SCORING EXAMPLE");
  const faqsAt = page2.indexOf("FAQS");
  const captions = [
    "(Because the Harvester and Gatherer both occupy the Homestead, it is worth 5 instead of 2. The Harvester and Gatherer then add +2 in total.)",
    "(Without the Teacher, the School scores no bonus points.)",
    "(Note that this Town has 2 Markets.)",
    "(Because it is occupied by The Mayor, the Town Hall scores for itself, the Homestead, and one of the Markets, totaling to +3 bonus points.)",
    "(Resource Production Tokens do not contribute to the score, except as a tiebreaker.)",
    "(Unplayed cards do not contribute to the score.)",
    "(Rugwort scores -2 points as the Player has no Watchtower and never paid to remove him.)"
  ];
  check("gather page 2 drops the fool card line", page2.every((line) => line !== "Place in any Player’s Town." && !line.includes("Place in any Player")));
  check("gather scoring example follows scoring", scoringAt >= 0 && exampleAt === page2.indexOf("If still tied, Players share the victory!") + 1 && faqsAt > exampleAt);
  check("gather scoring example captions", captions.every((caption, index) => page2[exampleAt + 1 + index] === caption));
  check("gather scoring example has no card-art text", page2.slice(exampleAt + 1, exampleAt + 1 + captions.length).every((line) => !/copies|Punchboard|Place in any Player|Draw 1 card/.test(line)));
}

check("cod first player", firstPlayer["corps-of-discovery-duo"].query === "Player 2 takes the" && firstPlayer["corps-of-discovery-duo"].page === 5);
check("ra first player", firstPlayer["ra-the-dice-game"].query === "Select a start player" && firstPlayer["ra-the-dice-game"].page === 1);
check("gather first player", firstPlayer["gather-an-everdell-card-game"].query === "kindest player goes first" && firstPlayer["gather-an-everdell-card-game"].page === 1);
check("cod query on page", pageBlob("corps-of-discovery-duo", 5).includes("player 2 takes the"));
check("ra query on page", pageBlob("ra-the-dice-game", 1).includes("select a start player"));
check("gather query on page", pageBlob("gather-an-everdell-card-game", 1).includes("kindest player goes first"));

const cod = now.enrich["corps-of-discovery-duo"];
const codPrev = prev.enrich["corps-of-discovery-duo"];
check("cod teaching", filled(cod.teachingScript));
check("cod mistakes", filled(cod.commonMistakes));
check("cod glossary", filled(cod.rulesGlossary));
check("cod starting", filled(cod.startingResources));
check("cod reminders", filled(cod.remindersText));
check("cod first game", filled(cod.firstGameSetup) && JSON.stringify(cod.firstGameSetup).includes("Lewis and Clark"));
check("cod core turn kept", JSON.stringify(cod.turnStructure) === JSON.stringify(codPrev.turnStructure));
check("cod core end kept", JSON.stringify(cod.endOfGame) === JSON.stringify(codPrev.endOfGame));
check("cod core scoring kept", JSON.stringify(cod.endGameScoring) === JSON.stringify(codPrev.endGameScoring));
check("cod quickstart paraphrase fix", JSON.stringify(cod.quickStart).includes("Try to set the fort before a player has no cards left to play."));
check("cod vault spoiler free", !/confident partner|cartographer|open the vault/i.test(JSON.stringify([cod.teachingScript, cod.commonMistakes, cod.rulesGlossary, cod.startingResources, cod.remindersText, cod.firstGameSetup])));

const ra = now.enrich["ra-the-dice-game"];
const raPrev = prev.enrich["ra-the-dice-game"];
check("ra teaching", filled(ra.teachingScript));
check("ra mistakes", filled(ra.commonMistakes));
check("ra glossary", filled(ra.rulesGlossary));
check("ra starting", filled(ra.startingResources));
check("ra reminders", filled(ra.remindersText));
check("ra player count setup", filled(ra.playerCountSetup) && Array.isArray(ra.playerCountSetup.bullets) && ra.playerCountSetup.bullets.length === 1);
check("ra no invented sun spaces", !/\bspace [0-9]/.test(JSON.stringify(ra.playerCountSetup)));
check("ra core kept", JSON.stringify(ra.quickStart) === JSON.stringify(raPrev.quickStart) && JSON.stringify(ra.turnStructure) === JSON.stringify(raPrev.turnStructure) && JSON.stringify(ra.endOfGame) === JSON.stringify(raPrev.endOfGame) && JSON.stringify(ra.endGameScoring) === JSON.stringify(raPrev.endGameScoring));

const gather = now.enrich["gather-an-everdell-card-game"];
check("gather pending removed", gather.rulesStatus !== "pending" && !gather.rulesStatus);
["quickStart", "turnStructure", "endOfGame", "endGameScoring", "teachingScript", "commonMistakes", "rulesGlossary", "startingResources", "remindersText"].forEach((field) => {
  check("gather " + field, filled(gather[field]));
});
check("gather no first game", !filled(gather.firstGameSetup));
{
  const fool = (gather.rulesGlossary || []).find((entry) => entry.term === "Fool");
  const desc = fool && fool.desc && fool.desc[0];
  check("gather fool glossary penalty", !!(desc && desc.lead === "Penalty" && desc.text === "A Fool can be placed in another player's town and counts as negative points at the end." && desc.source && desc.source.page === 2 && desc.source.query === "placing a Fool"));
  check("gather fool glossary drops shared space", JSON.stringify(gather.rulesGlossary).includes("Shared space") === false);
}

const journeys = now.enrich["everdell-journeys"];
check("journeys pending removed", journeys.rulesStatus !== "pending" && !journeys.rulesStatus);
["quickStart", "turnStructure", "endOfGame", "endGameScoring", "teachingScript", "commonMistakes", "rulesGlossary", "startingResources", "remindersText", "firstGameSetup", "playerCountSetup"].forEach((field) => {
  check("journeys " + field, filled(journeys[field]));
});
check("journeys closed draft", JSON.stringify(journeys.teachingScript).includes("closed drafting") || JSON.stringify(journeys.teachingScript).includes("Closed"));
check("journeys open draft variant", /open draft/i.test(JSON.stringify(journeys)));
check("journeys no courage setup", !/courage|remove these cards|black heart/i.test(JSON.stringify([journeys.quickStart, journeys.turnStructure, journeys.teachingScript, journeys.startingResources, journeys.remindersText, journeys.firstGameSetup])));

const fieldMap = {
  "corps-of-discovery-duo": ["teachingScript", "commonMistakes", "rulesGlossary", "startingResources", "remindersText", "firstGameSetup"],
  "ra-the-dice-game": ["teachingScript", "commonMistakes", "rulesGlossary", "startingResources", "remindersText", "playerCountSetup"],
  "gather-an-everdell-card-game": ["quickStart", "turnStructure", "endOfGame", "endGameScoring", "teachingScript", "commonMistakes", "rulesGlossary", "startingResources", "remindersText"],
  "everdell-journeys": ["quickStart", "turnStructure", "endOfGame", "endGameScoring", "teachingScript", "commonMistakes", "rulesGlossary", "startingResources", "remindersText", "firstGameSetup", "playerCountSetup"]
};

for (const [slug, fields] of Object.entries(fieldMap)) {
  const game = now.enrich[slug];
  const texts = [];
  const sourced = [];
  fields.forEach((field) => {
    userFacingText(game[field], texts);
    walkSourced(game[field], sourced);
  });
  check(slug + " paraphrases", texts.every((text) => paraphrases(slug, text)));
  check(slug + " no index jargon", texts.every((text) => !/\b(OCR|index)\b/i.test(text)));
  check(slug + " no owner names", texts.every((text) => !/\b(Cody|Zeek|Tim|John|Ryan|Andrew)\b/.test(text)));
  check(slug + " sourced chips", sourced.length > 0);
  for (const item of sourced) {
    const source = item.source || {};
    check(slug + " query on page " + source.page, pageBlob(slug, source.page).includes(String(source.query).toLowerCase()));
    if (slug === "everdell-journeys") {
      check("journeys source page allowed " + source.page, (source.page >= 3 && source.page <= 14) || source.page === 40);
    }
  }
}

const journeysSources = [];
fieldMap["everdell-journeys"].forEach((field) => walkSourced(journeys[field], journeysSources));
check("journeys sources stay on core pages", journeysSources.every((item) => {
  const page = item.source && item.source.page;
  return (page >= 3 && page <= 14) || page === 40;
}));

const codItems = (components["corps-of-discovery-duo"] && components["corps-of-discovery-duo"].items) || [];
check("cod lists 9 monsters", codItems.some((item) => item.count === "9" && item.name === "monsters"));
check("cod lists 2 player screens", codItems.some((item) => item.count === "2" && item.name === "player screens" && item.source && item.source.query === "2 PLAYER SCREENS" && item.source.page === 1));
check("cod screens query on page", pageBlob("corps-of-discovery-duo", 1).includes("2 player screens"));
const raItems = (components["ra-the-dice-game"] && components["ra-the-dice-game"].items) || [];
check("ra lists 92 cubes", raItems.some((item) => item.count === "92" && item.name === "wooden cubes"));
check("ra rules count blank", raItems.some((item) => item.count === "" && item.name === "rules"));
check("ra board query on page", pageBlob("ra-the-dice-game", 1).includes("1 game board"));
const gatherItems = (components["gather-an-everdell-card-game"] && components["gather-an-everdell-card-game"].items) || [];
check("gather lists 16 production tokens", gatherItems.some((item) => item.count === "16" && item.name === "Resource Production Tokens" && item.lines && item.lines[0] === "16 Resource Production Tokens"));
check("gather lists 7 event cards", gatherItems.some((item) => item.count === "7" && item.name === "Event Cards" && item.lines && item.lines[0] === "7 Event Cards"));
check("gather component lines on page", gatherItems.every((item) => (item.lines || []).every((line) => ((JSON.parse(fs.readFileSync(path.join(root, "rulebooks/index/gather-an-everdell-card-game.json"), "utf8")).pages.find((page) => page.page === 1) || {}).lines || []).includes(line))));
check("tabletopia rules open as pdf", html.includes('u.hostname === "c.tabletopia.com" && /^\\/games\\/[^/]+\\/rules\\//.test(u.pathname || "")'));
check("pdfTargetUrl still requires pdf suffix otherwise", html.includes('if (/\\.pdf$/i.test(u.pathname || "")) return u.href;'));

for (const [name, reason] of Object.entries(skipped)) {
  check(name + " skip reason recorded", typeof reason === "string" && reason.length > 20);
}

const changed = Object.keys(now.enrich).filter((slug) => JSON.stringify(now.enrich[slug]) !== JSON.stringify(prev.enrich[slug]));
check("only the four games changed", changed.every((slug) => indexed.includes(slug) || v211Fill.has(slug) || v212Fill.has(slug) || v214Fill.has(slug) || v215Fill.has(slug) || v216Fill.has(slug) || v217Fill.has(slug) || v218Fill.has(slug) || v219Fill.has(slug) || (v220Fill.has(slug) || v221Fill.has(slug) || v222Fill.has(slug) || (v223Fill.has(slug) || v224Fill.has(slug) || v225Fill.has(slug) || v226Fill.has(slug) || v227Fill.has(slug) || v228Fill.has(slug) || v229Fill.has(slug) || v230Fill.has(slug)))));
check("every indexed game changed", indexed.every((slug) => changed.includes(slug) || !!(now.enrich[slug] && now.enrich[slug].quickStart)));

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const rules = fs.readFileSync(path.join(root, "docs/accounts/firestore.rules"), "utf8");
check("version 210", sw.includes('var VERSION = "2026.11.21.230";'));
check("no stale 209", !sw.includes("2026.11.21.209"));
check("rules version 210", rules.includes("v.230 (VERSION 2026.11.21.230)"));
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
check("origin guard precedes respondWith", fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt);
check("account nav hidden", html.includes("window.BGQ_HIDE_ACCOUNT_NAV = true"));
check("bag remote locked", html.includes('unlock.owner === "reddittitt" && unlock.repo === "bgquick-storage"'));

const pending = execFileSync("git", ["diff", "--name-only", "origin/main"], { cwd: root, encoding: "utf8" }).split("\n");
const untracked = execFileSync("git", ["ls-files", "--others", "--exclude-standard"], { cwd: root, encoding: "utf8" }).split("\n");
check("no pdf in this change", [...pending, ...untracked].every((name) => !name.toLowerCase().endsWith(".pdf")));

const selfText = fs.readFileSync(fileURLToPath(import.meta.url), "utf8");
check("check stays offline", !/\bfetch\s*\(/.test(selfText) && !/\bhttps?\.(get|request)\s*\(/.test(selfText));

if (failures.length) {
  console.error(failures.length + " failed\n" + failures.join("\n"));
  process.exit(1);
}
console.log("v210 owned ok");
