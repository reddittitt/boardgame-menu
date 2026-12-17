/* Batch 13 how-to-play videos. Run: node tests/check-videos-batch-13.mjs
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
    "slug": "camel-up-second-edition",
    "url": "https://www.youtube.com/watch?v=5oX4Q7AcpxQ",
    "title": "Camel Up (Second Edition) - How to Play. A Board Game Tutorial",
    "channel": "Meeple University"
  },
  {
    "slug": "tichu",
    "url": "https://www.youtube.com/watch?v=U8DdxX1xYp4",
    "title": "How to play TICHU card game (official rules, instructions and gameplay) | Spielregeln TV",
    "channel": "SPIELREGELN TV"
  },
  {
    "slug": "hey-thats-my-fish",
    "url": "https://www.youtube.com/watch?v=w80iJHZmMNc",
    "title": "Hey That's My Fish! - How To Play",
    "channel": "Cat House Gaming"
  },
  {
    "slug": "zooloretto",
    "url": "https://www.youtube.com/watch?v=aD9xsq4xtNI",
    "title": "Zooloretto Board Game – How to Play & Setup (CONCISE easy to understand rules!)",
    "channel": "Meeple University"
  },
  {
    "slug": "meeple-circus",
    "url": "https://www.youtube.com/watch?v=OBrU_gU0ZgQ",
    "title": "Meeple Circus Board Game - How to play - Rules by Board Game Bangers",
    "channel": "Bangers Project"
  },
  {
    "slug": "outfoxed",
    "url": "https://www.youtube.com/watch?v=hCZSE8IOlkE",
    "title": "How to Play Outfoxed!",
    "channel": "Game Like A Mother"
  },
  {
    "slug": "pictures",
    "url": "https://www.youtube.com/watch?v=oNOQOhsoh40",
    "title": "How to play Pictures by PD-Verlag / Rio Grande Games",
    "channel": "Zia Comics"
  },
  {
    "slug": "dixit-odyssey",
    "url": "https://www.youtube.com/watch?v=0h6jWmxbIWg",
    "title": "Dixit Odyssey - How to Play [Fantasy and imagination!]",
    "channel": "Top TableTop"
  },
  {
    "slug": "smash-up",
    "url": "https://www.youtube.com/watch?v=halE5b4v0bo",
    "title": "How to Play Smash Up in 3 Minutes - The Rules Girl",
    "channel": "The Rules Girl"
  },
  {
    "slug": "red7",
    "url": "https://www.youtube.com/watch?v=vlE5dmUoLxA",
    "title": "How to Play Red7",
    "channel": "Game Like A Mother"
  },
  {
    "slug": "kanagawa",
    "url": "https://www.youtube.com/watch?v=l22t-3Shspk",
    "title": "How to Play Kanagawa by IELLO",
    "channel": "Zia Comics"
  },
  {
    "slug": "mr-jack",
    "url": "https://www.youtube.com/watch?v=F1iIF0k18-k",
    "title": "How To Play: MR. JACK by Hurrican",
    "channel": "Learn This Game"
  },
  {
    "slug": "carcassonne-the-castle",
    "url": "https://www.youtube.com/watch?v=xpD17aGx96Q",
    "title": "Carcassonne The Castle Tutorial",
    "channel": "Kevin Baker"
  },
  {
    "slug": "agricola-all-creatures-big-and-small",
    "url": "https://www.youtube.com/watch?v=elINO3CzPyA",
    "title": "How to Play - Agricola All Creatures Big and Small",
    "channel": "Board Simple"
  },
  {
    "slug": "twice-as-clever",
    "url": "https://www.youtube.com/watch?v=UR1Z7KUm2VI",
    "title": "How To Play Twice As Clever! (Part 2 of the Clever Series)",
    "channel": "The Adventure Squad"
  },
  {
    "slug": "notre-dame",
    "url": "https://www.youtube.com/watch?v=xzQziYL89ec",
    "title": "Notre Dame: How to Play",
    "channel": "Just Play"
  },
  {
    "slug": "shadows-over-camelot",
    "url": "https://www.youtube.com/watch?v=wqMi3c9qanM",
    "title": "How to Play: Shadows Over Camelot",
    "channel": "Q and A Gaming"
  },
  {
    "slug": "medici",
    "url": "https://www.youtube.com/watch?v=ch1Yj_5hL6k",
    "title": "Medici: How to Play",
    "channel": "Just Play"
  },
  {
    "slug": "el-grande",
    "url": "https://www.youtube.com/watch?v=SXjL7mLqMtI",
    "title": "HOW TO PLAY El Grande (Hans im Glück) | Video Rulebook",
    "channel": "Cardboard Stacker"
  },
  {
    "slug": "tigris-and-euphrates",
    "url": "https://www.youtube.com/watch?v=0vuJBpGK6MQ",
    "title": "How to play Tigris & Euphrates in 10 minutes",
    "channel": "Teach The Table"
  },
  {
    "slug": "fuse",
    "url": "https://www.youtube.com/watch?v=timUyNk2s2A",
    "title": "How to Play Fuse (Rules School) with the Game Boy Geek",
    "channel": "Game Boy Geek"
  },
  {
    "slug": "paperback",
    "url": "https://www.youtube.com/watch?v=fTgyMtyZ158",
    "title": "How to Play Paperback Card Game - A Comprehensive Guide",
    "channel": "Board Game Empire"
  },
  {
    "slug": "hardback",
    "url": "https://www.youtube.com/watch?v=1nor9ybOHJo",
    "title": "Hardback - Learn to Play in 5 Minutes!",
    "channel": "Peace Love & Games"
  },
  {
    "slug": "ito",
    "url": "https://www.youtube.com/watch?v=4Vo1kUkSjII",
    "title": "ito - How to Play. A Board Game Tutorial, Including Other Mode.",
    "channel": "Meeple University"
  },
  {
    "slug": "disney-villainous-the-worst-takes-it-all",
    "url": "https://www.youtube.com/watch?v=8wdvXKRfoPI",
    "title": "Villainous (Disney) - How To Play",
    "channel": "Watch It Played"
  },
  {
    "slug": "worlds-fair-1893",
    "url": "https://www.youtube.com/watch?v=Ql19PrWpyr0",
    "title": "How to Play World's Fair 1893 (Rules School) with the Game Boy Geek",
    "channel": "Game Boy Geek"
  },
  {
    "slug": "archaeology-the-new-expedition",
    "url": "https://www.youtube.com/watch?v=XYikUH1YP0U",
    "title": "How to Play Archaeology: The New Expedition | Complete Card Game Rules Explained",
    "channel": "Tabletop Gaming Guild"
  },
  {
    "slug": "rivals-for-catan",
    "url": "https://www.youtube.com/watch?v=etiR7CwatF8",
    "title": "The Rivals For Catan - Learn to Play",
    "channel": "thesettlersofcatan"
  },
  {
    "slug": "mint-works",
    "url": "https://www.youtube.com/watch?v=CjQnbiOW1cA",
    "title": "Mint Works - Setup & How to Play",
    "channel": "MyklSkeleton"
  },
  {
    "slug": "oh-my-goods",
    "url": "https://www.youtube.com/watch?v=C-RUce3m1YY",
    "title": "Oh My Goods! Board Game – How to Play & Setup (CONCISE rules, drop the rulebook📖)",
    "channel": "Meeple University"
  },
  {
    "slug": "cockroach-poker-royal",
    "url": "https://www.youtube.com/watch?v=bNKTnmNWqTY",
    "title": "How To Play Cockroach Poker Royal In Three Minutes",
    "channel": "JonMatched"
  },
  {
    "slug": "botswana",
    "url": "https://www.youtube.com/watch?v=LHyaZ0uxp68",
    "title": "How to Play Botswana in Under 4 Minutes (25th Century Games)",
    "channel": "One Board Family"
  },
  {
    "slug": "western-legends",
    "url": "https://www.youtube.com/watch?v=yBI2rjeCris",
    "title": "Western Legends - How to Play",
    "channel": "Kolossal Games"
  },
  {
    "slug": "freedom-the-underground-railroad",
    "url": "https://www.youtube.com/watch?v=i9ejwxskwWo",
    "title": "Freedom the Underground Railroad: How to Play",
    "channel": "Just Play"
  },
  {
    "slug": "sekigahara-the-unification-of-japan",
    "url": "https://www.youtube.com/watch?v=GcZ0nK6kpQQ",
    "title": "Sekigahara - How To Play",
    "channel": "Watch It Played"
  },
  {
    "slug": "the-lord-of-the-rings-fate-of-the-fellowship",
    "url": "https://www.youtube.com/watch?v=OhCfFQVlT7M",
    "title": "The Lord Of The Rings: Fate Of The Fellowship - How To Play",
    "channel": "Watch It Played"
  },
  {
    "slug": "tainted-grail-the-fall-of-avalon",
    "url": "https://www.youtube.com/watch?v=Vm2EWim3uUk",
    "title": "Tainted Grail : How-to-Play Tutorial video by Gaming Rules!",
    "channel": "Gaming Rules!"
  },
  {
    "slug": "mombasa",
    "url": "https://www.youtube.com/watch?v=6AJjFMDZSI8",
    "title": "Mombasa board game - How to play Video - Peaky Boardgamer",
    "channel": "Peaky Boardgamer"
  },
  {
    "slug": "the-7th-citadel",
    "url": "https://www.youtube.com/watch?v=S6P2vvP5Qqg",
    "title": "The 7th Citadel – Rules overview",
    "channel": "seriouspoulp"
  },
  {
    "slug": "vinhos",
    "url": "https://www.youtube.com/watch?v=VoX0FLDtPBM",
    "title": "Gaming Rules! - Vinhos How to Play",
    "channel": "Gaming Rules!"
  },
  {
    "slug": "the-lord-of-the-rings-the-card-game",
    "url": "https://www.youtube.com/watch?v=80gFPirxZA0",
    "title": "Lord Of The Rings LCG - How to Play",
    "channel": "Watch It Played"
  },
  {
    "slug": "pictomania-second-edition",
    "url": "https://www.youtube.com/watch?v=7gJHfXujXiY",
    "title": "How to Play Pictomania! (Official Rules)",
    "channel": "Czech Games Edition"
  },
  {
    "slug": "clever-cubed",
    "url": "https://www.youtube.com/watch?v=2G8vAvvaOX8",
    "title": "How To Play Clever Cubed in 10 minutes! (Part 3 of 4)",
    "channel": "The Adventure Squad"
  },
  {
    "slug": "survive-escape-from-atlantis",
    "url": "https://www.youtube.com/watch?v=3zC7Angi36Y",
    "title": "How to Play Survive: Escape from Atlantis [Rules & Strategy]  |  Discover Board Games",
    "channel": "Discover Board Games"
  },
  {
    "slug": "a-fake-artist-goes-to-new-york",
    "url": "https://www.youtube.com/watch?v=fs1dzgp3zvQ",
    "title": "How to Play A Fake Artist Goes to New York | Party Game Rules",
    "channel": "GameRules Studio"
  },
  {
    "slug": "the-lord-of-the-rings-the-confrontation",
    "url": "https://www.youtube.com/watch?v=yYCzuhzbSbc",
    "title": "How to Play The Lord of the Rings: The Confrontation | Rules in a Moment | BoardLive",
    "channel": "보드라이브 BoardLiveGame"
  },
  {
    "slug": "blackout-hong-kong",
    "url": "https://www.youtube.com/watch?v=dnoON7H0zP8",
    "title": "Blackout Hong Kong Board Game – How to Play &Setup, FEAT. designer Alexander Pfister (CONCISE Rules)",
    "channel": "Meeple University"
  },
  {
    "slug": "tang-garden",
    "url": "https://www.youtube.com/watch?v=5rJQ_ty41Fo",
    "title": "Game in a Nutshell - Tang Garden (how to play)",
    "channel": "Nithrania - Game in a Nutshell"
  }
];

check("forty to fifty videos", videos.length >= 40 && videos.length <= 50);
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
  const blob = JSON.stringify(game.howToPlayVideo);
  check(video.slug + " names no owner", !/\b(Cody|Zeek|Tim|John|Ryan|Andrew)\b/.test(blob));
  check(video.slug + " keeps its id", typeof game.bggId === "string" && game.bggId.length > 0);
}

const lairs = games.enrich.lairs;
check("lairs video unchanged", lairs && lairs.howToPlayVideo && lairs.howToPlayVideo.url === "https://www.youtube.com/watch?v=is5q61atCpo" && lairs.howToPlayVideo.title === "How To Setup and Play Lairs Board Game" && lairs.howToPlayVideo.channel === "How Board");

const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
check("version 126", sw.includes('var VERSION = "2026.11.21.126";'));
check("no stale 125", !sw.includes("2026.11.21.125"));
check("origin guard", sw.includes("if (url.origin !== self.location.origin) return;"));

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("videos batch 13 ok");
