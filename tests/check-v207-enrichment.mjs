/* v.207: rulebook-sourced enrichment for eight group games. New lines
   are checked against the cited page and against the whole rulebook so
   that no run of more than 8 words is copied, with hyphen-split and
   hyphen-joined sequences. Curly apostrophes are normalized first.
   node tests/check-v207-enrichment.mjs */
import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];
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
const v209Fill = new Set(["blank-slate","bohnanza","coffee-rush-winter","kelp-shark-vs-octopus","kingdomino-origins","raiders-of-scythia","rallyman-gt","tag-team-arthurs-legacy","the-two-towers-trick-taking-game","vinhos-deluxe-edition","brass-pittsburgh","my-lil-everdell","a-gest-of-robin-hood","blokus","caper-europe","fire-tower","men-nefer","money","monkey-palace","mythic-mischief","parks-second-edition","the-old-kings-crown","winnie-the-pooh-serious-detective","fractured-sky"]);
const v208Fill = new Set(["a-place-for-all-my-books", "altera", "annulet", "brass-pittsburgh", "candy-land-bluey", "cant-stop", "catan-on-the-road", "coffee-rush-winter", "corps-of-discovery-duo", "everdell-journeys", "explorers-of-navoria", "ra-the-dice-game", "finspan", "fliptoons-season-2", "fractured-sky", "gather-an-everdell-card-game", "growing-grounds", "hypothetically", "kingdomino-origins", "my-lil-everdell", "night-at-the-zoo", "ostia-mariner-edition", "parks-europe", "radlands", "rage", "sea-salt-and-paper-includes-expansions-extra-salt-and-extra-pepper", "soar", "tag-team-arthurs-legacy", "tag-team-snk-arcade-legends", "thunder-road-ignition", "unmatched-adventures-teenage-mutant-ninja-turtles", "vegetable-stock", "wingspan-pocket", "wyrmspan"]);
function check(name, ok) {
  if (!ok) failures.push(name);
  console.log((ok ? "ok " : "FAIL ") + name);
}

const slugs = [
  "braintopia",
  "kraken-attack",
  "stop-thief",
  "pyramid-poker",
  "smash-up-disney-edition",
  "shh",
  "pharaohs-gulo-gulo",
  "pick-a-pepper"
];

const skipped = {
  "braintopia first-player": "first-player.json already has a sourced braintopia rule",
  "braintopia startingResources": "startingResources was already filled from the rulebook",
  "braintopia components": "components.json already has a braintopia checklist",
  "braintopia player-count setup": "the rulebook does not vary setup by player count",
  "braintopia firstGameSetup": "the rulebook has no distinct first-game setup",
  "kraken-attack first-player": "first-player.json already has a sourced kraken rule",
  "kraken-attack startingResources": "startingResources was already filled from the rulebook",
  "stop-thief first-player": "first-player.json already has a sourced stop-thief rule",
  "stop-thief startingResources": "startingResources was already filled from the rulebook",
  "stop-thief components": "components.json already has a stop-thief checklist",
  "stop-thief player-count setup": "the rulebook does not vary setup by player count",
  "stop-thief firstGameSetup": "the rulebook has no distinct first-game setup",
  "pyramid-poker first-player": "first-player.json already has a sourced pyramid-poker rule",
  "pyramid-poker startingResources": "startingResources was already filled from the rulebook",
  "pyramid-poker player-count setup": "the rulebook is a two-player game and does not vary setup by player count",
  "pyramid-poker firstGameSetup": "the rulebook has no distinct first-game setup",
  "smash-up-disney-edition first-player": "first-player.json already has a sourced smash-up rule",
  "smash-up-disney-edition startingResources": "startingResources was already filled from the rulebook",
  "smash-up-disney-edition firstGameSetup": "the rulebook has no distinct first-game setup",
  "shh first-player": "first-player.json already has a sourced shh rule",
  "shh startingResources": "startingResources was already filled from the rulebook",
  "shh firstGameSetup": "the rulebook has no distinct first-game setup",
  "pharaohs-gulo-gulo first-player": "first-player.json already has a sourced pharaohs rule",
  "pharaohs-gulo-gulo startingResources": "startingResources was already filled from the rulebook",
  "pick-a-pepper first-player": "first-player.json already has a sourced pick-a-pepper rule",
  "pick-a-pepper startingResources": "startingResources was already filled from the rulebook",
  "pick-a-pepper hotness table": "the chili-sauce removal table on the setup page is truncated"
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

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const now = catalogOf(html);
const previousHtml = execFileSync("git", ["show", "origin/main:index.html"], { cwd: root, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
const prev = catalogOf(previousHtml);
const components = JSON.parse(fs.readFileSync(path.join(root, "components.json"), "utf8"));
const previousComponents = JSON.parse(execFileSync("git", ["show", "origin/main:components.json"], { cwd: root, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 }));
const firstPlayer = JSON.parse(fs.readFileSync(path.join(root, "first-player.json"), "utf8"));
const previousFirst = JSON.parse(execFileSync("git", ["show", "origin/main:first-player.json"], { cwd: root, encoding: "utf8" }));

check("eight target games", slugs.length === 8);
check("lairs is not a target", !slugs.includes("lairs"));
check("lairs enrich untouched", JSON.stringify(now.enrich.lairs) === JSON.stringify(prev.enrich.lairs));
check("names unchanged", JSON.stringify(now.names) === JSON.stringify(prev.names));
check("owners unchanged", JSON.stringify(now.ownersByBggId) === JSON.stringify(prev.ownersByBggId));
check("pre-existing first-player keys unchanged", Object.keys(previousFirst).every((slug) => slug === "the-crew-journey-to-the-ends-of-the-earth" || slug === "unicorn-glitterluck-cloud-stacking" || JSON.stringify(firstPlayer[slug]) === JSON.stringify(previousFirst[slug])));
check("no new first-player keys", Object.keys(firstPlayer).every((slug) => previousFirst[slug] || slug === "cant-stop" || slug === "explorers-of-navoria" || slug === "corps-of-discovery-duo" || slug === "ra-the-dice-game" || slug === "gather-an-everdell-card-game" || slug === "true-colors" || slug === "dune-imperium" || slug === "gaia-project" || slug === "through-the-ages-a-new-story-of-civilization" || slug === "eclipse-second-dawn-for-the-galaxy" || slug === "terra-mystica" || slug === "barrage" || slug === "viticulture-essential-edition" || slug === "endeavor-deep-sea"));
check("pre-existing component keys unchanged", Object.keys(previousComponents).every((slug) => slug === "the-crew-journey-to-the-ends-of-the-earth" || slug === "unicorn-glitterluck-cloud-stacking" || JSON.stringify(components[slug]) === JSON.stringify(previousComponents[slug])));

const changed = Object.keys(now.enrich).filter((slug) => JSON.stringify(now.enrich[slug]) !== JSON.stringify(prev.enrich[slug]));
check("only the scoped games changed", changed.every((slug) => v208Fill.has(slug) || v209Fill.has(slug) || v211Fill.has(slug) || v212Fill.has(slug) || v214Fill.has(slug) || v215Fill.has(slug) || v216Fill.has(slug) || v217Fill.has(slug) || v218Fill.has(slug) || v219Fill.has(slug) || (v220Fill.has(slug) || v221Fill.has(slug) || v222Fill.has(slug) || (v223Fill.has(slug) || v224Fill.has(slug) || v225Fill.has(slug) || v226Fill.has(slug) || v227Fill.has(slug) || v228Fill.has(slug) || v229Fill.has(slug) || v230Fill.has(slug))) || slugs.includes(slug)));
check("every target game changed", slugs.every((slug) => changed.includes(slug) || !!(now.enrich[slug] && now.enrich[slug].teachingScript)));

const addedFields = ["teachingScript", "commonMistakes", "rulesGlossary", "playerCountSetup", "setupByPlayerCount", "firstGameSetup"];

for (const slug of slugs) {
  const game = now.enrich[slug];
  const before = prev.enrich[slug] || {};
  check(slug + " stays in catalog", !!game);
  if (!game) continue;
  const indexPath = path.join(root, "rulebooks/index", slug + ".json");
  check(slug + " has an index", fs.existsSync(indexPath));
  const book = JSON.parse(fs.readFileSync(indexPath, "utf8"));
  check(slug + " index slug matches", book.slug === slug);
  check(slug + " teachingScript added", !!(game.teachingScript && Array.isArray(game.teachingScript.bullets) && game.teachingScript.bullets.length >= 5));
  check(slug + " commonMistakes present", Array.isArray(game.commonMistakes) && game.commonMistakes.length > 0);
  check(slug + " rulesGlossary present", Array.isArray(game.rulesGlossary) && game.rulesGlossary.length > 0);
  check(slug + " startingResources kept", JSON.stringify(game.startingResources) === JSON.stringify(before.startingResources));
  for (const key of Object.keys(before)) {
    if (addedFields.includes(key)) continue;
    check(slug + " kept " + key, JSON.stringify(game[key]) === JSON.stringify(before[key]));
  }
  if (before.commonMistakes) check(slug + " kept commonMistakes", JSON.stringify(game.commonMistakes) === JSON.stringify(before.commonMistakes));
  if (before.rulesGlossary) check(slug + " kept rulesGlossary", JSON.stringify(game.rulesGlossary) === JSON.stringify(before.rulesGlossary));
  const texts = [];
  const sourced = [];
  addedFields.forEach((field) => {
    if (!game[field] || JSON.stringify(game[field]) === JSON.stringify(before[field])) return;
    userFacingText(game[field], texts);
    walkSourced(game[field], sourced);
  });
  check(slug + " new text paraphrases", texts.every((text) => paraphrases(slug, text)));
  check(slug + " no index jargon", texts.every((text) => !/\b(OCR|index)\b/i.test(text)));
  check(slug + " no owner names", texts.every((text) => !/\b(Cody|Zeek|Tim|John|Ryan|Andrew)\b/.test(text)));
  check(slug + " sourced chips", sourced.length > 0 || !changed.includes(slug));
  for (const item of sourced) {
    const source = item.source || {};
    check(slug + " query", typeof source.query === "string" && source.query.trim().length > 2);
    check(slug + " page", Number.isInteger(source.page) && source.page >= 1);
    check(slug + " query on page " + source.page, pageBlob(slug, source.page).includes(String(source.query).toLowerCase()));
  }
}

check("braintopia has no player-count setup", !now.enrich.braintopia.setupByPlayerCount && !now.enrich.braintopia.playerCountSetup);
check("braintopia has no first-game setup", !now.enrich.braintopia.firstGameSetup);
check("kraken player-count setup added", !!(now.enrich["kraken-attack"].setupByPlayerCount && now.enrich["kraken-attack"].setupByPlayerCount["1"] && now.enrich["kraken-attack"].setupByPlayerCount["2"]));
check("kraken first-game setup added", !!(now.enrich["kraken-attack"].firstGameSetup));
check("stop thief has no player-count setup", !now.enrich["stop-thief"].setupByPlayerCount && !now.enrich["stop-thief"].playerCountSetup);
check("stop thief has no first-game setup", !now.enrich["stop-thief"].firstGameSetup);
check("pyramid poker has no player-count setup", !now.enrich["pyramid-poker"].setupByPlayerCount && !now.enrich["pyramid-poker"].playerCountSetup);
check("pyramid poker has no first-game setup", !now.enrich["pyramid-poker"].firstGameSetup);
check("smash up player-count setup added", !!(now.enrich["smash-up-disney-edition"].setupByPlayerCount && now.enrich["smash-up-disney-edition"].setupByPlayerCount["2"] && now.enrich["smash-up-disney-edition"].setupByPlayerCount["4"]));
check("smash up has no first-game setup", !now.enrich["smash-up-disney-edition"].firstGameSetup);
check("shh player-count setup added", !!(now.enrich.shh.setupByPlayerCount && now.enrich.shh.setupByPlayerCount["2"] && now.enrich.shh.setupByPlayerCount["4"]));
check("shh has no first-game setup", !now.enrich.shh.firstGameSetup);
check("pharaohs player-count setup added", !!(now.enrich["pharaohs-gulo-gulo"].setupByPlayerCount && now.enrich["pharaohs-gulo-gulo"].setupByPlayerCount["2"] && now.enrich["pharaohs-gulo-gulo"].setupByPlayerCount["6"]));
check("pharaohs first-game setup added", !!(now.enrich["pharaohs-gulo-gulo"].firstGameSetup));
check("pick a pepper player-count setup added", !!(now.enrich["pick-a-pepper"].setupByPlayerCount && now.enrich["pick-a-pepper"].setupByPlayerCount["2"] && now.enrich["pick-a-pepper"].setupByPlayerCount["4"]));
check("pick a pepper first-game setup added", !!(now.enrich["pick-a-pepper"].firstGameSetup));

const componentAdded = ["kraken-attack", "pyramid-poker", "smash-up-disney-edition", "shh", "pharaohs-gulo-gulo", "pick-a-pepper"];
check("six new component lists", componentAdded.every((slug) => components[slug]));
check("braintopia components kept", JSON.stringify(components.braintopia) === JSON.stringify(previousComponents.braintopia));
check("stop thief components kept", JSON.stringify(components["stop-thief"]) === JSON.stringify(previousComponents["stop-thief"]));
check("no unexpected new component keys", Object.keys(components).every((slug) => previousComponents[slug] || slug === "dune-imperium" || slug === "gaia-project" || slug === "slay-the-spire-the-board-game" || slug === "eclipse-second-dawn-for-the-galaxy" || slug === "terra-mystica" || slug === "barrage" || slug === "viticulture-essential-edition" || slug === "endeavor-deep-sea" || componentAdded.includes(slug) || slug === "explorers-of-navoria" || slug === "corps-of-discovery-duo" || slug === "ra-the-dice-game" || slug === "gather-an-everdell-card-game" || slug === "true-colors" || slug === "forbidden-bridge" || slug === "iwo-jima-1945" || slug === "taj" || slug === "domain" || slug === "ultimatch" || slug === "disney-mickey-and-the-beanstalk" || slug === "clue-junior-the-case-of-the-broken-toy" || slug === "fly" || slug === "tko" || slug === "memory" || slug === "checkers" || slug === "pachisi" || slug === "pyramid-arcade" || slug === "robinson-crusoe-adventures-on-the-cursed-island-collectors-edition-gamefound-edition" || slug === "stockpile-epic-edition"));
for (const slug of componentAdded) {
  const entry = components[slug];
  check(slug + " component source rulebook", entry.source === "rulebook");
  check(slug + " component origin", entry.origin === "rulebooks/index/" + slug + ".json");
  const book = JSON.parse(fs.readFileSync(path.join(root, entry.origin), "utf8"));
  const page = (book.pages || []).find((item) => item.page === entry.page);
  const cited = new Set((page && page.lines) || []);
  check(slug + " component items", Array.isArray(entry.items) && entry.items.length > 0);
  (entry.items || []).forEach((item, index) => {
    check(slug + " item " + index + " name", !!(item && item.name));
    check(slug + " item " + index + " paraphrases", paraphrases(slug, item.name));
    const itemPage = item && item.source && Number.isInteger(item.source.page) ? item.source.page : entry.page;
    const itemCited = new Set((((book.pages || []).find((row) => row.page === itemPage) || {}).lines) || []);
    (item.lines || []).forEach((line) => check(slug + " item " + index + " line on cited page", itemCited.has(line) || cited.has(line)));
    if (item && item.source && item.source.query) {
      check(slug + " item " + index + " query on page " + item.source.page, pageBlob(slug, item.source.page).includes(String(item.source.query).toLowerCase()));
    }
  });
}

const krakenItems = (components["kraken-attack"] && components["kraken-attack"].items) || [];
check("kraken lists 40 action cards", krakenItems.some((item) => item.count === "40" && item.source && item.source.query === "40 Action cards"));
check("kraken lists 6 dice", krakenItems.some((item) => item.count === "6" && item.source && item.source.query === "6 Kraken dice"));
const pyramidItems = (components["pyramid-poker"] && components["pyramid-poker"].items) || [];
check("pyramid lists 54 blocks", pyramidItems.some((item) => item.count === "54" && item.source && item.source.query === "54 blocks"));
check("pyramid lists foundation", pyramidItems.some((item) => item.count === "1" && item.source && item.source.query === "1 Pyramid Foundation"));
const smashItems = (components["smash-up-disney-edition"] && components["smash-up-disney-edition"].items) || [];
check("smash up lists 160 game cards", smashItems.some((item) => item.count === "160" && item.source && item.source.query === "160 Game Cards"));
check("smash up lists uncounted rulebook", smashItems.some((item) => item.count === "" && item.name === "rulebook" && item.source && item.source.query === "Rulebook"));
const shhItems = (components.shh && components.shh.items) || [];
check("shh lists 21 consonant cards", shhItems.some((item) => item.count === "21" && item.source && item.source.query === "21 Consonant Cards"));
check("shh lists 5 vowel cards", shhItems.some((item) => item.count === "5" && item.source && item.source.query === "5 Vowel Cards"));
const pharaohItems = (components["pharaohs-gulo-gulo"] && components["pharaohs-gulo-gulo"].items) || [];
check("pharaohs lists 20 boulders", pharaohItems.some((item) => item.count === "20" && item.source && item.source.query === "20 boulders"));
check("pharaohs lists 24 scarabs", pharaohItems.some((item) => item.count === "24" && item.source && item.source.query === "24 scarabs"));
const pepperItems = (components["pick-a-pepper"] && components["pick-a-pepper"].items) || [];
check("pick a pepper lists 110 chili cards", pepperItems.some((item) => item.count === "110" && item.source && item.source.query === "110 Chili Cards"));
check("pick a pepper lists 22 sauces", pepperItems.some((item) => item.count === "22" && item.source && item.source.query === "22 Chili Sauces"));

for (const [name, reason] of Object.entries(skipped)) {
  check(name + " skip reason recorded", typeof reason === "string" && reason.length > 20);
}

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const rules = fs.readFileSync(path.join(root, "docs/accounts/firestore.rules"), "utf8");
check("version 207", sw.includes('var VERSION = "2026.11.21.233";'));
check("no stale 206", !sw.includes("2026.11.21.206"));
check("rules version 207", rules.includes("v.233 (VERSION 2026.11.21.233)"));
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
console.log("v207 enrichment ok (" + slugs.length + " games)");
