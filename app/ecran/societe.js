/* La société : son nom, son logo et les couleurs que l'app en tire. Au premier lancement, puis dans les réglages.
   Le logo est lu et mesuré ici, sur l'ordinateur ; les calculs de couleurs sont dans couleurs.js. */
(() => {
'use strict';
const { html, useState, useEffect, useRef } = htmPreact, T = self.Tell, { E, pont, maj, ico, Logo, ORDI, societe, nomApp, chf, avis, Volet, Puce, fermer } = T, C = self.Couleurs;
const REGLABLES = ['nom', 'logo', 'ratio', 'plaque', 'couleurs', 'palette', 'apparence'], racine = document.documentElement;

/* ---------- Le logo ---------- */
const toile = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
const octets = c => new Promise((ok, non) => c.toBlob(async b => b ? ok(new Uint8Array(await b.arrayBuffer())) : non(new Error('image')), 'image/png'));
const dessin = (c, k, w, h) => { const o = toile(w, h), x = o.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(c, k.x, k.y, k.w, k.h, 0, 0, o.width, o.height); return o; };
async function ouvrir(f) {
  let b = f;
  if (/svg/.test(f.type) || /\.svg$/i.test(f.name || '')) { // un SVG n'a pas toujours de taille : on lui en donne une
    const d = new DOMParser().parseFromString(await f.text(), 'image/svg+xml'), s = d.documentElement; if (s.localName !== 'svg') throw new Error('svg');
    const v = (s.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number), w = v.length === 4 && v[2] > 0 ? v[2] : parseFloat(s.getAttribute('width')), h = v.length === 4 && v[3] > 0 ? v[3] : parseFloat(s.getAttribute('height')); if (!(w > 0 && h > 0)) throw new Error('svg');
    if (v.length !== 4) s.setAttribute('viewBox', `0 0 ${w} ${h}`); const k = 900 / Math.max(w, h); s.setAttribute('width', w * k); s.setAttribute('height', h * k); b = new Blob([new XMLSerializer().serializeToString(d)], { type: 'image/svg+xml' });
  }
  const u = URL.createObjectURL(b), i = new Image(); try { i.src = u; await i.decode(); if (!i.naturalWidth) throw new Error('vide'); return i; } finally { setTimeout(() => URL.revokeObjectURL(u), 2000); }
}
/* L'icône que l'app montre pendant qu'elle est ouverte : sur une plaque dans le Dock, seule dans la barre des tâches de Windows. */
function icone(c, k, plaque) {
  const o = toile(512, 512), x = o.getContext('2d'), m = pont.mac ? 318 : 500, e = m / Math.max(k.w, k.h); x.imageSmoothingQuality = 'high';
  if (pont.mac) { x.shadowColor = 'rgba(0,0,0,.3)'; x.shadowBlur = 12; x.shadowOffsetY = 5; x.fillStyle = plaque.clair ? '#1d1d1f' : '#fdfdfd'; x.beginPath(); x.roundRect(50, 50, 412, 412, 93); x.fill(); x.shadowColor = 'transparent'; }
  x.drawImage(c, k.x, k.y, k.w, k.h, 256 - k.w * e / 2, 256 - k.h * e / 2, k.w * e, k.h * e); return o;
}
async function lireLogo(f) {
  if (!f || f.size > 30e6) throw new Error('taille'); const i = await ouvrir(f), e = Math.min(1, 1000 / Math.max(i.naturalWidth, i.naturalHeight)), c = toile(i.naturalWidth * e, i.naturalHeight * e), x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); const d = x.getImageData(0, 0, c.width, c.height), k = C.detourer(d.data, c.width, c.height); if (!k || k.w < 8 || k.h < 8) throw new Error('vide'); x.putImageData(d, 0, 0);
  const reduit = m => { const r = Math.min(1, m / Math.max(k.w, k.h)); return dessin(c, k, k.w * r, k.h * r); }, p = reduit(240), v = p.getContext('2d').getImageData(0, 0, p.width, p.height).data, palette = C.palette(v, p.width, p.height), couleurs = C.choisir(palette), plaque = C.plaque(v, p.width, p.height, '#fefefe', C.jetons(couleurs).sombre.fond);
  const [logo, petit, ic] = await Promise.all([octets(reduit(900)), octets(reduit(200)), octets(icone(c, k, plaque))]); return { fichiers: { logo, petit, icone: ic }, url: URL.createObjectURL(new Blob([logo], { type: 'image/png' })), ratio: k.w / k.h, palette: palette.map(q => q.hex), couleurs, plaque };
}

/* ---------- L'habit de l'app ---------- */
const direct = document.head.appendChild(document.createElement('style'));
/* Montre tout de suite un choix, avant de l'enregistrer ; sans argument, revient à ce qui est enregistré. */
function essayer(s) {
  s = s || societe; racine.classList.toggle('sans-logo', !s.logo); direct.textContent = C.css(C.jetons(s.logo ? { ...s.couleurs, sombre: s.couleurs.sombre || '#1b1b1b' } : C.DEFAUT)) + `:root{color-scheme:${{ clair: 'light', sombre: 'dark' }[s.apparence] || 'light dark'}}`; pont.apparence(s.apparence); barre();
}
/* Sous Windows, les boutons de la fenêtre se posent sur la barre de titre de l'app : ils en prennent les couleurs. */
const enHex = c => C.hex((c.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number)), barre = () => requestAnimationFrame(() => { const s = getComputedStyle(document.body); pont.barre(enHex(s.backgroundColor), enHex(s.color)); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', barre);
async function garder(s, fichiers) { const p = await pont.enregistrerSociete(Object.fromEntries(REGLABLES.map(k => [k, s[k]])), fichiers); Object.assign(societe, p); document.title = nomApp(); essayer(); T.dessiner(); }

/* ---------- Le formulaire, partagé par le premier lancement et les réglages ---------- */
const FAUTES = { taille: 'Ce fichier est trop gros. Prends une image de moins de 30 Mo.', vide: 'Cette image est vide.' };
function useSociete() {
  const [s, setS] = useState(() => ({ ...Object.fromEntries(REGLABLES.map(k => [k, societe[k]])), touche: societe.apparence !== (societe.logo ? 'auto' : 'sombre'), fichiers: null, url: societe.logo ? `${societe.base}logo.png?v=${societe.v}` : '', faute: '', attend: false })), vu = useRef(s); vu.current = s;
  const mettre = p => { const n = { ...vu.current, ...p }; if (!n.touche) n.apparence = n.logo ? 'auto' : 'sombre'; vu.current = n; setS(n); essayer(n); };
  async function logo(f) { if (!f) return; mettre({ attend: true, faute: '' }); try { const l = await lireLogo(f); mettre({ ...l, logo: true, attend: false }); } catch (e) { mettre({ attend: false, faute: FAUTES[e.message] || 'Ce logo ne s\'ouvre pas. Essaie en PNG ou en JPG.' }); } }
  useEffect(() => { T.recevoirLogo = logo; return () => { T.recevoirLogo = null; }; }, []);
  return [s, mettre, logo];
}
const Teintes = ({ titre, liste, choix, change, aucune }) => html`<div class="teintes" role="radiogroup" aria-label=${titre}><span>${titre}</span><div>${liste.map(h => html`<button key=${h} role="radio" aria-checked=${h === choix} aria-label=${`Couleur ${h}`} title=${h} style=${`--c:${h}`} onClick=${() => change(h)}></button>`)}${aucune && html`<button role="radio" aria-checked=${!choix} aria-label="Aucune" title="Aucune" class="aucune" onClick=${() => change(null)}>${ico.fermer(15)}</button>`}</div></div>`;
function Formulaire({ s, mettre, logo }) {
  const c = s.couleurs, proche = (a, b) => C.contraste(a, b) < 1.12 && Math.abs(C.lch(a).C - C.lch(b).C) < .03, vues = s.logo ? s.palette.filter((h, i, L) => !L.slice(0, i).some(x => proche(x, h))) : [], neutres = h => { const o = C.lch(h); return o.C < .03 && o.L > .5; }, P = [...new Set([...(c ? [c.principale] : []), ...vues.filter(h => !neutres(h))])].slice(0, 6), Q = [...new Set([...(c && c.seconde ? [c.seconde] : []), ...vues.filter(h => C.lch(h).L < .97)])].filter(h => !c || h !== c.principale).slice(0, 6);
  const fichier = html`<input class="hors" type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp,.svg" aria-label="Choisir un logo" onChange=${e => { logo(e.target.files[0]); e.target.value = ''; }} />`;
  return html`<label class="etiq" for="nom-societe">Nom de la société</label><input id="nom-societe" class="saisir" maxlength="80" autocomplete="off" spellcheck=${false} value=${s.nom} onInput=${e => mettre({ nom: e.target.value })} />
    <div class="logo-societe"><span class="etiq">Logo</span>
      ${s.logo ? html`<div class="logo-choisi"><img src=${s.url} alt="Logo de la société" class=${['logo', s.plaque.clair || s.plaque.sombre ? 'plaque' : '', s.plaque.clair ? 'plaque-clair' : '', s.plaque.sombre ? 'plaque-sombre' : ''].join(' ')} /><label class="btn cadre">${fichier}Changer</label><button class="lien" onClick=${() => mettre({ logo: false, fichiers: null, couleurs: null, palette: [], url: '' })}>Enlever</button></div>`
      : html`<label class="deposer-logo">${fichier}${ico.deposer(26)}<span><b>${s.attend ? 'Lecture du logo…' : 'Choisis un fichier ou dépose-le ici'}</b><small class="gris">PNG, JPG, SVG ou WebP</small></span></label>`}
      ${s.faute && html`<p class="faute" role="alert">${s.faute}</p>`}</div>
    ${s.logo && c && html`<fieldset class="couleurs"><legend>Couleurs trouvées dans le logo</legend><${Teintes} titre="Principale" liste=${P} choix=${c.principale} change=${h => mettre({ couleurs: { ...c, principale: h, seconde: c.seconde === h ? null : c.seconde } })} />${Q.length > 0 && html`<${Teintes} titre="Seconde" liste=${Q} choix=${c.seconde} change=${h => mettre({ couleurs: { ...c, seconde: h } })} aucune=${true} />`}</fieldset>`}`;
}

/* ---------- Premier lancement ---------- */
function Bienvenue() {
  const [s, mettre, logo] = useSociete(), [occupe, setOccupe] = useState(false), nom = s.nom.replace(/\s+/g, ' ').trim();
  const commencer = async () => { setOccupe(true); try { await garder({ ...s, nom }, s.fichiers); maj({ bienvenue: false }); } catch (e) { console.error(e); setOccupe(false); mettre({ faute: 'Impossible d\'enregistrer. Vérifie la place libre sur le disque.' }); } };
  return html`<div class="bienvenue">
    <section class="accueillir"><h1>Bienvenue au stand</h1><p>Donne à l'app le nom et le logo de ta société : elle en prend les couleurs. Tu pourras changer d'avis dans les réglages.</p>
      <${Formulaire} s=${s} mettre=${mettre} logo=${logo} />
      <div class="gestes"><button class="btn plein" disabled=${occupe || s.attend} onClick=${commencer}>${s.logo ? 'Commencer' : 'Continuer sans logo'}</button></div></section>
    <aside class="enseigne" aria-hidden="true"><div>${s.logo ? html`<img src=${s.url} alt="" class=${['logo', s.plaque.clair || s.plaque.sombre ? 'plaque' : '', s.plaque.clair ? 'plaque-clair' : '', s.plaque.sombre ? 'plaque-sombre' : ''].join(' ')} />` : html`<${Logo} t=${150} />`}<p>${nom || 'Suivi des tirs'}</p></div></aside>
    ${E.depose && html`<div class="depot"><div>${ico.deposer(44)}<b>Dépose le logo</b></div></div>`}</div>`;
}

/* ---------- Réglages ---------- */
const enCentimes = t => { const n = Math.round(parseFloat(String(t).replace(',', '.')) * 100); return n >= 0 && n < 10000 ? n : null; };
function Reglages() {
  const [s, mettre, logo] = useSociete(), [tir, setTir] = useState(chf(E.tarif.tir)), [libre, setLibre] = useState(chf(E.tarif.libre)), garde = useRef(false), prix = [enCentimes(tir), enCentimes(libre)], pret = prix.every(p => p !== null) && !s.attend;
  useEffect(() => () => { if (!garde.current) essayer(); }, []); // fermer sans enregistrer rend l'habit d'avant
  async function enregistrer() {
    garde.current = true; try { await garder({ ...s, nom: s.nom.replace(/\s+/g, ' ').trim() }, s.fichiers); } catch (e) { console.error(e); garde.current = false; return mettre({ faute: 'Impossible d\'enregistrer. Vérifie la place libre sur le disque.' }); }
    // Un nouveau prix vaut pour la suite, et pour la séance du jour si rien n'y est encore vendu
    if (prix[0] !== E.tarif.tir) for (const x of E.seances) if (x.date >= T.jourISO() && !E.fiches.some(f => f.seance === x.id && T.vendues(f))) x.prix = prix[0]; E.tarif = { tir: prix[0], libre: prix[1] }; fermer();
  }
  return html`<${Volet} titre="Réglages" classe="reglages">
    <${Formulaire} s=${s} mettre=${mettre} logo=${logo} />
    <fieldset><legend>Apparence</legend><div class="choix">${[['auto', `Comme le ${ORDI}`], ['clair', 'Claire'], ['sombre', 'Sombre']].map(([k, t]) => html`<${Puce} key=${k} on=${s.apparence === k} clic=${() => mettre({ apparence: k, touche: true })}>${t}<//>`)}</div></fieldset>
    <fieldset><legend>Prix d'une cartouche, en francs</legend><div class="prix"><label>Pendant les tirs<input class="saisir" inputmode="decimal" autocomplete="off" value=${tir} onInput=${e => setTir(e.target.value)} onBlur=${() => prix[0] !== null && setTir(chf(prix[0]))} /></label><label>Vente de munitions<input class="saisir" inputmode="decimal" autocomplete="off" value=${libre} onInput=${e => setLibre(e.target.value)} onBlur=${() => prix[1] !== null && setLibre(chf(prix[1]))} /></label></div>
      <p class="gris"><small>${prix.some(p => p === null) ? 'Écris un montant, par exemple 0.50.' : 'Un nouveau prix vaut pour la suite. Ce qui est déjà noté garde le sien.'}</small></p></fieldset>
    <div class="donnees-dossier"><button class="btn cadre" onClick=${() => pont.dossier()}>${ico.dossier(19)}Montrer le dossier des données</button><small class="gris">Version ${societe.version}</small></div>
    <div class="volet-fin"><div class="deux"><button class="btn cadre" onClick=${fermer}>Annuler</button><button class="btn plein" disabled=${!pret} onClick=${enregistrer}>Enregistrer</button></div></div><//>`;
}
Object.assign(T, { Bienvenue, Reglages, habiller: () => essayer() });
})();
