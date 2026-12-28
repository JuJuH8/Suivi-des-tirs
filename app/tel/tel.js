/* La page du téléphone : prendre la photo, montrer ce que l'ordinateur a lu, noter les coups d'essai et le paiement.
   Elle ne garde rien : la photo part chiffrée vers l'ordinateur, par le Wi-Fi, et l'écran vient de lui. */
(() => {
'use strict';
const { html, render } = htmPreact, T = self.Tell, { ico, ORDI, nomApp, Logo, Cible, Compteur, PAIES, chf, pl } = T, app = document.getElementById('app');
const octets = t => { try { const s = atob(t.replace(/-/g, '+').replace(/_/g, '/')), o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i); return o; } catch (e) { return new Uint8Array(0); } };
const hasard = n => { const o = new Uint8Array(n); crypto.getRandomValues(o); return Array.from(o, x => (x % 36).toString(36)).join(''); };
const garde = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { /* navigation privée */ } return v || null; };
const cle = octets(location.hash.slice(1)), moi = garde('tel') || garde('tel', hasard(16)), appareil = /iPhone/.test(navigator.userAgent) ? 'iPhone' : /iPad|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1 ? 'iPad' : /Android/.test(navigator.userAgent) ? 'Android' : 'Téléphone';
const S = { v: 0, vue: null, liaison: 'ouverture', envoi: null }; // envoi : la photo en cours, gardée jusqu'à ce que l'ordinateur l'ait
const dessiner = () => render(html`<${Page} />`, app);
const maj = p => { const avant = S.vue && S.vue.etape, e = S.envoi && S.envoi.etat; Object.assign(S, p); dessiner(); if ((S.vue && S.vue.etape) !== avant || (S.envoi && S.envoi.etat) !== e) scrollTo(0, 0); };

/* ---------- Messages chiffrés ---------- */
const plume = new TextEncoder(), lecteur = new TextDecoder();
function fermerPli(entete, corps) {
  const h = plume.encode(JSON.stringify({ ...entete, tel: moi, nom: appareil })), d = new Uint8Array(4 + h.length + (corps ? corps.length : 0)); new DataView(d.buffer).setUint32(0, h.length, true); d.set(h, 4); if (corps) d.set(corps, 4 + h.length);
  const n = nacl.randomBytes(24), b = nacl.secretbox(d, n, cle), o = new Uint8Array(24 + b.length); o.set(n); o.set(b, 24); return o;
}
function ouvrirPli(b) { const d = nacl.secretbox.open(b.subarray(24), b.subarray(0, 24), cle); if (!d) throw new Error('code'); return JSON.parse(lecteur.decode(d.subarray(4, 4 + new DataView(d.buffer, d.byteOffset).getUint32(0, true)))); }
class Refus extends Error {}
/* XMLHttpRequest plutôt que fetch : lui seul dit où en est l'envoi d'une grosse photo. */
const poster = (pli, { delai = 30000, avance, ref } = {}) => new Promise((ok, non) => {
  const x = new XMLHttpRequest(); x.open('POST', '/m'); x.responseType = 'arraybuffer'; x.timeout = delai; if (ref) ref.x = x; if (avance) x.upload.onprogress = e => e.lengthComputable && avance(e.loaded / e.total);
  x.onload = () => { if (x.status === 200) try { ok(ouvrirPli(new Uint8Array(x.response))); } catch (e) { non(e); } else non(x.status === 403 ? new Refus('code') : new Error('' + x.status)); }; x.onerror = x.ontimeout = x.onabort = () => non(new Error('réseau')); x.send(pli);
});
const pause = ms => new Promise(r => setTimeout(r, ms));

/* Le téléphone demande la suite à l'ordinateur ; la réponse arrive dès que l'écran change. */
const attente = { x: null }; let reveil = null, tour = 0;
async function ecouter() {
  const t = ++tour; let rate = 0;
  while (t === tour) {
    try {
      if (S.liaison !== 'reliee') { await poster(fermerPli({ t: 'salut' }), { delai: 8000 }); if (t !== tour) return; }
      const r = await poster(fermerPli({ t: 'attente', v: S.v }), { delai: 40000, ref: attente }); if (t !== tour) return; rate = 0;
      if (r.etat) { const p = { v: r.v, vue: r.etat, liaison: 'reliee' }; if (S.envoi && S.envoi.etat === 'remis' && r.etat.photo === S.envoi.id && r.etat.etape !== 'lecture') { URL.revokeObjectURL(S.envoi.url); p.envoi = null; } maj(p); } else if (S.liaison !== 'reliee') maj({ liaison: 'reliee' });
    } catch (e) {
      if (t !== tour) return; if (e instanceof Refus || e.message === 'code') return maj({ liaison: 'refusee' });
      if (++rate > 1 || S.liaison === 'ouverture') maj({ liaison: 'coupee', v: 0 }); await Promise.race([pause(Math.min(4000, 600 * rate)), new Promise(r => { reveil = r; })]);
    }
  }
}
const relancer = () => { if (S.liaison === 'refusee') return; if (reveil) reveil(); if (attente.x) attente.x.abort(); ecouter(); };
addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') relancer(); }); addEventListener('online', relancer); addEventListener('pageshow', e => { if (e.persisted) relancer(); });
const geste = (g, p) => poster(fermerPli({ t: 'geste', g, ...p })).catch(e => { if (e instanceof Refus) maj({ liaison: 'refusee' }); else maj({ liaison: 'coupee' }); });

/* ---------- La photo ---------- */
async function photographier(f) {
  if (S.envoi && S.envoi.url) URL.revokeObjectURL(S.envoi.url); const p = { photo: hasard(12), url: URL.createObjectURL(f), etat: 'prepare', part: 0, octets: null, id: null }; maj({ envoi: p });
  try { p.octets = await preparer(f, p.url); } catch (e) { if (S.envoi === p) maj({ envoi: { ...p, etat: 'illisible' } }); return; } if (S.envoi !== p) return; p.etat = 'envoi'; dessiner(); envoyer(p);
}
/* Une photo ordinaire part telle quelle ; un format spécial ou une image énorme est d'abord ramené à un JPEG de 12 mégapixels. */
async function preparer(f, url) {
  if (f.type === 'image/jpeg' && f.size < 14e6) return new Uint8Array(await f.arrayBuffer());
  const i = new Image(); i.src = url; await i.decode(); const k = Math.min(1, 4032 / Math.max(i.naturalWidth, i.naturalHeight)), c = Object.assign(document.createElement('canvas'), { width: Math.round(i.naturalWidth * k), height: Math.round(i.naturalHeight * k) }); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
  const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .9)); c.width = c.height = 1; if (!b) throw new Error('image'); return new Uint8Array(await b.arrayBuffer());
}
async function envoyer(p) {
  for (let essai = 0; S.envoi === p; essai++) try {
    const r = await poster(fermerPli({ t: 'photo', photo: p.photo }, p.octets), { delai: 90000, avance: v => { if (S.envoi === p && Math.abs(v - p.part) > .04) { p.part = v; dessiner(); } } });
    if (S.envoi !== p) return; Object.assign(p, { etat: 'remis', id: r.id, octets: null }); if (S.vue && S.vue.photo === r.id && S.vue.etape !== 'lecture') maj({ envoi: null }); else dessiner(); return;
  } catch (e) { if (S.envoi !== p) return; if (e instanceof Refus) return maj({ liaison: 'refusee' }); p.part = 0; p.reprise = true; dessiner(); await pause(Math.min(5000, 900 * (essai + 1))); }
}
const Fichier = ({ capture }) => html`<input class="hors" type="file" accept="image/*" capture=${capture ? 'environment' : undefined} aria-label=${capture ? 'Photographier la feuille' : 'Choisir une photo'} onChange=${e => { const f = e.target.files[0]; e.target.value = ''; if (f) photographier(f); }} />`;
const accueil = () => { maj({ envoi: null }); geste('accueil'); };

/* ---------- Écrans ---------- */
function Page() {
  const v = S.vue, p = S.envoi;
  if (cle.length !== 32) return html`<${Seul} titre="Il manque le code"><p>Vise avec l'appareil photo le code affiché par l'app sur le ${ORDI}.</p><//>`;
  if (S.liaison === 'refusee') return html`<${Seul} titre="Ce code n'est plus valable"><p>Sur le ${ORDI}, touche « Relier un téléphone » et vise le nouveau code avec l'appareil photo.</p><//>`;
  const coupe = S.liaison === 'coupee' && html`<p class="coupe-liaison" role="status">Le ${ORDI} ne répond pas. Vérifie que l'app est ouverte et que le téléphone est sur le même Wi‑Fi. ${p && p.octets ? 'La photo partira toute seule.' : ''}</p>`;
  if (!v) return html`${coupe}<${Seul} titre=${coupe ? `Connexion au ${ORDI}` : 'Connexion…'}><p class="gris">Le téléphone et le ${ORDI} se parlent par le Wi‑Fi. Rien ne passe par internet.</p><//>`;
  if (p) return html`${coupe}<${Lecture} p=${p} v=${v} />`;
  const E = { lecture: Lecture, echec: Echec, fiche: Lue, lien: Choix }[v.etape] || Accueil; return html`${coupe}<${E} v=${v} />`;
}
const Seul = ({ titre, children }) => html`<div class="seul"><${Logo} t=${112} /><h2>${titre}</h2>${children}</div>`;

function Accueil({ v }) {
  return html`<div>
    <div class="stand"><${Logo} t=${64} /><div><h2>${v.seance ? `Séance du ${v.seance}` : nomApp()}</h2><p class="etat"><i class="point"></i>Relié au ${ORDI}${v.attend > 0 ? `, ${pl(v.attend, 'feuille')} sans résultat` : ''}</p></div></div>
    ${v.reste > 0 && html`<button class="btn alerte" onClick=${() => geste('fiche', { id: v.premier })}>${ico.lien(22)}${pl(v.reste, 'feuille')} à relier</button>`}
    <label class="prise"><${Fichier} capture=${true} /><${Cible} /></label>
    <label class="btn doux"><${Fichier} />${ico.image(21)}Choisir une photo</label>
    ${v.recents.length > 0 && html`<h3>Dernières feuilles</h3><div class="recents">${v.recents.map(f => html`<button key=${f.id} onClick=${() => geste('fiche', { id: f.id })}><b>${f.nom}</b><small>${f.detail}</small></button>`)}</div>`}</div>`;
}

const ETAPES = [['feuille', 'Feuille repérée'], ['redressée', 'Remise à plat'], ['identité', 'Nom lu'], ['résultats', 'Coups et total vérifiés']];
function Lecture({ p, v }) {
  const la = v.etape === 'lecture' && (!p || !p.id || v.id === p.id), F = la ? v.faits || {} : {}, co = F.photo && F.feuille && F.feuille.trouvee && F.feuille.coins, envoi = p && p.etat !== 'remis';
  if (p && p.etat === 'illisible') return html`<${Echec} v=${{ raison: 'format' }} />`;
  let court = false;
  return html`<div aria-live="polite">
    ${p && html`<div class="photo"><img src=${p.url} alt="Photo de la feuille" />${co && html`<svg viewBox=${`0 0 ${F.photo.w} ${F.photo.h}`}><polygon points=${co.map(c => c.join()).join(' ')} /></svg>`}</div>`}
    ${envoi ? html`<div style="margin-top:16px"><b>${p.etat === 'prepare' ? 'Préparation de la photo' : p.reprise && !p.part ? 'Envoi interrompu, il reprend tout seul' : `Envoi vers le ${ORDI}`}</b><div class="jauge"><i style=${`width:${Math.round(p.part * 100)}%`}></i></div></div>`
    : v.moteur === 'charge' ? html`<p class="etat" style="margin-top:16px">Le ${ORDI} prépare le lecteur…</p>` : la && v.devant > 0 ? html`<p class="etat" style="margin-top:16px">${v.devant > 1 ? `${v.devant} photos passent` : 'Une photo passe'} avant celle-ci.</p>`
    : html`<ul class="etapes">${ETAPES.map(([k, n]) => { const fait = !!F[k], ici = !fait && !court; if (ici) court = true; return html`<li key=${k} class=${fait ? 'fait' : ici ? 'court' : ''}><i>${fait && ico.oui(14)}</i>${k === 'identité' && fait && F[k].genre === 'manuscrit' ? 'Nom écrit à la main' : n}</li>`; })}</ul>`}</div>`;
}

const RAISONS = {
  flou: ['Photo à reprendre', 'La feuille ne se lit pas assez bien, et mieux vaut recommencer que se tromper. À plat, toute la feuille dans le cadre, sans ombre et sans bouger.'],
  inconnue: ['Feuille non reconnue', 'Pose-la sur une table plus foncée que le papier et cadre-la en entier.'],
  format: ['Cette photo ne s\'ouvre pas', 'Reprends-la avec l\'appareil photo du téléphone.'],
  panne: ['La lecture s\'est arrêtée', `Reprends la photo. Si ça recommence, ferme et rouvre l'app sur le ${ORDI}.`]
};
function Echec({ v }) {
  const [a, b] = RAISONS[v.raison] || RAISONS.panne;
  return html`<div aria-live="polite"><h2>${a}</h2><p class="motif">${b}</p>
    <label class="btn plein" style="position:relative"><${Fichier} capture=${true} />${ico.photo(22)}Reprendre la photo</label>
    <button class="btn doux" style="margin-top:10px" onClick=${accueil}>Accueil</button></div>`;
}

function Choix({ v }) {
  return html`<div aria-live="polite"><h2>${v.titre}</h2><p class="motif">${v.motif}</p><div class="choisir">
    <div class="cand ici">${v.ici.identite && html`<img src=${v.ici.identite} alt="Nom sur la feuille d'après" />`}<span><b>La feuille d'après</b><small>${v.ici.detail}</small></span></div>
    ${v.liste.length > 0 && html`<h3>${v.liste.length > 1 ? 'Laquelle est sa feuille d\'avant ?' : 'Est-ce sa feuille d\'avant ?'}</h3>`}
    ${v.liste.map(d => html`<button key=${d.id} class=${'cand' + (d.proche ? ' proche' : '')} onClick=${() => geste('choisir', { id: v.id, d: d.id })}>${d.identite && html`<img src=${d.identite} alt="Nom sur la feuille d'avant" />`}<span><b>${d.nom}</b><small>${d.detail}</small></span>${d.proche ? html`<em>${ico.oui(16)}La plus ressemblante</em>` : d.papier ? html`<em class="doute">${ico.doute(16)}Même personne, autre distance</em>` : ''}</button>`)}
    ${v.ecartees > 0 && html`<p class="ecart"><small>${v.ecartees > 1 ? `${v.ecartees} autres feuilles sans résultat sont écartées` : 'Une autre feuille sans résultat est écartée'} : autre personne ou autre distance.</small></p>`}
    <button class="btn cadre" onClick=${() => geste('nouvelle', { id: v.id })}>${v.liste.length ? 'Aucune : nouvelle ligne' : 'Créer une nouvelle ligne'}</button>
    ${v.depart && html`<button class="lien" onClick=${() => geste('depart', { id: v.id })}>Pas encore tiré : c'est une feuille d'avant</button>`}
    <button class="btn doux" onClick=${accueil}>Décider plus tard</button></div></div>`;
}

function Lue({ v }) {
  const puce = (on, nom, q, k) => html`<button class="puce" aria-pressed=${on} onClick=${() => geste('prog', { id: v.id, k })}>${nom}<small>${!on ? 'non' : !q.lu ? 'attendu' : q.total === null ? 'à compléter' : `${q.total} points`}</small></button>`;
  return html`<div class=${'lue' + (v.c9 ? ' c9' : '')} aria-live="polite">
    ${v.message && html`<p class=${'bandeau' + (/^(Pas de|Nouvelle ligne)/.test(v.message) ? ' attention' : '')}>${v.message}</p>`}
    <div class="bloc">${v.identite && html`<img class="coupe" src=${v.identite} alt="Nom sur la photo" />`}<h2 style="margin-top:12px">${v.nom}</h2><p class="gris">${v.detail}</p>
      ${v.duo && html`<div class="duo"><figure><img src=${v.duo[0][0]} alt="Feuille, avant le tir" /><figcaption>Avant<b>${v.duo[0][1]}</b></figcaption></figure><i>${ico.lien(20)}</i><figure><img src=${v.duo[1][0]} alt="Feuille, après le tir" /><figcaption>Après<b>${v.duo[1][1]}</b></figcaption></figure></div>`}
      ${v.doutes > 0 && html`<p class="verdict doute">${ico.doute(21)}<span>${v.doutes === 1 ? 'Un point' : `${v.doutes} points`} à vérifier sur le ${ORDI}.</span></p>`}</div>
    <div class="bloc"><div class="choix trois">${puce(v.to.fait && !v.rep, 'Obligatoire', v.to, 'to')}${puce(v.to.fait && v.rep, 'Répétition', v.to, 'rep')}${puce(v.tc.fait, 'Campagne', v.tc, 'tc')}</div>
      ${v.dist === '300' && html`<div class="choix" style="margin-top:8px">${[['GP90', 'F ass 90'], ['GP11', 'F ass 57, mousq.']].map(([k, a]) => html`<button key=${k} class="puce" aria-pressed=${v.calibre === k} onClick=${() => geste('calibre', { id: v.id, k })}>${k}<small>${v.calibre === k && v.arme ? v.arme : a}</small></button>`)}</div>`}
      ${v.verdict && html`<p class=${'verdict ' + (v.verdict.ok ? 'juste' : 'faux')}>${v.verdict.ok ? ico.oui(21) : ico.doute(21)}<span>${v.verdict.t}</span></p>`}
      ${v.depart && html`<button class="lien" onClick=${() => geste('depart', { id: v.id })}>Pas encore tiré : c'est une feuille d'avant</button>`}</div>
    <div class="bloc"><fieldset><legend>Coups d'essai vendus</legend><div class="choix">${[0, 5, 10].map(n => html`<button key=${n} class="puce" aria-pressed=${v.essais === n} onClick=${() => geste('essais', { id: v.id, n })}>${n}</button>`)}<${Compteur} n=${v.essais} nom="coups d'essai" change=${n => geste('essais', { id: v.id, n })} /></div></fieldset>
      ${v.prix > 0 && html`<fieldset><legend>À payer : ${chf(v.prix)} CHF${v.rep ? ', répétition comprise' : ''}</legend><div class="choix">${Object.entries(PAIES).map(([k, t]) => html`<button key=${k} class="puce" aria-pressed=${v.paie === k} onClick=${() => geste('paie', { id: v.id, k })}>${t}</button>`)}</div></fieldset>`}
      <label class="btn plein"><${Fichier} capture=${true} />${ico.photo(22)}Feuille suivante</label>
      <button class="btn cadre" style="margin-top:8px" onClick=${accueil}>Accueil</button></div></div>`;
}
document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.body, '::before').backgroundColor; // la barre du navigateur prend la couleur de la société
app.textContent = ''; dessiner(); if (cle.length === 32) ecouter();
addEventListener('hashchange', () => location.reload());
})();
