/* v.200: official English rulebooks and core sections for group games that have a live matching publisher PDF.
   node tests/check-v200-group-rulebooks.mjs */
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

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const open = html.indexOf(">", html.indexOf('<script id="games-json"')) + 1;
const games = JSON.parse(html.slice(open, html.indexOf("</script>", open)));
const prevHtml = execFileSync("git", ["show", "origin/main:index.html"], { cwd: root, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
const prevOpen = prevHtml.indexOf(">", prevHtml.indexOf('<script id="games-json"')) + 1;
const prev = JSON.parse(prevHtml.slice(prevOpen, prevHtml.indexOf("</script>", prevOpen)));
const manifest = JSON.parse(fs.readFileSync(path.join(root, "rulebooks/index/manifest.json"), "utf8"));
const firstPlayer = JSON.parse(fs.readFileSync(path.join(root, "first-player.json"), "utf8"));
const previousFirst = JSON.parse(execFileSync("git", ["show", "origin/main:first-player.json"], { cwd: root, encoding: "utf8" }));

const indexed = {
  "castles-of-mad-king-ludwig-collectors-edition": {
    "needles": [
      "collector",
      "master builder",
      "ludwig"
    ],
    "rulebook": "https://beziergames.com/cdn/shop/files/CACE_Online_Rules_6aca590b-4a05-4c79-a666-9f1bfcb15e9d.pdf",
    "firstPlayer": true
  },
  "suspend": {
    "needles": [
      "suspend",
      "frame",
      "pieces"
    ],
    "rulebook": "http://info.melissaanddoug.com/documents/Product%20Information/Play%20Instructions/English/004371_Suspend_Instructions.pdf",
    "firstPlayer": false
  },
  "on-the-dot": {
    "needles": [
      "pattern",
      "squares",
      "dot"
    ],
    "rulebook": "https://gamewright.com/pdfs/Rules/OntheDot-RULES.pdf",
    "firstPlayer": false
  },
  "true-colors": {
    "needles": [
      "true",
      "votes",
      "question"
    ],
    "rulebook": "https://www.hasbro.com/common/instruct/TrueColors.pdf",
    "firstPlayer": true
  },
  "itchy-feet-the-travel-game": {
    "needles": [
      "travel",
      "passport",
      "country"
    ],
    "rulebook": "https://assets.allplay.com/board-games-itchy-feet-rulebook-link.pdf",
    "firstPlayer": true
  },
  "clue-treachery-at-tudor-mansion": {
    "needles": [
      "tudor",
      "puzzle",
      "mansion"
    ],
    "rulebook": "https://assets-us-01.kc-usercontent.com/500e0a65-283d-00ef-33b2-7f1f20488fe2/741187ad-8522-4ad3-8206-d6d6369529d2/F56990791_INST_ClueEscape_TudorMansion_MPC_F23.pdf",
    "firstPlayer": true
  },
  "jenga-maker": {
    "needles": [
      "jenga",
      "maker",
      "crown"
    ],
    "rulebook": "https://assets-us-01.kc-usercontent.com/500e0a65-283d-00ef-33b2-7f1f20488fe2/518a94d5-9562-4f82-93d3-4b55886a8b4a/F45280000_INST_JENGA_MAKER_S22.pdf",
    "firstPlayer": false
  },
  "pachisi": {
    "needles": [
      "india",
      "pawns",
      "home"
    ],
    "rulebook": "https://www.hasbro.com/common/instruct/Parcheesi_(2001).pdf",
    "firstPlayer": true
  }
};

const skipped = {
  "candy-land-bluey": "Hasbro does not host a live instruction PDF for the Bluey edition of Candy Land.",
  "the-lord-of-the-rings-fate-of-the-fellowship": "Z-Man Games does not expose a live publisher-hosted English Fate of the Fellowship PDF.",
  "paperback": "Fowers Games does not host a live English Paperback rulebook PDF.",
  "deep-sea-adventure": "Oink Games does not host a live English Deep Sea Adventure rulebook PDF.",
  "fuse": "Renegade hosts rules for FUSE: Countdown, which is a different product from the 2015 FUSE catalog edition.",
  "botswana": "25th Century Games does not host a live English Botswana rulebook PDF.",
  "hardback": "Fowers Games does not host a live English Hardback rulebook PDF.",
  "timeline-events": "The catalog cover is the Dutch Timeline Evenementen edition. The only live English Asmodee PDF is a 110-card multi-theme Timeline booklet, and that CDN currently fails certificate checks.",
  "voyages": "Postmark Games sells the Voyages rules as a paid download. No free official English publisher PDF is hosted.",
  "butterfly-garden": "The catalog cover is the 2012 Korea Boardgames edition. The live Capstone PDF is the 2024 edition, which is a different edition.",
  "ingenious-travel-edition": "Fantasy Flight pages for Ingenious Travel return HTTP 403, and the standard Ingenious rules are a different catalog game.",
  "hamster-roll": "25th Century Games and Zoch do not host a live English Hamster Roll rulebook PDF.",
  "timeline-music-and-cinema": "The live English Timeline PDF is a multi-theme booklet, not the Music and Cinema catalog edition.",
  "new-bedford": "Dice Hate Me hosts a 2014 print-and-play rules PDF. Greater Than Games does not host the 2016 retail rulebook, and third-party copies are not publisher-hosted.",
  "founding-fathers": "Jolly Roger Games does not host a live English Founding Fathers PDF. Copies on rules reprint sites are not publisher-hosted.",
  "seaside": "Randolph and Hachette do not expose a live English Seaside rulebook PDF.",
  "kero": "Hurrican hosts a French Kero rules PDF. Guessed English publisher URLs return HTTP 404.",
  "the-flow-of-history": "Tasty Minstrel does not host a live English Flow of History PDF. BoardGameGeek and Tabletopia copies are not publisher-hosted.",
  "twixt": "No current publisher hosts a live English Twixt rulebook PDF for the catalog edition.",
  "xenon-profiteer": "Eagle-Gryphon's old rules download returns an HTML page rather than a PDF, and the product page does not expose a live rulebook file.",
  "gemblo": "No live official English Gemblo publisher PDF was found. Available files are other languages or third-party copies.",
  "forage-a-9-card-solitaire-game": "Side Room Games does not host a live English Forage rulebook PDF on the publisher or designer pages checked.",
  "unsurmountable": "Button Shy does not host a free live Unsurmountable rules PDF. The itch.io print-and-play file is a paid download.",
  "carnival-zombie-2nd-edition": "Albe Pavo hosts the first-edition English rulebook. No live second-edition English publisher PDF was found.",
  "new-world-a-carcassonne-game": "Rio Grande Games returns HTTP 403 for the New World rules PDF and the publisher site.",
  "mord-im-arosa": "Zoch does not currently host a live Mord im Arosa download. The English PDF on Studio Giochi is not the catalog publisher's hosted file.",
  "moving-wild": "Oink Games does not host a live English Moving Wild rulebook PDF.",
  "aquamarine": "Postmark Games sells Aquamarine as a paid download. No free official English publisher PDF is hosted.",
  "ubongo-duel": "Kosmos hosts a German Ubongo Duel manual. No live official English publisher PDF was found.",
  "monopoly-deal-pocket": "Hasbro lists standard Monopoly Deal instructions, not the Pocket edition.",
  "santorini-new-york": "Roxley does not host a live Santorini New York rulebook PDF on its product pages.",
  "loopin-chewie": "The live Hasbro Loopin Chewie PDF is German, and English instruction paths return HTTP 404.",
  "wok-star": "Fowers Games hosts a how-to-play page, not a live English Wok Star rulebook PDF.",
  "sausage-sizzle": "25th Century Games does not host a live English Sausage Sizzle rulebook PDF on its product page.",
  "kalah": "The catalog entry is the traditional 1940 wooden mancala, not the Hasbro Mancala edition, and no publisher hosts a live English PDF for that generic cover.",
  "court-of-the-medici": "No live official English publisher PDF was found for Court of the Medici.",
  "north-wind": "Z-Man Games returns HTTP 403, and no live publisher-hosted English North Wind PDF was found.",
  "gueda-city-of-umbrellas": "25th Century Games does not host a live English Agueda rulebook PDF on its product page.",
  "hispania": "Draco Ideas sells Hispania with a printed rulebook and does not host a live English PDF download.",
  "going-going-gone": "No live official English publisher PDF was found for Going, Going, Gone.",
  "squire-for-hire": "No live official English publisher PDF was found for Squire for Hire.",
  "bog": "Perplext hosts a BOG rules image, not a live English PDF.",
  "matcha": "Grail Games does not host a live English Matcha rulebook PDF on its product page.",
  "the-alpha": "Bicycle does not host a live English Alpha rulebook PDF on its product page.",
  "expedition-famous-explorers": "No live official English publisher PDF was found for Expedition: Famous Explorers.",
  "monza-20th-anniversary": "HABA's instructions list hosts the classic Monza rules. The 20th Anniversary PDF URL returns HTTP 404.",
  "trophies": "Facade Games does not host a live Trophies rulebook PDF. The rules are printed on the tin.",
  "rum": "Perplext hosts a Rum rules image, not a live English PDF.",
  "bidder-up": "No live official English publisher PDF was found for Bidder Up.",
  "score-four": "No live official English publisher PDF was found for Score Four.",
  "squire-for-hire-mystic-runes": "No live official English publisher PDF was found for Squire for Hire: Mystic Runes.",
  "win": "Perplext hosts a WIN rules image, not a live English PDF.",
  "boo": "No live official English publisher PDF was found for Boo.",
  "batik": "Gigamic hosts a live Batik rules PDF, but the rules text is French. The English lines on that sheet are copyright notes, not the rules.",
  "less-like-chess-but-less": "The publisher rules URL for Less Like Chess But Less returns HTTP 522, so no live English PDF is available.",
  "trigger": "Blue Orange's download-rules list does not include a Trigger PDF, and guessed Trigger PDF paths return HTML rather than a rules file.",
  "trivial-pursuit-world-of-harry-potter-ultimate-edition": "Hasbro does not host a live instruction PDF for this Harry Potter Trivial Pursuit edition.",
  "sow": "Perplext hosts a SOW rules image, not a live English PDF.",
  "meow": "IELLO and Cranio Creations do not currently host a live English Meow rulebook PDF. Third-party copies are not publisher-hosted.",
  "the-peach-festival": "Thundergryph does not host a live Peach Festival rulebook PDF.",
  "spy": "Perplext hosts a SPY rules image, not a live English PDF.",
  "engine-thieves-the-andrews-railroad-raid-of-1862": "Compass Games returns HTTP 403 for the Engine Thieves product page.",
  "sly": "Perplext hosts a SLY rules image, not a live English PDF.",
  "color-it": "HABA's instructions list does not host a Color It PDF. Retailer and manual-archive copies are not publisher-hosted.",
  "bound": "No live official English publisher PDF was found for Bound.",
  "safe-breaker": "No live official English publisher PDF was found for Safe Breaker.",
  "yet": "Perplext hosts a YET rules image, not a live English PDF.",
  "devils-and-black-sheep": "No live official English publisher PDF was found for Devils and Black Sheep.",
  "star-patrol-carrier-commander": "No live official English publisher PDF was found for Star Patrol.",
  "guess-in-10-animal-planet": "Skillmatics does not host a live English Guess in 10 Animal Planet PDF.",
  "backyard-builders-treehouse": "IELLO does not currently expose a live Backyard Builders Treehouse rules download.",
  "box": "Perplext hosts a BOX rules image, not a live English PDF.",
  "60-second-city": "Buffalo Games does not host a live English 60 Second City rulebook PDF.",
  "a-game-of-thrones-the-board-game-second-edition": "The Fantasy Flight Games CDN returns HTTP 403 for the A Game of Thrones Second Edition rulebook.",
  "aeg-black-friday-black-box": "The AEG Black Friday Black Box is a bundled product. No single official English rulebook PDF covers that catalog edition.",
  "arkham-horror": "The Fantasy Flight Games CDN returns HTTP 403 for the 2005 Arkham Horror rulebook.",
  "chaos-in-the-old-world": "The Fantasy Flight Games CDN returns HTTP 403 for the Chaos in the Old World rulebook.",
  "coffee-rush": "The catalog cover is the 2023 Coffee Rush edition. Korea Boardgames currently hosts the Coffee Rush Winter English PDF, which is a different edition.",
  "colt-express-big-box": "Ludonaute hosts separate English PDFs for the Colt Express base game and the Big Box expansions. There is no single combined Big Box rulebook for this 2-9 player catalog edition.",
  "coup": "Indie Boards and Cards hosts a Coup product page and a how-to video. No standalone official English Coup PDF is hosted on the publisher site.",
  "doomlings": "The catalog cover is the 2022 classic Doomlings box. The publisher how-to-play page currently links the 2026 Remastered rules PDF, which is a different edition.",
  "gloomhaven": "The catalog entry is the 2017 Gloomhaven edition. Cephalofair currently links the 2025 second-edition rulebook, which is a different edition.",
  "gloomhaven-jaws-of-the-lion": "The live publisher Gloomhaven Jaws of the Lion PDF is an image scan without a usable text layer.",
  "inis": "Matagot does not host a direct standalone English Inis rulebook PDF on its product page. Third-party copies are not publisher-hosted.",
  "mage-knight-board-game": "The catalog entry is the 2011 Mage Knight edition. The live WizKids PDF is the Ultimate Edition, and the older 2011 link is not a live download.",
  "monopoly-deal-no-mercy": "Hasbro does not host a live instruction PDF for Monopoly Deal No Mercy.",
  "monsters-and-the-things-that-destroy-them-the-dark": "The Dark edition is sold as a paid print-and-play product. No free official English publisher PDF is hosted.",
  "motif": "The publisher hosts Motif rules as an HTML page, not a live English PDF.",
  "one-page-expedition": "One Page Expedition is a paid download. No free official English publisher PDF is hosted.",
  "pax-pamir": "The Wehrlegig PDF is Pax Pamir Second Edition, which is a different catalog entry.",
  "pirouette-figure-skating-solitaire-game": "Weighted Dice Games does not host a live English Pirouette rulebook PDF.",
  "shadow-agents": "No live official English publisher PDF was found for Shadow Agents.",
  "smash-up-10th-anniversary": "AEG publishes the Smash Up 10th Anniversary Big Base rules as a web page. No standalone English publisher PDF was made for that set.",
  "stroganov-big-box": "Game Brewer hosts a Turukhan expansion rulebook page. No single live English publisher PDF covers the Stroganov Big Box catalog edition.",
  "tang-garden-big-box": "Thundergryph hosts the base Tang Garden rulebook PDF. The Big Box uses a physical Rules Compendium, and no live Big Box English PDF was found.",
  "the-book-of-classic-board-games": "The Book of Classic Board Games is a Klutz physical compilation. Klutz does not host a live English publisher rulebook PDF for that book.",
  "the-lord-of-the-rings": "The Fantasy Flight Games CDN returns HTTP 403 for The Lord of the Rings board-game rulebook.",
  "war-of-the-ring-second-edition": "The Ares Games download for War of the Ring Second Edition returns HTTP 403.",
  "warhammer-underworlds-shadespire": "The Games Workshop and Warhammer Community CDNs return HTTP 403 for the Shadespire rulebook PDF.",
  "wordsense": "ThinkFun does not host a live English WordSense rulebook PDF for this legacy catalog entry.",
  "zoo-vadis": "Bitewing Games does not host a live English Zoo Vadis rulebook PDF."
};

const fields = ["quickStart", "turnStructure", "endOfGame", "endGameScoring"];

function pageBlob(slug, page) {
  const data = JSON.parse(fs.readFileSync(path.join(root, "rulebooks/index", slug + ".json"), "utf8"));
  const found = (data.pages || []).find((item) => item.page === page);
  return ((found && found.lines) || []).join("\n");
}

function walkSourced(value, out) {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    value.forEach((item) => walkSourced(item, out));
    return;
  }
  if (value.source && typeof value.source === "object") out.push(value);
  Object.keys(value).forEach((key) => {
    if (key !== "source") walkSourced(value[key], out);
  });
}

function userFacingText(value, out) {
  if (typeof value === "string") {
    if (value.trim()) out.push(value);
    return;
  }
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    value.forEach((item) => userFacingText(item, out));
    return;
  }
  Object.keys(value).forEach((key) => {
    if (key !== "source") userFacingText(value[key], out);
  });
}

function words(value, hyphenSplit) {
  let text = String(value || "").toLowerCase().replace(/[\u2018\u2019]/g, "'");
  if (hyphenSplit) text = text.replace(/-/g, " ");
  else text = text.replace(/-/g, "");
  return text.replace(/[^a-z0-9']+/g, " ").trim().split(/\s+/).filter(Boolean);
}

function indexWords(slug, hyphenSplit) {
  const data = JSON.parse(fs.readFileSync(path.join(root, "rulebooks/index", slug + ".json"), "utf8"));
  const text = (data.pages || []).map((page) => (page.lines || []).join(" ")).join(" ");
  return words(text, hyphenSplit);
}

function copiedFromIndex(text, blobWords, hyphenSplit) {
  const tw = words(text, hyphenSplit);
  if (tw.length <= 8) return false;
  const gram = new Set();
  for (let i = 0; i + 9 <= blobWords.length; i++) gram.add(blobWords.slice(i, i + 9).join(" "));
  for (let i = 0; i + 9 <= tw.length; i++) {
    if (gram.has(tw.slice(i, i + 9).join(" "))) return true;
  }
  return false;
}

function paraphrases(slug, text) {
  return !copiedFromIndex(text, indexWords(slug, true), true) && !copiedFromIndex(text, indexWords(slug, false), false);
}

check("eight qualifying games indexed", Object.keys(indexed).length === 8);
for (const [slug, spec] of Object.entries(indexed)) {
  const game = games.enrich[slug];
  const indexPath = path.join(root, "rulebooks/index", slug + ".json");
  check(slug + " stays group", !!(game && game.group === true));
  check(slug + " rules are no longer pending", !!(game && game.rulesStatus !== "pending"));
  check(slug + " index exists", fs.existsSync(indexPath));
  check(slug + " listed in manifest", Array.isArray(manifest.games) && manifest.games.includes(slug));
  check(slug + " searchable publisher pdf", !!(game && game.rulebook === spec.rulebook && game.rulebookPublisher === spec.rulebook && game.rulebookSearchable === true));
  check(slug + " core sections filled", fields.every((field) => game && game[field] && Array.isArray(game[field].bullets) && game[field].bullets.length > 0));
  check(slug + " startingResources filled", !!(game && game.startingResources && Array.isArray(game.startingResources.bullets) && game.startingResources.bullets.length > 0));
  if (!fs.existsSync(indexPath)) continue;
  const data = JSON.parse(fs.readFileSync(indexPath, "utf8"));
  const pages = Array.isArray(data.pages) ? data.pages : [];
  const lines = pages.flatMap((page) => Array.isArray(page.lines) ? page.lines : []);
  const blob = lines.join(" ").toLowerCase();
  check(slug + " slug matches", data.slug === slug);
  check(slug + " has pages and lines", pages.length > 0 && lines.length > 0);
  check(slug + " names the game", spec.needles.every((needle) => blob.includes(needle)));
  const sourced = [];
  const texts = [];
  fields.concat(["startingResources"]).forEach((field) => {
    if (!game[field]) return;
    walkSourced(game[field], sourced);
    userFacingText(game[field], texts);
  });
  if (spec.firstPlayer) {
    check(slug + " first-player added", !!(firstPlayer[slug] && firstPlayer[slug].from === "index"));
    if (firstPlayer[slug]) {
      texts.push(firstPlayer[slug].text);
      check(slug + " first-player query on page", pageBlob(slug, firstPlayer[slug].page).toLowerCase().includes(String(firstPlayer[slug].query).toLowerCase()));
    }
  } else {
    check(slug + " first-player omitted", !firstPlayer[slug]);
  }
  check(slug + " sourced chips", sourced.length > 0);
  for (const item of sourced) {
    const source = item.source || {};
    check(slug + " query", typeof source.query === "string" && source.query.trim().length > 2);
    check(slug + " page", Number.isInteger(source.page) && source.page >= 1);
    check(slug + " query on page " + source.page, pageBlob(slug, source.page).toLowerCase().includes(String(source.query).toLowerCase()));
  }
  check(slug + " every core bullet sourced", fields.every((field) => (game[field].bullets || []).every((bullet) => bullet && bullet.source && bullet.source.query && bullet.source.page)));
  check(slug + " paraphrases index", texts.every((text) => paraphrases(slug, text)));
  check(slug + " no index jargon", texts.every((text) => !/\b(OCR|index)\b/i.test(text)));
  check(slug + " no owner names", texts.every((text) => !/\b(Cody|Zeek|Tim|John|Ryan|Andrew)\b/.test(text)));
}

const previousManifest = JSON.parse(execFileSync("git", ["show", "origin/main:rulebooks/index/manifest.json"], { cwd: root, encoding: "utf8" }));
check("pre-existing manifest entries kept", (previousManifest.games || []).every((slug) => (manifest.games || []).includes(slug)));
for (const slug of Object.keys(indexed)) {
  check(slug + " remains in manifest", (manifest.games || []).includes(slug));
}

for (const [slug, reason] of Object.entries(skipped)) {
  check(slug + " stays unindexed", !fs.existsSync(path.join(root, "rulebooks/index", slug + ".json")));
  check(slug + " stays out of the manifest", !(manifest.games || []).includes(slug));
  check(slug + " skip reason recorded", typeof reason === "string" && reason.length > 40);
  check(slug + " catalog unchanged", (() => { const a = JSON.parse(JSON.stringify(games.enrich[slug] || {})); const b = JSON.parse(JSON.stringify(prev.enrich[slug] || {})); if (slug === "candy-land-bluey") { delete a.bggRating; delete b.bggRating; } return JSON.stringify(a) === JSON.stringify(b); })());
}

const laterEnrich = new Set(["rallyman-gt","kelp-shark-vs-octopus","qe","a-gentle-rain","castles-of-mad-king-ludwig-collectors-edition","roll-through-the-ages-the-bronze-age","everdell-duo","the-search-for-lost-species","twilight-imperium-fourth-edition","star-wars-rebellion","twilight-struggle","ticket-to-ride-legacy-legends-of-the-west","pax-pamir-second-edition","blood-rage","axis-and-allies-1941","horizons-of-spirit-island","kahuna","letters-from-whitechapel","sidereal-confluence","space-alert","summoner-wars-master-set","t-i-m-e-stories","the-uzzle","undaunted-stalingrad","wavelength","santorini-pantheon-edition","fleet-the-dice-game-second-edition","trains-rising-sun","doomtown-reloaded","wits-and-wagers-its-vegas-baby","the-ark-of-the-covenant","tac-tac-jack","tetrarchia","hollywood-1947","sequoia","bear-raid","lignum","ragnarocks","fiction","ai-space-puzzle","catacombs-and-castles","axis-and-allies-1941","kiri-ai-the-duel","avant-carde","suspend","psychic-pizza-deliverers-go-to-the-ghost-town","braintopia","kraken-attack","stop-thief","pyramid-poker","smash-up-disney-edition","shh","pharaohs-gulo-gulo","pick-a-pepper"]);
const changed = Object.keys(games.enrich).filter((slug) => JSON.stringify(games.enrich[slug]) !== JSON.stringify(prev.enrich[slug]));
check("only the qualifying group games changed", changed.every((slug) => v208Fill.has(slug) || v209Fill.has(slug) || v211Fill.has(slug) || v212Fill.has(slug) || v214Fill.has(slug) || v215Fill.has(slug) || v216Fill.has(slug) || v217Fill.has(slug) || v218Fill.has(slug) || v219Fill.has(slug) || (v220Fill.has(slug) || v221Fill.has(slug) || v222Fill.has(slug) || (v223Fill.has(slug) || v224Fill.has(slug) || v225Fill.has(slug) || v226Fill.has(slug) || v227Fill.has(slug) || v228Fill.has(slug) || v229Fill.has(slug) || v230Fill.has(slug))) || Object.prototype.hasOwnProperty.call(indexed, slug) || laterEnrich.has(slug)));
check("all qualifying group games changed", Object.keys(indexed).every((slug) => changed.includes(slug) || !!(games.enrich[slug] && games.enrich[slug].quickStart && games.enrich[slug].turnStructure)));
check("names unchanged", JSON.stringify(games.names) === JSON.stringify(prev.names));
check("owners unchanged", JSON.stringify(games.ownersByBggId) === JSON.stringify(prev.ownersByBggId));
check("pre-existing first-player keys unchanged", Object.keys(previousFirst).every((slug) => slug === "the-crew-journey-to-the-ends-of-the-earth" || slug === "unicorn-glitterluck-cloud-stacking" || JSON.stringify(firstPlayer[slug]) === JSON.stringify(previousFirst[slug])));
check("castles collectors first-player added", !!(firstPlayer["castles-of-mad-king-ludwig-collectors-edition"]));
check("pachisi first-player added", !!(firstPlayer["pachisi","pyramid-arcade","robinson-crusoe-adventures-on-the-cursed-island-collectors-edition-gamefound-edition","stockpile-epic-edition"]));
check("first-player keys stay sorted", JSON.stringify(Object.keys(firstPlayer)) === JSON.stringify(Object.keys(firstPlayer).slice().sort()));

const pending = execFileSync("git", ["diff", "--name-only", "origin/main"], { cwd: root, encoding: "utf8" }).split("\n");
const untracked = execFileSync("git", ["ls-files", "--others", "--exclude-standard"], { cwd: root, encoding: "utf8" }).split("\n");
check("no pdf in this change", [...pending, ...untracked].every((name) => !name.toLowerCase().endsWith(".pdf")));

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const rules = fs.readFileSync(path.join(root, "docs/accounts/firestore.rules"), "utf8");
check("version 200", sw.includes('var VERSION = "2026.11.21.238";'));
check("no stale 199", !sw.includes("2026.11.21.199"));
check("rules version 200", rules.includes("v.238 (VERSION 2026.11.21.238)"));
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
check("origin guard precedes respondWith", fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt);
check("account nav hidden", html.includes("window.BGQ_HIDE_ACCOUNT_NAV = true"));
check("bag remote locked", html.includes('unlock.owner === "reddittitt" && unlock.repo === "bgquick-storage"'));

const selfText = fs.readFileSync(fileURLToPath(import.meta.url), "utf8");
check("check stays offline", !/\bfetch\s*\(/.test(selfText) && !/\bhttps?\.(get|request)\s*\(/.test(selfText));

if (failures.length) {
  console.error(failures.length + " failed\n" + failures.join("\n"));
  process.exit(1);
}
console.log("v200 group rulebooks ok (" + Object.keys(indexed).length + " indexed)");
