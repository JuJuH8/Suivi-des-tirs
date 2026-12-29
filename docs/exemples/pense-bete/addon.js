/* Exemple d'addon : un pense-bête en haut de l'accueil. Ses notes s'enregistrent et se sauvegardent avec les tirs. */
(() => {
'use strict';
const { html, useState } = htmPreact, T = Tell;

function PenseBete() {
  const [texte, setTexte] = useState(''), L = T.liste('notes');
  const ajouter = () => { if (!texte.trim()) return; L.push({ id: T.neuf('n'), date: T.jourISO(), texte: texte.trim() }); setTexte(''); T.dessiner(); };
  const retirer = n => { L.splice(L.indexOf(n), 1); T.dessiner(); };
  return html`<section class="pense-bete">
    <div class="chapeau"><h2>Pense-bête</h2></div>
    <div class="ecrire"><input class="saisir" aria-label="Nouvelle note" maxlength="200" value=${texte} onInput=${e => setTexte(e.target.value)} onKeyDown=${e => e.key === 'Enter' && ajouter()} /><button class="btn plein" onClick=${ajouter}>Ajouter</button></div>
    ${L.length > 0 && html`<ul>${L.map(n => html`<li key=${n.id}><span>${n.texte}</span><small class="gris">${T.dateCourte(n.date)}</small><button class="lien" onClick=${() => retirer(n)}>Retirer</button></li>`)}</ul>`}
  </section>`;
}

T.addon({
  encart: PenseBete,
  listes: { notes: { un: 'note', des: 'notes', valide: n => typeof n.texte === 'string' && n.texte.length <= 200 } }
});
})();
