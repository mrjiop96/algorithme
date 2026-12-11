(function () {
  "use strict";
  var NIVEAUX = { facile: [21, 15], moyen: [31, 21], difficile: [41, 29] };
  var DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  var L, H;
  var T = null;            // terrain : { g: Uint8Array (1 = mur), s: index départ, e: index arrivée }
  var etat = "attente";    // attente | course | pause | fini
  var course = null;
  var minuteur = null;
  var cellsE = [], cellsA = [];

  var $ = function (id) { return document.getElementById(id); };
  var elTerrain = $("terrain"), elNiveau = $("niveau"), elVitesse = $("vitesse");
  var elMsg = $("message"), elBilan = $("bilan");
  var gE = $("grille-encre"), gA = $("grille-astar");
  var nbE = $("nb-encre"), nbA = $("nb-astar");
  var btnPartez = $("btn-partez"), btnPause = $("btn-pause");
  var elMurs = $("case-murs"), elOutils = $("outils");

  function aleat(n) { return Math.floor(Math.random() * n); }
  function ix(x, y) { return y * L + x; }
  function dedans(x, y) { return x >= 0 && y >= 0 && x < L && y < H; }
  function voisins(i, g) {
    var x = i % L, y = (i - x) / L, r = [];
    for (var k = 0; k < 4; k++) {
      var nx = x + DIRS[k][0], ny = y + DIRS[k][1];
      if (dedans(nx, ny) && !g[ix(nx, ny)]) r.push(ix(nx, ny));
    }
    return r;
  }
  function manhattan(a, b) {
    var ax = a % L, ay = (a - ax) / L, bx = b % L, by = (b - bx) / L;
    return Math.abs(ax - bx) + Math.abs(ay - by);
  }

  /* ---------- algorithmes (calculés d'avance, rejoués case par case) ---------- */
  // Parcours en largeur : ordre dans lequel les cases sont explorées.
  function largeur(g, s, e) {
    var dist = {}, parent = {}, file = [s], tete = 0, ordre = [], trouve = false;
    dist[s] = 0;
    while (tete < file.length) {
      var c = file[tete++];
      ordre.push(c);
      if (c === e) { trouve = true; break; }
      voisins(c, g).forEach(function (v) {
        if (dist[v] === undefined) { dist[v] = dist[c] + 1; parent[v] = c; file.push(v); }
      });
    }
    return { ordre: ordre, dist: dist, parent: parent, trouve: trouve };
  }

  // Tas binaire : plus petit f d'abord ; à f égal, le plus grand g d'abord.
  function Tas() { this.a = []; }
  Tas.prototype.avant = function (p, q) { return p.f < q.f || (p.f === q.f && p.g > q.g); };
  Tas.prototype.push = function (x) {
    var a = this.a, i = a.length;
    a.push(x);
    while (i > 0) {
      var p = (i - 1) >> 1;
      if (!this.avant(a[i], a[p])) break;
      var t = a[i]; a[i] = a[p]; a[p] = t; i = p;
    }
  };
  Tas.prototype.pop = function () {
    var a = this.a, top = a[0], dernier = a.pop();
    if (a.length) {
      a[0] = dernier;
      var i = 0, n = a.length;
      for (;;) {
        var l = 2 * i + 1, r = l + 1, m = i;
        if (l < n && this.avant(a[l], a[m])) m = l;
        if (r < n && this.avant(a[r], a[m])) m = r;
        if (m === i) break;
        var t = a[i]; a[i] = a[m]; a[m] = t; i = m;
      }
    }
    return top;
  };

  function astar(g, s, e) {
    var gs = {}, parent = {}, ferme = {}, tas = new Tas(), ordre = [], notes = [], trouve = false;
    gs[s] = 0;
    tas.push({ i: s, g: 0, f: manhattan(s, e) });
    while (tas.a.length) {
      var c = tas.pop();
      if (ferme[c.i]) continue;      // doublon périmé
      ferme[c.i] = true;
      ordre.push(c.i);
      notes.push({ g: c.g, h: c.f - c.g });
      if (c.i === e) { trouve = true; break; }
      voisins(c.i, g).forEach(function (v) {
        var ng = c.g + 1;
        if (!ferme[v] && (gs[v] === undefined || ng < gs[v])) {
          gs[v] = ng; parent[v] = c.i;
          tas.push({ i: v, g: ng, f: ng + manhattan(v, e) });
        }
      });
    }
    return { ordre: ordre, notes: notes, parent: parent, trouve: trouve };
  }

  function cheminDe(parent, s, e) {
    var p = [e], c = e;
    while (c !== s) { c = parent[c]; p.push(c); }
    return p;
  }

  /* ---------- terrains ---------- */
  function vide() { return new Uint8Array(L * H); }

  function ville(s, e) {
    for (var essai = 0; essai < 30; essai++) {
      var g = vide(), pose = 0, cible = L * H * 0.24, tentatives = 0;
      while (pose < cible && tentatives++ < 2000) {
        var w = 1 + aleat(4), h = 1 + aleat(3), x = aleat(L - w + 1), y = aleat(H - h + 1);
        var ok = true, a, b;
        for (b = y - 1; b <= y + h && ok; b++) for (a = x - 1; a <= x + w; a++) {
          if (dedans(a, b) && (g[ix(a, b)] || ix(a, b) === s || ix(a, b) === e)) { ok = false; break; }
        }
        if (!ok) continue;
        for (b = y; b < y + h; b++) for (a = x; a < x + w; a++) { g[ix(a, b)] = 1; pose++; }
      }
      if (largeur(g, s, e).trouve) return g;
    }
    return vide();
  }

  function labyrinthe() {
    var g = new Uint8Array(L * H).fill(1), x, y;
    var pile = [[0, 0]];
    g[0] = 0;
    while (pile.length) {
      var c = pile[pile.length - 1], vois = [];
      DIRS.forEach(function (d) {
        var nx = c[0] + d[0] * 2, ny = c[1] + d[1] * 2;
        if (dedans(nx, ny) && g[ix(nx, ny)] === 1) vois.push(d);
      });
      if (!vois.length) { pile.pop(); continue; }
      var d = vois[aleat(vois.length)];
      g[ix(c[0] + d[0], c[1] + d[1])] = 0;
      g[ix(c[0] + d[0] * 2, c[1] + d[1] * 2)] = 0;
      pile.push([c[0] + d[0] * 2, c[1] + d[1] * 2]);
    }
    var murs = [];
    for (y = 0; y < H; y++) for (x = 0; x < L; x++) {
      if (g[ix(x, y)] === 1 && ((x % 2 === 1) !== (y % 2 === 1))) murs.push(ix(x, y));
    }
    var ouvertures = Math.round(L * H / 28);
    for (var k = 0; k < ouvertures && murs.length; k++) g[murs.splice(aleat(murs.length), 1)[0]] = 0;
    return g;
  }

  // Grand mur en U devant l'arrivée, ouvert du côté opposé au départ.
  function profondeurU() { return Math.max(6, Math.round(L / 5)); }
  function piege() {
    var g = vide(), my = (H - 1) >> 1, demi = Math.max(3, Math.round(H / 4));
    var xFond = L - 1 - profondeurU(), xBout = L - 3;
    for (var y = my - demi; y <= my + demi; y++) g[ix(xFond, y)] = 1;
    for (var x = xFond; x <= xBout; x++) { g[ix(x, my - demi)] = 1; g[ix(x, my + demi)] = 1; }
    return g;
  }

  function nouveauTerrain() {
    var d = NIVEAUX[elNiveau.value];
    L = d[0]; H = d[1];
    var type = elTerrain.value, s, e, g, m = (H - 1) >> 1;
    if (type === "labyrinthe") { s = ix(0, 0); e = ix(L - 1, H - 1); g = labyrinthe(); }
    else if (type === "piege") { s = ix(1, m); e = ix(L - 1 - profondeurU() + 3, m); g = piege(); }
    else { s = ix(1, m); e = ix(L - 2, m); g = ville(s, e); }
    T = { g: g, s: s, e: e };
    construire();
    remiseAZero();
  }

  /* ---------- affichage ---------- */
  function construire() {
    [gE, gA].forEach(function (gr) {
      gr.innerHTML = "";
      gr.style.gridTemplateColumns = "repeat(" + L + ", minmax(0, 1fr))";
      gr.dataset.niveau = elNiveau.value;
    });
    cellsE = []; cellsA = [];
    for (var i = 0; i < L * H; i++) {
      [[gE, cellsE], [gA, cellsA]].forEach(function (p) {
        var c = document.createElement("div");
        c.className = "case";
        c.dataset.i = i;
        p[0].appendChild(c);
        p[1].push(c);
      });
    }
  }

  function styleCase(i) {
    [cellsE[i], cellsA[i]].forEach(function (c) {
      c.className = "case";
      c.textContent = "";
      c.style.background = "";
      c.title = "";
      if (T.g[i]) c.classList.add("mur");
      if (i === T.s) { c.classList.add("depart"); c.textContent = "D"; }
      if (i === T.e) { c.classList.add("arrivee"); c.textContent = "A"; }
    });
  }

  function remiseAZero() {
    clearTimeout(minuteur);
    etat = "attente";
    course = null;
    for (var i = 0; i < L * H; i++) styleCase(i);
    nbE.textContent = "0"; nbA.textContent = "0";
    $("pan-encre").classList.remove("gagnant");
    $("pan-astar").classList.remove("gagnant");
    elBilan.textContent = ""; elBilan.classList.remove("bravo");
    elMsg.textContent = "Appuie sur « Partez ! »";
    btnPartez.disabled = false;
    btnPause.disabled = true; btnPause.textContent = "Pause";
  }

  function colorer(c, d, max) {
    var t = max > 0 ? Math.min(d / max, 1) : 0, l = 28 + t * 56;
    c.style.background = "hsl(250, 62%, " + l + "%)";
    c.classList.toggle("clair", l > 58);
  }

  /* ---------- la course ---------- */
  function partez() {
    if (etat !== "attente") return;
    var b = largeur(T.g, T.s, T.e), a = astar(T.g, T.s, T.e);
    var ref = b.trouve ? b.dist[T.e] : Math.max.apply(null, b.ordre.map(function (i) { return b.dist[i]; }));
    course = { b: b, a: a, ref: ref, n: 0 };
    etat = "course";
    btnPartez.disabled = true;
    btnPause.disabled = false; btnPause.textContent = "Pause";
    elMsg.textContent = "C'est parti : une case explorée par tic, pour chacun.";
    tic();
  }

  function tic() {
    var c = course, n = c.n, i;
    if (n < c.b.ordre.length) {
      i = c.b.ordre[n];
      if (i !== T.s && i !== T.e) colorer(cellsE[i], c.b.dist[i], c.ref);
      nbE.textContent = n + 1;
      if (n + 1 === c.b.ordre.length) allumer(cellsE, c.b);
    }
    if (n < c.a.ordre.length) {
      i = c.a.ordre[n];
      var nt = c.a.notes[n];
      if (i !== T.s && i !== T.e) {
        var cell = cellsA[i];
        colorer(cell, nt.g, c.ref);
        cell.textContent = nt.g + nt.h;
        cell.title = "g = " + nt.g + " pas faits, h = " + nt.h + " restants à vol d'oiseau, f = " + (nt.g + nt.h);
      }
      nbA.textContent = n + 1;
      if (n + 1 === c.a.ordre.length) allumer(cellsA, c.a);
    }
    c.n++;
    if (c.n >= c.b.ordre.length && c.n >= c.a.ordre.length) { bilan(); return; }
    minuteur = setTimeout(tic, Number(elVitesse.value));
  }

  function allumer(cells, r) {
    if (!r.trouve) return;
    cheminDe(r.parent, T.s, T.e).forEach(function (i) {
      if (i !== T.s && i !== T.e) cells[i].classList.add("chemin");
    });
  }

  function bilan() {
    etat = "fini";
    btnPause.disabled = true; btnPause.textContent = "Pause";
    var c = course, e = c.b.ordre.length, a = c.a.ordre.length;
    elMsg.textContent = "Course terminée";
    if (!c.b.trouve) {
      elBilan.textContent = "Pas de chemin entre D et A : les deux ont tout exploré (" + a + " cases) sans trouver l'arrivée.";
      return;
    }
    var pas = c.b.dist[T.e], t, bravo = false;
    if (a < e) {
      var r = e / a;
      var rs = r >= 10 ? String(Math.round(r)) : (Math.round(r * 10) / 10).toString().replace(".", ",");
      t = "A* a exploré " + a + " cases, l'encre " + e + " : " + (r < 1.15 ? "à peine moins." : rs + " fois moins !");
      $("pan-astar").classList.add("gagnant");
    } else if (a > e) {
      t = "A* a exploré " + a + " cases, l'encre seulement " + e + " : A* s'est fait piéger !";
      $("pan-encre").classList.add("gagnant");
      bravo = true;
    } else {
      t = "Égalité : " + a + " cases explorées chacun.";
    }
    t += " Les deux chemins font " + pas + " pas : A* trouve aussi le plus court.";
    elBilan.textContent = t;
    elBilan.classList.toggle("bravo", bravo);
  }

  function pause() {
    if (etat === "course") {
      clearTimeout(minuteur); etat = "pause"; btnPause.textContent = "Reprendre";
    } else if (etat === "pause") {
      etat = "course"; btnPause.textContent = "Pause"; minuteur = setTimeout(tic, 0);
    }
  }

  /* ---------- édition des murs (cliquer-glisser) ---------- */
  var drag = null;   // { quoi: "mur" | "gomme" | "D" | "A" }

  function outil() { return document.querySelector("input[name=outil]:checked").value; }

  function caseSous(e) {
    var el = document.elementFromPoint(e.clientX, e.clientY);
    var c = el && el.closest ? el.closest(".case") : null;
    return c ? Number(c.dataset.i) : -1;
  }

  function editer(i) {
    if (i < 0 || !drag) return;
    if (drag.quoi === "D" || drag.quoi === "A") {
      var cle = drag.quoi === "D" ? "s" : "e", autre = drag.quoi === "D" ? T.e : T.s;
      if (i === T[cle] || i === autre) return;
      var ancien = T[cle];
      T[cle] = i; T.g[i] = 0;
      styleCase(ancien); styleCase(i);
      return;
    }
    if (i === T.s || i === T.e) return;
    var v = drag.quoi === "mur" ? 1 : 0;
    if (T.g[i] !== v) { T.g[i] = v; styleCase(i); }
  }

  function debut(e) {
    if (!elMurs.checked || etat === "course") return;
    var i = caseSous(e);
    if (i < 0) return;
    e.preventDefault();
    if (etat !== "attente") remiseAZero();
    drag = { quoi: i === T.s ? "D" : i === T.e ? "A" : outil() };
    if (drag.quoi === "mur" && T.g[i]) drag.quoi = "gomme";   // cliquer sur un mur = l'effacer
    editer(i);
  }
  function bouge(e) { if (drag) { e.preventDefault(); editer(caseSous(e)); } }
  function fin() { drag = null; }

  [gE, gA].forEach(function (gr) { gr.addEventListener("pointerdown", debut); });
  document.addEventListener("pointermove", bouge);
  document.addEventListener("pointerup", fin);
  document.addEventListener("pointercancel", fin);

  elMurs.addEventListener("change", function () {
    elOutils.hidden = !elMurs.checked;
    gE.classList.toggle("edition", elMurs.checked);
    gA.classList.toggle("edition", elMurs.checked);
  });

  /* ---------- boutons ---------- */
  btnPartez.addEventListener("click", partez);
  btnPause.addEventListener("click", pause);
  $("btn-rejouer").addEventListener("click", function () { remiseAZero(); partez(); });
  $("btn-nouveau").addEventListener("click", nouveauTerrain);
  elTerrain.addEventListener("change", nouveauTerrain);
  elNiveau.addEventListener("change", nouveauTerrain);

  // Pour les tests automatiques
  window.__course = {
    largeur: function () { return largeur(T.g, T.s, T.e); },
    astar: function () { return astar(T.g, T.s, T.e); },
    terrain: function () { return { L: L, H: H, g: Array.from(T.g), s: T.s, e: T.e }; }
  };

  nouveauTerrain();
})();
