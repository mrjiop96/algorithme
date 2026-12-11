// Moteur Enigma (3 rotors I, II, III, réflecteur B, anneaux AAA). Sans DOM : testable avec node.
var Enigma = (function () {
  var ROTORS = [
    { nom: 'I',   cablage: 'EKMFLGDQVZNTOWYHXUSPAIBRCJ', cran: 'Q' },
    { nom: 'II',  cablage: 'AJDKSIRUXBLHWTMCQGZNPYFVOE', cran: 'E' },
    { nom: 'III', cablage: 'BDFHJLCPRTXVZNYEIWGAKMUSQO', cran: 'V' }
  ];
  var REFLECTEUR = 'YRUHQSLDPXNGOKMIEBFZCWVJAT';
  function num(c) { return c.charCodeAt(0) - 65; }
  function lettre(n) { return String.fromCharCode(65 + ((n % 26) + 26) % 26); }
  var AV = ROTORS.map(function (r) { return r.cablage.split('').map(num); });
  var AR = AV.map(function (w) { var inv = []; w.forEach(function (v, i) { inv[v] = i; }); return inv; });
  var REF = REFLECTEUR.split('').map(num);
  var CRAN = ROTORS.map(function (r) { return num(r.cran); });

  // Tableau de connexions : "AB CD" -> table de 26 (null si texte invalide)
  function tableau(texte) {
    var t = []; for (var i = 0; i < 26; i++) t[i] = i;
    var paires = (texte || '').toUpperCase().replace(/[^A-Z ]/g, ' ').split(/\s+/).filter(Boolean);
    if (paires.length > 10) return null;
    for (var k = 0; k < paires.length; k++) {
      var p = paires[k];
      if (p.length !== 2) return null;
      var a = num(p[0]), b = num(p[1]);
      if (a === b || t[a] !== a || t[b] !== b) return null;
      t[a] = b; t[b] = a;
    }
    return t;
  }
  var SANS = tableau('');

  // pos = [gauche, milieu, droit] (0..25). Renvoie la nouvelle position (double pas compris).
  function avance(pos) {
    var g = pos[0], m = pos[1], d = pos[2];
    if (m === CRAN[1]) { g = (g + 1) % 26; m = (m + 1) % 26; }
    else if (d === CRAN[2]) { m = (m + 1) % 26; }
    d = (d + 1) % 26;
    return [g, m, d];
  }
  function av(r, p, c) { return (AV[r][(c + p) % 26] - p + 26) % 26; }
  function ar(r, p, c) { return (AR[r][(c + p) % 26] - p + 26) % 26; }

  // Une lettre : avance les rotors puis traverse la machine. Renvoie { pos, sortie, chemin }.
  function lettreMachine(pos, plug, c) {
    plug = plug || SANS;
    var p = avance(pos);
    var a1 = plug[c];
    var r1 = av(2, p[2], a1), m1 = av(1, p[1], r1), l1 = av(0, p[0], m1);
    var rf = REF[l1];
    var l2 = ar(0, p[0], rf), m2 = ar(1, p[1], l2), r2 = ar(2, p[2], m2);
    var s = plug[r2];
    return { pos: p, sortie: s, chemin: { clavier: c, tableau: a1, d1: r1, m1: m1, g1: l1, refl: rf, g2: l2, m2: m2, d2: r2, lampe: s } };
  }
  // Texte entier (lettres A-Z seulement). Renvoie le texte de sortie.
  function chiffre(texte, depart, plug) {
    var pos = depart.slice(), out = '';
    for (var i = 0; i < texte.length; i++) {
      var r = lettreMachine(pos, plug, num(texte[i]));
      pos = r.pos; out += lettre(r.sortie);
    }
    return out;
  }
  function posVersTexte(p) { return lettre(p[0]) + lettre(p[1]) + lettre(p[2]); }

  return { ROTORS: ROTORS, REFLECTEUR: REFLECTEUR, num: num, lettre: lettre, tableau: tableau, avance: avance,
           lettreMachine: lettreMachine, chiffre: chiffre, posVersTexte: posVersTexte };
})();
if (typeof module !== 'undefined') module.exports = Enigma;
