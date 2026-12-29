# Nouveautés

## 1.3.1

Une correction, en plus du bilan de la journée arrivé avec la [version 1.3.0](https://github.com/JuJuH8/Suivi-des-tirs/releases/tag/v1.3.0).

- **Mac :** `Suivi-des-tirs-1.3.1-Mac.dmg`, pour macOS 13 ou plus récent, puce Apple ou Intel.
- **Windows :** `Suivi-des-tirs-1.3.1-Windows.exe`, pour Windows 10 ou 11, 64 bits.

Installe-la par-dessus l'ancienne : tes données restent. La marche à suivre au premier lancement est dans la [page d'accueil](https://github.com/JuJuH8/Suivi-des-tirs#t%C3%A9l%C3%A9charger).

Ce qui change :

- Sur un disque lent, fermer l'app dans la seconde qui suivait un changement pouvait le perdre. Elle finit maintenant d'écrire avant de se fermer, sur l'ordinateur et sur le support de sauvegarde.

## 1.3.0

Le bilan d'une journée, avec le stock de munitions.

- **Mac :** `Suivi-des-tirs-1.3.0-Mac.dmg`, pour macOS 13 ou plus récent, puce Apple ou Intel.
- **Windows :** `Suivi-des-tirs-1.3.0-Windows.exe`, pour Windows 10 ou 11, 64 bits.

Installe-la par-dessus l'ancienne : tes données restent. La marche à suivre au premier lancement est dans la [page d'accueil](https://github.com/JuJuH8/Suivi-des-tirs#t%C3%A9l%C3%A9charger).

Ce qui change :

- Une séance a son bilan Excel, « Bilan du jour » : tirs obligatoires, tirs en campagne, coups d'essai et caisse, stock. Tu coches ce que tu veux sortir.
- Si des tirs ne figurent pas dans le bilan, l'app le dit avant d'enregistrer, et le fichier aussi.
- L'onglet « Stock » d'une séance prend deux nombres par calibre, au départ et à la fin. L'app calcule ce qui devrait rester et l'écart.
- Le rapport de fin d'année contient ce stock, séance par séance.
- Pour qui modifie le code : un dossier déposé dans `app/addons` ajoute un écran ou un encart à l'app. Le [guide des addons](https://github.com/JuJuH8/Suivi-des-tirs/blob/main/docs/addons.md) l'explique, avec un exemple.

## 1.2.0

Des tirs repris d'une ancienne liste, sans photo de la feuille, et un rapport plus complet.

- **Mac :** `Suivi-des-tirs-1.2.0-Mac.dmg`, pour macOS 13 ou plus récent, puce Apple ou Intel.
- **Windows :** `Suivi-des-tirs-1.2.0-Windows.exe`, pour Windows 10 ou 11, 64 bits.

Installe-la par-dessus l'ancienne : tes données restent. La marche à suivre au premier lancement est dans la [page d'accueil](https://github.com/JuJuH8/Suivi-des-tirs#t%C3%A9l%C3%A9charger).

Ce qui change :

- Une copie peut contenir des tirs repris d'une ancienne liste, sans photo de la feuille. L'app les affiche, les compte et les met dans le rapport. Un paiement que la liste ne donne pas s'affiche « non noté ».
- Le rapport Excel compte les participants par catégorie d'âge, au tir obligatoire et en campagne.
- Une séance peut avoir un commentaire, par exemple le stock compté. Il apparaît aussi dans le rapport.

## 1.1.0

Les sauvegardes sont chiffrées avec un mot de passe.

- **Mac :** `Suivi-des-tirs-1.1.0-Mac.dmg`, pour macOS 13 ou plus récent, puce Apple ou Intel.
- **Windows :** `Suivi-des-tirs-1.1.0-Windows.exe`, pour Windows 10 ou 11, 64 bits.

Installe-la par-dessus la 1.0.0 : tes données restent. La marche à suivre au premier lancement est dans la [page d'accueil](https://github.com/JuJuH8/Suivi-des-tirs#t%C3%A9l%C3%A9charger).

Ce qui change :

- Le double gardé sur un disque externe ou une clé USB est chiffré : les listes, les noms, les numéros AVS et les photos.
- Une sauvegarde faite avec la 1.0.0 est encore en clair. L'app te le dit à l'accueil et la chiffre dès que tu ajoutes un mot de passe.
- Une copie à transmettre demande un mot de passe d'office, de huit caractères au moins.
- Un fichier abîmé sur le support n'empêche plus de reprendre tous les autres.
- L'app dit clairement quand un support est en lecture seule, comme un disque NTFS sur un Mac.

## 1.0.0

Première version publique.

- **Mac :** `Suivi-des-tirs-1.0.0-Mac.dmg`, pour macOS 13 ou plus récent, puce Apple ou Intel.
- **Windows :** `Suivi-des-tirs-1.0.0-Windows.exe`, pour Windows 10 ou 11, 64 bits.

L'app n'a pas de signature payante : le système prévient au premier lancement. La marche à suivre est dans la [page d'accueil](https://github.com/JuJuH8/Suivi-des-tirs#t%C3%A9l%C3%A9charger).

Ce qu'elle fait :

- lit la feuille de stand 300 m photographiée avec un téléphone relié par le Wi-Fi ;
- relie la feuille d'avant à celle d'après ;
- tient les séances, les cartouches, les coups d'essai et les ventes de munitions ;
- sort le rapport Excel d'une année ou entre deux dates ;
- garde un double des données dans le dossier de ton choix, et réimporte une sauvegarde ou une copie reçue ;
- prend le nom, le logo et les couleurs de la société, ou un style sombre sans logo.
