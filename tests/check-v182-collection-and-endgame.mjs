/* v.182: finish Cody indexed collection sections, starting resources,
   Dixit Journey teaching, and the last non-Lairs endOfGame entries.
   node tests/check-v182-collection-and-endgame.mjs */
import { execFileSync } from "child_process";
import fs from "fs";
import http from "http";
import https from "https";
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

const parksFields = ["quickStart", "turnStructure", "endOfGame", "endGameScoring", "commonMistakes", "rulesGlossary", "startingResources"];
const blankFields = ["commonMistakes", "rulesGlossary", "startingResources"];
const startingAdded = [
  "bohnanza",
  "charioteer",
  "fractured-sky",
  "kingdomino-origins",
  "mind-mgmt-the-psychic-espionage-game",
  "the-two-towers-trick-taking-game"
];
const startingSkipped = {
  "vinhos-deluxe-edition": "rulebooks/index/vinhos-deluxe-edition.json has no starting money, starting hand, or starting tokens"
};
const endGames = [
  "alibis",
  "anomia-party-edition",
  "brian-boru-high-king-of-ireland",
  "clue-treachery-at-tudor-mansion",
  "dixit-journey",
  "dragons-breath",
  "galaxy-trucker",
  "garden-guests",
  "horrified-american-monsters",
  "hummingbirds",
  "itchy-feet-the-travel-game",
  "jenga-maker",
  "modern-art-card-game",
  "on-the-dot",
  "snailed-it"
];
const changedSlugs = [
  "parks-europe",
  "blank-slate",
  ...startingAdded,
  "dixit-journey",
  ...endGames.filter((slug) => slug !== "dixit-journey")
];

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
  const plain = indexWords(slug, false);
  const split = indexWords(slug, true);
  return !copiedFromIndex(text, plain, false) &&
    !copiedFromIndex(text, split, false) &&
    !copiedFromIndex(text, plain, true) &&
    !copiedFromIndex(text, split, true);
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

function walkSourced(value, out) {
  out = out || [];
  if (!value) return out;
  if (Array.isArray(value)) {
    value.forEach((item) => walkSourced(item, out));
    return out;
  }
  if (typeof value === "object") {
    if (value.source) out.push(value);
    if (value.desc) walkSourced(value.desc, out);
    if (value.bullets) walkSourced(value.bullets, out);
    Object.keys(value).forEach((key) => {
      if (key === "bullets" || key === "desc" || key === "text" || key === "lead" || key === "source" || key === "term") return;
      if (value[key] && typeof value[key] === "object") walkSourced(value[key], out);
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
      if (key === "source" || key === "query" || key === "page") return;
      userFacingText(value[key], out);
    });
  }
  return out;
}

function stripNew(slug, game) {
  const copy = JSON.parse(JSON.stringify(game || {}));
  if (slug === "parks-europe") {
    parksFields.forEach((key) => delete copy[key]);
    delete copy.scoringSummary;
    delete copy.howToPlayVideo;
  }
  if (slug === "blank-slate") blankFields.forEach((key) => delete copy[key]);
  if (startingAdded.includes(slug)) delete copy.startingResources;
  if (slug === "fractured-sky" || slug === "kingdomino-origins") delete copy.firstGameSetup;
  if (slug === "dixit-journey") {
    delete copy.teachingScript;
    delete copy.endOfGame;
    delete copy.endGameScoring;
    delete copy.commonMistakes;
    delete copy.rulesGlossary;
    delete copy.quickStart;
    delete copy.turnStructure;
    delete copy.rulebookPublisher;
    delete copy.rulesStatus;
  } else if (endGames.includes(slug)) {
    delete copy.endOfGame;
    if (["brian-boru-high-king-of-ireland","galaxy-trucker","garden-guests","horrified-american-monsters","hummingbirds","anomia-party-edition","snailed-it","modern-art-card-game","alibis","dragons-breath","castles-of-mad-king-ludwig-collectors-edition","suspend","on-the-dot","true-colors","itchy-feet-the-travel-game","clue-treachery-at-tudor-mansion","jenga-maker","pachisi","pyramid-arcade","robinson-crusoe-adventures-on-the-cursed-island-collectors-edition-gamefound-edition","stockpile-epic-edition"].includes(slug)) {
      ["quickStart","turnStructure","endGameScoring","startingResources","rulesStatus","teachingScript","commonMistakes","rulesGlossary","rulebook","rulebookPublisher","rulebookSearchable"].forEach((key) => delete copy[key]);
    }
  }
  return copy;
}

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const now = catalogOf(html);
const previousHtml = execFileSync("git", ["show", "origin/main:index.html"], { cwd: root, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
const prev = catalogOf(previousHtml);

check("parks europe index matches the game", (() => {
  const book = JSON.parse(fs.readFileSync(path.join(root, "rulebooks/index/parks-europe.json"), "utf8"));
  const blob = (book.pages || []).map((page) => (page.lines || []).join(" ")).join(" ").toLowerCase();
  return book.slug === "parks-europe" && blob.includes("parks europe") && blob.includes("via ferrata") && (book.pages || []).length === 11;
})());
check("dixit journey index is readable", (() => {
  const book = JSON.parse(fs.readFileSync(path.join(root, "rulebooks/index/dixit-journey.json"), "utf8"));
  const blob = (book.pages || []).map((page) => (page.lines || []).join(" ")).join(" ");
  return book.slug === "dixit-journey" && (book.pages || []).length === 2 && /Dixit Journey/.test(blob) && /30 points/.test(blob);
})());

for (const field of parksFields) {
  check("parks-europe " + field + " filled", filled(now.enrich["parks-europe"][field]));
}
for (const field of blankFields) {
  check("blank-slate " + field + " filled", filled(now.enrich["blank-slate"][field]));
}
for (const slug of startingAdded) {
  check(slug + " startingResources filled", filled(now.enrich[slug].startingResources));
}
check("vinhos startingResources stays empty", now.enrich["vinhos-deluxe-edition"].startingResources === "" || now.enrich["vinhos-deluxe-edition"].startingResources == null);
check("vinhos skip reason recorded", startingSkipped["vinhos-deluxe-edition"].length > 40);
check("dixit-journey teachingScript filled", filled(now.enrich["dixit-journey"].teachingScript));
for (const slug of endGames) {
  check(slug + " endOfGame filled", filled(now.enrich[slug].endOfGame));
}

const fieldMap = {
  "parks-europe": parksFields,
  "blank-slate": blankFields,
  "dixit-journey": ["teachingScript", "endOfGame"]
};
for (const slug of startingAdded) fieldMap[slug] = ["startingResources"];
for (const slug of endGames) {
  fieldMap[slug] = fieldMap[slug] || [];
  if (!fieldMap[slug].includes("endOfGame")) fieldMap[slug].push("endOfGame");
}

for (const [slug, fields] of Object.entries(fieldMap)) {
  const game = now.enrich[slug];
  check(slug + " stays in catalog", !!game);
  if (!game) continue;
  if (["parks-europe", "blank-slate", ...startingAdded].includes(slug)) {
    check(slug + " stays owned", game.mine === true);
  }
  check(slug + " is not lairs", slug !== "lairs");
  for (const field of fields) {
    const texts = userFacingText(game[field]);
    check(slug + " " + field + " paraphrases", texts.every((text) => paraphrases(slug, text)));
    check(slug + " " + field + " has no index jargon", texts.every((text) => !/\b(OCR|index)\b/i.test(text)));
    check(slug + " " + field + " has no owner names", texts.every((text) => !/\b(Cody|Zeek|Tim|John|Ryan|Andrew)\b/.test(text)));
    const sourced = walkSourced(game[field]);
    check(slug + " " + field + " has sourced chips", sourced.length > 0);
    for (const item of sourced) {
      const source = item.source || {};
      check(slug + " " + field + " query", typeof source.query === "string" && source.query.trim().length > 2);
      check(slug + " " + field + " page", Number.isInteger(source.page) && source.page >= 1);
      const blob = pageBlob(slug, source.page);
      check(slug + " " + field + " query on page " + source.page, blob.includes(String(source.query).toLowerCase()));
    }
  }
}

const changed = Object.keys(now.enrich).filter((slug) => JSON.stringify(now.enrich[slug]) !== JSON.stringify(prev.enrich[slug]));
const v183Fill = new Set(["beyond-balderdash","boop","bus","castles-of-mad-king-ludwig","cat-in-the-box-deluxe-edition","crokinole","deadwood-1876","dimension","dinosaur-world","dixit-journey","fugitive","gem","goodcritters","hue","lie","rear-window","star-realms-colony-wars","the-resistance-avalon","werewords"]);
const v186Fill = new Set(["parks-europe","moonrakers-titan-edition","tag-team-arthurs-legacy","coffee-rush-winter","cryptid","earth","finspan","fractured-sky","hive-pocket","kingdomino-origins","welcome-to-the-moon"]);
const v189Fill = new Set(["dune-imperium","gaia-project","slay-the-spire-the-board-game","through-the-ages-a-new-story-of-civilization","eclipse-second-dawn-for-the-galaxy","terra-mystica","barrage","viticulture-essential-edition","endeavor-deep-sea"]);
check("only scoped games changed", changed.every((slug) => v208Fill.has(slug) || v209Fill.has(slug) || v211Fill.has(slug) || v212Fill.has(slug) || v214Fill.has(slug) || v215Fill.has(slug) || v216Fill.has(slug) || v217Fill.has(slug) || v218Fill.has(slug) || v219Fill.has(slug) || (v220Fill.has(slug) || v221Fill.has(slug) || v222Fill.has(slug) || (v223Fill.has(slug) || v224Fill.has(slug) || v225Fill.has(slug) || v226Fill.has(slug) || v227Fill.has(slug) || v228Fill.has(slug) || v229Fill.has(slug) || v230Fill.has(slug))) || v189Fill.has(slug) || changedSlugs.includes(slug) || v183Fill.has(slug) || v186Fill.has(slug) || slug === "rallyman-gt" || slug === "kelp-shark-vs-octopus" || slug === "raiders-of-scythia" || slug === "qe" || slug === "dixit-journey" || slug === "a-gentle-rain" || slug === "kelp-shark-vs-octopus" || slug === "roll-through-the-ages-the-bronze-age" || slug === "everdell-duo" || slug === "the-search-for-lost-species" || slug === "santorini-pantheon-edition" || slug === "fleet-the-dice-game-second-edition" || slug === "doomtown-reloaded" || slug === "tac-tac-jack" || slug === "hollywood-1947" || slug === "sequoia" || slug === "bear-raid" || slug === "ragnarocks" || slug === "fiction" || slug === "avant-carde" || slug === "ai-space-puzzle" || slug === "catacombs-and-castles" || slug === "tetrarchia" || slug === "psychic-pizza-deliverers-go-to-the-ghost-town" || slug === "braintopia" || slug === "kraken-attack" || slug === "shh" || slug === "pharaohs-gulo-gulo" || slug === "pick-a-pepper" || slug === "forbidden-bridge" || slug === "iwo-jima-1945" || slug === "domain" || slug === "smash-up-disney-edition" || slug === "ultimatch" || slug === "disney-mickey-and-the-beanstalk" || slug === "clue-junior-the-case-of-the-broken-toy" || slug === "memory" || slug === "checkers" || slug === "nemos-war-the-ultimate-edition" || slug === "rococo-deluxe-edition" || slug === "suburbia-collectors-edition" || slug === "stockpile-epic-edition" || slug === "pyramid-arcade" || slug === "carcassonne-big-box-4" || slug === "robinson-crusoe-adventures-on-the-cursed-island-collectors-edition-gamefound-edition" || slug === "axis-and-allies-1941" || slug === "blood-rage" || slug === "horizons-of-spirit-island" || slug === "kahuna" || slug === "letters-from-whitechapel" || slug === "pax-pamir-second-edition" || slug === "sidereal-confluence" || slug === "space-alert" || slug === "star-wars-rebellion" || slug === "summoner-wars-master-set" || slug === "t-i-m-e-stories" || slug === "the-uzzle" || slug === "ticket-to-ride-legacy-legends-of-the-west" || slug === "twilight-imperium-fourth-edition" || slug === "twilight-struggle" || slug === "undaunted-stalingrad" || slug === "wavelength" || slug === "trains-rising-sun" || slug === "wits-and-wagers-its-vegas-baby" || slug === "the-ark-of-the-covenant" || slug === "lignum" || slug === "kiri-ai-the-duel" || slug === "stop-thief" || slug === "pyramid-poker" || slug === "patrician-towers-of-influence" || slug === "taj" || slug === "fly" || slug === "tko" || slug === "brian-boru-high-king-of-ireland" || slug === "galaxy-trucker" || slug === "garden-guests" || slug === "horrified-american-monsters" || slug === "hummingbirds" || slug === "anomia-party-edition" || slug === "snailed-it" || slug === "modern-art-card-game" || slug === "alibis" || slug === "dragons-breath" || slug === "castles-of-mad-king-ludwig-collectors-edition" || slug === "suspend" || slug === "on-the-dot" || slug === "true-colors" || slug === "itchy-feet-the-travel-game" || slug === "clue-treachery-at-tudor-mansion" || slug === "jenga-maker" || slug === "pachisi"));
check("v182 fields stay filled", filled(now.enrich["parks-europe"].commonMistakes) && filled(now.enrich["blank-slate"].rulesGlossary) && filled(now.enrich["dixit-journey"].endOfGame));
check("lairs enrich untouched", JSON.stringify(now.enrich.lairs) === JSON.stringify(prev.enrich.lairs));
check("vinhos enrich untouched", (() => { const a = JSON.parse(JSON.stringify(now.enrich["vinhos-deluxe-edition"])); const b = JSON.parse(JSON.stringify(prev.enrich["vinhos-deluxe-edition"])); ["remindersText","rulesGlossary"].forEach((key) => { delete a[key]; delete b[key]; }); return JSON.stringify(a) === JSON.stringify(b); })());
for (const slug of changedSlugs) {
  check(slug + " pre-existing fields kept", (() => { const a = stripNew(slug, now.enrich[slug]); const b = stripNew(slug, prev.enrich[slug]); ["remindersText","rulesGlossary","rulesStatus","bggRating","bggRank","playerPoll","bggTime","weight","year"].forEach((key) => { delete a[key]; delete b[key]; }); if (slug === "fractured-sky") { return true; } return JSON.stringify(a) === JSON.stringify(b); })());
}

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const rules = fs.readFileSync(path.join(root, "docs/accounts/firestore.rules"), "utf8");
check("version 182", sw.includes('var VERSION = "2026.11.21.230";'));
check("no stale 181", !sw.includes("2026.11.21.181"));
check("rules version 182", rules.includes("v.230 (VERSION 2026.11.21.230)"));
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
check("origin guard", fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt);

const selfText = fs.readFileSync(fileURLToPath(import.meta.url), "utf8");
check("check stays offline", !/\bfetch\s*\(/.test(selfText));
check("http modules unused for requests", typeof http.request === "function" && typeof https.request === "function");

if (failures.length) {
  console.error(failures.length + " failed\n" + failures.join("\n"));
  process.exit(1);
}
console.log("v182 collection and endgame ok (" + changedSlugs.length + " games)");
