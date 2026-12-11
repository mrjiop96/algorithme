(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var PAL = ["#e0662f", "#3d6d94", "#2f8f5b", "#b8860b", "#8e4a9e", "#c0392b", "#17808f", "#6f7f1f", "#d1478a", "#555d66"];

  var MESSAGES = ["ABRACADABRA", "LES PETITES PIERRES", "ELLE A LU LA LETTRE", "MAMAN A RAMASSE DES RAMES"];
  var MESSAGES_DECODER = ["ABRACADABRA", "BONJOUR", "CAFE AU LAIT", "ELLE A LU"];

  /* ---------- Outils ---------- */
  function $(id) { return document.getElementById(id); }
  function el(nom, attrs, parent) {
    var e = document.createElementNS(NS, nom);
    for (var a in attrs) e.setAttribute(a, attrs[a]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function html(nom, classe, texte, parent) {
    var e = document.createElement(nom);
    if (classe) e.className = classe;
    if (texte !== undefined) e.textContent = texte;
    if (parent) parent.appendChild(e);
    return e;
  }
  function normalise(s) {
    return s.toUpperCase().replace(/Œ/g, "OE").replace(/Æ/g, "AE")
      .normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").replace(/^ | $/g, "");
  }
  function nom(sym) { return sym === " " ? "␣" : sym; }

  /* ====================== L'ALGORITHME ====================== */
  var uid = 0;

  /* Compte chaque symbole : le plus fréquent d'abord. */
  function compte(texte) {
    var ordre = [], n = {};
    for (var i = 0; i < texte.length; i++) {
      var c = texte.charAt(i);
      if (!n.hasOwnProperty(c)) { n[c] = 0; ordre.push(c); }
      n[c]++;
    }
    var liste = ordre.map(function (c) { return { sym: c, n: n[c] }; });
    liste.sort(function (a, b) { return b.n - a.n; });
    return liste;
  }
  function feuilles(comptes) {
    return comptes.map(function (c) { return { id: uid++, sym: c.sym, poids: c.n, g: null, d: null }; });
  }
  function lesDeuxPlusLegers(pool) {
    var idx = pool.map(function (_, i) { return i; });
    idx.sort(function (a, b) { return pool[a].poids - pool[b].poids || a - b; });
    return [idx[0], idx[1]];
  }
  function reunit(a, b) {
    return { id: uid++, sym: null, poids: a.poids + b.poids, g: a, d: b };
  }
  /* Une étape : réunit les deux plus légers. Renvoie le nouveau sac. */
  function etape(pool) {
    var ij = lesDeuxPlusLegers(pool), a = pool[ij[0]], b = pool[ij[1]];
    var nv = reunit(a, b);
    var reste = pool.filter(function (_, i) { return i !== ij[0] && i !== ij[1]; });
    reste.push(nv);
    return { pool: reste, a: a, b: b, nv: nv };
  }
  /* Arbre final à partir du dernier sac (cas d'une seule lettre : un sommet, un seul fils 0). */
  function racine(pool) {
    var r = pool[0];
    return r.sym === null ? r : { id: uid++, sym: null, poids: r.poids, g: r, d: null };
  }
  function construit(texte) {
    var cs = compte(texte), pool = feuilles(cs);
    while (pool.length > 1) pool = etape(pool).pool;
    return { comptes: cs, arbre: racine(pool) };
  }
  function codesDe(arbre) {
    var codes = {};
    (function marche(n, c) {
      if (n.sym !== null) { codes[n.sym] = c; return; }
      if (n.g) marche(n.g, c + "0");
      if (n.d) marche(n.d, c + "1");
    })(arbre, "");
    return codes;
  }
  function encode(texte, codes) {
    var s = "";
    for (var i = 0; i < texte.length; i++) s += codes[texte.charAt(i)];
    return s;
  }
  function decode(bits, arbre) {
    var out = "", n = arbre;
    for (var i = 0; i < bits.length; i++) {
      n = bits.charAt(i) === "0" ? n.g : n.d;
      if (n.sym !== null) { out += n.sym; n = arbre; }
    }
    return out;
  }
  function lettresDe(n) {
    return n.sym !== null ? n.sym : (n.g ? lettresDe(n.g) : "") + (n.d ? lettresDe(n.d) : "");
  }
  window.HUF = { compte: compte, construit: construit, codesDe: codesDe, encode: encode, decode: decode, normalise: normalise };

  /* ====================== AFFICHAGE ====================== */
  function couleurs(cs) {
    var m = {};
    cs.forEach(function (c, i) { m[c.sym] = PAL[i % PAL.length]; });
    return m;
  }

  /* Jetons (sacs). actif : cliquables. */
  function dessineJetons(cont, pool, o) {
    cont.innerHTML = "";
    pool.forEach(function (n, i) {
      var b = document.createElement(o.actif ? "button" : "div");
      b.className = "jeton" + (n.sym === null ? " sac" : "");
      if (o.sel === i) b.className += " choisi";
      if (o.indice && o.indice.indexOf(i) >= 0) b.className += " indice";
      if (o.nouveau === n.id) b.className += " nouveau";
      var l = lettresDe(n).split("").map(nom).join("");
      if (l.length > 7) l = l.slice(0, 6) + "…";
      html("span", "l", l, b);
      html("span", "p", n.poids, b);
      if (o.actif) {
        b.setAttribute("aria-label", "Sac " + l + ", poids " + n.poids);
        b.onclick = function () { o.clic(i); };
      }
      cont.appendChild(b);
    });
  }

  /* Arbre en SVG. o.codes : afficher les codes sous les feuilles. */
  function dessineArbre(cont, arbre, coul, o) {
    o = o || {};
    var nb = 0, prof = 0, pos = {}, SP = 40, DY = 58;
    (function place(n, d) {
      if (d > prof) prof = d;
      var xs = [];
      if (n.g) { place(n.g, d + 1); xs.push(pos[n.g.id].x); }
      if (n.d) { place(n.d, d + 1); xs.push(pos[n.d.id].x); }
      pos[n.id] = { d: d, x: xs.length ? (Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2 : nb++ };
    })(arbre, 0);
    var W = Math.max(nb * SP + 20, 120), H = 40 + prof * DY + (o.codes ? 56 : 40);
    function X(n) { return 10 + (pos[n.id].x + 0.5) * SP + (nb * SP < 100 ? (120 - nb * SP) / 2 - 10 : 0); }
    function Y(n) { return 28 + pos[n.id].d * DY; }
    cont.innerHTML = "";
    var svg = el("svg", { viewBox: "0 0 " + W + " " + H, width: W, height: H, role: "img", "aria-label": "Arbre de Huffman" }, cont);
    var formes = {};
    var aretes = el("g", {}, svg), noeuds = el("g", {}, svg);
    (function dessine(n) {
      var x = X(n), y = Y(n);
      [[n.g, "0", -1], [n.d, "1", 1]].forEach(function (e) {
        if (!e[0]) return;
        var cx = X(e[0]), cy = Y(e[0]);
        el("line", { x1: x, y1: y, x2: cx, y2: cy, "class": "arete" }, aretes);
        var t = el("text", { x: (x + cx) / 2 + e[2] * 9, y: (y + cy) / 2 - 3, "class": "bit" }, aretes);
        t.textContent = e[1];
        dessine(e[0]);
      });
      if (n.sym !== null) {
        var c = coul[n.sym];
        var r = el("rect", { x: x - 15, y: y - 15, width: 30, height: 30, rx: 7, fill: c, stroke: c, "class": "feuille" }, noeuds);
        var t2 = el("text", { x: x, y: y + 1, "class": "lettre" }, noeuds);
        t2.textContent = nom(n.sym);
        if (o.codes) {
          var tc = el("text", { x: x, y: y + 28, "class": "code", fill: c }, noeuds);
          tc.textContent = o.codes[n.sym];
        }
        formes[n.id] = { forme: r };
      } else {
        var ci = el("circle", { cx: x, cy: y, r: 15, "class": "noeud" }, noeuds);
        var tp = el("text", { x: x, y: y + 1, "class": "poids" }, noeuds);
        tp.textContent = n.poids;
        formes[n.id] = { forme: ci, texte: tp };
      }
    })(arbre);
    return {
      marque: function (id) {
        for (var k in formes) {
          var on = String(id) === k;
          formes[k].forme.classList.toggle("ici", on);
          if (formes[k].texte) formes[k].texte.classList.toggle("ici", on);
        }
      }
    };
  }

  /* Résultat complet : arbre, codes, message codé, comparaison. */
  function montreResultat(cont, texte, cs, arbre) {
    var coul = couleurs(cs), codes = codesDe(arbre);
    cont.hidden = false;
    cont.innerHTML = "";
    cont.style.animation = "none"; void cont.offsetWidth; cont.style.animation = "";

    html("p", "titre-bloc", "L'arbre : gauche = 0, droite = 1", cont);
    var za = html("div", "arbre", undefined, cont);
    dessineArbre(za, arbre, coul, { codes: codes });

    html("p", "titre-bloc", "La table des codes", cont);
    var zc = html("div", "codes", undefined, cont);
    cs.forEach(function (c) {
      var p = html("span", "puce", nom(c.sym) + " (×" + c.n + ") → " + codes[c.sym], zc);
      p.style.borderLeftColor = coul[c.sym];
    });

    html("p", "titre-bloc", "Ton message en 0 et 1", cont);
    var zb = html("div", "bits", undefined, cont);
    for (var i = 0; i < texte.length; i++) {
      var s = html("span", "b", codes[texte.charAt(i)], zb);
      s.style.color = coul[texte.charAt(i)];
      s.title = nom(texte.charAt(i));
    }

    var n = texte.length, total8 = 8 * n, H = 0;
    cs.forEach(function (c) { H += c.n * codes[c.sym].length; });
    var bitsFixes = Math.max(1, Math.ceil(Math.log(cs.length) / Math.LN2 - 1e-9));
    var fixe = bitsFixes * n;
    var gain = Math.round((1 - H / total8) * 100);
    var gainFixe = Math.round((1 - H / fixe) * 100);

    html("p", "titre-bloc", "La comparaison", cont);
    var zr = html("div", "barres", undefined, cont);
    function ligne(nomL, bits, classe) {
      var l = html("div", "barre-ligne " + (classe || ""), undefined, zr);
      html("span", "nom", nomL, l);
      var f = html("span", "fond", undefined, l);
      var p = html("span", "plein", undefined, f);
      p.style.width = "0%";
      html("span", "val", bits + " bits", l);
      setTimeout(function () { p.style.width = (100 * bits / total8) + "%"; }, 30);
    }
    ligne("Normal (8 bits par lettre)", total8);
    ligne("Fixe (" + bitsFixes + " bit" + (bitsFixes > 1 ? "s" : "") + " par lettre)", fixe);
    ligne("Huffman", H, "hf");
    html("p", "gain", "Ton message a maigri de " + gain + " % !", cont);
    if (cs.length === 1) {
      html("p", "petit", "Une seule lettre : on lui donne le code 0, et c'est tout.", cont);
    } else if (gainFixe > 0) {
      html("p", "petit", "Même face à un code de " + bitsFixes + " bits par lettre, tu gagnes " + gainFixe + " %.", cont);
    } else {
      html("p", "petit", "Ici toutes les lettres sont aussi fréquentes : Huffman fait aussi bien qu'un code fixe, sans mieux.", cont);
    }
  }

  /* ---------- Modes ---------- */
  var PANNEAUX = { toi: $("panneau-toi"), decoder: $("panneau-decoder"), texte: $("panneau-texte") };
  function montreMode(m) {
    for (var k in PANNEAUX) {
      PANNEAUX[k].hidden = k !== m;
      $("btn-mode-" + k).classList.toggle("actif", k === m);
    }
    stopAnime(); stopLecture();
  }
  $("btn-mode-toi").onclick = function () { montreMode("toi"); };
  $("btn-mode-decoder").onclick = function () { montreMode("decoder"); };
  $("btn-mode-texte").onclick = function () { montreMode("texte"); };

  /* ====================== MODE TOI ====================== */
  var tIdx = 0, tTexte, tCs, tPool, tSel, tVerrou, tErreurs;
  function tInfo(txt, classe) { var p = $("t-info"); p.textContent = txt; p.className = "message " + (classe || ""); }

  function tNouveau() {
    tTexte = MESSAGES[tIdx % MESSAGES.length];
    tCs = compte(tTexte);
    tPool = feuilles(tCs);
    tSel = null; tVerrou = false; tErreurs = 0;
    $("t-message").textContent = tTexte;
    $("t-resultat").hidden = true;
    $("t-indice").disabled = false;
    tInfo("Les nombres sont le nombre de fois où chaque lettre apparaît.");
    tRend();
  }
  function tRend(nouveau, indice) {
    dessineJetons($("t-jetons"), tPool, { actif: tPool.length > 1, sel: tSel, nouveau: nouveau, indice: indice, clic: tClic });
  }
  function tClic(i) {
    if (tVerrou || tPool.length < 2) return;
    if (tSel === null) { tSel = i; tRend(); return; }
    if (tSel === i) { tSel = null; tRend(); return; }
    var a = tPool[tSel], b = tPool[i];
    var ws = tPool.map(function (n) { return n.poids; }).sort(function (x, y) { return x - y; });
    var pa = Math.min(a.poids, b.poids), pb = Math.max(a.poids, b.poids);
    if (pa === ws[0] && pb === ws[1]) {
      tVerrou = true;
      var premier = tSel, second = i;
      var boutons = $("t-jetons").children;
      boutons[premier].classList.add("sort"); boutons[second].classList.add("sort");
      setTimeout(function () {
        var x = tPool[premier], y = tPool[second];
        if (y.poids < x.poids) { var t = x; x = y; y = t; }
        var nv = reunit(x, y);
        tPool = tPool.filter(function (_, k) { return k !== premier && k !== second; });
        tPool.push(nv);
        tSel = null; tVerrou = false;
        tRend(nv.id);
        if (tPool.length === 1) {
          tInfo("Bravo : un seul sac ! Voici ton arbre.", "bravo");
          $("t-indice").disabled = true;
          montreResultat($("t-resultat"), tTexte, tCs, racine(tPool));
        } else {
          tInfo("Bien vu : " + x.poids + " + " + y.poids + " = " + nv.poids + ". Il reste " + tPool.length + " sacs.", "bravo");
        }
      }, 300);
    } else {
      tErreurs++;
      tSel = null;
      tRend();
      tInfo(pa > ws[0]
        ? "Pas tout à fait : il y avait un sac plus léger. Regarde bien les nombres."
        : "Presque : un des deux est bon, mais l'autre est trop lourd, il y en a un plus léger.", "non");
    }
  }
  $("t-indice").onclick = function () {
    if (tPool.length < 2 || tVerrou) return;
    tSel = null;
    tRend(undefined, lesDeuxPlusLegers(tPool));
    tInfo("Les deux sacs entourés en bleu sont les plus légers.");
  };
  $("t-autre").onclick = function () { tIdx++; tNouveau(); };
  $("t-recommence").onclick = tNouveau;

  /* ====================== MODE DÉCODER ====================== */
  var dIdx = 0, dTexte, dArbre, dCodes, dBits, dPos, dNoeud, dDessin, dSortie, dAnime = null;
  function dInfo(txt, classe) { var p = $("d-info"); p.textContent = txt; p.className = "message " + (classe || ""); }
  function stopAnime() { if (dAnime) { clearInterval(dAnime); dAnime = null; $("d-anime").textContent = "Regarde faire"; } }

  function dNouveau() {
    stopAnime();
    dTexte = MESSAGES_DECODER[dIdx % MESSAGES_DECODER.length];
    var r = construit(dTexte);
    dArbre = r.arbre; dCodes = codesDe(dArbre);
    dBits = encode(dTexte, dCodes);
    dDessin = dessineArbre($("d-arbre"), dArbre, couleurs(r.comptes));
    dReinit();
  }
  function dReinit() {
    stopAnime();
    dPos = 0; dNoeud = dArbre; dSortie = "";
    $("d-sortie").textContent = "";
    $("d-fin").hidden = true;
    $("d-0").disabled = false; $("d-1").disabled = false;
    $("d-bits").innerHTML = "";
    for (var i = 0; i < dBits.length; i++) html("span", "b", dBits.charAt(i), $("d-bits"));
    dDessin.marque(dNoeud.id);
    dMajBits();
    dInfo("Tu es au sommet. Suis le bit en surbrillance.");
  }
  function dMajBits() {
    var bs = $("d-bits").children;
    for (var i = 0; i < bs.length; i++) {
      bs[i].className = "b" + (i < dPos ? " fait" : i === dPos ? " suivant" : "");
    }
  }
  function dAvance(bit) {
    if (dPos >= dBits.length) return;
    if (dBits.charAt(dPos) !== bit) {
      dInfo("Regarde le bit en surbrillance : c'est un " + dBits.charAt(dPos) + ".", "non");
      return;
    }
    dNoeud = bit === "0" ? dNoeud.g : dNoeud.d;
    dPos++;
    if (dNoeud.sym !== null) {
      dSortie += dNoeud.sym;
      $("d-sortie").textContent = dSortie;
      dDessin.marque(dNoeud.id);
      var lettre = dNoeud.sym;
      dNoeud = dArbre;
      dInfo("Une lettre : " + nom(lettre) + " ! On repart du sommet.", "bravo");
      setTimeout(function () { if (dNoeud === dArbre) dDessin.marque(dArbre.id); }, 350);
    } else {
      dDessin.marque(dNoeud.id);
      dInfo("Tu continues à descendre…");
    }
    dMajBits();
    if (dPos >= dBits.length) {
      $("d-0").disabled = true; $("d-1").disabled = true;
      stopAnime();
      dInfo("Message lu : « " + dSortie + " ». Aucune pause entre les lettres n'a été nécessaire !", "bravo");
      $("d-fin").hidden = false;
    }
  }
  $("d-0").onclick = function () { stopAnime(); dAvance("0"); };
  $("d-1").onclick = function () { stopAnime(); dAvance("1"); };
  $("d-autre").onclick = function () { dIdx++; dNouveau(); };
  $("d-recommence").onclick = dReinit;
  $("d-anime").onclick = function () {
    if (dAnime) { stopAnime(); return; }
    if (dPos >= dBits.length) dReinit();
    $("d-anime").textContent = "Pause";
    dAnime = setInterval(function () { dAvance(dBits.charAt(dPos)); }, 600);
  };

  /* ====================== MODE TON MESSAGE ====================== */
  var xTexte, xCs, xPool, xFini, xLecture = null, xNb;
  function xInfo(txt, classe) { var p = $("x-info"); p.textContent = txt; p.className = "message " + (classe || ""); }
  function stopLecture() { if (xLecture) { clearInterval(xLecture); xLecture = null; $("x-lecture").textContent = "Lecture"; } }

  function xInit() {
    stopLecture();
    xTexte = normalise($("x-entree").value);
    $("x-resultat").hidden = true;
    xFini = false; xNb = 0;
    if (!xTexte) {
      xCs = []; xPool = [];
      $("x-jetons").innerHTML = "";
      xInfo("Écris d'abord un message.", "non");
      return;
    }
    xCs = compte(xTexte);
    xPool = feuilles(xCs);
    dessineJetons($("x-jetons"), xPool, { actif: false });
    if (xPool.length === 1) { xTermine(); return; }
    xInfo(xCs.length + " lettres différentes. Clique sur « Pas à pas » ou « Lecture ».");
  }
  function xTermine() {
    xFini = true;
    stopLecture();
    xInfo(xPool.length === 1 && xNb === 0 ? "Un seul symbole : rien à réunir." : "Terminé en " + xNb + " étapes.", "bravo");
    montreResultat($("x-resultat"), xTexte, xCs, racine(xPool));
  }
  function xPas() {
    if (!xTexte) { xInfo("Écris d'abord un message.", "non"); return; }
    if (xFini) xInit();
    if (xFini || xPool.length < 2) return;
    var e = etape(xPool);
    xPool = e.pool; xNb++;
    dessineJetons($("x-jetons"), xPool, { actif: false, nouveau: e.nv.id });
    if (xPool.length === 1) { xTermine(); return; }
    xInfo("Étape " + xNb + " : on réunit " + nom(lettresDe(e.a)) + " (" + e.a.poids + ") et " + nom(lettresDe(e.b)) + " (" + e.b.poids + ") → " + e.nv.poids + ".");
  }
  $("x-pas").onclick = function () { stopLecture(); xPas(); };
  $("x-lecture").onclick = function () {
    if (xLecture) { stopLecture(); return; }
    if (!xTexte) { xInfo("Écris d'abord un message.", "non"); return; }
    if (xFini) xInit();
    $("x-lecture").textContent = "Pause";
    xLecture = setInterval(function () { xPas(); if (xFini) stopLecture(); }, 900);
  };
  $("x-tout").onclick = function () {
    stopLecture();
    if (!xTexte) { xInfo("Écris d'abord un message.", "non"); return; }
    if (xFini) xInit();
    while (!xFini) xPas();
  };
  $("x-entree").oninput = xInit;

  tNouveau();
  dNouveau();
  xInit();
})();
