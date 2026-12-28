// Les couleurs tirées d'un logo : le bon choix sur des logos dessinés ici, et des textes lisibles quelles que soient les couleurs.
const C = require('../app/commun/couleurs.js'), { ok } = require('./ouvrir.js');
/* Un petit atelier : un disque, un anneau, une barre, sur un fond ou sur du transparent */
function dessin(fond, formes, w = 200, h = 200) {
  const d = new Uint8ClampedArray(w * h * 4), k = 4, enc = formes.map(f => ({ ...f, c: C.lire(f.c) })), F = fond && C.lire(fond);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const s = [0, 0, 0, 0]; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const X = x + (i + .5) / k, Y = y + (j + .5) / k; let c = F; for (const f of enc) if (f.r ? Math.hypot(X - w / 2, Y - h / 2) < f.r : X > f.x && X < f.x + f.l && Y > f.y && Y < f.y + f.h) c = f.c; if (c) { s[0] += c[0]; s[1] += c[1]; s[2] += c[2]; s[3]++; } }
    if (s[3]) { const p = (y * w + x) * 4; for (let q = 0; q < 3; q++) d[p + q] = s[q] / s[3]; d[p + 3] = 255 * s[3] / (k * k); }
  }
  return [d, w, h];
}
const lire = D => { const cadre = C.detourer(...D), P = C.palette(...D), o = C.choisir(P); return { cadre, P, o, plaque: C.plaque(...D, '#fefefe', C.jetons(o).sombre.fond) }; }, proche = (a, b) => a && b && Math.hypot(...C.lab(...C.lire(a)).map((v, i) => v - C.lab(...C.lire(b))[i])) < .03;

const cible = lire(dessin(null, [{ r: 98, c: '#e42f2e' }, { r: 88, c: '#ffec00' }, { r: 76, c: '#ffffff' }, { r: 40, c: '#1a171b' }])); ok('rouge, jaune et noir', proche(cible.o.principale, '#e42f2e') && proche(cible.o.seconde, '#ffec00') && proche(cible.o.sombre, '#1a171b') && !cible.plaque.sombre);
const blanc = lire(dessin('#ffffff', [{ r: 70, c: '#12408c' }, { r: 40, c: '#ffffff' }, { x: 60, y: 90, l: 80, h: 14, c: '#e8b321' }])); ok('le rectangle blanc autour du logo est retiré', blanc.cadre.retire && blanc.cadre.w > 135 && blanc.cadre.w < 145 && proche(blanc.o.principale, '#12408c') && proche(blanc.o.seconde, '#e8b321')); ok('le blanc à l\'intérieur du logo reste', blanc.P.some(c => proche(c.hex, '#ffffff') && c.part > .1));
const plein = lire(dessin('#6d1230', [{ r: 60, c: '#f2e6c9' }])); ok('un fond de couleur fait partie du logo', !plein.cadre.retire && plein.cadre.w === 200 && proche(plein.o.principale, '#6d1230'));
const noir = lire(dessin(null, [{ x: 20, y: 80, l: 160, h: 40, c: '#111111' }])); ok('logo noir : une plaque dans le mode sombre seulement', noir.plaque.sombre && !noir.plaque.clair && C.jetons(noir.o).sombre.action !== '#111111');
const clair = lire(dessin(null, [{ x: 20, y: 80, l: 160, h: 40, c: '#ffffff' }, { x: 20, y: 130, l: 160, h: 8, c: '#36b4e5' }])); ok('logo blanc : une plaque dans le mode clair seulement', clair.plaque.clair && !clair.plaque.sombre && proche(clair.o.principale, '#36b4e5'));
ok('image vide refusée', C.detourer(...dessin(null, [])) === null);

/* Tout ce qui s'écrit doit se lire, pour n'importe quelles couleurs */
let graine = 7; const h = () => { graine = (graine * 1103515245 + 12345) % 2147483648; return graine / 2147483648; }, teinte = () => C.hex([h() * 255, h() * 255, h() * 255]), pires = {}; let n = 0;
const MINI = [['texte', 'encre', 'fond', 7], ['texte sur une carte', 'encre', 'carte', 7], ['texte discret', 'encre2', 'carte', 4.5], ['texte discret, fond', 'encre2', 'fond', 4.5], ['texte discret, creux', 'encre2', 'creux', 4.5], ['bouton', 'suraction', 'action', 4.5], ['à vérifier', 'sursignal', 'signal', 4.5], ['juste', 'juste', 'carte', 4.5], ['trait', 'contour', 'carte', 3], ['activité', 'vif', 'fond', 2.9], ['pâle', 'encre', 'signalpale', 7]];
for (let i = 0; i < 6000; i++) { const o = i === 0 ? C.DEFAUT : { principale: i % 7 === 0 ? C.depuis(h(), 0, 0) : teinte(), seconde: h() < .3 ? null : teinte(), sombre: h() < .5 ? C.depuis(h() * .34, h() * .1, h() * 360) : '#1b1b1b' }, j = C.jetons(o); for (const m of ['clair', 'sombre']) for (const [nom, a, b, mini] of MINI) { const k = C.contraste(j[m][a], j[m][b]); if (k < mini) { n++; const q = nom + ' ' + m; if (!pires[q] || pires[q][0] > k) pires[q] = [k, JSON.stringify(o)]; } } }
ok(`6000 jeux de couleurs, tous lisibles${n ? ' : ' + n + ' fautes ' + JSON.stringify(pires, null, 1) : ''}`, n === 0);
