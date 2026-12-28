/* Le rapport : tout ce qui s'est passé entre deux dates, ligne par ligne, puis le classeur Excel.
   Les totaux du classeur sont des formules : corriger une ligne dans Excel corrige le résumé. */
(() => {
'use strict';
const T = self.Tell, { E, TO, TC, PAIES, ARMES, CALIBRES, MOIS, enDate, jourISO, pl, attend, vendues, doutes, verdict, prixDe, prixVente, titreSeance, seance, bilan, nomApp, societe } = T, C = self.Couleurs;
const LIBRE = 'Vente de munitions', moment = f => (f.debut || f.fin).heure, somme = (L, f) => L.reduce((a, x) => a + f(x), 0);
const enLettres = s => { const d = enDate(s); return `${d.getDate() === 1 ? '1er' : d.getDate()} ${MOIS[d.getMonth()]} ${d.getFullYear()}`; };

/* Les années où il s'est passé quelque chose, la plus récente d'abord, et les deux dates extrêmes */
function bornes() { const D = [...E.seances.filter(s => !s.essai).map(s => s.date), ...E.ventes.map(v => v.date)].sort(); const A = [...new Set(D.map(d => d.slice(0, 4)))].reverse(); return { annees: A.length ? A : [jourISO().slice(0, 4)], min: D[0] || jourISO(), max: D[D.length - 1] || jourISO() }; }

function releve({ du, au, essai }) {
  const dedans = x => x.date >= du && x.date <= au, parDate = (a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0, prises = E.seances.filter(dedans), S = prises.filter(s => essai || !s.essai).sort(parDate), rang = new Map(S.map((s, i) => [s.id, i + 1]));
  const F = E.fiches.filter(f => rang.has(f.seance)).sort((a, b) => rang.get(a.seance) - rang.get(b.seance) || moment(a) - moment(b)), L = F.filter(f => !f.aRelier), personnes = new Set(); let anonymes = 0;
  const tirs = L.map(f => {
    const v = verdict(f), pts = q => q.fait && q.lu && q.total !== null ? q.total : null, nom = f.genre === 'etiquette' || f.nom.v ? f.nom.v || f.prenom.v || 'Nom à compléter' : f.genre === 'manuscrit' ? 'Manuscrit' : 'Sans nom';
    personnes.add(f.avs.sur && f.avs.v ? f.avs.v : f.genre === 'etiquette' && f.nom.v ? [f.nom.v, f.prenom.v, f.naissance.v].join() : (anonymes++, f.id)); // un nom écrit à la main compte pour une personne
    return { seance: rang.get(f.seance), date: seance(f.seance).date, nom, prenom: f.nom.v ? f.prenom.v : '', avs: f.avs.v, naissance: f.naissance.v, prog: [f.to.fait && (f.rep ? 'Répétition' : 'Obligatoire'), f.tc.fait && (f.to.fait ? 'campagne' : 'Campagne')].filter(Boolean).join(' et '), to: pts(f.to), tc: pts(f.tc), resultat: v ? (v.ok ? 'Réussi' : 'À refaire') : '',
      arme: ARMES[f.arme] || '', dist: +f.dist || null, cal: f.calibre.v, obl: f.to.fait && !f.rep ? TO : 0, camp: f.tc.fait ? TC : 0, rep: f.to.fait && f.rep ? TO : 0, essais: f.essais, etat: attend(f) ? 'Sans résultat' : doutes(f).length ? 'À vérifier' : f.verifie ? 'Contrôlé' : '' };
  });
  const ventes = []; L.forEach((f, i) => { const base = { seance: tirs[i].seance, date: tirs[i].date, nom: [tirs[i].prenom, tirs[i].nom].filter(Boolean).join(' '), cal: f.calibre.v, pu: prixDe(seance(f.seance)), paie: f.paie, note: '' }; if (f.essais) ventes.push({ ...base, quoi: 'Coups d\'essai', n: f.essais }); if (f.rep && f.to.fait) ventes.push({ ...base, quoi: 'Répétition', n: TO }); });
  const libres = E.ventes.filter(dedans).sort(parDate); for (const v of libres) ventes.push({ seance: null, date: v.date, quoi: LIBRE, nom: v.nom || '', cal: v.cal, n: v.n, pu: prixVente(v), paie: v.paie, note: v.note || '' });
  const paye = k => somme(ventes.filter(v => v.paie === k), v => v.n * v.pu);
  return { du, au, seances: S.map((s, i) => ({ n: i + 1, date: s.date, titre: titreSeance(s), ...bilan(s) })), tirs, ventes, libres: libres.length, personnes: personnes.size, anonymes, cartouches: somme(tirs, t => t.obl + t.camp + t.rep + t.essais) + somme(libres, v => v.n), cash: paye('cash'), twint: paye('twint'), offert: paye('offert'), du_: paye(''),
    aRelier: F.length - L.length, attend: tirs.filter(t => t.etat === 'Sans résultat').length, doutes: tirs.filter(t => t.etat === 'À vérifier').length, essai: prises.some(s => s.essai), avecEssai: S.some(s => s.essai) };
}
/* Ce qu'il vaut mieux régler avant de rendre le rapport */
const reserves = r => [r.aRelier && `${pl(r.aRelier, 'feuille')} encore à relier : ${r.aRelier > 1 ? 'elles ne sont pas comptées' : 'elle n\'est pas comptée'}.`, r.attend && `${pl(r.attend, 'tir')} sans résultat.`, r.doutes && `${pl(r.doutes, 'tir')} avec une valeur à vérifier.`, r.du_ && `${T.chf(r.du_)} CHF encore à encaisser.`].filter(Boolean);
const annee = r => r.du.slice(0, 4) === r.au.slice(0, 4) && r.du.endsWith('-01-01') && r.au.endsWith('-12-31') ? r.du.slice(0, 4) : '', nomPeriode = r => annee(r) || `du ${r.du} au ${r.au}`;

/* ---------- Le classeur ---------- */
let charge = null; const outil = () => charge || (charge = new Promise((ok, non) => { const s = document.createElement('script'); s.src = '../vendor/exceljs.min.js'; s.onload = () => ok(self.ExcelJS); s.onerror = () => { charge = null; non(new Error('exceljs')); }; document.head.appendChild(s); }));
const lettre = i => i > 25 ? lettre(Math.floor(i / 26) - 1) + lettre(i % 26) : String.fromCharCode(65 + i), argb = h => ({ argb: 'FF' + h.slice(1).toUpperCase() });
const jourExcel = s => { const [a, m, j] = s.split('-').map(Number); return new Date(Date.UTC(a, m - 1, j)); }, naissance = s => { const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(s || ''); return m ? new Date(Date.UTC(+m[3], m[2] - 1, +m[1])) : s || null; };
const police = o => ({ name: 'Calibri', size: 11, ...o });
const FRANCS = '#,##0.00', JOUR = 'dd.mm.yyyy', ENTIER = '#,##0;-#,##0;;@'; // un zéro reste vide : les lignes se lisent mieux

async function classeur(r, avs) {
  const X = await outil(), w = new X.Workbook(), j = C.jetons(societe.logo ? { ...societe.couleurs, sombre: societe.couleurs.sombre || '#1b1b1b' } : C.DEFAUT), nuit = argb(j.nuit), marque = argb(j.clair.marque), clair = argb(j.clair.creux), nom = nomApp(), titre = annee(r) ? `Tirs et ventes ${annee(r)}` : `Tirs et ventes, du ${enLettres(r.du)} au ${enLettres(r.au)}`;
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
  const resume = w.addWorksheet('Résumé', { views: [{ showGridLines: false }] }); for (const n of ['Séances', 'Tirs', 'Ventes']) w.addWorksheet(n, { views: [{ state: 'frozen', ySplit: 1, showGridLines: false }] });
  const calcul = (formula, result) => ({ formula, result });
  const tirs = lignes('Tirs', [['seance', 'Séance', 8, '0'], ['date', 'Date', 12, JOUR, x => jourExcel(x.date)], ['nom', 'Nom', 22], ['prenom', 'Prénom', 18], ...(avs ? [['avs', 'N° AVS', 18], ['naissance', 'Né(e) le', 12, JOUR, x => naissance(x.naissance)]] : []), ['prog', 'Programme', 21], ['to', 'Points obligatoire', 12, '0'], ['resultat', 'Résultat obligatoire', 13], ['tc', 'Points campagne', 12, '0'], ['arme', 'Arme', 12], ['dist', 'Distance', 10, '0" m"'], ['cal', 'Calibre', 9],
    ['obl', 'Cart. obligatoire', 12, ENTIER], ['camp', 'Cart. campagne', 12, ENTIER], ['rep', 'Cart. répétition', 12, ENTIER], ['essais', 'Coups d\'essai', 10, ENTIER], ['total', 'Cartouches', 12, '0', (x, n, A) => calcul(`SUM(${A.obl}${n}:${A.essais}${n})`, x.obl + x.camp + x.rep + x.essais)], ['etat', 'État', 15]], r.tirs).A;
  const encaisse = v => PAIES[v.paie] && v.paie !== 'offert' ? v.n * v.pu / 100 : 0;
  const ventes = lignes('Ventes', [['date', 'Date', 12, JOUR, x => jourExcel(x.date)], ['quoi', 'Vente', 21], ['nom', 'Nom', 28], ['cal', 'Calibre', 9], ['n', 'Cartouches', 12, '0'], ['pu', 'Prix', 9, FRANCS, x => x.pu / 100], ['valeur', 'Valeur', 11, FRANCS, (x, n, A) => calcul(`${A.n}${n}*${A.pu}${n}`, x.n * x.pu / 100)], ['paie', 'Paiement', 13, '', x => PAIES[x.paie] || 'À encaisser'], ['recu', 'Encaissé', 11, FRANCS, (x, n, A) => calcul(`IF(OR(${A.paie}${n}="Cash",${A.paie}${n}="Twint"),${A.valeur}${n},0)`, encaisse(x))], ['seance', 'Séance', 9, '0'], ['note', 'Commentaire', 34]], r.ventes);
  const V = ventes.A, ref = (f, k) => `${f}!$${k}:$${k}`, tot = (L, f) => somme(L, f), parSeance = (F, A, k, n, cond = '') => `SUMIFS(${ref(F, A[k])},${ref(F, A.seance)},$A${n}${cond})`;
  lignes('Séances', [['seance', 'Séance', 8, '0', x => x.n], ['date', 'Date', 12, JOUR, x => jourExcel(x.date)], ['titre', 'Programme', 24], ['personnes', 'Tireurs', 10, '0'], ['tirs', 'Tirs', 8, '0', (x, n) => calcul(`COUNTIFS(${ref('Tirs', tirs.seance)},$A${n})`, x.tirs - x.aRelier)],
    ...CALIBRES.map(k => ['c' + k, 'Cart. ' + k, 11, '0', (x, n) => calcul(parSeance('Tirs', tirs, 'total', n, `,${ref('Tirs', tirs.cal)},"${k}"`), x.c[k])]), ...[['cash', 'Cash'], ['twint', 'Twint'], ['offert', 'Offert'], ['du', 'À encaisser']].map(([k, t]) => [k, t, 11, FRANCS, (x, n) => calcul(parSeance('Ventes', V, 'valeur', n, `,${ref('Ventes', V.paie)},"${t}"`), x[k] / 100)])], r.seances);

  /* Le résumé, sur une page */
  const s = resume; s.columns = [{ width: 38 }, ...Array(4).fill({ width: 14 })]; page(s, false); let n = 1;
  const ecrire = (v, o = {}) => { const c = s.getCell(n, 1); c.value = v; c.font = police(); Object.assign(c, o); return c; };
  ecrire(nom, { font: police({ bold: true, size: 20 }) }); s.getRow(n).height = 30; n++; ecrire('Tirs et ventes de munitions', { font: police({ size: 14 }) }); s.getRow(n).height = 21; n++; ecrire(`Du ${enLettres(r.du)} au ${enLettres(r.au)}`, { font: police({ bold: true }) }); n++; ecrire(`Établi le ${enLettres(jourISO())}`, { font: police({ color: argb('#5c5c5c') }) }); n += 2;
  if (societe.logo && !societe.plaque.clair) try { const o = await (await fetch(`../societe/logo-petit.png?v=${societe.v}`)).arrayBuffer(), h = 84, l = Math.min(190, h * societe.ratio); s.addImage(w.addImage({ buffer: o, extension: 'png' }), { tl: { col: 5 - l / 103, row: .15 }, ext: { width: l, height: l / societe.ratio }, editAs: 'absolute' }); } catch (e) { /* le rapport se passe du logo */ }
  const bandeau = (titres) => { titres.forEach((t, i) => { const c = s.getCell(n, i + 1); c.value = t; c.alignment = { horizontal: i ? 'right' : 'left' }; tete(c); }); s.getRow(n).height = 22; n++; };
  const rang = (t, L, { fmt = '0', gras, retrait } = {}) => { const a = s.getCell(n, 1); a.value = t; if (retrait) a.alignment = { indent: 1 }; L.forEach((v, i) => { const c = s.getCell(n, i + 2); c.value = v; c.numFmt = fmt; }); for (let i = 1; i <= L.length + 1; i++) { const c = s.getCell(n, i); c.font = police({ bold: !!gras }); c.border = { bottom: { style: gras ? 'thin' : 'hair', color: argb(gras ? j.nuit : j.clair.filet) } }; if (gras) c.fill = { type: 'pattern', pattern: 'solid', fgColor: clair }; } return n++; };
  bandeau(['Participation', '']); const compte = (k, c) => `COUNTIF(${ref('Tirs', tirs[k])},${c})`;
  rang('Séances de tir', [calcul(`COUNT(${ref('Séances', 'A')})`, r.seances.length)]); rang('Tireurs différents', [r.personnes]); rang('Tirs obligatoires', [calcul(compte('obl', '">0"'), r.tirs.filter(t => t.obl).length)]); rang('Répétitions', [calcul(compte('rep', '">0"'), r.tirs.filter(t => t.rep).length)]); rang('Obligatoires réussis, répétitions comprises', [calcul(compte('resultat', '"Réussi"'), r.tirs.filter(t => t.resultat === 'Réussi').length)]); rang('Tirs en campagne', [calcul(compte('camp', '">0"'), r.tirs.filter(t => t.camp).length)]); n++;
  bandeau(['Cartouches', ...CALIBRES, 'Total']);
  const parCal = (t, k, o) => rang(t, [...CALIBRES.map(c => calcul(`SUMIFS(${ref('Tirs', tirs[k])},${ref('Tirs', tirs.cal)},"${c}")`, tot(r.tirs.filter(x => x.cal === c), x => x[k]))), calcul(`SUM(B${n}:D${n})`, tot(r.tirs, x => x[k]))], { fmt: '#,##0', ...o });
  const addition = (t, a, f) => rang(t, [...[...CALIBRES, null].map((c, i) => calcul(a(lettre(i + 1)), f(c)))], { fmt: '#,##0', gras: true }), T1 = c => r.tirs.filter(x => !c || x.cal === c), L1 = c => r.ventes.filter(x => x.quoi === LIBRE && (!c || x.cal === c));
  const o1 = parCal('Tir obligatoire', 'obl'); parCal('Tir en campagne', 'camp'); const g = addition('Pour les programmes', c => `SUM(${c}${o1}:${c}${o1 + 1})`, c => tot(T1(c), x => x.obl + x.camp));
  const e1 = parCal('Coups d\'essai', 'essais'); parCal('Répétitions', 'rep'); rang('Ventes de munitions', [...CALIBRES.map(c => calcul(`SUMIFS(${ref('Ventes', V.n)},${ref('Ventes', V.quoi)},"${LIBRE}",${ref('Ventes', V.cal)},"${c}")`, tot(L1(c), x => x.n))), calcul(`SUM(B${n}:D${n})`, tot(L1(), x => x.n))], { fmt: '#,##0' });
  const v1 = addition('Vendues', c => `SUM(${c}${e1}:${c}${e1 + 2})`, c => tot(T1(c), x => x.essais + x.rep) + tot(L1(c), x => x.n)); addition('Total', c => `${c}${g}+${c}${v1}`, c => tot(T1(c), x => x.obl + x.camp + x.essais + x.rep) + tot(L1(c), x => x.n)); n++;
  bandeau(['Caisse, en francs', 'Aux tirs', 'Ventes', 'Total']);
  const argent = (t, k) => { const f = l => tot(r.ventes.filter(x => x.paie === k && (x.quoi === LIBRE) === l), x => x.n * x.pu) / 100, cond = signe => `SUMIFS(${ref('Ventes', V.valeur)},${ref('Ventes', V.paie)},"${t}",${ref('Ventes', V.quoi)},"${signe}${LIBRE}")`; return rang(t, [calcul(cond('<>'), f(false)), calcul(cond(''), f(true)), calcul(`SUM(B${n}:C${n})`, f(false) + f(true))], { fmt: FRANCS }); };
  const c1 = argent('Cash', 'cash'); argent('Twint', 'twint'); const recu = l => tot(r.ventes.filter(x => l === null || (x.quoi === LIBRE) === l), encaisse); rang('Encaissé', [false, true, null].map((l, i) => { const c = lettre(i + 1); return calcul(`SUM(${c}${c1}:${c}${c1 + 1})`, recu(l)); }), { fmt: FRANCS, gras: true }); argent('Offert', 'offert'); argent('À encaisser', ''); n++;
  const N = [...reserves(r), r.anonymes > 1 && `${r.anonymes} feuilles au nom écrit à la main : chacune compte pour un tireur.`, r.avecEssai && 'Les feuilles inventées de la séance d\'essai sont comprises : ce rapport est un essai.'].filter(Boolean); if (N.length) { ecrire('À savoir', { font: police({ bold: true }) }); n++; for (const t of N) { ecrire(t); n++; } }
  return new Uint8Array(await w.xlsx.writeBuffer());
}
Object.assign(T, { bornes, releve, reserves, classeur, nomPeriode });
})();
