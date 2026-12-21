/* Batch 14 how-to-play videos. Run: node tests/check-videos-batch-14.mjs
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
    "slug": "trains",
    "url": "https://www.youtube.com/watch?v=jdaFC3Tom3c",
    "title": "Trains - How to Play",
    "channel": "TheTabletopTutor"
  },
  {
    "slug": "ghost-blitz",
    "url": "https://www.youtube.com/watch?v=-UciMDTNH4g",
    "title": "How to Play Ghost Blitz | Board Game Rules & Instructions",
    "channel": "Boardgaimz"
  },
  {
    "slug": "anomia",
    "url": "https://www.youtube.com/watch?v=MbdGIYy8dus",
    "title": "How to Play Anomia",
    "channel": "Anomia Press"
  },
  {
    "slug": "anomia-party-edition",
    "url": "https://www.youtube.com/watch?v=ZnJjYYc1Kyc",
    "title": "Anomia - Party Edition: Set up and How to Play [Party Board Game]",
    "channel": "The Comic Hunter"
  },
  {
    "slug": "bandu",
    "url": "https://www.youtube.com/watch?v=mMpKibx8duc",
    "title": "How To Play Bandu / Bausack",
    "channel": "Bower's Game Corner"
  },
  {
    "slug": "age-of-war",
    "url": "https://www.youtube.com/watch?v=fFUoTkvjpls",
    "title": "How to play Age of War",
    "channel": "The Board Meeting"
  },
  {
    "slug": "icecool2",
    "url": "https://www.youtube.com/watch?v=Zhl95bfPsdo",
    "title": "How to play ICE COOL 2",
    "channel": "Prague Golf & Games"
  },
  {
    "slug": "on-tour",
    "url": "https://www.youtube.com/watch?v=gZDBT96nhbY",
    "title": "On Tour: How To Play",
    "channel": "Girls' Game Shelf"
  },
  {
    "slug": "new-york-1901",
    "url": "https://www.youtube.com/watch?v=49W1sEg72-s",
    "title": "New York 1901 - How To Play",
    "channel": "Watch It Played"
  },
  {
    "slug": "hamster-roll",
    "url": "https://www.youtube.com/watch?v=pzwOOVnhCdw",
    "title": "Hamsterrolle: How to Play",
    "channel": "Just Play"
  },
  {
    "slug": "memoarrr",
    "url": "https://www.youtube.com/watch?v=WFVS97obBW0",
    "title": "How to Play MEMOARRR! Game",
    "channel": "Stay-At-Home Gamers"
  },
  {
    "slug": "5-minute-mystery",
    "url": "https://www.youtube.com/watch?v=uWqiy8i2L-M",
    "title": "How to Play 5-Minute Mystery",
    "channel": "The Board & Barrel"
  },
  {
    "slug": "mission-red-planet-second-third-edition",
    "url": "https://www.youtube.com/watch?v=_qRjFNiaK-8",
    "title": "Mission Red Planet - How to Play",
    "channel": "Board Game Essentials"
  },
  {
    "slug": "onirim-second-edition",
    "url": "https://www.youtube.com/watch?v=h_CLy5pS4j8",
    "title": "Onirim - Setup & How to Play",
    "channel": "MyklSkeleton"
  },
  {
    "slug": "fugitive",
    "url": "https://www.youtube.com/watch?v=O23Jssi2Q_w",
    "title": "How to Play - Fugitive",
    "channel": "Changeling Gaming How to Play"
  },
  {
    "slug": "kelp-shark-vs-octopus",
    "url": "https://www.youtube.com/watch?v=p8qOEC3KoAw",
    "title": "How to play Kelp - Shark vs Octopus | 2 player asymmetrical game | with designer Carl Robinson",
    "channel": "Wonderbow Games"
  },
  {
    "slug": "everdell-duo",
    "url": "https://www.youtube.com/watch?v=AzR4XRmryhQ",
    "title": "How to Play Everdell Duo in 10 Minutes",
    "channel": "The Dice Tower"
  },
  {
    "slug": "star-trek-catan",
    "url": "https://www.youtube.com/watch?v=tndxF5fHKDg",
    "title": "Star Trek Catan - How to Play",
    "channel": "Ozone Board Games"
  },
  {
    "slug": "cytosis-a-cell-biology-board-game",
    "url": "https://www.youtube.com/watch?v=DhFHikcJ8Bo",
    "title": "How To Play - Cytosis: A Cell Biology Board Game (by John Coveyou)",
    "channel": "Genius Games"
  },
  {
    "slug": "space-cadets-dice-duel",
    "url": "https://www.youtube.com/watch?v=D7Kg_0MEj4Y",
    "title": "Space Cadets Dice Duel Tutorial mp4",
    "channel": "Geoffrey Engelstein"
  },
  {
    "slug": "founding-fathers",
    "url": "https://www.youtube.com/watch?v=Uok4krBA9X8",
    "title": "Founding Fathers: How to Play - Part 1/2",
    "channel": "Just Play"
  },
  {
    "slug": "1812-the-invasion-of-canada",
    "url": "https://www.youtube.com/watch?v=XJpIyigTdpo",
    "title": "Harsh Rules  - Let's Learn How To Play: 1812 The Invasion of Canada",
    "channel": "Harsh Rules"
  },
  {
    "slug": "1754-conquest-the-french-and-indian-war",
    "url": "https://www.youtube.com/watch?v=dqafZVqUAEU",
    "title": "How to Play 1754 Conquest: The French and Indian War Rules School with the Game Boy Geek",
    "channel": "Game Boy Geek"
  },
  {
    "slug": "coraquest",
    "url": "https://www.youtube.com/watch?v=TzLi8IWmLKU",
    "title": "CoraQuest - How to play",
    "channel": "CoraQuest"
  },
  {
    "slug": "voyages",
    "url": "https://www.youtube.com/watch?v=QNYVTxk1HVM",
    "title": "Voyages Tutorial - How to Play",
    "channel": "HeroMuster"
  },
  {
    "slug": "mountain-goats",
    "url": "https://www.youtube.com/watch?v=agfwDGczoSQ",
    "title": "How to Play Mountain Goats In Under 4 Minutes!",
    "channel": "The Adventure Squad"
  },
  {
    "slug": "wild-space",
    "url": "https://www.youtube.com/watch?v=RiTTflZaX3w",
    "title": "WILD SPACE How to Play | Wild Space Board Game Tutorial | Pandasaurus Games",
    "channel": "Play The Game HQ"
  },
  {
    "slug": "wilmots-warehouse",
    "url": "https://www.youtube.com/watch?v=aIDl5suP_QE",
    "title": "How To Play Wilmot's Warehouse",
    "channel": "Shut Up & Sit Down"
  },
  {
    "slug": "snailed-it",
    "url": "https://www.youtube.com/watch?v=tO5XS-xkN9I",
    "title": "Snailed It! Board Game - How To Play | Learn the Rules in Minutes",
    "channel": "Tabletop Gaming Guild"
  },
  {
    "slug": "the-search-for-lost-species",
    "url": "https://www.youtube.com/watch?v=DCd6nXrjQpE",
    "title": "How to Play Search for The Lost Species (Rules School)",
    "channel": "Game Boy Geek"
  },
  {
    "slug": "new-bedford",
    "url": "https://www.youtube.com/watch?v=KTuT9KzATiQ",
    "title": "Overview and How to Play New Bedford Base Game",
    "channel": "ShoppingDragons"
  },
  {
    "slug": "co-second-chance",
    "url": "https://www.youtube.com/watch?v=xLmbKCUSWEs",
    "title": "CO2 Second Chance | HOW TO PLAY",
    "channel": "Bald & Bored Games"
  },
  {
    "slug": "after-the-empire",
    "url": "https://www.youtube.com/watch?v=qUNWEQ0VNFw",
    "title": "HOW TO PLAY: After the Empire",
    "channel": "Matenason's Menagerie"
  },
  {
    "slug": "roll-through-the-ages-the-bronze-age",
    "url": "https://www.youtube.com/watch?v=4pBI1_AUU20",
    "title": "How To Play Roll Through the Ages: The Bronze Age",
    "channel": "Board Game Museum"
  },
  {
    "slug": "sabika",
    "url": "https://www.youtube.com/watch?v=hdoFUurnHBw",
    "title": "How to play Sabika",
    "channel": "Ludonova · Editorial de juegos de mesa"
  },
  {
    "slug": "unlock-mystery-adventures-the-house-on-the-hill",
    "url": "https://www.youtube.com/watch?v=iYKBpd66Iwk",
    "title": "Unlock! Adventures - How to Play [Finish the mission on time!]",
    "channel": "Top TableTop"
  },
  {
    "slug": "a-gentle-rain",
    "url": "https://www.youtube.com/watch?v=O2bzhXTzZ98",
    "title": "Learn to Play Board Games : A Gentle Rain",
    "channel": "Thornrose Game Co."
  },
  {
    "slug": "grove-9-card-solitaire-game",
    "url": "https://www.youtube.com/watch?v=12l1Eo4HcX4",
    "title": "How To Play Grove! A Single Player 9 Card Solitare Game!",
    "channel": "The Adventure Squad"
  },
  {
    "slug": "orchard-9-card-solitaire-game",
    "url": "https://www.youtube.com/watch?v=fcFhptYQ8XU",
    "title": "Orchard 9 Card Solitaire Game - How to Play (Solo & Multiplayer)",
    "channel": "Meeple University"
  },
  {
    "slug": "love-letter",
    "url": "https://www.youtube.com/watch?v=WAiI7G3QdOU",
    "title": "How to Play Love Letter in 3 Minutes - The Rules Girl",
    "channel": "The Rules Girl"
  },
  {
    "slug": "sleeping-queens",
    "url": "https://www.youtube.com/watch?v=naqSF0075RU",
    "title": "How to play Sleeping Queens in 3 Minutes",
    "channel": "Tabletop Duo"
  },
  {
    "slug": "pente",
    "url": "https://www.youtube.com/watch?v=CyKjUXDe3Eg",
    "title": "How to Play Pente by Brian Hanna",
    "channel": "TheFreedmanCenterForDigitalScholarship"
  },
  {
    "slug": "monza",
    "url": "https://www.youtube.com/watch?v=4LJn6SYA2Bc",
    "title": "How to Play Monza | Easy Racing Board Game Rules",
    "channel": "GameRules Studio"
  },
  {
    "slug": "ghosts-of-christmas",
    "url": "https://www.youtube.com/watch?v=F1CyW_yiq0o",
    "title": "How To Play Ghosts of Christmas",
    "channel": "Board to Learn"
  },
  {
    "slug": "forbidden-jungle",
    "url": "https://www.youtube.com/watch?v=7LQ8RZGkok8",
    "title": "How to Play : Forbidden Jungle in 8 Minutes!",
    "channel": "Little Big Thumbs"
  },
  {
    "slug": "gobblet",
    "url": "https://www.youtube.com/watch?v=aSaAjQY8_b0",
    "title": "How To Play Gobblet",
    "channel": "Gather Together Games"
  },
  {
    "slug": "rat-a-tat-cat",
    "url": "https://www.youtube.com/watch?v=gY4AsbrQqB0",
    "title": "How to play \"Rat a Tat Cat\"",
    "channel": "DM Adventures"
  },
  {
    "slug": "kill-doctor-lucky",
    "url": "https://www.youtube.com/watch?v=IZQPIxYH-oc",
    "title": "How to Play Kill Doctor Lucky in Under 5 Minutes",
    "channel": "The Broad Games"
  },
  {
    "slug": "thats-not-a-hat-pop-culture",
    "url": "https://www.youtube.com/watch?v=uAC91HVUxJo",
    "title": "How To Play That's Not A Hat",
    "channel": "Ravensburger Games"
  },
  {
    "slug": "alibis",
    "url": "https://www.youtube.com/watch?v=WbNof8z4nxw",
    "title": "Alibis - How to play in 3 minutes!",
    "channel": "Allplay"
  },
  {
    "slug": "dragons-breath",
    "url": "https://www.youtube.com/watch?v=g5RcxY4ZCYc",
    "title": "HABA Dragon’s Breath (Instructions)",
    "channel": "HABA International"
  },
  {
    "slug": "cellulose-a-plant-cell-biology-game",
    "url": "https://www.youtube.com/watch?v=ZU9rwxFUww4",
    "title": "Cellulose : A Plant Cell Biology Game - How to play playing and learning about plants",
    "channel": "Meeple University"
  },
  {
    "slug": "nocturne",
    "url": "https://www.youtube.com/watch?v=cSxpyP3Mu6s",
    "title": "Nocturne | How To Play | Learn to Play in 7 Minutes!",
    "channel": "kovray"
  },
  {
    "slug": "the-flow-of-history",
    "url": "https://www.youtube.com/watch?v=OrhhGC4tL68",
    "title": "Flow of History - How to Play",
    "channel": "Gaming Rules!"
  },
  {
    "slug": "marabunta",
    "url": "https://www.youtube.com/watch?v=etZKNBDPYUc",
    "title": "How to play Marabunta",
    "channel": "Jay Shipinski"
  },
  {
    "slug": "sol-last-days-of-a-star",
    "url": "https://www.youtube.com/watch?v=RNskvQCEICM",
    "title": "Sol: Last Days of a Star - How to Play",
    "channel": "Elephant Laboratories"
  }
];

check("fifty to sixty videos", videos.length >= 50 && videos.length <= 60);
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
  const blob = JSON.stringify(game.howToPlayVideo).replace("John Coveyou", "");
  check(video.slug + " names no owner", !/\b(Cody|Zeek|Tim|John|Ryan|Andrew)\b/.test(blob));
  check(video.slug + " keeps its id", typeof game.bggId === "string" && game.bggId.length > 0);
}

const lairs = games.enrich.lairs;
check("lairs video unchanged", lairs && lairs.howToPlayVideo && lairs.howToPlayVideo.url === "https://www.youtube.com/watch?v=is5q61atCpo" && lairs.howToPlayVideo.title === "How To Setup and Play Lairs Board Game" && lairs.howToPlayVideo.channel === "How Board");

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
check("version 131", sw.includes('var VERSION = "2026.11.21.165";'));
check("no stale 128", !sw.includes("2026.11.21.128"));
check("origin guard", sw.includes("if (url.origin !== self.location.origin) return;"));

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("videos batch 14 ok");
