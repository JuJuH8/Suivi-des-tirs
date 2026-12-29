/* Réimporter une copie : on compare ligne par ligne, on montre ce qui changerait, puis on reprend. Rien d'ici n'est effacé :
   ce qui manque s'ajoute, et de deux versions d'une même ligne, la plus récente gagne. */
(() => {
'use strict';
const T = self.Tell, { E, M, pont, jourISO, plier, deplier, dater, brut, connus, clesDe, seance, ficheDe, attend, nomDe, quoi, doutes, prix, cartouches, verdict, comparer, choixDe, CALIBRES, PAIES } = T;
const ID = /^[\w-]{1,60}$/, JOUR = /^\d{4}-\d\d-\d\d$/;

/* Une ligne qui ferait échouer l'affichage n'entre pas : on essaie d'abord tout ce que les écrans lui demandent. */
function lisible(f, s) { try { if (!ID.test(f.id) || !(f.debut || f.fin)) return false; f.seance = s.id; for (const g of [nomDe, quoi, doutes, cartouches, verdict, comparer, attend]) g(f); return [f.debut, f.fin].every(v => !v || (ID.test(v.cle) && ID.test(v.seance) && v.w > 0 && v.h > 0 && (v.ratio === undefined || v.ratio > 0) && Array.isArray(v.zones))) && CALIBRES.includes(f.calibre.v) && f.essais >= 0; } catch (e) { return false; } }
const vente = v => v && ID.test(v.id) && JOUR.test(v.date) && CALIBRES.includes(v.cal) && Number.isInteger(v.n) && v.n > 0 && (!v.paie || PAIES[v.paie]) && (v.pu === undefined || v.pu >= 0);

function comparerCopie(c) {
  E.seances.forEach(plier); E.ventes.forEach(v => dater(v, v)); // l'état d'ici, à jour
  const P = { seances: [], tirs: [], ventes: [], mieux: [], pareil: { tirs: 0, ventes: 0 }, ici: 0, abime: c.abimes || 0, cles: new Set(), photos: 0 }, dedans = new Map();
  const interieur = (f, h) => { if (f.suite) { dedans.set(f.suite.id, h); interieur(f.suite, h); } for (let a = f.avant; a; a = a.avant) if (a.suite) { dedans.set(a.suite.id, h); interieur(a.suite, h); } }; E.fiches.forEach(f => interieur(f, f));
  const trier = (x, l, neuf, sorte) => { if (!l) neuf.push(x.o); else if (connus.get(l.id) === brut(x.t)) sorte && P.pareil[sorte]++; else if ((x.t.m || 0) > (l.m || 0)) P.mieux.push([l, x.o, sorte]); else if (sorte) P.ici++; };
  for (const d of c.seances) {
    let x; try { x = deplier(d); } catch (e) { P.abime++; continue; } const s = x.seance; if (s.essai) continue; if (!ID.test(s.id) || !JOUR.test(s.date) || !Array.isArray(s.prog) || !s.prog.length) { P.abime++; continue; }
    trier({ o: s, t: d.seance }, seance(s.id), P.seances);
    x.fiches.forEach((f, i) => { if (!lisible(f, s)) return void P.abime++; clesDe(f, P.cles); const l = ficheDe(f.id), h = !l && dedans.get(f.id); if (h && (h.m || 0) >= (f.m || 0)) return void P.pareil.tirs++; trier({ o: f, t: d.fiches[i] }, l, P.tirs, 'tirs'); }); // déjà reliée ici : c'est la même feuille
  }
  for (const v of c.ventes) if (!vente(v)) P.abime++; else trier({ o: v, t: v }, E.ventes.find(x => x.id === v.id), P.ventes, 'ventes');
  P.photos = c.photos.filter(n => P.cles.has(n.slice(7).replace(/(?:-[inv])?\.(?:jpg|enc)$/, ''))).length;
  P.rien = !P.seances.length && !P.tirs.length && !P.ventes.length && !P.mieux.length && !P.photos; return P;
}
/* Rend de quoi revenir en arrière. */
async function reprendre(c, P, tout) {
  await T.enregistrer(); await pont.figer(); const avant = { seances: E.seances.map(plier), ventes: E.ventes.map(v => dater(v, v)), tarif: { ...E.tarif } };
  await pont.reprendrePhotos([...P.cles]); // d'abord les images : une coupure ici ne laisse aucune ligne sans sa feuille
  const garder = new Map(); for (const [l, x, sorte] of P.mieux) { if (sorte === 'tirs') garder.set(l.id, x); else { for (const k of Object.keys(l)) delete l[k]; Object.assign(l, x); } }
  E.seances.push(...P.seances); E.ventes.push(...P.ventes); E.fiches = E.fiches.map(f => garder.get(f.id) || f).concat(P.tirs);
  const dedans = new Map(), voir = (f, h) => { if (f.suite) { dedans.set(f.suite.id, h); voir(f.suite, h); } }; E.fiches.forEach(f => voir(f, f)); E.fiches = E.fiches.filter(f => { const h = dedans.get(f.id); return !h || (h.m || 0) < (f.m || 0); }); // une feuille reliée dans la copie quitte la liste d'attente
  if (tout && c.reglages && c.reglages.tarif) { const t = c.reglages.tarif; if (t.tir >= 0 && t.libre >= 0) E.tarif = { tir: +t.tir, libre: +t.libre }; } if (tout && c.societe) { const s = await pont.reprendreSociete(); if (s) { Object.assign(T.societe, s); T.habiller(); } }
  await fini();
  return async () => { E.seances = []; E.fiches = []; for (const t of avant.seances) { const x = deplier(JSON.parse(t)); E.seances.push(x.seance); E.fiches.push(...x.fiches); } E.ventes = avant.ventes.map(t => JSON.parse(t)); E.tarif = avant.tarif; await fini(); T.aller(''); T.dessiner(); };
}
/* Les lignes reprises gardent leur heure de changement */
async function fini() { T.sourdine(() => { E.seances.forEach(plier); E.ventes.forEach(v => dater(v, v)); }); E.fiches.forEach(f => { f.choix = null; }); await Promise.all(E.fiches.filter(f => attend(f) || f.aRelier).map(T.relireEncre)); await T.enregistrer(); }
Object.assign(T, { comparerCopie, reprendre });
})();
