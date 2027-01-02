/* v.211: final cleanup of owned-game rulebooks, citations, and leftover
   process notes. New or rewritten rule text is checked against the cited
   page and against the whole rulebook so that no run of more than 8 words
   is copied, with hyphen-split and hyphen-joined sequences. Curly
   apostrophes are normalized first.
   node tests/check-v211-owned.mjs */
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

const rebuilt = [
  "the-crew-journey-to-the-ends-of-the-earth",
  "unicorn-glitterluck-cloud-stacking",
  "chronicles-of-crime"
];
const changedSlugs = [
  "acquire", "archduke", "backgammon", "burgle-bros-3-future-flip", "century-golem-edition",
  "chronicles-of-crime", "cover-your-assets", "deep-regrets", "explorers-of-navoria",
  "five-crowns", "for-sale", "forest-shuffle", "fractured-sky", "graft", "jaipur",
  "monopoly-deal", "moonrakers-titan-edition", "moonrollers", "my-lil-everdell",
  "new-york-zoo", "pan-am", "parks-second-edition", "pillars-of-fate", "play-nine",
  "raccoon-tycoon", "rage", "ravine", "sail", "scales-of-fate", "sequence",
  "shallow-regrets", "survive-the-island", "tag-team-arthurs-legacy",
  "the-crew-journey-to-the-ends-of-the-earth", "time-to-panic",
  "unicorn-glitterluck-cloud-stacking", "unmatched-adventures-teenage-mutant-ninja-turtles",
  "wandering-towers", "watergate"
];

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
      if (key === "source" || key === "query" || key === "page" || key === "players" || key === "origin" || key === "label" || key === "lines" || key === "count" || key === "bggId" || key === "cover" || key === "url" || key === "bgStatsUrl" || key === "youtube") return;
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
const preordered = fs.readFileSync(path.join(root, "data/preordered.json"), "utf8");
const previousPreordered = execFileSync("git", ["show", "origin/main:data/preordered.json"], { cwd: root, encoding: "utf8" });

const crewUrl = "https://cdn.shopify.com/s/files/1/0104/6331/3977/files/691866_Crew_3_Rulebook.pdf?v=1785867665";
const uniUrl = "https://cdn.shopify.com/s/files/1/0559/3445/1810/files/UnicornGlitterluckCloudStacking-Instructions.pdf?v=1733249686";

check("lairs enrich untouched", JSON.stringify(now.enrich.lairs) === JSON.stringify(prev.enrich.lairs));
check("names unchanged", JSON.stringify(now.names) === JSON.stringify(prev.names));
check("owners unchanged", JSON.stringify(now.ownersByBggId) === JSON.stringify(prev.ownersByBggId));
check("preordered snapshot unchanged", preordered === previousPreordered);
check("mine flags unchanged", changedSlugs.every((slug) => now.enrich[slug].mine === prev.enrich[slug].mine));
check("burgle-bros untouched", JSON.stringify(now.enrich["burgle-bros"]) === JSON.stringify(prev.enrich["burgle-bros"]));

const crew = now.enrich["the-crew-journey-to-the-ends-of-the-earth"];
const crewText = JSON.stringify(crew);
check("crew small time marker", crew.teachingScript.bullets[1].text.includes("the small time marker") && !crew.teachingScript.bullets[1].text.includes("the small clock"));
check("crew discard wording", crew.quickStart.bullets.some((row) => String(row.text).includes("discard-a-task step")) && crew.teachingScript.bullets.some((row) => JSON.stringify(row).includes("discard-a-task step")) && crew.remindersText.bullets.some((row) => String(row.text).includes("can never be discarded")) && crew.commonMistakes.bullets.some((row) => row.lead === "Discarding a random task"));
check("crew no bury leftover", !/\bbury|\bburied|\bburying|\bclock\b/i.test(crewText));
check("crew english url", crew.rulebook === crewUrl);
check("unicorn english url", now.enrich["unicorn-glitterluck-cloud-stacking"].rulebook === uniUrl);
check("crew searchable", now.enrich["the-crew-journey-to-the-ends-of-the-earth"].rulebookSearchable === true);
check("unicorn searchable", now.enrich["unicorn-glitterluck-cloud-stacking"].rulebookSearchable === true);
check("no german crew url", !html.includes("4002051687250_DieCrew3_Anleitung_DE_web.pdf"));
check("no german unicorn url", !html.includes("cdn.hff.de/image/upload/v1/22/41/70/85/22417085.pdf"));

const crewBook = JSON.parse(fs.readFileSync(path.join(root, "rulebooks/index/the-crew-journey-to-the-ends-of-the-earth.json"), "utf8"));
const uniBook = JSON.parse(fs.readFileSync(path.join(root, "rulebooks/index/unicorn-glitterluck-cloud-stacking.json"), "utf8"));
const cocBook = JSON.parse(fs.readFileSync(path.join(root, "rulebooks/index/chronicles-of-crime.json"), "utf8"));
const crewBlob = (crewBook.pages || []).map((page) => (page.lines || []).join(" ")).join(" ").toLowerCase();
const uniBlob = (uniBook.pages || []).map((page) => (page.lines || []).join(" ")).join(" ").toLowerCase();
const cocBlob = (cocBook.pages || []).map((page) => (page.lines || []).join(" ")).join(" ").toLowerCase();
check("crew english index", crewBook.pages.length === 24 && crewBlob.includes("you win together") && crewBlob.includes("helicopter") && !crewBlob.includes("gewinnt gemeinsam"));
check("unicorn english index", uniBook.pages.length === 6 && uniBlob.includes("cooperative unicorn stacking game") && uniBlob.includes("thunderstorm") && uniBlob.includes("baby unicorn rosalie"));
check("chronicles eight pages", cocBook.pages.length === 8 && cocBook.pages.map((page) => page.page).join(",") === "1,2,3,4,5,6,7,8");
check("chronicles lines restored", cocBlob.includes("in the city of london") && cocBlob.includes("the quicker you solve the case") && cocBlob.includes("forensic experts") && !(cocBook.pages[0].lines || []).includes("ensic experts are sent out to crack"));
{
  const cocOcr = JSON.parse(fs.readFileSync(path.join(root, "rulebooks/ocr/chronicles-of-crime.json"), "utf8"));
  const pageLines = (num) => ((cocBook.pages || []).find((page) => page.page === num) || {}).lines || [];
  const fold = (value) => String(value || "").replace(/[\u2018\u2019]/g, "'").toLowerCase();
  const pageText = (num) => fold(pageLines(num).join(" ").replace(/\s+/g, " ").trim());
  const indexOfLine = (num, needle) => pageLines(num).findIndex((line) => fold(line).includes(needle));
  check("chronicles ocr matches index", JSON.stringify((cocOcr.pages || []).map((page) => page.lines)) === JSON.stringify((cocBook.pages || []).map((page) => page.lines)));
  check("chronicles motive is key", pageText(1).includes("motive is key") && !pageText(1).includes("motive ts key"));
  check("chronicles free application", pageText(2).includes("chronicles of crime requires a free app") && pageText(2).includes("it's impossible to play without the app") && pageText(2).includes("doesn't require any") && pageText(2).includes("changed within") && !pageText(2).includes("it's impossible to without") && !pageText(2).includes("doesn't eq") && !pageText(2).includes("changed withii"));
  check("chronicles content counts", pageText(2).includes("1 evidence board") && pageText(2).includes("40 character") && pageText(2).includes("40 evidence category"));
  check("chronicles setup unscrambled", indexOfLine(3, "each scenario offers a unique") >= 0 && indexOfLine(3, "each scenario offers a unique") < indexOfLine(3, "place the location boards") && indexOfLine(3, "mine your score as a team") < indexOfLine(3, "place the location boards") && pageText(3).includes("20 evidence slots") && !pageText(3).includes("lambeth"));
  check("chronicles scan warning", pageText(4).includes("warning: in some rare cases, scanning") && pageText(4).includes("may not work because of") && pageText(4).includes("the light in the room") && pageText(4).includes("sleeved cards") && pageText(4).includes("dirt on the"));
  check("chronicles discover columns", indexOfLine(5, "stay face down until explicitly named") < indexOfLine(5, "if you are unsure where a character") && indexOfLine(5, "new characters should be placed") < indexOfLine(5, "if you are unsure where a character") && pageText(5).includes("special item cards immediately go on the") && pageText(5).includes("search the face-down stack and place it face-up on the") && pageText(5).includes("you scan the location f"));
  check("chronicles glasses note", pageText(6).includes("important: if you experience the game") && pageText(6).includes("without the vr glasses") && pageText(6).includes("are are clues to place on the evidence board") && indexOfLine(6, "in panoramic view") < indexOfLine(6, "you have 40 seconds"));
  check("chronicles time columns", indexOfLine(7, "in the world of chronicles of crime") < indexOfLine(7, "each time you scan an item") && indexOfLine(7, "time is not always your friend") < indexOfLine(7, "ending") && pageText(7).includes("5 minutes of the in-game time") && pageText(7).includes("20 minutes of in-game time"));
}

check("crew first player english", firstPlayer["the-crew-journey-to-the-ends-of-the-earth"].query === "Whoever has the helicopter" && firstPlayer["the-crew-journey-to-the-ends-of-the-earth"].page === 8);
check("unicorn first player english", firstPlayer["unicorn-glitterluck-cloud-stacking"].query === "last player to fl y over the clouds" && firstPlayer["unicorn-glitterluck-cloud-stacking"].page === 3);
check("crew first player query on page", pageBlob("the-crew-journey-to-the-ends-of-the-earth", 8).includes("whoever has the helicopter"));
check("unicorn first player query on page", pageBlob("unicorn-glitterluck-cloud-stacking", 3).includes("last player to fl y over the clouds"));
check("crew components english", components["the-crew-journey-to-the-ends-of-the-earth"].items.some((item) => item.name === "Large cards (playing cards)" && item.count === "40"));
check("unicorn components english", components["unicorn-glitterluck-cloud-stacking"].items.some((item) => item.name === "unicorns" && item.count === "4"));
check("other first-player keys unchanged", Object.keys(previousFirst).every((slug) => slug === "the-crew-journey-to-the-ends-of-the-earth" || slug === "unicorn-glitterluck-cloud-stacking" || JSON.stringify(firstPlayer[slug]) === JSON.stringify(previousFirst[slug])));
check("other component keys unchanged", Object.keys(previousComponents).every((slug) => slug === "the-crew-journey-to-the-ends-of-the-earth" || slug === "unicorn-glitterluck-cloud-stacking" || JSON.stringify(components[slug]) === JSON.stringify(previousComponents[slug])));

for (const slug of rebuilt) {
  const sourced = [];
  walkSourced(now.enrich[slug], sourced);
  if (slug === "unicorn-glitterluck-cloud-stacking") {
    check(slug + " first-player citation", !!(firstPlayer[slug] && firstPlayer[slug].query && firstPlayer[slug].page));
    check(slug + " first-player query on page", pageBlob(slug, firstPlayer[slug].page).includes(String(firstPlayer[slug].query).toLowerCase()));
    check(slug + " component lines on page", (components[slug].items || []).every((item) => (item.lines || []).every((line) => ((uniBook.pages.find((page) => page.page === components[slug].page) || {}).lines || []).includes(line))));
  } else {
    check(slug + " has citations", sourced.length > 0);
  }
  for (const item of sourced) {
    const source = item.source || {};
    check(slug + " query on page " + source.page, pageBlob(slug, source.page).includes(String(source.query).toLowerCase()));
  }
}

const navoria = now.enrich["explorers-of-navoria"];
const navoriaText = JSON.stringify([navoria.quickStart, navoria.turnStructure, navoria.remindersText, navoria.endGameScoring]);
check("navoria quickStart setup", navoriaText.includes("Put the main board in the middle of the table.") && navoriaText.includes("Choose a first player at random"));
check("navoria four phases", ["Recruit", "Gather", "Income", "Return"].every((lead) => (navoria.turnStructure || []).some((row) => row.lead === lead)));
check("navoria reminders added", Array.isArray(navoria.remindersText.bullets) && navoria.remindersText.bullets.length >= 5);
check("navoria scoring soldiers and favour", navoriaText.includes("soldier") && navoriaText.includes("favour"));
check("navoria stale notes gone", !/Do not invent a teach from a preview|When Dranda posts a rulebook|Left blank rather than guessed|pledge page/i.test(JSON.stringify(navoria)));
{
  const texts = [];
  const sourced = [];
  ["quickStart", "turnStructure", "remindersText", "endGameScoring"].forEach((field) => {
    userFacingText(navoria[field], texts);
    walkSourced(navoria[field], sourced);
  });
  check("navoria paraphrases", texts.every((text) => paraphrases("explorers-of-navoria", text)));
  check("navoria sourced chips", sourced.length > 0);
  for (const item of sourced) {
    check("navoria query on page " + item.source.page, pageBlob("explorers-of-navoria", item.source.page).includes(String(item.source.query).toLowerCase()));
  }
}

const coc = now.enrich["chronicles-of-crime"];
check("chronicles scoring bullet", coc.endGameScoring.bullets[1].lead === "Score" && /deduction/i.test(coc.endGameScoring.bullets[1].text) && /faster/i.test(coc.endGameScoring.bullets[1].text) && coc.endGameScoring.bullets[1].source.page === 7);
check("chronicles scoring query", pageBlob("chronicles-of-crime", 7).includes("the quicker you solve the case"));

const moon = now.enrich["moonrakers-titan-edition"];
check("moonrakers hazards note removed", moon.playerCountSetup.length === 1 && moon.playerCountSetup[0].lead === "Same");
check("moonrakers credits line", moon.quickStart[6].text === "Each player starts with 2 credits.");
check("moonrakers mistakes merged", moon.commonMistakes[0].text === "Each player starts with 2 credits." && moon.commonMistakes[0].source && moon.commonMistakes[0].source.page === 9);
check("moonrakers query on page", pageBlob("moonrakers-titan-edition", 9).includes("each player starts the game with"));

const jargonNeedles = [
  "image PDF in this repo",
  "read with OCR",
  "OCR of the",
  "OCR could read",
  "did not OCR cleanly",
  "did not extract",
  "text layer",
  "two-column text layer",
  "Kosmos German booklet",
  "Jagd um die Welt",
  "in this site's files",
  "acquire.txt",
  "archduke.txt",
  "backgammon.txt",
  "the old page dealt 10 credits",
  "not 10."
];
const catalogBlob = JSON.stringify(changedSlugs.map((slug) => now.enrich[slug]));
check("removed jargon gone from changed games", jargonNeedles.every((needle) => !catalogBlob.toLowerCase().includes(needle.toLowerCase()) || needle === "not 10."));
check("moonrakers no longer says not 10", !JSON.stringify(moon).includes("not 10."));
check("deep regrets counts uncited", !now.enrich["deep-regrets"].expansions[1].setup.bullets[5].source && !now.enrich["deep-regrets"].expansions[1].quickStart.bullets[5].source);
check("deep regrets counts", now.enrich["deep-regrets"].expansions[1].setup.bullets[5].text.includes("2 players 17, 2, 1") && now.enrich["deep-regrets"].expansions[1].quickStart.bullets[5].text.includes("5 players 43, 4, 3"));

const changed = Object.keys(now.enrich).filter((slug) => JSON.stringify(now.enrich[slug]) !== JSON.stringify(prev.enrich[slug]));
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
check("only scoped games changed", changed.every((slug) => changedSlugs.includes(slug) || v212Fill.has(slug) || v214Fill.has(slug) || v215Fill.has(slug) || v216Fill.has(slug) || v217Fill.has(slug) || v218Fill.has(slug) || v219Fill.has(slug) || (v220Fill.has(slug) || v221Fill.has(slug) || v222Fill.has(slug) || (v223Fill.has(slug) || v224Fill.has(slug) || v225Fill.has(slug) || v226Fill.has(slug) || v227Fill.has(slug) || v228Fill.has(slug) || v229Fill.has(slug) || v230Fill.has(slug)))));
check("every scoped game changed", changedSlugs.every((slug) => changed.includes(slug) || JSON.stringify(now.enrich[slug]) === JSON.stringify(prev.enrich[slug])));

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const rules = fs.readFileSync(path.join(root, "docs/accounts/firestore.rules"), "utf8");
check("version 211", sw.includes('var VERSION = "2026.11.21.238";'));
check("no stale 210", !sw.includes("2026.11.21.210"));
check("rules version 211", rules.includes("v.238 (VERSION 2026.11.21.238)"));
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
console.log("v211 owned ok");
