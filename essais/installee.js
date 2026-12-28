// L'app telle qu'elle est livrée : installée, fermée à clé, lancée comme par une personne. On la pilote par la porte de Chromium.
// Usage : node essais/installee.js <exécutable> [commande qui prend une photo de l'écran, avec {} pour le fichier]
const { chromium } = require('playwright-core'), { spawn, execSync } = require('child_process'), S = require('./scenes.js'), { ok, pause } = require('./ouvrir.js'), fs = require('fs'), path = require('path');
const EXE = process.argv[2], PHOTO = process.argv[3], V = process.env.VUES || path.join(__dirname, 'vues'); fs.mkdirSync(V, { recursive: true });
const ecran = n => { if (PHOTO) try { execSync(PHOTO.replace('{}', path.join(V, n + '.png')), { stdio: 'inherit', timeout: 60000 }); } catch (e) { console.log('photo de l\'écran impossible', e.message.slice(0, 200)); } };
async function lancer() {
  const p = spawn(EXE, ['--remote-debugging-port=9333'], { stdio: ['ignore', 'pipe', 'pipe'], detached: false }); p.stderr.on('data', d => { const t = String(d); if (/error|fail/i.test(t) && !/DevTools|gpu|IMK|TSM/i.test(t)) console.log('  ' + t.slice(0, 200).trim()); });
  for (let k = 0; k < 120; k++) try { const nav = await chromium.connectOverCDP('http://127.0.0.1:9333'); for (let i = 0; i < 100; i++) { const fen = nav.contexts()[0] && nav.contexts()[0].pages().find(x => x.url().startsWith('stand://')); if (fen) return { p, nav, fen }; await pause(200); } } catch (e) { await pause(500); }
  throw new Error('l\'app ne s\'ouvre pas');
}
const fermer = async ({ p, nav, fen }) => { const fin = new Promise(r => p.on('exit', r)); await fen.evaluate(() => { close(); }).catch(() => {}); const t = await Promise.race([fin.then(() => 'fermée'), pause(12000).then(() => 'bloquée')]); await nav.close().catch(() => {}); if (t === 'bloquée') p.kill(); return t; };
(async () => {
  let a = await lancer(); ok('l\'app installée s\'ouvre', true); await a.fen.waitForSelector('.bienvenue', { timeout: 60000 }); await pause(1500); ecran('ecran-1-premier-lancement');
  await S.premier(a.fen, { logo: S.logo('ecusson'), nom: 'Société de tir du Vallon' }); await pause(800); ecran('ecran-2-accueil'); await S.feuilles(a.fen); ecran('ecran-3-seance'); await S.vente(a.fen, { nom: 'Dominique Essai' }); await a.fen.click('.lie'); await pause(800); ecran('ecran-4-code');
  const r = await a.fen.evaluate(() => Tell.E.reseau); ok('réseau : ' + JSON.stringify(r.adresses) + ' port ' + r.port, r.port > 0); await a.fen.evaluate(() => { Tell.maj({ relier: false }); return Tell.enregistrer(); });
  ok('fermeture propre', await fermer(a) === 'fermée'); await pause(1500); a = await lancer(); await a.fen.waitForSelector('.titre', { timeout: 60000 }); await pause(800); ok('tout est là après relance', await a.fen.isVisible('text=Vente à Dominique Essai') && await a.fen.isVisible('.titre img.logo')); ecran('ecran-5-relance'); await fermer(a); process.exit(process.exitCode || 0);
})().catch(e => { console.error('ECHEC', e); process.exit(1); });
