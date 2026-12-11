(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var NBSP = " ";
  var S = 460;                  // taille du graphique (pixels)
  var LR = 0.1;                 // petit pas du perceptron
  var NB_CACHES = 4;            // neurones du milieu du petit réseau
  var LR_RESEAU = 0.6;

  var el = function (id) { return document.getElementById(id); };
  var cv = el("graphe"), ctx = cv.getContext("2d");
  var cvH = el("histo"), ctxH = cvH.getContext("2d");
  var schema = el("schema");
  var elMsg = el("message"), elCompt = el("compteurs"), elCalc = el("calcul");

  var mode = "neurone";          // neurone | appris | limite
  var sub = "un";                // en mode « limite » : un | reseau
  var jeu = "damier";
  var pts = [];                  // { x, y, c } c = 1 (chien / oui) ou 0 (chat / non)
  var m = { w1: 0.5, w2: 0.5, b: 0 };
  var net = null;
  var ordre = [], pos = 0, nbPas = 0, nbCorr = 0, nbTours = 0;
  var histo = [];
  var courant = -1;              // exemple en cours / sélectionné
  var flash = { i: -1, jusque: 0 };
  var ajout = 1;                 // 0 chat, 1 chien
  var timer = null;
  var fini = false;

  /* ---------- outils ---------- */
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function f1(v) { return (v < 0 ? "−" : "") + Math.abs(v).toFixed(1).replace(".", ","); }
  function f2(v) { return (v < 0 ? "−" : "") + Math.abs(v).toFixed(2).replace(".", ","); }
  function sig(z) { return 1 / (1 + Math.exp(-z)); }
  function melange(a) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  /* ---------- données ---------- */
  // points séparables par une droite, avec une marge
  function pointsSeparables(n, marge) {
    for (;;) {
      var a = rnd(0, Math.PI * 2), nx = Math.cos(a), ny = Math.sin(a);
      var cx = 0.5 + rnd(-0.12, 0.12), cy = 0.5 + rnd(-0.12, 0.12);
      var res = [], k1 = 0, essais = 0;
      while (res.length < n && essais++ < 2000) {
        var x = rnd(0.05, 0.95), y = rnd(0.05, 0.95), d = nx * (x - cx) + ny * (y - cy);
        if (Math.abs(d) < marge) continue;
        res.push({ x: x, y: y, c: d > 0 ? 1 : 0 });
        if (d > 0) k1++;
      }
      if (res.length === n && k1 >= 4 && n - k1 >= 4) return res;
    }
  }
  function pointsDamier() {
    var res = [], coins = [[0.2, 0.2, 0], [0.8, 0.8, 0], [0.2, 0.8, 1], [0.8, 0.2, 1]];
    coins.forEach(function (q) {
      for (var i = 0; i < 4; i++) res.push({ x: q[0] + rnd(-0.12, 0.12), y: q[1] + rnd(-0.12, 0.12), c: q[2] });
    });
    return res;
  }
  function pointsCercle() {
    var res = [], i, a, r;
    for (i = 0; i < 8; i++) { a = rnd(0, 6.28); r = rnd(0, 0.17); res.push({ x: 0.5 + r * Math.cos(a), y: 0.5 + r * Math.sin(a), c: 1 }); }
    for (i = 0; i < 16; i++) { a = i / 16 * 6.28 + rnd(-0.15, 0.15); r = rnd(0.34, 0.44); res.push({ x: 0.5 + r * Math.cos(a), y: 0.5 + r * Math.sin(a), c: 0 }); }
    return res;
  }

  /* ---------- le neurone (perceptron) ---------- */
  function somme(mm, x, y) { return mm.w1 * x + mm.w2 * y + mm.b; }
  function predit(mm, x, y) { return somme(mm, x, y) > 0 ? 1 : 0; }
  function nbErreursNeurone(mm, p) {
    var n = 0;
    p.forEach(function (q) { if (predit(mm, q.x, q.y) !== q.c) n++; });
    return n;
  }
  // montre un exemple ; retourne vrai si le neurone s'est trompé (et corrige alors ses poids)
  function apprendUn(mm, q) {
    var err = q.c - predit(mm, q.x, q.y);
    if (err !== 0) { mm.w1 += LR * err * q.x; mm.w2 += LR * err * q.y; mm.b += LR * err; return true; }
    return false;
  }

  /* ---------- le petit réseau 2-4-1 ---------- */
  function nouveauReseau() {
    var n = { W1: [], b1: [], W2: [], b2: rnd(-1, 1) }, i;
    for (i = 0; i < NB_CACHES; i++) { n.W1.push([rnd(-2, 2), rnd(-2, 2)]); n.b1.push(rnd(-1, 1)); n.W2.push(rnd(-2, 2)); }
    return n;
  }
  function avance(n, x, y) {
    var u = (x - 0.5) * 2, v = (y - 0.5) * 2, h = [], z = n.b2, i;
    for (i = 0; i < NB_CACHES; i++) { h.push(sig(n.W1[i][0] * u + n.W1[i][1] * v + n.b1[i])); z += n.W2[i] * h[i]; }
    return { h: h, o: sig(z) };
  }
  // un passage sur tous les points : rétropropagation, moyenne des corrections
  function passeReseau(n, p, lr) {
    var gW1 = [], gb1 = [], gW2 = [], gb2 = 0, i, k;
    for (i = 0; i < NB_CACHES; i++) { gW1.push([0, 0]); gb1.push(0); gW2.push(0); }
    p.forEach(function (q) {
      var u = (q.x - 0.5) * 2, v = (q.y - 0.5) * 2, f = avance(n, q.x, q.y);
      var dO = f.o - q.c;                       // erreur à la sortie
      gb2 += dO;
      for (k = 0; k < NB_CACHES; k++) {
        gW2[k] += dO * f.h[k];
        var dH = dO * n.W2[k] * f.h[k] * (1 - f.h[k]);   // erreur renvoyée en arrière
        gW1[k][0] += dH * u; gW1[k][1] += dH * v; gb1[k] += dH;
      }
    });
    var N = p.length;
    for (k = 0; k < NB_CACHES; k++) {
      n.W2[k] -= lr * gW2[k] / N; n.b1[k] -= lr * gb1[k] / N;
      n.W1[k][0] -= lr * gW1[k][0] / N; n.W1[k][1] -= lr * gW1[k][1] / N;
    }
    n.b2 -= lr * gb2 / N;
  }
  function reseauOk(n, p) {
    return p.every(function (q) { var o = avance(n, q.x, q.y).o; return q.c ? o > 0.8 : o < 0.2; });
  }
  function nbErreursReseau(n, p) {
    var e = 0;
    p.forEach(function (q) { if ((avance(n, q.x, q.y).o > 0.5 ? 1 : 0) !== q.c) e++; });
    return e;
  }

  /* ---------- dessin du graphique ---------- */
  var fond = document.createElement("canvas");
  fond.width = fond.height = 80;
  var fctx = fond.getContext("2d");
  function sortieZone(x, y) {         // 0..1 : proba d'être « orange » selon ce qu'on apprend
    if (net && mode === "limite" && sub === "reseau") return avance(net, x, y).o;
    return predit(m, x, y);
  }
  function dessineFond() {
    var img = fctx.createImageData(80, 80), i, j, p, o;
    for (j = 0; j < 80; j++) for (i = 0; i < 80; i++) {
      p = sortieZone((i + 0.5) / 80, 1 - (j + 0.5) / 80);
      o = (j * 80 + i) * 4;
      img.data[o] = 200 + p * 52; img.data[o + 1] = 218 - p * 24; img.data[o + 2] = 236 - p * 66; img.data[o + 3] = 255;
    }
    fctx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(fond, 0, 0, S, S);
  }
  function dessineLigne() {
    if (mode === "limite" && sub === "reseau") return;
    var a, b, c, p1, p2;
    if (Math.abs(m.w1) < 1e-9 && Math.abs(m.w2) < 1e-9) return;
    if (Math.abs(m.w2) >= Math.abs(m.w1)) { p1 = [0, -(m.b) / m.w2]; p2 = [1, -(m.w1 + m.b) / m.w2]; }
    else { p1 = [-(m.b) / m.w1, 0]; p2 = [-(m.w2 + m.b) / m.w1, 1]; }
    a = 1e3;                     // prolonge le segment au-delà des bords
    b = [p1[0] + (p1[0] - p2[0]) * a, p1[1] + (p1[1] - p2[1]) * a];
    c = [p2[0] + (p2[0] - p1[0]) * a, p2[1] + (p2[1] - p1[1]) * a];
    ctx.strokeStyle = "#22303c"; ctx.lineWidth = 4; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(b[0] * S, (1 - b[1]) * S); ctx.lineTo(c[0] * S, (1 - c[1]) * S); ctx.stroke();
  }
  function ptEcran(q) { return [q.x * S, (1 - q.y) * S]; }
  function estJuste(q) {
    if (mode === "limite" && sub === "reseau") return (avance(net, q.x, q.y).o > 0.5 ? 1 : 0) === q.c;
    return predit(m, q.x, q.y) === q.c;
  }
  function dessine() {
    ctx.clearRect(0, 0, S, S);
    dessineFond();
    dessineLigne();
    var maintenant = Date.now();
    pts.forEach(function (q, i) {
      var e = ptEcran(q), r = 9;
      if (i === flash.i && maintenant < flash.jusque) {
        var t = (maintenant % 300) / 300;
        ctx.beginPath(); ctx.arc(e[0], e[1], 16 + t * 14, 0, 6.3);
        ctx.strokeStyle = "rgba(34,48,60," + (1 - t) + ")"; ctx.lineWidth = 4; ctx.stroke();
        r = 12;
      }
      if (i === courant) {
        ctx.beginPath(); ctx.arc(e[0], e[1], 17, 0, 6.3); ctx.strokeStyle = "#2f8f5b"; ctx.lineWidth = 4; ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(e[0], e[1], r, 0, 6.3);
      ctx.fillStyle = q.c ? "#e0662f" : "#3d6d94"; ctx.fill();
      ctx.strokeStyle = estJuste(q) ? "#fff" : "#22303c"; ctx.lineWidth = estJuste(q) ? 2 : 4; ctx.stroke();
      if (!estJuste(q)) { ctx.fillStyle = "#fff"; ctx.font = "bold 12px Segoe UI, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("✕", e[0], e[1] + 1); }
    });
    ctx.fillStyle = "rgba(34,48,60,.7)"; ctx.font = "13px Segoe UI, sans-serif"; ctx.textBaseline = "alphabetic"; ctx.textAlign = "right";
    ctx.fillText(mode === "limite" ? "entrée A →" : "taille →", S - 8, S - 8);
    ctx.save(); ctx.translate(16, 8); ctx.rotate(-Math.PI / 2); ctx.textAlign = "right";
    ctx.fillText(mode === "limite" ? "entrée B →" : "oreilles →", 0, 0); ctx.restore();
  }
  var boucleActive = false;
  function boucle() {
    dessine();
    if (Date.now() < flash.jusque) requestAnimationFrame(boucle); else boucleActive = false;
  }
  function relance() { if (!boucleActive) { boucleActive = true; requestAnimationFrame(boucle); } }
  function redessine() { dessine(); if (Date.now() < flash.jusque) relance(); }

  function dessineHisto() {
    var W = cvH.width, Hh = cvH.height, mx = 1, i;
    ctxH.clearRect(0, 0, W, Hh);
    histo.forEach(function (v) { if (v > mx) mx = v; });
    ctxH.strokeStyle = "#cfc8bc"; ctxH.lineWidth = 1;
    ctxH.beginPath(); ctxH.moveTo(0, Hh - 6.5); ctxH.lineTo(W, Hh - 6.5); ctxH.stroke();
    if (histo.length < 2) return;
    var debut = Math.max(0, histo.length - 300), n = histo.length - debut;
    ctxH.strokeStyle = "#e0662f"; ctxH.lineWidth = 2.5; ctxH.beginPath();
    for (i = debut; i < histo.length; i++) {
      var x = 4 + (i - debut) / Math.max(1, n - 1) * (W - 8), y = Hh - 6 - histo[i] / mx * (Hh - 14);
      if (i === debut) ctxH.moveTo(x, y); else ctxH.lineTo(x, y);
    }
    ctxH.stroke();
    ctxH.fillStyle = "#22303c"; ctxH.font = "12px Segoe UI, sans-serif"; ctxH.textAlign = "left"; ctxH.fillText(String(mx), 4, 12);
  }

  /* ---------- schéma ---------- */
  function noeud(tag, attrs, txt) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (txt !== undefined) e.textContent = txt;
    return e;
  }
  function fil(x1, y1, x2, y2, w, label) {
    var ep = Math.min(14, 1.5 + Math.abs(w) * 2.4), col = w >= 0 ? "#2f8f5b" : "#e0662f";
    schema.appendChild(noeud("line", { x1: x1, y1: y1, x2: x2, y2: y2, stroke: col, "stroke-width": ep, "stroke-linecap": "round", opacity: 0.85 }));
    if (label !== null && label !== undefined) {
      var tx = x1 + (x2 - x1) * 0.38, ty = y1 + (y2 - y1) * 0.38;
      schema.appendChild(noeud("rect", { x: tx - 28, y: ty - 11, width: 56, height: 22, rx: 6, "class": "fond-t", opacity: 0.9 }));
      schema.appendChild(noeud("text", { x: tx, y: ty, "class": "poids-t" }, label));
    }
  }
  function schemaNeurone() {
    var q = courant >= 0 ? pts[courant] : null, s = q ? somme(m, q.x, q.y) : null, dernier = mode === "limite" ? ["entrée A", "entrée B"] : ["taille", "oreilles"];
    fil(90, 70, 330, 135, m.w1, "× " + f1(m.w1));
    fil(90, 175, 330, 150, m.w2, "× " + f1(m.w2));
    fil(90, 255, 330, 165, m.b >= 0 ? 0.0 : -0.0, null);
    schema.lastChild.setAttribute("stroke", "#8a97a3"); schema.lastChild.setAttribute("stroke-width", "3");
    schema.appendChild(noeud("text", { x: 215, y: 262, "class": "etiq" }, "+ biais " + f1(m.b)));
    [[70, dernier[0], q ? q.x : null], [175, dernier[1], q ? q.y : null]].forEach(function (a) {
      schema.appendChild(noeud("circle", { cx: 70, cy: a[0], r: 34, "class": "noeud" }));
      schema.appendChild(noeud("text", { x: 70, y: a[0] - 8, "class": "etiq" }, a[1]));
      schema.appendChild(noeud("text", { x: 70, y: a[0] + 12, "class": "petit-t" }, a[2] === null ? "(0 à 1)" : f2(a[2])));
    });
    schema.appendChild(noeud("circle", { cx: 70, cy: 255, r: 20, "class": "noeud" }));
    schema.appendChild(noeud("text", { x: 70, y: 255, "class": "etiq" }, "1"));
    schema.appendChild(noeud("circle", { cx: 375, cy: 150, r: 52, "class": "neurone" }));
    schema.appendChild(noeud("text", { x: 375, y: 140, "class": "etiq" }, "Somme"));
    schema.appendChild(noeud("text", { x: 375, y: 162, "class": "etiq" }, s === null ? "" : f2(s)));
    schema.appendChild(noeud("line", { x1: 430, y1: 150, x2: 540, y2: 150, stroke: "#22303c", "stroke-width": 4 }));
    var oui = s !== null && s > 0, mot = s === null ? "?" : (mode === "limite" ? (oui ? "oui" : "non") : (oui ? "chien" : "chat"));
    schema.appendChild(noeud("text", { x: 485, y: 128, "class": "petit-t" }, "> 0 ?"));
    schema.appendChild(noeud("circle", { cx: 580, cy: 150, r: 40, "class": "noeud", style: s === null ? "" : "fill:" + (oui ? "#fbd5bf" : "#cddbe8") }));
    schema.appendChild(noeud("text", { x: 580, y: 150, "class": "etiq" }, mot));
    schema.appendChild(noeud("text", { x: 580, y: 202, "class": "petit-t" }, "réponse"));
    schema.appendChild(noeud("text", { x: 320, y: 289, "class": "petit-t" }, "fil vert : le poids pousse vers « " + (mode === "limite" ? "oui" : "chien") + " » · fil orange : vers « " + (mode === "limite" ? "non" : "chat") + " » · fil épais : poids fort"));
  }
  function schemaReseau() {
    var ys = [], i, k, W1 = net.W1;
    for (i = 0; i < NB_CACHES; i++) ys.push(35 + i * (220 / (NB_CACHES - 1)));
    for (i = 0; i < NB_CACHES; i++) {
      fil(80, 95, 320, ys[i], W1[i][0], null);
      fil(80, 195, 320, ys[i], W1[i][1], null);
      fil(320, ys[i], 540, 145, net.W2[i], null);
    }
    [[95, "entrée A"], [195, "entrée B"]].forEach(function (a) {
      schema.appendChild(noeud("circle", { cx: 60, cy: a[0], r: 32, "class": "noeud" }));
      schema.appendChild(noeud("text", { x: 60, y: a[0], "class": "etiq" }, a[1]));
    });
    for (k = 0; k < NB_CACHES; k++) {
      schema.appendChild(noeud("circle", { cx: 320, cy: ys[k], r: 24, "class": "neurone" }));
      schema.appendChild(noeud("text", { x: 320, y: ys[k], "class": "etiq" }, "N" + (k + 1)));
    }
    schema.appendChild(noeud("circle", { cx: 580, cy: 145, r: 36, "class": "neurone" }));
    schema.appendChild(noeud("text", { x: 580, y: 145, "class": "etiq" }, "sortie"));
    schema.appendChild(noeud("text", { x: 320, y: 289, "class": "petit-t" }, "entrées → neurones du milieu → sortie · fil vert : poids positif · fil orange : négatif · fil épais : poids fort"));
  }
  function dessineSchema() {
    while (schema.firstChild) schema.removeChild(schema.firstChild);
    if (mode === "limite" && sub === "reseau") schemaReseau(); else schemaNeurone();
    var q = courant >= 0 ? pts[courant] : null;
    if (mode === "limite" && sub === "reseau") elCalc.textContent = "Chaque neurone du milieu trace sa propre ligne. La sortie les combine : la frontière devient courbe.";
    else if (q) {
      var s = somme(m, q.x, q.y), v = predit(m, q.x, q.y);
      var nom = function (c) { return mode === "limite" ? (c ? "oui" : "non") : (c ? "chien" : "chat"); };
      elCalc.textContent = f2(m.w1) + " × " + f2(q.x) + "  +  " + f2(m.w2) + " × " + f2(q.y) + "  +  " + f2(m.b) + "  =  " + f2(s) + "  →  " + nom(v) + (v === q.c ? " (juste)" : " (faux : c'était " + nom(q.c) + ")");
    } else elCalc.textContent = "";
  }

  /* ---------- affichage du reste ---------- */
  function majTexte() {
    var e, total = pts.length;
    if (mode === "neurone") {
      e = nbErreursNeurone(m, pts);
      elCompt.innerHTML = "Erreurs : <strong>" + e + "</strong> sur " + total;
      if (e === 0) { setMsg("Bravo ! La ligne sépare tous les chats de tous les chiens. Tu viens de faire à la main ce que le neurone sait faire tout seul.", "bravo"); }
      else setMsg("Les points marqués d'une croix sont mal classés. Bouge les curseurs.", "");
    } else if (mode === "appris") {
      e = nbErreursNeurone(m, pts);
      elCompt.innerHTML = "Erreurs : <strong>" + e + "</strong> sur " + total + " · exemples vus : " + nbPas + " · corrections : " + nbCorr;
      if (e === 0) { setMsg("Plus aucune erreur : le neurone a trouvé des poids qui marchent !", "bravo"); }
      else if (nbPas > 400 && nbCorr > 250) setMsg("Ça fait longtemps… Si tes points sont mélangés, aucune ligne droite ne les sépare : il ne peut pas y arriver.", "oups");
      else setMsg("Il se trompe sur " + e + (e > 1 ? " animaux" : " animal") + ". Il corrige un peu à chaque erreur.", "");
    } else if (sub === "un") {
      e = nbErreursNeurone(m, pts);
      var min = Math.min.apply(null, histo.concat([e]));
      elCompt.innerHTML = "Exemples vus : <strong>" + nbPas + "</strong> · erreurs : " + e + " sur " + total + " · meilleur score : " + min + " erreurs";
      if (nbPas === 0) setMsg("Montre-lui les exemples : il va essayer.", "");
      else if (nbPas < 120) setMsg("Il corrige, mais chaque correction en défait une autre…", "");
      else setMsg("Il tourne depuis " + nbPas + " exemples sans jamais atteindre 0 erreur. Une ligne droite ne peut pas séparer ces points.", "oups");
    } else {
      e = nbErreursReseau(net, pts);
      elCompt.innerHTML = "Tours d'apprentissage : <strong>" + nbTours + "</strong> · erreurs : " + e + " sur " + total;
      if (reseauOk(net, pts)) { setMsg("Résolu ! Le réseau est sûr de lui sur tous les points, avec une frontière courbe.", "bravo"); }
      else if (nbTours === 0) setMsg("Lance l'apprentissage et regarde le fond du graphique se déformer.", "");
      else setMsg("Le réseau ajuste ses " + (NB_CACHES * 3 + NB_CACHES + 1) + " poids…", "");
    }
    el("histo-zone").hidden = mode === "neurone";
    dessineHisto();
  }
  function setMsg(t, cl) { elMsg.textContent = t; elMsg.className = "message" + (cl ? " " + cl : ""); }
  function majLegende() {
    var chat = mode === "limite" ? "non" : "chat", chien = mode === "limite" ? "oui" : "chien";
    el("legende").innerHTML = '<span class="p bleu"></span>' + chat + ' <span class="p orange"></span>' + chien + (mode === "limite" && sub === "reseau" ? " · le fond montre la réponse du réseau" : " · le fond montre la réponse du neurone");
  }
  function majSliders() {
    el("c-w1").value = m.w1; el("c-w2").value = m.w2; el("c-b").value = m.b;
    el("o-w1").textContent = f1(m.w1); el("o-w2").textContent = f1(m.w2); el("o-b").textContent = f1(m.b);
  }
  function toutRedessiner() { majTexte(); majLegende(); dessineSchema(); redessine(); }

  /* ---------- apprentissage pas à pas ---------- */
  function neuvOrdre() { ordre = melange(pts.map(function (_, i) { return i; })); pos = 0; }
  function unPasNeurone() {
    if (!pts.length) return;
    if (pos >= ordre.length) neuvOrdre();
    var i = ordre[pos++], faux = apprendUn(m, pts[i]);
    courant = i; nbPas++;
    if (faux) { nbCorr++; flash = { i: i, jusque: Date.now() + 900 }; relance(); }
    histo.push(nbErreursNeurone(m, pts));
  }
  function unPasReseau(k) {
    for (var i = 0; i < k; i++) passeReseau(net, pts, LR_RESEAU);
    nbTours += k;
    histo.push(nbErreursReseau(net, pts));
  }
  function actionPas(multiple) {
    var n = multiple || 1;
    if (mode === "limite" && sub === "reseau") unPasReseau(n);
    else for (var i = 0; i < n; i++) { unPasNeurone(); }
    if (mode === "appris" && nbErreursNeurone(m, pts) === 0) stoppe();
    if (mode === "limite" && sub === "reseau" && reseauOk(net, pts)) stoppe();
    toutRedessiner();
  }
  var VITESSES_N = [[600, 1], [180, 1], [30, 3]], VITESSES_R = [[60, 2], [60, 6], [40, 30]];
  function lecture(idLecture, idVitesse) {
    if (timer) { stoppe(); return; }
    if (mode === "appris" && nbErreursNeurone(m, pts) === 0) return;
    if (mode === "limite" && sub === "reseau" && reseauOk(net, pts)) return;
    var v = +el(idVitesse).value, tab = (mode === "limite" && sub === "reseau") ? VITESSES_R : VITESSES_N;
    el(idLecture).textContent = "⏸ Pause";
    timer = setInterval(function () { actionPas(tab[v][1]); }, tab[v][0]);
  }
  function stoppe() {
    if (timer) { clearInterval(timer); timer = null; }
    el("btn-lecture").textContent = "▶ Lecture"; el("btn-lecture3").textContent = "▶ Lecture";
  }

  /* ---------- mise en place des modes ---------- */
  function poidsAuHasard() { m = { w1: rnd(-0.5, 0.5), w2: rnd(-0.5, 0.5), b: rnd(-0.3, 0.3) }; }
  function resetApprentissage() {
    stoppe();
    nbPas = nbCorr = nbTours = 0; histo = []; flash = { i: -1, jusque: 0 };
    if (mode === "limite") {
      courant = -1;
      poidsAuHasard(); net = nouveauReseau();
    } else if (mode === "appris") { courant = -1; poidsAuHasard(); }
    neuvOrdre();
    toutRedessiner();
  }
  function nouvellesDonnees() {
    if (mode === "neurone") { pts = pointsSeparables(10, 0.09); m = { w1: 1, w2: 1, b: -1 }; courant = 0; majSliders(); }
    else if (mode === "appris") pts = pointsSeparables(14, 0.1);
    else pts = jeu === "cercle" ? pointsCercle() : pointsDamier();
    resetApprentissage();
  }
  function setMode(k) {
    stoppe(); mode = k;
    ["neurone", "appris", "limite"].forEach(function (n) {
      el("panneau-" + n).hidden = n !== k;
      el("btn-mode-" + n).classList.toggle("actif", n === k);
    });
    el("histoire").hidden = k !== "limite";
    cv.classList.toggle("clic", k === "appris");
    nouvellesDonnees();
  }
  function setSub(s) {
    stoppe(); sub = s;
    el("btn-sub-un").classList.toggle("actif", s === "un");
    el("btn-sub-reseau").classList.toggle("actif", s === "reseau");
    schema.setAttribute("viewBox", "0 0 640 295");
    resetApprentissage();
  }

  /* ---------- clics et curseurs ---------- */
  function posSouris(ev) {
    var r = cv.getBoundingClientRect();
    return { x: (ev.clientX - r.left) / r.width, y: 1 - (ev.clientY - r.top) / r.height };
  }
  cv.addEventListener("click", function (ev) {
    var p = posSouris(ev), i, best = -1, bd = 1e9;
    if (mode === "appris") {
      pts.push({ x: Math.min(0.97, Math.max(0.03, p.x)), y: Math.min(0.97, Math.max(0.03, p.y)), c: ajout });
      neuvOrdre(); toutRedessiner();
    } else if (mode === "neurone") {
      for (i = 0; i < pts.length; i++) { var d = Math.hypot(pts[i].x - p.x, pts[i].y - p.y); if (d < bd) { bd = d; best = i; } }
      if (bd < 0.06) { courant = best; toutRedessiner(); }
    }
  });
  ["w1", "w2", "b"].forEach(function (k) {
    el("c-" + k).addEventListener("input", function () { m[k] = +this.value; majSliders(); toutRedessiner(); });
  });
  el("btn-mode-neurone").addEventListener("click", function () { setMode("neurone"); });
  el("btn-mode-appris").addEventListener("click", function () { setMode("appris"); });
  el("btn-mode-limite").addEventListener("click", function () { setMode("limite"); });
  el("btn-nouveau").addEventListener("click", nouvellesDonnees);
  el("btn-nouveaux").addEventListener("click", nouvellesDonnees);
  el("btn-recommence").addEventListener("click", resetApprentissage);
  el("btn-pas").addEventListener("click", function () { stoppe(); actionPas(1); });
  el("btn-lecture").addEventListener("click", function () { lecture("btn-lecture", "vitesse"); });
  el("btn-ajout-chat").addEventListener("click", function () { ajout = 0; this.classList.add("actif"); el("btn-ajout-chien").classList.remove("actif"); });
  el("btn-ajout-chien").addEventListener("click", function () { ajout = 1; this.classList.add("actif"); el("btn-ajout-chat").classList.remove("actif"); });
  el("btn-sub-un").addEventListener("click", function () { setSub("un"); });
  el("btn-sub-reseau").addEventListener("click", function () { setSub("reseau"); });
  el("sel-jeu").addEventListener("change", function () { jeu = this.value; nouvellesDonnees(); });
  el("btn-pas3").addEventListener("click", function () { stoppe(); actionPas(sub === "reseau" ? 10 : 1); });
  el("btn-lecture3").addEventListener("click", function () { lecture("btn-lecture3", "vitesse3"); });
  el("btn-recommence3").addEventListener("click", resetApprentissage);

  // petit accès pour les tests automatiques
  window.NEURONE_TEST = {
    perceptron: function (p, maxPas) {
      var mm = { w1: rnd(-0.5, 0.5), w2: rnd(-0.5, 0.5), b: rnd(-0.3, 0.3) }, n = 0, o = [];
      while (n < maxPas) {
        if (nbErreursNeurone(mm, p) === 0) return { erreurs: 0, pas: n };
        o = melange(p.map(function (_, i) { return i; }));
        o.forEach(function (i) { apprendUn(mm, p[i]); n++; });
      }
      return { erreurs: nbErreursNeurone(mm, p), pas: n };
    },
    reseau: function (p, maxTours) {
      var n = nouveauReseau(), t = 0;
      while (t < maxTours && !reseauOk(n, p)) { passeReseau(n, p, LR_RESEAU); t++; }
      return { ok: reseauOk(n, p), tours: t };
    },
    separables: pointsSeparables, damier: pointsDamier, cercle: pointsCercle
  };

  setMode("neurone");
})();
