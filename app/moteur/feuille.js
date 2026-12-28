/* Trouve la feuille dans la photo, la redresse et reconnaît la couleur du papier. */
(function (racine) {
  'use strict';
  const M = racine.Moteur = racine.Moteur || {};

  /* Droite la plus soutenue par les points : on essaie des paires, on garde celle qui en réunit le plus. */
  function droite(pts, tol, graine) {
    if (pts.length < 12) return null;
    let s = graine || 7; const alea = () => (s = (s * 16807) % 2147483647) / 2147483647;
    let best = null;
    for (let k = 0; k < 260; k++) {
      const a = pts[Math.floor(alea() * pts.length)], b = pts[Math.floor(alea() * pts.length)];
      if (Math.abs(a[0] - b[0]) < 8) continue;
      const p = (b[1] - a[1]) / (b[0] - a[0]); if (Math.abs(p) > .45) continue;
      const q = a[1] - p * a[0]; let n = 0;
      for (const t of pts) if (Math.abs(p * t[0] + q - t[1]) <= tol) n++;
      if (!best || n > best.n) best = { p, q, n };
    }
    if (!best) return null;
    let sx = 0, sy = 0, sxx = 0, sxy = 0, n = 0;
    for (const [x, y] of pts) if (Math.abs(best.p * x + best.q - y) <= tol) { sx += x; sy += y; sxx += x * x; sxy += x * y; n++; }
    const d = n * sxx - sx * sx; if (Math.abs(d) < 1e-6) return null;
    const p = (n * sxy - sx * sy) / d;
    return { p, q: (sy - p * sx) / n, part: n / pts.length, n };
  }

  /* La feuille = la surface de papier qui s'étend sans rupture depuis le milieu de la photo. */
  function trouverFeuille(rgba, W, H) {
    const p = M.reduire(rgba, W, H, 420), { w, h, d } = p, N = w * h;
    const Y = new Float32Array(N), U = new Float32Array(N), V = new Float32Array(N);
    // Papier : dans un petit voisinage, le pixel le plus clair (efface texte et traits)
    const y0 = new Float32Array(N);
    for (let i = 0; i < N; i++) y0[i] = .3 * d[i * 3] + .59 * d[i * 3 + 1] + .11 * d[i * 3 + 2];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let m = -1, q = 0;
      for (let j = Math.max(0, y - 2); j <= Math.min(h - 1, y + 2); j++) for (let i = Math.max(0, x - 2); i <= Math.min(w - 1, x + 2); i++) { const v = y0[j * w + i]; if (v > m) { m = v; q = j * w + i; } }
      const t = y * w + x, r = d[q * 3] + 4, g = d[q * 3 + 1] + 4, b = d[q * 3 + 2] + 4;
      Y[t] = Math.log(m + 4); U[t] = Math.log(r / g); V[t] = Math.log(b / g);
    }
    const sY = M.flou(Y, w, h, 1), sU = M.flou(U, w, h, 1), sV = M.flou(V, w, h, 1);
    const med = a => a.sort((m, n) => m - n)[a.length >> 1];

    // Rupture : saut de clarté ou de teinte dans le voisinage immédiat, quelle que soit sa direction
    const G = new Float32Array(N);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x, f = A => Math.max(Math.abs(A[i + 1] - A[i - 1]), Math.abs(A[i + w] - A[i - w])) / 2;
      G[i] = Math.max(f(sY), f(sU) * 1.5, f(sV) * 1.5);
    }
    const essais = [];
    // Couleur du papier au centre : une fenêtre large pour une feuille A5, une étroite pour une bande
    for (const [gauche, droite1] of [[.3, .7], [.44, .56]]) { const cu = [], cv = [], cy = [];
    for (let y = Math.floor(h * .35); y < h * .7; y++) for (let x = Math.floor(w * gauche); x < w * droite1; x++) { const i = y * w + x; cu.push(sU[i]); cv.push(sV[i]); cy.push(sY[i]); }
    const u0 = med(cu), v0 = med(cv), y00 = med(cy);
    for (const tol of [.014, .022, .034, .05]) {
      const vu = new Uint8Array(N), pile = [];
      const papier = i => Math.abs(sU[i] - u0) < .085 && Math.abs(sV[i] - v0) < .085 && Math.abs(sY[i] - y00) < .75 && G[i] <= tol;
      for (let y = Math.floor(h * .4); y < h * .65; y += 6) for (let x = Math.floor(w * (gauche + .05)); x < w * (droite1 - .05); x += gauche > .4 ? 2 : 6) {
        const i = y * w + x;
        if (!vu[i] && Math.abs(sY[i] - y00) < .25 && papier(i)) { vu[i] = 1; pile.push(i); }
      }
      while (pile.length) {
        const i = pile.pop(), x = i % w, y = (i / w) | 0;
        for (let k = 0; k < 4; k++) {
          const nx = x + (k === 0) - (k === 1), ny = y + (k === 2) - (k === 3);
          if (nx < 2 || ny < 2 || nx >= w - 2 || ny >= h - 2) continue; // ne pas s'échapper le long du bord de la photo
          const j = ny * w + nx; if (vu[j] || !papier(j)) continue;
          vu[j] = 1; pile.push(j);
        }
      }
      let n = 0; for (let i = 0; i < N; i++) n += vu[i];
      if (n < N * .08) continue;
      // Bords : premier et dernier pixel de papier de chaque ligne et de chaque colonne
      const g = [], dr = [], ht = [], ba = [];
      // puis on avance jusqu'à la rupture la plus nette, à quelques pixels de là
      const net = (i, d, lim) => { let m = G[i], q = 0; for (let k = 1; k <= Math.min(6, lim); k++) if (G[i + d * k] > m * 1.02) { m = G[i + d * k]; q = k; } return q; };
      for (let y = 0; y < h; y++) { let a = 0, b = w - 1; while (a < w && !vu[y * w + a]) a++; if (a === w) continue; while (!vu[y * w + b]) b--; if (b - a > w * .16) { g.push([y, a - net(y * w + a, -1, a)]); dr.push([y, b + net(y * w + b, 1, w - 1 - b)]); } }
      for (let x = 0; x < w; x++) { let a = 0, b = h - 1; while (a < h && !vu[a * w + x]) a++; if (a === h) continue; while (!vu[b * w + x]) b--; if (b - a > h * .25) { ht.push([x, a - net(a * w + x, -w, a)]); ba.push([x, b + net(b * w + x, w, h - 1 - b)]); } }
      const L = droite(g, 1.6), R = droite(dr, 1.6), T = droite(ht, 1.6), B = droite(ba, 1.6);
      if (!L || !R || !T || !B) continue;
      // Croisement : x = p·y + q (côtés) avec y = p·x + q (haut, bas)
      const X = (v, o) => { const x = (v.p * o.q + v.q) / (1 - v.p * o.p); return [x, o.p * x + o.q]; };
      const c = [X(L, T), X(R, T), X(R, B), X(L, B)];
      const lg = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
      const haut = lg(c[0], c[1]), droit = lg(c[1], c[2]), bas = lg(c[2], c[3]), gau = lg(c[3], c[0]);
      let aire = 0; for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4]; aire += a[0] * b[1] - a[1] * b[0]; } aire = Math.abs(aire) / 2;
      if (aire < N * .1 || Math.min(haut / bas, bas / haut, droit / gau, gau / droit) < .6) continue;
      const soutien = Math.min(L.part, R.part, T.part, B.part);
      let bord = 0; // côtés confondus avec le bord de la photo : on ne sait pas où finit la feuille
      if ((c[0][0] + c[3][0]) / 2 < 3) bord++; if ((c[1][0] + c[2][0]) / 2 > w - 4) bord++;
      if ((c[0][1] + c[1][1]) / 2 < 3) bord++; if ((c[2][1] + c[3][1]) / 2 > h - 4) bord++;
      essais.push({ coins: c.map(([x, y]) => [(x + .5) * p.k, (y + .5) * p.k]), soutien, plein: Math.min(1, n / aire), bord, tol, haut: (haut + bas) / 2 * p.k, cote: (droit + gau) / 2 * p.k });
    } }
    essais.sort((a, b) => (b.soutien * b.plein - b.bord * .3) - (a.soutien * a.plein - a.bord * .3));
    const e = essais[0];
    if (e && e.soutien > .3 && e.bord < 3) return Object.assign(e, { trouvee: true });
    return { trouvee: false, coins: [[0, 0], [W, 0], [W, H], [0, H]], haut: W, cote: H, soutien: 0 };
  }

  /* Projection du quadrilatère sur un rectangle w × h (système 8 × 8 résolu par élimination). */
  function homographie(c, w, h) {
    const d = [[0, 0], [w, 0], [w, h], [0, h]], A = [];
    for (let i = 0; i < 4; i++) { const [x, y] = d[i], [X, Y] = c[i]; A.push([x, y, 1, 0, 0, 0, -x * X, -y * X, X], [0, 0, 0, x, y, 1, -x * Y, -y * Y, Y]); }
    for (let i = 0; i < 8; i++) {
      let m = i; for (let j = i + 1; j < 8; j++) if (Math.abs(A[j][i]) > Math.abs(A[m][i])) m = j;
      [A[i], A[m]] = [A[m], A[i]];
      for (let j = 0; j < 8; j++) if (j !== i) { const f = A[j][i] / A[i][i]; for (let k = i; k < 9; k++) A[j][k] -= f * A[i][k]; }
    }
    return A.map((r, i) => r[8] / r[i]);
  }

  /* Redresse : renvoie l'image RGBA à plat. */
  function redresser(rgba, W, H, coins, w, h) {
    const m = homographie(coins, w, h), out = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      let X = m[1] * (y + .5) + m[2], Y = m[4] * (y + .5) + m[5], Z = m[7] * (y + .5) + 1;
      X += m[0] * .5; Y += m[3] * .5; Z += m[6] * .5;
      for (let x = 0, q = y * w * 4; x < w; x++, q += 4, X += m[0], Y += m[3], Z += m[6]) {
        let sx = X / Z - .5, sy = Y / Z - .5;
        if (sx < 0) sx = 0; else if (sx > W - 1.001) sx = W - 1.001;
        if (sy < 0) sy = 0; else if (sy > H - 1.001) sy = H - 1.001;
        const x0 = sx | 0, y0 = sy | 0, tx = sx - x0, ty = sy - y0, a = (y0 * W + x0) * 4, b = a + W * 4;
        const p = (1 - tx) * (1 - ty), r = tx * (1 - ty), s = (1 - tx) * ty, t = tx * ty;
        out[q] = rgba[a] * p + rgba[a + 4] * r + rgba[b] * s + rgba[b + 4] * t;
        out[q + 1] = rgba[a + 1] * p + rgba[a + 5] * r + rgba[b + 1] * s + rgba[b + 5] * t;
        out[q + 2] = rgba[a + 2] * p + rgba[a + 6] * r + rgba[b + 2] * s + rgba[b + 6] * t;
        out[q + 3] = 255;
      }
    }
    return out;
  }

  /* Couleur du papier : rouge et bleu comparés au vert, sur les pixels clairs d'une zone. */
  function papier(rgba, W, zone) {
    const r = [], b = [];
    const pas = Math.max(1, Math.floor((zone.x1 - zone.x0) / 60)), py = Math.max(1, Math.floor((zone.y1 - zone.y0) / 40));
    const px = [];
    for (let y = zone.y0; y < zone.y1; y += py) for (let x = zone.x0; x < zone.x1; x += pas) { const p = (y * W + x) * 4; px.push([rgba[p], rgba[p + 1], rgba[p + 2]]); }
    px.sort((a, c) => (c[0] + c[1] + c[2]) - (a[0] + a[1] + a[2]));
    for (const [R, G, B] of px.slice(0, Math.max(8, px.length >> 1))) { r.push(Math.log((R + 4) / (G + 4))); b.push(Math.log((B + 4) / (G + 4))); }
    const med = a => a.sort((m, n) => m - n)[a.length >> 1];
    return { u: med(r), v: med(b) };
  }

  Object.assign(M, { trouverFeuille, homographie, redresser, papier });
})(typeof self !== 'undefined' ? self : globalThis);
