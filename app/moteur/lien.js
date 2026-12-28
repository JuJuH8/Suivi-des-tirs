/* Relie la feuille de fin à sa feuille de départ. Aucun pari : un lien automatique demande une preuve,
   sinon on classe les feuilles en attente et c'est à la personne de choisir. */
(function (racine) {
  'use strict';
  const M = racine.Moteur = racine.Moteur || {};
  const GW = 320, GH = 104, BORD = 14; // grille de l'empreinte ; décalage toléré, en cases

  /* « Feuille » et « stand », dans le titre imprimé, donnent l'échelle et l'aplomb de la feuille. */
  function repereTitre(l) {
    const mot = (t, e) => l && l.mots.find(m => M.ecart(M.plat(m.t), t) <= e), a = mot('feuille', 2), b = mot('stand', 1);
    if (!a || !b || b.x1 - a.x0 < (a.y1 - a.y0) * 4) return null;
    const dx = b.x1 - a.x0, dy = b.y1 - a.y1; return { x: a.x0, y: a.y1, u: Math.hypot(dx, dy), pente: dy / dx };
  }

  /* Empreinte : l'encre de la zone du nom, sur une grille liée à la feuille. C'est le même papier avant et après
     le tir, donc la même encre au même endroit, même quand le nom est écrit à la main et ne se lit pas. */
  function empreinte(P) {
    const { G, w, h } = P, r = repereTitre(P.titre) || { x: w * .28, y: P.titre ? P.titre.y1 : w * .1, u: w * .25, pente: 0 };
    const pas = r.u * 3.2 / GW, c = Math.cos(Math.atan(r.pente)) * pas, q = Math.sin(Math.atan(r.pente)) * pas, i0 = -.48 * GW / 3.2, j0 = .03 * GW / 3.2, d = new Uint8Array(GW * GH), s = new Float32Array(GW * GH), k = Math.max(2, Math.ceil(pas));
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      let t = 0, n = 0;
      for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) { const I = i0 + i + (a + .5) / k, J = j0 + j + (b + .5) / k, x = Math.round(r.x + I * c - J * q), y = Math.round(r.y + I * q + J * c); if (x < 0 || y < 0 || x >= w || y >= h) continue; const v = G[y * w + x]; t += v < 200 ? 200 - v : 0; n++; }
      s[j * GW + i] = n ? t / n : 0;
    }
    // Léger flou : deux photos ne sont jamais nettes de la même façon
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      let t = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const I = i + a, J = j + b; if (I >= 0 && J >= 0 && I < GW && J < GH) t += s[J * GW + I] * (a && b ? 1 : a || b ? 2 : 4); }
      d[j * GW + i] = Math.min(255, Math.round(t / 16 * 1.6));
    }
    return { w: GW, h: GH, d };
  }

  /* Corrélation de deux empreintes, au meilleur décalage : 1 = même encre au même endroit, 0 = rien de commun. */
  function accord(a, b, dx, dy, x0, x1, y0, y1, pas) {
    let n = 0, sa = 0, sb = 0, aa = 0, bb = 0, ab = 0;
    for (let y = Math.max(y0, -dy); y < Math.min(y1, GH - dy); y += pas) for (let x = Math.max(x0, -dx); x < Math.min(x1, GW - dx); x += pas) {
      const p = a.d[y * GW + x], q = b.d[(y + dy) * GW + x + dx]; n++; sa += p; sb += q; aa += p * p; bb += q * q; ab += p * q;
    }
    const va = aa - sa * sa / n, vb = bb - sb * sb / n; return va > n && vb > n ? (ab - sa * sb / n) / Math.sqrt(va * vb) : 0;
  }
  function ressemblance(a, b) {
    if (!a || !b) return 0;
    let m = { c: -1, dx: 0, dy: 0 };
    for (let dy = -BORD; dy <= BORD; dy += 2) for (let dx = -BORD; dx <= BORD; dx += 2) { const c = accord(a, b, dx, dy, 0, GW, 0, GH, 2); if (c > m.c) m = { c, dx, dy }; }
    // Le papier ondule : chaque morceau peut encore glisser un peu, chacun compte selon son encre
    let s = 0, t = 0;
    for (let y = 0; y < GH; y += 26) for (let x = 0; x < GW; x += 64) {
      let encre = 0; for (let j = y; j < y + 26; j++) for (let i = x; i < x + 64; i++) encre += a.d[j * GW + i]; if (encre < 2500) continue;
      let c = -1; for (let dy = m.dy - 3; dy <= m.dy + 3; dy++) for (let dx = m.dx - 3; dx <= m.dx + 3; dx++) c = Math.max(c, accord(a, b, dx, dy, x, x + 64, y, y + 26, 1));
      s += c * encre; t += encre;
    }
    return t ? Math.max(0, s / t) : Math.max(0, m.c);
  }

  /* ---------- Correspondance ---------- */
  /* À partir de quand deux encres se ressemblent : proposer, écart avec la suivante, même écriture, écriture différente. */
  const SEUILS = { 'elo-300': { proche: .72, ecart: .08, pareil: .72, autre: .55 }, '': { proche: .88, ecart: .05, pareil: .9, autre: .9 } }, seuils = f => SEUILS[f.modele] || SEUILS[''];
  const sur = (f, k) => f[k] && f[k].sur && f[k].v ? f[k].v : '';
  const egal = (k, a, b) => k === 'avs' || k === 'naissance' ? a.replace(/\D/g, '') === b.replace(/\D/g, '') : M.plat(a) === M.plat(b);
  const memeSur = (a, b, k) => !!sur(a, k) && !!sur(b, k) && egal(k, sur(a, k), sur(b, k)), autreSur = (a, b, k) => !!sur(a, k) && !!sur(b, k) && !egal(k, sur(a, k), sur(b, k));
  const autrePapier = (a, b) => a.dist && b.dist ? a.dist !== b.dist : a.calibre.sur && b.calibre.sur && a.calibre.v !== b.calibre.v; // 300 m ou 25 m, sinon la couleur du papier
  /* Les mêmes coups, ou au moins rien qui se contredise : une feuille déjà tirée ne change pas de résultat. */
  const autreTir = (a, b) => ['to', 'tc'].some(p => a[p].lu && b[p].lu && a[p].sur && b[p].sur && (a[p].total !== b[p].total || (a[p].coups.length && b[p].coups.length && a[p].coups.join() !== b[p].coups.join())));

  /* Ce qui exclut une feuille de départ : ce n'est ni la même personne, ni le même papier. */
  function exclue(fin, d) {
    if (autreSur(fin, d, 'avs')) return 'personne';
    if (!memeSur(fin, d, 'avs') && autreSur(fin, d, 'naissance') && (autreSur(fin, d, 'nom') || autreSur(fin, d, 'prenom'))) return 'personne';
    if (autreTir(fin, d)) return 'tir';
    return autrePapier(fin, d) && !memeSur(fin, d, 'avs') ? 'papier' : ''; // même personne, autre papier : à elle de trancher
  }
  function proximite(fin, d) {
    const T = [['avs', 3], ['nom', 2], ['naissance', 2], ['prenom', 1]].filter(([k]) => fin[k] && d[k] && fin[k].v && d[k].v), n = T.reduce((a, t) => a + t[1], 0);
    const texte = n > 3 ? T.reduce((a, [k, p]) => { const x = fin[k].v.toLowerCase(), y = d[k].v.toLowerCase(); return a + p * (1 - M.ecart(x, y) / Math.max(x.length, y.length)); }, 0) / n : null;
    const encre = ressemblance(d.empreinte, fin.empreinte); return texte === null ? encre : texte * .75 + encre * .25;
  }

  /* Cherche la feuille de départ parmi celles qui attendent un résultat.
     trouve : une seule réponse possible, avec sa preuve. Sinon choix : les feuilles possibles, la plus ressemblante d'abord. */
  function correspondance(fin, attente) {
    const possibles = attente.filter(d => !exclue(fin, d)), preuves = [['avs', d => memeSur(fin, d, 'avs')], ['nom', d => ['nom', 'prenom', 'naissance'].every(k => memeSur(fin, d, k))]];
    for (const [preuve, test] of preuves) { const L = possibles.filter(d => test(d) && !autrePapier(fin, d)); if (L.length) return { trouve: L.find(d => ['to', 'tc'].every(p => !fin[p].lu || d[p].fait)) || L[0], preuve }; }
    const choix = possibles.map(d => ({ d, note: proximite(fin, d), papier: autrePapier(fin, d) })).sort((a, b) => b.note - a.note);
    const s = seuils(fin); if (choix.length && !choix[0].papier && choix[0].note >= s.proche && (choix.length === 1 || choix[0].note - choix[1].note >= s.ecart)) choix[0].proche = true;
    return { trouve: null, choix, ecartees: attente.length - possibles.length };
  }

  Object.assign(M, { repereTitre, empreinte, ressemblance, seuils, correspondance, exclue, autreTir, autrePapier, memeSur });
})(typeof self !== 'undefined' ? self : globalThis);
