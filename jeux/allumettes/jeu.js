// La boîte d'allumettes qui joue : apprentissage par récompense (machine MENACE, Donald Michie, 1961).
// Partie 1 : moteur (sans écran, testable avec node). Partie 2 : affichage.

// =====================================================================
// 1. MOTEUR
// =====================================================================

// Choisit un indice au hasard, avec une chance proportionnelle à son poids.
function tirerPoids(poids) {
  let total = 0;
  for (const p of poids) total += p;
  if (total <= 0) return -1;
  let r = Math.random() * total;
  for (let i = 0; i < poids.length; i++) {
    r -= poids[i];
    if (r < 0) return i;
  }
  return poids.length - 1;
}

// ---------- Jeu des allumettes ----------
const NIM_DEPART = 10;
const NIM_INIT = 3;       // perles de chaque couleur au départ
const NIM_GAIN = 3;       // perles ajoutées après une victoire
const NIM_PERTE = 1;      // perles retirées après une défaite

let nimBoites;            // nimBoites[n] = [ignoré, perles « prendre 1 », perles « prendre 2 »]
function nimRaz() {
  nimBoites = [];
  for (let n = 1; n <= NIM_DEPART; n++) nimBoites[n] = [0, NIM_INIT, n >= 2 ? NIM_INIT : 0];
}
function nimTirer(n) {
  const b = nimBoites[n];
  return tirerPoids([b[1], b[2]]) + 1;
}
function nimAdversaire(n, type) {
  if (type === 'parfait' && n % 3 !== 0) return n % 3;
  return 1 + Math.floor(Math.random() * Math.min(2, n));
}
// Règle des boîtes : une boîte garde toujours au moins une perle (on ne retire jamais la dernière).
function nimRecompense(utilises, gagne) {
  for (const [n, t] of utilises) {
    const b = nimBoites[n];
    if (gagne) b[t] += NIM_GAIN;
    else if (b[1] + b[2] > 1 && b[t] > 0) b[t] -= NIM_PERTE;
  }
}
function nimPartieAuto(type) {
  let n = NIM_DEPART;
  const util = [];
  let gagne;
  for (;;) {
    const t = nimTirer(n);
    util.push([n, t]);
    n -= t;
    if (n === 0) { gagne = true; break; }
    n -= nimAdversaire(n, type);
    if (n === 0) { gagne = false; break; }
  }
  nimRecompense(util, gagne);
  return gagne ? 'V' : 'D';
}

// ---------- Morpion ----------
const LIGNES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
// Les 8 façons de tourner / retourner la grille.
const SYMETRIES = (() => {
  const rot = [6,3,0,7,4,1,8,5,2], mir = [2,1,0,5,4,3,8,7,6];
  const vus = new Map([['0,1,2,3,4,5,6,7,8', [0,1,2,3,4,5,6,7,8]]]);
  let ajout = true;
  while (ajout) {
    ajout = false;
    for (const p of [...vus.values()]) {
      for (const g of [rot, mir]) {
        const q = p.map((x) => g[x]);
        if (!vus.has(q.join())) { vus.set(q.join(), q); ajout = true; }
      }
    }
  }
  return [...vus.values()];
})();

function gagnant(b) {
  for (const [x, y, z] of LIGNES) if (b[x] !== '.' && b[x] === b[y] && b[y] === b[z]) return b[x];
  return '';
}
function libres(b) {
  const r = [];
  for (let i = 0; i < 9; i++) if (b[i] === '.') r.push(i);
  return r;
}
// Forme « canonique » d'une grille : la plus petite parmi ses 8 rotations / miroirs.
// canon[i] = grille[t[i]] : la case i de la boîte correspond à la vraie case t[i].
function canonique(b) {
  let meilleur = null, mt = null;
  for (const t of SYMETRIES) {
    const s = t.map((i) => b[i]).join('');
    if (meilleur === null || s < meilleur) { meilleur = s; mt = t; }
  }
  return { cle: meilleur, t: mt };
}

let mBoites = new Map();
function mRaz() { mBoites = new Map(); }
function mBoite(b) {
  const { cle, t } = canonique(b);
  let boite = mBoites.get(cle);
  if (!boite) {
    const pieces = 9 - libres(b).length;
    const init = Math.max(1, 4 - pieces / 2);   // 4, 3, 2, 1… comme MENACE : moins de choix à la fin
    boite = { perles: [...cle].map((c) => (c === '.' ? init : 0)) };
    mBoites.set(cle, boite);
  }
  return { boite, t, cle };
}
// La machine (X) choisit une case réelle ; renvoie aussi de quoi la récompenser plus tard.
function mTirer(b) {
  const { boite, t } = mBoite(b);
  let c = tirerPoids(boite.perles);
  if (c < 0) c = tirerPoids(boite.perles.map((p, i) => (canonique(b).cle[i] === '.' ? 1 : 0)));
  return { reel: t[c], boite, c };
}
// gain : 'V' +3, 'N' +1, 'D' −1 (sans jamais retirer la dernière perle de la boîte).
function mRecompense(utilises, res) {
  for (const { boite, c } of utilises) {
    const p = boite.perles;
    if (res === 'V') p[c] += 3;
    else if (res === 'N') p[c] += 1;
    else if (p.reduce((a, x) => a + x, 0) > 1 && p[c] > 0) p[c] -= 1;
  }
}

// Joueur parfait (minimax) : X maximise, O minimise. +1 X gagne, 0 nul, −1 O gagne.
const memoMinimax = new Map();
function valeur(b, j) {
  const w = gagnant(b);
  if (w) return w === 'X' ? 1 : -1;
  const l = libres(b);
  if (!l.length) return 0;
  const cle = b.join('') + j;
  if (memoMinimax.has(cle)) return memoMinimax.get(cle);
  let v = j === 'X' ? -2 : 2;
  for (const i of l) {
    b[i] = j;
    const w2 = valeur(b, j === 'X' ? 'O' : 'X');
    b[i] = '.';
    v = j === 'X' ? Math.max(v, w2) : Math.min(v, w2);
  }
  memoMinimax.set(cle, v);
  return v;
}
// Tous les meilleurs coups de O.
function coupsParfaitsO(b) {
  let best = 2, liste = [];
  for (const i of libres(b)) {
    b[i] = 'O';
    const v = valeur(b, 'X');
    b[i] = '.';
    if (v < best) { best = v; liste = [i]; } else if (v === best) liste.push(i);
  }
  return liste;
}
function mAdversaire(b, type) {
  const l = type === 'parfait' ? coupsParfaitsO(b) : libres(b);
  return l[Math.floor(Math.random() * l.length)];
}
function mPartieAuto(type) {
  const b = Array(9).fill('.');
  const util = [];
  let res;
  for (;;) {
    const m = mTirer(b);
    util.push(m);
    b[m.reel] = 'X';
    if (gagnant(b)) { res = 'V'; break; }
    if (!libres(b).length) { res = 'N'; break; }
    b[mAdversaire(b, type)] = 'O';
    if (gagnant(b)) { res = 'D'; break; }
  }
  mRecompense(util, res);
  return res;
}
// Nombre de boîtes nécessaires : toutes les situations (à symétrie près) où la machine doit jouer.
function mCompterBoites() {
  const vus = new Set();
  (function explorer(b) {
    if (gagnant(b) || !libres(b).length) return;
    const cle = canonique(b).cle;
    if (vus.has(cle)) return;
    vus.add(cle);
    for (const i of libres(b)) {
      b[i] = 'X';
      if (!gagnant(b) && libres(b).length) {
        for (const j of libres(b)) { b[j] = 'O'; explorer(b); b[j] = '.'; }
      }
      b[i] = '.';
    }
  })(Array(9).fill('.'));
  return vus.size;
}

nimRaz();
mRaz();

if (typeof module !== 'undefined') {
  module.exports = {
    get nimBoites() { return nimBoites; }, nimRaz, nimPartieAuto, nimTirer, mPartieAuto, mRaz, mBoites: () => mBoites,
    gagnant, libres, valeur, coupsParfaitsO, mCompterBoites, canonique,
  };
}

// =====================================================================
// 2. AFFICHAGE
// =====================================================================
if (typeof document !== 'undefined') (function () {
  const $ = (id) => document.getElementById(id);
  const NBSP = ' ';
  let mode = 'nim';
  let gen = 0;                 // change à chaque remise à zéro : coupe les animations en cours
  let entraine = false;        // un entraînement automatique est en cours

  function apres(f, ms) { const g = gen; setTimeout(() => { if (g === gen) f(); }, ms); }
  function fr(n) { return n.toLocaleString('fr-FR').replace(/\s/g, NBSP); }
  function pct(a, b) { return b ? Math.round((100 * a) / b) : 0; }

  // ---------- Courbe générique ----------
  function dessinerCourbe(svg, hist, fen, series) {
    const W = 600, H = 220, gx = 44, gd = 14, gh = 14, gb = 30;
    let s = '';
    for (let v = 0; v <= 100; v += 25) {
      const y = H - gb - ((H - gb - gh) * v) / 100;
      s += `<line x1="${gx}" x2="${W - gd}" y1="${y}" y2="${y}" stroke="${v === 0 ? '#889' : '#e4ded2'}"/>`;
      s += `<text x="${gx - 6}" y="${y + 4}" text-anchor="end">${v} %</text>`;
    }
    const n = hist.length;
    if (!n) {
      s += `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" style="font-size:14px">Pas encore de partie : joue ou lance un entraînement.</text>`;
      svg.innerHTML = s; return;
    }
    const xmax = Math.max(n, fen);
    const X = (i) => gx + ((W - gx - gd) * i) / xmax;
    const Y = (v) => H - gb - ((H - gb - gh) * v) / 100;
    s += `<text x="${gx}" y="${H - 8}">0</text><text x="${W - gd}" y="${H - 8}" text-anchor="end">${fr(xmax)} parties</text>`;
    const pas = Math.max(1, Math.floor(n / 200));
    for (const { lettre, couleur } of series) {
      const pref = [0];
      for (let i = 0; i < n; i++) pref.push(pref[i] + (hist[i] === lettre ? 1 : 0));
      let pts = '';
      for (let i = pas; i <= n; i += pas) {
        const d = Math.max(0, i - fen);
        pts += `${X(i).toFixed(1)},${Y((100 * (pref[i] - pref[d])) / (i - d)).toFixed(1)} `;
      }
      s += `<polyline points="${pts}" fill="none" stroke="${couleur}" stroke-width="2.5" stroke-linejoin="round"/>`;
    }
    svg.innerHTML = s;
  }
  function compte(h, a, b) {
    const t = { V: 0, N: 0, D: 0 };
    for (let i = a; i < b; i++) t[h[i]]++;
    return t;
  }

  // =====================================================================
  // MODE 1 : LES ALLUMETTES
  // =====================================================================
  let nimHist = [];
  let nimN, nimUtil, nimMarques = {}, nimEnCours = false;

  function nimTable() {
    const t = $('table-nim');
    t.innerHTML = '';
    for (let i = 0; i < NIM_DEPART; i++) {
      const a = document.createElement('div');
      a.className = 'alu' + (i >= nimN ? ' parti' : '');
      t.appendChild(a);
    }
  }
  function nimBoutons() {
    const actif = !nimEnCours && !entraine && nimN > 0;
    $('nim-1').disabled = !actif;
    $('nim-2').disabled = !actif || nimN < 2;
    $('nim-rejouer').disabled = entraine;
  }
  function nimAfficherBoites(courante) {
    const zone = $('nim-boites');
    zone.innerHTML = '';
    for (let n = NIM_DEPART; n >= 1; n--) {
      const b = nimBoites[n];
      const total = b[1] + b[2];
      const f = Math.min(1, 60 / total);
      const d1 = b[1] ? Math.max(1, Math.round(b[1] * f)) : 0;
      const d2 = b[2] ? Math.max(1, Math.round(b[2] * f)) : 0;
      const m = nimMarques[n];
      const el = document.createElement('div');
      el.className = 'boite' + (courante === n ? ' en-cours' : '') + (m ? (m.d > 0 ? ' plus' : ' moins') : '');
      let badge = '';
      if (m) {
        badge = m.d > 0 ? `+${m.d} <span class="perle p${m.t}"></span>` : (m.d < 0 ? `−${-m.d} <span class="perle p${m.t}"></span>` : 'rien à retirer');
      }
      el.innerHTML =
        `<div class="tete"><span>${n} allumette${n > 1 ? 's' : ''}</span></div>` +
        `<div class="nuage">${'<span class="perle p1"></span>'.repeat(d1)}${'<span class="perle p2"></span>'.repeat(d2)}</div>` +
        `<div class="chiffres"><span class="perle p1"></span> ${b[1]}${n >= 2 ? ` · <span class="perle p2"></span> ${b[2]}` : ''}</div>` +
        `<div class="badge ${m && m.d > 0 ? 'b-plus' : 'b-moins'}">${badge}</div>`;
      zone.appendChild(el);
    }
  }
  function nimCourbe() {
    dessinerCourbe($('nim-courbe'), nimHist, 20, [{ lettre: 'V', couleur: '#2f8f5b' }]);
    const n = nimHist.length;
    $('nim-stat').textContent = n ? `${fr(n)} partie${n > 1 ? 's' : ''} jouée${n > 1 ? 's' : ''} par la machine.` : '';
    const bilan = $('nim-bilan');
    if (n >= 40) {
      const a = compte(nimHist, 0, 20), z = compte(nimHist, n - 20, n);
      bilan.hidden = false;
      bilan.innerHTML = `<p><strong>Au début</strong> (20 premières parties) : la machine en a gagné ${pct(a.V, 20)} %.</p>` +
        `<p><strong>Maintenant</strong> (20 dernières) : ${pct(z.V, 20)} %.</p>` +
        `<p>Personne ne lui a expliqué la stratégie. Regarde les boîtes : presque toutes les perles sont de la bonne couleur. Le secret : <em>laisser un nombre d'allumettes qui est un multiple de 3</em> (9, 6, 3, puis 0). Alors, quoi que l'autre prenne, tu peux compléter pour faire 3.</p>`;
    } else bilan.hidden = true;
  }
  function nimMessage(t, cls) { const m = $('nim-msg'); m.textContent = t; m.className = 'message' + (cls ? ' ' + cls : ''); }

  function nimDebut() {
    gen++;
    nimN = NIM_DEPART; nimUtil = []; nimMarques = {}; nimEnCours = true;
    nimTable(); nimBoutons(); nimAfficherBoites(null);
    nimMessage('La machine réfléchit…');
    apres(nimTourMachine, 600);
  }
  function nimTourMachine() {
    const n = nimN;
    nimAfficherBoites(n);
    const t = nimTirer(n);
    nimMessage(`La machine ouvre la boîte « ${n} allumette${n > 1 ? 's' : ''} » et tire une perle ${t === 1 ? 'orange' : 'bleue'} : elle prend ${t}.`);
    apres(() => {
      nimUtil.push([n, t]);
      nimN -= t;
      nimTable();
      if (nimN === 0) return nimFin(true);
      nimEnCours = false; nimBoutons();
      nimMessage(`À toi : il reste ${nimN} allumette${nimN > 1 ? 's' : ''}.`);
      nimAfficherBoites(null);
    }, 1100);
  }
  function nimClic(t) {
    if (nimEnCours || entraine || t > nimN) return;
    nimN -= t; nimTable();
    if (nimN === 0) return nimFin(false);
    nimEnCours = true; nimBoutons();
    nimMessage('La machine réfléchit…');
    apres(nimTourMachine, 600);
  }
  function nimFin(gagne) {
    const avant = {};
    for (const [n, t] of nimUtil) avant[n] = nimBoites[n][t];
    nimRecompense(nimUtil, gagne);
    nimMarques = {};
    for (const [n, t] of nimUtil) nimMarques[n] = { t, d: nimBoites[n][t] - avant[n] };
    nimHist.push(gagne ? 'V' : 'D');
    nimEnCours = false; nimN = 0; nimBoutons();
    nimMessage(gagne
      ? `La machine prend la dernière : elle gagne. On ajoute ${NIM_GAIN} perles de la couleur jouée dans chaque boîte utilisée.`
      : `Tu prends la dernière : tu gagnes ! La machine est punie : on retire une perle de la couleur jouée dans chaque boîte utilisée.`,
      gagne ? 'perdu' : 'gagne');
    nimAfficherBoites(null);
    nimCourbe();
  }

  function nimEntrainer(adv, total) {
    gen++;
    entraine = true; nimEnCours = true; nimMarques = {};
    nimBoutons(); setEntrainBoutons(true);
    nimMessage(`Entraînement : ${total} parties contre un joueur ${adv === 'parfait' ? 'parfait' : 'au hasard'}…`);
    let fait = 0;
    const g = gen;
    (function tour() {
      if (g !== gen) return;
      for (let i = 0; i < 10 && fait < total; i++, fait++) nimHist.push(nimPartieAuto(adv));
      nimAfficherBoites(null); nimCourbe();
      if (fait < total) return void setTimeout(tour, 45);
      entraine = false; setEntrainBoutons(false);
      nimDebut();
    })();
  }
  function setEntrainBoutons(oui) {
    document.querySelectorAll('#panneau-nim .vert, #panneau-morpion .vert, #nim-raz, #m-raz').forEach((b) => { b.disabled = oui; });
  }
  function nimEffacer() {
    nimRaz(); nimHist = [];
    nimCourbe(); nimDebut();
  }

  // =====================================================================
  // MODE 2 : LE MORPION DE MENACE
  // =====================================================================
  let mHist = [];
  let mB, mUtil, mEnCours = false, mFinie = true, mDerniere = null;

  function mMessage(t, cls) { const m = $('m-msg'); m.textContent = t; m.className = 'message' + (cls ? ' ' + cls : ''); }
  function mGrille(gagnantes) {
    const g = $('m-grille');
    g.innerHTML = '';
    for (let i = 0; i < 9; i++) {
      const b = document.createElement('button');
      const v = mB[i];
      b.className = 'm-case ' + (v === '.' ? 'libre' : v) + (gagnantes && gagnantes.includes(i) ? ' gagnante' : '');
      b.textContent = v === '.' ? '' : v;
      b.setAttribute('aria-label', 'Case ' + (i + 1) + (v === '.' ? ', libre' : ', ' + v));
      b.disabled = v !== '.' || mEnCours || mFinie || entraine;
      b.addEventListener('click', () => mClic(i));
      g.appendChild(b);
    }
  }
  function mAfficherBoite(b, choisie) {
    const { boite, t } = mBoite(b);
    const reel = Array(9).fill(0);
    boite.perles.forEach((p, c) => { reel[t[c]] = p; });
    let total = 0;
    for (let i = 0; i < 9; i++) if (b[i] === '.') total += reel[i];
    let s = '<line x1="100" x2="100" y1="0" y2="300" stroke="#cfc8bc" stroke-width="3"/><line x1="200" x2="200" y1="0" y2="300" stroke="#cfc8bc" stroke-width="3"/>' +
            '<line y1="100" y2="100" x1="0" x2="300" stroke="#cfc8bc" stroke-width="3"/><line y1="200" y2="200" x1="0" x2="300" stroke="#cfc8bc" stroke-width="3"/>';
    for (let i = 0; i < 9; i++) {
      const cx = (i % 3) * 100 + 50, cy = Math.floor(i / 3) * 100 + 50;
      if (b[i] !== '.') {
        s += `<text x="${cx}" y="${cy + 20}" text-anchor="middle" font-size="60" font-weight="700" fill="${b[i] === 'X' ? '#e0662f' : '#3b7dd8'}" opacity=".45">${b[i]}</text>`;
      } else if (reel[i] > 0 && total > 0) {
        const r = Math.max(9, 44 * Math.sqrt(reel[i] / total));
        s += `<circle cx="${cx}" cy="${cy}" r="${r.toFixed(1)}" fill="hsl(${i * 40} 60% 48%)"${choisie === i ? ' stroke="#22303c" stroke-width="4"' : ''}/>`;
        s += `<text x="${cx}" y="${cy + 5}" text-anchor="middle" font-size="${r > 14 ? 15 : 11}" font-weight="700" fill="#fff">${reel[i]}</text>`;
      }
    }
    $('m-boite').innerHTML = s;
  }
  function mStats() {
    const n = mHist.length;
    $('m-stat').textContent = `${mBoites.size} boîte${mBoites.size > 1 ? 's' : ''} déjà servie${mBoites.size > 1 ? 's' : ''} sur ${mTotal} · ${fr(n)} partie${n > 1 ? 's' : ''} jouée${n > 1 ? 's' : ''}.`;
    dessinerCourbe($('m-courbe'), mHist, 50, [
      { lettre: 'V', couleur: '#2f8f5b' }, { lettre: 'N', couleur: '#3b7dd8' }, { lettre: 'D', couleur: '#e0662f' }]);
    const bilan = $('m-bilan');
    if (n >= 100) {
      const a = compte(mHist, 0, 50), z = compte(mHist, n - 50, n);
      const f = (c) => `${pct(c.V, 50)} % de victoires, ${pct(c.N, 50)} % de nuls, ${pct(c.D, 50)} % de défaites`;
      bilan.hidden = false;
      bilan.innerHTML = `<p><strong>Au début</strong> (50 premières parties) : ${f(a)}.</p><p><strong>Maintenant</strong> (50 dernières) : ${f(z)}.</p>` +
        `<p>Contre un joueur parfait, la machine ne peut pas gagner : le mieux est le match nul. Contre le hasard, elle apprend à gagner, car le hasard se trompe souvent.</p>`;
    } else bilan.hidden = true;
  }

  function mDebut() {
    gen++;
    mB = Array(9).fill('.'); mUtil = []; mFinie = false; mEnCours = true; mDerniere = null;
    mMessage('La machine (X) ouvre la boîte de la situation…');
    mGrille(); mAfficherBoite(mB);
    apres(mTourMachine, 600);
  }
  function mTourMachine() {
    const m = mTirer(mB);
    mUtil.push(m);
    mAfficherBoite(mB, m.reel);
    mMessage('La machine tire une perle au hasard dans la boîte…');
    apres(() => {
      mB[m.reel] = 'X';
      if (mVerifier()) return;
      mEnCours = false;
      mMessage('À toi de jouer (O).');
      mGrille();
    }, 1100);
  }
  function mClic(i) {
    if (mEnCours || mFinie || entraine || mB[i] !== '.') return;
    mB[i] = 'O';
    if (mVerifier()) return;
    mEnCours = true; mGrille();
    mMessage('La machine réfléchit…');
    apres(mTourMachine, 500);
  }
  // Teste la fin de partie ; renvoie vrai si elle est terminée.
  function mVerifier() {
    const w = gagnant(mB);
    if (!w && libres(mB).length) { mGrille(); return false; }
    const res = w === 'X' ? 'V' : w === 'O' ? 'D' : 'N';
    mFinie = true; mEnCours = false;
    mRecompense(mUtil, res);
    mHist.push(res);
    const k = mUtil.length;
    const ligne = w ? LIGNES.find(([x, y, z]) => mB[x] === w && mB[y] === w && mB[z] === w) : null;
    mGrille(ligne);
    if (res === 'V') mMessage(`La machine gagne ! Elle ajoute 3 perles de la couleur jouée dans chacune des ${k} boîtes utilisées.`, 'perdu');
    else if (res === 'N') mMessage(`Match nul. La machine ajoute 1 perle de la couleur jouée dans chacune des ${k} boîtes utilisées.`);
    else mMessage(`Tu gagnes ! La machine est punie : elle retire 1 perle de la couleur jouée dans chacune des ${k} boîtes utilisées.`, 'gagne');
    mStats();
    return true;
  }

  function mEntrainer(adv, total) {
    gen++;
    entraine = true; mFinie = true; mEnCours = true;
    mGrille(); setEntrainBoutons(true);
    mMessage(`Entraînement : ${fr(total)} parties contre un joueur ${adv === 'parfait' ? 'parfait' : 'au hasard'}…`);
    let fait = 0;
    const g = gen;
    (function tour() {
      if (g !== gen) return;
      for (let i = 0; i < 50 && fait < total; i++, fait++) mHist.push(mPartieAuto(adv));
      mStats();
      if (fait < total) return void setTimeout(tour, 20);
      entraine = false; setEntrainBoutons(false);
      mDebut();
    })();
  }
  function mEffacer() { mRaz(); mHist = []; mStats(); mDebut(); }

  // =====================================================================
  // Modes et démarrage
  // =====================================================================
  let mTotal = 0;
  function choisirMode(m) {
    if (entraine) return;
    mode = m;
    $('btn-mode-nim').classList.toggle('actif', m === 'nim');
    $('btn-mode-morpion').classList.toggle('actif', m === 'morpion');
    $('panneau-nim').hidden = m !== 'nim';
    $('panneau-morpion').hidden = m !== 'morpion';
    $('txt-nul').innerHTML = m === 'morpion' ? '<strong>Match nul</strong> → on en ajoute une seule.' : '&nbsp;';
    if (m === 'nim') nimDebut(); else mDebut();
  }

  $('btn-mode-nim').addEventListener('click', () => choisirMode('nim'));
  $('btn-mode-morpion').addEventListener('click', () => choisirMode('morpion'));
  $('nim-1').addEventListener('click', () => nimClic(1));
  $('nim-2').addEventListener('click', () => nimClic(2));
  $('nim-rejouer').addEventListener('click', nimDebut);
  $('nim-e-hasard').addEventListener('click', () => nimEntrainer('hasard', 100));
  $('nim-e-parfait').addEventListener('click', () => nimEntrainer('parfait', 100));
  $('nim-raz').addEventListener('click', nimEffacer);
  $('m-rejouer').addEventListener('click', () => { if (!entraine) mDebut(); });
  $('m-raz').addEventListener('click', mEffacer);
  document.querySelectorAll('#panneau-morpion [data-n]').forEach((b) =>
    b.addEventListener('click', () => mEntrainer(b.dataset.adv, Number(b.dataset.n))));

  mTotal = mCompterBoites();
  $('m-nb-boites').textContent = mTotal;
  nimCourbe(); mStats();
  mB = Array(9).fill('.'); mAfficherBoite(mB); mGrille();
  choisirMode('nim');
})();
