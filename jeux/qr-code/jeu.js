(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";

  /* ====================================================================
     1. LE BIT DE PARITE  (grille 4x4 + ligne et colonne de controle)
     ==================================================================== */
  function grilleVide(n, v) {
    var g = [];
    for (var y = 0; y < n; y++) { g.push([]); for (var x = 0; x < n; x++) g[y].push(v); }
    return g;
  }
  /* 4x4 de message + controles : g[y][x] = 1 (noir) ou 0 (blanc). */
  function grilleParite(donnees) {
    var g = grilleVide(5, 0), r, c;
    for (r = 0; r < 4; r++) for (c = 0; c < 4; c++) g[r][c] = donnees[r][c];
    for (r = 0; r < 4; r++) g[r][4] = (g[r][0] + g[r][1] + g[r][2] + g[r][3]) % 2;
    for (c = 0; c < 5; c++) g[4][c] = (g[0][c] + g[1][c] + g[2][c] + g[3][c]) % 2;
    return g;
  }
  function fautesParite(g) {
    var lignes = [], colonnes = [], i, j, s;
    for (i = 0; i < 5; i++) {
      s = 0; for (j = 0; j < 5; j++) s += g[i][j];
      if (s % 2) lignes.push(i);
      s = 0; for (j = 0; j < 5; j++) s += g[j][i];
      if (s % 2) colonnes.push(i);
    }
    return { lignes: lignes, colonnes: colonnes };
  }

  /* ====================================================================
     2. LE CODE DE HAMMING (7,4)
     bits : 0..3 = M1..M4, 4..6 = controles des cercles orange, bleu, vert
     ==================================================================== */
  var CERCLES = [[0, 1, 3, 4], [0, 2, 3, 5], [1, 2, 3, 6]];
  function hammingCode(m) { // m = 4 bits -> 7 bits
    var b = [m[0], m[1], m[2], m[3], 0, 0, 0];
    for (var c = 0; c < 3; c++) {
      var s = 0, mb = CERCLES[c];
      for (var i = 0; i < mb.length; i++) s += b[mb[i]];
      b[4 + c] = s % 2;
    }
    return b;
  }
  function cerclesFautifs(b) {
    return CERCLES.map(function (mb) {
      var s = 0; for (var i = 0; i < mb.length; i++) s += b[mb[i]];
      return s % 2 === 1;
    });
  }
  var COUPABLE = { 1: 4, 2: 5, 4: 6, 3: 0, 5: 1, 6: 2, 7: 3 };
  function coupable(b) {
    var f = cerclesFautifs(b), k = (f[0] ? 1 : 0) | (f[1] ? 2 : 0) | (f[2] ? 4 : 0);
    return k === 0 ? -1 : COUPABLE[k];
  }

  /* ====================================================================
     3. LE VRAI QR CODE : version 2, niveau H (16 mots de message,
        28 mots de correction, un seul bloc), octets.
     ==================================================================== */
  var S = 25, NDATA = 16, NEC = 28, NCW = 44, NBITS = NCW * 8;
  var EXP = [], LOG = [];
  (function () {
    var x = 1, i;
    for (i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11D; }
    for (i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();
  function gmul(a, b) { return a && b ? EXP[LOG[a] + LOG[b]] : 0; }
  function gdiv(a, b) { return a ? EXP[(LOG[a] + 255 - LOG[b]) % 255] : 0; }

  function generateur(n) {
    var g = [1], i, j;
    for (i = 0; i < n; i++) {
      var h = []; for (j = 0; j <= g.length; j++) h.push(0);
      for (j = 0; j < g.length; j++) { h[j] ^= g[j]; h[j + 1] ^= gmul(g[j], EXP[i]); }
      g = h;
    }
    return g;
  }
  /* Octets de correction (reste de la division par le generateur). */
  function rsCorrection(data, n) {
    var g = generateur(n), res = [], i, j;
    for (i = 0; i < n; i++) res.push(0);
    for (i = 0; i < data.length; i++) {
      var f = data[i] ^ res.shift();
      res.push(0);
      for (j = 0; j < n; j++) res[j] ^= gmul(g[j + 1], f);
    }
    return res;
  }
  function peval(p, x) { // p en ordre croissant des puissances
    var r = 0, xp = 1;
    for (var i = 0; i < p.length; i++) { r ^= gmul(p[i], xp); xp = gmul(xp, x); }
    return r;
  }
  /* Vrai decodeur Reed-Solomon (Berlekamp-Massey, Chien, Forney). */
  function rsDecode(recu, n) {
    var cw = recu.slice(), len = cw.length, S_ = [], j, i, k, nul = true;
    for (j = 0; j < n; j++) {
      var s = 0;
      for (i = 0; i < len; i++) s = gmul(s, EXP[j]) ^ cw[i];
      S_.push(s); if (s) nul = false;
    }
    if (nul) return { ok: true, cw: cw, pos: [] };
    var C = [1], B = [1], L = 0, m = 1, b = 1;
    for (k = 0; k < n; k++) {
      var d = S_[k];
      for (i = 1; i <= L; i++) d ^= gmul(C[i] || 0, S_[k - i]);
      if (d === 0) { m++; continue; }
      var T = C.slice(), coef = gdiv(d, b);
      while (C.length < B.length + m) C.push(0);
      for (i = 0; i < B.length; i++) C[i + m] ^= gmul(coef, B[i]);
      if (2 * L <= k) { L = k + 1 - L; B = T; b = d; m = 1; } else m++;
    }
    if (2 * L > n) return { ok: false };
    var pos = [];
    for (i = 0; i < len; i++) {
      var deg = len - 1 - i;
      if (peval(C, EXP[(255 - deg) % 255]) === 0) pos.push(i);
    }
    if (pos.length !== L) return { ok: false };
    var omega = [];
    for (i = 0; i < n; i++) {
      var o = 0;
      for (j = 0; j <= i; j++) o ^= gmul(C[j] || 0, S_[i - j]);
      omega.push(o);
    }
    for (k = 0; k < pos.length; k++) {
      var dg = len - 1 - pos[k], xinv = EXP[(255 - dg) % 255], den = 0;
      for (i = 1; i < C.length; i += 2) den ^= gmul(C[i], i === 1 ? 1 : EXP[(LOG[xinv] * (i - 1)) % 255]);
      if (!den) return { ok: false };
      cw[pos[k]] ^= gmul(EXP[dg], gdiv(peval(omega, xinv), den));
    }
    for (j = 0; j < n; j++) {
      var t = 0;
      for (i = 0; i < len; i++) t = gmul(t, EXP[j]) ^ cw[i];
      if (t) return { ok: false };
    }
    return { ok: true, cw: cw, pos: pos };
  }

  /* --- Gabarit de la version 2 : zones fixes, ordre de lecture --- */
  var FN = grilleVide(S, false), BASE = grilleVide(S, false), ORDRE = [];
  var FMT1 = [], FMT2 = [];
  (function () {
    function f(x, y, noir) { FN[y][x] = true; BASE[y][x] = noir; }
    var i, x, y, dx, dy;
    [[0, 0], [S - 7, 0], [0, S - 7]].forEach(function (p) {
      for (dy = -1; dy <= 7; dy++) for (dx = -1; dx <= 7; dx++) {
        x = p[0] + dx; y = p[1] + dy;
        if (x < 0 || y < 0 || x >= S || y >= S) continue;
        var d = Math.max(Math.abs(dx - 3), Math.abs(dy - 3));
        f(x, y, d !== 2 && d !== 4);
      }
    });
    for (i = 8; i < S - 8; i++) { f(6, i, i % 2 === 0); f(i, 6, i % 2 === 0); }
    for (dy = -2; dy <= 2; dy++) for (dx = -2; dx <= 2; dx++)
      f(18 + dx, 18 + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    for (i = 0; i <= 8; i++) { FN[8][i] = true; FN[i][8] = true; }
    for (i = S - 8; i < S; i++) { FN[8][i] = true; FN[i][8] = true; }
    f(8, S - 8, true);
    for (i = 0; i < 15; i++) {
      FMT1.push(i < 6 ? [8, i] : i === 6 ? [8, 7] : i === 7 ? [8, 8] : i === 8 ? [7, 8] : [14 - i, 8]);
      FMT2.push(i < 8 ? [S - 1 - i, 8] : [8, S - 15 + i]);
    }
    /* Ordre en zigzag des modules de donnees */
    for (var droite = S - 1; droite >= 1; droite -= 2) {
      if (droite === 6) droite = 5;
      for (var v = 0; v < S; v++) for (var j = 0; j < 2; j++) {
        x = droite - j;
        y = ((droite + 1) & 2) === 0 ? S - 1 - v : v;
        if (!FN[y][x]) ORDRE.push([x, y]);
      }
    }
  })();

  function masque(m, x, y) { // vrai si on inverse le module
    switch (m) {
      case 0: return (x + y) % 2 === 0;
      case 1: return y % 2 === 0;
      case 2: return x % 3 === 0;
      case 3: return (x + y) % 3 === 0;
      case 4: return (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0;
      case 5: return (x * y) % 2 + (x * y) % 3 === 0;
      case 6: return ((x * y) % 2 + (x * y) % 3) % 2 === 0;
      default: return ((x + y) % 2 + (x * y) % 3) % 2 === 0;
    }
  }
  function bitsFormat(m) { // niveau H = 2
    var data = (2 << 3) | m, rem = data;
    for (var i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    return ((data << 10) | rem) ^ 0x5412;
  }
  function motsDonnees(octets) {
    var bits = [];
    function pousse(v, n) { for (var i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1); }
    pousse(4, 4); pousse(octets.length, 8);
    octets.forEach(function (o) { pousse(o, 8); });
    pousse(0, Math.min(4, NDATA * 8 - bits.length));
    while (bits.length % 8) bits.push(0);
    var mots = [], i;
    for (i = 0; i < bits.length; i += 8) {
      var v = 0; for (var j = 0; j < 8; j++) v = v * 2 + bits[i + j];
      mots.push(v);
    }
    for (i = 0; mots.length < NDATA; i++) mots.push(i % 2 ? 0x11 : 0xEC);
    return mots;
  }
  function penalite(g) {
    var p = 0, x, y, i, noirs = 0;
    function ligne(get) {
      var run = 1, i;
      for (i = 1; i <= S; i++) {
        if (i < S && get(i) === get(i - 1)) run++;
        else { if (run >= 5) p += run - 2; run = 1; }
      }
      var s = ""; for (i = 0; i < S; i++) s += get(i) ? "1" : "0";
      for (i = 0; i + 11 <= S; i++) {
        var w = s.substr(i, 11);
        if (w === "10111010000" || w === "00001011101") p += 40;
      }
    }
    for (y = 0; y < S; y++) (function (yy) { ligne(function (i) { return g[yy][i]; }); })(y);
    for (x = 0; x < S; x++) (function (xx) { ligne(function (i) { return g[i][xx]; }); })(x);
    for (y = 0; y < S - 1; y++) for (x = 0; x < S - 1; x++)
      if (g[y][x] === g[y][x + 1] && g[y][x] === g[y + 1][x] && g[y][x] === g[y + 1][x + 1]) p += 3;
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) if (g[y][x]) noirs++;
    var k = Math.ceil(Math.abs(noirs * 20 - S * S * 10) / (S * S)) - 1;
    return p + Math.max(0, k) * 10;
  }
  /* Fabrique un QR code : texte (14 octets au plus) -> {mod, mot, masque, cw} ou null */
  function fabrique(texte) {
    var octets = [], i;
    for (i = 0; i < texte.length; i++) {
      var c = texte.charCodeAt(i);
      if (c > 255) return null;
      octets.push(c);
    }
    if (octets.length > 14) return null;
    var data = motsDonnees(octets), cw = data.concat(rsCorrection(data, NEC));
    var brut = grilleVide(S, false), mot = grilleVide(S, -1);
    ORDRE.forEach(function (p, k) {
      brut[p[1]][p[0]] = k < NBITS ? ((cw[k >> 3] >> (7 - (k & 7))) & 1) === 1 : false;
      mot[p[1]][p[0]] = k < NBITS ? k >> 3 : -1;
    });
    var meilleur = null, mm = 0;
    for (var m = 0; m < 8; m++) {
      var g = grilleVide(S, false), x, y;
      for (y = 0; y < S; y++) for (x = 0; x < S; x++)
        g[y][x] = FN[y][x] ? BASE[y][x] : (brut[y][x] !== masque(m, x, y));
      var fb = bitsFormat(m);
      for (i = 0; i < 15; i++) {
        var bit = ((fb >> i) & 1) === 1;
        g[FMT1[i][1]][FMT1[i][0]] = bit;
        g[FMT2[i][1]][FMT2[i][0]] = bit;
      }
      var pen = penalite(g);
      if (meilleur === null || pen < meilleur.pen) { meilleur = { pen: pen, g: g }; mm = m; }
    }
    return { mod: meilleur.g, mot: mot, masque: mm, cw: cw, texte: texte };
  }
  function poids(v) { var n = 0; while (v) { n += v & 1; v >>= 1; } return n; }
  /* Decodeur : lit une grille de modules (vrai = noir) comme le ferait un telephone. */
  function lis(g) {
    var i, x, y, f, faux, carres = [true, true, true];
    [[0, 0], [S - 7, 0], [0, S - 7]].forEach(function (p, n) {
      faux = 0;
      for (y = 0; y < 7; y++) for (x = 0; x < 7; x++)
        if (g[p[1] + y][p[0] + x] !== BASE[p[1] + y][p[0] + x]) faux++;
      if (faux > 8) carres[n] = false;
    });
    if (!(carres[0] && carres[1] && carres[2])) return { ok: false, raison: "carres", carres: carres };
    var lu1 = 0, lu2 = 0;
    for (i = 0; i < 15; i++) {
      if (g[FMT1[i][1]][FMT1[i][0]]) lu1 |= 1 << i;
      if (g[FMT2[i][1]][FMT2[i][0]]) lu2 |= 1 << i;
    }
    var m, best = 99, bm = 0;
    for (m = 0; m < 8; m++) {
      var d = Math.min(poids(lu1 ^ bitsFormat(m)), poids(lu2 ^ bitsFormat(m)));
      if (d < best) { best = d; bm = m; }
    }
    if (best > 3) return { ok: false, raison: "format", carres: carres };
    var cw = [];
    for (i = 0; i < NCW; i++) cw.push(0);
    for (i = 0; i < NBITS; i++) {
      var p = ORDRE[i], bit = g[p[1]][p[0]] !== masque(bm, p[0], p[1]);
      cw[i >> 3] = (cw[i >> 3] << 1) | (bit ? 1 : 0);
    }
    var r = rsDecode(cw, NEC);
    if (!r.ok) return { ok: false, raison: "rs", carres: carres };
    var bits = [];
    for (i = 0; i < NDATA; i++) for (var j = 7; j >= 0; j--) bits.push((r.cw[i] >> j) & 1);
    function lit(deb, n) { var v = 0; for (var k = 0; k < n; k++) v = v * 2 + bits[deb + k]; return v; }
    if (lit(0, 4) !== 4) return { ok: false, raison: "mode", carres: carres };
    var n = lit(4, 8);
    if (n > 14) return { ok: false, raison: "mode", carres: carres };
    var txt = "";
    for (i = 0; i < n; i++) txt += String.fromCharCode(lit(12 + 8 * i, 8));
    return { ok: true, texte: txt, repares: r.pos.length, carres: carres };
  }

  /* ---------- Export pour les tests en ligne de commande ---------- */
  if (typeof document === "undefined") {
    if (typeof module !== "undefined") module.exports = {
      grilleParite: grilleParite, fautesParite: fautesParite, hammingCode: hammingCode, cerclesFautifs: cerclesFautifs,
      coupable: coupable, fabrique: fabrique, lis: lis, rsDecode: rsDecode, rsCorrection: rsCorrection,
      bitsFormat: bitsFormat, ORDRE: ORDRE, FN: FN, BASE: BASE, S: S
    };
    return;
  }

  /* ====================================================================
     INTERFACE
     ==================================================================== */
  function $(id) { return document.getElementById(id); }
  function el(nom, attrs, parent) {
    var e = document.createElementNS(NS, nom);
    for (var a in attrs) e.setAttribute(a, attrs[a]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function typo(s) {
    return s.replace(/ ([?!:;»])/g, " $1").replace(/« /g, "« ");
  }
  function dire(id, texte, classe) {
    var e = $(id); e.textContent = typo(texte); e.className = "message" + (classe ? " " + classe : "");
  }
  function alea(n) { return Math.floor(Math.random() * n); }

  var panneaux = { parite: $("panneau-parite"), hamming: $("panneau-hamming"), qr: $("panneau-qr") };
  function montre(nom) {
    for (var k in panneaux) {
      panneaux[k].hidden = k !== nom;
      $("btn-mode-" + k).classList.toggle("actif", k === nom);
    }
  }
  $("btn-mode-parite").onclick = function () { montre("parite"); };
  $("btn-mode-hamming").onclick = function () { montre("hamming"); };
  $("btn-mode-qr").onclick = function () { montre("qr"); rendQR(); };

  /* ---------- Mode 1 : parité ---------- */
  var pBonne, pCur, pDernier = 0;
  var PX = 22, PY = 12, PT = 56, PP = 62;
  function pNouvelle() {
    var d = [];
    for (var r = 0; r < 4; r++) { d.push([]); for (var c = 0; c < 4; c++) d[r].push(Math.random() < .5 ? 1 : 0); }
    pBonne = grilleParite(d);
    pCur = pBonne.map(function (l) { return l.slice(); });
    pDernier = 0;
    rendP();
  }
  function pDiff() {
    var n = 0;
    for (var r = 0; r < 5; r++) for (var c = 0; c < 5; c++) if (pCur[r][c] !== pBonne[r][c]) n++;
    return n;
  }
  function pBascule(r, c) { pCur[r][c] = 1 - pCur[r][c]; }
  function rendP() {
    var svg = $("p-svg"), r, c;
    svg.textContent = "";
    var f = fautesParite(pCur), diff = pDiff();
    f.lignes.forEach(function (r) { el("rect", { "class": "bandeau", x: PX - 6, y: PY + r * PP - 4, width: 5 * PP + 66, height: PT + 8, rx: 8 }, svg); });
    f.colonnes.forEach(function (c) { el("rect", { "class": "bandeau", x: PX + c * PP - 4, y: PY - 6, width: PT + 8, height: 5 * PP + 40, rx: 8 }, svg); });
    for (r = 0; r < 5; r++) for (c = 0; c < 5; c++) {
      var cl = "case " + (pCur[r][c] ? "noire" : "blanche") + (r === 4 || c === 4 ? " ctrl" : "");
      var rect = el("rect", { "class": cl, x: PX + c * PP, y: PY + r * PP, width: PT, height: PT, rx: 6 }, svg);
      (function (rr, cc) { rect.addEventListener("click", function () { cliqueP(rr, cc); }); })(r, c);
    }
    for (r = 0; r < 5; r++) {
      var nr = 0; for (c = 0; c < 5; c++) nr += pCur[r][c];
      var bad = f.lignes.indexOf(r) >= 0;
      var t = el("text", { "class": "etat " + (bad ? "mal" : "ok"), x: PX + 5 * PP + 4, y: PY + r * PP + PT / 2, "dominant-baseline": "central" }, svg);
      t.textContent = (bad ? "✗ " : "✓ ") + nr;
    }
    for (c = 0; c < 5; c++) {
      var nc = 0; for (r = 0; r < 5; r++) nc += pCur[r][c];
      var badc = f.colonnes.indexOf(c) >= 0;
      var tc = el("text", { "class": "etat " + (badc ? "mal" : "ok"), x: PX + c * PP + PT / 2, y: PY + 5 * PP + 14, "text-anchor": "middle" }, svg);
      tc.textContent = (badc ? "✗ " : "✓ ") + nc;
    }
    var info;
    if (diff >= 2 && f.lignes.length && f.colonnes.length) {
      f.lignes.forEach(function (r) { f.colonnes.forEach(function (c) {
        var q = el("text", { "class": "interro", x: PX + c * PP + PT / 2, y: PY + r * PP + PT / 2 }, svg);
        q.textContent = "?";
      }); });
    }
    var cible = null;
    if (diff === 0) {
      info = pDernier === 1 ? ["Bravo : tu as réparé la bonne case ! Toutes les lignes et colonnes sont de nouveau paires.", "bravo"]
        : ["Tout est ✓ : chaque ligne et chaque colonne a un nombre pair de noirs (le petit nombre à côté du ✓). Retourne une case en secret : clique dessus, ou laisse l'ordi le faire.", ""];
    } else if (diff === 1) {
      info = ["Il y a un problème ! La ligne rouge et la colonne rouge sont fautives (nombre impair de noirs). Le coupable est à leur croisement : clique dessus pour le réparer.", ""];
    } else if (!f.lignes.length && !f.colonnes.length) {
      info = ["Tout est ✓… et pourtant la grille est fausse ! Quatre erreurs bien placées se cachent mutuellement : la parité ne les voit pas.", "non"];
    } else if (f.lignes.length && f.colonnes.length) {
      info = ["Il y a un problème, mais où ? Avec plusieurs erreurs, les lignes et colonnes rouges se croisent à plusieurs endroits (les « ? »). La parité voit le problème, mais ne sait plus où il est.", "non"];
    } else {
      info = ["Il y a un problème (" + (f.colonnes.length ? "colonnes" : "lignes") + " rouges), mais aucune " + (f.colonnes.length ? "ligne" : "colonne") + " ne proteste. Impossible de dire où il se trouve : la parité est dépassée.", "non"];
    }
    dire("p-info", info[0], info[1]);
    $("p-fin").hidden = diff < 2;
  }
  function cliqueP(r, c) {
    var avant = pDiff();
    pBascule(r, c);
    var apres = pDiff();
    pDernier = (avant === 1 && apres === 0) ? 1 : 0;
    rendP();
    if (avant === 1 && apres === 2) dire("p-info", "Non : ce n'est pas le croisement de la ligne et de la colonne rouges. Tu viens d'ajouter une erreur. Reclique sur cette case pour l'annuler.", "non");
  }
  function pOrdi(n) {
    pCur = pBonne.map(function (l) { return l.slice(); });
    var a = [alea(5), alea(5)];
    pBascule(a[0], a[1]);
    if (n === 2) {
      var b;
      do { b = [alea(5), alea(5)]; } while (b[0] === a[0] || b[1] === a[1]);
      pBascule(b[0], b[1]);
    }
    pDernier = 0;
    rendP();
  }
  $("p-un").onclick = function () { pOrdi(1); };
  $("p-deux").onclick = function () { pOrdi(2); };
  $("p-remet").onclick = function () { pCur = pBonne.map(function (l) { return l.slice(); }); pDernier = 0; rendP(); };
  $("p-nouvelle").onclick = pNouvelle;

  /* ---------- Mode 2 : Hamming ---------- */
  var hBon, hCur, hArme = false, hDernier = 0;
  var HPOS = [[200, 92], [152, 208], [248, 208], [200, 162], [92, 112], [308, 112], [200, 302]];
  var HNOM = ["M1", "M2", "M3", "M4", "contrôle", "contrôle", "contrôle"];
  var HCERCLE = [{ x: 150, y: 140, c: "#e0662f", n: "orange" }, { x: 250, y: 140, c: "#3d6d94", n: "bleu" }, { x: 200, y: 225, c: "#2f8f5b", n: "vert" }];
  var HLEG = [[8, 24, "start"], [392, 24, "end"], [200, 362, "middle"]];
  function hNouveau(m) {
    hBon = hammingCode(m);
    hCur = hBon.slice(); hArme = false; hDernier = 0;
    rendH();
  }
  function hDiff() {
    var n = 0; for (var i = 0; i < 7; i++) if (hCur[i] !== hBon[i]) n++;
    return n;
  }
  function rendH() {
    var svg = $("h-svg"), i;
    svg.textContent = "";
    var f = cerclesFautifs(hCur), cp = coupable(hCur), diff = hDiff();
    HCERCLE.forEach(function (c, k) {
      el("circle", { "class": "cercle" + (f[k] ? " faux" : ""), cx: c.x, cy: c.y, r: 100, fill: c.c, stroke: c.c }, svg);
    });
    HCERCLE.forEach(function (c, k) {
      var s = 0; CERCLES[k].forEach(function (b) { s += hCur[b]; });
      var t = el("text", { "class": "cercle-nom", x: HLEG[k][0], y: HLEG[k][1], "text-anchor": HLEG[k][2], fill: f[k] ? "#c0392b" : c.c }, svg);
      t.textContent = typo(c.n + " : " + s + (s > 1 ? " uns" : " un") + (f[k] ? " ✗ impair" : " ✓ pair"));
    });
    for (i = 0; i < 7; i++) {
      var g = el("g", { "class": "bit" + (i > 3 ? " ctrl" : "") + (diff > 0 && i === cp && hArme === "montre" ? " coupable" : "") }, svg);
      el("circle", { cx: HPOS[i][0], cy: HPOS[i][1], r: 22 }, g);
      el("text", { "class": "v", x: HPOS[i][0], y: HPOS[i][1] + 1 }, g).textContent = hCur[i];
      el("text", { "class": "n", x: HPOS[i][0], y: HPOS[i][1] + 36 }, g).textContent = HNOM[i];
      if (i === 3) g.querySelector(".n").setAttribute("y", HPOS[i][1] + 38);
      (function (k) { g.addEventListener("click", function () { cliqueH(k); }); })(i);
    }
    var nom = function (k) { return k < 4 ? "M" + (k + 1) : "le bit de contrôle " + HCERCLE[k - 4].n; };
    var info;
    if (diff === 0) {
      if (hDernier === 1) info = ["Réparé ! Les trois cercles sont de nouveau pairs.", "bravo"];
      else if (hArme === true) info = ["Clique sur le bit que tu veux abîmer.", ""];
      else info = ["Les trois cercles sont pairs ✓ : tout va bien. Abîme un bit (avec l'ordi, ou toi-même), ou change le message en cliquant sur M1 à M4.", ""];
    } else if (diff === 1) {
      var fa = HCERCLE.filter(function (c, k) { return f[k]; }).map(function (c) { return c.n; });
      var tout = fa.length === 3 ? "les trois cercles sont fautifs : le coupable est au centre, dans les trois à la fois" :
        fa.length === 2 ? "les cercles " + fa.join(" et ") + " sont fautifs, mais pas le troisième : le coupable est dans leur recouvrement, hors du troisième cercle" :
        "seul le cercle " + fa[0] + " est fautif : le coupable est dans ce cercle seulement, hors des deux autres";
      info = ["Un bit a changé ! Ici, " + tout + ". Clique sur le coupable, ou demande-moi de réparer.", ""];
    } else {
      info = ["Plusieurs bits sont abîmés : Hamming ne sait en réparer qu'un seul à la fois. Remets le message juste pour recommencer.", "non"];
    }
    dire("h-info", info[0], info[1]);
    $("h-fin").hidden = diff === 0 && hDernier !== 1;
  }
  function cliqueH(k) {
    var diff = hDiff();
    if (diff === 0) {
      if (hArme === true) { hCur[k] = 1 - hCur[k]; hArme = false; hDernier = 0; rendH(); return; }
      if (k < 4) {
        var m = hBon.slice(0, 4); m[k] = 1 - m[k];
        hNouveau(m);
      }
      return;
    }
    if (diff === 1) {
      if (k === coupable(hCur)) { hCur[k] = 1 - hCur[k]; hDernier = 1; hArme = false; rendH(); }
      else dire("h-info", "Non : ce bit n'est pas dans les bons cercles. Regarde quels cercles sont fautifs, et cherche le bit qui est dans eux, et dans eux seuls.", "non");
    }
  }
  $("h-ordi").onclick = function () {
    hCur = hBon.slice(); var k = alea(7); hCur[k] = 1 - hCur[k]; hArme = false; hDernier = 0; rendH();
  };
  $("h-moi").onclick = function () { hCur = hBon.slice(); hArme = true; hDernier = 0; rendH(); };
  $("h-repare").onclick = function () {
    var cp = coupable(hCur);
    if (cp < 0 || hDiff() !== 1) { dire("h-info", "Il n'y a rien à réparer, ou trop d'erreurs pour moi. Abîme un seul bit !", "non"); return; }
    hArme = "montre"; rendH();
    dire("h-info", "Le coupable clignote : c'est " + (cp < 4 ? "M" + (cp + 1) : "le bit de contrôle " + HCERCLE[cp - 4].n) + ". Je le retourne…", "");
    setTimeout(function () { hCur[cp] = 1 - hCur[cp]; hArme = false; hDernier = 1; rendH(); }, 1500);
  };
  $("h-remet").onclick = function () { hCur = hBon.slice(); hArme = false; hDernier = 0; rendH(); };

  /* ---------- Mode 3 : le vrai QR code ---------- */
  var qr = null, tache = grilleVide(S, false), rayon = 0.7, gomme = false, peint = false;
  var svgQ = $("q-svg"), rects = [], voiles = [], carresG = null;
  var QU = 2;
  function construitQR(texte) {
    var q = fabrique(texte);
    if (!q) return false;
    qr = q; tache = grilleVide(S, false);
    svgQ.textContent = "";
    el("rect", { x: 0, y: 0, width: S + 2 * QU, height: S + 2 * QU, fill: "#fff" }, svgQ);
    rects = []; voiles = [];
    for (var y = 0; y < S; y++) { rects.push([]); voiles.push([]); for (var x = 0; x < S; x++) {
      rects[y].push(el("rect", { x: x + QU, y: y + QU, width: 1.02, height: 1.02, "shape-rendering": "crispEdges" }, svgQ));
      voiles[y].push(el("rect", { x: x + QU, y: y + QU, width: 1.02, height: 1.02, fill: "#e0662f", "fill-opacity": ".55", visibility: "hidden", "pointer-events": "none" }, svgQ));
    } }
    carresG = el("g", { "pointer-events": "none", visibility: "hidden" }, svgQ);
    [[0, 0], [S - 7, 0], [0, S - 7]].forEach(function (p) {
      el("rect", { x: p[0] + QU - .5, y: p[1] + QU - .5, width: 8, height: 8, fill: "none", stroke: "#3d6d94", "stroke-width": .35, "stroke-dasharray": ".9 .5" }, carresG);
    });
    var t = el("text", { x: QU + 3.5, y: QU - 0.5, "text-anchor": "middle", "font-size": 1.1, fill: "#3d6d94", "font-weight": 700 }, carresG);
    t.textContent = "repère";
    var t2 = el("text", { x: QU + S - 3.5, y: QU - 0.5, "text-anchor": "middle", "font-size": 1.1, fill: "#3d6d94", "font-weight": 700 }, carresG);
    t2.textContent = "repère";
    var t3 = el("text", { x: QU + 3.5, y: QU + S + 1.5, "text-anchor": "middle", "font-size": 1.1, fill: "#3d6d94", "font-weight": 700 }, carresG);
    t3.textContent = "repère";
    carresG.setAttribute("visibility", $("q-carres").getAttribute("aria-pressed") === "true" ? "visible" : "hidden");
    // mots de code
    var mots = $("q-mots"); mots.textContent = "";
    for (var i = 0; i < NCW; i++) {
      var d = document.createElement("span");
      d.className = "mot" + (i >= NDATA ? " ec" : "");
      d.title = (i < NDATA ? "Mot de message n°" + (i + 1) : "Mot de correction n°" + (i - NDATA + 1));
      mots.appendChild(d);
    }
    return true;
  }
  function lue() { // grille lue par le "telephone"
    var g = grilleVide(S, false);
    for (var y = 0; y < S; y++) for (var x = 0; x < S; x++) g[y][x] = qr.mod[y][x] !== tache[y][x];
    return g;
  }
  function rendQR() {
    if (!qr) return;
    var y, x, n = 0, touches = {}, nt = 0;
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      var noir = qr.mod[y][x] !== tache[y][x];
      rects[y][x].setAttribute("fill", noir ? "#111" : "#fff");
      voiles[y][x].setAttribute("visibility", tache[y][x] ? "visible" : "hidden");
      if (tache[y][x]) {
        n++;
        var w = qr.mot[y][x];
        if (w >= 0 && !touches[w]) { touches[w] = true; nt++; }
      }
    }
    var res = lis(lue()), v = $("q-verdict"), tx = $("q-texte-lu");
    if (res.ok) {
      v.className = "verdict oui";
      v.textContent = typo(res.repares ? "Lisible ✓ — " + res.repares + (res.repares > 1 ? " mots réparés" : " mot réparé") + " !" : "Lisible ✓ — aucune réparation nécessaire.");
      tx.textContent = res.texte === qr.texte ? "« " + res.texte + " »" : "« " + res.texte + " » (≠ de l'original !)";
      tx.textContent = tx.textContent.replace(/« /, "« ").replace(/ »/, " »");
    } else {
      v.className = "verdict non";
      v.textContent = typo({
        carres: "Illisible ✗ — un grand carré de repérage est trop abîmé : le téléphone ne trouve plus le code.",
        format: "Illisible ✗ — la zone qui dit comment lire le code est détruite.",
        rs: "Illisible ✗ — trop de mots abîmés : le message est perdu.",
        mode: "Illisible ✗ — le contenu est incohérent."
      }[res.raison]);
      tx.textContent = "???";
    }
    $("q-stats").textContent = typo("Cases tachées : " + n + " sur " + (S * S) + " (" + (n * 100 / (S * S)).toFixed(1).replace(".", ",") + " %)\nMots de code touchés : " + nt + " sur " + NCW);
    $("q-stats").style.whiteSpace = "pre-line";
    var pl = $("q-jauge-plein");
    pl.style.width = Math.min(100, nt / NCW * 100) + "%";
    pl.className = nt > 14 ? "trop" : "";
    $("q-jauge-limite").style.left = (14 / NCW * 100) + "%";
    $("q-jauge-txt").textContent = typo("Le trait noir : 14 mots, la limite que sait réparer le niveau H (14 sur 44, environ 32 %).");
    var mw = $("q-mots").children;
    for (var i = 0; i < NCW; i++) mw[i].classList.toggle("touche", !!touches[i]);
  }
  function peins(cx, cy) { // cx, cy en modules (flottants)
    var r = rayon, x, y;
    for (y = Math.max(0, Math.floor(cy - r - 1)); y <= Math.min(S - 1, Math.ceil(cy + r + 1)); y++)
      for (x = Math.max(0, Math.floor(cx - r - 1)); x <= Math.min(S - 1, Math.ceil(cx + r + 1)); x++) {
        var dx = x + .5 - cx, dy = y + .5 - cy;
        if (dx * dx + dy * dy <= r * r + .01) tache[y][x] = !gomme;
      }
    rendQR();
  }
  function pos(e) {
    var b = svgQ.getBoundingClientRect(), k = (S + 2 * QU) / b.width;
    return [(e.clientX - b.left) * k - QU, (e.clientY - b.top) * k - QU];
  }
  svgQ.addEventListener("pointerdown", function (e) {
    peint = true; svgQ.setPointerCapture(e.pointerId);
    var p = pos(e); peins(p[0], p[1]); e.preventDefault();
  });
  svgQ.addEventListener("pointermove", function (e) { if (peint) { var p = pos(e); peins(p[0], p[1]); } });
  svgQ.addEventListener("pointerup", function () { peint = false; });
  svgQ.addEventListener("pointercancel", function () { peint = false; });

  Array.prototype.forEach.call(document.querySelectorAll(".pinceau"), function (b) {
    b.onclick = function () {
      Array.prototype.forEach.call(document.querySelectorAll(".pinceau"), function (o) { o.classList.remove("actif"); });
      b.classList.add("actif"); rayon = parseFloat(b.getAttribute("data-r"));
      gomme = false; $("q-gomme").setAttribute("aria-pressed", "false");
    };
  });
  $("q-gomme").onclick = function () {
    gomme = !gomme; this.setAttribute("aria-pressed", gomme ? "true" : "false");
  };
  $("q-grosse").onclick = function () {
    var sv = rayon, sg = gomme; rayon = 2.8 + Math.random() * .8; gomme = false;
    peins(Math.random() * S, Math.random() * S); rayon = sv; gomme = sg;
  };
  $("q-poivre").onclick = function () {
    var sv = rayon, sg = gomme; rayon = 0.7; gomme = false;
    for (var i = 0; i < 12; i++) peins(Math.random() * S, Math.random() * S);
    rayon = sv; gomme = sg;
  };
  $("q-nettoie").onclick = function () { tache = grilleVide(S, false); rendQR(); };
  $("q-carres").onclick = function () {
    var on = this.getAttribute("aria-pressed") !== "true";
    this.setAttribute("aria-pressed", on ? "true" : "false");
    carresG.setAttribute("visibility", on ? "visible" : "hidden");
  };
  function fabriqueDepuisChamp() {
    var t = $("q-texte").value.toUpperCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    if (!t.length) t = "MENU DU JOUR";
    $("q-texte").value = t;
    if (construitQR(t)) rendQR();
  }
  $("q-fabrique").onclick = fabriqueDepuisChamp;
  $("q-texte").addEventListener("keydown", function (e) { if (e.key === "Enter") fabriqueDepuisChamp(); });

  /* ---------- Démarrage ---------- */
  pNouvelle();
  hNouveau([1, 0, 1, 1]);
  construitQR("MENU DU JOUR");
  rendQR();
})();
