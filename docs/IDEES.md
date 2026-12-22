# Routier radin : idées et décisions

Ce qui est ouvert, ce qui est écarté, et rien d'autre : le détail des chantiers faits est dans [`HISTORIQUE.md`](HISTORIQUE.md).
Règle : aucun lieu ni trajet personnel ici (dépôt public).

## Principes tenus (décisions de l'auteur)

- **Le trajet se voit toujours sur une carte**, avec son prix (22 décembre 2026).
- **Le graphique reste**, et l'appli exploite **un maximum de pistes** : ne jamais proposer d'en réduire le nombre pour aller plus vite.
- Usage privé : l'auteur, quelques proches et collègues. Un peu d'inconfort est accepté (saisir une clé). Piste préférée pour aller plus loin : proposer l'idée à une appli de navigation française.
- Une information, une place ; textes courts et factuels ; rien qui ne soit demandé.

## À trancher par l'auteur

| Sujet | Ce qui est proposé | Pourquoi |
|---|---|---|
| Seuil du trajet quotidien | 4 € par mois pour 3 min, détour par défaut 10 min | Banc de 5 trajets types : le seuil ne change le choix que 2 fois sur 20 ; le détour, lui, décide. Vu encore le 22 décembre : −16 € par mois pour +5 min, refusé de quelques secondes |
| S'annoncer au serveur d'itinéraires | Un message aux responsables, et l'en-tête `X-Client-Id` | Le serveur public demande aux applis publiées de se faire connaître |
| Prix d'un petit trajet | Au centime, aller et retour comptés | Les seuils de 1 et 2 € cachent presque tout sur un tout petit trajet |

## Pistes ouvertes

| Piste | Ce qui manque |
|---|---|
| **Le plus régulier** (quotidien) : même arrivée du lundi au vendredi, écart des temps | Rien : peut démarrer (clé TomTom) |
| **Le plus confortable** : le moins de feux et de ronds-points | Vérifier que les comptes reflètent le ressenti |
| **Abonnement trajets fréquents** (badge, ≈ −30 %) | Relever les vraies offres |
| **Départ à froid** : ≈ 0,1 L par départ, coût fixe | Quelques petits trajets mesurés de plus |
| **Coût d'une relance** (feu, rond-point) : 0,01 L par feu, supposé | Traces GPS en ville et sur départementale |
| **Relief** : part rendue en descente supposée (la moitié) | Une montée et une descente mesurées |
| **Appoint d'huile** du petit turbo | Quantité ajoutée entre deux niveaux, km à l'appui |
| **Traversées de villages** : temps parfois trop longs | D'autres comparaisons sur départementales lentes |
| **Questions prêtes pour son assistant** (conso, usure) : un texte à copier | Rien : petit chantier |
| Calage personnel des temps, marge d'erreur affichée | Pas urgent |
| Stations-service près des sorties | Après la v4 |
| Étapes intermédiaires, historique des trajets, coût par personne | Pas demandé pour l'instant |

## Écarté, ne pas reproposer

| Idée | Raison |
|---|---|
| Guidage dans l'appli | On force les applis GPS avec des points de passage |
| Favoris, bouton aller-retour | Non |
| Heure d'arrivée affichée | Inutile (hors trajet quotidien) |
| Thème « luxe » | Doublait le coût de chaque nouveauté |
| Détour en pourcentage, valeur de l'heure en €/h | Pas parlants |
| Forcer l'affichage du trajet à 110 | Proposé seulement s'il gagne |
| Interrupteur « prix garage / prix radin » | Prix garage, chaque ligne modifiable |
| Demander un point de passage | L'appli doit le trouver seule |
| Temps corrigés par catégorie de route | Aucun gain hors calage, une requête de plus |
| Conso et « à 110 » calculés par TomTom | Moins justes que nos mesures |
| Relance automatique d'une recherche | « Super pénible » |
| Interdire un tronçon payant pour chercher ailleurs | 1 € de mieux au plus pour 9 requêtes |
| Barre des dépenses en violet, brique et jaune | Laid : rester dans la famille du bleu de la marque |
| Pilules « Détour acceptable » (retirées en 3.35.0) | Le graphique fait le même travail en montrant ce qu'on gagne |

## Mise à jour des chiffres

Procédure : [`MAINTENANCE.md`](MAINTENANCE.md) et le skill `maj-annuelle` (tâches programmées en février et en mai). Une ligne ici à chaque passage : date, ce qui a changé, ce qui attend.

- 9 décembre 2026 : prix de repli du carburant ramenés à 1,95 (essence) et 2,05 €/L (gazole).
