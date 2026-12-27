/* v.201: official English rulebooks and core sections for group games that have a live matching publisher PDF.
   node tests/check-v201-group-rulebooks.mjs */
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

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const open = html.indexOf(">", html.indexOf('<script id="games-json"')) + 1;
const games = JSON.parse(html.slice(open, html.indexOf("</script>", open)));
const prevHtml = execFileSync("git", ["show", "origin/main:index.html"], { cwd: root, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
const prevOpen = prevHtml.indexOf(">", prevHtml.indexOf('<script id="games-json"')) + 1;
const prev = JSON.parse(prevHtml.slice(prevOpen, prevHtml.indexOf("</script>", prevOpen)));
const manifest = JSON.parse(fs.readFileSync(path.join(root, "rulebooks/index/manifest.json"), "utf8"));
const firstPlayer = JSON.parse(fs.readFileSync(path.join(root, "first-player.json"), "utf8"));
const previousFirst = JSON.parse(execFileSync("git", ["show", "origin/main:first-player.json"], { cwd: root, encoding: "utf8" }));
const previousManifest = JSON.parse(execFileSync("git", ["show", "origin/main:rulebooks/index/manifest.json"], { cwd: root, encoding: "utf8" }));

const indexed = {};

const skipped = {
  "candy-land-bluey": "Hasbro's instructions site has no Candy Land Bluey Edition page, and the live classic Candy Land PDF is a different edition.",
  "the-lord-of-the-rings-fate-of-the-fellowship": "Z-Man Games returns HTTP 403, the Asmodee USA product page has no English PDF, and the live Asmodee CDN file is the Italian edition.",
  "paperback": "The catalog cover is the original Paperback edition. Fowers currently lists Paperback 10th Anniversary and does not host a live English PDF for the catalog edition.",
  "deep-sea-adventure": "Oink Games does not host a live English Deep Sea Adventure rulebook PDF.",
  "fuse": "Renegade hosts a live FUSE: Countdown PDF. The 2015 FUSE catalog edition has no live matching publisher PDF.",
  "botswana": "25th Century Games does not host a live English Botswana rulebook PDF.",
  "hardback": "Fowers Games does not host a live English Hardback rulebook PDF.",
  "timeline-events": "The catalog cover is the Dutch Timeline Evenementen edition. The live English Asmodee Timeline PDF is the Celebrities edition, which is a different game.",
  "voyages": "Postmark Games product and download pages do not expose a free live English Voyages PDF.",
  "butterfly-garden": "The catalog cover is the 2012 Korea Boardgames edition. The live Capstone PDF is the 2024 edition, which is a different edition.",
  "ingenious-travel-edition": "Fantasy Flight pages for Ingenious Travel return HTTP 403, and the standard Ingenious rules are a different catalog game.",
  "hamster-roll": "25th Century Games and Zoch do not host a live English Hamster Roll rulebook PDF.",
  "timeline-music-and-cinema": "The live English Asmodee Timeline PDF is the Celebrities edition, not the Music and Cinema catalog cover.",
  "new-bedford": "Greater Than Games does not host the 2016 retail New Bedford rulebook. Third-party copies are not publisher-hosted.",
  "founding-fathers": "Jolly Roger Games does not host a live English Founding Fathers PDF. Copies on rules reprint sites are not publisher-hosted.",
  "seaside": "Randolph and Hachette do not expose a live English Seaside rulebook PDF.",
  "kero": "Hurrican hosts a French Kero rules PDF. Guessed English publisher URLs return HTTP 404.",
  "the-flow-of-history": "Tasty Minstrel does not host a live English Flow of History PDF. BoardGameGeek and Tabletopia copies are not publisher-hosted.",
  "twixt": "No current publisher hosts a live English Twixt rulebook PDF for the catalog edition.",
  "xenon-profiteer": "Eagle-Gryphon's old rules download returns an HTML page rather than a PDF, and the product page does not expose a live rulebook file.",
  "gemblo": "No live official English Gemblo publisher PDF was found. Available files are other languages or third-party copies.",
  "forage-a-9-card-solitaire-game": "Side Room Games does not host a live English Forage rulebook PDF on the publisher or designer pages checked.",
  "unsurmountable": "Button Shy does not host a free live Unsurmountable rules PDF. The itch.io print-and-play file is a paid download.",
  "carnival-zombie-2nd-edition": "The catalog cover is Carnival Zombie 2nd Edition. No live second-edition English publisher PDF was found.",
  "new-world-a-carcassonne-game": "Rio Grande Games returns HTTP 403 for the New World rules PDF and the publisher site.",
  "mord-im-arosa": "Zoch does not currently host a live Mord im Arosa download. The English PDF on Studio Giochi is not the catalog publisher's hosted file.",
  "moving-wild": "Oink Games and Oink Games Europe do not host a live English Moving Wild rulebook PDF. The Europe product page marks the rulebook slot empty.",
  "aquamarine": "Postmark Games product pages do not expose a free live English Aquamarine PDF.",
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
  "matcha": "Grail Games does not host a live English Matcha rulebook PDF. The publisher site did not return a usable download.",
  "the-alpha": "Bicycle does not host a live English Alpha rulebook PDF on its product page.",
  "expedition-famous-explorers": "No live official English publisher PDF was found for Expedition: Famous Explorers.",
  "monza-20th-anniversary": "The HABA 20th Anniversary PDF host did not return a live file, and the current HABA CDN hosts classic Monza instructions instead.",
  "trophies": "Facade Games does not host a live Trophies rulebook PDF. The rules are printed on the tin.",
  "rum": "Perplext hosts a Rum rules image, not a live English PDF.",
  "bidder-up": "No live official English publisher PDF was found for Bidder Up.",
  "score-four": "Hasbro does not host a live Score Four instruction PDF. Connect 4 instructions are a different game.",
  "squire-for-hire-mystic-runes": "No live official English publisher PDF was found for Squire for Hire: Mystic Runes.",
  "win": "Perplext hosts a WIN rules image, not a live English PDF.",
  "boo": "No live official English publisher PDF was found for Boo.",
  "batik": "Gigamic hosts a live Batik rules PDF, but the rules text is French. The English lines on that sheet are copyright notes, not the rules.",
  "less-like-chess-but-less": "The publisher rules URL for Less Like Chess But Less returns HTTP 522, so no live English PDF is available.",
  "trigger": "Blue Orange's download-rules list does not include a Trigger PDF, and guessed Trigger PDF paths return HTML rather than a rules file.",
  "trivial-pursuit-world-of-harry-potter-ultimate-edition": "Hasbro does not host a live instruction PDF for this Harry Potter Trivial Pursuit edition.",
  "sow": "Perplext hosts a SOW rules image, not a live English PDF.",
  "meow": "IELLO and Cranio Creations do not currently host a live English Meow rulebook PDF. Third-party copies are not publisher-hosted.",
  "the-peach-festival": "Thundergryph's rulebooks page and Peach Festival product page do not host a live Peach Festival rulebook PDF.",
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
  "a-game-of-thrones-the-board-game-second-edition": "The Fantasy Flight Games site returns HTTP 403 for A Game of Thrones Second Edition.",
  "aeg-black-friday-black-box": "AEG returns HTTP 403, and the Black Friday Black Box is a bundled product with no single official English rulebook PDF.",
  "arkham-horror": "The Fantasy Flight Games CDN returns HTTP 403 for the 2005 Arkham Horror rulebook.",
  "chaos-in-the-old-world": "The Fantasy Flight Games site returns HTTP 403 for Chaos in the Old World.",
  "coffee-rush": "The catalog cover is the 2023 Coffee Rush edition. The live English publisher PDFs are Coffee Rush Winter, which is a different edition.",
  "colt-express-big-box": "Ludonaute hosts separate English PDFs for the Colt Express base game and the Big Box expansions. There is no single combined Big Box rulebook for this catalog edition.",
  "coup": "Indie Boards and Cards hosts a Coup product page and a how-to video. No standalone official English Coup PDF is hosted on the publisher site.",
  "doomlings": "The catalog cover is the classic Doomlings box. The publisher how-to-play page currently links the 2026 Remastered rules PDF, which is a different edition.",
  "gloomhaven": "The catalog cover is the 2017 Gloomhaven edition. Cephalofair currently links the 2025 second-edition rulebook, which is a different edition.",
  "gloomhaven-jaws-of-the-lion": "The Cephalofair Jaws of the Lion rules page does not expose a live downloadable English PDF.",
  "inis": "Matagot does not host a direct standalone English Inis rulebook PDF on its product page. Third-party copies are not publisher-hosted.",
  "mage-knight-board-game": "The catalog cover is the 2011 Mage Knight edition. The live WizKids PDF is the Ultimate Edition, and the 2012 original rulebook URL returns HTTP 500.",
  "monopoly-deal-no-mercy": "Hasbro does not host a live instruction PDF for Monopoly Deal No Mercy.",
  "monsters-and-the-things-that-destroy-them-the-dark": "The Dark edition is sold as a paid print-and-play product. No free official English publisher PDF is hosted.",
  "motif": "The publisher hosts Motif rules as an HTML page, not a live English PDF.",
  "one-page-expedition": "One Page Expedition is a paid download. No free official English publisher PDF is hosted.",
  "pax-pamir": "The catalog cover is the 2015 first edition. The live Wehrlegig PDF is Pax Pamir Second Edition, which is a different catalog entry.",
  "pirouette-figure-skating-solitaire-game": "Weighted Dice Games does not host a live English Pirouette rulebook PDF.",
  "shadow-agents": "No live official English publisher PDF was found for Shadow Agents.",
  "smash-up-10th-anniversary": "AEG returns HTTP 403, and the Smash Up 10th Anniversary rules are published as a web page rather than a standalone English publisher PDF.",
  "stroganov-big-box": "Game Brewer does not host a single live English publisher PDF covering the Stroganov Big Box catalog edition.",
  "tang-garden-big-box": "Thundergryph hosts the base Tang Garden rulebook PDF. The Big Box uses a physical Rules Compendium, and no live Big Box English PDF was found.",
  "the-book-of-classic-board-games": "The Book of Classic Board Games is a Klutz physical compilation. Klutz does not host a live English publisher rulebook PDF for that book.",
  "the-lord-of-the-rings": "The Fantasy Flight Games site returns HTTP 403 for The Lord of the Rings board game.",
  "war-of-the-ring-second-edition": "The Ares Games download for War of the Ring Second Edition returns HTTP 403.",
  "warhammer-underworlds-shadespire": "Games Workshop returns HTTP 403, and no live official English Shadespire rulebook PDF was available.",
  "wordsense": "ThinkFun returns HTTP 403, and no live English WordSense rulebook PDF was available for this legacy catalog entry.",
  "zoo-vadis": "Bitewing Games does not host a live English Zoo Vadis rulebook PDF. Retailer and fan copies are not publisher-hosted."
};

const pendingGroup = Object.keys(games.enrich).filter((slug) => {
  const game = games.enrich[slug];
  return game && game.group === true && ((!game.rulebook) || game.rulesStatus === "pending");
});

check("no qualifying pending group game had a live matching publisher PDF", Object.keys(indexed).length === 0);
check("every remaining pending group game is listed as skipped", pendingGroup.every((slug) => Object.prototype.hasOwnProperty.call(skipped, slug)));
check("skipped list matches the pending group queue", pendingGroup.length === Object.keys(skipped).length);

for (const [slug, reason] of Object.entries(skipped)) {
  const game = games.enrich[slug];
  check(slug + " stays group", !!(game && game.group === true));
  check(slug + " stays pending or without a rulebook", !!(game && ((!game.rulebook) || game.rulesStatus === "pending")));
  check(slug + " stays unindexed", !fs.existsSync(path.join(root, "rulebooks/index", slug + ".json")));
  check(slug + " stays out of the manifest", !(manifest.games || []).includes(slug));
  check(slug + " skip reason recorded", typeof reason === "string" && reason.length > 40);
  check(slug + " catalog unchanged", JSON.stringify(games.enrich[slug]) === JSON.stringify(prev.enrich[slug]));
}

const changed = Object.keys(games.enrich).filter((slug) => JSON.stringify(games.enrich[slug]) !== JSON.stringify(prev.enrich[slug]));
check("catalog enrich unchanged", changed.length === 0);
check("names unchanged", JSON.stringify(games.names) === JSON.stringify(prev.names));
check("owners unchanged", JSON.stringify(games.ownersByBggId) === JSON.stringify(prev.ownersByBggId));
check("manifest unchanged", JSON.stringify(manifest) === JSON.stringify(previousManifest));
check("first-player unchanged", JSON.stringify(firstPlayer) === JSON.stringify(previousFirst));
check("first-player keys stay sorted", JSON.stringify(Object.keys(firstPlayer)) === JSON.stringify(Object.keys(firstPlayer).slice().sort()));
check("pre-existing manifest entries kept", (previousManifest.games || []).every((slug) => (manifest.games || []).includes(slug)));

const pending = execFileSync("git", ["diff", "--name-only", "origin/main"], { cwd: root, encoding: "utf8" }).split("\n");
const untracked = execFileSync("git", ["ls-files", "--others", "--exclude-standard"], { cwd: root, encoding: "utf8" }).split("\n");
check("no pdf in this change", [...pending, ...untracked].every((name) => !name.toLowerCase().endsWith(".pdf")));
check("no zip in this change", [...pending, ...untracked].every((name) => !name.toLowerCase().endsWith(".zip")));

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const rules = fs.readFileSync(path.join(root, "docs/accounts/firestore.rules"), "utf8");
check("version 201", sw.includes('var VERSION = "2026.11.21.201";'));
check("no stale 200", !sw.includes("2026.11.21.200"));
check("rules version 201", rules.includes("v.201 (VERSION 2026.11.21.201)"));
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
console.log("v201 group rulebooks ok (" + Object.keys(indexed).length + " indexed, " + Object.keys(skipped).length + " skipped)");
