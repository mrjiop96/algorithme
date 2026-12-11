(function () {
  "use strict";
  var TP = 128;            // pixels d'une tuile (calcul)
  var BASE = 256;          // pixels affichés d'une tuile au niveau entier (zoom z = niveau)
  var NIV_MAX = 15;
  var SEA = 0.5;
  var NIVEAUX = {
    facile:    { cible: 6,  boussole: true },
    moyen:     { cible: 9,  boussole: false },
    difficile: { cible: 12, boussole: false }
  };

  var cv = document.getElementById("carte");
  var ctx = cv.getContext("2d");
  var elNiveau = document.getElementById("niveau");
  var elConsigne = document.getElementById("consigne");
  var elMsg = document.getElementById("message");
  var elChNiv = document.getElementById("ch-niveau");
  var elChTuiles = document.getElementById("ch-tuiles");
  var elChTout = document.getElementById("ch-tout");
  var elChToutTxt = document.getElementById("ch-tout-txt");
  var elTuiles = document.getElementById("case-tuiles");
  var btnIndice = document.getElementById("btn-indice");

  var seed = 1;
  var W = 800, Ht = 440, dpr = 1;
  var cx = 0.5, cy = 0.5, z = 0.9, zt = 0.9;   // centre (monde 0..1), zoom courant et visé
  var anc = { wx: 0.5, wy: 0.5, sx: 400, sy: 220 };
  var cache = new Map();
  var file = [];
  var totalGeneres = 0;
  var sale = true;
  var voirTuiles = false;
  var perf = [];

  var cible = null, niv = NIVEAUX.moyen, etat = "jeu", debut = 0, fin = 0, nbIndices = 0, hintTexte = "";

  /* ---------- bruit fractal déterministe ---------- */
  function hash(ix, iy, s) {
    var h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(s, 1274126177)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function vn(x, y, s) {
    var ix = Math.floor(x), iy = Math.floor(y);
    var fx = x - ix, fy = y - iy;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    var a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  function hauteur(x, y, oct) {
    var f = 0, freq = 4, amp = 1;
    for (var k = 0; k < oct; k++) {
      f += amp * (vn(x * freq, y * freq, seed * 31 + k) - 0.5);
      freq *= 2;
      amp *= k < 4 ? 0.5 : 0.6;
    }
    var dx = x - 0.5, dy = y - 0.5;
    return 0.5 + f * 0.85 + 0.12 - 0.9 * (dx * dx + dy * dy);
  }
  function humidite(x, y) {
    return vn(x * 6, y * 6, seed * 17 + 101) * 0.65 + vn(x * 24, y * 24, seed * 17 + 102) * 0.35;
  }
  function octaves(niveau) {
    return Math.max(4, Math.min(24, Math.floor(Math.log(TP * Math.pow(2, niveau) / 6) / Math.LN2) + 1));
  }

  /* ---------- palette ---------- */
  function mel(a, b, t) {
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }
  var C_PROF = [14, 48, 100], C_MER = [44, 124, 184], C_PLAGE = [234, 220, 160],
      C_PLAINE = [138, 184, 84], C_PRAIRIE = [170, 196, 96], C_FORET = [38, 98, 52],
      C_ROCHE = [128, 120, 110], C_NEIGE = [246, 248, 250];
  function couleur(h, m, ombre, grain) {
    var t = h - SEA, c;
    if (t < 0) {
      c = mel(C_PROF, C_MER, (t + 0.22) / 0.22);
    } else if (t < 0.02) {
      c = C_PLAGE;
    } else if (t < 0.2) {
      var veg = mel(C_PRAIRIE, C_PLAINE, (m - 0.35) / 0.15);
      c = mel(veg, C_FORET, (m - 0.5) / 0.12);
      c = mel(C_PLAGE, c, (t - 0.02) / 0.03);
    } else if (t < 0.3) {
      c = mel(C_FORET, C_ROCHE, (t - 0.2) / 0.05);
    } else {
      c = mel(C_ROCHE, C_NEIGE, (t - 0.3) / 0.05);
    }
    var k = t < 0 ? 1 + grain * 0.03 : 1 + ombre + grain * 0.05;
    return [c[0] * k, c[1] * k, c[2] * k];
  }

  /* ---------- tuiles ---------- */
  function cle(l, x, y) { return l + "/" + x + "/" + y; }

  function genererTuile(l, tx, ty) {
    var t0 = performance.now();
    var n = Math.pow(2, -l), pas = n / TP, oct = octaves(l);
    var N = TP + 1, hs = new Float32Array(N * N);
    var x0 = tx * n, y0 = ty * n;
    for (var j = 0; j < N; j++) {
      for (var i = 0; i < N; i++) hs[j * N + i] = hauteur(x0 + i * pas, y0 + j * pas, oct);
    }
    var cvT = document.createElement("canvas");
    cvT.width = cvT.height = TP;
    var c2 = cvT.getContext("2d");
    var img = c2.createImageData(TP, TP), d = img.data;
    for (var py = 0; py < TP; py++) {
      for (var px = 0; px < TP; px++) {
        var h = hs[py * N + px];
        var ombre = (h - hs[(py + 1) * N + px + 1]) / pas * 0.0025;
        ombre = ombre < -0.12 ? -0.12 : ombre > 0.12 ? 0.12 : ombre;
        var wx = x0 + px * pas, wy = y0 + py * pas;
        var grain = hash(Math.floor(wx / pas * 0.5), Math.floor(wy / pas * 0.5), seed + 7 + l) - 0.5;
        var c = couleur(h, humidite(wx, wy), ombre, grain);
        var o = (py * TP + px) * 4;
        d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
      }
    }
    c2.putImageData(img, 0, 0);
    totalGeneres++;
    cvT._ms = performance.now() - t0;
    return cvT;
  }

  function demander(l, x, y) {
    var k = cle(l, x, y);
    for (var i = 0; i < file.length; i++) if (file[i].k === k) return;
    file.push({ k: k, l: l, x: x, y: y });
  }

  function ancetre(l, x, y) {
    while (l > 0) {
      l--; x >>= 1; y >>= 1;
      var c = cache.get(cle(l, x, y));
      if (c) return { c: c, l: l, x: x, y: y };
    }
    return null;
  }

  function traiterFile(budget, centre) {
    if (!file.length) return false;
    file.sort(function (a, b) {
      if (a.l !== b.l) return a.l - b.l;
      var da = Math.abs((a.x + 0.5) * Math.pow(2, -a.l) - centre.x) + Math.abs((a.y + 0.5) * Math.pow(2, -a.l) - centre.y);
      var db = Math.abs((b.x + 0.5) * Math.pow(2, -b.l) - centre.x) + Math.abs((b.y + 0.5) * Math.pow(2, -b.l) - centre.y);
      return da - db;
    });
    var t0 = performance.now();
    while (file.length) {
      var e = file.shift();
      if (!cache.has(e.k)) {
        var c = genererTuile(e.l, e.x, e.y);
        c._vu = frameNo;
        cache.set(e.k, c);
      }
      if (performance.now() - t0 > budget) break;
    }
    return true;
  }

  function nettoyer() {
    if (cache.size <= 700) return;
    var arr = [];
    cache.forEach(function (c, k) { arr.push([k, c._vu || 0]); });
    arr.sort(function (a, b) { return a[1] - b[1]; });
    for (var i = 0; i < arr.length - 500; i++) if (arr[i][1] < frameNo - 5) cache.delete(arr[i][0]);
  }

  /* ---------- vue ---------- */
  function echelle() { return BASE * Math.pow(2, z); }
  function versEcran(wx, wy) { var s = echelle(); return [(wx - cx) * s + W / 2, (wy - cy) * s + Ht / 2]; }
  function versMonde(sx, sy) { var s = echelle(); return [(sx - W / 2) / s + cx, (sy - Ht / 2) / s + cy]; }
  function niveauVue() { return Math.max(0, Math.min(NIV_MAX, Math.round(z))); }
  function limiter() {
    cx = Math.max(0, Math.min(1, cx)); cy = Math.max(0, Math.min(1, cy));
    zt = Math.max(0, Math.min(NIV_MAX, zt)); z = Math.max(0, Math.min(NIV_MAX, z));
  }
  function ancrer(sx, sy) { var w = versMonde(sx, sy); anc = { wx: w[0], wy: w[1], sx: sx, sy: sy }; }
  function appliquerAncre() {
    var s = echelle();
    cx = anc.wx - (anc.sx - W / 2) / s; cy = anc.wy - (anc.sy - Ht / 2) / s;
  }
  function zoomVers(nz, sx, sy) {
    zt = Math.max(0, Math.min(NIV_MAX, nz));
    ancrer(sx === undefined ? W / 2 : sx, sy === undefined ? Ht / 2 : sy);
    sale = true;
  }

  /* ---------- dessin ---------- */
  var frameNo = 0;
  function nombreFr(n) {
    if (n >= 1e9) {
      var v = n / 1e9;
      var s = (v < 10 ? v.toFixed(1) : Math.round(v).toString()).replace(".", ",").replace(",0", "");
      return s + (v >= 2 ? " milliards" : " milliard");
    }
    return Math.round(n).toLocaleString("fr-FR");
  }

  function dessiner() {
    var t0 = performance.now();
    frameNo++; file.length = 0;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#0b2a52";
    ctx.fillRect(0, 0, W, Ht);
    var l = niveauVue(), s = echelle(), taille = s / Math.pow(2, l), nb = Math.pow(2, l);
    var m0 = versMonde(0, 0), m1 = versMonde(W, Ht);
    var x0 = Math.max(0, Math.floor(m0[0] * nb)), x1 = Math.min(nb - 1, Math.floor(m1[0] * nb));
    var y0 = Math.max(0, Math.floor(m0[1] * nb)), y1 = Math.min(nb - 1, Math.floor(m1[1] * nb));
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "low";
    var manque = false;
    var visibles = [];
    for (var ty = y0; ty <= y1; ty++) {
      for (var tx = x0; tx <= x1; tx++) {
        var p = versEcran(tx / nb, ty / nb);
        var dx = Math.floor(p[0]), dy = Math.floor(p[1]);
        var dw = Math.ceil(p[0] + taille) - dx, dh = Math.ceil(p[1] + taille) - dy;
        var c = cache.get(cle(l, tx, ty));
        if (c) {
          c._vu = frameNo;
          ctx.drawImage(c, dx, dy, dw, dh);
          visibles.push({ x: dx, y: dy, w: dw, h: dh, ok: true });
        } else {
          manque = true;
          demander(l, tx, ty);
          var a = ancetre(l, tx, ty);
          if (a) {
            a.c._vu = frameNo;
            var d = l - a.l, f = Math.pow(2, d), sz = TP / f;
            ctx.drawImage(a.c, (tx - a.x * f) * sz, (ty - a.y * f) * sz, sz, sz, dx, dy, dw, dh);
          } else {
            demander(0, 0, 0);
          }
          visibles.push({ x: dx, y: dy, w: dw, h: dh, ok: false });
        }
      }
    }
    if (voirTuiles) {
      ctx.lineWidth = 1.5;
      ctx.font = "600 12px 'Segoe UI', sans-serif";
      ctx.textBaseline = "top";
      for (var i = 0; i < visibles.length; i++) {
        var v = visibles[i];
        ctx.strokeStyle = v.ok ? "rgba(255,255,255,.85)" : "rgba(224,102,47,.95)";
        ctx.strokeRect(v.x + .5, v.y + .5, v.w - 1, v.h - 1);
        ctx.fillStyle = "rgba(34,48,60,.75)";
        ctx.fillRect(v.x + 3, v.y + 3, 78, 17);
        ctx.fillStyle = v.ok ? "#fff" : "#ffb48a";
        ctx.fillText("niveau " + l + (v.ok ? "" : " …"), v.x + 7, v.y + 5);
      }
    }
    if (cible && etat !== "x") dessinerCible();
    var traite = traiterFile(manque ? 12 : 0, { x: cx, y: cy });
    if (traite) nettoyer();
    // panneau
    elChNiv.textContent = l;
    elChTuiles.textContent = nombreFr(totalGeneres);
    elChToutTxt.textContent = "Pour tout charger au niveau " + l + " : 4" + sup(l) + " tuiles =";
    elChTout.textContent = nombreFr(Math.pow(4, l));
    perf.push(performance.now() - t0);
    if (perf.length > 300) perf.shift();
    sale = traite || manque;
  }
  function sup(n) {
    var m = "⁰¹²³⁴⁵⁶⁷⁸⁹";
    return String(n).split("").map(function (c) { return m[+c]; }).join("");
  }

  function dessinerCible() {
    var vis = niveauVue() >= niv.cible && (etat === "jeu" || etat === "fini");
    var p = versEcran(cible.x, cible.y);
    if (vis && p[0] > -40 && p[0] < W + 40 && p[1] > -40 && p[1] < Ht + 40) {
      var pul = 1 + 0.08 * Math.sin(performance.now() / 250);
      ctx.save();
      ctx.translate(p[0], p[1]);
      ctx.scale(pul, pul);
      ctx.fillStyle = "rgba(255,255,255,.75)";
      ctx.beginPath(); ctx.arc(0, 0, 22, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = "#22303c"; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = "#f6e7c1"; ctx.fillRect(-9, -2, 18, 12);
      ctx.strokeRect(-9, -2, 18, 12);
      ctx.fillStyle = "#e0662f";
      ctx.beginPath(); ctx.moveTo(-12, -2); ctx.lineTo(0, -13); ctx.lineTo(12, -2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#7a4a2a"; ctx.fillRect(-2.5, 3, 5, 7);
      ctx.restore();
      sale = true; // animation de pulsation
    }
    if (niv.boussole && etat === "jeu") dessinerBoussole(p, vis);
  }

  function dessinerBoussole(p, vis) {
    var dx = cible.x - cx, dy = cible.y - cy, dist = Math.sqrt(dx * dx + dy * dy);
    var chaud = dist < 0.012 ? "brûlant" : dist < 0.04 ? "chaud" : dist < 0.1 ? "tiède" : dist < 0.25 ? "froid" : "glacial";
    var coul = { "brûlant": "#d8341c", chaud: "#e0662f", "tiède": "#c9a227", froid: "#3b82b8", glacial: "#2a5d9c" }[chaud];
    var ang = Math.atan2(dy, dx);
    ctx.save();
    ctx.translate(46, Ht - 46);
    ctx.fillStyle = "rgba(255,255,255,.85)";
    ctx.beginPath(); ctx.arc(0, 0, 34, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = "#22303c"; ctx.lineWidth = 2; ctx.stroke();
    ctx.rotate(ang);
    ctx.fillStyle = coul;
    ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(4, -11); ctx.lineTo(8, 0); ctx.lineTo(4, 11); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.font = "700 14px 'Segoe UI', sans-serif";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(255,255,255,.9)";
    ctx.fillRect(86, Ht - 60, 92, 26);
    ctx.fillStyle = coul;
    ctx.fillText(chaud.charAt(0).toUpperCase() + chaud.slice(1), 94, Ht - 47);
  }

  function boucle() {
    if (z !== zt) {
      var dz = zt - z;
      z = Math.abs(dz) < 0.004 ? zt : z + dz * 0.2;
      appliquerAncre();
      sale = true;
    }
    limiter();
    if (sale) dessiner();
    majMessage();
    requestAnimationFrame(boucle);
  }

  /* ---------- jeu ---------- */
  var dernierMsg = "";
  function formatChrono(ms) {
    var s = Math.floor(ms / 1000);
    return Math.floor(s / 60) + ":" + (s % 60 < 10 ? "0" : "") + (s % 60);
  }
  function majMessage() {
    if (etat === "fini") return;
    var txt = "Chrono " + formatChrono(performance.now() - debut) + " — cherche la maison (visible à partir du niveau " + niv.cible + ")";
    if (txt !== dernierMsg) { elMsg.textContent = txt; dernierMsg = txt; }
  }

  function rng(a) {
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function terrain(x, y) {
    var h = hauteur(x, y, 9) - SEA;
    if (h < 0) return "eau";
    if (h > 0.2) return "montagne";
    return humidite(x, y) > 0.55 ? "foret" : "terre";
  }

  function choisirCible() {
    var r = rng(seed * 7919 + 13), meilleur = null, score = -1;
    for (var i = 0; i < 600; i++) {
      var x = 0.12 + r() * 0.76, y = 0.12 + r() * 0.76;
      var h = hauteur(x, y, 10) - SEA;
      if (h < 0.05 || h > 0.15) continue;
      var eau = 0, mont = 0;
      for (var a = 0; a < 8; a++) {
        var t = terrain(x + Math.cos(a * 0.785) * 0.03, y + Math.sin(a * 0.785) * 0.03);
        if (t === "eau") eau++; else if (t === "montagne") mont++;
      }
      var sc = (eau > 0 && eau < 8 ? 2 : 0) + (mont > 0 ? 1 : 0) + r();
      if (sc > score) { score = sc; meilleur = { x: x, y: y, eau: eau, mont: mont }; }
    }
    if (!meilleur) meilleur = { x: 0.5, y: 0.5, eau: 0, mont: 0 };
    return meilleur;
  }

  function indiceBase() {
    var dx = cible.x - 0.5, dy = cible.y - 0.5;
    var ns = dy < -0.12 ? "nord" : dy > 0.12 ? "sud" : "";
    var eo = dx < -0.12 ? "ouest" : dx > 0.12 ? "est" : "";
    var lieu = ns && eo ? "au " + ns + "-" + eo : ns ? "au " + ns : eo ? "à l'" + eo : "près du centre";
    var t = terrain(cible.x, cible.y);
    var sur = t === "foret" ? "dans une forêt" : t === "montagne" ? "en montagne" : "dans la plaine";
    var pres = [];
    if (cible.eau > 0) pres.push("de l'eau (mer ou lac)");
    if (cible.mont > 0) pres.push("des montagnes");
    return "Elle est " + sur + ", " + lieu + " du monde" + (pres.length ? ", près " + pres.join(" et ") : "") + ".";
  }

  var QUARTS = ["en haut à gauche", "en haut à droite", "en bas à gauche", "en bas à droite"];
  function indiceQuadtree(n) {
    var x = cible.x, y = cible.y, out = [];
    for (var l = 1; l <= n; l++) {
      var qx = x >= 0.5 ? 1 : 0, qy = y >= 0.5 ? 1 : 0;
      out.push("niveau " + l + " : " + QUARTS[qy * 2 + qx]);
      x = x * 2 - qx; y = y * 2 - qy;
    }
    return out.join(" ; ");
  }

  function majConsigne() {
    elConsigne.innerHTML = "Trouve la maison cachée. " + hintTexte +
      (nbIndices ? "<br><small>Cases du quadtree : " + indiceQuadtree(nbIndices) + "</small>" : "");
    btnIndice.disabled = nbIndices >= 5 || etat === "fini";
  }

  function nouvellePartie(nouveauMonde) {
    if (nouveauMonde) seed = 1 + Math.floor(Math.random() * 100000);
    niv = NIVEAUX[elNiveau.value];
    cache.clear(); file.length = 0; totalGeneres = 0;
    cible = choisirCible();
    hintTexte = indiceBase();
    nbIndices = 0; etat = "jeu"; debut = performance.now(); dernierMsg = "";
    elMsg.className = "message";
    cx = 0.5; cy = 0.5; z = zt = 0.9;
    ancrer(W / 2, Ht / 2);
    majConsigne();
    sale = true;
  }

  function clic(sx, sy) {
    if (!cible || niveauVue() < niv.cible) return;
    var p = versEcran(cible.x, cible.y);
    if (Math.hypot(sx - p[0], sy - p[1]) > 28) return;
    if (etat === "fini") return;
    etat = "fini"; fin = performance.now();
    var l = niveauVue();
    elMsg.className = "message gagne";
    elMsg.textContent = "Trouvée en " + formatChrono(fin - debut) + " au niveau " + l + " avec " + nombreFr(totalGeneres) +
      " tuiles chargées, au lieu de " + nombreFr(Math.pow(4, l)) + " pour tout charger !";
    majConsigne();
    sale = true;
  }

  /* ---------- interactions ---------- */
  var ptrs = new Map(), bouge = 0, multi = false, t0clic = 0;
  function pos(e) {
    var r = cv.getBoundingClientRect();
    return [(e.clientX - r.left) * (W / r.width), (e.clientY - r.top) * (Ht / r.height)];
  }
  function milieu() {
    var a = [], sx = 0, sy = 0;
    ptrs.forEach(function (p) { a.push(p); sx += p[0]; sy += p[1]; });
    return { x: sx / a.length, y: sy / a.length, d: a.length > 1 ? Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) : 0 };
  }
  cv.addEventListener("pointerdown", function (e) {
    cv.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, pos(e));
    if (ptrs.size === 1) { bouge = 0; multi = false; t0clic = performance.now(); }
    else multi = true;
    cv.classList.add("glisse");
    zt = z; // stoppe l'animation
    last = milieu();
  });
  var last = null;
  cv.addEventListener("pointermove", function (e) {
    if (!ptrs.has(e.pointerId)) {
      var p0 = pos(e), pc = cible && niveauVue() >= niv.cible ? versEcran(cible.x, cible.y) : null;
      cv.classList.toggle("survol", !!pc && Math.hypot(p0[0] - pc[0], p0[1] - pc[1]) < 28);
      return;
    }
    ptrs.set(e.pointerId, pos(e));
    var m = milieu();
    bouge += Math.abs(m.x - last.x) + Math.abs(m.y - last.y);
    var w = versMonde(last.x, last.y);
    if (m.d && last.d) { z = zt = Math.max(0, Math.min(NIV_MAX, z + Math.log(m.d / last.d) / Math.LN2)); }
    var s = echelle();
    cx = w[0] - (m.x - W / 2) / s; cy = w[1] - (m.y - Ht / 2) / s;
    last = m;
    ancrer(W / 2, Ht / 2);
    sale = true;
  });
  function fini(e) {
    if (!ptrs.has(e.pointerId)) return;
    var p = pos(e), estClic = e.type === "pointerup" && ptrs.size === 1 && !multi && bouge < 8 && performance.now() - t0clic < 600;
    ptrs.delete(e.pointerId);
    if (ptrs.size) last = milieu(); else cv.classList.remove("glisse");
    if (estClic) clic(p[0], p[1]);
  }
  cv.addEventListener("pointerup", fini);
  cv.addEventListener("pointercancel", fini);
  cv.addEventListener("wheel", function (e) {
    e.preventDefault();
    var p = pos(e);
    zoomVers(zt - e.deltaY * 0.0018 * (e.deltaMode === 1 ? 16 : 1), p[0], p[1]);
  }, { passive: false });

  document.getElementById("btn-plus").addEventListener("click", function () { zoomVers(Math.round(zt) + 1); });
  document.getElementById("btn-moins").addEventListener("click", function () { zoomVers(Math.round(zt) - 1); });
  elTuiles.addEventListener("change", function () { voirTuiles = elTuiles.checked; sale = true; });
  btnIndice.addEventListener("click", function () { if (nbIndices < 5) { nbIndices++; majConsigne(); } });
  document.getElementById("btn-nouveau").addEventListener("click", function () { nouvellePartie(true); });
  elNiveau.addEventListener("change", function () { nouvellePartie(false); });

  function redim() {
    var r = cv.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(200, Math.round(r.width)); Ht = Math.max(200, Math.round(r.height));
    cv.width = W * dpr; cv.height = Ht * dpr;
    ancrer(W / 2, Ht / 2);
    sale = true;
  }
  window.addEventListener("resize", redim);

  // Aide au test automatique
  window.zoomTest = {
    aller: function (x, y, nz) { cx = x; cy = y; z = zt = nz; ancrer(W / 2, Ht / 2); sale = true; },
    cible: function () { return cible ? { x: cible.x, y: cible.y, niveau: niv.cible } : null; },
    etat: function () { return { z: z, niveau: niveauVue(), tuiles: totalGeneres, enCache: cache.size, etat: etat, W: W, H: Ht }; },
    cibleEcran: function () { var p = versEcran(cible.x, cible.y); return { x: p[0], y: p[1] }; },
    perf: function () { var a = perf.slice(), s = 0; a.forEach(function (v) { s += v; }); return { moy: s / (a.length || 1), max: Math.max.apply(null, a.concat([0])), n: a.length }; },
    resetPerf: function () { perf.length = 0; },
    vider: function () { var g = 0; while (file.length && g++ < 400) traiterFile(1e9, { x: cx, y: cy }); }
  };

  redim();
  nouvellePartie(true);
  requestAnimationFrame(boucle);
})();
