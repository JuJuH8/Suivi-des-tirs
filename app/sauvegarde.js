/* Les sauvegardes. Dans le dossier choisi (disque externe, clé USB), l'app tient un double de ses données : les listes, les photos
   une seule fois, et les listes de chacun des trente derniers jours. Une séance supprimée y reste trente jours.
   Avec un mot de passe, chaque fichier du double est chiffré et porte « .chiffre » après son nom. La clé des données reste sur cet
   ordinateur, à côté des données elles-mêmes : la sauvegarde se fait sans rien demander. Sur le support, elle est rangée sous le
   mot de passe, dans le fichier « Réimporter cette sauvegarde ».
   Le double porte le nom de l'ordinateur et la marque de l'app : deux ordinateurs peuvent choisir le même dossier, et une app
   réinstallée n'écrase jamais l'ancien double. */
'use strict';
const fs = require('node:fs/promises'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto'), archive = require('./archive.js'), coffre = require('./coffre.js'), { remplacer } = require('./stock.js');
const ORDINATEUR = os.hostname().replace(/\.(local|lan|home|localdomain)\.?$/i, '').replace(/[^\p{L}\p{N} _-]/gu, ' ').trim().slice(0, 40) || 'ordinateur', NOM = `Suivi des tirs - ${ORDINATEUR}`, REPERE = 'Réimporter cette sauvegarde.tirs', CHIFFRE = '.chiffre', NOUVEAU = '.nouveau', GARDE = 30, LONGUEUR = 8, JOUR = /^\d{4}-\d\d-\d\d$/;
const jours = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5), sans = (n, fin) => n.endsWith(fin) ? n.slice(0, -fin.length) : n, dans = (C, n) => path.join(C, ...n.split('/'));
const lireJson = async f => { try { return JSON.parse(await fs.readFile(f, 'utf8')); } catch (e) { return null; } }, noms = async d => (await fs.readdir(d).catch(() => [])).filter(n => !n.startsWith('.') && !n.endsWith(NOUVEAU));
/* « ventes.json », « photos/…/….jpg », et les mêmes listes dans « listes/<jour>/ » : rien d'autre n'est à nous */
const donnee = n => archive.NOM.test(n.replace(/^listes\/\d{4}-\d\d-\d\d\//, ''));

/* Le contenu est vraiment sur le support avant de prendre son nom : une clé arrachée ne laisse pas de photo coupée */
async function deposer(f, o) { await fs.mkdir(path.dirname(f), { recursive: true }); const h = await fs.open(f + NOUVEAU, 'w'); try { await h.writeFile(o); await h.sync().catch(e => { if (!['EINVAL', 'ENOTSUP', 'EOPNOTSUPP', 'ENOSYS'].includes(e.code)) throw e; }); } finally { await h.close(); } await remplacer(f + NOUVEAU, f); }
/* Un fichier du double, sous son nom de données. Tant qu'un double passe sous clé, un fichier peut encore être en clair. */
async function lireDans(C, cle, n) { const b = cle && await fs.readFile(dans(C, n) + CHIFFRE).catch(() => null); return b ? coffre.desceller(cle, n, b) : fs.readFile(dans(C, n)).catch(() => null); }
async function ecrireDans(C, cle, n, o) {
  if (!cle) { const a = await fs.readFile(dans(C, n)).catch(() => null); if (!a || !a.equals(o)) await deposer(dans(C, n), o); return; }
  const a = await fs.readFile(dans(C, n) + CHIFFRE).then(b => coffre.desceller(cle, n, b)).catch(() => null); if (!a || !a.equals(o)) await deposer(dans(C, n) + CHIFFRE, await coffre.sceller(cle, n, o));
}

module.exports = function sauvegarde(racine, jour, suivre) {
  const reglage = path.join(racine, 'sauvegarde.json'); let S = { appareil: '', dossier: null, nom: '', cle: '', chiffre: null, sans: false, reste: false }, etat = { dernier: 0, faute: '' }, file = Promise.resolve(), minuteur = null, pas = 0;
  const public_ = () => ({ dossier: S.dossier, nom: S.nom, chiffre: !!S.cle, sans: S.sans, reste: S.reste, ...etat }), garder = p => { S = { ...S, ...p }; return deposer(reglage, JSON.stringify(S)); };
  const avancer = (k, n) => { if (n > 20 && Date.now() - pas > 400) { pas = Date.now(); suivre({ ...public_(), avance: Math.floor(100 * k / n) }); } }; // la première fois, des centaines de photos prennent une minute
  const charger = async () => { S = { ...S, ...(await lireJson(reglage)) }; if (!S.appareil) S.appareil = crypto.randomBytes(9).toString('base64url'); if (S.dossier) etat.dernier = Date.parse((await lireJson(path.join(S.dossier, S.nom, REPERE)) || {}).quand) || 0; };
  const repere = (quand, jour) => JSON.stringify({ format: 'suivi-des-tirs', dossier: true, jour: !!jour, appareil: S.appareil, ordinateur: ORDINATEUR, quand, ...(S.chiffre ? { chiffre: S.chiffre } : {}) }, null, 1);
  /* Notre double, ou celui d'un autre ? Le nôtre porte notre marque et, s'il est chiffré, notre clé. */
  const notre = r => r.appareil === S.appareil && (!r.chiffre || !!S.chiffre && r.chiffre.marque === S.chiffre.marque);
  /* Une place libre dans le dossier : la nôtre si elle existe déjà, sinon une nouvelle à côté de celles des autres */
  async function place(dossier) { for (let k = 1; ; k++) { const nom = NOM + (k > 1 ? ` ${k}` : ''), d = path.join(dossier, nom), r = await lireJson(path.join(d, REPERE)); if (r ? notre(r) : !(await noms(d)).length) return nom; } }

  /* Un double qui était en clair, ou dont le mot de passe vient de changer : d'abord les repères, pour que le mot de passe ouvre déjà,
     puis chaque fichier encore en clair. Une clé arrachée au milieu ne perd rien : la fois suivante reprend où on en était. */
  async function mettreSousCle(C, cle) {
    for (const d of ['', ...(await noms(path.join(C, 'listes'))).filter(n => JOUR.test(n)).map(n => `listes/${n}/`)]) { const r = await lireJson(dans(C, d + REPERE)); if (r) await deposer(dans(C, d + REPERE), JSON.stringify({ ...r, chiffre: S.chiffre }, null, 1)); }
    const F = (await fs.readdir(C, { recursive: true, withFileTypes: true })).filter(e => e.isFile()).map(e => path.join(e.parentPath, e.name)); let k = 0;
    for (const f of F) {
      const n = path.relative(C, f).split(path.sep).join('/'); avancer(k++, F.length);
      if (n.endsWith(NOUVEAU)) { if (donnee(sans(sans(n, NOUVEAU), CHIFFRE))) await fs.rm(f, { force: true }); } else if (donnee(n)) { await deposer(f + CHIFFRE, await coffre.sceller(cle, n, await fs.readFile(f))); await fs.rm(f, { force: true }); }
    }
  }
  async function doubler() {
    await fs.access(S.dossier); const la = await lireJson(path.join(S.dossier, S.nom, REPERE)); if (la && !notre(la)) await garder({ nom: await place(S.dossier), reste: !!S.cle }); // une autre clé USB du même nom
    const C = path.join(S.dossier, S.nom), cle = S.cle ? Buffer.from(S.cle, 'base64') : null, J = jour(), fin = cle ? CHIFFRE : ''; await fs.mkdir(C, { recursive: true });
    if (!await lireJson(path.join(C, REPERE))) await deposer(path.join(C, REPERE), repere('')); if (cle && S.reste) { await mettreSousCle(C, cle); await garder({ reste: false }); }
    const L = [...(await noms(path.join(racine, 'seances'))).filter(n => /^[\w-]+\.json$/.test(n)).map(n => 'seances/' + n), 'ventes.json', 'reglages.json', 'societe/societe.json', 'societe/logo.png', 'societe/logo-petit.png', 'societe/icone.png'];
    for (const n of L) { const o = await fs.readFile(dans(racine, n)).catch(() => null); if (!o) continue; await ecrireDans(C, cle, n, o); if (n.endsWith('.json') && !n.startsWith('societe/')) await ecrireDans(C, cle, `listes/${J}/${n}`, o); }
    await deposer(dans(C, `listes/${J}/${REPERE}`), repere(new Date().toISOString(), true));
    const P = []; for (const s of await noms(path.join(racine, 'photos'))) { const deja = new Set(await noms(path.join(C, 'photos', s))); for (const n of await noms(path.join(racine, 'photos', s))) if (/\.(jpg|enc)$/.test(n) && !deja.has(n + fin)) P.push(`photos/${s}/${n}`); }
    for (const [i, n] of P.entries()) { avancer(i, P.length); const o = await fs.readFile(dans(racine, n)).catch(() => null); if (o) await deposer(dans(C, n) + fin, cle ? await coffre.sceller(cle, n, o) : o); }
    // Ce qui a été supprimé dans l'app quitte la sauvegarde après trente jours
    const R = path.join(C, 'supprimes.json'), D = await lireJson(R) || {}, ici = new Set(L); let change = false;
    for (const n of await noms(path.join(C, 'seances'))) { const id = sans(sans(n, CHIFFRE), '.json'); if (ici.has(`seances/${id}.json`)) { if (D[id]) { delete D[id]; change = true; } } else if (!D[id]) { D[id] = J; change = true; } else if (jours(D[id], J) >= GARDE) { await fs.rm(path.join(C, 'seances', n), { force: true }); await fs.rm(path.join(C, 'photos', id), { recursive: true, force: true }); delete D[id]; change = true; } }
    if (change) await deposer(R, JSON.stringify(D)); for (const v of (await noms(path.join(C, 'listes'))).filter(n => JOUR.test(n)).sort().slice(0, -GARDE)) await fs.rm(path.join(C, 'listes', v), { recursive: true, force: true });
    await deposer(path.join(C, REPERE), repere(new Date().toISOString()));
  }
  const ensuite = f => { const r = file.then(f); file = r.catch(() => {}); return r; };
  async function passe() { clearTimeout(minuteur); minuteur = null; if (!S.dossier) return; try { await doubler(); etat = { dernier: Date.now(), faute: '' }; } catch (e) { etat = { ...etat, faute: e.code === 'ENOSPC' ? 'plein' : e.code === 'EROFS' ? 'lecture' : ['ENOENT', 'EIO', 'ENXIO'].includes(e.code) ? 'absent' : 'refus' }; } suivre(public_()); }
  const faire = () => ensuite(passe), bientot = () => { if (S.dossier && !minuteur) minuteur = setTimeout(faire, 20000); };
  /* Le premier mot de passe tire la clé des données au sort ; les suivants rangent la même clé autrement. */
  async function sousMot(mot) { mot = String(mot).trim(); if (mot.length < LONGUEUR) throw new Error('mot de passe trop court'); const cle = S.cle ? Buffer.from(S.cle, 'base64') : crypto.randomBytes(32); return { cle: cle.toString('base64'), chiffre: await coffre.ranger(mot, cle), sans: false, reste: true }; }
  /* mot : un texte pour chiffrer, '' pour rester en clair, rien pour garder ce qui est déjà décidé */
  const choisir = (dossier, mot) => ensuite(async () => {
    if (dossier && (await lireJson(path.join(dossier, REPERE)) || {}).dossier) dossier = path.dirname(dossier); // on a montré un double : on se met à côté
    const p = !dossier || mot === undefined || S.cle && !mot ? {} : mot ? await sousMot(mot) : { sans: true }; S = { ...S, ...p }; await garder({ dossier, nom: dossier ? await place(dossier) : '', reste: !!S.cle }); etat = { dernier: 0, faute: '' }; await passe(); return public_();
  });
  const proteger = mot => ensuite(async () => { await garder(mot || S.cle ? await sousMot(mot) : { sans: true }); await passe(); return public_(); });
  return { charger, faire, bientot, choisir, proteger, etat: public_ };
};

module.exports.ordinateur = ORDINATEUR;

/* Une sauvegarde en dossier se relit comme une copie en un fichier : le fichier « Réimporter… » dit où elle est. Chaque jour des listes a le sien. */
module.exports.ouvrir = async function ouvrir(f) {
  const r = await lireJson(f); if (!r || r.format !== 'suivi-des-tirs' || !r.dossier) return archive.lire(f);
  const D = path.dirname(f), C = r.jour === true ? path.join(D, '..', '..') : D, avant = r.jour === true ? `listes/${path.basename(D)}/` : '', nus = async (d, devant) => (await noms(d)).map(n => devant + sans(n, CHIFFRE)); let cle = null;
  const L = [...await nus(path.join(D, 'seances'), 'seances/'), 'ventes.json', 'reglages.json', ...await nus(path.join(C, 'societe'), 'societe/')]; for (const s of await noms(path.join(C, 'photos'))) L.push(...await nus(path.join(C, 'photos', s), `photos/${s}/`));
  const N = new Set(L.filter(n => archive.NOM.test(n))), societe = r.chiffre ? null : await lireJson(path.join(C, 'societe', 'societe.json'));
  return { manifeste: { format: 'suivi-des-tirs', v: 1, quand: r.quand, ordinateur: String(r.ordinateur || ''), societe: societe ? societe.nom : '', dossier: true, chiffre: r.chiffre }, noms: [...N], contenu: async n => N.has(n) ? lireDans(C, cle, /^(photos|societe)\//.test(n) ? n : avant + n) : null, fermer: async () => {},
    deverrouiller: async mot => { const k = r.chiffre ? await coffre.sortir(mot, r.chiffre) : null; cle = k; return !r.chiffre || !!k; } };
};
