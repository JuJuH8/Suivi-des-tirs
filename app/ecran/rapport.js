/* Les rapports : tout ce qui s'est passé entre deux dates, ou pendant une séance, ligne par ligne, puis le classeur Excel.
   Les totaux du classeur sont des formules : corriger une ligne dans Excel corrige le résumé. */
(() => {
'use strict';
const T = self.Tell, { E, M, TO, TC, PAIES, ARMES, CALIBRES, MOIS, enDate, jourISO, dateLongue, pl, chf, attend, doutes, verdict, prixDe, prixVente, titreSeance, seance, bilan, deListe, nomDe, mentionsDe, age, categorieDe, stockDe, ventesDu, nomApp, societe } = T, C = self.Couleurs;
const LIBRE = 'Vente de munitions', moment = f => (f.debut || f.fin || f).heure, somme = (L, f) => L.reduce((a, x) => a + f(x), 0);
const ESSAIS = 'Coups d\'essai', REPETITION = 'Répétition', PAIEMENT = { ...PAIES, '': 'À encaisser', flou: 'Non noté' }; // une liste ne dit pas toujours comment c'est payé
const enLettres = s => { const d = enDate(s); return `${d.getDate() === 1 ? '1er' : d.getDate()} ${MOIS[d.getMonth()]} ${d.getFullYear()}`; };

/* Les années où il s'est passé quelque chose, la plus récente d'abord, et les deux dates extrêmes */
function bornes() { const D = [...E.seances.filter(s => !s.essai), ...T.aCote()].map(x => x.date).filter(Boolean).sort(); const A = [...new Set(D.map(d => d.slice(0, 4)))].reverse(); return { annees: A.length ? A : [jourISO().slice(0, 4)], min: D[0] || jourISO(), max: D[D.length - 1] || jourISO() }; }

/* « jour » : une seule séance, avec les ventes de munitions de la même date */
function releve({ du, au, essai, jour }) {
  if (jour) du = au = jour.date;
  const dedans = x => x.date >= du && x.date <= au, parDate = (a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0, prises = jour ? [jour] : E.seances.filter(dedans), S = prises.filter(s => jour || essai || !s.essai).sort(parDate), rang = new Map(S.map((s, i) => [s.id, i + 1]));
  const F = E.fiches.filter(f => rang.has(f.seance)).sort((a, b) => rang.get(a.seance) - rang.get(b.seance) || moment(a) - moment(b)), L = F.filter(f => !f.aRelier);
  const tirs = L.map(f => {
    const v = verdict(f), pts = q => q.fait && q.lu && q.total !== null ? q.total : null, nom = f.genre === 'etiquette' || f.nom.v ? f.nom.v || f.prenom.v || 'Nom à compléter' : nomDe(f), liste = deListe(f);
    const qui = liste ? '' : f.avs.sur && f.avs.v ? f.avs.v : f.genre === 'etiquette' && f.nom.v ? [f.nom.v, f.prenom.v, f.naissance.v].join() : f.id; // un nom écrit à la main compte pour une personne
    return { seance: rang.get(f.seance), date: seance(f.seance).date, nom, prenom: f.nom.v ? f.prenom.v : '', avs: f.avs.v, naissance: f.naissance.v, sexe: f.sexe || '', cat: categorieDe(f), mentions: mentionsDe(f).replace(/mention /gi, '').replace(/^./, c => c.toUpperCase()), prog: '', to: pts(f.to), tc: pts(f.tc), resultat: v ? (v.ok ? 'Réussi' : 'À refaire') : '',
      arme: ARMES[f.arme] || '', dist: +f.dist || null, cal: f.calibre.v, obl: f.to.fait && !f.rep ? TO : 0, camp: f.tc.fait ? TC : 0, rep: f.to.fait && f.rep ? TO : 0, essais: f.essais, etat: liste ? 'Sans feuille' : attend(f) ? 'Sans résultat' : doutes(f).length ? 'À vérifier' : f.verifie ? 'Contrôlé' : '', liste, qui, anonyme: qui === f.id };
  }); for (const t of tirs) t.prog = nomProg(t);
  const ventes = []; L.forEach((f, i) => { const base = { tir: i, seance: tirs[i].seance, date: tirs[i].date, nom: [tirs[i].prenom, tirs[i].nom].filter(Boolean).join(' '), cal: f.calibre.v, pu: prixDe(seance(f.seance)), paie: f.paie || (deListe(f) ? 'flou' : ''), note: '' }; if (f.essais) ventes.push({ ...base, quoi: ESSAIS, n: f.essais }); if (f.rep && f.to.fait) ventes.push({ ...base, quoi: REPETITION, n: TO }); });
  for (const v of (jour ? ventesDu(jour) : E.ventes.filter(dedans)).sort(parDate)) ventes.push({ tir: null, seance: null, date: v.date, quoi: LIBRE, nom: v.nom || '', cal: v.cal, n: v.n, pu: prixVente(v), paie: v.paie, note: v.note || '' });
  const stock = S.flatMap((s, i) => s.stock || T.enStock ? stockDe(s).filter(x => x.suivi).map(x => ({ seance: i + 1, date: s.date, libres: ventesDu(s).length > 0, ...x })) : []);
  return chiffrer({ du, au, jour, seances: S.map((s, i) => ({ n: i + 1, date: s.date, titre: titreSeance(s), note: s.note || '', ...bilan(s) })), tirs, ventes, stock, montre: { to: true, tc: true, essais: true, stock: true }, absents: [], aRelier: F.length - L.length, essai: prises.some(s => s.essai), avecEssai: S.some(s => s.essai) });
}
const nomProg = t => [t.obl ? 'Obligatoire' : t.rep && REPETITION, t.camp && (t.obl || t.rep ? 'campagne' : 'Campagne')].filter(Boolean).join(' et ') || (t.liste ? ESSAIS : '');
/* Les nombres d'un relevé, toujours tirés de ses lignes */
function chiffrer(r) {
  const { tirs, ventes } = r, paye = k => somme(ventes.filter(v => v.paie === k), v => v.n * v.pu), libres = ventes.filter(v => v.quoi === LIBRE), etat = e => tirs.filter(t => t.etat === e).length;
  return Object.assign(r, { libres: libres.length, nombre: tirs.filter(t => t.prog !== ESSAIS).length, liste: tirs.filter(t => t.liste).length, personnes: new Set(tirs.map(t => t.qui).filter(Boolean)).size, anonymes: tirs.filter(t => t.anonyme).length, cartouches: somme(tirs, t => t.obl + t.camp + t.rep + t.essais) + somme(libres, v => v.n), cash: paye('cash'), twint: paye('twint'), offert: paye('offert'), du_: paye(''), flou: paye('flou'), attend: etat('Sans résultat'), doutes: etat('À vérifier') });
}
/* Ce qu'un relevé contient, donc ce qu'on peut y choisir */
const parties = r => ({ to: r.tirs.some(t => t.obl || t.rep), tc: r.tirs.some(t => t.camp), essais: r.ventes.length > 0, stock: r.stock.length > 0 });
/* Pour un bilan du jour : ne garder que les parties choisies. Les coups d'essai et leur argent suivent leur tir ; sans aucun programme choisi, ils y sont tous.
   Ce qui reste dehors est compté : l'écran et le fichier le disent. Le stock, lui, compte toujours toute la journée. */
function garder(r, choix) {
  const a = parties(r), m = Object.fromEntries(Object.keys(a).map(k => [k, a[k] && !!choix[k]])), tout = m.to === a.to && m.tc === a.tc, seuls = !tout && !m.to && !m.tc, tirs = [], ventes = [];
  const dedans = t => seuls || tout || (m.to && t.obl + t.rep > 0) || (m.tc && t.camp > 0), sans = t => !t.obl && !t.rep && !t.camp; let feuilles = 0;
  for (const t of r.tirs) {
    const x = { ...t, ...(m.to ? {} : { obl: 0, rep: 0, to: null, resultat: '' }), ...(m.tc ? {} : { camp: 0, tc: null }), ...(m.essais ? {} : { essais: 0 }) }; x.prog = nomProg(x);
    if (!seuls && dedans(t) && (!sans(t) || !t.liste || x.essais)) tirs.push(x); else if (sans(t) && !t.liste) feuilles++; // une feuille dont le programme n'est pas encore choisi
  }
  for (const v of r.ventes) if (m.essais && (v.quoi === REPETITION ? m.to || seuls : v.quoi === LIBRE ? tout || seuls : dedans(r.tirs[v.tir]))) ventes.push(v);
  const o = chiffrer({ ...r, tirs, ventes, stock: m.stock ? r.stock : [], montre: m }), hors = r.ventes.filter(v => !ventes.includes(v)), n = (L, k) => L.filter(t => t[k]).length, moins = k => n(r.tirs, k) - n(tirs, k), essais = somme(hors.filter(v => v.quoi === ESSAIS), v => v.n), valeur = somme(hors.filter(v => v.paie !== 'offert'), v => v.n * v.pu);
  o.absents = [[moins('obl'), 'tir obligatoire', 'tirs obligatoires'], [moins('rep'), 'répétition'], [moins('camp'), 'tir en campagne', 'tirs en campagne'], [feuilles, 'feuille sans programme', 'feuilles sans programme'], [essais, 'coup d\'essai', 'coups d\'essai'], [hors.filter(v => v.quoi === LIBRE).length, 'vente de munitions', 'ventes de munitions']].filter(x => x[0]).map(x => pl(...x)); o.dehors = valeur;
  o.nom = !o.absents.length ? '' : seuls ? (m.essais ? 'coups d\'essai et caisse' : 'stock de munitions') : a.to && !m.to ? 'tirs en campagne seulement' : a.tc && !m.tc ? 'tirs obligatoires seulement' : 'sans les coups d\'essai'; return o;
}
const enListe = L => L.length > 1 ? `${L.slice(0, -1).join(', ')} et ${L[L.length - 1]}` : L[0] || '';
const manque = r => r.absents.length ? `${enListe(r.absents)}${r.dehors ? `, soit ${chf(r.dehors)} CHF de ventes` : ''}` : '';
/* Ce qu'il vaut mieux régler avant de rendre le rapport */
const reserves = r => [r.aRelier && `${pl(r.aRelier, 'feuille')} encore à relier : ${r.aRelier > 1 ? 'elles ne sont pas comptées' : 'elle n\'est pas comptée'}.`, r.attend && `${pl(r.attend, 'tir')} sans résultat.`, r.doutes && `${pl(r.doutes, 'tir')} avec une valeur à vérifier.`, r.du_ && `${T.chf(r.du_)} CHF encore à encaisser.`, r.flou && `${T.chf(r.flou)} CHF sans mode de paiement noté.`].filter(Boolean);
const annee = r => r.du.slice(0, 4) === r.au.slice(0, 4) && r.du.endsWith('-01-01') && r.au.endsWith('-12-31') ? r.du.slice(0, 4) : '', nomPeriode = r => annee(r) || `du ${r.du} au ${r.au}`;

/* ---------- Le classeur ---------- */
let charge = null; const outil = () => charge || (charge = new Promise((ok, non) => { const s = document.createElement('script'); s.src = '../vendor/exceljs.min.js'; s.onload = () => ok(self.ExcelJS); s.onerror = () => { charge = null; non(new Error('exceljs')); }; document.head.appendChild(s); }));
const lettre = i => i > 25 ? lettre(Math.floor(i / 26) - 1) + lettre(i % 26) : String.fromCharCode(65 + i), argb = h => ({ argb: 'FF' + h.slice(1).toUpperCase() });
const jourExcel = s => { const [a, m, j] = s.split('-').map(Number); return new Date(Date.UTC(a, m - 1, j)); }, naissance = s => { const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(s || ''); return m ? new Date(Date.UTC(+m[3], m[2] - 1, +m[1])) : s || null; };
const police = o => ({ name: 'Calibri', size: 11, ...o });
const FRANCS = '#,##0.00', JOUR = 'dd.mm.yyyy', ENTIER = '#,##0;-#,##0;;@', ECART = '+#,##0;-#,##0;"Juste"'; // un zéro reste vide : les lignes se lisent mieux

/* Le même classeur pour une période et pour une séance (« r.jour »). « r.montre » dit ce qui y figure : tirs obligatoires, campagne, coups d'essai et caisse, stock. */
async function classeur(r, avs) {
  const X = await outil(), w = new X.Workbook(), j = C.jetons(societe.logo ? { ...societe.couleurs, sombre: societe.couleurs.sombre || '#1b1b1b' } : C.DEFAUT), nuit = argb(j.nuit), marque = argb(j.clair.marque), clair = argb(j.clair.creux), nom = nomApp(), m = r.montre, J = !!r.jour, leJour = J && dateLongue(r.du).toLowerCase();
  const titre = J ? `Bilan du ${leJour}${r.nom ? `, ${r.nom}` : ''}` : annee(r) ? `Tirs et ventes ${annee(r)}` : `Tirs et ventes, du ${enLettres(r.du)} au ${enLettres(r.au)}`;
  w.creator = nom; w.title = titre; w.created = new Date();
  const page = (s, paysage) => { s.pageSetup = { paperSize: 9, orientation: paysage ? 'landscape' : 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, horizontalCentered: true, margins: { left: .5, right: .5, top: .75, bottom: .65, header: .3, footer: .3 } }; s.headerFooter = { oddHeader: `&L${nom.replace(/&/g, '&&')}&R${titre}`, oddFooter: '&L&A&RPage &P sur &N' }; };
  const tete = c => { c.font = police({ bold: true, color: { argb: 'FFFFFFFF' } }); c.fill = { type: 'pattern', pattern: 'solid', fgColor: nuit }; c.border = { bottom: { style: 'medium', color: marque } }; c.alignment = { vertical: 'middle', wrapText: true, horizontal: c.alignment && c.alignment.horizontal, indent: c.alignment && c.alignment.indent }; };
  const cote = (k, f) => k === 'seance' ? { horizontal: 'center' } : f && f !== JOUR ? { horizontal: 'right' } : { horizontal: 'left', indent: 1, wrapText: k === 'note' }; // un texte ne colle pas au nombre d'avant
  /* Une feuille de lignes : colonnes [clé, titre, largeur, format], filtre, titres figés. Rend l'adresse de chaque colonne. */
  function lignes(nomFeuille, cols, L) {
    const s = w.getWorksheet(nomFeuille), A = Object.fromEntries(cols.map(([k], i) => [k, lettre(i)])); s.columns = cols.map(([key, , width, numFmt]) => ({ key, width, style: { font: police(), ...(numFmt ? { numFmt } : {}), alignment: { vertical: 'top', ...cote(key, numFmt) } } }));
    cols.forEach(([k, t, , f], i) => { const c = s.getCell(1, i + 1); c.value = t; c.numFmt = 'General'; c.alignment = cote(k, f); tete(c); }); s.getRow(1).height = 32;
    L.forEach((x, i) => { const n = s.addRow(cols.map(([k, , , , f]) => f ? f(x, i + 2, A) : x[k] === '' || x[k] === undefined ? null : x[k])); if (i % 2) n.eachCell({ includeEmpty: true }, c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: clair }; }); });
    s.autoFilter = { from: { row: 1, column: 1 }, to: { row: Math.max(1, L.length + 1), column: cols.length } }; page(s, true); s.pageSetup.printTitlesRow = '1:1'; return { s, A };
  }
  const calcul = (formula, result) => ({ formula, result }), si = (oui, ...L) => oui ? L : [], NON = 'Non notée', P = r.tirs.filter(t => t.obl || t.camp), parAge = P.some(t => t.cat), parSexe = P.some(t => t.sexe), distingues = r.tirs.some(t => t.mentions), utile = k => !J || r.tirs.some(t => t[k]); // un bilan du jour n'a pas de colonne vide
  const resume = w.addWorksheet(J ? 'Bilan' : 'Résumé', { views: [{ showGridLines: false }] }); for (const n of [...si(!J, 'Séances'), ...si(!J || r.tirs.length, 'Tirs'), ...si(!J || r.ventes.length, 'Ventes'), ...si(!J && r.stock.length, 'Stock')]) w.addWorksheet(n, { views: [{ state: 'frozen', ySplit: 1, showGridLines: false }] });
  const mun = [...si(m.to && utile('obl'), ['obl', 'Cart. obligatoire', 12, ENTIER]), ...si(m.tc, ['camp', 'Cart. campagne', 12, ENTIER]), ...si(m.to && utile('rep'), ['rep', 'Cart. répétition', 12, ENTIER]), ...si(m.essais && utile('essais'), ['essais', 'Coups d\'essai', 10, ENTIER])], cart = x => somme(mun, c => x[c[0]]);
  const tirs = !w.getWorksheet('Tirs') ? {} : lignes('Tirs', [...si(!J, ['seance', 'Séance', 8, '0'], ['date', 'Date', 12, JOUR, x => jourExcel(x.date)]), ['nom', 'Nom', 22], ...si(utile('prenom'), ['prenom', 'Prénom', 18]), ...si(parSexe, ['sexe', 'H / F', 7]), ...si(parAge, ['cat', 'Catégorie', 11, '', x => x.cat || (x.obl || x.camp ? NON : null)]), ...(avs ? [['avs', 'N° AVS', 18], ['naissance', 'Né(e) le', 12, JOUR, x => naissance(x.naissance)]] : []), ...si(!J || new Set(r.tirs.map(t => t.prog)).size > 1, ['prog', 'Programme', 21]),
    ...si(!J || r.tirs.some(t => t.to !== null), ['to', 'Points obligatoire', 12, '0']), ...si(utile('resultat'), ['resultat', 'Résultat obligatoire', 13]), ...si(!J || r.tirs.some(t => t.tc !== null), ['tc', 'Points campagne', 12, '0']), ...si(distingues, ['mentions', 'Mentions', 30]), ...si(utile('arme'), ['arme', 'Arme', 12]), ['dist', 'Distance', 10, '0" m"'], ['cal', 'Calibre', 9],
    ...mun, ...si(mun.length > 1, ['total', 'Cartouches', 12, '0', (x, n, A) => calcul(`SUM(${A[mun[0][0]]}${n}:${A[mun[mun.length - 1][0]]}${n})`, cart(x))]), ...si(!J || r.tirs.some(t => t.etat && !t.liste), ['etat', 'État', 15])], r.tirs).A;
  const encaisse = v => PAIES[v.paie] && v.paie !== 'offert' ? v.n * v.pu / 100 : 0;
  const V = !w.getWorksheet('Ventes') ? {} : lignes('Ventes', [...si(!J, ['date', 'Date', 12, JOUR, x => jourExcel(x.date)]), ['quoi', 'Vente', 21], ['nom', 'Nom', 28], ['cal', 'Calibre', 9], ['n', 'Cartouches', 12, '0'], ['pu', 'Prix', 9, FRANCS, x => x.pu / 100], ['valeur', 'Valeur', 11, FRANCS, (x, n, A) => calcul(`${A.n}${n}*${A.pu}${n}`, x.n * x.pu / 100)], ['paie', 'Paiement', 13, '', x => PAIEMENT[x.paie]], ['recu', 'Encaissé', 11, FRANCS, (x, n, A) => calcul(`IF(OR(${A.paie}${n}="Cash",${A.paie}${n}="Twint"),${A.valeur}${n},0)`, encaisse(x))], ...si(!J, ['seance', 'Séance', 9, '0']), ...si(!J || r.ventes.some(v => v.note), ['note', 'Commentaire', 34])], r.ventes).A;
  const ref = (f, k) => `${f}!$${k}:$${k}`, tot = (L, f) => somme(L, f), note = r.seances.some(s => s.note), flou = r.ventes.some(v => v.paie === 'flou'), parSeance = (F, A, k, n, cond = '') => `SUMIFS(${ref(F, A[k])},${ref(F, A.seance)},$A${n}${cond})`;
  if (!J) lignes('Séances', [['seance', 'Séance', 8, '0', x => x.n], ['date', 'Date', 12, JOUR, x => jourExcel(x.date)], ['titre', 'Programme', 24], ...si(r.personnes, ['personnes', 'Tireurs', 10, '0', x => x.liste ? null : x.personnes]), ['tirs', 'Tirs', 8, '0', (x, n) => calcul(`COUNTIFS(${ref('Tirs', tirs.seance)},$A${n},${ref('Tirs', tirs.prog)},"<>${ESSAIS}")`, x.tirs - x.aRelier)],
    ...CALIBRES.map(k => ['c' + k, 'Cart. ' + k, 11, '0', (x, n) => calcul(parSeance('Tirs', tirs, 'total', n, `,${ref('Tirs', tirs.cal)},"${k}"`), x.c[k])]), ...[['cash', 'Cash'], ['twint', 'Twint'], ['offert', 'Offert'], ['du', 'À encaisser'], ...si(flou, ['flou', 'Non noté'])].map(([k, t]) => [k, t, 11, FRANCS, (x, n) => calcul(parSeance('Ventes', V, 'valeur', n, `,${ref('Ventes', V.paie)},"${t}"`), x[k] / 100)]), ...si(note, ['note', 'Commentaire', 44])], r.seances);
  /* Le stock de chaque séance : les sorties viennent des feuilles Tirs et Ventes ; ce qui n'a pas été noté reste vide */
  const reste = (a, b) => `IF(AND(ISNUMBER(${a}),ISNUMBER(${b})),${a}-${b},"")`, vide = v => v === null ? '' : v;
  if (!J && r.stock.length) lignes('Stock', [['seance', 'Séance', 8, '0'], ['date', 'Date', 12, JOUR, x => jourExcel(x.date)], ['cal', 'Calibre', 10], ['depart', 'Au départ', 12, '0'], ['sorties', 'Sorties', 12, '0', (x, n, A) => calcul(`SUMIFS(${ref('Tirs', tirs.total)},${ref('Tirs', tirs.seance)},${A.seance}${n},${ref('Tirs', tirs.cal)},${A.cal}${n})${x.libres ? `+SUMIFS(${ref('Ventes', V.n)},${ref('Ventes', V.quoi)},"${LIBRE}",${ref('Ventes', V.date)},${A.date}${n},${ref('Ventes', V.cal)},${A.cal}${n})` : ''}`, x.sorties)], ['attendu', 'Devrait rester', 12, '0', (x, n, A) => calcul(reste(A.depart + n, A.sorties + n), vide(x.attendu))], ['compte', 'Compté à la fin', 12, '0'], ['ecart', 'Écart', 12, ECART, (x, n, A) => calcul(reste(A.compte + n, A.attendu + n), vide(x.ecart))]], r.stock);

  /* Le résumé, sur une page */
  const s = resume; s.columns = [{ width: 38 }, ...Array(4).fill({ width: 14 })]; page(s, false); s.pageSetup.fitToHeight = 1; let n = 1;
  const ecrire = (v, o = {}) => { const c = s.getCell(n, 1); c.value = v; c.font = police(); Object.assign(c, o); return c; };
  /* Un texte sur toute la largeur, à la hauteur qu'il lui faut */
  const paragraphe = (t, o = {}) => { s.mergeCells(n, 1, n, 5); ecrire(t, { alignment: { wrapText: true, vertical: 'top' }, ...o }); s.getRow(n).height = 15.5 * Math.ceil(t.length / (o.fill ? 96 : 106)) + (o.fill ? 5 : 0); n++; };
  ecrire(nom, { font: police({ bold: true, size: 20 }) }); s.getRow(n).height = 30; n++; ecrire(J ? `Bilan du ${leJour}` : 'Tirs et ventes de munitions', { font: police({ size: 14 }) }); s.getRow(n).height = 21; n++; ecrire(J ? (r.nom ? r.nom.replace(/^./, c => c.toUpperCase()) : titreSeance(r.jour)) : `Du ${enLettres(r.du)} au ${enLettres(r.au)}`, { font: police({ bold: true }) }); n++; ecrire(`Établi le ${enLettres(jourISO())}`, { font: police({ color: argb('#5c5c5c') }) }); n += 2;
  if (societe.logo && !societe.plaque.clair) try { const o = await (await fetch(`../societe/logo-petit.png?v=${societe.v}`)).arrayBuffer(), h = 84, l = Math.min(190, h * societe.ratio); s.addImage(w.addImage({ buffer: o, extension: 'png' }), { tl: { col: 5 - l / 103, row: .15 }, ext: { width: l, height: l / societe.ratio }, editAs: 'absolute' }); } catch (e) { /* le rapport se passe du logo */ }
  if (J && r.absents.length) { n++; paragraphe(`Ce bilan ne montre pas tout. N'y figurent pas : ${manque(r)}.`, { font: police({ bold: true, color: argb(j.clair.sursignal) }), fill: { type: 'pattern', pattern: 'solid', fgColor: argb(j.clair.signal) }, alignment: { wrapText: true, vertical: 'middle', indent: 1 } }); n++; }
  if (J && r.jour.note) { if (!r.absents.length) n++; paragraphe(r.jour.note); n++; }
  const bandeau = (titres) => { titres.forEach((t, i) => { const c = s.getCell(n, i + 1); c.value = t; c.alignment = { horizontal: i ? 'right' : 'left' }; tete(c); }); s.getRow(n).height = 22; n++; };
  const rang = (t, L, { fmt = '0', gras, retrait } = {}) => { const a = s.getCell(n, 1); a.value = t; if (retrait) a.alignment = { indent: 1 }; L.forEach((v, i) => { const c = s.getCell(n, i + 2); c.value = v; c.numFmt = fmt; }); for (let i = 1; i <= L.length + 1; i++) { const c = s.getCell(n, i); c.font = police({ bold: !!gras }); c.border = { bottom: { style: gras ? 'thin' : 'hair', color: argb(gras ? j.nuit : j.clair.filet) } }; if (gras) c.fill = { type: 'pattern', pattern: 'solid', fgColor: clair }; } return n++; };
  const compte = (k, c) => `COUNTIF(${ref('Tirs', tirs[k])},${c})`, combien = (t, k) => rang(t, [calcul(compte(k, '">0"'), r.tirs.filter(t => t[k]).length)]);
  if (!J || r.tirs.length) {
    bandeau(['Participation', '']); if (!J) rang('Séances de tir', [calcul(`COUNT(${ref('Séances', 'A')})`, r.seances.length)]); if (r.personnes) rang('Tireurs différents', [r.personnes]); if (tirs.obl) combien('Tirs obligatoires', 'obl'); if (tirs.rep) combien('Répétitions', 'rep');
    if (tirs.resultat && (!r.liste || r.tirs.some(t => t.resultat))) rang('Obligatoires réussis, répétitions comprises', [calcul(compte('resultat', '"Réussi"'), r.tirs.filter(t => t.resultat === 'Réussi').length)]); if (tirs.camp) combien('Tirs en campagne', 'camp'); n++;
  }
  if (parAge || parSexe) {
    const Q = [['obl', 'Obligatoire'], ['camp', 'Campagne']].filter(([k]) => tirs[k]); bandeau(['Participants', ...Q.map(q => q[1])]); const deux = (t, k, v) => rang(t, Q.map(([p]) => calcul(`COUNTIFS(${ref('Tirs', tirs[p])},">0",${ref('Tirs', tirs[k])},"${v}")`, P.filter(x => x[p] && (x[k] || NON) === v).length)));
    if (parAge) { const a = n; for (const [k] of [...M.CATEGORIES, [NON]]) if (P.some(x => (x.cat || NON) === k)) deux(age(k) || 'Catégorie non notée', 'cat', k); const z = n - 1; rang('Total', Q.map(([p], i) => { const c = lettre(i + 1); return calcul(`SUM(${c}${a}:${c}${z})`, P.filter(x => x[p]).length); }), { gras: true }); }
    if (parSexe) { deux('Hommes', 'sexe', 'H'); deux('Femmes', 'sexe', 'F'); } n++;
  }
  if (distingues) { bandeau(['Mentions et distinctions', '']); for (const t of Object.values(T.MENTIONS)) { const mot = t.replace('Mention ', '').toLowerCase(); rang(t, [calcul(compte('mentions', `"*${mot}*"`), r.tirs.filter(x => x.mentions.toLowerCase().includes(mot)).length)]); } n++; }
  const parCal = (t, k, o) => rang(t, [...CALIBRES.map(c => calcul(`SUMIFS(${ref('Tirs', tirs[k])},${ref('Tirs', tirs.cal)},"${c}")`, tot(r.tirs.filter(x => x.cal === c), x => x[k]))), calcul(`SUM(B${n}:D${n})`, tot(r.tirs, x => x[k]))], { fmt: '#,##0', ...o });
  const addition = (t, a, f) => rang(t, [...[...CALIBRES, null].map((c, i) => calcul(a(lettre(i + 1)), f(c)))], { fmt: '#,##0', gras: true }), T1 = c => r.tirs.filter(x => !c || x.cal === c), vendu = (quoi, c) => r.ventes.filter(x => x.quoi === quoi && (!c || x.cal === c)), L1 = c => vendu(LIBRE, c);
  const parVente = (t, quoi) => rang(t, [...CALIBRES.map(c => calcul(`SUMIFS(${ref('Ventes', V.n)},${ref('Ventes', V.quoi)},"${quoi}",${ref('Ventes', V.cal)},"${c}")`, tot(vendu(quoi, c), x => x.n))), calcul(`SUM(B${n}:D${n})`, tot(vendu(quoi), x => x.n))], { fmt: '#,##0' });
  let sortie = 0; // la ligne qui additionne toutes les cartouches du jour
  if (!J) {
    bandeau(['Cartouches', ...CALIBRES, 'Total']);
    const o1 = parCal('Tir obligatoire', 'obl'); parCal('Tir en campagne', 'camp'); const g = addition('Pour les programmes', c => `SUM(${c}${o1}:${c}${o1 + 1})`, c => tot(T1(c), x => x.obl + x.camp));
    const e1 = parCal('Coups d\'essai', 'essais'); parCal('Répétitions', 'rep'); parVente('Ventes de munitions', LIBRE);
    const v1 = addition('Vendues', c => `SUM(${c}${e1}:${c}${e1 + 2})`, c => tot(T1(c), x => x.essais + x.rep) + tot(L1(c), x => x.n)); addition('Total', c => `${c}${g}+${c}${v1}`, c => tot(T1(c), x => x.obl + x.camp + x.essais + x.rep) + tot(L1(c), x => x.n)); n++;
  } else if (r.tirs.length || r.ventes.length) {
    bandeau(['Cartouches', ...CALIBRES, 'Total']); const o1 = n;
    if (tirs.obl) parCal('Tir obligatoire', 'obl'); if (tirs.camp) parCal('Tir en campagne', 'camp'); if (tirs.rep) parCal('Répétitions', 'rep'); else if (vendu(REPETITION).length) parVente('Répétitions', REPETITION); if (tirs.essais) parCal('Coups d\'essai', 'essais'); else if (vendu(ESSAIS).length) parVente('Coups d\'essai', ESSAIS); if (r.libres) parVente('Ventes de munitions', LIBRE);
    sortie = n - 1 > o1 ? addition('Total', c => `SUM(${c}${o1}:${c}${n - 1})`, c => tot(T1(c), cart) + tot(r.ventes.filter(v => (!c || v.cal === c) && (v.quoi === LIBRE || !tirs[v.quoi === ESSAIS ? 'essais' : 'rep'])), v => v.n)) : o1; n++;
  }
  if (!J || r.ventes.length) {
    const deux = !J || r.libres > 0; bandeau(['Caisse, en francs', ...(deux ? ['Aux tirs', 'Ventes', 'Total'] : [''])]);
    const argent = (t, k) => { const f = l => tot(r.ventes.filter(x => x.paie === k && (x.quoi === LIBRE) === l), x => x.n * x.pu) / 100, cond = signe => `SUMIFS(${ref('Ventes', V.valeur)},${ref('Ventes', V.paie)},"${t}",${ref('Ventes', V.quoi)},"${signe}${LIBRE}")`; return rang(t, [calcul(cond('<>'), f(false)), ...si(deux, calcul(cond(''), f(true)), calcul(`SUM(B${n}:C${n})`, f(false) + f(true)))], { fmt: FRANCS }); };
    const c1 = argent('Cash', 'cash'), paye = k => !J || r.ventes.some(v => v.paie === k); argent('Twint', 'twint'); const recu = l => tot(r.ventes.filter(x => l === null || (x.quoi === LIBRE) === l), encaisse); rang('Encaissé', (deux ? [false, true, null] : [false]).map((l, i) => { const c = lettre(i + 1); return calcul(`SUM(${c}${c1}:${c}${c1 + 1})`, recu(l)); }), { fmt: FRANCS, gras: true }); if (paye('offert')) argent('Offert', 'offert'); if (paye('')) argent('À encaisser', ''); if (flou) argent('Non noté', 'flou'); n++;
  }
  /* Le stock du jour, sous les cartouches et dans les mêmes colonnes. Quand le bilan montre tout, les sorties sont la ligne du total, plus haut. */
  if (J && r.stock.length) {
    const S = stockDe(r.jour), col = i => lettre(i + 1); bandeau(['Stock', ...CALIBRES]); const d = rang('Au départ', S.map(x => x.depart), { fmt: '#,##0' }); rang(r.absents.length ? 'Sorties, tous les tirs compris' : 'Sorties', S.map((x, i) => sortie && !r.absents.length ? calcul(`${col(i)}${sortie}`, x.sorties) : x.sorties), { fmt: '#,##0' }); rang('Devrait rester', S.map((x, i) => calcul(reste(col(i) + d, col(i) + (d + 1)), vide(x.attendu))), { fmt: '#,##0' }); rang('Compté à la fin', S.map(x => x.compte), { fmt: '#,##0' }); rang('Écart', S.map((x, i) => calcul(reste(col(i) + (d + 3), col(i) + (d + 2)), vide(x.ecart))), { fmt: ECART, gras: true });
    for (let i = d; i < n; i++) for (let k = 2; k < 5; k++) s.getCell(i, k).alignment = { horizontal: 'right' }; n++;
  }
  const muets = r.liste ? r.tirs.filter(t => (t.obl || t.rep) && t.to === null && t.etat === 'Sans feuille').length : 0, N = [...reserves(r), r.liste && `${pl(r.liste, 'ligne reprise', 'lignes reprises')} d'une liste, sans feuille : le nombre de tireurs différents n'est pas connu.`, muets && `${pl(muets, 'tir obligatoire de cette liste', 'tirs obligatoires de cette liste')} sans points notés : ${muets > 1 ? 'leur résultat n\'est pas connu' : 'son résultat n\'est pas connu'}.`, r.anonymes > 1 && `${r.anonymes} feuilles au nom écrit à la main : chacune compte pour un tireur.`, J && r.stock.length > 0 && r.absents.length > 0 && 'Le stock compte toutes les cartouches du jour, aussi celles qui ne figurent pas ici.', r.avecEssai && `Les feuilles inventées de la séance d'essai sont comprises : ce ${J ? 'bilan' : 'rapport'} est un essai.`].filter(Boolean); if (N.length) { ecrire('À savoir', { font: police({ bold: true }) }); n++; for (const t of N) if (J) paragraphe(t); else { ecrire(t); n++; } }
  return new Uint8Array(await w.xlsx.writeBuffer());
}
Object.assign(T, { bornes, releve, parties, garder, manque, enListe, reserves, classeur, nomPeriode, excel: outil });
})();
