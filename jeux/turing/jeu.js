// La machine de Turing : un ruban, une tête, une table de règles.
const $ = (id) => document.getElementById(id);
const BLANC = '_';
const MAX_PAS = 1000;
const STOP = 'STOP';
const NOM_SYM = { '_': 'vide', '0': '0', '1': '1', 'P': 'P', 'I': 'I' };
const NOM_DIR = { G: 'à gauche', D: 'à droite', S: 'je reste là' };

// Une règle : [ce que j'écris, direction, état suivant]
const R = (w, m, n) => [w, m, n];

function inverser(w) { return w.replace(/[01]/g, (c) => (c === '0' ? '1' : '0')); }
function plusUn(w) { return (parseInt(w, 2) + 1).toString(2); }
function parite(w) { return w + ((w.split('1').length - 1) % 2 ? 'I' : 'P'); }

const CASTOR3 = {
  'A|_': R('1', 'D', 'B'), 'A|1': R('1', 'D', STOP),
  'B|_': R('_', 'D', 'C'), 'B|1': R('1', 'D', 'B'),
  'C|_': R('1', 'G', 'C'), 'C|1': R('1', 'G', 'A'),
};

const DEFIS = [
  {
    id: 'bout', court: '1 · Aller au bout', titre: 'Défi 1 · Aller au bout',
    consigne: 'La tête démarre sur la première case du mot. Elle doit traverser tout le mot, sans rien changer, et s\'arrêter sur la première case vide. Il manque une seule règle.',
    etats: ['cherche'], lus: ['0', '1', '_'], ecrits: ['0', '1', '_'],
    donnees: { 'cherche|0': R('0', 'D', 'cherche'), 'cherche|_': R('_', 'S', STOP) },
    solution: { 'cherche|1': R('1', 'D', 'cherche') },
    explication: 'Quand je lis un 1, je le laisse tel quel, j\'avance à droite et je reste en état « cherche ». C\'est la même règle que pour le 0.',
    rubans: ['1011', '0', '111', '0100', '10'],
    attendu: (w) => ({ bande: w, tete: w.length }),
  },
  {
    id: 'inverser', court: '2 · Tout inverser', titre: 'Défi 2 · Tout inverser',
    consigne: 'Change chaque 0 en 1 et chaque 1 en 0, puis arrête-toi au bout du mot. Il manque deux règles.',
    etats: ['inverse'], lus: ['0', '1', '_'], ecrits: ['0', '1', '_'],
    donnees: { 'inverse|_': R('_', 'S', STOP) },
    solution: { 'inverse|0': R('1', 'D', 'inverse'), 'inverse|1': R('0', 'D', 'inverse') },
    explication: 'Sur un 0, j\'écris 1. Sur un 1, j\'écris 0. Dans les deux cas j\'avance à droite pour traiter la case suivante.',
    rubans: ['1011', '0', '111', '0100', '10010'],
    attendu: (w) => ({ bande: inverser(w) }),
  },
  {
    id: 'ajouter1', court: '3 · Ajouter 1', titre: 'Défi 3 · Ajouter 1 en binaire',
    consigne: 'Le ruban contient un nombre en binaire, par exemple 1011 (onze). Ajoute 1 : il doit devenir 1100 (douze). On va au bout, puis on revient en arrière avec la retenue, comme à l\'école, mais en base 2. C\'est le binaire de la multiplication égyptienne du chapitre 1. Complète les trois règles de l\'état « retenue ».',
    etats: ['cherche', 'retenue'], lus: ['0', '1', '_'], ecrits: ['0', '1', '_'],
    donnees: {
      'cherche|0': R('0', 'D', 'cherche'), 'cherche|1': R('1', 'D', 'cherche'), 'cherche|_': R('_', 'G', 'retenue'),
    },
    solution: {
      'retenue|0': R('1', 'G', STOP), 'retenue|1': R('0', 'G', 'retenue'), 'retenue|_': R('1', 'G', STOP),
    },
    explication: 'Avec la retenue : un 0 devient 1 et c\'est fini. Un 1 devient 0 et la retenue continue vers la gauche. Si on sort du nombre (case vide), on écrit un 1 devant : 111 + 1 = 1000.',
    rubans: ['1011', '0', '111', '1001', '11111111'],
    attendu: (w) => ({ bande: plusUn(w) }),
  },
  {
    id: 'parite', court: '4 · Pair ou impair ?', titre: 'Défi 4 · Pair ou impair ?',
    consigne: 'Le nombre de 1 dans le mot est-il pair ou impair ? Écris P (pair) ou I (impair) juste après le mot. La machine n\'a pas d\'autre mémoire que son état : « pair » veut dire « j\'ai vu un nombre pair de 1 jusqu\'ici ». Complète les trois règles qui manquent.',
    etats: ['pair', 'impair'], lus: ['0', '1', '_'], ecrits: ['0', '1', '_', 'P', 'I'],
    donnees: {
      'pair|0': R('0', 'D', 'pair'), 'pair|_': R('P', 'S', STOP), 'impair|_': R('I', 'S', STOP),
    },
    solution: {
      'pair|1': R('1', 'D', 'impair'), 'impair|0': R('0', 'D', 'impair'), 'impair|1': R('1', 'D', 'pair'),
    },
    explication: 'Chaque 1 fait changer d\'état : pair devient impair, impair devient pair. Les 0 ne changent rien. À la fin, l\'état dit la réponse.',
    rubans: ['1011', '0', '1', '101', '1111', '10110'],
    attendu: (w) => ({ bande: parite(w) }),
  },
  {
    id: 'castor2', court: '5 · Castor, 2 états', titre: 'Bonus · Le castor affairé (2 états)',
    consigne: 'Ruban vide au départ. Avec seulement 2 états (A et B), écris le plus de 1 possible, puis arrête-toi. Attention : si ta machine ne s\'arrête jamais, elle ne compte pas. Les règles sont toutes à toi. Le record connu : 4 uns.',
    etats: ['A', 'B'], lus: ['_', '1'], ecrits: ['_', '1'],
    donnees: {},
    solution: {
      'A|_': R('1', 'D', 'B'), 'A|1': R('1', 'G', 'B'), 'B|_': R('1', 'G', 'A'), 'B|1': R('1', 'D', STOP),
    },
    explication: 'Cette petite machine écrit 4 uns en 6 pas, puis s\'arrête. Personne ne peut faire mieux avec 2 états.',
    rubans: [''], record: 4, vide: true,
  },
  {
    id: 'castor3', court: '6 · Castor, 3 états', titre: 'Bonus · Le castor affairé (3 états)',
    consigne: 'Même jeu avec 3 états (A, B et C). Le record connu : 6 uns. Il y a des milliers de façons de remplir la table : certaines tournent sans fin, d\'autres s\'arrêtent trop tôt.',
    etats: ['A', 'B', 'C'], lus: ['_', '1'], ecrits: ['_', '1'],
    donnees: {},
    solution: CASTOR3,
    explication: 'Cette machine écrit 6 uns en 14 pas, puis s\'arrête. Elle saute une case, revient en arrière en remplissant, puis repart. Aucune machine à 3 états ne fait mieux (on l\'a vérifié en les essayant toutes).',
    rubans: [''], record: 6, vide: true,
  },
];

// ---------- Moteur (sans rien d'affiché) ----------
function cle(etat, sym) { return etat + '|' + sym; }
function regleComplete(r) { return r && r[0] && r[1] && r[2]; }

function nouvelleMachine(ch, ruban) {
  const bande = {};
  for (let i = 0; i < ruban.length; i++) bande[i] = ruban[i];
  return { bande, tete: 0, etat: ch.etats[0], pas: 0, fini: false, erreur: null, derniere: null };
}
function lire(m) { return m.bande[m.tete] || BLANC; }

// Un pas. Renvoie la clé de la règle utilisée (ou null si aucune).
function pas(m, table) {
  if (m.fini) return null;
  const k = cle(m.etat, lire(m));
  const r = table[k];
  if (!regleComplete(r)) { m.fini = true; m.erreur = { type: 'manque', etat: m.etat, sym: lire(m) }; return null; }
  if (r[0] === BLANC) delete m.bande[m.tete]; else m.bande[m.tete] = r[0];
  m.tete += r[1] === 'G' ? -1 : r[1] === 'D' ? 1 : 0;
  m.pas++;
  m.derniere = k;
  if (r[2] === STOP) { m.fini = true; m.erreur = null; m.arret = true; } else m.etat = r[2];
  return k;
}
function texteBande(m) {
  const ks = Object.keys(m.bande).map(Number);
  if (!ks.length) return '';
  let s = '';
  for (let i = Math.min(...ks); i <= Math.max(...ks); i++) s += m.bande[i] || BLANC;
  return s;
}
function nbUns(m) { return Object.values(m.bande).filter((c) => c === '1').length; }

// Lance toute la machine sur un ruban. Renvoie un compte rendu.
function simuler(ch, table, ruban) {
  const m = nouvelleMachine(ch, ruban);
  while (!m.fini && m.pas < MAX_PAS) pas(m, table);
  const res = { m, pas: m.pas, bande: texteBande(m), uns: nbUns(m), ruban };
  if (m.erreur) { res.ok = false; res.raison = 'manque'; res.erreur = m.erreur; return res; }
  if (!m.fini) { res.ok = false; res.raison = 'boucle'; return res; }
  if (ch.vide) { res.ok = true; return res; }
  const att = ch.attendu(ruban);
  res.attendu = att.bande;
  if (res.bande !== att.bande) { res.ok = false; res.raison = 'faux'; return res; }
  if (att.tete !== undefined && m.tete !== att.tete) { res.ok = false; res.raison = 'tete'; res.attendTete = att.tete; return res; }
  res.ok = true;
  return res;
}

// ---------- État du jeu ----------
let ch;            // défi en cours
let table;         // règles actuelles (données + celles du joueur)
let machine;       // machine d'essai
let ruban0 = '';   // ruban d'essai choisi
let lecture = false;
let gen = 0;
let essaye = false;
let derniereCle = null;
const faits = {};

function fr(t) { return t === '' ? '(vide)' : t.replace(/_/g, '·'); }

// ---------- Défis ----------
function construireBoutons() {
  const nav = $('defis');
  nav.innerHTML = '';
  DEFIS.forEach((d, i) => {
    const b = document.createElement('button');
    b.className = 'niveau' + (faits[d.id] ? ' fait' : '');
    b.textContent = d.court;
    b.addEventListener('click', () => ouvrirDefi(i));
    nav.appendChild(b);
  });
}
function marquerActif() {
  [...$('defis').children].forEach((b, i) => {
    b.classList.toggle('actif', DEFIS[i] === ch);
    b.classList.toggle('fait', !!faits[DEFIS[i].id]);
  });
}

function ouvrirDefi(i) {
  ch = DEFIS[i];
  table = {};
  for (const k in ch.donnees) table[k] = ch.donnees[k].slice();
  essaye = false;
  $('defi-titre').textContent = ch.titre;
  $('defi-consigne').textContent = ch.consigne;
  const sel = $('choix-ruban');
  sel.innerHTML = '';
  ch.rubans.forEach((w) => {
    const o = document.createElement('option');
    o.value = w; o.textContent = ch.vide ? 'Ruban vide' : fr(w);
    sel.appendChild(o);
  });
  sel.parentElement.parentElement.hidden = !!ch.vide;
  $('aide-table').textContent = ch.vide
    ? 'Choisis pour chaque cas ce que la tête écrit, où elle va et dans quel état elle passe. « Stop » arrête la machine.'
    : 'Les cartes grises sont déjà remplies. Complète les cartes en pointillés avec les menus. La carte utilisée à chaque pas s\'allume en vert.';
  $('btn-solution').disabled = true;
  $('btn-solution').textContent = 'Voir une solution';
  $('resultats').hidden = true;
  $('solution-note').hidden = true;
  $('zone-suivant').hidden = true;
  $('message').textContent = '';
  $('message').className = 'message';
  construireRegles();
  marquerActif();
  recommencer();
}

// ---------- Cartes de règles ----------
function nomLu(s) { return s === '_' ? 'une case vide' : 'un ' + s; }

function option(v, txt, choisi) {
  const o = document.createElement('option');
  o.value = v; o.textContent = txt;
  if (choisi) o.selected = true;
  return o;
}
function fabriquerSelect(vals, courant, onChange) {
  const s = document.createElement('select');
  s.appendChild(option('', '…', !courant));
  vals.forEach(([v, t]) => s.appendChild(option(v, t, courant === v)));
  s.addEventListener('change', () => onChange(s.value));
  return s;
}
function txt(t) { return document.createTextNode(t); }
function gras(t) { const b = document.createElement('b'); b.textContent = t; return b; }

function construireRegles() {
  const zone = $('regles');
  zone.innerHTML = '';
  ch.etats.forEach((e) => ch.lus.forEach((s) => {
    const k = cle(e, s);
    const c = document.createElement('div');
    c.className = 'carte';
    c.dataset.cle = k;
    const si = document.createElement('span');
    si.className = 'si';
    si.append(txt('Si je suis en état '), gras(e), txt(' et que je lis '), gras(s === '_' ? 'vide' : s));
    c.appendChild(si);
    const al = document.createElement('span');
    al.className = 'alors';
    c.appendChild(al);
    if (ch.donnees[k]) {
      c.classList.add('donnee');
      const r = ch.donnees[k];
      al.append(txt('→ j\'écris '), gras(NOM_SYM[r[0]]), txt(', '),
        gras(NOM_DIR[r[1]]), txt(', '), r[2] === STOP ? gras('je m\'arrête') : txt('état '), r[2] === STOP ? txt('') : gras(r[2]), txt('.'));
    } else {
      const r = () => (table[k] = table[k] || [null, null, null]);
      al.append(txt('→ j\'écris '),
        fabriquerSelect(ch.ecrits.map((v) => [v, NOM_SYM[v]]), table[k] && table[k][0], (v) => { r()[0] = v || null; change(c, k); }),
        txt(', je vais '),
        fabriquerSelect([['G', 'à gauche'], ['D', 'à droite'], ['S', 'je reste là']], table[k] && table[k][1], (v) => { r()[1] = v || null; change(c, k); }),
        txt(', je passe en '),
        fabriquerSelect(ch.etats.map((e2) => [e2, 'état ' + e2]).concat([[STOP, 'Stop (j\'arrête)']]), table[k] && table[k][2], (v) => { r()[2] = v || null; change(c, k); }));
      majIncomplete(c, k);
    }
    zone.appendChild(c);
  }));
}
function majIncomplete(c, k) {
  c.classList.toggle('incomplete', !regleComplete(table[k]));
}
function change(c, k) {
  majIncomplete(c, k);
  recommencer();
}
function allumer() {
  const prochain = machine && !machine.fini ? cle(machine.etat, lire(machine)) : null;
  document.querySelectorAll('.carte').forEach((c) => {
    c.classList.toggle('allume', c.dataset.cle === derniereCle);
    c.classList.toggle('prochain', c.dataset.cle === prochain);
  });
}

// ---------- Ruban ----------
function dessiner(ecrit) {
  const m = machine;
  const ks = Object.keys(m.bande).map(Number);
  let lo = Math.min(-3, m.tete - 3, ...ks.map((x) => x - 2));
  let hi = Math.max(Math.max(ruban0.length, 6) + 2, m.tete + 3, ...ks.map((x) => x + 2));
  const z = $('ruban');
  z.innerHTML = '';
  let cible = null;
  for (let i = lo; i <= hi; i++) {
    const col = document.createElement('div');
    col.className = 'col';
    const th = document.createElement('div');
    th.className = 'tete';
    if (i === m.tete) {
      const cb = document.createElement('div');
      cb.className = 'chariot';
      cb.textContent = m.fini ? (m.arret ? 'Stop' : '✗ ' + m.etat) : m.etat;
      const p = document.createElement('div');
      p.className = 'pointe';
      th.append(cb, p);
    }
    const c = document.createElement('div');
    const v = m.bande[i];
    c.className = 'cell' + (v ? '' : ' vide') + (i === m.tete ? ' sous-tete' : '') + (ecrit === i ? ' ecrit' : '');
    c.textContent = v || '';
    col.append(th, c);
    z.appendChild(col);
    if (i === m.tete) cible = col;
  }
  if (cible) {
    z.scrollLeft = cible.offsetLeft - z.clientWidth / 2 + cible.offsetWidth / 2;
  }
  $('c-etat').textContent = m.fini ? (m.arret ? 'arrêt' : 'bloquée') : m.etat;
  $('c-pas').textContent = m.pas;
  $('c-uns').textContent = nbUns(m);
}

function direEtat(t, classe) {
  $('etat-machine').textContent = t;
  $('etat-machine').className = 'message' + (classe ? ' ' + classe : '');
}

function recommencer() {
  gen++;
  lecture = false;
  ruban0 = ch.vide ? '' : $('choix-ruban').value;
  machine = nouvelleMachine(ch, ruban0);
  derniereCle = null;
  $('resultats').hidden = true;
  $('message').textContent = '';
  $('btn-lecture').textContent = '▶ Lecture';
  $('btn-pas').disabled = false;
  $('btn-lecture').disabled = false;
  direEtat('');
  dessiner();
  allumer();
}

function unPas() {
  if (machine.fini) return;
  if (machine.pas >= MAX_PAS) { machine.fini = true; machine.erreur = { type: 'boucle' }; }
  const avant = machine.tete;
  const k = pas(machine, table);
  derniereCle = k;
  dessiner(k ? avant : undefined);
  allumer();
  if (machine.fini) finDeLecture();
}
function finDeLecture() {
  lecture = false;
  $('btn-lecture').textContent = '▶ Lecture';
  $('btn-pas').disabled = true;
  $('btn-lecture').disabled = true;
  if (machine.erreur && machine.erreur.type === 'manque') {
    const e = machine.erreur;
    direEtat('La machine est bloquée : aucune règle complète pour « état ' + e.etat + ', je lis ' + (e.sym === '_' ? 'vide' : e.sym) + ' ». Complète la carte.', 'faux');
  } else {
    direEtat('La machine s\'est arrêtée en ' + machine.pas + ' pas. Ruban : ' + fr(texteBande(machine)) + '.', 'gagne');
  }
}
function boucleLecture() {
  const g = gen;
  if (!lecture || g !== gen) return;
  unPas();
  if (lecture && !machine.fini) {
    if (machine.pas >= 400) { lecture = false; $('btn-lecture').textContent = '▶ Lecture'; direEtat('Ça fait beaucoup de pas : je mets en pause. Utilise « Lancer le test » pour savoir si ça finit.', 'faux'); return; }
    setTimeout(boucleLecture, +$('vitesse').value);
  }
}

// ---------- Test ----------
function lancer() {
  essaye = true;
  $('btn-solution').disabled = false;
  const zone = $('resultats');
  zone.hidden = false;
  zone.innerHTML = '';
  const ul = document.createElement('ul');
  let reussis = 0;
  const comptes = ch.rubans.map((w) => simuler(ch, table, w));
  comptes.forEach((r) => {
    const li = document.createElement('li');
    if (ch.vide) {
      li.innerHTML = descriptionCastor(r);
    } else if (r.ok) {
      reussis++;
      li.innerHTML = '<span class="ok">✓ Réussi</span> : <code>' + fr(r.ruban) + '</code> → <code>' + fr(r.bande) + '</code>';
    } else {
      li.innerHTML = '<span class="ko">✗ Échec</span> sur <code>' + fr(r.ruban) + '</code> : ' + raison(r);
    }
    ul.appendChild(li);
  });
  zone.appendChild(ul);
  const msg = $('message');
  if (ch.vide) { bilanCastor(comptes[0], msg); return; }
  if (reussis === comptes.length) {
    msg.textContent = 'Bravo ! Ta machine réussit sur les ' + comptes.length + ' rubans.';
    msg.className = 'message gagne';
    faits[ch.id] = true;
    marquerActif();
    montrerSuivant();
  } else {
    msg.textContent = reussis + ' ruban' + (reussis > 1 ? 's' : '') + ' sur ' + comptes.length + ' réussi' + (reussis > 1 ? 's' : '') + '. Regarde les échecs et corrige ta table.';
    msg.className = 'message faux';
  }
}
function raison(r) {
  if (r.raison === 'manque') return 'la machine est bloquée (aucune règle complète pour l\'état ' + r.erreur.etat + ' sur ' + (r.erreur.sym === '_' ? 'une case vide' : 'un ' + r.erreur.sym) + ').';
  if (r.raison === 'boucle') return 'elle ne s\'arrête jamais (coupée après ' + MAX_PAS + ' pas).';
  if (r.raison === 'tete') return 'elle s\'arrête au mauvais endroit (pas sur la première case vide).';
  return 'je trouve <code>' + fr(r.bande) + '</code> au lieu de <code>' + fr(r.attendu) + '</code>.';
}
function descriptionCastor(r) {
  if (r.raison === 'manque') return '<span class="ko">✗</span> Machine bloquée : il manque la règle pour l\'état ' + r.erreur.etat + ' quand je lis ' + (r.erreur.sym === '_' ? 'une case vide' : 'un ' + r.erreur.sym) + '.';
  if (r.raison === 'boucle') return '<span class="ko">✗</span> Elle ne s\'arrête jamais (coupée après ' + MAX_PAS + ' pas). Ça ne compte pas.';
  return '<span class="ok">✓</span> La machine s\'arrête après <strong>' + r.pas + ' pas</strong> avec <strong>' + r.uns + ' un' + (r.uns > 1 ? 's' : '') + '</strong> sur le ruban : <code>' + fr(r.bande) + '</code>.';
}
function bilanCastor(r, msg) {
  if (!r.ok) { msg.textContent = 'Pas encore : la machine doit s\'arrêter.'; msg.className = 'message faux'; return; }
  if (r.uns >= ch.record) {
    msg.textContent = 'Record égalé : ' + r.uns + ' uns, comme les meilleurs mathématiciens !';
    msg.className = 'message gagne';
    faits[ch.id] = true; marquerActif(); montrerSuivant();
  } else {
    msg.textContent = r.uns + ' un' + (r.uns > 1 ? 's' : '') + '. Le record est ' + ch.record + '. Tu peux faire mieux !';
    msg.className = 'message faux';
  }
}
function montrerSuivant() {
  const i = DEFIS.indexOf(ch);
  $('zone-suivant').hidden = i >= DEFIS.length - 1;
}

function voirSolution() {
  for (const k in ch.solution) table[k] = ch.solution[k].slice();
  construireRegles();
  recommencer();
  const n = $('solution-note');
  n.hidden = false;
  n.innerHTML = '<h2>Une solution</h2><p>' + ch.explication + '</p><p>La table est remplie : appuie sur « Lancer le test » ou « Lecture » pour la voir tourner.</p>';
  $('btn-solution').textContent = 'Solution affichée';
}

// ---------- Branchements ----------
$('btn-pas').addEventListener('click', () => { lecture = false; $('btn-lecture').textContent = '▶ Lecture'; unPas(); });
$('btn-lecture').addEventListener('click', () => {
  if (machine.fini) return;
  lecture = !lecture;
  $('btn-lecture').textContent = lecture ? '⏸ Pause' : '▶ Lecture';
  if (lecture) boucleLecture();
});
$('btn-recommencer').addEventListener('click', recommencer);
$('choix-ruban').addEventListener('change', recommencer);
$('btn-lancer').addEventListener('click', lancer);
$('btn-solution').addEventListener('click', voirSolution);
$('btn-suivant').addEventListener('click', () => { ouvrirDefi(DEFIS.indexOf(ch) + 1); window.scrollTo({ top: 0, behavior: 'smooth' }); });

construireBoutons();
ouvrirDefi(0);
