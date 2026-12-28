/* Les téléphones reliés : ce que chacun affiche, et ce que l'on y touche. Le téléphone ne garde rien, il montre ce que l'ordinateur lui dit. */
(() => {
'use strict';
const T = self.Tell, { E, M, pont, maj, PARTIES, ARMES, PAIES, annee, dateCourte, heure, attend, prix, nomDe, doutes, quoi, seance, ficheDe, image, lire, choisir, nouvelle, versDepart, choixDe, changer, programmer, verdict, motif } = T;
const ecrans = new Map(), recus = new Map(), faits = new Map(); // écran de chaque téléphone ; photos déjà reçues ; dernières feuilles

const ecranTel = (tel, e) => { ecrans.set(tel, e); if (e.etape === 'fiche') { const L = (faits.get(tel) || []).filter(x => x !== e.id); faits.set(tel, [e.id, ...L].slice(0, 4)); } pousser(tel); };
const etapeTel = (tel, id, n, d) => { const e = ecrans.get(tel); if (!e || e.id !== id || e.etape !== 'lecture') return; const { coins } = d; ecranTel(tel, { ...e, devant: 0, faits: { ...e.faits, [n]: { ...d, coins: coins && coins.map(c => c.map(Math.round)) } } }); };
const suivreTel = (id, e) => { for (const [t, x] of ecrans) if (x.id === id && x.etape !== 'lecture') ecranTel(t, e); };

/* Petites images envoyées avec l'écran : lues une fois sur le disque, gardées pour la journée. */
const donnees = new Map();
async function enDonnees(v, q) {
  if (!v || !(q === 'i' ? v.identite : q === 'n' ? v.bande : true)) return null; const u = image(v, q); if (donnees.has(u)) return donnees.get(u);
  const p = fetch(u).then(r => r.ok ? r.blob() : null).then(b => b && new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = () => ok(null); f.readAsDataURL(b); })).catch(() => null);
  donnees.set(u, p); if (donnees.size > 900) donnees.delete(donnees.keys().next().value); return p;
}

async function vueTel(tel) {
  const t = ecrans.get(tel) || { etape: 'accueil' }, s = seance(E.active), L = s ? E.fiches.filter(f => f.seance === s.id) : [], reste = L.filter(f => f.aRelier);
  const v = { etape: t.etape, photo: t.photo || t.id || null, moteur: E.moteur.etat, seance: s ? dateCourte(s.date) : '', attend: L.filter(attend).length, reste: reste.length, premier: reste.length ? reste[0].id : null };
  if (t.etape === 'lecture') return { ...v, id: t.id, devant: t.devant || 0, faits: t.faits };
  if (t.etape === 'echec') return { ...v, id: t.id, raison: t.raison };
  const f = ficheDe(t.id);
  if (f && t.etape === 'fiche') {
    const d = f.debut || f.fin, k = verdict(f), prog = q => ({ fait: q.fait, lu: q.lu, total: q.total });
    return { ...v, id: f.id, message: t.message || '', c9: f.calibre.v === '9mm', nom: nomDe(f), detail: [f.calibre.v, f.genre === 'etiquette' ? [f.naissance.v, M.categorie(f.naissance.v, annee())].filter(Boolean).join(', ') : f.genre === 'manuscrit' ? 'la photo garde le nom' : ''].filter(Boolean).join(' · '),
      identite: await enDonnees(d, 'i'), duo: f.debut && f.fin ? [[await enDonnees(f.debut, 'v'), heure(f.debut)], [await enDonnees(f.fin, 'v'), heure(f.fin)]] : null, doutes: doutes(f).length, to: prog(f.to), tc: prog(f.tc), rep: f.rep, dist: f.dist, calibre: f.calibre.v, arme: f.arme ? ARMES[f.arme] : '',
      verdict: k, essais: f.essais, prix: prix(f), paie: f.paie, depart: !!f.fin && !f.debut && PARTIES.every(p => !f[p].lu || f[p].total === null) };
  }
  if (f && t.etape === 'lien' && f.aRelier) {
    const c = choixDe(f); return { ...v, id: f.id, titre: T.meme(f) ? 'À relier' : 'Pas de correspondance', motif: motif(f), ici: { identite: await enDonnees(f.fin, 'i'), detail: `${f.calibre.v}, ${quoi(f) || 'résultat à compléter'}` }, ecartees: c.ecartees, depart: PARTIES.every(p => !f[p].lu || f[p].total === null),
      liste: await Promise.all(c.liste.slice(0, 40).map(async ({ d, proche, papier }) => ({ id: d.id, identite: await enDonnees(d.debut || d.fin, 'i'), nom: nomDe(d), detail: d.debut ? 'avant, ' + heure(d.debut) : 'sans feuille d\'avant', proche: !!proche, papier: !!papier }))) };
  }
  if (t.etape !== 'accueil') ecrans.set(tel, { etape: 'accueil' });
  return { ...v, etape: 'accueil', recents: (faits.get(tel) || []).map(ficheDe).filter(Boolean).slice(0, 3).map(f => ({ id: f.id, nom: nomDe(f), detail: f.aRelier ? 'à relier' : attend(f) ? 'résultat attendu' : quoi(f) })) };
}
/* Un écran n'est renvoyé que s'il a vraiment changé ; le dernier demandé est le dernier envoyé. */
const envoyes = new Map(), tours = new Map();
async function pousser(tel) {
  const n = (tours.get(tel) || 0) + 1; tours.set(tel, n); let v; try { v = await vueTel(tel); } catch (e) { console.error(e); return; } if (tours.get(tel) !== n) return;
  const t = JSON.stringify(v); if (envoyes.get(tel) === t) return; envoyes.set(tel, t); pont.versTel(tel, v);
}
let bientot = false; const rafraichirTels = () => { if (bientot || !E.tels.length) return; bientot = true; setTimeout(() => { bientot = false; for (const t of E.tels) if (t.la) pousser(t.id); }, 60); };

const GESTES = {
  accueil: tel => ecranTel(tel, { etape: 'accueil' }),
  fiche: (tel, m, f) => ecranTel(tel, f.aRelier ? { etape: 'lien', id: f.id } : { etape: 'fiche', id: f.id, message: '' }),
  choisir: (tel, m, f) => { const d = ficheDe(m.d); if (d && f.aRelier && attend(d)) choisir(f, d); }, nouvelle: (tel, m, f) => { if (f.aRelier) nouvelle(f); }, depart: (tel, m, f) => { if (f.fin && !f.debut) versDepart(f, tel); },
  prog: (tel, m, f) => { if (['to', 'rep', 'tc'].includes(m.k)) programmer(f, m.k); }, essais: (tel, m, f) => { if (Number.isInteger(m.n) && m.n >= 0 && m.n < 1000) changer(f, { essais: m.n }); }, paie: (tel, m, f) => { if (m.k in PAIES) changer(f, { paie: f.paie === m.k ? '' : m.k }); },
  calibre: (tel, m, f) => { if (['GP90', 'GP11'].includes(m.k) && f.dist === '300') changer(f, { calibre: { v: m.k, sur: true, main: true } }); }
};
function recevoir(m) {
  if (m.t === 'presence') return maj({ tels: m.tels });
  if (m.t !== 'message') return; const { n, tel, entete: h } = m; let r = { ok: true };
  try {
    if (h.t === 'salut') { envoyes.delete(tel); if (!ecrans.has(tel)) ecrans.set(tel, { etape: 'accueil' }); pousser(tel); }
    else if (h.t === 'photo' && m.octets) { // la même photo envoyée deux fois, après une coupure, ne compte qu'une fois
      const c = tel + ' ' + h.photo; if (!recus.has(c)) { recus.set(c, lire({ octets: m.octets, tel, heure: new Date() })); if (recus.size > 5000) recus.clear(); } r.id = recus.get(c);
    } else if (h.t === 'geste' && GESTES[h.g]) { const f = h.id ? ficheDe(String(h.id)) : null; if (h.g === 'accueil' || f) GESTES[h.g](tel, h, f); else ecranTel(tel, { etape: 'accueil' }); }
    else r = { ok: false };
  } catch (e) { console.error(e); r = { ok: false }; }
  pont.repondre(n, r);
}
Object.assign(T, { ecranTel, etapeTel, suivreTel, rafraichirTels, recevoirTel: recevoir });
})();
