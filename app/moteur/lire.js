/* Lecture complète d'une photo de feuille de stand : du pixel à la fiche du tireur. */
(function (racine) {
  'use strict';
  const M = racine.Moteur = racine.Moteur || {};
  const LARGE = 1776; // largeur de travail : 12 pixels par millimètre pour une feuille A5
  /* Feuille de stand 300 m pour cibles électroniques (formulaire 27.005) : une bande de 105 × 297 mm. */
  const ELO = 297 / 105, LARGE_ELO = 1260, haute = (haut, cote) => cote / haut > 2;

  const CHIFFRES = { O: '0', o: '0', Q: '0', D: '0', I: '1', l: '1', '|': '1', '!': '1', i: '1', Z: '2', z: '2', A: '4', S: '5', s: '5', G: '6', b: '6', T: '7', B: '8', g: '9', q: '9' };
  const enChiffres = t => t.replace(/[OoQDIl|!iZzASsGbTBgq]/g, c => CHIFFRES[c]);
  const MINUSCULE = 'a-zà-öø-ÿ', PARTICULES = /^(de|da|do|dos|du|des|d'|di|del|della|la|le|les|van|von|zu|zur|den|der|el|al|ben|y|e)$/i;

  /* Range les mots lus par ligne, de haut en bas puis de gauche à droite. */
  function parLigne(mots) {
    const L = [];
    for (const m of mots.slice().sort((a, b) => (a.y0 + a.y1) - (b.y0 + b.y1))) {
      const c = (m.y0 + m.y1) / 2, h = m.y1 - m.y0;
      const l = L.find(l => Math.abs(l.c - c) < Math.max(9, Math.min(h, l.h) * .5));
      if (l) { l.mots.push(m); l.c = (l.c * (l.mots.length - 1) + c) / l.mots.length; l.h = Math.max(l.h, h); } else L.push({ c, h, mots: [m] });
    }
    for (const l of L) { l.mots.sort((a, b) => a.x0 - b.x0); l.x0 = l.mots[0].x0; l.x1 = Math.max(...l.mots.map(m => m.x1)); l.y0 = Math.min(...l.mots.map(m => m.y0)); l.y1 = Math.max(...l.mots.map(m => m.y1)); l.t = l.mots.map(m => m.t).join(' '); }
    return L.sort((a, b) => a.c - b.c);
  }

  /* Accent aigu ou grave : on regarde s'il monte ou s'il descend. */
  function sensAccent(G, W, s) {
    const h = s.y1 - s.y0, y1 = Math.round(s.y0 + h * (/[ÉÈ]/.test(s.t) ? .2 : .26)); let n = 0, sx = 0, sy = 0; const p = [];
    for (let y = Math.max(0, Math.floor(s.y0) - 1); y < y1; y++) for (let x = Math.floor(s.x0); x <= s.x1; x++) { const v = 255 - G[y * W + x]; if (v > 90) { p.push([x, y, v]); n += v; sx += x * v; sy += y * v; } }
    if (p.length < 6) return 0;
    const mx = sx / n, my = sy / n; let xy = 0, xx = 0, yy = 0;
    for (const [x, y, v] of p) { xy += (x - mx) * (y - my) * v; xx += (x - mx) ** 2 * v; yy += (y - my) ** 2 * v; }
    const r = xy / Math.sqrt(xx * yy + 1e-6); return r < -.35 ? 1 : r > .35 ? -1 : 0; // 1 : aigu, -1 : grave
  }
  function accents(mot, G, W) {
    return mot.s.map(s => { const c = s.t; if (!/^[éèÉÈ]$/.test(c)) return c; const a = sensAccent(G, W, s); return a === 1 ? (c < 'à' ? 'É' : 'é') : a === -1 ? (c < 'à' ? 'È' : 'è') : c; }).join('');
  }

  /* I majuscule et l minuscule ont le même dessin en Arial : le voisinage tranche. */
  function lettres(t, genre) {
    t = t.replace(/[’‘`´]/g, "'").replace(/[—–]/g, '-').replace(/\bI'/g, "l'").replace(/ﬁ/g, 'fi').replace(/ﬂ/g, 'fl');
    t = t.replace(new RegExp(`([${MINUSCULE}'])I(?=[${MINUSCULE}])`, 'g'), '$1l').replace(new RegExp(`([${MINUSCULE}])I\\b`, 'g'), '$1l');
    t = t.replace(/\bl(?=[bcdfghjkmnpqrstvwxz])/g, 'I');
    if (genre === 'nom') {
      t = t.replace(/0/g, 'o').replace(/1/g, 'l').replace(/[^\p{L}' .-]/gu, '').replace(/\s*-\s*/g, '-');
      t = t.split(' ').map(m => PARTICULES.test(m) || !m ? m : (m[0] === 'l' ? 'I' : m[0].toUpperCase()) + m.slice(1)).join(' '); // un nom commence par une majuscule : ce « l » est un I
      t = t.replace(/(^|[ -])È(?!ve)/g, '$1É'); // hors Ève, aucun nom français ne commence par È
    }
    return t.replace(/\s+/g, ' ').replace(/^[ .,:;'|-]+|[ .,:;'|-]+$/g, '');
  }

  function lireFeuille(ocr, photo, W, H, options) {
    const o = Object.assign({ annee: 2026 }, options), t0 = Date.now(), etapes = [];
    const note = (n, d) => { etapes.push({ n, ms: Date.now() - t0, d }); if (o.suivi) o.suivi(n, d); };

    // 1. La feuille dans la photo
    const f = M.trouverFeuille(photo, W, H);
    let coins = f.coins, haut = f.haut, cote = f.cote;
    if (haut > cote * 1.05) { coins = [coins[3], coins[0], coins[1], coins[2]]; [haut, cote] = [cote, haut]; }
    note('feuille', { trouvee: f.trouvee, coins });

    // 2. À plat, lumière égalisée, traits du tableau effacés.
    //    Si rien ne se lit : photo à l'envers, ou prise de très près (seulement l'étiquette)
    const chercher = (c, large, part) => {
      const P = preparer(photo, W, H, c, haut, cote, large);
      P.haut = parLigne(ocr.lire(P.G, P.w, { x0: 0, y0: 0, x1: P.w, y1: Math.round(P.h * part) }, { mode: 11, zoom: 1, vite: true }).mots.filter(m => m.c > 35));
      P.titre = P.haut.find(l => { const t = M.plat(l.t); for (let i = 0; i + 8 <= t.length; i++) if (M.ecart(t.slice(i, i + 14), 'feuilledestand') <= (t.length < i + 13 ? 5 : 3)) return true; return false; }) || null;
      P.repere = P.haut.some(l => /7[5S]6\D?\d{4}/.test(enChiffres(l.t).replace(/[ ,]/g, '.')));
      const mot = (m, e) => P.haut.some(l => l.mots.some(k => k.t.length > 5 && M.ecart(M.plat(k.t), m) <= e)); P.legende = mot('obligatoire', 5) || mot('campagne', 4); // titres des deux colonnes
      return P;
    };
    const bande = lireBande(ocr, photo, W, H, f, coins, haut, cote, o, preparer, chercher); // feuille 300 m pour cibles électroniques
    if (bande) { note('résultats', { n: bande.programmes.length }); return { ...bande, etapes, ms: Date.now() - t0 }; }
    // Une bande dont rien ne se lit, ni étiquette ni titres : la photo est à refaire
    if (f.trouvee && haute(haut, cote)) { const P = preparer(photo, W, H, coins, haut, cote, LARGE_ELO); return { empreinte: null, modele: 'elo-300', ok: false, pres: false, flou: 9, coins, trouvee: true, w: P.w, h: P.h, image: P.rgba, papier: { calibre: 'GP90', sur: false, u: 0, arme: null }, identite: { genre: 'flou', champs: {}, zone: { x0: 24, x1: P.w - 24, y0: 288, y1: 816 } }, programmes: [], etapes, ms: Date.now() - t0 }; }
    const base = o.large || LARGE;
    let P = chercher(coins, base, .38), pres = false;
    if (!P.titre && !P.repere && f.trouvee) { const Q = [base * .66, base * 1.45].map(l => chercher(coins, Math.round(l), .38)).find(Q => Q.repere || Q.titre); if (Q) P = Q; }
    const ajuster = (c, part) => { // chiffres de l'étiquette à 29 pixels de haut, titre à 45
      const l = P.haut.find(l => /7[5S]6\D?\d{4}/.test(enChiffres(l.t).replace(/[ ,]/g, '.'))), hs = l ? l.mots.flatMap(m => m.s).filter(s => /\d/.test(s.t)).map(s => s.y1 - s.y0).sort((a, b) => a - b) : [];
      const ht = P.titre ? P.titre.mots.flatMap(m => m.s).filter(s => /[Fdl]/.test(s.t)).map(s => s.y1 - s.y0).sort((a, b) => a - b) : [];
      const k = hs.length > 6 ? 29 / hs[hs.length >> 1] : ht.length > 1 ? 45 / ht[ht.length >> 1] : 1;
      if (k < .84 || k > 1.2) { const Q = chercher(c, Math.round(Math.min(2700, Math.max(520, P.w * k))), part); if (Q.repere || Q.titre) P = Q; }
    };
    if (!P.titre && !P.repere) {
      const Q = [coins[2], coins[3], coins[0], coins[1]], R = chercher(Q, base, .38);
      if (R.titre || R.repere) { P = R; coins = Q; }
      else for (const large of [LARGE / 2, LARGE / 3]) {
        const S = chercher([[0, 0], [W, 0], [W, H], [0, H]], Math.round(large), 1);
        if (S.repere) { P = S; pres = true; break; }
      }
    }
    // Contours introuvables (feuille coupée par le bord de la photo, table claire) : le titre imprimé donne au moins l'aplomb
    if (!f.trouvee && !pres) {
      const t = M.repereTitre(P.titre);
      if (t && Math.abs(t.pente) > .012) {
        const a = Math.atan(t.pente), c = Math.cos(a) * 1.03, s = Math.sin(a) * 1.03, tourne = coins.map(([x, y]) => [W / 2 + (x - W / 2) * c - (y - H / 2) * s, H / 2 + (x - W / 2) * s + (y - H / 2) * c]), Q = chercher(tourne, P.w, .38);
        if (Q.titre || Q.repere) { P = Q; coins = tourne; }
      }
    }
    ajuster(pres ? [[0, 0], [W, 0], [W, H], [0, H]] : coins, pres ? 1 : .38);
    note('redressée', { w: P.w, h: P.h, pres });

    const identite = lireIdentite(ocr, P, o);
    note('identité', { genre: identite.genre });
    const papier = lirePapier(P, identite, pres);
    note('papier', papier);
    const programmes = pres || !P.titre ? [] : lireProgrammes(ocr, P, papier); // sans le titre du formulaire, on ne sait pas ce que l'on lit
    note('résultats', { n: programmes.length });

    // Netteté : si même le titre imprimé en gras ne se lit pas, la photo est à refaire
    const flou = P.titre ? flouMesure(P, P.titre) : 9, lisible = !!P.titre || identite.genre === 'etiquette';
    // Pas d'étiquette lue sur une photo floue : mieux vaut la reprendre que d'écrire « Manuscrit » à tort
    // (l'encre bleue d'un stylo lève le doute : une étiquette floue est toujours noire)
    if (identite.genre !== 'etiquette' && flou > (identite.nom && encreColoree(P, identite.nom) > .16 ? 2.2 : 1.9)) identite.genre = 'flou';
    identite.sur = identite.genre === 'etiquette' || flou < 1.9;
    return { empreinte: P.titre ? M.empreinte(P) : null, ok: lisible, pres, flou: +flou.toFixed(2), coins, trouvee: f.trouvee && !pres, w: P.w, h: P.h, image: P.rgba, papier, identite, programmes, etapes, ms: Date.now() - t0 };
  }

  /* La bande de 105 × 297 mm. Le code carré de l'étiquette dit où est le haut, et remplace les bords s'ils ne se voient pas. */
  function lireBande(ocr, photo, W, H, f, coins, haut, cote, o, preparer, chercher) {
    const code = M.codeAvs(o.codes), tourner = c => [c[2], c[3], c[0], c[1]]; let c = coins, ok = f.trouvee && haute(haut, cote), P = null, bords = ok;
    if (!ok && code && (!f.trouvee || cote / haut < 1.25)) { // bords coupés ou invisibles : la taille et la place du code donnent celles de la feuille
      const [a, b, d, e] = code.coins, ux = (b[0] - a[0] + d[0] - e[0]) / 2 / 8.85, uy = (b[1] - a[1] + d[1] - e[1]) / 2 / 8.85, vx = (e[0] - a[0] + d[0] - b[0]) / 2 / 8.85, vy = (e[1] - a[1] + d[1] - b[1]) / 2 / 8.85, x = (a[0] + b[0] + d[0] + e[0]) / 4, y = (a[1] + b[1] + d[1] + e[1]) / 4;
      c = [[0, 0], [105, 0], [105, 297], [0, 297]].map(([X, Y]) => [x + (X - 78.6) * ux + (Y - 57) * vx, y + (X - 78.6) * uy + (Y - 57) * vy]); ok = true;
    }
    if (!ok) return null;
    if (code && bords) { const v = M.versFeuille(c, LARGE_ELO, LARGE_ELO * ELO), a = v(code.coins[0]), b = v(code.coins[1]); if (b[0] < a[0]) c = tourner(c); }
    // Un bord mal vu penche tout le contenu : les traits et les lignes imprimés disent de combien
    for (let k = 0; k < 2; k++) {
      const p = aplomb(leger(photo, W, H, c)); if (Math.max(Math.abs(p.haut), Math.abs(p.bas)) < .01) break;
      const m = M.homographie(c, 105, 297), v = (x, y) => { const z = m[6] * x + m[7] * y + 1; return [(m[0] * x + m[1] * y + m[2]) / z, (m[3] * x + m[4] * y + m[5]) / z]; };
      c = [v(0, -p.haut * 52.5), v(105, p.haut * 52.5), v(105, 297 + p.bas * 52.5), v(0, 297 - p.bas * 52.5)];
    }
    P = chercher(c, LARGE_ELO, .3);
    if (!code && !P.repere && !P.legende) { const Q = chercher(tourner(c), LARGE_ELO, .3); if (!Q.repere && !Q.legende) return null; P = Q; c = tourner(c); }
    const r = M.lireElo(ocr, P, c, o), l = P.haut.find(l => l.mots.some(k => k.t.length > 5 && (M.ecart(M.plat(k.t), 'obligatoire') <= 5 || M.ecart(M.plat(k.t), 'campagne') <= 4))), flou = l ? flouMesure(P, l) : 9;
    if (flou > 2 && r.identite.champs.nom) r.identite.champs.nom.sur = false; // un « rn » flou ressemble à un « m »
    return { ...r, modele: 'elo-300', ok: true, pres: !bords && !r.programmes.length, flou: +flou.toFixed(2), coins: c, trouvee: bords, w: P.w, h: P.h, image: P.rgba };
  }

  function leger(photo, W, H, c) { // demi-taille : assez pour mesurer une pente
    const w = LARGE_ELO / 2, h = Math.round(w * ELO), a = M.redresser(photo, W, H, c, w, h), g = new Uint8Array(w * h); for (let i = 0, p = 0; i < g.length; i++, p += 4) g[i] = .3 * a[p] + .59 * a[p + 1] + .11 * a[p + 2];
    return { F: M.aplatir(g, w, h, 8), w, h };
  }
  /* Pente des lignes imprimées, en haut (étiquette, titres des colonnes) et en bas (cases, traits) : prolongée jusqu'aux deux bords. */
  function aplomb(P) {
    const mm = P.w / 105, xm = P.w / 2;
    const pente = (y0, y1) => {
      const a = Math.round(y0 * mm), b = Math.round(y1 * mm), pts = []; for (let y = a; y < b; y++) for (let x = Math.round(3 * mm); x < 102 * mm; x++) if (P.F[y * P.w + x] < 190) pts.push(x - xm, y - a);
      if (pts.length < 800) return null; const n = b - a, m = Math.round(.26 * xm) + 2, note = p => { const c = new Float32Array(n + 2 * m); for (let i = 0; i < pts.length; i += 2) c[Math.round(pts[i + 1] - p * pts[i]) + m]++; let s = 0; for (const v of c) s += v * v; return s; };
      let q = { s: 0, p: 0 }; for (let p = -.24; p <= .2401; p += .008) { const s = note(p); if (s > q.s) q = { s, p }; } for (let p = q.p - .006; p <= q.p + .0061; p += .002) { const s = note(p); if (s > q.s) q = { s, p }; }
      return q.p;
    };
    const h = pente(22, 78), b = pente(222, 272), ph = h === null ? b || 0 : h, pb = b === null ? ph : b, d = (pb - ph) / (247 - 50); return { haut: ph - d * 50, bas: pb + d * 50 };
  }

  function preparer(photo, W, H, coins, haut, cote, large) {
    const w = large || LARGE, h = Math.round((w === LARGE_ELO ? ELO : Math.min(2.2, Math.max(1, cote / haut))) * w), rgba = M.redresser(photo, W, H, coins, w, h), n = w * h;
    const gris = new Uint8Array(n); for (let i = 0, p = 0; i < n; i++, p += 4) gris[i] = .3 * rgba[p] + .59 * rgba[p + 1] + .11 * rgba[p + 2];
    const F = M.aplatir(gris, w, h, 16), bin = new Uint8Array(n); for (let i = 0; i < n; i++) bin[i] = F[i] < 168 ? 1 : 0;
    const franc = new Uint8Array(256); for (let v = 0; v < 256; v++) franc[v] = v >= 212 ? 255 : v * 255 / 212;
    const hz = M.traits(bin, w, h, { epais: 7, longueur: 90, saut: 9 }, false), vt = M.traits(bin, w, h, { epais: 7, longueur: 56, saut: 7 }, true);
    const G = new Uint8Array(n); for (let i = 0; i < n; i++) G[i] = hz.masque[i] || vt.masque[i] ? 255 : franc[F[i]];
    effacerBords(G, w, h);
    const masque = hz.masque; for (let i = 0; i < n; i++) if (vt.masque[i]) masque[i] = 1;
    return { w, h, rgba, F, G, traits: masque, hz: hz.liste, vt: vt.liste };
  }

  /* Netteté : largeur, en pixels, de la transition papier → encre sur les bords verticaux du titre imprimé. */
  function flouMesure(P, z) {
    const { F, w } = P, g = [];
    for (let y = Math.max(1, Math.round(z.y0)); y < z.y1; y++) {
      let m = 0, lo = 255, hi = 0;
      for (let x = Math.max(1, Math.round(z.x0)); x < Math.min(w - 1, z.x1); x++) { const i = y * w + x, d = Math.abs(F[i + 1] - F[i - 1]) / 2; if (d > m) m = d; if (F[i] < lo) lo = F[i]; if (F[i] > hi) hi = F[i]; }
      if (hi - lo > 110 && m > 0) g.push((hi - lo) / (m * 2.507));
    }
    return g.length > 8 ? g.sort((a, b) => a - b)[g.length >> 1] : 9;
  }

  function effacerBords(G, w, h) {
    const B = 40, pile = [], pres = (x, y) => x < B || y < B || x >= w - B || y >= h - B;
    const germe = (x, y) => { const i = y * w + x; if (G[i] < 235) { G[i] = 255; pile.push(i); } };
    for (let y = 0; y < h; y++) for (const x of [0, 4, 9, w - 10, w - 5, w - 1]) germe(x, y);
    for (let x = 0; x < w; x++) for (const y of [0, 4, 9, h - 10, h - 5, h - 1]) germe(x, y);
    while (pile.length) { const i = pile.pop(), x = i % w, y = (i / w) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h && pres(X, Y)) germe(X, Y); } }
  }

  /* ---------- Identité ---------- */
  /* Le numéro AVS sert de repère : 13 chiffres et une clé de contrôle. */
  function trouverAvs(ocr, P) {
    const { G, w } = P;
    let avs = null;
    for (const l of P.haut) {
      for (let i = 0; i < l.mots.length; i++) for (let j = i; j < Math.min(l.mots.length, i + 4); j++) {
        const t = enChiffres(l.mots.slice(i, j + 1).map(m => m.t).join('')).replace(/[^\d]/g, '');
        if (t.length < 11 || t.length > 15 || !/7[0-9]?[0-9]/.test(t.slice(0, 4))) continue;
        const z = { x0: l.mots[i].x0, x1: l.mots[j].x1, y0: Math.min(...l.mots.slice(i, j + 1).map(m => m.y0)), y1: Math.max(...l.mots.slice(i, j + 1).map(m => m.y1)), c: l.mots.slice(i, j + 1).reduce((a, m) => a + m.c, 0) / (j - i + 1) };
        if (z.x1 - z.x0 < (z.y1 - z.y0) * 6) continue;
        if (!avs || Math.abs(t.length - 13) < Math.abs(avs.t.length - 13)) avs = Object.assign(z, { t });
      }
    }
    if (avs) {
      const lus = [];
      for (const [zoom, piquer] of [[2, 1.2], [1.5, 0], [2.6, 1.2], [2, 2]]) {
        const r = ocr.lire(G, w, marge(avs, 10, 7, P), { mode: 7, zoom, piquer, signes: '0123456789.' }), n = r.texte.replace(/\D/g, '');
        lus.push({ n, c: r.conf, ok: M.cleAvs(n) }); if (lus[lus.length - 1].ok) break;
      }
      const bon = lus.find(l => l.ok) || lus.filter(l => l.n.length === 13).sort((a, b) => b.c - a.c)[0];
      avs.n = bon ? bon.n : ''; avs.ok = !!(bon && bon.ok); avs.conf = bon ? bon.c : 0;
    }
    return avs;
  }

  function lireIdentite(ocr, P, o) {
    const { G, w, h } = P;
    const avs = trouverAvs(ocr, P);
    const champs = {}, poser = (k, v, sur, z, c) => { champs[k] = { v, sur, z, c: Math.round(c || 0) }; };

    if (avs && (avs.ok || avs.conf > 70)) {
      const rangs = lignesEtiquette(P, avs), lu = [];
      for (const r of rangs) {
        const coupe = P.vt.filter(t => t.b0 > avs.x0 + 60 && t.a0 < r.y1 - 12 && t.a1 > r.y0 + 12 && Math.min(t.a1, r.y1) - Math.max(t.a0, r.y0) > (r.y1 - r.y0) * .55).map(t => (t.b0 + t.b1) / 2).sort((a, b) => a - b)[0];
        const dy = coupe ? Math.round(r.pente * (coupe + 7 - r.x0)) : 0, cases = coupe ? [{ ...r, x1: Math.round(coupe - 6) }, { ...r, x0: Math.round(coupe + 7), y0: r.y0 + dy, y1: r.y1 + dy }] : [r];
        lu.push(cases.map(z => Object.assign(lireLigne(ocr, P, z), { z })));
      }
      // Quelle ligne est quoi : la date marque le nom, le NPA à quatre chiffres marque la dernière ligne
      const autre = rangs.libre && lireAutreModele(ocr, P, lu, o);
      if (autre) for (const k in autre) champs[k] = autre[k];
      let fin = -1; lu.forEach((l, i) => { if (/^\d{4}\s+\p{L}/u.test(corrigeNpa(l[0].t))) fin = i; });
      const l0 = lu[0], l1 = lu[1], tout = lu.flat();
      if (autre) fin = -2;
      if (l0 && !autre) {
        let nom = l0[0].t, dz = l0[1];
        const m = /^(.*?)\s*(\d{1,2}[.,]\s?\d{1,2}[.,]\s?\d{4})\s*$/.exec(enDate(nom)); let date = '', dc = 0, dzone = null, da = false;
        if (dz) { const d = lireDate(ocr, P, dz.z); date = d.t; dc = d.c; da = d.accord; dzone = dz.z; } else if (m) { nom = nom.slice(0, m[1].length); date = m[2].replace(',', '.').replace(/\s/g, ''); dc = l0[0].c; dzone = l0[0].z; }
        nom = lettres(nom, 'nom'); poser('nom', nom, l0[0].accord && l0[0].c >= 84 && nom.length > 1 && !M.douteux(nom), l0[0].z, l0[0].c);
        if (date) poser('naissance', date, da && M.dateValide(date, o.annee) && dc > 70, dzone, dc);
      }
      if (l1 && fin !== 1 && !autre) { const p = lettres(l1[0].t, 'nom'); poser('prenom', p, l1[0].accord && l1[0].c >= 84 && p.length > 1 && !M.douteux(p), l1[0].z, l1[0].c); }
      const rue = fin > 2 ? lu[fin - 1][0] : fin === -1 ? lu[2] && lu[2][0] : null;
      if (rue) poser('rue', lettres(rue.t), rue.accord && rue.c >= 84, rue.z, rue.c);
      if (fin >= 0) {
        const L = lu[fin][0], m = /^(\d{4})\s+(.*)$/.exec(corrigeNpa(L.t)), c = M.confirmerLieu(m[1], lettres(m[2]));
        poser('npa', m[1], c.sur || (L.c > 88 && M.localites(m[1]).length > 0), L.z, L.c); poser('lieu', c.lieu, c.sur, L.z, L.c);
      }
      const noms = [champs.nom, champs.prenom].filter(c => c && !c.absent), confNoms = noms.length ? noms.reduce((a, c) => a + c.c, 0) / noms.length : 0;
      // Une écriture à la main donne parfois des chiffres justes, mais jamais des mots sûrs
      const zone = cadre(Object.values(champs).map(c => c.z).filter(Boolean).concat(marge(avs, 10, 8, P)));
      const imprime = confNoms >= 72 && (avs.conf >= 74 || avs.ok) && encreColoree(P, zone) < .16;
      // En dessous de ce seuil, tout ce qui a été lu aux essais était faux : mieux vaut montrer la bande et laisser vide
      for (const k of ['nom', 'prenom', 'rue']) if (champs[k] && !champs[k].absent && champs[k].c < 78) champs[k].v = '';
      if (imprime) { champs.avs = { v: M.ecrireAvs(avs.n), sur: avs.ok, z: marge(avs, 10, 20, P), c: Math.round(avs.conf) }; for (const k in champs) if (champs[k].z) champs[k].z = serrer(P, champs[k].z); return { genre: 'etiquette', champs, zone: marge(zone, 4, 9, P) }; }
    }

    // Pas d'étiquette : y a-t-il de l'encre là où le nom s'écrit ?
    const hautZ = P.titre ? P.titre.y1 + 14 : h * .08, soc = P.haut.find(l => /soci[ée]t/i.test(l.t) && l.y0 > hautZ + 100);
    const z = { x0: Math.round(w * .16), x1: Math.round(w * .97), y0: Math.round(hautZ), y1: Math.round(soc ? soc.y0 - 10 : hautZ + h * .18) };
    let encre = 0; for (let y = z.y0; y < z.y1; y++) for (let x = z.x0; x < z.x1; x++) if (G[y * w + x] < 168) encre++;
    const part = encre / ((z.x1 - z.x0) * (z.y1 - z.y0));
    const cap = P.haut.find(l => /^nom/i.test(l.t) && l.y0 > hautZ - 10 && l.y1 < z.y1);
    const nom = cap ? { x0: Math.round(Math.min(...cap.mots.filter(m => /^(nom|\/|ann)/i.test(m.t)).map(m => m.x1).concat(w * .16)) + 6), x1: Math.round(w * .8), y0: Math.round(cap.y0 - 26), y1: Math.round(cap.y1 + 30) } : z;
    return { genre: part > .0025 ? 'manuscrit' : 'vide', champs: {}, zone: z, nom, encre: part };
  }

  /* La bande montrée à l'écran s'arrête où l'encre s'arrête. */
  function serrer(P, z, image, seuil) {
    const { w } = P, G = image || P.G, noir = seuil || 150, p = z.pente || 0, plein = x => { let n = 0; for (let y = z.y0; y < z.y1; y++) { const Y = Math.round(y + p * (x - z.x0)); if (Y >= 0 && Y < P.h && G[Y * w + x] < noir) n++; } return n > 2; };
    let d = z.x1 - 1; while (d > z.x0 + 40 && !plein(d)) d--;
    return { ...z, x1: Math.min(z.x1, d + 16) };
  }

  /* Une imprimante laser pose du noir ; un stylo bleu absorbe plus le rouge que le bleu. */
  function encreColoree(P, z) {
    const { rgba, G, w } = P, q = M.papier(rgba, w, z); let s = 0, n = 0;
    for (let y = z.y0; y < z.y1; y++) for (let x = z.x0; x < z.x1; x++) if (G[y * w + x] < 110) { const p = (y * w + x) * 4; s += (Math.log((rgba[p + 2] + 6) / (rgba[p + 1] + 6)) - q.v) - (Math.log((rgba[p] + 6) / (rgba[p + 1] + 6)) - q.u); n++; }
    return n > 60 ? s / n : 0;
  }

  const marge = (z, dx, dy, P) => ({ x0: Math.max(0, Math.round(z.x0 - dx)), x1: Math.min(P.w, Math.round(z.x1 + dx)), y0: Math.max(0, Math.round(z.y0 - dy)), y1: Math.min(P.h, Math.round(z.y1 + dy)) });
  const cadre = zs => ({ x0: Math.min(...zs.map(z => z.x0)), x1: Math.max(...zs.map(z => z.x1)), y0: Math.min(...zs.map(z => z.y0)), y1: Math.max(...zs.map(z => z.y1)) });
  const corrigeNpa = t => t.replace(/^\s*(\S{4})(\s)/, (m, a, b) => { const n = enChiffres(a); return /^\d{4}$/.test(n) ? n + b : m; });
  const enDate = t => t.replace(/(\S{1,2}[.,]\s?\S{1,2}[.,]\s?\S{4})\s*$/, m => enChiffres(m));

  /* Lignes de l'étiquette sous le numéro AVS : d'après les traits du tableau, sinon d'après le pas du texte. */
  function lignesEtiquette(P, avs) {
    const hc = avs.y1 - avs.y0, x = avs.x0 + 30, y = avs.y1;
    const T = P.hz.filter(t => t.a0 < x && t.a1 > avs.x0 + hc * 5).map(t => { const p = (t.b1 - t.b0) / Math.max(1, t.a1 - t.a0); return { y: t.b0 + p * (x - t.a0), p, x1: t.a1 }; }).filter(t => t.y > y - 4 && t.y < y + hc * 13).sort((a, b) => a.y - b.y);
    const bords = []; for (const t of T) if (!bords.length || t.y - bords[bords.length - 1].y > hc * 1.1) bords.push(t);
    const pas = bords.length > 2 ? bords.slice(1).map((b, i) => b.y - bords[i].y).sort((a, b) => a - b)[(bords.length - 1) >> 1] : hc * 2.55;
    const droite = Math.min(P.w - 6, Math.max(avs.x1 + hc * 8, ...bords.slice(0, 4).map(b => b.x1)));
    let sorties = [];
    if (bords.length >= 3) {
      const b = bords.slice(0, 6);
      for (let i = 0; i < b.length; i++) { const suite = b[i + 1] && b[i + 1].y - b[i].y < pas * 1.45, bas = suite ? b[i + 1].y : b[i].y + pas; sorties.push({ x0: avs.x0 - 9, x1: droite, y0: Math.round(b[i].y + 5), y1: Math.round(bas - 4), pente: b[i].p, xr: x }); if (!suite) break; }
    } else {
      const R = rangees(P, { x0: Math.max(0, Math.round(avs.x0 - 12)), x1: Math.round(droite), y0: Math.round(avs.y1 + 3), y1: Math.min(P.h, Math.round(avs.y1 + hc * 12)) }).filter(r => r.y1 - r.y0 > hc * .75 && r.x0 < avs.x0 + hc * 3), suite = [];
      for (const r of R) { const q = suite[suite.length - 1]; if (suite.length === 5 || (q && r.y0 - q.y1 > hc * 2)) break; suite.push(r); } // un grand vide : fin de l'étiquette
      if (suite.length > 1) { suite.libre = true; return suite; }
      for (let i = 0; i < 4; i++) sorties.push({ x0: avs.x0 - 9, x1: droite, y0: Math.round(avs.y1 + (pas - hc) / 2 + pas * i), y1: Math.round(avs.y1 + (pas - hc) / 2 + pas * (i + 1)) });
    }
    return sorties.map(z => { const x0 = Math.max(0, Math.round(z.x0)), d = z.pente ? Math.round(z.pente * (x0 - z.xr)) : 0; return { x0, x1: Math.round(z.x1), y0: z.y0 + d, y1: Math.min(P.h, z.y1 + d), pente: z.pente || 0 }; }).slice(0, 6);
  }

  /* Autre modèle d'étiquette : nom et prénom ensemble, date sur une autre ligne, NPA parfois précédé du canton. */
  function lireAutreModele(ocr, P, lu, o) {
    const L = lu.map(l => l[0]), jour = L.map(l => l.mots.find(m => /^\d{1,2}[.,]\d{1,2}[.,]\d{4}$/.test(enChiffres(m.t)))), i = jour.findIndex(Boolean);
    if (i < 1) return null;
    const c = { prenom: { v: '', sur: true, absent: true, z: null, c: 0 }, rue: { v: '', sur: true, absent: true, z: null, c: 0 } }, t = lettres(L[0].t, 'nom');
    c.nom = { v: t, sur: L[0].accord && L[0].c >= 84 && / /.test(t), z: L[0].z, c: Math.round(L[0].c), titre: 'Nom et prénom' };
    const z = L[i].z, dx = Math.round(jour[i].x0 - 8 - z.x0), dy = Math.round((z.pente || 0) * dx), zd = { ...z, x0: z.x0 + dx, x1: Math.round(jour[i].x1 + 9), y0: z.y0 + dy, y1: z.y1 + dy }, d = lireDate(ocr, P, zd);
    c.naissance = { v: d.t, sur: d.accord && M.dateValide(d.t, o.annee) && d.c > 70, z: zd, c: Math.round(d.c) };
    L.forEach((l, k) => {
      if (!k || k === i) return; const s = corrigeNpa(l.t.replace(/^\s*[A-Z]{2}\s*[,.]?\s+(?=\S{4}\s)/, '')), m = /^(\d{4})\s+(\p{L}.*)$/u.exec(s);
      if (m) { const q = M.confirmerLieu(m[1], lettres(m[2])); c.npa = { v: m[1], sur: q.sur || (l.c > 88 && M.localites(m[1]).length > 0), z: l.z, c: Math.round(l.c) }; c.lieu = { v: q.lieu, sur: q.sur, z: l.z, c: Math.round(l.c) }; }
      else if (!/arme|waff|arma/i.test(l.t) && (l.t.match(/\p{L}/gu) || []).length > 4) c.rue = { v: lettres(l.t), sur: l.accord && l.c >= 84, z: l.z, c: Math.round(l.c) };
    });
    return c;
  }

  /* Deux lectures à des tailles différentes : le champ n'est sûr que si elles disent la même chose. */
  function lireLigne(ocr, P, z) {
    const lus = [[2, 1.2], [1.5, 0]].map(([zoom, piquer]) => {
      const mots = ocr.lire(P.G, P.w, z, { mode: 7, zoom, piquer }).mots.filter(m => m.c > 30 && !/^[|_.,:;'’!-]+$/.test(m.t));
      const n = mots.reduce((a, m) => a + m.s.length, 0);
      return { t: mots.map(m => accents(m, P.G, P.w)).join(' '), c: n ? mots.reduce((a, m) => a + m.c * m.s.length, 0) / n : 0, mots };
    });
    const [a, b] = lus, best = b.c > a.c + 1.5 ? b : a;
    best.accord = lettres(a.t) === lettres(b.t);
    return best;
  }
  function lireDate(ocr, P, z) {
    const lus = [[2, 1.2], [1.5, 0], [2.6, 1.2]].map(([zoom, piquer]) => {
      const r = ocr.lire(P.G, P.w, z, { mode: 7, zoom, piquer, signes: '0123456789.' }), n = r.texte.replace(/[^\d.]/g, ''), d = n.replace(/\D/g, '');
      return { t: /^\d{1,2}\.\d{1,2}\.\d{4}$/.test(n) ? n : d.length === 8 ? `${d.slice(0, 2)}.${d.slice(2, 4)}.${d.slice(4)}` : n, c: r.conf };
    });
    const voix = lus.map(l => ({ ...l, n: lus.filter(m => m.t === l.t).length })).sort((a, b) => b.n - a.n || b.c - a.c)[0];
    return { t: voix.t, c: voix.c, accord: voix.n >= 2 };
  }

  /* ---------- Couleur du papier ---------- */
  function lirePapier(P, id, pres) {
    let zone = { x0: Math.round(P.w * .05), x1: Math.round(P.w * .95), y0: Math.round(P.h * .4), y1: Math.round(P.h * .82) };
    if (pres && id.zone) { const e = id.zone, H = e.y1 - e.y0; zone = { x0: e.x0, x1: e.x1, y0: Math.max(0, Math.round(e.y0 - H * .45)), y1: Math.max(8, Math.round(e.y0 - H * .1)) }; } // juste au-dessus de l'étiquette
    const p = M.papier(P.rgba, P.w, zone);
    let u = p.u, seuil = -.115, ref = null;
    if (id.genre === 'etiquette') { ref = M.papier(P.rgba, P.w, id.zone); u = p.u - ref.u; seuil = -.085; } // l'étiquette est blanche : elle sert de référence
    const titre = P.titre ? M.plat(P.titre.t) : '', dit = /pist/.test(titre) ? '9mm' : /300/.test(P.titre ? P.titre.t : '') ? 'GP90' : null;
    const vu = u < seuil ? '9mm' : 'GP90', net = Math.abs(u - seuil) > .03;
    return { calibre: dit && !net ? dit : vu, sur: net && (!dit || dit === vu), u: +u.toFixed(3) };
  }

  /* ---------- Résultats ---------- */
  function lireProgrammes(ocr, P, papier) {
    const { w, h } = P, dist = papier.calibre === '9mm' ? '25' : '300', sorties = [];
    const cap = mot => { let r = null; for (const l of P.haut) if (l.y0 > h * .2) for (const m of l.mots) { const e = M.ecart(M.plat(m.t), mot); if (e <= 4 && m.t.length > 6 && (!r || e < r.e)) r = { e, y1: m.y1 }; } return r; };
    const a = cap('obligatoire'), b = cap('campagne'), y0 = Math.round(Math.max(a ? a.y1 : 0, b ? b.y1 : 0, h * .3) + 14);
    const milieu = P.vt.filter(t => t.a1 - t.a0 > h * .15 && t.b0 > w * .35 && t.b0 < w * .65).sort((m, n) => (n.a1 - n.a0) - (m.a1 - m.a0))[0];
    const xm = Math.round(milieu ? (milieu.b0 + milieu.b1) / 2 : w / 2), yb = Math.round(h * .83);
    for (const [prog, x0, x1] of [['to', 12, xm - 8], ['tc', xm + 8, w - 12]]) {
      const Z = rangees(P, { x0, x1, y0, y1: yb }), cle = prog + '-' + dist;
      if (!Z.length) { // une case vraiment vide ne contient pas d'encre du tout
        const e = encreDans(P, { x0, x1, y0, y1: yb });
        if (e.part > .001) sorties.push({ prog, cle, coups: [], passes: [], total: null, pb: ['des résultats se devinent, mais ne se lisent pas'], sur: false, z: marge(e, 14, 14, P), reussi: null });
        continue;
      }
      const r = resultats(ocr, P, Z, cle);
      if (r) sorties.push(Object.assign({ prog, cle }, r));
      else if (Z.length > 2) sorties.push({ prog, cle, coups: [], passes: [], total: null, pb: ['présentation inconnue'], sur: false, brut: true, z: cadre(Z), reussi: null });
    }
    return sorties;
  }

  function encreDans(P, z, image, seuil) {
    const { w } = P, G = image || P.G, noir = seuil || 168, e = { x0: z.x1, x1: z.x0, y0: z.y1, y1: z.y0 }; let n = 0;
    for (let y = z.y0; y < z.y1; y++) for (let x = z.x0; x < z.x1; x++) if (G[y * w + x] < noir) { n++; if (x < e.x0) e.x0 = x; if (x > e.x1) e.x1 = x; if (y < e.y0) e.y0 = y; if (y > e.y1) e.y1 = y; }
    return Object.assign(e, { part: n / ((z.x1 - z.x0) * (z.y1 - z.y0)) });
  }

  /* Vote par chiffre : les trois lectures d'une rangée sont superposées. Chaque emplacement garde ses candidats,
     du plus voté au moins voté ; un emplacement vu mais pas reconnu reste ouvert à tous les chiffres.
     Les chiffres voisins forment un nombre : « 9 10 » ne devient ni « 910 » ni « 9 1 0 ». */
  function nombres(lectures) {
    const S = lectures.map(r => r.mots.flatMap(m => m.s).sort((a, b) => a.x0 - b.x0)), tous = S.flat().filter(s => /\d/.test(s.t)); if (!tous.length) return [];
    const hs = tous.map(s => s.y1 - s.y0).sort((a, b) => a - b), h = hs[Math.floor(hs.length * .6)];
    const par = S.map(L => { const p = L.filter(s => s.t === ')').pop(); return p ? p.x1 : 0; }).sort((a, b) => a - b)[lectures.length >> 1] || 0; // « 1) » : numéro de la passe
    const cases = [];
    for (const L of S) for (const s of L) {
      const c = (s.x0 + s.x1) / 2, hh = s.y1 - s.y0; if (c < par + 4 || hh < h * .72 || hh > h * 1.35 || s.x1 - s.x0 > h * 1.1) continue;
      let k = cases.find(k => Math.abs(k.x - c) < h * .34); if (!k) cases.push(k = { x: c, x0: s.x0, x1: s.x1, n: 0, v: {} });
      k.n++; if (/^\d$/.test(s.t)) k.v[s.t] = (k.v[s.t] || 0) + Math.max(5, s.c - 40);
    }
    const out = []; cases.sort((a, b) => a.x - b.x);
    for (const k of cases) {
      if (k.n < Math.min(2, lectures.length) && Math.max(0, ...Object.values(k.v)) < 45) continue;
      const t = Object.values(k.v).reduce((a, b) => a + b, 0), c = t ? Object.entries(k.v).map(([d, w]) => ({ d, w: w / t })).sort((a, b) => b.w - a.w) : [...'0123456789'].map(d => ({ d, w: .1 }));
      const p = out[out.length - 1]; if (p && k.x - p.x < h * 1.3 && k.x0 - p.x1 < h * .75) { p.cs.push(c); p.x = k.x; p.x1 = k.x1; } else out.push({ cs: [c], x: k.x, x1: k.x1 });
    }
    return out.map(n => { let l = [{ d: '', w: 1 }]; for (const c of n.cs) l = l.flatMap(a => c.map(b => ({ d: a.d + b.d, w: a.w * b.w }))).sort((a, b) => b.w - a.w).slice(0, 12); return l.map(x => ({ v: +x.d, w: x.w, n: n.cs.length })); });
  }

  /* Découpe une zone en rangées de texte. On cherche d'abord la pente qui sépare le mieux les lignes. */
  function rangees(P, z, image, seuil) {
    const { w } = P, G = image || P.G, noir = seuil || 150, pts = [];
    for (let y = z.y0; y < z.y1; y++) for (let x = z.x0; x < z.x1; x++) if (G[y * w + x] < noir) pts.push(x - z.x0, y - z.y0);
    if (pts.length < 200) return [];
    const n = z.y1 - z.y0, L = z.x1 - z.x0, m = 60, prof = p => { const c = new Float32Array(n + 2 * m); for (let i = 0; i < pts.length; i += 2) { const y = Math.round(pts[i + 1] - p * pts[i]) + m; if (y >= 0 && y < c.length) c[y]++; } return c; };
    let best = null;
    for (let k = -14; k <= 14; k++) { const p = k * .004, c = prof(p); let s = 0; for (const v of c) s += v * v; if (!best || s > best.s) best = { p, s, c }; }
    const { p, c } = best, out = [];
    for (let y = 0; y < c.length;) {
      if (c[y] < 3) { y++; continue; }
      let e = y; while (e < c.length && (c[e] >= 3 || (c[e + 1] >= 3 && c[e + 2] >= 3))) e++;
      if (e - y >= 14 && e - y <= 80) {
        let x0 = L, x1 = 0;
        for (let i = 0; i < pts.length; i += 2) { const v = pts[i + 1] - p * pts[i] + m; if (v >= y && v < e) { if (pts[i] < x0) x0 = pts[i]; if (pts[i] > x1) x1 = pts[i]; } }
        const X = Math.max(0, z.x0 + x0 - 14), Y = z.y0 + y - m + p * (X - z.x0);
        out.push({ x0: X, x1: Math.min(w, z.x0 + x1 + 15), y0: Math.round(Y - 7), y1: Math.round(Y + (e - y) + 7), pente: p });
      }
      y = e + 1;
    }
    return out;
  }

  /* Chaque rangée est lue de une à cinq façons (imprimante à aiguilles ou laser). Quand les lectures se contredisent,
     on garde la suite de coups que les sous-totaux et le total imprimés confirment. */
  const REGLAGES = [{ zoom: 1.5, adoucir: 1 }, { zoom: 2, adoucir: 3 }, { zoom: 1.8, piquer: 1.2 }, { zoom: 1.6, epaissir: 1, adoucir: 1 }, { zoom: 2, epaissir: 2, adoucir: 2 }];
  function resultats(ocr, P, Z, cle) {
    const chiffres = (z, g) => ocr.lire(P.G, P.w, z, { ...g, mode: 7, signes: '0123456789)' }), lignes = Z.map(z => ({ z, brut: [], total: [] }));
    let best = null;
    // Une lecture suffit si tout tombe juste ; sinon on en ajoute une autre
    for (const g of REGLAGES) {
      for (const l of lignes) {
        const libre = ocr.lire(P.G, P.w, l.z, { ...g, mode: 7, vite: true }), c = chiffres(l.z, g); l.brut.push(c);
        // Un 7 à aiguilles se lit souvent « ? » : c'est une voix de plus pour le 7, jamais une certitude
        const sept = libre.mots.flatMap(m => m.s).filter(s => s.t === '?').map(s => ({ ...s, t: '7', c: s.c - 15 })); if (sept.length) c.mots.push({ s: sept });
        if (/^\s*\d\s?\)/.test(c.texte)) l.passe = true; // « 3) » : une passe, donc pas le total
        const tot = libre.mots.find(m => m.t.length >= 4 && M.ecart(m.t.toLowerCase().replace(/[0öüqgd]/g, 'o').replace(/[1|i]/g, 'l'), 'total') <= 2) || (l.passe ? null : motPuisNombre(libre, l.z));
        if (tot) { const d = Math.round(tot.x1 + 6) - l.z.x0, dy = Math.round(l.z.pente * d); l.total.push(chiffres({ ...l.z, x0: l.z.x0 + d, y0: l.z.y0 + dy, y1: l.z.y1 + dy }, g)); }
        const t = libre.mots.map(m => m.t).join('').replace(/^\S\)/, ''), nl = (t.match(/\p{L}/gu) || []).length, nc = (t.match(/\d/g) || []).length;
        // Ligne de texte ou de chiffres ? Lue librement, une ligne de texte est bien plus sûre que lue en chiffres
        l.texte = (l.texte || 0) + (!tot && nl > 5 && nl > nc * 2 ? libre.conf - c.conf - 5 : -1);
      }
      for (const l of lignes) if (l.passe) l.total = [];
      const rangs = lignes.filter(l => l.total.length || l.texte <= 0).map(l => ({ z: l.z, tot: l.total.length > 0, n: nombres(l.total.length ? l.total : l.brut) })).filter(r => r.n.length);
      const r = rangs.length ? resoudre(rangs, cle) : null;
      if (r && (!best || r.pb.length < best.pb.length || (r.pb.length === best.pb.length && r.coups.length >= best.coups.length))) best = r;
      if (best && best.sur) break;
    }
    return best;
  }

  function resoudre(rangs, cle) {
    const regle = M.PROGRAMMES[cle], max = Math.max(...regle.max);
    const P1 = rangs.map((r, i) => ({ ...r, i })).filter(r => !r.tot && r.n.length > 1), T = rangs.filter(r => r.tot).pop();
    if (!P1.length && !T) return null;
    const totaux = T ? T.n[T.n.length - 1] : [], borne = i => regle.max[i] === undefined ? max : regle.max[i];

    // Pour chaque passe : les suites de coups plausibles, avec un avantage à celles que le sous-total confirme
    let rang = 0;
    for (const p of P1) {
      const s = rangs[p.i + 1]; p.sous = s && !s.tot && s.n.length === 1 ? s.n[0] : [];
      const debut = rang; rang += p.n.length;
      let l = [{ v: [], w: 0, s: 0, autres: 0 }];
      p.n.forEach((c, j) => {
        const lim = Math.min(max, borne(debut + j));
        let k = c.map((x, r) => ({ v: max === 10 && x.n === 2 ? 10 : x.v, w: x.w, autre: r > 0 }));
        if (lim < 10) k = k.flatMap(x => x.v > lim ? (SOSIES[x.v] || []).filter(y => y <= lim).map(y => ({ v: y, w: x.w * .5, autre: true })) : [x]);
        const u = new Map(); for (const x of k) if (x.v <= 10 && (!u.has(x.v) || u.get(x.v).w < x.w)) u.set(x.v, x);
        l = l.flatMap(a => [...u.values()].map(x => ({ v: [...a.v, x.v], w: a.w + Math.log(x.w + .001), s: a.s + x.v, autres: a.autres + x.autre }))).sort((a, b) => b.w - a.w).slice(0, 400);
      });
      p.choix = l.map(o => ({ ...o, sous: p.sous.some(x => x.v === o.s) })).map(o => ({ ...o, w: o.w + (o.sous ? 3 : 0) })).sort((a, b) => b.w - a.w).slice(0, 60);
    }
    const passes = P1.filter(p => p.choix.length);
    // Puis on assemble les passes : meilleure combinaison pour chaque somme possible
    let sommes = new Map([[0, { w: 0, l: [], egal: 0 }]]);
    for (const p of passes) {
      const n = new Map();
      for (const [s, e] of sommes) for (const o of p.choix) {
        const k = s + o.s, w = e.w + o.w, d = n.get(k); if (!d || w > d.w) n.set(k, { w, l: [...e.l, o], egal: Math.max(e.egal, d && w - d.w < .7 ? 1 : 0) }); else if (d.w - w < .7) d.egal = 1;
      }
      sommes = n;
    }
    let best = null;
    for (const [s, e] of sommes) { const t = totaux.find(x => x.v === s && x.w > totaux[0].w * .2), w = e.w + (t ? 4 + Math.log(t.w + .001) : 0); if (!best || w > best.w) best = { ...e, w, s, total: !!t }; }
    const coups = best.l.flatMap(o => o.v), sous = best.l.length > 1 && best.l.every(o => o.sous), clair = totaux.length > 0 && totaux[0].w > .5;
    // Un total bien lu qui dit autre chose l'emporte sur les sous-totaux : une police peut tromper le lecteur deux fois de la même façon
    const total = best.total || (sous && !clair) ? best.s : totaux.length ? totaux[0].v : null;
    // Deux suites de coups de même somme dans une passe : aucun calcul ne les départage, il faut un regard
    const ambigu = best.l.some((o, i) => passes[i].choix.some(x => x !== o && x.s === o.s && o.w - x.w < 2));
    const pb = M.verifierCoups(cle, coups, total); if ((best.egal && !sous) || ambigu) pb.push('plusieurs lectures possibles');
    return { coups, passes: best.l.map((o, i) => ({ coups: o.v, z: passes[i].z })), corriges: best.l.reduce((a, o) => a + o.autres, 0), total, pb, sur: !pb.length, z: cadre(rangs.map(r => r.z)), reussi: pb.length ? null : M.reussi(cle, coups, total) };
  }
  /* Un mot collé à gauche, un grand blanc, puis quelque chose à droite : c'est la ligne du total, même si le mot se lit mal. */
  function motPuisNombre(r, z) {
    const S = r.mots.flatMap(m => m.s).filter(s => s.x1 - s.x0 > 3).sort((a, b) => a.x0 - b.x0), h = z.y1 - z.y0 - 14; if (S.length < 5) return null;
    let g = 0, k = -1; for (let i = 1; i < S.length; i++) { const d = S[i].x0 - S[i - 1].x1; if (d > g) { g = d; k = i; } }
    if (g < h * 1.6 || k < 4 || S.length - k > 3 || S[k - 1].x1 - S[0].x0 < h * 2.6) return null; // « 3) » mal découpé n'est pas un mot
    for (let i = 1; i < k; i++) if (S[i].x0 - S[i - 1].x1 > h * .8) return null;
    return { x1: S[k - 1].x1 };
  }
  /* À 300 m, un 6, un 8 ou un 9 n'existe pas : c'est un autre chiffre mal imprimé ou mal lu. */
  const SOSIES = { 5: [3], 6: [0, 5], 7: [1, 3], 8: [0, 3], 9: [0, 4] };

  Object.assign(M, { lireFeuille, parLigne, lettres, enChiffres, accents, rangees, encreDans, trouverAvs, marge, cadre, serrer });
})(typeof self !== 'undefined' ? self : globalThis);
