(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var L = 760, H = 520, PX_KM = 50; // 50 px = 1 km (la carte fait 15,2 km x 10,4 km)
  var NIVEAUX = { facile: 6, moyen: 9, difficile: 14 };
  var SEUIL_FORCE_BRUTE = 10;

  var svg = document.getElementById('carte');
  var el = {
    total: document.getElementById('total'),
    message: document.getElementById('message'),
    longueur: document.getElementById('longueur'),
    niveau: document.getElementById('niveau'),
    toi: document.getElementById('btn-mode-toi'),
    ordi: document.getElementById('btn-mode-ordi'),
    pToi: document.getElementById('panneau-toi'),
    pOrdi: document.getElementById('panneau-ordi'),
    pas: document.getElementById('btn-pas'),
    auto: document.getElementById('btn-auto'),
    vitesse: document.getElementById('vitesse'),
    phases: document.getElementById('phases'),
    zone: document.getElementById('tableau-zone'),
    tableau: document.getElementById('tableau'),
    compar: document.getElementById('comparaison'),
    dur: document.getElementById('difficile')
  };

  var etat = {
    mode: 'toi', graine: 0, n: 9, pts: [], fond: null,
    chemin: [],          // maisons cliquées par le joueur (indices 1..n)
    pasOrdi: [], idx: -1, // déroulé de l'ordi
    res: null, timer: null
  };

  /* ---------- utilitaires ---------- */
  function rng(graine) {
    var a = graine >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function nv(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function dist(a, b) {
    var dx = etat.pts[a].x - etat.pts[b].x, dy = etat.pts[a].y - etat.pts[b].y;
    return Math.sqrt(dx * dx + dy * dy) / PX_KM;
  }
  function km(v) { return v.toFixed(1).replace('.', ',') + ' km'; }
  function groupe(s) { return s.replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function fact(n) { var r = 1n, i; for (i = 2n; i <= BigInt(n); i++) r *= i; return r; }
  function longueurBoucle(t) { // t = [0, ...maisons], boucle fermée
    var s = 0, i;
    for (i = 0; i < t.length; i++) s += dist(t[i], t[(i + 1) % t.length]);
    return s;
  }

  /* ---------- génération du quartier ---------- */
  function genererPoints(graine, n) {
    var r = rng(graine), pts = [], essais = 0, mini = 90, i, ok, x, y;
    while (pts.length < n + 1) {
      x = 50 + r() * (L - 100); y = 50 + r() * (H - 100);
      ok = true;
      for (i = 0; i < pts.length; i++) {
        if (Math.hypot(pts[i].x - x, pts[i].y - y) < mini) { ok = false; break; }
      }
      if (ok) pts.push({ x: x, y: y });
      else if (++essais > 400) { essais = 0; mini -= 6; }
    }
    return pts;
  }

  function dessinerFond(graine) {
    var r = rng(graine + 7919), g = nv('g', {}), i, x, y, w, h;
    var xs = [0], ys = [0];
    while (xs[xs.length - 1] < L - 90) xs.push(xs[xs.length - 1] + 110 + r() * 60);
    while (ys[ys.length - 1] < H - 80) ys.push(ys[ys.length - 1] + 95 + r() * 50);
    xs.push(L); ys.push(H);
    nv('rect', { x: 0, y: 0, width: L, height: H, fill: '#ebe4d4' }, g);
    // une rivière sinueuse
    var ry = 60 + r() * (H - 120), d = 'M -10 ' + ry.toFixed(0), k;
    for (k = 1; k <= 6; k++) d += ' L ' + (k * 130 - 10) + ' ' + (ry + (r() - 0.5) * 70).toFixed(0);
    nv('path', { d: d, fill: 'none', stroke: '#bcd6e3', 'stroke-width': 26, 'stroke-linejoin': 'round' }, g);
    // blocs
    for (i = 0; i < xs.length - 1; i++) {
      for (y = 0; y < ys.length - 1; y++) {
        w = xs[i + 1] - xs[i] - 16; h = ys[y + 1] - ys[y] - 16;
        if (w < 20 || h < 20) continue;
        nv('rect', { x: xs[i] + 8, y: ys[y] + 8, width: w, height: h, rx: 8, 'class': r() < 0.15 ? 'parc' : 'bloc' }, g);
      }
    }
    // rues : on redessine des lignes claires par-dessus la rivière
    xs.forEach(function (v) { nv('line', { x1: v, y1: 0, x2: v, y2: H, 'class': 'rue', 'stroke-width': 14 }, g); });
    ys.forEach(function (v) { nv('line', { x1: 0, y1: v, x2: L, y2: v, 'class': 'rue', 'stroke-width': 14 }, g); });
    nv('line', { x1: 0, y1: r() * 200 + 100, x2: L, y2: r() * 200 + 150, 'class': 'rue', 'stroke-width': 9, opacity: .8 }, g);
    return g;
  }

  /* ---------- algorithmes ---------- */
  function plusProche() {
    var n = etat.n, dep = [0], vu = {}, pas = [], cur = 0, i, j, best, bd;
    vu[0] = true;
    for (i = 0; i < n; i++) {
      best = -1; bd = Infinity;
      for (j = 1; j <= n; j++) if (!vu[j] && dist(cur, j) < bd) { bd = dist(cur, j); best = j; }
      vu[best] = true; dep.push(best);
      pas.push({ tour: dep.slice(), ferme: false, ajout: [cur, best], d: bd });
      cur = best;
    }
    return { tour: dep, pas: pas };
  }

  function segmentsCroisent(a, b, c, d) {
    function o(p, q, r) {
      var v = (etat.pts[q].x - etat.pts[p].x) * (etat.pts[r].y - etat.pts[p].y) -
              (etat.pts[q].y - etat.pts[p].y) * (etat.pts[r].x - etat.pts[p].x);
      return v > 1e-9 ? 1 : v < -1e-9 ? -1 : 0;
    }
    if (a === c || a === d || b === c || b === d) return false;
    return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
  }

  function deuxOpt(depart) {
    var t = depart.slice(), m = t.length, pas = [], i, j, bi, bj, gain, bg, a, b, c, d;
    for (;;) {
      bg = 1e-9; bi = -1; bj = -1;
      for (i = 0; i < m - 1; i++) {
        for (j = i + 2; j < m; j++) {
          if (i === 0 && j === m - 1) continue;
          a = t[i]; b = t[i + 1]; c = t[j]; d = t[(j + 1) % m];
          gain = dist(a, b) + dist(c, d) - dist(a, c) - dist(b, d);
          if (gain > bg) { bg = gain; bi = i; bj = j; }
        }
      }
      if (bi < 0) break;
      a = t[bi]; b = t[bi + 1]; c = t[bj]; d = t[(bj + 1) % m];
      var avant = t.slice(), croise = segmentsCroisent(a, b, c, d);
      t = t.slice(0, bi + 1).concat(t.slice(bi + 1, bj + 1).reverse(), t.slice(bj + 1));
      pas.push({ avant: avant, apres: t.slice(), vieux: [[a, b], [c, d]], neuf: [[a, c], [b, d]], gain: bg, croise: croise });
    }
    return { tour: t, pas: pas };
  }

  function forceBrute() {
    var n = etat.n, utilise = [], cour = [0], meilleur = Infinity, mt = null, nb = 0;
    function rec(d) {
      var j;
      if (cour.length === n + 1) {
        nb++;
        var tot = d + dist(cour[n], 0);
        if (tot < meilleur - 1e-12) { meilleur = tot; mt = cour.slice(); }
        return;
      }
      for (j = 1; j <= n; j++) {
        if (utilise[j]) continue;
        utilise[j] = true; cour.push(j);
        rec(d + dist(cour[cour.length - 2], j));
        cour.pop(); utilise[j] = false;
      }
    }
    rec(0);
    return { tour: mt, longueur: meilleur, nb: nb };
  }

  function calculer() {
    var pp = plusProche(), oo = deuxOpt(pp.tour), res = {
      nn: pp, opt: oo, lNN: longueurBoucle(pp.tour), lOpt: longueurBoucle(oo.tour),
      brute: null, lBest: null
    };
    if (etat.n <= SEUIL_FORCE_BRUTE) {
      res.brute = forceBrute();
      res.lBest = res.brute.longueur;
    }
    etat.res = res;
    // déroulé des pas de l'ordi
    var s = [], nbm = etat.n;
    s.push({ p: 1, tour: [0], ferme: false, texte: 'On part du dépôt. À chaque fois, je vais à la maison la plus proche pas encore livrée.' });
    pp.pas.forEach(function (q, i) {
      s.push({ p: 1, tour: q.tour, ferme: false, vert: [q.ajout],
        texte: 'Depuis ' + (q.ajout[0] === 0 ? 'le dépôt' : 'la maison ' + q.tour.indexOf(q.ajout[0])) +
          ', je vais à la maison la plus proche pas encore livrée : la ' + (i + 1) + ' (' + km(q.d) + ').' });
    });
    s.push({ p: 1, tour: pp.tour, ferme: true, texte: 'Plus de maison à livrer : je rentre au dépôt. Tournée du plus proche voisin : ' + km(res.lNN) + '.', lg: res.lNN });
    if (oo.pas.length === 0) {
      s.push({ p: 2, tour: pp.tour, ferme: true, texte: 'Aucune route ne se croise et rien ne se raccourcit en inversant un morceau : cette tournée est déjà bien démêlée.', lg: res.lNN });
    }
    oo.pas.forEach(function (q) {
      var lAvant = longueurBoucle(q.avant);
      s.push({ p: 2, tour: q.avant, ferme: true, rouge: q.vieux, lg: lAvant,
        texte: q.croise ? 'Ces deux routes se croisent : on va les décroiser.'
                        : 'En inversant le morceau entre ces deux routes, la tournée raccourcit.' });
      s.push({ p: 2, tour: q.apres, ferme: true, vert: q.neuf, lg: lAvant - q.gain,
        texte: (q.croise ? 'Ces deux routes se croisent : en les décroisant, on gagne ' : 'En inversant ce morceau, on gagne ') + km(q.gain) + '.' });
    });
    if (oo.pas.length) {
      s.push({ p: 2, tour: oo.tour, ferme: true, lg: res.lOpt,
        texte: 'Plus aucun croisement, plus rien à gagner. Tournée après démêlage : ' + km(res.lOpt) + '.' });
    }
    if (res.brute) {
      s.push({ p: 3, tour: res.brute.tour, ferme: true, lg: res.lBest, fin: true,
        texte: 'J’ai essayé les ' + groupe(String(res.brute.nb)) + ' ordres possibles : la meilleure tournée fait ' + km(res.lBest) + '.' });
    } else {
      s.push({ p: 3, tour: oo.tour, ferme: true, lg: res.lOpt, fin: true,
        texte: 'Avec ' + nbm + ' maisons, il y a ' + groupe(fact(nbm).toString()) + ' ordres possibles : trop pour tout essayer, voilà pourquoi on utilise des astuces. Voici le meilleur résultat obtenu : ' + km(res.lOpt) + '.' });
    }
    etat.pasOrdi = s;
  }

  /* ---------- dessin ---------- */
  var gTournee, gMaisons;

  function segment(parent, a, b, cls) {
    nv('line', { x1: etat.pts[a].x, y1: etat.pts[a].y, x2: etat.pts[b].x, y2: etat.pts[b].y, 'class': cls || '' }, parent);
  }

  function construireCarte() {
    var i, g, p;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    svg.appendChild(etat.fond);
    gTournee = nv('g', { 'class': 'tournee' }, svg);
    gMaisons = nv('g', {}, svg);
    for (i = 1; i <= etat.n; i++) {
      p = etat.pts[i];
      g = nv('g', { 'class': 'maison', 'data-i': i, transform: 'translate(' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + ')' }, gMaisons);
      nv('circle', { 'class': 'fond', r: 19 }, g);
      nv('text', { 'class': 'emoji' }, g).textContent = '🏠';
      nv('circle', { 'class': 'pastille', cx: 14, cy: -14, r: 9, display: 'none' }, g);
      nv('text', { 'class': 'num', x: 14, y: -14, display: 'none' }, g);
      nv('circle', { r: 24, fill: 'transparent' }, g);
      g.addEventListener('click', surMaison);
    }
    p = etat.pts[0];
    g = nv('g', { 'class': 'depot', transform: 'translate(' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + ')' }, gMaisons);
    nv('circle', { 'class': 'fond', r: 24 }, g);
    nv('text', { 'class': 'emoji' }, g).textContent = '🏭';
  }

  function maj(tour, ferme, rouge, vert, cliquables) {
    var i, k, g, m, num, pos = {};
    while (gTournee.firstChild) gTournee.removeChild(gTournee.firstChild);
    for (i = 0; i + 1 < tour.length; i++) segment(gTournee, tour[i], tour[i + 1]);
    if (ferme && tour.length > 1) segment(gTournee, tour[tour.length - 1], tour[0]);
    (rouge || []).forEach(function (e) { segment(gTournee, e[0], e[1], 'croise'); });
    (vert || []).forEach(function (e) { segment(gTournee, e[0], e[1], 'nouveau'); });
    tour.forEach(function (v, k) { pos[v] = k; });
    for (i = 1; i <= etat.n; i++) {
      g = gMaisons.children[i - 1];
      m = pos[i];
      g.classList.toggle('livree', m !== undefined);
      g.classList.toggle('cliquable', !!cliquables(i));
      g.querySelector('.pastille').setAttribute('display', m !== undefined ? 'inline' : 'none');
      num = g.querySelector('.num');
      num.setAttribute('display', m !== undefined ? 'inline' : 'none');
      num.textContent = m !== undefined ? m : '';
    }
  }

  /* ---------- mode À toi ---------- */
  function surMaison(ev) {
    if (etat.mode !== 'toi') return;
    var i = +ev.currentTarget.getAttribute('data-i'), c = etat.chemin;
    if (c.length && c[c.length - 1] === i) c.pop();
    else if (c.indexOf(i) < 0) c.push(i);
    else return;
    rendreToi();
  }

  function cheminJoueur() { return [0].concat(etat.chemin); }
  function lJoueur() {
    return etat.chemin.length === etat.n ? longueurBoucle(cheminJoueur()) : null;
  }

  function rendreToi() {
    var c = etat.chemin, t = cheminJoueur(), complet = c.length === etat.n, l = 0, i, ref, refNom, pct;
    for (i = 0; i + 1 < t.length; i++) l += dist(t[i], t[i + 1]);
    if (complet) l += dist(t[t.length - 1], 0);
    el.total.textContent = km(l);
    maj(t, complet, null, null, function (i2) {
      return c.indexOf(i2) < 0 || c[c.length - 1] === i2;
    });
    el.longueur.textContent = ''; el.longueur.className = 'bilan';
    el.zone.hidden = true;
    if (!complet) {
      el.message.className = 'message';
      el.message.textContent = c.length === 0 ? 'Clique sur la première maison à livrer.' :
        (etat.n - c.length) + ' maison' + (etat.n - c.length > 1 ? 's' : '') + ' à livrer encore.';
      return;
    }
    ref = etat.res.lBest !== null ? etat.res.lBest : Math.min(etat.res.lOpt, etat.res.lNN);
    refNom = etat.res.lBest !== null ? 'la meilleure tournée' : 'la meilleure trouvée par l’ordi';
    pct = (l / ref - 1) * 100;
    el.message.className = 'message bravo';
    el.message.textContent = 'Tournée terminée : ' + km(l) + ', retour au dépôt compris.';
    el.longueur.className = 'bilan bravo';
    el.longueur.textContent = pct < 0.05 ? 'Bravo, c’est ' + refNom + ' !' :
      'Tu es à ' + pct.toFixed(1).replace('.', ',') + ' % de ' + refNom + ' (' + km(ref) + ').';
  }

  /* ---------- mode L'ordi ---------- */
  function rendreOrdi() {
    var s = etat.pasOrdi[etat.idx], res = etat.res, i, fini;
    if (!s) {
      maj([0], false, null, null, function () { return false; });
      el.message.className = 'message';
      el.message.textContent = 'Appuie sur « Pas suivant » ou « Lecture auto » pour voir comment l’ordi s’y prend.';
      el.longueur.textContent = ''; el.longueur.className = 'bilan';
      el.zone.hidden = true;
      majPhases(0);
      el.pas.disabled = false;
      return;
    }
    maj(s.tour, s.ferme, s.rouge, s.vert, function () { return false; });
    el.message.className = 'message';
    el.message.textContent = s.texte;
    el.longueur.className = 'bilan';
    el.longueur.textContent = s.lg !== undefined ? 'Longueur : ' + km(s.lg) : '';
    majPhases(s.p);
    fini = etat.idx === etat.pasOrdi.length - 1;
    el.pas.disabled = fini;
    if (fini) { arreter(); afficherTableau(); } else el.zone.hidden = true;
  }

  function majPhases(p) {
    Array.prototype.forEach.call(el.phases.children, function (li) {
      var n = +li.getAttribute('data-p');
      li.classList.toggle('actif', n === p);
      li.classList.toggle('fait', n < p);
    });
  }

  function afficherTableau() {
    var res = etat.res, lj = lJoueur(), lignes = [], ref, refNom, pct;
    lignes.push(['Ta tournée', lj !== null ? km(lj) : 'pas terminée', false]);
    lignes.push(['Le plus proche voisin', km(res.lNN), false]);
    lignes.push(['Après démêlage (2-opt)', km(res.lOpt), false]);
    lignes.push(['La meilleure', res.lBest !== null ? km(res.lBest) : 'inconnue (trop de possibilités)', res.lBest !== null]);
    el.tableau.innerHTML = '';
    lignes.forEach(function (l) {
      var tr = document.createElement('tr'), a = document.createElement('td'), b = document.createElement('td');
      a.textContent = l[0]; b.textContent = l[1];
      if (l[2]) tr.className = 'meilleure';
      tr.appendChild(a); tr.appendChild(b); el.tableau.appendChild(tr);
    });
    ref = res.lBest !== null ? res.lBest : Math.min(res.lOpt, res.lNN);
    refNom = res.lBest !== null ? 'la meilleure' : 'la meilleure trouvée par l’ordi';
    if (lj === null) el.compar.textContent = 'Fais ta propre tournée dans le mode « À toi » pour te comparer.';
    else {
      pct = (lj / ref - 1) * 100;
      el.compar.textContent = pct < 0.05 ? 'Bravo : ta tournée est ' + refNom + ' !' :
        'Tu es à ' + pct.toFixed(1).replace('.', ',') + ' % de ' + refNom + '.';
    }
    el.zone.hidden = false;
  }

  function suivant() {
    if (etat.idx < etat.pasOrdi.length - 1) { etat.idx++; rendreOrdi(); }
  }
  function arreter() {
    if (etat.timer) { clearInterval(etat.timer); etat.timer = null; }
    el.auto.textContent = 'Lecture auto';
  }
  function basculerAuto() {
    if (etat.timer) { arreter(); return; }
    if (etat.idx >= etat.pasOrdi.length - 1) etat.idx = -1;
    el.auto.textContent = 'Pause';
    suivant();
    etat.timer = setInterval(suivant, +el.vitesse.value);
  }

  /* ---------- pilotage ---------- */
  function textePourquoi() {
    var n = etat.n;
    el.dur.textContent = 'Pourquoi c’est dur : avec ' + n + ' maisons, il y a ' + groupe(fact(n).toString()) +
      ' ordres de visite possibles. Chaque maison en plus multiplie ce nombre : avec 20 maisons, il y en aurait ' +
      groupe(fact(20).toString()) + '.';
  }

  function regler(mode) {
    etat.mode = mode;
    arreter();
    el.toi.classList.toggle('actif', mode === 'toi');
    el.ordi.classList.toggle('actif', mode === 'ordi');
    el.pToi.hidden = mode !== 'toi';
    el.pOrdi.hidden = mode !== 'ordi';
    el.zone.hidden = true;
    if (mode === 'toi') rendreToi();
    else { etat.idx = -1; rendreOrdi(); }
  }

  function nouveau(garderCarte) {
    arreter();
    if (!garderCarte) etat.graine = Math.floor(Math.random() * 1e9);
    etat.n = NIVEAUX[el.niveau.value];
    if (!garderCarte) {
      etat.pts = genererPoints(etat.graine, etat.n);
      etat.fond = dessinerFond(etat.graine);
    }
    etat.chemin = [];
    calculer();
    construireCarte();
    textePourquoi();
    regler(etat.mode);
  }

  el.toi.addEventListener('click', function () { regler('toi'); });
  el.ordi.addEventListener('click', function () { regler('ordi'); });
  el.niveau.addEventListener('change', function () { nouveau(false); });
  el.pas.addEventListener('click', function () { arreter(); suivant(); });
  el.auto.addEventListener('click', basculerAuto);
  el.vitesse.addEventListener('change', function () {
    if (etat.timer) { clearInterval(etat.timer); etat.timer = setInterval(suivant, +el.vitesse.value); }
  });
  document.getElementById('btn-recommencer').addEventListener('click', function () { nouveau(true); });
  document.getElementById('btn-nouveau').addEventListener('click', function () { nouveau(false); });

  // lecture seule, pour les tests automatiques
  window.tourneeLivreur = {
    donnees: function () { return { pts: etat.pts, n: etat.n, res: etat.res, kmPx: PX_KM }; },
    graine: function (g) { etat.graine = g; etat.n = NIVEAUX[el.niveau.value]; etat.pts = genererPoints(g, etat.n); etat.fond = dessinerFond(g); etat.chemin = []; calculer(); construireCarte(); textePourquoi(); regler(etat.mode); }
  };

  nouveau(false);
})();
