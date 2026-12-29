# Comptabilité de la munition

Cet addon tient le registre de la munition de la société : date, motif, bon n°, entrée, sortie et solde par munition, visa.

![Le registre d'une année, avec des chiffres inventés](../../../docs/comptabilite.webp)

## S'en servir

1. Sur l'accueil, clique sur « Noter mon stock » et écris ce que tu as compté.
2. Ajoute à la main ce que la société achète et les autres sorties, avec « Ajouter une ligne ».
3. Les séances et les ventes s'inscrivent toutes seules, et le solde suit. Si tu corriges un tir, il se corrige aussi.
4. « Fichier Excel » enregistre l'année choisie, prête à imprimer.

Quand le stock compté à la fin d'une séance ne correspond pas, le registre ajoute une ligne « Écart au comptage ». Chaque année commence par le solde de la précédente.

## L'adapter

Au début de [`addon.js`](addon.js), change le titre du fichier Excel et la liste des munitions, avec leurs numéros d'article si tu en utilises. Tu peux en ajouter ou en retirer, mais garde GP90, GP11 et 9mm : ce sont celles que l'app compte aux tirs.

## Le mettre dans l'app

Copie le dossier `comptabilite` dans `app/addons`, puis lance `npm start`. Pour l'enlever, supprime le dossier : ses lignes restent dans les données et reviennent avec lui.
