// Les gestes communs aux essais, sur l'app lancée depuis le code comme sur l'app installée.
const fs = require('fs'), os = require('os'), path = require('path'), { ok, pause } = require('./ouvrir.js');
const LOGOS = {
  ecusson: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 460"><path d="M20 20h360v220q0 130-180 200Q20 370 20 240Z" fill="#12408c" stroke="#0a2350" stroke-width="12"/><circle cx="200" cy="200" r="110" fill="#fff"/><circle cx="200" cy="200" r="72" fill="#111"/><rect x="60" y="330" width="280" height="34" fill="#e8b321"/></svg>',
  disque: '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><circle cx="150" cy="150" r="140" fill="#b3202c"/><circle cx="150" cy="150" r="86" fill="#fff"/><circle cx="150" cy="150" r="50" fill="#b3202c"/></svg>'
};
exports.logo = nom => { const f = path.join(os.tmpdir(), `logo-${nom}.svg`); fs.writeFileSync(f, LOGOS[nom]); return f; };
/* Un téléphone qui appelle dès que le port répond, avant même que la fenêtre de l'app soit dessinée */
exports.telephonePresse = async url => {
  const nacl = require('../app/vendor/nacl.js'), http = require('node:http'), u = new URL(url), cle = new Uint8Array(Buffer.from(u.hash.slice(1), 'base64url')), h = Buffer.from(JSON.stringify({ t: 'salut', tel: 'presse-0001', nom: 'iPhone' })), t = Buffer.alloc(4); t.writeUInt32LE(h.length);
  for (let k = 0; k < 2000; k++) { const n = nacl.randomBytes(24), b = Buffer.concat([n, nacl.secretbox(new Uint8Array(Buffer.concat([t, h])), n, cle)]), c = await new Promise(r => { const q = http.request({ host: u.hostname, port: u.port, path: '/m', method: 'POST', timeout: 25000 }, s => { s.resume(); s.on('end', () => r(s.statusCode)); }); q.on('error', () => r(0)); q.on('timeout', () => { q.destroy(); r(0); }); q.end(b); }); if (c) return c; await pause(15); } return 0;
};
exports.jeton = (fen, nom) => fen.evaluate(n => { const s = document.createElement('i'); s.style.color = `var(--${n})`; document.body.appendChild(s); const c = getComputedStyle(s).color; s.remove(); return c; }, nom);
/* Premier lancement, avec ou sans logo */
exports.premier = async (fen, { logo, nom } = {}) => {
  await fen.waitForSelector('.bienvenue', { timeout: 60000 }); if (nom) await fen.fill('#nom-societe', nom); if (logo) { await fen.setInputFiles('.accueillir input[type=file]', logo); await fen.waitForSelector('.logo-choisi', { timeout: 20000 }); await pause(150); }
  await fen.click(`.accueillir .btn.plein >> text=${logo ? 'Commencer' : 'Continuer sans logo'}`); await fen.waitForSelector('.titre', { timeout: 20000 });
};
/* Les feuilles inventées livrées avec l'app : tout doit être lu juste, sans rien à vérifier */
exports.feuilles = async fen => {
  await fen.waitForFunction(() => Tell.E.moteur.etat !== 'charge', null, { timeout: 90000 }); ok('le lecteur démarre', await fen.evaluate(() => Tell.E.moteur.etat) === 'pret');
  await fen.click('text=Essayer avec des feuilles inventées'); await fen.waitForFunction(() => Tell.E.reste === 0 && Tell.E.fiches.length >= 4, null, { timeout: 180000 });
  const L = await fen.evaluate(() => Tell.E.fiches.map(f => [Tell.nomDe(f), f.avs.v, f.to.lu ? f.to.coups.join('') + '=' + f.to.total : '', f.tc.lu ? f.tc.coups.join('') + '=' + f.tc.total : '', f.calibre.v, f.lien, Tell.doutes(f).length].join('|')).sort());
  const V = ['Exemple Camille|756.0000.0000.19|54543434423443444343=74|344344434243443434=64|GP90|avs|0', 'Manuscrit||||GP90||0', 'Manuscrit|||434334243433433442=60|GP90||0', 'Müsterli Jean-François|756.0000.0000.26|32403231023223021322=40||GP11|avs|0'].sort(); const juste = JSON.stringify(L) === JSON.stringify(V); ok('les six feuilles lues, chaque coup juste, reliées deux à deux', juste); if (!juste) console.log(L, V);
};
exports.vente = async (fen, { n = '50', cal = 'GP11', note = '', nom = '', paie = 'Cash' } = {}) => {
  if (await fen.isVisible('nav >> text=Accueil')) await fen.click('nav >> text=Accueil'); await fen.click('.chapeau >> text=Vente de munitions'); await fen.click(`dialog >> text=${cal}`); await fen.click(`dialog >> text="${n}"`); if (note) await fen.fill('#note-v', note); if (nom) { await fen.click('.cocher'); await fen.waitForFunction(() => document.activeElement.getAttribute('aria-label') === 'Nom et prénom', null, { timeout: 10000 }); await fen.keyboard.type(nom); } await fen.click(`dialog >> text=${paie}`); await pause(500);
};
