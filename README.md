<img src="docs/icone.png" width="96" alt="">

# Suivi des tirs

> **Branche d'exemple.** C'est l'app avec un addon en plus : la [comptabilité de la munition](app/addons/comptabilite/LISEZMOI.md). La version à télécharger est sur la [branche principale](https://github.com/JuJuH8/Suivi-des-tirs), sans cet addon.

Une app Mac et Windows pour les sociétés de tir suisses, pendant les tirs obligatoires et le tir en campagne. Le téléphone photographie la feuille de stand, l'ordinateur lit le nom et chaque coup, et l'app tient le compte des cartouches et des ventes.

Tout se passe au stand : aucune connexion à internet, aucune IA, aucun compte à créer.

![Un tir : la feuille d'avant, celle d'après, et ce qui a été lu](docs/sans-logo-2.webp)

## Télécharger

Les deux installateurs sont sur la page de la **[dernière version](https://github.com/JuJuH8/Suivi-des-tirs/releases/latest)**.

| Ordinateur | Fichier | Il faut |
| --- | --- | --- |
| Mac | `Suivi-des-tirs-…-Mac.dmg` | macOS 13 ou plus récent, puce Apple ou Intel |
| Windows | `Suivi-des-tirs-…-Windows.exe` | Windows 10 ou 11, 64 bits |

L'app n'a pas de signature payante d'Apple ou de Microsoft. Au premier lancement, le système te prévient donc qu'il ne la connaît pas.

**Sur Mac**

1. Ouvre le fichier `.dmg` et glisse l'app dans Applications.
2. Ouvre l'app. macOS refuse une première fois.
3. Si tu veux l'autoriser, va dans Réglages Système > Confidentialité et sécurité, puis choisis « Ouvrir quand même ».

**Sous Windows**

1. Ouvre le fichier `.exe`. Windows affiche « Windows a protégé votre ordinateur ».
2. Si tu veux continuer, clique sur « Informations complémentaires », puis « Exécuter quand même ». L'app s'installe et s'ouvre.
3. Windows peut demander d'autoriser l'app sur le réseau. Accepte pour les réseaux privés : c'est par là que le téléphone envoie ses photos.

Pour passer à une version plus récente, installe-la par-dessus l'ancienne : tes données restent. L'app ne cherche pas de mise à jour toute seule, puisqu'elle ne va jamais sur internet.

Chaque version donne l'empreinte SHA-256 de ses fichiers, pour vérifier qu'ils sont intacts.

## Aux couleurs de ta société

Au premier lancement, donne le nom et le logo de ta société. L'app en tire ses couleurs, sur l'ordinateur comme sur le téléphone, et tu peux en choisir d'autres parmi celles du logo. Sans logo, elle reste dans son style sombre. Tout se change ensuite dans les réglages.

![Premier lancement avec un logo](docs/avec-logo-1.webp)

## Pendant les tirs

1. Clique sur « Relier un téléphone » et vise le code avec l'appareil photo. Le téléphone et l'ordinateur doivent être sur le même Wi-Fi, ou l'ordinateur sur le partage de connexion du téléphone. Il n'y a rien à installer sur le téléphone.
2. Photographie la feuille avant le tir, puis après. L'app relie les deux et montre chaque coup.
3. Note les coups d'essai vendus et le paiement, sur le téléphone ou sur l'ordinateur.

![La page du téléphone](docs/telephone.webp)

Pour essayer sans feuille, clique sur « Essayer avec des feuilles inventées ».

## Le bilan d'une journée

Dans une séance, clique sur « Bilan du jour » et coche ce qui doit y figurer : tirs obligatoires, tirs en campagne, coups d'essai et caisse, stock de munitions. Avant d'enregistrer le fichier Excel, l'app te dit ce qui n'apparaîtra pas, et elle l'écrit aussi en haut du fichier.

Pour le stock, note dans l'onglet « Stock » ce qu'il y a au départ et ce que tu comptes à la fin. L'app retire les cartouches de la journée et donne l'écart.

![Le bilan d'une journée, avec seulement le tir en campagne](docs/bilan.webp)

## Le rapport de fin d'année

Clique sur « Données », choisis une année ou deux dates, et enregistre le rapport Excel. Il contient un résumé d'une page (participants par catégorie d'âge, cartouches par calibre, caisse), puis chaque séance, chaque tir, chaque vente et le stock compté. Les totaux sont des formules : si tu corriges une ligne dans Excel, le résumé suit. Les numéros AVS et les dates de naissance n'y sont que si tu coches la case.

![Le rapport Excel entre deux dates](docs/donnees.webp)

## Sauvegarder et transmettre

- **Sauvegardes :** choisis un support externe, comme un disque ou une clé USB, et un mot de passe. L'app y tient un double à jour et chiffré, photos comprises, et te prévient si elle n'y arrive plus. Plusieurs ordinateurs peuvent choisir le même support : chacun a son double.
- **Transmettre :** l'app met les données d'une période dans un seul fichier chiffré, avec ou sans les photos.
- **Réimporter :** ouvre une copie ou une sauvegarde sur le même ordinateur ou sur un autre. L'app montre ce qui changerait avant de le faire. Elle ajoute ce qui manque, garde la version la plus récente de chaque ligne et n'efface rien.

Note le mot de passe et garde-le loin du support : personne ne peut le retrouver, l'app non plus. Tant que l'ordinateur marche, tu peux changer celui des sauvegardes sans connaître l'ancien.

## Ce que l'app lit

- La feuille de stand 300 m pour cibles électroniques (formulaire 27.005) : grade, nom, date de naissance et numéro AVS de l'étiquette, coups, sous-totaux, total et arme cochée.
- L'arme donne la munition : GP90 pour le F ass 90, GP11 pour le F ass 57 et le mousqueton.
- Un nom écrit à la main n'est pas deviné. L'app garde son image et propose la feuille d'avant qui lui ressemble le plus.

**Limites connues**

- La lecture des coups a été réglée sur l'impression d'un seul stand. Si le tien imprime autrement, l'app demande de vérifier ou de saisir le total.
- La feuille au pistolet 25 m n'a pas encore été essayée avec de vraies photos.
- Quand l'app doute, elle l'écrit « à vérifier ». Un coup d'œil reste utile avant de rendre un rapport.

## Tes données

- Tout reste dans un dossier de l'ordinateur : « Données », puis « Sauvegardes » et « Montrer les données ».
- Les photos passent par le Wi-Fi, chiffrées avec la clé du code affiché à l'écran. Ce code change chaque jour.
- Ce dossier contient des noms, des adresses et des numéros AVS, et l'app ne le chiffre pas. Active FileVault sur Mac ou BitLocker sous Windows : tout le disque de l'ordinateur est alors chiffré. Supprime les séances dont la société n'a plus besoin.
- Les sauvegardes et les copies à transmettre sont chiffrées avec ton mot de passe (AES-256), sauf si tu y renonces.
- Une sauvegarde faite avec la version 1.0.0 est en clair. L'app te le dit et la chiffre dès que tu ajoutes un mot de passe. Un logiciel de récupération peut parfois retrouver d'anciens fichiers sur une clé USB : pour n'en laisser aucun, formate-la avant d'y remettre une sauvegarde.
- Désinstaller l'app n'efface pas ce dossier.

## Comment ça marche, sans IA

Le code carré de l'étiquette donne le numéro AVS. Les lettres sont comparées à des modèles de formes, avec le moteur d'origine de Tesseract. Chaque coup est comparé aux dix chiffres de l'imprimante, puis contrôlé : les sous-totaux et le total doivent tomber juste. Aucun réseau de neurones, aucun service en ligne.

## Pour développer

```bash
npm ci
npm start          # ouvre l'app
npm run essais     # couleurs, liaison, copies, sauvegardes, parcours, rapport, anciennes listes, bilan du jour, addons, fermeture
npm run mac        # fabrique le .dmg, sur un Mac
npm run windows    # fabrique le .exe, sous Windows
```

À chaque envoi, GitHub refait les essais sur un Mac et un Windows, fabrique les installateurs, les installe et essaie l'app installée. Une nouvelle version dans `package.json` est publiée quand tout est juste.

## Ajouter un addon

L'app se complète sans toucher à son code : un dossier déposé dans `app/addons` ajoute un écran, un encart sur l'accueil ou ses propres données. Le [guide des addons](docs/addons.md) part d'un exemple d'une trentaine de lignes.

La branche [`addon-comptabilite`](https://github.com/JuJuH8/Suivi-des-tirs/tree/addon-comptabilite) en montre un complet, un registre de la munition avec entrées, sorties et soldes. [Voir ce qu'elle change](https://github.com/JuJuH8/Suivi-des-tirs/compare/main...addon-comptabilite).

## Licence

Suivi des tirs est sous [licence MIT](LICENSE). Tu peux l'utiliser, le modifier et le redistribuer, même dans un produit payant, si tu gardes le nom de l'auteur et le texte de la licence. Il est fourni sans garantie.

Les composants libres utilisés gardent leur propre licence, dans [LICENCES.txt](app/vendor/LICENCES.txt). Les feuilles et les personnes montrées ici sont inventées.

Projet indépendant, sans lien avec l'armée suisse ni avec la Fédération sportive suisse de tir.
