/* La liaison avec les téléphones, par le Wi-Fi seulement. L'ordinateur sert une petite page ; tout ce qui passe ensuite est chiffré
   avec la clé contenue dans le code affiché à l'écran (NaCl, XSalsa20-Poly1305). Rien ne passe par internet. */
'use strict';
const http = require('node:http'), os = require('node:os'), fs = require('node:fs'), path = require('node:path'), nacl = require('./vendor/nacl.js');
const PORTS = [8420, 8421, 8422, 8423, 0], MAX = 40 * 1024 * 1024, PATIENCE = 25000;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.woff2': 'font/woff2' };
const PAGE = { '/': 'tel/index.html', '/tel.js': 'tel/tel.js', '/tel.css': 'tel/tel.css', '/commun.css': 'commun/commun.css', '/dessins.js': 'commun/dessins.js', '/preact-htm.js': 'vendor/preact-htm.js', '/nacl.js': 'vendor/nacl.js', '/fonts/arimo-latin-wght-normal.woff2': 'commun/fonts/arimo-latin-wght-normal.woff2', '/fonts/arimo-latin-ext-wght-normal.woff2': 'commun/fonts/arimo-latin-ext-wght-normal.woff2', '/fonts/barlow-semi-condensed-latin-600-normal.woff2': 'commun/fonts/barlow-semi-condensed-latin-600-normal.woff2', '/fonts/barlow-semi-condensed-latin-ext-600-normal.woff2': 'commun/fonts/barlow-semi-condensed-latin-ext-600-normal.woff2', '/camo.png': 'commun/camo.png' };
const SOCIETE = { '/societe.js': 'societe.js', '/societe.css': 'societe.css', '/logo.png': 'logo.png', '/logo-petit.png': 'logo-petit.png', '/favicon.ico': 'logo-petit.png' }; // le nom, les couleurs et le logo choisis dans l'app
const SURE = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'";

const prive = ip => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|127\.)/.test(ip);
const nue = a => (a || '').replace(/^::ffff:/, '');
/* Les adresses de l'ordinateur sur les réseaux de la maison ou du stand ; le Wi-Fi d'abord, jamais un VPN ni une machine virtuelle. */
const VIRTUEL = /^(utun|awdl|llw|bridge|vmnet|vbox|docker|veth|feth|tap|tun|ppp|gif|stf|vethernet|virtualbox|vmware|hyper-v|loopback|tailscale|zerotier|wireguard|wg\d|openvpn|nordlynx|proton)|\b(vpn|virtual|wsl)\b/i, SANS_FIL = /^(wi-?fi|wlan|wlp|wireless|sans fil)|wi-?fi/i;
function adresses(cartes = os.networkInterfaces()) {
  const L = []; for (const [nom, A] of Object.entries(cartes)) for (const a of A || []) if (a.family === 'IPv4' && !a.internal && prive(a.address) && !VIRTUEL.test(nom)) L.push({ nom, ip: a.address });
  return L.sort((a, b) => /^169/.test(a.ip) - /^169/.test(b.ip) || SANS_FIL.test(b.nom) - SANS_FIL.test(a.nom) || a.nom.localeCompare(b.nom, 'en', { numeric: true }));
}

function liaison({ racine, cle, recevoir, vivant, societe }) {
  const etats = new Map(), attentes = new Map(), vus = new Set(), echecs = new Map(); let serveur = null, port = 0;
  const tete = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': SURE };
  const boite = (entete, octets) => { const h = Buffer.from(JSON.stringify(entete)), b = octets ? Buffer.from(octets) : Buffer.alloc(0), t = Buffer.alloc(4); t.writeUInt32LE(h.length); const n = nacl.randomBytes(24); return Buffer.concat([n, nacl.secretbox(new Uint8Array(Buffer.concat([t, h, b])), n, cle())]); };
  function ouvrir(b) {
    if (b.length < 45) return null; const n = b.subarray(0, 24), c = nacl.secretbox.open(new Uint8Array(b.subarray(24)), new Uint8Array(n), cle()); if (!c) return null;
    const d = Buffer.from(c.buffer, c.byteOffset, c.length), l = d.readUInt32LE(0); if (l > d.length - 4 || l > 2e6) return null;
    try { return { entete: JSON.parse(d.subarray(4, 4 + l).toString('utf8')), octets: d.subarray(4 + l), nonce: n.toString('base64') }; } catch (e) { return null; }
  }
  const repondre = (res, code, corps, type) => { if (res.writableEnded || res.destroyed) return; res.writeHead(code, { ...tete, 'Content-Type': type || 'application/octet-stream', 'Content-Length': corps ? corps.length : 0 }); res.end(corps); };
  const lacher = tel => { const a = attentes.get(tel); if (!a) return; attentes.delete(tel); clearTimeout(a.t); const e = etats.get(tel); repondre(a.res, 200, boite({ v: e ? e.v : 0, etat: e && e.v > a.v ? e.etat : undefined })); };

  function demande(req, res) {
    const ip = nue(req.socket.remoteAddress); if (!prive(ip)) return req.socket.destroy();
    const url = (req.url || '/').split('?')[0];
    if (req.method === 'GET' || req.method === 'HEAD') {
      const n = SOCIETE[url], o = n && societe(n); if (o) return repondre(res, 200, req.method === 'HEAD' ? null : o, TYPES[path.extname(n)]);
      const f = n && n.endsWith('.png') ? 'commun/icone.png' : PAGE[url]; if (!f) return repondre(res, 404);
      return fs.readFile(path.join(racine, f), (e, d) => e ? repondre(res, 404) : repondre(res, 200, req.method === 'HEAD' ? null : d, TYPES[path.extname(f)]));
    }
    if (req.method !== 'POST' || url !== '/m') return repondre(res, 405);
    const e = echecs.get(ip); if (e && e.n > 40 && Date.now() - e.t < 60000) return repondre(res, 429);
    if (+req.headers['content-length'] > MAX) return repondre(res, 413);
    const M = []; let n = 0; req.on('data', c => { n += c.length; if (n > MAX) req.destroy(); else M.push(c); }); req.on('error', () => {});
    req.on('end', async () => {
      const m = ouvrir(Buffer.concat(M));
      if (!m || typeof m.entete.tel !== 'string' || !/^[\w-]{8,40}$/.test(m.entete.tel)) { const x = echecs.get(ip); echecs.set(ip, { n: x && Date.now() - x.t < 60000 ? x.n + 1 : 1, t: x && Date.now() - x.t < 60000 ? x.t : Date.now() }); return repondre(res, 403); }
      const { t, tel } = m.entete; vivant(tel, m.entete, ip);
      if (t === 'attente') { // le téléphone attend la suite : on répond dès que son écran change
        const v = +m.entete.v || 0, s = etats.get(tel); lacher(tel); if (s && s.v > v) return repondre(res, 200, boite({ v: s.v, etat: s.etat }));
        const a = { res, v, t: setTimeout(() => lacher(tel), PATIENCE) }; attentes.set(tel, a); res.on('close', () => { if (attentes.get(tel) === a) { attentes.delete(tel); clearTimeout(a.t); } }); return;
      }
      if (vus.has(m.nonce)) return repondre(res, 409); vus.add(m.nonce); if (vus.size > 20000) vus.clear(); // un message copié puis renvoyé ne compte pas
      try { const r = await recevoir(tel, m.entete, m.octets); repondre(res, 200, boite(r || { ok: true })); } catch (x) { repondre(res, 500); }
    });
  }
  async function demarrer() {
    for (const p of PORTS) {
      const s = http.createServer(demande); s.requestTimeout = 120000; s.headersTimeout = 20000; s.keepAliveTimeout = 30000; s.maxConnections = 200;
      const ok = await new Promise(r => { s.once('error', () => r(false)); s.listen(p, '0.0.0.0', () => r(true)); });
      if (ok) { serveur = s; s.on('error', () => {}); port = s.address().port; return port; }
    }
    return 0;
  }
  /* L'écran d'un téléphone a changé : il le reçoit tout de suite, ou à sa prochaine demande. */
  function montrer(tel, etat) { const e = etats.get(tel); etats.set(tel, { v: Math.max((e ? e.v : 0) + 1, Date.now()), etat }); lacher(tel); }
  const oublier = () => { for (const t of [...attentes.keys()]) { const a = attentes.get(t); attentes.delete(t); clearTimeout(a.t); repondre(a.res, 403); } etats.clear(); vus.clear(); };
  return { demarrer, montrer, oublier, port: () => port, fermer: () => { for (const a of attentes.values()) clearTimeout(a.t); attentes.clear(); if (serveur) { serveur.close(); serveur.closeAllConnections(); } } };
}
module.exports = { liaison, adresses, prive };
