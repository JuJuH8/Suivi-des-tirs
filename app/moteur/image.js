/* Traitement d'image classique : niveaux de gris, éclairage, traits, taches.
   Aucune donnée ne sort d'ici : ces fonctions ne font que des calculs sur des tableaux de pixels. */
(function (racine) {
  'use strict';
  const M = racine.Moteur = racine.Moteur || {};

  /* Réduit une image RGBA par moyenne de blocs. Renvoie du RGB en flottants compacts. */
  function reduire(rgba, W, H, cote) {
    const k = Math.max(1, Math.max(W, H) / cote), w = Math.max(1, Math.round(W / k)), h = Math.max(1, Math.round(H / k));
    const out = new Float32Array(w * h * 3);
    for (let y = 0; y < h; y++) {
      const y0 = Math.floor(y * H / h), y1 = Math.max(y0 + 1, Math.floor((y + 1) * H / h));
      const py = Math.max(1, Math.floor((y1 - y0) / 4));
      for (let x = 0; x < w; x++) {
        const x0 = Math.floor(x * W / w), x1 = Math.max(x0 + 1, Math.floor((x + 1) * W / w));
        const px = Math.max(1, Math.floor((x1 - x0) / 4));
        let r = 0, g = 0, b = 0, n = 0;
        for (let j = y0; j < y1; j += py) for (let i = x0; i < x1; i += px) {
          const p = (j * W + i) * 4; r += rgba[p]; g += rgba[p + 1]; b += rgba[p + 2]; n++;
        }
        const q = (y * w + x) * 3; out[q] = r / n; out[q + 1] = g / n; out[q + 2] = b / n;
      }
    }
    return { d: out, w, h, k: W / w };
  }

  /* Filtre maximum séparable (rayon r) : efface les traits fins et le texte, garde le papier. */
  function maximum(src, w, h, r) {
    const a = new src.constructor(w * h), b = new src.constructor(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let m = 0; for (let i = Math.max(0, x - r); i <= Math.min(w - 1, x + r); i++) { const v = src[y * w + i]; if (v > m) m = v; }
      a[y * w + x] = m;
    }
    for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
      let m = 0; for (let j = Math.max(0, y - r); j <= Math.min(h - 1, y + r); j++) { const v = a[j * w + x]; if (v > m) m = v; }
      b[y * w + x] = m;
    }
    return b;
  }

  /* Moyenne mobile séparable. */
  function flou(src, w, h, r) {
    const a = new Float32Array(w * h), b = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      let s = 0, n = 0;
      for (let i = 0; i <= Math.min(w - 1, r); i++) { s += src[y * w + i]; n++; }
      for (let x = 0; x < w; x++) {
        a[y * w + x] = s / n;
        if (x + r + 1 < w) { s += src[y * w + x + r + 1]; n++; }
        if (x - r >= 0) { s -= src[y * w + x - r]; n--; }
      }
    }
    for (let x = 0; x < w; x++) {
      let s = 0, n = 0;
      for (let j = 0; j <= Math.min(h - 1, r); j++) { s += a[j * w + x]; n++; }
      for (let y = 0; y < h; y++) {
        b[y * w + x] = s / n;
        if (y + r + 1 < h) { s += a[(y + r + 1) * w + x]; n++; }
        if (y - r >= 0) { s -= a[(y - r) * w + x]; n--; }
      }
    }
    return b;
  }

  /* Ramène le papier à 255 partout, quelles que soient les ombres et la couleur du papier.
     Le fond est estimé par bloc (valeur la plus claire), puis lissé. */
  function aplatir(gris, W, H, bloc) {
    const w = Math.ceil(W / bloc), h = Math.ceil(H / bloc), haut = new Float32Array(w * h);
    const hist = new Uint16Array(256);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      hist.fill(0); let n = 0;
      for (let j = y * bloc; j < Math.min(H, (y + 1) * bloc); j += 2) for (let i = x * bloc; i < Math.min(W, (x + 1) * bloc); i += 2) { hist[gris[j * W + i]]++; n++; }
      let s = 0, v = 255; const but = n * .15;
      while (v > 0 && (s += hist[v]) < but) v--;
      haut[y * w + x] = Math.max(12, v);
    }
    const fond = flou(maximum(haut, w, h, 1), w, h, 1);
    const out = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) {
      const fy = Math.min(h - 1.001, Math.max(0, y / bloc - .5)), y0 = Math.floor(fy), ty = fy - y0, a = y0 * w, b = Math.min(h - 1, y0 + 1) * w;
      for (let x = 0; x < W; x++) {
        const fx = Math.min(w - 1.001, Math.max(0, x / bloc - .5)), x0 = fx | 0, tx = fx - x0, x1 = x0 + 1 < w ? x0 + 1 : x0;
        const f = (fond[a + x0] * (1 - tx) + fond[a + x1] * tx) * (1 - ty) + (fond[b + x0] * (1 - tx) + fond[b + x1] * tx) * ty;
        const v = gris[y * W + x] * 250 / f;
        out[y * W + x] = v > 255 ? 255 : v;
      }
    }
    return out;
  }

  /* Repère les traits du tableau (longs et fins), même un peu penchés ou gondolés, dans une image binaire.
     Renvoie un masque des pixels de traits et la liste des traits. */
  function traits(bin, W, H, { epais, longueur, saut }, vertical) {
    const masque = new Uint8Array(W * H), liste = [];
    const A = vertical ? H : W, B = vertical ? W : H; // A = sens du trait, B = travers
    const pas = vertical ? W : 1, trav = vertical ? 1 : W;
    let actifs = [];
    for (let a = 0; a < A; a++) {
      const suivants = [];
      let p = a * pas, b = 0;
      while (b < B) {
        if (!bin[p + b * trav]) { b++; continue; }
        let e = b; while (e < B && bin[p + e * trav]) e++;
        if (e - b <= epais) {
          // rattacher au trait actif le plus proche
          let c = null, dmin = 2.6; const m = (b + e - 1) / 2;
          for (const t of actifs) { const d = Math.abs(t.m - m); if (d < dmin && !t.pris) { dmin = d; c = t; } }
          if (!c) c = { a0: a, segs: [], m };
          else c.pris = true;
          c.segs.push(a, b, e); c.m = c.segs.length > 3 ? c.m * .6 + m * .4 : m; c.a1 = a;
          suivants.push(c);
        }
        b = e;
      }
      for (const t of actifs) {
        if (t.pris) { t.pris = false; continue; }
        if (a - t.a1 <= saut) suivants.push(t); else finir(t);
      }
      actifs = suivants;
    }
    actifs.forEach(finir);
    function finir(t) {
      const n = t.segs.length / 3, L = t.a1 - t.a0 + 1;
      if (L < longueur || n < L * .88) return; // un vrai trait est continu ; une suite de chiffres ne l'est pas
      // et droit : on compare à la corde, par tronçons de 90 pixels (le papier peut gondoler)
      let pire = 0;
      for (let i = 0; i < n; i += 90) {
        const j = Math.min(n - 1, i + 90), m = k => (t.segs[k * 3 + 1] + t.segs[k * 3 + 2]) / 2; if (j - i < 30) break;
        let e = 0; for (let k = i; k <= j; k++) e += Math.abs(m(k) - (m(i) + (m(j) - m(i)) * (k - i) / (j - i)));
        pire = Math.max(pire, e / (j - i + 1));
      }
      if (pire > 1.5) return;
      for (let i = 0; i < t.segs.length; i += 3) for (let b = Math.max(0, t.segs[i + 1] - 1); b < Math.min(B, t.segs[i + 2] + 1); b++) masque[t.segs[i] * pas + b * trav] = 1;
      liste.push({ a0: t.a0, a1: t.a1, b0: (t.segs[1] + t.segs[2] - 1) / 2, b1: (t.segs[t.segs.length - 2] + t.segs[t.segs.length - 1] - 1) / 2 });
    }
    return { masque, liste };
  }

  /* Taches connexes d'une image binaire (8 voisins), avec leur cadre et leur surface. */
  function taches(bin, W, H) {
    const lab = new Int32Array(W * H), par = [0];
    const racineDe = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const p = y * W + x; if (!bin[p]) continue;
      let l = 0;
      const voir = q => { if (lab[q]) { const r = racineDe(lab[q]); if (!l) l = r; else if (r !== l) { if (r < l) { par[l] = r; l = r; } else par[r] = l; } } };
      if (x) voir(p - 1);
      if (y) { voir(p - W); if (x) voir(p - W - 1); if (x < W - 1) voir(p - W + 1); }
      if (!l) { l = par.length; par.push(l); }
      lab[p] = l;
    }
    const m = new Map();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const l = lab[y * W + x]; if (!l) continue;
      const r = racineDe(l); let t = m.get(r);
      if (!t) m.set(r, t = { x0: x, y0: y, x1: x, y1: y, n: 0 });
      if (x < t.x0) t.x0 = x; if (x > t.x1) t.x1 = x; if (y > t.y1) t.y1 = y; t.n++;
    }
    return [...m.values()];
  }

  /* Épaissit l'encre de r pixels dans chaque sens : deux points d'aiguille qui se touchent par un coin ne font plus qu'un trait. */
  function epaissir(src, w, h, r) {
    const t = new Uint8Array(w * h), o = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0, i = y * w; x < w; x++, i++) { let m = 255; for (let k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++) { const v = src[y * w + k]; if (v < m) m = v; } t[i] = m; }
    for (let y = 0; y < h; y++) for (let x = 0, i = y * w; x < w; x++, i++) { let m = 255; for (let k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++) { const v = t[k * w + x]; if (v < m) m = v; } o[i] = m; }
    return o;
  }

  Object.assign(M, { reduire, maximum, flou, aplatir, traits, taches, epaissir });
})(typeof self !== 'undefined' ? self : globalThis);
