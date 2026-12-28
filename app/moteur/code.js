/* Le code carré (DataMatrix) des étiquettes de l'armée : il contient le numéro AVS et sa propre correction d'erreurs.
   Décodage classique avec ZXing : on suit les bords du carré, on lit les cases noires et blanches, on vérifie la somme. */
(function (racine) {
  'use strict';
  const M = racine.Moteur = racine.Moteur || {};
  const CX = [60, 101], CY = [42, 69], R = 14; // où l'étiquette porte le code (mm), et pixels par millimètre de l'agrandissement
  const COINS = ['topLeft', 'topRight', 'bottomRight', 'bottomLeft'];

  /* lire(image) : décodeur fourni par la page, renvoie [{ text, position }]. */
  async function chercherCode(lire, photo, W, H) {
    const rendre = (L, f) => L.filter(c => c.text).map(c => ({ texte: c.text, coins: COINS.map(k => f([c.position[k].x, c.position[k].y])) }));
    const direct = rendre(await lire({ data: photo, width: W, height: H }), p => p); if (M.codeAvs(direct)) return direct;
    // Photo un peu floue : on redresse le coin de l'étiquette, on l'agrandit et on accentue les bords
    const f = M.trouverFeuille(photo, W, H); if (!f.trouvee) return direct;
    let c = f.coins; if (f.haut > f.cote * 1.05) c = [c[3], c[0], c[1], c[2]];
    const large = Math.max(f.haut, f.cote) / Math.min(f.haut, f.cote); if (large < 1.9) return direct;
    const w = (CX[1] - CX[0]) * R, h = (CY[1] - CY[0]) * R;
    for (const q of [c, [c[2], c[3], c[0], c[1]]]) {
      const m = M.homographie(q, 105, 297), v = ([x, y]) => { const z = m[6] * x + m[7] * y + 1; return [(m[0] * x + m[1] * y + m[2]) / z, (m[3] * x + m[4] * y + m[5]) / z]; };
      const zone = M.redresser(photo, W, H, [v([CX[0], CY[0]]), v([CX[1], CY[0]]), v([CX[1], CY[1]]), v([CX[0], CY[1]])], w, h), g = new Float32Array(w * h);
      for (let i = 0; i < g.length; i++) g[i] = .3 * zone[i * 4] + .59 * zone[i * 4 + 1] + .11 * zone[i * 4 + 2];
      const retour = ([x, y]) => v([CX[0] + x / R, CY[0] + y / R]);
      for (const [r, k] of [[0, 0], [3, 1.6], [5, 2.5], [7, 4], [9, 6]]) {
        const d = new Uint8ClampedArray(w * h * 4), b = r ? M.flou(M.flou(g, w, h, r), w, h, r) : g;
        for (let i = 0; i < g.length; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = r ? g[i] + k * (g[i] - b[i]) : g[i]; d[i * 4 + 3] = 255; }
        const L = rendre(await lire({ data: d, width: w, height: h }), retour); if (M.codeAvs(L)) return L;
      }
    }
    return direct;
  }
  M.chercherCode = chercherCode;
})(typeof self !== 'undefined' ? self : globalThis);
