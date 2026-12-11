(function () {
  var E = Enigma;
  var NBSP = ' ';
  function $(id) { return document.getElementById(id); }
  var SVGNS = 'http://www.w3.org/2000/svg';
  function svg(nom, attrs, texte) {
    var e = document.createElementNS(SVGNS, nom);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (texte !== undefined) e.textContent = texte;
    return e;
  }
  function milliers(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP); }

  // ---------- Modes ----------
  var modeActuel = 'machine';
  function choisirMode(m) {
    modeActuel = m;
    $('btn-mode-machine').classList.toggle('actif', m === 'machine');
    $('btn-mode-faille').classList.toggle('actif', m === 'faille');
    $('panneau-machine').hidden = m !== 'machine';
    $('panneau-faille').hidden = m !== 'faille';
  }
  $('btn-mode-machine').onclick = function () { choisirMode('machine'); };
  $('btn-mode-faille').onclick = function () { choisirMode('faille'); };

  // ---------- Fenêtres de rotors (partagé) ----------
  var NOMS = ['gauche', 'milieu', 'droit'];
  function construireRotors(conteneur, avecFleches, surChangement) {
    conteneur.innerHTML = '';
    var fens = [], deps = [];
    for (var i = 0; i < 3; i++) {
      (function (i) {
        var r = document.createElement('div'); r.className = 'rotor';
        var nom = document.createElement('span'); nom.className = 'nom';
        nom.textContent = 'Rotor ' + NOMS[i] + ' (' + E.ROTORS[i].nom + ')';
        var fen = document.createElement('span'); fen.className = 'fen'; fen.textContent = 'A';
        r.appendChild(nom); r.appendChild(fen);
        if (avecFleches) {
          var fl = document.createElement('div'); fl.className = 'fl';
          var h = document.createElement('button'); h.textContent = '▲'; h.setAttribute('aria-label', 'Départ du rotor ' + NOMS[i] + ' : lettre suivante');
          var b = document.createElement('button'); b.textContent = '▼'; b.setAttribute('aria-label', 'Départ du rotor ' + NOMS[i] + ' : lettre précédente');
          h.onclick = function () { surChangement(i, 1); };
          b.onclick = function () { surChangement(i, -1); };
          fl.appendChild(h); fl.appendChild(b); r.appendChild(fl);
          var dep = document.createElement('span'); dep.className = 'dep'; r.appendChild(dep); deps.push(dep);
        }
        conteneur.appendChild(r); fens.push(fen);
      })(i);
    }
    return { fens: fens, deps: deps };
  }
  function montrer(rotors, pos, depart, changes) {
    for (var i = 0; i < 3; i++) {
      var f = rotors.fens[i];
      f.textContent = E.lettre(pos[i]);
      if (changes && changes[i]) { f.classList.remove('tourne'); void f.offsetWidth; f.classList.add('tourne'); }
      if (rotors.deps[i] && depart) rotors.deps[i].textContent = 'départ : ' + E.lettre(depart[i]);
    }
  }

  // ======================================================
  // MODE 1 : LA MACHINE
  // ======================================================
  var RANGS = ['QWERTZUIO', 'ASDFGHJKP', 'YXCVBNML'];
  var dep = [0, 0, 0], pos = [0, 0, 0];
  var plug = E.tableau('');
  var tape = '', lu = '', memes = 0, occupe = false, jeton = 0, minuterie = 0;
  var rotorsM = construireRotors($('m-rotors'), true, function (i, d) {
    dep[i] = (dep[i] + d + 26) % 26;
    remettre(true);
  });
  var lampes = {}, touches = {};
  RANGS.forEach(function (rang) {
    var rl = document.createElement('div'); rl.className = 'rang';
    var rt = document.createElement('div'); rt.className = 'rang';
    rang.split('').forEach(function (c) {
      var l = document.createElement('div'); l.className = 'lampe'; l.textContent = c; lampes[c] = l; rl.appendChild(l);
      var t = document.createElement('button'); t.textContent = c; t.setAttribute('aria-label', 'Touche ' + c);
      t.onclick = function () { if (!occupe) taper(c); };
      touches[c] = t; rt.appendChild(t);
    });
    $('m-lampes').appendChild(rl); $('m-touches').appendChild(rt);
  });

  // Schéma du trajet
  var X = { clav: 30, p0: 72, p1: 102, r0: 150, r1: 200, m0: 240, m1: 290, g0: 330, g1: 380, f0: 425, f1: 450, arc: 478 };
  function Y(i) { return 24 + i * 11.9; }
  function dessinerSchema(ch) {
    var s = $('m-schema'); s.innerHTML = '';
    var boites = [['Tableau', X.p0, X.p1], ['Rotor droit', X.r0, X.r1], ['Rotor milieu', X.m0, X.m1], ['Rotor gauche', X.g0, X.g1], ['Réflecteur', X.f0, X.f1]];
    boites.forEach(function (b) {
      s.appendChild(svg('rect', { class: 'boite', x: b[1], y: 14, width: b[2] - b[1], height: 322, rx: 6 }));
      s.appendChild(svg('text', { class: 'ligne-nom', x: (b[1] + b[2]) / 2, y: 9 }, b[0]));
    });
    s.appendChild(svg('text', { class: 'ligne-nom', x: X.clav - 4, y: 9 }, 'Clavier'));
    for (var i = 0; i < 26; i++) {
      var viv = ch && (i === ch.clavier || i === ch.lampe);
      s.appendChild(svg('text', { class: 'lettre' + (viv ? ' vive' : ''), x: X.clav - 8, y: Y(i) + 3 }, E.lettre(i)));
      boites.forEach(function (b) { s.appendChild(svg('line', { class: 'rang-l', x1: b[1] + 3, x2: b[2] - 3, y1: Y(i), y2: Y(i) })); });
    }
    if (!ch) return;
    var aller = [[X.clav, ch.clavier], [X.p0, ch.clavier], [X.p1, ch.tableau], [X.r0, ch.tableau], [X.r1, ch.d1],
      [X.m0, ch.d1], [X.m1, ch.m1], [X.g0, ch.m1], [X.g1, ch.g1], [X.f0, ch.g1], [X.arc, ch.g1], [X.arc, ch.refl], [X.f0, ch.refl]];
    var retour = [[X.f0, ch.refl], [X.g1, ch.refl], [X.g0, ch.g2], [X.m1, ch.g2], [X.m0, ch.m2], [X.r1, ch.m2], [X.r0, ch.d2],
      [X.p1, ch.d2], [X.p0, ch.lampe], [X.clav, ch.lampe]];
    function pts(l, dy) { return l.map(function (p) { return p[0] + ',' + (Y(p[1]) + dy); }).join(' '); }
    s.appendChild(svg('polyline', { class: 'fil-a', points: pts(aller, -1.5) }));
    s.appendChild(svg('polyline', { class: 'fil-r', points: pts(retour, 1.5) }));
    s.appendChild(svg('circle', { class: 'pa', cx: X.clav, cy: Y(ch.clavier) - 1.5, r: 4 }));
    s.appendChild(svg('circle', { class: 'pr', cx: X.clav, cy: Y(ch.lampe) + 1.5, r: 4 }));
  }
  function texteTrajet(ch) {
    var L = E.lettre;
    $('m-trajet').textContent = 'Clavier ' + L(ch.clavier) + (ch.tableau !== ch.clavier ? ' → tableau ' + L(ch.tableau) : '') +
      ' → droit ' + L(ch.d1) + ' → milieu ' + L(ch.m1) + ' → gauche ' + L(ch.g1) +
      ' → réflecteur ' + L(ch.refl) + ' → gauche ' + L(ch.g2) + ' → milieu ' + L(ch.m2) + ' → droit ' + L(ch.d2) +
      (ch.lampe !== ch.d2 ? ' → tableau ' + L(ch.lampe) : '') + ' → lampe ' + L(ch.lampe);
  }

  function afficherTextes() {
    $('m-tape').textContent = tape;
    $('m-lu').textContent = lu;
    $('m-compte').textContent = tape.length;
    $('m-memes').textContent = memes;
  }
  function eteindre() { for (var c in lampes) lampes[c].classList.remove('on'); }

  function taper(c) {
    var r = E.lettreMachine(pos, plug, E.num(c));
    var chg = [r.pos[0] !== pos[0], r.pos[1] !== pos[1], r.pos[2] !== pos[2]];
    pos = r.pos;
    var s = E.lettre(r.sortie);
    tape += c; lu += s;
    if (s === c) memes++;
    montrer(rotorsM, pos, dep, chg);
    eteindre(); lampes[s].classList.add('on');
    clearTimeout(minuterie); minuterie = setTimeout(eteindre, 900);
    touches[c].classList.add('appui'); setTimeout(function () { touches[c].classList.remove('appui'); }, 150);
    dessinerSchema(r.chemin); texteTrajet(r.chemin);
    afficherTextes();
    $('m-info').textContent = '';
    $('m-info').className = 'message';
  }

  function remettre(effacerInfo) {
    jeton++; occupe = false;
    pos = dep.slice(); tape = ''; lu = ''; memes = 0;
    montrer(rotorsM, pos, dep, null);
    eteindre(); dessinerSchema(null);
    $('m-trajet').textContent = 'Tape une lettre pour voir le trajet du courant.';
    afficherTextes();
    if (effacerInfo) { $('m-info').textContent = ''; $('m-info').className = 'message'; }
  }
  function serie(texte, fini) {
    var mon = ++jeton; occupe = true; var i = 0;
    (function suite() {
      if (mon !== jeton) return;
      if (i >= texte.length) { occupe = false; if (fini) fini(); return; }
      taper(texte[i++]); setTimeout(suite, 600);
    })();
  }

  $('m-reset').onclick = function () { remettre(true); };
  $('m-demo-a').onclick = function () {
    remettre(true);
    serie('AAAAA', function () {
      var m = $('m-info');
      m.className = 'message bravo';
      m.textContent = 'Cinq fois la même touche A, et ' + (new Set(lu.split('')).size === 5 ? 'cinq lettres toutes différentes' : 'des lettres qui changent') + ' : ' + lu.split('').join(' ') + '. Avec César, on aurait eu ' + 'cinq fois la même lettre.';
    });
  };
  $('m-retaper').onclick = function () {
    if (!lu) { $('m-info').className = 'message non'; $('m-info').textContent = 'Tape d\'abord un message (ou clique sur « Taper AAAAA »).'; return; }
    var original = tape, chiffre = lu;
    remettre(true);
    serie(chiffre, function () {
      var m = $('m-info');
      var ok = lu === original;
      m.className = 'message ' + (ok ? 'bravo' : 'non');
      m.textContent = ok ? 'On a retapé ' + chiffre + ' : la machine redonne ' + lu + ', ton message d\'origine. Elle est réversible, si le réglage de départ est le même.'
        : 'Le message n\'est pas revenu : le réglage a changé en route.';
    });
  };
  $('m-prises').addEventListener('input', function () {
    var t = E.tableau(this.value), m = $('m-prises-msg');
    if (t) {
      plug = t; m.className = 'message petit'; m.textContent = this.value.trim() ? 'Tableau branché.' : '';
      remettre(true);
    } else {
      m.className = 'message petit non'; m.textContent = 'Écris des paires de lettres différentes, séparées par des espaces (10 au plus), chaque lettre une seule fois.';
    }
  });
  document.addEventListener('keydown', function (ev) {
    if (modeActuel !== 'machine' || occupe || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    var tag = ev.target && ev.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (/^[a-zA-Z]$/.test(ev.key)) { ev.preventDefault(); taper(ev.key.toUpperCase()); }
  });
  remettre(true);

  // ======================================================
  // MODE 2 : TROUVER LA FAILLE
  // ======================================================
  var CLAIR = 'HEUTEXWETTERBERICHT';
  var CRIB = 'WETTERBERICHT';
  var DEPART = [E.num('O'), E.num('P'), E.num('C')];
  var CHIFFRE = E.chiffre(CLAIR, DEPART, null);
  var L = CRIB.length, N = CHIFFRE.length - L + 1;
  var off = 0, vus = {}, verrou = false;

  function collisions(o) {
    var n = 0;
    for (var k = 0; k < L; k++) if (CHIFFRE[o + k] === CRIB[k]) n++;
    return n;
  }
  var cribEl = $('f-crib'), chEl = $('f-chiffre');
  function cellule(c) { var d = document.createElement('div'); d.className = 'cel'; d.textContent = c; return d; }
  $('f-mot').textContent = CRIB;
  $('f-total').textContent = N;
  CHIFFRE.split('').forEach(function (c) { chEl.appendChild(cellule(c)); });
  CRIB.split('').forEach(function (c) { cribEl.appendChild(cellule(c)); });
  function largeur() { return cribEl.firstChild.getBoundingClientRect().width || 28; }

  function colorier() {
    var i, rouges = collisions(off);
    for (i = 0; i < CHIFFRE.length; i++) chEl.children[i].classList.remove('rouge');
    for (i = 0; i < L; i++) {
      var r = CHIFFRE[off + i] === CRIB[i];
      cribEl.children[i].classList.toggle('rouge', r);
      if (r) chEl.children[off + i].classList.add('rouge');
    }
    return rouges;
  }
  function majFaille(deplacer) {
    var n = colorier();
    if (deplacer !== false) cribEl.style.transform = 'translateX(' + off * largeur() + 'px)';
    vus[off] = n > 0 ? 'non' : 'oui';
    $('f-num').textContent = off + 1;
    var m = $('f-message');
    if (n > 0) {
      m.className = 'message non';
      m.textContent = 'Impossible : ' + (n === 1 ? 'une lettre tombe' : n + ' lettres tombent') + ' sur elle-même (en rouge). Enigma ne fait jamais ça.';
    } else {
      m.className = 'message bravo';
      m.textContent = 'Aucune lettre ne tombe sur elle-même : cette position est possible !';
    }
    if (verrou) m.textContent = '';
    var p = $('f-pastilles'); p.innerHTML = '';
    for (var i = 0; i < N; i++) {
      (function (i) {
        var b = document.createElement('button'); b.textContent = i + 1; b.setAttribute('aria-label', 'Position ' + (i + 1));
        if (vus[i]) b.classList.add('vu-' + vus[i]);
        if (i === off) b.classList.add('ici');
        b.disabled = verrou;
        b.onclick = function () { off = i; majFaille(); };
        p.appendChild(b);
      })(i);
    }
    $('f-gauche').disabled = verrou || off === 0;
    $('f-droite').disabled = verrou || off === N - 1;
  }
  $('f-gauche').onclick = function () { if (off > 0) { off--; majFaille(); } };
  $('f-droite').onclick = function () { if (off < N - 1) { off++; majFaille(); } };

  // glisser avec la souris ou le doigt
  var tire = null;
  $('f-piste').addEventListener('pointerdown', function (ev) {
    if (verrou) return;
    tire = { x: ev.clientX, depart: off * largeur() };
    cribEl.classList.add('tire');
    $('f-piste').setPointerCapture(ev.pointerId);
  });
  $('f-piste').addEventListener('pointermove', function (ev) {
    if (!tire) return;
    var w = largeur(), brut = Math.max(0, Math.min((N - 1) * w, tire.depart + ev.clientX - tire.x));
    cribEl.style.transform = 'translateX(' + brut + 'px)';
    var o = Math.round(brut / w);
    if (o !== off) { off = o; majFaille(false); }
  });
  function lacher() {
    if (!tire) return; tire = null;
    cribEl.classList.remove('tire'); majFaille();
  }
  $('f-piste').addEventListener('pointerup', lacher);
  $('f-piste').addEventListener('pointercancel', lacher);
  window.addEventListener('resize', function () { cribEl.style.transform = 'translateX(' + off * largeur() + 'px)'; });

  $('f-valider').onclick = function () {
    if (verrou) return;
    var m = $('f-message');
    if (collisions(off) > 0) { m.className = 'message non'; m.textContent = 'Non, cette position est impossible : regarde les cases rouges. Essaie les autres.'; return; }
    var autres = 0; for (var o = 0; o < N; o++) if (collisions(o) === 0) autres++;
    verrou = true; majFaille();
    $('f-valider').hidden = true;
    m.className = 'message bravo';
    m.textContent = 'Bravo ! ' + (autres === 1 ? 'C\'était la seule position possible. ' : '') + 'Grâce à la faille, on sait où est le mot ' + CRIB + '.';
    $('f-bombe').hidden = false;
    $('f-bombe').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  // La Bombe
  var rotorsB = construireRotors($('b-rotors'), false);
  montrer(rotorsB, [0, 0, 0]);
  var enCours = false;
  function reglage(i) { return [Math.floor(i / 676), Math.floor(i / 26) % 26, i % 26]; }
  $('b-lancer').onclick = function () {
    if (enCours) return;
    enCours = true; this.disabled = true; $('b-resultat').hidden = true;
    var i = 0, PAQUET = 130, trouve = -1;
    function pas() {
      var dernier = '';
      for (var k = 0; k < PAQUET && i < 17576 && trouve < 0; k++, i++) {
        var d = reglage(i);
        var sortie = E.chiffre(CHIFFRE.slice(0, off + L), d, null).slice(off);
        dernier = sortie;
        if (sortie === CRIB) { trouve = i; }
      }
      var cible = trouve >= 0 ? trouve : i - 1;
      var dd = reglage(Math.max(cible, 0));
      montrer(rotorsB, dd);
      $('b-compteur').textContent = milliers(Math.min(i, 17576));
      $('b-barre').style.width = (Math.min(i, 17576) / 17576 * 100) + '%';
      $('b-essai').textContent = dernier;
      if (trouve >= 0) {
        var clair = E.chiffre(CHIFFRE, dd, null);
        $('b-resultat').hidden = false;
        $('b-clair').textContent = clair;
        $('b-bilan').textContent = 'Trouvé ! Réglage de départ : ' + E.posVersTexte(dd) + '. Il a fallu essayer ' + milliers(trouve + 1) + ' réglages sur 17' + NBSP + '576. Le message dit : HEUTE WETTERBERICHT, « aujourd\'hui, bulletin météo ».';
        $('b-lancer').textContent = 'Relancer la Bombe'; $('b-lancer').disabled = false; enCours = false;
      } else if (i >= 17576) {
        $('b-bilan').textContent = 'Rien trouvé.'; $('b-lancer').disabled = false; enCours = false;
      } else requestAnimationFrame(pas);
    }
    requestAnimationFrame(pas);
  };

  majFaille();

  // Encart chiffres
  var total = BigInt(60) * BigInt(17576) * BigInt('150738274937250');
  $('n-total').textContent = milliers(total.toString());
})();
