/* Une copie des données dans un seul fichier « .tirs » : une archive ZIP ordinaire, que l'app sait relire. Avec un mot de passe,
   chaque fichier de l'archive est chiffré (AES-256-GCM, clé tirée du mot de passe par scrypt). Tout se fait sur l'ordinateur. */
'use strict';
const fs = require('node:fs/promises'), zlib = require('node:zlib'), crypto = require('node:crypto'), { promisify } = require('node:util');
const deflate = promisify(zlib.deflateRaw), inflate = promisify(zlib.inflateRaw), scrypt = promisify(crypto.scrypt), SCRYPT = { N: 32768, r: 8, p: 1, maxmem: 128 * 1024 * 1024 };
const NOM = /^(?:manifeste|ventes|reglages)\.json$|^seances\/[\w-]{1,60}\.json$|^societe\/(?:societe\.json|logo\.png|logo-petit\.png|icone\.png)$|^photos\/[\w-]{1,60}\/[\w-]{1,60}\.(?:jpg|enc)$/;

const quand = d => ({ h: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), j: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate() });
const cleDe = (mot, sel) => scrypt(mot.normalize('NFKC'), sel, 32, SCRYPT);
const fermer = (cle, nom, o) => { const n = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', cle, n); c.setAAD(Buffer.from(nom)); return Buffer.concat([n, c.update(o), c.final(), c.getAuthTag()]); };
const ouvrir = (cle, nom, b) => { const d = crypto.createDecipheriv('aes-256-gcm', cle, b.subarray(0, 12)); d.setAAD(Buffer.from(nom)); d.setAuthTag(b.subarray(-16)); return Buffer.concat([d.update(b.subarray(12, -16)), d.final()]); };

/* entrees : itérateur de [nom, contenu]. Les fichiers partent un par un sur le disque : mille photos ne remplissent pas la mémoire. */
async function ecrire(chemin, manifeste, entrees, mot) {
  const t = chemin + '.nouveau', f = await fs.open(t, 'w'), C = [], q = quand(new Date()); let place = 0, cle = null;
  const poser = async b => { await f.write(b); place += b.length; };
  async function ajouter(nom, o, clair) {
    if (!NOM.test(nom)) throw new Error('nom refusé'); o = Buffer.isBuffer(o) ? o : Buffer.from(o); const n = Buffer.from(nom);
    let corps = o, taille = o.length, crc, mode = 0;
    if (cle && !clair) { corps = fermer(cle, nom, nom.endsWith('.json') ? await deflate(o) : o); taille = corps.length; crc = zlib.crc32(corps); } else { crc = zlib.crc32(o); if (nom.endsWith('.json')) { corps = await deflate(o); mode = 8; } }
    const e = Buffer.alloc(30); e.writeUInt32LE(0x04034b50, 0); e.writeUInt16LE(20, 4); e.writeUInt16LE(0x800, 6); e.writeUInt16LE(mode, 8); e.writeUInt16LE(q.h, 10); e.writeUInt16LE(q.j, 12); e.writeUInt32LE(crc, 14); e.writeUInt32LE(corps.length, 18); e.writeUInt32LE(taille, 22); e.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); e.copy(c, 6, 4, 30); c.writeUInt32LE(place, 42); C.push(c, n); await poser(e); await poser(n); await poser(corps);
  }
  try {
    if (mot) { const sel = crypto.randomBytes(16); cle = await cleDe(mot, sel); manifeste = { ...manifeste, chiffre: { sel: sel.toString('base64'), temoin: fermer(cle, 'temoin', Buffer.from('suivi des tirs')).toString('base64') } }; }
    await ajouter('manifeste.json', JSON.stringify(manifeste), true); for await (const [nom, o] of entrees) await ajouter(nom, o);
    const c = Buffer.concat(C), fin = Buffer.alloc(22), n = C.length / 2; if (n > 65000 || place + c.length > 4e9) throw new Error('trop gros'); fin.writeUInt32LE(0x06054b50, 0); fin.writeUInt16LE(n, 8); fin.writeUInt16LE(n, 10); fin.writeUInt32LE(c.length, 12); fin.writeUInt32LE(place, 16); await f.write(c); await f.write(fin); await f.sync();
  } catch (e) { await f.close(); await fs.rm(t, { force: true }); throw e; }
  await f.close(); await fs.rename(t, chemin); return place;
}
/* Relit la table des matières ; le contenu vient à la demande. Un nom inattendu est ignoré : rien ne peut s'écrire ailleurs. */
async function lire(chemin) {
  const f = await fs.open(chemin, 'r'), taille = (await f.stat()).size, part = async (p, n) => { if (p < 0 || n < 0 || p + n > taille) throw new Error('abîmé'); const b = Buffer.alloc(n); await f.read(b, 0, n, p); return b; }; let cle = null;
  try {
    const q = await part(Math.max(0, taille - 65557), Math.min(taille, 65557)); let k = q.length - 22; while (k >= 0 && q.readUInt32LE(k) !== 0x06054b50) k--; if (k < 0) throw new Error('format');
    const n = q.readUInt16LE(k + 10), c = await part(q.readUInt32LE(k + 16), q.readUInt32LE(k + 12)), T = new Map(); let p = 0;
    for (let i = 0; i < n; i++) { if (c.readUInt32LE(p) !== 0x02014b50) throw new Error('abîmé'); const l = c.readUInt16LE(p + 28), nom = c.toString('utf8', p + 46, p + 46 + l); if (NOM.test(nom)) T.set(nom, { mode: c.readUInt16LE(p + 10), crc: c.readUInt32LE(p + 16), n: c.readUInt32LE(p + 20), p: c.readUInt32LE(p + 42) }); p += 46 + l + c.readUInt16LE(p + 30) + c.readUInt16LE(p + 32); }
    async function contenu(nom) {
      const e = T.get(nom); if (!e) return null; const h = await part(e.p, 30), b = await part(e.p + 30 + h.readUInt16LE(26) + h.readUInt16LE(28), e.n), chiffre = cle && nom !== 'manifeste.json'; let o = e.mode === 8 ? await inflate(b, { maxOutputLength: 512e6 }) : b; if (zlib.crc32(o) !== e.crc) throw new Error('abîmé');
      if (chiffre) { o = ouvrir(cle, nom, o); if (nom.endsWith('.json')) o = await inflate(o, { maxOutputLength: 512e6 }); } return o;
    }
    const manifeste = JSON.parse((await contenu('manifeste.json') || 'null').toString()); if (!manifeste || manifeste.format !== 'suivi-des-tirs') throw new Error('format');
    return { manifeste, noms: [...T.keys()], contenu, fermer: () => f.close(),
      /* Le témoin dit tout de suite si le mot de passe est le bon */
      deverrouiller: async mot => { const k = await cleDe(mot, Buffer.from(manifeste.chiffre.sel, 'base64')); try { ouvrir(k, 'temoin', Buffer.from(manifeste.chiffre.temoin, 'base64')); } catch (e) { return false; } cle = k; return true; } };
  } catch (e) { await f.close(); throw e; }
}
module.exports = { ecrire, lire, NOM };
