(function () {
  "use strict";
  var LK = 100, HK = 70;      // carte en km
  var U = 10;                  // 1 km = 10 unités SVG
  var C = 300000;              // vitesse du signal, km/s
  var NS = "http://www.w3.org/2000/svg";
  var NBSP = " ";         // espace fine insécable
  var TOL = 0.35;              // tolérance (km) pour dire que les cercles se croisent en un point

  var svg = document.getElementById("carte");
  var elConsigne = document.getElementById("consigne");
  var elExpl = document.getElementById("explication");
  var elRes = document.getElementById("resultat");
  var elBoutons = document.getElementById("boutons-sat");
  var elNiveau = document.getElementById("niveau");
  var blocH = document.getElementById("bloc-horloge");
  var curseur = document.getElementById("curseur");
  var valH = document.getElementById("val-horloge");

  var niveau = 1;
  var tel, sats, decalage;     // décalage de l'horloge en km (niveau 2)
  var actifs;                  // satellites utilisés, dans l'ordre : {i, anim, texte}
  var correction;              // km retirés par le curseur
  var repere, fini, gagne;

  function alea(a, b) { return a + Math.random() * (b - a); }
  function el(nom, attrs, parent) {
    var e = document.createElementNS(NS, nom);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function virg(x, n) { return x.toFixed(n).replace(".", ","); }
  function tempsFr(s) {   // 0,000 147
    var t = s.toFixed(6).split(".");
    return t[0] + "," + t[1].slice(0, 3) + NBSP + t[1].slice(3);
  }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

  /* ---------- mathématiques ---------- */
  // points d'intersection de deux cercles {x,y,r}
  function inter(a, b) {
    var d = dist(a, b);
    if (d === 0 || d > a.r + b.r || d < Math.abs(a.r - b.r)) return [];
    var l = (a.r * a.r - b.r * b.r + d * d) / (2 * d);
    var h2 = a.r * a.r - l * l;
    var h = h2 > 0 ? Math.sqrt(h2) : 0;
    var mx = a.x + l * (b.x - a.x) / d, my = a.y + l * (b.y - a.y) / d;
    var ux = (b.x - a.x) / d, uy = (b.y - a.y) / d;
    return [{ x: mx - h * uy, y: my + h * ux }, { x: mx + h * uy, y: my - h * ux }];
  }
  // meilleur point commun de plusieurs cercles : {p, ecart} (ecart = pire écart en km)
  function commun(cs) {
    var pts = inter(cs[0], cs[1]), meilleur = null;
    pts.forEach(function (p) {
      var e = 0;
      for (var k = 2; k < cs.length; k++) e = Math.max(e, Math.abs(dist(p, cs[k]) - cs[k].r));
      if (!meilleur || e < meilleur.ecart) meilleur = { p: p, ecart: e };
    });
    return meilleur;
  }
  function cercles() {
    return actifs.map(function (a) {
      var s = sats[a.i];
      var r = dist(s, tel) + (niveau === 2 ? decalage - correction : 0);
      return { x: s.x, y: s.y, r: Math.max(0, r) };
    });
  }

  /* ---------- nouvelle partie ---------- */
  function nouveau() {
    niveau = parseInt(elNiveau.value, 10);
    // Vus de dessus, les satellites (très haut dans le ciel) planent au-dessus de la carte, un par coin :
    // ainsi les 2 points de croisement de 2 cercles tombent en général tous les deux sur la carte.
    do {
      tel = { x: alea(15, 85), y: alea(12, 58) };
      // sur un anneau autour du centre, à peu près un quart de tour l'un de l'autre
      var a0 = alea(0, Math.PI * 2);
      sats = [0, 1, 2, 3].map(function (k) {
        var a = a0 + k * Math.PI / 2 + alea(-0.35, 0.35), r = alea(18, 26);
        return { x: 50 + r * 1.3 * Math.cos(a), y: 35 + r * Math.sin(a) };
      });
    } while (sats.some(function (s) { return dist(s, tel) < 12; }));
    decalage = niveau === 2 ? Math.round(alea(30, 60)) * 0.3 : 0;   // multiple de 0,3 km = 0,001 ms
    correction = 0;
    actifs = []; repere = null; fini = false; gagne = false;
    curseur.value = 0;
    curseur.disabled = true;
    blocH.hidden = niveau !== 2;
    elRes.textContent = "";
    elRes.className = "resultat";
    elConsigne.textContent = niveau === 1
      ? "Un téléphone est caché sur la carte. Clique sur un satellite pour qu'il mesure sa distance, puis pose ton repère 📍 là où tu penses le trouver."
      : "L'horloge du téléphone se trompe : toutes les distances sont fausses de la même quantité. Clique sur les 4 satellites, puis corrige l'horloge avec le curseur jusqu'à ce que les cercles se croisent en un seul point.";
    boutons();
    maj();
  }

  function boutons() {
    elBoutons.innerHTML = "";
    sats.forEach(function (s, i) {
      var b = document.createElement("button");
      b.textContent = "🛰️ Satellite " + (i + 1);
      b.id = "btn-sat-" + (i + 1);
      b.addEventListener("click", function () { activer(i); });
      elBoutons.appendChild(b);
    });
  }

  /* ---------- actions ---------- */
  function activer(i) {
    if (fini || actifs.some(function (a) { return a.i === i; })) return;
    var a = { i: i, anim: 0 };
    actifs.push(a);
    var t0 = null;
    function pas(t) {
      if (t0 === null) t0 = t;
      a.anim = Math.min(1, (t - t0) / 700);
      maj();
      if (a.anim < 1) requestAnimationFrame(pas);
    }
    requestAnimationFrame(pas);
    var d = dist(sats[i], tel) + decalage;
    a.texte = "Le signal du satellite " + (i + 1) + " a mis " + tempsFr(d / C) + NBSP + "s. À 300" + NBSP + "000" + NBSP + "km/s, ça fait " + Math.round(d) + NBSP + "km." +
      (niveau === 2 ? " (Mesuré avec l'horloge du téléphone : c'est trop long.)" : "");
    if (niveau === 2 && actifs.length === 4) curseur.disabled = false;
    verifier();
    maj();
  }

  function verifier() {
    gagne = false;
    if (niveau === 2 && actifs.length === 4) {
      var m = commun(cercles());
      gagne = !!m && m.ecart < TOL;
    }
  }

  function explication() {
    var n = actifs.length, t = n ? actifs[n - 1].texte : "", suite = "";
    if (niveau === 1) {
      if (n === 1) suite = "Le téléphone est quelque part sur ce cercle.";
      else if (n === 2) {
        var surCarte = inter.apply(null, cercles()).filter(function (p) {
          return p.x >= 0 && p.x <= LK && p.y >= 0 && p.y <= HK;
        }).length;
        suite = surCarte === 1
          ? "Les 2 cercles se croisent en 2 points, mais un seul est sur la carte : c'est forcément lui ! (Le vrai GPS fait pareil : l'autre point est perdu dans l'espace.)"
          : "Plus que 2 endroits possibles !";
      }
      else if (n >= 3) suite = "Un seul point commun : il est là !";
    } else {
      if (n < 3) suite = "Continue avec les autres satellites.";
      else if (n === 3) suite = "Les 3 cercles dessinent un petit triangle : ils ne se croisent plus en un point. Essaie le 4ᵉ satellite.";
      else if (!gagne) suite = "Corrige l'horloge avec le curseur : tous les cercles changent ensemble.";
    }
    if (gagne) suite = "C'est pour ça qu'il faut un 4ᵉ satellite : pour corriger l'horloge du téléphone.";
    elExpl.textContent = t + (t && suite ? " " : "") + suite;
    elExpl.className = "explication" + (gagne || (niveau === 1 && n >= 3) ? " bravo" : "");
  }

  svg.addEventListener("click", function (ev) {
    if (fini || !peutPoser()) return;
    var pt = svg.createSVGPoint();
    pt.x = ev.clientX; pt.y = ev.clientY;
    var p = pt.matrixTransform(svg.getScreenCTM().inverse());
    poser({ x: p.x / U, y: p.y / U });
  });
  function peutPoser() {
    return niveau === 1 ? actifs.length >= 1 : gagne;
  }

  function poser(p) {
    repere = p;
    fini = true;
    var err = dist(p, tel);
    var precision = Math.max(0, 1 - err / 10);
    var score = niveau === 1
      ? 70 * precision + (actifs.length === 1 ? 30 : actifs.length === 2 ? 20 : 10)
      : 100 * precision;
    elRes.textContent = "Le téléphone était ici 📱. Ton repère est à " + virg(err, 1) + NBSP + "km. Score : " + Math.round(score) + NBSP + "/" + NBSP + "100.";
    elRes.className = "resultat bravo";
    curseur.disabled = true;
    maj();
  }

  curseur.addEventListener("input", function () {
    correction = parseInt(curseur.value, 10) * 0.3;
    verifier();
    maj();
  });

  /* ---------- dessin ---------- */
  function fond() {
    var g = el("g", {}, svg);
    el("rect", { x: 0, y: 0, width: LK * U, height: HK * U, fill: "#eef3e4" }, g);
    var k;
    for (k = 10; k < LK; k += 10) el("line", { x1: k * U, y1: 0, x2: k * U, y2: HK * U, stroke: "#dfe5d3", "stroke-width": 2 }, g);
    for (k = 10; k < HK; k += 10) el("line", { x1: 0, y1: k * U, x2: LK * U, y2: k * U, stroke: "#dfe5d3", "stroke-width": 2 }, g);
    [[15, 52, 9, 6], [78, 15, 8, 5], [60, 60, 7, 4], [35, 8, 6, 4]].forEach(function (f) {
      el("ellipse", { cx: f[0] * U, cy: f[1] * U, rx: f[2] * U, ry: f[3] * U, fill: "#bfd9b0" }, g);
    });
    el("path", { d: "M 420 330 C 450 250 560 240 620 300 C 680 360 650 440 560 450 C 470 460 400 410 420 330 Z", fill: "#a9cde3", stroke: "#8fb8d2", "stroke-width": 3 }, g);
    var rte = { fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round" };
    el("polyline", Object.assign({ points: "0,560 200,520 360,560 500,640 700,600 1000,640", stroke: "#fff", "stroke-width": 10 }, rte), g);
    el("polyline", Object.assign({ points: "250,0 280,150 360,260 340,400 360,560", stroke: "#fff", "stroke-width": 7 }, rte), g);
    el("polyline", Object.assign({ points: "700,600 760,420 880,300 1000,260", stroke: "#f4d9a8", "stroke-width": 7 }, rte), g);
    el("rect", { x: 0, y: 0, width: LK * U, height: HK * U, fill: "none", stroke: "#22303c", "stroke-width": 3 }, g);
    el("rect", { x: 30, y: 650, width: 240, height: 34, rx: 6, fill: "rgba(255,255,255,.8)" }, g);
    el("line", { x1: 50, y1: 676, x2: 250, y2: 676, stroke: "#22303c", "stroke-width": 4 }, g);
    el("line", { x1: 50, y1: 666, x2: 50, y2: 676, stroke: "#22303c", "stroke-width": 4 }, g);
    el("line", { x1: 250, y1: 666, x2: 250, y2: 676, stroke: "#22303c", "stroke-width": 4 }, g);
    var t = el("text", { x: 150, y: 664, "text-anchor": "middle", "font-size": 20, fill: "#22303c" }, g);
    t.textContent = "20 km";
  }

  function maj() {
    svg.innerHTML = "";
    fond();
    svg.setAttribute("class", "carte" + (peutPoser() && !fini ? " pose" : ""));
    var cs = cercles();
    var g = el("g", {}, svg);
    cs.forEach(function (c, k) {
      var a = actifs[k], r = c.r * U * a.anim;
      if (a.anim < 1) el("circle", { cx: c.x * U, cy: c.y * U, r: r, fill: "none", stroke: "#e0662f", "stroke-width": 5, opacity: 1 - a.anim * .6 }, g);
      else el("circle", { cx: c.x * U, cy: c.y * U, r: r, fill: "rgba(224,102,47,.06)", stroke: "#e0662f", "stroke-width": 3 }, g);
    });
    // points communs, calculés (pas de faux points)
    var tousFinis = actifs.every(function (a) { return a.anim >= 1; });
    if (cs.length >= 2 && tousFinis) {
      var pts = [];
      if (cs.length === 2 && niveau === 1) pts = inter(cs[0], cs[1]);
      else if (cs.length >= 3 && (niveau === 1 || gagne)) {
        var m = commun(cs);
        if (m && m.ecart < TOL) pts = [m.p];
      }
      pts.forEach(function (p) {
        el("circle", { cx: p.x * U, cy: p.y * U, r: 9, fill: "#2f8f5b", stroke: "#fff", "stroke-width": 3, "data-point": 1 }, g);
      });
    }
    if (fini) {
      el("line", { x1: tel.x * U, y1: tel.y * U, x2: repere.x * U, y2: repere.y * U, stroke: "#22303c", "stroke-width": 3, "stroke-dasharray": "10 8" }, g);
      var t = el("text", { x: tel.x * U, y: tel.y * U, "text-anchor": "middle", "dominant-baseline": "central", "font-size": 54 }, g);
      t.textContent = "📱";
      var r2 = el("text", { x: repere.x * U, y: repere.y * U, "text-anchor": "middle", "font-size": 54 }, g);
      r2.textContent = "📍";
    }
    sats.forEach(function (s, i) {
      var utilise = actifs.some(function (a) { return a.i === i; });
      var sg = el("g", { "class": "sat" + (utilise ? " utilise" : ""), "data-sat": i + 1 }, svg);
      el("circle", { cx: s.x * U, cy: s.y * U, r: 70, fill: "transparent" }, sg);
      el("circle", { "class": "sat-pastille", cx: s.x * U, cy: s.y * U, r: 38, fill: utilise ? "#e8f4ec" : "#fff", stroke: utilise ? "#2f8f5b" : "#22303c", "stroke-width": 4 }, sg);
      var e = el("text", { x: s.x * U, y: s.y * U + 4, "text-anchor": "middle", "dominant-baseline": "central", "font-size": 44 }, sg);
      e.textContent = "🛰️";
      var n = el("text", { x: s.x * U + 34, y: s.y * U - 30, "text-anchor": "middle", "dominant-baseline": "central", "font-size": 32, "font-weight": 700, fill: "#fff", stroke: "#22303c", "stroke-width": 8, "paint-order": "stroke" }, sg);
      n.textContent = i + 1;
      sg.addEventListener("click", function (ev) { ev.stopPropagation(); activer(i); });
    });
    sats.forEach(function (s, i) {
      var b = document.getElementById("btn-sat-" + (i + 1));
      if (b) {
        b.className = actifs.some(function (a) { return a.i === i; }) ? "utilise" : "";
        b.disabled = fini;
      }
    });
    valH.textContent = "Correction : " + virg(correction / C * 1000, 3) + NBSP + "ms = " + virg(correction, 1) + NBSP + "km" +
      (actifs.length === 4 ? "" : " (disponible quand les 4 satellites ont envoyé leur signal)");
    explication();
    if (niveau === 2 && !fini) {
      elRes.textContent = gagne ? "Pose maintenant ton repère 📍 sur la carte, à l'endroit où les cercles se croisent." : "";
    }
  }

  elNiveau.addEventListener("change", nouveau);
  document.getElementById("btn-nouveau").addEventListener("click", nouveau);

  window.satellitesTest = {
    etat: function () { return { tel: tel, sats: sats, decalage: decalage, niveau: niveau, gagne: gagne, fini: fini }; },
    commun: commun, inter: inter, cercles: cercles
  };
  nouveau();
})();
