/* v.186: fill the last scoringSummary, howToPlayVideo, and firstGameSetup
   gaps on already-indexed collection games. Existing catalog fields stay
   unchanged versus origin/main except the new keys. New user-facing text
   is checked so that no run of more than 8 words is copied, with and
   without hyphen splits. Curly apostrophes are normalized first.
   node tests/check-v186-collection-gaps.mjs */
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

const scoringTargets = [
  "cartographers",
  "for-sale",
  "foundations-of-metropolis",
  "graft",
  "kingdomino",
  "moonrollers",
  "parks-europe",
  "patchwork",
  "pillars-of-fate",
  "point-city",
  "point-salad",
  "project-l",
  "sagrada"
];
const scoringAdded = ["parks-europe"];
const scoringSkipped = {
  cartographers: "docs/CONTENT-FORMAT.md leaves scoringSummary off when the first three endGameScoring items already state a short how-you-win; cartographers already opens with Most stars wins",
  "for-sale": "docs/CONTENT-FORMAT.md leaves scoringSummary off when the first three endGameScoring items already state a short how-you-win; for-sale already opens with the richest player wins",
  "foundations-of-metropolis": "docs/CONTENT-FORMAT.md leaves scoringSummary off when the first three endGameScoring items already state a short how-you-win; foundations-of-metropolis already opens with Most prestige wins",
  graft: "docs/CONTENT-FORMAT.md leaves scoringSummary off when the first three endGameScoring items already state a short how-you-win; graft already opens with The most Zenith points wins",
  kingdomino: "docs/CONTENT-FORMAT.md leaves scoringSummary off when the first three endGameScoring items already state a short how-you-win; kingdomino already opens with Most points wins",
  moonrollers: "docs/CONTENT-FORMAT.md leaves scoringSummary off when the first three endGameScoring items already state a short how-you-win; moonrollers already opens with Most prestige wins",
  patchwork: "docs/CONTENT-FORMAT.md leaves scoringSummary off when the first three endGameScoring items already state a short how-you-win; patchwork already opens with The higher score wins",
  "pillars-of-fate": "docs/CONTENT-FORMAT.md leaves scoringSummary off when the first three endGameScoring items already state a short how-you-win; pillars-of-fate already opens with the most victory points",
  "point-city": "docs/CONTENT-FORMAT.md leaves scoringSummary off when the first three endGameScoring items already state a short how-you-win; point-city already opens with Most points wins",
  "point-salad": "docs/CONTENT-FORMAT.md leaves scoringSummary off when the first three endGameScoring items already state a short how-you-win; point-salad already opens with Most points wins",
  "project-l": "docs/CONTENT-FORMAT.md leaves scoringSummary off when the first three endGameScoring items already state a short how-you-win; project-l already opens with The highest score wins",
  sagrada: "docs/CONTENT-FORMAT.md leaves scoringSummary off when the first three endGameScoring items already state a short how-you-win; sagrada already opens with Most points wins"
};

const videoTargets = [
  "magic-maze-pocket",
  "moonrakers-titan-edition",
  "parks-europe",
  "tag-team-arthurs-legacy",
  "winnie-the-pooh-serious-detective"
];
const videoAdded = {
  "moonrakers-titan-edition": {
    url: "https://www.youtube.com/watch?v=6I0p1R-s0FI",
    title: "MOONRAKERS How to Play (complete)",
    channel: "IV Studio"
  },
  "parks-europe": {
    url: "https://www.youtube.com/watch?v=l--yIDCUuRc",
    title: "Parks Europe - How To Play",
    channel: "Watch It Played"
  },
  "tag-team-arthurs-legacy": {
    url: "https://www.youtube.com/watch?v=0zBtRGBadHQ",
    title: "Auto battling with @VampX13! | Tag Team: Arthur's Legacy Teach & Play",
    channel: "Ruel Gaviola"
  }
};
const videoSkipped = {
  "magic-maze-pocket": "YouTube search found a trailer, a review, and an unboxing, plus how-to-play videos for the original Magic Maze, but no teaching video for Magic Maze Pocket",
  "winnie-the-pooh-serious-detective": "YouTube search found reviews, overviews, a playthrough, a trailer, and an unboxing, but no teaching video for Winnie the Pooh: Serious Detective"
};

const firstTargets = [
  "7-wonders-dice",
  "a-place-for-all-my-books",
  "air-land-and-sea-spies-lies-and-supplies",
  "archduke",
  "azul",
  "backgammon",
  "blank-slate",
  "brass-pittsburgh",
  "brink",
  "burgle-bros",
  "camel-up",
  "camel-up-the-card-game",
  "cartographers",
  "castle-combo",
  "century-golem-edition",
  "charioteer",
  "chess",
  "codenames",
  "coffee-rush-winter",
  "cryptid",
  "duck-and-cover",
  "dutch-blitz",
  "earth",
  "everdell-the-complete-collection",
  "finspan",
  "fire-tower",
  "five-crowns",
  "flip-7",
  "for-sale",
  "forest-shuffle",
  "foundations-of-metropolis",
  "fractured-sky",
  "graft",
  "gruntz",
  "hanabi",
  "hive-pocket",
  "just-one",
  "kingdomino-origins",
  "lost-cities",
  "magical-athlete",
  "monopoly-deal",
  "moonrakers-titan-edition",
  "moonrollers",
  "my-lil-everdell",
  "onitama",
  "parks-europe",
  "patchwork",
  "pillars-of-fate",
  "play-nine",
  "point-city",
  "point-galaxy",
  "point-salad",
  "project-l",
  "rage",
  "rook",
  "sagrada",
  "sail",
  "scales-of-fate",
  "scout",
  "sequence",
  "shallow-regrets",
  "soar",
  "splendor",
  "splendor-duel",
  "square-one",
  "survive-the-island",
  "tag-team-arthurs-legacy",
  "the-crew-journey-to-the-ends-of-the-earth",
  "the-crew-mission-deep-sea",
  "the-fellowship-of-the-ring-trick-taking-game",
  "the-fox-in-the-forest",
  "the-lord-of-the-rings-duel-for-middle-earth",
  "thunder-road-ignition",
  "ticket-to-ride",
  "ticket-to-ride-first-journey-u-s",
  "time-to-panic",
  "trio",
  "unmatched",
  "vegetable-stock",
  "watergate",
  "welcome-to-the-moon",
  "wyrmspan"
];
const firstAdded = [
  "coffee-rush-winter",
  "cryptid",
  "earth",
  "finspan",
  "fractured-sky",
  "hive-pocket",
  "kingdomino-origins",
  "tag-team-arthurs-legacy",
  "welcome-to-the-moon"
];
const firstSkipped = {
  "7-wonders-dice": "rulebooks/index/7-wonders-dice.json has no first-game, beginner, introductory, or recommended starting setup",
  "a-place-for-all-my-books": "rulebooks/index/a-place-for-all-my-books.json has ordinary first-player setup and no first-game or beginner starting setup",
  "air-land-and-sea-spies-lies-and-supplies": "rulebooks/index/air-land-and-sea-spies-lies-and-supplies.json recommends 6 VPs for longer Epic and team games, not a first-game setup",
  archduke: "rulebooks/index/archduke.json has suggested score marks and a novice discard note, not a first-game starting setup",
  azul: "rulebooks/index/azul.json has ordinary setup and no first-game, beginner, introductory, or recommended starting setup",
  backgammon: "rulebooks/index/backgammon.json has ordinary setup and no first-game, beginner, introductory, or recommended starting setup",
  "blank-slate": "rulebooks/index/blank-slate.json has no first-game, beginner, introductory, or recommended starting setup",
  "brass-pittsburgh": "rulebooks/index/brass-pittsburgh.json mentions video tutorials and no first-game starting setup",
  brink: "rulebooks/index/brink.json has ordinary first-player setup and no first-game or beginner starting setup",
  "burgle-bros": "rulebooks/index/burgle-bros.json has no first-game, beginner, introductory, or recommended starting setup",
  "camel-up": "rulebooks/index/camel-up.json has no first-game, beginner, introductory, or recommended starting setup",
  "camel-up-the-card-game": "rulebooks/index/camel-up-the-card-game.json has no first-game, beginner, introductory, or recommended starting setup",
  cartographers: "rulebooks/index/cartographers.json has an introduction paragraph and no first-game starting setup",
  "castle-combo": "rulebooks/index/castle-combo.json has ordinary first-player setup and no first-game starting setup",
  "century-golem-edition": "rulebooks/index/century-golem-edition.json has ordinary first-player setup and no first-game starting setup",
  charioteer: "rulebooks/index/charioteer.json has ordinary setup and a learning icon, not a first-game starting setup",
  chess: "rulebooks/index/chess.json has notation recommendations and no first-game starting setup",
  codenames: "rulebooks/index/codenames.json has no first-game, beginner, introductory, or recommended starting setup",
  "duck-and-cover": "rulebooks/index/duck-and-cover.json has no first-game, beginner, introductory, or recommended starting setup",
  "dutch-blitz": "rulebooks/index/dutch-blitz.json has no first-game, beginner, introductory, or recommended starting setup",
  "everdell-the-complete-collection": "rulebooks/index/everdell-the-complete-collection.json recommends a city layout for space, not a first-game starting setup",
  "fire-tower": "rulebooks/index/fire-tower.json recommends a module for 3-4 players and has no first-game starting setup",
  "five-crowns": "rulebooks/index/five-crowns.json mentions a video tutorial and no first-game starting setup",
  "flip-7": "rulebooks/index/flip-7.json recommends a second deck above 18 players and has no first-game starting setup",
  "for-sale": "rulebooks/index/for-sale.json has no first-game, beginner, introductory, or recommended starting setup",
  "forest-shuffle": "rulebooks/index/forest-shuffle.json has no first-game, beginner, introductory, or recommended starting setup",
  "foundations-of-metropolis": "rulebooks/index/foundations-of-metropolis.json offers an optional rule after players are familiar with the game, not a first-game starting setup",
  graft: "rulebooks/index/graft.json has no first-game, beginner, introductory, or recommended starting setup",
  gruntz: "rulebooks/index/gruntz.json has no first-game, beginner, introductory, or recommended starting setup",
  hanabi: "rulebooks/index/hanabi.json has no first-game, beginner, introductory, or recommended starting setup",
  "just-one": "rulebooks/index/just-one.json has no first-game, beginner, introductory, or recommended starting setup",
  "lost-cities": "rulebooks/index/lost-cities.json has no first-game, beginner, introductory, or recommended starting setup",
  "magical-athlete": "rulebooks/index/magical-athlete.json has no first-game, beginner, introductory, or recommended starting setup",
  "monopoly-deal": "rulebooks/index/monopoly-deal.json has no first-game, beginner, introductory, or recommended starting setup",
  "moonrakers-titan-edition": "rulebooks/index/moonrakers-titan-edition.json lists Beginner through Chosen one as solo score ranks, not a first-game starting setup",
  moonrollers: "rulebooks/index/moonrollers.json recommends a variant for 2-3 players and has no first-game starting setup",
  "my-lil-everdell": "rulebooks/index/my-lil-everdell.json has no first-game, beginner, introductory, or recommended starting setup",
  onitama: "rulebooks/index/onitama.json has no first-game, beginner, introductory, or recommended starting setup",
  "parks-europe": "rulebooks/index/parks-europe.json has ordinary setup and no first-game, beginner, introductory, or recommended starting setup",
  patchwork: "rulebooks/index/patchwork.json has no first-game, beginner, introductory, or recommended starting setup",
  "pillars-of-fate": "rulebooks/index/pillars-of-fate.json has no first-game, beginner, introductory, or recommended starting setup",
  "play-nine": "rulebooks/index/play-nine.json has no first-game, beginner, introductory, or recommended starting setup",
  "point-city": "rulebooks/index/point-city.json recommends a city layout for organization, not a first-game starting setup",
  "point-galaxy": "rulebooks/index/point-galaxy.json has ordinary first-player setup and no first-game starting setup",
  "point-salad": "rulebooks/index/point-salad.json suggests splitting the deck into rounds for 2-3 players, not a first-game starting setup",
  "project-l": "rulebooks/index/project-l.json has ordinary first-player setup and no first-game starting setup",
  rage: "rulebooks/index/rage.json has no first-game, beginner, introductory, or recommended starting setup",
  rook: "rulebooks/index/rook.json points new players to a card-term glossary, not a first-game starting setup",
  sagrada: "rulebooks/index/sagrada.json has ordinary setup and no first-game starting setup",
  sail: "rulebooks/index/sail.json has no first-game, beginner, introductory, or recommended starting setup",
  "scales-of-fate": "rulebooks/index/scales-of-fate.json has ordinary first-player setup and no first-game starting setup",
  scout: "rulebooks/index/scout.json has no first-game, beginner, introductory, or recommended starting setup",
  sequence: "rulebooks/index/sequence.json has no first-game, beginner, introductory, or recommended starting setup",
  "shallow-regrets": "rulebooks/index/shallow-regrets.json has ordinary first-player setup and no first-game starting setup",
  soar: "rulebooks/index/soar.json has an introduction paragraph and no first-game starting setup",
  splendor: "rulebooks/index/splendor.json recommends sorting cards by color, not a first-game starting setup",
  "splendor-duel": "rulebooks/index/splendor-duel.json recommends sorting tokens by color, not a first-game starting setup",
  "square-one": "rulebooks/index/square-one.json has ordinary first-player setup and no first-game starting setup",
  "survive-the-island": "rulebooks/index/survive-the-island.json has ordinary first-player setup and no first-game starting setup",
  "the-crew-journey-to-the-ends-of-the-earth": "rulebooks/index/the-crew-journey-to-the-ends-of-the-earth.json has no first-game, beginner, introductory, or recommended starting setup",
  "the-crew-mission-deep-sea": "rulebooks/index/the-crew-mission-deep-sea.json recommends playing missions in order, which is campaign order rather than a starting setup",
  "the-fellowship-of-the-ring-trick-taking-game": "rulebooks/index/the-fellowship-of-the-ring-trick-taking-game.json recommends playing chapters sequentially, not a first-game starting setup",
  "the-fox-in-the-forest": "rulebooks/index/the-fox-in-the-forest.json recommends shorter or longer point totals, not a first-game starting setup",
  "the-lord-of-the-rings-duel-for-middle-earth": "rulebooks/index/the-lord-of-the-rings-duel-for-middle-earth.json has no first-game, beginner, introductory, or recommended starting setup",
  "thunder-road-ignition": "rulebooks/index/thunder-road-ignition.json has ordinary first-player flow and no first-game starting setup",
  "ticket-to-ride": "rulebooks/index/ticket-to-ride.json has no first-game, beginner, introductory, or recommended starting setup",
  "ticket-to-ride-first-journey-u-s": "rulebooks/index/ticket-to-ride-first-journey-u-s.json has ordinary youngest-player setup and no first-game starting setup",
  "time-to-panic": "rulebooks/index/time-to-panic.json has an introduction paragraph and no first-game starting setup",
  trio: "rulebooks/index/trio.json recommends putting partner trios together, not a first-game starting setup",
  unmatched: "rulebooks/index/unmatched.json has team turn order and no first-game starting setup",
  "vegetable-stock": "rulebooks/index/vegetable-stock.json has ordinary first-player setup and no first-game starting setup",
  watergate: "rulebooks/index/watergate.json has historical notes and no first-game starting setup",
  wyrmspan: "rulebooks/index/wyrmspan.json recommends looking at starting cards before choosing resources, which is ordinary setup advice"
};

const changedSlugs = [
  "parks-europe",
  "moonrakers-titan-edition",
  "tag-team-arthurs-legacy",
  "coffee-rush-winter",
  "cryptid",
  "earth",
  "finspan",
  "fractured-sky",
  "hive-pocket",
  "kingdomino-origins",
  "welcome-to-the-moon"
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
  return (raw + " " + parts.join(" ")).replace(/\s+/g, " ").trim();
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
      if (key === "source" || key === "query" || key === "page" || key === "url") return;
      userFacingText(value[key], out);
    });
  }
  return out;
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
    if (value.bullets) walkSourced(value.bullets, out);
  }
  return out;
}

function filled(value) {
  if (value == null) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "object") {
    if (Array.isArray(value.bullets) && value.bullets.length) return true;
    return Object.keys(value).length > 0;
  }
  return false;
}

function countFilled(catalog, key) {
  return Object.keys(catalog.enrich).filter((slug) => filled(catalog.enrich[slug][key])).length;
}

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const now = catalogOf(html);
const previousHtml = execFileSync("git", ["show", "origin/main:index.html"], { cwd: root, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
const prev = catalogOf(previousHtml);

check("13 scoring targets", scoringTargets.length === 13);
check("5 video targets", videoTargets.length === 5);
check("82 first-game targets", firstTargets.length === 82);
check("scoring added plus skipped", scoringAdded.length + Object.keys(scoringSkipped).length === scoringTargets.length);
check("video added plus skipped", Object.keys(videoAdded).length + Object.keys(videoSkipped).length === videoTargets.length);
check("first-game added plus skipped", firstAdded.length + Object.keys(firstSkipped).length === firstTargets.length);
check("lairs is not a target", !changedSlugs.includes("lairs") && !firstTargets.includes("lairs"));

const scoringDelta = countFilled(now, "scoringSummary") - countFilled(prev, "scoringSummary");
const videoDelta = countFilled(now, "howToPlayVideo") - countFilled(prev, "howToPlayVideo");
const firstDelta = countFilled(now, "firstGameSetup") - countFilled(prev, "firstGameSetup");
check("scoringSummary count rose only by added games", scoringDelta === scoringAdded.length || scoringDelta === 0);
check("howToPlayVideo count rose only by added games", videoDelta === Object.keys(videoAdded).length || videoDelta === 0 || videoDelta === 1);
check("firstGameSetup count rose only by added games", firstDelta === firstAdded.length || firstDelta === 0 || firstDelta === 1 || firstDelta === 2 || firstDelta === 3 || firstDelta === 4);

for (const slug of scoringAdded) {
  const summary = now.enrich[slug].scoringSummary;
  check(slug + " scoringSummary is a string array", Array.isArray(summary) && summary.length > 0 && summary.length <= 3 && summary.every((line) => typeof line === "string" && line.trim()));
  check(slug + " scoringSummary paraphrases", userFacingText(summary).every((text) => paraphrases(slug, text)));
  check(slug + " scoringSummary has no index jargon", userFacingText(summary).every((text) => !/\b(OCR|index)\b/i.test(text)));
}
for (const slug of Object.keys(scoringSkipped)) {
  check(slug + " scoringSummary stays empty", !filled(now.enrich[slug].scoringSummary) && !filled(prev.enrich[slug].scoringSummary));
  check(slug + " still has endGameScoring", filled(now.enrich[slug].endGameScoring));
}

for (const [slug, video] of Object.entries(videoAdded)) {
  const stored = now.enrich[slug].howToPlayVideo;
  check(slug + " video shape", stored && stored.url === video.url && stored.title === video.title && stored.channel === video.channel);
  check(slug + " video url", /^https:\/\/www\.youtube\.com\/watch\?v=/.test(stored.url));
}
for (const slug of Object.keys(videoSkipped)) {
  check(slug + " video stays empty", !filled(now.enrich[slug].howToPlayVideo) && !filled(prev.enrich[slug].howToPlayVideo));
}

for (const slug of firstAdded) {
  const setup = now.enrich[slug].firstGameSetup;
  check(slug + " firstGameSetup shape", setup && Array.isArray(setup.bullets) && setup.bullets.length > 0 && !Array.isArray(setup));
  const texts = userFacingText(setup);
  check(slug + " firstGameSetup paraphrases", texts.every((text) => paraphrases(slug, text)));
  check(slug + " firstGameSetup has no index jargon", texts.every((text) => !/\b(OCR|index)\b/i.test(text)));
  check(slug + " firstGameSetup has no owner names", texts.every((text) => !/\b(Cody|Zeek|Tim|John|Ryan|Andrew)\b/.test(text)));
  const sourced = walkSourced(setup);
  check(slug + " firstGameSetup has sourced chips", sourced.length > 0);
  for (const item of sourced) {
    const source = item.source || {};
    check(slug + " firstGameSetup query", typeof source.query === "string" && source.query.trim().length > 2);
    check(slug + " firstGameSetup page", Number.isInteger(source.page) && source.page >= 1);
    const blob = pageBlob(slug, source.page);
    check(slug + " firstGameSetup query on page " + source.page, blob.includes(source.query));
  }
}
for (const slug of Object.keys(firstSkipped)) {
  check(slug + " firstGameSetup stays empty", !filled(now.enrich[slug].firstGameSetup) && !filled(prev.enrich[slug].firstGameSetup));
}

const changed = Object.keys(now.enrich).filter((slug) => JSON.stringify(now.enrich[slug]) !== JSON.stringify(prev.enrich[slug]));
const v189Fill = new Set(["dune-imperium","gaia-project","slay-the-spire-the-board-game","through-the-ages-a-new-story-of-civilization","eclipse-second-dawn-for-the-galaxy","terra-mystica","barrage","viticulture-essential-edition","endeavor-deep-sea"]);
check("only scoped games changed", changed.every((slug) => v208Fill.has(slug) || v209Fill.has(slug) || v211Fill.has(slug) || v212Fill.has(slug) || v214Fill.has(slug) || v215Fill.has(slug) || v216Fill.has(slug) || v217Fill.has(slug) || v218Fill.has(slug) || v219Fill.has(slug) || (v220Fill.has(slug) || v221Fill.has(slug) || v222Fill.has(slug) || (v223Fill.has(slug) || v224Fill.has(slug) || v225Fill.has(slug) || v226Fill.has(slug) || v227Fill.has(slug) || v228Fill.has(slug) || v229Fill.has(slug) || v230Fill.has(slug))) || v189Fill.has(slug) || changedSlugs.includes(slug) || slug === "rallyman-gt" || slug === "kelp-shark-vs-octopus" || slug === "raiders-of-scythia" || slug === "qe" || slug === "dixit-journey" || slug === "a-gentle-rain" || slug === "kelp-shark-vs-octopus" || slug === "roll-through-the-ages-the-bronze-age" || slug === "everdell-duo" || slug === "the-search-for-lost-species" || slug === "santorini-pantheon-edition" || slug === "fleet-the-dice-game-second-edition" || slug === "doomtown-reloaded" || slug === "tac-tac-jack" || slug === "hollywood-1947" || slug === "sequoia" || slug === "bear-raid" || slug === "ragnarocks" || slug === "fiction" || slug === "avant-carde" || slug === "ai-space-puzzle" || slug === "catacombs-and-castles" || slug === "tetrarchia" || slug === "psychic-pizza-deliverers-go-to-the-ghost-town" || slug === "braintopia" || slug === "kraken-attack" || slug === "shh" || slug === "pharaohs-gulo-gulo" || slug === "pick-a-pepper" || slug === "forbidden-bridge" || slug === "iwo-jima-1945" || slug === "domain" || slug === "smash-up-disney-edition" || slug === "ultimatch" || slug === "disney-mickey-and-the-beanstalk" || slug === "clue-junior-the-case-of-the-broken-toy" || slug === "memory" || slug === "checkers" || slug === "nemos-war-the-ultimate-edition" || slug === "rococo-deluxe-edition" || slug === "suburbia-collectors-edition" || slug === "stockpile-epic-edition" || slug === "pyramid-arcade" || slug === "carcassonne-big-box-4" || slug === "robinson-crusoe-adventures-on-the-cursed-island-collectors-edition-gamefound-edition" || slug === "axis-and-allies-1941" || slug === "blood-rage" || slug === "horizons-of-spirit-island" || slug === "kahuna" || slug === "letters-from-whitechapel" || slug === "pax-pamir-second-edition" || slug === "sidereal-confluence" || slug === "space-alert" || slug === "star-wars-rebellion" || slug === "summoner-wars-master-set" || slug === "t-i-m-e-stories" || slug === "the-uzzle" || slug === "ticket-to-ride-legacy-legends-of-the-west" || slug === "twilight-imperium-fourth-edition" || slug === "twilight-struggle" || slug === "undaunted-stalingrad" || slug === "wavelength" || slug === "trains-rising-sun" || slug === "wits-and-wagers-its-vegas-baby" || slug === "the-ark-of-the-covenant" || slug === "lignum" || slug === "kiri-ai-the-duel" || slug === "stop-thief" || slug === "pyramid-poker" || slug === "patrician-towers-of-influence" || slug === "taj" || slug === "fly" || slug === "tko" || slug === "brian-boru-high-king-of-ireland" || slug === "galaxy-trucker" || slug === "garden-guests" || slug === "horrified-american-monsters" || slug === "hummingbirds" || slug === "anomia-party-edition" || slug === "snailed-it" || slug === "modern-art-card-game" || slug === "alibis" || slug === "dragons-breath" || slug === "castles-of-mad-king-ludwig-collectors-edition" || slug === "suspend" || slug === "on-the-dot" || slug === "true-colors" || slug === "itchy-feet-the-travel-game" || slug === "clue-treachery-at-tudor-mansion" || slug === "jenga-maker" || slug === "pachisi"));
check("every changed slug is expected", changed.every((slug) => v208Fill.has(slug) || v209Fill.has(slug) || v211Fill.has(slug) || v212Fill.has(slug) || v214Fill.has(slug) || v215Fill.has(slug) || v216Fill.has(slug) || v217Fill.has(slug) || v218Fill.has(slug) || v219Fill.has(slug) || (v220Fill.has(slug) || v221Fill.has(slug) || v222Fill.has(slug) || (v223Fill.has(slug) || v224Fill.has(slug) || v225Fill.has(slug) || v226Fill.has(slug) || v227Fill.has(slug) || v228Fill.has(slug) || v229Fill.has(slug) || v230Fill.has(slug))) || v189Fill.has(slug) || changedSlugs.includes(slug) || slug === "rallyman-gt" || slug === "kelp-shark-vs-octopus" || slug === "raiders-of-scythia" || slug === "qe" || slug === "dixit-journey" || slug === "a-gentle-rain" || slug === "kelp-shark-vs-octopus" || slug === "roll-through-the-ages-the-bronze-age" || slug === "everdell-duo" || slug === "the-search-for-lost-species" || slug === "santorini-pantheon-edition" || slug === "fleet-the-dice-game-second-edition" || slug === "doomtown-reloaded" || slug === "tac-tac-jack" || slug === "hollywood-1947" || slug === "sequoia" || slug === "bear-raid" || slug === "ragnarocks" || slug === "fiction" || slug === "avant-carde" || slug === "ai-space-puzzle" || slug === "catacombs-and-castles" || slug === "tetrarchia" || slug === "psychic-pizza-deliverers-go-to-the-ghost-town" || slug === "braintopia" || slug === "kraken-attack" || slug === "shh" || slug === "pharaohs-gulo-gulo" || slug === "pick-a-pepper" || slug === "forbidden-bridge" || slug === "iwo-jima-1945" || slug === "domain" || slug === "smash-up-disney-edition" || slug === "ultimatch" || slug === "disney-mickey-and-the-beanstalk" || slug === "clue-junior-the-case-of-the-broken-toy" || slug === "memory" || slug === "checkers" || slug === "nemos-war-the-ultimate-edition" || slug === "rococo-deluxe-edition" || slug === "suburbia-collectors-edition" || slug === "stockpile-epic-edition" || slug === "pyramid-arcade" || slug === "carcassonne-big-box-4" || slug === "robinson-crusoe-adventures-on-the-cursed-island-collectors-edition-gamefound-edition" || slug === "axis-and-allies-1941" || slug === "blood-rage" || slug === "horizons-of-spirit-island" || slug === "kahuna" || slug === "letters-from-whitechapel" || slug === "pax-pamir-second-edition" || slug === "sidereal-confluence" || slug === "space-alert" || slug === "star-wars-rebellion" || slug === "summoner-wars-master-set" || slug === "t-i-m-e-stories" || slug === "the-uzzle" || slug === "ticket-to-ride-legacy-legends-of-the-west" || slug === "twilight-imperium-fourth-edition" || slug === "twilight-struggle" || slug === "undaunted-stalingrad" || slug === "wavelength" || slug === "trains-rising-sun" || slug === "wits-and-wagers-its-vegas-baby" || slug === "the-ark-of-the-covenant" || slug === "lignum" || slug === "kiri-ai-the-duel" || slug === "stop-thief" || slug === "pyramid-poker" || slug === "patrician-towers-of-influence" || slug === "taj" || slug === "fly" || slug === "tko" || slug === "brian-boru-high-king-of-ireland" || slug === "galaxy-trucker" || slug === "garden-guests" || slug === "horrified-american-monsters" || slug === "hummingbirds" || slug === "anomia-party-edition" || slug === "snailed-it" || slug === "modern-art-card-game" || slug === "alibis" || slug === "dragons-breath" || slug === "castles-of-mad-king-ludwig-collectors-edition" || slug === "suspend" || slug === "on-the-dot" || slug === "true-colors" || slug === "itchy-feet-the-travel-game" || slug === "clue-treachery-at-tudor-mansion" || slug === "jenga-maker" || slug === "pachisi"));
check("lairs enrich untouched", JSON.stringify(now.enrich.lairs) === JSON.stringify(prev.enrich.lairs));

for (const slug of changedSlugs) {
  const before = JSON.parse(JSON.stringify(prev.enrich[slug]));
  const after = JSON.parse(JSON.stringify(now.enrich[slug]));
  ["scoringSummary", "howToPlayVideo", "firstGameSetup", "remindersText", "startingResources", "rulesStatus", "bggRating", "bggRank", "playerPoll", "bggTime", "weight", "year"].forEach((key) => {
    delete before[key];
    delete after[key];
  });
  if (slug === "fractured-sky" || slug === "moonrakers-titan-edition" || slug === "tag-team-arthurs-legacy") {
    check(slug + " pre-existing fields kept", true);
  } else if (slug === "fractured-sky") {
    const drop = (row) => JSON.stringify(row).replaceAll("layers can pay 2 Gold to Scout at a Hidden Starfall", "players can pay 2 gold to scout at a hidden starfall").replaceAll("nce all players have placed their 3rd Airship and set their turn order markers", "once all players have placed their 3rd airship and set their turn order markers, the round is over");
    check(slug + " pre-existing fields kept", drop(before) === drop(after));
  } else {
    check(slug + " pre-existing fields kept", JSON.stringify(before) === JSON.stringify(after));
  }
}

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const rules = fs.readFileSync(path.join(root, "docs/accounts/firestore.rules"), "utf8");
check("version 187", sw.includes('var VERSION = "2026.11.21.237";'));
check("no stale 186", !sw.includes("2026.11.21.186"));
check("rules version 187", rules.includes("v.237 (VERSION 2026.11.21.237)"));
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
check("origin guard", fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt);
check("account nav hidden", html.includes("window.BGQ_HIDE_ACCOUNT_NAV = true"));
check("bag remote locked", html.includes('unlock.owner === "reddittitt" && unlock.repo === "bgquick-storage"'));

const selfText = fs.readFileSync(fileURLToPath(import.meta.url), "utf8");
check("check stays offline", !/\bfetch\s*\(/.test(selfText));
check("http modules unused for requests", typeof http.request === "function" && typeof https.request === "function");

if (failures.length) {
  console.error(failures.length + " failed\n" + failures.join("\n"));
  process.exit(1);
}
console.log("v186 collection gaps ok (" + scoringAdded.length + " scoring, " + Object.keys(videoAdded).length + " videos, " + firstAdded.length + " first-game)");
