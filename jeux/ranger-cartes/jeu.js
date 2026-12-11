// Ranger ses cartes : le tri par insertion.
const $ = (id) => document.getElementById(id);
const N = 8;
let mode = 'toi';
let donne = [];        // valeurs de départ
let cartes = [];       // objets { val, el } dans l'ordre affiché
let echanges, comparaisons, minimum, fini;
let etape, i, j, auto = null;

function tirerDonne() {
  do {
    const tout = Array.from({ length: 20 }, (_, k) => k + 1);
    for (let k = tout.length - 1; k > 0; k--) {
      const r = Math.floor(Math.random() * (k + 1));
      [tout[k], tout[r]] = [tout[r], tout[k]];
    }
    donne = tout.slice(0, N);
  } while (inversions(donne) === 0);
}

function inversions(t) {
  let n = 0;
  for (let a = 0; a < t.length; a++) for (let b = a + 1; b < t.length; b++) if (t[a] > t[b]) n++;
  return n;
}

function placer() {
  cartes.forEach((c, p) => c.el.style.setProperty('--i', p));
}

function majZone(taille) {
  $('zone').style.width = taille > 0
    ? `calc(${taille} * (100% + 1.5%) / 8 - 1.5% + 2.4%)`
    : '0';
  $('zone').style.visibility = taille > 0 ? 'visible' : 'hidden';
}

function recommencer() {
  arreter();
  fini = false; echanges = 0; comparaisons = 0; minimum = inversions(donne);
  etape = 'prendre'; i = 1; j = 1;
  document.querySelectorAll('.carte').forEach((e) => e.remove());
  cartes = donne.map((val) => {
    const el = document.createElement('button');
    el.className = 'carte' + (mode === 'toi' ? ' cliquable' : '');
    el.textContent = val;
    el.addEventListener('click', () => { if (mode === 'toi') cliquer(el); });
    $('table').appendChild(el);
    return { val, el };
  });
  placer();
  $('message').textContent = '';
  $('message').className = 'message';
  $('btn-pas').disabled = false;
  $('btn-auto').disabled = false;
  majZone(mode === 'ordi' ? 1 : 0);
  if (mode === 'ordi') {
    $('message').textContent = 'La première carte est déjà « rangée » toute seule. Clique sur « Pas suivant ».';
  }
  majCompteurs();
}

function majCompteurs() {
  $('nb-echanges').textContent = echanges;
  $('nb-comp').textContent = comparaisons;
  $('nb-ech-ordi').textContent = echanges;
}

function echangerPlaces(p) {   // échange la carte p avec sa voisine de gauche
  [cartes[p - 1], cartes[p]] = [cartes[p], cartes[p - 1]];
  echanges++;
  placer();
  majCompteurs();
}

function estRange() {
  return cartes.every((c, p) => p === 0 || cartes[p - 1].val < c.val);
}

// ----- Mode « à toi de ranger » -----
function cliquer(el) {
  if (fini) return;
  const p = cartes.findIndex((c) => c.el === el);
  if (p === 0) {
    $('message').textContent = "Cette carte n'a pas de voisine à sa gauche.";
    return;
  }
  echangerPlaces(p);
  $('message').textContent = '';
  if (estRange()) {
    fini = true;
    cartes.forEach((c) => { c.el.classList.remove('cliquable'); c.el.classList.add('fini'); });
    const bravo = echanges === minimum ? ' Bravo, parfait !' : '';
    $('message').textContent = `Rangé en ${echanges} échange${echanges > 1 ? 's' : ''}. Le minimum possible était ${minimum} : c'est exactement ce que fait le tri par insertion.${bravo}`;
    $('message').className = 'message gagne';
  }
}

// ----- Mode « l'ordi range » -----
function pas() {
  if (fini) return;
  if (etape === 'prendre') {
    const c = cartes[i];
    c.el.classList.add('souleve');
    j = i;
    majZone(i + 1);
    $('message').textContent = `Je prends le ${c.val}. Je le compare à la carte à sa gauche.`;
    etape = 'comparer';
    return;
  }
  const c = cartes[j];
  if (j === 0) {
    $('message').textContent = `Il n'y a plus de carte à gauche : le ${c.val} est à sa place.`;
    poser();
    return;
  }
  const g = cartes[j - 1];
  comparaisons++;
  if (g.val > c.val) {
    echangerPlaces(j);
    j--;
    $('message').textContent = `Le ${g.val} à gauche est plus grand : je recule le ${c.val}.`;
  } else {
    majCompteurs();
    $('message').textContent = `Le ${g.val} à gauche est plus petit : le ${c.val} est à sa place.`;
    poser();
  }
}

function poser() {
  cartes[j].el.classList.remove('souleve');
  i++;
  j = i;
  etape = 'prendre';
  majZone(i);
  if (i >= N) {
    fini = true;
    arreter();
    $('btn-pas').disabled = true;
    $('btn-auto').disabled = true;
    cartes.forEach((c) => c.el.classList.add('fini'));
    $('message').textContent += ` Tout est rangé : ${comparaisons} comparaisons et ${echanges} échanges (autant que d'inversions au départ : ${minimum}).`;
    $('message').className = 'message gagne';
  }
}

function arreter() {
  if (auto) { clearInterval(auto); auto = null; }
  $('btn-auto').textContent = 'Lecture auto';
}

function basculerAuto() {
  if (auto) { arreter(); return; }
  $('btn-auto').textContent = 'Pause';
  pas();
  if (!fini) auto = setInterval(pas, Number($('vitesse').value));
}

function changerMode(m) {
  mode = m;
  $('btn-mode-toi').classList.toggle('actif', m === 'toi');
  $('btn-mode-ordi').classList.toggle('actif', m === 'ordi');
  $('panneau-toi').hidden = m !== 'toi';
  $('compteur-toi').hidden = m !== 'toi';
  $('panneau-ordi').hidden = m !== 'ordi';
  $('compteur-ordi').hidden = m !== 'ordi';
  recommencer();
}

$('btn-mode-toi').addEventListener('click', () => changerMode('toi'));
$('btn-mode-ordi').addEventListener('click', () => changerMode('ordi'));
$('btn-pas').addEventListener('click', () => { arreter(); pas(); });
$('btn-auto').addEventListener('click', basculerAuto);
$('vitesse').addEventListener('change', () => {
  if (auto) { clearInterval(auto); auto = setInterval(pas, Number($('vitesse').value)); }
});
$('btn-rejouer').addEventListener('click', () => { tirerDonne(); recommencer(); });

tirerDonne();
recommencer();
