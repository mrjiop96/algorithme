(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var NB = " ";
  var CLE_STOCK = "voisins-chiffres-v1";

  /* ---------- le cœur : les k plus proches voisins ---------- */
  // items : liste d'objets avec une étiquette « l » ; dist(item) : distance à l'objet inconnu
  function plusProches(items, dist, k) {
    return items.map(function (p, i) { return { i: i, p: p, d: dist(p) }; })
      .sort(function (a, b) { return a.d - b.d || a.i - b.i; })
      .slice(0, k);
  }
  // vote : la majorité gagne ; en cas d'égalité, celui qui a le voisin le plus proche
  function voter(vs) {
    var compte = {}, ordre = [];
    vs.forEach(function (v) {
      if (!(v.p.l in compte)) { compte[v.p.l] = 0; ordre.push(v.p.l); }
      compte[v.p.l]++;
    });
    var gagnant = ordre[0];
    ordre.forEach(function (l) { if (compte[l] > compte[gagnant]) gagnant = l; });
    return { compte: compte, gagnant: gagnant };
  }

  /* ---------- outils SVG ---------- */
  function s(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var a in attrs) e.setAttribute(a, attrs[a]);
    if (parent) parent.appendChild(e);
    return e;
  }
  var el = function (id) { return document.getElementById(id); };

  // petit dessin de pomme ou de poire, centré en (0,0)
  function picto(l, parent, taille) {
    var g = s("g", {}, parent), k = (taille || 1);
    if (l === "pomme") {
      s("circle", { cx: 0, cy: 1, r: 9 * k, fill: "#c8372d", stroke: "#7d1f19", "stroke-width": 1.2 }, g);
      s("path", { d: "M0," + (-7 * k) + " L1," + (-12 * k), stroke: "#5a3a1a", "stroke-width": 1.6, fill: "none" }, g);
      s("path", { d: "M1," + (-10 * k) + " q" + (6 * k) + "," + (-4 * k) + " " + (7 * k) + "," + (1 * k) + " q" + (-5 * k) + "," + (3 * k) + " " + (-7 * k) + "," + (-1 * k) + "z", fill: "#3e8a3a" }, g);
    } else {
      var m = k;
      s("path", { d: "M0," + (-11 * m) + " C" + (3.5 * m) + "," + (-11 * m) + " " + (4 * m) + "," + (-6 * m) + " " + (4.5 * m) + "," + (-3 * m) +
        " C" + (11 * m) + "," + (1 * m) + " " + (9 * m) + "," + (11 * m) + " 0," + (11 * m) +
        " C" + (-9 * m) + "," + (11 * m) + " " + (-11 * m) + "," + (1 * m) + " " + (-4.5 * m) + "," + (-3 * m) +
        " C" + (-4 * m) + "," + (-6 * m) + " " + (-3.5 * m) + "," + (-11 * m) + " 0," + (-11 * m) + "z",
        fill: "#9bc443", stroke: "#4f7a1a", "stroke-width": 1.2 }, g);
      s("path", { d: "M0," + (-11 * m) + " L1.5," + (-15 * m), stroke: "#5a3a1a", "stroke-width": 1.6, fill: "none" }, g);
    }
    return g;
  }

  /* ============================================================
     Modes 1 et 2 : le graphique des fruits
     ============================================================ */
  var X0 = 50, Y0 = 410, T = 400;   // coin bas gauche du graphique, côté
  function px(x) { return X0 + x * T; }
  function py(y) { return Y0 - y * T; }

  // x = rondeur (0 allongé, 1 rond), y = couleur (0 vert-jaune, 1 rouge) ; b = fruit « bizarre » mal étiqueté
  var DEPART = [];
  [[.62, .70], [.70, .62], [.78, .75], [.85, .66], [.58, .58], [.72, .84], [.90, .80], [.66, .50], [.80, .55], [.52, .72], [.76, .90], [.60, .82], [.88, .52], [.68, .74]]
    .forEach(function (a) { DEPART.push({ x: a[0], y: a[1], l: "pomme" }); });
  [[.20, .30], [.30, .22], [.12, .40], [.38, .35], [.25, .48], [.18, .15], [.42, .28], [.33, .45], [.08, .28], [.28, .10], [.45, .44], [.15, .55], [.36, .14], [.48, .52]]
    .forEach(function (a) { DEPART.push({ x: a[0], y: a[1], l: "poire" }); });
  DEPART.push({ x: .22, y: .26, l: "pomme", b: true });   // une pomme perdue chez les poires
  DEPART.push({ x: .80, y: .70, l: "poire", b: true });   // une poire perdue chez les pommes

  var MYSTERES = [
    { x: .75, y: .68, l: "pomme" },
    { x: .27, y: .32, l: "poire" },
    { x: .52, y: .48, l: "poire" },
    { x: .60, y: .40, l: "pomme" },
    { x: .21, y: .30, l: "poire" },
    { x: .81, y: .73, l: "pomme" }
  ];

  var K = 3, mode = "fruit";
  var fruits = DEPART.map(function (f) { return f; });
  var ajoutes = [];
  var ajoutType = "pomme";
  var deplace = false, iMyst = 0, myst = null, pari = null, revele = false, anim = null;
  var svg = el("graphe"), gFond, gTraits, gCercle, gPts, gMyst, mystEl, mystCorps, mystTxt;
  var elMsg = el("message"), elVote = el("vote");

  function toutes() { return fruits.concat(ajoutes); }
  function voisinsDe(q, k) {
    return plusProches(toutes(), function (p) { var dx = p.x - q.x, dy = p.y - q.y; return Math.sqrt(dx * dx + dy * dy); }, k);
  }

  function construireGraphe() {
    var i;
    for (i = 0; i <= 10; i++) {
      s("line", { x1: px(i / 10), y1: py(0), x2: px(i / 10), y2: py(1), "class": "quadrillage" }, svg);
      s("line", { x1: px(0), y1: py(i / 10), x2: px(1), y2: py(i / 10), "class": "quadrillage" }, svg);
    }
    gFond = s("g", {}, svg);
    s("rect", { x: px(0), y: py(1), width: T, height: T, fill: "none", "class": "axe" }, svg);
    var t = s("text", { x: px(.5), y: 445, "text-anchor": "middle" }, svg);
    t.textContent = "rondeur du fruit  (allongé → rond)";
    t = s("text", { transform: "translate(16," + py(.5) + ") rotate(-90)", "text-anchor": "middle" }, svg);
    t.textContent = "couleur  (vert-jaune → rouge)";
    gTraits = s("g", {}, svg);
    gCercle = s("g", {}, svg);
    gPts = s("g", {}, svg);
    gMyst = s("g", { "class": "mystere" }, svg);
    mystCorps = s("circle", { r: 17, "class": "corps" }, gMyst);
    mystTxt = s("text", {}, gMyst);
    mystTxt.textContent = "?";
    mystEl = gMyst;
  }

  function dessinePoints() {
    gPts.textContent = "";
    toutes().forEach(function (f) {
      var g = picto(f.l, gPts, 1);
      g.setAttribute("transform", "translate(" + px(f.x) + "," + py(f.y) + ") scale(.78)");
      if (f.b && mode === "carte") {
        s("circle", { cx: px(f.x), cy: py(f.y), r: 15, "class": "bizarre" }, gPts);
      }
    });
  }

  function placeMyst() {
    mystEl.setAttribute("transform", "translate(" + px(myst.x) + "," + py(myst.y) + ")");
    mystEl.setAttribute("class", "mystere" + (revele ? " " + voter(voisinsDe(myst, K)).gagnant : ""));
  }

  // montre cercle + traits ; r = rayon courant (en unités du graphique) ; r négatif = rien
  function dessineVoisins(vs, r) {
    gTraits.textContent = ""; gCercle.textContent = "";
    if (r <= 0) return;
    s("circle", { cx: px(myst.x), cy: py(myst.y), r: r * T, "class": "cercle" }, gCercle);
    vs.forEach(function (v) {
      if (v.d <= r + 1e-9) {
        s("line", { x1: px(myst.x), y1: py(myst.y), x2: px(v.p.x), y2: py(v.p.y), "class": "trait" }, gTraits);
        s("circle", { cx: px(v.p.x), cy: py(v.p.y), r: 15, "class": "halo" }, gTraits);
      }
    });
  }

  function texteVote(vs) {
    var r = voter(vs), n = vs.length, a = r.compte.pomme || 0, b = r.compte.poire || 0;
    return { r: r, a: a, b: b, n: n };
  }
  function afficheVote(vs) {
    var v = texteVote(vs);
    elVote.hidden = false; elVote.textContent = "";
    ["pomme", "poire"].forEach(function (l) {
      var n = v.r.compte[l] || 0;
      var sp = document.createElement("span");
      sp.className = "bulle" + (v.r.gagnant === l ? " gagne" : "");
      var sv = s("svg", { width: 26, height: 26, viewBox: "-14 -17 28 32" });
      picto(l, sv, .9);
      sp.appendChild(sv);
      sp.appendChild(document.createTextNode(n + NB + (n > 1 ? l + "s" : l)));
      elVote.appendChild(sp);
    });
    return v;
  }

  function majFruit(instant) {
    if (anim) { cancelAnimationFrame(anim); anim = null; }
    placeMyst();
    if (!revele) {
      dessineVoisins([], 0);
      elVote.hidden = true;
      elMsg.className = "message";
      elMsg.textContent = pari ? "" : "Pomme ou poire ? Fais ton pari avec un des deux boutons.";
      return;
    }
    var vs = voisinsDe(myst, K), dk = vs[vs.length - 1].d;
    function fin() {
      dessineVoisins(vs, dk);
      var v = afficheVote(vs), verdict = v.r.gagnant;
      var pariOk = pari === verdict;
      elMsg.className = "message" + (verdict === myst.l ? " bravo" : "");
      elMsg.textContent = "Avec k" + NB + "=" + NB + K + ", l'ordinateur répond «" + NB + verdict + NB + "». " +
        (pari ? "Toi, tu avais parié «" + NB + pari + NB + "»" + (pariOk ? " : pareil." : " : pas pareil.") : "") +
        (deplace ? " Tu as déplacé le fruit : la réponse peut changer." : " Le vrai fruit était une " + myst.l + (verdict === myst.l ? "." : " : la machine s'est trompée !"));
      el("btn-suivant").hidden = false;
    }
    if (instant) { fin(); return; }
    var t0 = null, DUREE = 1100;
    elVote.hidden = true; elMsg.textContent = "Le cercle grandit jusqu'à toucher " + K + " voisin" + (K > 1 ? "s" : "") + "…";
    el("btn-suivant").hidden = true;
    function pas(t) {
      if (t0 === null) t0 = t;
      var u = Math.min(1, (t - t0) / DUREE);
      if (u >= 1) { anim = null; fin(); return; }
      dessineVoisins(vs, dk * u);
      anim = requestAnimationFrame(pas);
    }
    anim = requestAnimationFrame(pas);
  }

  function nouveauMyst() {
    myst = { x: MYSTERES[iMyst % MYSTERES.length].x, y: MYSTERES[iMyst % MYSTERES.length].y, l: MYSTERES[iMyst % MYSTERES.length].l };
    pari = null; revele = false; deplace = false;
    el("paris").hidden = false; el("btn-suivant").hidden = true;
    majFruit(true);
  }

  /* ---------- mode 2 : la carte ---------- */
  var N = 28, cellules = [], CELL = T / N;
  function construireCarte() {
    var i, j;
    for (j = 0; j < N; j++) for (i = 0; i < N; i++) {
      cellules.push(s("rect", { x: px(i / N), y: py((j + 1) / N), width: CELL, height: CELL, fill: "none", "shape-rendering": "crispEdges" }, gFond));
    }
  }
  function colorieCarte() {
    var i, j, q = {}, pts = toutes();
    for (j = 0; j < N; j++) for (i = 0; i < N; i++) {
      q.x = (i + .5) / N; q.y = (j + .5) / N;
      var r = voter(plusProches(pts, function (p) { var dx = p.x - q.x, dy = p.y - q.y; return dx * dx + dy * dy; }, K));
      var frac = (r.compte[r.gagnant]) / K;
      var coul = r.gagnant === "pomme" ? [200, 55, 45] : [127, 174, 53], a = .18 + .42 * frac;
      cellules[j * N + i].setAttribute("fill", "rgb(" + coul.map(function (c) { return Math.round(c * a + 255 * (1 - a)); }).join(",") + ")");
    }
  }
  function effaceCarte() { cellules.forEach(function (c) { c.setAttribute("fill", "none"); }); }
  function messageCarte() {
    var t;
    if (K === 1) t = "k" + NB + "=" + NB + "1 : chaque exemple décide tout seul de son coin. Les fruits mal étiquetés (cerclés de pointillés) forment des îlots. La frontière est en dentelle.";
    else if (K <= 3) t = "k" + NB + "=" + NB + K + " : un exemple bizarre ne suffit plus à créer un îlot, sauf s'il est entouré de peu d'amis.";
    else t = "k" + NB + "=" + NB + K + " : la frontière est lisse. Les fruits bizarres sont noyés dans la majorité.";
    if (ajoutes.length) t += " Tu as ajouté " + ajoutes.length + " exemple" + (ajoutes.length > 1 ? "s" : "") + " : la machine a appris.";
    elMsg.className = "message"; elMsg.textContent = t;
  }
  function majCarte() { dessinePoints(); colorieCarte(); messageCarte(); }

  /* ---------- événements du graphique ---------- */
  function coord(e) {
    var r = svg.getBoundingClientRect(), f = 470 / r.width;
    return { x: ((e.clientX - r.left) * f - X0) / T, y: (Y0 - (e.clientY - r.top) * f) / T };
  }
  var glisse = false;
  function borne(v) { return Math.max(0.01, Math.min(0.99, v)); }
  svg.addEventListener("pointerdown", function (e) {
    var c = coord(e);
    if (mode === "fruit") {
      glisse = true; svg.setPointerCapture(e.pointerId);
      myst.x = borne(c.x); myst.y = borne(c.y); deplace = true; majFruit(true);
    } else if (mode === "carte") {
      if (c.x < 0 || c.x > 1 || c.y < 0 || c.y > 1) return;
      var l = ajoutType;
      if (e.shiftKey) l = l === "pomme" ? "poire" : "pomme";
      ajoutes.push({ x: c.x, y: c.y, l: l });
      majCarte();
    }
  });
  svg.addEventListener("pointermove", function (e) {
    if (!glisse) return;
    var c = coord(e);
    myst.x = borne(c.x); myst.y = borne(c.y); deplace = true;
    if (revele) majFruit(true); else placeMyst();
  });
  function finGlisse() { glisse = false; }
  svg.addEventListener("pointerup", finGlisse);
  svg.addEventListener("pointercancel", finGlisse);

  /* ---------- boutons ---------- */
  function construireK() {
    var zone = el("choix-k");
    [1, 3, 5, 7].forEach(function (k) {
      var b = document.createElement("button");
      b.textContent = k; b.setAttribute("data-k", k);
      if (k === K) b.className = "actif";
      b.addEventListener("click", function () {
        K = k;
        Array.prototype.forEach.call(zone.children, function (x) { x.className = x === b ? "actif" : ""; });
        if (mode === "fruit") majFruit(true); else if (mode === "carte") majCarte();
      });
      zone.appendChild(b);
    });
  }
  function parier(l) {
    if (revele) return;
    pari = l; revele = true; el("paris").hidden = true; majFruit(false);
  }
  el("btn-pomme").addEventListener("click", function () { parier("pomme"); });
  el("btn-poire").addEventListener("click", function () { parier("poire"); });
  el("btn-suivant").addEventListener("click", function () { iMyst++; nouveauMyst(); });

  function choixAjout(l) {
    ajoutType = l;
    el("btn-ajout-pomme").className = l === "pomme" ? "actif-ajout" : "";
    el("btn-ajout-poire").className = l === "poire" ? "actif-ajout" : "";
  }
  el("btn-ajout-pomme").addEventListener("click", function () { choixAjout("pomme"); });
  el("btn-ajout-poire").addEventListener("click", function () { choixAjout("poire"); });
  el("btn-retirer").addEventListener("click", function () { ajoutes = []; majCarte(); });

  function afficheMode(m) {
    mode = m;
    if (anim) { cancelAnimationFrame(anim); anim = null; }
    ["fruit", "carte", "chiffre"].forEach(function (x) {
      el("btn-mode-" + x).className = "mode" + (x === m ? " actif" : "");
    });
    el("zone-graphe").hidden = m === "chiffre";
    el("panneau-fruit").hidden = m !== "fruit";
    el("panneau-carte").hidden = m !== "carte";
    el("panneau-chiffre").hidden = m !== "chiffre";
    svg.setAttribute("data-mode", m);
    el("choix-k").parentNode.hidden = false;
    if (m === "fruit") {
      effaceCarte(); dessinePoints(); gMyst.style.display = "";
      majFruit(true);
    } else if (m === "carte") {
      gMyst.style.display = "none"; dessineVoisins([], 0); elVote.hidden = true;
      majCarte();
    } else {
      elVote.hidden = true;
      majChiffre();
    }
  }
  ["fruit", "carte", "chiffre"].forEach(function (m) {
    el("btn-mode-" + m).addEventListener("click", function () { afficheMode(m); });
  });

  /* ============================================================
     Mode 3 : devine le chiffre (grille 8 × 8)
     ============================================================ */
  var G = 8;
  // trois façons d'écrire chaque chiffre, dessinées à la main
  var STYLES = {
    0: [["..####..", ".#....#.", "#......#", "#......#", "#......#", "#......#", ".#....#.", "..####.."],
        [".######.", ".#....#.", ".#....#.", ".#....#.", ".#....#.", ".#....#.", ".#....#.", ".######."],
        ["..####..", ".##..##.", ".#....#.", ".#....#.", ".#....#.", ".#....#.", ".##..##.", "..####.."]],
    1: [["...##...", "..###...", ".####...", "...##...", "...##...", "...##...", "...##...", ".######."],
        ["....#...", "...##...", "..#.#...", "....#...", "....#...", "....#...", "....#...", "..####.."],
        ["...#....", "...#....", "...#....", "...#....", "...#....", "...#....", "...#....", ".#####.."]],
    2: [["..####..", ".#....#.", "......#.", ".....#..", "....#...", "..##....", ".#......", ".######."],
        ["..###...", ".#...#..", ".....#..", "....#...", "...#....", "..#.....", ".#......", ".#####.."],
        [".####...", "#....#..", ".....#..", "....#...", "...#....", "..#.....", ".#......", "######.."]],
    3: [[".#####..", "......#.", "......#.", "..####..", "......#.", "......#.", "......#.", ".#####.."],
        [".####...", ".....#..", ".....#..", "...##...", ".....#..", ".....#..", ".....#..", ".####..."],
        ["..###...", ".#...#..", ".....#..", "...##...", ".....#..", ".....#..", ".#...#..", "..###..."]],
    4: [["....#...", "...##...", "..#.#...", ".#..#...", ".#####..", "....#...", "....#...", "....#..."],
        [".#..#...", ".#..#...", ".#..#...", ".####...", "....#...", "....#...", "....#...", "....#..."],
        ["...#....", "..##....", ".#.#....", "#..#....", "######..", "...#....", "...#....", "...#...."]],
    5: [[".######.", ".#......", ".#......", ".#####..", "......#.", "......#.", ".#....#.", "..####.."],
        [".#####..", ".#......", ".#......", ".####...", ".....#..", ".....#..", ".#...#..", "..###..."],
        ["######..", "#.......", "#.......", "#####...", ".....#..", ".....#..", "#....#..", ".####..."]],
    6: [["..###...", ".#......", "#.......", "#.####..", "##....#.", "#.....#.", ".#....#.", "..####.."],
        ["...##...", "..#.....", ".#......", ".#####..", ".#....#.", ".#....#.", ".#....#.", "..####.."],
        ["...###..", "..#.....", ".#......", ".####...", ".#...#..", ".#...#..", ".#...#..", "..###..."]],
    7: [[".######.", "......#.", ".....#..", "....#...", "....#...", "...#....", "...#....", "...#...."],
        ["######..", ".....#..", "....#...", "....#...", "...#....", "...#....", "..#.....", "..#....."],
        [".#####..", ".....#..", ".....#..", "....#...", "....#...", "....#...", "....#...", "....#..."]],
    8: [["..####..", ".#....#.", ".#....#.", "..####..", ".#....#.", ".#....#.", ".#....#.", "..####.."],
        ["..###...", ".#...#..", ".#...#..", "..###...", ".#...#..", "#.....#.", "#.....#.", ".#####.."],
        ["..###...", ".#...#..", ".#...#..", "..###...", ".#...#..", ".#...#..", ".#...#..", "..###..."]],
    9: [["..####..", ".#....#.", ".#....#.", "..#####.", "......#.", "......#.", ".....#..", "..###..."],
        ["..###...", ".#...#..", ".#...#..", "..####..", ".....#..", ".....#..", ".....#..", ".....#.."],
        ["..###...", ".#...#..", ".#...#..", ".#...#..", "..####..", ".....#..", "....#...", "..##...."]]
  };

  function depuisTexte(rows) {
    var g = [];
    rows.forEach(function (r) { for (var i = 0; i < G; i++) g.push(r.charAt(i) === "#" ? 1 : 0); });
    return g;
  }
  // même trait, mais « au gros crayon » : chaque point s'élargit d'un cran vers la droite
  function epaissi(g) {
    var o = g.slice(), r, c;
    for (r = 0; r < G; r++) for (c = 1; c < G; c++) if (g[r * G + c - 1]) o[r * G + c] = 1;
    return o;
  }
  // recentre le dessin dans la grille (un chiffre décalé reste le même chiffre)
  function centre(g) {
    var r0 = G, r1 = -1, c0 = G, c1 = -1, r, c, o = [], i;
    for (r = 0; r < G; r++) for (c = 0; c < G; c++) if (g[r * G + c]) {
      r0 = Math.min(r0, r); r1 = Math.max(r1, r); c0 = Math.min(c0, c); c1 = Math.max(c1, c);
    }
    if (r1 < 0) return g.slice();
    var dr = Math.floor((G - (r1 - r0 + 1)) / 2) - r0, dc = Math.floor((G - (c1 - c0 + 1)) / 2) - c0;
    for (i = 0; i < G * G; i++) o.push(0);
    for (r = r0; r <= r1; r++) for (c = c0; c <= c1; c++) if (g[r * G + c]) o[(r + dr) * G + c + dc] = 1;
    return o;
  }
  // flou léger : deux dessins un peu décalés restent proches
  function flou(g) {
    var o = [], r, c, dr, dc, w, tot, v;
    for (r = 0; r < G; r++) for (c = 0; c < G; c++) {
      tot = 0; v = 0;
      for (dr = -1; dr <= 1; dr++) for (dc = -1; dc <= 1; dc++) {
        w = (dr === 0 ? 2 : 1) * (dc === 0 ? 2 : 1);
        tot += w;
        if (r + dr >= 0 && r + dr < G && c + dc >= 0 && c + dc < G) v += w * g[(r + dr) * G + c + dc];
      }
      o.push(v / tot);
    }
    return o;
  }
  function prepare(g) { return flou(centre(g)); }
  function distGrille(a, b) {
    var d = 0;
    for (var i = 0; i < a.length; i++) d += (a[i] - b[i]) * (a[i] - b[i]);
    return Math.sqrt(d);
  }

  var EXEMPLES = [];
  for (var ch = 0; ch <= 9; ch++) STYLES[ch].forEach(function (rows) {
    var g = depuisTexte(rows);
    [g, epaissi(g)].forEach(function (x, idx) {
      if (idx === 1 && rows === STYLES[ch][1]) return;   // 5 exemples par chiffre
      EXEMPLES.push({ l: String(ch), g: x, v: prepare(x) });
    });
  });
  var mes = [];
  function charge() {
    try {
      var j = JSON.parse(localStorage.getItem(CLE_STOCK) || "[]");
      if (Array.isArray(j)) j.forEach(function (o) {
        if (o && o.g && o.g.length === G * G && /^[0-9]$/.test(o.l)) mes.push({ l: o.l, g: o.g, v: prepare(o.g), perso: true });
      });
    } catch (e) { mes = []; }
  }
  function sauve() {
    try { localStorage.setItem(CLE_STOCK, JSON.stringify(mes.map(function (o) { return { l: o.l, g: o.g }; }))); } catch (e) { }
  }
  function tousExemples() { return EXEMPLES.concat(mes); }
  function devine(g, k) {
    var v = prepare(g);
    var vs = plusProches(tousExemples(), function (p) { return distGrille(p.v, v); }, k || 3);
    return { vs: vs, r: voter(vs) };
  }

  var dessin = [], svgG = el("grille"), cases = [], elRep = el("reponse"), elTrois = el("trois");
  var ecrit = false, valeur = 1, dernier = null;
  function construireGrille() {
    var i, r, c, cs = 240 / G;
    for (i = 0; i < G * G; i++) {
      dessin.push(0); r = Math.floor(i / G); c = i % G;
      cases.push(s("rect", { x: c * cs, y: r * cs, width: cs, height: cs }, svgG));
    }
  }
  function caseSous(e) {
    var rc = svgG.getBoundingClientRect();
    var c = Math.floor((e.clientX - rc.left) / rc.width * G), r = Math.floor((e.clientY - rc.top) / rc.height * G);
    if (c < 0 || c >= G || r < 0 || r >= G) return -1;
    return r * G + c;
  }
  function pose(e) {
    var i = caseSous(e);
    if (i < 0 || dessin[i] === valeur) return;
    dessin[i] = valeur; cases[i].setAttribute("class", valeur ? "plein" : "");
    majChiffre();
  }
  svgG.addEventListener("pointerdown", function (e) {
    var i = caseSous(e); if (i < 0) return;
    svgG.setPointerCapture(e.pointerId);
    valeur = dessin[i] ? 0 : 1; ecrit = true; pose(e);
  });
  svgG.addEventListener("pointermove", function (e) { if (ecrit) pose(e); });
  svgG.addEventListener("pointerup", function () { ecrit = false; });
  svgG.addEventListener("pointercancel", function () { ecrit = false; });
  el("btn-effacer").addEventListener("click", function () {
    dessin = dessin.map(function () { return 0; });
    cases.forEach(function (c) { c.setAttribute("class", ""); });
    el("msg-appris").textContent = "";
    majChiffre();
  });

  function miniGrille(g) {
    var sv = s("svg", { viewBox: "0 0 " + G + " " + G }), r, c;
    for (r = 0; r < G; r++) for (c = 0; c < G; c++) s("rect", { x: c, y: r, width: 1, height: 1, "class": g[r * G + c] ? "plein" : "" }, sv);
    return sv;
  }
  function majChiffre() {
    var vide = !dessin.some(function (x) { return x; });
    elTrois.textContent = ""; el("correction").hidden = vide;
    if (vide) { elRep.className = "message"; elRep.textContent = "Dessine un chiffre pour commencer."; dernier = null; return; }
    var d = devine(dessin, 3); dernier = d;
    var cmpt = d.r.compte, n = d.vs.length, g = d.r.gagnant;
    d.vs.forEach(function (v) {
      var div = document.createElement("div");
      div.className = "voisin" + (v.p.l === g ? " gagne" : "");
      div.appendChild(miniGrille(centre(v.p.g)));
      var b = document.createElement("b"); b.textContent = v.p.l; div.appendChild(b);
      var sm = document.createElement("small"); sm.textContent = v.p.perso ? "ton dessin" : "exemple"; div.appendChild(sm);
      elTrois.appendChild(div);
    });
    elRep.className = "message";
    elRep.textContent = "Je pense que c'est un " + g + ". " + cmpt[g] + NB + "voisin" + (cmpt[g] > 1 ? "s" : "") + " sur " + n + " le disent" +
      (cmpt[g] === 1 ? " (trois avis différents : je prends le plus proche)." : ".");
  }
  function construireBoutonsChiffres() {
    var z = el("boutons-chiffres");
    for (var c = 0; c <= 9; c++) (function (c) {
      var b = document.createElement("button");
      b.textContent = "C'était un " + c; b.style.padding = "6px 10px";
      b.addEventListener("click", function () {
        var g = dessin.slice();
        mes.push({ l: String(c), g: g, v: prepare(g), perso: true }); sauve();
        el("msg-appris").textContent = "Merci ! J'ai retenu ton dessin comme un " + c + ". Il me sert maintenant d'exemple (" + mes.length + " dessin" + (mes.length > 1 ? "s" : "") + " à toi, gardé" + (mes.length > 1 ? "s" : "") + " sur cet appareil).";
        el("btn-oublier").hidden = false;
        majChiffre();
      });
      z.appendChild(b);
    })(c);
  }
  el("btn-oublier").addEventListener("click", function () {
    mes = []; sauve(); el("btn-oublier").hidden = true;
    el("msg-appris").textContent = "C'est oublié : je n'ai plus que mes exemples de départ.";
    majChiffre();
  });

  /* ---------- démarrage ---------- */
  construireGraphe(); construireCarte(); construireK(); construireGrille(); construireBoutonsChiffres();
  charge();
  if (mes.length) { el("btn-oublier").hidden = false; el("msg-appris").textContent = "Je me souviens de " + mes.length + " dessin" + (mes.length > 1 ? "s" : "") + " à toi."; }
  dessinePoints(); nouveauMyst();

  // pour les tests automatiques
  window.__voisins = { plusProches: plusProches, voter: voter, devine: devine, EXEMPLES: EXEMPLES, DEPART: DEPART, centre: centre, G: G, fruits: toutes };
})();
