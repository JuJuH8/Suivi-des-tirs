/* Le chiffrement des sauvegardes et des copies : AES-256-GCM pour le contenu, et une clé tirée du mot de passe par scrypt,
   lent exprès pour que deviner un mot de passe coûte cher. Tout vient du module « crypto » de Node, rien n'est fait maison. */
'use strict';
const zlib = require('node:zlib'), crypto = require('node:crypto'), { promisify } = require('node:util');
const deflate = promisify(zlib.deflateRaw), inflate = promisify(zlib.inflateRaw), scrypt = promisify(crypto.scrypt), TRAVAIL = 131072, AVANT = 32768; // la version 1.0.0 travaillait quatre fois moins

const cleDe = async (mot, sel, n = AVANT) => { if (n !== TRAVAIL && n !== AVANT) throw new Error('format'); return scrypt(String(mot).normalize('NFKC'), sel, 32, { N: n, r: 8, p: 1, maxmem: 256 * 1024 * 1024 }); };
/* Le nom fait partie du sceau : un fichier mis à la place d'un autre ne s'ouvre pas */
const fermer = (cle, nom, o) => { const n = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', cle, n); c.setAAD(Buffer.from(nom)); return Buffer.concat([n, c.update(o), c.final(), c.getAuthTag()]); };
const ouvrir = (cle, nom, b) => { if (b.length < 28) throw new Error('abîmé'); const d = crypto.createDecipheriv('aes-256-gcm', cle, b.subarray(0, 12)); d.setAAD(Buffer.from(nom)); d.setAuthTag(b.subarray(-16)); return Buffer.concat([d.update(b.subarray(12, -16)), d.final()]); };
/* Un fichier entier : les listes sont comprimées avant d'être chiffrées */
const sceller = async (cle, nom, o) => fermer(cle, nom, nom.endsWith('.json') ? await deflate(o) : o);
const desceller = async (cle, nom, b) => { const o = ouvrir(cle, nom, b); return nom.endsWith('.json') ? inflate(o, { maxOutputLength: 512e6 }) : o; };

/* La clé des données est tirée au sort une fois, puis rangée sous le mot de passe : en changer ne touche à aucun fichier.
   « marque » reconnaît la clé sans rien en dire. */
const marque = cle => crypto.createHash('sha256').update('suivi des tirs').update(cle).digest('base64url').slice(0, 12);
async function ranger(mot, cle) { const sel = crypto.randomBytes(16); return { n: TRAVAIL, sel: sel.toString('base64'), cle: fermer(await cleDe(mot, sel, TRAVAIL), 'cle', cle).toString('base64'), marque: marque(cle) }; }
async function sortir(mot, c) { const k = await cleDe(mot, Buffer.from(c.sel, 'base64'), c.n); try { return ouvrir(k, 'cle', Buffer.from(c.cle, 'base64')); } catch (e) { return null; } }
module.exports = { TRAVAIL, cleDe, fermer, ouvrir, sceller, desceller, ranger, sortir };
