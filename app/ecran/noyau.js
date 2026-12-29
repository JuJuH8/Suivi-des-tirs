/* Cœur de l'app : les listes, la lecture des photos, le lien entre la feuille d'avant et celle d'après, et l'écriture sur le disque. */
(() => {
'use strict';
const { html } = htmPreact, M = self.Moteur, T = self.Tell, { PRIX, PRIX_LIBRE, TO, TC, annee, jourISO, pl } = T, pont = self.pont;
const CHAMPS = ['avs', 'grade', 'nom', 'prenom', 'naissance', 'rue', 'lieu'], PARTIES = ['to', 'tc'];
const ARMES = { fass90: 'F ass 90', fass57: 'F ass 57', mousqueton: 'Mousqueton' }, CALIBRES = ['GP90', 'GP11', '9mm'];

const E = { lieu: { ecran: 'accueil' }, relier: false, moteur: { etat: 'charge', part: 0 }, tels: [], reseau: { url: '', adresses: [] }, seances: [], fiches: [], ventes: [], listes: {}, active: null, neuve: null, volet: null, avis: null, vif: null, cherche: '', reste: 0, rates: [], depose: false, disque: false, forcee: null, sauvegarde: { dossier: null, dernier: 0, faute: '' }, bienvenue: !!(self.SOCIETE && SOCIETE.neuve), tarif: { tir: PRIX, libre: PRIX_LIBRE }, repris: [] };
const maj = p => { Object.assign(E, p); T.dessiner(); };

/* ---------- Addons ---------- */
/* Un addon est un dossier dans « addons ». Il se déclare par Tell.addon({ … }), chaque partie étant facultative :
   encart   un composant en haut de l'accueil
   ecrans   { nom: { titre, Page } }, ouvert par Tell.aller('nom')
   volets   { nom: Composant }, ouvert par Tell.maj({ volet: { t: 'nom', … } })
   listes   { nom: { un, des, valide } } : des lignes { id, … } à lui, que l'app enregistre, sauvegarde, transmet et réimporte avec le reste
   enStock  séance → { GP90: 1200, … }, le stock avant elle, s'il le tient à jour */
const LISTE = /^(?!(?:ventes|tirs)$)[a-z]{1,30}$/; // un nom court, en minuscules
Object.assign(T, { encarts: [], ecrans: {}, volets: {}, sortes: {}, enStock: null, addon: o => { for (const k of Object.keys(o.listes || {})) if (!LISTE.test(k)) throw new Error(`addon : une liste ne peut pas s'appeler « ${k} »`); Object.assign(T.ecrans, o.ecrans); Object.assign(T.volets, o.volets); Object.assign(T.sortes, o.listes); if (o.encart) T.encarts.push(o.encart); if (o.enStock) T.enStock = o.enStock; } });
/* Les lignes d'un addon, à modifier sur place, puis Tell.dessiner(). Une app qui n'a pas l'addon garde ses lignes et les rend. */
const liste = nom => E.listes[nom] || (E.listes[nom] = []), listesDe = v => Object.fromEntries(Object.entries(v || {}).filter(([k, L]) => LISTE.test(k) && Array.isArray(L)).map(([k, L]) => [k, L.filter(x => x && typeof x === 'object')]));
const aCote = () => [...E.ventes, ...Object.values(E.listes).flat()]; // tout ce qui s'enregistre avec les ventes

/* ---------- Une feuille, un tir ---------- */
const vierge = p => ({ fait: false, lu: false, coups: [], passes: [], total: null, pb: [], sur: true, ...p });
const lues = f => f.to.lu || f.tc.lu;
const deListe = f => f.genre === 'liste'; // repris d'une liste : aucune feuille n'a été photographiée
const tire = f => !deListe(f) || f.to.fait || f.tc.fait; // dans une liste, une ligne peut n'avoir que des coups d'essai
const attend = f => !f.aRelier && !deListe(f) && (!lues(f) || PARTIES.some(p => f[p].fait && !f[p].lu)); // feuille d'avant sans son résultat
const cartouches = f => (f.to.fait ? TO : 0) + (f.tc.fait ? TC : 0) + f.essais;
const vendues = f => f.essais + (f.rep && f.to.fait ? TO : 0), prixDe = s => s && s.prix !== undefined ? s.prix : PRIX, prixVente = v => v.pu !== undefined ? v.pu : PRIX_LIBRE, prix = f => vendues(f) * prixDe(seance(f.seance)); // chaque séance et chaque vente gardent le prix du jour
const nomDe = f => f.genre === 'etiquette' || f.nom.v ? [f.prenom.v, f.nom.v].filter(Boolean).join(' ') || 'Nom à compléter' : f.genre === 'manuscrit' ? 'Manuscrit' : deListe(f) && f.ligne ? `N° ${f.ligne}` : 'Sans nom';
const cle = (f, p) => p + '-' + f.dist;
const doutes = f => [...(f.genre === 'etiquette' ? CHAMPS.filter(k => !f[k].sur && !f[k].absent) : []), ...(f.fin && !f.calibre.sur ? ['calibre'] : []), ...PARTIES.filter(p => f[p].lu && !f[p].sur)];
const quoi = (f, unite = '') => [f.to.fait && `${f.rep ? 'Répétition' : 'Obligatoire'}${f.to.lu && f.to.total !== null ? ' ' + f.to.total + unite : ''}`, f.tc.fait && `Campagne${f.tc.lu && f.tc.total !== null ? ' ' + f.tc.total + unite : ''}`].filter(Boolean).join(', ');
const programme = (f, unite) => quoi(f, unite) || (deListe(f) ? 'Coups d\'essai seulement' : 'Programme à choisir');
const MENTIONS = { MC: 'Mention cantonale', MF: 'Mention fédérale', DI: 'Distinction' }, mentionsDe = f => (f.mentions || []).map((k, i) => i ? MENTIONS[k].toLowerCase() : MENTIONS[k]).join(', ');
const age = k => { const c = M.CATEGORIES.find(c => c[0] === k); return c ? `${k} (${c[2] > 100 ? `${c[1]} ans et plus` : `${c[1]} à ${c[2]} ans`})` : ''; }, categorieDe = f => deListe(f) ? f.cat || '' : M.categorie(f.naissance.v, +seance(f.seance).date.slice(0, 4));
const paire = f => !!(f.debut && f.fin && !f.aRelier);
const ficheDe = id => E.fiches.find(x => x.id === id);

/* ---------- Séances et ventes ---------- */
const seance = id => E.seances.find(s => s.id === id);
const titreSeance = s => s.essai ? 'Essai, feuilles inventées' : s.prog.length > 1 ? 'Obligatoire et campagne' : s.prog[0] === 'tc' ? 'Tir en campagne' : 'Tir obligatoire';
const dernier = f => deListe(f) ? -f.heure : (f.fin || f.debut).heure; // la dernière feuille d'abord ; une liste garde son ordre
/* Les tirs d'une séance, dans l'ordre de la liste : ce qui demande un geste d'abord. */
function groupes(s) {
  const L = E.fiches.filter(f => f.seance === s.id).sort((a, b) => dernier(b) - dernier(a));
  return [['À relier', L.filter(f => f.aRelier)], ['Sans résultat', L.filter(attend)], ['Résultat reçu', L.filter(f => !f.aRelier && !attend(f) && !deListe(f))], ['Sans feuille', L.filter(f => deListe(f) && tire(f))], ['Coups d\'essai sans tir', L.filter(f => !tire(f))]];
}
const ordre = s => groupes(s).flatMap(g => g[1]);
function bilan(s) {
  const L = E.fiches.filter(f => f.seance === s.id), R = L.filter(f => !f.aRelier), somme = (F, g) => F.reduce((a, f) => a + g(f), 0), p = (k, F = R) => somme(F.filter(f => f.paie === k), prix), D = R.filter(deListe), c = Object.fromEntries(CALIBRES.map(k => [k, somme(R.filter(f => f.calibre.v === k), cartouches)]));
  return { lignes: L.length, tirs: L.filter(tire).length, liste: D.length, personnes: new Set(R.filter(f => !f.rep && !deListe(f)).map(f => f.avs.sur && f.avs.v ? f.avs.v : f.id)).size, rep: R.filter(f => f.rep).length, c, cartouches: somme(R, cartouches), cash: p('cash'), twint: p('twint'), offert: p('offert'), du: p('', R.filter(f => !deListe(f))), flou: p('', D), essais: somme(R, f => f.essais),
    aRelier: L.length - R.length, attend: R.filter(attend).length, doutes: R.filter(f => doutes(f).length).length, aVoir: R.filter(f => paire(f) && !f.verifie).length };
}
/* Le stock d'une séance : ce qu'il y avait, ce qui est sorti, ce qui devrait rester, ce qui a été compté.
   Toutes les cartouches du jour comptent, avec les ventes de munitions de la même date (une seule fois si deux séances partagent le jour).
   Le stock de départ peut venir d'un addon qui le tient à jour ; un nombre écrit à la main passe avant. */
const ventesDu = s => s.essai || E.seances.find(x => x.date === s.date && !x.essai) !== s ? [] : E.ventes.filter(v => v.date === s.date);
function stockDe(s) {
  const b = bilan(s), V = ventesDu(s), connu = T.enStock ? T.enStock(s) : {};
  return CALIBRES.map(cal => {
    const { depart: note = null, compte = null } = (s.stock || {})[cal] || {}, tenu = connu[cal] === undefined ? null : connu[cal], depart = note === null ? tenu : note, vendues = V.filter(v => v.cal === cal).reduce((a, v) => a + v.n, 0), sorties = b.c[cal] + vendues, attendu = depart === null ? null : depart - sorties;
    return { cal, depart, note, tenu, compte, tirees: b.c[cal], vendues, sorties, attendu, ecart: attendu === null || compte === null ? null : compte - attendu, suivi: note !== null || compte !== null || (tenu !== null && sorties > 0) };
  });
}
const ditEcart = n => n === 0 ? 'Juste' : n > 0 ? `${n} de trop` : `${-n} ${n < -1 ? 'manquent' : 'manque'}`;
function noterStock(s, cal, champ, n) { const x = { ...(s.stock || {})[cal], [champ]: n === null ? undefined : n }, S = { ...s.stock, [cal]: x.depart === undefined && x.compte === undefined ? undefined : x }; s.stock = Object.values(S).some(Boolean) ? S : undefined; T.dessiner(); }
/* Le dernier comptage avant cette séance : souvent, c'est de là qu'on repart */
const dernierCompte = (s, cal) => E.seances.filter(x => !x.essai && x.date < s.date && ((x.stock || {})[cal] || {}).compte !== undefined).sort((a, b) => a.date < b.date ? 1 : -1)[0];
let n0 = 0; const neuf = p => p + Date.now().toString(36) + (n0++ % 1296).toString(36).padStart(2, '0') + Math.floor(Math.random() * 46656).toString(36).padStart(3, '0'); // deux ordinateurs ne donnent jamais le même nom
/* La séance qui reçoit les photos. La première photo en ouvre une si besoin : au guichet, rien ne doit bloquer.
   Une séance d'un autre jour ne reçoit que si on l'a demandé aujourd'hui. */
function seanceOuverte() {
  let s = seance(E.active); if (s && (s.date === jourISO() || E.forcee === s.id)) return s;
  s = E.seances.find(x => x.date === jourISO() && !x.essai); if (!s) { s = { id: neuf('s'), date: jourISO(), prog: ['to', 'tc'], prix: E.tarif.tir }; E.seances.push(s); } E.active = s.id; return s;
}

/* ---------- Où l'on est ---------- */
const defil = new Map(); let ici = null, minuteur = 0; const zone = () => document.querySelector('.corps');
function lieu(h) {
  const [a, id, o] = h.split('/');
  if (a === 'seance' && seance(id)) return { ecran: 'seance', id, onglet: o === 'ventes' || o === 'stock' ? o : 'tirs' };
  return a === 'tir' && ficheDe(id) ? { ecran: 'tir', id } : Object.hasOwn(T.ecrans, a) ? { ecran: a, id } : { ecran: 'accueil' };
}
/* Ce qu'il faut afficher : un tir et sa séance, une séance, ou l'accueil si l'un des deux n'existe plus */
function ou() {
  const l = E.lieu, f = l.ecran === 'tir' ? ficheDe(l.id) : null, s = f ? seance(f.seance) : l.ecran === 'seance' ? seance(l.id) : null;
  return s ? { ecran: l.ecran, f, s, onglet: l.onglet } : { ecran: Object.hasOwn(T.ecrans, l.ecran) ? l.ecran : 'accueil' };
}
function poser(h) {
  const avant = E.lieu, l = lieu(h), garde = defil.get(ici) || 0; ici = h;
  if (l.ecran !== 'seance' || l.id !== avant.id) E.cherche = '';
  maj({ lieu: l, relier: false, vif: null });
  const z = zone(); if (z) z.scrollTop = l.ecran === 'tir' ? (avant.ecran === 'tir' ? Math.min(garde, 420) : 0) : defil.get(h) || 0; // d'un tir au suivant, on reste à la même hauteur
}
function aller(h) { const z = zone(); if (z) defil.set(ici, z.scrollTop); if (h !== ici) { poser(h); location.hash = h || 'accueil'; } else if (E.relier) maj({ relier: false }); }
function arriver() { const h = location.hash.slice(1).replace(/^accueil$/, ''); if (h !== ici) poser(h); }
addEventListener('hashchange', arriver);
function avis(texte, bouton, action) { clearTimeout(minuteur); maj({ avis: { texte, bouton, action } }); minuteur = setTimeout(() => maj({ avis: null }), 7000); }

/* Un morceau de la feuille remise à plat, cadré à l'affichage */
function Extrait({ c, z, haut, alt = '', classe = '' }) {
  z = z || c.z; const p = c.page; if (!z || !p) return null; const w = z.x1 - z.x0, h = z.y1 - z.y0; if (w < 4 || h < 4) return null;
  return html`<span class=${'extrait ' + classe} style=${`aspect-ratio:${w}/${h}${haut ? `;width:min(100%,${Math.round(haut * w / h)}px)` : ''}`}><img src=${image(p)} alt=${alt} decoding="async" style=${`width:${p.w / w * 100}%;left:${-z.x0 / w * 100}%;top:${-z.y0 / h * 100}%`} /></span>`;
}
/* Les images d'une feuille : à plat, vignette, bande du nom, nom manuscrit */
const image = (v, q = '') => `stand://app/photos/${v.seance}/${v.cle}${q && '-' + q}.jpg`;

/* ---------- Lecteur (travaille à part, sur cet ordinateur) ---------- */
let ouvrier = null, demande = null, numero = 0, signalPret, pret = new Promise(r => { signalPret = r; });
function demarrer() {
  const panne = m => { maj({ moteur: { etat: 'panne', m } }); signalPret(false); if (demande) { const d = demande; demande = null; clearTimeout(d.t); d.non(new Error(m)); } };
  try { ouvrier = new Worker('../moteur/travailleur.js'); } catch (e) { return panne(e.message); }
  ouvrier.onerror = e => panne(e.message || 'arrêt');
  ouvrier.onmessage = ({ data: d }) => {
    if (d.q === 'charge') { if (E.moteur.etat === 'charge') E.moteur.part = d.part; }
    else if (d.q === 'pret') { maj({ moteur: { etat: 'pret', part: 1 } }); signalPret(true); }
    else if (d.q === 'panne') panne(d.m);
    else if (demande && d.id === demande.id) { if (d.q === 'etape') demande.suivi(d.n, d.d || {}); else { const q = demande; demande = null; clearTimeout(q.t); if (d.q === 'lue') q.ok(d); else q.non(new Error(d.m)); } }
  };
}
/* Une photo qui bloquerait le lecteur n'arrête pas la file : il redémarre. */
const analyser = (px, w, h, suivi) => new Promise((ok, non) => {
  const id = ++numero, t = setTimeout(() => { ouvrier.terminate(); demande = null; pret = new Promise(r => { signalPret = r; }); demarrer(); non(new Error('trop long')); }, 90000);
  demande = { id, ok, non, suivi, t }; ouvrier.postMessage({ id, pixels: px.buffer, w, h, annee: annee() }, [px.buffer]);
});

const file = []; let occupe = false;
/* j : { octets, tel, heure, seance, nom } ; les photos passent une par une, dans l'ordre d'arrivée. */
function lire(j) { j.id = neuf('f'); file.push(j); if (j.tel) T.ecranTel(j.tel, { etape: 'lecture', id: j.id, faits: {}, devant: file.length - (occupe ? 0 : 1) }); E.reste = file.length + (occupe ? 1 : 0); T.dessiner(); avancer(); return j.id; }
async function avancer() {
  if (occupe) return; occupe = true;
  while (file.length) { const j = file.shift(); try { await traiter(j); } catch (e) { console.error(e); echec(j, j.ouverte ? 'panne' : 'format'); } E.reste = file.length; T.dessiner(); }
  occupe = false;
}
const toile = (w, h) => new OffscreenCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
const jpeg = async (c, q) => new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg', quality: q })).arrayBuffer());
function decoupe(c, z, large) { if (!z) return null; const w = z.x1 - z.x0, h = z.y1 - z.y0; if (w < 4 || h < 4) return null; const k = Math.min(1, large / w), o = toile(w * k, h * k), x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, z.x0, z.y0, w, h, 0, 0, o.width, o.height); return o; }
async function ouvrirPhoto(octets) {
  try { return await createImageBitmap(new Blob([octets])); } catch (e) { /* sans doute du HEIC, le format de l'iPhone */ }
  if (pont.mac) try { return await createImageBitmap(new Blob([await pont.convertir(octets)])); } catch (e) { /* macOS ne sait pas non plus */ }
  return new Promise((ok, non) => { const w = new Worker('../moteur/heic.js'); w.onerror = e => { w.terminate(); non(new Error(e.message || 'heic')); }; w.onmessage = ({ data: d }) => { w.terminate(); if (d.m) non(new Error(d.m)); else ok(createImageBitmap(new ImageData(new Uint8ClampedArray(d.image), d.w, d.h))); }; w.postMessage(octets); });
}
async function traiter(j) {
  const suivi = (n, d) => { if (j.tel) T.etapeTel(j.tel, j.id, n, d); };
  const i = await ouvrirPhoto(j.octets); j.octets = null; const k = Math.min(1, 4032 / Math.max(i.width, i.height)), w = Math.round(i.width * k), h = Math.round(i.height * k), c = toile(w, h), x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, w, h); i.close(); j.ouverte = true; suivi('photo', { w, h });
  const px = x.getImageData(0, 0, w, h).data; c.width = c.height = 1; // rend la mémoire tout de suite
  if (!await pret) throw new Error('lecteur');
  const { r, image: tampon } = await analyser(px, w, h, suivi);
  if (!r.ok || r.identite.genre === 'flou') return echec(j, r.flou < 9 || r.trouvee ? 'flou' : 'inconnue');
  const p = toile(r.w, r.h); p.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(tampon), r.w, r.h), 0, 0);
  const s = (j.seance && seance(j.seance)) || seanceOuverte(), tout = { x0: 0, y0: 0, x1: r.w, y1: r.h }, n = r.identite.zone, F = {};
  const vue = { cle: j.id, seance: s.id, heure: +(j.heure || new Date()) };
  F[`${vue.cle}.jpg`] = await jpeg(decoupe(p, tout, r.modele ? 1050 : 1400), .76); F[`${vue.cle}-v.jpg`] = await jpeg(decoupe(p, tout, 120), .8);
  const d = decoupe(p, n, 700), b = decoupe(p, r.identite.nom, 560); if (d) { F[`${vue.cle}-i.jpg`] = await jpeg(d, .8); vue.identite = true; } if (b) { F[`${vue.cle}-n.jpg`] = await jpeg(b, .8); vue.bande = true; }
  if (r.empreinte) F[`${vue.cle}.enc`] = r.empreinte.d; await pont.deposer(s.id, F); p.width = p.height = 1;
  ranger(creer(j.id, r, vue), seance(s.id) || seanceOuverte(), j.tel);
}
function echec(j, raison) { if (j.tel) T.ecranTel(j.tel, { etape: 'echec', id: j.id, raison }); else E.rates.push({ id: j.id, nom: j.nom || 'Photo', raison }); T.dessiner(); }

/* Ce que le lecteur a trouvé sur une photo. « vue » garde l'image à plat : une ligne en a une avant le tir et une après. */
function creer(id, r, vue) {
  const ch = r.identite.champs, champ = k => !ch[k] ? { v: '', sur: k === 'grade', absent: k === 'grade' || undefined } : ch[k].absent ? { v: '', sur: true, absent: true } : { titre: ch[k].titre, v: ch[k].v, sur: ch[k].sur, z: ch[k].z, page: vue, code: ch[k].code };
  const lieu = ch.lieu && ch.lieu.absent ? champ('lieu') : { ...champ('lieu'), v: [ch.npa && ch.npa.v, ch.lieu && ch.lieu.v].filter(Boolean).join(' '), sur: !!(ch.npa && ch.npa.sur && ch.lieu && ch.lieu.sur) };
  const prog = p => { const q = r.programmes.find(x => x.prog === p); return q ? vierge({ fait: true, lu: true, coups: q.coups, passes: q.passes.map(s => s.coups), zs: q.passes.map(s => s.z), total: q.total, pb: q.pb, sur: q.sur, doutes: q.doutes, brut: q.brut, z: q.z, page: vue }) : vierge(); };
  const f = { id, genre: r.identite.genre, modele: r.modele || '', dist: r.modele === 'elo-300' || r.papier.calibre !== '9mm' ? '300' : '25', arme: r.papier.arme || null, avs: champ('avs'), grade: champ('grade'), nom: champ('nom'), prenom: champ('prenom'), naissance: champ('naissance'), rue: champ('rue'), lieu, calibre: { v: r.papier.calibre, sur: r.papier.sur }, to: prog('to'), tc: prog('tc'),
    rep: false, essais: 0, paie: '', empreinte: r.empreinte, encre: r.empreinte ? vue.cle : null, debut: null, fin: null, suite: null, lien: '', avant: null, aRelier: false, verifie: false, accord: null };
  const n = r.identite.zone; Object.assign(vue, { w: r.w, h: r.h, ms: r.ms, bords: !!r.trouvee, pres: !!r.pres, modele: r.modele || '', ratio: n ? (n.x1 - n.x0) / (n.y1 - n.y0) : 3,
    zones: [...(f.genre === 'etiquette' ? CHAMPS.filter(k => f[k].z).map(k => [k, f[k].z]) : r.identite.zone ? [['nom', r.identite.zone]] : []), ...PARTIES.filter(p => f[p].z).map(p => [p, f[p].z])] });
  f[lues(f) ? 'fin' : 'debut'] = vue; return f;
}

/* Où va cette feuille ? Sans résultat, elle est d'avant le tir. Avec des résultats, on cherche sa feuille d'avant, dans la même séance. */
function ranger(f, s, tel) {
  f.seance = s.id;
  const L = E.fiches.filter(x => x.seance === s.id && !x.aRelier), soi = L.filter(x => M.memeSur(x, f, 'avs') && !M.autrePapier(x, f)); let g = f, message;
  if (!lues(f)) {
    const d = soi.find(x => !lues(x)), tir = soi.filter(x => x.to.lu).pop();
    if (d) { for (const k of CHAMPS) if (!d[k].sur && f[k].sur) d[k] = f[k]; g = d; message = 'Déjà sur la liste'; }
    else { // une personne déjà passée revient : elle recommence si elle a raté, sinon c'est la campagne
      const campagne = !s.prog.includes('to') || (tir && s.prog.includes('tc') && (tir.to.total === null || M.reussi(cle(tir, 'to'), tir.to.coups, tir.to.total)) && !soi.some(x => x.tc.fait));
      if (f.genre === 'etiquette') f[campagne ? 'tc' : 'to'] = vierge({ fait: true, defaut: true });
      f.rep = !!tir && !campagne; E.fiches.push(f); message = f.rep ? 'Nouvelle feuille : répétition' : 'Feuille d\'avant enregistrée';
    }
  } else {
    const identique = x => PARTIES.every(p => !f[p].lu || (x[p].lu && x[p].total === f[p].total && x[p].coups.join() === f[p].coups.join()));
    const deja = L.find(x => x.fin && identique(x) && !M.autrePapier(x, f) && (M.memeSur(x, f, 'avs') || (x.genre !== 'etiquette' && f.genre !== 'etiquette' && M.ressemblance(x.suite ? x.suite.empreinte : x.empreinte, f.empreinte) >= M.seuils(f).proche)));
    const r = deja ? {} : M.correspondance(f, L.filter(attend)), meme = !deja && soi.find(x => x.fin && !M.autreTir(x, f) && PARTIES.some(p => x[p].lu && f[p].lu));
    if (deja) { g = deja; message = 'Déjà enregistrée'; }
    else if (r.trouve) { joindre(r.trouve, f, r.preuve); g = r.trouve; message = 'Reliée à sa feuille d\'avant'; }
    else if (meme) { joindre(meme, f, meme.lien); g = meme; message = 'Résultats ajoutés à sa ligne'; }
    else if (soi.length) { f.rep = f.to.lu && soi.some(x => x.to.lu); E.fiches.push(f); message = f.rep ? 'Deuxième tir obligatoire : répétition' : 'Autre feuille du même tireur'; }
    else if (!L.some(attend)) { E.fiches.push(f); message = 'Pas de feuille d\'avant'; }
    else { f.aRelier = true; E.fiches.push(f); if (tel) T.ecranTel(tel, { etape: 'lien', id: f.id }); return montrer(f); }
  }
  if (tel) T.ecranTel(tel, { etape: 'fiche', id: g.id, message, photo: f.id }); montrer(g);
}
/* La fenêtre ouvre la liste de la séance, sauf si quelqu'un y contrôle déjà autre chose : là, elle prévient seulement. */
function montrer(g) {
  E.neuve = g.id; const l = E.lieu;
  if (l.ecran === 'accueil') { aller('seance/' + g.seance); T.dessiner(); }
  else if (l.id !== g.id && !(l.ecran === 'seance' && l.id === g.seance)) avis(`Feuille reçue : ${nomDe(g)}`, 'Voir', () => aller('tir/' + g.id)); else T.dessiner();
}

/* La ligne d'avant reçoit la feuille d'après. L'identité reste celle lue avec le plus de certitude ; une correction à la main ne bouge pas. */
function joindre(d, f, preuve) {
  d.avant = { to: d.to, tc: d.tc, genre: d.genre, calibre: d.calibre, arme: d.arme, dist: d.dist, fin: d.fin, suite: d.suite, lien: d.lien, avant: d.avant, accord: d.accord, champs: Object.fromEntries(CHAMPS.map(k => [k, d[k]])) };
  d.accord = d.genre !== 'etiquette' && f.genre !== 'etiquette' && d.empreinte && f.empreinte ? M.ressemblance(d.empreinte, f.empreinte) : null;
  if (f.genre === 'etiquette') { for (const k of CHAMPS) if (!d[k].main && (d.genre !== 'etiquette' || (!d[k].sur && f[k].sur))) d[k] = f[k]; d.genre = 'etiquette'; }
  if (!d.calibre.main && f.calibre.sur) { d.calibre = f.calibre; d.arme = f.arme; } d.dist = f.dist;
  for (const p of PARTIES) if (f[p].lu) d[p] = f[p]; else if (d[p].defaut && !d[p].lu) d[p] = vierge();
  Object.assign(d, { fin: f.fin, suite: f, lien: preuve, verifie: false });
}
/* Mauvaise feuille : celle d'avant redevient en attente, celle d'après est de nouveau à relier. */
function delier(d) {
  const a = d.avant, f = d.suite; if (!a) return;
  for (const k of CHAMPS) if (!d[k].main) d[k] = a.champs[k];
  if (!d.calibre.main) { d.calibre = a.calibre; d.arme = a.arme; }
  Object.assign(d, { to: a.to, tc: a.tc, genre: a.genre, dist: a.dist, fin: a.fin, suite: a.suite, lien: a.lien, avant: a.avant, accord: a.accord, verifie: false });
  f.aRelier = true; f.seance = d.seance; E.fiches.push(f); Promise.all([relireEncre(f), relireEncre(d)]).then(T.dessiner); T.suivreTel(d.id, { etape: 'lien', id: f.id }); aller('tir/' + f.id); T.dessiner();
}
/* Si la fenêtre ou un téléphone montrait la feuille f, il montre maintenant la ligne g. */
function conclure(f, g, message) { T.suivreTel(f.id, { etape: 'fiche', id: g.id, message }); if (E.lieu.ecran === 'tir' && E.lieu.id === f.id && g !== f) aller('tir/' + g.id); T.dessiner(); }
function choisir(f, d) { joindre(d, f, 'main'); f.aRelier = false; E.fiches = E.fiches.filter(x => x !== f); E.neuve = d.id; conclure(f, d, 'Reliée à la main'); }
function nouvelle(f) { f.aRelier = false; conclure(f, f, 'Nouvelle ligne, sans feuille d\'avant'); }
/* Des signes imprimés pris pour des résultats : la personne dit que c'est une feuille d'avant le tir. */
function versDepart(f, tel) {
  f.debut = Object.assign(f.fin, { zones: f.fin.zones.filter(([k]) => !PARTIES.includes(k)) }); f.fin = null; f.aRelier = false; f.to = vierge(); f.tc = vierge(); E.fiches = E.fiches.filter(x => x !== f);
  const ici = E.lieu.ecran === 'tir' && E.lieu.id === f.id; ranger(f, seance(f.seance), tel); if (ici) aller('tir/' + (E.neuve || f.id)); T.dessiner();
}
/* Feuilles d'avant possibles pour une feuille à relier ; recalculé seulement si la liste d'attente change. */
function choixDe(f) {
  const L = E.fiches.filter(x => x.seance === f.seance && attend(x)), c = L.map(x => x.id).join();
  if (!f.choix || f.choix.c !== c) { const r = M.correspondance(f, L); f.choix = { c, liste: r.trouve ? [{ d: r.trouve, proche: true }] : r.choix, ecartees: r.trouve ? 0 : r.ecartees }; }
  return f.choix;
}
/* Ce qui prouve que les deux feuilles vont ensemble. true : pareil, false : différent, null : on ne peut pas dire. */
function comparer(f) {
  const a = f.avant && f.avant.champs, b = f.suite, L = []; if (!a || !b) return L;
  const lettres = (k, x) => k === 'nom' || k === 'prenom' ? M.plat(x) : x.replace(/\D/g, ''), pareil = k => lettres(k, a[k].v) === lettres(k, b[k].v);
  // Une lecture incertaine à une ou deux lettres près n'est pas une autre personne : on le dit, sans donner l'alarme
  const proche = k => pareil(k) || (!(a[k].sur && b[k].sur) && M.ecart(lettres(k, a[k].v), lettres(k, b[k].v)) <= Math.max(1, Math.floor(lettres(k, a[k].v).length / 3)));
  if (f.avant.genre === 'etiquette' && b.genre === 'etiquette') for (const [cles, nom, accord] of [[['avs'], 'Numéro AVS', 'identique'], [['prenom', 'nom'], 'Nom et prénom', 'identiques'], [['naissance'], 'Date de naissance', 'identique']]) {
    const K = cles.filter(k => !(a[k].absent && b[k].absent)); if (!K.length) continue; // certaines étiquettes écrivent nom et prénom ensemble
    if (!K.every(k => a[k].v && b[k].v)) L.push([null, `${nom} : pas lu sur les deux feuilles`]);
    else if (K.every(pareil)) L.push([true, `${nom} ${accord}${K[0] === 'avs' && a.avs.code && b.avs.code ? ', lu dans le code de l\'étiquette' : ''}`]);
    else if (K.every(proche) || (K[0] !== 'avs' && M.memeSur({ avs: a.avs }, b, 'avs') && K.every(k => M.ecart(lettres(k, a[k].v), lettres(k, b[k].v)) < 3))) L.push([null, `${nom} : ${K.includes('nom') ? 'une lettre mal lue' : 'un chiffre mal lu'}, à comparer`]);
    else L.push([false, `${nom} : « ${K.map(k => a[k].v).join(' ')} » avant, « ${K.map(k => b[k].v).join(' ')} » après`]);
  } else if (f.accord !== null) { const s = M.seuils(b); L.push(f.accord >= s.pareil ? [true, 'Même écriture, au même endroit de la feuille'] : f.accord < s.autre ? [false, 'Les deux écritures ne se superposent pas'] : [null, 'Écritures proches, à comparer à l\'œil']); }
  else L.push([null, 'Une étiquette d\'un côté, un nom à la main de l\'autre']);
  if (f.avant.dist !== b.dist) L.push([false, `Feuille ${f.avant.dist} m avant, ${b.dist} m après`]);
  if (f.avant.arme && b.arme && f.avant.arme !== b.arme) L.push([false, `${ARMES[f.avant.arme]} coché avant, ${ARMES[b.arme]} après`]);
  return L;
}
const changer = (f, p) => { Object.assign(f, p); if (!prix(f)) f.paie = ''; T.dessiner(); };
/* Obligatoire et répétition s'excluent : la répétition se paie. */
function programmer(f, k) {
  if (k === 'to') { f.to.fait = f.rep || !f.to.fait; f.rep = false; } else if (k === 'rep') { f.to.fait = !f.rep || !f.to.fait; f.rep = f.to.fait; } else f.tc.fait = !f.tc.fait;
  f.to.defaut = f.tc.defaut = false; changer(f, {});
}
function verdict(f) {
  const q = f.to, r = M.PROGRAMMES[cle(f, 'to')]; if (!q.fait || !q.lu || q.total === null || !q.sur) return null;
  const zeros = q.coups.filter(c => c === 0).length, ok = q.total >= r.minimum && zeros <= 3;
  return { ok, t: ok ? `Tir obligatoire réussi : ${q.total} points, il en faut ${r.minimum}.` : q.total < r.minimum ? `Tir obligatoire à refaire : ${q.total} points, il en faut ${r.minimum}.` : `Tir obligatoire à refaire : ${zeros} zéros, 3 au maximum.` };
}
const meme = f => choixDe(f).liste.some(x => M.memeSur(x.d, f, 'avs'));
const motif = f => meme(f) && !choixDe(f).liste.some(x => x.papier) ? `Une feuille d'avant au nom de ${nomDe(f)} attend un résultat. Est-ce la bonne ?` : choixDe(f).liste.some(x => x.papier) ? `${nomDe(f)} a une feuille d'avant, mais pour une autre distance.` : f.genre === 'etiquette' ? `Aucune feuille d'avant en attente au nom de ${nomDe(f)}.` : f.genre === 'manuscrit' ? 'Le nom est écrit à la main : à toi de choisir sa feuille d\'avant.' : 'Cette feuille n\'a pas de nom : à toi de choisir sa feuille d\'avant.';

/* ---------- Sur le disque ---------- */
/* Une séance = un fichier. Les images et l'encre sont à côté ; ici, seulement ce qui peut changer. */
const Z = z => z && [z.x0, z.y0, z.x1, z.y1].map(v => Math.round(v * 10) / 10).concat(z.pente ? [Math.round(z.pente * 1e4) / 1e4] : []), dZ = z => z && { x0: z[0], y0: z[1], x1: z[2], y1: z[3], ...(z[4] ? { pente: z[4] } : {}) };
/* L'heure du dernier changement de chaque ligne, « m » : entre deux copies, on sait laquelle est la plus récente. */
const connus = new Map(), brut = x => JSON.stringify({ ...x, m: undefined });
function dater(o, x) { const t = brut(x), a = connus.get(o.id); if (a !== t) { if (!muet && (a !== undefined || !o.m)) o.m = Date.now(); connus.set(o.id, t); } return o.m ? `${t.slice(0, -1)},"m":${o.m}}` : t; }
function plier(s) {
  const vues = {}, V = v => { if (!v) return null; vues[v.cle] = { ...v, zones: v.zones.map(([k, z]) => [k, Z(z)]) }; return v.cle; };
  const champ = c => ({ ...c, z: Z(c.z), page: V(c.page) }), prog = q => ({ ...q, z: Z(q.z), zs: q.zs && q.zs.map(Z), page: V(q.page) }), champs = f => Object.fromEntries(CHAMPS.map(k => [k, champ(f[k])]));
  const avant = a => a && { ...a, to: prog(a.to), tc: prog(a.tc), fin: V(a.fin), suite: a.suite && fiche(a.suite), avant: avant(a.avant), champs: champs(a.champs) };
  const fiche = f => ({ ...f, ...champs(f), to: prog(f.to), tc: prog(f.tc), debut: V(f.debut), fin: V(f.fin), suite: f.suite && fiche(f.suite), avant: avant(f.avant), empreinte: undefined, choix: undefined });
  const fiches = E.fiches.filter(f => f.seance === s.id).map(f => dater(f, fiche(f))); return `{"v":1,"seance":${dater(s, s)},"fiches":[${fiches.join()}],"vues":${JSON.stringify(vues)}}`;
}
function deplier(d) {
  const vues = Object.fromEntries(Object.entries(d.vues || {}).map(([k, v]) => [k, { ...v, zones: v.zones.map(([k, z]) => [k, dZ(z)]) }])), V = k => k ? vues[k] || null : null;
  const champ = c => ({ ...c, z: dZ(c.z), page: V(c.page) }), prog = q => ({ ...q, z: dZ(q.z), zs: q.zs && q.zs.map(dZ), page: V(q.page) }), champs = f => Object.fromEntries(CHAMPS.map(k => [k, champ(f[k] || { v: '', sur: true, absent: true })]));
  const avant = a => a && { ...a, to: prog(a.to), tc: prog(a.tc), fin: V(a.fin), suite: a.suite && fiche(a.suite), avant: avant(a.avant), champs: champs(a.champs) };
  const fiche = f => ({ ...f, ...champs(f), to: prog(f.to), tc: prog(f.tc), debut: V(f.debut), fin: V(f.fin), suite: f.suite && fiche(f.suite), avant: avant(f.avant), empreinte: null });
  return { seance: d.seance, fiches: d.fiches.map(fiche) };
}
/* Rend la main quand tout est sur le disque, y compris ce qui était déjà en train de s'écrire */
const ecrits = new Map(), enCours = new Set(); let bientot = 0, muet = true;
function enregistrer() {
  clearTimeout(bientot); bientot = 0; if (muet) return Promise.resolve();
  const suivre = (p, rate) => { const q = p.then(() => { if (E.disque) maj({ disque: false }); }, () => { rate(); if (!E.disque) maj({ disque: true }); }).then(() => enCours.delete(q)); enCours.add(q); };
  const poser = (nom, t) => { if (ecrits.get(nom) === t) return; ecrits.set(nom, t); suivre(pont.ecrire(nom, t), () => ecrits.delete(nom)); };
  for (const s of E.seances) poser(`seances/${s.id}.json`, plier(s));
  for (const nom of [...ecrits.keys()]) { const m = /^seances\/(.+)\.json$/.exec(nom); if (m && !seance(m[1])) { ecrits.delete(nom); suivre(pont.effacer(m[1]), () => ecrits.set(nom, '')); } }
  const lignes = L => L.map(x => dater(x, x)).join(); poser('ventes.json', `{"v":1,"ventes":[${lignes(E.ventes)}]${Object.entries(E.listes).filter(([, L]) => L.length).map(([k, L]) => `,"${k}":[${lignes(L)}]`).join('')}}`); poser('reglages.json', JSON.stringify({ v: 1, active: E.active, tarif: E.tarif, repris: E.repris.length ? E.repris : undefined })); return Promise.all(enCours);
}
const sourdine = f => { muet = true; try { f(); } finally { muet = false; } };
const noter = () => { if (!bientot && !muet) bientot = setTimeout(enregistrer, 350); };
/* L'encre des noms écrits à la main sert à relier : on la relit pour les feuilles qui attendent encore. */
async function relireEncre(f) { if (f.empreinte || !f.encre || !(f.debut || f.fin)) return; try { const r = await fetch(`stand://app/photos/${(f.debut || f.fin).seance}/${f.encre}.enc`); if (r.ok) { f.empreinte = { w: 320, h: 104, d: new Uint8Array(await r.arrayBuffer()) }; f.choix = null; } } catch (e) { /* l'encre manque : on choisira à la main */ } }
/* Les photos dont une ligne a besoin, feuilles déjà reliées comprises */
function clesDe(f, G) { if (!f) return; for (const v of [f.debut, f.fin]) if (v) G.add(v.seance + '/' + v.cle); if (f.encre && (f.debut || f.fin)) G.add((f.debut || f.fin).seance + '/' + f.encre); clesDe(f.suite, G); for (let a = f.avant; a; a = a.avant) { if (a.fin) G.add(a.fin.seance + '/' + a.fin.cle); clesDe(a.suite, G); } }
async function charger() {
  const d = await pont.charger(); for (const s of d.seances) try { const x = deplier(s); E.seances.push(x.seance); E.fiches.push(...x.fiches); } catch (e) { d.alertes.push(`Une séance ne se relit pas : ${e.message}`); }
  E.ventes = d.ventes ? d.ventes.ventes : []; E.listes = listesDe(d.ventes); if (d.reglages && d.reglages.tarif) E.tarif = { ...E.tarif, ...d.reglages.tarif }; if (d.reglages && Array.isArray(d.reglages.repris)) E.repris = d.reglages.repris; const a = d.reglages && seance(d.reglages.active); E.active = a && a.date === jourISO() ? a.id : null;
  const G = new Set(); for (const f of E.fiches) clesDe(f, G); E.seances.forEach(plier); aCote().forEach(v => dater(v, v)); // les heures de changement restent celles du disque
  if (!d.alertes.length) pont.menage([...G]).catch(() => {}); // rien n'est effacé si une liste s'est mal relue
  await Promise.all(E.fiches.filter(f => attend(f) || f.aRelier).map(relireEncre)); muet = false;
  if (d.alertes.length) avis(`Données : ${d.alertes[0]}`, 'Fermer', () => {});
}

Object.assign(T, { E, M, pont, maj, CHAMPS, PARTIES, ARMES, CALIBRES, MENTIONS, vierge, lues, deListe, tire, attend, programme, mentionsDe, age, categorieDe, dernier, cartouches, vendues, prix, prixDe, prixVente, nomDe, cle, doutes, quoi, paire, ficheDe, seance, titreSeance, groupes, ordre, bilan, ventesDu, stockDe, ditEcart, noterStock, dernierCompte, neuf, seanceOuverte, liste, listesDe, aCote,
  aller, arriver, ou, avis, image, Extrait, lire, demarrer, delier, choisir, nouvelle, versDepart, choixDe, comparer, changer, programmer, verdict, motif, meme, relireEncre, charger, enregistrer, noter, plier, deplier, dater, brut, connus, clesDe, sourdine });
})();
