/* Les couleurs de l'app, tirées du logo de la société. Rien que du calcul, sur l'ordinateur : compter les teintes du logo,
   en garder deux, puis régler la clarté jusqu'à ce que chaque texte se lise (contraste WCAG AA). */
(function (racine) {
  'use strict';
  const C = racine.Couleurs = {};

  /* ---------- OKLab : un espace où un même écart de nombre est un même écart pour l'œil ---------- */
  const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, gam = v => 255 * (v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055);
  function lab(r, g, b) {
    r = lin(r); g = lin(g); b = lin(b);
    const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
  }
  function rgb(L, a, b) {
    const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
    return [gam(4.0767416621 * l - 3.3077115913 * m + .2309699292 * s), gam(-1.2684380046 * l + 2.6097574011 * m - .3413193965 * s), gam(-.0041960863 * l - .7034186147 * m + 1.707614701 * s)];
  }
  const hex = v => '#' + v.map(x => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('');
  const lire = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const lch = h => { const [L, a, b] = lab(...lire(h)); return { L, C: Math.hypot(a, b), h: (Math.atan2(b, a) * 180 / Math.PI + 360) % 360 }; };
  /* Teinte voulue, au plus vif que l'écran sait montrer */
  function depuis(L, c, h) {
    const a = Math.cos(h * Math.PI / 180), b = Math.sin(h * Math.PI / 180), dedans = k => rgb(L, a * k, b * k).every(v => v > -.6 && v < 255.6);
    if (!dedans(c)) { let x = 0, y = c; for (let i = 0; i < 18; i++) { const m = (x + y) / 2; if (dedans(m)) x = m; else y = m; } c = x; }
    return hex(rgb(L, a * c, b * c));
  }
  const clarte = h => { const [r, g, b] = lire(h).map(lin); return .2126 * r + .7152 * g + .0722 * b; };
  const contraste = (a, b) => { const x = clarte(a), y = clarte(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const ecart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const angle = (a, b) => Math.abs((a - b + 540) % 360 - 180);
  Object.assign(C, { lab, lch, depuis, contraste, lire, hex, angle });

  /* ---------- Le logo ---------- */
  /* Beaucoup de logos arrivent sur un rectangle blanc : il est retiré, en partant des bords, pour que le logo tienne aussi sur un fond sombre.
     Un fond de couleur, lui, fait partie du logo et reste. Travaille sur place ; rend le cadre utile. */
  C.detourer = function (d, w, h) {
    const n = w * h; let plein = true; for (let i = 0; i < n; i++) if (d[i * 4 + 3] < 250) { plein = false; break; }
    let retire = false;
    if (plein) {
      const B = []; for (let x = 0; x < w; x++) B.push(x, (h - 1) * w + x); for (let y = 0; y < h; y++) B.push(y * w, y * w + w - 1);
      const med = k => { const v = B.map(i => d[i * 4 + k]).sort((a, b) => a - b); return v[v.length >> 1]; }, f = [med(0), med(1), med(2)], F = lab(...f), pres = i => Math.max(Math.abs(d[i * 4] - f[0]), Math.abs(d[i * 4 + 1] - f[1]), Math.abs(d[i * 4 + 2] - f[2]));
      if (F[0] > .94 && Math.hypot(F[1], F[2]) < .02 && B.filter(i => pres(i) < 14).length > B.length * .9) {
        const vu = new Uint8Array(n), P = []; for (const i of B) if (!vu[i] && pres(i) < 14) { vu[i] = 1; P.push(i); }
        while (P.length) { const i = P.pop(), x = i % w, y = (i - x) / w; for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1]) if (j >= 0 && !vu[j] && pres(j) < 14) { vu[j] = 1; P.push(j); } }
        for (let i = 0; i < n; i++) if (vu[i]) d[i * 4 + 3] = 0;
        // Le bord lissé contient un peu de blanc : on le rend transparent d'autant, puis on enlève le blanc de sa couleur
        for (let i = 0; i < n; i++) {
          if (vu[i]) continue; const x = i % w, y = (i - x) / w; if (!((x > 0 && vu[i - 1]) || (x < w - 1 && vu[i + 1]) || (y > 0 && vu[i - w]) || (y < h - 1 && vu[i + w]))) continue;
          const a = Math.min(1, pres(i) / 150); if (a >= 1) continue; for (let k = 0; k < 3; k++) d[i * 4 + k] = Math.max(0, Math.min(255, Math.round(f[k] + (d[i * 4 + k] - f[k]) / Math.max(a, .08)))); d[i * 4 + 3] = Math.round(255 * a);
        }
        retire = true;
      }
    }
    let x0 = w, y0 = h, x1 = -1, y1 = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, retire };
  };

  /* Une partie du logo se perd-elle dans un fond clair, dans un fond sombre ? On part de l'extérieur et on avance tant que la couleur
     se confond avec le fond. Au-delà d'une petite part, le logo recevra une plaque derrière lui. */
  C.plaque = function (d, w, h, clair, sombre) {
    const n = w * h, v = new Float32Array(n); let plein = 0; for (let i = 0; i < n; i++) if (d[i * 4 + 3] > 127) { plein++; v[i] = .2126 * lin(d[i * 4]) + .7152 * lin(d[i * 4 + 1]) + .0722 * lin(d[i * 4 + 2]); } else v[i] = -1;
    const perdu = f => {
      const L = clarte(f), k = x => (Math.max(x, L) + .05) / (Math.min(x, L) + .05) < 1.36, vu = new Uint8Array(n), P = []; let c = 0;
      const entrer = i => { if (vu[i]) return; vu[i] = 1; if (v[i] < 0) P.push(i); else if (k(v[i])) { c++; P.push(i); } };
      for (let x = 0; x < w; x++) { entrer(x); entrer((h - 1) * w + x); } for (let y = 0; y < h; y++) { entrer(y * w); entrer(y * w + w - 1); }
      while (P.length) { const i = P.pop(), x = i % w; if (x > 0) entrer(i - 1); if (x < w - 1) entrer(i + 1); if (i >= w) entrer(i - w); if (i < n - w) entrer(i + w); }
      return plein > 0 && c / plein > .14;
    };
    return { clair: perdu(clair), sombre: perdu(sombre) };
  };

  /* Les teintes du logo, de la plus présente à la plus rare. Les mélanges du lissage, entre deux couleurs, ne comptent pas. */
  C.palette = function (d, w, h) {
    const B = new Map(); let n = 0;
    for (let i = 0; i < w * h; i++) {
      if (d[i * 4 + 3] < 200) continue; const v = lab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]), c = v.map(x => Math.round(x / .03)).join(); let b = B.get(c); if (!b) B.set(c, b = { n: 0, s: [0, 0, 0] }); b.n++; for (let k = 0; k < 3; k++) b.s[k] += v[k]; n++;
    }
    const L = [...B.values()].map(b => ({ n: b.n, v: b.s.map(x => x / b.n) })).sort((a, b) => b.n - a.n), G = [];
    for (const b of L) { let g = null, m = .085; for (const x of G) { const e = ecart(x.v, b.v); if (e < m) { m = e; g = x; } } if (g) g.n += b.n; else if (G.length < 40) G.push({ ...b }); }
    const T = G.map(g => ({ ...g, part: g.n / n })).filter(g => g.part > .004);
    const melange = g => g.part < .06 && T.some((a, i) => a !== g && a.part > g.part * 2 && T.some((b, j) => { if (j <= i || b === g || b.part <= g.part * 2) return false; const D = ecart(a.v, b.v); return D > .15 && ecart(a.v, g.v) + ecart(g.v, b.v) < D * 1.035; }));
    return T.filter(g => !melange(g)).sort((a, b) => b.part - a.part).slice(0, 12).map(g => { const h = hex(rgb(...g.v)); return { hex: h, part: Math.round(g.part * 1e4) / 1e4, ...lch(h) }; });
  };

  /* La couleur principale sert aux boutons : elle doit être vive, présente et se voir sur du blanc. La seconde doit s'en distinguer. */
  C.choisir = function (P) {
    const vives = P.filter(c => c.C > .05 && c.L > .2), note = c => Math.sqrt(c.part) * Math.min(c.C, .2) * Math.max(.35, Math.min(1, contraste(c.hex, '#ffffff') / 3)), T = vives.map(c => [note(c), c]).sort((a, b) => b[0] - a[0]);
    const sombres = P.filter(c => c.L < .36 && c.part > .02).sort((a, b) => b.part - a.part), nuit = sombres[0] || null;
    if (!T.length) { const g = nuit || P[0] || { hex: '#3a3a3a' }, h = lch(g.hex); return { principale: h.L > .7 ? '#3a3a3a' : g.hex, seconde: null, sombre: nuit ? nuit.hex : '#1b1b1b' }; }
    const p = T[0][1], pv = lab(...lire(p.hex)), q = T.slice(1).map(x => x[1]).find(c => c.part > .012 && (angle(c.h, p.h) > 22 || Math.abs(c.L - p.L) > .22) && ecart(lab(...lire(c.hex)), pv) > .13);
    return { principale: p.hex, seconde: q ? q.hex : null, sombre: nuit && nuit.hex !== p.hex ? nuit.hex : depuis(.205, .012, p.h) };
  };

  /* ---------- Des couleurs du logo à celles de l'app ---------- */
  /* Fait varier la clarté jusqu'au contraste voulu, dans le sens qui convient */
  function regler(h, autre, mini, vers) { const o = lch(h); let c = h; for (let L = Math.max(.09, Math.min(.985, o.L)); L > .08 && L < .99 && contraste(c, autre) < mini; L += vers * .006) c = depuis(L, o.C, o.h); return c; }
  /* Un bouton : assez loin du fond pour se voir, assez loin de son texte pour se lire. Un bouton clair sur un fond clair garde sa couleur et reçoit un trait. */
  function bouton(p, fond, nuit) {
    const blanc = '#ffffff', sombre = clarte(fond) < .2, o = lch(p); let a = p, sur = nuit;
    if (sombre && o.C < .04 && o.L < .5) return { a: depuis(.93, .004, o.h), sur: nuit, trait: false }; // logo noir : bouton clair sur fond sombre
    if (sombre) a = regler(a, fond, 3, 1);
    const b = contraste(a, blanc) > 2.9 ? regler(a, blanc, 4.6, -1) : null; // un texte blanc, si la couleur reste assez proche de celle du logo
    if (b && contraste(b, fond) >= 2.6) { a = b; sur = blanc; } else a = regler(a, nuit, 4.6, 1);
    return { a, sur, trait: contraste(a, fond) < 2.6 };
  }
  const JAUNE = '#ffdd2b', ORANGE = '#ff9d3f';
  /* o : { principale, seconde, sombre, defaut } → les jetons du mode clair et du mode sombre */
  C.jetons = function (o) {
    const p = lch(o.principale), s0 = lch(o.sombre || '#1b1b1b'), Cn = Math.min(s0.C, .012), n = (L, k) => depuis(L, Cn * k, s0.h), nuit = s0.L < .3 && s0.C < .03 ? o.sombre : n(.205, 1);
    const q = o.seconde ? lch(o.seconde) : null, jaune = c => c && c.C > .11 && c.L > .74 && c.h > 62 && c.h < 118;
    // « À vérifier » : le jaune du logo s'il en a un, sinon un jaune, ou un orange quand la couleur principale est déjà jaune
    const signal = jaune(q) && angle(q.h, p.h) > 28 ? o.seconde : p.C > .07 && p.L > .6 && p.h > 72 && p.h < 118 ? ORANGE : JAUNE, g = lch(signal);
    const clair = { fond: '#fefefe', carte: '#fefefe', creux: n(.953, .35), papier: '#fefefe', papier9: '#c9eae7', encre: nuit, encre2: n(.46, .95), contour: nuit, filet: n(.876, .45), juste: '#0f6f33', signalpale: depuis(.978, .085, g.h) };
    const N = o.defaut ? { fond: n(.2, 1), carte: n(.243, 1), creux: n(.3, 1), filet: n(.345, 1), contour: n(.56, 1.4) } : { fond: nuit, carte: n(.262, 1), creux: n(.325, 1.15), filet: n(.4, 1), contour: n(.625, 1.2) };
    const sombre = { ...N, papier: N.carte, papier9: '#17484b', encre: n(.975, .25), encre2: n(.805, .8), juste: '#63d68b', signalpale: depuis(.36, .07, g.h) };
    for (const [m, f] of [[clair, clair.fond], [sombre, sombre.fond]]) {
      const b = bouton(o.principale, m.carte, nuit); Object.assign(m, { action: b.a, suraction: b.sur, traitaction: b.trait ? m.contour : 'transparent' });
      const voir = (c, k) => contraste(c, f) < k ? regler(c, f, k, clarte(f) < .2 ? 1 : -1) : c; // un filet doit au moins se distinguer du fond
      const mono = p.C < .04 && p.L < .5 && m === sombre; m.marque = mono ? n(.93, .3) : voir(o.principale, 1.6); m.marque2 = o.seconde ? voir(o.seconde, 1.18) : m === clair && !(p.C < .04 && p.L < .5) ? nuit : n(.56, 1); m.vif = mono ? m.marque : voir(o.principale, 3);
      Object.assign(m, { signal, sursignal: contraste(signal, nuit) >= 4.5 ? nuit : '#1a1a1a' });
    }
    clair.anneau = nuit; sombre.anneau = signal;
    return { clair, sombre, nuit };
  };
  C.css = function (j) {
    const L = Object.keys(j.clair).map(k => `--${k}:${j.clair[k] === j.sombre[k] ? j.clair[k] : `light-dark(${j.clair[k]},${j.sombre[k]})`}`);
    return `:root{${L.join(';')};--nuit:${j.nuit}}`;
  };

  /* Sans logo : anthracite mat, sable et terre brûlée. Le vert est laissé aux vraies couleurs de l'armée, il ne sert qu'à dire « juste ». */
  C.DEFAUT = { principale: '#d3b683', seconde: '#8c4f36', sombre: '#191a1c', defaut: true };
  if (typeof module !== 'undefined' && module.exports) module.exports = C;
})(typeof self !== 'undefined' ? self : globalThis);
