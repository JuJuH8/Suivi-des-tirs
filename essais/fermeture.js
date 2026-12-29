// Fermer l'app, même pendant qu'elle écrit sur un disque lent : le dernier changement est gardé, sur l'ordinateur et sur le support de sauvegarde.
const { ouvrir, pause, ok } = require('./ouvrir.js'), S = require('./scenes.js'), fs = require('fs'), os = require('os'), path = require('path');
const B = path.join(os.tmpdir(), 'essai-fermeture'), A = path.join(B, 'a'), R = path.join(B, 'reponses'), CLE = path.join(R, 'cle-usb'), LENT = 300, lire = (...f) => JSON.parse(fs.readFileSync(path.join(...f), 'utf8')).ventes[0].n; fs.rmSync(B, { recursive: true, force: true }); fs.mkdirSync(CLE, { recursive: true });

(async () => {
  const toutes = []; let n = 1000, nom = ''; const lancer = async () => { const x = await ouvrir(A, { w: 1000, h: 700, arg: ['--reponses=' + R] }); x.fin = new Promise(r => x.app.process().on('exit', () => r(true))); return x; };
  { const { app, fen, erreurs } = await lancer(); await S.premier(fen); await S.vente(fen, { n: '10', cal: 'GP90' }); await pause(600); toutes.push(...erreurs); await app.close(); }
  /* fermer : ce que fait la personne, dans le processus principal ; ecrit : l'enregistrement est déjà parti */
  async function essayer(titre, fermer, { ecrit = true, support = false } = {}) {
    const { app, fen, erreurs, fin } = await lancer(); await fen.waitForSelector('.titre', { timeout: 60000 }); await pause(400); if (support) nom = await fen.evaluate(async () => { await pont.dossierSauvegarde(); return (await pont.choisirSauvegarde('')).nom; });
    await app.evaluate((e, ms) => { const f = process.mainModule.require('fs').promises, avant = f.rename; f.rename = async (...a) => { await new Promise(r => setTimeout(r, ms)); return avant.apply(f, a); }; }, LENT);
    const v = ++n; await fen.evaluate(([v, ecrit]) => { Tell.E.ventes[0].n = v; Tell.dessiner(); if (ecrit) Tell.enregistrer(); }, [v, ecrit]); const t = Date.now(); await app.evaluate(fermer).catch(() => {}); const finie = await Promise.race([fin, pause(20000)]);
    ok(`${titre} : ${finie ? `fermée en ${((Date.now() - t) / 1000).toFixed(1)} s` : 'elle ne se ferme pas'}, dernier changement gardé`, finie && lire(A, 'Donnees', 'ventes.json') === v && (!support || lire(CLE, nom, 'ventes.json') === v)); toutes.push(...erreurs); if (!finie) app.process().kill();
  }
  const croix = ({ BrowserWindow }) => { setTimeout(() => BrowserWindow.getAllWindows()[0].close(), 5); }, quitter = ({ app }) => { setTimeout(() => app.quit(), 5); }, deuxFois = ({ app }) => { for (const t of [5, 60, 120]) setTimeout(() => app.quit(), t); };
  await essayer('la croix, juste après un changement', croix, { ecrit: false }); await essayer('la croix, pendant l\'écriture', croix); await essayer('« Quitter », pendant l\'écriture', quitter); await essayer('« Quitter » répété, pendant l\'écriture', deuxFois); await essayer('avec un support de sauvegarde', quitter, { support: true });
  const E = toutes.filter(e => !/diacritics|debugger/i.test(e)); ok('aucune erreur' + (E.length ? ' : ' + E.join('\n') : ''), !E.length);
})().catch(e => { console.error('ECHEC', e); process.exit(1); });
