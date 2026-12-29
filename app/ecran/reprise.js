/* Réimporter une copie : on compare ligne par ligne, on montre ce qui changerait, puis on reprend. Rien d'ici n'est effacé :
   ce qui manque s'ajoute, et de deux versions d'une même ligne, la plus récente gagne. */
(() => {
'use strict';
const T = self.Tell, { E, M, pont, jourISO, plier, deplier, dater, brut, connus, clesDe, seance, ficheDe, attend, nomDe, programme, doutes, prix, cartouches, verdict, comparer, deListe, mentionsDe, MENTIONS, CALIBRES, PAIES } = T;
const ID = /^[\w-]{1,60}$/, JOUR = /^\d{4}-\d\d-\d\d$/;

/* Une ligne qui ferait échouer l'affichage n'entre pas : on essaie d'abord tout ce que les écrans lui demandent. */
const liste = f => f.heure > 0 && !f.debut && !f.fin && !f.aRelier && (f.ligne === undefined || Number.isInteger(f.ligne)) && [undefined, '', 'H', 'F'].includes(f.sexe) && (!f.cat || M.CATEGORIES.some(c => c[0] === f.cat)) && (f.mentions === undefined || (Array.isArray(f.mentions) && f.mentions.every(k => Object.hasOwn(MENTIONS, k))));
const stock = S => S === undefined || (S && typeof S === 'object' && Object.entries(S).every(([k, x]) => CALIBRES.includes(k) && x && typeof x === 'object' && [x.depart, x.compte].every(n => n === undefined || (Number.isInteger(n) && n >= 0))));
function lisible(f, s) { try { if (!ID.test(f.id) || !(deListe(f) ? liste(f) : f.debut || f.fin)) return false; f.seance = s.id; for (const g of [nomDe, programme, doutes, cartouches, verdict, comparer, attend, mentionsDe]) g(f); return [f.debut, f.fin].every(v => !v || (ID.test(v.cle) && ID.test(v.seance) && v.w > 0 && v.h > 0 && (v.ratio === undefined || v.ratio > 0) && Array.isArray(v.zones))) && CALIBRES.includes(f.calibre.v) && f.essais >= 0; } catch (e) { return false; } }
/* La ligne d'un addon : lui seul sait ce qu'elle doit contenir. Sans lui, elle est gardée si elle a un nom et, le cas échéant, une vraie date. */
const ligne = (nom, x) => { try { return ID.test(x.id) && (x.date === undefined || JOUR.test(x.date)) && !(T.sortes[nom] && T.sortes[nom].valide && !T.sortes[nom].valide(x)); } catch (e) { return false; } };
const vente = v => v && ID.test(v.id) && JOUR.test(v.date) && CALIBRES.includes(v.cal) && Number.isInteger(v.n) && v.n > 0 && (!v.paie || PAIES[v.paie]) && (v.pu === undefined || v.pu >= 0);

function comparerCopie(c) {
  E.seances.forEach(plier); T.aCote().forEach(v => dater(v, v)); // l'état d'ici, à jour
  const P = { seances: [], tirs: [], ventes: [], listes: {}, mieux: [], pareil: { tirs: 0, ventes: 0 }, ici: 0, abime: c.abimes || 0, cles: new Set(), photos: 0 }, dedans = new Map();
  const interieur = (f, h) => { if (f.suite) { dedans.set(f.suite.id, h); interieur(f.suite, h); } for (let a = f.avant; a; a = a.avant) if (a.suite) { dedans.set(a.suite.id, h); interieur(a.suite, h); } }; E.fiches.forEach(f => interieur(f, f));
  const trier = (x, l, neuf, sorte) => { if (!l) neuf.push(x.o); else if (connus.get(l.id) === brut(x.t)) sorte && (P.pareil[sorte] = (P.pareil[sorte] || 0) + 1); else if ((x.t.m || 0) > (l.m || 0)) P.mieux.push([l, x.o, sorte]); else if (sorte) P.ici++; };
  for (const d of c.seances) {
    let x; try { x = deplier(d); } catch (e) { P.abime++; continue; } const s = x.seance; if (s.essai) continue; if (!ID.test(s.id) || !JOUR.test(s.date) || !Array.isArray(s.prog) || !s.prog.length || (s.note !== undefined && typeof s.note !== 'string') || !stock(s.stock)) { P.abime++; continue; }
    trier({ o: s, t: d.seance }, seance(s.id), P.seances);
    x.fiches.forEach((f, i) => { if (!lisible(f, s)) return void P.abime++; clesDe(f, P.cles); const l = ficheDe(f.id), h = !l && dedans.get(f.id); if (h && (h.m || 0) >= (f.m || 0)) return void P.pareil.tirs++; trier({ o: f, t: d.fiches[i] }, l, P.tirs, 'tirs'); }); // déjà reliée ici : c'est la même feuille
  }
  for (const v of c.ventes) if (!vente(v)) P.abime++; else trier({ o: v, t: v }, E.ventes.find(x => x.id === v.id), P.ventes, 'ventes');
  for (const [nom, L] of Object.entries(T.listesDe(c.listes))) for (const v of L) if (!ligne(nom, v)) P.abime++; else trier({ o: v, t: v }, T.liste(nom).find(x => x.id === v.id), P.listes[nom] || (P.listes[nom] = []), nom);
  P.photos = c.photos.filter(n => P.cles.has(n.slice(7).replace(/(?:-[inv])?\.(?:jpg|enc)$/, ''))).length;
  P.rien = !P.seances.length && !P.tirs.length && !P.ventes.length && !Object.values(P.listes).flat().length && !P.mieux.length && !P.photos; return P;
}
/* Rend de quoi revenir en arrière. */
async function reprendre(c, P, tout) {
  await T.enregistrer(); await pont.figer(); const avant = { seances: E.seances.map(plier), ventes: E.ventes.map(v => dater(v, v)), listes: Object.entries(E.listes).map(([k, L]) => [k, L.map(v => dater(v, v))]), tarif: { ...E.tarif } };
  await pont.reprendrePhotos([...P.cles]); // d'abord les images : une coupure ici ne laisse aucune ligne sans sa feuille
  const garder = new Map(); for (const [l, x, sorte] of P.mieux) { if (sorte === 'tirs') garder.set(l.id, x); else { for (const k of Object.keys(l)) delete l[k]; Object.assign(l, x); } }
  E.seances.push(...P.seances); E.ventes.push(...P.ventes); for (const [k, L] of Object.entries(P.listes)) T.liste(k).push(...L); E.fiches = E.fiches.map(f => garder.get(f.id) || f).concat(P.tirs);
  const dedans = new Map(), voir = (f, h) => { if (f.suite) { dedans.set(f.suite.id, h); voir(f.suite, h); } }; E.fiches.forEach(f => voir(f, f)); E.fiches = E.fiches.filter(f => { const h = dedans.get(f.id); return !h || (h.m || 0) < (f.m || 0); }); // une feuille reliée dans la copie quitte la liste d'attente
  if (tout && c.reglages && c.reglages.tarif) { const t = c.reglages.tarif; if (t.tir >= 0 && t.libre >= 0) E.tarif = { tir: +t.tir, libre: +t.libre }; } if (tout && c.societe) { const s = await pont.reprendreSociete(); if (s) { Object.assign(T.societe, s); T.habiller(); } }
  await fini();
  return async () => { E.seances = []; E.fiches = []; for (const t of avant.seances) { const x = deplier(JSON.parse(t)); E.seances.push(x.seance); E.fiches.push(...x.fiches); } E.ventes = avant.ventes.map(t => JSON.parse(t)); E.listes = Object.fromEntries(avant.listes.map(([k, L]) => [k, L.map(t => JSON.parse(t))])); E.tarif = avant.tarif; await fini(); T.aller(''); T.dessiner(); };
}
/* Les lignes reprises gardent leur heure de changement */
async function fini() { T.sourdine(() => { E.seances.forEach(plier); T.aCote().forEach(v => dater(v, v)); }); E.fiches.forEach(f => { f.choix = null; }); await Promise.all(E.fiches.filter(f => attend(f) || f.aRelier).map(T.relireEncre)); await T.enregistrer(); }
Object.assign(T, { comparerCopie, reprendre });
})();
