/* Les sauvegardes. Dans le dossier choisi (autre disque, clé USB, dossier synchronisé), l'app tient un double de ses données :
   les listes, les photos une seule fois, et les listes de chacun des trente derniers jours. Une séance supprimée y reste trente jours. */
'use strict';
const fs = require('node:fs/promises'), path = require('node:path'), archive = require('./archive.js');
const NOM = 'Suivi des tirs - sauvegarde', REPERE = 'Réimporter cette sauvegarde.tirs', GARDE = 30, jours = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const lireJson = async f => { try { return JSON.parse(await fs.readFile(f, 'utf8')); } catch (e) { return null; } }, noms = async d => (await fs.readdir(d).catch(() => [])).filter(n => !n.startsWith('.'));

module.exports = function sauvegarde(racine, jour, suivre) {
  const reglage = path.join(racine, 'sauvegarde.json'); let S = { dossier: null }, etat = { dernier: 0, faute: '' }, file = Promise.resolve(), minuteur = null;
  const cible = () => S.dossier && path.join(S.dossier, NOM), public_ = () => ({ dossier: S.dossier, ...etat });
  const charger = async () => { S = { dossier: null, ...(await lireJson(reglage)) }; if (S.dossier) etat.dernier = +(await fs.stat(path.join(cible(), REPERE)).then(s => s.mtimeMs, () => 0)); };
  async function poser(f, o) { const a = await fs.readFile(f).catch(() => null); if (a && a.equals(o)) return 0; await fs.mkdir(path.dirname(f), { recursive: true }); const t = f + '.nouveau'; await fs.writeFile(t, o); await fs.rename(t, f); return 1; }
  async function doubler() {
    const C = cible(); if (!C) return; await fs.access(S.dossier); await fs.mkdir(C, { recursive: true }); const J = jour(), L = [...(await noms(path.join(racine, 'seances'))).filter(n => /^[\w-]+\.json$/.test(n)).map(n => 'seances/' + n), 'ventes.json', 'reglages.json', 'societe/societe.json', 'societe/logo.png', 'societe/logo-petit.png', 'societe/icone.png'];
    for (const n of L) { const o = await fs.readFile(path.join(racine, n)).catch(() => null); if (!o) continue; await poser(path.join(C, n), o); if (n.endsWith('.json') && !n.startsWith('societe/')) await poser(path.join(C, 'listes', J, n), o); }
    const repere = jour => JSON.stringify({ format: 'suivi-des-tirs', dossier: true, jour, quand: new Date().toISOString() }, null, 1); await fs.mkdir(path.join(C, 'listes', J), { recursive: true }); await fs.writeFile(path.join(C, 'listes', J, REPERE), repere(true));
    for (const s of await noms(path.join(racine, 'photos'))) { const la = new Set(await noms(path.join(C, 'photos', s))); for (const n of await noms(path.join(racine, 'photos', s))) if (!la.has(n) && /\.(jpg|enc)$/.test(n)) { await fs.mkdir(path.join(C, 'photos', s), { recursive: true }); const t = path.join(C, 'photos', s, n); await fs.copyFile(path.join(racine, 'photos', s, n), t + '.nouveau'); await fs.rename(t + '.nouveau', t); } }
    // Ce qui a été supprimé dans l'app quitte la sauvegarde après trente jours
    const R = path.join(C, 'supprimes.json'), D = await lireJson(R) || {}, ici = new Set(L); let change = false;
    for (const n of await noms(path.join(C, 'seances'))) { const id = n.replace(/\.json$/, ''); if (ici.has('seances/' + n)) { if (D[id]) { delete D[id]; change = true; } } else if (!D[id]) { D[id] = J; change = true; } else if (jours(D[id], J) >= GARDE) { await fs.rm(path.join(C, 'seances', n), { force: true }); await fs.rm(path.join(C, 'photos', id), { recursive: true, force: true }); delete D[id]; change = true; } }
    if (change) await fs.writeFile(R, JSON.stringify(D)); for (const v of (await noms(path.join(C, 'listes'))).filter(n => /^\d{4}-\d\d-\d\d$/.test(n)).sort().slice(0, -GARDE)) await fs.rm(path.join(C, 'listes', v), { recursive: true, force: true });
    await fs.writeFile(path.join(C, REPERE), repere(false));
  }
  const faire = () => (file = file.then(async () => { clearTimeout(minuteur); minuteur = null; if (!S.dossier) return; try { await doubler(); etat = { dernier: Date.now(), faute: '' }; } catch (e) { etat = { ...etat, faute: e.code === 'ENOSPC' ? 'plein' : ['ENOENT', 'EIO', 'ENXIO'].includes(e.code) ? 'absent' : 'refus' }; } suivre(public_()); }));
  const bientot = () => { if (S.dossier && !minuteur) minuteur = setTimeout(faire, 20000); };
  async function choisir(dossier) { S = { dossier }; await fs.writeFile(reglage, JSON.stringify(S)); etat = { dernier: 0, faute: '' }; await faire(); return public_(); }
  return { charger, faire, bientot, choisir, etat: public_ };
};

/* Une sauvegarde en dossier se relit comme une copie en un fichier : le fichier « Réimporter… » dit où elle est. Chaque jour des listes a le sien. */
module.exports.ouvrir = async function ouvrir(f) {
  const r = await lireJson(f); if (!r || r.format !== 'suivi-des-tirs' || !r.dossier) return archive.lire(f);
  const D = path.dirname(f), P = r.jour === true ? path.join(D, '..', '..') : D, L = [...(await noms(path.join(D, 'seances'))).map(n => 'seances/' + n), 'ventes.json', 'reglages.json', ...(await noms(path.join(P, 'societe'))).map(n => 'societe/' + n)]; for (const s of await noms(path.join(P, 'photos'))) for (const n of await noms(path.join(P, 'photos', s))) L.push(`photos/${s}/${n}`);
  const N = new Set(L.filter(n => archive.NOM.test(n))), societe = await lireJson(path.join(P, 'societe', 'societe.json'));
  return { manifeste: { format: 'suivi-des-tirs', v: 1, quand: r.quand, societe: societe ? societe.nom : '', dossier: true }, noms: [...N], contenu: n => N.has(n) ? fs.readFile(path.join(/^(photos|societe)\//.test(n) ? P : D, n)).catch(() => null) : null, fermer: async () => {}, deverrouiller: async () => true };
};
