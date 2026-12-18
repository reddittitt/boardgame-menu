/* Batch 15 how-to-play videos. Run: node tests/check-videos-batch-15.mjs
   This file does not contact YouTube. Titles and channels were confirmed
   with oEmbed before they were written into the catalog. */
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

const videos = [
  {
    "slug": "for-northwood-a-solo-trick-taking-game",
    "url": "https://www.youtube.com/watch?v=6VsdD6qfFrk",
    "title": "How to play For Northwood! (a solo trick taking game) - Curious Lynx Games",
    "channel": "Curious Lynx Games"
  },
  {
    "slug": "timeline-music-and-cinema",
    "url": "https://www.youtube.com/watch?v=GwGWo1dP9B0",
    "title": "Timeline: Music and Cinema: Tutorial",
    "channel": "LeunameGames"
  },
  {
    "slug": "twixt",
    "url": "https://www.youtube.com/watch?v=dIyuVS3xRQ0",
    "title": "How to play Twixt",
    "channel": "Triple S Games"
  },
  {
    "slug": "gemblo",
    "url": "https://www.youtube.com/watch?v=2H-wADe2q_Y",
    "title": "How to play Gemblo",
    "channel": "Triple S Games"
  },
  {
    "slug": "mord-im-arosa",
    "url": "https://www.youtube.com/watch?v=kRJ1BbgLFo4",
    "title": "How to Play: Mord im Arosa",
    "channel": "Lion Rampant"
  },
  {
    "slug": "santorini-new-york",
    "url": "https://www.youtube.com/watch?v=4CexQTk8sGw",
    "title": "How to Play Santorini: New York from Spin Master Games",
    "channel": "Spin Master Games"
  },
  {
    "slug": "wok-star",
    "url": "https://www.youtube.com/watch?v=9brdHDMb-ao",
    "title": "Wok Star instructions",
    "channel": "Tim Fowers"
  },
  {
    "slug": "ragnarocks",
    "url": "https://www.youtube.com/watch?v=jMuozT9gn3s",
    "title": "Summoning the Gods: How to Play Ragnarocks",
    "channel": "Cardboard Coalition"
  },
  {
    "slug": "fiction",
    "url": "https://www.youtube.com/watch?v=t3ZXL-1n14o",
    "title": "Fiction - How To Play",
    "channel": "Watch It Played"
  },
  {
    "slug": "ai-space-puzzle",
    "url": "https://www.youtube.com/watch?v=L7yKHNrG9-g",
    "title": "AI Space Puzzle - How To Play",
    "channel": "Watch It Played"
  },
  {
    "slug": "avant-carde",
    "url": "https://www.youtube.com/watch?v=3EO76TfZ6Wg",
    "title": "Avant Carde | How To Play | Learn to Play in 5 Minutes!",
    "channel": "kovray"
  },
  {
    "slug": "suspend",
    "url": "https://www.youtube.com/watch?v=tTJ9KMdaO-k",
    "title": "Suspend - How to Play",
    "channel": "Marbles The Brain Store"
  },
  {
    "slug": "psychic-pizza-deliverers-go-to-the-ghost-town",
    "url": "https://www.youtube.com/watch?v=-F9AQhP4TWg",
    "title": "How To Play Psychic Pizza Deliverers Go to the Ghost Town",
    "channel": "Board to Learn"
  },
  {
    "slug": "braintopia",
    "url": "https://www.youtube.com/watch?v=sRUnJQ51NTo",
    "title": "Braintopia | How to Play",
    "channel": "Asmodee Canada"
  },
  {
    "slug": "bugs-in-the-kitchen",
    "url": "https://www.youtube.com/watch?v=pHey4VEx9-E",
    "title": "Bugs in the Kitchen: How to Play & Pay Through",
    "channel": "David Niecikowski, PhD"
  },
  {
    "slug": "squire-for-hire",
    "url": "https://www.youtube.com/watch?v=saRkEUsUN9g",
    "title": "Squire for Hire How to Play",
    "channel": "Jon Merchant"
  },
  {
    "slug": "expedition-famous-explorers",
    "url": "https://www.youtube.com/watch?v=14gwe7Um2Ow",
    "title": "Expedition: Famous Explorers - How To Play",
    "channel": "CoolStuffInc"
  },
  {
    "slug": "shh",
    "url": "https://www.youtube.com/watch?v=d0PyLcrPfjY",
    "title": "SHH Rules - Pack O Game™",
    "channel": "Perplext™"
  },
  {
    "slug": "forbidden-bridge",
    "url": "https://www.youtube.com/watch?v=tdbSaqxL2ms",
    "title": "Forbidden Bridge - How To Play",
    "channel": "The Board Game Evolution"
  },
  {
    "slug": "the-alpha",
    "url": "https://www.youtube.com/watch?v=hoB6EoMm3cQ",
    "title": "How to Play The Alpha - A Light Strategy Game By Bicycle",
    "channel": "Bicycle Cards"
  },
  {
    "slug": "nut",
    "url": "https://www.youtube.com/watch?v=u3EYvckUCPg",
    "title": "NUT How To Play",
    "channel": "Shuffle Up and Deal"
  },
  {
    "slug": "hollywood-1947",
    "url": "https://www.youtube.com/watch?v=dl7FTHY1dTQ",
    "title": "How to Play Hollywood 1947",
    "channel": "Bitewing Games"
  },
  {
    "slug": "tetrarchia",
    "url": "https://www.youtube.com/watch?v=ua6EK1UVxRc",
    "title": "How to play –  Tetrarchia by @DracoIdeas Editorial",
    "channel": "GMS Magazine - Role Playing Games"
  },
  {
    "slug": "slide-quest",
    "url": "https://www.youtube.com/watch?v=fJRL7wf9itM",
    "title": "How To Play The Game Slide Quest Board Game",
    "channel": "Lucky Penny Shop"
  },
  {
    "slug": "loopin-chewie",
    "url": "https://www.youtube.com/watch?v=6UaORfYc1fU",
    "title": "How To Play The Game Loopin' Chewie Game, Star Wars \"The Force Awakens\"",
    "channel": "Lucky Penny Shop"
  },
  {
    "slug": "kalah",
    "url": "https://www.youtube.com/watch?v=9v3hN0FC14U",
    "title": "How to Play Kalah (Mancala) | Tutorial | OpenGames",
    "channel": "OpenGames VIP"
  },
  {
    "slug": "bear-raid",
    "url": "https://www.youtube.com/watch?v=zzSwjBtro_g",
    "title": "Bear Raid - 4p Teaching & Play-through by Heavy Cardboard",
    "channel": "Heavy Cardboard"
  },
  {
    "slug": "whale-riders",
    "url": "https://www.youtube.com/watch?v=fJe3i1S8wRI",
    "title": "Whale Riders: The Card Game How To Play",
    "channel": "Shuffle Up and Deal"
  },
  {
    "slug": "moving-wild",
    "url": "https://www.youtube.com/watch?v=6x406leWayg",
    "title": "Zuuli (aka Moving Wild) How To Play",
    "channel": "Shuffle Up and Deal"
  },
  {
    "slug": "liberty-or-death-the-american-insurrection",
    "url": "https://www.youtube.com/watch?v=A2PpkYsWe2E",
    "title": "How to play Liberty or Death: The American Insurrection (COIN #5) (Revolutionary War) board game",
    "channel": "Board Game Network"
  },
  {
    "slug": "doomtown-reloaded",
    "url": "https://www.youtube.com/watch?v=vlbXgbtuFw0",
    "title": "Doomtown: Reloaded Tutorial",
    "channel": "Out of Space Games"
  },
  {
    "slug": "pericles-the-peloponnesian-wars",
    "url": "https://www.youtube.com/watch?v=KynXac71pCk",
    "title": "Pericles Tutorial",
    "channel": "GMTGames"
  },
  {
    "slug": "frogriders",
    "url": "https://www.youtube.com/watch?v=Qmg1tVhLCEM",
    "title": "Stronghold games Frogriders rules explanation in about 5 minutes.",
    "channel": "Anthony Cholag"
  },
  {
    "slug": "clue-treachery-at-tudor-mansion",
    "url": "https://www.youtube.com/watch?v=qWXol2dLh8w",
    "title": "How To Play Clue Treachery At Tudor Mansion in 3 minutes (Cluedo Treachery At Tudor Mansion)",
    "channel": "Tabletop Duo"
  },
  {
    "slug": "nevsky-teutons-and-rus-in-collision-1240-1242",
    "url": "https://www.youtube.com/watch?v=CgjjNBin5Uw",
    "title": "Nevsky [How to play] (Levy and Campaign Series, GMT Games, 2019)",
    "channel": "Wise Guy History"
  },
  {
    "slug": "forage-a-9-card-solitaire-game",
    "url": "https://www.youtube.com/watch?v=TReZ7Rp8iRY",
    "title": "How To Play Forage! A Single Player 9 Card Solitaire Game!",
    "channel": "The Adventure Squad"
  },
  {
    "slug": "pick-a-pepper",
    "url": "https://www.youtube.com/watch?v=7AVdwwA2PWs",
    "title": "Pick-a-Pepper How To Play",
    "channel": "Shuffle Up and Deal"
  },
  {
    "slug": "dont-l-l-a-m-a-dice",
    "url": "https://www.youtube.com/watch?v=F-l-7QLvjro",
    "title": "Don't L.L.A.M.A. Dice: How to Play & Play Through",
    "channel": "David Niecikowski, PhD"
  },
  {
    "slug": "bamboleo",
    "url": "https://www.youtube.com/watch?v=8a_hHzzozFg",
    "title": "Bamboleo Balancing Board Game by Zoch - How to Play",
    "channel": "Lucky Penny Shop"
  },
  {
    "slug": "itchy-feet-the-travel-game",
    "url": "https://www.youtube.com/watch?v=DJ58KA3weLs",
    "title": "How To Play Itchy Feet The Travel Game",
    "channel": "Ginger Fox"
  },
  {
    "slug": "going-going-gone",
    "url": "https://www.youtube.com/watch?v=TBvCbjGCpCI",
    "title": "How to play Going, Going, Gone! The Card Game: Gameplay Video",
    "channel": "Laurence King Publishing"
  },
  {
    "slug": "match-of-the-century",
    "url": "https://www.youtube.com/watch?v=0uAM6jGtQJs",
    "title": "Match of the Century How To Play",
    "channel": "Shuffle Up and Deal"
  },
  {
    "slug": "coup",
    "url": "https://www.youtube.com/watch?v=a8bY3zI9FL4",
    "title": "How to Play Coup",
    "channel": "Geek & Sundry"
  },
  {
    "slug": "wavelength",
    "url": "https://www.youtube.com/watch?v=MR_ughqNorg",
    "title": "Wavelength Board Game - How to Play",
    "channel": "Meeple University"
  },
  {
    "slug": "checkers",
    "url": "https://www.youtube.com/watch?v=MOW9k_C4vFU",
    "title": "How to Play Checkers",
    "channel": "wikiHow"
  },
  {
    "slug": "jenga-maker",
    "url": "https://www.youtube.com/watch?v=uF3doFFC3Ro",
    "title": "How to play Jenga Maker",
    "channel": "Triple S Games"
  },
  {
    "slug": "ticket-to-ride-legacy-legends-of-the-west",
    "url": "https://www.youtube.com/watch?v=0lA8dh5veVE",
    "title": "Ticket To Ride Legacy: Legends Of The West - How To Play",
    "channel": "Watch It Played"
  },
  {
    "slug": "race-to-the-treasure",
    "url": "https://www.youtube.com/watch?v=tnoZeJEvjRQ",
    "title": "How to Play Race to the Treasure",
    "channel": "Game Like A Mother"
  },
  {
    "slug": "true-colors",
    "url": "https://www.youtube.com/watch?v=CurkGo3dgNo",
    "title": "How to Play True Colors in 3 Minutes - The Rules Girl",
    "channel": "The Dice Tower"
  },
  {
    "slug": "trophies",
    "url": "https://www.youtube.com/watch?v=khZlwic8d_4",
    "title": "How to Play • Trophies • A light hearted party game for 2-30",
    "channel": "Bored Game Company"
  },
  {
    "slug": "win",
    "url": "https://www.youtube.com/watch?v=W_gTAvkY3do",
    "title": "WIN Rules - Pack O Game™",
    "channel": "Perplext™"
  },
  {
    "slug": "iota",
    "url": "https://www.youtube.com/watch?v=UUHs1ctvCJ0",
    "title": "Learning Games with Labyrinth: Iota",
    "channel": "Labyrinth Games & Puzzles"
  },
  {
    "slug": "sequoia",
    "url": "https://www.youtube.com/watch?v=7OXqe7yKEC0",
    "title": "How to play Sequoia",
    "channel": "Plumpy Thimble"
  },
  {
    "slug": "clue-junior-the-case-of-the-broken-toy",
    "url": "https://www.youtube.com/watch?v=4lqFzFKHcJc",
    "title": "How to play Clue Junior Broken Toy setup board game AmassGames #tabletop #hasbro #kids #cluedo",
    "channel": "AmassGames"
  },
  {
    "slug": "butterfly-garden",
    "url": "https://www.youtube.com/watch?v=knpc53lT3lg",
    "title": "Butterfly Garden - 2 Player How to Play",
    "channel": "Merry Married Meeples"
  }
];

check("fifty five to sixty five videos", videos.length >= 55 && videos.length <= 65);
const seen = new Set();
for (const video of videos) {
  check(video.slug + " unique", !seen.has(video.slug));
  seen.add(video.slug);
  const game = games.enrich[video.slug];
  check(video.slug + " exists", !!game);
  if (!game) continue;
  check(video.slug + " stays a group game", game.group === true && game.mine !== true);
  check(video.slug + " url", game.howToPlayVideo && game.howToPlayVideo.url === video.url);
  check(video.slug + " title", game.howToPlayVideo && game.howToPlayVideo.title === video.title);
  check(video.slug + " channel", game.howToPlayVideo && game.howToPlayVideo.channel === video.channel);
  const blob = JSON.stringify(game.howToPlayVideo).replace("Tim Fowers", "");
  check(video.slug + " names no owner", !/\b(Cody|Zeek|Tim|John|Ryan|Andrew)\b/.test(blob));
  check(video.slug + " keeps its id", typeof game.bggId === "string" && game.bggId.length > 0);
}

const lairs = games.enrich.lairs;
check("lairs video unchanged", lairs && lairs.howToPlayVideo && lairs.howToPlayVideo.url === "https://www.youtube.com/watch?v=is5q61atCpo" && lairs.howToPlayVideo.title === "How To Setup and Play Lairs Board Game" && lairs.howToPlayVideo.channel === "How Board");

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
check("version 129", sw.includes('var VERSION = "2026.11.21.130";'));
check("no stale 129", !sw.includes("2026.11.21.129"));
check("origin guard", sw.includes("if (url.origin !== self.location.origin) return;"));

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("videos batch 15 ok");
