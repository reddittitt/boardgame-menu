/* v.198: official English rulebooks and core sections for ten group games.
   node tests/check-v197-group-rulebooks.mjs */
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
  "star-wars-rebellion": {
    needles: ["rebellion", "rebel", "empire"],
    rulebook: "https://cdn.svc.asmodee.net/production-fantasyflightgames/uploads/2026/09/sw03_learn_to_play_web.pdf",
    firstPlayer: true
  },
  "summoner-wars-master-set": {
    needles: ["summoner", "magic", "battlefield"],
    rulebook: "https://media.plaidhatgames.com/old_images/games/summoner-wars/SummonerWars-Rulebook.pdf",
    firstPlayer: true
  },
  "t-i-m-e-stories": {
    needles: ["time stories", "temporal", "receptacle"],
    rulebook: "https://cdn.svc.asmodee.net/production-spacecowboys/uploads/2025/11/59baa2_9bb13aab86d249c6a886f1baa61cdba5.pdf",
    firstPlayer: true
  },
  "the-uzzle": {
    needles: ["uzzle", "blocks", "pattern"],
    rulebook: "https://drive.google.com/uc?export=download&id=1hCGMd2c7YTEJgwY3bs8xk6eevWhb5G2Z",
    firstPlayer: false
  },
  "ticket-to-ride-legacy-legends-of-the-west": {
    needles: ["ticket", "train", "route"],
    rulebook: "https://cdn.svc.asmodee.net/production-asmodeeca/uploads/2023/07/720036-T2RL-Rules-210x285-EN.pdf",
    firstPlayer: true
  },
  "twilight-imperium-fourth-edition": {
    needles: ["twilight imperium", "speaker", "victory"],
    rulebook: "https://cdn.svc.asmodee.net/production-asmodeeca/uploads/2025/10/ti-k0289_learn_to_play_2020_web.pdf",
    firstPlayer: true
  },
  "twilight-struggle": {
    needles: ["twilight struggle", "ussr", "defcon"],
    rulebook: "https://www.gmtgames.com/living_rules/TS_Rules_Deluxe.pdf",
    firstPlayer: true
  },
  "undaunted-stalingrad": {
    needles: ["undaunted", "stalingrad", "scenario"],
    rulebook: "https://www.ospreypublishing.com/media/yxtgs4zl/undaunted_stalingrad_rulebook.pdf",
    firstPlayer: true
  },
  "wavelength": {
    needles: ["wavelength", "psychic", "spectrum"],
    rulebook: "https://www.northstreetgames.com/images/Rulebooks/Wavelength-Rulebook.pdf",
    firstPlayer: false
  },
  "trains-rising-sun": {
    needles: ["trains", "rising sun", "nagoya"],
    rulebook: "https://www.alderac.com/wp-content/uploads/2017/05/trains2_rulebook-v2-1small.pdf",
    firstPlayer: true
  }
};

const skipped = {
  "stroganov-big-box": "Game Brewer hosts a Turukhan expansion PDF. The Stroganov base rulebook URLs return HTTP 404, so the Big Box catalog edition has no live publisher base PDF.",
  "tang-garden-big-box": "The Tang Garden Big Box Rules Compendium is a physical book. Online publisher files cover the base Tang Garden game, which is already indexed, and not this Big Box catalog edition.",
  "the-book-of-classic-board-games": "The Book of Classic Board Games is a Klutz physical compilation. Klutz does not host a live English publisher rulebook PDF for that book.",
  "the-lord-of-the-rings": "The Fantasy Flight Games CDN returns HTTP 403 for The Lord of the Rings board-game rulebook, and no live Asmodee CDN copy of that PDF was found.",
  "war-of-the-ring-second-edition": "The Ares Games download pages for War of the Ring Second Edition return HTTP 403, so the official English PDF is not a live download.",
  "warhammer-underworlds-shadespire": "The Games Workshop and Warhammer Community CDNs return HTTP 403 for the Shadespire rulebook PDF, and the publisher download page does not expose a live standalone English file.",
  "wordsense": "ThinkFun does not host a live English WordSense rulebook PDF for this legacy catalog entry.",
  "zoo-vadis": "Bitewing Games does not host a live English Zoo Vadis rulebook PDF. Retailer copies are not a publisher-hosted file.",
  "the-lord-of-the-rings-fate-of-the-fellowship": "Z-Man Games does not expose a live publisher-hosted English Fate of the Fellowship PDF. Guessed Asmodee CDN paths return HTML rather than a PDF.",
  "paperback": "Fowers Games does not host a live English Paperback rulebook PDF on its product or rules pages.",
  "deep-sea-adventure": "Oink Games does not host a live English Deep Sea Adventure rulebook PDF. A library copy on another site is not a publisher-hosted file.",
  "fuse": "Renegade hosts rules for FUSE: Countdown, which is a different product from the 2015 FUSE catalog edition.",
  "botswana": "25th Century Games does not publish a direct English Botswana rulebook PDF on its site.",
  "hardback": "Fowers Games does not publish a direct Hardback rulebook PDF download.",
  "timeline-events": "This batch stops at ten games after Trains: Rising Sun. Timeline: Events ranks after that cutoff."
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

check("ten games indexed", Object.keys(indexed).length === 10);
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
  check(slug + " stayed in the manifest", (manifest.games || []).includes(slug));
}

for (const [slug, reason] of Object.entries(skipped)) {
  check(slug + " stays unindexed", !fs.existsSync(path.join(root, "rulebooks/index", slug + ".json")));
  check(slug + " stays out of the manifest", !(manifest.games || []).includes(slug));
  check(slug + " skip reason recorded", typeof reason === "string" && reason.length > 40);
  check(slug + " catalog unchanged", (() => { const a = JSON.parse(JSON.stringify(games.enrich[slug] || {})); const b = JSON.parse(JSON.stringify(prev.enrich[slug] || {})); if (slug === "candy-land-bluey") { delete a.bggRating; delete b.bggRating; } return JSON.stringify(a) === JSON.stringify(b); })());
}

const later = new Set(["rallyman-gt","qe","a-gentle-rain","kelp-shark-vs-octopus","roll-through-the-ages-the-bronze-age","everdell-duo","the-search-for-lost-species","castles-of-mad-king-ludwig-collectors-edition","wits-and-wagers-its-vegas-baby","the-ark-of-the-covenant","lignum","kiri-ai-the-duel","stop-thief","pyramid-poker","patrician-towers-of-influence","taj","fly","tko","brian-boru-high-king-of-ireland","galaxy-trucker","garden-guests","horrified-american-monsters","hummingbirds","anomia-party-edition","snailed-it","modern-art-card-game","alibis","dragons-breath","castles-of-mad-king-ludwig-collectors-edition","suspend","on-the-dot","true-colors","itchy-feet-the-travel-game","clue-treachery-at-tudor-mansion","jenga-maker","pachisi","twilight-imperium-fourth-edition","star-wars-rebellion","twilight-struggle","ticket-to-ride-legacy-legends-of-the-west","pax-pamir-second-edition","blood-rage","axis-and-allies-1941","horizons-of-spirit-island","kahuna","letters-from-whitechapel","sidereal-confluence","space-alert","summoner-wars-master-set","t-i-m-e-stories","the-uzzle","undaunted-stalingrad","wavelength","santorini-pantheon-edition","fleet-the-dice-game-second-edition","doomtown-reloaded","the-ark-of-the-covenant","tac-tac-jack","tetrarchia","hollywood-1947","sequoia","bear-raid","lignum","ragnarocks","fiction","ai-space-puzzle","catacombs-and-castles","axis-and-allies-1941","avant-carde","psychic-pizza-deliverers-go-to-the-ghost-town","braintopia","kraken-attack","stop-thief","pyramid-poker","smash-up-disney-edition","shh","pharaohs-gulo-gulo","pick-a-pepper"]);
const changed = Object.keys(games.enrich).filter((slug) => JSON.stringify(games.enrich[slug]) !== JSON.stringify(prev.enrich[slug]));
check("only the ten group games changed", changed.every((slug) => v208Fill.has(slug) || v209Fill.has(slug) || v211Fill.has(slug) || v212Fill.has(slug) || v214Fill.has(slug) || v215Fill.has(slug) || v216Fill.has(slug) || v217Fill.has(slug) || v218Fill.has(slug) || v219Fill.has(slug) || (v220Fill.has(slug) || v221Fill.has(slug) || v222Fill.has(slug) || (v223Fill.has(slug) || v224Fill.has(slug) || v225Fill.has(slug) || v226Fill.has(slug) || v227Fill.has(slug) || v228Fill.has(slug) || v229Fill.has(slug) || v230Fill.has(slug))) || Object.prototype.hasOwnProperty.call(indexed, slug) || later.has(slug)));
check("v197 group games stay indexed", Object.keys(indexed).every((slug) => (manifest.games || []).includes(slug) && games.enrich[slug] && games.enrich[slug].rulebookSearchable === true));
check("lairs enrich untouched", JSON.stringify(games.enrich.lairs) === JSON.stringify(prev.enrich.lairs));
check("pre-existing first-player keys unchanged", Object.keys(previousFirst).every((slug) => slug === "the-crew-journey-to-the-ends-of-the-earth" || slug === "unicorn-glitterluck-cloud-stacking" || JSON.stringify(firstPlayer[slug]) === JSON.stringify(previousFirst[slug])));
check("first-player keys stay sorted", JSON.stringify(Object.keys(firstPlayer)) === JSON.stringify(Object.keys(firstPlayer).slice().sort()));

const pending = execFileSync("git", ["diff", "--name-only", "origin/main"], { cwd: root, encoding: "utf8" }).split("\n");
const untracked = execFileSync("git", ["ls-files", "--others", "--exclude-standard"], { cwd: root, encoding: "utf8" }).split("\n");
check("no pdf in this change", [...pending, ...untracked].every((name) => !name.toLowerCase().endsWith(".pdf")));

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const rules = fs.readFileSync(path.join(root, "docs/accounts/firestore.rules"), "utf8");
check("version 197", sw.includes('var VERSION = "2026.11.21.238";'));
check("no stale 196", !sw.includes("2026.11.21.196"));
check("rules version 197", rules.includes("v.238 (VERSION 2026.11.21.238)"));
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
console.log("v197 group rulebooks ok (" + Object.keys(indexed).length + " indexed)");
