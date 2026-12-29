// Lance tous les essais, l'un après l'autre, puis ceux des addons (addon-*.js).
const { spawnSync } = require('child_process'), fs = require('fs'), path = require('path'), LIMITE = 8, FIGE = 75; let faux = 0;
const lancer = f => { console.log(`\n${f}`); const r = spawnSync(process.execPath, [path.join(__dirname, f)], { stdio: 'inherit', timeout: LIMITE * 60000, killSignal: 'SIGKILL' }); if (r.error && r.error.code !== 'ETIMEDOUT') throw r.error; return r.error ? FIGE : r.status; };
for (const f of ['couleurs.js', 'liaison.js', 'archive.js', 'sauvegarde.js', 'parcours.js', 'donnees.js', 'listes.js', 'bilan.js', 'addons.js', 'fermeture.js', ...fs.readdirSync(__dirname).filter(n => /^addon-[\w-]+\.js$/.test(n)).sort()]) {
  let r = lancer(f);
  // Sur les ordinateurs prêtés par GitHub, une fenêtre cesse parfois de se dessiner. L'essai est repris une fois, et c'est dit ; un résultat faux ne l'est jamais.
  if (r === FIGE) { console.log(`${process.env.GITHUB_ACTIONS ? '::warning::' : ''}${f} : la fenêtre n'a plus répondu, l'essai est repris une fois`); if (process.platform !== 'win32') spawnSync('pkill', ['-9', '-f', '--', '--dossier=']); r = lancer(f); }
  if (r !== 0) faux++;
}
console.log(faux ? `\n${faux} essai(s) en faute` : '\nTout est juste.'); process.exit(faux ? 1 : 0);
