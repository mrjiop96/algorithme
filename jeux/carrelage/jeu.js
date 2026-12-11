(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var NB = " "; // espace insécable
  var COULEURS = ["#e0662f", "#3d6d94", "#2f8f5b", "#c9a227", "#8e5ea2", "#d0507a", "#4aa3a2", "#7a8b3a"];

  var svg = document.getElementById("piece");
  var elMessage = document.getElementById("message");
  var elBilan = document.getElementById("bilan");
  var elJournal = document.getElementById("journal");
  var elChoix = document.getElementById("choix-taille");
  var elConsigne = document.getElementById("consigne-toi");
  var elTitre = document.getElementById("titre-piece");
  var btnPas = document.getElementById("btn-pas");
  var btnLecture = document.getElementById("btn-lecture");

  var mode = "toi", niveau = "facile";
  var A = 21, B = 15;            // la pièce : A (long) x B (court)
  var etapes_ = [], idx = 0, fini = false, erreurs = 0;
  var echelle = 1, OX = 20, OY = 20;
  var timerLecture = null, timerPave = null;

  /* ---------- Le calcul (pur, testable) ---------- */
  // Rectangle (x, y, w, h) en unités. À chaque étape : le plus grand carré
  // a pour côté le petit côté ; il en rentre k d'un coup ; il reste "rest".
  function etapes(a, b) {
    var r = { x: 0, y: 0, w: a, h: b }, out = [];
    for (;;) {
      var horiz = r.w >= r.h;
      var s = horiz ? r.h : r.w, grand = horiz ? r.w : r.h;
      var k = Math.floor(grand / s), rest = grand - k * s;
      out.push({ x: r.x, y: r.y, w: r.w, h: r.h, s: s, k: k, grand: grand, rest: rest, horiz: horiz });
      if (rest === 0) break;
      r = horiz ? { x: r.x + k * s, y: r.y, w: rest, h: r.h } : { x: r.x, y: r.y + k * s, w: r.w, h: rest };
    }
    return out;
  }
  function pgcdDe(liste) { return liste[liste.length - 1].s; }

  /* ---------- Tirage des pièces ---------- */
  function alea(min, max) { return min + Math.floor(Math.random() * (max - min + 1)); }
  function pgcdSimple(a, b) { while (b) { var t = a % b; a = b; b = t; } return a; }
  function tirer(niv) {
    var a, b, essais = 0;
    do {
      essais++;
      if (niv === "facile") { a = alea(6, 30); b = alea(4, 30); }
      else if (niv === "moyen") { a = alea(31, 100); b = alea(20, 100); }
      else if (niv === "difficile") { a = alea(300, 2000); b = alea(200, 1500); }
      else { a = alea(8, 30); b = alea(5, 30); }
      var g = pgcdSimple(a, b);
      var bon = (niv === "piege") ? g === 1 : g >= 2;
      if (a < b) { var t = a; a = b; b = t; }
    } while ((a === b || !bon || (niv === "piege" && b < 4)) && essais < 500);
    return [a, b];
  }

  /* ---------- Dessin ---------- */
  function el(nom, attrs, parent) {
    var e = document.createElementNS(NS, nom);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function px(v) { return Math.round(v * 100) / 100; }

  function preparerSvg() {
    echelle = Math.min(580 / A, 340 / B);
    var w = A * echelle, h = B * echelle;
    OX = Math.round((640 - w) / 2 - 20); // pièce centrée, un peu de place à droite pour le fantôme
    svg.setAttribute("viewBox", "0 0 640 " + Math.round(h + 70));
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    svg.classList.remove("pave");
    // quadrillage léger (seulement si les cases sont assez grandes)
    var gq = el("g", { "class": "quadrillage" }, svg);
    if (echelle >= 6) {
      for (var i = 1; i < A; i++) el("line", { x1: px(OX + i * echelle), y1: OY, x2: px(OX + i * echelle), y2: px(OY + h) }, gq);
      for (var j = 1; j < B; j++) el("line", { x1: OX, y1: px(OY + j * echelle), x2: px(OX + w), y2: px(OY + j * echelle) }, gq);
    }
    el("g", { "class": "reste-g" }, svg);
    el("g", { "class": "carres" }, svg);
    el("rect", { "class": "cadre", x: OX, y: OY, width: px(w), height: px(h) }, svg);
    el("g", { "class": "fantome-g" }, svg);
    el("g", { "class": "tuiles" }, svg);
  }
  function groupe(c) { return svg.querySelector("." + c); }
  function vider(g) { while (g.firstChild) g.removeChild(g.firstChild); }

  function dessinerCarres(jusqua) {
    var g = groupe("carres");
    vider(g);
    for (var i = 0; i < jusqua; i++) {
      var st = etapes_[i], coul = COULEURS[i % COULEURS.length];
      for (var j = 0; j < st.k; j++) {
        var cx = st.x + (st.horiz ? j * st.s : 0), cy = st.y + (st.horiz ? 0 : j * st.s);
        var cote = st.s * echelle;
        el("rect", { "class": "carre", x: px(OX + cx * echelle), y: px(OY + cy * echelle), width: px(cote), height: px(cote), fill: coul, "fill-opacity": .85 }, g);
        if (cote >= 22) {
          var t = el("text", { "class": "etiquette", x: px(OX + cx * echelle + cote / 2), y: px(OY + cy * echelle + cote / 2), "font-size": Math.min(26, Math.round(cote * 0.4)) }, g);
          t.textContent = st.s;
        }
      }
    }
  }
  function dessinerReste() {
    var g = groupe("reste-g");
    vider(g);
    if (fini) return;
    var st = etapes_[idx];
    el("rect", { "class": "reste", x: px(OX + st.x * echelle), y: px(OY + st.y * echelle), width: px(st.w * echelle), height: px(st.h * echelle) }, g);
  }
  function fantome(t) {
    var g = groupe("fantome-g");
    vider(g);
    var st = etapes_[idx];
    el("rect", { "class": "fantome", x: px(OX + st.x * echelle), y: px(OY + st.y * echelle), width: px(t * echelle), height: px(t * echelle) }, g);
    setTimeout(function () { vider(g); }, 2200);
  }

  /* ---------- Textes ---------- */
  function nombre(n) { return n.toLocaleString("fr-FR"); }
  function ligneDivision(st) { return nombre(st.grand) + " = " + nombre(st.k) + " × " + nombre(st.s) + " + " + nombre(st.rest); }
  function ligneSoustraction(st) {
    var t = nombre(st.grand);
    if (st.k <= 3) {
      for (var i = 0; i < st.k; i++) t += " − " + nombre(st.s);
    } else {
      t += " − " + nombre(st.s) + " − " + nombre(st.s) + " − … (" + nombre(st.k) + " fois)";
    }
    return t + " = " + nombre(st.rest);
  }
  function ajouterJournal(st) {
    var li = document.createElement("li");
    var b = document.createElement("strong");
    b.textContent = ligneDivision(st);
    var p = document.createElement("small");
    p.textContent = "  (" + ligneSoustraction(st) + ")";
    li.appendChild(b); li.appendChild(p);
    elJournal.appendChild(li);
  }
  function dire(txt, classe) {
    elMessage.textContent = txt;
    elMessage.className = "message" + (classe ? " " + classe : "");
  }
  function descriptionRect(w, h) { return nombre(w) + " × " + nombre(h); }

  /* ---------- Déroulement ---------- */
  function arreterTimers() {
    if (timerLecture) { clearInterval(timerLecture); timerLecture = null; }
    if (timerPave) { clearInterval(timerPave); timerPave = null; }
    btnLecture.textContent = "Lecture";
  }

  function nouvellePartie(a, b) {
    arreterTimers();
    if (a) { A = a; B = b; }
    etapes_ = etapes(A, B);
    idx = 0; fini = false; erreurs = 0;
    elTitre.textContent = "Pièce de " + descriptionRect(A, B) + " (en petites dalles de 1)";
    elJournal.innerHTML = "";
    elBilan.textContent = ""; elBilan.className = "bilan";
    preparerSvg();
    dessinerCarres(0);
    dessinerReste();
    btnPas.disabled = false; btnLecture.disabled = false;
    if (mode === "toi") {
      dire("Toute la pièce est à carreler. À toi de découper le premier carré.");
      proposer();
    } else {
      dire("Appuie sur « Pas suivant » ou sur « Lecture » : l'ordi découpe pour toi.");
      elChoix.innerHTML = "";
    }
  }

  // Propositions de côtés pour le mode « Toi »
  function proposer() {
    elChoix.innerHTML = "";
    if (fini) { elConsigne.textContent = ""; return; }
    var st = etapes_[idx], s = st.s;
    elConsigne.textContent = "Il reste un rectangle de " + descriptionRect(st.w, st.h) + ". Quel est le côté du plus grand carré qu'on peut y découper ?";
    var vals = [s, s + Math.max(1, Math.ceil(s / 4)), s + Math.max(2, Math.ceil(s / 2))];
    if (s > 1) vals.push(Math.max(1, Math.floor(s / 2)));
    if (s > 3) vals.push(s - 1);
    var vus = {}, liste = [];
    vals.forEach(function (v) { if (!vus[v]) { vus[v] = 1; liste.push(v); } });
    liste.sort(function (x, y) { return x - y; });
    liste.forEach(function (v) {
      var b = document.createElement("button");
      b.textContent = nombre(v);
      b.setAttribute("data-taille", v);
      b.addEventListener("click", function () { choisir(v); });
      elChoix.appendChild(b);
    });
  }

  function choisir(t) {
    if (fini) return;
    var st = etapes_[idx];
    if (t > st.s) {
      erreurs++;
      fantome(t);
      dire("Trop grand ! Un carré de côté " + nombre(t) + " déborde : le petit côté du rectangle ne mesure que " + nombre(st.s) + ".", "erreur");
    } else if (t < st.s) {
      erreurs++;
      dire("Ça rentre, mais tu pouvais faire plus grand : un carré de côté " + nombre(st.s) + " rentre aussi. On cherche le plus grand.", "erreur");
    } else {
      avancer();
    }
  }

  function avancer() {
    if (fini) return;
    var st = etapes_[idx];
    idx++;
    ajouterJournal(st);
    dessinerCarres(idx);
    var txt;
    if (st.k > 1) txt = "Il rentre " + st.k + " carrés de côté " + nombre(st.s) + " d'un coup. ";
    else txt = "Un carré de côté " + nombre(st.s) + ". ";
    if (st.rest > 0) {
      var r = st.horiz ? { w: st.rest, h: st.h } : { w: st.w, h: st.rest };
      txt += "Il reste un rectangle de " + descriptionRect(r.w, r.h) + ".";
      dire((mode === "toi" ? "Bravo ! " : "Étape " + idx + " : ") + txt, "bravo");
      dessinerReste();
      if (mode === "toi") proposer();
    } else {
      finale();
    }
  }

  function finale() {
    fini = true;
    arreterTimers();
    var g = pgcdDe(etapes_);
    var nx = A / g, ny = B / g, N = nx * ny;
    dessinerReste();
    elChoix.innerHTML = ""; elConsigne.textContent = "";
    btnPas.disabled = true; btnLecture.disabled = true;
    var txt = "Plus rien ne reste ! Le carreau parfait mesure " + nombre(g) + " × " + nombre(g) + ".";
    dire(txt, "bravo");
    // Animation : on pave toute la pièce avec ce carreau
    svg.classList.add("pave");
    var gt = groupe("tuiles");
    vider(gt);
    var posees = 0, pas = Math.max(1, Math.ceil(N / 45));
    var c = g * echelle;
    function cible() {
      return N === 1 ? "1 carreau" : nombre(N) + " carreaux";
    }
    timerPave = setInterval(function () {
      for (var i = 0; i < pas && posees < N; i++, posees++) {
        var col = posees % nx, lig = Math.floor(posees / nx);
        el("rect", { "class": "carreau", x: px(OX + col * c), y: px(OY + lig * c), width: px(c), height: px(c) }, gt);
      }
      elBilan.textContent = "Carreaux posés : " + nombre(posees) + " sur " + nombre(N);
      if (posees >= N) {
        clearInterval(timerPave); timerPave = null;
        var fin = nombre(A) + " ÷ " + nombre(g) + " = " + nombre(nx) + " et " + nombre(B) + " ÷ " + nombre(g) + " = " + nombre(ny) + " : " + nombre(nx) + " × " + nombre(ny) + " = " + cible() + ".";
        var suite = "";
        var total = etapes_.reduce(function (s, e) { return s + e.k; }, 0);
        if (g === 1) suite = " Piège : ces deux nombres n'ont aucun diviseur commun, le carreau le plus grand est le tout petit carreau de 1. On dit qu'ils sont premiers entre eux.";
        else if (total > etapes_.length) suite = " Il y a eu " + etapes_.length + " étapes, mais " + nombre(total) + " carrés découpés : la division avec reste enlève plusieurs carrés d'un coup.";
        if (mode === "toi") suite += erreurs ? " Tu t'es trompé " + erreurs + " fois." : " Sans aucune erreur !";
        elBilan.textContent = fin + suite;
        elBilan.className = "bilan bravo";
      }
    }, 70);
  }

  /* ---------- Boutons ---------- */
  function choisirMode(m) {
    mode = m;
    document.getElementById("btn-mode-toi").classList.toggle("actif", m === "toi");
    document.getElementById("btn-mode-ordi").classList.toggle("actif", m === "ordi");
    document.getElementById("panneau-toi").hidden = m !== "toi";
    document.getElementById("panneau-ordi").hidden = m !== "ordi";
    nouvellePartie();
  }
  function nouvellePiece() {
    var p = tirer(niveau);
    nouvellePartie(p[0], p[1]);
  }
  document.getElementById("btn-mode-toi").addEventListener("click", function () { choisirMode("toi"); });
  document.getElementById("btn-mode-ordi").addEventListener("click", function () { choisirMode("ordi"); });
  document.getElementById("btn-nouvelle").addEventListener("click", nouvellePiece);
  document.getElementById("btn-recommencer").addEventListener("click", function () { nouvellePartie(); });
  document.getElementById("niveau").addEventListener("change", function (e) {
    niveau = e.target.value;
    if (niveau === "difficile") nouvellePartie(1071, 462); else nouvellePiece();
  });
  btnPas.addEventListener("click", function () {
    if (timerLecture) { clearInterval(timerLecture); timerLecture = null; btnLecture.textContent = "Lecture"; }
    avancer();
  });
  btnLecture.addEventListener("click", function () {
    if (timerLecture) { clearInterval(timerLecture); timerLecture = null; btnLecture.textContent = "Lecture"; return; }
    btnLecture.textContent = "Pause";
    timerLecture = setInterval(function () { if (fini) arreterTimers(); else avancer(); }, 1400);
  });

  window.Carrelage = { etapes: etapes, tirer: tirer };
  nouvellePartie(21, 15);
})();
