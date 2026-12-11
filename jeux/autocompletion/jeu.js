(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";

  /* Mots du quotidien, avec « combien de fois on les utilise ». */
  var DICO_TEXTE =
    "je:900 tu:600 il:500 elle:450 on:420 nous:400 vous:380 ils:150 " +
    "bonjour:480 bonsoir:150 bonne:260 bon:220 bonheur:40 bonbon:25 bonnet:10 bonus:8 bonjours:5 " +
    "bisous:200 bise:45 bientôt:90 bien:300 besoin:70 beaucoup:80 belle:60 beau:55 bureau:50 bus:40 " +
    "demain:250 déjà:120 dormir:40 dimanche:30 dîner:60 dis:50 depuis:40 dans:200 de:800 des:300 du:300 " +
    "devoir:35 dernier:30 derrière:15 " +
    "ce:350 cet:30 cette:150 ça:400 car:60 comment:130 content:50 courses:45 café:90 chez:110 cinéma:35 " +
    "cool:60 cuisine:20 coucou:130 combien:40 comme:140 chaud:20 " +
    "mais:340 merci:420 maman:90 midi:70 matin:100 mardi:25 mercredi:25 mon:150 ma:120 me:200 mes:60 moi:180 " +
    "même:80 manger:55 maison:80 magasin:30 marché:25 message:35 " +
    "à:700 aussi:160 avec:260 attends:30 appelle:45 arrive:110 ami:40 amis:35 allez:30 alors:90 " +
    "tout:200 tard:40 train:35 très:170 trop:90 tôt:30 toi:140 ton:70 ta:50 temps:60 téléphone:30 " +
    "soir:230 salut:260 super:90 sur:200 si:220 suis:180 sommes:20 samedi:30 semaine:70 sortir:25 " +
    "pas:500 pour:420 plus:180 peu:60 peut:90 pardon:50 parti:25 petit:50 pizza:30 pluie:15 " +
    "que:380 qui:200 quoi:100 quand:130 quel:40 question:20 " +
    "nuit:80 non:150 nouveau:40 noël:10 " +
    "oui:300 où:120 vais:150 viens:110 voir:100 veux:140 vite:35 vendredi:30 voiture:30 " +
    "est:600 et:700 en:400 un:350 une:300 le:600 la:550 les:350 au:150 " +
    "lundi:25 lui:90 leur:40 lire:15 " +
    "rendez-vous:25 rentre:60 reviens:30 retard:40 reste:50 " +
    "faim:20 faire:90 fête:25 fatigué:35 film:40 " +
    "heure:100 hier:45 hello:20 " +
    "jeudi:25 jamais:30 jour:90 joyeux:30 " +
    "sais:100 sinon:25 sympa:40 " +
    "ok:260";

  function $(id) { return document.getElementById(id); }
  function el(nom, attrs, parent) {
    var e = document.createElementNS(NS, nom);
    for (var a in attrs) e.setAttribute(a, attrs[a]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function cleDe(mot) {
    return mot.toLowerCase().replace(/œ/g, "oe").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z]/g, "");
  }
  function lis(texte) {
    var liste = [];
    texte.split(" ").forEach(function (p) {
      var i = p.lastIndexOf(":"), mot = p.slice(0, i), n = parseInt(p.slice(i + 1), 10);
      if (n > 0) liste.push({ mot: mot, cle: cleDe(mot), n: n });
    });
    return liste;
  }

  /* ====================== L'ARBRE DE PRÉFIXES ====================== */
  function noeud(l, cle) { return { l: l, cle: cle, fin: null, k: {} }; }
  function lettresTriees(n) { return Object.keys(n.k).sort(); }

  /* Ajoute un mot : une branche par lettre, on réutilise celles qui existent. */
  function insere(racine, entree, nouveaux) {
    var n = racine;
    for (var i = 0; i < entree.cle.length; i++) {
      var c = entree.cle.charAt(i);
      if (!n.k[c]) { n.k[c] = noeud(c, entree.cle.slice(0, i + 1)); if (nouveaux) nouveaux[n.k[c].cle] = true; }
      n = n.k[c];
    }
    n.fin = entree;
  }
  function construit(liste) {
    var r = noeud("", "");
    liste.forEach(function (e) { insere(r, e); });
    return r;
  }
  /* Suit la branche du préfixe aussi loin qu'elle existe. */
  function descend(racine, prefixe) {
    var n = racine, i = 0;
    while (i < prefixe.length && n.k[prefixe.charAt(i)]) { n = n.k[prefixe.charAt(i)]; i++; }
    return { n: n, prof: i };
  }
  function motsSous(n, sortie) {
    if (n.fin) sortie.push(n.fin);
    for (var c in n.k) motsSous(n.k[c], sortie);
    return sortie;
  }
  /* Les 3 mots les plus utilisés sous le préfixe. regardes = mots examinés. */
  function suggere(racine, prefixe) {
    var d = descend(racine, prefixe);
    if (d.prof < prefixe.length) return { mots: [], regardes: 0, pas: d.prof };
    var tous = motsSous(d.n, []);
    tous.sort(function (a, b) { return b.n - a.n || (a.cle < b.cle ? -1 : a.cle > b.cle ? 1 : 0); });
    return { mots: tous.slice(0, 3), regardes: tous.length, pas: d.prof };
  }

  /* ====================== L'ÉTAT ====================== */
  var dico, racine, texte, touches, mode, toutVoir, nouveaux, fini, meilleur;
  var CIBLE = "bonsoir a demain", BASE = 16;

  function remise() {
    dico = lis(DICO_TEXTE);
    racine = construit(dico);
  }
  function motCourant() { return texte.slice(texte.lastIndexOf(" ") + 1); }
  function total() { return motsSous(racine, []).length; }

  function valide(info) {
    var m = motCourant();
    if (!m) return;
    var d = descend(racine, m);
    if (d.prof === m.length && d.n.fin) {
      d.n.fin.n++;
      info.t = "« " + d.n.fin.mot + " » est utilisé " + d.n.fin.n + " fois : il monte dans les propositions.";
    } else if (m.length >= 2) {
      var e = { mot: m, cle: m, n: 1 };
      insere(racine, e, nouveaux);
      dico.push(e);
      info.t = "Mot nouveau : « " + m + " » est ajouté à l'arbre. Regarde la nouvelle branche pousser.";
    }
  }

  function touche(k) {
    if (fini) return;
    var info = { t: "" };
    if (mode === "defi") touches++;
    if (k === "<") {
      texte = texte.slice(0, -1);
    } else if (k === " ") {
      if (texte === "" || texte.slice(-1) === " ") { if (mode === "defi") touches--; return; }
      valide(info);
      texte += " ";
    } else {
      texte += k;
    }
    finTouche(info);
  }
  function choisis(i) {
    if (fini) return;
    var s = suggere(racine, motCourant()).mots[i];
    if (!s) return;
    if (mode === "defi") touches++;
    s.n++;
    texte = texte.slice(0, texte.length - motCourant().length) + s.mot + " ";
    finTouche({ t: "Tu as choisi « " + s.mot + " » : il passe à " + s.n + " utilisations." });
  }
  function envoie() {
    if (mode === "defi" || fini) return;
    var info = { t: "" };
    valide(info);
    var t = texte.replace(/ +$/, "");
    if (!t) return;
    var b = document.createElement("div");
    b.className = "bulle"; b.textContent = t;
    $("bulles").appendChild(b);
    $("bulles").scrollTop = 99999;
    texte = "";
    finTouche(info);
  }
  function finTouche(info) {
    if (mode === "defi" && cleDe(texte.replace(/ +$/, "")) === cleDe(CIBLE) && texte.replace(/ +$/, "").split(" ").length === 3) {
      fini = true;
      var eco = BASE - touches;
      var best = meilleur === null || touches < meilleur;
      if (best) meilleur = touches;
      var d = $("d-info");
      d.className = "message bravo";
      d.textContent = "Bravo ! " + touches + " touches au lieu de " + BASE + " : " + (eco > 0 ? eco + " économisées." : "aucune économisée.") +
        " Rejoue : le téléphone a appris, tu peux faire mieux.";
    }
    rend(info.t);
  }

  /* ====================== AFFICHAGE ====================== */
  function clavier() {
    var cont = $("clavier");
    var rangs = ["azertyuiop", "qsdfghjklm", "wxcvbn"];
    rangs.forEach(function (r, i) {
      var div = document.createElement("div");
      div.className = "rang";
      r.split("").forEach(function (c) { bouton(div, c, c, ""); });
      if (i === 2) bouton(div, "<", "⌫", "large");
      cont.appendChild(div);
    });
    var d = document.createElement("div");
    d.className = "rang";
    bouton(d, " ", "espace", "espace");
    cont.appendChild(d);
  }
  function bouton(parent, k, lib, classe) {
    var b = document.createElement("button");
    b.textContent = lib; b.className = classe; b.setAttribute("data-k", k);
    if (k === " ") b.setAttribute("aria-label", "espace");
    b.addEventListener("click", function () { touche(k); });
    parent.appendChild(b);
  }

  function rendSugg(s, m) {
    var cont = $("sugg");
    cont.innerHTML = "";
    for (var i = 0; i < 3; i++) {
      var b = document.createElement("button");
      b.textContent = s.mots[i] ? s.mots[i].mot : "";
      b.disabled = !s.mots[i] || m === "";
      (function (j) { b.addEventListener("click", function () { choisis(j); }); })(i);
      cont.appendChild(b);
    }
  }

  /* Construit la partie de l'arbre à dessiner. */
  function affichage(prefixe) {
    var d = descend(racine, prefixe);
    var chemin = {};
    var n = racine;
    chemin[""] = true;
    for (var i = 0; i < d.prof; i++) { n = n.k[prefixe.charAt(i)]; chemin[n.cle] = true; }
    var ici = d.n;
    function dn(nd, etat) { return { n: nd, etat: etat, kids: [], plus: false }; }

    if (toutVoir) {
      var plein = function (nd, etat) {
        var x = dn(nd, chemin[nd.cle] ? "chemin" : etat);
        var sous = nd === ici ? "sous" : etat;
        lettresTriees(nd).forEach(function (c) { x.kids.push(plein(nd.k[c], sous)); });
        return x;
      };
      var rac = plein(racine, "");
      if (d.prof < prefixe.length) ajouteFantome(rac, prefixe, d.prof);
      return rac;
    }
    var rc = dn(racine, "chemin"), cur = rc;
    for (var j = 0; j < d.prof; j++) {
      var f = dn(cur.n.k[prefixe.charAt(j)], "chemin");
      cur.kids.push(f); cur = f;
    }
    /* sous-arbre : on s'arrête quand l'écran serait trop plein */
    var inconnu = d.prof < prefixe.length;
    var file = inconnu ? [] : [cur], vus = 1, BUDGET = 38;
    while (file.length) {
      var x = file.shift();
      var cs = lettresTriees(x.n);
      for (var q = 0; q < cs.length; q++) {
        if (vus >= BUDGET) { x.plus = true; break; }
        var y = dn(x.n.k[cs[q]], "sous");
        x.kids.push(y); file.push(y); vus++;
      }
    }
    if (d.prof < prefixe.length) ajouteFantome(rc, prefixe, d.prof);
    return rc;
  }
  function ajouteFantome(rac, prefixe, prof) {
    var c = rac;
    var suite;
    while ((suite = c.kids.filter(function (k) { return k.etat === "chemin"; })[0])) c = suite;
    c.kids.push({ n: null, etat: "fantome", kids: [], plus: false, lettres: prefixe.slice(prof) });
  }

  function rendArbre(prefixe, sugg) {
    var cont = $("arbre"), SP = 48, RH = 30, R = 12, P = 22;
    cont.innerHTML = "";
    cont.className = "arbre" + (toutVoir ? " tout" : "");
    var rac = affichage(prefixe);
    var ligne = 0, maxD = 0, ici = null;
    (function place(x, p) {
      x.p = p; if (p > maxD) maxD = p;
      if (!x.kids.length) { x.y = ligne++; }
      else { x.kids.forEach(function (k) { place(k, p + 1); }); x.y = (x.kids[0].y + x.kids[x.kids.length - 1].y) / 2; }
      if (x.etat === "chemin") ici = x;
    })(rac, 0);
    ici = null;
    (function cherche(x) { if (x.etat === "chemin") ici = x; x.kids.forEach(cherche); })(rac);
    var largeur = P * 2 + maxD * SP + 110, hauteur = P * 2 + Math.max(1, ligne) * RH;
    var svg = el("svg", { width: largeur, height: hauteur, viewBox: "0 0 " + largeur + " " + hauteur, role: "img" }, cont);
    var gA = el("g", {}, svg), gN = el("g", {}, svg);
    var cible = {};
    sugg.mots.forEach(function (m) { cible[m.cle] = true; });
    function X(x) { return P + x.p * SP; }
    function Y(x) { return P + x.y * RH + RH / 2 - 6; }

    (function dessine(x, pere) {
      var cx = X(x), cy = Y(x);
      if (pere) {
        var px = X(pere), py = Y(pere), m = (px + cx) / 2;
        el("path", { d: "M" + px + " " + py + " C" + m + " " + py + "," + m + " " + cy + "," + cx + " " + cy,
          class: "arete" + (x.etat === "chemin" ? " chemin" : x.etat === "sous" ? " sous" : "") }, gA);
      }
      var g = el("g", { class: x.etat === "sous" ? "g-sous" : (x === ici ? "g-ici" : "") }, gN);
      if (x.etat === "fantome") {
        el("rect", { x: cx - R, y: cy - R, width: R * 2 + 10 * (x.lettres.length - 1), height: R * 2, rx: R, class: "fantome" }, g);
        var t = el("text", { x: cx - R + (R * 2 + 10 * (x.lettres.length - 1)) / 2, y: cy, class: "lettre" }, g);
        t.textContent = x.lettres;
        var q = el("text", { x: cx + R + 10 * (x.lettres.length - 1) + 16, y: cy, class: "plus" }, g);
        q.textContent = "?";
        return;
      }
      var nd = x.n, nouveau = nouveaux[nd.cle];
      if (nouveau) g.setAttribute("class", (g.getAttribute("class") || "") + " g-nouveau");
      el("circle", { cx: cx, cy: cy, r: R, class: "noeud" + (x.etat ? " " + x.etat : "") + (x === ici ? " ici" : "") }, g);
      if (nd.fin) el("circle", { cx: cx, cy: cy, r: R + 4, class: "anneau" + (cible[nd.cle] ? " sugg" : "") }, g);
      else if (cible[nd.cle]) el("circle", { cx: cx, cy: cy, r: R + 4, class: "anneau sugg" }, g);
      var tx = el("text", { x: cx, y: cy, class: "lettre" + (x.etat === "chemin" ? " chemin" : "") }, g);
      tx.textContent = nd.l || "•";
      if (nd.fin) {
        var s = String(nd.fin.n), w = 7 * s.length + 6;
        el("rect", { x: cx + 4, y: cy - R - 9, width: w, height: 14, rx: 7, class: "pastille" + (cible[nd.cle] ? " sugg" : "") }, g);
        var nb = el("text", { x: cx + 4 + w / 2, y: cy - R - 2, class: "nb" }, g);
        nb.textContent = s;
        if (!x.kids.length) {
          var et = el("text", { x: cx + R + 6, y: cy, class: "etiq" }, g);
          et.textContent = nd.fin.mot;
        }
      }
      if (x.plus) {
        var pl = el("text", { x: cx + R + 12, y: cy, class: "plus" }, g);
        pl.textContent = "…";
      }
      x.kids.forEach(function (k) { dessine(k, x); });
    })(rac, null);

    if (ici) {
      cont.scrollTop = Math.max(0, Y(ici) - cont.clientHeight / 2);
      cont.scrollLeft = Math.max(0, X(ici) - cont.clientWidth * 0.4);
    }
  }

  function rend(msg) {
    var m = motCourant(), s = suggere(racine, m);
    $("texte").textContent = texte;
    rendSugg(s, m);
    rendArbre(m, s);
    nouveaux = {};
    var r = $("regard");
    if (m === "") {
      r.textContent = "Tape une lettre : le téléphone suit la branche, puis regarde seulement les mots qui restent.";
    } else if (s.mots.length === 0) {
      r.textContent = "Aucun mot ne commence par « " + m + " » : la branche s'arrête " + (s.pas === 0 ? "dès la première lettre" : "après " + s.pas + " lettre" + (s.pas > 1 ? "s" : "")) + ". Tape espace pour apprendre ce mot.";
    } else {
      r.textContent = "Mots regardés : " + s.regardes + " sur " + total() + ". On a suivi " + s.pas + " lettre" + (s.pas > 1 ? "s" : "") +
        " et ignoré tout le reste du dictionnaire.";
    }
    $("info").textContent = msg || "";
    if (mode === "defi") $("d-touches").textContent = touches;
  }

  /* ====================== MODES ====================== */
  function demarre(m) {
    mode = m; texte = ""; touches = 0; fini = false; nouveaux = {};
    $("btn-libre").className = "mode" + (m === "libre" ? " actif" : "");
    $("btn-defi").className = "mode" + (m === "defi" ? " actif" : "");
    $("defi").hidden = m !== "defi";
    $("envoyer").hidden = m === "defi";
    $("bulles").innerHTML = "";
    var d = $("d-info");
    d.className = "message";
    d.textContent = meilleur !== null ? "Ton record : " + meilleur + " touches. Astuce : tape 2 ou 3 lettres, puis touche la proposition." : "Astuce : tape 2 ou 3 lettres, puis touche la proposition.";
    $("d-base").textContent = BASE;
    rend("");
  }

  function init() {
    meilleur = null; toutVoir = false;
    remise();
    clavier();
    $("btn-libre").addEventListener("click", function () { demarre("libre"); });
    $("btn-defi").addEventListener("click", function () { demarre("defi"); });
    $("envoyer").addEventListener("click", envoie);
    $("vue").addEventListener("click", function () {
      toutVoir = !toutVoir;
      $("vue").textContent = toutVoir ? "Voir seulement la partie utile" : "Voir tout l'arbre";
      rend("");
    });
    $("oublie").addEventListener("click", function () { remise(); demarre(mode); });
    var rb = document.createElement("button");
    rb.id = "d-recommence"; rb.textContent = "Recommencer le défi";
    rb.addEventListener("click", function () { demarre("defi"); });
    $("defi").appendChild(rb);
    document.addEventListener("keydown", function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var k = null;
      if (e.key === "Backspace") k = "<";
      else if (e.key === " " || e.key === "Enter") {
        if (e.target && e.target.tagName === "BUTTON") return;
        k = " ";
      } else if (e.key.length === 1) {
        var c = cleDe(e.key);
        if (c.length === 1) k = c;
      }
      if (k === null) return;
      e.preventDefault();
      touche(k);
    });
    demarre("libre");
  }

  window.AUTO = {
    dico: function () { return dico; }, suggere: function (p) { return suggere(racine, p); },
    touche: touche, choisis: choisis, envoie: envoie, etat: function () { return { texte: texte, touches: touches, fini: fini }; },
    cleDe: cleDe
  };
  init();
})();
