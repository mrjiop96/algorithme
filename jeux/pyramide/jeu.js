(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var DEG = Math.PI / 180;

  function $(id) { return document.getElementById(id); }
  function el(parent, nom, attrs, texte) {
    var e = document.createElementNS(NS, nom);
    for (var k in attrs) { e.setAttribute(k, attrs[k]); }
    if (texte !== undefined) { e.textContent = texte; }
    parent.appendChild(e);
    return e;
  }
  function vide(n) { while (n.firstChild) { n.removeChild(n.firstChild); } }
  function fr(x, dec) {
    var s = (Math.round(x * Math.pow(10, dec)) / Math.pow(10, dec)).toString();
    return s.replace(".", ",");
  }
  function dire(id, texte, classe) { var n = $(id); n.textContent = texte; n.className = "message" + (classe ? " " + classe : ""); }

  /* ---------- Onglets ---------- */
  var timerLecture = null, timerBuild = null;
  function montre(i) {
    for (var k = 1; k <= 3; k++) {
      $("etape" + k).hidden = (k !== i);
      $("btn-e" + k).classList.toggle("actif", k === i);
    }
    stopLecture();
    if (timerBuild) { clearInterval(timerBuild); timerBuild = null; $("btn-construire").disabled = false; }
  }
  $("btn-e1").addEventListener("click", function () { montre(1); });
  $("btn-e2").addEventListener("click", function () { montre(2); });
  $("btn-e3").addEventListener("click", function () { montre(3); });

  /* =====================================================
     ÉTAPE 1 : trouver le nord avec un bâton
     ===================================================== */
  var LAT = 30 * DEG, DEC = 23.4 * DEG;   // Gizeh, vers le solstice d'été
  var CX = 300, CY = 210, HB = 60, R = 90; // centre, hauteur du bâton, rayon du cercle (en pixels)
  var heure = 7, marques = [];

  // Position de la pointe de l'ombre (est = x, nord = y), en pixels, pour une heure solaire
  function ombre(hh) {
    var H = (hh - 12) * 15 * DEG;
    var E = -Math.cos(DEC) * Math.sin(H);
    var N = Math.sin(DEC) * Math.cos(LAT) - Math.cos(DEC) * Math.cos(H) * Math.sin(LAT);
    var U = Math.sin(DEC) * Math.sin(LAT) + Math.cos(DEC) * Math.cos(H) * Math.cos(LAT);
    return { x: CX - E / U * HB, y: CY + N / U * HB };
  }
  function longueur(p) { return Math.sqrt((p.x - CX) * (p.x - CX) + (p.y - CY) * (p.y - CY)); }
  function texteHeure(hh) {
    var h = Math.floor(hh), m = Math.round((hh - h) * 60);
    if (m === 60) { h++; m = 0; }
    return h + " h " + (m < 10 ? "0" : "") + m;
  }

  function dessineSable() {
    var svg = $("sable");
    vide(svg);
    var p, i, d = "";
    // trajet de la pointe sur la journée
    for (i = 0; i <= 100; i++) {
      p = ombre(7 + i * 0.1);
      d += (i ? "L" : "M") + p.x.toFixed(1) + " " + p.y.toFixed(1);
    }
    el(svg, "path", { d: d, fill: "none", stroke: "#b89a5e", "stroke-width": 2, "stroke-dasharray": "2 6", "stroke-linecap": "round" });
    el(svg, "circle", { cx: CX, cy: CY, r: R, fill: "none", stroke: "#7a5f2c", "stroke-width": 3, "stroke-dasharray": "10 6" });

    // l'ombre
    p = ombre(heure);
    var touche = Math.abs(longueur(p) - R) < 1.5;
    el(svg, "line", { x1: CX, y1: CY, x2: p.x, y2: p.y, stroke: "#4a3b22", "stroke-width": 7, "stroke-linecap": "round", opacity: 0.55 });
    // le bâton vu de dessus
    el(svg, "circle", { cx: CX, cy: CY, r: 7, fill: "#6b4a22", stroke: "#3b2a12", "stroke-width": 2 });
    el(svg, "circle", { cx: p.x, cy: p.y, r: 8, fill: touche ? "#2f8f5b" : "#fff", stroke: touche ? "#2f8f5b" : "#22303c", "stroke-width": 3 });
    el(svg, "text", { x: 12, y: 28, "font-size": 20, "font-weight": 700, fill: "#22303c" }, texteHeure(heure));
    el(svg, "text", { x: 12, y: 50, "font-size": 14, fill: "#5a4a2a" }, "Sol de sable vu de dessus");

    // les marques
    for (i = 0; i < marques.length; i++) {
      var m = marques[i];
      el(svg, "path", { d: "M" + (m.x - 8) + " " + (m.y - 8) + "L" + (m.x + 8) + " " + (m.y + 8) + "M" + (m.x + 8) + " " + (m.y - 8) + "L" + (m.x - 8) + " " + (m.y + 8), stroke: "#e0662f", "stroke-width": 5, "stroke-linecap": "round" });
      el(svg, "text", { x: m.x, y: m.y - 16, "font-size": 15, "font-weight": 700, "text-anchor": "middle", fill: "#b3402a" }, i === 0 ? "matin" : "après-midi");
    }
    if (marques.length === 2) { dessineResultat(svg); }
  }

  function angleEcart() {
    var a = Math.atan2(-(marques[1].y - marques[0].y), marques[1].x - marques[0].x) / DEG;
    if (a > 90) { a -= 180; }
    if (a < -90) { a += 180; }
    return a;
  }

  function dessineResultat(svg) {
    var m1 = marques[0], m2 = marques[1];
    var dx = m2.x - m1.x, dy = m2.y - m1.y, n = Math.sqrt(dx * dx + dy * dy);
    var ux = dx / n, uy = dy / n;
    var mx = (m1.x + m2.x) / 2, my = (m1.y + m2.y) / 2;
    // ligne est-ouest du joueur
    el(svg, "line", { x1: mx - ux * 260, y1: my - uy * 260, x2: mx + ux * 260, y2: my + uy * 260, stroke: "#e0662f", "stroke-width": 3 });
    el(svg, "text", { x: 586, y: my + uy * 260 - 8, "font-size": 15, "font-weight": 700, "text-anchor": "end", fill: "#b3402a" }, "est");
    el(svg, "text", { x: 14, y: my - uy * 260 - 8, "font-size": 15, "font-weight": 700, fill: "#b3402a" }, "ouest");
    // son nord : perpendiculaire, vers le haut
    var vx = -uy, vy = ux;
    if (vy > 0) { vx = -vx; vy = -vy; }
    el(svg, "line", { x1: CX, y1: CY, x2: CX + vx * 180, y2: CY + vy * 180, stroke: "#e0662f", "stroke-width": 4 });
    el(svg, "polygon", { points: (CX + vx * 190) + "," + (CY + vy * 190) + " " + (CX + vx * 168 - vy * 9) + "," + (CY + vy * 168 + vx * 9) + " " + (CX + vx * 168 + vy * 9) + "," + (CY + vy * 168 - vx * 9), fill: "#e0662f" });
    el(svg, "text", { x: CX + vx * 205 - 14, y: CY + vy * 205 + 16, "font-size": 15, "font-weight": 700, "text-anchor": "end", fill: "#b3402a" }, "ton nord");
    // vrai nord
    el(svg, "line", { x1: CX, y1: CY, x2: CX, y2: CY - 195, stroke: "#2f8f5b", "stroke-width": 3, "stroke-dasharray": "8 6" });
    el(svg, "text", { x: CX + 14, y: 38, "font-size": 15, "font-weight": 700, fill: "#2f8f5b" }, "vrai nord");
  }

  function majHeure() {
    $("heure").textContent = texteHeure(heure);
    dessineSable();
  }
  $("curseur").addEventListener("input", function () { heure = parseFloat(this.value); majHeure(); });

  function stopLecture() {
    if (timerLecture) { clearInterval(timerLecture); timerLecture = null; }
    $("btn-lecture").textContent = "▶ Lecture";
  }
  $("btn-lecture").addEventListener("click", function () {
    if (timerLecture) { stopLecture(); return; }
    if (heure >= 16.99) { heure = 7; }
    $("btn-lecture").textContent = "❚❚ Pause";
    timerLecture = setInterval(function () {
      heure += 0.03;
      if (heure >= 17) { heure = 17; stopLecture(); }
      $("curseur").value = heure;
      majHeure();
    }, 40);
  });

  $("btn-marquer").addEventListener("click", function () {
    if (marques.length >= 2) { return; }
    var p = ombre(heure), matin = (marques.length === 0);
    if (matin && heure >= 12) { dire("msg1", "C'est déjà l'après-midi. Recule l'heure pour la marque du matin.", "rate"); return; }
    if (!matin && heure <= 12) { dire("msg1", "Pour la deuxième marque, avance l'heure jusqu'à l'après-midi.", "rate"); return; }
    stopLecture();
    marques.push({ x: p.x, y: p.y, h: heure });
    if (matin) {
      dire("msg1", "Marque du matin posée. Avance l'heure : l'ombre rétrécit à midi, puis rallonge. Marque-la quand elle retouche le cercle.");
    } else {
      finis1();
    }
    dessineSable();
  });

  function finis1() {
    var err = Math.abs(angleEcart());
    var b = $("bilan1");
    b.hidden = false;
    b.className = "encart" + (err < 1 ? " ok" : "");
    var jugement;
    if (err < 0.3) { jugement = "Remarquable : tu es presque aussi précis que les bâtisseurs."; }
    else if (err < 1) { jugement = "Très bien ! Il suffit d'un peu plus de soin pour descendre sous le demi-degré."; }
    else { jugement = "Pas mal, mais l'écart est grand. La pointe de l'ombre doit toucher le cercle aussi bien le matin que l'après-midi : essaie de poser tes marques plus précisément."; }
    b.innerHTML = "<p><strong>Ton nord est décalé de " + (err < 0.01 ? "moins de 0,01" : fr(err, 2)) + " ° par rapport au vrai nord.</strong> " + jugement + "</p>" +
      "<p>La grande pyramide de Khéops, elle, est décalée de 0,06 ° seulement : un seizième de degré.</p>" +
      "<p><em>Attention, c'est une hypothèse.</em> Personne n'a écrit comment ils ont fait. Le bâton et le cercle sont une piste sérieuse, mais d'autres pensent qu'ils ont visé des étoiles du ciel du nord.</p>";
    dire("msg1", err < 1 ? "Bien joué : tu as trouvé le nord !" : "Tu as trouvé le nord, mais pas assez finement.", err < 1 ? "bravo" : "");
  }

  function reset1() {
    marques = []; heure = 7; $("curseur").value = 7;
    $("bilan1").hidden = true;
    dire("msg1", "Fais avancer l'heure. Quand la pointe de l'ombre touche le cercle, clique sur « Marquer ».");
    stopLecture();
    majHeure();
  }
  $("btn-e1-reset").addEventListener("click", reset1);

  /* =====================================================
     ÉTAPE 2 : le seked
     ===================================================== */
  var MANCHES = [
    { nom: "Une pyramide d'essai", base: 200, h: 100, txt: "7" },
    { nom: "La grande pyramide de Khéops", base: 440, h: 280, txt: "5 ½" },
    { nom: "Une pyramide plus raide", base: 280, h: 200, txt: "4,9" },
    { nom: "Problème 56 du papyrus Rhind", base: 360, h: 250, txt: "5 1/25" }
  ];
  var manche = 0, reussi2 = false;

  function sekedVrai(m) { return (m.base / 2) / m.h * 7; }

  function lireNombre(s) {
    s = s.trim().replace(",", ".");
    var m = s.match(/^(\d+)\s+(\d+)\/(\d+)$/);
    if (m) { return parseFloat(m[1]) + parseFloat(m[2]) / parseFloat(m[3]); }
    m = s.match(/^(\d+)\/(\d+)$/);
    if (m) { return parseFloat(m[1]) / parseFloat(m[2]); }
    s = s.replace("½", ".5");
    if (/^\d+(\.\d+)?$/.test(s)) { return parseFloat(s); }
    return NaN;
  }

  function lance2() {
    var m = MANCHES[manche];
    $("p-num").textContent = manche + 1;
    $("p-total").textContent = MANCHES.length;
    $("p-donnee").textContent = m.nom + " : base " + m.base + " coudées, hauteur voulue " + m.h + " coudées.";
    $("p-seked").value = "";
    $("p-aide").hidden = true;
    $("persp-bloc").hidden = true;
    $("btn-p-suite").hidden = true;
    $("bilan2").textContent = ""; $("bilan2").className = "bilan";
    $("btn-construire").disabled = false;
    reussi2 = false;
    dire("msg2", "Calcule le seked, tape-le, puis clique sur « Construire ».");
    dessineProfil(m, 0, 0, null);
  }

  $("btn-aide").addEventListener("click", function () {
    var m = MANCHES[manche], dm = m.base / 2, q = dm / m.h;
    var a = $("p-aide");
    a.hidden = false;
    a.innerHTML = "<p><strong>1.</strong> Demi-base : " + m.base + " ÷ 2 = " + dm + " coudées.</p>" +
      "<p><strong>2.</strong> On divise par la hauteur : " + dm + " ÷ " + m.h + " = " + fr(q, 3) + " coudée de recul pour chaque coudée montée.</p>" +
      "<p><strong>3.</strong> On passe en palmes (× 7) : " + fr(q, 3) + " × 7 = " + fr(q * 7, 3) + " palmes.</p>";
  });

  // Dessin de profil. nbCouches = nombre de couches déjà posées, H = hauteur où se rejoignent les faces
  var K = 10; // une couche = 10 coudées de haut (pour que le dessin reste lisible)
  function echelle(m) { return Math.min(520 / m.base, 290 / (1.25 * m.h)); }

  function dessineProfil(m, nbCouches, sek, Hcap) {
    var svg = $("profil"), sc = echelle(m), sol = 330, cx = 300, i;
    vide(svg);
    el(svg, "rect", { x: 0, y: sol, width: 600, height: 30, fill: "#ecdcb0" });
    // la pyramide voulue (fantôme)
    el(svg, "polygon", { points: (cx - m.base / 2 * sc) + "," + sol + " " + cx + "," + (sol - m.h * sc) + " " + (cx + m.base / 2 * sc) + "," + sol, fill: "none", stroke: "#e0662f", "stroke-width": 2, "stroke-dasharray": "6 5" });
    el(svg, "line", { x1: cx - 40, y1: sol - m.h * sc, x2: 590, y2: sol - m.h * sc, stroke: "#e0662f", "stroke-width": 1.5, "stroke-dasharray": "3 4" });
    el(svg, "text", { x: 590, y: sol - m.h * sc - 6, "font-size": 14, "text-anchor": "end", fill: "#b3402a" }, "hauteur voulue : " + m.h + " coudées");
    el(svg, "text", { x: cx, y: sol + 22, "font-size": 14, "text-anchor": "middle", fill: "#22303c" }, "base : " + m.base + " coudées");
    // les couches posées
    for (i = 0; i < nbCouches; i++) {
      var yb = i * K, yt = Math.min((i + 1) * K, Hcap);
      var hb = m.base / 2 - yb * sek / 7, ht = m.base / 2 - yt * sek / 7;
      if (ht < 0) { ht = 0; }
      el(svg, "polygon", {
        points: (cx - hb * sc) + "," + (sol - yb * sc) + " " + (cx + hb * sc) + "," + (sol - yb * sc) + " " + (cx + ht * sc) + "," + (sol - yt * sc) + " " + (cx - ht * sc) + "," + (sol - yt * sc),
        fill: i % 2 ? "#d9bf86" : "#e6d09b", stroke: "#8a6d34", "stroke-width": 1
      });
    }
    if (nbCouches > 0) {
      var yh = Math.min(nbCouches * K, Hcap);
      // petit ouvrier en haut
      el(svg, "circle", { cx: cx, cy: sol - yh * sc - 12, r: 4, fill: "#22303c" });
      el(svg, "line", { x1: cx, y1: sol - yh * sc - 8, x2: cx, y2: sol - yh * sc, stroke: "#22303c", "stroke-width": 3 });
    }
  }

  $("btn-construire").addEventListener("click", function () {
    if (reussi2) { return; }
    var m = MANCHES[manche], s = lireNombre($("p-seked").value);
    if (isNaN(s) || s < 1 || s > 20) { dire("msg2", "Tape un nombre de palmes entre 1 et 20, par exemple 5,5.", "rate"); return; }
    var H = 3.5 * m.base / s;                // hauteur où les deux faces se rejoignent
    var Hcap = Math.min(H, 1.25 * m.h);      // on arrête le dessin plus haut
    var n = Math.ceil(Hcap / K), i = 0;
    $("btn-construire").disabled = true;
    $("persp-bloc").hidden = true;
    dire("msg2", "Les ouvriers posent les assises…");
    timerBuild = setInterval(function () {
      i++;
      dessineProfil(m, i, s, Hcap);
      if (i >= n) {
        clearInterval(timerBuild); timerBuild = null;
        $("btn-construire").disabled = false;
        finis2(m, s, H, Hcap);
      }
    }, 60);
  });

  function finis2(m, s, H, Hcap) {
    var ecart = H - m.h, tol = 0.006 * m.h;
    dessinePersp(m, Hcap);
    if (Math.abs(ecart) <= tol) {
      reussi2 = true;
      var vrai = sekedVrai(m);
      dire("msg2", "Bravo ! Les deux faces se rejoignent pile à " + m.h + " coudées. Le seked des scribes : " + m.txt + " palmes" + (Math.abs(vrai - s) > 0.001 ? " (" + fr(vrai, 3) + " exactement)." : "."), "bravo");
      if (manche < MANCHES.length - 1) { $("btn-p-suite").hidden = false; $("btn-p-suite").textContent = "Pyramide suivante"; }
      else { $("bilan2").textContent = "Tu as bâti les 4 pyramides. Un scribe n'aurait pas fait mieux !"; $("bilan2").className = "bilan bravo"; $("btn-p-suite").hidden = false; $("btn-p-suite").textContent = "Recommencer"; }
    } else if (ecart > 0) {
      dire("msg2", "Seked trop petit : les faces sont trop raides et la pointe monte trop haut. Elle atteindrait " + fr(H, 1) + " coudées, soit " + fr(ecart, 1) + " coudées de trop. Essaie un seked plus grand.", "rate");
    } else {
      dire("msg2", "Seked trop grand : les faces sont trop couchées et se rejoignent trop tôt, à " + fr(H, 1) + " coudées. Il manque " + fr(-ecart, 1) + " coudées de hauteur. Essaie un seked plus petit.", "rate");
    }
  }

  // Petite vue en perspective (cavalière), vue de face et de côté
  function dessinePersp(m, Hc) {
    $("persp-bloc").hidden = false;
    var svg = $("persp"), b = m.base, sc = Math.min(250 / (1.5 * b), 150 / (Hc + 0.35 * b)), sol = 185, ox = 150 - 0.75 * b * sc;
    vide(svg);
    function P(x, y, z) { return (ox + (x + b / 2 + 0.5 * (z + b / 2)) * sc).toFixed(1) + "," + (sol - (y + 0.35 * (z + b / 2)) * sc).toFixed(1); }
    var A = P(-b / 2, 0, -b / 2), B = P(b / 2, 0, -b / 2), D = P(-b / 2, 0, b / 2), T = P(0, Hc, 0), C = P(b / 2, 0, b / 2);
    el(svg, "polygon", { points: [A, B, C, D].join(" "), fill: "#ecdcb0", stroke: "none" });
    el(svg, "polygon", { points: [B, C, T].join(" "), fill: "#c9ad6f", stroke: "#8a6d34", "stroke-width": 1.5, "stroke-linejoin": "round" });
    el(svg, "polygon", { points: [A, B, T].join(" "), fill: "#e8d29c", stroke: "#8a6d34", "stroke-width": 1.5, "stroke-linejoin": "round" });
  }

  $("btn-p-suite").addEventListener("click", function () {
    manche = (manche + 1) % MANCHES.length;
    lance2();
  });

  /* =====================================================
     ÉTAPE 3 : la multiplication égyptienne
     ===================================================== */
  var NB_PAIES = 4, paie = 0, n3 = 0, p3 = 0, lignes = [], fini3 = false, dejaVus = [];

  function alea(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }

  function lance3() {
    do { n3 = alea(5, 30); } while (dejaVus.indexOf(n3) >= 0 || n3 === 8 || n3 === 16);
    dejaVus.push(n3);
    p3 = alea(12, 48);
    lignes = [{ g: 1, d: p3, c: false }];
    fini3 = false;
    $("m-num").textContent = paie + 1;
    $("m-total").textContent = NB_PAIES;
    $("m-donnee").textContent = n3 + " équipes à payer, " + p3 + " pains pour chacune. Combien de pains en tout ?";
    $("binaire").hidden = true;
    $("btn-m-suite").hidden = true;
    $("btn-doubler").disabled = false; $("btn-verifier").disabled = false;
    $("bilan3").textContent = ""; $("bilan3").className = "bilan";
    dire("msg3", "Clique sur « Doubler » pour ajouter des lignes, puis coche celles dont la colonne de gauche s'additionne à " + n3 + ".");
    rend3();
  }

  function rend3() {
    var tb = $("m-lignes"), i, somG = 0, somD = 0, gs = [], ds = [];
    while (tb.firstChild) { tb.removeChild(tb.firstChild); }
    lignes.forEach(function (l, idx) {
      var tr = document.createElement("tr"), td, b;
      if (l.c) { tr.className = "coche" + (fini3 ? " juste" : ""); somG += l.g; somD += l.d; gs.push(l.g); ds.push(l.d); }
      td = document.createElement("td"); td.textContent = l.g; tr.appendChild(td);
      td = document.createElement("td"); td.textContent = l.d; tr.appendChild(td);
      td = document.createElement("td"); b = document.createElement("button");
      b.textContent = l.c ? "✓" : "";
      b.setAttribute("aria-label", "Cocher la ligne " + l.g);
      b.disabled = fini3;
      b.addEventListener("click", function () { lignes[idx].c = !lignes[idx].c; rend3(); });
      td.appendChild(b); tr.appendChild(td);
      tb.appendChild(tr);
    });
    if (!gs.length) { $("m-somme").textContent = "Aucune ligne cochée."; }
    else {
      $("m-somme").textContent = "Équipes : " + gs.join(" + ") + " = " + somG + "   |   Pains : " + ds.join(" + ") + " = " + somD;
    }
  }

  $("btn-doubler").addEventListener("click", function () {
    var der = lignes[lignes.length - 1], g = der.g * 2;
    if (g > n3) { dire("msg3", "Si on double encore, on arrive à " + g + ", plus que " + n3 + ". On s'arrête là : coche les lignes utiles.", "rate"); return; }
    lignes.push({ g: g, d: der.d * 2, c: false });
    dire("msg3", "");
    rend3();
  });

  $("btn-verifier").addEventListener("click", function () {
    var somG = 0, somD = 0, i;
    for (i = 0; i < lignes.length; i++) { if (lignes[i].c) { somG += lignes[i].g; somD += lignes[i].d; } }
    var der = lignes[lignes.length - 1];
    if (somG === n3) {
      fini3 = true;
      rend3();
      dire("msg3", "Bravo ! " + n3 + " × " + p3 + " = " + somD + " pains. Vérification : " + n3 + " × " + p3 + " = " + (n3 * p3) + ". ✓", "bravo");
      $("btn-doubler").disabled = true; $("btn-verifier").disabled = true;
      montreBinaire();
      if (paie < NB_PAIES - 1) { $("btn-m-suite").hidden = false; $("btn-m-suite").textContent = "Paie suivante"; }
      else { $("bilan3").textContent = "Les " + NB_PAIES + " paies sont faites. Les ouvriers sont contents !"; $("bilan3").className = "bilan bravo"; $("btn-m-suite").hidden = false; $("btn-m-suite").textContent = "Rejouer"; }
    } else if (somG === 0) {
      dire("msg3", "Coche d'abord des lignes : celles de gauche qui s'additionnent pour faire " + n3 + ".", "rate");
    } else if (somG > n3) {
      dire("msg3", "Tes lignes cochées font " + somG + " : c'est trop, il en faut " + n3 + ". Retire une ligne.", "rate");
    } else if (der.g * 2 <= n3) {
      dire("msg3", "Tes lignes cochées font " + somG + ", il en faut " + n3 + ". Il manque aussi des lignes : double encore (la suivante serait " + (der.g * 2) + ").", "rate");
    } else {
      dire("msg3", "Tes lignes cochées font " + somG + ", il en faut " + n3 + ". Il manque " + (n3 - somG) + ". Essaie une autre combinaison.", "rate");
    }
  });

  function montreBinaire() {
    var i, utiles = [], bits = "", b = $("binaire");
    for (i = lignes.length - 1; i >= 0; i--) {
      bits += lignes[i].c ? "1" : "0";
      if (lignes[i].c) { utiles.push(lignes[i].g); }
    }
    b.hidden = false;
    b.className = "encart ok";
    b.innerHTML = "<p><strong>C'est du binaire !</strong> " + n3 + " = " + utiles.join(" + ") + ". Note 1 pour une ligne cochée et 0 pour une ligne non cochée, de la plus grande ligne à la plus petite : tu lis <strong>" + bits + "</strong>.</p>" +
      "<p>C'est " + n3 + " écrit en base 2, comme dans les ordinateurs. Chaque ligne vaut le double de la précédente (1, 2, 4, 8, 16…), exactement comme les chiffres d'un nombre binaire.</p>";
  }

  $("btn-m-suite").addEventListener("click", function () {
    paie++;
    if (paie >= NB_PAIES) { paie = 0; dejaVus = []; }
    lance3();
  });

  /* ---------- Démarrage ---------- */
  reset1();
  lance2();
  lance3();
})();
