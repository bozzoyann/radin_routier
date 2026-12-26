# Routier économe : consignes pour Claude Code

Réponds et commente en français.

## Avant de commencer

1. `docs/IDEES.md` : ce qui est ouvert, ce qui est écarté (ne pas reproposer), les principes tenus.
2. `docs/BRIEF.md` : ce que l'appli fait aujourd'hui, l'architecture, la feuille de route.
3. `docs/HISTORIQUE.md` : seulement pour retrouver une raison ou un chiffre (chercher un mot, ne pas tout lire).

## Règles absolues

- **Dépôt public** : aucun lieu, trajet, coordonnée ni nom de profil personnel de l'auteur (ni dans le code, ni dans les tests, ni dans la doc, ni dans les messages de commit). Les mesures personnelles vivent dans un dépôt privé séparé ; on n'en reprend ici que des résultats en termes neutres (« long trajet par l'A10 »).
- **Fusion** : ne jamais demander s'il faut fusionner ni le proposer. Travailler sur la branche de la session ; fusionner dans `main` (et accepter la demande de fusion) seulement sur l'ordre explicite de l'auteur (« feu vert », « fusionne »).
- **Aucune clé** dans le dépôt ni dans la page (TomTom : chaque utilisateur colle la sienne, ou la reçoit par lien privé `#cle=…`).
- **Serveur Valhalla public** : un départ de requête par seconde au plus, une à la fois, jamais deux outils réels en même temps. Préférer le rejeu du cache à une recherche réelle.
- **La carte et le graphique restent visibles**, et l'appli exploite un maximum de pistes : ne pas en retirer pour aller plus vite.
- Garder l'attribution « © contributeurs OpenStreetMap ».

## Technique

- HTML, CSS et JavaScript simples : ni framework, ni dépendance, ni compilation. Publiable telle quelle sur GitHub Pages.
- Tests : `node --test`. Le modèle de coût, le moteur de recherche et le classement doivent rester testés.
- Appli installable : `sw.js` reste sans cache (on veut toujours la dernière version).
- Conso, usure et péage s'affichent par 100 km, les indemnités km en €/km ; le calcul reste en €/km.

## Interface

- Sobre, moderne, **une seule page**, mobile d'abord, boutons d'au moins 44 px (38 pour les lignes de la feuille de route, essayé et accepté par l'auteur), clair et sombre.
- **Deux écrans, pas un de plus** : **1031 × 689** (pliant ouvert en paysage, la référence) et **412 × 960** (téléphone classique, 21/9). Le pliant fermé n'existe pas : aucun essai, aucune capture (demande de l'auteur, 26 décembre 2026).
- Couleurs, tailles, arrondis : **seulement par les jetons de `:root`** (`styles.css`). Une couleur, un rôle : bleu = la marque et le recommandé, vert = les euros gagnés.
- Pas d'émoji : des pictogrammes SVG dessinés. Textes courts, factuels, impersonnels, sans tutoiement ni vouvoiement (« −65 € pour +1 h 19 »).
- Rien à tirer ou glisser pour voir l'essentiel.

## Pour chaque tâche, un skill

| Tâche | Skill |
|---|---|
| Publier une version (numéro, note, contrôles) | `nouvelle-version` |
| Savoir ce que rapporte un changement de la recherche | `banc-recherche` |
| Mettre à jour les tarifs (février, mai) | `maj-annuelle` |
| Essayer l'appli dans le navigateur, captures | `essai-appli` (dépôt privé) |

À la fin d'un chantier : `docs/IDEES.md` à jour (ouvert, écarté), et une entrée en tête de `docs/HISTORIQUE.md`.
