// Le tamis à nombres : le crible d'Ératosthène.
const $ = (id) => document.getElementById(id);
const NBSP = ' ';
const TEINTES = [14, 205, 140, 280, 45, 340, 175, 90, 245, 25, 310, 60];
const cases = [];

let N = 100;           // le tamis va de 1 à N
let mode = 'toi';      // 'toi' ou 'ordi'
let barre, estPremier, premiers, nbBarres, nbOps;
let phase;             // 'choisir' | 'manuel' | 'question' | 'fini' | 'ordi'
let occupe;            // une animation est en cours : on ignore les clics
let gen = 0;           // change à chaque remise à zéro, pour couper les animations en cours
let manuelP, cible;    // multiple attendu pendant la phase « je compte moi-même »
let lecture = false;   // mode ordi : lecture continue

function apres(f, ms) {
  const g = gen;
  setTimeout(() => { if (g === gen) f(); }, ms);
}
function fr(n) { return n.toLocaleString('fr-FR').replace(/\s/g, NBSP); }
function teinte(p) { return TEINTES[premiers.indexOf(p) % TEINTES.length]; }

// ---------- Grille ----------
function construireGrille() {
  const g = $('grille');
  g.innerHTML = '';
  g.className = 'grille' + (N === 400 ? ' c20' : N === 1000 ? ' c40' : '');
  $('principal').classList.toggle('large', N > 100);
  cases.length = 0;
  for (let n = 1; n <= N; n++) {
    const c = document.createElement('div');
    c.className = 'case' + (n === 1 ? ' un' : '');
    c.textContent = n;
    c.dataset.n = n;
    c.addEventListener('click', () => clic(n));
    c.addEventListener('mouseenter', () => survoler(n));
    g.appendChild(c);
    cases[n] = c;
  }
}

function survoler(n) {
  let t = String(n);
  if (n === 1) t += ' : ni premier ni autre chose, on le met de côté.';
  else if (barre[n]) t += ' : barré par ' + barre[n] + '.';
  else if (estPremier[n]) t += ' : premier.';
  $('survol').textContent = t;
}

// ---------- Remise à zéro ----------
function nouvellePartie() {
  gen++;
  barre = []; estPremier = []; premiers = [];
  nbBarres = 0; nbOps = 0; occupe = false; lecture = false;
  phase = mode === 'toi' ? 'choisir' : 'ordi';
  construireGrille();
  $('legende').innerHTML = '';
  $('bilan').hidden = true;
  $('panneau-question').hidden = true;
  $('zone-reste').hidden = true;
  $('btn-lecture').textContent = '▶ Lancer';
  $('btn-lecture').disabled = false;
  $('btn-pas').disabled = false;
  $('survol').innerHTML = '&nbsp;';
  if (mode === 'toi') {
    dire('Le 1 est grisé d\'office : il n\'a qu\'un seul diviseur (lui-même), alors qu\'un nombre premier en a exactement deux. Commence par le plus petit nombre non barré.');
  } else {
    dire('Je pars de 2, le plus petit nombre non barré. Appuie sur « Lancer ».');
  }
  majCompteurs();
}

function dire(t, classe) {
  $('message').textContent = t;
  $('message').className = 'message' + (classe ? ' ' + classe : '');
}

function majCompteurs() {
  $('c-premiers').textContent = premiers.length;
  $('c-barres').textContent = nbBarres;
  $('c-ops').textContent = fr(nbOps);
}

function plusPetit() {
  for (let n = 2; n <= N; n++) if (!barre[n] && !estPremier[n]) return n;
  return 0;
}

// ---------- Actions de base ----------
function entourer(p) {
  premiers.push(p);
  estPremier[p] = true;
  const c = cases[p];
  c.style.setProperty('--h', teinte(p));
  c.classList.add('choisi');
  const puce = document.createElement('span');
  puce.className = 'puce';
  puce.style.setProperty('--h', teinte(p));
  puce.textContent = p;
  $('legende').appendChild(puce);
  majCompteurs();
}

// Barre le multiple n au nom du premier p. Renvoie true si n n'était pas encore barré.
function barrer(n, p) {
  nbOps++;
  if (barre[n]) {
    cases[n].classList.remove('deja');
    void cases[n].offsetWidth;
    cases[n].classList.add('deja');
    return false;
  }
  barre[n] = p;
  nbBarres++;
  const c = cases[n];
  c.style.setProperty('--h', teinte(p));
  c.classList.add('barre');
  c.title = 'barré par ' + p;
  return true;
}

// Barre en cascade les multiples de p à partir de « depart », puis appelle fin().
function cascade(p, depart, facteur, fin) {
  const liste = [];
  for (let k = depart; k <= N; k += p) liste.push(k);
  const delai = Math.max(4, Math.min(70, 1500 / Math.max(1, liste.length)) * facteur);
  occupe = true;
  let i = 0;
  (function tick() {
    while (i < liste.length) { if (barrer(liste[i++], p)) break; }
    majCompteurs();
    if (i < liste.length) apres(tick, delai);
    else { occupe = false; fin(); }
  })();
}

// ---------- Mode « Toi » ----------
function clic(n) {
  if (mode !== 'toi' || occupe) return;
  if (phase === 'manuel') return clicManuel(n);
  if (phase !== 'choisir') return;
  const c = cases[n];
  const faux = (t) => {
    dire(t, 'faux');
    c.classList.remove('faux'); void c.offsetWidth; c.classList.add('faux');
  };
  if (n === 1) return faux('Le 1 n\'est pas premier : un nombre premier a exactement deux diviseurs (1 et lui-même), et le 1 n\'en a qu\'un.');
  if (estPremier[n]) return faux(n + ' est déjà entouré : c\'est un premier que tu as trouvé. Cherche le plus petit nombre non barré qui reste.');
  if (barre[n]) return faux(n + ' est déjà barré (par ' + barre[n] + ') : il se divise par ' + barre[n] + ', donc il n\'est pas premier.');
  const q = plusPetit();
  if (n !== q) return faux(n + ' n\'est pas barré, mais il en reste un plus petit : ' + q + '. On prend toujours le plus petit nombre non barré.');
  premierTrouve(n);
}

function premierTrouve(p) {
  entourer(p);
  if ($('chk-actif').checked && p <= 3) {
    phase = 'manuel';
    manuelP = p; cible = 2 * p;
    $('zone-reste').hidden = false;
    dire(p + ' est premier. À toi de barrer ses multiples : compte de ' + p + ' en ' + p + ' (' + p + ' + ' + p + ' = ' + (2 * p) + '), et clique sur chacun.');
    avancerCible('');
  } else {
    dire(p + ' est premier. Je barre tous ses multiples.');
    cascade(p, 2 * p, 1, apresPremier);
  }
}

// Saute les multiples déjà barrés ; si la liste est finie, passe à la suite.
function avancerCible(debut) {
  const sautes = [];
  while (cible <= N && barre[cible]) {
    nbOps++;
    sautes.push(cible + ' (barré par ' + barre[cible] + ')');
    cible += manuelP;
  }
  majCompteurs();
  if (cible > N) {
    $('zone-reste').hidden = true;
    dire(debut + 'Tous les multiples de ' + manuelP + ' sont barrés.');
    apres(apresPremier, 500);
    occupe = true;
    apres(() => { occupe = false; }, 500);
    return;
  }
  const saut = sautes.length ? ' On saute ' + sautes.join(', ') + ' : déjà barré.' : '';
  dire(debut + (debut || saut ? '' : '') + 'Prochain multiple de ' + manuelP + ' : clique dessus.' + saut);
}

function clicManuel(n) {
  const c = cases[n];
  if (n !== cible) {
    dire('On compte de ' + manuelP + ' en ' + manuelP + ' : le prochain multiple de ' + manuelP + ' à barrer est ' + cible + '.', 'faux');
    c.classList.remove('faux'); void c.offsetWidth; c.classList.add('faux');
    return;
  }
  barrer(n, manuelP);
  cible += manuelP;
  majCompteurs();
  avancerCible('Bien ! ');
}

function resteAuto() {
  if (phase !== 'manuel' || occupe) return;
  const p = manuelP, dep = cible;
  $('zone-reste').hidden = true;
  dire('Je barre la suite des multiples de ' + p + '.');
  cascade(p, dep, 1, apresPremier);
}

// Après qu'un premier a barré ses multiples : continuer, ou poser la question.
function apresPremier() {
  const q = plusPetit();
  if (mode === 'ordi') return;
  if (q * q > N) {
    phase = 'question';
    $('question-texte').textContent = 'Faut-il continuer avec ' + q + ' ?';
    $('panneau-question').hidden = false;
    dire('Le plus petit nombre non barré est ' + q + '. Réfléchis : faut-il barrer ses multiples ?');
  } else {
    phase = 'choisir';
    $('zone-reste').hidden = true;
    dire('Quel est maintenant le plus petit nombre non barré ?');
  }
}

function explicationArret(q) {
  const ex = [];
  for (let k = 2; k < q && ex.length < 4; k++) {
    const m = q * k;
    if (m <= N && barre[m]) ex.push(m + ' par ' + barre[m]);
  }
  return q + ' × ' + q + ' = ' + fr(q * q) + ', c\'est plus grand que ' + fr(N) + '. Un multiple de ' + q + ' plus petit que ' + fr(q * q) +
    ' s\'écrit ' + q + ' × k avec k plus petit que ' + q + ', et k a déjà fait barrer ce nombre. Par exemple : ' + ex.join(', ') + '. Rien de nouveau à barrer !';
}

function repondre(oui) {
  if (phase !== 'question') return;
  const q = plusPetit();
  $('panneau-question').hidden = true;
  const debut = oui ? 'Tu peux essayer, mais ça ne servirait à rien. ' : 'Bien vu. ';
  terminer(debut + explicationArret(q));
}

// ---------- Fin : tous les restants s'allument ----------
function terminer(texte) {
  phase = 'fini';
  occupe = true;
  lecture = false;
  const restants = [];
  for (let n = 2; n <= N; n++) {
    if (!barre[n]) restants.push(n);
    if (!barre[n]) estPremier[n] = true;
  }
  for (let n = 2; n <= N; n++) if (estPremier[n]) cases[n].dataset.premier = '1';
  dire(texte, 'gagne');
  const nouveaux = restants.filter((n) => !cases[n].classList.contains('choisi'));
  const delai = Math.min(40, 1200 / Math.max(1, nouveaux.length));
  let i = 0;
  (function tick() {
    if (i < nouveaux.length) { cases[nouveaux[i++]].classList.add('allume'); apres(tick, delai); return; }
    occupe = false;
    $('zone-reste').hidden = true;
    dire(texte + ' Tous les nombres restants sont premiers : ' + restants.length + ' nombres premiers jusqu\'à ' + fr(N) + '.', 'gagne');
    afficherBilan(restants.length);
    $('btn-lecture').textContent = '✔ Terminé';
    $('btn-lecture').disabled = true;
    $('btn-pas').disabled = true;
  })();
}

// ---------- Comparaison du nombre d'opérations ----------
function comparaison() {
  let naif = 0, malin = 0;
  for (let n = 2; n <= N; n++) {
    let d = 2;
    while (d < n && n % d !== 0) d++;
    const plusPetitDiv = d;          // d === n si n est premier
    naif += (d === n) ? n - 2 : d - 1;
    malin += (d === n) ? Math.max(0, Math.floor(Math.sqrt(n)) - 1) : plusPetitDiv - 1;
  }
  return { naif, malin };
}

function afficherBilan(nbPremiers) {
  const { naif, malin } = comparaison();
  const max = Math.max(naif, malin, nbOps);
  const ligne = (lib, v, couleur) =>
    '<div class="barre-comp"><span class="lib">' + lib + '</span><span class="rail"><span class="rempli" style="display:block;width:' +
    Math.max(0.5, (100 * v) / max) + '%;background:' + couleur + '"></span></span><span class="val">' + fr(v) + '</span></div>';
  $('bilan').innerHTML =
    '<h2>Combien d\'opérations ?</h2>' +
    '<p>Pour trouver les <strong>' + nbPremiers + '</strong> nombres premiers jusqu\'à ' + fr(N) + ' :</p>' +
    ligne('Le tamis (barrer)', nbOps, 'var(--vert)') +
    ligne('Tester chaque nombre, en essayant de le diviser (jusqu\'à √n)', malin, 'var(--accent)') +
    ligne('Tester chaque nombre, en essayant de le diviser par tout ce qui est plus petit', naif, '#9a3b1c') +
    '<p>Le tamis ne fait aucune division : il barre seulement. Et plus la grille grandit, plus l\'écart se creuse. Essaie le défi à 1' + NBSP + '000 !</p>';
  $('bilan').hidden = false;
}

// ---------- Mode « L'ordi » ----------
function etapeOrdi(fin) {
  if (occupe || phase !== 'ordi') return;
  const p = plusPetit();
  if (p * p > N) {
    terminer('Le prochain non barré serait ' + p + ', et ' + p + ' × ' + p + ' = ' + fr(p * p) + ' dépasse ' + fr(N) + '. J\'arrête : tout multiple de ' + p + ' plus petit a déjà été barré.');
    return;
  }
  entourer(p);
  dire(p + ' est premier. Je barre ses multiples : ' + (2 * p) + (3 * p <= N ? ', ' + (3 * p) : '') + (4 * p <= N ? ', ' + (4 * p) + '…' : '') + '.');
  const facteur = parseFloat($('vitesse').value);
  cascade(p, 2 * p, facteur, () => {
    if (fin) fin();
  });
}

function boucleOrdi() {
  if (!lecture) return;
  etapeOrdi(() => apres(boucleOrdi, 500 * parseFloat($('vitesse').value)));
}

function basculerLecture() {
  if (phase !== 'ordi') return;
  lecture = !lecture;
  $('btn-lecture').textContent = lecture ? '⏸ Pause' : '▶ Reprendre';
  if (lecture && !occupe) boucleOrdi();
}

// ---------- Branchements ----------
function choisirMode(m) {
  mode = m;
  $('btn-mode-toi').classList.toggle('actif', m === 'toi');
  $('btn-mode-ordi').classList.toggle('actif', m === 'ordi');
  $('panneau-toi').hidden = m !== 'toi';
  $('panneau-ordi').hidden = m !== 'ordi';
  nouvellePartie();
}

$('btn-mode-toi').addEventListener('click', () => choisirMode('toi'));
$('btn-mode-ordi').addEventListener('click', () => choisirMode('ordi'));
document.querySelectorAll('.niveau').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.niveau').forEach((x) => x.classList.toggle('actif', x === b));
  N = parseInt(b.dataset.n, 10);
  $('chk-actif').checked = N === 100;
  nouvellePartie();
}));
$('btn-oui').addEventListener('click', () => repondre(true));
$('btn-non').addEventListener('click', () => repondre(false));
$('btn-reste').addEventListener('click', resteAuto);
$('btn-lecture').addEventListener('click', basculerLecture);
$('btn-pas').addEventListener('click', () => { lecture = false; $('btn-lecture').textContent = '▶ Reprendre'; etapeOrdi(); });
$('btn-rejouer').addEventListener('click', nouvellePartie);

nouvellePartie();
