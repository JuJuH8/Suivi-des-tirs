// Lance tous les essais, l'un après l'autre. Un essai bloqué est arrêté, pour savoir lequel et ne pas retenir la machine.
const { spawnSync } = require('child_process'), path = require('path'), LIMITE = 8; let faux = 0;
for (const f of ['couleurs.js', 'liaison.js', 'archive.js', 'sauvegarde.js', 'parcours.js', 'donnees.js', 'listes.js', 'bilan.js', 'addons.js']) { console.log(`\n${f}`); const r = spawnSync(process.execPath, [path.join(__dirname, f)], { stdio: 'inherit', timeout: LIMITE * 60000, killSignal: 'SIGKILL' }); if (r.error) console.log(`NON  ${f} : ${r.error.code === 'ETIMEDOUT' ? `bloqué, arrêté après ${LIMITE} minutes` : r.error.message}`); if (r.status !== 0) faux++; }
console.log(faux ? `\n${faux} essai(s) en faute` : '\nTout est juste.'); process.exit(faux ? 1 : 0);
