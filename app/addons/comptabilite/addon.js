/* Addon : la comptabilité de la munition, comme un registre papier : date, motif, bon n°, entrée, sortie et solde par munition, visa.
   À la main : le stock compté, une entrée, une sortie. Toutes seules : chaque séance, chaque vente, et l'écart quand le comptage de fin
   de journée ne tombe pas juste. Ces lignes-là ne sont écrites nulle part, elles se recalculent : corriger un tir corrige le solde. */
(() => {
'use strict';
const { html, useState } = htmPreact, T = Tell, { E, pont, maj, aller, avis, ico, pl, bilan, ventesDu, neuf, jourISO, dateCourte, enDate, MOIS, CALIBRES, Volet, Puce, fermer, entier, net } = T;
/* À adapter à ta société : le titre du fichier Excel, et les munitions [clé, numéro d'article, nom], autant que tu en tiens. L'app compte
   elle-même GP90, GP11 et 9mm aux tirs : garde ces trois clés. Les autres se notent à la main. Le numéro d'article peut rester vide. */
const titre = () => ['Comptabilité de la munition', T.societe.nom].filter(Boolean).join(', ');
const MUNITIONS = [
  ['GP90', '', '5,56mm GP90'],
  ['GP11', '', '7,5mm GP11'],
  ['7,65mm', '', 'Pistolet 7,65mm'],
  ['9mm', '', 'Pistolet 9mm']
];
const CLES = MUNITIONS.map(m => m[0]), AUTRES = MUNITIONS.filter(m => !CALIBRES.includes(m[0])).map(m => m[2]);
const GENRES = { compte: 'Stock compté', entree: 'Entrée', sortie: 'Sortie' }, MOTIF = { compte: 'Stock compté', entree: 'Achat munitions', sortie: 'Sortie' }, SUGGESTIONS = ['Achat munitions', 'Entrée munitions', 'Sortie jeunes tireurs', 'Inventaire'], notees = () => T.liste('mouvements');
const motifDe = s => s.prog.length > 1 ? 'TO et TC' : s.prog[0] === 'tc' ? 'Tir en campagne' : 'Tir obligatoire', parDate = (a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.rang - b.rang;

/* Toutes les lignes et le solde courant. À une même date : le stock compté avant les tirs, ce qui entre ou sort à la main, les séances avec
   leurs ventes et leur écart, les autres ventes, puis le stock compté après les tirs. Tant qu'un stock n'est pas noté, son solde reste inconnu.
   « sauf » : sans cette ligne ; « sonde » : { date, rang }, pour savoir ce qu'il y avait à ce moment. */
function compta({ sauf, sonde } = {}) {
  const S = E.seances.filter(s => !s.essai), jours = new Set(S.map(s => s.date)), J = [], L = [], solde = {}, avant = new Map(); let vu = null;
  for (const x of notees()) if (x !== sauf) J.push({ date: x.date, rang: x.genre === 'compte' ? (x.apres ? 4 : 0) : 1, x });
  for (const s of S) J.push({ date: s.date, rang: 2, s }); for (const v of E.ventes) if (!jours.has(v.date)) J.push({ date: v.date, rang: 3, v }); if (sonde) J.push({ ...sonde, sonde });
  const poser = (o, ent, sor) => { const sol = {}; for (const k of CLES) if ((ent[k] || sor[k]) && solde[k] !== undefined) sol[k] = solde[k] += (ent[k] || 0) - (sor[k] || 0); L.push({ ...o, ent, sor, sol }); };
  const compter = (o, n) => { const ent = {}, sor = {}, sol = {}; for (const k of CLES) if (n[k] !== undefined) { const d = solde[k] === undefined ? 0 : n[k] - solde[k]; if (d) (d > 0 ? ent : sor)[k] = Math.abs(d); sol[k] = solde[k] = n[k]; } L.push({ ...o, ent, sor, sol }); };
  const vendre = v => poser({ cle: v.id, genre: 'vente', date: v.date, motif: v.note ? `Vente : ${v.note}` : 'Vente', objet: v }, {}, { [v.cal]: v.n });
  for (const { date, x, s, v, sonde } of J.sort(parDate)) {
    if (sonde) vu = { ...solde }; else if (v) vendre(v);
    else if (x) { const o = { cle: x.id, genre: x.genre, date, motif: x.motif || MOTIF[x.genre], objet: x }; if (x.genre === 'compte') compter(o, x.n); else poser(o, x.genre === 'entree' ? x.n : {}, x.genre === 'sortie' ? x.n : {}); }
    else {
      const debut = { ...solde }, c = bilan(s).c, V = ventesDu(s), ent = {}, sor = {}; avant.set(s.id, debut);
      if (CALIBRES.some(k => c[k])) poser({ cle: s.id, genre: 'seance', date, motif: motifDe(s), objet: s }, {}, c); V.forEach(vendre);
      for (const k of CALIBRES) { const { depart = debut[k], compte } = (s.stock || {})[k] || {}; if (depart === undefined || compte === undefined) continue; const e = compte - depart + c[k] + V.reduce((a, v) => a + (v.cal === k ? v.n : 0), 0); if (e) (e > 0 ? ent : sor)[k] = Math.abs(e); }
      if (Object.keys({ ...ent, ...sor }).length) poser({ cle: s.id + '-ecart', genre: 'ecart', date, motif: 'Écart au comptage', objet: s }, ent, sor);
    }
  }
  return { L, solde, avant, vu };
}

/* Une année du registre : elle commence par le solde de la précédente */
function annee(L, a) {
  const report = {}; for (const l of L) if (l.date < a) Object.assign(report, l.sol); const dans = L.filter(l => l.date.startsWith(a));
  return Object.keys(report).length ? [{ cle: 'report', genre: 'report', date: `${a}-01-01`, motif: `Solde munitions ${a - 1}`, ent: {}, sor: {}, sol: report }, ...dans] : dans;
}
const annees = L => [...new Set([jourISO().slice(0, 4), ...L.map(l => l.date.slice(0, 4))])].sort().reverse(); let choisie = null;
const ajouter = genre => maj({ volet: { t: 'mouvement', genre } });

/* ---------- Écrans ---------- */
const Reserve = ({ solde }) => html`<div class="compte reserve" style=${`--n:${CLES.length}`}>${MUNITIONS.map(([k]) => html`<div key=${k} class=${k === '9mm' ? 'c9' : ''}>${solde[k] === undefined ? html`<b class="vide">–</b><small>${k}, pas noté</small>` : html`<b>${solde[k] < 0 ? html`<span class="signal">${solde[k]}</span>` : solde[k]}</b><small>${k}</small>`}</div>`)}</div>`;
const Inconnu = () => html`<div class="liste rien"><p>Note ton stock une fois. L'app en retire ensuite chaque tir et chaque vente.</p><div class="gestes"><button class="btn plein" onClick=${() => ajouter('compte')}>Noter mon stock</button></div></div>`;
/* En haut de l'accueil : ce qu'il reste */
function Encart() {
  const { solde } = compta(); return html`<section class="en-stock" aria-labelledby="t-stock"><div class="chapeau"><h2 id="t-stock">Stock de munitions</h2><button class="btn cadre" onClick=${() => aller('munitions')}>${ico.bilan(18)}Comptabilité</button></div>${Object.keys(solde).length ? html`<${Reserve} solde=${solde} />` : html`<${Inconnu} />`}</section>`;
}

const ouvrir = l => l.genre === 'seance' ? aller('seance/' + l.objet.id) : l.genre === 'ecart' ? aller(`seance/${l.objet.id}/stock`) : l.genre === 'vente' ? maj({ volet: { t: 'vente', v: l.objet } }) : maj({ volet: { t: 'mouvement', x: l.objet } });
const jourMois = d => { const x = enDate(d); return `${x.getDate() === 1 ? '1er' : x.getDate()} ${MOIS[x.getMonth()]}`; };
const Case2 = ({ o, k, nom, liste }) => html`<input aria-label=${nom} maxlength=${k === 'visa' ? 10 : 20} autocomplete="off" spellcheck=${false} list=${liste} value=${o[k] || ''} onInput=${e => { o[k] = e.target.value || undefined; T.dessiner(); }} />`;
function Ligne({ l }) {
  const libre = l.genre !== 'report' && l.genre !== 'ecart', nom = `${l.motif}, ${jourMois(l.date)}`;
  return html`<tr class=${'l-' + l.genre}><td>${jourMois(l.date)}</td><td class="motif">${l.genre === 'report' ? l.motif : html`<button onClick=${() => ouvrir(l)}>${l.motif}</button>`}</td><td class="ecrire">${libre && html`<${Case2} o=${l.objet} k="bon" nom=${`Bon n°, ${nom}`} />`}</td>
    ${CLES.map(k => html`<td class="g">${l.ent[k] || ''}</td><td>${l.sor[k] || ''}</td><td class="solde">${l.sol[k] === undefined ? '' : l.sol[k] < 0 ? html`<span class="signal">${l.sol[k]}</span>` : l.sol[k]}</td>`)}
    <td class="g ecrire">${libre && html`<${Case2} o=${l.objet} k="visa" nom=${`Visa, ${nom}`} liste="visas" />`}</td></tr>`;
}
function Page() {
  const { L, solde } = compta(), A = annees(L), a = A.includes(choisie) ? choisie : A[0], lignes = annee(L, a), connu = Object.keys(solde).length > 0, [occupe, setOccupe] = useState(false), visas = [...new Set([...notees(), ...E.seances, ...E.ventes].map(x => x.visa).filter(Boolean))];
  async function sortir() {
    setOccupe(true); try { const f = await pont.enregistrerRapport(`Gestion de la munition ${a}.xlsx`, await classeur(a)); if (f) avis(`Enregistré : ${f.nom}`, 'Ouvrir', () => pont.ouvrirRapport()); }
    catch (e) { console.error(e); avis(/EBUSY|EPERM|EACCES/.test(e.message) ? 'Ce fichier est ouvert dans Excel : ferme-le d\'abord' : 'Le fichier n\'a pas pu être enregistré', 'Fermer', () => {}); } finally { setOccupe(false); }
  }
  return html`<div class="munitions"><header class="chapeau"><h2>Comptabilité de la munition</h2><div class="outils">${lignes.length > 0 && html`<button class="btn cadre" disabled=${occupe} onClick=${sortir}>${ico.excel(18)}Fichier Excel</button>`}<button class="btn plein" onClick=${() => ajouter(connu ? 'entree' : 'compte')}>${ico.plus(18)}Ajouter une ligne</button></div></header>
    ${connu ? html`<${Reserve} solde=${solde} />` : html`<${Inconnu} />`}
    ${A.length > 1 && html`<div class="choix annees">${A.map(x => html`<${Puce} key=${x} on=${x === a} clic=${() => { choisie = x; T.dessiner(); }}>${x}<//>`)}</div>`}
    ${lignes.length ? html`<table class="registre"><thead><tr class="sorte"><th colspan="3">${a}</th>${MUNITIONS.map(([k, n, t]) => html`<th key=${k} colspan="3" scope="colgroup" class=${'g' + (k === '9mm' ? ' c9' : '')}>${n && html`<small>${n}</small> `}${t}</th>`)}<th class="g"></th></tr>
      <tr><th scope="col">Date</th><th scope="col">Motif</th><th scope="col">Bon n°</th>${CLES.map(k => html`<th scope="col" class="g">Entrée</th><th scope="col">Sortie</th><th scope="col">Solde</th>`)}<th scope="col" class="g">Visa</th></tr></thead><tbody>${lignes.map(l => html`<${Ligne} key=${l.cle} l=${l} />`)}</tbody></table><datalist id="visas">${visas.map(v => html`<option key=${v} value=${v} />`)}</datalist>` : html`<p class="gris">Rien en ${a} pour l'instant.</p>`}
    <p class="gris"><small>Les séances et les ventes s'inscrivent toutes seules, coups d'essai compris.${AUTRES.length > 0 && ` À noter à la main, sorties comprises : ${AUTRES.join(', ')}.`}</small></p></div>`;
}

/* Noter le stock, une entrée ou une sortie ; sous chaque munition, ce que cela donne */
function VoletMouvement({ x, genre }) {
  const dernierVisa = () => { const v = notees().filter(m => m.visa).pop(); return v ? v.visa : ''; };
  const [d, setD] = useState(() => ({ genre: x ? x.genre : genre || 'entree', date: x ? x.date : jourISO(), motif: x && x.motif || '', bon: x && x.bon || '', visa: x ? x.visa || '' : dernierVisa(), apres: x ? !!x.apres : undefined, n: Object.fromEntries(CLES.map(k => [k, x && x.n[k] !== undefined ? String(x.n[k]) : ''])) })), mettre = p => setD(d => ({ ...d, ...p }));
  const bonne = /^\d{4}-\d\d-\d\d$/.test(d.date), tirs = bonne && (E.seances.some(s => !s.essai && s.date === d.date) || E.ventes.some(v => v.date === d.date)), apres = d.apres === undefined || d.apres; // un jour de tir : compté avant, ou après ?
  const N = Object.fromEntries(CLES.map(k => [k, entier(d.n[k])]).filter(([, v]) => v !== null && (v !== 0 || d.genre === 'compte'))), faux = Object.values(N).includes(undefined), pret = bonne && !faux && Object.keys(N).length > 0;
  const { vu } = bonne ? compta({ sauf: x, sonde: { date: d.date, rang: d.genre === 'compte' ? (tirs && apres ? 4 : 0) : 1 } }) : { vu: {} };
  const suite = k => { const a = vu[k], n = N[k]; return a === undefined ? '' : d.genre === 'compte' ? (n === undefined ? `d'après l'app : ${a}` : n === a ? `comme dans l'app` : `d'après l'app : ${a}, ${n > a ? `${n - a} de plus` : `${a - n} de moins`}`) : n ? `${a}, puis ${a + (d.genre === 'entree' ? n : -n)}` : `en stock : ${a}`; };
  function valider() {
    const o = { date: d.date, genre: d.genre, motif: net(d.motif) || MOTIF[d.genre], n: N, bon: net(d.bon) || undefined, visa: net(d.visa) || undefined, apres: d.genre === 'compte' && tirs && apres ? true : undefined };
    if (x) Object.assign(x, o); else notees().push({ id: neuf('c'), ...o }); choisie = d.date.slice(0, 4); fermer();
  }
  function effacer() { const k = notees().indexOf(x); notees().splice(k, 1); fermer(); avis('Ligne supprimée', 'Annuler', () => { notees().splice(k, 0, x); T.dessiner(); }); }
  const entree = e => { if (pret && e.key === 'Enter' && !e.isComposing) { e.preventDefault(); valider(); } };
  return html`<${Volet} titre=${x ? `${GENRES[x.genre]} du ${dateCourte(x.date)}` : 'Ajouter à la comptabilité'}>
    <div class="choix trois">${Object.entries(GENRES).map(([k, t]) => html`<${Puce} key=${k} on=${d.genre === k} clic=${() => mettre({ genre: k })}>${t}<//>`)}</div>
    <div class="prix"><label>Date<input id="date-m" class="saisir" type="date" value=${d.date} onInput=${e => mettre({ date: e.target.value })} /></label><label>Motif<input id="motif-m" class="saisir" maxlength="60" autocomplete="off" list="motifs" placeholder=${MOTIF[d.genre]} value=${d.motif} onInput=${e => mettre({ motif: e.target.value })} onKeyDown=${entree} /></label></div><datalist id="motifs">${[...new Set([...SUGGESTIONS, ...notees().map(m => m.motif)])].filter(Boolean).map(m => html`<option key=${m} value=${m} />`)}</datalist>
    ${d.genre === 'compte' && tirs && html`<fieldset><legend>Il y a eu des tirs ou des ventes ce jour-là</legend><div class="choix"><${Puce} on=${!apres} clic=${() => mettre({ apres: false })}>Compté avant<//><${Puce} on=${apres} clic=${() => mettre({ apres: true })}>Compté après<//></div></fieldset>`}
    <fieldset><legend>${d.genre === 'compte' ? 'Cartouches en stock' : d.genre === 'entree' ? 'Cartouches reçues' : 'Cartouches sorties'}</legend><div class="quatre">${MUNITIONS.map(([k, n, t]) => html`<label key=${k}><span>${t}<small class="gris">${n}</small></span><input class="saisir" inputmode="numeric" autocomplete="off" aria-label=${t} aria-invalid=${N[k] === undefined && d.n[k].trim() !== '' && entier(d.n[k]) === undefined} value=${d.n[k]} onInput=${e => mettre({ n: { ...d.n, [k]: e.target.value } })} onKeyDown=${entree} /><small class="gris">${suite(k)}</small></label>`)}</div>
      ${faux ? html`<p class="faute">Écris des nombres entiers.</p>` : d.genre === 'compte' && html`<p class="gris"><small>Laisse vide ce que tu n'as pas compté.</small></p>`}</fieldset>
    <div class="prix"><label>Bon n°<input id="bon-m" class="saisir" maxlength="20" autocomplete="off" value=${d.bon} onInput=${e => mettre({ bon: e.target.value })} onKeyDown=${entree} /></label><label>Visa<input id="visa-m" class="saisir" maxlength="10" autocomplete="off" spellcheck=${false} value=${d.visa} onInput=${e => mettre({ visa: e.target.value })} onKeyDown=${entree} /></label></div>
    <div class="volet-fin"><div class="deux">${x && html`<button class="lien" onClick=${effacer}>Supprimer cette ligne</button>`}<button class="btn plein" disabled=${!pret} onClick=${valider}>${x ? 'Enregistrer' : d.genre === 'compte' ? 'Noter ce stock' : d.genre === 'entree' ? 'Ajouter au stock' : 'Retirer du stock'}</button></div></div><//>`;
}

/* ---------- Le fichier Excel : le registre, prêt à imprimer, avec des lignes libres pour écrire à la main ---------- */
async function classeur(a) {
  const X = await T.excel(), w = new X.Workbook(), s = w.addWorksheet(a, { views: [{ state: 'frozen', ySplit: 5, showGridLines: false }] }), L = annee(compta().L, a), F = 'medium', f = 'thin', N = 4 + 3 * CLES.length, col = i => s.getColumn(i).letter, police = o => ({ name: 'Arial', size: 9, ...o }), centre = { horizontal: 'center', vertical: 'middle' };
  const bord = (g, d, h, b) => Object.fromEntries([['left', g], ['right', d], ['top', h], ['bottom', b]].filter(x => x[1]).map(([k, style]) => [k, { style }])), G = i => i < 4 || i === N ? [F, F] : [(i - 4) % 3 ? f : F, (i - 4) % 3 === 2 ? F : f]; // N : la colonne du visa ; un trait fort autour de chaque munition
  w.title = `${titre()}, ${a}`; w.created = new Date(); s.columns = [16, 27, 9, ...Array(N - 4).fill(9.5), 8].map(width => ({ width }));
  s.pageSetup = { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: L.length > 36 ? 0 : 1, horizontalCentered: true, printTitlesRow: '1:5', margins: { left: .4, right: .4, top: .5, bottom: .5, header: .25, footer: .25 } }; s.headerFooter = { oddFooter: '&RPage &P sur &N' };
  for (const [r, v, taille, h] of [[1, titre(), 14, 20], [2, +a, 12, 17]]) { s.mergeCells(r, 1, r, N); const c = s.getCell(r, 1); c.value = v; s.getRow(r).height = h; for (let i = 1; i <= N; i++) s.getCell(r, i).style = { font: police({ size: taille, bold: true }), alignment: centre, border: bord(i === 1 && F, i === N && F, r === 1 && F, r === 2 && F) }; } // un style par case : les cases fusionnées partagent sinon le même
  MUNITIONS.forEach(([, n, t], k) => { const i = 4 + 3 * k; s.mergeCells(4, i, 4, i + 2); const c = s.getCell(4, i); c.value = [n, t].filter(Boolean).join(' '); }); ['DATE', 'MOTIF', 'BON N°', ...CLES.flatMap(() => ['ENTREE', 'SORTIE', 'SOLDE']), 'VISA'].forEach((t, i) => { s.getCell(5, i + 1).value = t; });
  for (const r of [4, 5]) { s.getRow(r).height = 16; for (let i = 1; i <= N; i++) { const c = s.getCell(r, i); c.font = police({ bold: true }); c.alignment = i < 3 ? { vertical: 'middle' } : centre; c.border = r === 4 ? bord(F, F, F, F) : bord(...G(i), F, F); } }
  const fin = Math.max(44, 5 + L.length + 3), dernier = {}; // des lignes libres jusqu'au bas de la page, pour écrire à la main
  for (let r = 6; r <= fin; r++) {
    const l = L[r - 6]; for (let i = 1; i <= N; i++) { const c = s.getCell(r, i); c.font = police(); c.border = bord(...G(i), r === 6 ? F : f, r === fin ? F : f); c.alignment = i === 1 ? { horizontal: 'left' } : i > 3 && i < N ? { horizontal: 'right' } : i === N ? { horizontal: 'center' } : {}; } s.getCell(r, 1).numFmt = '[$-40C]d mmmm yyyy'; if (!l) continue;
    const [y, m, j] = l.date.split('-').map(Number), o = l.objet && l.genre !== 'ecart' ? l.objet : {}; s.getCell(r, 1).value = new Date(Date.UTC(y, m - 1, j)); s.getCell(r, 2).value = l.motif; if (o.bon) s.getCell(r, 3).value = o.bon; if (o.visa) s.getCell(r, N).value = o.visa;
    CLES.forEach((k, q) => { const i = 4 + 3 * q; if (l.ent[k]) s.getCell(r, i).value = l.ent[k]; if (l.sor[k]) s.getCell(r, i + 1).value = l.sor[k]; if (l.sol[k] === undefined) return; s.getCell(r, i + 2).value = l.genre === 'compte' || l.genre === 'report' || !dernier[k] ? l.sol[k] : { formula: `${dernier[k]}+${col(i)}${r}-${col(i + 1)}${r}`, result: l.sol[k] }; dernier[k] = col(i + 2) + r; });
  }
  return new Uint8Array(await w.xlsx.writeBuffer());
}

/* Une ligne reprise d'une copie : des entiers par munition, des textes courts */
const court = t => t === undefined || (typeof t === 'string' && t.length < 300), valide = x => Object.hasOwn(GENRES, x.genre) && !!x.date && !!x.n && Object.entries(x.n).every(([k, n]) => k.length < 20 && Number.isInteger(n) && n >= 0) && [x.motif, x.bon, x.visa].every(court);
T.addon({
  encart: Encart,
  ecrans: { munitions: { titre: 'Munitions', Page } },
  volets: { mouvement: VoletMouvement },
  listes: { mouvements: { un: 'ligne de stock', des: 'lignes de stock', valide } },
  enStock: s => compta().avant.get(s.id) || {}
});
T.comptabilite = { compta, annee, classeur, CLES }; // pour les essais
})();
