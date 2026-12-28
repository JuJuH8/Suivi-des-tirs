/* L'identité de la société : son nom, son logo et les couleurs que l'app en a tirées. Un petit fichier et trois images,
   dans le dossier de données. Une version préparée pour une société peut en livrer une dans « societe-fournie ». */
'use strict';
const fs = require('node:fs/promises'), path = require('node:path'), C = require('./commun/couleurs.js');
const HEX = /^#[0-9a-f]{6}$/i, IMAGES = { 'logo.png': 'logo', 'logo-petit.png': 'petit', 'icone.png': 'icone' }, MODES = ['auto', 'clair', 'sombre'];

/* Ce qui vient de la fenêtre ou du disque est relu champ par champ. */
function propre(s) {
  s = s && typeof s === 'object' ? s : {}; const c = s.couleurs || {}, logo = s.logo === true && HEX.test(c.principale), r = +s.ratio;
  return { v: 1, nom: String(s.nom || '').replace(/\s+/g, ' ').trim().slice(0, 80), logo, ratio: r > .05 && r < 20 ? r : 1, plaque: { clair: !!(s.plaque && s.plaque.clair), sombre: !!(s.plaque && s.plaque.sombre) },
    couleurs: logo ? { principale: c.principale, seconde: HEX.test(c.seconde) ? c.seconde : null, sombre: HEX.test(c.sombre) ? c.sombre : null } : null,
    palette: logo && Array.isArray(s.palette) ? s.palette.filter(h => HEX.test(h)).slice(0, 12) : [], apparence: MODES.includes(s.apparence) ? s.apparence : logo ? 'auto' : 'sombre' };
}

module.exports = function identite({ dossier, fournie, defaut, ordi, version }) {
  let S = null, neuve = true, serie = Date.now(); const images = new Map();
  async function charger() {
    for (const d of [dossier, fournie]) try {
      const s = propre(JSON.parse(await fs.readFile(path.join(d, 'societe.json'), 'utf8'))); if (s.logo) for (const n of Object.keys(IMAGES)) images.set(n, await fs.readFile(path.join(d, n)));
      S = s; neuve = false; return;
    } catch (e) { images.clear(); /* pas encore d'identité ici */ }
    S = propre({}); neuve = true;
  }
  /* fichiers : les images d'un nouveau logo ; sans elles, le logo en place reste. */
  async function enregistrer(s, fichiers) {
    s = propre(s); await fs.mkdir(dossier, { recursive: true });
    if (s.logo && fichiers) { if (!Object.values(IMAGES).every(k => fichiers[k] && fichiers[k].length)) throw new Error('logo incomplet'); for (const [n, k] of Object.entries(IMAGES)) images.set(n, Buffer.from(fichiers[k])); }
    if (s.logo && images.size < 3) throw new Error('logo incomplet'); if (!s.logo) images.clear();
    for (const [n, o] of images) await fs.writeFile(path.join(dossier, n), o); const t = path.join(dossier, 'societe.json.nouveau'); await fs.writeFile(t, JSON.stringify(s, null, 1)); await fs.rename(t, path.join(dossier, 'societe.json'));
    S = s; neuve = false; serie = Date.now(); return publique('');
  }
  const jetons = () => C.jetons(S.logo ? { ...S.couleurs, sombre: S.couleurs.sombre || '#1b1b1b' } : C.DEFAUT);
  /* Ce que voient la fenêtre et les téléphones */
  const publique = base => ({ nom: S.nom, logo: S.logo, ratio: S.ratio, plaque: S.plaque, couleurs: S.couleurs, palette: S.palette, apparence: S.apparence, neuve, base, ordi, version, v: serie });
  const js = base => `self.SOCIETE=${JSON.stringify(publique(base))};document.documentElement.classList.toggle('sans-logo',!SOCIETE.logo);document.title=SOCIETE.nom||${JSON.stringify(defaut)};`;
  const css = () => C.css(jetons()) + `:root{color-scheme:${{ auto: 'light dark', clair: 'light', sombre: 'dark' }[S.apparence]}}`;
  const fichier = (nom, base) => nom === 'societe.js' ? Buffer.from(js(base)) : nom === 'societe.css' ? Buffer.from(css()) : images.get(nom) || null;
  return { charger, enregistrer, fichier, jetons, etat: () => S, publique };
};
