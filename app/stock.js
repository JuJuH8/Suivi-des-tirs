/* Le dossier de données. Chaque écriture passe par un fichier provisoire : une coupure ne peut pas abîmer ce qui existe. */
'use strict';
const fs = require('node:fs/promises'), path = require('node:path');
const NOM = /^(?:seances\/[\w-]{1,60}|ventes|reglages)\.json$/, CLE = /^[\w-]{1,60}$/, FICHIER = /^[\w-]{1,60}(?:-[inv])?\.(?:jpg|enc)$/, JOUR = /^\d{4}-\d\d-\d\d$/;

/* Sous Windows, un antivirus peut tenir le fichier un instant : on insiste avant d'abandonner */
async function remplacer(t, cible) { for (let k = 0; ; k++) try { await fs.rename(t, cible); return; } catch (e) { if (k > 11 || !['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) throw e; await new Promise(r => setTimeout(r, 15 * 2 ** Math.min(k, 6))); } }

module.exports = function stock(racine) {
  const p = (...a) => path.join(racine, ...a), photos = p('photos'), sauvegardes = p('sauvegardes');
  let file = Promise.resolve(); // une écriture après l'autre
  const suite = f => (file = file.then(f, f));

  async function poser(cible, contenu) {
    const t = cible + '.' + process.pid + '.nouveau'; await fs.mkdir(path.dirname(cible), { recursive: true });
    const h = await fs.open(t, 'w'); try { await h.writeFile(contenu); await h.sync(); } finally { await h.close(); }
    await remplacer(t, cible);
  }
  /* Un fichier illisible n'efface rien : il est mis de côté, et la dernière sauvegarde lisible prend sa place. */
  async function lire(nom, alertes) {
    let t; try { t = await fs.readFile(p(nom), 'utf8'); } catch (e) { return null; }
    try { return JSON.parse(t); } catch (e) { /* abîmé */ }
    await fs.rename(p(nom), p(nom + '.illisible-' + Date.now())).catch(() => {});
    for (const j of (await fs.readdir(sauvegardes).catch(() => [])).filter(n => JOUR.test(n)).sort().reverse()) try { const d = JSON.parse(await fs.readFile(path.join(sauvegardes, j, nom), 'utf8')); alertes.push(`${nom} : repris de la sauvegarde du ${j}`); return d; } catch (e) { /* la suivante */ }
    alertes.push(`${nom} : illisible, mis de côté`); return null;
  }
  async function charger() {
    const alertes = []; await fs.mkdir(photos, { recursive: true });
    const noms = (await fs.readdir(p('seances')).catch(() => [])).filter(n => /^[\w-]+\.json$/.test(n)), seances = [];
    for (const n of noms) { const s = await lire('seances/' + n, alertes); if (s && s.seance) seances.push(s); }
    return { seances, ventes: await lire('ventes.json', alertes), reglages: await lire('reglages.json', alertes), alertes };
  }
  const ecrire = (nom, texte) => { if (!NOM.test(nom)) throw new Error('nom refusé'); return suite(() => poser(p(nom), texte)); };
  const effacer = id => { if (!CLE.test(id)) throw new Error('nom refusé'); return suite(async () => { await fs.rm(p('seances', id + '.json'), { force: true }); }); };
  const deposer = (seance, fichiers) => {
    if (!CLE.test(seance)) throw new Error('nom refusé');
    return suite(async () => { for (const [n, o] of Object.entries(fichiers)) { if (!FICHIER.test(n)) throw new Error('nom refusé'); await poser(path.join(photos, seance, n), Buffer.from(o)); } });
  };
  const chemin = (seance, nom) => CLE.test(seance) && FICHIER.test(nom) ? path.join(photos, seance, nom) : null;
  /* Au lancement : les photos que plus aucune ligne ne montre sont effacées pour de bon. */
  async function menage(gardees) {
    const G = new Set(gardees); let n = 0;
    for (const s of await fs.readdir(photos).catch(() => [])) {
      const d = path.join(photos, s); let reste = 0;
      for (const f of await fs.readdir(d).catch(() => [])) { const k = f.replace(/(?:-[inv])?\.(?:jpg|enc)$/, ''); if (G.has(s + '/' + k)) reste++; else { await fs.rm(path.join(d, f), { force: true }); n++; } }
      if (!reste) await fs.rmdir(d).catch(() => {});
    }
    return n;
  }
  /* Une copie des listes par jour d'utilisation, les trente derniers jours. Les photos n'y sont pas. */
  async function sauvegarder(jour) {
    const d = path.join(sauvegardes, jour); try { await fs.access(d); return; } catch (e) { /* première fois aujourd'hui */ }
    await copier(d); await limiter(n => JOUR.test(n), 30);
  }
  /* Avant de réimporter une copie : les listes telles qu'elles sont, à part. */
  const figer = () => suite(async () => { await copier(path.join(sauvegardes, 'avant-reprise-' + Date.now())); await limiter(n => n.startsWith('avant-reprise-'), 10); });
  const limiter = async (lesquelles, n) => { for (const v of (await fs.readdir(sauvegardes).catch(() => [])).filter(lesquelles).sort().slice(0, -n)) await fs.rm(path.join(sauvegardes, v), { recursive: true, force: true }); };
  async function copier(d) {
    const L = [...(await fs.readdir(p('seances')).catch(() => [])).filter(n => n.endsWith('.json')).map(n => 'seances/' + n), 'ventes.json', 'reglages.json'];
    for (const f of L) { const t = await fs.readFile(p(f)).catch(() => null); if (t) { await fs.mkdir(path.dirname(path.join(d, f)), { recursive: true }); await fs.writeFile(path.join(d, f), t); } }
  }
  return { racine, charger, ecrire, effacer, deposer, chemin, menage, sauvegarder, figer, fini: () => file };
};
module.exports.remplacer = remplacer;
