(function () {
  "use strict";
  // L et H impairs ; ouvertures = murs cassés en plus (plusieurs routes) ; vue = rayon du brouillard (0 = pas de brouillard)
  var NIVEAUX = {
    facile:    { L: 15, H: 11, ouvertures: 5,  vue: 0 },
    moyen:     { L: 25, H: 17, ouvertures: 18, vue: 0 },
    difficile: { L: 31, H: 21, ouvertures: 30, vue: 2 }
  };
  var L, H, niv;
  var DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  var elLab = document.getElementById("labyrinthe");
  var elPas = document.getElementById("nb-pas");
  var elMsg = document.getElementById("message");
  var elExpl = document.getElementById("explication");
  var btnEncre = document.getElementById("btn-encre");
  var elVitesse = document.getElementById("vitesse");
  var elMurs = document.getElementById("case-murs");
  var elNiveau = document.getElementById("niveau");
  var vu = {};         // cases déjà aperçues (brouillard)

  var base = null;     // labyrinthe d'origine (0 = libre, 1 = mur)
  var grille = null;   // labyrinthe courant (avec murs posés)
  var cases = [];      // éléments DOM, index y*L+x
  var chemin = [];     // chemin du joueur : [[x,y], ...]
  var etat = "jeu";    // jeu | encre | fini
  var minuteur = null;
  var pasJoueur = null;

  function idx(x, y) { return y * L + x; }
  function dedans(x, y) { return x >= 0 && y >= 0 && x < L && y < H; }
  function aleat(n) { return Math.floor(Math.random() * n); }

  /* ---------- génération ---------- */
  function generer() {
    var g = [], x, y;
    for (y = 0; y < H; y++) { g.push([]); for (x = 0; x < L; x++) g[y].push(1); }
    // backtracking (avec une pile) sur les cases aux coordonnées paires
    var pile = [[0, 0]];
    g[0][0] = 0;
    while (pile.length) {
      var c = pile[pile.length - 1], vois = [];
      DIRS.forEach(function (d) {
        var nx = c[0] + d[0] * 2, ny = c[1] + d[1] * 2;
        if (dedans(nx, ny) && g[ny][nx] === 1) vois.push(d);
      });
      if (!vois.length) { pile.pop(); continue; }
      var d = vois[aleat(vois.length)];
      g[c[1] + d[1]][c[0] + d[0]] = 0;
      g[c[1] + d[1] * 2][c[0] + d[0] * 2] = 0;
      pile.push([c[0] + d[0] * 2, c[1] + d[1] * 2]);
    }
    // ouvrir des murs entre deux cases libres : plusieurs chemins possibles
    var murs = [];
    for (y = 0; y < H; y++) for (x = 0; x < L; x++) {
      if (g[y][x] !== 1) continue;
      if (x % 2 === 1 && y % 2 === 0) murs.push([x, y]);
      else if (x % 2 === 0 && y % 2 === 1) murs.push([x, y]);
    }
    for (var k = 0; k < niv.ouvertures && murs.length; k++) {
      var m = murs.splice(aleat(murs.length), 1)[0];
      g[m[1]][m[0]] = 0;
    }
    return g;
  }

  function copie(g) { return g.map(function (l) { return l.slice(); }); }

  /* ---------- parcours en largeur, par vagues ---------- */
  function largeur(g) {
    var dist = {}, vagues = [[[0, 0]]];
    dist[idx(0, 0)] = 0;
    var fin = idx(L - 1, H - 1);
    while (dist[fin] === undefined) {
      var suiv = [], cur = vagues[vagues.length - 1];
      cur.forEach(function (c) {
        DIRS.forEach(function (d) {
          var nx = c[0] + d[0], ny = c[1] + d[1];
          if (dedans(nx, ny) && g[ny][nx] === 0 && dist[idx(nx, ny)] === undefined) {
            dist[idx(nx, ny)] = vagues.length;
            suiv.push([nx, ny]);
          }
        });
      });
      if (!suiv.length) break;
      vagues.push(suiv);
    }
    return { dist: dist, vagues: vagues, trouve: dist[fin] !== undefined };
  }

  /* ---------- affichage ---------- */
  function construire() {
    niv = NIVEAUX[elNiveau.value];
    L = niv.L; H = niv.H;
    elLab.style.gridTemplateColumns = "repeat(" + L + ", minmax(0, 1fr))";
    elLab.dataset.niveau = elNiveau.value;
    document.getElementById("consigne").innerHTML = "<strong>À toi :</strong> clique sur les cases voisines (ou utilise les flèches) pour tracer ton chemin depuis D." +
      (niv.vue ? "<br><strong>Brouillard :</strong> tu ne vois que ce qui est autour de toi. Souviens-toi des impasses !" : "");
    elLab.innerHTML = "";
    cases = [];
    for (var y = 0; y < H; y++) for (var x = 0; x < L; x++) {
      var c = document.createElement("div");
      c.className = "case";
      c.dataset.x = x; c.dataset.y = y;
      elLab.appendChild(c);
      cases.push(c);
    }
  }

  function dessiner() {
    for (var y = 0; y < H; y++) for (var x = 0; x < L; x++) {
      var c = cases[idx(x, y)];
      c.className = "case";
      c.textContent = "";
      c.style.background = "";
      c.style.color = "";
      if (grille[y][x] === 1) c.classList.add("mur");
      else if (etat === "jeu") c.classList.add("libre");
    }
    cases[0].classList.add("depart"); cases[0].textContent = "D";
    cases[idx(L - 1, H - 1)].classList.add("arrivee"); cases[idx(L - 1, H - 1)].textContent = "A";
    marquerJoueur();
  }

  function marquerJoueur() {
    cases.forEach(function (c) { c.classList.remove("joueur"); });
    chemin.forEach(function (p) { cases[idx(p[0], p[1])].classList.add("joueur"); });
    elPas.textContent = chemin.length - 1;
    brouillard();
  }

  // Brouillard : on ne voit que les cases proches de son chemin (et l'arrivée)
  function brouillard() {
    if (!niv.vue || etat !== "jeu") return;
    var r = niv.vue, der = chemin[chemin.length - 1];
    for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
      if (dedans(der[0] + dx, der[1] + dy)) vu[idx(der[0] + dx, der[1] + dy)] = true;
    }
    vu[idx(L - 1, H - 1)] = true;
    cases.forEach(function (c, i) { c.classList.toggle("cache", !vu[i]); });
  }

  function dire(texte, bravo) {
    elExpl.textContent = texte;
    elExpl.classList.toggle("bravo", !!bravo);
  }

  /* ---------- étape 1 : le joueur ---------- */
  function arrive() {
    var d = chemin[chemin.length - 1];
    return d[0] === L - 1 && d[1] === H - 1;
  }

  function jouerVers(x, y) {
    if (etat !== "jeu" || !dedans(x, y)) return;
    var der = chemin[chemin.length - 1];
    if (chemin.length > 1) {
      var av = chemin[chemin.length - 2];
      if (av[0] === x && av[1] === y) { chemin.pop(); majJoueur(); return; }
    }
    if (arrive()) return;
    if (Math.abs(der[0] - x) + Math.abs(der[1] - y) !== 1) return;
    if (grille[y][x] === 1) return;
    for (var i = 0; i < chemin.length; i++) if (chemin[i][0] === x && chemin[i][1] === y) return;
    chemin.push([x, y]);
    majJoueur();
  }

  function majJoueur() {
    marquerJoueur();
    if (arrive()) {
      pasJoueur = chemin.length - 1;
      dire("Tu es arrivé en " + pasJoueur + " pas. Voyons si l'encre trouve plus court…");
    } else {
      pasJoueur = null;
      dire("");
    }
  }

  /* ---------- étape 2 : l'encre ---------- */
  function couleur(d, max) {
    var t = max > 0 ? Math.min(d / max, 1) : 0;
    var l = 28 + t * 56;
    return { fond: "hsl(250, 62%, " + l + "%)", clair: l > 58 };
  }

  function lancerEncre() {
    if (etat !== "jeu") return;
    etat = "encre";
    var voulu = pasJoueur;
    btnEncre.disabled = true;
    elMurs.disabled = true;
    cases.forEach(function (c) { c.classList.remove("libre", "cache"); });
    var res = largeur(grille);
    var delai = Number(elVitesse.value) * 15 / L; // grand labyrinthe = vagues plus rapides
    var fin = idx(L - 1, H - 1);
    var max = res.trouve ? res.dist[fin] : res.vagues.length - 1;
    var n = 0;

    function vague() {
      var v = res.vagues[n];
      v.forEach(function (p) {
        var c = cases[idx(p[0], p[1])], col = couleur(n, max);
        c.classList.add("encre");
        c.style.background = col.fond;
        if (col.clair) c.style.color = "#22303c";
        if (!(p[0] === 0 && p[1] === 0) && idx(p[0], p[1]) !== fin) c.textContent = n;
      });
      if (n === 0) dire("Vague 0 : l'encre tombe sur le départ.");
      else dire("Vague " + n + " : l'encre touche " + v.length + " nouvelle" + (v.length > 1 ? "s" : "") + " case" + (v.length > 1 ? "s" : "") + ".");
      if (res.trouve && res.dist[fin] === n) {
        minuteur = setTimeout(function () { remonter(res, voulu, delai); }, delai * 2);
        return;
      }
      n++;
      if (n >= res.vagues.length) { finSansChemin(); return; }
      minuteur = setTimeout(vague, delai);
    }
    vague();
  }

  function finSansChemin() {
    etat = "fini";
    dire("L'encre a tout rempli sans trouver l'arrivée : pas de chemin !");
    elMsg.textContent = "Pas de chemin possible";
    elMsg.classList.remove("gagne");
  }

  function remonter(res, voulu, delai) {
    dire("L'encre a touché l'arrivée ! On remonte les numéros à l'envers.");
    var cur = [L - 1, H - 1], d = res.dist[idx(cur[0], cur[1])], total = d;
    function pas() {
      cases[idx(cur[0], cur[1])].classList.add("chemin-court");
      if (d === 0) { bilan(total, voulu); return; }
      for (var i = 0; i < 4; i++) {
        var nx = cur[0] + DIRS[i][0], ny = cur[1] + DIRS[i][1];
        if (dedans(nx, ny) && res.dist[idx(nx, ny)] === d - 1) { cur = [nx, ny]; d--; break; }
      }
      minuteur = setTimeout(pas, delai / 2);
    }
    pas();
  }

  function bilan(y, voulu) {
    etat = "fini";
    var t = "Le plus court chemin fait " + y + " pas.";
    if (voulu !== null) {
      if (voulu === y) t += " Bravo, tu as trouvé aussi court que l'encre !";
      else t += " Tu as fait " + (voulu - y) + " pas de trop (toi : " + voulu + ").";
    }
    elMsg.textContent = "Plus court chemin : " + y + " pas";
    elMsg.classList.add("gagne");
    dire(t, voulu === y);
  }

  /* ---------- remises à zéro ---------- */
  function reinit() {
    clearTimeout(minuteur);
    etat = "jeu";
    grille = copie(base);
    chemin = [[0, 0]];
    vu = {};
    pasJoueur = null;
    btnEncre.disabled = false;
    elMurs.disabled = false;
    elMsg.innerHTML = "Pas : <strong id=\"nb-pas\">0</strong>";
    elMsg.classList.remove("gagne");
    elPas = document.getElementById("nb-pas");
    dire("");
    dessiner();
  }

  function nouveau() {
    base = generer();
    reinit();
  }

  /* ---------- événements ---------- */
  elLab.addEventListener("click", function (e) {
    var c = e.target.closest(".case");
    if (!c || etat !== "jeu" || c.classList.contains("cache")) return;
    var x = Number(c.dataset.x), y = Number(c.dataset.y);
    if (elMurs.checked) {
      if ((x === 0 && y === 0) || (x === L - 1 && y === H - 1)) return;
      grille[y][x] = grille[y][x] === 1 ? 0 : 1;
      chemin = [[0, 0]];
      pasJoueur = null;
      dire("");
      dessiner();
      return;
    }
    jouerVers(x, y);
  });

  document.addEventListener("keydown", function (e) {
    var d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key];
    if (!d || etat !== "jeu") return;
    if (e.target && e.target.tagName === "SELECT") return;
    e.preventDefault();
    var der = chemin[chemin.length - 1];
    jouerVers(der[0] + d[0], der[1] + d[1]);
  });

  btnEncre.addEventListener("click", lancerEncre);
  document.getElementById("btn-recommencer").addEventListener("click", reinit);
  document.getElementById("btn-nouveau").addEventListener("click", nouveau);
  elNiveau.addEventListener("change", function () { clearTimeout(minuteur); construire(); nouveau(); });

  construire();
  nouveau();
})();
