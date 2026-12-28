/* Les données : le rapport Excel, les sauvegardes, la copie à transmettre et sa reprise dans une autre app. */
(() => {
'use strict';
const { html, useState, useEffect, useRef } = htmPreact, T = self.Tell, { E, pont, maj, ico, ORDI, chf, pl, jourISO, dateCourte, avis, Volet, Puce, Case, fermer } = T;
const DATE = /^\d{4}-\d\d-\d\d$/, bonnes = d => DATE.test(d.du) && DATE.test(d.au) && d.du <= d.au;
const instant = t => { const d = new Date(t), j = jourISO(d); return `${j === jourISO() ? 'aujourd\'hui' : 'le ' + dateCourte(j)} à ${d.toLocaleTimeString('fr-CH', { hour: '2-digit', minute: '2-digit' })}`; };
const enListe = L => L.length > 1 ? `${L.slice(0, -1).join(', ')} et ${L[L.length - 1]}` : L[0] || '';
const Fait = ({ r, quoi, ouvrir, encore }) => html`<div class="fait" role="status"><p><span class="juste">${ico.oui(22)}</span><span><b>${quoi}</b><small class="gris">${r.nom}, dans le dossier « ${r.dossier} »</small></span></p><div class="gestes">${ouvrir && html`<button class="btn plein" onClick=${() => pont.ouvrirRapport()}>${ouvrir}</button>`}<button class=${'btn ' + (ouvrir ? 'cadre' : 'plein')} onClick=${() => pont.montrer()}>${ico.dossier(19)}Montrer le fichier</button><button class="lien" onClick=${encore}>Retour</button></div></div>`;

/* Du premier au dernier jour : les années où il s'est passé quelque chose, ou deux dates au choix */
function Periode({ d, mettre }) {
  const B = T.bornes(), P = [...B.annees.slice(0, 3).map(a => [a, `${a}-01-01`, `${a}-12-31`]), ...(B.annees.length > 1 ? [['Tout', B.min, B.max]] : [])];
  return html`<fieldset><legend>Période</legend><div class="choix">${P.map(([t, du, au]) => html`<${Puce} key=${t} on=${d.du === du && d.au === au} clic=${() => mettre({ du, au })}>${t}<//>`)}</div>
    <div class="prix periode"><label>Du<input class="saisir" type="date" value=${d.du} onInput=${e => mettre({ du: e.target.value })} /></label><label>Au<input class="saisir" type="date" value=${d.au} onInput=${e => mettre({ au: e.target.value })} /></label></div>
    ${!bonnes(d) && html`<p class="faute">${DATE.test(d.du) && DATE.test(d.au) ? 'La fin est avant le début.' : 'Écris deux dates complètes.'}</p>`}</fieldset>`;
}
const annee = () => { const a = T.bornes().annees[0]; return { du: `${a}-01-01`, au: `${a}-12-31` }; };
const Releve = ({ r }) => html`<dl class="releve"><div><dt>${r.seances.length > 1 ? 'Séances' : 'Séance'}</dt><dd>${r.seances.length}</dd></div><div><dt>${r.tirs.length > 1 ? 'Tirs' : 'Tir'}</dt><dd>${r.tirs.length}</dd></div><div><dt>Cartouches</dt><dd>${r.cartouches}</dd></div><div><dt>CHF encaissés</dt><dd>${chf(r.cash + r.twint)}</dd></div></dl>`;

/* ---------- Rapport Excel ---------- */
function Rapport() {
  const [d, setD] = useState(() => ({ ...annee(), avs: false, essai: !E.seances.some(s => !s.essai) && !E.ventes.length })), [etat, setEtat] = useState({}), mettre = p => { setD(d => ({ ...d, ...p })); setEtat({}); }, r = bonnes(d) ? T.releve(d) : null, vide = !r || (!r.tirs.length && !r.ventes.length);
  async function faire() {
    setEtat({ occupe: true }); try { const o = await T.classeur(r, d.avs), f = await pont.enregistrerRapport(`Tirs et ventes ${T.nomPeriode(r)}.xlsx`, o); setEtat(f ? { fait: f } : {}); }
    catch (e) { console.error(e); setEtat({ faute: /EBUSY|EPERM|EACCES/.test(e.message) ? 'Ce fichier est ouvert dans Excel ou protégé. Ferme-le, ou choisis un autre nom.' : 'Le rapport n\'a pas pu être enregistré. Vérifie la place libre.' }); }
  }
  if (etat.fait) return html`<${Fait} r=${etat.fait} quoi="Rapport enregistré" ouvrir="Ouvrir le rapport" encore=${() => setEtat({})} />`;
  return html`<${Periode} d=${d} mettre=${mettre} />
    ${r && (vide ? html`<p class="gris">Rien entre ces deux dates.</p>` : html`<${Releve} r=${r} />`)}
    ${r && !vide && T.reserves(r).length > 0 && html`<div class="reserves"><b>À régler avant de rendre le rapport</b><ul>${T.reserves(r).map(t => html`<li key=${t}>${t}</li>`)}</ul></div>`}
    <div class="options"><${Case} on=${d.avs} change=${avs => mettre({ avs })}>Avec les numéros AVS et les dates de naissance<//>${r && r.essai && html`<${Case} on=${d.essai} change=${essai => mettre({ essai })}>Avec les feuilles inventées de l'essai<//>`}</div>
    ${etat.faute && html`<p class="faute" role="alert">${etat.faute}</p>`}
    <div class="volet-fin"><button class="btn plein" disabled=${vide || etat.occupe} onClick=${faire}>${ico.excel(20)}${etat.occupe ? 'Le rapport se prépare…' : 'Enregistrer le rapport Excel'}</button></div>`;
}

/* ---------- Sauvegardes ---------- */
const PANNES = { absent: 'Le dossier n\'est pas accessible. Branche le disque ou la clé, ou choisis un autre dossier.', plein: 'Il n\'y a plus de place dans ce dossier.', refus: `Ce ${ORDI} refuse d'écrire dans ce dossier. Choisis-en un autre.` };
function Sauvegardes() {
  const s = E.sauvegarde, [occupe, setOccupe] = useState(false), nom = s.dossier && s.dossier.split(/[\\/]/).filter(Boolean).pop(), geste = f => async () => { setOccupe(true); try { const r = await f(); if (r) maj({ sauvegarde: r }); } finally { setOccupe(false); } };
  return html`${s.dossier ? html`<div class="sauve"><p>${ico.sauver(26)}<span><b>${nom}</b><small class="gris">${s.dossier}, dans « ${s.nom} »</small></span></p>
      ${occupe ? html`<p class="gris" role="status">Sauvegarde en cours…</p>` : s.faute ? html`<p class="faute" role="alert">${PANNES[s.faute]}${s.dernier ? ` Dernière sauvegarde ${instant(s.dernier)}.` : ''}</p>` : html`<p class="juste">${ico.oui(19)}À jour, ${instant(s.dernier)}</p>`}
      <div class="gestes"><button class="btn plein" disabled=${occupe} onClick=${geste(() => pont.sauver())}>Sauvegarder maintenant</button><button class="btn cadre" disabled=${occupe} onClick=${geste(() => pont.choisirSauvegarde())}>Changer de dossier</button><button class="lien" disabled=${occupe} onClick=${geste(() => pont.sansSauvegarde())}>Ne plus sauvegarder ici</button></div></div>`
    : html`<p>Tes données sont seulement sur ce ${ORDI}. Choisis un deuxième endroit, comme une clé USB, un disque ou un dossier partagé : l'app y tient un double à jour, photos comprises.</p><div class="gestes"><button class="btn plein" disabled=${occupe} onClick=${geste(() => pont.choisirSauvegarde())}>${ico.sauver(20)}${occupe ? 'Sauvegarde en cours…' : 'Choisir le dossier'}</button></div>`}
    <p class="gris"><small>Le double contient les noms, les adresses et les numéros AVS : garde-le dans un endroit à vous. Ce qui est supprimé dans l'app y reste encore trente jours.</small></p>
    <div class="suite"><button class="btn cadre" onClick=${() => maj({ volet: { t: 'reprise' } })}>${ico.reprendre(19)}Réimporter une sauvegarde</button><button class="lien" onClick=${() => pont.dossier()}>Montrer les données sur ce ${ORDI}</button></div>`;
}
/* Une sauvegarde qui ne se fait plus se voit sur l'accueil */
const SauvegardeEnPanne = () => { const s = E.sauvegarde; return s.dossier && s.faute ? html`<div class="retard">${ico.doute(20)}<span>Sauvegarde en attente. ${PANNES[s.faute]}</span><button class="lien" onClick=${() => maj({ volet: { t: 'donnees', o: 'sauver' } })}>Voir</button></div>` : ''; };

/* ---------- Transmettre ---------- */
function Copie() {
  const tout = () => { const B = T.bornes(); return { du: B.min, au: B.max }; }, [d, setD] = useState(() => ({ ...tout(), photos: true, cle: false, mot: '' })), [etat, setEtat] = useState({}), champ = useRef(), mettre = p => { setD(d => ({ ...d, ...p })); setEtat({}); }, r = bonnes(d) ? T.releve(d) : null, vide = !r || (!r.tirs.length && !r.ventes.length && !r.aRelier), court = d.cle && d.mot.trim().length < 6;
  async function faire() {
    setEtat({ occupe: true }); await T.enregistrer(); const dedans = x => x.date >= d.du && x.date <= d.au, S = new Set(E.seances.filter(s => !s.essai && dedans(s)).map(s => s.id)), G = new Set(); for (const f of E.fiches) if (S.has(f.seance)) T.clesDe(f, G);
    try { const f = await pont.copier({ nom: `Suivi des tirs, copie du ${jourISO()}.tirs`, seances: [...S], ventes: E.ventes.filter(dedans), tarif: E.tarif, photos: d.photos ? [...G] : null, mot: d.cle ? d.mot.trim() : '', periode: { du: d.du, au: d.au } }); setEtat(f ? { fait: f } : {}); }
    catch (e) { console.error(e); setEtat({ faute: 'La copie n\'a pas pu être enregistrée. Vérifie la place libre.' }); }
  }
  if (etat.fait) return html`<${Fait} r=${etat.fait} quoi="Copie enregistrée" encore=${() => setEtat({})} />${d.cle && html`<p class="gris">Donne le mot de passe à part, pas avec le fichier.</p>`}`;
  return html`<p>Un seul fichier, à donner sur une clé ou à envoyer. L'autre personne l'ouvre dans la même app avec « Réimporter ».</p>
    <${Periode} d=${d} mettre=${mettre} />${r && (vide ? html`<p class="gris">Rien entre ces deux dates.</p>` : html`<${Releve} r=${r} />`)}
    <div class="options"><${Case} on=${d.photos} change=${photos => mettre({ photos })}>Avec les photos des feuilles<//><${Case} on=${d.cle} change=${cle => { mettre({ cle }); if (cle) requestAnimationFrame(() => champ.current && champ.current.focus()); }}>Protéger par un mot de passe<//>
      ${d.cle && html`<input ref=${champ} class="saisir" aria-label="Mot de passe" maxlength="100" autocomplete="off" spellcheck=${false} value=${d.mot} onInput=${e => mettre({ mot: e.target.value })} /><p class="gris"><small>Six caractères au moins. Sans lui, personne ne peut ouvrir la copie, même pas l'app : note-le.</small></p>`}</div>
    ${!d.cle && html`<p class="gris"><small>La copie contient les noms, les adresses et les numéros AVS. Pour un envoi par e-mail, mets un mot de passe.</small></p>`}
    ${etat.faute && html`<p class="faute" role="alert">${etat.faute}</p>`}
    <div class="volet-fin"><div class="deux"><button class="btn cadre" onClick=${() => maj({ volet: { t: 'reprise' } })}>${ico.reprendre(19)}Réimporter</button><button class="btn plein" disabled=${vide || court || etat.occupe} onClick=${faire}>${ico.envoyer(20)}${etat.occupe ? 'La copie se prépare…' : 'Créer la copie'}</button></div></div>`;
}
function VoletDonnees({ onglet }) {
  const [o, setO] = useState(onglet || 'rapport');
  return html`<${Volet} titre="Données" classe="donnees-volet"><div class="onglets trois" role="tablist" aria-label="Données">${[['rapport', 'Rapport Excel'], ['sauver', 'Sauvegardes'], ['copie', 'Transmettre']].map(([k, t]) => html`<button key=${k} role="tab" aria-selected=${o === k} onClick=${() => setO(k)}>${t}</button>`)}</div>
    ${o === 'rapport' ? html`<${Rapport} />` : o === 'sauver' ? html`<${Sauvegardes} />` : html`<${Copie} />`}<//>`;
}

/* ---------- Réimporter ---------- */
const compter = P => { const t = P.mieux.filter(m => m[2] === 'tirs').length, v = P.mieux.filter(m => m[2] === 'ventes').length; return { neuf: [P.seances.length && pl(P.seances.length, 'séance'), P.tirs.length && pl(P.tirs.length, 'tir'), P.ventes.length && pl(P.ventes.length, 'vente')].filter(Boolean), mieux: [t && pl(t, 'tir'), v && pl(v, 'vente'), P.mieux.length > t + v && pl(P.mieux.length - t - v, 'séance')].filter(Boolean) }; };
function VoletReprise() {
  const [e, setE] = useState({ q: 'choix' }), [mot, setMot] = useState(''), [tout, setTout] = useState(E.bienvenue), la = useRef(true);
  const lire = async (m, k) => { setE({ q: 'attend', m }); const c = await pont.lireCopie(k); if (!la.current) return; if (!c || c.mot === false) return setE({ q: 'mot', m, faute: 'Ce n\'est pas le bon mot de passe.' }); setE({ q: 'compare', m, c, P: T.comparerCopie(c) }); }, abime = () => setE({ q: 'choix', faute: 'Ce fichier n\'est pas une copie de l\'app, ou il est abîmé.' });
  const choisir = async () => { setMot(''); setE({ q: 'choix' }); const r = await pont.ouvrirCopie(); if (!la.current || !r) return; if (r.faute) return abime(); if (r.chiffre) return setE({ q: 'mot', m: r.manifeste }); lire(r.manifeste, '').catch(x => { console.error(x); abime(); }); };
  useEffect(() => { choisir(); return () => { la.current = false; pont.fermerCopie(); }; }, []);
  async function faire() {
    setE({ ...e, q: 'travail' }); try { const defaire = await T.reprendre(e.c, e.P, tout), n = compter(e.P), F = [...n.neuf, ...n.mieux.map(t => t + ' à jour')]; if (tout && E.bienvenue && e.c.societe) E.bienvenue = false; fermer(); avis(F.length ? `Réimporté : ${enListe(F)}` : 'Réimporté', 'Annuler', defaire); }
    catch (x) { console.error(x); setE({ q: 'choix', faute: 'La reprise s\'est arrêtée. Vérifie la place libre, puis recommence : rien n\'est perdu.' }); }
  }
  const { q, m, P, c } = e, n = P && compter(P), titre = m && html`<p class="copie-titre">${ico.reprendre(24)}<span><b>${m.societe || 'Suivi des tirs'}</b><small class="gris">${m.dossier ? 'Sauvegarde' : 'Copie'} faite ${m.quand ? instant(m.quand) : ''}${m.ordinateur ? `, sur ${m.ordinateur}` : ''}</small></span></p>`;
  return html`<${Volet} titre="Réimporter une copie">
    ${q === 'choix' && html`<p>Choisis une copie reçue, ou dans un dossier de sauvegarde le fichier « Réimporter cette sauvegarde ».</p>${e.faute && html`<p class="faute" role="alert">${e.faute}</p>`}<div class="gestes"><button class="btn plein" onClick=${choisir}>${ico.dossier(20)}Choisir le fichier</button></div>`}
    ${q === 'mot' && html`${titre}<label class="etiq" for="mot">Mot de passe de la copie</label><input id="mot" class="saisir" autocomplete="off" spellcheck=${false} autofocus value=${mot} onInput=${x => setMot(x.target.value)} onKeyDown=${x => { if (x.key === 'Enter' && mot.trim()) { x.preventDefault(); lire(m, mot.trim()).catch(abime); } }} />${e.faute && html`<p class="faute" role="alert">${e.faute}</p>`}<button class="btn plein" disabled=${!mot.trim()} onClick=${() => lire(m, mot.trim()).catch(abime)}>Ouvrir la copie</button>`}
    ${q === 'attend' && html`${titre}<p class="gris" role="status">Lecture de la copie…</p>`}
    ${q === 'travail' && html`${titre}<p class="gris" role="status">Reprise des données et des photos…</p>`}
    ${q === 'compare' && html`${titre}<dl class="compare">${n.neuf.length > 0 && html`<div><dt>À ajouter</dt><dd>${enListe(n.neuf)}</dd></div>`}${n.mieux.length > 0 && html`<div><dt>Plus récent dans la copie</dt><dd>${enListe(n.mieux)}</dd></div>`}${P.photos > 0 && html`<div><dt>Images manquantes ici</dt><dd>${P.photos}</dd></div>`}${P.pareil.tirs + P.pareil.ventes + P.ici > 0 && html`<div class="gris"><dt>Déjà ici, inchangé</dt><dd>${enListe([P.pareil.tirs && pl(P.pareil.tirs, 'tir'), P.pareil.ventes && pl(P.pareil.ventes, 'vente'), P.ici && `${pl(P.ici, 'ligne')} plus récente${P.ici > 1 ? 's' : ''} ici`].filter(Boolean))}</dd></div>`}${P.abime > 0 && html`<div><dt>Illisible, laissé de côté</dt><dd>${P.abime}</dd></div>`}</dl>
      ${P.rien && html`<p>Tout ce que contient cette copie est déjà ici.</p>`}
      ${c.societe && html`<${Case} on=${tout} change=${setTout}>Reprendre aussi le nom, le logo, les couleurs et les prix<//>`}
      <p class="gris"><small>Rien de ce qui est ici n'est effacé. L'app garde les listes actuelles à part avant de commencer.</small></p>
      <div class="volet-fin"><div class="deux"><button class="btn cadre" onClick=${fermer}>Annuler</button><button class="btn plein" disabled=${P.rien && !tout} onClick=${faire}>Réimporter</button></div></div>`}<//>`;
}
Object.assign(T, { VoletDonnees, VoletReprise, SauvegardeEnPanne });
})();
