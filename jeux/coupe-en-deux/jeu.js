// Coupe en deux : le jeu de la dichotomie (recherche en coupant en deux).
const $ = (id) => document.getElementById(id);
const cases = [];
let mode = 'toi';      // 'toi' = le joueur cherche, 'ordi' = l'ordinateur cherche
let min, max, essais, secret, proposition, fini;

// Grille de 100 cases
for (let n = 1; n <= 100; n++) {
  const c = document.createElement('div');
  c.className = 'case';
  c.textContent = n;
  c.addEventListener('click', () => { if (mode === 'toi') essayer(n); });
  $('grille').appendChild(c);
  cases[n] = c;
}

function nouvellePartie() {
  min = 1; max = 100; essais = 0; fini = false;
  $('historique').innerHTML = '';
  $('message').textContent = '';
  $('message').className = 'message';
  for (let n = 1; n <= 100; n++) cases[n].className = 'case' + (mode === 'toi' ? ' cliquable' : '');
  if (mode === 'toi') {
    secret = 1 + Math.floor(Math.random() * 100);
    $('saisie').value = '';
    $('saisie').disabled = false;
    $('saisie').focus();
  } else {
    proposer();
    activerReponses(true);
  }
  majCompteur();
}

function majCompteur() {
  $('nb-essais').textContent = essais;
  $('nb-restants').textContent = Math.max(0, max - min + 1);
}

function griser() {
  for (let n = 1; n <= 100; n++) {
    if (n < min || n > max) cases[n].classList.add('eliminee');
    cases[n].classList.remove('cliquable', 'essai');
    if (mode === 'toi' && !fini && n >= min && n <= max) cases[n].classList.add('cliquable');
  }
}

function noterHistorique(texte) {
  const li = document.createElement('li');
  li.textContent = texte;
  $('historique').appendChild(li);
}

function bilan() {
  if (essais <= 7) return `Trouvé en ${essais} essai${essais > 1 ? 's' : ''} : bravo, c'est la méthode « couper en deux » !`;
  return `Trouvé en ${essais} essais. En visant toujours le milieu, 7 essais suffisent.`;
}

// ----- Mode « toi, tu cherches » -----
function essayer(n) {
  if (fini || !Number.isInteger(n) || n < 1 || n > 100) return;
  essais++;
  if (n === secret) {
    fini = true;
    min = max = n;
    griser();
    cases[n].classList.add('bonne');
    $('message').textContent = bilan();
    $('message').className = 'message gagne';
    $('saisie').disabled = true;
    noterHistorique(`${n} ✓`);
  } else {
    const plusGrand = secret > n;
    if (plusGrand) min = Math.max(min, n + 1); else max = Math.min(max, n - 1);
    griser();
    cases[n].classList.add('eliminee');
    $('message').textContent = plusGrand ? `${n} ? C'est plus grand ↑` : `${n} ? C'est plus petit ↓`;
    noterHistorique(`${n} ${plusGrand ? '↑' : '↓'}`);
  }
  majCompteur();
}

$('form-essai').addEventListener('submit', (e) => {
  e.preventDefault();
  essayer(parseInt($('saisie').value, 10));
  $('saisie').value = '';
  $('saisie').focus();
});

// ----- Mode « l'ordi cherche » -----
function proposer() {
  proposition = Math.floor((min + max) / 2);
  $('proposition-ordi').textContent = proposition;
  griser();
  cases[proposition].classList.add('essai');
}

function activerReponses(oui) {
  document.querySelectorAll('.reponses button').forEach((b) => { b.disabled = !oui; });
}

document.querySelectorAll('.reponses button').forEach((b) => {
  b.addEventListener('click', () => repondre(b.dataset.rep));
});

function repondre(rep) {
  if (fini) return;
  essais++;
  if (rep === 'trouve') {
    fini = true;
    min = max = proposition;
    griser();
    cases[proposition].classList.add('bonne');
    $('message').textContent = `J'ai trouvé ${proposition} en ${essais} essai${essais > 1 ? 's' : ''} en coupant en deux !`;
    $('message').className = 'message gagne';
    noterHistorique(`${proposition} ✓`);
    activerReponses(false);
    majCompteur();
    return;
  }
  noterHistorique(`${proposition} ${rep === 'grand' ? '↑' : '↓'}`);
  if (rep === 'grand') min = proposition + 1; else max = proposition - 1;
  if (min > max) {
    fini = true;
    griser();
    $('message').textContent = 'Hé ! Tes réponses se contredisent, aucun nombre ne colle. Tu as triché ou tu t\'es trompé 😉';
    activerReponses(false);
    majCompteur();
    return;
  }
  $('message').textContent = `D'accord, il reste les nombres de ${min} à ${max}. Je vise le milieu.`;
  majCompteur();
  proposer();
}

// ----- Changement de mode -----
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
$('btn-rejouer').addEventListener('click', nouvellePartie);

nouvellePartie();
