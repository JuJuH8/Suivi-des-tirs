/* Lecture du texte imprimé avec Tesseract, réglé sur son moteur d'origine (comparaison de formes).
   Les données livrées ne contiennent que des modèles de lettres : aucun réseau de neurones n'est présent,
   donc aucun ne peut tourner, même par erreur. */
(function (racine) {
  'use strict';
  const M = racine.Moteur = racine.Moteur || {};

  async function ouvrirOcr(Core, langues, options) {
    const T = await Core(Object.assign({ TesseractProgress() {} }, options));
    for (const l in langues) T.FS.writeFile(l + '.traineddata', langues[l]);
    T.FS.writeFile('/reglages', ['load_system_dawg 0', 'load_freq_dawg 0', 'load_unambig_dawg 0', 'load_punc_dawg 0', 'load_number_dawg 0', 'load_bigram_dawg 0'].join('\n') + '\n');
    const ouvrir = noms => {
      const a = new T.TessBaseAPI();
      if (a.Init(null, noms, T.OEM_TESSERACT_ONLY, '/reglages') !== 0) throw new Error('Les modèles de lettres ne se chargent pas');
      a.SetVariable('user_defined_dpi', '300');
      a.SetVariable('tessedit_do_invert', '0');
      a.SetVariable('classify_enable_learning', '0'); // chaque feuille est lue de la même façon, sans souvenir des précédentes
      return a;
    };
    const noms = Object.keys(langues), complet = ouvrir(noms.join('+')), rapide = noms.length > 1 ? ouvrir(noms[noms.length - 1]) : complet;

    /* Lit un morceau d'image (gris, papier à 255). Renvoie le texte, les mots et chaque signe avec sa confiance. */
    function lire(gris, W, zone, { mode = 7, signes = '', zoom = 1.6, marge = 12, vite = false, piquer = 0, adoucir = 0, epaissir = 0 } = {}) {
      const api = vite || signes ? rapide : complet;
      if (!(zone.x1 - zone.x0 > 5 && zone.y1 - zone.y0 > 5)) return { texte: '', mots: [], conf: 0 };
      const pente = zone.pente || 0, x0 = zone.x0, y0 = zone.y0, w = zone.x1 - zone.x0, h = zone.y1 - zone.y0, H = gris.length / W;
      const lw = Math.round(w * zoom) + 2 * marge, lh = Math.round(h * zoom) + 2 * marge;
      const tete = `P5\n${lw} ${lh}\n255\n`, o = new Uint8Array(tete.length + lw * lh).fill(255);
      for (let i = 0; i < tete.length; i++) o[i] = tete.charCodeAt(i);
      for (let y = marge; y < lh - marge; y++) {
        const yy = y0 + (y - marge + .5) / zoom - .5;
        for (let x = marge, p = tete.length + y * lw + marge; x < lw - marge; x++, p++) {
          const sx = Math.min(W - 1.001, Math.max(0, x0 + (x - marge + .5) / zoom - .5)), i = sx | 0, tx = sx - i;
          const sy = Math.min(H - 1.001, Math.max(0, yy + pente * (sx - x0))), j = sy | 0, ty = sy - j, q = j * W + i;
          o[p] = (gris[q] * (1 - tx) + gris[q + 1] * tx) * (1 - ty) + (gris[q + W] * (1 - tx) + gris[q + W + 1] * tx) * ty;
        }
      }
      if (epaissir) o.set(M.epaissir(o.subarray(tete.length), lw, lh, epaissir), tete.length); // soude les points d'une imprimante à aiguilles, même en diagonale
      if (adoucir) o.set(Uint8Array.from(M.flou(o.subarray(tete.length), lw, lh, adoucir)), tete.length); // relie les points d'une imprimante à aiguilles
      if (piquer) { // accentue les bords d'un texte flou avant de comparer les formes
        const px = o.subarray(tete.length), f = M.flou(px, lw, lh, Math.max(1, Math.round(2.2 * zoom)));
        for (let i = 0; i < px.length; i++) { const v = px[i] + piquer * (px[i] - f[i]); px[i] = v < 0 ? 0 : v > 255 ? 255 : v; }
      }
      T.FS.writeFile('/input', o);
      api.SetVariable('tessedit_char_whitelist', signes);
      api.SetPageSegMode(mode);
      if (api.SetImageFile(1, 0) === 1) throw new Error('image illisible');
      api.Recognize(null);
      const mots = [], it = api.GetIterator(), R = T.RIL_WORD, S = T.RIL_SYMBOL;
      if (it && T.getPointer(it)) {
        it.Begin();
        let ligne = -1;
        do {
          if (it.Empty(S)) continue;
          if (it.IsAtBeginningOf(T.RIL_TEXTLINE)) ligne++;
          const b = it.getBoundingBox(S), c = { t: it.GetUTF8Text(S), c: it.Confidence(S), x0: (b.x0 - marge) / zoom + x0, x1: (b.x1 - marge) / zoom + x0, y0: (b.y0 - marge) / zoom + y0, y1: (b.y1 - marge) / zoom + y0 };
          if (pente) { const d = pente * ((c.x0 + c.x1) / 2 - x0); c.y0 += d; c.y1 += d; }
          if (it.IsAtBeginningOf(R) || !mots.length) mots.push({ ligne: Math.max(0, ligne), s: [] });
          mots[mots.length - 1].s.push(c);
        } while (it.Next(S));
      }
      if (it) T.destroy ? T.destroy(it) : it.__destroy__ && it.__destroy__();
      for (const m of mots) { m.t = m.s.map(c => c.t).join(''); m.c = m.s.reduce((a, c) => a + c.c, 0) / m.s.length; m.x0 = m.s[0].x0; m.x1 = m.s[m.s.length - 1].x1; m.y0 = Math.min(...m.s.map(c => c.y0)); m.y1 = Math.max(...m.s.map(c => c.y1)); }
      const n = mots.reduce((a, m) => a + m.s.length, 0);
      return { texte: mots.map(m => m.t).join(' '), mots, conf: n ? mots.reduce((a, m) => a + m.c * m.s.length, 0) / n : 0 };
    }
    return { lire };
  }
  M.ouvrirOcr = ouvrirOcr;
})(typeof self !== 'undefined' ? self : globalThis);
