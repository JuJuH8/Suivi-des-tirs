/* Suivi des tirs : la fenêtre, le dossier de données et la liaison avec les téléphones.
   L'app n'ouvre aucune connexion vers l'extérieur : toute adresse qui n'est pas la sienne est refusée. */
'use strict';
const { app, BrowserWindow, Menu, protocol, session, ipcMain, dialog, shell, powerSaveBlocker, nativeTheme, nativeImage } = require('electron');
const path = require('node:path'), fs = require('node:fs/promises'), os = require('node:os'), { execFile } = require('node:child_process');
const nacl = require('./vendor/nacl.js'), ouvrirStock = require('./stock.js'), identite = require('./identite.js'), sauvegarde = require('./sauvegarde.js'), archive = require('./archive.js'), { liaison, adresses } = require('./liaison.js'), { productName: NOM, version: VERSION } = require('../package.json');
const MAC = process.platform === 'darwin', WINDOWS = process.platform === 'win32', ORDI = MAC ? 'Mac' : 'PC';
const ESSAI = !app.isPackaged, arg = n => { const a = ESSAI && process.argv.find(x => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : ''; };
const RACINE = __dirname, TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.enc': 'application/octet-stream', '.txt': 'text/plain; charset=utf-8' };

app.setName(NOM); if (WINDOWS) app.setAppUserModelId(app.isPackaged ? 'io.github.jujuh8.suivi-des-tirs' : process.execPath);
if (arg('dossier')) app.setPath('userData', arg('dossier'));
app.setPath('sessionData', path.join(app.getPath('userData'), 'Moteur'));
for (const s of ['disable-background-networking', 'disable-component-update', 'disable-domain-reliability', 'disable-sync', 'no-pings', 'no-first-run', 'use-mock-keychain']) app.commandLine.appendSwitch(s);
app.commandLine.appendSwitch('disable-features', 'OptimizationHints,MediaRouter,AutofillServerCommunication,Translate,InterestFeedContentSuggestions,CertificateTransparencyComponentUpdater');
protocol.registerSchemesAsPrivileged([{ scheme: 'stand', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
if (!app.requestSingleInstanceLock()) app.quit();

let fen = null, stock = null, societe = null, garde = null, copie = null, lien = null, cle = null, choisie = '', veille = -1, sortie = ''; const tels = new Map();
/* Un téléphone peut parler avant que la fenêtre soit prête : ses messages attendent. */
let prete = false; const retenus = [];
const dire = (canal, m) => { if (canal === 'tel' && !prete) return void retenus.push(m); if (fen && !fen.isDestroyed()) fen.webContents.send(canal, m); };
const jour = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };

/* Les addons livrés avec l'app : un dossier chacun dans « addons », avec addon.js et, s'il le faut, addon.css. La page les charge avant de démarrer. */
const ADDONS = arg('addons') || path.join(RACINE, 'addons');
async function avecAddons(page) {
  const la = f => fs.access(path.join(ADDONS, f)).then(() => true, () => false), L = []; for (const n of (await fs.readdir(ADDONS).catch(() => [])).filter(n => /^[\w-]{1,40}$/.test(n)).sort()) if (await la(n + '/addon.js')) L.push([n, await la(n + '/addon.css')]);
  return page.replace('<!-- styles des addons -->', L.filter(a => a[1]).map(([n]) => `<link rel="stylesheet" href="../addons/${n}/addon.css">`).join('\n')).replace('<!-- addons -->', L.map(([n]) => `<script src="../addons/${n}/addon.js"></script>`).join('\n'));
}

/* Seuls les fichiers de l'app et les photos du dossier de données peuvent s'afficher. */
async function servir(req) {
  const u = new URL(req.url), non = new Response('', { status: 404 }); let f = null;
  if (u.host === 'app' && u.pathname.startsWith('/photos/')) { const [, , s, n] = u.pathname.split('/'); f = stock.chemin(s || '', n || ''); }
  else if (u.host === 'app' && u.pathname.startsWith('/societe/')) {
    const n = path.basename(u.pathname), d = societe.fichier(n, '../societe/'); return d ? new Response(d, { headers: { 'Content-Type': TYPES[path.extname(n)], 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' } }) : non;
  } else if (u.host === 'app') { const r = path.normalize(decodeURIComponent(u.pathname)).replace(/^[/\\]+/, ''); if (/^(ecran|commun|vendor|moteur|essai|addons)[/\\][\w./\\-]+$/.test(r) && !r.includes('..')) f = /^addons/.test(r) ? path.join(ADDONS, r.slice(7)) : path.join(RACINE, r); }
  if (!f) return non;
  try {
    let d = await fs.readFile(f); if (f === path.join(RACINE, 'ecran', 'index.html')) d = await avecAddons(d.toString('utf8')); const h = { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': u.pathname.startsWith('/photos/') ? 'max-age=31536000, immutable' : 'no-cache' };
    const eval1 = f.endsWith('travailleur.js') ? " 'unsafe-eval'" : ''; // les décodeurs compilés en ont besoin, à part de l'écran
    if (/\.(html|js)$/.test(f)) h['Content-Security-Policy'] = `default-src 'none'; script-src 'self' 'wasm-unsafe-eval'${eval1}; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' data:; base-uri 'none'; form-action 'none'`;
    return new Response(d, { headers: h });
  } catch (e) { return non; }
}

/* ---------- Téléphones ---------- */
/* La clé vit une journée : un téléphone relié le matin le reste jusqu'au soir, même si l'app redémarre. */
async function preparerCle(neuve) {
  const f = path.join(stock.racine, 'code.json'); let c = null; if (!neuve) try { c = JSON.parse(await fs.readFile(f, 'utf8')); } catch (e) { /* première fois */ }
  if (!c || c.jour !== jour() || Buffer.from(c.cle || '', 'base64url').length !== 32) { c = { jour: jour(), cle: Buffer.from(nacl.randomBytes(32)).toString('base64url') }; await fs.writeFile(f, JSON.stringify(c), { mode: 0o600 }); }
  cle = new Uint8Array(Buffer.from(c.cle, 'base64url')); return c.cle;
}
function reseau() {
  let A = adresses(); if (ESSAI && !A.length) A = [{ nom: 'essai', ip: '127.0.0.1' }]; const a = A.find(x => x.ip === choisie) || A[0] || null, p = lien ? lien.port() : 0;
  return { adresses: A, ip: a ? a.ip : '', port: p, url: a && p ? `http://${a.ip}:${p}/#${Buffer.from(cle).toString('base64url')}` : '' };
}
function presence() {
  const t = Date.now(); let n = 0, change = false;
  for (const x of tels.values()) { const la = t - x.vu < 40000; if (la !== x.la) { x.la = la; change = true; } if (la) n++; }
  if (n && !powerSaveBlocker.isStarted(veille)) veille = powerSaveBlocker.start('prevent-app-suspension'); else if (!n && powerSaveBlocker.isStarted(veille)) powerSaveBlocker.stop(veille);
  if (change) dire('tel', { t: 'presence', tels: [...tels].map(([id, x]) => ({ id, nom: x.nom, la: x.la })) });
}
function vivant(id, m) {
  let x = tels.get(id); if (!x) { const base = String(m.nom || 'Téléphone').replace(/[^\p{L}\p{N} .-]/gu, '').slice(0, 30) || 'Téléphone', n = [...tels.values()].filter(y => y.base === base).length; tels.set(id, x = { base, nom: n ? `${base} ${n + 1}` : base, la: false }); }
  x.vu = Date.now(); presence();
}
const demandes = new Map(); let numero = 0;
/* Ce que dit un téléphone va à la fenêtre, qui tient les listes et répond. */
const recevoir = (tel, entete, octets) => new Promise((ok, non) => {
  const n = ++numero, t = setTimeout(() => { demandes.delete(n); non(new Error('sans réponse')); }, 20000); demandes.set(n, r => { clearTimeout(t); demandes.delete(n); ok(r); });
  dire('tel', { t: 'message', n, tel, nom: tels.get(tel).nom, entete, octets: octets.length ? new Uint8Array(octets) : null });
});

/* ---------- Photos choisies sur l'ordinateur ---------- */
const versJpeg = f => new Promise((ok, non) => { // les photos HEIC de l'iPhone : convertisseur livré avec macOS ; ailleurs, la fenêtre les décode elle-même
  const s = path.join(os.tmpdir(), `stand-${process.pid}-${Date.now()}.jpg`);
  execFile('/usr/bin/sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '92', f, '--out', s], async e => { if (e) return non(e); try { const d = await fs.readFile(s); await fs.rm(s, { force: true }); ok(d); } catch (x) { non(x); } });
});
async function lirePhotos(L) {
  const out = [];
  for (const f of L.slice(0, 400)) try {
    if (!/\.(jpe?g|png|heic|heif|webp)$/i.test(f)) continue; const s = await fs.stat(f); if (!s.isFile() || s.size > 60e6) continue;
    out.push({ nom: path.basename(f), date: s.mtimeMs, octets: new Uint8Array(MAC && /\.hei[cf]$/i.test(f) ? await versJpeg(f) : await fs.readFile(f)) });
  } catch (e) { out.push({ nom: path.basename(f), date: 0, octets: null }); }
  return out;
}

const RECOIT = {
  charger: async () => { const d = await stock.charger(); await stock.sauvegarder(jour()); return d; },
  ecrire: async (nom, texte) => { await stock.ecrire(nom, texte); garde.bientot(); }, effacer: async id => { await stock.effacer(id); garde.bientot(); }, deposer: (s, F) => stock.deposer(s, F), menage: G => stock.menage(G),
  reseau, choisirReseau: ip => { choisie = String(ip); return reseau(); },
  changerCode: async () => { await preparerCle(true); lien.oublier(); tels.clear(); dire('tel', { t: 'presence', tels: [] }); return reseau(); },
  importer: async () => { const r = await dialog.showOpenDialog(fen, { title: 'Choisir des photos de feuilles', buttonLabel: 'Lire', properties: ['openFile', 'multiSelections'], filters: [{ name: 'Photos', extensions: ['jpg', 'jpeg', 'png', 'heic', 'heif', 'webp'] }] }); return r.canceled ? [] : lirePhotos(r.filePaths); },
  convertir: async o => { const f = path.join(os.tmpdir(), `stand-${process.pid}-${Date.now()}.heic`); await fs.writeFile(f, Buffer.from(o)); try { return new Uint8Array(await versJpeg(f)); } finally { await fs.rm(f, { force: true }); } },
  dossier: () => shell.openPath(stock.racine),
  /* Sauvegardes, rapport Excel, copie en un fichier */
  sauvegarde: () => garde.etat(), sauver: async () => { await garde.faire(); return garde.etat(); }, sansSauvegarde: () => garde.choisir(null),
  dossierSauvegarde: async () => { support = await demander('dossier', { title: 'Où mettre les sauvegardes ?', buttonLabel: 'Choisir', properties: ['openDirectory', 'createDirectory'] }); return support; },
  choisirSauvegarde: mot => support ? garde.choisir(support, mot) : null, protegerSauvegarde: mot => garde.proteger(mot),
  enregistrerRapport: async (nom, octets) => { const f = await destination(nom, { name: 'Classeur Excel', extensions: ['xlsx'] }); if (!f) return null; await fs.writeFile(f, Buffer.from(octets)); return montrable(f); },
  copier: async o => { const f = await destination(o.nom, { name: 'Copie de Suivi des tirs', extensions: ['tirs'] }); if (!f) return null; await stock.fini(); await archive.ecrire(f, { format: 'suivi-des-tirs', v: 1, app: VERSION, quand: new Date().toISOString(), societe: societe.etat().nom, periode: o.periode, compte: o.compte, photos: !!o.photos }, contenu(o), o.mot || ''); return montrable(f); },
  montrer: () => { if (montre) shell.showItemInFolder(montre); }, ouvrirRapport: () => montre && montre.endsWith('.xlsx') ? shell.openPath(montre) : '',
  ouvrirCopie: async () => {
    if (copie) { await copie.fermer().catch(() => {}); copie = null; } const f = await demander('copie', { title: 'Choisir une copie ou une sauvegarde', buttonLabel: 'Ouvrir', properties: ['openFile'], filters: [{ name: 'Copie de Suivi des tirs', extensions: ['tirs'] }] }); if (!f) return null;
    try { copie = await sauvegarde.ouvrir(f); return { manifeste: { ...copie.manifeste, chiffre: undefined }, chiffre: !!copie.manifeste.chiffre }; } catch (e) { return { faute: true }; }
  },
  lireCopie: async mot => {
    if (!copie) return null; if (copie.manifeste.chiffre && !await copie.deverrouiller(String(mot || ''))) return { mot: false }; let abimes = 0; const j = async n => { try { const o = await copie.contenu(n); return o ? JSON.parse(o.toString('utf8')) : null; } catch (e) { abimes++; return null; } }, seances = []; // un fichier abîmé n'empêche pas de reprendre les autres
    for (const n of copie.noms) if (n.startsWith('seances/')) { const s = await j(n); if (s && s.seance && Array.isArray(s.fiches)) seances.push(s); } const v = await j('ventes.json'), r = await j('reglages.json'), s = await j('societe/societe.json'); return { seances, ventes: v && Array.isArray(v.ventes) ? v.ventes : [], listes: v || {}, reglages: r, societe: !!s, nom: s ? String(s.nom || '') : '', photos: await absentes(), abimes };
  },
  /* Les photos des tirs repris, si elles ne sont pas déjà là */
  reprendrePhotos: async cles => { let n = 0; const K = new Set(cles); for (const nom of await absentes()) { const [, s, f] = nom.split('/'); if (!K.has(s + '/' + f.replace(/(?:-[inv])?\.(?:jpg|enc)$/, ''))) continue; const o = await copie.contenu(nom).catch(() => null); if (!o) continue; await stock.deposer(s, { [f]: o }); n++; } return n; },
  reprendreSociete: async () => { const s = copie && await copie.contenu('societe/societe.json'); if (!s) return null; const d = JSON.parse(s.toString('utf8')), i = async n => copie.contenu('societe/' + n); await societe.enregistrer(d, d.logo ? { logo: await i('logo.png'), petit: await i('logo-petit.png'), icone: await i('icone.png') } : null); habiller(); return societe.publique('../societe/'); },
  /* Une version préparée pour une société peut livrer des séances à reprendre, à côté de son nom et de son logo */
  reprise: async () => { try { return JSON.parse(await fs.readFile(path.join(RACINE, 'societe-fournie', 'reprise.json'), 'utf8')); } catch (e) { return null; } },
  figer: () => stock.figer(), fermerCopie: async () => { if (copie) await copie.fermer().catch(() => {}); copie = null; },
  societe: () => societe.publique('../societe/'),
  enregistrerSociete: async (s, fichiers) => { await societe.enregistrer(s, fichiers); habiller(); return societe.publique('../societe/'); },
  apparence: m => { nativeTheme.themeSource = { clair: 'light', sombre: 'dark' }[m] || 'system'; } // le temps d'un essai dans les réglages
};
/* Les fenêtres « Ouvrir » et « Enregistrer » ; pendant les essais, un dossier répond à la place de la personne. */
let montre = '', support = null; const montrable = f => { montre = f; return { nom: path.basename(f), dossier: path.basename(path.dirname(f)) }; };
async function demander(quoi, o) { if (arg('reponses')) { const f = path.join(arg('reponses'), quoi === 'dossier' ? 'cle-usb' : 'copie.tirs'); if (await fs.access(f).then(() => true, () => false)) return f; } const r = await dialog.showOpenDialog(fen, o); return r.canceled || !r.filePaths[0] ? null : r.filePaths[0]; }
async function destination(nom, filtre) { nom = String(nom).replace(/[\\/:*?"<>|\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120); if (arg('reponses')) return path.join(arg('reponses'), nom); const r = await dialog.showSaveDialog(fen, { defaultPath: path.join(app.getPath('documents'), nom), filters: [filtre], buttonLabel: 'Enregistrer' }); return r.canceled || !r.filePath ? null : r.filePath; }
/* Les photos de la copie qui ne sont pas encore ici */
const absentes = async () => { const L = []; for (const nom of copie ? copie.noms : []) { const [d, s, f] = nom.split('/'), c = d === 'photos' && stock.chemin(s, f); if (c && !await fs.access(c).then(() => true, () => false)) L.push(nom); } return L; };
/* Le contenu d'une copie, fichier par fichier */
async function* contenu(o) {
  const lire = f => fs.readFile(path.join(stock.racine, f)).catch(() => null), ok = id => /^[\w-]{1,60}$/.test(id);
  for (const id of o.seances.filter(ok)) { const d = await lire(`seances/${id}.json`); if (d) yield [`seances/${id}.json`, d]; } yield ['ventes.json', JSON.stringify({ ...o.listes, v: 1, ventes: o.ventes })]; yield ['reglages.json', JSON.stringify({ v: 1, tarif: o.tarif })];
  for (const n of ['societe.json', 'logo.png', 'logo-petit.png', 'icone.png']) { const d = await lire('societe/' + n); if (d) yield ['societe/' + n, d]; }
  for (const c of o.photos || []) { const [id, k] = c.split('/'); for (const fin of ['.jpg', '-v.jpg', '-i.jpg', '-n.jpg', '.enc']) { const d = stock.chemin(id, k + fin) && await lire(`photos/${id}/${k + fin}`); if (d) yield [`photos/${id}/${k + fin}`, d]; } }
}
/* L'app porte le nom, les couleurs et le logo de la société : titre, fond de la fenêtre, icône du Dock ou de la barre des tâches. */
function habiller() {
  const s = societe.etat(); nativeTheme.themeSource = { clair: 'light', sombre: 'dark' }[s.apparence] || 'system'; if (!fen || fen.isDestroyed()) return;
  fen.setTitle(s.nom || NOM); fen.setBackgroundColor(fond()); const i = societe.fichier('icone.png'), image = i ? nativeImage.createFromBuffer(i) : nativeImage.createFromPath(path.join(RACINE, 'commun', 'icone.png'));
  if (!image.isEmpty()) { if (MAC) { if (i || app.dock.portee) app.dock.setIcon(image); app.dock.portee = !!i; } else fen.setIcon(image); }
}
const fond = () => { const j = societe.jetons(); return (nativeTheme.shouldUseDarkColors ? j.sombre : j.clair).fond; };
for (const [k, f] of Object.entries(RECOIT)) ipcMain.handle(k, (e, ...a) => { if (!e.senderFrame || !e.senderFrame.url.startsWith('stand://app/ecran/')) throw new Error('refusé'); return f(...a); });
ipcMain.on('versTel', (e, tel, etat) => lien.montrer(String(tel), etat));
ipcMain.on('reponse', (e, n, r) => { const f = demandes.get(n); if (f) f(r); });
ipcMain.on('barre', (e, fond, encre) => { if (WINDOWS && fen && /^#[0-9a-f]{6}$/i.test(fond) && /^#[0-9a-f]{6}$/i.test(encre)) fen.setTitleBarOverlay({ color: fond, symbolColor: encre, height: 57 }); });
ipcMain.on('pret', () => { prete = true; for (const m of retenus.splice(0)) dire('tel', m); });
/* Avant de fermer : finir ce qui s'écrit, puis une dernière sauvegarde. Un disque qui ne répond plus ne retient pas l'app plus de huit secondes. */
async function partir() {
  if (sortie) return; sortie = 'range'; if (fen && !fen.isDestroyed()) fen.hide();
  await Promise.race([stock.fini().then(() => garde.faire()), new Promise(r => setTimeout(r, 8000))]).catch(() => {}); sortie = 'prête'; app.quit();
}
ipcMain.on('range', partir);

/* ---------- Fenêtre et menus ---------- */
function menus() {
  const m = (label, accelerator, action) => ({ label, accelerator, click: () => dire('menu', action) }), mac = MAC, reglages = m('Réglages…', 'CmdOrCtrl+,', 'reglages');
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(mac ? [{ label: NOM, submenu: [{ role: 'about', label: `À propos de ${NOM}` }, { type: 'separator' }, reglages, { type: 'separator' }, { role: 'hide', label: `Masquer ${NOM}` }, { role: 'hideOthers', label: 'Masquer les autres' }, { role: 'unhide', label: 'Tout afficher' }, { type: 'separator' }, { role: 'quit', label: `Quitter ${NOM}` }] }] : []),
    { label: 'Fichier', submenu: [m('Nouvelle séance…', 'CmdOrCtrl+N', 'seance'), m('Vente de munitions…', 'CmdOrCtrl+Shift+N', 'vente'), { type: 'separator' }, m('Relier un téléphone…', 'CmdOrCtrl+R', 'relier'), m(`Lire des photos du ${ORDI}…`, 'CmdOrCtrl+O', 'importer'), { type: 'separator' }, m('Rapport Excel et données…', 'CmdOrCtrl+E', 'exporter'), m('Réimporter une copie…', undefined, 'reprendre'), { type: 'separator' }, { label: 'Montrer le dossier des données', click: () => shell.openPath(stock.racine) }, ...(mac ? [] : [{ type: 'separator' }, reglages, { role: 'quit', label: 'Quitter' }])] },
    { label: 'Édition', submenu: [{ role: 'undo', label: 'Annuler' }, { role: 'redo', label: 'Rétablir' }, { type: 'separator' }, { role: 'cut', label: 'Couper' }, { role: 'copy', label: 'Copier' }, { role: 'paste', label: 'Coller' }, { role: 'selectAll', label: 'Tout sélectionner' }] },
    { label: 'Présentation', submenu: [m('Accueil', 'CmdOrCtrl+Shift+H', 'accueil'), { type: 'separator' }, { role: 'resetZoom', label: 'Taille réelle' }, { role: 'zoomIn', label: 'Agrandir' }, { role: 'zoomOut', label: 'Réduire' }, { type: 'separator' }, { role: 'togglefullscreen', label: 'Plein écran' }] },
    { label: 'Fenêtre', role: 'windowMenu', submenu: [{ role: 'minimize', label: 'Placer dans le Dock' }, { role: 'zoom', label: 'Réduire/agrandir' }, { type: 'separator' }, { role: 'front', label: 'Tout ramener au premier plan' }] }
  ]));
}
function ouvrir() {
  fen = new BrowserWindow({ width: 1320, height: 880, minWidth: 760, minHeight: 560, show: false, title: societe.etat().nom || NOM, titleBarStyle: MAC ? 'hiddenInset' : WINDOWS ? 'hidden' : 'default', trafficLightPosition: { x: 18, y: 23 }, ...(WINDOWS ? { titleBarOverlay: { color: fond(), symbolColor: nativeTheme.shouldUseDarkColors ? '#f5f5f5' : '#1a1a1a', height: 57 } } : {}), backgroundColor: fond(),
    webPreferences: { preload: path.join(RACINE, 'pont.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, backgroundThrottling: false, webviewTag: false } });
  fen.once('ready-to-show', () => { habiller(); fen.show(); if (WINDOWS) for (const t of [300, 1500]) setTimeout(habiller, t); }); // la barre des tâches montre d'abord l'icône du raccourci
  fen.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  fen.webContents.on('will-navigate', (e, u) => { if (!u.startsWith('stand://app/ecran/')) e.preventDefault(); });
  // Avant de fermer, la fenêtre range ce qui n'est pas encore écrit
  fen.on('close', e => { if (sortie === 'prête') return; e.preventDefault(); if (sortie) return; dire('menu', 'ranger'); setTimeout(partir, 3000); });
  fen.on('closed', () => { fen = null; });
  fen.loadURL('stand://app/ecran/index.html');
}

app.on('session-created', s => { s.setSpellCheckerEnabled(false); if (process.platform !== 'darwin') s.setSpellCheckerDictionaryDownloadURL('stand://rien/'); }); // pas de dictionnaire à télécharger
app.on('second-instance', () => { if (fen) { if (fen.isMinimized()) fen.restore(); fen.focus(); } });
app.on('window-all-closed', partir);
app.on('will-quit', async () => { if (lien) lien.fermer(); });
app.whenReady().then(async () => {
  stock = ouvrirStock(path.join(app.getPath('userData'), 'Donnees')); await fs.mkdir(stock.racine, { recursive: true });
  societe = identite({ dossier: path.join(stock.racine, 'societe'), fournie: path.join(RACINE, 'societe-fournie'), defaut: NOM, ordi: ORDI, version: VERSION }); await societe.charger(); habiller(); garde = sauvegarde(stock.racine, jour, e => dire('menu', { sauvegarde: e })); await garde.charger(); garde.bientot();
  protocol.handle('stand', servir);
  const s = session.defaultSession; s.setPermissionRequestHandler((w, p, non) => non(false)); s.setPermissionCheckHandler(() => false);
  s.webRequest.onBeforeRequest((d, f) => f({ cancel: !/^(stand|blob|data|devtools):/.test(d.url) })); // rien ne sort vers internet
  await preparerCle(false); lien = liaison({ racine: RACINE, cle: () => cle, recevoir, vivant, societe: n => societe.fichier(n, '/') }); await lien.demarrer(); setInterval(presence, 5000);
  menus(); ouvrir();
});
