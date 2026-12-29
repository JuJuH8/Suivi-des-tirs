# Ajouter un addon

Un addon ajoute un écran, un encart sur l'accueil ou un volet, sans toucher au reste du code. C'est un dossier dans `app/addons`, que l'app lit au démarrage.

## Essayer l'exemple

Il faut [Node.js](https://nodejs.org) et une copie du dépôt. Dans son dossier :

```
npm ci
npm start -- --addons=docs/exemples
```

Un pense-bête s'affiche en haut de l'accueil. Son code est dans [`docs/exemples/pense-bete`](exemples/pense-bete/addon.js), une trentaine de lignes.

## Créer le tien

1. Crée un dossier dans `app/addons`, par exemple `app/addons/mon-addon`.
2. Mets-y un fichier `addon.js`, et un `addon.css` s'il faut du style.
3. Lance l'app avec `npm start`. Pour changer l'addon, modifie le fichier et relance.
4. Fabrique l'installateur avec `npm run mac` sur un Mac ou `npm run windows` sous Windows. L'addon est dedans.

Le plus petit addon possible :

```js
(() => {
  const { html } = htmPreact, T = Tell;
  const Compte = () => html`<section><h2>${T.E.seances.length} séances</h2></section>`;
  T.addon({ encart: Compte });
})();
```

## Ce que `Tell.addon` accepte

Tout est facultatif.

| Nom | Ce que c'est |
| --- | --- |
| `encart` | Un composant affiché en haut de l'accueil. |
| `ecrans` | `{ nom: { titre, Page } }`. L'écran s'ouvre avec `Tell.aller('nom')`. |
| `volets` | `{ nom: Composant }`. Le volet s'ouvre avec `Tell.maj({ volet: { t: 'nom' } })` et se dessine avec `Tell.Volet`. |
| `listes` | `{ nom: { un, des, valide } }`. Des lignes propres à l'addon, voir plus bas. |
| `enStock` | Une fonction : pour une séance, le stock avant elle, par calibre. L'onglet « Stock » et le bilan du jour partent alors de ce nombre. |

## Lire et changer les données

- `Tell.E.seances`, `Tell.E.fiches` et `Tell.E.ventes` contiennent les séances, les tirs et les ventes.
- `Tell.bilan(seance)` donne les cartouches par calibre, les tireurs et la caisse d'une séance.
- Après un changement, appelle `Tell.dessiner()` : l'écran se met à jour et l'app enregistre.
- `await Tell.excel()` donne [ExcelJS](https://github.com/exceljs/exceljs), et `pont.enregistrerRapport(nom, octets)` demande où enregistrer le fichier.

## Garder ses propres lignes

`Tell.liste('notes')` rend un tableau à modifier sur place. Chaque ligne a un `id`, créé avec `Tell.neuf('n')`, et peut avoir une `date` au format `2026-05-30`.

Ces lignes sont enregistrées avec les ventes. Elles suivent dans les sauvegardes, les copies et la réimportation. Une app qui n'a pas l'addon les garde et les rend.

La fonction `valide` reçoit une ligne réimportée et répond si l'addon peut l'afficher. Une ligne refusée n'entre pas.

## Rester dans l'esprit de l'app

- Aucune connexion : l'app refuse toute adresse extérieure. Un addon ne peut donc rien envoyer ni télécharger.
- Les couleurs viennent du logo de la société. Utilise les variables de `app/commun/commun.css`, comme `var(--action)`, `var(--encre)` et `var(--filet)`.
- Ajoute un essai dans `essais`, avec un nom comme `addon-mon-addon.js` : `npm run essais` le lance avec les autres. Celui de l'exemple est dans [`essais/addons.js`](../essais/addons.js).

## Un exemple complet

La branche [`addon-comptabilite`](https://github.com/JuJuH8/Suivi-des-tirs/tree/addon-comptabilite) ajoute un registre de la munition : le stock, les achats et les sorties notés à la main, les tirs et les ventes inscrits tout seuls, le solde qui suit, et un fichier Excel. [Voir ce qu'elle change](https://github.com/JuJuH8/Suivi-des-tirs/compare/main...addon-comptabilite).
