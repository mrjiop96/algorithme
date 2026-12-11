/* La faute de frappe : la distance d'édition (Levenshtein, 1965) */

/* ============ Calcul (sans rien d'affichage) ============ */

function normaliser(s) {
  return String(s).toLowerCase().replace(/œ/g, "oe").replace(/æ/g, "ae")
    .normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z]/g, "").toUpperCase();
}

/* Voisines sur un clavier AZERTY : positions approximatives des touches */
const RANGS_AZERTY = ["azertyuiop", "qsdfghjklm", "wxcvbn"];
const DECALAGES = [0, 0.3, 0.8];
const POS_TOUCHE = {};
RANGS_AZERTY.forEach(function (rang, r) {
  rang.split("").forEach(function (c, i) { POS_TOUCHE[c.toUpperCase()] = [i + DECALAGES[r], r]; });
});
function voisines(a, b) {
  if (a === b || !POS_TOUCHE[a] || !POS_TOUCHE[b]) return false;
  const dx = POS_TOUCHE[a][0] - POS_TOUCHE[b][0], dy = POS_TOUCHE[a][1] - POS_TOUCHE[b][1];
  return Math.sqrt(dx * dx + dy * dy) < 1.3;
}
function coutSimple(a, b) { return a === b ? 0 : 1; }
function coutDoigt(a, b) { return a === b ? 0 : (voisines(a, b) ? 0.5 : 1); }

/* Le tableau : T[i][j] = distance entre les i premières lettres de a et les j premières de b */
function tableau(a, b, cout) {
  cout = cout || coutSimple;
  const T = [];
  for (let i = 0; i <= a.length; i++) {
    T.push([]);
    for (let j = 0; j <= b.length; j++) {
      if (i === 0) T[i].push(j);
      else if (j === 0) T[i].push(i);
      else T[i].push(Math.min(T[i - 1][j] + 1, T[i][j - 1] + 1, T[i - 1][j - 1] + cout(a[i - 1], b[j - 1])));
    }
  }
  return T;
}
function distance(a, b, cout) { const T = tableau(a, b, cout); return T[a.length][b.length]; }

/* On remonte du coin en bas à droite jusqu'au coin en haut à gauche */
function chemin(T, a, b, cout) {
  cout = cout || coutSimple;
  let i = a.length, j = b.length;
  const ops = [], cases = [[i, j]];
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && T[i][j] === T[i - 1][j - 1] + cout(a[i - 1], b[j - 1])) {
      ops.push({ type: a[i - 1] === b[j - 1] ? "garde" : "change", de: a[i - 1], vers: b[j - 1], voisines: a[i - 1] !== b[j - 1] && voisines(a[i - 1], b[j - 1]) });
      i--; j--;
    } else if (i > 0 && T[i][j] === T[i - 1][j] + 1) {
      ops.push({ type: "enleve", de: a[i - 1] }); i--;
    } else {
      ops.push({ type: "ajoute", vers: b[j - 1] }); j--;
    }
    cases.push([i, j]);
  }
  ops.reverse();
  return { ops: ops, cases: cases };
}

/* Rejoue les retouches sur un tableau de lettres ; renvoie le mot obtenu */
function appliquer(mot, ops) {
  const m = mot.split(""); let p = 0;
  ops.forEach(function (o) {
    if (o.type === "garde") p++;
    else if (o.type === "change") { m[p] = o.vers; p++; }
    else if (o.type === "enleve") m.splice(p, 1);
    else { m.splice(p, 0, o.vers); p++; }
  });
  return m.join("");
}

function nbRetouches(ops) { return ops.filter(function (o) { return o.type !== "garde"; }).length; }

function texteOp(o) {
  if (o.type === "garde") return "garder " + o.de;
  if (o.type === "change") return "changer " + o.de + " en " + o.vers + (o.voisines ? " (touches voisines)" : "");
  if (o.type === "enleve") return "enlever " + o.de;
  return "ajouter " + o.vers;
}

function fmt(x) { return String(x).replace(".", ","); }
function pluriel(n, mot) { return n + " " + mot + (n > 1 ? "s" : ""); }

/* ============ Le dictionnaire ============ */

const MOTS = ("bonjour bonsoir salut merci bonne nuit maison jardin chat chien oiseau poisson cheval vache cochon souris lapin " +
"renard loup ours lion tigre singe girafe éléphant table chaise lit porte fenêtre mur toit cuisine salon chambre école classe " +
"livre cahier stylo crayon papier ordinateur téléphone clavier écran message photo musique film jeu sport football tennis vélo " +
"voiture train avion bateau route rue ville village pays monde terre mer océan montagne rivière forêt arbre fleur herbe soleil " +
"lune étoile ciel nuage pluie neige vent orage chaud froid rouge bleu vert jaune orange noir blanc gris rose violet grand petit " +
"gros mince long court beau joli laid bon mauvais heureux triste content fatigué malade rapide lent facile difficile nouveau " +
"vieux jeune enfant garçon fille homme femme ami famille mère père frère sœur oncle tante pain fromage beurre lait eau jus café " +
"thé gâteau chocolat pomme poire banane fraise cerise tomate carotte salade soupe viande poulet œuf riz pâtes manger boire " +
"dormir marcher courir sauter parler écouter regarder lire écrire chanter danser jouer travailler aimer vouloir pouvoir savoir " +
"faire dire aller venir voir prendre donner mettre partir arriver demain hier aujourd matin soir jour semaine mois année heure " +
"minute lundi mardi mercredi jeudi vendredi samedi dimanche toujours jamais souvent parfois très trop beaucoup peu aussi encore " +
"déjà maintenant bientôt pourquoi comment quand avec sans pour dans sous sur chez vers").split(" ")
  .filter(function (m, i, t) { return t.indexOf(m) === i; });
const MOTS_NORM = MOTS.map(normaliser);

function proches(saisie, cout, combien) {
  const s = normaliser(saisie);
  return MOTS.map(function (m, i) {
    return { mot: m, d: distance(s, MOTS_NORM[i], cout), ecart: Math.abs(MOTS_NORM[i].length - s.length), rang: i };
  }).sort(function (x, y) { return x.d - y.d || x.ecart - y.ecart || x.rang - y.rang; }).slice(0, combien || 3);
}

/* ============ Outils d'affichage ============ */

function el(id) { return document.getElementById(id); }

/* Dessine des tuiles-lettres. options : classes (par index), fantome {index, lettre}, fixe */
function dessinerTuiles(conteneur, lettres, options) {
  options = options || {};
  conteneur.innerHTML = "";
  lettres.forEach(function (l, i) {
    if (options.fantome && options.fantome.index === i) conteneur.appendChild(creerTuile(options.fantome.lettre, "fantome fixe"));
    const b = creerTuile(l, (options.fixe ? "fixe " : "") + ((options.classes && options.classes[i]) || ""));
    if (options.clic) b.addEventListener("click", function () { options.clic(i); });
    conteneur.appendChild(b);
  });
  if (options.fantome && options.fantome.index >= lettres.length) conteneur.appendChild(creerTuile(options.fantome.lettre, "fantome fixe"));
}
function creerTuile(lettre, classes) {
  const b = document.createElement("button");
  b.className = "tuile " + classes;
  b.textContent = lettre;
  if (/fixe/.test(classes)) b.tabIndex = -1;
  return b;
}

function construireClavier(conteneur, surTouche) {
  conteneur.innerHTML = "";
  RANGS_AZERTY.forEach(function (rang) {
    const d = document.createElement("div");
    d.className = "rang";
    rang.split("").forEach(function (c) {
      const b = document.createElement("button");
      b.textContent = c;
      b.setAttribute("aria-label", "Lettre " + c.toUpperCase());
      b.addEventListener("click", function () { surTouche(c.toUpperCase()); });
      d.appendChild(b);
    });
    conteneur.appendChild(d);
  });
}

/* ============ Mode « Toi, tu retouches » ============ */

const MANCHES = [
  ["CHAT", "CHUT"], ["ROUE", "ROUTE"], ["PAIN", "PIED"], ["CHAT", "CHIEN"],
  ["PORTE", "PARTIE"], ["SAMEDI", "DIMANCHE"], ["MARTEAU", "MATELOT"]
];
let manche = 0, mot = [], historique = [], compte = 0, sel = null, fini = false, excesTotal = 0, mode = "toi";

function minimum() { return distance(MANCHES[manche][0], MANCHES[manche][1]); }

function demarrerManche() {
  mot = MANCHES[manche][0].split("");
  historique = []; compte = 0; sel = null; fini = false;
  el("t-manche").textContent = "Manche " + (manche + 1) + " sur " + MANCHES.length;
  dessinerTuiles(el("t-cible"), MANCHES[manche][1].split(""), { fixe: true });
  el("t-info").textContent = "";
  el("t-info").className = "message";
  el("t-suivante").hidden = true;
  afficherToi();
}

function afficherToi() {
  const conteneur = el("t-mot");
  conteneur.innerHTML = "";
  for (let i = 0; i <= mot.length; i++) {
    if (!fini) {
      const t = document.createElement("button");
      t.className = "trou" + (sel && sel.type === "trou" && sel.i === i ? " choisie" : "");
      t.textContent = "+";
      t.setAttribute("aria-label", "Ajouter une lettre à cet endroit");
      (function (k) { t.addEventListener("click", function () { choisir({ type: "trou", i: k }); }); })(i);
      conteneur.appendChild(t);
    }
    if (i < mot.length) {
      const b = creerTuile(mot[i], (fini ? "fixe garde " : "") + (sel && sel.type === "tuile" && sel.i === i ? "choisie" : ""));
      (function (k) { b.addEventListener("click", function () { if (!fini) choisir({ type: "tuile", i: k }); }); })(i);
      conteneur.appendChild(b);
    }
  }
  el("t-compte").textContent = compte;
  el("t-annuler").disabled = historique.length === 0 || fini;
  const act = el("t-actions");
  act.hidden = !sel || fini;
  if (sel) {
    el("t-choix").textContent = sel.type === "tuile"
      ? "Lettre « " + mot[sel.i] + " » choisie : change-la avec une touche, ou enlève-la."
      : "Choisis la lettre à ajouter à cet endroit.";
    el("t-enlever").hidden = sel.type !== "tuile";
  }
}

function choisir(s) {
  if (sel && sel.type === s.type && sel.i === s.i) sel = null; else sel = s;
  el("t-info").textContent = "";
  afficherToi();
}

function retoucher(action, lettre) {
  if (!sel || fini) return;
  const info = el("t-info");
  info.className = "message";
  if (action === "change" && mot[sel.i] === lettre) { info.textContent = "C'est déjà un « " + lettre + " » : rien à changer."; return; }
  if (action === "ajoute" && mot.length >= 14) { info.textContent = "Le mot est déjà assez long."; return; }
  historique.push(mot.slice());
  if (action === "change") mot[sel.i] = lettre;
  else if (action === "ajoute") mot.splice(sel.i, 0, lettre);
  else mot.splice(sel.i, 1);
  compte++; sel = null;
  verifierToi();
}

function verifierToi() {
  if (mot.join("") === MANCHES[manche][1]) {
    fini = true;
    const min = minimum(), info = el("t-info");
    excesTotal += compte - min;
    info.className = "message bravo";
    info.textContent = compte === min
      ? "Bravo ! Le minimum était " + min + " : tu as fait " + compte + ". Parfait !"
      : "Le minimum était " + min + " : tu as fait " + compte + ". " + (compte - min > 1 ? "Il y avait plus court." : "Une retouche de trop.");
    const suiv = el("t-suivante");
    suiv.hidden = false;
    suiv.textContent = manche < MANCHES.length - 1 ? "Manche suivante" : "Voir le bilan";
  }
  afficherToi();
}

function bilanToi() {
  const info = el("t-info");
  info.className = "message bravo";
  info.textContent = excesTotal === 0
    ? "Terminé : tu as toujours trouvé le minimum. Tu calcules aussi bien que le correcteur !"
    : "Terminé : en tout, " + pluriel(excesTotal, "retouche") + " de trop sur " + MANCHES.length + " manches. Essaie le mode « L'ordi calcule » pour voir comment il trouve le minimum.";
  el("t-suivante").hidden = true;
}

/* ============ Mode « L'ordi calcule » ============ */

const EXEMPLES = [["CHAT", "CHIEN"], ["SAMEDI", "DIMANCHE"], ["BONJOUR", "BONSOIR"], ["LUNE", "LUNDI"], ["ROUTE", "ROUGE"], ["MARTEAU", "MATELOT"]];
let exemple = 0, oA = "", oB = "", oT = null, oOrdre = [], oEtape = 0, oChemin = null, oMinuteur = null;
let rOps = [], rK = 0, rMot = [], rMinuteur = null;

function lancerOrdi() {
  arreter("o");
  oA = normaliser(el("o-a").value).slice(0, 9);
  oB = normaliser(el("o-b").value).slice(0, 9);
  el("o-a").value = oA; el("o-b").value = oB;
  if (!oA || !oB) { el("o-info").textContent = "Écris deux mots (des lettres seulement)."; el("o-info").className = "message erreur"; return; }
  oT = tableau(oA, oB);
  oOrdre = [];
  for (let i = 0; i <= oA.length; i++) for (let j = 0; j <= oB.length; j++) oOrdre.push([i, j]);
  oEtape = 0; oChemin = null;
  el("o-rejeu").hidden = true;
  el("o-info").className = "message";
  el("o-info").textContent = "Pour aller de « " + oA + " » à « " + oB + " », on remplit le tableau case par case. Appuie sur « Pas suivant » ou « Lecture ».";
  el("o-pas").disabled = false; el("o-lecture").disabled = false;
  dessinerTableau();
}

function dessinerTableau() {
  const t = el("o-table");
  let h = "<tr><th></th><th title=\"mot vide\">∅</th>";
  for (let j = 0; j < oB.length; j++) h += "<th>" + oB[j] + "</th>";
  h += "</tr>";
  for (let i = 0; i <= oA.length; i++) {
    h += "<tr><th>" + (i === 0 ? "∅" : oA[i - 1]) + "</th>";
    for (let j = 0; j <= oB.length; j++) h += "<td id=\"c" + i + "_" + j + "\" class=\"cache\"></td>";
    h += "</tr>";
  }
  t.innerHTML = h;
  for (let k = 0; k < oEtape; k++) remplirCase(oOrdre[k][0], oOrdre[k][1]);
}
function caseEl(i, j) { return el("c" + i + "_" + j); }
function remplirCase(i, j) { const c = caseEl(i, j); c.textContent = oT[i][j]; c.classList.remove("cache"); }

function explication(i, j) {
  const pa = oA.slice(0, i), pb = oB.slice(0, j);
  const nom = "« " + (pa || "rien") + " » vers « " + (pb || "rien") + " »";
  if (i === 0 && j === 0) return "Case de départ. De « rien » à « rien », il faut 0 retouche.";
  if (i === 0) return "Case " + nom + " : pour obtenir " + pluriel(j, "lettre") + " à partir de rien, il faut les ajouter. Résultat : " + j + ".";
  if (j === 0) return "Case " + nom + " : pour tout effacer, il faut enlever " + pluriel(i, "lettre") + ". Résultat : " + i + ".";
  const a = oA[i - 1], b = oB[j - 1], haut = oT[i - 1][j], gauche = oT[i][j - 1], diag = oT[i - 1][j - 1];
  const c = a === b ? 0 : 1;
  return "Case " + nom + ". On regarde les dernières lettres : " + a + " et " + b + ".<br>" +
    "• Haut : " + haut + " + 1 = " + (haut + 1) + " (on enlève " + a + ")<br>" +
    "• Gauche : " + gauche + " + 1 = " + (gauche + 1) + " (on ajoute " + b + ")<br>" +
    "• Diagonale : " + diag + " + " + c + " = " + (diag + c) + (c ? " (on change " + a + " en " + b + ")" : " (mêmes lettres : rien à faire)") + "<br>" +
    "On garde la plus petite : <strong>" + oT[i][j] + "</strong>.";
}

function pasOrdi() {
  if (!oT) lancerOrdi();
  if (oEtape >= oOrdre.length) return false;
  document.querySelectorAll("#o-table .courante, #o-table .voisine").forEach(function (c) { c.classList.remove("courante", "voisine"); });
  const i = oOrdre[oEtape][0], j = oOrdre[oEtape][1];
  remplirCase(i, j);
  caseEl(i, j).classList.add("courante");
  if (i > 0 && j > 0) [[i - 1, j], [i, j - 1], [i - 1, j - 1]].forEach(function (p) { caseEl(p[0], p[1]).classList.add("voisine"); });
  else if (i > 0) caseEl(i - 1, j).classList.add("voisine");
  else if (j > 0) caseEl(i, j - 1).classList.add("voisine");
  el("o-info").className = "message-petit";
  el("o-info").innerHTML = explication(i, j);
  oEtape++;
  if (oEtape >= oOrdre.length) { arreter("o"); finirTableau(); return false; }
  return true;
}

function finirTableau() {
  document.querySelectorAll("#o-table .courante, #o-table .voisine").forEach(function (c) { c.classList.remove("courante", "voisine"); });
  oChemin = chemin(oT, oA, oB);
  oChemin.cases.forEach(function (p) { caseEl(p[0], p[1]).classList.add("chemin"); });
  const d = oT[oA.length][oB.length];
  el("o-info").className = "message bravo";
  el("o-info").innerHTML = "Le tableau est plein : la case en bas à droite dit <strong>" + pluriel(d, "retouche") + "</strong>. " +
    "On remonte alors le chemin des cases vertes pour retrouver lesquelles.";
  el("o-pas").disabled = true; el("o-lecture").disabled = true;
  rOps = oChemin.ops;
  recommencerRejeu();
  el("o-rejeu").hidden = false;
}

function lectureOrdi() {
  if (oMinuteur) { arreter("o"); return; }
  if (!oT || oEtape >= oOrdre.length) lancerOrdi();
  el("o-lecture").textContent = "Pause";
  oMinuteur = setInterval(function () { pasOrdi(); }, 500);
}
function arreter(qui) {
  if (qui === "o") { clearInterval(oMinuteur); oMinuteur = null; el("o-lecture").textContent = "Lecture"; }
  else { clearInterval(rMinuteur); rMinuteur = null; el("o-rlecture").textContent = "Lecture"; }
}

/* Rejeu des retouches sur les tuiles */
function recommencerRejeu() {
  arreter("r");
  rK = 0; rMot = oA.split("");
  dessinerTuiles(el("o-mot"), rMot, { fixe: true });
  el("o-rinfo").textContent = "Départ : « " + oA + " ». " + pluriel(nbRetouches(rOps), "retouche") + " à faire.";
  el("o-rpas").disabled = false; el("o-rlecture").disabled = false;
}

function pasRejeu() {
  /* position du curseur dans le mot : lettres déjà traitées */
  let pos = 0;
  for (let k = 0; k < rK; k++) { const t = rOps[k].type; if (t !== "enleve") pos++; }
  while (rK < rOps.length && rOps[rK].type === "garde") { rK++; pos++; }
  if (rK >= rOps.length) return finRejeu();
  const o = rOps[rK], classes = {};
  let fant = null, txt;
  rK++;
  if (o.type === "change") { rMot[pos] = o.vers; classes[pos] = "change"; txt = "On change " + o.de + " en " + o.vers + "."; }
  else if (o.type === "ajoute") { rMot.splice(pos, 0, o.vers); classes[pos] = "ajoute"; txt = "On ajoute " + o.vers + "."; }
  else { rMot.splice(pos, 1); fant = { index: pos, lettre: o.de }; txt = "On enlève " + o.de + "."; }
  /* les « garde » restants à la fin ne comptent pas */
  dessinerTuiles(el("o-mot"), rMot, { fixe: true, classes: classes, fantome: fant });
  el("o-rinfo").textContent = txt + " (retouche " + nbRetouches(rOps.slice(0, rK)) + " sur " + nbRetouches(rOps) + ")";
  if (nbRetouches(rOps.slice(0, rK)) === nbRetouches(rOps)) setTimeout(finRejeu, 0);
}
function finRejeu() {
  arreter("r");
  el("o-rpas").disabled = true; el("o-rlecture").disabled = true;
  el("o-rinfo").textContent = "Terminé : on a bien obtenu « " + rMot.join("") + " » en " + pluriel(nbRetouches(rOps), "retouche") + ".";
}
function lectureRejeu() {
  if (rMinuteur) { arreter("r"); return; }
  if (rK >= rOps.length || el("o-rpas").disabled) recommencerRejeu();
  el("o-rlecture").textContent = "Pause";
  rMinuteur = setInterval(pasRejeu, 800);
}

/* ============ Mode « Le correcteur » ============ */

/* Une faute de doigt où les touches voisines changent le choix (trouvée par calcul) */
const EXEMPLE_CLAVIER = "bonsour";

function mettreAJourCorrecteur() {
  const saisie = el("c-entree").value, prop = el("c-propositions"), det = el("c-detail");
  const cout = el("c-doigt").checked ? coutDoigt : coutSimple;
  const s = normaliser(saisie);
  prop.innerHTML = ""; det.innerHTML = "";
  if (!s) { prop.innerHTML = "<span class=\"vide\">Tape un mot pour voir les propositions.</span>"; return; }
  const top = proches(saisie, cout, 3);
  top.forEach(function (p, k) {
    const b = document.createElement("button");
    b.textContent = p.mot;
    if (k === 0) b.className = "premiere";
    b.addEventListener("click", function () { el("c-entree").value = p.mot; mettreAJourCorrecteur(); });
    prop.appendChild(b);
  });
  let h = "<p><strong>Les 3 mots les plus proches de « " + saisie.toLowerCase() + " »</strong></p><ol>";
  top.forEach(function (p) {
    const ops = chemin(tableau(s, normaliser(p.mot), cout), s, normaliser(p.mot), cout).ops.filter(function (o) { return o.type !== "garde"; });
    h += "<li><strong>" + p.mot + "</strong> : distance " + fmt(p.d) + (ops.length ? " (" + ops.map(texteOp).join(", ") + ")" : " (le mot existe déjà)") + "</li>";
  });
  h += "</ol><p>Le correcteur propose le premier de la liste.</p>";
  if (el("c-doigt").checked) h += "<p>Avec l'option : changer une lettre pour sa voisine sur le clavier ne coûte que 0,5.</p>";
  det.innerHTML = h;
}

function toucheCorrecteur(l) {
  const e = el("c-entree");
  if (e.value.length < e.maxLength) e.value += l.toLowerCase();
  mettreAJourCorrecteur();
}

/* ============ Les modes ============ */

function choisirMode(m) {
  mode = m;
  ["toi", "ordi", "corr"].forEach(function (x) {
    el("panneau-" + x).hidden = x !== m;
    el("btn-mode-" + x).classList.toggle("actif", x === m);
  });
  if (m !== "ordi") { arreter("o"); arreter("r"); }
  if (m === "ordi" && !oT) lancerOrdi();
  if (m === "corr") mettreAJourCorrecteur();
}

function touchePhysique(ev) {
  if (mode !== "toi" || !sel || fini || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName)) return;
  const l = normaliser(ev.key);
  if (ev.key.length === 1 && l.length === 1) retoucher(sel.type === "tuile" ? "change" : "ajoute", l);
  else if ((ev.key === "Backspace" || ev.key === "Delete") && sel.type === "tuile") retoucher("enleve");
}

if (typeof document !== "undefined") {
  construireClavier(el("t-clavier"), function (l) { retoucher(sel && sel.type === "tuile" ? "change" : "ajoute", l); });
  construireClavier(el("c-clavier"), toucheCorrecteur);
  el("t-enlever").addEventListener("click", function () { retoucher("enleve"); });
  el("t-annuler").addEventListener("click", function () {
    if (!historique.length || fini) return;
    mot = historique.pop(); compte--; sel = null; el("t-info").textContent = ""; afficherToi();
  });
  el("t-recommence").addEventListener("click", function () {
    if (fini) excesTotal -= compte - minimum();
    demarrerManche();
  });
  el("t-suivante").addEventListener("click", function () {
    if (manche < MANCHES.length - 1) { manche++; demarrerManche(); } else bilanToi();
  });
  el("btn-mode-toi").addEventListener("click", function () { choisirMode("toi"); });
  el("btn-mode-ordi").addEventListener("click", function () { choisirMode("ordi"); });
  el("btn-mode-corr").addEventListener("click", function () { choisirMode("corr"); });
  el("o-go").addEventListener("click", lancerOrdi);
  el("o-autre").addEventListener("click", function () {
    exemple = (exemple + 1) % EXEMPLES.length;
    el("o-a").value = EXEMPLES[exemple][0]; el("o-b").value = EXEMPLES[exemple][1];
    lancerOrdi();
  });
  el("o-pas").addEventListener("click", function () { arreter("o"); pasOrdi(); });
  el("o-lecture").addEventListener("click", lectureOrdi);
  el("o-recommence").addEventListener("click", lancerOrdi);
  el("o-rpas").addEventListener("click", function () { arreter("r"); pasRejeu(); });
  el("o-rlecture").addEventListener("click", lectureRejeu);
  el("o-rrecommence").addEventListener("click", recommencerRejeu);
  el("c-entree").addEventListener("input", mettreAJourCorrecteur);
  el("c-doigt").addEventListener("change", mettreAJourCorrecteur);
  el("c-efface").addEventListener("click", function () { el("c-entree").value = ""; mettreAJourCorrecteur(); });
  el("c-ex1").addEventListener("click", function () { el("c-entree").value = "bonjoru"; mettreAJourCorrecteur(); });
  if (EXEMPLE_CLAVIER) {
    el("c-ex2").hidden = false;
    el("c-ex2").textContent = "Exemple clavier : « " + EXEMPLE_CLAVIER + " »";
    el("c-ex2").addEventListener("click", function () { el("c-entree").value = EXEMPLE_CLAVIER; el("c-doigt").checked = false; mettreAJourCorrecteur(); });
  }
  document.addEventListener("keydown", touchePhysique);
  demarrerManche();
}
