// Lance l'app avec un dossier de données à part et rend { app, fen, erreurs }.
const { _electron } = require('playwright-core'), path = require('path'), electron = () => process.env.ELECTRON || require('electron'), bruit = [];
exports.ouvrir = async (dossier, o = {}) => {
  // Sur un ordinateur prêté, une autre fenêtre peut couvrir l'app : elle doit continuer à se dessiner
  const args = [...(process.platform === 'linux' ? ['--no-sandbox', '--disable-gpu'] : []), '--lang=fr', '--disable-backgrounding-occluded-windows', ...(o.echelle ? [`--force-device-scale-factor=${o.echelle}`] : []), process.env.APP || path.join(__dirname, '..'), '--dossier=' + dossier, ...(o.arg || [])];
  const app = await _electron.launch({ executablePath: electron(), args, env: { ...process.env, HTTPS_PROXY: '', HTTP_PROXY: '' }, timeout: 90000, colorScheme: 'no-override' }), erreurs = [];
  // Chromium écrit aussi dans ce canal, à propos de la machine : seuls comptent les messages de l'app
  app.process().stderr.on('data', d => { const t = String(d); bruit.push(t); if (bruit.length > 12) bruit.shift(); if (!/\.(?:cc|mm):\d+\]|dbus|gpu|GPU|vaapi|ozone|Gtk|gl_|angle|SharedImage|viz|sandbox|DevTools|Debugger|nodejs\.org|IMK|CoreText|Secure coding|TSM|representedObject/.test(t)) erreurs.push('principal: ' + t.slice(0, 300)); });
  const fen = await app.firstWindow(); fen.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') erreurs.push(m.type() + ': ' + m.text().slice(0, 400)); }); fen.on('pageerror', e => erreurs.push('page: ' + (e.stack || e).slice(0, 500)));
  const taille = (w, h) => app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setContentSize(w, h), [w, h]); if (o.w) await taille(o.w, o.h);
  return { app, fen, erreurs, taille };
};
exports.pause = ms => new Promise(r => setTimeout(r, ms));
/* Attend qu'une chose devienne vraie : une machine lente écrit plus tard, pas moins bien */
exports.jusqua = async (f, ms = 15000) => { const fin = Date.now() + ms; for (;;) { try { if (await f()) return true; } catch (e) { /* pas encore */ } if (Date.now() > fin) return false; await exports.pause(50); } };
let faux = 0; exports.ok = (n, v) => { console.log(v ? 'ok  ' : 'NON ', n); if (!v) { faux++; process.exitCode = 1; } }; exports.faux = () => faux;
/* Un essai qui s'arrête en route. Le code 75 dit : rien n'est faux, mais la fenêtre n'a plus répondu. tout.js peut alors le reprendre. */
exports.echec = e => { console.error('ECHEC', e); if (bruit.length) console.error('derniers messages du système :\n' + bruit.join('').slice(-1500)); process.exit(e && e.name === 'TimeoutError' && !faux ? 75 : 1); };
