(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var W = 640, R = 28;
  // cols = nombre de villes par colonne (D à gauche, A à droite)
  var NIVEAUX = {
    facile:    { cols: [1, 2, 3, 1],       H: 300 },
    moyen:     { cols: [1, 3, 3, 3, 1],    H: 360 },
    difficile: { cols: [1, 3, 4, 4, 3, 1], H: 430 }
  };
  var NOMS = "BCEFGHIJKLMNOPQRSTUVWXYZ";

  var el = function (id) { return document.getElementById(id); };
  var svg = el("carte"), elNiveau = el("niveau"), elMsg = el("message"), elBilan = el("bilan");
  var elTotal = el("total"), elValides = el("nb-valides"), elVilles = el("nb-villes");
  var btnPas = el("btn-pas"), btnAuto = el("btn-auto"), elVitesse = el("vitesse"), btnVoir = el("btn-voir");

  var carte = null;       // la carte courante
  var mode = "toi";
  var chemin = [];        // trajet du joueur (indices de villes)
  var coutJoueur = null;  // minutes du trajet du joueur une fois arrivé
  var etat = null;        // état de Dijkstra
  var dernier = null;     // dernier événement affiché
  var auto = false, minuteur = null, minAncien = null;
  var elVille = [], elRoute = [], elDuree = [];

  function alea(n) { return Math.floor(Math.random() * n); }
  function nom(i) { return i === 0 ? "D" : (i === carte.n - 1 ? "A" : NOMS[i - 1]); }

  /* ---------- génération de la carte ---------- */
  function orient(a, b, c) { return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x); }
  function secants(p, q, r, s) {
    return orient(p, q, r) * orient(p, q, s) < 0 && orient(r, s, p) * orient(r, s, q) < 0;
  }
  function distSegment(p, a, b) {
    var dx = b.x - a.x, dy = b.y - a.y, t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
  }

  function tirage(niv) {
    var cols = NIVEAUX[niv].cols, H = NIVEAUX[niv].H, pos = [], col = [], c, i;
    var pasX = (W - 100) / (cols.length - 1);
    for (c = 0; c < cols.length; c++) {
      var k = cols[c], pasY = (H - 80) / k;
      for (i = 0; i < k; i++) {
        var jx = (c === 0 || c === cols.length - 1) ? 0 : (Math.random() - 0.5) * pasX * 0.3;
        var jy = k === 1 ? 0 : (Math.random() - 0.5) * pasY * 0.25;
        pos.push({ x: 50 + c * pasX + jx, y: 40 + (i + 0.5) * pasY + jy });
        col.push(c);
      }
    }
    var n = pos.length, cand = [], a, b;
    for (a = 0; a < n; a++) for (b = a + 1; b < n; b++) {
      var d = Math.hypot(pos[a].x - pos[b].x, pos[a].y - pos[b].y);
      if (col[b] - col[a] <= 1 && d < pasX * 1.45) cand.push({ a: a, b: b, d: d * (0.85 + Math.random() * 0.4) });
    }
    cand.sort(function (u, v) { return u.d - v.d; });
    var aretes = [];
    cand.forEach(function (e) {
      if (Math.random() < 0.22) return;
      var ok = true;
      aretes.forEach(function (f) {
        if (ok && f.a !== e.a && f.a !== e.b && f.b !== e.a && f.b !== e.b && secants(pos[e.a], pos[e.b], pos[f.a], pos[f.b])) ok = false;
      });
      for (var v = 0; ok && v < n; v++) {
        if (v !== e.a && v !== e.b && distSegment(pos[v], pos[e.a], pos[e.b]) < R + 12) ok = false;
      }
      if (ok) aretes.push({ a: e.a, b: e.b, w: 1 + alea(9) });
    });
    var adj = pos.map(function () { return []; });
    aretes.forEach(function (e, k2) { adj[e.a].push({ v: e.b, w: e.w, e: k2 }); adj[e.b].push({ v: e.a, w: e.w, e: k2 }); });
    // connexe ?
    var vu = [true], pile = [0], nb = 1;
    while (pile.length) adj[pile.pop()].forEach(function (x) { if (!vu[x.v]) { vu[x.v] = true; nb++; pile.push(x.v); } });
    if (nb < n) return null;
    return { n: n, H: H, pos: pos, aretes: aretes, adj: adj };
  }

  // coûts les plus courts depuis la ville s (calcul simple, sert à élaguer)
  function distVers(c, s) {
    var d = [], fait = [], i, k;
    for (i = 0; i < c.n; i++) d.push(Infinity);
    d[s] = 0;
    for (k = 0; k < c.n; k++) {
      var u = -1;
      for (i = 0; i < c.n; i++) if (!fait[i] && (u < 0 || d[i] < d[u])) u = i;
      fait[u] = true;
      c.adj[u].forEach(function (x) { if (d[u] + x.w < d[x.v]) d[x.v] = d[u] + x.w; });
    }
    return d;
  }

  // piège : le trajet le moins cher (unique) n'est pas celui qui a le moins de routes,
  // et le 2e meilleur trajet est tout proche (écart <= gap)
  function piegeOk(c, gap) {
    var fin = c.n - 1, h = distVers(c, fin), C = h[0];
    var nbOpt = 0, hopsOpt = 0, second = Infinity, vis = [];
    (function dfs(u, cout, hops) {
      if (cout + h[u] > C + gap) return;
      if (u === fin) {
        if (cout === C) { nbOpt++; hopsOpt = hops; } else if (cout < second) second = cout;
        return;
      }
      vis[u] = true;
      c.adj[u].forEach(function (x) { if (!vis[x.v]) dfs(x.v, cout + x.w, hops + 1); });
      vis[u] = false;
    })(0, 0, 0);
    if (nbOpt !== 1) return false;
    // nombre minimal de routes (parcours en largeur)
    var file = [0], d = {}, k = 0;
    d[0] = 0;
    while (k < file.length) { var u = file[k++]; c.adj[u].forEach(function (x) { if (d[x.v] === undefined) { d[x.v] = d[u] + 1; file.push(x.v); } }); }
    if (hopsOpt <= d[fin]) return false;
    return second <= C + gap;
  }

  function nouvelleCarte(niv) {
    for (var t = 0; t < 2000; t++) {
      var c = tirage(niv);
      if (!c) continue;
      var gap = t < 500 ? 3 : (t < 1000 ? 6 : (t < 1500 ? 12 : -1));
      if (gap === -1 || piegeOk(c, gap)) return c;
    }
    return nouvelleCarte(niv);
  }

  /* ---------- Dijkstra pas à pas ---------- */
  function nouvelEtat() {
    var e = { dist: [], prev: [], prevE: [], valide: [], file: [], nb: 0, fini: false, courant: -1 };
    for (var i = 0; i < carte.n; i++) { e.dist.push(Infinity); e.prev.push(-1); e.prevE.push(-1); e.valide.push(false); }
    e.dist[0] = 0;
    return e;
  }

  function avancer(e) {
    if (e.fini) return null;
    if (e.file.length) {
      var x = e.file.shift(), u = e.courant, nouveau = e.dist[u] + x.w, ancien = e.dist[x.v];
      var mieux = nouveau < ancien;
      if (mieux) { e.dist[x.v] = nouveau; e.prev[x.v] = u; e.prevE[x.v] = x.e; }
      return { type: "examen", u: u, v: x.v, e: x.e, w: x.w, du: e.dist[u], nouveau: nouveau, ancien: ancien, mieux: mieux };
    }
    var m = -1, i;
    for (i = 0; i < carte.n; i++) if (!e.valide[i] && e.dist[i] < Infinity && (m < 0 || e.dist[i] < e.dist[m])) m = i;
    e.valide[m] = true; e.nb++; e.courant = m;
    if (m === carte.n - 1) e.fini = true;
    else e.file = carte.adj[m].filter(function (x) { return !e.valide[x.v]; });
    return { type: "valide", u: m, d: e.dist[m] };
  }

  function cheminDijkstra(e) {
    var p = [], v = carte.n - 1;
    while (v >= 0) { p.unshift(v); v = e.prev[v]; }
    return p;
  }

  /* ---------- dessin ---------- */
  function noeud(nomTag, attrs, texte) {
    var n = document.createElementNS(NS, nomTag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (texte !== undefined) n.textContent = texte;
    return n;
  }

  function construire() {
    svg.setAttribute("viewBox", "0 0 " + W + " " + carte.H);
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var gR = noeud("g", { "class": "routes" }), gD = noeud("g", { "class": "durees" }), gV = noeud("g", { "class": "villes" });
    elRoute = []; elDuree = []; elVille = [];
    carte.aretes.forEach(function (e) {
      var p = carte.pos[e.a], q = carte.pos[e.b];
      var l = noeud("line", { x1: p.x, y1: p.y, x2: q.x, y2: q.y });
      gR.appendChild(l); elRoute.push(l);
      var mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
      var g = noeud("g", {});
      g.appendChild(noeud("rect", { x: mx - 17, y: my - 15, width: 34, height: 30, rx: 8 }));
      g.appendChild(noeud("text", { x: mx, y: my + 1 }, e.w));
      gD.appendChild(g); elDuree.push(g);
    });
    carte.pos.forEach(function (p, i) {
      var g = noeud("g", { "class": "ville" + (i === 0 ? " depart" : (i === carte.n - 1 ? " arrivee" : "")), "data-i": i });
      g.appendChild(noeud("circle", { "class": "rond", cx: p.x, cy: p.y, r: R }));
      g.appendChild(noeud("text", { "class": "nom", x: p.x, y: p.y - 8 }, nom(i)));
      g.appendChild(noeud("text", { "class": "cout", x: p.x, y: p.y + 12 }, "?"));
      g.appendChild(noeud("text", { "class": "ancien", x: p.x, y: p.y - R - 12 }, ""));
      var b = noeud("g", { "class": "badge" });
      b.appendChild(noeud("circle", { cx: p.x + 21, cy: p.y - 21, r: 11 }));
      b.appendChild(noeud("text", { x: p.x + 21, y: p.y - 20 }, "✓"));
      g.appendChild(b);
      g.addEventListener("click", function () { clicVille(i); });
      gV.appendChild(g); elVille.push(g);
    });
    svg.appendChild(gR); svg.appendChild(gD); svg.appendChild(gV);
  }

  function classe(g, nomC, on) { g.classList.toggle(nomC, !!on); }

  function arete(a, b) {
    var r = null;
    if (a === undefined) return null;
    carte.adj[a].forEach(function (x) { if (x.v === b) r = x; });
    return r;
  }

  function afficher() {
    svg.setAttribute("data-mode", mode);
    var i, fin = carte.n - 1, ordi = mode === "ordi";
    var prises = {}, villesPrises = {}, retenues = {}, optimal = {};
    var last = chemin[chemin.length - 1];
    if (!ordi) {
      for (i = 1; i < chemin.length; i++) prises[arete(chemin[i - 1], chemin[i]).e] = true;
      chemin.forEach(function (v) { villesPrises[v] = true; });
    } else {
      for (i = 0; i < carte.n; i++) if (etat.prevE[i] >= 0) retenues[etat.prevE[i]] = true;
      if (etat.fini) {
        var p = cheminDijkstra(etat);
        p.forEach(function (v) { optimal["v" + v] = true; });
        for (i = 1; i < p.length; i++) optimal["e" + arete(p[i - 1], p[i]).e] = true;
      }
    }
    carte.aretes.forEach(function (e, k) {
      var ex = ordi && dernier && dernier.type === "examen" && dernier.e === k;
      var cl = { prise: prises[k], retenue: ordi && retenues[k], chemin: optimal["e" + k], examine: ex };
      for (var c in cl) { classe(elRoute[k], c, cl[c]); classe(elDuree[k], c, cl[c]); }
    });
    for (i = 0; i < carte.n; i++) {
      var g = elVille[i];
      classe(g, "visite", !ordi && villesPrises[i] && i !== last);
      classe(g, "courant", (!ordi && i === last) || (ordi && etat.courant === i && !etat.fini));
      classe(g, "valide", ordi && etat.valide[i]);
      classe(g, "chemin", ordi && optimal["v" + i]);
      classe(g, "possible", !ordi && last !== fin && !villesPrises[i] && !!arete(last, i));
      g.querySelector(".cout").textContent = etat.dist[i] === Infinity ? "?" : etat.dist[i];
      g.querySelector(".ancien").textContent = "";
    }
    if (ordi && dernier && dernier.type === "examen" && dernier.mieux && dernier.ancien < Infinity) {
      var v = dernier.v, anc = elVille[v].querySelector(".ancien");
      anc.textContent = dernier.ancien;
      clearTimeout(minAncien);
      minAncien = setTimeout(function () { anc.textContent = ""; }, 1600);
    }
    var total = 0;
    for (i = 1; i < chemin.length; i++) total += arete(chemin[i - 1], chemin[i]).w;
    elTotal.textContent = total;
    elValides.textContent = etat.nb;
    elVilles.textContent = carte.n;
    btnPas.disabled = etat.fini;
    btnAuto.disabled = etat.fini;
    btnAuto.textContent = auto ? "Pause" : "Lecture auto";
    btnVoir.hidden = !(!ordi && coutJoueur !== null);
    texte();
  }

  function texte() {
    var m = "", b = "", bravo = false;
    if (mode === "toi") {
      if (coutJoueur !== null) m = "Ton trajet dure " + coutJoueur + " min. Voyons ce que trouve Dijkstra…";
      else if (chemin.length === 1) m = "Tu es en D. Choisis une ville voisine.";
      else m = "Tu es en " + nom(chemin[chemin.length - 1]) + ".";
    } else if (!dernier) {
      m = "Chaque ville va recevoir un nombre : le moins de minutes pour y arriver depuis D. Appuie sur « Pas suivant ».";
    } else if (dernier.type === "valide") {
      if (etat.fini) m = "On valide A (" + dernier.d + ") : c'est l'arrivée, le meilleur trajet est trouvé !";
      else if (dernier.u === 0) m = "On commence par D, à 0 minute : on la valide.";
      else m = "On valide " + nom(dernier.u) + " : c'est la ville non validée au plus petit nombre (" + dernier.d + ").";
    } else {
      var d = dernier, V = nom(d.v);
      m = "Depuis " + nom(d.u) + " (" + d.du + ") : " + d.du + " + " + d.w + " = " + d.nouveau + ", ";
      if (d.ancien === Infinity) m += V + " n'a pas encore de nombre → on écrit " + d.nouveau + ".";
      else if (d.mieux) m += "c'est mieux que " + d.ancien + " chez " + V + " → on écrit " + d.nouveau + ".";
      else m += "pas mieux que " + d.ancien + " chez " + V + " → on ne touche à rien.";
    }
    if (mode === "ordi" && etat.fini) {
      var Y = etat.dist[carte.n - 1];
      b = "Le chemin le moins cher dure " + Y + " min (" + cheminDijkstra(etat).map(nom).join(" → ") + ").";
      if (coutJoueur !== null) {
        if (coutJoueur === Y) { b += " Bravo, tu as trouvé le même !"; bravo = true; }
        else b += " Ton trajet : " + coutJoueur + " min, soit " + coutJoueur + " − " + Y + " = " + (coutJoueur - Y) + " min de trop.";
      }
    }
    elMsg.textContent = m;
    elBilan.textContent = b;
    elBilan.classList.toggle("bravo", bravo);
  }

  /* ---------- actions ---------- */
  function clicVille(i) {
    if (mode !== "toi") return;
    var n = chemin.length, last = chemin[n - 1];
    if (n >= 2 && i === chemin[n - 2]) { chemin.pop(); coutJoueur = null; }
    else if (last !== carte.n - 1 && chemin.indexOf(i) < 0 && arete(last, i)) {
      chemin.push(i);
      if (i === carte.n - 1) {
        var t = 0;
        for (var k = 1; k < chemin.length; k++) t += arete(chemin[k - 1], chemin[k]).w;
        coutJoueur = t;
      }
    } else return;
    afficher();
  }

  function pause() { auto = false; clearTimeout(minuteur); }
  function pas() {
    if (etat.fini) { pause(); afficher(); return; }
    dernier = avancer(etat);
    afficher();
  }
  function boucle() {
    if (!auto) return;
    pas();
    if (!etat.fini) minuteur = setTimeout(boucle, +elVitesse.value);
  }

  function reinitialiser() {
    pause();
    chemin = [0]; coutJoueur = null; etat = nouvelEtat(); dernier = null;
    afficher();
  }
  function nouvelle() {
    carte = nouvelleCarte(elNiveau.value);
    construire();
    reinitialiser();
  }
  function choisirMode(m) {
    mode = m;
    pause();
    el("panneau-toi").hidden = m !== "toi";
    el("panneau-ordi").hidden = m !== "ordi";
    el("btn-mode-toi").classList.toggle("actif", m === "toi");
    el("btn-mode-ordi").classList.toggle("actif", m === "ordi");
    afficher();
  }

  el("btn-mode-toi").addEventListener("click", function () { choisirMode("toi"); });
  el("btn-mode-ordi").addEventListener("click", function () { choisirMode("ordi"); });
  btnVoir.addEventListener("click", function () { choisirMode("ordi"); });
  btnPas.addEventListener("click", function () { pause(); pas(); });
  btnAuto.addEventListener("click", function () {
    if (auto) { pause(); afficher(); return; }
    auto = true; afficher(); boucle();
  });
  el("btn-recommencer").addEventListener("click", reinitialiser);
  el("btn-nouveau").addEventListener("click", nouvelle);
  elNiveau.addEventListener("change", nouvelle);

  // petit accès pour les tests automatiques
  window.cheminMoinsCher = {
    carte: function () { return carte; },
    nouvelle: nouvelle,
    dijkstra: function () {
      var e = nouvelEtat();
      while (!e.fini) avancer(e);
      return { cout: e.dist[carte.n - 1], chemin: cheminDijkstra(e) };
    },
    piege: function (gap) { return piegeOk(carte, gap); }
  };

  nouvelle();
})();
