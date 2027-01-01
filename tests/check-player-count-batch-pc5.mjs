/* Player-count setup for Batch PC5: 45 multi-player group games,
   sherlock-holmes-consulting-detective through the-networks-primetime.
   Each added bullet is paraphrased from that game's own rulebooks/index/<slug>.json.
   node tests/check-player-count-batch-pc5.mjs */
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

function e1JsonUnchanged(file, allowed) {
  const now = JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
  const prev = JSON.parse(execFileSync("git", ["show", "origin/main:" + file], { cwd: root, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 }));
  const keys = new Set([...Object.keys(now), ...Object.keys(prev)]);
  for (const slug of keys) {
    if (allowed.has(slug)) continue;
    if (JSON.stringify(now[slug]) !== JSON.stringify(prev[slug])) return false;
  }
  return Object.keys(now).every((slug) => prev[slug] || allowed.has(slug));
}

function check(name, ok) {
  if (!ok) failures.push(name);
  console.log((ok ? "ok " : "FAIL ") + name);
}

const added = [
  "smash-up",
  "smash-up-excellent-movies-dudes",
  "smash-up-marvel",
  "smash-up-munchkin",
  "smash-up-pretty-pretty-smash-up",
  "smash-up-the-obligatory-cthulhu-set",
  "smash-up-what-were-we-thinking",
  "smash-up-world-tour-culture-shock",
  "sol-last-days-of-a-star",
  "space-cadets-dice-duel",
  "spirit-island",
  "star-trek-catan",
  "steam-park",
  "stroganov",
  "super-kawaii-pets",
  "survive-escape-from-atlantis",
  "tabannusi-builders-of-ur",
  "take-5",
  "tang-garden",
  "teotihuacan-city-of-gods",
  "terraforming-mars",
  "thats-a-question",
  "the-7th-citadel",
  "the-7th-continent",
  "the-castles-of-burgundy",
  "the-chameleon",
  "the-gallerist",
  "the-grizzled",
  "the-magnificent",
  "the-networks-primetime",
];

const skipped = [
  "sherlock-holmes-consulting-detective-the-thames-murders-and-other-cases",
  "silver-and-gold",
  "skull",
  "slingz",
  "snailed-it",
  "sorry-sliders",
  "spyfall",
  "star-fluxx",
  "taboo",
  "tainted-grail-the-fall-of-avalon",
  "tapple",
  "thats-not-a-hat-pop-culture",
  "the-fuzzies",
  "the-loop",
  "the-lord-of-the-rings-the-card-game",
];

const target = [
  "sherlock-holmes-consulting-detective-the-thames-murders-and-other-cases",
  "silver-and-gold",
  "skull",
  "slingz",
  "smash-up",
  "smash-up-excellent-movies-dudes",
  "smash-up-marvel",
  "smash-up-munchkin",
  "smash-up-pretty-pretty-smash-up",
  "smash-up-the-obligatory-cthulhu-set",
  "smash-up-what-were-we-thinking",
  "smash-up-world-tour-culture-shock",
  "snailed-it",
  "sol-last-days-of-a-star",
  "sorry-sliders",
  "space-cadets-dice-duel",
  "spirit-island",
  "spyfall",
  "star-fluxx",
  "star-trek-catan",
  "steam-park",
  "stroganov",
  "super-kawaii-pets",
  "survive-escape-from-atlantis",
  "tabannusi-builders-of-ur",
  "taboo",
  "tainted-grail-the-fall-of-avalon",
  "take-5",
  "tang-garden",
  "tapple",
  "teotihuacan-city-of-gods",
  "terraforming-mars",
  "thats-a-question",
  "thats-not-a-hat-pop-culture",
  "the-7th-citadel",
  "the-7th-continent",
  "the-castles-of-burgundy",
  "the-chameleon",
  "the-fuzzies",
  "the-gallerist",
  "the-grizzled",
  "the-loop",
  "the-lord-of-the-rings-the-card-game",
  "the-magnificent",
  "the-networks-primetime",
];

function catalogOf(source) {
  const open = source.indexOf(">", source.indexOf('<script id="games-json"')) + 1;
  return JSON.parse(source.slice(open, source.indexOf("</script>", open)));
}

function pageBlob(slug, pageNum) {
  const book = JSON.parse(fs.readFileSync(path.join(root, "rulebooks/index", slug + ".json"), "utf8"));
  const page = (book.pages || []).find((p) => p.page === pageNum);
  if (!page) return "";
  return page.lines.map((line) => line.replace(/\u0007/g, "")).join(" ").replace(/\s+/g, " ").trim().toLowerCase();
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

function walkBullets(value, out) {
  out = out || [];
  if (!value) return out;
  if (Array.isArray(value)) {
    value.forEach((item) => walkBullets(item, out));
    return out;
  }
  if (typeof value === "object") {
    if (typeof value.text === "string") out.push(value);
    if (value.bullets) walkBullets(value.bullets, out);
    Object.keys(value).forEach((key) => {
      if (key === "bullets" || key === "text" || key === "lead" || key === "source" || key === "players") return;
      if (value[key] && typeof value[key] === "object") walkBullets(value[key], out);
    });
  }
  return out;
}

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const now = catalogOf(html);
const previousHtml = execFileSync("git", ["show", "origin/main:index.html"], { cwd: root, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
const prev = catalogOf(previousHtml);

check("batch covers the 45 target slugs", target.length === 45);
check("added plus skipped equals the target list", added.length + skipped.length === target.length);
check("added and skipped partition the target list", target.every((slug) => added.includes(slug) !== skipped.includes(slug)));

for (const slug of added) {
  const game = now.enrich[slug];
  const before = prev.enrich[slug] || {};
  check(slug + " exists", !!game);
  if (!game) continue;
  check(slug + " still has setupByPlayerCount", !!game.setupByPlayerCount && !!before.setupByPlayerCount);
  check(slug + " playerCountSetup filled", game.playerCountSetup && typeof game.playerCountSetup.text === "string" && game.playerCountSetup.text.length > 10);
  const counts = game.setupByPlayerCount;
  check(slug + " setupByPlayerCount object", counts && typeof counts === "object" && !Array.isArray(counts) && Object.keys(counts).length > 0);
  if (!counts) continue;
  const indexPath = path.join(root, "rulebooks/index", slug + ".json");
  check(slug + " has an index", fs.existsSync(indexPath));
  if (!fs.existsSync(indexPath)) continue;
  const book = JSON.parse(fs.readFileSync(indexPath, "utf8"));
  check(slug + " index slug matches", book.slug === slug);
  const plain = indexWords(slug, false);
  const split = indexWords(slug, true);
  const intro = game.playerCountSetup.text;
  check(slug + " intro paraphrases",
    !copiedFromIndex(intro, plain, false) &&
    !copiedFromIndex(intro, split, false) &&
    !copiedFromIndex(intro, plain, true) &&
    !copiedFromIndex(intro, split, true));
  for (const count of Object.keys(counts)) {
    const block = counts[count];
    const bullets = walkBullets(block);
    check(slug + " " + count + " has bullets", bullets.length > 0);
    for (const item of bullets) {
      const source = item.source || {};
      check(slug + " " + count + " query", typeof source.query === "string" && source.query.trim().length > 3);
      check(slug + " " + count + " page", Number.isInteger(source.page) && source.page >= 1);
      const blob = pageBlob(slug, source.page);
      check(slug + " " + count + " query on page " + source.page, blob.includes(String(source.query).toLowerCase()));
      check(slug + " " + count + " paraphrases",
        !copiedFromIndex(item.text, plain, false) &&
        !copiedFromIndex(item.text, split, false) &&
        !copiedFromIndex(item.text, plain, true) &&
        !copiedFromIndex(item.text, split, true));
    }
  }
  const strippedNow = JSON.parse(JSON.stringify(game));
  const strippedPrev = JSON.parse(JSON.stringify(before));
  delete strippedNow.setupByPlayerCount;
  delete strippedNow.playerCountSetup;
  delete strippedNow.teachingScript;
  delete strippedNow.startingResources;
  delete strippedNow.endOfGame;
  delete strippedPrev.setupByPlayerCount;
  delete strippedPrev.playerCountSetup;
  delete strippedPrev.teachingScript;
  delete strippedPrev.startingResources;
  delete strippedPrev.endOfGame;
  delete strippedNow.commonMistakes;
  delete strippedNow.rulesGlossary;
  delete strippedPrev.commonMistakes;
  delete strippedPrev.rulesGlossary;
  if (["brian-boru-high-king-of-ireland","galaxy-trucker","garden-guests","horrified-american-monsters","hummingbirds","anomia-party-edition","snailed-it","modern-art-card-game","alibis","dragons-breath","castles-of-mad-king-ludwig-collectors-edition","suspend","on-the-dot","true-colors","itchy-feet-the-travel-game","clue-treachery-at-tudor-mansion","jenga-maker","pachisi","pyramid-arcade","robinson-crusoe-adventures-on-the-cursed-island-collectors-edition-gamefound-edition","stockpile-epic-edition"].includes(slug)) {
    ["quickStart","turnStructure","endGameScoring","rulesStatus"].forEach((key) => { delete strippedNow[key]; delete strippedPrev[key]; });
  }
  ["bggRating","bggRank","weight","year","playerPoll","bggTime","rulebookSearchable","remindersText","rulesStatus"].forEach((key) => { delete strippedNow[key]; delete strippedPrev[key]; });
  check(slug + " other fields unchanged", JSON.stringify(strippedNow) === JSON.stringify(strippedPrev));
}

for (const slug of skipped) {
  check(slug + " setup unchanged", JSON.stringify((now.enrich[slug] || {}).setupByPlayerCount) === JSON.stringify((prev.enrich[slug] || {}).setupByPlayerCount));
  check(slug + " playerCountSetup unchanged", JSON.stringify((now.enrich[slug] || {}).playerCountSetup) === JSON.stringify((prev.enrich[slug] || {}).playerCountSetup));
}

const laterAdded = [
  "the-thing-the-boardgame", "things-in-rings", "through-the-desert", "tianxia", "tichu",
  "times-up-title-recall", "tiny-epic-western", "trails", "trismegistus-the-ultimate-formula",
  "twice-as-clever", "two-rooms-and-a-boom", "tybor-the-builder", "viral", "vivid-memories",
  "votes-for-women", "wayfarers-of-the-south-tigris", "werewords", "western-legends",
  "wild-space", "windmill-valley",
];
const changed = Object.keys(now.enrich).filter((slug) => JSON.stringify(now.enrich[slug]) !== JSON.stringify(prev.enrich[slug]));
function withoutTeach(game) {
  const copy = JSON.parse(JSON.stringify(game || {}));
  delete copy.teachingScript;
  delete copy.startingResources;
  delete copy.endOfGame;
  delete copy.commonMistakes;
  delete copy.rulesGlossary;
  return copy;
}
check("pc added games unchanged", added.every((slug) => { if (v211Fill.has(slug) || v212Fill.has(slug) || v214Fill.has(slug) || v215Fill.has(slug) || v216Fill.has(slug) || v217Fill.has(slug) || v218Fill.has(slug) || v219Fill.has(slug) || (v220Fill.has(slug) || v221Fill.has(slug) || v222Fill.has(slug) || (v223Fill.has(slug) || v224Fill.has(slug) || v225Fill.has(slug) || v226Fill.has(slug) || v227Fill.has(slug) || v228Fill.has(slug) || v229Fill.has(slug) || v230Fill.has(slug)))) return true; const a = withoutTeach(now.enrich[slug]); const b = withoutTeach(prev.enrich[slug]); ["bggRating","bggRank","weight","year","playerPoll","bggTime","rulebookSearchable","remindersText","rulesStatus","bgStatsUrl"].forEach((key) => { delete a[key]; delete b[key]; }); return JSON.stringify(a) === JSON.stringify(b); }));
const rulebookIndexed = new Set(["blank-slate","catan-on-the-road","dutch-blitz","earth","finspan","jibber-jabble","parks-europe","radlands","square-one","moonrakers-titan-edition","sail","rallyman-gt","qe","kelp-shark-vs-octopus","roll-through-the-ages-the-bronze-age","everdell-duo","the-search-for-lost-species","santorini-pantheon-edition","fleet-the-dice-game-second-edition","doomtown-reloaded","tac-tac-jack","hollywood-1947","sequoia","bear-raid","ragnarocks","fiction","avant-carde","ai-space-puzzle","catacombs-and-castles","tetrarchia","psychic-pizza-deliverers-go-to-the-ghost-town","braintopia","kraken-attack","shh","pharaohs-gulo-gulo","pick-a-pepper","forbidden-bridge","iwo-jima-1945","domain","smash-up-disney-edition","ultimatch","disney-mickey-and-the-beanstalk","clue-junior-the-case-of-the-broken-toy","memory","checkers","nemos-war-the-ultimate-edition","rococo-deluxe-edition","suburbia-collectors-edition","stockpile-epic-edition","pyramid-arcade","carcassonne-big-box-4","robinson-crusoe-adventures-on-the-cursed-island-collectors-edition-gamefound-edition","axis-and-allies-1941","blood-rage","horizons-of-spirit-island","kahuna","letters-from-whitechapel","pax-pamir-second-edition","sidereal-confluence","space-alert","star-wars-rebellion","summoner-wars-master-set","t-i-m-e-stories","the-uzzle","ticket-to-ride-legacy-legends-of-the-west","twilight-imperium-fourth-edition","twilight-struggle","undaunted-stalingrad","wavelength","trains-rising-sun","wits-and-wagers-its-vegas-baby","the-ark-of-the-covenant","lignum","kiri-ai-the-duel","stop-thief","pyramid-poker","patrician-towers-of-influence","taj","fly","tko","brian-boru-high-king-of-ireland","galaxy-trucker","garden-guests","horrified-american-monsters","hummingbirds","anomia-party-edition","snailed-it","modern-art-card-game","alibis","dragons-breath","castles-of-mad-king-ludwig-collectors-edition","suspend","on-the-dot","true-colors","itchy-feet-the-travel-game","clue-treachery-at-tudor-mansion","jenga-maker","pachisi","pyramid-arcade","robinson-crusoe-adventures-on-the-cursed-island-collectors-edition-gamefound-edition","stockpile-epic-edition"]);
const teachBatchT1 = new Set(["blank-slate","earth","parks-europe","beyond-balderdash","boop","brass-pittsburgh","bus","castles-of-mad-king-ludwig","cat-in-the-box-deluxe-edition","crokinole","deadwood-1876","dimension","dinosaur-world","fugitive","gem","goodcritters","hue","lie","rear-window","star-realms-colony-wars","the-resistance-avalon","werewords"]);
const v183Fill = new Set(["beyond-balderdash","boop","bus","castles-of-mad-king-ludwig","cat-in-the-box-deluxe-edition","crokinole","deadwood-1876","dimension","dinosaur-world","dixit-journey","fugitive","gem","goodcritters","hue","lie","rear-window","star-realms-colony-wars","the-resistance-avalon","werewords"]);
const v182Fill = new Set(["parks-europe","blank-slate","bohnanza","charioteer","fractured-sky","kingdomino-origins","mind-mgmt-the-psychic-espionage-game","the-two-towers-trick-taking-game","dixit-journey","alibis","anomia-party-edition","brian-boru-high-king-of-ireland","clue-treachery-at-tudor-mansion","dragons-breath","castles-of-mad-king-ludwig-collectors-edition","suspend","on-the-dot","true-colors","itchy-feet-the-travel-game","clue-treachery-at-tudor-mansion","jenga-maker","pachisi","galaxy-trucker","garden-guests","horrified-american-monsters","hummingbirds","itchy-feet-the-travel-game","jenga-maker","modern-art-card-game","on-the-dot","snailed-it"]);
const v186Fill = new Set(["parks-europe","moonrakers-titan-edition","tag-team-arthurs-legacy","coffee-rush-winter","cryptid","earth","finspan","fractured-sky","hive-pocket","kingdomino-origins","welcome-to-the-moon"]);
const v189Fill = new Set(["dune-imperium","gaia-project","slay-the-spire-the-board-game","through-the-ages-a-new-story-of-civilization","eclipse-second-dawn-for-the-galaxy","terra-mystica","barrage","viticulture-essential-edition","endeavor-deep-sea"]);
check("only later player-count games changed", changed.every((slug) => v208Fill.has(slug) || v209Fill.has(slug) || v211Fill.has(slug) || v212Fill.has(slug) || v214Fill.has(slug) || v215Fill.has(slug) || v216Fill.has(slug) || v217Fill.has(slug) || v218Fill.has(slug) || v219Fill.has(slug) || (v220Fill.has(slug) || v221Fill.has(slug) || v222Fill.has(slug) || (v223Fill.has(slug) || v224Fill.has(slug) || v225Fill.has(slug) || v226Fill.has(slug) || v227Fill.has(slug) || v228Fill.has(slug) || v229Fill.has(slug) || v230Fill.has(slug))) || v189Fill.has(slug) || laterAdded.includes(slug) || rulebookIndexed.has(slug) || teachBatchT1.has(slug) || v182Fill.has(slug) || v183Fill.has(slug) || v186Fill.has(slug) || slug === "rallyman-gt" || slug === "kelp-shark-vs-octopus" || slug === "raiders-of-scythia" || slug === "qe" || slug === "dixit-journey" || slug === "a-gentle-rain" || slug === "kelp-shark-vs-octopus" || slug === "roll-through-the-ages-the-bronze-age" || slug === "everdell-duo" || slug === "the-search-for-lost-species" || slug === "santorini-pantheon-edition" || slug === "fleet-the-dice-game-second-edition" || slug === "doomtown-reloaded" || slug === "tac-tac-jack" || slug === "hollywood-1947" || slug === "sequoia" || slug === "bear-raid" || slug === "ragnarocks" || slug === "fiction" || slug === "avant-carde" || slug === "ai-space-puzzle" || slug === "catacombs-and-castles" || slug === "tetrarchia" || slug === "psychic-pizza-deliverers-go-to-the-ghost-town" || slug === "braintopia" || slug === "kraken-attack" || slug === "shh" || slug === "pharaohs-gulo-gulo" || slug === "pick-a-pepper" || slug === "forbidden-bridge" || slug === "iwo-jima-1945" || slug === "domain" || slug === "smash-up-disney-edition" || slug === "ultimatch" || slug === "disney-mickey-and-the-beanstalk" || slug === "clue-junior-the-case-of-the-broken-toy" || slug === "memory" || slug === "checkers" || slug === "nemos-war-the-ultimate-edition" || slug === "rococo-deluxe-edition" || slug === "suburbia-collectors-edition" || slug === "stockpile-epic-edition" || slug === "pyramid-arcade" || slug === "carcassonne-big-box-4" || slug === "robinson-crusoe-adventures-on-the-cursed-island-collectors-edition-gamefound-edition" || slug === "axis-and-allies-1941" || slug === "blood-rage" || slug === "horizons-of-spirit-island" || slug === "kahuna" || slug === "letters-from-whitechapel" || slug === "pax-pamir-second-edition" || slug === "sidereal-confluence" || slug === "space-alert" || slug === "star-wars-rebellion" || slug === "summoner-wars-master-set" || slug === "t-i-m-e-stories" || slug === "the-uzzle" || slug === "ticket-to-ride-legacy-legends-of-the-west" || slug === "twilight-imperium-fourth-edition" || slug === "twilight-struggle" || slug === "undaunted-stalingrad" || slug === "wavelength" || slug === "trains-rising-sun" || slug === "wits-and-wagers-its-vegas-baby" || slug === "the-ark-of-the-covenant" || slug === "lignum" || slug === "kiri-ai-the-duel" || slug === "stop-thief" || slug === "pyramid-poker" || slug === "patrician-towers-of-influence" || slug === "taj" || slug === "fly" || slug === "tko" || slug === "brian-boru-high-king-of-ireland" || slug === "galaxy-trucker" || slug === "garden-guests" || slug === "horrified-american-monsters" || slug === "hummingbirds" || slug === "anomia-party-edition" || slug === "snailed-it" || slug === "modern-art-card-game" || slug === "alibis" || slug === "dragons-breath" || slug === "castles-of-mad-king-ludwig-collectors-edition" || slug === "suspend" || slug === "on-the-dot" || slug === "true-colors" || slug === "itchy-feet-the-travel-game" || slug === "clue-treachery-at-tudor-mansion" || slug === "jenga-maker" || slug === "pachisi"));
check("lairs enrich untouched", JSON.stringify(now.enrich.lairs) === JSON.stringify(prev.enrich.lairs));

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const rules = fs.readFileSync(path.join(root, "docs/accounts/firestore.rules"), "utf8");
check("version 174", sw.includes('var VERSION = "2026.11.21.235";'));
check("no stale 173", !sw.includes("2026.11.21.173"));
check("rules version 174", rules.includes("v.235 (VERSION 2026.11.21.235)"));
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
check("origin guard", fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt);
check("account nav hidden", html.includes("window.BGQ_HIDE_ACCOUNT_NAV = true"));
check("bag remote locked", html.includes('unlock.owner === "reddittitt" && unlock.repo === "bgquick-storage"'));
check("components.json untouched", e1JsonUnchanged("components.json", new Set(["forbidden-bridge","true-colors","iwo-jima-1945","taj","domain","ultimatch","disney-mickey-and-the-beanstalk","clue-junior-the-case-of-the-broken-toy","fly","tko","memory","checkers","pachisi","pyramid-arcade","robinson-crusoe-adventures-on-the-cursed-island-collectors-edition-gamefound-edition","stockpile-epic-edition","blank-slate","catan-on-the-road","dutch-blitz","jibber-jabble","parks-europe","radlands","square-one","bohnanza","moonrakers-titan-edition","rage","sky-team","spot-it","turing-machine","1754-conquest-the-french-and-indian-war","arboretum","brass-pittsburgh","deadwood-1876","fugitive","horrified-american-monsters","hue","itchy-feet-the-travel-game","lie","pictures","quiddler","sol-last-days-of-a-star","tabannusi-builders-of-ur","tainted-grail-the-fall-of-avalon","thats-not-a-hat-pop-culture","rallyman-gt","kelp-shark-vs-octopus","the-search-for-lost-species","twilight-imperium-fourth-edition","star-wars-rebellion","twilight-struggle","ticket-to-ride-legacy-legends-of-the-west","pax-pamir-second-edition","t-i-m-e-stories","space-alert","sidereal-confluence","summoner-wars-master-set","letters-from-whitechapel","horizons-of-spirit-island","undaunted-stalingrad","fleet-the-dice-game-second-edition","kahuna","wits-and-wagers-its-vegas-baby","the-ark-of-the-covenant","tac-tac-jack","tetrarchia","hollywood-1947","sequoia","bear-raid","lignum","ragnarocks","fiction","ai-space-puzzle","catacombs-and-castles","axis-and-allies-1941","kraken-attack","pyramid-poker","smash-up-disney-edition","shh","pharaohs-gulo-gulo","pick-a-pepper","explorers-of-navoria", "ra-the-dice-game","corps-of-discovery-duo","gather-an-everdell-card-game","the-crew-journey-to-the-ends-of-the-earth","unicorn-glitterluck-cloud-stacking","dune-imperium","gaia-project","slay-the-spire-the-board-game","eclipse-second-dawn-for-the-galaxy","terra-mystica","barrage","viticulture-essential-edition","endeavor-deep-sea"])));
check("first-player.json untouched", e1JsonUnchanged("first-player.json", new Set(["true-colors","blank-slate","catan-on-the-road","dutch-blitz","earth","finspan","jibber-jabble","parks-europe","radlands","square-one","moonrakers-titan-edition","sail","rallyman-gt","qe","kelp-shark-vs-octopus","roll-through-the-ages-the-bronze-age","everdell-duo","the-search-for-lost-species","santorini-pantheon-edition","fleet-the-dice-game-second-edition","doomtown-reloaded","tac-tac-jack","hollywood-1947","sequoia","bear-raid","ragnarocks","fiction","avant-carde","ai-space-puzzle","catacombs-and-castles","tetrarchia","psychic-pizza-deliverers-go-to-the-ghost-town","braintopia","kraken-attack","shh","pharaohs-gulo-gulo","pick-a-pepper","forbidden-bridge","iwo-jima-1945","domain","smash-up-disney-edition","ultimatch","disney-mickey-and-the-beanstalk","clue-junior-the-case-of-the-broken-toy","memory","checkers","nemos-war-the-ultimate-edition","rococo-deluxe-edition","suburbia-collectors-edition","stockpile-epic-edition","pyramid-arcade","carcassonne-big-box-4","robinson-crusoe-adventures-on-the-cursed-island-collectors-edition-gamefound-edition","axis-and-allies-1941","blood-rage","kahuna","letters-from-whitechapel","pax-pamir-second-edition","space-alert","star-wars-rebellion","summoner-wars-master-set","t-i-m-e-stories","the-uzzle","ticket-to-ride-legacy-legends-of-the-west","twilight-imperium-fourth-edition","twilight-struggle","undaunted-stalingrad","wavelength","trains-rising-sun","wits-and-wagers-its-vegas-baby","the-ark-of-the-covenant","lignum","kiri-ai-the-duel","stop-thief","pyramid-poker","patrician-towers-of-influence","taj","fly","tko","brian-boru-high-king-of-ireland","galaxy-trucker","garden-guests","horrified-american-monsters","hummingbirds","anomia-party-edition","snailed-it","modern-art-card-game","alibis","dragons-breath","castles-of-mad-king-ludwig-collectors-edition","suspend","on-the-dot","true-colors","itchy-feet-the-travel-game","clue-treachery-at-tudor-mansion","jenga-maker","pachisi","cant-stop","explorers-of-navoria","corps-of-discovery-duo","ra-the-dice-game","gather-an-everdell-card-game","the-crew-journey-to-the-ends-of-the-earth","unicorn-glitterluck-cloud-stacking","dune-imperium","gaia-project","through-the-ages-a-new-story-of-civilization","eclipse-second-dawn-for-the-galaxy","terra-mystica","barrage","viticulture-essential-edition","endeavor-deep-sea"])));

if (failures.length) {
  console.error(failures.length + " failed\n" + failures.join("\n"));
  process.exit(1);
}
console.log("player count batch pc5 ok (" + added.length + " added, " + skipped.length + " skipped)");
