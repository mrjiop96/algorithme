(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var MS = window.MS = { rng: Math.random };

  function $(id) { return document.getElementById(id); }
  function el(nom, attrs, parent) {
    var e = document.createElementNS(NS, nom);
    for (var a in attrs) e.setAttribute(a, attrs[a]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function h(nom, classe, texte, parent) {
    var e = document.createElement(nom);
    if (classe) e.className = classe;
    if (texte != null) e.textContent = texte;
    if (parent) parent.appendChild(e);
    return e;
  }
  function virgule(x) { return String(x).replace(".", ","); }
  function milliers(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " "); }

  /* ---------- Le livre découpé en mots ---------- */
  var RE = /[a-zàâäçéèêëîïôöùûüœæ]+(?:-[a-zàâäçéèêëîïôöùûüœæ]+)*’?|[.,:?!«»—]/g;
  var TOK = LIVRE.toLowerCase().match(RE);
  var NB_MOTS = TOK.filter(function (t) { return /^[a-zà-ü]/.test(t); }).length;
  var COULEURS = ["#e0662f", "#3d6d94", "#2f8f5b", "#b9822b", "#8a5fa8", "#c44f6a", "#4a9aa8", "#7d8a3a"];

  /* ---------- Les comptes : après chaque groupe de k mots, quels mots, combien de fois ---------- */
  var tables = {};
  function table(k) {
    if (tables[k]) return tables[k];
    var t = {};
    for (var i = k; i < TOK.length; i++) {
      var cle = TOK.slice(i - k, i).join("|");
      var e = t[cle] || (t[cle] = { m: {}, ordre: [], total: 0 });
      var w = TOK[i];
      if (!e.m[w]) { e.m[w] = 0; e.ordre.push(w); }
      e.m[w]++; e.total++;
    }
    tables[k] = t;
    return t;
  }
  /* Liste triée (plus fréquent d'abord) avec la chance de chaque mot selon la température T. */
  function entrees(ctx, T) {
    var e = table(ctx.length)[ctx.join("|")];
    if (!e) return null;
    if (!e.tri) {
      e.tri = e.ordre.map(function (m, i) { return { mot: m, n: e.m[m], i: i }; })
        .sort(function (a, b) { return b.n - a.n || a.i - b.i; });
    }
    var L = e.tri.map(function (x) { return { mot: x.mot, n: x.n, p: 0 }; });
    if (T < 0.15) { L[0].p = 1; return L; }
    var s = 0, j;
    for (j = 0; j < L.length; j++) { L[j].p = Math.pow(L[j].n, 1 / T); s += L[j].p; }
    for (j = 0; j < L.length; j++) L[j].p /= s;
    return L;
  }
  function tirer(L, r) {
    var c = 0;
    for (var i = 0; i < L.length; i++) { c += L[i].p; if (r < c) return L[i].mot; }
    return L[L.length - 1].mot;
  }
  function debut() {
    var L = entrees(["."], 1).filter(function (x) { return /^[a-zà-ü]/.test(x.mot); });
    var s = 0; L.forEach(function (x) { s += x.n; });
    var r = MS.rng() * s, c = 0;
    for (var i = 0; i < L.length; i++) { c += L[i].n; if (r < c) return L[i].mot; }
    return L[0].mot;
  }
  /* Mot suivant avec une mémoire de k mots. Si le groupe n'existe pas (fin du livre), on regarde moins loin. */
  function suivant(out, k, T) {
    for (var j = Math.min(k, out.length); j >= 1; j--) {
      var L = entrees(out.slice(out.length - j), T);
      if (L) return tirer(L, MS.rng());
    }
    return debut();
  }
  function estFin(t) { return t === "." || t === "?" || t === "!"; }
  function phrase(k, T, n) {
    var out = [debut()];
    while (out.length < n || (!estFin(out[out.length - 1]) && out.length < n + 30)) out.push(suivant(out, k, T));
    return out;
  }
  /* Parties recopiées : une suite de W mots identique à une suite du livre. */
  var W = 8, FENETRES = null;
  function copie(out) {
    if (!FENETRES) {
      FENETRES = {};
      for (var i = 0; i + W <= TOK.length; i++) FENETRES[TOK.slice(i, i + W).join(" ")] = 1;
    }
    var f = out.map(function () { return false; }), n = 0;
    for (var a = 0; a + W <= out.length; a++) {
      if (FENETRES[out.slice(a, a + W).join(" ")]) for (var b = a; b < a + W; b++) f[b] = true;
    }
    f.forEach(function (x) { if (x) n++; });
    return { flags: f, pct: out.length ? 100 * n / out.length : 0 };
  }
  function unique(k) {
    var t = table(k), seul = 0, tot = 0;
    for (var c in t) { tot += t[c].total; if (t[c].ordre.length === 1) seul += t[c].total; }
    return 100 * seul / tot;
  }
  MS.TOK = TOK; MS.table = table; MS.entrees = entrees; MS.tirer = tirer; MS.phrase = phrase;
  MS.suivant = suivant; MS.copie = copie; MS.unique = unique; MS.debut = debut;

  /* ---------- Affichage d'une phrase ---------- */
  function rendreTexte(boite, tokens, flags, dernier) {
    boite.textContent = "";
    var maj = true, prec = "";
    tokens.forEach(function (t, i) {
      var pre = " ";
      if (i === 0 || /^[.,]$/.test(t)) pre = "";
      else if (/^[:?!»]$/.test(t) || prec === "«") pre = " ";
      else if (/’$/.test(prec)) pre = "";
      var aff = t;
      if (maj && /^[a-zà-ü]/.test(t)) aff = t.charAt(0).toUpperCase() + t.slice(1);
      if (pre) boite.appendChild(document.createTextNode(pre));
      var s = h("span", "mt" + (flags && flags[i] ? " copie" : "") + (dernier && i === tokens.length - 1 ? " dernier" : ""), aff, boite);
      if (estFin(t)) maj = true; else if (t !== "«") maj = false;
      prec = t;
    });
  }

  /* ---------- Température (partagée) ---------- */
  var T = 1;
  function libelleT(v) {
    if (v < 0.15) return "toujours le mot le plus fréquent";
    if (v < 0.7) return "sage : il choisit presque toujours les mots les plus fréquents";
    if (v <= 1.3) return "normal : les chances suivent les comptes";
    return "fou : les mots rares ont presque autant de chances que les autres";
  }
  function setT(v) {
    T = Math.round(v * 10) / 10;
    ["temp1", "temp2", "temp3"].forEach(function (id) {
      var r = $(id); r.value = T;
      r.parentNode.parentNode.querySelector(".temp-val").textContent = "T = " + virgule(T) + " — " + libelleT(T);
    });
    rendreModeCourant();
  }
  MS.setT = setT; MS.getT = function () { return T; };

  /* ---------- Barres (tableau des comptes) ---------- */
  function rendreBarres(boite, L, choisi, obs, nbMax) {
    boite.textContent = "";
    var max = Math.max.apply(null, L.map(function (x) { return x.p; }));
    var somme = 0; L.slice(nbMax).forEach(function (x) { somme += x.p; }); max = Math.max(max, somme);
    var haut = L.slice(0, nbMax), reste = L.slice(nbMax);
    haut.forEach(function (x, i) {
      var l = h("div", "ligne" + (choisi === x.mot ? " choisi" : ""), null, boite);
      h("span", "mot", x.mot, l);
      var fond = h("div", "barre-fond", null, l);
      var b = h("div", "barre", null, fond);
      b.style.width = (x.p / max * 100) + "%"; b.style.background = COULEURS[i % COULEURS.length];
      if (obs) {
        var o = h("div", "obs", null, fond);
        o.style.width = ((obs.c[x.mot] || 0) / obs.n / max * 100) + "%";
      }
      var txt = x.n + (x.n > 1 ? " fois" : " fois") + " · " + pourcent(x.p);
      if (obs) txt += " (" + obs.n + " tirages : " + pourcent((obs.c[x.mot] || 0) / obs.n) + ")";
      h("span", "val", txt, l);
    });
    if (reste.length) {
      var ps = 0, ns = 0; reste.forEach(function (x) { ps += x.p; ns += x.n; });
      var l2 = h("div", "ligne autres", null, boite);
      h("span", "mot", "…", l2);
      var f2 = h("div", "barre-fond", null, l2);
      var b2 = h("div", "barre", null, f2); b2.style.width = (ps / max * 100) + "%"; b2.style.background = "#9d958a";
      h("span", "val", reste.length + " autres mots · " + ns + " fois · " + pourcent(ps), l2);
    }
  }
  function pourcent(p) {
    var x = p * 100;
    if (x > 0 && x < 1) return "moins de 1 %";
    return virgule(Math.round(x)) + " %";
  }

  /* ---------- Mode 1 : le dé à mots ---------- */
  var m1 = { out: [], obs: null, occupe: false };
  function nouveau1() { m1.out = [debut()]; m1.obs = null; m1.occupe = false; $("msg1").textContent = ""; rendre1(); }
  function rendre1(choisi) {
    var out = m1.out, dernier = out[out.length - 1];
    rendreTexte($("phrase1"), out, null, true);
    var pb = $("phrase1").parentNode; pb.scrollTop = pb.scrollHeight;
    $("ctx1").textContent = dernier;
    var L = entrees([dernier], T);
    if (!L) { // impasse : on repart d'un début de phrase
      out.push("."); L = entrees(["."], T); $("ctx1").textContent = ".";
    }
    rendreBarres($("barres1"), L, choisi, m1.obs, 7);
    var bande = $("bande1"); bande.textContent = "";
    var autre = 0;
    L.forEach(function (x, i) {
      if (i < 7 && x.p >= 0.02) {
        var s = h("div", "seg", x.p >= 0.09 ? x.mot : "", bande);
        s.style.width = (x.p * 100) + "%"; s.style.background = COULEURS[i % COULEURS.length]; s.title = x.mot;
      } else autre += x.p;
    });
    if (autre > 0) { var s2 = h("div", "seg", "", bande); s2.style.width = (autre * 100) + "%"; s2.style.background = "#9d958a"; s2.title = "autres mots"; }
    var m = $("marque1"); m.style.transition = "none"; m.style.left = "0%"; m.style.opacity = 0;
  }
  function lancer1() {
    if (m1.occupe) return;
    var L = entrees([m1.out[m1.out.length - 1]], T) || entrees(["."], T);
    var r = MS.rng(), mot = tirer(L, r);
    m1.occupe = true; m1.obs = null;
    var m = $("marque1"); m.style.opacity = 1; void m.offsetWidth;
    m.style.transition = "left .6s ease-out"; m.style.left = (r * 100) + "%";
    var idx = L.findIndex(function (x) { return x.mot === mot; });
    $("msg1").textContent = "Le dé est tombé sur « " + mot + " ».";
    setTimeout(function () {
      rendreBarres($("barres1"), L, idx < 7 ? mot : null, null, 7);
      setTimeout(function () { m1.out.push(mot); m1.occupe = false; rendre1(); }, 450);
    }, 650);
  }
  function dix1() {
    if (m1.occupe) return;
    for (var i = 0; i < 10; i++) m1.out.push(suivant(m1.out, 1, T));
    m1.obs = null; $("msg1").textContent = ""; rendre1();
  }
  function mille1() {
    if (m1.occupe) return;
    var L = entrees([m1.out[m1.out.length - 1]], T) || entrees(["."], T);
    var obs = { n: 1000, c: {} };
    for (var i = 0; i < 1000; i++) { var m = tirer(L, MS.rng()); obs.c[m] = (obs.c[m] || 0) + 1; }
    m1.obs = obs;
    $("msg1").textContent = "Sur 1 000 tirages, le dé suit les comptes (trait noir).";
    rendreBarres($("barres1"), L, null, obs, 7);
  }

  /* ---------- Mode 2 : regarder plus loin ---------- */
  var k2 = 2, mesures = null;
  var VERDICT2 = {
    1: "Mémoire 1 : presque rien n'est recopié, mais les phrases n'ont pas de sens.",
    2: "Mémoire 2 : des morceaux de phrases corrects… et déjà quelques passages recopiés.",
    3: "Mémoire 3 : les phrases sont correctes, parce qu'une bonne partie est du livre recopié.",
    4: "Mémoire 4 : c'est quasiment le livre, mot pour mot. Le dé n'invente plus rien."
  };
  function ecrire2() {
    var out = phrase(k2, T, 36), c = copie(out);
    rendreTexte($("phrase2"), out, c.flags, false);
    var p = Math.round(c.pct);
    $("pct2").textContent = p + " %";
    $("jauge2").style.width = p + "%";
    $("unique2").textContent = "Avec " + k2 + " mot" + (k2 > 1 ? "s" : "") + " de mémoire, dans " + Math.round(unique(k2)) + " % des situations du livre, il n'y a qu'un seul mot possible après : le dé n'a pas le choix.";
    $("verdict2").textContent = VERDICT2[k2];
    MS.dernier2 = { out: out, pct: c.pct };
  }
  function calculerMesures() {
    if (mesures) return;
    mesures = {};
    var tb = $("tab-mesure").querySelector("tbody"); tb.textContent = "";
    for (var k = 1; k <= 4; k++) {
      var s = 0;
      for (var i = 0; i < 200; i++) s += copie(phrase(k, 1, 36)).pct;
      mesures[k] = s / 200;
      var tr = h("tr", null, null, tb);
      h("td", null, k + (k > 1 ? " mots" : " mot"), tr);
      h("td", null, Math.round(mesures[k]) + " %", tr);
      h("td", null, Math.round(unique(k)) + " %", tr);
    }
  }
  function choisirMem(k) {
    k2 = k;
    Array.prototype.forEach.call(document.querySelectorAll(".mem"), function (b) {
      b.classList.toggle("actif", +b.getAttribute("data-k") === k);
    });
    ecrire2();
  }

  /* ---------- Mode 3 ---------- */
  var ATT = [
    { mots: ["Le", "chat", "que", "Léa", "a", "trouvé", "dans", "le", "jardin", "hier", "soir"],
      att: [0.04, 0.42, 0.03, 0.07, 0.03, 0.08, 0.03, 0.02, 0.12, 0.05, 0.11], bon: 1,
      cands: [["miaulait", 0.55], ["dormait", 0.33], ["mangeait", 0.09], ["aboyait", 0.03]],
      ok: "Oui : « chat » est le sujet. Un chat miaule ou dort. Un chien aboierait, et ce n'est pas du tout ce que dit la phrase.",
      non: "Pas tout à fait : le mot qui compte le plus est « chat », c'est lui qui fait l'action. « jardin » et « soir » aident un peu aussi, comme le montrent les traits." },
    { mots: ["Les", "enfants", "que", "le", "chat", "a", "vus", "dans", "le", "jardin", "hier", "soir"],
      att: [0.07, 0.40, 0.03, 0.02, 0.14, 0.03, 0.08, 0.02, 0.02, 0.08, 0.05, 0.06], bon: 1,
      cands: [["riaient", 0.46], ["jouaient", 0.37], ["dormaient", 0.14], ["miaulait", 0.03]],
      ok: "Oui : c'est « enfants » qui fait l'action, et non « chat », pourtant plus proche. Même loin, l'attention retrouve le bon mot : « riaient », pas « miaulait ».",
      non: "Piège : « chat » est le plus proche, mais c'est « enfants » qui fait l'action. L'attention n'est pas la proximité : elle retrouve le bon mot, même loin." }
  ];
  var phrA = 0, attFait = false;
  function rendreAtt() {
    var d = ATT[phrA], svg = $("att-svg"), n = d.mots.length, ligne = 27;
    svg.textContent = "";
    var H = n * ligne + 12, cy = H / 2;
    svg.setAttribute("viewBox", "0 0 380 " + H);
    var cible = el("g", {}, svg);
    el("rect", { x: 262, y: cy - 22, width: 108, height: 44, rx: 10, "class": "cible" }, cible);
    var tc = el("text", { x: 316, y: cy, "class": "cible-t" }, cible); tc.textContent = "… ?";
    d.mots.forEach(function (mot, i) {
      var y = 6 + i * ligne, w = d.att[i];
      if (attFait) {
        el("line", { x1: 150, y1: y + 12, x2: 262, y2: cy, "class": "trait" + (i === d.bon ? " bon" : ""),
          "stroke-width": (1 + w * 18).toFixed(1), "stroke-opacity": Math.min(1, 0.2 + w * 2.2).toFixed(2) }, svg);
      }
      var g = el("g", { "class": "mot-att" + (attFait && i === d.bon ? " bon" : ""), tabindex: 0, role: "button", "aria-label": "Mot " + mot }, svg);
      el("rect", { x: 20, y: y, width: 130, height: 24, rx: 8 }, g);
      var t = el("text", { x: 85, y: y + 12 }, g); t.textContent = mot;
      var clic = function () { if (attFait) return; attFait = true; rendreAtt(); repondreAtt(i); };
      g.addEventListener("click", clic);
      g.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); clic(); } });
    });
    $("att-q").textContent = "Complète : « " + d.mots.join(" ") + " … » — " + d.cands[0][0] + " ou " + d.cands[1][0] + " ? Clique le mot de la phrase qui t'aide le plus à deviner.";
    if (!attFait) $("att-msg").textContent = "";
    var ex = document.getElementById("att-cands");
    if (ex) ex.remove();
  }
  function repondreAtt(i) {
    var d = ATT[phrA];
    var m = $("att-msg"); m.textContent = i === d.bon ? d.ok : d.non; m.className = "message " + (i === d.bon ? "bravo" : "oups");
    var b = h("div", "barres", null, null); b.id = "att-cands";
    h("p", "titre-tab", "Ce que l'IA pense du mot suivant (valeurs d'illustration) :", b);
    var box = h("div", "barres", null, b);
    rendreBarres(box, d.cands.map(function (c) { return { mot: c[0], n: Math.round(c[1] * 100), p: c[1] }; }), null, null, 4);
    box.querySelectorAll(".val").forEach(function (v, j) { v.textContent = pourcent(d.cands[j][1]); });
    m.parentNode.insertBefore(b, $("att-msg").nextSibling);
  }
  function choisirPhrase(i) {
    phrA = i; attFait = false;
    Array.prototype.forEach.call(document.querySelectorAll(".phr"), function (b) { b.classList.toggle("actif", +b.getAttribute("data-i") === i); });
    $("att-msg").className = "message";
    rendreAtt();
  }
  function rendre3() {
    var L = entrees(["le"], T);
    rendreBarres($("barres3"), L, null, null, 6);
    var box = $("phrases3"); box.textContent = "";
    h("p", "titre-tab", "Trois phrases écrites par le dé à ce réglage (mémoire 1) :", box);
    for (var i = 0; i < 3; i++) { var p = h("p", "ph3", null, box); rendreTexte(p, phrase(1, T, 14), null, false); }
    h("p", "legende", "À température basse, les phrases se ressemblent et tournent en rond. À température haute, des mots rares apparaissent, et ça devient n'importe quoi.", box);
    var t = "Après « le » :";
    $("barres3").setAttribute("aria-label", t);
  }
  /* Récompense */
  var recomp = [
    { txt: "Mets les pâtes dans une grande casserole d'eau bouillante salée et compte 10 minutes environ.", b: 5 },
    { txt: "Ça dépend.", b: 5 },
    { txt: "Les pâtes sont un aliment très ancien, il y a des centaines de formes différentes…", b: 5 }
  ];
  function rendreRecomp() {
    var box = $("recomp"); box.textContent = "";
    var tot = 0; recomp.forEach(function (r) { tot += r.b; });
    recomp.forEach(function (r, i) {
      var c = h("div", "rep", null, box);
      h("p", "rep-txt", "« " + r.txt + " »", c);
      var billes = h("div", "billes", null, c);
      for (var j = 0; j < Math.min(r.b, 40); j++) { var bl = h("span", "bille", null, billes); bl.style.background = COULEURS[i]; }
      h("p", "rep-p", r.b + " billes · " + pourcent(r.b / tot) + " de chances d'être choisie", c);
      var bt = h("div", "commandes", null, c);
      var up = h("button", "vert", "👍 Utile", bt); up.addEventListener("click", function () { r.b += 3; rendreRecomp(); });
      var dn = h("button", null, "👎 Pas utile", bt); dn.addEventListener("click", function () { r.b = Math.max(1, r.b - 2); rendreRecomp(); });
    });
    var rst = h("div", "commandes", null, box);
    var re = h("button", null, "Remettre à zéro", rst);
    re.addEventListener("click", function () { recomp.forEach(function (r) { r.b = 5; }); rendreRecomp(); });
  }

  /* ---------- Navigation ---------- */
  var mode = 1;
  function rendreModeCourant() {
    if (mode === 1) rendre1();
    else if (mode === 2) ecrire2();
    else if (mode === 3) rendre3();
  }
  function montrer(n) {
    mode = n;
    for (var i = 1; i <= 4; i++) {
      $("m" + i).hidden = i !== n;
      $("btn-m" + i).classList.toggle("actif", i === n);
    }
    if (n === 2) { calculerMesures(); choisirMem(k2); }
    if (n === 3) { rendre3(); }
    window.scrollTo(0, 0);
  }

  function init() {
    $("nb-mots").textContent = milliers(Math.round(NB_MOTS / 10) * 10);
    $("nb-mots2").textContent = milliers(Math.round(NB_MOTS / 10) * 10);
    for (var i = 1; i <= 4; i++) (function (n) { $("btn-m" + n).addEventListener("click", function () { montrer(n); }); })(i);
    $("lancer").addEventListener("click", lancer1);
    $("dix").addEventListener("click", dix1);
    $("test1000").addEventListener("click", mille1);
    $("recommencer").addEventListener("click", nouveau1);
    $("ecrire").addEventListener("click", ecrire2);
    Array.prototype.forEach.call(document.querySelectorAll(".mem"), function (b) {
      b.addEventListener("click", function () { choisirMem(+b.getAttribute("data-k")); });
    });
    ["temp1", "temp2", "temp3"].forEach(function (id) { $(id).addEventListener("input", function () { setT(+this.value); }); });
    Array.prototype.forEach.call(document.querySelectorAll(".phr"), function (b) {
      b.addEventListener("click", function () { choisirPhrase(+b.getAttribute("data-i")); });
    });
    $("vers-fin").addEventListener("click", function () { montrer(4); });
    nouveau1();
    choisirPhrase(0);
    rendreRecomp();
    setT(1);
  }
  MS.nouveau1 = nouveau1;
  init();
})();
