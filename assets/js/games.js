// Kitefern Press: free puzzles you can play on /puzzles/.
// Everything runs in the browser. Nothing is sent anywhere and nothing is stored.
// All puzzles here are original to Kitefern Press.
(function () {
  "use strict";

  var area = document.getElementById("play-area");
  if (!area) return;
  area.hidden = false;

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function pressOne(buttons, active) {
    buttons.forEach(function (b) { b.setAttribute("aria-pressed", String(b === active)); });
  }
  function say(id, text, good) {
    var s = $(id);
    s.textContent = text;
    s.classList.toggle("is-good", !!good);
  }

  /* ---------- Game picker (also works from links like /puzzles/#play-sudoku) ---------- */
  var pickers = Array.prototype.slice.call(area.querySelectorAll(".game-picker [data-game]"));
  var games = Array.prototype.slice.call(area.querySelectorAll(".game[data-game]"));
  var onShow = {};

  function showGame(name, fromUser) {
    var found = false;
    games.forEach(function (g) {
      var on = g.getAttribute("data-game") === name;
      g.hidden = !on;
      if (on) found = true;
    });
    if (!found) return false;
    pickers.forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-game") === name)); });
    if (onShow[name]) onShow[name]();
    if (fromUser && history.replaceState) history.replaceState(null, "", "#play-" + name);
    return true;
  }
  pickers.forEach(function (b) {
    b.addEventListener("click", function () { showGame(b.getAttribute("data-game"), true); });
  });

  /* =====================================================================
     1) Word search
     ===================================================================== */
  var WS = {
    remember: {
      grid: ["PPOMALTSIL", "HDOROLLERS", "UIRSVJFYUO", "LJYITMNSTC", "APUFVCWFNK", "HMSVSEADBH", "OCWVNIIRCO", "ORECORDNDP", "PUSVCSTOGN", "EEJUKEBOXB"],
      words: [["JUKEBOX", "Jukebox"], ["DRIVEIN", "Drive-in"], ["MALTS", "Malts"], ["HULAHOOP", "Hula hoop"], ["RECORD", "Record"], ["POSTCARD", "Postcard"], ["SOCKHOP", "Sock hop"], ["ROLLER", "Roller skates (ROLLER)"]],
      book: 'Love a trip down memory lane? <a href="/#remember-when">Remember When</a> has 100 nostalgic large print puzzles from the \'50s, \'60s and \'70s, and <a href="/#porch-light-word-search-2">Volume 2</a> covers the \'60s, \'70s and \'80s.'
    },
    valentine: {
      grid: ["NYCFKKDFNN", "HNROSESKVT", "PECANDYYEL", "DLALCIRITE", "JAKRFOTTUT", "TVNDTUCPFT", "DKOCBSDOHE", "PVVGEOMHAR", "SWEETHEART", "VPMLOCKETL"],
      words: [["SWEETHEART", "Sweetheart"], ["LOCKET", "Locket"], ["ROSES", "Roses"], ["COCOA", "Cocoa"], ["LETTER", "Letter"], ["DANCE", "Dance"], ["CANDY", "Candy"], ["HEARTS", "Hearts"]],
      book: 'Want 100 more? <a href="/#porch-light-valentines-word-search">Porch Light Valentine\'s Word Search</a> has 100 love and romance puzzles in large print.'
    },
    winter: {
      grid: ["TPTVESPTYA", "WYISNOWMAN", "FYMNFFITCK", "IMJIESVKKC", "RNHJTCCAWU", "ENSIPTOAML", "SLEIGHENRF", "IGHVDKFNEF", "DCOCOALHSA", "EQUILTTYOR"],
      words: [["MITTENS", "Mittens"], ["SLEIGH", "Sleigh"], ["COCOA", "Cocoa"], ["SCARF", "Scarf"], ["SNOWMAN", "Snowman"], ["FIRESIDE", "Fireside"], ["QUILT", "Quilt"], ["PINECONE", "Pinecone"]],
      book: 'Want 100 more in large print? <a href="/#porch-light-christmas">Porch Light Christmas Word Search</a> has Christmas and winter word searches with full solutions in the back.'
    }
  };
  var wsGrid = $("ws-grid"), wsWords = $("ws-words"), wsBook = $("ws-book");
  var wsThemeBtns = Array.prototype.slice.call(document.querySelectorAll("[data-ws-theme]"));
  var ws = { theme: null, cells: [], start: null, found: {}, dragging: false, n: 10 };

  function wsCell(r, c) { return ws.cells[r * ws.n + c]; }
  function wsLine(a, b) {
    // Cells from a to b if they lie on a straight line (across, down or slant), else null.
    var dr = b.r - a.r, dc = b.c - a.c;
    if (!(dr === 0 || dc === 0 || Math.abs(dr) === Math.abs(dc))) return null;
    var len = Math.max(Math.abs(dr), Math.abs(dc));
    var sr = Math.sign(dr), sc = Math.sign(dc), out = [];
    for (var i = 0; i <= len; i++) out.push(wsCell(a.r + sr * i, a.c + sc * i));
    return out;
  }
  function wsClearPreview() {
    ws.cells.forEach(function (c) { c.classList.remove("is-preview", "is-start"); });
  }
  function wsPreview(a, b) {
    wsClearPreview();
    var line = b ? wsLine(a, b) : null;
    (line || [a.el]).forEach(function (c) { c.classList.add("is-preview"); });
    a.el.classList.add("is-start");
  }
  function wsTry(a, b) {
    var line = wsLine(a, b);
    wsClearPreview();
    ws.start = null;
    if (!line || line.length < 2) return;
    var text = line.map(function (c) { return c.textContent; }).join("");
    var rev = text.split("").reverse().join("");
    var words = WS[ws.theme].words;
    for (var i = 0; i < words.length; i++) {
      var w = words[i][0];
      if ((w === text || w === rev) && !ws.found[w]) {
        ws.found[w] = true;
        line.forEach(function (c) { c.classList.add("is-found"); });
        var li = wsWords.querySelector('[data-word="' + w + '"]');
        if (li) { li.classList.add("is-found"); li.setAttribute("aria-label", words[i][1] + ", found"); }
        var left = words.length - Object.keys(ws.found).length;
        if (left === 0) say("ws-status", "You found all " + words.length + " words. Well done! Try another theme.", true);
        else say("ws-status", "Found " + words[i][1].replace(/ \(.*\)$/, "") + ". " + left + (left === 1 ? " word" : " words") + " to go.");
        return;
      }
    }
    say("ws-status", "That's not one of the words. Try again.");
  }
  function wsInfo(node) {
    if (!node || !node.classList || !node.classList.contains("ws-cell")) return null;
    return { r: +node.getAttribute("data-r"), c: +node.getAttribute("data-c"), el: node };
  }
  function wsSetTheme(name) {
    ws.theme = name; ws.found = {}; ws.start = null; ws.cells = [];
    var data = WS[name];
    wsGrid.textContent = "";
    for (var r = 0; r < ws.n; r++) {
      var row = el("div", "ws-row");
      row.setAttribute("role", "row");
      for (var c = 0; c < ws.n; c++) {
        var b = el("button", "ws-cell", data.grid[r][c]);
        b.type = "button";
        b.setAttribute("role", "gridcell");
        b.setAttribute("data-r", r);
        b.setAttribute("data-c", c);
        b.setAttribute("aria-label", data.grid[r][c] + ", row " + (r + 1) + ", column " + (c + 1));
        row.appendChild(b);
        ws.cells.push(b);
      }
      wsGrid.appendChild(row);
    }
    wsWords.textContent = "";
    data.words.forEach(function (w) {
      var li = el("li", null, w[1]);
      li.setAttribute("data-word", w[0]);
      wsWords.appendChild(li);
    });
    wsBook.innerHTML = data.book;
    say("ws-status", "Find all " + data.words.length + " words.");
    pressOne(wsThemeBtns, document.querySelector('[data-ws-theme="' + name + '"]'));
  }
  wsThemeBtns.forEach(function (b) {
    b.addEventListener("click", function () { wsSetTheme(b.getAttribute("data-ws-theme")); });
  });
  // Tap-tap with any pointer or the keyboard (click), and drag with mouse or finger.
  wsGrid.addEventListener("pointerdown", function (e) {
    var info = wsInfo(e.target);
    if (!info) return;
    if (ws.start) return; // second tap is handled by click
    ws.dragging = true;
    ws.dragFrom = info;
    if (e.target.releasePointerCapture) { try { e.target.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ } }
  });
  wsGrid.addEventListener("pointermove", function (e) {
    if (!ws.dragging) return;
    var info = wsInfo(document.elementFromPoint(e.clientX, e.clientY));
    if (info) wsPreview(ws.dragFrom, info);
  });
  wsGrid.addEventListener("pointerup", function (e) {
    if (!ws.dragging) return;
    ws.dragging = false;
    var info = wsInfo(document.elementFromPoint(e.clientX, e.clientY));
    if (info && (info.r !== ws.dragFrom.r || info.c !== ws.dragFrom.c)) {
      ws.justDragged = true;
      setTimeout(function () { ws.justDragged = false; }, 60);
      wsTry(ws.dragFrom, info);
    }
  });
  wsGrid.addEventListener("pointercancel", function () { ws.dragging = false; wsClearPreview(); });
  wsGrid.addEventListener("click", function (e) {
    if (ws.justDragged) { ws.justDragged = false; return; }
    var info = wsInfo(e.target.closest ? e.target.closest(".ws-cell") : e.target);
    if (!info) return;
    if (!ws.start) { ws.start = info; wsPreview(info, null); say("ws-status", "Now tap the last letter of the word."); return; }
    if (ws.start.r === info.r && ws.start.c === info.c) { ws.start = null; wsClearPreview(); say("ws-status", ""); return; }
    wsTry(ws.start, info);
  });
  wsSetTheme("remember");

  /* =====================================================================
     2) Mini 6 x 6 sudoku (boxes are 2 rows by 3 columns)
     ===================================================================== */
  var SD = [
    { p: ["200504", "506321", "000010", "102003", "420130", "001200"], s: ["213564", "546321", "354612", "162453", "425136", "631245"] },
    { p: ["504003", "003500", "000000", "060214", "002050", "006132"], s: ["514623", "623541", "241365", "365214", "132456", "456132"] },
    { p: ["002004", "400000", "000003", "350601", "603040", "000302"], s: ["162534", "435216", "216453", "354621", "623145", "541362"] }
  ];
  var sdBoard = $("sd-board"), sdLevelBtns = Array.prototype.slice.call(document.querySelectorAll("[data-sd-level]"));
  var sd = { level: 0, inputs: [] };

  function sdBuild(level) {
    sd.level = level; sd.inputs = [];
    sdBoard.textContent = "";
    var data = SD[level];
    for (var r = 0; r < 6; r++) {
      for (var c = 0; c < 6; c++) {
        var given = data.p[r][c] !== "0";
        var inp = el("input", "sd-cell" + (given ? " is-given" : ""));
        inp.type = "text";
        inp.inputMode = "numeric";
        inp.autocomplete = "off";
        inp.setAttribute("aria-label", "Row " + (r + 1) + ", column " + (c + 1) + (given ? ", given " + data.p[r][c] : ", empty"));
        if (given) { inp.value = data.p[r][c]; inp.readOnly = true; inp.tabIndex = -1; }
        if (c === 2) inp.classList.add("box-right");
        if (r === 1 || r === 3) inp.classList.add("box-bottom");
        inp.setAttribute("data-r", r);
        inp.setAttribute("data-c", c);
        sdBoard.appendChild(inp);
        sd.inputs.push(inp);
      }
    }
    pressOne(sdLevelBtns, sdLevelBtns[level]);
    say("sd-status", "");
  }
  sdBoard.addEventListener("input", function (e) {
    var t = e.target;
    if (!t.classList.contains("sd-cell")) return;
    t.value = t.value.replace(/[^1-6]/g, "").slice(-1);
    t.classList.remove("is-wrong");
    if (sd.inputs.every(function (i) { return i.value; })) sdCheck();
  });
  sdBoard.addEventListener("keydown", function (e) {
    var t = e.target;
    if (!t.classList.contains("sd-cell")) return;
    var r = +t.getAttribute("data-r"), c = +t.getAttribute("data-c");
    var moves = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    if (!moves[e.key]) return;
    e.preventDefault();
    var nr = Math.min(5, Math.max(0, r + moves[e.key][0])), nc = Math.min(5, Math.max(0, c + moves[e.key][1]));
    sd.inputs[nr * 6 + nc].focus();
  });
  function sdCheck() {
    var sol = SD[sd.level].s, wrong = 0, empty = 0;
    sd.inputs.forEach(function (inp, i) {
      if (inp.readOnly) return;
      var r = Math.floor(i / 6), c = i % 6;
      if (!inp.value) { empty++; return; }
      var bad = inp.value !== sol[r][c];
      inp.classList.toggle("is-wrong", bad);
      if (bad) wrong++;
    });
    if (!wrong && !empty) { say("sd-status", "Solved! Every row, column and box checks out. Try the next level.", true); return; }
    if (wrong) say("sd-status", wrong + (wrong === 1 ? " square doesn't" : " squares don't") + " fit yet, shown in red." + (empty ? " " + empty + " still empty." : ""));
    else say("sd-status", "So far so good. " + empty + (empty === 1 ? " square" : " squares") + " to go.");
  }
  $("sd-check").addEventListener("click", sdCheck);
  $("sd-clear").addEventListener("click", function () { sdBuild(sd.level); });
  sdLevelBtns.forEach(function (b) {
    b.addEventListener("click", function () { sdBuild(+b.getAttribute("data-sd-level")); });
  });
  sdBuild(0);

  /* =====================================================================
     3) Two-minute whodunits
     ===================================================================== */
  var WD = [
    {
      title: "The missing honey jar",
      story: "On a thick, foggy morning at the harbour café, a jar of prize-winning honey vanished from the counter. You could barely see the end of the pier. Three regulars came in before 8 o'clock.",
      people: [
        ["Pearl", "the postwoman", "I dropped off the mail at quarter past seven and left right away. My bag was stuffed full. There was no room for a jar."],
        ["Felix", "the painter", "I sat by the window sketching the boats. The sun was so bright on the water that I had to squint the whole time."],
        ["Wren", "the baker's helper", "I popped in for change for our till and was back next door in two minutes."]
      ],
      answer: 1,
      why: "Felix. The morning was so foggy you could barely see the end of the pier, so there was no bright sun on the water. He wasn't sketching by the window at all."
    },
    {
      title: "The trampled pumpkin patch",
      story: "The night before the garden show, someone walked right through the prize pumpkin patch. It rained hard until midnight, then stopped. In the morning, beside the muddy boot prints, ran a line of small paw prints, every one sharp and clear.",
      people: [
        ["Lou", "the dog walker", "I walked my terrier past the patch at eleven, but it was pouring, so we stayed on the road."],
        ["Hank", "the beekeeper", "I was home and asleep by ten. I don't even own a pet."],
        ["Tess", "the florist", "I went straight home after setting up. My cat never leaves the house, and my boots are spotless."]
      ],
      answer: 0,
      why: "Lou. Any print made before midnight would have been washed away by the rain, but the paw prints were sharp and clear. So a dog crossed the patch after the rain stopped, and Lou is the one with a dog who goes out walking."
    },
    {
      title: "The raffle ticket",
      story: "On a stormy Saturday, the winning raffle ticket stub went missing from the drum at the harbour hall between 5 and 6 o'clock. The storm kept every boat tied up in the harbour all afternoon.",
      people: [
        ["Ivy", "the volunteer", "I set out chairs until 5, then walked home along the beach to change for the draw."],
        ["Ruth", "the ticket seller", "I sold tickets at the door all afternoon. I never went near the drum. Ask anyone who bought one."],
        ["Marcus", "the fisherman", "I wasn't even on the island. I came back on the six o'clock ferry and went straight to the hall."]
      ],
      answer: 2,
      why: "Marcus. No boat left the harbour that afternoon, so there was no six o'clock ferry for him to come back on. He was on the island the whole time."
    }
  ];
  var wd = { i: 0 };
  function wdShow(i) {
    wd.i = i;
    var c = WD[i], box = $("wd-case"), sus = $("wd-suspects");
    $("wd-count").textContent = "Case " + (i + 1) + " of " + WD.length;
    box.textContent = "";
    box.appendChild(el("h4", null, c.title));
    box.appendChild(el("p", null, c.story));
    var list = el("ul", "wd-statements");
    c.people.forEach(function (p) {
      var li = el("li");
      li.appendChild(el("strong", null, p[0] + ", " + p[1] + ": "));
      li.appendChild(document.createTextNode("\u201C" + p[2] + "\u201D"));
      list.appendChild(li);
    });
    box.appendChild(list);
    sus.textContent = "";
    c.people.forEach(function (p, k) {
      var b = el("button", "btn btn-ghost wd-pick", "It was " + p[0]);
      b.type = "button";
      b.addEventListener("click", function () {
        if (k === c.answer) {
          say("wd-status", "Case closed! " + c.why, true);
          sus.querySelectorAll("button").forEach(function (x) { x.disabled = true; });
          b.classList.add("is-right");
          $("wd-next").hidden = false;
          $("wd-next").textContent = i + 1 < WD.length ? "Next case" : "Start again from case 1";
        } else {
          b.disabled = true;
          say("wd-status", "Not quite. " + p[0] + "'s story fits the facts. Read the case again and look for the statement that can't be true.");
        }
      });
      sus.appendChild(b);
    });
    say("wd-status", "");
    $("wd-next").hidden = true;
  }
  $("wd-next").addEventListener("click", function () { wdShow((wd.i + 1) % WD.length); });
  wdShow(0);

  /* =====================================================================
     4) Logic grid
     ===================================================================== */
  var LG = { people: ["Mabel", "Otto", "Rosa", "Gus"], items: ["Scarf", "Mittens", "Umbrella", "Library book"], solution: [2, 0, 3, 1] };
  var lgTable = $("lg-grid"), lgCells = [];
  var LG_MARKS = ["", "\u2717", "\u2713"], LG_NAMES = ["blank", "no", "yes"];
  function lgBuild() {
    lgTable.textContent = "";
    lgCells = [];
    var head = el("tr");
    head.appendChild(el("th"));
    LG.items.forEach(function (it) { var th = el("th", null, it); th.scope = "col"; head.appendChild(th); });
    var thead = el("thead"); thead.appendChild(head); lgTable.appendChild(thead);
    var tbody = el("tbody");
    LG.people.forEach(function (p, r) {
      var tr = el("tr");
      var th = el("th", null, p); th.scope = "row"; tr.appendChild(th);
      lgCells[r] = [];
      LG.items.forEach(function (it, c) {
        var td = el("td");
        var b = el("button", "lg-cell");
        b.type = "button";
        b.setAttribute("data-state", "0");
        b.setAttribute("aria-label", p + " and " + it + ": blank");
        b.addEventListener("click", function () {
          var st = (+b.getAttribute("data-state") + 1) % 3;
          b.setAttribute("data-state", st);
          b.textContent = LG_MARKS[st];
          b.setAttribute("aria-label", p + " and " + it + ": " + LG_NAMES[st]);
          b.classList.remove("is-wrong");
        });
        td.appendChild(b); tr.appendChild(td);
        lgCells[r][c] = b;
      });
      tbody.appendChild(tr);
    });
    lgTable.appendChild(tbody);
    say("lg-status", "");
  }
  $("lg-check").addEventListener("click", function () {
    var right = 0, wrong = 0;
    lgCells.forEach(function (row, r) {
      row.forEach(function (b, c) {
        var st = +b.getAttribute("data-state");
        var isYes = LG.solution[r] === c;
        var bad = (st === 2 && !isYes) || (st === 1 && isYes);
        b.classList.toggle("is-wrong", bad);
        if (bad) wrong++;
        if (st === 2 && isYes) right++;
      });
    });
    if (wrong) say("lg-status", wrong + (wrong === 1 ? " mark doesn't" : " marks don't") + " match the clues yet, shown in red. Read the clues again.");
    else if (right === 4) say("lg-status", "Solved! Everyone gets their things back from the lost and found box.", true);
    else say("lg-status", "Nothing wrong so far. " + right + " of 4 people matched.");
  });
  $("lg-clear").addEventListener("click", lgBuild);
  lgBuild();

  /* =====================================================================
     5) Maze (a new random maze every time)
     ===================================================================== */
  var mzCanvas = $("mz-canvas"), mzCtx = mzCanvas.getContext && mzCanvas.getContext("2d");
  var mzSizeBtns = Array.prototype.slice.call(document.querySelectorAll("[data-mz-size]"));
  var mz = { n: 7, walls: null, pos: [0, 0], trail: [], moves: 0, done: false };
  // walls[r][c] = [top, right, bottom, left]
  function mzGenerate(n) {
    var walls = [], seen = [], r, c;
    for (r = 0; r < n; r++) { walls[r] = []; seen[r] = []; for (c = 0; c < n; c++) { walls[r][c] = [true, true, true, true]; seen[r][c] = false; } }
    var stack = [[0, 0]]; seen[0][0] = true;
    var dirs = [[-1, 0, 0, 2], [0, 1, 1, 3], [1, 0, 2, 0], [0, -1, 3, 1]];
    while (stack.length) {
      var cur = stack[stack.length - 1], opts = [];
      dirs.forEach(function (d) {
        var nr = cur[0] + d[0], nc = cur[1] + d[1];
        if (nr >= 0 && nc >= 0 && nr < n && nc < n && !seen[nr][nc]) opts.push([nr, nc, d[2], d[3]]);
      });
      if (!opts.length) { stack.pop(); continue; }
      var pick = opts[Math.floor(Math.random() * opts.length)];
      walls[cur[0]][cur[1]][pick[2]] = false;
      walls[pick[0]][pick[1]][pick[3]] = false;
      seen[pick[0]][pick[1]] = true;
      stack.push([pick[0], pick[1]]);
    }
    return walls;
  }
  function mzNew(n) {
    if (n) mz.n = n;
    mz.walls = mzGenerate(mz.n);
    mz.pos = [0, 0]; mz.trail = [[0, 0]]; mz.moves = 0; mz.done = false;
    pressOne(mzSizeBtns, document.querySelector('[data-mz-size="' + mz.n + '"]'));
    say("mz-status", "Start at the top left. The fern is at the bottom right.");
    mzDraw();
  }
  function mzDraw() {
    if (!mzCtx) return;
    var ratio = window.devicePixelRatio || 1;
    var cssSize = Math.min(mzCanvas.clientWidth || 480, 520);
    if (mzCanvas.width !== Math.round(cssSize * ratio)) {
      mzCanvas.width = Math.round(cssSize * ratio);
      mzCanvas.height = Math.round(cssSize * ratio);
    }
    var ctx = mzCtx, size = cssSize, pad = 6, n = mz.n, cell = (size - pad * 2) / n;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = "#fffdf9";
    ctx.fillRect(0, 0, size, size);
    // trail
    ctx.strokeStyle = "rgba(217, 87, 63, .35)";
    ctx.lineWidth = Math.max(3, cell * 0.22);
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath();
    mz.trail.forEach(function (p, i) {
      var x = pad + p[1] * cell + cell / 2, y = pad + p[0] * cell + cell / 2;
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    });
    ctx.stroke();
    // walls
    ctx.strokeStyle = "#1e2a3a";
    ctx.lineWidth = Math.max(2, Math.min(4, cell * 0.09));
    ctx.lineCap = "square";
    ctx.beginPath();
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        var x = pad + c * cell, y = pad + r * cell, w = mz.walls[r][c];
        if (w[0] && !(r === 0 && c === 0)) { ctx.moveTo(x, y); ctx.lineTo(x + cell, y); }
        if (w[1]) { ctx.moveTo(x + cell, y); ctx.lineTo(x + cell, y + cell); }
        if (w[2] && !(r === n - 1 && c === n - 1)) { ctx.moveTo(x, y + cell); ctx.lineTo(x + cell, y + cell); }
        if (w[3]) { ctx.moveTo(x, y); ctx.lineTo(x, y + cell); }
      }
    }
    ctx.stroke();
    // fern (goal): a green leaf
    var gx = pad + (n - 1) * cell + cell / 2, gy = pad + (n - 1) * cell + cell / 2, gs = cell * 0.34;
    ctx.fillStyle = "#2e5e4e";
    ctx.beginPath();
    ctx.moveTo(gx, gy - gs);
    ctx.quadraticCurveTo(gx + gs, gy, gx, gy + gs);
    ctx.quadraticCurveTo(gx - gs, gy, gx, gy - gs);
    ctx.fill();
    ctx.strokeStyle = "#e3ece5"; ctx.lineWidth = Math.max(1, cell * 0.04);
    ctx.beginPath(); ctx.moveTo(gx, gy - gs * 0.8); ctx.lineTo(gx, gy + gs * 0.9); ctx.stroke();
    // kite (player): an orange diamond with a tail
    var kx = pad + mz.pos[1] * cell + cell / 2, ky = pad + mz.pos[0] * cell + cell / 2, ks = cell * 0.32;
    ctx.strokeStyle = "#d9573f"; ctx.lineWidth = Math.max(1.5, cell * 0.05);
    ctx.beginPath(); ctx.moveTo(kx, ky + ks); ctx.quadraticCurveTo(kx - ks * 0.6, ky + ks * 1.3, kx + ks * 0.2, ky + ks * 1.5); ctx.stroke();
    ctx.fillStyle = "#d9573f";
    ctx.beginPath();
    ctx.moveTo(kx, ky - ks); ctx.lineTo(kx + ks * 0.75, ky); ctx.lineTo(kx, ky + ks); ctx.lineTo(kx - ks * 0.75, ky);
    ctx.closePath(); ctx.fill();
  }
  function mzMove(dir) {
    if (mz.done || !mz.walls) return;
    var d = { up: [-1, 0, 0], right: [0, 1, 1], down: [1, 0, 2], left: [0, -1, 3] }[dir];
    if (!d) return;
    var r = mz.pos[0], c = mz.pos[1];
    if (mz.walls[r][c][d[2]]) return;
    var nr = r + d[0], nc = c + d[1];
    if (nr < 0 || nc < 0 || nr >= mz.n || nc >= mz.n) return;
    mz.pos = [nr, nc]; mz.moves++;
    var prev = mz.trail[mz.trail.length - 2];
    if (prev && prev[0] === nr && prev[1] === nc) mz.trail.pop(); // stepping back erases the trail
    else mz.trail.push([nr, nc]);
    if (nr === mz.n - 1 && nc === mz.n - 1) {
      mz.done = true;
      say("mz-status", "You made it to the fern in " + mz.moves + " moves! Tap New maze to play again.", true);
    }
    mzDraw();
  }
  document.querySelectorAll("[data-mz-move]").forEach(function (b) {
    b.addEventListener("click", function () { mzMove(b.getAttribute("data-mz-move")); });
  });
  mzCanvas.addEventListener("keydown", function (e) {
    var k = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" }[e.key];
    if (k) { e.preventDefault(); mzMove(k); }
  });
  // Swipe: each swipe moves along the corridor until the next turn or junction.
  var swipe = null;
  mzCanvas.addEventListener("pointerdown", function (e) { swipe = [e.clientX, e.clientY]; });
  mzCanvas.addEventListener("pointerup", function (e) {
    if (!swipe) return;
    var dx = e.clientX - swipe[0], dy = e.clientY - swipe[1];
    swipe = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
    var dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
    mzSlide(dir);
  });
  function mzOpenCount(r, c) { return mz.walls[r][c].filter(function (w) { return !w; }).length; }
  function mzSlide(dir) {
    var steps = 0;
    while (steps < mz.n * mz.n) {
      var before = mz.pos.join(",");
      mzMove(dir);
      if (mz.pos.join(",") === before || mz.done) break;
      steps++;
      if (mzOpenCount(mz.pos[0], mz.pos[1]) !== 2) break; // stop at junctions and dead ends
      var w = mz.walls[mz.pos[0]][mz.pos[1]];
      var idx = { up: 0, right: 1, down: 2, left: 3 }[dir];
      if (w[idx]) break; // corridor turns here
    }
  }
  mzSizeBtns.forEach(function (b) {
    b.addEventListener("click", function () { mzNew(+b.getAttribute("data-mz-size")); });
  });
  $("mz-new").addEventListener("click", function () { mzNew(); });
  window.addEventListener("resize", function () { if (!$("play-maze").hidden) mzDraw(); });
  onShow.maze = function () { mzDraw(); };
  mzNew(7);

  /* =====================================================================
     6) Escape the treehouse (four-number lock)
     ===================================================================== */
  var erDigits = Array.prototype.slice.call(document.querySelectorAll(".er-digit"));
  var erTries = 0;
  erDigits.forEach(function (inp, i) {
    inp.addEventListener("input", function () {
      inp.value = inp.value.replace(/\D/g, "").slice(-1);
      if (inp.value && erDigits[i + 1]) erDigits[i + 1].focus();
    });
    inp.addEventListener("keydown", function (e) {
      if (e.key === "Backspace" && !inp.value && erDigits[i - 1]) erDigits[i - 1].focus();
      if (e.key === "Enter") $("er-try").click();
    });
  });
  $("er-try").addEventListener("click", function () {
    var code = erDigits.map(function (d) { return d.value; }).join("");
    var lock = document.querySelector(".er-lock");
    if (code.length < 4) { say("er-status", "The lock needs all four numbers."); return; }
    if (code === "5972") {
      lock.classList.add("is-open");
      say("er-status", "Click! The lock pops open and the treehouse door swings wide. You escaped!", true);
      return;
    }
    erTries++;
    lock.classList.remove("is-shake");
    void lock.offsetWidth; // restart the shake animation
    lock.classList.add("is-shake");
    say("er-status", "The lock doesn't budge. Check your notes and try again.");
    if (erTries >= 2) $("er-hints").hidden = false;
  });

  /* ---------- Open the game named in the address, if any ---------- */
  var m = /^#play-([a-z-]+)$/.exec(location.hash || "");
  if (m && showGame(m[1], false)) {
    var g = $("play-" + m[1]);
    if (g && g.scrollIntoView) g.scrollIntoView();
  }
})();
