/* Collection stats. Catalog sections use the page data. Plays and prices
   are read from Firestore stats/{uid} only while this page is open. */
(function () {
  "use strict";

  var CACHE_MS = 5 * 60 * 1000;
  var LONG_LIST = 12;
  var core = null;
  var games = [];
  var gamesReady = false;
  var hrefFor = function (slug) { return "/game/" + slug + "/"; };
  var onCollection = function () {};
  var groupRatings = {};
  var memberIds = [];
  var collection = "group";
  var profile = null;
  var cache = null;
  var doc = null;
  var createdAt = null;
  var docPresent = false;
  var loading = false;
  var saving = false;
  var statusText = "";
  var errorText = "";
  var pending = null;
  var removeAsk = false;
  var sort = "plays";
  var loadGen = 0;

  function el(tag, attrs, text) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        if (key === "className") node.className = attrs[key];
        else node.setAttribute(key, attrs[key]);
      });
    }
    if (text != null) node.textContent = text;
    return node;
  }

  function isStats() {
    var raw = (window.location.hash || "").replace(/^#\/?/, "").split("?")[0];
    var first = (raw.split("/")[0] || "").toLowerCase();
    return first === "stats";
  }

  function ensureStyles() {
    if (document.getElementById("stats-styles")) return;
    var style = document.createElement("style");
    style.id = "stats-styles";
    style.textContent = [
      ".stats-page{min-width:0;max-width:100%;overflow-wrap:anywhere;color:var(--fg,#111)}",
      ".stats-page h1{margin:0 0 8px;font-size:1.6rem}",
      ".stats-page h2{margin:18px 0 8px;font-size:1.15rem}",
      ".stats-page h3{margin:12px 0 6px;font-size:1rem}",
      ".stats-page p{margin:0 0 8px;line-height:1.4}",
      ".stats-page button,.stats-page summary{box-sizing:border-box;min-height:44px;font:inherit;color:var(--fg,#111)}",
      ".stats-page button{padding:8px 12px;border-radius:12px;border:1px solid var(--border,#dcdce6);background:var(--card,#fff);cursor:pointer}",
      ".stats-page button:focus-visible,.stats-page a:focus-visible,.stats-page summary:focus-visible,.stats-page input:focus-visible{outline:3px solid var(--brand,#0b63ff);outline-offset:2px}",
      ".stats-page a{color:var(--brand,#0b63ff)}",
      ".stats-collection,.stats-actions,.stats-sort{display:flex;flex-wrap:wrap;gap:8px;align-items:center;min-width:0;max-width:100%}",
      ".stats-collection{margin:0 0 12px}",
      ".stats-collection button[aria-pressed='true'],.stats-sort button[aria-pressed='true'],.stats-primary{background:var(--fg,#111);color:var(--bg,#fff);border-color:var(--fg,#111)}",
      ".stats-preordered,.stats-coverage,.stats-note{color:var(--muted,#3a3a3a);font-size:.9rem}",
      ".stats-status{font-weight:650}",
      ".stats-status:empty{display:none}",
      ".stats-facts{display:flex;flex-direction:column;gap:4px;margin:0 0 8px}",
      ".stats-fact{margin:0}",
      ".stats-fact-value{font-weight:750}",
      ".stats-chart{display:flex;flex-direction:column;gap:6px;min-width:0;max-width:100%;margin:0 0 8px}",
      ".stats-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;min-width:0;max-width:100%}",
      ".stats-bar-label{flex:1 1 8rem;min-width:0;overflow-wrap:anywhere}",
      ".stats-bar-track{flex:1 1 5rem;min-width:3rem;height:10px;border-radius:999px;background:var(--border,#dcdce6);overflow:hidden}",
      ".stats-bar-fill{display:block;height:100%;background:var(--fg,#111);border-radius:999px}",
      ".stats-bar-count{flex:0 0 auto;min-width:2ch;text-align:right;font-variant-numeric:tabular-nums}",
      ".stats-table{width:100%;border-collapse:collapse;margin:8px 0}",
      ".stats-table th,.stats-table td{text-align:left;padding:4px 8px 4px 0;border-bottom:1px solid var(--border,#dcdce6);vertical-align:top}",
      ".stats-list{margin:0;padding:0;list-style:none;min-width:0}",
      ".stats-list li{margin:0 0 6px;min-width:0}",
      ".stats-page details{margin:0 0 8px}",
      ".stats-page summary{cursor:pointer;padding:8px 0}",
      ".stats-import{margin:16px 0 0;min-width:0;max-width:100%}",
      ".stats-page input[type=file]{display:block;max-width:100%;min-height:44px;margin:8px 0}",
      ".stats-extremes{margin:0 0 8px}",
      "@media (prefers-reduced-motion:reduce){.stats-page,.stats-page *{transition:none !important;animation:none !important}}"
    ].join("");
    document.head.appendChild(style);
  }

  function ensureCore() {
    if (core) return Promise.resolve(core);
    return import(new URL("stats-core.mjs", document.baseURI).href).then(function (mod) {
      core = mod;
      return core;
    });
  }

  function syncNav(approved) {
    if (window.BGQ_HIDE_ACCOUNT_NAV) approved = false;
    var bar = document.querySelector(".all-games-bar");
    if (!bar) return;
    var link = bar.querySelector("a.stats-entry");
    if (!approved) {
      if (link) link.remove();
      return;
    }
    if (!link) {
      link = document.createElement("a");
      link.className = "stats-entry";
      link.href = "#/stats";
      link.textContent = "Stats";
      var shelves = bar.querySelector("a.shelves-entry");
      var night = bar.querySelector("a.night-entry:not(.pick-entry)");
      if (shelves && shelves.nextSibling) bar.insertBefore(link, shelves.nextSibling);
      else if (night) bar.insertBefore(link, night);
      else bar.appendChild(link);
    }
    if (isStats()) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }

  function profileOpts() {
    return { groupRatings: groupRatings, memberIds: memberIds };
  }

  function recompute() {
    if (!core || !gamesReady) return;
    profile = core.collectionProfile(games, collection, profileOpts());
  }

  function catalogQuery(view, extra) {
    var params = new URLSearchParams();
    Object.keys(extra || {}).forEach(function (key) {
      if (extra[key] != null && extra[key] !== "") params.set(key, String(extra[key]));
    });
    if (view === "group" || view === "mine" || view === "all") params.set("collection", view);
    var qs = params.toString();
    return "#/" + (qs ? "?" + qs : "");
  }

  function gameLink(slug, name) {
    var link = el("a", { href: hrefFor(slug) }, name || slug);
    return link;
  }

  function barRow(label, count, max, href, display) {
    var row = el("div", { className: "stats-bar" });
    var name = href ? el("a", { className: "stats-bar-label", href: href }, label) : el("span", { className: "stats-bar-label" }, label);
    var track = el("div", { className: "stats-bar-track", "aria-hidden": "true" });
    var fill = el("span", { className: "stats-bar-fill" });
    var pct = max > 0 ? Math.max(0, Math.min(100, Math.round((count / max) * 100))) : 0;
    fill.style.width = (count ? pct : 0) + "%";
    track.appendChild(fill);
    row.appendChild(name);
    row.appendChild(track);
    row.appendChild(el("span", { className: "stats-bar-count" }, display != null ? String(display) : String(count)));
    return row;
  }

  function chart(label, rows) {
    var box = el("div", { className: "stats-chart", role: "img", "aria-label": label });
    rows.forEach(function (row) { box.appendChild(row); });
    return box;
  }

  function numberTable(caption, headers, rows) {
    var details = el("details");
    details.appendChild(el("summary", null, "Numbers"));
    var table = el("table", { className: "stats-table" });
    table.appendChild(el("caption", { className: "stats-note" }, caption));
    var head = el("thead");
    var hr = el("tr");
    headers.forEach(function (header) { hr.appendChild(el("th", { scope: "col" }, header)); });
    head.appendChild(hr);
    table.appendChild(head);
    var body = el("tbody");
    rows.forEach(function (cells) {
      var tr = el("tr");
      cells.forEach(function (cell, index) {
        var cellEl = el(index === 0 ? "th" : "td", index === 0 ? { scope: "row" } : null, String(cell));
        tr.appendChild(cellEl);
      });
      body.appendChild(tr);
    });
    table.appendChild(body);
    details.appendChild(table);
    return details;
  }

  function maxCount(rows, key) {
    var max = 0;
    rows.forEach(function (row) { if (row[key] > max) max = row[key]; });
    return max;
  }

  function linkLine(prefix, row, suffix) {
    var p = el("p", { className: "stats-extremes" });
    p.appendChild(document.createTextNode(prefix));
    if (row && row.slug) p.appendChild(gameLink(row.slug, row.name));
    if (suffix) p.appendChild(document.createTextNode(suffix));
    return p;
  }

  function glance(data) {
    var box = el("section", { className: "stats-section", "aria-labelledby": "stats-glance-heading" });
    box.appendChild(el("h2", { id: "stats-glance-heading" }, "Collection at a glance"));
    var facts = el("div", { className: "stats-facts" });
    facts.appendChild(fact(data.games === 1 ? "game" : "games", data.games));
    facts.appendChild(fact(data.expansions === 1 ? "expansion chip" : "expansion chips", data.expansions));
    box.appendChild(facts);
    box.appendChild(el("p", { className: "stats-preordered" }, core.preorderedLine(data.preordered)));
    box.appendChild(metric("Rulebook", data.rulebook));
    box.appendChild(metric("Teaching script", data.teachingScript));
    box.appendChild(metric("How to play video", data.howToPlayVideo));
    box.appendChild(metric("My rating", data.myRating));
    box.appendChild(metric("Group rating", data.groupRating));
    box.appendChild(metric("BGG rating", data.bggRating));
    return box;
  }

  function fact(label, value) {
    var row = el("p", { className: "stats-fact" });
    row.appendChild(el("span", { className: "stats-fact-value" }, String(value)));
    row.appendChild(document.createTextNode(" " + label));
    return row;
  }

  function metric(label, row) {
    var wrap = el("div");
    wrap.appendChild(el("h3", null, label));
    wrap.appendChild(el("p", { className: "stats-coverage" }, row.line));
    return wrap;
  }

  function yearsSection(data) {
    if (!data.years.decades.length && !data.years.skipped) return null;
    var box = el("section", { className: "stats-section", "aria-labelledby": "stats-years-heading" });
    box.appendChild(el("h2", { id: "stats-years-heading" }, "By year published"));
    box.appendChild(el("p", { className: "stats-coverage" }, data.years.line));
    if (data.years.skipped) {
      box.appendChild(el("p", { className: "stats-note" }, data.years.skipped + (data.years.skipped === 1 ? " game has" : " games have") + " no usable year."));
    }
    if (data.years.decades.length) {
      var max = maxCount(data.years.decades, "count");
      var spoken = data.years.decades.map(function (row) { return row.label + ": " + row.count; }).join(". ");
      var rows = data.years.decades.map(function (row) { return barRow(row.label, row.count, max); });
      box.appendChild(chart("Games by decade. " + spoken, rows));
      box.appendChild(numberTable("Games by decade", ["Decade", "Games"], data.years.decades.map(function (row) {
        return [row.label, row.count];
      })));
    }
    if (data.years.oldest) box.appendChild(linkLine("Oldest: ", data.years.oldest, " (" + data.years.oldest.year + ")"));
    if (data.years.newest) box.appendChild(linkLine("Newest: ", data.years.newest, " (" + data.years.newest.year + ")"));
    return box;
  }

  function weightSection(data) {
    if (!data.weight.have) return null;
    var box = el("section", { className: "stats-section", "aria-labelledby": "stats-weight-heading" });
    box.appendChild(el("h2", { id: "stats-weight-heading" }, "By weight"));
    box.appendChild(el("p", { className: "stats-coverage" }, data.weight.line));
    var max = maxCount(data.weight.bands, "count");
    var spoken = data.weight.bands.map(function (row) { return row.label + ": " + row.count; }).join(". ");
    box.appendChild(chart("Games by weight. " + spoken, data.weight.bands.map(function (row) {
      return barRow(row.label, row.count, max, catalogQuery(collection, { weight: row.id }));
    })));
    box.appendChild(numberTable("Games by weight", ["Weight", "Games"], data.weight.bands.map(function (row) {
      return [row.label, row.count];
    })));
    if (data.weight.lightest) {
      box.appendChild(linkLine("Lightest: ", data.weight.lightest, " (" + data.weight.lightest.weight + ")"));
    }
    if (data.weight.heaviest) {
      box.appendChild(linkLine("Heaviest: ", data.weight.heaviest, " (" + data.weight.heaviest.weight + ")"));
    }
    return box;
  }

  function playersSection(data) {
    if (!data.players.have) return null;
    var box = el("section", { className: "stats-section", "aria-labelledby": "stats-players-heading" });
    box.appendChild(el("h2", { id: "stats-players-heading" }, "By player count"));
    box.appendChild(el("p", { className: "stats-coverage" }, data.players.line));
    var supportMax = maxCount(data.players.counts, "support");
    var bestMax = maxCount(data.players.counts, "best");
    var spoken = data.players.counts.map(function (row) {
      return row.label + " supports " + row.support + ", best " + row.best;
    }).join(". ");
    var chartRows = [];
    data.players.counts.forEach(function (row) {
      chartRows.push(barRow(row.label + " supports", row.support, supportMax, catalogQuery(collection, { players: row.count })));
      chartRows.push(barRow(row.label + " best", row.best, bestMax, catalogQuery(collection, { players: row.count, best: "1" })));
    });
    box.appendChild(chart("Player counts. " + spoken, chartRows));
    box.appendChild(numberTable("Player counts", ["Players", "Support", "Best"], data.players.counts.map(function (row) {
      return [row.label, row.support, row.best];
    })));
    return box;
  }

  function timeSection(data) {
    if (!data.time.have) return null;
    var box = el("section", { className: "stats-section", "aria-labelledby": "stats-time-heading" });
    box.appendChild(el("h2", { id: "stats-time-heading" }, "By play time"));
    box.appendChild(el("p", { className: "stats-coverage" }, data.time.line));
    var max = maxCount(data.time.buckets, "count");
    var spoken = data.time.buckets.map(function (row) { return row.label + ": " + row.count; }).join(". ");
    box.appendChild(chart("Games by play time. " + spoken, data.time.buckets.map(function (row) {
      return barRow(row.label, row.count, max, catalogQuery(collection, { time: row.id }));
    })));
    box.appendChild(numberTable("Play time", ["Time", "Games"], data.time.buckets.map(function (row) {
      return [row.label, row.count];
    })));
    return box;
  }

  function ratingsSection(data) {
    var ratings = data.ratings;
    if (!ratings.myHave && !ratings.bggHave && !ratings.groupHave) return null;
    var box = el("section", { className: "stats-section", "aria-labelledby": "stats-ratings-heading" });
    box.appendChild(el("h2", { id: "stats-ratings-heading" }, "Ratings"));
    if (ratings.myHave) {
      box.appendChild(el("h3", null, "My ratings"));
      var myRows = [];
      var myTable = [];
      var myMax = 0;
      var i;
      for (i = 1; i <= 10; i++) if (ratings.my[i] > myMax) myMax = ratings.my[i];
      var spoken = [];
      for (i = 1; i <= 10; i++) {
        spoken.push(i + ": " + ratings.my[i]);
        myRows.push(barRow(String(i), ratings.my[i], myMax));
        myTable.push([String(i), ratings.my[i]]);
      }
      box.appendChild(chart("My ratings. " + spoken.join(". "), myRows));
      box.appendChild(numberTable("My ratings", ["Rating", "Games"], myTable));
      if (ratings.myTop.length) {
        var mine = el("div");
        mine.appendChild(el("h3", null, "My top rated"));
        var list = el("ol", { className: "stats-list" });
        ratings.myTop.forEach(function (row) {
          var item = el("li");
          item.appendChild(gameLink(row.slug, row.name));
          item.appendChild(document.createTextNode(" (" + row.rating + ")"));
          list.appendChild(item);
        });
        mine.appendChild(list);
        box.appendChild(mine);
      }
    }
    if (ratings.bggHave) {
      box.appendChild(el("h3", null, "BGG ratings"));
      var bggMax = maxCount(ratings.bgg, "count");
      var bggSpoken = ratings.bgg.map(function (row) { return row.label + ": " + row.count; }).join(". ");
      box.appendChild(chart("BGG ratings by half point. " + bggSpoken, ratings.bgg.map(function (row) {
        return barRow(row.label, row.count, bggMax);
      })));
      box.appendChild(numberTable("BGG ratings", ["Rating", "Games"], ratings.bgg.map(function (row) {
        return [row.label, row.count];
      })));
      if (ratings.bggTop.length) {
        var top = el("div");
        top.appendChild(el("h3", null, "Highest rated by BGG rank"));
        var topList = el("ol", { className: "stats-list" });
        ratings.bggTop.forEach(function (row) {
          var item = el("li");
          item.appendChild(gameLink(row.slug, row.name));
          item.appendChild(document.createTextNode(" (rank " + row.rank + ")"));
          topList.appendChild(item);
        });
        top.appendChild(topList);
        box.appendChild(top);
      }
    }
    if (ratings.groupOf) box.appendChild(el("p", { className: "stats-coverage" }, "Group rating: " + ratings.groupLine));
    return box;
  }

  function mechanicsSection(data) {
    if (!data.mechanics.have) return null;
    var box = el("section", { className: "stats-section", "aria-labelledby": "stats-mechanics-heading" });
    box.appendChild(el("h2", { id: "stats-mechanics-heading" }, "Mechanics and kinds"));
    box.appendChild(el("p", { className: "stats-coverage" }, data.mechanics.line));
    if (data.mechanics.mechanics.length) {
      box.appendChild(el("h3", null, "Mechanics"));
      var max = maxCount(data.mechanics.mechanics, "count");
      var spoken = data.mechanics.mechanics.map(function (row) { return row.label + ": " + row.count; }).join(". ");
      box.appendChild(chart("Mechanics. " + spoken, data.mechanics.mechanics.map(function (row) {
        return barRow(row.label, row.count, max, "#/pick?mechanic=" + encodeURIComponent(row.slug));
      })));
      box.appendChild(numberTable("Mechanics", ["Mechanic", "Games"], data.mechanics.mechanics.map(function (row) {
        return [row.label, row.count];
      })));
    }
    if (data.mechanics.kinds.length) {
      box.appendChild(el("h3", null, "Kinds"));
      var kindMax = maxCount(data.mechanics.kinds, "count");
      var kindSpoken = data.mechanics.kinds.map(function (row) { return row.label + ": " + row.count; }).join(". ");
      box.appendChild(chart("Kinds. " + kindSpoken, data.mechanics.kinds.map(function (row) {
        return barRow(row.label, row.count, kindMax, "#/pick?kind=" + encodeURIComponent(row.id));
      })));
      box.appendChild(numberTable("Kinds", ["Kind", "Games"], data.mechanics.kinds.map(function (row) {
        return [row.label, row.count];
      })));
    }
    return box;
  }

  function nameList(title, id, rows, note) {
    if (!rows.length) return null;
    var box = el("section", { className: "stats-section", "aria-labelledby": id });
    box.appendChild(el("h2", { id: id }, title));
    if (note) box.appendChild(el("p", { className: "stats-note" }, note));
    var details = el("details");
    if (rows.length <= LONG_LIST) details.open = true;
    details.appendChild(el("summary", null, rows.length + (rows.length === 1 ? " game" : " games")));
    var list = el("ul", { className: "stats-list" });
    rows.forEach(function (row) {
      var item = el("li");
      if (row.slug) item.appendChild(gameLink(row.slug, row.name));
      else item.appendChild(el("span", null, row.name));
      list.appendChild(item);
    });
    details.appendChild(list);
    box.appendChild(details);
    return box;
  }

  function overlapSection(data) {
    if (!data.games) return null;
    var box = el("section", { className: "stats-section", "aria-labelledby": "stats-overlap-heading" });
    box.appendChild(el("h2", { id: "stats-overlap-heading" }, "Overlap"));
    box.appendChild(el("p", null, data.overlap.sharedLine));
    box.appendChild(el("p", null, data.overlap.onlyLine));
    return box;
  }

  function sortedPlays(rows) {
    var copy = rows.slice();
    copy.sort(function (a, b) {
      if (sort === "last") {
        var ad = a.lastPlayed || "";
        var bd = b.lastPlayed || "";
        if (ad !== bd) return ad < bd ? 1 : -1;
      }
      if (b.plays !== a.plays) return b.plays - a.plays;
      return String(a.name || a.label || "").localeCompare(String(b.name || b.label || ""), undefined, { sensitivity: "base" });
    });
    return copy;
  }

  function playsSection() {
    var plays = doc.plays;
    var sum = core.sumPlays(plays);
    var byId = core.catalogById(games);
    var rows = plays.games.map(function (row) {
      var game = byId[row.bggId];
      return {
        bggId: row.bggId,
        plays: row.plays,
        lastPlayed: row.lastPlayed || "",
        slug: game ? game.slug : "",
        name: game ? (game.name || game.slug) : "",
        label: game ? "" : core.missingPlayLabel(row.bggId)
      };
    });
    var box = el("section", { className: "stats-section", id: "stats-plays", "aria-labelledby": "stats-plays-heading" });
    box.appendChild(el("h2", { id: "stats-plays-heading" }, "Plays"));
    box.appendChild(el("p", { className: "stats-fact" }, core.playsTotalText(sum, plays.playLogs)));
    var mine = core.myOwnedGames(games);
    var played = core.playedMineCount(games, plays);
    box.appendChild(el("p", { className: "stats-coverage" }, played + " of " + mine.length + " my games have at least one logged play"));
    var sortBar = el("div", { className: "stats-sort", role: "group", "aria-label": "Sort plays" });
    sortBar.appendChild(sortButton("plays", "Plays", "stats-sort-plays"));
    sortBar.appendChild(sortButton("last", "Last played", "stats-sort-played"));
    box.appendChild(sortBar);
    var list = el("ol", { className: "stats-list" });
    sortedPlays(rows).forEach(function (row) {
      var item = el("li");
      if (row.slug) item.appendChild(gameLink(row.slug, row.name));
      else item.appendChild(el("span", null, row.label));
      var when = row.lastPlayed ? ", last played " + core.formatDate(row.lastPlayed) : "";
      item.appendChild(document.createTextNode(" (" + row.plays + (row.plays === 1 ? " play" : " plays") + when + ")"));
      list.appendChild(item);
    });
    box.appendChild(list);
    return box;
  }

  function sortButton(id, label, domId) {
    var button = el("button", { type: "button", id: domId, "aria-pressed": sort === id ? "true" : "false" }, label);
    button.addEventListener("click", function () {
      sort = id;
      paint();
    });
    return button;
  }

  function spendSection() {
    var grouped = core.groupSpend(doc.spend.games);
    var byId = core.catalogById(games);
    var catalogRows = [];
    var missing = [];
    grouped.groups.forEach(function (row) {
      var game = row.bggId ? byId[row.bggId] : null;
      if (game) catalogRows.push({ row: row, game: game });
      else missing.push(row);
    });
    catalogRows.sort(function (a, b) {
      return String(a.game.name || "").localeCompare(String(b.game.name || ""), undefined, { sensitivity: "base" });
    });
    missing.sort(function (a, b) {
      return String(a.name || "").localeCompare(String(b.name || ""), undefined, { sensitivity: "base" });
    });
    var box = el("section", { className: "stats-section", id: "stats-spend", "aria-labelledby": "stats-spend-heading" });
    box.appendChild(el("h2", { id: "stats-spend-heading" }, "Spend"));
    box.appendChild(el("p", { className: "stats-fact" }, core.formatMoney(grouped.grand, doc.spend.currency) + " total"));
    var priced = core.pricedMineCount(games, doc.spend.games);
    box.appendChild(el("p", { className: "stats-coverage" }, priced + " of " + core.myOwnedGames(games).length + " my games have a price in this import."));
    if (grouped.yearly.length) {
      var max = 0;
      grouped.yearly.forEach(function (row) { if (row.total > max) max = row.total; });
      var spoken = grouped.yearly.map(function (row) {
        return row.label + ": " + core.formatMoney(row.total, doc.spend.currency);
      }).join(". ");
      box.appendChild(el("h3", null, "Yearly totals"));
      box.appendChild(chart("Yearly totals. " + spoken, grouped.yearly.map(function (row) {
        return barRow(row.label, row.total, max, "", core.formatMoney(row.total, doc.spend.currency));
      })));
      box.appendChild(numberTable("Yearly totals", ["Year", "Total"], grouped.yearly.map(function (row) {
        return [row.label, core.formatMoney(row.total, doc.spend.currency)];
      })));
    }
    if (catalogRows.length) {
      var list = el("ul", { className: "stats-list" });
      catalogRows.forEach(function (item) { list.appendChild(spendItem(item.row, item.game)); });
      box.appendChild(list);
    }
    if (missing.length) {
      box.appendChild(el("h3", null, core.NOT_ON_CATALOG));
      var missingList = el("ul", { className: "stats-list" });
      missing.forEach(function (row) { missingList.appendChild(spendItem(row, null)); });
      box.appendChild(missingList);
    }
    box.appendChild(el("p", { className: "stats-note" }, core.PRICES_NOTE));
    return box;
  }

  function spendItem(row, game) {
    var item = el("li");
    if (game) item.appendChild(gameLink(game.slug, game.name || game.slug));
    else item.appendChild(el("span", null, row.name || core.missingPlayLabel(row.bggId)));
    var bits = " (" + core.formatMoney(row.price, doc.spend.currency);
    if (row.acquired) bits += ", acquired " + core.formatDate(row.acquired);
    if (row.purchases > 1) bits += ", " + row.purchases + " purchases";
    bits += ")";
    item.appendChild(document.createTextNode(bits));
    return item;
  }

  function privateSections() {
    var wrap = el("div", { id: "stats-private" });
    var head = el("div", { className: "stats-actions" });
    var refresh = el("button", { type: "button", id: "stats-refresh" }, "Refresh");
    refresh.addEventListener("click", function () { load(true); });
    head.appendChild(refresh);
    wrap.appendChild(head);
    if (doc) {
      wrap.appendChild(el("p", { className: "stats-note" }, "Imported " + core.formatDate(doc.asOf) + "."));
      wrap.appendChild(playsSection());
      wrap.appendChild(spendSection());
      var shame = core.shelfOfShame(games, doc.plays);
      var shameBox = nameList("Shelf of shame", "stats-shame-heading", shame, core.SHAME_NOTE);
      if (shameBox) {
        shameBox.id = "stats-shame";
        wrap.appendChild(shameBox);
      } else {
        var emptyShame = el("section", { id: "stats-shame", "aria-labelledby": "stats-shame-heading" });
        emptyShame.appendChild(el("h2", { id: "stats-shame-heading" }, "Shelf of shame"));
        emptyShame.appendChild(el("p", { className: "stats-note" }, core.SHAME_NOTE));
        emptyShame.appendChild(el("p", null, "0 games"));
        wrap.appendChild(emptyShame);
      }
    }
    return wrap;
  }

  function importBlock() {
    var box = el("div", { className: "stats-import", id: "stats-import" });
    box.appendChild(el("h2", null, "Import"));
    var label = el("label", { for: "stats-import-file" }, "Import my plays and prices");
    var input = el("input", {
      id: "stats-import-file",
      type: "file",
      accept: "application/json"
    });
    input.addEventListener("change", onFile);
    box.appendChild(label);
    box.appendChild(input);
    if (pending) {
      box.appendChild(el("p", { id: "stats-preview" }, core.previewText(core.previewFrom(pending))));
      var actions = el("div", { className: "stats-actions" });
      var confirm = el("button", { type: "button", id: "stats-import-confirm", className: "stats-primary" }, "Save");
      confirm.addEventListener("click", savePending);
      var cancel = el("button", { type: "button", id: "stats-import-cancel" }, "Cancel");
      cancel.addEventListener("click", function () {
        pending = null;
        paint();
      });
      actions.appendChild(confirm);
      actions.appendChild(cancel);
      box.appendChild(actions);
    }
    if (docPresent) {
      if (!removeAsk) {
        var remove = el("button", { type: "button", id: "stats-remove" }, "Remove my play and spend data");
        remove.addEventListener("click", function () {
          removeAsk = true;
          paint();
        });
        box.appendChild(remove);
      } else {
        box.appendChild(el("p", null, "Remove the imported plays and prices? This deletes them."));
        var confirmRemove = el("div", { className: "stats-actions" });
        var yes = el("button", { type: "button", id: "stats-remove-confirm", className: "stats-primary" }, "Remove");
        yes.addEventListener("click", removeDoc);
        var no = el("button", { type: "button", id: "stats-remove-cancel" }, "Cancel");
        no.addEventListener("click", function () {
          removeAsk = false;
          paint();
        });
        confirmRemove.appendChild(yes);
        confirmRemove.appendChild(no);
        box.appendChild(confirmRemove);
      }
    }
    return box;
  }

  function collectionBar() {
    var bar = el("div", { className: "stats-collection", role: "group", "aria-label": "Collection" });
    [["all", "All"], ["group", "Group"], ["mine", "My games"]].forEach(function (row) {
      var button = el("button", {
        type: "button",
        "data-collection": row[0],
        "aria-pressed": collection === row[0] ? "true" : "false"
      }, row[1]);
      button.addEventListener("click", function () { chooseCollection(row[0]); });
      bar.appendChild(button);
    });
    return bar;
  }

  function chooseCollection(next) {
    if (next !== "all" && next !== "group" && next !== "mine") next = "group";
    collection = next;
    if (typeof onCollection === "function") onCollection(next);
    var params = new URLSearchParams();
    params.set("collection", next);
    var hash = "#/stats?" + params.toString();
    if ((window.location.hash || "") !== hash) {
      history.replaceState(null, "", window.location.pathname + window.location.search + hash);
    }
    recompute();
    paint();
  }

  function gate(mode) {
    var section = el("section", { className: "stats-page", id: "stats-gate" });
    section.appendChild(el("h1", null, "Stats"));
    if (mode === "pending") {
      section.appendChild(el("p", null, "Waiting for Cody to approve you."));
      return section;
    }
    section.appendChild(el("p", null, "Stats are for friends Cody has approved."));
    var signIn = el("button", { type: "button", className: "stats-primary" }, "Sign in");
    signIn.addEventListener("click", function () {
      var opener = document.getElementById("account-open");
      if (opener) opener.click();
    });
    section.appendChild(signIn);
    return section;
  }

  function paint() {
    ensureStyles();
    var app = document.getElementById("app");
    if (!app || !isStats()) return;
    var focus = document.activeElement;
    var focusId = focus && focus.id ? focus.id : "";
    var status = window.BGQAuth ? window.BGQAuth.status : "signed-out";
    app.replaceChildren();
    if (status === "pending") {
      app.appendChild(gate("pending"));
      return;
    }
    if (status !== "approved") {
      app.appendChild(gate("signed-out"));
      return;
    }
    if (!profile) recompute();
    var page = el("section", { className: "stats-page", id: "stats-page" });
    page.appendChild(el("h1", null, "Stats"));
    page.appendChild(collectionBar());
    var profileBox = el("div", { id: "stats-profile" });
    if (profile) {
      profileBox.appendChild(glance(profile));
      [yearsSection(profile), weightSection(profile), playersSection(profile), timeSection(profile), ratingsSection(profile), mechanicsSection(profile)].forEach(function (node) {
        if (node) profileBox.appendChild(node);
      });
      var unrated = nameList("Not rated yet", "stats-unrated-heading", profile.notRated, "");
      if (unrated) profileBox.appendChild(unrated);
      var overlap = overlapSection(profile);
      if (overlap) profileBox.appendChild(overlap);
    }
    page.appendChild(profileBox);
    page.appendChild(el("p", { id: "stats-status", className: "stats-status", "aria-live": "polite" }, statusText || errorText || ""));
    if (loading && !doc) page.appendChild(el("p", { className: "stats-note" }, "Loading play and spend data."));
    else if (!doc && !errorText) page.appendChild(el("p", { id: "stats-empty" }, core.IMPORT_EMPTY));
    if (doc) page.appendChild(privateSections());
    else {
      var tools = el("div", { className: "stats-actions" });
      var refresh = el("button", { type: "button", id: "stats-refresh" }, "Refresh");
      refresh.addEventListener("click", function () { load(true); });
      tools.appendChild(refresh);
      page.appendChild(tools);
    }
    page.appendChild(importBlock());
    app.appendChild(page);
    if (focusId) {
      var again = document.getElementById(focusId);
      if (again && typeof again.focus === "function") {
        try { again.focus(); } catch (err) {}
      }
    }
  }

  function readFile(file) {
    return new Promise(function (resolve, reject) {
      if (!file || file.size > 900000) {
        reject(new Error("read"));
        return;
      }
      var reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result || "")); };
      reader.onerror = function () { reject(new Error("read")); };
      reader.readAsText(file);
    });
  }

  function onFile(event) {
    var input = event.target;
    var file = input && input.files && input.files[0];
    if (!file) return;
    statusText = "";
    errorText = "";
    readFile(file).then(function (text) {
      var parsed = null;
      try { parsed = JSON.parse(text); }
      catch (err) { parsed = null; }
      var normalized = core.normalizeStats(parsed);
      if (!normalized) {
        pending = null;
        errorText = core.IMPORT_INVALID;
        paint();
        return;
      }
      pending = normalized;
      errorText = "";
      paint();
    }).catch(function () {
      pending = null;
      errorText = core.IMPORT_INVALID;
      paint();
    });
  }

  function ownUid() {
    return window.BGQAuth && window.BGQAuth.user ? window.BGQAuth.user.uid : "";
  }

  function savePending() {
    if (!pending || saving) return;
    var payload = pending;
    var uid = ownUid();
    if (!uid) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      errorText = core.statsErrorMessage("unavailable");
      statusText = "";
      paint();
      return;
    }
    saving = true;
    statusText = "";
    errorText = "";
    paint();
    window.BGQAuth.firestore().then(function (handle) {
      var ref = handle.fs.doc(handle.db, "stats", uid);
      var data = {
        asOf: payload.asOf,
        plays: payload.plays,
        spend: payload.spend,
        updatedAt: handle.fs.serverTimestamp()
      };
      data.createdAt = createdAt || handle.fs.serverTimestamp();
      return handle.fs.setDoc(ref, data).then(function () {
        return handle.fs.getDoc(ref);
      }).then(function (snap) {
        var raw = snap && typeof snap.exists === "function" && snap.exists() ? snap.data() : null;
        var got = core.normalizeStats(raw);
        if (!got || !core.sameStats(got, payload)) {
          var mismatch = new Error("mismatch");
          mismatch.code = "unavailable";
          throw mismatch;
        }
        doc = got;
        docPresent = true;
        createdAt = raw.createdAt || createdAt;
        cache = { at: Date.now(), uid: uid, doc: doc, createdAt: createdAt, present: true };
        pending = null;
        statusText = "Saved.";
        errorText = "";
      });
    }).catch(function (err) {
      statusText = "";
      errorText = core.statsErrorMessage(err && err.code);
    }).then(function () {
      saving = false;
      if (isStats()) paint();
    });
  }

  function removeDoc() {
    var uid = ownUid();
    if (!uid || saving) return;
    saving = true;
    statusText = "";
    errorText = "";
    window.BGQAuth.firestore().then(function (handle) {
      var ref = handle.fs.doc(handle.db, "stats", uid);
      return handle.fs.deleteDoc(ref).then(function () {
        return handle.fs.getDoc(ref);
      }).then(function (snap) {
        if (snap && typeof snap.exists === "function" && snap.exists()) {
          var mismatch = new Error("mismatch");
          mismatch.code = "unavailable";
          throw mismatch;
        }
        doc = null;
        docPresent = false;
        createdAt = null;
        pending = null;
        removeAsk = false;
        cache = { at: Date.now(), uid: uid, doc: null, createdAt: null, present: false };
        statusText = "";
        errorText = "";
      });
    }).catch(function (err) {
      statusText = "";
      errorText = core.statsErrorMessage(err && err.code);
    }).then(function () {
      saving = false;
      if (isStats()) paint();
    });
  }

  function applySnap(raw, uid) {
    if (!raw) {
      doc = null;
      docPresent = false;
      createdAt = null;
    } else {
      docPresent = true;
      createdAt = raw.createdAt || null;
      doc = core.normalizeStats(raw);
      if (!doc) errorText = core.IMPORT_INVALID;
    }
    cache = { at: Date.now(), uid: uid, doc: doc, createdAt: createdAt, present: docPresent };
  }

  function load(force) {
    var uid = ownUid();
    if (!uid || !core) return Promise.resolve();
    if (!force && cache && cache.uid === uid && Date.now() - cache.at < CACHE_MS) {
      doc = cache.doc;
      createdAt = cache.createdAt;
      docPresent = !!cache.present;
      loading = false;
      paint();
      return Promise.resolve();
    }
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      loading = false;
      if (!doc) errorText = core.statsErrorMessage("unavailable");
      paint();
      return Promise.resolve();
    }
    var gen = ++loadGen;
    loading = true;
    if (!doc) paint();
    return window.BGQAuth.firestore().then(function (handle) {
      return handle.fs.getDoc(handle.fs.doc(handle.db, "stats", uid));
    }).then(function (snap) {
      if (gen !== loadGen || !isStats()) return;
      var raw = snap && typeof snap.exists === "function" && snap.exists() ? snap.data() : null;
      errorText = "";
      applySnap(raw, uid);
      loading = false;
      paint();
    }).catch(function (err) {
      if (gen !== loadGen || !isStats()) return;
      loading = false;
      errorText = core.statsErrorMessage(err && err.code);
      paint();
    });
  }

  function showStats() {
    if (!window.BGQAuth) {
      paint();
      return;
    }
    window.BGQAuth.whenReady.then(function () {
      if (!isStats()) return;
      var status = window.BGQAuth.status;
      syncNav(status === "approved");
      if (status !== "approved") {
        doc = null;
        docPresent = false;
        pending = null;
        paint();
        return;
      }
      ensureCore().then(function () {
        if (!isStats() || !window.BGQAuth || window.BGQAuth.status !== "approved") return;
        recompute();
        return load(false);
      }).catch(function () {
        errorText = core ? core.statsErrorMessage("unavailable") : "Can't reach the stats service. Check your connection.";
        paint();
      });
    });
  }

  function onAuth() {
    var approved = window.BGQAuth && window.BGQAuth.status === "approved";
    syncNav(approved);
    if (!approved) {
      cache = null;
      doc = null;
      docPresent = false;
      createdAt = null;
      pending = null;
    }
    if (!isStats()) return;
    if (!approved) {
      paint();
      return;
    }
    if (!gamesReady) return;
    showStats();
  }

  function writeRememberedHash() {
    if (collection !== "mine" && collection !== "all") return;
    var hash = "#/stats?collection=" + collection;
    if ((window.location.hash || "") !== hash) {
      history.replaceState(null, "", window.location.pathname + window.location.search + hash);
    }
  }

  window.BGQStats = {
    render: function (ctx) {
      if (ctx && Array.isArray(ctx.games)) {
        games = ctx.games;
        gamesReady = true;
      }
      if (ctx && typeof ctx.gameHref === "function") hrefFor = ctx.gameHref;
      if (ctx && typeof ctx.onCollection === "function") onCollection = ctx.onCollection;
      if (ctx && ctx.groupRatings && typeof ctx.groupRatings === "object") groupRatings = ctx.groupRatings;
      if (ctx && Array.isArray(ctx.memberIds)) memberIds = ctx.memberIds.slice();
      if (ctx && (ctx.collection === "all" || ctx.collection === "group" || ctx.collection === "mine")) {
        collection = ctx.collection;
      }
      syncNav(window.BGQAuth && window.BGQAuth.status === "approved");
      if (!isStats()) return;
      document.title = "Stats · Board Game Quick";
      writeRememberedHash();
      showStats();
    }
  };

  function boot() {
    syncNav(window.BGQAuth && window.BGQAuth.status === "approved");
    if (window.BGQAuth && typeof window.BGQAuth.subscribe === "function") window.BGQAuth.subscribe(onAuth);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
