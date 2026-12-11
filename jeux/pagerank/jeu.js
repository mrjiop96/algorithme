(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var W = 640, H = 350;
  var R = 36, RB = 17;           // rayon d'une page, rayon d'une page bidon
  var SAUT = 0.15;               // chance de sauter au hasard
  var NBSP = " ";
  var MAX_BIDONS = 5;
  var LEO = 3, GJ = 0;           // indices de « Le blog de Léo » et de « Grand Journal »
  var ECART_EXAEQUO = 0.005;     // 0,5 point : on les considère à égalité

  // le petit web de départ
  var PAGES = [
    { nom: ["Grand", "Journal"],   x: 320, y: 50 },
    { nom: ["Mamie", "Crêpes"],    x: 130, y: 50 },
    { nom: ["Recettes", "Express"], x: 320, y: 295 },
    { nom: ["Le blog", "de Léo"],  x: 320, y: 175 },
    { nom: ["Page", "de Zoé"],     x: 70,  y: 295 },
    { nom: ["Club des", "copains"], x: 195, y: 295 },
    { nom: ["Coin des", "lutins"], x: 445, y: 295 },
    { nom: ["Vieux", "forum"],     x: 570, y: 295 }
  ];
  // [de, vers] : « de » met un lien vers « vers ». Le blog de Léo n'a aucun lien sortant.
  var LIENS = [[0, 1], [1, 0], [4, 5], [4, 3], [5, 2], [5, 3], [2, 6], [2, 3], [6, 7], [6, 3], [7, 3], [7, 0]];

  var el = function (id) { return document.getElementById(id); };
  var svg = el("carte"), elMsg = el("message");
  var mode = "devine";
  var graphe = null;             // { pages: [...], liens: [...] } affiché
  var grapheTricher = null;      // le graphe modifié par le joueur
  var elPage = [], elLien = [], elPct = [], elBadge = [], jeton = null;

  /* ---------- le calcul du PageRank ---------- */
  function sortants(n, liens) {
    var out = [], i;
    for (i = 0; i < n; i++) out.push([]);
    liens.forEach(function (l) { out[l[0]].push(l[1]); });
    return out;
  }
  // une étape : chaque page partage son score entre ses liens ; page sans lien : partage avec tout le monde
  function etape(n, out, p) {
    var q = [], i, perdu = 0;
    for (i = 0; i < n; i++) q.push(SAUT / n);
    for (i = 0; i < n; i++) {
      if (out[i].length === 0) perdu += p[i];
      else out[i].forEach(function (j) { q[j] += (1 - SAUT) * p[i] / out[i].length; });
    }
    for (i = 0; i < n; i++) q[i] += (1 - SAUT) * perdu / n;
    return q;
  }
  function ecartMax(a, b) {
    var m = 0;
    for (var i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i]));
    return m;
  }
  function departEgal(n) { var p = []; for (var i = 0; i < n; i++) p.push(1 / n); return p; }
  function pageRank(n, liens) {
    var out = sortants(n, liens), p = departEgal(n), q, it = 0, e;
    do { q = etape(n, out, p); e = ecartMax(p, q); p = q; it++; } while (e > 1e-12 && it < 5000);
    return p;
  }

  /* ---------- utilitaires ---------- */
  function pct(x) { return (x * 100).toFixed(1).replace(".", ",") + NBSP + "%"; }
  function pts(x) { return (x >= 0 ? "+" : "−") + (Math.abs(x) * 100).toFixed(1).replace(".", ",") + NBSP + "points"; }
  function rang(i) { return i === 1 ? "1er" : i + "e"; }
  function nomPage(i) { return graphe.pages[i].nom.join(" "); }
  function ordre(p) {   // indices triés du plus au moins important
    return p.map(function (_, i) { return i; }).sort(function (a, b) { return p[b] - p[a] || a - b; });
  }
  function rangDe(p, i) { var o = ordre(p); return o.indexOf(i) + 1; }
  function clone(g) {
    return { pages: g.pages.map(function (x) { return x; }), liens: g.liens.map(function (l) { return l.slice(); }) };
  }
  function grapheBase() { return { pages: PAGES.slice(), liens: LIENS.map(function (l) { return l.slice(); }) }; }
  function ajouteBidon(g) {
    var k = g.pages.length - PAGES.length + 1;
    g.pages.push({ nom: ["B" + k], x: 410 + (k - 1) * 50, y: 45, bidon: true });
    g.liens.push([g.pages.length - 1, LEO]);
  }
  function s(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function rayon(pg) { return pg.bidon ? RB : R; }

  /* ---------- dessin ---------- */
  function trace(a, b, ra, rb, courbe) {
    var dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy);
    var cx = (a.x + b.x) / 2 - dy / L * courbe, cy = (a.y + b.y) / 2 + dx / L * courbe;
    var d1 = Math.hypot(cx - a.x, cy - a.y), d2 = Math.hypot(cx - b.x, cy - b.y);
    var sx = a.x + (cx - a.x) / d1 * (ra + 3), sy = a.y + (cy - a.y) / d1 * (ra + 3);
    var ex = b.x + (cx - b.x) / d2 * (rb + 4), ey = b.y + (cy - b.y) / d2 * (rb + 4);
    return "M" + sx.toFixed(1) + " " + sy.toFixed(1) + " Q" + cx.toFixed(1) + " " + cy.toFixed(1) + " " + ex.toFixed(1) + " " + ey.toFixed(1);
  }

  function dessine() {
    var n = graphe.pages.length, i;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("data-mode", mode);
    var defs = s("defs", {}, svg);
    var mk = s("marker", { id: "fleche", viewBox: "0 0 10 10", refX: "9", refY: "5", markerWidth: "11", markerHeight: "11", markerUnits: "userSpaceOnUse", orient: "auto-start-reverse" }, defs);
    s("path", { d: "M0 0 L10 5 L0 10 z", fill: "#8a97a3" }, mk);
    var gl = s("g", { "class": "liens" }, svg);
    elLien = graphe.liens.map(function (l) {
      var a = graphe.pages[l[0]], b = graphe.pages[l[1]];
      var p = s("path", { d: trace(a, b, rayon(a), rayon(b), 16), "marker-end": "url(#fleche)" }, gl);
      if (a.bidon) p.setAttribute("class", "bidon");
      return p;
    });
    elPage = []; elPct = []; elBadge = [];
    graphe.pages.forEach(function (pg, k) {
      var g = s("g", { "class": "page" + (pg.bidon ? " bidon" : "") + (mode === "tricher" && k === LEO ? " leo" : ""), transform: "translate(" + pg.x + " " + pg.y + ")" }, svg);
      s("circle", { "class": "rond", r: rayon(pg) }, g);
      if (pg.bidon) {
        var t = s("text", {}, g); t.textContent = pg.nom[0];
        elPct.push(null);
      } else {
        var t1 = s("text", { y: -10 }, g); t1.textContent = pg.nom[0];
        var t2 = s("text", { y: 4 }, g); t2.textContent = pg.nom[1];
        var t3 = s("text", { y: 20, "class": "pct" }, g);
        elPct.push(t3);
      }
      var bd = s("g", { "class": "badge", transform: "translate(" + (rayon(pg) * 0.75) + " " + (-rayon(pg) * 0.75) + ")", display: "none" }, g);
      s("circle", { r: 13 }, bd); s("text", {}, bd);
      elBadge.push(bd);
      g.addEventListener("click", function () { clicPage(k); });
      elPage.push(g);
    });
    jeton = null;
    if (mode === "marcheur") {
      jeton = s("g", { "class": "marcheur vite" }, svg);
      s("circle", { r: 13 }, jeton);
      var em = s("text", {}, jeton); em.textContent = "🚶";
      posJeton(marche.pos, false);
    }
    majPct();
  }

  function posJeton(i, anime) {
    if (!jeton) return;
    var pg = graphe.pages[i];
    jeton.setAttribute("class", "marcheur" + (anime ? "" : " vite"));
    jeton.style.transform = "translate(" + (pg.x + 26) + "px," + (pg.y - 28) + "px)";
  }

  /* ---------- scores affichés ---------- */
  var calc = null;      // { p, it, ecart, fini }
  var marche = null;    // { pos, visites, total }
  var exact = null;     // PageRank exact du graphe (pour le jeu Devine et Tricher)

  function scoreAffiche() {
    if (mode === "tricher") return exact;
    if (mode === "marcheur") return marche.total ? marche.visites.map(function (v) { return v / marche.total; }) : null;
    return null;
  }
  function majPct() {
    var p = scoreAffiche();
    elPct.forEach(function (t, i) { if (t) t.textContent = p ? pct(p[i]) : ""; });
    majBarres();
  }

  function construitBarres() {
    var zone = el("barres");
    zone.innerHTML = "";
    zone.setAttribute("data-mode", mode);
    graphe.pages.forEach(function (pg) {
      var l = document.createElement("div"); l.className = "ligne";
      l.innerHTML = '<span class="nomp"></span><span class="piste"><i class="b-marche"></i><i class="b-calcul"></i></span><span class="val"><span class="v-marche"></span><span class="v-calcul"></span></span>';
      l.querySelector(".nomp").textContent = pg.nom.join(" ");
      zone.appendChild(l);
    });
  }
  function majBarres() {
    var lignes = el("barres").children, i;
    if (el("barres-zone").hidden) return;
    var pm = (marche && marche.total) ? marche.visites.map(function (v) { return v / marche.total; }) : null;
    var pc = mode === "tricher" ? exact : (calc ? calc.p : null);
    for (i = 0; i < lignes.length; i++) {
      var l = lignes[i];
      l.querySelector(".b-marche").style.width = pm ? (pm[i] * 100 / 0.5) + "%" : "0";
      l.querySelector(".b-calcul").style.width = pc ? (pc[i] * 100 / 0.5) + "%" : "0";
      l.querySelector(".v-marche").textContent = pm ? "🚶 " + pct(pm[i]) : "";
      l.querySelector(".v-calcul").textContent = pc ? pct(pc[i]) : "";
    }
  }

  /* ---------- changement de mode ---------- */
  function choisirMode(m) {
    arreteTout();
    mode = m;
    ["devine", "marcheur", "tricher"].forEach(function (k) {
      el("btn-mode-" + k).classList.toggle("actif", k === m);
      el("panneau-" + k).hidden = k !== m;
    });
    el("resultat").hidden = true;
    el("bilan-tricher").hidden = true;
    el("barres-zone").hidden = m === "devine";
    el("bilan").textContent = "";
    elMsg.textContent = ""; elMsg.className = "message";
    if (m === "tricher") {
      if (!grapheTricher) grapheTricher = grapheBase();
      graphe = grapheTricher;
    } else {
      graphe = grapheBase();
    }
    exact = pageRank(graphe.pages.length, graphe.liens);
    if (m === "devine") initDevine();
    if (m === "marcheur") { initMarcheur(); initCalcul(); }
    if (m === "tricher") initTricher();
    if (m !== "devine") {
      el("titre-barres").textContent = m === "tricher" ? "Le score de chaque page (calcul)" : "Le score de chaque page";
      construitBarres();
    }
    dessine();
    if (m === "devine") majDevine();
    if (m === "marcheur") { majSauts(); majCalcul(); majBilanMarche(); }
    if (m === "tricher") majTricher();
  }
  function clicPage(k) {
    if (mode === "devine") clicDevine(k);
  }

  /* ---------- mode Devine ---------- */
  var choix = [], valide = false;
  function initDevine() { choix = []; valide = false; el("resultat").hidden = true; el("btn-effacer").disabled = false; }
  function clicDevine(k) {
    if (valide) return;
    var j = choix.indexOf(k);
    if (j >= 0) choix.splice(j, 1); else choix.push(k);
    majDevine();
  }
  function majDevine() {
    var n = graphe.pages.length;
    graphe.pages.forEach(function (_, k) {
      var j = choix.indexOf(k), bd = elBadge[k];
      elPage[k].classList.toggle("choisie", j >= 0);
      if (j >= 0) {
        bd.removeAttribute("display");
        bd.querySelector("text").textContent = j + 1;
        bd.classList.remove("ok");
      } else bd.setAttribute("display", "none");
    });
    el("btn-valider").disabled = valide || choix.length !== n;
    if (!valide) {
      elMsg.className = "message";
      elMsg.textContent = choix.length === 0 ? "Quelle page est la plus importante ? Clique-la en premier."
        : choix.length < n ? "Page suivante : " + rang(choix.length + 1) + " place. Encore " + (n - choix.length) + "."
        : "Ton classement est prêt. Valide-le !";
    }
  }
  function valider() {
    if (choix.length !== graphe.pages.length) return;
    valide = true;
    var vrai = ordre(exact), bons = 0, lignes = "";
    vrai.forEach(function (pg, slot) {
      var mien = choix.indexOf(pg);                       // sa place dans ton classement
      var okSlot = Math.abs(exact[vrai[mien]] - exact[pg]) < ECART_EXAEQUO; // la page vraiment à ta place vaut-elle autant que celle-ci ?
      if (okSlot) bons++;
      lignes += "<tr><td>" + rang(slot + 1) + "</td><td>" + nomPage(pg) + "</td><td>" + pct(exact[pg]) + "</td><td>" + rang(mien + 1) +
        (okSlot ? ' <span class="ok">✓</span>' : ' <span class="ko">✗</span>') + "</td></tr>";
    });
    graphe.pages.forEach(function (_, k) {
      var bd = elBadge[k], bon = Math.abs(exact[vrai[choix.indexOf(k)]] - exact[k]) < ECART_EXAEQUO;
      bd.classList.toggle("ok", bon);
    });
    elPct.forEach(function (t, i) { if (t) t.textContent = pct(exact[i]); });
    var n = graphe.pages.length;
    elMsg.className = "message" + (bons >= n - 1 ? " bravo" : "");
    elMsg.textContent = bons === n ? "Parfait : tout est à la bonne place !" : bons + " page" + (bons > 1 ? "s" : "") + " à la bonne place sur " + n + ".";
    var r = el("resultat");
    r.hidden = false;
    r.innerHTML = '<table><thead><tr><th>Vrai rang</th><th>Page</th><th>Score</th><th>Ton rang</th></tr></thead><tbody>' + lignes + "</tbody></table>" +
      "<p><strong>Le piège.</strong> « Le blog de Léo » reçoit 4 liens, mais de petites pages que presque personne ne visite. « Mamie Crêpes » n'en reçoit qu'un seul, mais il vient de « Grand Journal », qui est très important. Un seul bon lien vaut plus que plein de liens sans valeur.</p>" +
      "<p>Des pages à moins de 0,5" + NBSP + "point l'une de l'autre sont presque à égalité : l'ordre entre elles ne compte pas.</p>" +
      '<div class="commandes"><button id="btn-vers-marcheur" class="vert">Voir le marcheur trouver ça tout seul</button><button id="btn-rejouer">Reclasser</button></div>';
    el("btn-vers-marcheur").onclick = function () { choisirMode("marcheur"); };
    el("btn-rejouer").onclick = function () { choisirMode("devine"); };
    el("btn-valider").disabled = true;
    el("btn-effacer").disabled = true;
  }

  /* ---------- mode Marcheur ---------- */
  var minuteurMarche = null, minuteurCalcul = null, reste = 0;
  function arreteTout() {
    if (minuteurMarche) { clearInterval(minuteurMarche); minuteurMarche = null; }
    if (minuteurCalcul) { clearInterval(minuteurCalcul); minuteurCalcul = null; }
  }
  function initMarcheur() {
    var n = graphe.pages.length, v = [], i;
    for (i = 0; i < n; i++) v.push(0);
    marche = { pos: Math.floor(Math.random() * n), visites: v, total: 0, sortants: sortants(n, graphe.liens), teleport: false };
    marche.visites[marche.pos] = 1; marche.total = 1;
    reste = 0;
    el("btn-marche").textContent = "▶ Lancer le marcheur";
    el("msg-marcheur").textContent = "";
  }
  // un saut du marcheur ; retourne l'indice du lien pris (ou -1 : saut au hasard)
  function unSaut() {
    var out = marche.sortants[marche.pos], n = graphe.pages.length, suivant, teleport;
    if (out.length === 0 || Math.random() < SAUT) { suivant = Math.floor(Math.random() * n); teleport = true; }
    else { suivant = out[Math.floor(Math.random() * out.length)]; teleport = false; }
    marche.teleport = teleport;
    marche.avant = marche.pos;
    marche.pos = suivant;
    marche.visites[suivant]++; marche.total++;
  }
  function majSauts() { el("nb-sauts").textContent = marche.total.toLocaleString("fr-FR"); }
  function tictac() {
    var v = parseFloat(el("vitesse").value);
    reste += v * 0.05;
    var k = Math.floor(reste);
    reste -= k;
    for (var i = 0; i < k; i++) unSaut();
    if (k > 0) rafraichitMarche(v <= 40 && k <= 2);
  }
  function rafraichitMarche(detail) {
    majSauts();
    posJeton(marche.pos, detail);
    elPage.forEach(function (g, i) { g.classList.toggle("courante", i === marche.pos); });
    elLien.forEach(function (p) { p.classList.remove("emprunte"); });
    var msg = el("msg-marcheur");
    if (detail) {
      if (marche.teleport) msg.textContent = "Il s'ennuie (ou la page n'a aucun lien) : il saute sur une page au hasard.";
      else {
        msg.textContent = "Il clique sur un lien : " + nomPage(marche.avant) + " → " + nomPage(marche.pos) + ".";
        graphe.liens.forEach(function (l, j) { if (l[0] === marche.avant && l[1] === marche.pos) elLien[j].classList.add("emprunte"); });
      }
    } else msg.textContent = "Ça va vite : on ne regarde plus que les compteurs.";
    majPct();
    majBilanMarche();
  }
  function lanceMarche() {
    if (minuteurMarche) { clearInterval(minuteurMarche); minuteurMarche = null; el("btn-marche").textContent = "▶ Reprendre le marcheur"; return; }
    minuteurMarche = setInterval(tictac, 50);
    el("btn-marche").textContent = "⏸ Pause";
  }
  function gros() {
    for (var i = 0; i < 10000; i++) unSaut();
    rafraichitMarche(false);
  }
  function zeroMarche() {
    arreteTout(); initMarcheur(); initCalcul();
    elPage.forEach(function (g) { g.classList.remove("courante"); });
    elLien.forEach(function (p) { p.classList.remove("emprunte"); });
    posJeton(marche.pos, false);
    majSauts(); majPct(); majCalcul(); majBilanMarche();
  }

  /* ---------- la méthode « calcul » ---------- */
  function initCalcul() {
    var n = graphe.pages.length;
    calc = { p: departEgal(n), it: 0, ecart: null, fini: false, out: sortants(n, graphe.liens) };
    el("btn-calcul-auto").textContent = "Lecture auto";
  }
  function uneEtape() {
    if (calc.fini) return;
    var n = graphe.pages.length, q = etape(n, calc.out, calc.p);
    calc.ecart = ecartMax(calc.p, q);
    calc.p = q; calc.it++;
    if (calc.ecart < 1e-6) { calc.fini = true; arreteCalcul(); }
    majCalcul(); majBarres(); majBilanMarche();
  }
  function arreteCalcul() {
    if (minuteurCalcul) { clearInterval(minuteurCalcul); minuteurCalcul = null; }
    el("btn-calcul-auto").textContent = "Lecture auto";
  }
  function calculAuto() {
    if (minuteurCalcul) { arreteCalcul(); return; }
    if (calc.fini) return;
    minuteurCalcul = setInterval(uneEtape, 450);
    el("btn-calcul-auto").textContent = "⏸ Pause";
  }
  function majCalcul() {
    el("nb-etapes").textContent = calc.it;
    var somme = calc.p.reduce(function (a, b) { return a + b; }, 0);
    el("etat-calcul").textContent = calc.it === 0 ? "(tout le monde part avec le même score)"
      : "— plus grand changement : " + (calc.ecart * 100).toFixed(4).replace(".", ",") + NBSP + "point" + (calc.fini ? " — ça ne bouge plus, c'est fini" : "") + " — total des scores : " + pct(somme);
    el("btn-etape").disabled = calc.fini;
  }
  function memeClassement(a, b) {   // b = référence ; les pages à moins de 1 point d'écart comptent comme à égalité
    for (var i = 0; i < a.length; i++) for (var j = i + 1; j < a.length; j++)
      if (Math.abs(b[i] - b[j]) > 0.01 && (a[i] - a[j]) * (b[i] - b[j]) < 0) return false;
    return true;
  }
  function majBilanMarche() {
    var bilan = el("bilan"), pm = marche.visites.map(function (v) { return v / marche.total; });
    if (marche.total < 1000 || !calc.fini) {
      bilan.className = "bilan";
      bilan.textContent = marche.total < 1000 ? "Laisse le marcheur faire au moins 1" + NBSP + "000 sauts, et lance le calcul jusqu'au bout." : "Il manque la fin du calcul (« Lecture auto »).";
      return;
    }
    var ok = memeClassement(pm, calc.p);
    bilan.className = "bilan" + (ok ? " bravo" : "");
    bilan.textContent = ok ? "Les deux méthodes donnent le même classement : " + ordre(calc.p).slice(0, 3).map(nomPage).join(", ") + "… C'est le PageRank !"
      : "Pas encore le même classement : le marcheur a besoin de plus de sauts (essaie « + 10 000 sauts »).";
  }

  /* ---------- mode Tricher ---------- */
  function initTricher() {
    var d = el("sel-de"), v = el("sel-vers"), i;
    d.innerHTML = ""; v.innerHTML = "";
    graphe.pages.forEach(function (pg, k) {
      [d, v].forEach(function (sel) { var o = document.createElement("option"); o.value = k; o.textContent = pg.nom.join(" "); sel.appendChild(o); });
    });
    d.value = 4; v.value = LEO;
    el("btn-bidon").textContent = "+ Une page bidon vers Léo (" + (graphe.pages.length - PAGES.length) + "/" + MAX_BIDONS + ")";
    el("btn-bidon").disabled = graphe.pages.length - PAGES.length >= MAX_BIDONS;
    el("btn-lien-gj").disabled = aLien(GJ, LEO);
  }
  function aLien(a, b) { return graphe.liens.some(function (l) { return l[0] === a && l[1] === b; }); }
  function recalculeTricher() {
    exact = pageRank(graphe.pages.length, graphe.liens);
    initTricher(); construitBarres(); dessine(); majTricher();
  }
  function majTricher() {
    var r = rangDe(exact, LEO), n = graphe.pages.length;
    var base = pageRank(PAGES.length, LIENS);
    elMsg.className = "message" + (r === 1 ? " bravo" : "");
    elMsg.textContent = r === 1 ? "Gagné : « Le blog de Léo » est en 1re place avec " + pct(exact[LEO]) + " !"
      : "« Le blog de Léo » est " + rang(r) + " avec " + pct(exact[LEO]) + " (au départ : " + rang(rangDe(base, LEO)) + ", " + pct(base[LEO]) + ").";
    // ce que rapporte chaque astuce, seule, à partir du web de départ
    var k = n - PAGES.length, gb = null, gg, g1 = grapheBase(), i;
    gg = pageRank(PAGES.length, LIENS.concat([[GJ, LEO]]))[LEO] - base[LEO];
    var txt = "<h2>Ce que chaque astuce rapporte à Léo</h2><ul>";
    if (k > 0) {
      for (i = 0; i < k; i++) ajouteBidon(g1);
      gb = pageRank(g1.pages.length, g1.liens)[LEO] - base[LEO];
      txt += "<li>" + k + " page" + (k > 1 ? "s" : "") + " bidon" + (k > 1 ? "" : "") + " (seules) : <strong>" + pts(gb) + "</strong></li>";
    } else txt += "<li>Aucune page bidon pour l'instant.</li>";
    txt += "<li>Un seul lien de « Grand Journal » (seul) : <strong>" + pts(gg) + "</strong></li></ul>";
    if (k > 0) txt += "<p>" + (gg > gb ? "Un seul lien de Grand Journal rapporte " + (gg / gb).toFixed(1).replace(".", ",") + " fois plus que tes " + k + " pages bidon." : "Avec " + k + " pages bidon, tu as rattrapé un lien de Grand Journal.") + "</p>";
    txt += "<p><strong>Pourquoi la triche marche mal.</strong> Une page bidon n'a aucun lien qui pointe vers elle : son score est minuscule, donc le lien qu'elle donne à Léo vaut très peu. Un lien d'une page importante transmet une grosse part de son score. Avec des centaines de pages bidon, ça finirait par marcher : c'est pour ça que les moteurs de recherche traquent les faux liens.</p>";
    var b = el("bilan-tricher"); b.hidden = false; b.innerHTML = txt;
    majBarres();
  }
  function ajouterBidon() {
    if (graphe.pages.length - PAGES.length >= MAX_BIDONS) return;
    ajouteBidon(graphe); recalculeTricher();
  }
  function ajouterLien(a, b) {
    if (a === b || aLien(a, b)) { elMsg.className = "message"; elMsg.textContent = a === b ? "Une page ne peut pas se faire un lien à elle-même." : "Ce lien existe déjà."; return; }
    graphe.liens.push([a, b]); recalculeTricher();
  }

  /* ---------- branchements ---------- */
  el("btn-mode-devine").onclick = function () { choisirMode("devine"); };
  el("btn-mode-marcheur").onclick = function () { choisirMode("marcheur"); };
  el("btn-mode-tricher").onclick = function () { choisirMode("tricher"); };
  el("btn-valider").onclick = valider;
  el("btn-effacer").onclick = function () { choix = []; majDevine(); };
  el("btn-marche").onclick = lanceMarche;
  el("btn-gros").onclick = gros;
  el("btn-zero-marche").onclick = zeroMarche;
  el("btn-etape").onclick = uneEtape;
  el("btn-calcul-auto").onclick = calculAuto;
  el("btn-zero-calcul").onclick = function () { arreteCalcul(); initCalcul(); majCalcul(); majBarres(); majBilanMarche(); };
  el("btn-bidon").onclick = ajouterBidon;
  el("btn-lien-gj").onclick = function () { ajouterLien(GJ, LEO); };
  el("btn-lien").onclick = function () { ajouterLien(parseInt(el("sel-de").value, 10), parseInt(el("sel-vers").value, 10)); };
  el("btn-zero-tricher").onclick = function () { grapheTricher = null; choisirMode("tricher"); };

  // pour les tests automatiques
  window.PageRankJeu = {
    PAGES: PAGES, LIENS: LIENS, pageRank: pageRank,
    etat: function () { return { calc: calc, marche: marche, exact: exact, graphe: graphe }; },
    marcher: function (k) { for (var i = 0; i < k; i++) unSaut(); rafraichitMarche(false); }
  };

  choisirMode("devine");
})();
