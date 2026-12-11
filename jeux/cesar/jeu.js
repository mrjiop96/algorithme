(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  var PAS = 360 / 26;

  /* Fréquences des lettres en français (en %) */
  var FREQ = [8.1, 1.1, 3.2, 3.7, 17.4, 1.1, 1.1, 0.8, 7.6, 0.3, 0.1, 5.5, 3.0, 7.2, 5.3, 3.0, 1.4, 6.6, 7.9, 7.2, 6.3, 1.9, 0.1, 0.4, 0.3, 0.1];

  /* Messages (majuscules, sans accents) */
  var NIV1 = [
    "RENDEZ-VOUS AU PIED DU SPHINX A MINUIT",
    "CESAR ARRIVE DEMAIN AVEC TOUTES SES LEGIONS",
    "LE TRESOR EST CACHE SOUS LE PALMIER",
    "LE CALIFE AIME LES LIVRES ET LES SECRETS"
  ];
  var NIV2 = [
    "LES SCRIBES DE MEMPHIS ECRIVAIENT LEURS SECRETS SUR DES PAPYRUS, MAIS UN SECRET N'EST PAS BIEN GARDE SI TOUT LE MONDE PEUT LE LIRE. A ROME, UN GENERAL ENVOYAIT DES MESSAGES A SES SOLDATS ET CRAIGNAIT QUE LES MESSAGERS SOIENT PRIS. IL DECIDA DE DECALER CHAQUE LETTRE DE TROIS PLACES. PERSONNE NE POUVAIT LIRE LE MESSAGE SANS CONNAITRE LA REGLE. MAIS UNE REGLE SE DEVINE : IL SUFFIT DE COMPTER LES LETTRES, ET LA PLUS FREQUENTE EST SOUVENT LE E.",
    "A BAGDAD, LE CALIFE POSSEDAIT UNE GRANDE BIBLIOTHEQUE, ET LES SAVANTS Y VENAIENT DE TOUT LE PAYS. UN SOIR, UN MESSAGE SECRET ARRIVA, ECRIT AVEC DES LETTRES ETRANGES. PERSONNE NE SAVAIT LE LIRE, SAUF UN SEUL HOMME, QUI AVAIT REMARQUE QUE CERTAINES LETTRES REVENAIENT TRES SOUVENT. IL LES COMPTA PATIEMMENT, UNE A UNE, PUIS IL COMPARA LE RESULTAT AVEC LES LETTRES D'UN LIVRE CONNU. LE SECRET TOMBA EN QUELQUES MINUTES."
  ];
  var NIV3 = [
    "AU COEUR DE BAGDAD, LE SAVANT AL-KINDI COMPTAIT LES LETTRES DES MESSAGES SECRETS. IL AVAIT TROUVE LA FAILLE : DANS CHAQUE LANGUE, CERTAINES LETTRES REVIENNENT PLUS SOUVENT QUE LES AUTRES.",
    "LES PRETRES D'EGYPTE GARDAIENT LEURS SECRETS DANS DES SIGNES ETRANGES. UN VOLEUR DE PAPYRUS A PASSE TOUTE UNE NUIT A LES COPIER, MAIS IL N'A RIEN COMPRIS : LE CODE ETAIT TROP BIEN CACHE.",
    "A ROME, UN MESSAGER COURT TOUTE LA NUIT AVEC UNE LETTRE POUR LE GENERAL. SI L'ENNEMI LA VOIT, IL NE VERRA QUE DES LETTRES SANS SENS. SEUL LE GENERAL CONNAIT LA CLE."
  ];

  /* ---------- Outils ---------- */
  function $(id) { return document.getElementById(id); }
  function mod(n, m) { return ((n % m) + m) % m; }
  function normalise(s) {
    return s.toUpperCase().replace(/Œ/g, "OE").replace(/Æ/g, "AE")
      .normalize("NFD").replace(/[̀-ͯ]/g, "");
  }
  function decale(texte, k) {
    var out = "";
    for (var i = 0; i < texte.length; i++) {
      var p = ALPHA.indexOf(texte[i]);
      out += p < 0 ? texte[i] : ALPHA[mod(p + k, 26)];
    }
    return out;
  }
  function compte(texte) {
    var n = []; for (var i = 0; i < 26; i++) n.push(0);
    for (var j = 0; j < texte.length; j++) { var p = ALPHA.indexOf(texte[j]); if (p >= 0) n[p]++; }
    return n;
  }
  function el(nom, attrs, parent) {
    var e = document.createElementNS(NS, nom);
    for (var a in attrs) e.setAttribute(a, attrs[a]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function html(nom, classe, texte, parent) {
    var e = document.createElement(nom);
    if (classe) e.className = classe;
    if (texte !== undefined) e.textContent = texte;
    if (parent) parent.appendChild(e);
    return e;
  }
  function alea(n) { return Math.floor(Math.random() * n); }

  /* ---------- Modes ---------- */
  var panCoder = $("panneau-coder"), panCasser = $("panneau-casser");
  function montreMode(coder) {
    panCoder.hidden = !coder; panCasser.hidden = coder;
    $("btn-mode-coder").classList.toggle("actif", coder);
    $("btn-mode-casser").classList.toggle("actif", !coder);
    if (!coder) lanceNiveau(niveau);
  }
  $("btn-mode-coder").onclick = function () { montreMode(true); };
  $("btn-mode-casser").onclick = function () { montreMode(false); };

  /* ====================== MODE CODER ====================== */
  var decCoder = 3, modeChiffre = true;
  var roue = $("roue"), groupeInt;

  (function dessineRoue() {
    el("circle", { cx: 150, cy: 150, r: 142, "class": "ext" }, roue);
    el("circle", { cx: 150, cy: 150, r: 108, "class": "int" }, roue);
    el("circle", { cx: 150, cy: 150, r: 74, "class": "centre" }, roue);
    for (var i = 0; i < 26; i++) {
      var t = el("text", { x: 0, y: 0, "class": "ext-l", transform: "translate(150 150) rotate(" + (i * PAS) + ") translate(0 -125)" }, roue);
      t.textContent = ALPHA[i];
    }
    groupeInt = el("g", {}, roue);
    for (var j = 0; j < 26; j++) {
      var u = el("text", { x: 0, y: 0, "class": "int-l", transform: "rotate(" + (j * PAS) + ") translate(0 -91)" }, groupeInt);
      u.textContent = ALPHA[j];
    }
    el("text", { x: 150, y: 150, "class": "ext-l", style: "font-size:34px" }, roue).textContent = "🏛";
  })();

  function majCoder() {
    groupeInt.setAttribute("transform", "translate(150 150) rotate(" + (decCoder * PAS) + ")");
    $("c-decalage").textContent = decCoder;
    $("btn-cesar").classList.toggle("actif", decCoder === 3);
    var ex = [], k = modeChiffre ? decCoder : -decCoder;
    for (var i = 0; i < 3; i++) {
      ex.push(modeChiffre ? ALPHA[i] + " → " + ALPHA[mod(i + decCoder, 26)] : ALPHA[mod(i + decCoder, 26)] + " → " + ALPHA[i]);
    }
    $("c-lien").textContent = (decCoder === 0 ? "Décalage 0 : rien ne change. " : "") + ex.join("   ·   ") + " …";
    var src = normalise($("c-entree").value);
    $("c-sortie").textContent = decale(src, k);
    $("c-etiquette").textContent = modeChiffre ? "Ton message clair" : "Le message chiffré à lire";
    $("c-etiquette-sortie").textContent = modeChiffre ? "Message chiffré" : "Message déchiffré (la roue tourne à l'envers)";
    $("btn-sens").classList.toggle("actif", modeChiffre);
    $("btn-sens2").classList.toggle("actif", !modeChiffre);
  }
  function tourne(d) { decCoder = mod(decCoder + d, 26); majCoder(); }
  $("btn-gauche").onclick = function () { tourne(-1); };
  $("btn-droite").onclick = function () { tourne(1); };
  $("btn-cesar").onclick = function () { decCoder = 3; majCoder(); };
  $("c-entree").oninput = majCoder;
  function changeSens(chiffre) {
    if (chiffre === modeChiffre) return;
    $("c-entree").value = $("c-sortie").textContent;
    modeChiffre = chiffre; majCoder();
  }
  $("btn-sens").onclick = function () { changeSens(true); };
  $("btn-sens2").onclick = function () { changeSens(false); };

  /* Glisser sur la roue */
  (function () {
    var tenu = false, dernier = 0, cumul = 0, depart = 0;
    function angle(ev) {
      var r = roue.getBoundingClientRect();
      return Math.atan2(ev.clientY - (r.top + r.height / 2), ev.clientX - (r.left + r.width / 2)) * 180 / Math.PI;
    }
    roue.addEventListener("pointerdown", function (ev) {
      tenu = true; dernier = angle(ev); cumul = 0; depart = decCoder;
      roue.setPointerCapture(ev.pointerId);
    });
    roue.addEventListener("pointermove", function (ev) {
      if (!tenu) return;
      var a = angle(ev), d = a - dernier;
      if (d > 180) d -= 360; if (d < -180) d += 360;
      cumul += d; dernier = a;
      decCoder = mod(depart + Math.round(cumul / PAS), 26); majCoder();
    });
    function fin() { tenu = false; }
    roue.addEventListener("pointerup", fin);
    roue.addEventListener("pointercancel", fin);
  })();

  /* ====================== MODE CASSER ====================== */
  var niveau = 1, reussi = false;
  var idx = { 1: 0, 2: 0, 3: 0 };
  var msg = { clair: "", chiffre: "", cle: 0 };
  var decEssai = 0, essayes = {}, indiceHisto = false;
  var sub = null; // niveau 3

  var CONSIGNES = {
    1: "Ce message a été décalé d'un nombre de places que tu ne connais pas. Il n'y a que 25 possibilités : fais-les défiler jusqu'à lire du français.",
    2: "Les barres bleues montrent combien de fois chaque lettre revient en français. Les barres orange montrent ton message. Décale-les jusqu'à ce que les deux profils se ressemblent.",
    3: "Ici, chaque lettre est remplacée par une autre, sans règle de décalage : 26 × 25 × 24 × … possibilités. Aucune chance d'essayer toutes les clés ! Clique sur une lettre chiffrée, puis sur la lettre que tu penses y voir."
  };

  function montreNiveau() {
    for (var n = 1; n <= 3; n++) $("btn-n" + n).classList.toggle("actif", n === niveau);
    $("k-consigne").textContent = CONSIGNES[niveau];
    $("k-recu").hidden = niveau === 3;
    $("k-decalage-bloc").hidden = niveau === 3;
    $("k-histo-bloc").hidden = niveau !== 2;
    $("k-clair-bloc").hidden = niveau === 3;
    $("k-sub").hidden = niveau !== 3;
    $("k-valider").hidden = niveau !== 1;
    $("k-clair-etiquette").textContent = "Avec ce décalage, on lit :";
  }

  function message(txt, classe) {
    var m = $("k-message"); m.textContent = txt; m.className = "message" + (classe ? " " + classe : "");
  }

  function lanceNiveau(n) {
    niveau = n; reussi = false; indiceHisto = false;
    montreNiveau(); message("");
    $("k-indice").disabled = false;
    if (n === 3) { lanceSub(); return; }
    var liste = n === 1 ? NIV1 : NIV2;
    msg.clair = liste[idx[n] % liste.length];
    msg.cle = 1 + alea(25);
    if (n === 2 && msg.cle === 3) msg.cle = 7; // 3 = César : on évite de trop aider
    msg.chiffre = decale(msg.clair, msg.cle);
    $("k-chiffre").textContent = msg.chiffre;
    decEssai = 0; essayes = { 0: true };
    $("k-curseur").disabled = false; $("k-gauche").disabled = false; $("k-droite").disabled = false;
    $("k-valider").disabled = false;
    majEssai();
  }

  function majEssai() {
    $("k-curseur").value = decEssai;
    $("k-valeur").textContent = decEssai;
    $("k-clair").textContent = decale(msg.chiffre, -decEssai);
    if (niveau === 2) dessineHisto();
  }
  function va(s) {
    if (reussi) return;
    decEssai = mod(s, 26); essayes[decEssai] = true; majEssai();
    if (niveau === 2 && decEssai === msg.cle) gagneNiveau2();
  }
  $("k-gauche").onclick = function () { va(decEssai - 1); };
  $("k-droite").onclick = function () { va(decEssai + 1); };
  $("k-curseur").oninput = function () { va(parseInt(this.value, 10)); };

  function figeEssai() {
    reussi = true;
    $("k-curseur").disabled = true; $("k-gauche").disabled = true; $("k-droite").disabled = true;
    $("k-valider").disabled = true; $("k-indice").disabled = true;
  }
  $("k-valider").onclick = function () {
    if (reussi || niveau !== 1) return;
    if (decEssai === msg.cle) {
      var n = Object.keys(essayes).length;
      figeEssai();
      message("Bravo ! Le décalage était " + msg.cle + ". Tu as regardé " + n + " décalage" + (n > 1 ? "s" : "") + " sur 26 : avec si peu de clés, le secret ne tient pas.", "bravo");
    } else {
      message("Ce n'est pas encore du français. Continue de faire défiler.", "non");
    }
  };
  function gagneNiveau2() {
    figeEssai();
    message("Les profils collent ! Le décalage était " + msg.cle + ". Il a suffi de compter les lettres : c'est la méthode d'al-Kindi, vers 850.", "bravo");
  }

  /* Histogramme du niveau 2 */
  function dessineHisto() {
    var svg = $("k-histo"); while (svg.firstChild) svg.removeChild(svg.firstChild);
    var cnt = compte(msg.chiffre), tot = 0, i;
    for (i = 0; i < 26; i++) tot += cnt[i];
    var X0 = 10, L = 19, ECH = 5, B1 = 128, B2 = 278;
    var maxC = 0; for (i = 0; i < 26; i++) if (cnt[i] > cnt[maxC]) maxC = i;
    el("text", { x: 10, y: 16, "class": "titre" }, svg).textContent = "Le français : combien de fois revient chaque lettre (en %)";
    el("text", { x: 10, y: 170, "class": "titre" }, svg).textContent = "Ton message, lu avec le décalage " + decEssai;
    el("line", { x1: X0, x2: X0 + 26 * L, y1: B1, y2: B1 }, svg);
    el("line", { x1: X0, x2: X0 + 26 * L, y1: B2, y2: B2 }, svg);
    for (i = 0; i < 26; i++) {
      var x = X0 + i * L, hf = FREQ[i] * ECH;
      el("rect", { x: x + 2, y: B1 - hf, width: L - 4, height: hf, "class": "fr" + (i === 4 ? " max" : "") }, svg);
      el("text", { x: x + L / 2, y: B1 + 13 }, svg).textContent = ALPHA[i];
      var c = mod(i + decEssai, 26), hc = cnt[c] / tot * 100 * ECH;
      el("rect", { x: x + 2, y: B2 - hc, width: L - 4, height: hc, "class": "ch" + (indiceHisto && c === maxC ? " max" : "") }, svg);
      el("text", { x: x + L / 2, y: B2 + 13, style: "fill:#e0662f;font-weight:700" }, svg).textContent = ALPHA[c];
    }
    if (indiceHisto) {
      var xe = X0 + 4 * L + L / 2;
      el("line", { x1: xe, x2: xe, y1: B1 - 87, y2: B2 - 20, style: "stroke:#2f8f5b;stroke-dasharray:3 3;stroke-width:1.5" }, svg);
    }
  }

  $("k-indice").onclick = function () {
    if (niveau === 1) {
      message("Cherche un décalage où l'on voit de petits mots connus : LE, DE, ET, UN…");
    } else if (niveau === 2) {
      indiceHisto = true; dessineHisto();
      message("La barre orange la plus haute est sûrement le E. Mets-la sous la grande barre bleue du E.");
    } else {
      donneIndice();
    }
  };
  $("k-autre").onclick = function () { idx[niveau]++; lanceNiveau(niveau); };
  for (var nn = 1; nn <= 3; nn++) (function (n) { $("btn-n" + n).onclick = function () { lanceNiveau(n); }; })(nn);

  /* ---------- Niveau 3 : substitution ---------- */
  function lanceSub() {
    var cle, bon, i;
    do { // permutation sans lettre fixe
      cle = ALPHA.split("");
      for (i = 25; i > 0; i--) { var j = alea(i + 1), t = cle[i]; cle[i] = cle[j]; cle[j] = t; }
      bon = true; for (i = 0; i < 26; i++) if (cle[i] === ALPHA[i]) bon = false;
    } while (!bon);
    var clair = NIV3[idx[3] % NIV3.length], chiffre = "";
    for (i = 0; i < clair.length; i++) { var p = ALPHA.indexOf(clair[i]); chiffre += p < 0 ? clair[i] : cle[p]; }
    sub = { clair: clair, chiffre: chiffre, cle: cle, map: {}, fige: {}, choisi: null, cnt: compte(chiffre) };
    sub.dechiffre = {}; // lettre chiffrée -> lettre claire juste
    for (i = 0; i < 26; i++) sub.dechiffre[cle[i]] = ALPHA[i];
    dessineSub();
  }

  function lettreUtilisee(claire) {
    for (var c in sub.map) if (sub.map[c] === claire) return c;
    return null;
  }
  function attribue(chiffree, claire) {
    if (reussi || sub.fige[chiffree]) return;
    if (sub.map[chiffree] === claire) { delete sub.map[chiffree]; }
    else {
      var autre = lettreUtilisee(claire);
      if (autre && sub.fige[autre]) return;
      if (autre) delete sub.map[autre];
      sub.map[chiffree] = claire;
    }
    verifieSub();
  }
  function choisit(c) { if (reussi) return; sub.choisi = (sub.choisi === c ? null : c); dessineSub(); }

  function donneIndice() {
    if (reussi) return;
    var ordre = [], i;
    for (i = 0; i < 26; i++) if (sub.cnt[i] > 0) ordre.push(ALPHA[i]);
    ordre.sort(function (a, b) { return sub.cnt[ALPHA.indexOf(b)] - sub.cnt[ALPHA.indexOf(a)]; });
    for (i = 0; i < ordre.length; i++) {
      var c = ordre[i];
      if (sub.map[c] !== sub.dechiffre[c]) {
        var autre = lettreUtilisee(sub.dechiffre[c]);
        if (autre) delete sub.map[autre];
        sub.map[c] = sub.dechiffre[c]; sub.fige[c] = true; sub.choisi = c;
        message("Indice : " + c + " est en fait un " + sub.dechiffre[c] + ".");
        break;
      }
    }
    verifieSub(true);
  }

  function verifieSub(garde) {
    var plein = true, juste = true, i, c;
    for (i = 0; i < sub.chiffre.length; i++) {
      c = sub.chiffre[i];
      if (ALPHA.indexOf(c) < 0) continue;
      if (!sub.map[c]) plein = false; else if (sub.map[c] !== sub.dechiffre[c]) juste = false;
    }
    if (plein && juste) {
      reussi = true; sub.choisi = null; $("k-indice").disabled = true;
      message("Bravo, le message est entier ! Chaque lettre est remplacée par une autre, mais les fréquences ont trahi la clé.", "bravo");
    } else if (plein) {
      message("Toutes les lettres sont placées, mais il reste des erreurs : repère les mots qui n'ont pas de sens.", "non");
    } else if (!garde) {
      message("");
    }
    dessineSub();
  }

  function dessineSub() {
    var i, c, histo = $("k-sub-histo"), clav = $("k-clavier"), tx = $("k-sub-texte");
    histo.textContent = ""; clav.textContent = ""; tx.textContent = "";
    var ordre = []; for (i = 0; i < 26; i++) ordre.push(i);
    ordre.sort(function (a, b) { return sub.cnt[b] - sub.cnt[a] || a - b; });
    var max = sub.cnt[ordre[0]] || 1;
    ordre.forEach(function (p) {
      var L = ALPHA[p], b = html("button", sub.cnt[p] ? "" : "zero", "", histo);
      b.type = "button"; b.setAttribute("aria-label", "Lettre chiffrée " + L + ", " + sub.cnt[p] + " fois");
      if (sub.choisi === L) b.classList.add("choisi");
      var barre = html("span", "barre", "", b); barre.style.height = Math.round(sub.cnt[p] / max * 62) + "px";
      html("span", "l", L, b);
      html("span", "g", sub.map[L] || "", b);
      b.onclick = function () { choisit(L); };
    });
    var tot = 0; for (i = 0; i < 26; i++) tot += sub.cnt[i];
    var info = $("k-sub-info");
    if (sub.choisi) {
      var n = sub.cnt[ALPHA.indexOf(sub.choisi)];
      info.textContent = "Lettre " + sub.choisi + " : " + n + " fois (" + Math.round(n / tot * 100) + " %). Quelle lettre claire ?";
    } else {
      info.textContent = "Les barres sont rangées de la lettre la plus fréquente à la moins fréquente. En français : E, S, A, I, N, T, R…";
    }
    for (i = 0; i < 26; i++) (function (L) {
      var b = html("button", lettreUtilisee(L) ? "pris" : "", L, clav);
      b.type = "button"; b.disabled = !sub.choisi || reussi;
      b.onclick = function () { attribue(sub.choisi, L); };
    })(ALPHA[i]);
    var mots = sub.chiffre.split(" ");
    mots.forEach(function (mot) {
      var m = html("span", "mot", "", tx);
      for (var j = 0; j < mot.length; j++) {
        var ch = mot[j];
        if (ALPHA.indexOf(ch) < 0) { html("span", "pn", ch, m); continue; }
        var cell = html("span", "c", "", m);
        if (sub.choisi === ch) cell.classList.add("choisi");
        if (sub.fige[ch]) cell.classList.add("indice");
        if (reussi) cell.classList.add("fini");
        html("span", "ch", ch, cell);
        html("span", "cl", sub.map[ch] || "·", cell);
        (function (L) { cell.onclick = function () { choisit(L); }; })(ch);
      }
    });
  }

  document.addEventListener("keydown", function (ev) {
    if (niveau !== 3 || panCasser.hidden || !sub || !sub.choisi || reussi) return;
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    var L = ev.key.length === 1 ? ev.key.toUpperCase() : "";
    if (ALPHA.indexOf(L) >= 0) attribue(sub.choisi, L);
  });

  majCoder();
})();
