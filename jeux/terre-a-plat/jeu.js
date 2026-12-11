(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var DEG = Math.PI / 180, S = 100; // S = pixels par radian sur la carte
  var LAT_MAX = 85;                 // au-delà, Mercator part à l'infini : on plafonne

  /* ---------- Contours simplifiés : "lon,lat lon,lat ..." ---------- */
  function P(s) {
    return s.trim().split(/\s+/).map(function (p) {
      var a = p.split(","); return [parseFloat(a[0]), parseFloat(a[1])];
    });
  }

  var AMN = P("-168,66 -162,70 -156,71.5 -141,69.6 -128,70 -115,68 -108,68 -95,71 -90,69 -82,69 -86,66 -93,62 -94,58.5 -88,56 -82,55 -79,52 -79,57 -77,60 -78,62.3 -72,61.5 -66,58.5 -62,56 -57,53 -56,51.5 -60,50 -66,50 -70,47.5 -65,49 -64,46 -61,45.5 -66,44 -70,43.5 -70,41.7 -74,40.5 -76,37 -76,35 -81,31.5 -80,27 -80.5,25.2 -82,26.5 -84,30 -88,30.3 -90,29 -94,29.5 -97,27 -97.5,22 -96,19 -94,18.2 -91,18.8 -90.5,21 -87,21.5 -88,16 -84,15.8 -83.5,11 -79.5,9.5 -77.5,8.5 -80,7.3 -83,8.3 -86,11 -90,13.5 -94,16 -98,16 -105,19.5 -106,23 -109,25.5 -112.5,29.5 -114.7,31.7 -114,30 -112,26.5 -110,24 -109.8,23 -112,24.5 -114.5,27.7 -116,30.5 -117.2,32.6 -120.5,34.5 -122.5,37.5 -124,40.5 -124,46 -123,48.5 -125,50 -130,54.5 -134,58 -140,60 -148,60.5 -152,59 -158,57 -163,55 -158,58.5 -162,60 -165,62 -161,64.5 -166,65");
  var BAFFIN = P("-80,73.5 -72,71.5 -67,69 -62,66.5 -66,62 -71,63 -76,64.5 -73,67.5 -80,69.5 -88,70.5 -85,73");
  var VICTORIA = P("-118,72.5 -107,73 -101,69.5 -110,68.5 -117,70.5");
  var ELLESMERE = P("-90,76.5 -80,76.5 -62,82 -75,83 -90,81");
  var TERRENEUVE = P("-59,47.7 -52.7,47.5 -53.5,49.5 -56,51.6 -58,49.5");
  var CUBA = P("-85,22 -82,23.1 -77,21 -74.2,20.2 -78,21.5");
  var GROENLAND = P("-73,78.5 -67,80 -58,82 -40,83.5 -25,83.5 -18,81.5 -20,78 -19,75 -22,70.5 -27,68.5 -33,68 -39,65.5 -42,62.5 -44,60 -48,61 -51,64 -53,67 -54,70 -56,73 -60,75.5 -67,76.2");
  var AMS = P("-77.5,8.5 -75,11 -72,12 -71,11 -68,10.6 -64,10.7 -62,10.5 -60,8.5 -57,6 -53,5.5 -51,4 -50,1.5 -48,-1 -44,-2.5 -40,-3 -35,-5.5 -35,-9 -37.5,-12.5 -39,-17 -40,-21 -43,-23 -46,-24 -48.5,-26 -48.5,-28.5 -51,-31 -53.5,-34 -57,-35 -57.5,-38 -62,-39 -65,-41 -64,-43 -66,-45.5 -67.5,-47 -69,-50.5 -68.5,-52.5 -68,-54.5 -72,-54 -74.5,-50 -75.5,-46 -73.5,-42 -73.5,-37 -71.5,-31 -70.5,-23 -70.2,-18.5 -76,-14 -79,-8 -81,-5 -80,-2 -80.5,0 -78.5,2 -77.5,4 -77.4,7");
  var BRESIL = P("-60.2,5.2 -57,1.8 -54,2.2 -51.5,4.2 -50,1.5 -48,-1 -44,-2.5 -40,-3 -35,-5.5 -35,-9 -37.5,-12.5 -39,-17 -40,-21 -43,-23 -46,-24 -48.5,-26 -48.5,-28.5 -51,-31 -53.5,-34 -53.5,-33 -57.5,-30.3 -55.5,-28 -54,-26 -54.6,-24 -57.5,-22.3 -58,-20 -58,-16.5 -60,-14 -65,-11.5 -69.5,-10.8 -73,-9 -73.5,-7.5 -70,-4.2 -69.8,-1 -67,1.8 -67.5,2.2 -64,4");
  var EUROPE = P("-5.5,36 -9,37 -9.5,39 -8.8,42 -9.3,43 -2,43.5 -1.5,46 -4.5,48.5 -1.5,48.7 1.5,50.5 4,51.5 8,53.8 8.5,57 10.5,57.7 10,54.5 12,54 14,54 19,54.5 21,57 24,57.3 24,59.4 30,60 28,60.5 22,60 21.5,63 25,65 22,65.8 17.5,62.5 19,60 16.5,57 14,55.5 12.5,56 10.5,59.5 8,58 5.5,59 5,62 8,63.5 14,67 18,69.5 24,71 31,70.3 41,67 33,66.5 40,64.5 44,66 44,68 53,68.5 60,69 60,51 52,50 48,47 47.5,43.5 40,43.5 37.5,45.2 38,47 35,46.5 33,46 31,46.5 29.5,45.2 28.5,43.5 28,41.8 26.5,40.8 24,40.8 23,40 24,38 22.5,36.5 21,38 19.5,40.5 19.2,42 16,43.5 13.5,45.5 12.5,44.5 16,41.5 18.5,40.2 16.5,39 15.7,38 15.8,40 12,41.5 10.5,43 8.8,44.3 6.5,43.2 3,43.2 3,42 0.8,41 0,39.5 -0.3,38 -2,36.7");
  var BRETAGNE = P("-5.5,50 1.5,51 1.5,53 -1,55 -2,57.5 -3.5,58.6 -6,58 -5,55 -3,54.5 -4.5,53.2 -5,51.7");
  var IRLANDE = P("-10,51.7 -6,52 -6,54.5 -8,55.2 -10,54");
  var ISLANDE = P("-24,65.5 -18,66.2 -14,65 -18,63.4 -22.5,63.8");
  var ASIE = P("60,69 68,69 68,73 73,72.5 80,73.5 87,75 100,77 105,77.5 113,74 128,73 140,72.5 150,71.5 160,69.5 170,70 180,69 180,65.5 176,64.5 179,62.5 173,61 166,60 163,58 162,55.5 160,53 156.7,51 155.8,55 156,57.5 160,60.5 154,59.4 143,59.3 137,54 141,53 140.5,48 135,43.3 131,42.5 129.5,40.8 128,38.5 129.4,36 126.5,34.5 126,37.7 125,39.5 121.5,39 121.5,40.8 118,39 119,37.2 122.5,37 120,35 121.8,31.5 121.8,29 119,25.5 116,22.8 110.5,21.2 108,21.5 106.5,19 108.8,15 109.3,12.5 107,10.4 105,8.7 104.8,10 103,10.8 100.5,13.5 99.2,10 100.5,7 102.5,5 103.5,2 101.5,2.8 100,6 98.5,8.5 98.5,12 97.5,16.5 94.5,16 94,19 92,21.5 90.5,22.3 88,21.7 86.5,20 84.5,18.5 82,16.5 80.2,15 80.2,13 79.8,10.3 77.5,8.1 76.2,10 75,13 73.5,17 72.8,20.5 72.5,21.5 70,20.8 68.8,22.5 70.5,23 67,24.8 62,25.2 57.5,25.7 56.5,27 54,26.7 51,28 48.5,30 48,29.5 50,26.5 51.5,24.5 54,24 56.3,26.2 56.5,24.5 59.8,22.5 57.7,19 55,17 52,16 47,13.5 43.5,12.7 42.7,15.5 41,19 39,22 37,25 35,28 34.9,29.5 34.3,31.3 35.5,33.5 36,36 32,36.2 29,36.7 27,37.5 26.2,39.5 27,40.5 29,41 31,41.2 35,42 38,41 41.5,41.5 40,43.5 47.5,43.5 48,47 52,50 60,51");
  var CASPIENNE = P("47,45 50,46.5 53,45.5 53,41 54,37 50,37 49,40 47.5,42.5");
  var JAPON = P("130.5,31.2 131.5,33.5 135,34 137,34.6 140,35 141,38 142,40 141.4,41.5 140,40 139.8,38 137,37 135.5,35.6 132,35.5 130.8,33.8");
  var HOKKAIDO = P("140,42 141.5,45.3 145.5,43.5 143,42");
  var SUMATRA = P("95.3,5.5 98,4 104,-1 106,-3 105.8,-5.8 102,-4 98,0.5");
  var BORNEO = P("109,1.5 111,1.8 117,7 119,5 117.5,1 116,-4 111,-3.5 109,-1");
  var JAVA = P("105.5,-6.8 108,-6.5 114.5,-7.7 114.5,-8.6 106,-7.5");
  var GUINEE = P("131,-0.8 135,-3.3 138,-1.7 145,-4.5 147.5,-6 150,-10.5 143,-9 141,-9.1 138,-8.3 137.8,-5 133.5,-4 132,-2.8");
  var LUZON = P("120.5,18.5 122.2,18.4 121.5,14 124,13 120.5,14.5");
  var CEYLAN = P("79.8,9.8 81.8,7.5 80.6,6 79.8,8");
  var AFRIQUE = P("-5.9,35.8 -2,35.1 3,36.8 10,37.2 11,35 10,33.5 15,32.3 20,32.2 20,30.5 25,31.7 32.5,31.2 32.6,29.9 34,27.5 35.5,24 37.2,21 38.5,18 40,15.5 43,12.7 43.3,11.5 51.2,11.8 51,10.4 48,4.5 44,1 41,-1.7 39.2,-5 39.2,-8 40.5,-11 40.5,-15 35,-20 35.5,-24 32.8,-26 32.8,-28.5 30,-31.5 27,-33.5 22,-34.2 18.5,-34.2 18,-31 15,-27 14.5,-22.5 12,-17.5 13.5,-12 12.2,-6 9,-1 9.5,3.5 8.5,4.5 5,6 2,6.3 -2,4.8 -7.5,4.4 -11,6.8 -13.5,9.5 -16.7,12.3 -17.5,14.7 -16.5,19.5 -16,22 -13,27.5 -10,29.5 -9.7,31.5 -8.5,33.5 -6,35.8");
  var MADAGASCAR = P("49.3,-12 50.5,-15.5 47.5,-25 44,-25 43.5,-21.5 44.5,-16.2");
  var AUSTRALIE = P("113.2,-22 114,-26 115,-34 118,-35 123.5,-34 126,-32.3 131,-31.5 135.5,-34.8 137.5,-33 138,-35.5 140,-37.8 144,-38.3 146.3,-39 150,-37.5 151,-33.8 153,-30 153.5,-27 150,-22.5 148.5,-20 146,-18.5 145.4,-15 143.5,-14 142.5,-10.8 141.5,-13 141.7,-16.5 139.5,-17.5 135.5,-15 136.8,-12 132.5,-11.4 130,-13 129.5,-15 126,-14 123,-17 122,-18 117,-20.5");
  var TASMANIE = P("145,-40.8 148.3,-41 147.5,-43.2 146,-43.5");
  var NZ_N = P("172.7,-34.5 178.5,-37.7 175,-41.5 174.5,-39.5");
  var NZ_S = P("172.7,-40.5 174,-41.7 171,-44.5 169,-46.6 166.5,-46 170.5,-43");
  // Antarctique : la côte, fermée par le pôle (on l'ajoute dans le code)
  var ANTARCTIQUE = P("-180,-78 -165,-78.5 -160,-77.5 -150,-76.5 -130,-74.5 -115,-74 -100,-73.5 -90,-72.5 -78,-73.5 -72,-71 -67,-67.5 -62,-64.5 -57,-63.3 -60,-65.8 -64,-67.8 -62,-71 -60,-73 -58,-75.5 -50,-77.5 -40,-78 -30,-77.5 -20,-73 -10,-71.5 0,-70.5 15,-70 30,-69.5 45,-67.5 60,-67 70,-69.5 80,-67 95,-66 110,-66 130,-66 145,-67.5 160,-70 170,-72 165,-77 180,-78.5");
  ANTARCTIQUE.push([180, -90], [-180, -90]);

  var ALASKA = P("-141,69.6 -156,71.5 -162,70 -166,68.5 -168,66 -166,65 -161,64.5 -165,62 -162,60 -158,58.5 -163,55 -158,57 -152,59 -148,60.5 -144,60 -140,59.7 -135,58 -131,55.2 -130,56.5 -135,59.5 -141,60.3");
  var INDE = P("68.2,23.7 70,20.8 72.8,20.5 73.5,17 75,13 76.2,10 77.5,8.1 79.8,10.3 80.2,13 80.2,15 82,16.5 84.5,18.5 86.5,20 88,21.7 89,22 88.7,26.3 92,26.8 96,28.3 95.3,29.3 92,27.8 88.8,27.9 84,28.6 80,30.3 78.5,32.5 79,34.5 77,35.5 74.5,34.5 74,32.5 75,31.5 74,30 71,27.8 70,25.5");
  var FRANCE = P("-4.7,48.4 -1.5,48.7 -1.5,49.7 1.5,50.2 2.5,51.1 4.2,50 6,49.5 8.2,49 7.5,47.6 6,46.2 7,45.8 7,44.2 7.5,43.7 3,43.2 3,42.5 1.5,42.5 -1.8,43.4 -1.2,44.7 -1.2,46 -2.3,47.2 -4.4,47.8");
  var CORSE = P("8.6,42.4 9.4,43 9.5,42 9.2,41.4 8.6,41.9");
  var CANADA = P("-141,69.6 -128,70 -115,68 -108,68 -95,71 -90,69 -82,69 -86,66 -93,62 -94,58.5 -88,56 -82,55 -79,52 -79,57 -77,60 -78,62.3 -72,61.5 -66,58.5 -62,56 -57,53 -56,51.5 -60,50 -66,50 -70,47.5 -65,49 -64,46 -61,45.5 -66,44.5 -67,45 -70,45.5 -75,45 -79,43.5 -83,42 -82.5,45 -89,48 -95,49 -123,49 -125,50 -130,54.5 -131,55 -135,58 -139,60.2 -141,60.3");
  var CHINE = P("74,39.5 76,40.5 80,42 80.3,44.8 83,47 87.5,49 90.5,47.8 91,45.5 96,42.7 105,41.6 111,43.5 116,45.7 119.5,47 117.5,49.7 120,52.7 126,53 127.5,50 131,47.8 134.5,48.3 133,45 131,43 129.5,42.5 124.3,39.8 121.5,40.8 118,39 119,37.2 122.5,37 120,35 121.8,31.5 121.8,29 119,25.5 116,22.8 110.5,21.2 108,21.5 106.7,22.3 105.5,23.3 102,22.4 101,21.4 99,22 98.7,24 97.5,25 98.5,27.5 97,28.3 92,27.8 88.8,27.9 84,28.6 80,30.3 78.5,32.5 79,34.5 77,35.5 75,37");
  var RUSSIE = P("28.2,56 28,59.5 30.5,61 30,63 29.5,67 30,69.5 31,70.3 41,67 33,66.5 40,64.5 44,66 44,68 53,68.5 60,69 68,69 68,73 73,72.5 80,73.5 87,75 100,77 105,77.5 113,74 128,73 140,72.5 150,71.5 160,69.5 170,70 180,69 180,65.5 176,64.5 179,62.5 173,61 166,60 163,58 162,55.5 160,53 156.7,51 155.8,55 156,57.5 160,60.5 154,59.4 143,59.3 137,54 141,53 140.5,48 135,43.3 131,42.5 131,45 133,45 134.5,48.3 131,47.8 127.5,50 126,53 120,52.7 117.5,49.7 116,50 108,49.5 98,50.3 90,50.5 87.5,49 83,50.8 77,53.5 70,55 61,54 61,51 55,50.5 50,51.5 47,50 47.5,46 48,45 47.5,43.5 40,43.5 37.5,45.2 38,47 40,49.5 36,50.5 35,52 32,53.5 31.5,55");

  /* Continents de la carte (fond) */
  var CONTINENTS = [AMN, BAFFIN, VICTORIA, ELLESMERE, TERRENEUVE, CUBA, GROENLAND, AMS, EUROPE, BRETAGNE, IRLANDE, ISLANDE,
    ASIE, JAPON, HOKKAIDO, SUMATRA, BORNEO, JAVA, GUINEE, LUZON, CEYLAN, AFRIQUE, MADAGASCAR, AUSTRALIE, TASMANIE, NZ_N, NZ_S, ANTARCTIQUE];

  /* Pays : parties, surface réelle (millions de km²), draggable ou non */
  var PAYS = {
    groenland: { nom: "Le Groenland", court: "Groenland", art: "le", aire: 2.17, parts: [GROENLAND], glisse: true },
    afrique:   { nom: "L'Afrique", court: "Afrique", art: "l'", aire: 30.3, parts: [AFRIQUE, MADAGASCAR], glisse: true },
    france:    { nom: "La France", court: "France", art: "la", aire: 0.55, parts: [FRANCE, CORSE], glisse: true },
    bresil:    { nom: "Le Brésil", court: "Brésil", art: "le", aire: 8.5, parts: [BRESIL], glisse: true },
    australie: { nom: "L'Australie", court: "Australie", art: "l'", aire: 7.69, parts: [AUSTRALIE, TASMANIE], glisse: true },
    alaska:    { nom: "L'Alaska", court: "Alaska", art: "l'", aire: 1.72, parts: [ALASKA], glisse: true },
    inde:      { nom: "L'Inde", court: "Inde", art: "l'", aire: 3.29, parts: [INDE], glisse: true },
    canada:    { nom: "Le Canada", court: "Canada", art: "le", aire: 9.98, parts: [CANADA, BAFFIN, VICTORIA, ELLESMERE, TERRENEUVE], glisse: true },
    chine:     { nom: "La Chine", court: "Chine", art: "la", aire: 9.6, parts: [CHINE], glisse: false },
    europe:    { nom: "L'Europe", court: "Europe", art: "l'", aire: 10.2, parts: [EUROPE, BRETAGNE, IRLANDE, ISLANDE], glisse: false },
    russie:    { nom: "La Russie", court: "Russie", art: "la", aire: 17.1, parts: [RUSSIE], glisse: false },
    antarctique: { nom: "L'Antarctique", court: "Antarctique", art: "l'", aire: 14.2, parts: [ANTARCTIQUE], glisse: false }
  };
  var IDS = Object.keys(PAYS);

  var QUIZ = [
    ["groenland", "afrique"], ["alaska", "bresil"], ["antarctique", "russie"], ["inde", "groenland"],
    ["groenland", "australie"], ["alaska", "france"], ["chine", "canada"], ["europe", "bresil"],
    ["antarctique", "afrique"], ["russie", "afrique"]
  ];

  /* ---------- Maths ---------- */
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function facteur(latDeg) { var c = Math.cos(latDeg * DEG); return 1 / (c * c); }   // agrandissement des surfaces
  function mx(lon) { return lon * DEG * S; }
  function my(lat) { return -S * Math.log(Math.tan(Math.PI / 4 + clamp(lat, -LAT_MAX, LAT_MAX) * DEG / 2)); }
  function invLat(y) { return (2 * Math.atan(Math.exp(-y / S)) - Math.PI / 2) / DEG; }
  function fmt(n, d) { return n.toFixed(d === undefined ? 1 : d).replace(".", ","); }

  function centre(p) { // centre approximatif de la plus grande partie (la première)
    var s = [0, 0], pts = p.parts[0];
    pts.forEach(function (q) { s[0] += q[0]; s[1] += q[1]; });
    return [s[0] / pts.length, s[1] / pts.length];
  }
  // Déplace une partie : on garde les distances vraies (est-ouest en cos φ), puis on reprojette
  function deplacer(pts, c0, c1) {
    var cos0 = Math.cos(c0[1] * DEG);
    return pts.map(function (q) {
      var cosq = Math.cos(clamp(q[1], -LAT_MAX, LAT_MAX) * DEG);
      var dx = (q[0] - c0[0]) * cosq, lat = clamp(q[1] - c0[1] + c1[1], -LAT_MAX, LAT_MAX);
      return [c1[0] + dx / Math.cos(lat * DEG), lat];
    });
  }
  function aireShoelace(pts) {
    var a = 0;
    for (var i = 0; i < pts.length; i++) { var p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; }
    return Math.abs(a) / 2;
  }
  function aireMercator(pts) { return aireShoelace(pts.map(function (q) { return [q[0] * DEG, -my(q[1]) / S]; })); }
  function aireSinus(pts) {
    var lc = pts.reduce(function (s, q) { return s + q[0]; }, 0) / pts.length;
    return aireShoelace(pts.map(function (q) { return [(q[0] - lc) * DEG * Math.cos(clamp(q[1], -LAT_MAX, LAT_MAX) * DEG), q[1] * DEG]; }));
  }
  function rapport(parts) { // surface sur la carte / surface vraie
    var m = 0, s = 0;
    parts.forEach(function (pts) { m += aireMercator(pts); s += aireSinus(pts); });
    return m / s;
  }
  function chemin(pts, proj) {
    return "M" + pts.map(function (q) { var p = proj(q); return p[0].toFixed(1) + " " + p[1].toFixed(1); }).join("L") + "Z";
  }
  function merc(q) { return [mx(q[0]), my(q[1])]; }

  /* ---------- Éléments ---------- */
  var el = function (id) { return document.getElementById(id); };
  var svg = el("carte"), svgCmp = el("compare"), elMesure = el("mesure");
  function noeud(parent, nom, attrs, txt) {
    var n = document.createElementNS(NS, nom);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (txt !== undefined) n.textContent = txt;
    parent.appendChild(n);
    return n;
  }

  var mode = "glisse";
  var etat = {};            // position courante des pays glissables
  var gPays = {};           // groupes SVG
  var tenu = null, decalage = null;
  var calqueFond, calqueMobile;

  /* ---------- Fond de carte ---------- */
  function dessinerFond() {
    svg.innerHTML = "";
    var defs = noeud(svg, "defs", {});
    var cp = noeud(defs, "clipPath", { id: "cadre" });
    var yMax = my(-80);
    noeud(cp, "rect", { x: -Math.PI * S, y: my(80), width: 2 * Math.PI * S, height: yMax - my(80) });
    var g = noeud(svg, "g", { "clip-path": "url(#cadre)" });
    noeud(g, "rect", { x: -Math.PI * S, y: my(80), width: 2 * Math.PI * S, height: yMax - my(80), fill: "#dfe8ee" });
    var gr = noeud(g, "g", { "class": "grille" });
    CONTINENTS.forEach(function (c) { noeud(g, "path", { "class": "terre", d: chemin(c, merc) }); });
    noeud(g, "path", { "class": "eau", d: chemin(CASPIENNE, merc) });
    var lon, lat;
    for (lon = -180; lon <= 180; lon += 30) noeud(gr, "line", { x1: mx(lon), x2: mx(lon), y1: my(80), y2: my(-80) });
    [-60, -30, 30, 60].forEach(function (l) { noeud(gr, "line", { x1: -Math.PI * S, x2: Math.PI * S, y1: my(l), y2: my(l) }); });
    noeud(gr, "line", { "class": "equateur", x1: -Math.PI * S, x2: Math.PI * S, y1: 0, y2: 0 });
    g.appendChild(gr); // grille par-dessus les terres
    [[60, "60°N"], [30, "30°N"], [0, "Équateur 0°"], [-30, "30°S"], [-60, "60°S"]].forEach(function (a) {
      noeud(gr, "text", { x: -Math.PI * S + 4, y: my(a[0]) - 3 }, a[1]);
    });
    noeud(svg, "rect", { x: -Math.PI * S, y: my(80), width: 2 * Math.PI * S, height: yMax - my(80), fill: "none", stroke: "#8a97a3", "stroke-width": 1.5 });
    calqueMobile = noeud(svg, "g", { "class": "mobiles" });
  }

  /* ---------- Mode « Glisse un pays » ---------- */
  function partiesActuelles(id) {
    var p = PAYS[id], e = etat[id], c0 = p.c0;
    return p.parts.map(function (pts) { return deplacer(pts, c0, [e.lon, e.lat]); });
  }
  function majPays(id) {
    var p = PAYS[id], g = gPays[id], parts = partiesActuelles(id), e = etat[id];
    var d = parts.map(function (pts) { return chemin(pts, merc); }).join("");
    g.querySelector(".forme").setAttribute("d", d);
    g.querySelector(".halo").setAttribute("d", d);
    var t = g.querySelector("text");
    t.setAttribute("x", mx(e.lon)); t.setAttribute("y", my(e.lat) + 4);
    var f = g.querySelector(".fantome");
    var loin = Math.abs(e.lon - p.c0[0]) + Math.abs(e.lat - p.c0[1]) > 1;
    f.setAttribute("d", loin ? p.parts.map(function (pts) { return chemin(pts, merc); }).join("") : "");
  }
  function mesure(id) {
    var p = PAYS[id], e = etat[id];
    var app = p.aire * rapport(partiesActuelles(id));
    elMesure.innerHTML = p.nom + " — Surface réelle : <b>" + fmt(p.aire) + " million" + (p.aire >= 2 ? "s" : "") + " de km²</b>. Sur la carte, " +
      "sa surface a l'air de faire <b>" + fmt(app) + " million" + (app >= 2 ? "s" : "") + "</b>.<br>" +
      "Latitude " + fmt(Math.abs(e.lat), 0) + "°" + (e.lat >= 0 ? "N" : "S") + " : les surfaces sont multipliées par 1/cos² = " + fmt(facteur(e.lat)) + ".";
    return app;
  }
  function pointCarte(ev) {
    var pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
    var q = pt.matrixTransform(svg.getScreenCTM().inverse());
    return { lon: q.x / S / DEG, lat: invLat(q.y) };
  }
  function remettre() {
    IDS.forEach(function (id) {
      if (!PAYS[id].glisse) return;
      etat[id] = { lon: PAYS[id].c0[0], lat: PAYS[id].c0[1] };
      majPays(id);
      gPays[id].classList.remove("choisi");
    });
    elMesure.textContent = "Attrape un pays orange (essaie le Groenland) et fais-le glisser vers l'équateur.";
  }
  function dessinerGlisse() {
    calqueMobile.innerHTML = "";
    IDS.forEach(function (id) {
      var p = PAYS[id];
      if (!p.glisse) return;
      p.c0 = centre(p);
      etat[id] = { lon: p.c0[0], lat: p.c0[1] };
      var g = noeud(calqueMobile, "g", { "class": "pays", "data-id": id });
      noeud(g, "path", { "class": "fantome", "clip-path": "url(#cadre)" });
      noeud(g, "path", { "class": "forme", "clip-path": "url(#cadre)" });
      noeud(g, "path", { "class": "halo" });
      var t = noeud(g, "text", {}, p.court);
      gPays[id] = g;
      majPays(id);
    });
    // le clip du calque coupe les étiquettes : on le retire pour ce mode
    calqueMobile.removeAttribute("clip-path");
    elMesure.textContent = "Attrape un pays orange (essaie le Groenland) et fais-le glisser vers l'équateur.";
  }
  svg.addEventListener("pointerdown", function (ev) {
    if (mode !== "glisse") return;
    var g = ev.target.closest && ev.target.closest("g.pays");
    if (!g) return;
    var id = g.getAttribute("data-id"), q = pointCarte(ev);
    tenu = id; decalage = { lon: q.lon - etat[id].lon, lat: q.lat - etat[id].lat };
    IDS.forEach(function (i) { if (gPays[i]) gPays[i].classList.remove("choisi"); });
    g.classList.add("choisi", "tenu");
    calqueMobile.appendChild(g);
    try { svg.setPointerCapture(ev.pointerId); } catch (e) { /* ignoré */ }
    ev.preventDefault();
    mesure(id);
  });
  svg.addEventListener("pointermove", function (ev) {
    if (!tenu) return;
    var q = pointCarte(ev);
    etat[tenu] = { lon: clamp(q.lon - decalage.lon, -175, 175), lat: clamp(q.lat - decalage.lat, -72, 72) };
    majPays(tenu); mesure(tenu);
    ev.preventDefault();
  });
  function lacher() { if (tenu) { gPays[tenu].classList.remove("tenu"); tenu = null; } }
  svg.addEventListener("pointerup", lacher);
  svg.addEventListener("pointercancel", lacher);

  /* ---------- Cercles de Tissot ---------- */
  function dessinerTissot() {
    calqueMobile.innerHTML = "";
    calqueMobile.setAttribute("clip-path", "url(#cadre)");
    var R = 7 * DEG; // rayon angulaire
    [-60, -30, 0, 30, 60, 75].forEach(function (lat0) {
      for (var lon0 = -150; lon0 <= 150; lon0 += 60) {
        var pts = [];
        for (var b = 0; b < 360; b += 10) {
          var br = b * DEG, p1 = lat0 * DEG;
          var p2 = Math.asin(Math.sin(p1) * Math.cos(R) + Math.cos(p1) * Math.sin(R) * Math.cos(br));
          var l2 = lon0 * DEG + Math.atan2(Math.sin(br) * Math.sin(R) * Math.cos(p1), Math.cos(R) - Math.sin(p1) * Math.sin(p2));
          pts.push([l2 / DEG, p2 / DEG]);
        }
        noeud(calqueMobile, "path", { "class": "tissot", d: chemin(pts, merc) });
      }
    });
  }

  /* ---------- Quiz ---------- */
  var qi = 0, score = 0, qOrdre = [], attente = false;
  var elQNum = el("q-num"), elQScore = el("q-score"), elChoix = el("q-choix"), elRep = el("reponse"), elBilan = el("bilan");

  function melange(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function commencerQuiz() {
    qOrdre = melange(QUIZ.map(function (q) { return melange(q.slice()); }));
    qi = 0; score = 0;
    el("q-total").textContent = qOrdre.length;
    el("actions-quiz").hidden = true; elBilan.textContent = ""; elBilan.className = "bilan";
    el("panneau-quiz").querySelector(".compteur").hidden = false;
    poserQuestion();
  }
  function poserQuestion() {
    attente = false;
    elRep.hidden = true;
    var q = qOrdre[qi];
    elQNum.textContent = qi + 1; elQScore.textContent = score;
    el("q-texte").textContent = "Lequel est le plus grand en vrai ?";
    calqueMobile.innerHTML = "";
    calqueMobile.setAttribute("clip-path", "url(#cadre)");
    q.forEach(function (id, i) {
      PAYS[id].parts.forEach(function (pts) { noeud(calqueMobile, "path", { "class": i === 0 ? "A" : "B", d: chemin(pts, merc) }); });
    });
    elChoix.innerHTML = "";
    q.forEach(function (id, i) {
      var b = document.createElement("button");
      b.textContent = (i === 0 ? "Orange : " : "Bleu : ") + PAYS[id].court;
      b.addEventListener("click", function () { repondre(id, b); });
      b.setAttribute("data-id", id);
      elChoix.appendChild(b);
    });
  }
  function bornes(id) { // boîte du pays en projection sinusoïdale équivalente (rad)
    var pts = [].concat.apply([], PAYS[id].parts), lc = centre(PAYS[id])[0];
    if (id === "antarctique") lc = 0;
    var xs = [], ys = [];
    var proj = function (q) { return [(q[0] - lc) * DEG * Math.cos(clamp(q[1], -90, 90) * DEG), -q[1] * DEG]; };
    pts.forEach(function (q) { var p = proj(q); xs.push(p[0]); ys.push(p[1]); });
    return { proj: proj, x0: Math.min.apply(null, xs), x1: Math.max.apply(null, xs), y0: Math.min.apply(null, ys), y1: Math.max.apply(null, ys) };
  }
  function dessinerComparaison(q) {
    svgCmp.innerHTML = "";
    var b = q.map(bornes);
    var k = Math.min.apply(null, b.map(function (o) { return Math.min(290 / (o.x1 - o.x0), 170 / (o.y1 - o.y0)); }));
    q.forEach(function (id, i) {
      var o = b[i], cx = 160 + i * 320, cy = 100;
      var proj = function (p) { var r = o.proj(p); return [cx + (r[0] - (o.x0 + o.x1) / 2) * k, cy + (r[1] - (o.y0 + o.y1) / 2) * k]; };
      PAYS[id].parts.forEach(function (pts) { noeud(svgCmp, "path", { "class": i === 0 ? "A" : "B", d: chemin(pts, proj) }); });
      noeud(svgCmp, "text", { "class": "legende", x: cx, y: 207 }, PAYS[id].court);
      noeud(svgCmp, "text", { "class": "legende petit", x: cx, y: 228 }, fmt(PAYS[id].aire) + " millions de km²");
    });
  }
  function repondre(id, bouton) {
    if (attente) return;
    attente = true;
    var q = qOrdre[qi], autre = q[0] === id ? q[1] : q[0];
    var grand = PAYS[q[0]].aire > PAYS[q[1]].aire ? q[0] : q[1], petit = grand === q[0] ? q[1] : q[0];
    var ok = id === grand;
    if (ok) score++;
    elQScore.textContent = score;
    Array.prototype.forEach.call(elChoix.children, function (b) {
      b.disabled = true;
      if (b.getAttribute("data-id") === grand) b.classList.add("juste");
      else if (b === bouton) b.classList.add("faux");
    });
    var fois = PAYS[grand].aire / PAYS[petit].aire;
    var appG = PAYS[grand].aire * rapport(PAYS[grand].parts), appP = PAYS[petit].aire * rapport(PAYS[petit].parts);
    var t = (ok ? "Bravo ! " : "Raté. ") + PAYS[grand].nom + " fait " + fmt(PAYS[grand].aire) + " millions de km², contre " + fmt(PAYS[petit].aire) +
      " pour " + PAYS[petit].nom.charAt(0).toLowerCase() + PAYS[petit].nom.slice(1) + " (" + (fois < 1.15 ? "presque pareil" : fois < 10 ? fmt(fois) + " fois plus" : Math.round(fois) + " fois plus") + "). ";
    if (appP > appG) t += "Piège de la carte : sur la carte, " + PAYS[petit].court + " paraît plus grand, car Mercator gonfle les régions loin de l'équateur.";
    else t += "Sur la carte, Mercator gonfle les régions loin de l'équateur : " + PAYS[petit].court + " paraît " + fmt(appP) + " millions de km² au lieu de " + fmt(PAYS[petit].aire) + ".";
    el("explication").textContent = t;
    el("explication").className = "message" + (ok ? " bravo" : "");
    dessinerComparaison(q);
    el("btn-suite").textContent = qi === qOrdre.length - 1 ? "Voir mon score" : "Question suivante";
    elRep.hidden = false;
  }
  el("btn-suite").addEventListener("click", function () {
    if (qi < qOrdre.length - 1) { qi++; poserQuestion(); return; }
    elRep.hidden = true; elChoix.innerHTML = "";
    el("q-texte").textContent = "";
    calqueMobile.innerHTML = "";
    elBilan.textContent = "Score final : " + score + " sur " + qOrdre.length + (score >= 8 ? " — bien joué, tu ne te fais plus avoir par la carte !" : " — la carte est trompeuse, on s'y laisse prendre !");
    elBilan.className = "bilan bravo";
    el("actions-quiz").hidden = false;
    el("panneau-quiz").querySelector(".compteur").hidden = true;
  });
  el("btn-rejouer").addEventListener("click", commencerQuiz);

  /* ---------- Modes ---------- */
  function choisirMode(m) {
    mode = m; tenu = null;
    ["glisse", "quiz", "tissot"].forEach(function (n) {
      el("btn-mode-" + n).classList.toggle("actif", n === m);
      el("panneau-" + n).hidden = n !== m;
    });
    elRep.hidden = true; elBilan.textContent = ""; el("actions-quiz").hidden = true;
    if (m === "glisse") dessinerGlisse();
    else if (m === "quiz") commencerQuiz();
    else dessinerTissot();
  }
  ["glisse", "quiz", "tissot"].forEach(function (n) { el("btn-mode-" + n).addEventListener("click", function () { choisirMode(n); }); });
  el("btn-remettre").addEventListener("click", remettre);

  dessinerFond();
  choisirMode("glisse");

  // utile pour vérifier le calcul à la main
  window.TerreAPlat = { facteur: facteur };
})();
