---
name: maj-annuelle
description: Mise à jour annuelle des chiffres de Routier radin (péages au 1er février : tarif au km et tickets de gare à gare, ponts et tunnels, indemnités km, prix de repli du carburant, classe 2), en suivant docs/MAINTENANCE.md, contrôle des tickets sur de grands axes (outils/axes.mjs), puis demande de fusion ouverte pour relecture. À utiliser quand on demande « mise à jour annuelle », « mettre à jour les tarifs », ou à la tâche programmée de février et de mai.
---

# Mise à jour annuelle des chiffres

But : refaire, sans compter sur la mémoire d'une conversation, tout ce que l'appli ne lit pas en direct. La référence est `docs/MAINTENANCE.md` : ce skill en donne l'ordre et les garde-fous.

## Avant de commencer

1. Lire `CLAUDE.md`, `docs/MAINTENANCE.md`, puis `docs/IDEES.md` (ligne « Mise à jour des chiffres » de l'année précédente).
2. Noter la date du jour et l'année visée (`TARIFS_ANNEE` dans `peages-data.js`).
3. Dépôt public : aucun lieu, trajet ni coordonnée personnels, ni dans les fichiers ni dans les messages de commit.

## Ordre de travail

Faire chaque étape seulement si sa source est publiée ; sinon la noter « en attente » et passer à la suite.

| Étape | Quand c'est publié | Section de `docs/MAINTENANCE.md` |
|---|---|---|
| Péages au km (`outils/peages.mjs` → `peages-data.js`) | février, quelques semaines après le 1er | 1 |
| Tickets de gare à gare (`outils/gares.mjs` → `gares-data.js`), puis contrôle des grands axes (`outils/axes.mjs --coupes`) | février, mêmes fichiers que les péages au km | 1 bis |
| Ponts et tunnels (`ouvrages.js`) | février | 2 |
| Classe 2 (`cost.js` `PEAGE_CLASSE2`, 1,5 en 2026) | février : comparer 3 ou 4 trajets classe 1 et classe 2 sur les grilles publiées | 1 |
| Indemnités km (`cost.js` `DEF.ik`, aide du réglage) | printemps (barème fiscal) | 3 |
| Prix de repli du carburant (`FUEL_DEF`, `DEF.prix`) | toujours | 4 |

Garde-fous :
- Générer `peages-data.js` dans un fichier à part, puis le déplacer seulement si le script a réussi. En session cloud, préfixer les commandes réseau par `NODE_USE_ENV_PROXY=1`.
- Une autoroute qui bouge de plus de 15 %, disparaît ou change d'origine : la comprendre avant de publier.
- Tickets de gare à gare (3.0.0) : après `gares-data.js`, lancer `NODE_USE_ENV_PROXY=1 node outils/axes.mjs --coupes` et comparer à la base 2026 (`docs/MAINTENANCE.md`, 1 bis, point 4) : prix de la presse plus la hausse de l'année (chercher les nouveaux prix, les reporter dans `REFERENCES` du script) ; au moins 85 % des km payants au ticket (91 % en 2026) ; un seul ticket sur Paris–Lyon et Narbonne–Lyon ; une coupe rentable sur Paris–Lyon. Un axe qui retombe au tarif au km : gare renommée (ajouter un alias dans `ALIAS` d'`outils/gares.mjs`) ou prix hors du garde-fou (`tickets.js` `PRIX_KM`).
- `tests/maintenance.test.js` échoue si la barrière de l'A10 près de Paris (placée par alias) disparaît : revoir `ALIAS` avec les noms de la nouvelle grille, ne pas retirer le test.
- Recaler les tests qui suivent les tarifs (liste dans `docs/MAINTENANCE.md`) seulement après avoir vérifié que l'écart vient bien des nouveaux tarifs.
- Serveur Valhalla public : au moins une seconde entre deux requêtes.

## Pour finir

1. `node --test` : tout passe.
2. `VERSION` en tête de `app.js` : x.y.Z + 1 (mise à jour de chiffres).
3. `docs/IDEES.md` : une ligne « Mise à jour des chiffres » avec la date, ce qui a changé et ce qui reste en attente (souvent les IK en février).
4. Valider, pousser sur la branche de travail, puis ouvrir une demande de fusion vers `main`, support de relecture, avec la liste de ce qui a changé (hausse moyenne des péages, autoroutes à surveiller, résultat d'`outils/axes.mjs`, ce qui est en attente). Règle absolue de `CLAUDE.md` : ne pas demander ni proposer de fusionner ; la fusion attend l'ordre de l'auteur.
5. Résumer pour l'auteur, en français, en commençant par l'essentiel : ce qui a changé (dont les prix des grands axes, avant et après), ce qui attend, ce qu'il doit vérifier sur son téléphone.
