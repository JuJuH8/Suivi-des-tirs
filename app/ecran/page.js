/* Le démarrage : relire le disque, ouvrir le lecteur, écouter les téléphones, les menus et les photos déposées. */
(() => {
'use strict';
const { html, render } = htmPreact, T = self.Tell, { E, pont, maj, Fenetre, aller, lire, neuf, jourISO } = T, racine = document.getElementById('app');
let vide = true, pret = false;
T.dessiner = () => { if (!pret) return; if (vide) { racine.textContent = ''; vide = false; } render(html`<${Fenetre} />`, racine); T.noter(); T.rafraichirTels(); };

/* Photos choisies ou déposées sur l'ordinateur : même lecture que celles des téléphones. L'heure est celle de la photo si elle est du jour de la séance. */
function lireTout(L, s) {
  for (const p of L) { if (!p.octets) { E.rates.push({ id: neuf('r'), nom: p.nom, raison: 'format' }); continue; } const d = p.date ? new Date(p.date) : new Date(); lire({ octets: p.octets, nom: p.nom, seance: s && s.id, heure: s && jourISO(d) !== s.date ? new Date() : d }); }
  T.dessiner(); if (s) aller('seance/' + s.id);
}
T.importer = async s => { if (E.bienvenue) return; const L = await pont.importer(); if (L.length) lireTout(L, s || T.seanceOuverte()); };
T.essayer = async () => {
  const s = { id: neuf('s'), date: jourISO(), prog: ['to', 'tc'], essai: true, prix: E.tarif.tir }; E.seances.push(s); aller('seance/' + s.id); const L = await (await fetch('../essai/liste.json')).json(), t = Date.now();
  for (const [i, n] of L.entries()) lire({ octets: new Uint8Array(await (await fetch('../essai/' + n)).arrayBuffer()), nom: n, seance: s.id, heure: new Date(t - (L.length - i) * 60000) });
};
/* Une copie peut arriver sans ses photos : la place de la feuille reste */
const ABSENTE = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><path fill="#a5a5a5" d="M0 0h8v8H0z"/><path stroke="#8d8d8d" stroke-width="1.6" d="M-1 9 9-1M-1 1 1-1M7 9 9 7"/></svg>');
addEventListener('error', e => { const i = e.target; if (i.tagName === 'IMG' && i.src.startsWith('stand://app/photos/')) { i.src = ABSENTE; i.classList.add('absente'); } }, true);
const cible = () => { const { s } = T.ou(); return s && !s.essai ? s : null; };
let prof = 0; const fichiers = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
addEventListener('dragenter', e => { if (fichiers(e) && ++prof === 1) maj({ depose: true }); }); addEventListener('dragleave', e => { if (fichiers(e) && --prof <= 0) { prof = 0; maj({ depose: false }); } });
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', async e => { e.preventDefault(); prof = 0; maj({ depose: false }); if (T.recevoirLogo) return T.recevoirLogo(e.dataTransfer.files[0]); const F = [...e.dataTransfer.files].filter(f => /\.(jpe?g|png|heic|heif|webp)$/i.test(f.name)); if (!F.length) return; const s = cible() || T.seanceOuverte(), L = []; for (const f of F) L.push({ nom: f.name, date: f.lastModified, octets: new Uint8Array(await f.arrayBuffer()) }); lireTout(L, s); });

const MENU = { seance: () => maj({ volet: { t: 'seance' } }), vente: () => maj({ volet: { t: 'vente' } }), relier: () => maj({ relier: true }), importer: () => T.importer(cible()), accueil: () => aller(''), reglages: () => maj({ volet: { t: 'reglages' } }), exporter: () => maj({ volet: { t: 'donnees' } }), reprendre: () => maj({ volet: { t: 'reprise' } }), ranger: async () => { await T.enregistrer(); pont.range(); } };
pont.surMenu(m => { if (m.sauvegarde) maj({ sauvegarde: m.sauvegarde }); else if (MENU[m] && (!E.bienvenue || m === 'ranger' || m === 'reprendre')) MENU[m](); }); pont.surTel(T.recevoirTel);
document.documentElement.classList.add(pont.mac ? 'sur-mac' : pont.windows ? 'sur-windows' : 'sur-linux'); T.habiller();

(async () => {
  try { await T.charger(); E.reseau = await pont.reseau(); E.sauvegarde = await pont.sauvegarde(); } catch (e) { console.error(e); racine.innerHTML = '<p class="attend">Le dossier des données ne s\'ouvre pas. Ferme et rouvre l\'app.</p>'; return; }
  pret = true; T.demarrer(); T.arriver(); T.dessiner(); pont.pret(); T.fournies();
})();
})();
