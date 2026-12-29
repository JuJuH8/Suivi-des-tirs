// Lance tous les essais, l'un après l'autre.
const { spawnSync } = require('child_process'), path = require('path'); let faux = 0;
for (const f of ['couleurs.js', 'liaison.js', 'archive.js', 'sauvegarde.js', 'parcours.js', 'donnees.js', 'listes.js', 'bilan.js', 'addons.js', 'comptabilite.js']) { console.log(`\n${f}`); const r = spawnSync(process.execPath, [path.join(__dirname, f)], { stdio: 'inherit' }); if (r.status) faux++; }
console.log(faux ? `\n${faux} essai(s) en faute` : '\nTout est juste.'); process.exit(faux ? 1 : 0);
