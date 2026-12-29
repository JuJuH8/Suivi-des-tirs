/* La fenêtre de l'ordinateur : accueil, séance, fiche d'un tir avec les feuilles d'avant et d'après. */
(() => {
'use strict';
const { html, useState, useEffect, useRef } = htmPreact, T = self.Tell, { E, M, pont, maj, TO, CHAMPS, PARTIES, PAIES, ARMES, CALIBRES, COURTS, jourISO, enDate, dateLongue, dateCourte, heure, chf, pl, attend, deListe, programme, mentionsDe, age, dernier, vendues, prix, prixDe, prixVente, nomDe, cle, doutes, paire, seance, titreSeance, groupes, ordre, bilan, stockDe, ditEcart, noterStock, dernierCompte, neuf, aller, ou, avis, ico, ORDI, nomApp, Logo, Compteur, image, Extrait, lire, delier, choisir, nouvelle, versDepart, choixDe, comparer, changer, programmer, verdict, motif } = T;
const NOMS = { avs: 'N° AVS', grade: 'Grade', nom: 'Nom', prenom: 'Prénom', naissance: 'Date de naissance', rue: 'Adresse', lieu: 'NPA et localité' };
const PREUVE = { avs: 'clé de contrôle juste', grade: 'grade connu', nom: 'plusieurs lectures pareilles', prenom: 'plusieurs lectures pareilles', naissance: 'date plausible', rue: 'plusieurs lectures pareilles', lieu: 'NPA et localité concordent' };
const LIEN = { avs: 'Reliées par le numéro AVS.', nom: 'Reliées par le nom et la date de naissance.', main: 'Reliées à la main.' };

const Signal = ({ children }) => html`<small class="signal">${children}</small>`;
const Date2 = ({ d }) => { const x = enDate(d); return html`<span class="jour"><b>${x.getDate()}</b><small>${COURTS[x.getMonth()]}</small>${x.getFullYear() !== new Date().getFullYear() && html`<small>${x.getFullYear()}</small>`}</span>`; };
const Puce = ({ on, clic, children }) => html`<button class="puce" aria-pressed=${on} onClick=${clic}>${children}</button>`;
const relies = () => E.tels.filter(t => t.la);
const EtatTel = () => { const n = relies().length; return html`<button class="lie" onClick=${() => maj({ relier: !E.relier })} aria-expanded=${E.relier}><i class=${'point' + (n ? '' : ' non')}></i>${n ? pl(n, 'téléphone') : 'Relier un téléphone'}</button>`; };

/* Chemin : toujours visible, l'accueil est à une touche */
function Chemin() {
  const { ecran, f, s } = ou(), autre = T.ecrans[ecran]; if (ecran === 'accueil') return html`<b class="chemin">${nomApp()}</b>`;
  return html`<nav class="chemin" aria-label="Chemin"><button onClick=${() => aller('')}>${ico.maison(19)}Accueil</button>${ico.suite(13)}
    ${autre ? html`<b aria-current="page">${autre.titre}</b>` : f ? html`<button onClick=${() => aller('seance/' + s.id)}>${dateCourte(s.date)}</button>${ico.suite(13)}<b aria-current="page">${f.aRelier ? 'À relier' : nomDe(f)}</b>` : html`<b aria-current="page">${dateCourte(s.date)}</b>`}</nav>`;
}

function Fenetre() {
  const { ecran, f, s } = ou(), v = E.volet; if (E.bienvenue) return html`<${T.Bienvenue} />${v && v.t === 'reprise' && html`<${T.VoletReprise} />`}`;
  return html`<header class="titre"><${Logo} t=${40} /><${Chemin} />${E.reste > 0 && html`<span class="travail" role="status"><i></i>${E.reste > 1 ? `${E.reste} photos à lire` : 'Lecture d\'une photo'}</span>`}<button class="donnees-bouton" title="Rapport Excel, sauvegardes, copies" onClick=${() => maj({ volet: { t: 'donnees' } })}>${ico.donnees(20)}<span>Données</span></button><${EtatTel} /><button class="carre reglages" aria-label="Réglages" title="Réglages" onClick=${() => maj({ volet: { t: 'reglages' } })}>${ico.reglages(23)}</button></header>
    ${E.disque && html`<p class="panne" role="alert">${ico.doute(20)}<span>Impossible d'écrire sur le disque : les derniers changements ne sont pas enregistrés. Vérifie la place libre.</span><button onClick=${() => T.enregistrer()}>Réessayer</button></p>`}
    ${E.moteur.etat === 'panne' && html`<p class="panne" role="alert">${ico.doute(20)}<span>Le lecteur ne démarre pas. Ferme et rouvre l'app.</span></p>`}
    <main class="corps">${E.relier ? html`<${Appareiller} />` : f ? html`<${Tir} key=${f.id} f=${f} />` : s ? html`<${Seance} key=${s.id} s=${s} />` : T.ecrans[ecran] ? html`<${T.ecrans[ecran].Page} />` : html`<${Accueil} />`}</main>
    ${E.avis && html`<div class="avis" role="status"><span>${E.avis.texte}</span><button onClick=${() => { const a = E.avis.action; maj({ avis: null }); a(); }}>${E.avis.bouton}</button></div>`}
    ${E.depose && html`<div class="depot"><div>${ico.image(44)}<b>Dépose les photos pour les lire</b></div></div>`}
    ${v && v.t === 'seance' ? html`<${VoletSeance} s=${v.s} />` : v && v.t === 'vente' ? html`<${VoletVente} v=${v.v} />` : v && v.t === 'loupe' ? html`<${Loupe} f=${v.f} k=${v.k} />` : v && v.t === 'reglages' ? html`<${T.Reglages} />` : v && v.t === 'donnees' ? html`<${T.VoletDonnees} onglet=${v.o} />` : v && v.t === 'bilan' ? html`<${T.VoletBilan} s=${v.s} />` : v && v.t === 'reprise' ? html`<${T.VoletReprise} />` : v && T.volets[v.t] ? html`<${T.volets[v.t]} ...${v} />` : ''}`;
}

/* ---------- Relier un téléphone ---------- */
function Code({ url }) {
  const q = qrcode(0, 'M'); q.addData(url); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  return html`<svg viewBox=${`0 0 ${n} ${n}`} shape-rendering="crispEdges" role="img" aria-label="Code à viser avec le téléphone"><path d=${d} fill="currentColor" /></svg>`;
}
function Appareiller() {
  const r = E.reseau, L = relies(), voir = async () => { const x = await pont.reseau(); if (x.url !== E.reseau.url || x.adresses.length !== E.reseau.adresses.length) maj({ reseau: x }); };
  useEffect(() => { voir(); const t = setInterval(voir, 3000); return () => clearInterval(t); }, []); // l'ordinateur change parfois de Wi-Fi
  const changer = async () => { maj({ reseau: await pont.changerCode() }); avis('Nouveau code : les téléphones doivent le viser à nouveau', 'Fermer', () => {}); };
  return html`<div class="relier">
    <div class="qr">${r.url ? html`<${Code} url=${r.url} />` : html`<p>${ico.wifi(40)}Ce ${ORDI} n'est sur aucun Wi‑Fi.</p>`}</div>
    <div><h2>Relier un téléphone</h2>
      ${r.url ? html`<ol><li>Mets le téléphone sur le même Wi‑Fi que ce ${ORDI}.</li><li>Ouvre l'appareil photo et vise ce code.</li><li>Touche le lien : la page s'ouvre, il n'y a rien à installer.</li></ol>`
      : html`<p>Relie le ${ORDI} au Wi‑Fi du stand. S'il n'y en a pas, active le partage de connexion du téléphone et relie le ${ORDI} à ce réseau.</p>`}
      <p class="gris">Les photos passent par le Wi‑Fi, chiffrées avec ce code. Rien ne va sur internet. Le code change chaque jour.</p>
      ${r.url && html`<details><summary>La page ne s'ouvre pas ?</summary><p class="gris">${pont.mac ? 'Si macOS demande d\'accepter les connexions entrantes, accepte : sans cela, le téléphone ne peut pas envoyer ses photos.' : 'Si Windows demande d\'autoriser l\'app sur le réseau, coche les réseaux privés et accepte. Le Wi‑Fi doit être déclaré « Réseau privé » dans les paramètres de Windows.'}</p><p class="gris">Certains Wi‑Fi empêchent les appareils de se parler. Active alors le partage de connexion du téléphone et relie le ${ORDI} à ce réseau : un nouveau code s'affiche ici.</p></details>`}
      ${r.adresses.length > 1 && html`<label class="etiq">Réseau utilisé<select class="saisir" value=${r.ip} onChange=${async e => maj({ reseau: await pont.choisirReseau(e.target.value) })}>${r.adresses.map(a => html`<option key=${a.ip} value=${a.ip}>${a.ip} (${a.nom})</option>`)}</select></label>`}
      ${L.length > 0 && html`<ul class="tels">${L.map(t => html`<li key=${t.id}><i class="point"></i>${t.nom}, relié</li>`)}</ul>`}
      <div class="gestes"><button class="btn plein" onClick=${() => maj({ relier: false })}>${L.length ? 'Terminé' : 'Fermer'}</button><button class="btn cadre" onClick=${changer}>${ico.tourne(18)}Changer le code</button></div></div></div>`;
}

/* ---------- Accueil ---------- */
function Accueil() {
  const S = E.seances.slice().sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0).map(s => [s, bilan(s)]);
  const V = [...S.filter(([s, b]) => !s.essai && b.cash + b.twint + b.offert + b.du + b.flou > 0).map(([s, b]) => ({ id: s.id, date: s.date, titre: 'Séance de tir', detail: [b.essais && pl(b.essais, 'coup d\'essai', 'coups d\'essai'), b.rep && pl(b.rep, 'répétition')].filter(Boolean).join(', '), cash: b.cash, twint: b.twint, du: b.du, flou: b.flou, aller: () => aller(`seance/${s.id}/ventes`) })),
    ...E.ventes.map(v => ({ id: v.id, date: v.date, titre: v.nom ? `Vente à ${v.nom}` : 'Vente de munitions', detail: `${v.n} cartouches ${v.cal}`, note: v.note, cash: v.paie === 'cash' ? v.n * prixVente(v) : 0, twint: v.paie === 'twint' ? v.n * prixVente(v) : 0, du: 0, flou: 0, aller: () => maj({ volet: { t: 'vente', v } }) }))].sort((a, b) => a.date < b.date ? 1 : -1);
  const an = V.length ? V[0].date.slice(0, 4) : String(new Date().getFullYear()), t = k => V.reduce((a, v) => a + (v.date.startsWith(an) ? v[k] : 0), 0); // la caisse de l'année en cours
  return html`<${T.SauvegardeEnPanne} /><div class="accueil">${T.encarts.map((X, i) => html`<${X} key=${i} />`)}
    <section aria-labelledby="t-seances"><div class="chapeau"><h2 id="t-seances">Séances de tir</h2><button class=${'btn ' + (S.length ? 'plein' : 'cadre')} onClick=${() => maj({ volet: { t: 'seance' } })}>${ico.plus(18)}Nouvelle séance</button></div>
      ${S.length ? html`<div class="liste">${S.map(([s, b]) => html`<button key=${s.id} class="ligne" onClick=${() => aller('seance/' + s.id)}><${Date2} d=${s.date} />
          <span class="qui"><b>${titreSeance(s)}</b><small class="gris">${b.lignes ? `${pl(b.tirs - b.aRelier, 'tir')}, ${pl(b.cartouches, 'cartouche')}` : 'Aucune feuille pour l\'instant'}</small></span>
          <span class="fin">${b.aRelier ? html`<${Signal}>${b.aRelier} à relier<//>` : b.attend ? html`<small class="gris">${b.attend} sans résultat</small>` : b.aVoir ? html`<small class="gris">${b.aVoir} à contrôler</small>` : b.lignes > b.liste ? html`<small class="juste">Tout est contrôlé</small>` : b.liste ? html`<small class="gris">Sans feuilles</small>` : ''}${s.id === E.active ? html`<small class="gris"><i class="point"></i>En cours</small>` : ''}</span>${ico.suite(16)}</button>`)}</div>`
      : html`<div class="liste rien"><p>Aucune séance pour l'instant. Relie un téléphone et photographie une première feuille : la séance du jour s'ouvre toute seule.</p>
          <div class="gestes"><button class="btn plein" onClick=${() => maj({ relier: true })}>${ico.tel(19)}Relier un téléphone</button><button class="btn cadre" onClick=${T.essayer}>Essayer avec des feuilles inventées</button></div></div>`}</section>
    <section aria-labelledby="t-ventes"><div class="chapeau"><h2 id="t-ventes">Ventes</h2><button class="btn cadre" onClick=${() => maj({ volet: { t: 'vente' } })}>${ico.plus(18)}Vente de munitions</button></div>
      <div class="liste"><div class="caisse"><p class="gros">${chf(t('cash') + t('twint'))} <small class="gris">CHF encaissés en ${an}</small></p><p class="gris">Cash ${chf(t('cash'))}, Twint ${chf(t('twint'))}${t('du') ? html` <${Signal}>${chf(t('du'))} à encaisser<//>` : ''}${t('flou') ? html` <${Signal}>${chf(t('flou'))} sans paiement noté<//>` : ''}</p></div>
        ${V.map(v => html`<button key=${v.id} class="ligne" onClick=${v.aller}><${Date2} d=${v.date} /><span class="qui"><b>${v.titre}</b><small class="gris">${v.detail}</small>${v.note && html`<small class="note">${v.note}</small>`}</span><span class="fin"><b>${chf(v.cash + v.twint)}</b>${v.du ? html`<${Signal}>${chf(v.du)} à payer<//>` : ''}${v.flou ? html`<${Signal}>${chf(v.flou)} non noté<//>` : ''}</span>${ico.suite(16)}</button>`)}</div></section></div>`;
}

/* ---------- Séance ---------- */
const RATE = { flou: 'pas assez nette, à reprendre', inconnue: 'feuille non reconnue', format: 'ce fichier ne s\'ouvre pas', panne: 'la lecture s\'est arrêtée' };
const Rates = () => E.rates.length > 0 && html`<div class="rates"><b>${E.rates.length > 1 ? `${E.rates.length} photos n'ont pas pu être lues` : 'Une photo n\'a pas pu être lue'}</b><ul>${E.rates.map(r => html`<li key=${r.id}>${r.nom} : ${RATE[r.raison]}</li>`)}</ul><button class="lien" onClick=${() => maj({ rates: [] })}>Fermer</button></div>`;
function Seance({ s }) {
  const b = bilan(s), o = E.lieu.onglet, V = E.fiches.filter(f => f.seance === s.id && !f.aRelier && prix(f) > 0), cal = CALIBRES.filter(k => b.c[k] || k === 'GP90');
  const effacer = () => { const F = E.fiches.filter(f => f.seance === s.id), active = E.active; E.seances = E.seances.filter(x => x !== s); E.fiches = E.fiches.filter(f => f.seance !== s.id); if (active === s.id) E.active = null; aller('');
    avis('Séance supprimée', 'Annuler', () => { E.seances.push(s); E.fiches.push(...F); if (active === s.id && !E.active) E.active = s.id; aller('seance/' + s.id); T.dessiner(); }); };
  return html`<div class="seance">
    <header class="chapeau"><div><h2>${dateLongue(s.date)}</h2><p class="gris">${titreSeance(s)}</p>${s.note && html`<p class="remarque">${s.note}</p>`}</div>
      <div class="outils">${s.id === E.active ? html`<p class="recoit"><i class="point"></i>Reçoit les photos</p>` : !s.essai && html`<button class="btn cadre" onClick=${() => maj({ active: s.id, forcee: s.id })}>${ico.photo(18)}Recevoir les photos ici</button>`}<button class="btn cadre" onClick=${() => T.importer(s)}>${ico.image(18)}Lire des photos</button>${(b.lignes > 0 || s.stock) && html`<button class="btn cadre" onClick=${() => maj({ volet: { t: 'bilan', s } })}>${ico.bilan(18)}Bilan du jour</button>`}<button class="btn cadre carre" aria-label="Modifier la séance" onClick=${() => maj({ volet: { t: 'seance', s } })}>${ico.crayon(18)}</button></div></header>
    <${Rates} />
    ${b.lignes > 0 && html`<div class="compte" style=${`--n:${cal.length + 2}`}>
      <div>${b.liste ? html`<b>${b.tirs - b.aRelier}</b><small>${b.tirs - b.aRelier > 1 ? 'tirs' : 'tir'}${b.rep ? `, dont ${pl(b.rep, 'répétition')}` : ''}</small>` : html`<b>${b.personnes}</b><small>${b.personnes > 1 ? 'tireurs' : 'tireur'}${b.rep ? `, ${pl(b.rep, 'répétition')}` : ''}</small>`}</div>
      ${cal.map(k => html`<div key=${k} class=${k === '9mm' ? 'c9' : ''}><b>${b.c[k]}</b><small>${b.c[k] > 1 ? 'cartouches' : 'cartouche'} ${k}</small></div>`)}
      <div><b>${chf(b.cash + b.twint)}</b><small>CHF encaissés${b.flou ? `, ${chf(b.flou)} non noté` : ''}</small></div></div>`}
    <div class="onglets trois" role="tablist" aria-label="Séance">${[['tirs', 'Tirs', b.tirs], ['ventes', 'Ventes', V.length], ['stock', 'Stock']].map(([k, t, n]) => html`<button key=${k} role="tab" aria-selected=${o === k} onClick=${() => aller('seance/' + s.id + (k === 'tirs' ? '' : '/' + k))}>${t}${n !== undefined && html` <b>${n}</b>`}</button>`)}</div>
    ${o === 'ventes' ? html`<${Ventes} V=${V} b=${b} s=${s} />` : o === 'stock' ? html`<${Stock} s=${s} b=${b} />` : html`<${Tirs} s=${s} />`}
    <button class="lien" onClick=${effacer}>Supprimer la séance</button></div>`;
}

function Tirs({ s }) {
  const G = groupes(s), n = G.reduce((a, g) => a + g[1].length, 0), q = M.plat(E.cherche), L = q ? G.map(([t, F]) => [t, F.filter(f => M.plat(nomDe(f)).includes(q))]) : G, tel = relies().length;
  if (!n) return html`<div class="liste rien"><p>${E.reste ? 'Lecture des photos en cours : les feuilles s\'affichent ici au fur et à mesure.' : s.id !== E.active ? 'Cette séance n\'a pas de feuille.' : tel ? 'Photographie les feuilles avec le téléphone : elles s\'affichent ici au fur et à mesure.' : 'Relie un téléphone, puis photographie les feuilles : elles s\'affichent ici.'}</p>${s.id === E.active && !tel && !E.reste && html`<div class="gestes"><button class="btn plein" onClick=${() => maj({ relier: true })}>${ico.tel(19)}Relier un téléphone</button></div>`}</div>`;
  return html`${n > 6 && html`<label class="chercher">${ico.cherche(19)}<input id="chercher" type="search" aria-label="Chercher un nom" placeholder="Chercher un nom" autocomplete="off" value=${E.cherche} onInput=${e => maj({ cherche: e.target.value })} /></label>`}
    <div class="listes">${L.map(([t, F], i) => F.length > 0 && html`<h3 class=${i ? '' : 'doute'}>${t}<b>${F.length}</b></h3><div class="liste">${F.map(f => html`<${Rang} key=${f.id} f=${f} />`)}</div>`)}
      ${q && !L.some(g => g[1].length) && html`<p class="gris">Personne à ce nom. Les noms écrits à la main se cherchent avec « manuscrit ».</p>`}</div>`;
}
/* Les deux petites feuilles disent d'un coup d'œil ce qui manque : avant, après, ou rien. */
function Rang({ f }) {
  const d = prix(f), paye = f.aRelier || !d ? '' : f.paie ? html`<small class="gris">${chf(d)} ${PAIES[f.paie]}</small>` : html`<${Signal}>${chf(d)} ${deListe(f) ? 'non noté' : 'à payer'}<//>`;
  if (deListe(f)) return html`<button class="rang simple" onClick=${() => aller('tir/' + f.id)}><i class=${f.calibre.v === '9mm' ? 'c9' : ''}></i><span class="qui"><b>${nomDe(f)}</b><small class="gris">${[programme(f), f.calibre.v, f.cat].filter(Boolean).join(', ')}</small></span><span class="fin">${paye}</span></button>`;
  const n = doutes(f).length, v = f.debut || f.fin, faux = paire(f) && !f.verifie && comparer(f).some(c => c[0] === false);
  return html`<button class=${'rang' + (E.neuve === f.id ? ' neuf' : '')} onClick=${() => aller('tir/' + f.id)}>
    <i class=${f.calibre.v === '9mm' ? 'c9' : ''}></i>
    <span class="vues">${['debut', 'fin'].map(k => f[k] ? html`<img key=${k} src=${image(f[k], 'v')} alt=${k === 'debut' ? 'Feuille d\'avant' : 'Feuille d\'après'} loading="lazy" decoding="async" />` : html`<u key=${k}></u>`)}</span>
    <span class="qui"><b>${nomDe(f)}</b>${f.genre === 'manuscrit' && !f.nom.v && v.bande && html`<img class="main" src=${image(v, 'n')} alt="Nom écrit à la main" />`}<small class="gris">${programme(f)}, ${f.calibre.v}</small></span>
    <span class="fin">${f.aRelier ? html`<${Signal}>À relier<//>` : n ? html`<${Signal}>${n} à vérifier<//>` : faux ? html`<${Signal}>À comparer<//>` : attend(f) ? html`<small class="gris">Résultat attendu</small>` : !f.debut ? html`<small class="gris">Sans feuille d'avant</small>` : f.verifie ? html`<small class="juste">${ico.double(16)}Contrôlé</small>` : html`<small class="juste">${ico.lien(15)}Relié</small>`}
      ${paye}</span></button>`;
}

function Ventes({ V, b, s }) {
  if (!V.length) return html`<div class="liste rien"><p>Rien de vendu. Les coups d'essai et les répétitions notés sur les tirs s'affichent ici.</p></div>`;
  return html`<div class="liste">${V.slice().sort((x, y) => !!x.paie - !!y.paie || dernier(y) - dernier(x)).map(f => html`<button key=${f.id} class="ligne" onClick=${() => aller('tir/' + f.id)}><span class="qui"><b>${nomDe(f)}</b><small class="gris">${[f.essais && pl(f.essais, 'coup d\'essai', 'coups d\'essai'), f.rep && f.to.fait && `répétition, ${TO} coups`].filter(Boolean).join(' et ')}</small></span><span class="fin"><b>${chf(f.paie === 'offert' ? 0 : prix(f))}</b>${f.paie ? html`<small class="gris">${PAIES[f.paie]}</small>` : html`<${Signal}>${deListe(f) ? 'non noté' : 'à payer'}<//>`}</span>${ico.suite(16)}</button>`)}
    <dl class="total">${[['Cash', b.cash], ['Twint', b.twint], ...(b.du ? [['À encaisser', b.du]] : []), ...(b.flou ? [['Paiement non noté', b.flou]] : [])].map(([t, n]) => html`<div><dt>${t}</dt><dd>${chf(n)}</dd></div>`)}</dl></div>
    <p class="gris"><small>${pl(V.reduce((a, f) => a + vendues(f), 0), 'cartouche vendue', 'cartouches vendues')} à ${chf(prixDe(s))} CHF.</small></p>`;
}

/* Deux nombres par calibre suffisent, au départ et à la fin : les cartouches sorties sont déjà dans les tirs. */
const entier = t => { const n = t.replace(/[\s'’]/g, ''); return n === '' ? null : /^\d{1,6}$/.test(n) ? +n : undefined; }; // « 2'150 » s'écrit aussi
function Stock({ s, b }) {
  const L = stockDe(s), vendues = L.filter(x => x.vendues).map(x => `${x.vendues} ${x.cal}`), ecrit = (x, k) => { const n = k === 'depart' ? x.note : x.compte; return n === null ? '' : n; };
  const champ = (x, k, nom) => html`<input class="saisir" inputmode="numeric" autocomplete="off" aria-label=${`${x.cal}, ${nom}`} placeholder=${k === 'depart' && x.tenu !== null ? x.tenu : ''} value=${ecrit(x, k)} onInput=${e => { const n = entier(e.target.value); if (n === undefined) e.target.value = ecrit(x, k); else noterStock(s, x.cal, k, n); }} />`;
  return html`<div class="liste stock"><table><thead><tr><th scope="col">Calibre</th><th scope="col">Au départ</th><th scope="col">Sorties</th><th scope="col">Devrait rester</th><th scope="col">Compté à la fin</th><th scope="col">Écart</th></tr></thead>
      <tbody>${L.map(x => { const d = x.depart === null && dernierCompte(s, x.cal), n = d && d.stock[x.cal].compte; return html`<tr key=${x.cal} class=${x.cal === '9mm' ? 'c9' : ''}><th scope="row">${x.cal}</th><td>${champ(x, 'depart', 'au départ')}${d && html`<button class="lien" onClick=${() => noterStock(s, x.cal, 'depart', n)}>Reprendre ${n}, compté le ${dateCourte(d.date)}</button>`}${x.tenu !== null && x.tenu !== x.note && html`<small class="gris tenu">${x.note === null ? 'd\'après le stock' : `${x.tenu} d'après le stock`}</small>`}</td><td>${x.sorties}</td><td>${x.attendu === null ? '' : x.attendu < 0 ? html`<${Signal}>${x.attendu}<//>` : x.attendu}</td><td>${champ(x, 'compte', 'compté à la fin')}</td><td>${x.ecart === null ? '' : x.ecart ? html`<${Signal}>${ditEcart(x.ecart)}<//>` : html`<small class="juste">${ico.oui(16)}Juste</small>`}</td></tr>`; })}</tbody></table></div>
    <p class="gris"><small>Sorties : toutes les cartouches des tirs de cette séance, coups d'essai et répétitions compris${vendues.length ? `, et les munitions vendues le même jour (${vendues.join(', ')})` : ''}.${b.aRelier ? ` ${b.aRelier > 1 ? `Les ${b.aRelier} feuilles à relier ne sont pas encore comptées` : 'La feuille à relier n\'est pas encore comptée'}.` : ''}</small></p>`;
}

/* ---------- Fiche d'un tir ---------- */
function Tir({ f }) {
  const s = seance(f.seance), L = ordre(s), i = L.indexOf(f), vers = d => { const x = L[i + d]; if (x) aller('tir/' + x.id); }, liste = deListe(f), v = f.fin || f.debut, bande = !liste && v.h / v.w > 2;
  useEffect(() => { const t = e => { if (e.target.closest('input,select,dialog') || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === 'ArrowLeft') vers(-1); else if (e.key === 'ArrowRight') vers(1); }; addEventListener('keydown', t); return () => removeEventListener('keydown', t); });
  const effacer = () => { const k = E.fiches.indexOf(f); E.fiches = E.fiches.filter(x => x !== f); T.suivreTel(f.id, { etape: 'accueil' }); aller('seance/' + f.seance); avis('Tir supprimé', 'Annuler', () => { E.fiches.splice(k, 0, f); aller('tir/' + f.id); T.dessiner(); }); };
  return html`<article class=${'fiche' + (bande ? ' bande' : liste ? ' de-liste' : '')}><header class=${f.calibre.v === '9mm' ? 'c9' : ''}><div><h2>${f.aRelier ? (T.meme(f) ? 'À relier' : 'Pas de correspondance') : nomDe(f)}</h2><p>${[programme(f, ' points'), f.calibre.v].join(', ')}</p></div>
      <div class="pas-a-pas"><button aria-label="Tir précédent" disabled=${i < 1} onClick=${() => vers(-1)}>${ico.retour(20)}</button><span>${i + 1} sur ${L.length}</span><button aria-label="Tir suivant" disabled=${i > L.length - 2} onClick=${() => vers(1)}>${ico.suite(20)}</button></div></header>
    <div class="dossier">${!liste && html`<div class="deux-feuilles"><${Feuille} f=${f} k="debut" /><${Feuille} f=${f} k="fin" /></div>`}
      <div class="cote"><${Controle} f=${f} L=${L} i=${i} />
      ${!f.aRelier && html`<div class="donnees"><section><h3>Résultat</h3>${PARTIES.map(p => html`<${Resultat} key=${p} f=${f} p=${p} />`)}${mentionsDe(f) && html`<p>${mentionsDe(f)}</p>`}<${Verdict} f=${f} /><${Programmes} f=${f} /></section>
        <section><h3>Munitions</h3><${Munition} f=${f} /><${Vente} f=${f} /></section>
        <section><h3>Tireur</h3>
          ${liste ? html`<div class="champ"><label for="nom-main">Nom<span class="gris">${f.nom.main ? 'écrit à la main' : f.nom.v ? 'noté dans la liste' : 'non noté dans la liste'}</span></label><input id="nom-main" placeholder="Écrire le nom si utile" autocomplete="off" spellcheck=${false} value=${f.nom.v} onInput=${e => { f.nom = { ...f.nom, v: e.target.value, sur: true, main: true }; T.dessiner(); }} /></div><p>${[{ H: 'Homme', F: 'Femme' }[f.sexe], age(f.cat)].filter(Boolean).join(', ')}</p>`
          : f.genre === 'etiquette' ? CHAMPS.filter(k => !f[k].absent).map(k => html`<${Champ} key=${k} f=${f} k=${k} />`)
          : html`<div class="champ"><label for="nom-main">Nom<span class="gris">${f.genre === 'manuscrit' ? 'écrit à la main' : 'vide sur la feuille'}</span></label>${f.genre === 'manuscrit' && (f.debut || f.fin).bande && html`<img class="ecriture" src=${image(f.debut || f.fin, 'n')} alt="Nom écrit à la main" />`}<input id="nom-main" placeholder=${f.genre === 'manuscrit' ? 'Manuscrit (écrire le nom si utile)' : 'Écrire le nom'} autocomplete="off" spellcheck=${false} value=${f.nom.v} onInput=${e => { f.nom = { ...f.nom, v: e.target.value, sur: true, main: true }; T.dessiner(); }} /></div>`}</section></div>`}</div></div>
    ${!liste && html`<${Methode} f=${f} />`}<div class="pied"><button class="lien" onClick=${effacer}>${f.aRelier ? 'Supprimer cette feuille' : 'Supprimer ce tir'}</button></div></article>`;
}

function Feuille({ f, k }) {
  const v = f[k], avant = k === 'debut', pc = z => `left:${z.x0 / v.w * 100}%;top:${z.y0 / v.h * 100}%;width:${(z.x1 - z.x0) / v.w * 100}%;height:${(z.y1 - z.y0) / v.h * 100}%`;
  const etat = z => f[z].sur || (z === 'nom' && f.genre !== 'etiquette') ? '' : ' d', autre = f[avant ? 'fin' : 'debut'];
  return html`<figure class="vue-feuille"><figcaption><b>${avant ? 'Avant le tir' : 'Après le tir'}</b><span>${v ? heure(v) : ''}</span></figcaption>
    ${v ? html`<button class="plat" style=${`aspect-ratio:${v.w}/${v.h}`} aria-label=${`Agrandir la feuille ${avant ? 'd\'avant' : 'd\'après'}`} onClick=${() => maj({ volet: { t: 'loupe', f, k } })}><img src=${image(v)} alt=${`Feuille ${avant ? 'd\'avant' : 'd\'après'} le tir, remise à plat`} decoding="async" />${v.zones.map(([z, r]) => f[z] && html`<span key=${z} class=${'zone' + etat(z) + (E.vif === z ? ' vif' : '')} style=${pc(r)}></span>`)}</button>`
    : html`<div class="manque" style=${autre ? `aspect-ratio:${autre.w}/${autre.h}` : ''}><p>${avant ? (f.aRelier ? 'À choisir' : 'Pas de feuille d\'avant') : 'Pas encore de résultat'}</p></div>`}</figure>`;
}

/* La question de la fiche : ces deux feuilles vont-elles ensemble ? On ne montre que le haut de l'étiquette : AVS, grade, nom. */
function Controle({ f, L, i }) {
  if (deListe(f)) return html`<aside class="controle"><h3>Sans feuille</h3><p class="gris">Repris d'une liste${f.ligne ? `, ligne ${f.ligne}` : ''}. Aucune photo de la feuille.</p></aside>`;
  if (f.aRelier) return html`<aside class="controle"><p>${motif(f)}</p><${Choix} f=${f} /></aside>`;
  if (!f.fin) { const r = L.filter(x => x.aRelier); return html`<aside class="controle"><h3>La feuille d'après manque</h3><p class="gris">${f.genre === 'etiquette' ? 'Photographiée après le tir, elle se place ici toute seule.' : 'Photographiée après le tir, elle sera à relier à la main, car le nom est manuscrit.'}</p>${r.length > 0 && html`<button class="btn cadre" onClick=${() => aller('tir/' + r[0].id)}>${ico.lien(18)}Voir ${r.length > 1 ? `les ${r.length} feuilles` : 'la feuille'} à relier</button>`}</aside>`; }
  if (!f.debut) { const n = L.filter(attend).length; return html`<aside class="controle"><h3>La feuille d'avant manque</h3><p class="gris">Ce tir a été enregistré avec la feuille d'après seulement.</p>${n > 0 && html`<button class="btn cadre" onClick=${() => { f.aRelier = true; T.relireEncre(f).then(T.dessiner); T.dessiner(); }}>${ico.lien(18)}Choisir sa feuille d'avant</button>`}</aside>`; }
  const C = comparer(f), faux = C.some(c => c[0] === false), tour = [...L.slice(i + 1), ...L.slice(0, i)].filter(x => paire(x) && !x.verifie);
  return html`<aside class="controle"><h3>${f.verifie ? html`<span class="juste">${ico.double(22)}Contrôlé</span>` : 'Même tireur sur les deux ?'}</h3>
    <div class="noms">${[['debut', 'Avant'], ['fin', 'Après']].map(([k, n]) => html`<figure key=${k}><figcaption>${n}</figcaption>${f[k].identite ? html`<img src=${image(f[k], 'i')} style=${`aspect-ratio:${(f[k].ratio / .61).toFixed(3)}`} alt=${`Nom sur la feuille d'${n.toLowerCase()}`} />` : html`<p class="gris">Pas de nom sur cette feuille</p>`}</figure>`)}</div>
    <ul class="points">${C.map(([ok, t]) => html`<li key=${t} class=${ok ? 'juste' : ok === false ? 'faux' : 'gris'}>${ok ? ico.oui(17) : ok === false ? ico.doute(17) : ico.moins(17)}<span>${t}</span></li>`)}</ul>
    <p class="gris"><small>${LIEN[f.lien] || ''}</small></p>
    <div class="decider">${f.verifie ? tour.length > 0 && html`<button class="btn plein" onClick=${() => aller('tir/' + tour[0].id)}>Suivant à contrôler (${tour.length})</button>` : html`<button class=${'btn ' + (faux ? 'cadre' : 'plein')} onClick=${() => { f.verifie = true; T.dessiner(); }}>${ico.oui(19)}Oui, c'est juste</button>`}
      <button class=${'btn ' + (faux && !f.verifie ? 'plein' : 'cadre')} onClick=${() => delier(f)}>${ico.delie(19)}Non, délier</button></div></aside>`;
}
function Choix({ f }) {
  const { liste, ecartees } = choixDe(f), douteux = PARTIES.every(p => !f[p].lu || f[p].total === null);
  return html`<div class="choisir">
    ${liste.length > 0 && html`<h3>${liste.length > 1 ? 'Laquelle est sa feuille d\'avant ?' : 'Est-ce sa feuille d\'avant ?'}</h3>`}
    ${liste.map(({ d, proche, papier }) => html`<button key=${d.id} class=${'cand' + (proche ? ' proche' : '')} onClick=${() => choisir(f, d)}>
      ${(d.debut || d.fin).identite && html`<img src=${image(d.debut || d.fin, 'i')} alt="Nom sur la feuille d'avant" />`}
      <span><b>${nomDe(d)}</b><small>${d.calibre.v}, ${d.debut ? 'avant, ' + heure(d.debut) : 'sans feuille d\'avant'}</small></span>${proche ? html`<em>${ico.oui(16)}La plus ressemblante</em>` : papier ? html`<em class="doute">${ico.doute(16)}Même personne, autre distance</em>` : ''}</button>`)}
    ${ecartees > 0 && html`<p class="ecart"><small>${ecartees > 1 ? `${ecartees} autres feuilles sans résultat sont écartées` : 'Une autre feuille sans résultat est écartée'} : autre personne ou autre distance.</small></p>`}
    <button class="btn cadre" onClick=${() => nouvelle(f)}>${liste.length ? 'Aucune : nouvelle ligne' : 'Créer une nouvelle ligne'}</button>
    ${douteux && html`<button class="lien" onClick=${() => versDepart(f)}>Pas encore tiré : c'est une feuille d'avant</button>`}</div>`;
}

function Champ({ f, k }) {
  const c = f[k];
  return html`<div class=${'champ' + (c.sur ? '' : ' d')}><label for=${'c-' + k}>${c.titre || NOMS[k]}<span class=${c.sur ? 'juste' : 'doute'}>${c.main ? 'confirmé à la main' : c.sur ? (c.code ? 'lu dans le code de l\'étiquette' : PREUVE[k]) : c.v ? 'à vérifier' : 'non lu'}</span></label>
    <${Extrait} c=${c} haut=${34} /><input id=${'c-' + k} value=${c.v} autocomplete="off" spellcheck=${false} onFocus=${() => maj({ vif: k })} onBlur=${() => maj({ vif: null })} onInput=${e => { f[k] = { ...c, v: e.target.value, sur: true, main: true, code: false }; T.dessiner(); }} />
    ${!c.sur && c.v && html`<button class="btn cadre" onClick=${() => { f[k] = { ...c, sur: true, main: true }; T.dessiner(); }}>${ico.oui(18)}C'est juste</button>`}</div>`;
}

/* Les coups, série par série, avec leur image quand il faut regarder. Chaque coup se corrige ; le total suit. */
function Resultat({ f, p }) {
  const q = f[p], nom = p === 'to' ? (f.rep ? 'Répétition du tir obligatoire' : 'Tir obligatoire') : 'Tir en campagne', r = M.PROGRAMMES[cle(f, p)], [voir, setVoir] = useState(false); if (!q.fait) return null;
  if (deListe(f)) return html`<div class="champ"><label for=${'total-' + p}>${nom}<span class="gris">${q.total === null ? 'points non notés' : q.main ? 'points écrits à la main' : 'points notés dans la liste'}</span></label><input id=${'total-' + p} inputmode="numeric" placeholder="Total des points" value=${q.total === null ? '' : q.total} onChange=${e => { const t = e.target.value.trim(), n = Number(t); if (t && !(Number.isInteger(n) && n >= 0 && n <= r.max.reduce((a, b) => a + b, 0))) e.target.value = q.total === null ? '' : q.total; else { Object.assign(q, { total: t ? n : null, lu: !!t, main: !!t }); T.dessiner(); } }} /></div>`;
  if (!q.lu) return html`<div class="champ"><div class="nom">${nom}<span class="gris">résultat attendu</span></div></div>`;
  const ouvert = !q.sur || voir, complet = q.coups.length === r.coups, max = Math.max(...r.max);
  const corriger = (n, v) => { q.coups = q.coups.map((c, i) => i === n ? v : c); let k = 0; q.passes = q.passes.map(s => s.map(() => q.coups[k++])); q.doutes = (q.doutes || q.coups.map(() => false)).map((d, i) => i === n ? false : d); Object.assign(q, { total: q.coups.reduce((a, b) => a + b, 0), main: true, pb: [], sur: complet && !q.doutes.some(Boolean) }); T.dessiner(); };
  let k = 0;
  return html`<div class=${'champ' + (q.sur ? '' : ' d')}><div class="nom">${nom}<span class=${q.sur ? 'juste' : 'doute'}>${q.main && q.sur ? 'corrigé à la main' : q.sur ? `${r.coups} coups, la somme donne le total` : 'à vérifier'}</span></div>
    ${q.total !== null && html`<p class="gros">${q.total} <small class="gris">points</small></p>`}
    ${q.passes.length > 0 && html`<div class=${'series' + (ouvert ? ' ouvertes' : '')}>${q.passes.map((s, i) => html`<div key=${i} class="serie">${ouvert && q.zs && q.zs[i] && html`<${Extrait} c=${q} z=${q.zs[i]} alt=${`Série ${i + 1} sur la photo`} />`}
      <div>${s.map(v => { const n = k++; return ouvert ? html`<input key=${n} class=${q.doutes && q.doutes[n] ? 'd' : ''} inputmode="numeric" aria-label=${`Coup ${n + 1}`} value=${v} onFocus=${e => e.target.select()} onChange=${e => { const x = parseInt(e.target.value, 10); if (x >= 0 && x <= max) corriger(n, x); else e.target.value = v; }} />` : html`<b key=${n}>${v}</b>`; })}<i>${s.reduce((a, b) => a + b, 0)}</i></div></div>`)}</div>`}
    ${!q.passes.length && q.z && html`<${Extrait} c=${q} alt="Résultats sur la photo" classe="haute" />`}
    ${!complet && html`<input inputmode="numeric" aria-label=${`Total, ${nom}`} placeholder="Total de la feuille" value=${q.total === null ? '' : q.total} onChange=${e => { const n = parseInt(e.target.value, 10); if (n >= 0) { Object.assign(q, { total: n, sur: true, main: true, pb: [] }); T.dessiner(); } }} />`}
    ${!q.sur && q.pb.length > 0 && html`<p class="doute">${q.brut ? 'Il y a des résultats, mais leur présentation est encore inconnue du lecteur.' : q.pb.join(' ; ').replace(/^./, c => c.toUpperCase()) + '.'}</p>`}
    ${!q.sur && complet ? html`<button class="btn cadre" onClick=${() => { Object.assign(q, { sur: true, main: true, pb: [], doutes: null }); T.dessiner(); }}>${ico.oui(18)}Les coups affichés sont justes</button>` : q.passes.length > 0 && q.sur && html`<button class="lien" onClick=${() => setVoir(!voir)}>${voir ? 'Refermer' : 'Voir et corriger les coups'}</button>`}</div>`;
}
const Verdict = ({ f }) => { const v = verdict(f); return v && html`<p class=${'verdict ' + (v.ok ? 'juste' : 'faux')}>${v.ok ? ico.oui(21) : ico.doute(21)}<span>${v.t}</span></p>`; };
function Programmes({ f }) {
  const b = (on, nom, q, k) => html`<button class="puce" aria-pressed=${on} onClick=${() => programmer(f, k)}>${nom}<small>${!on ? 'non' : !q.lu ? (deListe(f) ? 'oui' : 'attendu') : q.total === null ? 'à compléter' : `${q.total} points`}</small></button>`;
  return html`<div class="choix trois">${b(f.to.fait && !f.rep, 'Obligatoire', f.to, 'to')}${b(f.to.fait && f.rep, 'Répétition', f.to, 'rep')}${b(f.tc.fait, 'Campagne', f.tc, 'tc')}</div>`;
}
/* La munition vient de l'arme cochée sur la feuille : F ass 90 tire de la GP90, F ass 57 et mousqueton de la GP11. */
function Munition({ f }) {
  const c = f.calibre, d = f.fin && !c.sur, texte = c.main ? 'choisie à la main' : deListe(f) ? 'notée dans la liste' : f.arme ? `${ARMES[f.arme]} coché` : f.dist === '25' ? 'papier bleu' : f.fin ? 'case de l\'arme à vérifier' : 'l\'arme n\'est pas encore cochée';
  return html`<div class=${'champ' + (d ? ' d' : '')}><div class="nom">Munition<span class=${d ? 'doute' : c.sur ? 'juste' : 'gris'}>${texte}</span></div><div class="choix">${(f.dist === '25' || deListe(f) ? ['9mm', 'GP90', 'GP11'] : ['GP90', 'GP11']).map(k => html`<${Puce} on=${c.v === k} clic=${() => changer(f, { calibre: { v: k, sur: true, main: true }, dist: k === '9mm' ? '25' : '300' })}>${k}<//>`)}</div></div>`;
}
function Vente({ f }) {
  const d = prix(f), n = f.essais;
  return html`<fieldset><legend>Coups d'essai vendus</legend><div class="choix">${[0, 5, 10].map(v => html`<${Puce} on=${n === v} clic=${() => changer(f, { essais: v })}>${v}<//>`)}<${Compteur} n=${n} nom="coups d'essai" change=${essais => changer(f, { essais })} /></div></fieldset>
    ${d > 0 && html`<fieldset><legend>${deListe(f) && !f.paie ? 'Paiement non noté' : 'À payer'} : ${chf(d)} CHF${f.rep ? ', répétition comprise' : ''}</legend><div class="choix">${Object.entries(PAIES).map(([k, t]) => html`<${Puce} on=${f.paie === k} clic=${() => changer(f, { paie: f.paie === k ? '' : k })}>${t}<//>`)}</div></fieldset>`}`;
}

function Methode({ f }) {
  const v = f.fin || f.debut;
  return html`<details><summary>Comment les feuilles sont lues et reliées, sans IA</summary><ol>
    <li>${v.bords ? 'Les quatre bords de la feuille sont repérés sur la photo, puis la feuille est remise à plat.' : 'Les bords ne se voient pas assez : la feuille est remise à plat d\'après ce qui est imprimé dessus.'}</li>
    <li>Le code carré de l'étiquette donne le numéro AVS, avec sa propre correction d'erreurs. Le grade, le nom et la date sont comparés à des modèles de lettres, avec le moteur d'origine de Tesseract.</li>
    <li>${v.modele === 'elo-300' ? 'Chaque coup imprimé est comparé aux dix chiffres de l\'imprimante du stand. Les numéros des coups servent de repères.' : 'Chaque signe imprimé est comparé à des modèles de lettres.'}</li>
    <li>Des calculs contrôlent le résultat : clé du numéro AVS, date plausible, sous-totaux et total égaux à la somme des coups.</li>
    <li>${f.dist === '25' ? 'La couleur du papier donne la munition.' : 'La case cochée donne l\'arme, donc la munition.'}</li>
    <li>La feuille d'après est reliée à celle d'avant par le numéro AVS, sinon par le nom et la date de naissance. Pour un nom écrit à la main, l'encre des deux photos est comparée point par point : la plus ressemblante est proposée, et c'est toi qui choisis.</li></ol>
    <small class="gris">Lue en ${(v.ms / 1000).toFixed(1).replace('.', ',')} s sur ce ${ORDI}. Aucun réseau de neurones, aucune connexion à internet.</small></details>`;
}

/* ---------- Volets ---------- */
const fermer = () => maj({ volet: null });
function Volet({ titre, classe, children }) {
  const r = useRef();
  useEffect(() => { const d = r.current; d.showModal(); return () => d.close(); }, []);
  return html`<dialog ref=${r} class=${classe || ''} aria-label=${titre} onCancel=${e => { e.preventDefault(); fermer(); }} onClick=${e => e.target === r.current && fermer()}>
    <div class="volet-tete"><h2>${titre}</h2><button class="carre" aria-label="Fermer" onClick=${fermer}>${ico.fermer(20)}</button></div><div class="volet-corps">${children}</div></dialog>`;
}
function VoletSeance({ s }) {
  const [d, setD] = useState({ date: s ? s.date : jourISO(), to: !s || s.prog.includes('to'), tc: !s || s.prog.includes('tc'), note: s && s.note || '' }), pret = /^\d{4}-\d\d-\d\d$/.test(d.date) && (d.to || d.tc);
  function valider() {
    const prog = [d.to && 'to', d.tc && 'tc'].filter(Boolean), note = net(d.note) || undefined;
    if (s) { Object.assign(s, { date: d.date, prog, note }); return fermer(); }
    const n = { id: neuf('s'), date: d.date, prog, prix: E.tarif.tir, note }; E.seances.push(n); E.active = E.forcee = n.id; E.volet = null; aller('seance/' + n.id); T.dessiner();
  }
  return html`<${Volet} titre=${s ? 'Modifier la séance' : 'Nouvelle séance'}><label class="etiq" for="date">Date</label><input id="date" class="saisir" type="date" value=${d.date} onInput=${e => setD({ ...d, date: e.target.value })} />
    <fieldset><legend>Au programme</legend><div class="choix"><${Puce} on=${d.to} clic=${() => setD({ ...d, to: !d.to })}>Obligatoire<//><${Puce} on=${d.tc} clic=${() => setD({ ...d, tc: !d.tc })}>Campagne<//></div></fieldset>
    <label class="etiq" for="note-s">Commentaire</label><input id="note-s" class="saisir" maxlength="300" autocomplete="off" value=${d.note} onInput=${e => setD({ ...d, note: e.target.value })} />
    <button class="btn plein" disabled=${!pret} onClick=${valider}>${s ? 'Enregistrer' : 'Ouvrir la séance'}</button><//>`;
}
/* Une vente se termine par le paiement : une touche et c'est noté. Une vente déjà notée se corrige, puis s'enregistre. */
const Case = ({ on, change, children }) => html`<label class="cocher"><span><input type="checkbox" checked=${on} onChange=${e => change(e.target.checked)} />${ico.oui(17)}</span>${children}</label>`;
const net = t => t.replace(/\s+/g, ' ').trim();
function VoletVente({ v }) {
  const [d, setD] = useState({ date: jourISO(), cal: 'GP90', n: 20, paie: '', note: '', nom: '', ...v, avecNom: !!(v && v.nom) }), nom = useRef(), du = d.n * (v ? prixVente(v) : E.tarif.libre), pret = /^\d{4}-\d\d-\d\d$/.test(d.date), mettre = p => setD(d => ({ ...d, ...p }));
  function valider(paie) { const x = { date: d.date, cal: d.cal, n: d.n, paie, note: net(d.note), nom: d.avecNom ? net(d.nom) : '' }; if (v) Object.assign(v, x); else E.ventes.push({ id: neuf('v'), ...x, pu: E.tarif.libre }); fermer(); }
  function effacer() { const k = E.ventes.indexOf(v); E.ventes = E.ventes.filter(x => x !== v); fermer(); avis('Vente supprimée', 'Annuler', () => { E.ventes.splice(k, 0, v); T.dessiner(); }); }
  const entree = e => { if (v && pret && e.key === 'Enter' && !e.isComposing) { e.preventDefault(); valider(d.paie); } }; // sans cela, Entrée rouvrirait la vente dans la liste
  return html`<${Volet} titre=${v ? `Vente du ${dateCourte(v.date)}` : 'Vente de munitions'}>
    <label class="etiq" for="date-v">Date</label><input id="date-v" class="saisir" type="date" value=${d.date} onInput=${e => mettre({ date: e.target.value })} />
    <fieldset><legend>Calibre</legend><div class="choix">${CALIBRES.map(c => html`<${Puce} on=${d.cal === c} clic=${() => mettre({ cal: c })}>${c}<//>`)}</div></fieldset>
    <fieldset><legend>Cartouches vendues</legend><div class="choix">${[10, 20, 50, 100].map(n => html`<${Puce} on=${d.n === n} clic=${() => mettre({ n })}>${n}<//>`)}</div><div class="choix" style="margin-top:8px"><${Compteur} n=${d.n} nom="cartouches" pas=${10} min=${10} change=${n => mettre({ n })} /></div></fieldset>
    <label class="etiq" for="note-v">Commentaire</label><input id="note-v" class="saisir" maxlength="200" autocomplete="off" value=${d.note} onInput=${e => mettre({ note: e.target.value })} onKeyDown=${entree} />
    <div class="avec-nom"><${Case} on=${d.avecNom} change=${on => { mettre({ avecNom: on }); if (on) requestAnimationFrame(() => nom.current && nom.current.focus()); }}>Ajouter le nom et le prénom<//>
      ${d.avecNom && html`<input ref=${nom} class="saisir" aria-label="Nom et prénom" maxlength="80" autocomplete="off" value=${d.nom} onInput=${e => mettre({ nom: e.target.value })} onKeyDown=${entree} />`}</div>
    ${v && html`<fieldset><legend>Paiement</legend><div class="choix">${Object.entries(PAIES).map(([k, t]) => html`<${Puce} on=${d.paie === k} clic=${() => mettre({ paie: k })}>${t}<//>`)}</div></fieldset>`}
    <div class="volet-fin"><p class="somme"><span>${d.n} cartouches ${d.cal}</span><b>${chf(d.paie === 'offert' ? 0 : du)} CHF</b></p>
      ${v ? html`<div class="deux"><button class="lien" onClick=${effacer}>Supprimer cette vente</button><button class="btn plein" disabled=${!pret} onClick=${() => valider(d.paie)}>Enregistrer</button></div>`
      : html`<div class="choix">${Object.entries(PAIES).map(([k, t]) => html`<button key=${k} class=${'btn ' + (k === 'offert' ? 'cadre' : 'plein')} disabled=${!pret} onClick=${() => valider(k)}>${t}</button>`)}</div>`}</div><//>`;
}
/* Les deux feuilles au même endroit : passer de l'une à l'autre fait ressortir la moindre différence. */
function Loupe({ f, k }) {
  const [face, setFace] = useState(k), deux = f.debut && f.fin, autre = () => deux && setFace(face === 'debut' ? 'fin' : 'debut');
  return html`<${Volet} titre=${f.aRelier ? 'Feuille à relier' : nomDe(f)} classe="loupe">
    ${deux ? html`<div class="faces">${[['debut', 'Avant'], ['fin', 'Après']].map(([x, n]) => html`<button key=${x} aria-pressed=${face === x} onClick=${() => setFace(x)}>${n} <span>${heure(f[x])}</span></button>`)}</div>` : ''}
    <div class="grand" onClick=${autre}>${['debut', 'fin'].map(x => f[x] && html`<img key=${x} src=${image(f[x])} hidden=${face !== x} alt=${x === 'debut' ? 'Feuille d\'avant le tir' : 'Feuille d\'après le tir'} />`)}</div>
    ${deux && html`<p class="gris"><small>Clique sur la feuille pour passer de l'une à l'autre.</small></p>`}<//>`;
}
Object.assign(T, { Fenetre, relies, Volet, Puce, Case, fermer, entier, net });
})();
