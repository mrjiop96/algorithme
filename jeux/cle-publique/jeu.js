(function () {
  var NB = ' ';
  function $(id) { return document.getElementById(id); }
  var SVGNS = 'http://www.w3.org/2000/svg';
  function svg(nom, attrs, texte) {
    var e = document.createElementNS(SVGNS, nom);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (texte !== undefined) e.textContent = texte;
    return e;
  }
  function fmt(x) { return String(x).replace(/\B(?=(\d{3})+(?!\d))/g, NB); }

  // ---------- Maths (BigInt) ----------
  function modpow(base, exp, mod) {
    var b = BigInt(base) % BigInt(mod), e = BigInt(exp), m = BigInt(mod), r = BigInt(1);
    while (e > BigInt(0)) {
      if (e % BigInt(2) === BigInt(1)) r = (r * b) % m;
      b = (b * b) % m;
      e = e / BigInt(2);
    }
    return r;
  }
  function pgcd(a, b) { while (b) { var t = a % b; a = b; b = t; } return a; }
  // Euclide étendu : renvoie l'inverse de e modulo phi
  function inverse(e, phi) {
    var r0 = phi, r1 = e, t0 = 0, t1 = 1;
    while (r1 !== 0) {
      var q = Math.floor(r0 / r1), r2 = r0 - q * r1, t2 = t0 - q * t1;
      r0 = r1; r1 = r2; t0 = t1; t1 = t2;
    }
    return ((t0 % phi) + phi) % phi;
  }
  function cleRSA(p, q) {
    var n = p * q, phi = (p - 1) * (q - 1), e = 17;
    while (pgcd(e, phi) !== 1) e += 2;
    return { p: p, q: q, n: n, phi: phi, e: e, d: inverse(e, phi) };
  }
  function chiffrer(m, cle) { return Number(modpow(m, cle.e, cle.n)); }
  function dechiffrer(c, cle) { return Number(modpow(c, cle.d, cle.n)); }
  window.CLEPUB = { modpow: modpow, cleRSA: cleRSA, chiffrer: chiffrer, dechiffrer: dechiffrer };

  // ---------- Modes ----------
  var MODES = ['probleme', 'peinture', 'calcul'];
  function choisirMode(m) {
    MODES.forEach(function (x) {
      $('btn-mode-' + x).classList.toggle('actif', x === m);
      $('panneau-' + x).hidden = x !== m;
    });
  }
  MODES.forEach(function (x) { $('btn-mode-' + x).onclick = function () { choisirMode(x); }; });

  // ======================================================
  // MODE 1 : LE PROBLÈME
  // ======================================================
  var scene = $('p-scene');
  var OR = '#e8b923', BOIS = '#a8703a';
  function perso(x, nom, couleur) {
    var g = svg('g', {});
    g.appendChild(svg('circle', { cx: x, cy: 110, r: 20, fill: '#f3d2b3', stroke: '#22303c', 'stroke-width': 2 }));
    g.appendChild(svg('path', { d: 'M' + (x - 30) + ' 175 Q' + x + ' 120 ' + (x + 30) + ' 175 Z', fill: couleur, stroke: '#22303c', 'stroke-width': 2 }));
    g.appendChild(svg('circle', { cx: x - 7, cy: 107, r: 2.2, fill: '#22303c' }));
    g.appendChild(svg('circle', { cx: x + 7, cy: 107, r: 2.2, fill: '#22303c' }));
    g.appendChild(svg('text', { x: x, y: 200 }, nom));
    scene.appendChild(g);
  }
  scene.appendChild(svg('rect', { x: 100, y: 176, width: 400, height: 22, rx: 6, fill: '#e6dfd2' }));
  scene.appendChild(svg('path', { d: 'M110 187 H490', stroke: '#fff', 'stroke-width': 3, 'stroke-dasharray': '14 10' }));
  perso(60, 'Alice', '#3d6d94');
  perso(540, 'Bob', '#2f8f5b');
  // Ève derrière un buisson
  scene.appendChild(svg('path', { d: 'M255 100 Q300 30 345 100 Q300 120 255 100 Z', fill: '#4a7a4a', stroke: '#22303c', 'stroke-width': 2 }));
  var oeilG = svg('circle', { cx: 286, cy: 80, r: 8, 'class': 'oeil' });
  var oeilD = svg('circle', { cx: 314, cy: 80, r: 8, 'class': 'oeil' });
  scene.appendChild(oeilG); scene.appendChild(oeilD);
  scene.appendChild(svg('circle', { cx: 288, cy: 81, r: 3, fill: '#22303c' }));
  scene.appendChild(svg('circle', { cx: 312, cy: 81, r: 3, fill: '#22303c' }));
  scene.appendChild(svg('text', { x: 300, y: 140 }, 'Ève (espionne)'));
  var objet = svg('g', { 'class': 'objet' });
  scene.appendChild(objet);

  function dessiner(type) {
    objet.innerHTML = '';
    var s = { stroke: '#22303c', 'stroke-width': 2 };
    function r(a) { for (var k in s) a[k] = s[k]; return svg(a.tag || 'rect', a); }
    if (type === 'message') {
      objet.appendChild(r({ x: -16, y: -12, width: 32, height: 24, fill: '#fff' }));
      [-5, 1, 7].forEach(function (y) { objet.appendChild(svg('path', { d: 'M-10 ' + y + ' H10', stroke: '#22303c', 'stroke-width': 1.5 })); });
    } else if (type === 'cle') {
      objet.appendChild(r({ tag: 'circle', cx: -12, cy: 0, r: 7, fill: OR }));
      objet.appendChild(r({ tag: 'path', d: 'M-5 0 H18 M12 0 V7 M17 0 V5', fill: 'none' }));
    } else if (type === 'cadenas' || type === 'boite') {
      if (type === 'boite') {
        objet.appendChild(r({ x: -20, y: -8, width: 40, height: 26, fill: BOIS }));
        objet.appendChild(r({ x: -20, y: -8, width: 40, height: 7, fill: '#c28a4e' }));
      }
      var oy = type === 'boite' ? 3 : -2;
      objet.appendChild(r({ tag: 'path', d: type === 'boite' ? 'M-6 ' + oy + ' V' + (oy - 9) + ' a6 6 0 0 1 12 0 V' + oy : 'M-6 ' + (oy + 1) + ' V' + (oy - 12) + ' a6 6 0 0 1 12 0 V' + (oy - 8), fill: 'none' }));
      objet.appendChild(r({ x: -10, y: oy, width: 20, height: 14, rx: 2, fill: OR }));
    }
  }
  var cadenasVu = false, boiteOk = false, anim = 0;
  function envoyer(type) {
    var droite = type !== 'cadenas';
    var txt, ok = false;
    if (type === 'message') txt = 'Ève lit le message en clair. Perdu : il faut le chiffrer avant de l\'envoyer.';
    else if (type === 'cle') txt = 'Ève fait une copie de la clé en passant. Ensuite, elle lira tous les messages d\'Alice. C\'est le problème de César et d\'Enigma : la clé doit voyager, donc elle peut être volée.';
    else if (type === 'cadenas') {
      cadenasVu = true; ok = true;
      txt = 'Ève voit le cadenas ouvert. Elle peut même en copier un. Pas grave : un cadenas ouvert ne sert qu\'à fermer. Bien joué ! Alice peut maintenant fermer une boîte.';
    } else if (!cadenasVu) txt = 'Alice n\'a pas encore de cadenas de Bob : avec quoi fermerait-elle la boîte ? Fais d\'abord venir le cadenas ouvert.';
    else {
      boiteOk = true; ok = true;
      txt = 'Gagné ! Ève voit passer la boîte fermée. Sans la clé de Bob, elle ne peut pas l\'ouvrir. Bob l\'ouvre.';
    }
    var v = $('p-verdict');
    v.textContent = txt;
    v.className = 'message ' + (ok ? 'bravo' : 'non');
    $('p-e1').classList.toggle('fait', cadenasVu);
    $('p-e2').classList.toggle('fait', boiteOk);
    $('p-e3').classList.toggle('fait', boiteOk);
    $('p-etapes').classList.toggle('vu', cadenasVu);
    if (type === 'boite' && !cadenasVu) return;
    // animation
    var mon = ++anim;
    dessiner(type);
    objet.style.transition = 'none';
    objet.style.transform = 'translate(' + (droite ? 120 : 480) + 'px,160px)';
    void objet.getBoundingClientRect();
    objet.style.transition = '';
    objet.style.transform = 'translate(' + (droite ? 480 : 120) + 'px,160px)';
    oeilG.setAttribute('class', 'oeil'); oeilD.setAttribute('class', 'oeil');
    setTimeout(function () {
      if (mon !== anim) return;
      var cl = (type === 'boite' || type === 'cadenas') ? 'oeil' : 'oeil vif';
      oeilG.setAttribute('class', 'oeil vif'); oeilD.setAttribute('class', cl === 'oeil' ? 'oeil vif' : cl);
    }, 800);
  }
  Array.prototype.forEach.call($('p-choix').querySelectorAll('button'), function (b) {
    b.onclick = function () { envoyer(b.getAttribute('data-objet')); };
  });

  // ======================================================
  // MODE 2 : LE MÉLANGE DE COULEURS
  // ======================================================
  var COMMUNE = '#f0c928';
  var PALETTE = [['Rouge', '#d1342f'], ['Bleu', '#2f6fd1'], ['Vert', '#2f9a4b'], ['Violet', '#8a3fb5'], ['Orange', '#e8892a'], ['Rose', '#e86aa6']];
  function rgb(h) { return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)]; }
  // une peinture = somme des couleurs et nombre de mesures ; mélanger = additionner
  function pot(hex, parts) { var c = rgb(hex); return { s: [c[0] * parts, c[1] * parts, c[2] * parts], n: parts }; }
  function melange(a, b) { return { s: [a.s[0] + b.s[0], a.s[1] + b.s[1], a.s[2] + b.s[2]], n: a.n + b.n }; }
  function css(p) { return 'rgb(' + p.s.map(function (v) { return Math.round(v / p.n); }).join(',') + ')'; }
  function pareil(a, b) { return a.n === b.n && a.s[0] === b.s[0] && a.s[1] === b.s[1] && a.s[2] === b.s[2]; }

  var secA = 0, secB = 0, etape = 0;
  var pal = $('c-palette');
  PALETTE.forEach(function (c, i) {
    var b = document.createElement('button');
    b.style.background = c[1]; b.setAttribute('aria-label', c[0]); b.title = c[0];
    b.onclick = function () { secA = i; etape = 0; rendrePeinture(); };
    pal.appendChild(b);
  });
  function tirerBob() { secB = Math.floor(Math.random() * PALETTE.length); }
  var MSG = [
    'Choisis ta couleur secrète, puis avance étape par étape.',
    'Étape 1. Alice et Bob se mettent d\'accord, à voix haute, sur une couleur commune : le jaune. Ève l\'entend aussi.',
    'Étape 2. Chacun garde sa couleur secrète pour lui et la mélange à parts égales avec le jaune.',
    'Étape 3. Alice et Bob s\'échangent leurs mélanges, sur la route. Ève les voit, mais elle ne peut pas les « démélanger » pour retrouver les couleurs secrètes.',
    ''
  ];
  function rendrePeinture() {
    var C = pot(COMMUNE, 1), A = pot(PALETTE[secA][1], 1), B = pot(PALETTE[secB][1], 1);
    var mA = melange(C, A), mB = melange(C, B);
    var fA = melange(mB, A), fB = melange(mA, B);
    var eve = melange(mA, mB);
    Array.prototype.forEach.call(pal.children, function (b, i) { b.classList.toggle('choisi', i === secA); });
    function col(id, titre) { var c = $(id); c.innerHTML = '<h3>' + titre + '</h3>'; return c; }
    function ajoute(c, paint, texte, apparu, ok) {
      var d = document.createElement('div'); d.className = 'pot' + (apparu === etape ? ' neuf' : '') + (ok ? ' ok' : '');
      var i = document.createElement('i'); i.style.background = paint ? css(paint) : '#ddd';
      var s = document.createElement('span'); s.textContent = texte;
      d.appendChild(i); d.appendChild(s); c.appendChild(d);
    }
    var cA = col('c-alice', 'Alice (toi)'), cE = col('c-ceve', 'Ève (voit tout)'), cB = col('c-bob', 'Bob');
    ajoute(cA, A, 'Ma couleur secrète', 0);
    ajoute(cB, etape >= 4 ? B : null, etape >= 4 ? 'Sa couleur secrète' : 'Sa couleur secrète (cachée)', etape >= 4 ? 4 : 0);
    if (etape >= 1) { ajoute(cA, C, 'Couleur commune', 1); ajoute(cE, C, 'Couleur commune', 1); ajoute(cB, C, 'Couleur commune', 1); }
    if (etape >= 2) { ajoute(cA, mA, 'Mon mélange', 2); ajoute(cB, mB, 'Son mélange', 2); }
    if (etape >= 3) {
      ajoute(cA, mB, 'Mélange reçu de Bob', 3); ajoute(cB, mA, 'Mélange reçu d\'Alice', 3);
      ajoute(cE, mA, 'Mélange d\'Alice', 3); ajoute(cE, mB, 'Mélange de Bob', 3);
    }
    var ok = pareil(fA, fB);
    if (etape >= 4) {
      ajoute(cA, fA, 'Résultat : 2 mesures reçues + 1 de ma couleur', 4, ok);
      ajoute(cB, fB, 'Résultat : 2 mesures reçues + 1 de sa couleur', 4, ok);
      ajoute(cE, eve, 'Son meilleur essai : mélanger ce qu\'elle a vu', 4);
    }
    var m = $('c-message');
    if (etape >= 4) {
      m.textContent = ok ? 'Étape 4. Chacun verse dans le mélange reçu sa couleur secrète. Alice et Bob obtiennent EXACTEMENT la même couleur, sans jamais s\'être montré leur secret. Ève, elle, n\'obtient pas la bonne.' : 'Erreur : les couleurs diffèrent.';
      m.className = 'message bravo';
    } else { m.textContent = MSG[etape]; m.className = 'message'; }
    $('c-suite').disabled = etape >= 4;
    $('c-suite').textContent = etape === 3 ? 'Étape 4 : ajouter sa couleur secrète' : 'Étape suivante';
    var g = 5, p = 23, a = 6, b = 15;
    var gA = modpow(g, a, p), gB = modpow(g, b, p), k1 = modpow(gB, a, p), k2 = modpow(gA, b, p);
    $('c-nombres').innerHTML = 'Les couleurs deviennent des nombres. Public : g = ' + g + ' et p = ' + p + '. Secrets : Alice a = ' + a + ', Bob b = ' + b + '. Alice envoie g<sup>a</sup> mod p = <strong>' + gA + '</strong>, Bob envoie g<sup>b</sup> mod p = <strong>' + gB + '</strong>. Alice calcule ' + gB + '<sup>a</sup> mod p = <strong>' + k1 + '</strong>, Bob calcule ' + gA + '<sup>b</sup> mod p = <strong>' + k2 + '</strong>. Même secret, jamais envoyé sur la route. (Ici p est minuscule ; en vrai, il a des centaines de chiffres.)';
  }
  $('c-suite').onclick = function () { if (etape < 4) { etape++; rendrePeinture(); } };
  $('c-reset').onclick = function () { etape = 0; tirerBob(); rendrePeinture(); };
  tirerBob(); rendrePeinture();
  window.CLEPUB.peinture = function () {
    var C = pot(COMMUNE, 1), A = pot(PALETTE[secA][1], 1), B = pot(PALETTE[secB][1], 1);
    return pareil(melange(melange(C, B), A), melange(melange(C, A), B));
  };

  // ======================================================
  // MODE 3 : LE VRAI CALCUL
  // ======================================================
  var NIVEAUX = [[61, 53], [89, 97], [211, 223], [1009, 1013]];
  var niveau = 0, debut = 0, chrono = 0, resolu = [], records = [];
  function racine(n) { return Math.sqrt(n); }
  function majChrono() {
    $('f-chrono').textContent = ((Date.now() - debut) / 1000).toFixed(1).replace('.', ',');
  }
  function lancerNiveau(i) {
    niveau = i;
    var n = NIVEAUX[i][0] * NIVEAUX[i][1];
    $('f-n').textContent = fmt(n);
    ['f-div', 'f-p', 'f-q'].forEach(function (id) { $(id).value = ''; });
    $('f-div-res').textContent = '…'; $('f-prod').textContent = '?'; $('f-prod').style.color = '';
    $('f-message').textContent = ''; $('f-message').className = 'message';
    $('f-suivant').hidden = true; $('f-verif').disabled = false;
    $('f-record').textContent = records[i] ? '(ton record : ' + records[i] + ' s)' : '';
    var l = $('f-liste'); l.innerHTML = '';
    var bt = document.createElement('button'); bt.textContent = 'Un indice'; bt.className = 'petit';
    bt.onclick = function () {
      l.textContent = 'Les deux nombres premiers sont proches de la racine carrée de ' + fmt(n) + ', qui vaut environ ' + Math.round(racine(n)) + '. Un peu en dessous, un peu au-dessus.';
    };
    l.appendChild(bt);
    Array.prototype.forEach.call($('f-niveaux').children, function (b, j) { b.classList.toggle('actif', j === i); });
    debut = Date.now(); clearInterval(chrono); majChrono();
    chrono = setInterval(majChrono, 100);
  }
  var nv = $('f-niveaux');
  NIVEAUX.forEach(function (c, i) {
    var b = document.createElement('button');
    b.textContent = 'Niveau ' + (i + 1) + ' (' + String(c[0] * c[1]).length + ' chiffres)';
    b.onclick = function () { lancerNiveau(i); };
    nv.appendChild(b);
  });
  function entier(id) { var v = $(id).value.trim(); return /^\d+$/.test(v) ? parseInt(v, 10) : NaN; }
  $('f-div').oninput = function () {
    var n = NIVEAUX[niveau][0] * NIVEAUX[niveau][1], d = entier('f-div');
    if (!(d >= 2)) { $('f-div-res').textContent = '…'; return; }
    var q = Math.floor(n / d), r = n % d;
    $('f-div-res').textContent = r === 0 ? '= ' + fmt(q) + ' pile !' : '= ' + fmt(q) + ', reste ' + fmt(r);
  };
  function prod() {
    var p = entier('f-p'), q = entier('f-q');
    var e = $('f-prod');
    if (isNaN(p) || isNaN(q)) { e.textContent = '?'; return; }
    e.textContent = fmt(p * q);
    e.style.color = p * q === NIVEAUX[niveau][0] * NIVEAUX[niveau][1] ? 'var(--vert)' : '';
  }
  $('f-p').oninput = prod; $('f-q').oninput = prod;
  function verifier(n, p, q) { return p > 1 && q > 1 && p * q === n; }
  window.CLEPUB.verifierFacteurs = verifier;
  $('f-verif').onclick = function () {
    var n = NIVEAUX[niveau][0] * NIVEAUX[niveau][1], p = entier('f-p'), q = entier('f-q');
    var m = $('f-message');
    if (isNaN(p) || isNaN(q)) { m.textContent = 'Écris deux nombres.'; m.className = 'message non'; return; }
    if (verifier(n, p, q)) {
      clearInterval(chrono);
      var t = ((Date.now() - debut) / 1000).toFixed(1).replace('.', ',');
      if (!records[niveau] || parseFloat(t.replace(',', '.')) < parseFloat(records[niveau].replace(',', '.'))) records[niveau] = t;
      resolu[niveau] = true;
      m.textContent = 'Bravo ! ' + fmt(p) + ' × ' + fmt(q) + ' = ' + fmt(n) + ', en ' + t + ' s. ' + (niveau < NIVEAUX.length - 1 ? 'Mais regarde : à chaque niveau, c\'est plus long.' : 'Pense à ce que ça donnerait avec 600 chiffres.');
      m.className = 'message bravo';
      $('f-verif').disabled = true;
      $('f-suivant').hidden = niveau >= NIVEAUX.length - 1;
      nv.children[niveau].classList.add('fait');
    } else if (p === 1 || q === 1 || p === n || q === n) {
      m.textContent = 'Pas 1 : il faut deux nombres plus grands que 1.'; m.className = 'message non';
    } else if (p * q === n) {
      m.textContent = 'Le produit est bon, mais un de ces nombres n\'est pas premier.'; m.className = 'message non';
    } else {
      m.textContent = fmt(p) + ' × ' + fmt(q) + ' = ' + fmt(p * q) + ', pas ' + fmt(n) + '. Essaie encore.'; m.className = 'message non';
    }
  };
  $('f-suivant').onclick = function () { if (niveau < NIVEAUX.length - 1) lancerNiveau(niveau + 1); };
  lancerNiveau(0);

  // Combien de temps pour tout essayer ?
  function duree(d) {
    var ls = d / 2 - 9; // log10 des secondes
    if (ls < 0) return 'moins d\'une seconde';
    var s = Math.pow(10, ls);
    if (s < 60) return 'environ ' + Math.round(s) + ' seconde(s)';
    if (s < 3600) return 'environ ' + Math.round(s / 60) + ' minute(s)';
    if (s < 86400) return 'environ ' + Math.round(s / 3600) + ' heure(s)';
    if (s < 86400 * 365) return 'environ ' + Math.round(s / 86400) + ' jour(s)';
    var ly = ls - Math.log10(86400 * 365.25);
    if (ly < 9) return 'environ ' + fmt(Math.round(Math.pow(10, ly))) + ' an(s)';
    return 'environ 10<sup>' + Math.round(ly) + '</sup> années' + (ly > 10.2 ? ', soit bien plus que l\'âge de l\'univers (environ 14 milliards d\'années)' : '');
  }
  function majReglette() {
    var d = parseInt($('g-reglette').value, 10);
    $('g-chiffres').textContent = d;
    $('g-res').innerHTML = duree(d);
  }
  $('g-reglette').oninput = majReglette; majReglette();

  // RSA en vrai
  var COUPLES = [[61, 53], [17, 11], [89, 97], [101, 103]];
  var sel = $('r-couple');
  COUPLES.forEach(function (c, i) {
    var o = document.createElement('option'); o.value = i; o.textContent = c[0] + ' et ' + c[1]; sel.appendChild(o);
  });
  var cle = null;
  function euclide(a, b) {
    var l = [];
    while (b) { l.push(fmt(a) + ' = ' + Math.floor(a / b) + ' × ' + fmt(b) + ' + ' + (a % b)); var t = a % b; a = b; b = t; }
    return l;
  }
  function afficherCle() {
    var c = COUPLES[parseInt(sel.value, 10)];
    cle = cleRSA(c[0], c[1]);
    var h = 'p = ' + c[0] + ' et q = ' + c[1] + ' (secrets)<br>' +
      'n = p × q = <span class="pub">' + fmt(cle.n) + '</span> (public)<br>' +
      'φ(n) = (p − 1) × (q − 1) = ' + (c[0] - 1) + ' × ' + (c[1] - 1) + ' = ' + fmt(cle.phi) + '<br>' +
      'e = <span class="pub">' + cle.e + '</span>, choisi sans diviseur commun avec ' + fmt(cle.phi) + '. Euclide le confirme :<br>' +
      euclide(cle.phi, cle.e).map(function (x) { return '&nbsp;&nbsp;' + x; }).join('<br>') + '<br>' +
      'Clé publique (le cadenas ouvert) : (e, n) = <span class="pub">(' + cle.e + ', ' + fmt(cle.n) + ')</span><br>' +
      'd = <span class="priv">' + fmt(cle.d) + '</span>, car e × d = ' + fmt(cle.e * cle.d) + ' = ' + Math.floor(cle.e * cle.d / cle.phi) + ' × ' + fmt(cle.phi) + ' + ' + (cle.e * cle.d) % cle.phi + '<br>' +
      'Clé privée : <span class="priv">d = ' + fmt(cle.d) + '</span>';
    $('r-cle').innerHTML = h;
    $('r-chiffre').innerHTML = ''; $('r-dechiffre').innerHTML = ''; $('r-dechiffrer').hidden = true;
    $('r-m').max = cle.n - 1;
    if (parseInt($('r-m').value, 10) >= cle.n) $('r-m').value = Math.min(65, cle.n - 1);
  }
  sel.onchange = afficherCle; afficherCle();
  var cCourant = null;
  $('r-chiffrer').onclick = function () {
    var v = $('r-m').value.trim(), m = /^\d+$/.test(v) ? parseInt(v, 10) : NaN;
    var z = $('r-chiffre'); $('r-dechiffre').innerHTML = '';
    if (isNaN(m) || m >= cle.n) { z.textContent = 'Choisis un entier m entre 0 et ' + fmt(cle.n - 1) + '.'; $('r-dechiffrer').hidden = true; return; }
    cCourant = chiffrer(m, cle);
    var nbc = Math.floor(cle.e * Math.log10(Math.max(m, 1))) + 1;
    z.innerHTML = 'c = m<sup>e</sup> mod n = ' + m + '<sup>' + cle.e + '</sup> mod ' + fmt(cle.n) + '<br>' +
      (m > 1 ? 'm<sup>e</sup> est un nombre de ' + nbc + ' chiffres ; on ne le garde pas en entier, on ne retient que le reste à chaque multiplication.<br>' : '') +
      'c = <span class="grand">' + fmt(cCourant) + '</span><br>Ève voit passer c, et connaît (e, n). Elle ne connaît pas d.';
    $('r-dechiffrer').hidden = false;
  };
  $('r-dechiffrer').onclick = function () {
    var r = dechiffrer(cCourant, cle);
    var nbd = Math.floor(cle.d * Math.log10(Math.max(cCourant, 1))) + 1;
    $('r-dechiffre').innerHTML = 'Bob calcule c<sup>d</sup> mod n = ' + fmt(cCourant) + '<sup>' + cle.d + '</sup> mod ' + fmt(cle.n) + '<br>' +
      (cCourant > 1 ? '(le nombre avant le « mod » aurait environ ' + fmt(nbd) + ' chiffres.)<br>' : '') +
      'Résultat : <span class="grand">' + fmt(r) + '</span> : c\'est bien le message de départ.';
  };
})();
