/* Feuille de stand 300 m pour cibles électroniques (formulaire 27.005) : une bande de 105 × 297 mm.
   L'imprimante de la cible y écrit un coup par ligne : numéro, flèche, valeur, puis le sous-total de chaque série.
   Les numéros sont connus d'avance (1 à 5, ou 1 à 18) : ils servent de repères pour caler la lecture au quart de millimètre.
   Chaque chiffre est comparé aux dix dessins de l'imprimante, puis les sous-totaux et le total départagent. */
(function (racine) {
  'use strict';
  const M = racine.Moteur = racine.Moteur || {};
  const MM = 12;                                     // pixels par millimètre de la feuille redressée
  const PAS = 5.83, COL = 2.34, VAL = 4 * COL;       // interligne, largeur d'un caractère, distance du numéro à la valeur (mm)
  const SERIES = { to: [[1, 2, 3, 4, 5], [1, 2, 3, 4, 5], [1, 2, 3, 4, 5], [1, 2, 3, 4, 5]], tc: [[1, 2, 3, 4, 5, 6], [7, 8, 9, 10, 11, 12], [13, 14, 15, 16, 17, 18]] };

  /* Dessin des chiffres de l'imprimante, en centièmes de millimètre autour du centre de la case. */
  const TRAITS = {
    0: [[[20, -182], [-25, -130], [-50, -60], [-50, 50], [-25, 120], [20, 172], [65, 120], [90, 50], [90, -60], [65, -130], [20, -182]]],
    1: [[[-52, -112], [0, -178], [0, 172]], [[-62, 172], [62, 172]]],
    2: [[[-72, -105], [-55, -155], [-30, -174], [45, -174], [70, -135], [75, -70], [50, 5], [20, 65], [-35, 140], [-80, 170]], [[-85, 170], [88, 170]]],
    3: [[[-88, -172], [88, -172], [72, -100], [45, -35], [65, 50], [70, 125]], [[-15, -5], [45, -20]], [[-90, 170], [25, 170]]],
    4: [[[50, -200], [50, 195]], [[50, -160], [0, -80], [-80, 60]], [[-85, 62], [85, 62]]],
    5: [[[85, -170], [-68, -170], [-70, -55]], [[-68, -50], [10, -50], [65, -5], [72, 125]], [[-85, 100], [-35, 165]], [[-35, 170], [40, 170]]],
    6: [[[35, -192], [5, -110], [-28, -20]], [[-28, -10], [50, -10], [82, 80], [60, 170], [-55, 170], [-78, 70], [-28, -10]]],
    7: [[[-95, -170], [88, -170], [82, -90], [10, 40], [-35, 140], [-35, 195]]],
    8: [[[-25, -175], [50, -175]], [[50, -175], [72, -130], [72, -45]], [[-65, -135], [-62, -45]], [[-30, -2], [28, -2]], [[-70, 50], [-70, 125]], [[70, 40], [75, 125]], [[-30, 170], [32, 170]]],
    9: [[[-35, 192], [-5, 110], [28, 20]], [[28, 10], [-50, 10], [-82, -80], [-60, -170], [55, -170], [78, -70], [28, 10]]]
  };

  /* Un dessin, à R pixels par millimètre, étiré en largeur si besoin : moyenne nulle, énergie 1. */
  const faits = new Map();
  function modele(d, R, etire) {
    const cle = d + '/' + R + '/' + etire; if (faits.has(cle)) return faits.get(cle);
    const L = Math.round(1.14 * (etire > 1 ? 1.85 : 1) * R), H = Math.round(2.28 * R), w = 2 * L + 1, h = 2 * H + 1, t = new Float32Array(w * h);
    const S = TRAITS[d].flatMap(p => p.slice(1).map((b, i) => [p[i][0] * etire / 100, p[i][1] / 100, b[0] * etire / 100, b[1] / 100]));
    // Le chiffre est centré sur son dessin, pas sur la case de l'imprimante
    const X = S.flatMap(s => [s[0], s[2]]), Y = S.flatMap(s => [s[1], s[3]]), cx = d === 1 ? 0 : (Math.min(...X) + Math.max(...X)) / 2, cy = (Math.min(...Y) + Math.max(...Y)) / 2;
    let m = 0;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const px = (x - L) / R + cx, py = (y - H) / R + cy; let e = 9;
      for (const [ax, ay, bx, by] of S) { const ux = bx - ax, uy = by - ay, k = Math.max(0, Math.min(1, ((px - ax) * ux + (py - ay) * uy) / (ux * ux + uy * uy))); e = Math.min(e, Math.hypot(px - ax - k * ux, py - ay - k * uy)); }
      t[i] = Math.exp(-e * e / (2 * .2 * .2)); m += t[i];
    }
    m /= t.length; let q = 0; for (let i = 0; i < t.length; i++) { t[i] -= m; q += t[i] * t[i]; } q = Math.sqrt(q); for (let i = 0; i < t.length; i++) t[i] /= q;
    const r = { w, h, L, H, t }; faits.set(cle, r); return r;
  }

  /* Image d'encre à R pixels par millimètre : 0 = papier. L'encre très noire (tampon, signature) est plafonnée à celle de l'imprimante. */
  function encre(P, z, R, plafond) {
    const k = MM / R, w = Math.floor((z.x1 - z.x0) / k), h = Math.floor((z.y1 - z.y0) / k), o = new Float32Array(w * h), n = Math.ceil(k);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const X = Math.round(z.x0 + x * k), Y = Math.round(z.y0 + y * k); let s = 0;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = Math.min(P.h - 1, Y + j) * P.w + Math.min(P.w - 1, X + i), v = P.traits[q] ? 0 : 245 - P.F[q]; s += v < 0 ? 0 : v > plafond ? plafond : v; }
      o[y * w + x] = s / (n * n);
    }
    const f = M.flou(o, w, h, Math.max(1, Math.round(.13 * R))), I = new Float64Array((w + 1) * (h + 1)), Q = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) for (let x = 0, a = 0, b = 0; x < w; x++) { const v = f[y * w + x]; a += v; b += v * v; const q = (y + 1) * (w + 1) + x + 1; I[q] = I[q - w - 1] + a; Q[q] = Q[q - w - 1] + b; }
    return { d: f, w, h, I, Q, R, x0: z.x0, y0: z.y0, k };
  }
  /* Ressemblance d'un endroit de l'image avec un dessin : 1 = identique. Un papier presque uni ne ressemble à rien. */
  const PLANCHER = 5;
  function accord(E, T, cx, cy) {
    const x0 = cx - T.L, y0 = cy - T.H, x1 = x0 + T.w, y1 = y0 + T.h, W = E.w + 1; if (x0 < 0 || y0 < 0 || x1 > E.w || y1 > E.h) return { s: 0, e: 0 };
    const S = A => A[y1 * W + x1] - A[y0 * W + x1] - A[y1 * W + x0] + A[y0 * W + x0], n = T.w * T.h, a = S(E.I), v = Math.sqrt(Math.max(0, S(E.Q) / n - (a / n) ** 2));
    if (v < 1) return { s: 0, e: v };
    let c = 0; for (let y = 0, i = 0; y < T.h; y++) for (let p = (y0 + y) * E.w + x0, f = p + T.w; p < f; p++, i++) c += T.t[i] * E.d[p];
    return { s: c / (Math.max(v, PLANCHER) * Math.sqrt(n)), e: v };
  }

  /* ---------- Calage sur les numéros ---------- */
  function caler(P, z, prog) {
    const R = 4, E = encre(P, z, R, 105), { w, h } = E, T = [...'0123456789'].map(d => modele(+d, R, 1)), C = [], V = new Float32Array(w * h);
    const xmax = w - Math.round(VAL * R) - 4;
    for (let d = 0; d < 10; d++) { // une carte de ressemblance par chiffre
      const c = new Float32Array(w * h), t = T[d];
      for (let y = t.H; y < h - t.H; y++) for (let x = t.L; x < w - t.L; x++) { const r = accord(E, t, x, y); if (r.s > 0) c[y * w + x] = r.s; }
      C.push(ouvrirCarte(c, w, h));
      if (d < 6) for (let i = 0; i < V.length; i++) if (C[d][i] > V[i]) V[i] = C[d][i];
    }
    const p = PAS * R, dv = Math.round(VAL * R), dt = Math.round(COL * R), groupes = SERIES[prog], cand = groupes.map(g => {
      const s = new Float32Array(w * h), H = Math.round((g.length - 1) * p);
      for (let y = 6; y < h - H - 6; y++) for (let x = 6 + (g[g.length - 1] > 9 ? dt : 0); x < xmax; x++) {
        let a = 0, b = 0;
        for (let r = 0; r < g.length; r++) { const q = Math.round(y + r * p) * w + x, n = g[r]; a += n > 9 ? (C[n % 10][q] + C[1][q - dt]) / 2 : C[n][q]; b += V[q + dv]; }
        s[y * w + x] = (a * .7 + b * .3) / g.length;
      }
      return sommets(s, w, h, 60);
    });
    // Les séries se suivent de haut en bas, à la même marge : on garde la meilleure suite
    let suites = cand[0].map(c => ({ s: c.s, l: [c] }));
    for (let g = 1; g < groupes.length; g++) {
      const H = (groupes[g - 1].length - 1) * p, n = [];
      for (const c of cand[g]) { let b = null; for (const u of suites) { const q = u.l[u.l.length - 1], d = c.y - q.y - H; if (d < 7 * R || d > 32 * R || Math.abs(c.x - q.x) > 1.6 * R) continue; if (!b || u.s > b.s) b = u; } if (b) n.push({ s: b.s + c.s, l: [...b.l, c] }); }
      suites = n;
    }
    if (!suites.length) return null;
    const b = suites.sort((a, c) => c.s - a.s)[0];
    return { note: b.s / groupes.length, series: b.l.map((c, i) => ({ x: z.x0 + c.x * E.k + E.k / 2, y: z.y0 + c.y * E.k + E.k / 2, s: c.s, n: groupes[i] })) };
  }
  /* Le papier ondule : chaque case prend la meilleure valeur à un demi-millimètre près. */
  function ouvrirCarte(c, w, h) {
    const a = new Float32Array(w * h), b = new Float32Array(w * h), r = 2;
    for (let y = 0; y < h; y++) for (let x = r; x < w - r; x++) { const i = y * w + x; let m = c[i]; for (let k = -r; k <= r; k++) { const v = c[i + k] - Math.abs(k) * .012; if (v > m) m = v; } a[i] = m; }
    for (let y = r; y < h - r; y++) for (let x = 0; x < w; x++) { const i = y * w + x; let m = a[i]; for (let k = -r; k <= r; k++) { const v = a[i + k * w] - Math.abs(k) * .012; if (v > m) m = v; } b[i] = m; }
    return b;
  }
  function sommets(s, w, h, n) {
    const L = []; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, v = s[i]; if (v > .18 && v >= s[i - 1] && v >= s[i + 1] && v >= s[i - w] && v >= s[i + w]) L.push({ x, y, s: v }); }
    L.sort((a, b) => b.s - a.s); const out = []; for (const c of L) { if (out.length >= n) break; if (!out.some(o => Math.abs(o.x - c.x) < 5 && Math.abs(o.y - c.y) < 5)) out.push(c); } return out;
  }

  /* Une case : la ressemblance avec chaque chiffre, au meilleur endroit à portée. */
  function lireCase(E, x, y, port, etire, chiffres) {
    const cx = (x - E.x0) / E.k, cy = (y - E.y0) / E.k, px = Math.round(port[0] * E.R), py = Math.round(port[1] * E.R), out = [];
    for (const d of chiffres || [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) {
      const T = modele(d, E.R, etire || 1); let b = { s: -1, e: 0, x: 0, y: 0 };
      for (let j = -py; j <= py; j += 2) for (let i = -px; i <= px; i += 2) { const r = accord(E, T, Math.round(cx) + i, Math.round(cy) + j); if (r.s > b.s) b = { s: r.s, e: r.e, x: i, y: j }; }
      for (let j = b.y - 1; j <= b.y + 1; j++) for (let i = b.x - 1; i <= b.x + 1; i++) { const r = accord(E, T, Math.round(cx) + i, Math.round(cy) + j); if (r.s > b.s) b = { s: r.s, e: r.e, x: i, y: j }; }
      out.push({ d, s: b.s, e: b.e, x: E.x0 + (Math.round(cx) + b.x) * E.k + E.k / 2, y: E.y0 + (Math.round(cy) + b.y) * E.k + E.k / 2 });
    }
    return out.sort((a, b) => b.s - a.s);
  }

  /* ---------- Coups, sous-totaux, total ---------- */
  const TAU = .045, MAXI = { to: [5, 4, 4, 4], tc: [4, 4, 4] };
  /* Voix de chaque chiffre : 0 pour le plus ressemblant, de plus en plus négatif pour les autres. */
  function voix(l, e0) {
    const b = l[0], vide = b.e < e0 * .3 || (b.e < e0 * .5 && b.s < .4), t = b.s < .6 ? TAU * 2 : TAU, v = Array(10).fill(-9);
    for (const c of l) v[c.d] = vide ? -4 : Math.max(-9, (c.s - b.s) / t);
    return { v, s: b.s, d: vide ? null : b.d, vide, x: b.x, y: b.y, net: !vide && b.s >= .6 };
  }
  /* Un nombre de deux chiffres : la dizaine peut être absente. */
  function nombre(a, b, max) {
    const o = []; for (let n = 0; n <= max; n++) { const u = b.v[n % 10], d = n > 9 ? a.v[n / 10 | 0] : a.vide ? 0 : -5; o.push(u + d); }
    const m = Math.max(...o), i = o.indexOf(m); return { l: o.map(v => Math.max(-14, v - m)), n: a.vide && b.vide ? null : i, net: b.net && (a.net || a.vide) };
  }

  function lireSerie(P, z, prog, o) {
    const c = caler(P, z, prog); if (!c || c.note < .42) return c ? { note: c.note } : null;
    const E = encre(P, { x0: Math.max(0, z.x0 - 12), x1: z.x1, y0: Math.max(0, z.y0 - 20), y1: Math.min(P.h, z.y1 + 60) }, 8, 105), mm = v => v * MM, series = [], es = [];
    for (const [g, s] of c.series.entries()) { // chaque numéro est retrouvé à sa place exacte, puis sa valeur se lit à la même hauteur
      const nums = s.n.map((n, r) => { const y = s.y + mm(r * PAS), l = lireCase(E, s.x, y, [.6, .6]), q = l.find(k => k.d === n % 10); return { n, y, ok: q.s > .55 && l[0].s - q.s < .06, x: q.x, yy: q.y, s: q.s, e: q.e }; });
      const bons = nums.filter(n => n.ok), med = a => a.length ? a.sort((p, q) => p - q)[a.length >> 1] : 0, dx = med(bons.map(n => n.x - s.x)), dy = med(bons.map(n => n.yy - n.y));
      es.push(...bons.map(n => n.e)); series.push({ n: s.n, x: s.x + dx, lignes: nums.map(n => n.ok ? { x: n.x * .4 + (s.x + dx) * .6, y: n.yy } : { x: s.x + dx, y: n.y + dy }), reperes: bons.length });
    }
    const e0 = es.length ? es.sort((a, b) => a - b)[es.length >> 1] : 15;
    for (const [g, s] of series.entries()) {
      const max = MAXI[prog][g];
      s.cases = s.lignes.map(l => { const r = voix(lireCase(E, l.x + mm(VAL), l.y, [.65, .5]), e0); r.max = max; if (r.d !== null && r.d > max && r.s > .75) r.etrange = true; return r; });
      const f = s.lignes[s.lignes.length - 1], u = lireCase(E, f.x + mm(9 * COL), f.y, [.8, 1]), t = lireCase(E, f.x + mm(8 * COL), u[0].s > .6 ? u[0].y : f.y, [.8, u[0].s > .6 ? .4 : 1]);
      s.sous = nombre(voix(t, e0), voix(u, e0), max * s.n.length);
    }
    // Le total : sous la dernière série, en chiffres simples ou deux fois plus larges
    const f = series[series.length - 1].lignes.slice(-1)[0], max = MAXI[prog].reduce((a, m, g) => a + m * series[g].n.length, 0); let tot = null;
    for (const [ca, cb, large] of [[8, 9, 1], [6.7, 8.7, 2]]) for (let y = f.y + mm(8); y < Math.min(f.y + mm(25), P.h - 40); y += mm(1)) {
      const b = lireCase(E, f.x + mm(cb * COL), y, [1, .5], large), a = lireCase(E, f.x + mm(ca * COL), y, [1, .5], large), n = (a[0].s + b[0].s) / 2 - Math.abs(a[0].y - b[0].y) / mm(6) - Math.max(0, Math.abs(b[0].x - a[0].x - mm(COL * large)) - mm(.5)) / mm(1.5) - Math.max(0, Math.abs(y - f.y - mm(prog === 'to' ? 14.9 : 16.4)) - mm(2.5)) / mm(1) * .03; // deux chiffres voisins, pas deux fois le même
      if (a[0].e > e0 * .3 && b[0].e > e0 * .3 && (!tot || n > tot.n)) tot = { n, a, b, large };
    }
    const T = tot && tot.n > .5 ? nombre(voix(tot.a, e0), voix(tot.b, e0), max) : null;
    return { ...resoudre(prog, series, T), note: c.note, cadre: { x0: Math.round(series[0].x - mm(4)), x1: Math.round(series[0].x + mm(24)), y0: Math.round(series[0].lignes[0].y - mm(4)), y1: Math.round((tot && T ? tot.b[0].y : f.y) + mm(4)) }, lignes: series.map(s => ({ x0: Math.round(s.x - mm(4)), x1: Math.round(s.x + mm(24)), y0: Math.round(s.lignes[0].y - mm(3)), y1: Math.round(s.lignes[s.lignes.length - 1].y + mm(3)) })) };
  }

  /* La suite de coups la plus vraisemblable parmi celles que les sous-totaux et le total permettent.
     Pour chaque coup, on mesure ensuite ce que coûterait une autre valeur : si c'est peu, le coup est à vérifier. */
  function resoudre(prog, series, T) {
    const N = 86, VIDE = -1e6, tot = T ? T.l : null;
    const calcul = (gx, ix, interdit) => {
      let F = new Float64Array(N).fill(VIDE), dos = []; F[0] = 0;
      for (const [g, s] of series.entries()) {
        const K = 31; let B = new Float64Array(K).fill(VIDE), par = []; B[0] = 0;
        for (const [i, c] of s.cases.entries()) {
          const n = new Float64Array(K).fill(VIDE), p = new Int8Array(K).fill(-1);
          for (let v = 0; v <= c.max; v++) { if (g === gx && i === ix && v === interdit) continue; for (let a = 0; a + v < K; a++) if (B[a] > VIDE / 2 && B[a] + c.v[v] > n[a + v]) { n[a + v] = B[a] + c.v[v]; p[a + v] = v; } }
          B = n; par.push(p);
        }
        const n = new Float64Array(N).fill(VIDE), p = new Int8Array(N).fill(-1);
        for (let t = 0; t < K; t++) { const w = B[t] + (s.sous.n === null ? 0 : s.sous.l[t] === undefined ? -14 : s.sous.l[t]); if (w < VIDE / 2) continue; for (let a = 0; a + t < N; a++) if (F[a] + w > n[a + t]) { n[a + t] = F[a] + w; p[a + t] = t; } }
        F = n; dos.push({ p, par });
      }
      let b = { w: VIDE, t: 0 }; for (let t = 0; t < N; t++) { const w = F[t] + (tot ? (tot[t] === undefined ? -14 : tot[t]) : 0); if (w > b.w) b = { w, t }; }
      return { ...b, dos };
    };
    const b = calcul(-1, -1, -1), sommes = [], coups = []; let t = b.t;
    for (let g = series.length - 1; g >= 0; g--) { const s = b.dos[g].p[t]; sommes[g] = s; t -= s; let a = s; const l = []; for (let i = series[g].cases.length - 1; i >= 0; i--) { const v = b.dos[g].par[i][a]; l[i] = v; a -= v; } coups[g] = l; }
    const marges = series.map((s, g) => s.cases.map((c, i) => b.w - calcul(g, i, coups[g][i]).w));
    const corriges = series.reduce((a, s, g) => a + s.cases.filter((c, i) => c.d !== coups[g][i]).length, 0), faux = series.filter((s, g) => s.sous.n !== null && s.sous.n !== sommes[g]).length, sansSous = series.filter(s => s.sous.n === null).length;
    const doutes = series.map((s, g) => s.cases.map((c, i) => marges[g][i] < 3 || !!c.etrange)), pb = [], nd = doutes.flat().filter(Boolean).length;
    if (!T) pb.push('total non lu'); else if (T.n !== b.t) pb.push(`la somme fait ${b.t}, la feuille dit ${T.n}`);
    if (faux + sansSous > 1) pb.push('des sous-totaux ne se lisent pas');
    if (nd) pb.push(nd === 1 ? 'un coup à vérifier' : nd + ' coups à vérifier');
    if (corriges > 3) pb.push('trop de chiffres peu lisibles');
    return { coups: coups.flat(), series: coups, sommes, total: b.t, marge: Math.min(...marges.flat()), corriges, pb, doutes: doutes.flat(), sur: !pb.length };
  }

  /* ---------- Arme cochée ---------- */
  const ARMES = ['fass90', 'fass57', 'mousqueton'], CALIBRE = { fass90: 'GP90', fass57: 'GP11', mousqueton: 'GP11' };
  const CASES = { to: { x: 4.4, y: [258.5, 262.7, 267.1] }, tc: { x: 58.1, y: [250.3, 254.5, 258.7] } };
  function lireArme(P, prog) {
    const C = CASES[prog], R = 6, z = { x0: Math.max(0, Math.round((C.x - 7) * MM)), x1: Math.round((C.x + 8) * MM), y0: Math.round((C.y[0] - 11) * MM), y1: Math.min(P.h, Math.round((C.y[2] + 12) * MM)) }, k = MM / R, w = Math.floor((z.x1 - z.x0) / k), h = Math.floor((z.y1 - z.y0) / k), I = new Float64Array((w + 1) * (h + 1));
    // Les traits comptent ici : ce sont les bords des cases
    for (let y = 0; y < h; y++) for (let x = 0, a = 0; x < w; x++) { let v = 0; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) v += Math.max(0, Math.min(120, 240 - P.F[(z.y0 + y * k + j) * P.w + z.x0 + x * k + i])); a += v / (k * k); I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + a; }
    const S = (x0, y0, x1, y1) => { x0 = Math.max(0, Math.round(x0)); y0 = Math.max(0, Math.round(y0)); x1 = Math.min(w, Math.round(x1)); y1 = Math.min(h, Math.round(y1)); return x1 > x0 && y1 > y0 ? (I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0)) : 0; };
    let b = null; const D = 1.45 * R, e = Math.max(1, .3 * R), pas = [(C.y[1] - C.y[0]), (C.y[2] - C.y[0])];
    for (let y = 2.2 * R; y < h - 11 * R; y++) for (let x = 2 * R; x < w - 2 * R; x++) for (const t of [.98, 1, 1.02]) {
      let s = 0, pire = 1e9;
      for (const dy of [0, pas[0] * t * R, pas[1] * t * R]) { // un carré : quatre bords sombres, du papier juste autour
        const Y = y + dy, c = Math.min(S(x - D - e / 2, Y - D, x - D + e / 2, Y + D), S(x + D - e / 2, Y - D, x + D + e / 2, Y + D), S(x - D, Y - D - e / 2, x + D, Y - D + e / 2), S(x - D, Y + D - e / 2, x + D, Y + D + e / 2)), a = (S(x - D - 3 * e, Y - D, x - D - 1.5 * e, Y + D) + S(x + D + 1.5 * e, Y - D, x + D + 3 * e, Y + D)) / 2; const v = c - a; s += v; pire = Math.min(pire, v);
      }
      s = s / 3 + pire * .5; if (!b || s > b.s) b = { s, x, y, t };
    }
    if (!b || b.s < 14) return { arme: null, sur: false, trouve: false };
    const q = .95 * R, dedans = [0, pas[0] * b.t * R, pas[1] * b.t * R].map(dy => S(b.x - q, b.y + dy - q, b.x + q, b.y + dy + q)), o = dedans.map((v, i) => ({ v, i })).sort((m, n) => n.v - m.v);
    const z2 = { x0: Math.max(0, Math.round(z.x0 + (b.x - 2.6 * R) * k)), x1: Math.min(P.w, Math.round(z.x0 + (b.x + 24 * R) * k)), y0: Math.round(z.y0 + (b.y - 2.4 * R) * k), y1: Math.min(P.h, Math.round(z.y0 + (b.y + (pas[1] + 2.4) * R) * k)) };
    if (o[0].v < 7 || o[0].v < o[1].v * 2) return { arme: null, sur: false, trouve: true, z: z2, dedans };
    return { arme: ARMES[o[0].i], sur: o[0].v > 10 && o[0].v > o[1].v * 3, trouve: true, z: z2, dedans };
  }

  /* ---------- Identité : le code carré de l'étiquette, puis ses lignes imprimées ---------- */
  const PALE = 205; // un texte fin photographié de loin n'est jamais noir
  const GRADES = 'rec,recr,sdt,sdt chef,app,app chef,cpl,sgt,sgt chef,sgtm,sgtm chef,four,fourrier,adj,adj sof,adj EM,adj maj,adj chef,lt,plt,cap,maj,lt col,col,of spéc,Rekr,Sdt,Gfr,Obgfr,Kpl,Wm,Obwm,Fw,Hptfw,Four,Adj Uof,Stabsadj,Hptadj,Chefadj,Lt,Oblt,Hptm,Maj,Oberstlt,Oberst,Fachof'.split(',');
  function lireGrade(t) {
    const n = t.replace(/[^\p{L} ]/gu, '').trim(); if (!n || n.length > 13) return null;
    let b = null; for (const g of GRADES) { const e = M.ecart(n.toLowerCase(), g.toLowerCase()) + (n === g ? -.1 : 0); if (!b || e < b.e) b = { g, e }; }
    return b.e <= (n.length > 2 ? 1 : 0) ? b.g : null;
  }

  /* Où se trouve un point de la photo sur la feuille redressée. */
  function versFeuille(coins, w, h) {
    const [a, b, c, d, e, f, g, i] = M.homographie(coins, w, h), k = 1, A = e * k - f * i, B = c * i - b * k, C = b * f - c * e, D = f * g - d * k, E = a * k - c * g, F = c * d - a * f, G = d * i - e * g, H = b * g - a * i, I = a * e - b * d;
    return ([x, y]) => { const z = G * x + H * y + I; return [(A * x + B * y + C) / z, (D * x + E * y + F) / z]; };
  }
  /* Le code carré porte le numéro AVS, avec sa propre correction d'erreurs. Deux numéros différents : on n'en croit aucun. */
  function codeAvs(codes) {
    const L = (codes || []).map(c => ({ ...c, n: String(c.texte).replace(/\D/g, '') })).filter(c => /^756[\d.\s]+$/.test(c.texte) && M.cleAvs(c.n));
    return L.length && L.every(c => c.n === L[0].n) ? L[0] : null;
  }

  /* Un i sans son point se lit l : on regarde s'il y a un blanc sous le point. */
  function pointer(P, r) {
    const S = r.mots.flatMap(m => m.s), med = a => a.length ? a.sort((p, q) => p - q)[a.length >> 1] : null, p = r.pente || 0, x = s => (s.x0 + s.x1) / 2;
    const cap = med(S.filter(s => /^[A-ZÀ-Ýbdfhk]$/.test(s.t) && s.t !== 'J').map(s => s.y0 - p * x(s))), base = med(S.filter(s => /^[A-Za-zÀ-ÿ]$/.test(s.t) && !/[gjpqyçJQ]/.test(s.t)).map(s => s.y1 - p * x(s))); if (cap === null || base === null || base - cap < 14) return r;
    const H = base - cap;
    for (const s of S) {
      if (!/^[liI1|!íì]$/.test(s.t) || s.x1 - s.x0 > H * .42) continue;
      const cx = x(s), b = base + p * cx, d = Math.max(1, Math.round(H * .09)), prof = y => { let m = 0; for (let X = Math.round(cx) - d; X <= cx + d; X++) m = Math.max(m, 250 - P.S[Math.round(y) * P.w + X]); return m; };
      const tige = [], creux = [], haut = []; for (let k = .1; k < .56; k += .04) tige.push(prof(b - k * H)); for (let k = .69; k < .88; k += .03) creux.push(prof(b - k * H)); for (let k = .88; k < 1.02; k += .03) haut.push(prof(b - k * H));
      const t = med(tige), c = Math.min(...creux) / t, h = Math.max(...haut) / t; if (t < 30) continue;
      if (h > .45 && c > .7 && c < .9) r.limite = true; // ni net ni franchement bouché : à regarder
      if (c < .8 && h > .45) s.t = 'i'; else if (c > .93 && /[iíì]/.test(s.t)) s.t = 'l';
    }
    // Deux points ou un toit : au-dessus de la lettre, le milieu est clair ou il est noir
    for (const s of S) {
      const q = 'äâöôüûëê'.indexOf(s.t) , Q = 'ÄÂÖÔÜÛËÊ'.indexOf(s.t); if (q < 0 && Q < 0) continue;
      const cx = x(s), b = base + p * cx, l = s.x1 - s.x0, noir = (a, e, k0, k1) => { let m = 0, n = 0; for (let k = k0; k <= k1; k += .025) for (let X = Math.round(cx + a * l); X <= cx + e * l; X++) { m += 250 - P.S[Math.round(b - k * H) * P.w + X]; n++; } return m / Math.max(1, n); };
      const [k0, k1] = Q >= 0 ? [1.06, 1.26] : [.84, 1.04], mil = noir(-.07, .07, k0, k1), cote = (noir(-.3, -.14, k0, k1) + noir(.14, .3, k0, k1)) / 2; if (Math.max(mil, cote) < 14) continue;
      const i = Math.max(q, Q), T = q >= 0 ? 'äâöôüûëê' : 'ÄÂÖÔÜÛËÊ'; s.t = T[(i & ~1) + (mil > cote * 1.05 ? 1 : 0)];
    }
    for (const m of r.mots) m.t = m.s.map(s => s.t).join('');
    return r;
  }

  /* Cinq lectures de la même ligne, à des tailles différentes : la plus fréquente l'emporte. */
  const TAILLES = [{ zoom: 1 }, { zoom: .8, piquer: 1 }, { zoom: 1.3, piquer: 1 }, { zoom: 1.6 }, { zoom: 1, piquer: 2 }];
  function lireTexte(ocr, P, z, net, essais) {
    const lus = (essais ? TAILLES.slice(0, essais) : TAILLES).map(g => {
      const r = ocr.lire(P.S, P.w, z, { ...g, mode: 7, vite: !!essais }); r.pente = z.pente; r.mots = r.mots.filter(m => m.c > 30 && !/^[|_.,:;'’!°"“”-]+$/.test(m.t)); pointer(P, r);
      const n = r.mots.reduce((a, m) => a + m.s.length, 0); return { t: net(r.mots.map(m => M.accents(m, P.G, P.w)).join(' ')), brut: r.mots.map(m => m.t).join(' '), c: n ? r.mots.reduce((a, m) => a + m.c * m.s.length, 0) / n : 0, mots: r.mots, limite: !!r.limite };
    }).filter(l => l.t);
    if (!lus.length) return { t: '', c: 0, part: 0, brut: '' };
    const v = new Map(); for (const l of lus) { const o = v.get(l.t) || { l, n: 0, c: 0 }; o.n++; o.c += l.c; if (l.c > o.l.c) o.l = l; v.set(l.t, o); }
    const b = [...v.values()].sort((p, q) => q.n - p.n || q.c - p.c)[0]; return { t: b.l.t, brut: b.l.brut, c: b.c / b.n, part: b.n / (essais || TAILLES.length), mots: b.l.mots, limite: lus.filter(l => l.t === b.l.t && l.limite).length > b.n / 2 };
  }
  const simple = t => t.replace(/\s+/g, ' ').trim();
  /* č, ć, š, ž manquent aux modèles de lettres : la fin -ović, -ević se reconnaît à sa forme ; le reste est laissé à vérifier. */
  const nomPropre = t => M.lettres(t, 'nom').replace(/^\p{L}['.]? (?=\p{Lu}\p{Ll})/u, '').replace(/([\p{L}])v[il](?:[éèêc¢ë]['’]?)(?=$| |-)/gu, '$1vić').replace(/[ëêöôäâéèeoac](?=ević(?:$| |-))/g, (c, i, m) => /[aeiouy]/i.test(m[i - 1] || '') ? 'č' : c);
  const douteux = t => /[ćčšžđ]|[aeiouy][ëöäüêôâ]|ié(?:$| |-)|\p{Ll}\p{Lu}|[^\p{L}' -]/u.test(t);
  function lireJour(ocr, P, z) {
    const v = new Map(); for (const g of TAILLES) { const r = ocr.lire(P.S, P.w, z, { ...g, mode: 7, signes: '0123456789.' }), n = r.texte.replace(/[^\d.]/g, ''), d = n.replace(/\D/g, ''), t = d.length === 8 ? `${d.slice(0, 2)}.${d.slice(2, 4)}.${d.slice(4)}` : ''; if (t) { const o = v.get(t) || { t, n: 0, c: 0 }; o.n++; o.c += r.conf; v.set(t, o); } }
    const b = [...v.values()].sort((p, q) => q.n - p.n || q.c - p.c)[0]; return b ? { t: b.t, part: b.n / TAILLES.length, c: b.c / b.n } : { t: '', part: 0, c: 0 };
  }

  /* Le numéro AVS n'a pas été vu d'emblée : on lit l'étiquette bande par bande, la clé de contrôle dit quand c'est le bon. */
  function avsParBandes(ocr, P) {
    const mm = v => v * MM; let b = null;
    for (const p of [0, .02, -.02]) for (let y = 24.4; y < 35; y += 1.3) {
      const z = { x0: mm(18), x1: mm(80), y0: Math.round(mm(y - 2.7) - p * mm(31)), y1: Math.round(mm(y + 2.7) - p * mm(31)), pente: p }, r = ocr.lire(P.S, P.w, z, { mode: 7, zoom: .8, piquer: 1, signes: '0123456789.' }), S = r.mots.flatMap(m => m.s), t = S.map(s => s.t).join(''), m = /756\.?\d{4}\.?\d{4}\.?\d{2}/.exec(t); if (!m) continue;
      const n = m[0].replace(/\D/g, ''), q = S.slice(m.index, m.index + m[0].length); if (!M.cleAvs(n) || (b && b.conf >= r.conf)) continue;
      b = { x0: q[0].x0, x1: q[q.length - 1].x1, y0: Math.min(...q.map(s => s.y0)), y1: Math.max(...q.map(s => s.y1)), n, ok: true, conf: r.conf };
    }
    return b;
  }
  /* Une étiquette illisible n'est pas un nom écrit à la main : ses lignes sont serrées et régulières (5,8 mm), celles du formulaire font 8,3 mm. */
  function etiquetteFloue(P) {
    const mm = v => v * MM, R = M.rangees(P, { x0: mm(4), x1: mm(72), y0: mm(23), y1: mm(58) }, P.S, PALE).filter(r => r.y1 - r.y0 > mm(2.2)), c = R.map(r => (r.y0 + r.y1) / 2);
    return c.slice(1).filter((y, i) => y - c[i] > mm(5) && y - c[i] < mm(6.7)).length >= 2;
  }

  function lireIdentite(ocr, P, coins, o) {
    const code = codeAvs(o.codes), champs = {}, mm = v => v * MM; let texte = M.trouverAvs(ocr, P), z = null, n = '', sur = false;
    if (texte && !(texte.ok || /^756\d{10}$/.test(texte.n))) texte = null;
    if (!texte && !code) texte = avsParBandes(ocr, P);
    if (texte && texte.x1 - texte.x0 > mm(45)) texte.x0 = texte.x1 - mm(38.6); // une légende du formulaire s'est collée devant
    if (code && code.coins) { // le code est en bas à droite de l'étiquette : le texte est au-dessus, à gauche
      const vers = versFeuille(coins, P.w, P.h), c = code.coins.map(vers), xc = c.reduce((a, q) => a + q[0], 0) / 4, yc = c.reduce((a, q) => a + q[1], 0) / 4;
      z = { x0: xc - mm(73.9), x1: xc - mm(5.6), y0: yc - mm(34), y1: yc - mm(1.5) }; P.code = { x0: Math.min(...c.map(q => q[0])), x1: Math.max(...c.map(q => q[0])), y0: Math.min(...c.map(q => q[1])), y1: Math.max(...c.map(q => q[1])) };
    }
    if (texte && (texte.ok || texte.conf > 70)) { const xa = (texte.x0 + texte.x1) / 2, ya = (texte.y0 + texte.y1) / 2; if (!z || Math.abs(ya - (z.y0 + mm(5.8))) < mm(9)) z = { x0: xa - mm(41.3), x1: xa + mm(27), y0: ya - mm(3.4), y1: ya + mm(27) }; }
    if (code) { n = code.n; sur = true; } else if (texte && texte.n) { n = texte.n; sur = texte.ok; }
    if (!n || !z) return null;
    z = { x0: Math.max(4, Math.round(z.x0)), x1: Math.min(P.w - 8, Math.round(z.x1)), y0: Math.max(4, Math.round(z.y0)), y1: Math.min(P.h - 4, Math.round(z.y1)) };
    let R = M.rangees(P, z, P.S, PALE).filter(r => r.y1 - r.y0 > mm(2.4) && r.x1 - r.x0 > mm(4)), k = texte ? R.findIndex(r => (r.y0 + r.y1) / 2 + r.pente * ((texte.x0 + texte.x1) / 2 - r.x0) > texte.y0 && (r.y0 + r.y1) / 2 + r.pente * ((texte.x0 + texte.x1) / 2 - r.x0) < texte.y1) : 0;
    if (!texte && R.length) { const t = M.enChiffres(ocr.lire(P.S, P.w, R[0], { mode: 7 }).texte).replace(/\D/g, ''); if (t.length < 9) k = -1; }
    const avsZ = k >= 0 && R[k] ? R[k] : texte ? { ...M.marge(texte, 10, 8, P) } : { ...M.marge(P.code, 6, 6, P) }; R = R.slice(k + 1, k + 7);
    champs.avs = { v: M.ecrireAvs(n), sur, z: avsZ, c: code ? 100 : Math.round(texte.conf), code: !!code };
    // Chaque ligne dit elle-même ce qu'elle est : une date, un numéro de série, un grade, ou un nom
    const classer = R => R.map(r => { const l = lireTexte(ocr, P, r, simple, 2), ch = M.enChiffres(l.brut || '').replace(/[^\d.,]/g, ''), nl = (l.t.match(/\p{L}/gu) || []).length, nd = (l.t.match(/\d/g) || []).length; return { r, ...l, jour: /^\d{1,2}[.,]?\d{1,2}[.,]?\d{4}$/.test(ch) && nd >= 6 && nl < 4, serie: /s[ée]r[il1]|n[°º"“”'*o]?\s?d[eo]\s/i.test(l.t) || (nd > 4 && nl > 3), nl, nd }; });
    let L = classer(R);
    if (!L.some(l => l.jour)) { // lignes qui se touchent sur un papier gondolé : on les cherche là où l'étiquette les imprime
      const p = avsZ.pente || 0, xa = texte ? (texte.x0 + texte.x1) / 2 : z.x0 + mm(41), ya = texte ? (texte.y0 + texte.y1) / 2 : z.y0 + mm(5.4), Q = [5, 11.2, 16.9, 22.7].map(d => { const y = ya + mm(d) - p * (xa - z.x0); return { x0: z.x0, x1: z.x1, y0: Math.round(y - mm(2.7)), y1: Math.round(y + mm(2.9)), pente: p }; }), N = classer(Q);
      if (N.some(l => l.jour)) { L = N; R = Q; }
    }
    const j = L.findIndex(l => l.jour), fin = j >= 0 ? j : (() => { const q = L.findIndex(l => l.serie); return q < 0 ? L.length : q; })(), avant = L.slice(0, fin).filter(l => l.nl > 1 && !l.serie);
    if (avant.length > 1 || (avant.length === 1 && lireGrade(avant[0].t))) { const g = lireGrade(avant[0].t); if (g || avant.length > 1) { champs.grade = { v: g || '', sur: !!g, z: avant[0].r, c: Math.round(avant[0].c) }; avant.shift(); } }
    if (avant.length) {
      const l = avant[avant.length - 1], r = { ...l.r, x1: Math.min(P.w - mm(1.5), Math.max(l.r.x1, Math.round(z.x0 + mm(90)))) }, t = lireTexte(ocr, P, M.serrer(P, r, P.S, PALE), nomPropre);
      champs.nom = { v: t.c >= 74 ? t.t : '', sur: t.part >= .6 && t.c >= 80 && / /.test(t.t) && !douteux(t.t) && !t.limite, z: M.serrer(P, r, P.S, PALE), c: Math.round(t.c), titre: 'Nom et prénom' };
    }
    if (j >= 0) { const d = lireJour(ocr, P, L[j].r); champs.naissance = { v: d.t, sur: d.part >= .6 && M.dateValide(d.t, o.annee), z: L[j].r, c: Math.round(d.c) }; }
    for (const q of ['prenom', 'rue', 'npa', 'lieu']) champs[q] = { v: '', sur: true, absent: true, z: null, c: 0 };
    if (!champs.nom) champs.nom = { v: '', sur: false, z: avsZ, c: 0, titre: 'Nom et prénom' };
    return { genre: 'etiquette', champs, zone: M.marge(M.cadre([avsZ, ...R]), 6, 8, P), sur: true };
  }

  /* L'encre des lignes du nom, sur une grille liée à la feuille : le même papier avant et après le tir. */
  function empreinteElo(P) {
    const GW = 320, GH = 104, s = new Float32Array(GW * GH), d = new Uint8Array(GW * GH), px = 80 * MM / GW, py = 44.5 * MM / GH; // à droite des légendes imprimées, qui sont les mêmes partout
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { let t = 0, n = 0; for (let y = Math.round(24 * MM + j * py); y < 24 * MM + (j + 1) * py; y++) for (let x = Math.round(23 * MM + i * px); x < 23 * MM + (i + 1) * px; x++) { const v = P.S[y * P.w + x]; t += v < 200 ? 200 - v : 0; n++; } s[j * GW + i] = t / n; }
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { let t = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const I = i + a, J = j + b; if (I >= 0 && J >= 0 && I < GW && J < GH) t += s[J * GW + I] * (a && b ? 1 : a || b ? 2 : 4); } d[j * GW + i] = Math.min(255, Math.round(t / 16 * 1.6)); }
    return { w: GW, h: GH, d };
  }

  function etendue(P, z) {
    const pas = PAS * MM, e = { x0: z.x1, x1: z.x0, y0: z.y1, y1: z.y0, bandes: 0 };
    for (let y = z.y0; y + pas <= z.y1; y += pas) { const b = M.encreDans(P, { x0: z.x0, x1: z.x1, y0: Math.round(y), y1: Math.round(y + pas) }, P.S, 200); if (b.part * (z.x1 - z.x0) * pas < 60) continue; e.bandes++; e.x0 = Math.min(e.x0, b.x0); e.x1 = Math.max(e.x1, b.x1); e.y0 = Math.min(e.y0, b.y0); e.y1 = Math.max(e.y1, b.y1); }
    return e;
  }

  /* La feuille entière. Renvoie null si ce n'est pas ce formulaire. */
  function lireElo(ocr, P, coins, o) {
    const mm = v => v * MM; if (!P.S) { P.S = new Uint8Array(P.F.length); for (let i = 0; i < P.S.length; i++) P.S[i] = P.traits[i] ? 255 : P.F[i]; }
    let identite = lireIdentite(ocr, P, coins, o);
    if (!identite) {
      const z = { x0: mm(2), x1: mm(103), y0: mm(26.5), y1: mm(67.5) }, e = M.encreDans(P, { ...z, x0: mm(24) });
      identite = { genre: etiquetteFloue(P) ? 'flou' : e.part > .0025 ? 'manuscrit' : 'vide', champs: {}, zone: z, nom: { x0: mm(1.5), x1: mm(103.5), y0: mm(34), y1: mm(52) }, encre: e.part };
    }
    if (o.note) o.note('identité', { genre: identite.genre });
    const l = P.vt.filter(t => t.a1 - t.a0 > P.h * .15 && t.b0 > P.w * .44 && t.b0 < P.w * .6).sort((a, b) => (b.a1 - b.a0) - (a.a1 - a.a0))[0], xm = Math.round(l ? (l.b0 + l.b1) / 2 : mm(54.7)), programmes = [], armes = {};
    for (const [prog, x0, x1, y1] of [['to', 12, xm - 8, 243], ['tc', xm + 8, P.w - 12, 222.5]]) {
      armes[prog] = lireArme(P, prog); const z = { x0, x1, y0: mm(71), y1: mm(y1) }, cle = prog + '-300', r = lireSerie(P, z, prog, o);
      if (r && r.coups) { const pb = r.pb; programmes.push({ prog, cle, coups: r.coups, passes: r.series.map((c, i) => ({ coups: c, z: M.marge(r.lignes[i], 0, 0, P), total: r.sommes[i] })), total: r.total, pb, doutes: r.doutes, corriges: r.corriges, marge: +r.marge.toFixed(1), note: +r.note.toFixed(2), sur: r.sur, z: M.marge(r.cadre, 6, 6, P), reussi: pb.length ? null : M.reussi(cle, r.coups, r.total) }); continue; }
      const e = etendue(P, { ...z, x0: x0 + mm(7), x1: x1 - mm(3) }); // un tampon couvre deux ou trois lignes, des résultats toute la hauteur
      if (e.bandes >= 9) programmes.push({ prog, cle, coups: [], passes: [], total: null, pb: ['des résultats se devinent, mais ne se lisent pas'], sur: false, z: M.marge(e, 14, 14, P), reussi: null });
      P['vide_' + prog] = { note: r ? r.note : 0, bandes: e.bandes };
    }
    if (o.note) o.note('résultats', { n: programmes.length });
    const A = Object.entries(armes).filter(([, a]) => a.arme), net = A.length && A.every(([, a]) => a.arme === A[0][1].arme), arme = net ? A[0][1].arme : null;
    return { identite, programmes, armes, papier: { calibre: arme ? CALIBRE[arme] : 'GP90', sur: !!arme && A.some(([, a]) => a.sur), u: 0, arme }, empreinte: empreinteElo(P) };
  }

  Object.assign(M, { eloCaler: caler, eloCase: lireCase, eloEncre: encre, eloSerie: lireSerie, eloArme: lireArme, lireElo, codeAvs, versFeuille, douteux, ARMES, CALIBRE_ARME: CALIBRE });
})(typeof self !== 'undefined' ? self : globalThis);
