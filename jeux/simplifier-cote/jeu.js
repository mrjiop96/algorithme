(function () {
  'use strict';

  var L = 1000, H = 420;          // taille de la carte (unités SVG)
  var KM = 0.1;                   // 1 unité = 0,1 km (la carte fait 100 km de large)
  var NB = 512;                   // la côte a NB + 1 = 513 points
  var NS = 'http://www.w3.org/2000/svg';

  // ---------- Outils de calcul (aussi exposés pour les tests) ----------
  function aleatoire(graine) {
    var a = graine >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Côte par déplacement du point milieu : on coupe en deux et on décale le milieu, de moins en moins fort.
  function generer(graine) {
    var rnd = aleatoire(graine);
    var y = new Array(NB + 1);
    y[0] = 150 + rnd() * 120;
    y[NB] = 150 + rnd() * 120;
    var amp = 170;   // fort au début : grandes baies et caps
    for (var pas = NB; pas > 1; pas /= 2) {
      for (var i = pas / 2; i < NB; i += pas) {
        var v = (y[i - pas / 2] + y[i + pas / 2]) / 2 + (rnd() * 2 - 1) * amp;
        y[i] = Math.max(40, Math.min(H - 40, v));
      }
      amp *= 0.64;   // diminue lentement : côte bien découpée jusque dans les détails
    }
    var pts = [];
    for (var k = 0; k <= NB; k++) pts.push({ x: k * L / NB, y: y[k] });
    return pts;
  }

  function projeter(p, a, b) {
    var dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
    var t = d2 === 0 ? 0 : ((p.x - a.x) * dx + (p.y - a.y) * dy) / d2;
    t = Math.max(0, Math.min(1, t));
    return { x: a.x + t * dx, y: a.y + t * dy };
  }
  function distance(p, a, b) {
    var q = projeter(p, a, b);
    return Math.hypot(p.x - q.x, p.y - q.y);
  }
  // Point de la côte (entre a et b) le plus éloigné du trait droit a-b.
  function plusLoin(pts, a, b) {
    var best = -1, d = 0;
    for (var i = a + 1; i < b; i++) {
      var di = distance(pts[i], pts[a], pts[b]);
      if (di > d) { d = di; best = i; }
    }
    return { i: best, d: d };
  }
  function trier(ens) { return Array.from(ens).sort(function (u, v) { return u - v; }); }

  // Douglas-Peucker par tolérance (en unités) : renvoie les indices gardés.
  function douglasPeucker(pts, tol) {
    var gardes = new Set([0, pts.length - 1]);
    var pile = [[0, pts.length - 1]];
    while (pile.length) {
      var s = pile.pop(), f = plusLoin(pts, s[0], s[1]);
      if (f.i >= 0 && f.d > tol) {
        gardes.add(f.i);
        pile.push([f.i, s[1]]);
        pile.push([s[0], f.i]);
      }
    }
    return trier(gardes);
  }

  // Variante « N points » : on garde toujours le point le plus mal approché de toute la côte.
  function simplifierN(pts, N) {
    var gardes = new Set([0, pts.length - 1]);
    var segs = [{ a: 0, b: pts.length - 1, f: plusLoin(pts, 0, pts.length - 1) }];
    while (gardes.size < N) {
      var k = -1;
      for (var j = 0; j < segs.length; j++) {
        if (segs[j].f.i >= 0 && (k < 0 || segs[j].f.d > segs[k].f.d)) k = j;
      }
      if (k < 0) break;
      var s = segs.splice(k, 1)[0];
      gardes.add(s.f.i);
      segs.push({ a: s.a, b: s.f.i, f: plusLoin(pts, s.a, s.f.i) });
      segs.push({ a: s.f.i, b: s.b, f: plusLoin(pts, s.f.i, s.b) });
    }
    return trier(gardes);
  }

  // Erreur max : plus grande distance entre un point de la vraie côte et sa version simplifiée.
  function erreurMax(pts, indices) {
    var res = { d: 0, i: -1, a: indices[0], b: indices[1] };
    for (var k = 0; k + 1 < indices.length; k++) {
      var a = indices[k], b = indices[k + 1], f = plusLoin(pts, a, b);
      if (f.d > res.d) res = { d: f.d, i: f.i, a: a, b: b };
    }
    return res;
  }

  // ---------- Textes ----------
  function km(unites) { return (unites * KM).toFixed(1).replace('.', ',') + ' km'; }
  function kmv(v) { return v.toFixed(1).replace('.', ',') + ' km'; }

  // ---------- État ----------
  var pts, graine, mode = 'toi';
  var budget = 8, perso = [0, NB], compare = null;
  var reglage = 'tol', tolKm = 1.5, snaps = [], idx = 0, minuteur = null;

  var $ = function (id) { return document.getElementById(id); };
  var svg = $('carte');

  function nouvelleCote() {
    graine = (Math.random() * 4294967296) >>> 0;
    pts = generer(graine);
    recommencer();
  }

  function recommencer() {
    perso = [0, NB];
    compare = null;
    arreter();
    construireAlgo();
    rafraichir();
  }

  function refN() { return perso.length >= 3 ? perso.length : budget; }

  // ---------- Déroulé de l'algorithme ----------
  function copie(ens) { return trier(ens); }

  function construireAlgo() {
    snaps = []; idx = 0;
    var gardes = new Set([0, NB]), faits = [];
    var f0 = { kept: copie(gardes), done: [], seg: null, far: -1, d: 0, phase: 'debut' };
    var N = refN();
    $('n-ref').textContent = N;
    if (reglage === 'tol') {
      var tol = tolKm / KM;
      f0.text = 'On commence avec un seul trait droit entre les deux bouts de la côte. Tolérance : ' + kmv(tolKm) + '. Clique sur « Pas suivant ».';
      snaps.push(f0);
      var pile = [[0, NB]];
      while (pile.length) {
        var s = pile.pop(), a = s[0], b = s[1];
        if (b - a < 2) { faits.push([a, b]); continue; }
        var f = plusLoin(pts, a, b);
        snaps.push({ kept: copie(gardes), done: faits.slice(), seg: [a, b], far: f.i, d: f.d, phase: 'mesure',
          text: 'On tire un trait droit entre les deux bouts de ce morceau, puis on cherche le point de la côte le plus éloigné du trait : il est à ' + km(f.d) + '.' });
        if (f.d > tol) {
          gardes.add(f.i);
          snaps.push({ kept: copie(gardes), done: faits.slice(), seg: [a, b], far: f.i, d: f.d, phase: 'garde',
            text: km(f.d) + ', c\'est plus que la tolérance (' + kmv(tolKm) + ') : on garde ce point, et on recommence sur les deux morceaux de chaque côté.' });
          pile.push([f.i, b]); pile.push([a, f.i]);
        } else {
          faits.push([a, b]);
          snaps.push({ kept: copie(gardes), done: faits.slice(), seg: [a, b], far: f.i, d: f.d, phase: 'ignore',
            text: km(f.d) + ', c\'est dans la tolérance (' + kmv(tolKm) + ') : le trait droit suffit, on oublie tous les points entre les deux.' });
        }
      }
    } else {
      f0.text = 'On commence avec un seul trait droit entre les deux bouts. Objectif : ' + N + ' points en tout. À chaque pas, on garde le point le plus mal approché de toute la côte.';
      snaps.push(f0);
      var segs = [{ a: 0, b: NB, f: plusLoin(pts, 0, NB) }];
      while (gardes.size < N) {
        var k = -1;
        for (var j = 0; j < segs.length; j++) {
          if (segs[j].f.i >= 0 && (k < 0 || segs[j].f.d > segs[k].f.d)) k = j;
        }
        if (k < 0) break;
        var sg = segs.splice(k, 1)[0];
        snaps.push({ kept: copie(gardes), done: [], seg: [sg.a, sg.b], far: sg.f.i, d: sg.f.d, phase: 'mesure',
          text: 'Parmi tous les morceaux, celui-ci a le point le plus éloigné de son trait droit : ' + km(sg.f.d) + '.' });
        gardes.add(sg.f.i);
        snaps.push({ kept: copie(gardes), done: [], seg: [sg.a, sg.b], far: sg.f.i, d: sg.f.d, phase: 'garde',
          text: 'On garde ce point (' + gardes.size + ' points sur ' + N + ').' });
        segs.push({ a: sg.a, b: sg.f.i, f: plusLoin(pts, sg.a, sg.f.i) });
        segs.push({ a: sg.f.i, b: sg.b, f: plusLoin(pts, sg.f.i, sg.b) });
      }
    }
    var fin = copie(gardes), e = erreurMax(pts, fin);
    snaps.push({ kept: fin, done: [], seg: null, far: -1, d: 0, phase: 'fin', err: e,
      text: 'Terminé : ' + fin.length + ' points gardés sur ' + pts.length + '. Erreur max : ' + km(e.d) + '.' });
  }

  function arreter() {
    if (minuteur) { clearTimeout(minuteur); minuteur = null; }
    $('btn-auto').textContent = 'Lecture auto';
  }
  function pasSuivant() {
    if (idx < snaps.length - 1) { idx++; rafraichir(); return true; }
    return false;
  }
  function boucleAuto() {
    if (!pasSuivant()) { arreter(); return; }
    minuteur = setTimeout(boucleAuto, +$('vitesse').value);
  }
  function basculerAuto() {
    if (minuteur) { arreter(); return; }
    if (idx >= snaps.length - 1) { idx = 0; rafraichir(); }
    $('btn-auto').textContent = 'Pause';
    minuteur = setTimeout(boucleAuto, +$('vitesse').value);
  }

  // ---------- Dessin ----------
  function liste(indices) {
    return indices.map(function (i) { return pts[i].x.toFixed(1) + ',' + pts[i].y.toFixed(1); }).join(' ');
  }
  function tranche(a, b) {
    var r = [];
    for (var i = a; i <= b; i++) r.push(i);
    return r;
  }
  function tousIndices() { return tranche(0, NB); }
  function ligne(a, b, cls) {
    return '<line class="' + cls + '" x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '"/>';
  }
  function rond(p, r, cls) { return '<circle class="pt ' + (cls || '') + '" cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + r + '"/>'; }
  function etiquette(x, y, txt, cls) {
    x = Math.max(70, Math.min(L - 70, x)); y = Math.max(34, Math.min(H - 14, y));
    return '<text class="' + (cls || '') + '" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '">' + txt + '</text>';
  }
  function traitMesure(i, a, b, cls, d) {
    var p = pts[i], q = projeter(p, pts[a], pts[b]);
    var haut = p.y < q.y;
    return ligne(p, q, cls) + etiquette((p.x + q.x) / 2, (p.y + q.y) / 2 + (haut ? -22 : 40), km(d), cls === 'erreur' ? 'rouge' : '');
  }
  function fond() {
    return '<rect width="' + L + '" height="' + H + '" fill="#d6e6ee"/>' +
      '<path class="terre" d="M' + liste(tousIndices()).replace(/ /g, ' L') + ' L' + L + ',' + H + ' L0,' + H + ' Z"/>' +
      '<text x="500" y="395" style="fill:#8a7a52;stroke:none;font-size:24px">TERRE</text>' +
      '<text x="500" y="38" style="fill:#5f8aa0;stroke:none;font-size:24px">MER</text>';
  }
  function echelle() {
    return '<g class="echelle"><line x1="30" y1="400" x2="230" y2="400"/><line x1="30" y1="392" x2="30" y2="408"/><line x1="230" y1="392" x2="230" y2="408"/>' +
      '<text x="130" y="385">20 km</text></g>';
  }
  function coteFond() { return '<polyline class="vraie fond" points="' + liste(tousIndices()) + '"/>'; }

  function dessiner() {
    var s = fond();
    if (mode === 'toi') {
      s += '<polyline class="vraie" points="' + liste(tousIndices()) + '"/>';
      if (compare) s += '<polyline class="simple algo" points="' + liste(compare.algo) + '"/>';
      s += '<polyline class="simple" points="' + liste(perso) + '"/>';
      var e = erreurMax(pts, perso);
      if (e.i >= 0) s += traitMesure(e.i, e.a, e.b, 'erreur', e.d);
      if (compare) compare.algo.forEach(function (i) { s += rond(pts[i], 9, 'algo'); });
      perso.forEach(function (i, k) { s += rond(pts[i], 11, (i === 0 || i === NB) ? 'bout' : ''); });
    } else if (mode === 'algo') {
      var c = snaps[idx];
      s += coteFond();
      if (c.seg) s += '<polyline class="vraie zone" points="' + liste(tranche(c.seg[0], c.seg[1])) + '"/>';
      c.done.forEach(function (d) { s += ligne(pts[d[0]], pts[d[1]], 'fini'); });
      s += '<polyline class="simple" points="' + liste(c.kept) + '"/>';
      if (c.seg && c.phase === 'mesure') s += ligne(pts[c.seg[0]], pts[c.seg[1]], 'actuel');
      if (c.far >= 0 && c.phase !== 'garde') s += traitMesure(c.far, c.seg[0], c.seg[1], 'mesure', c.d);
      c.kept.forEach(function (i) {
        var neuf = c.phase === 'garde' && i === c.far;
        s += rond(pts[i], neuf ? 14 : 10, neuf ? 'neuf' : ((i === 0 || i === NB) ? 'bout' : ''));
      });
      if (c.far >= 0 && c.phase === 'mesure') s += rond(pts[c.far], 12, 'loin');
    } else {
      var kept = douglasPeucker(pts, zoomTol());
      s += '<polyline class="vraie" points="' + liste(tousIndices()) + '"/>';
      s += '<polyline class="simple" points="' + liste(kept) + '"/>';
      kept.forEach(function (i) { s += rond(pts[i], 7, (i === 0 || i === NB) ? 'bout' : ''); });
    }
    svg.innerHTML = s + echelle();
  }

  // ---------- Zoom ----------
  function zoomLargeur() { return 25 * Math.pow(64, +$('zoom').value / 100); }   // de 25 km à 1 600 km
  function zoomTol() { return zoomLargeur() / 760 / KM; }                           // tolérance = 1 pixel d'écran, en unités

  // ---------- Textes et boutons selon le mode ----------
  function rafraichir() {
    var msg = $('message'), bil = $('bilan');
    msg.className = 'message'; bil.className = 'bilan';
    $('btn-comparer').hidden = mode !== 'toi';
    $('btn-voir').hidden = !(mode === 'toi' && compare);
    $('btn-recommencer').hidden = mode === 'zoom';
    if (mode === 'toi') {
      var libres = budget - 2;
      $('consigne-toi').textContent = 'Clique sur la côte pour choisir jusqu\'à ' + libres + ' points en plus du début et de la fin. Reclique un point pour le retirer.';
      var e = erreurMax(pts, perso);
      $('stats-toi').innerHTML = 'Points : ' + perso.length + ' sur ' + budget + ' — Erreur max : <span style="color:var(--rouge)">' + km(e.d) + '</span>';
      msg.textContent = perso.length === 2 ? 'Pour l\'instant, ta côte est un simple trait droit. Le trait rouge montre le point le plus mal approché : ajoute un point là !'
        : 'Le trait rouge, c\'est l\'endroit où ta version s\'éloigne le plus de la vraie côte.';
      bil.textContent = compare ? compare.texte : '';
      if (compare && compare.bravo) bil.className = 'bilan bravo';
    } else if (mode === 'algo') {
      var c = snaps[idx];
      msg.textContent = c.text;
      $('btn-pas').disabled = idx >= snaps.length - 1;
      bil.textContent = '';
      if (c.phase === 'fin') {
        msg.className = 'message bravo';
        var N = c.kept.length;
        if (reglage === 'n' && perso.length === N && N >= 3) {
          var mien = erreurMax(pts, perso).d;
          bil.textContent = 'Avec ' + N + ' points, ton erreur max est de ' + km(mien) + ' ; l\'algorithme : ' + km(c.err.d) + '.';
        } else if (reglage === 'n') {
          bil.textContent = 'Avec ' + N + ' points, l\'erreur max de l\'algorithme est de ' + km(c.err.d) + '.';
        } else {
          bil.textContent = 'Avec une tolérance de ' + kmv(tolKm) + ', l\'algorithme garde ' + N + ' points sur ' + pts.length + ' (erreur max : ' + km(c.err.d) + ').';
        }
        bil.className = 'bilan bravo';
      }
    } else {
      var w = zoomLargeur(), tol = zoomTol(), kept = douglasPeucker(pts, tol);
      $('val-zoom').textContent = (w >= 100 ? Math.round(w) : w.toFixed(0)) + ' km';
      $('stats-zoom').textContent = pts.length + ' points → ' + kept.length + ' points';
      msg.textContent = 'À cette échelle, un pixel de l\'écran mesure ' + kmv(w / 760) + ' : garder un détail plus petit ne se verrait pas. Plus on dézoome, moins on garde de points.';
      bil.textContent = '';
    }
    dessiner();
  }

  function choisirMode(m) {
    arreter();
    mode = m;
    ['toi', 'algo', 'zoom'].forEach(function (k) {
      $('btn-mode-' + k).classList.toggle('actif', k === m);
      $('panneau-' + k).hidden = k !== m;
    });
    if (m === 'algo') construireAlgo();
    rafraichir();
  }

  // ---------- Clic sur la côte ----------
  svg.addEventListener('click', function (ev) {
    if (mode !== 'toi') return;
    var r = svg.getBoundingClientRect(), ech = L / r.width;
    var x = (ev.clientX - r.left) * ech, y = (ev.clientY - r.top) * ech;
    var best = -1, bd = Infinity;
    for (var i = 0; i <= NB; i++) {
      var d = (pts[i].x - x) * (pts[i].x - x) + (pts[i].y - y) * (pts[i].y - y);
      if (d < bd) { bd = d; best = i; }
    }
    var msg = $('message');
    if (Math.sqrt(bd) > 32 * ech) { rafraichir(); msg.textContent = 'Clique plus près de la côte (la ligne foncée).'; return; }
    if (best === 0 || best === NB) { rafraichir(); msg.textContent = 'Le début et la fin de la côte sont imposés.'; return; }
    var k = perso.indexOf(best);
    if (k >= 0) perso.splice(k, 1);
    else {
      if (perso.length >= budget) { rafraichir(); msg.textContent = 'Plus de points disponibles : reclique sur un de tes points pour le retirer.'; return; }
      perso.push(best); perso.sort(function (u, v) { return u - v; });
    }
    compare = null;
    rafraichir();
  });

  function comparer() {
    if (perso.length < 3) { rafraichir(); $('message').textContent = 'Place d\'abord au moins un point sur la côte.'; return; }
    var N = perso.length, algo = simplifierN(pts, N);
    var mien = erreurMax(pts, perso).d, sien = erreurMax(pts, algo).d, texte;
    texte = 'Avec ' + N + ' points, ton erreur max est de ' + km(mien) + ' ; l\'algorithme : ' + km(sien) + '. ';
    var bravo = mien <= sien + 0.05;
    texte += mien < sien - 0.05 ? 'Bravo, tu fais mieux que lui !' : (bravo ? 'Égalité !' : 'Il fait mieux : à chaque fois, il garde le point le plus mal approché.');
    compare = { algo: algo, texte: texte, bravo: bravo };
    rafraichir();
  }

  // ---------- Branchements ----------
  $('btn-mode-toi').addEventListener('click', function () { choisirMode('toi'); });
  $('btn-mode-algo').addEventListener('click', function () { choisirMode('algo'); });
  $('btn-mode-zoom').addEventListener('click', function () { choisirMode('zoom'); });
  $('niveau').addEventListener('change', function () { budget = +this.value; recommencer(); });
  $('btn-comparer').addEventListener('click', comparer);
  $('btn-voir').addEventListener('click', function () {
    reglage = 'n';
    document.querySelector('input[name="reglage"][value="n"]').checked = true;
    $('ligne-tol').hidden = true;
    choisirMode('algo');
  });
  $('btn-recommencer').addEventListener('click', function () { if (mode === 'algo') { arreter(); idx = 0; rafraichir(); } else recommencer(); });
  $('btn-nouveau').addEventListener('click', nouvelleCote);
  $('btn-pas').addEventListener('click', function () { arreter(); pasSuivant(); });
  $('btn-auto').addEventListener('click', basculerAuto);
  Array.prototype.forEach.call(document.querySelectorAll('input[name="reglage"]'), function (r) {
    r.addEventListener('change', function () {
      reglage = this.value;
      $('ligne-tol').hidden = reglage !== 'tol';
      arreter(); construireAlgo(); rafraichir();
    });
  });
  $('tol').addEventListener('input', function () {
    tolKm = +this.value;
    $('val-tol').textContent = kmv(tolKm);
    arreter(); construireAlgo(); rafraichir();
  });
  $('zoom').addEventListener('input', rafraichir);

  window.SimplifierCote = {
    generer: generer, douglasPeucker: douglasPeucker, simplifierN: simplifierN, erreurMax: erreurMax,
    cote: function () { return pts; }, perso: function () { return perso.slice(); },
    charger: function (g) { graine = g; pts = generer(g); recommencer(); }
  };

  nouvelleCote();
})();
