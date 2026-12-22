# Routier radin : idées et décisions

Ce qui est ouvert, ce qui est écarté, et rien d'autre : le détail des chantiers faits est dans [`HISTORIQUE.md`](HISTORIQUE.md).
Règle : aucun lieu ni trajet personnel ici (dépôt public).

## Principes tenus (décisions de l'auteur)

- **Le trajet se voit toujours sur une carte**, avec son prix ; seul un geste sur la poignée fait passer le panneau par-dessus (22 décembre 2026).
- **Un écart dans la liste se lit face à la marche du dessus**, jamais face au plus rapide ; celui de la synthèse et des pastilles, face au plus rapide (22 décembre 2026).
- **Le graphique reste**, et l'appli exploite **un maximum de pistes** : ne jamais proposer d'en réduire le nombre pour aller plus vite.
- Usage privé : l'auteur, quelques proches et collègues. Un peu d'inconfort est accepté (saisir une clé). Piste préférée pour aller plus loin : proposer l'idée à une appli de navigation française.
- **Au quotidien, une minute coûte cher** : détour par défaut de 5 min, pas plus, et 4 € par mois au moins pour 3 min (22 décembre 2026, après un tour de table entre collègues : le moindre ajout pèse beaucoup dans la tête).
- **Tout est visible sans cliquer** : les villes de passage de chaque trajet, les noms de toutes les étapes de la recherche (22 décembre 2026).
- Une information, une place ; textes courts et factuels ; rien qui ne soit demandé.

## À trancher par l'auteur

Relecture du 22 décembre 2026 (interface et recherche), mesurée sur 30 trajets entre villes en rejouant le banc :

| Constat | Proposition |
|---|---|
| **Le détour accepté est un mur.** Dijon → Nice, dans l'appli : 191 € conseillés à +52 min, 174 € refusés à +63 min | 10 % de souplesse, si le dépassement rapporte le double du seuil (1 € toutes les 2 min). Équilibré : −3,5 € et +3 min en moyenne, 6 trajets sur 30 changent |
| **Le détour double d'un coup à 4 h de trajet** (Équilibré : 30 min, puis 1 h). Pau → Perpignan (3 h 40) : 116 € à +10 min, alors qu'un trajet à 80 € existe à +40 min | Monter en pente entre 3 h et 4 h : 2 trajets sur 30 changent, moins chers. Avec la souplesse : −5 € et +5 min en moyenne, 8 changent, aucun plus cher. Une pente à toutes les durées rend deux trajets de 1 à 2 h plus chers (5 et 9 €) |
| **Le recollage passe trop tard.** Prix final déjà là sur 10 trajets sur 30 avant lui | Le lancer aussi après les dix réglages et les trajets mixtes : 23 sur 30 dès 10 requêtes, sans une requête de plus |
| **« Modifier » n'a pas de retour**, et sur téléphone les résultats dépassent entre les blocs | Une croix, un fond plein |
| **Escalier trop long** : jusqu'à 17 lignes, plus de la moitié des marches font moins de 5 € | Marche d'au moins 2 % du prix : 10 lignes au plus, 0,20 € perdus en moyenne ; le reste dans « Voir N trajets de plus » |
| **Sorties et doubles bascules** de l'exploration : 15 requêtes sur 66 ; retirées l'une ou l'autre, le choix d'un cran change sur 1 trajet sur 29 au plus (2 € perdus au pire) | Les échanger contre des villes à côté des routes trouvées (le manque connu, voir plus bas), à mesurer |
| **Petits défauts** : bloc vert de la barre sans mot, « Réglages » contient « Paramètres », résumé des réglages coupé en 1031 px, « Assemblé avec 5 des trajets reçus » | Un mot dans le vert, un seul niveau de réglages, un résumé plus court, un texte clair |

## Pistes ouvertes

| Piste | Ce qui manque |
|---|---|
| **Le plus régulier** (quotidien) : même arrivée du lundi au vendredi, écart des temps | Rien : peut démarrer (clé TomTom) |
| **Le plus confortable** : le moins de feux et de ronds-points | Vérifier que les comptes reflètent le ressenti |
| **Voiture louée (LOA, LLD)** : l'usure n'y pèse pas pareil. Sous le forfait de km, elle est déjà payée par le loyer, au plus près de 0 ; au-delà, chaque km est facturé, [5 à 10 centimes](https://www.maif.fr/vehicule-mobilite/guide-achat-voiture/depassement-kilometrage-loa) ou plus selon le contrat, l'ordre de grandeur de l'usure actuelle | Chantier à prévoir (demande de l'auteur, 22 décembre 2026) : voir un ou deux vrais contrats (forfait, prix du km en trop, pneus et entretien compris ou non). En attendant, le champ « Usure » se règle à la main |
| **Abonnement trajets fréquents** (badge, ≈ −30 %) | Relever les vraies offres |
| **Départ à froid** : ≈ 0,1 L par départ, coût fixe | Quelques petits trajets mesurés de plus |
| **Coût d'une relance** (feu, rond-point) : 0,01 L par feu, supposé | Traces GPS en ville et sur départementale |
| **Relief** : part rendue en descente supposée (la moitié) | Une montée et une descente mesurées |
| **Appoint d'huile** du petit turbo | Quantité ajoutée entre deux niveaux, km à l'appui |
| **Traversées de villages** : temps parfois trop longs | D'autres comparaisons sur départementales lentes |
| **Questions prêtes pour son assistant** (conso, usure) : un texte à copier | Rien : petit chantier |
| **Ce que vaut une minute au quotidien** : le sujet fait débat entre collègues | Recueillir leurs réponses (minutes acceptées, pour combien par mois, régularité ou durée) |
| **Seuil de radinerie** : le garder ou non | L'auteur l'essaie (30 s à 10 min). Sur 30 trajets, passer de 4 à 10 min change le prix de moins de 1 € |
| **Villes hors des routes trouvées** | Un cas connu : Paris → Marseille par l'A77, la N7 et l'A72, trouvé par TomTom, 18 € de moins au banc à une heure de détour, à revérifier dans l'appli |
| Calage personnel des temps, marge d'erreur affichée | Pas urgent |
| **Réponse de Valhalla** à l'annonce de l'appli ([discussion 6639](https://github.com/valhalla/valhalla/discussions/6639), postée le 22 décembre 2026) | La charge leur convient-elle ? L'en-tête `Origin` suffit-il pour reconnaître l'appli ? Suivre la limite qu'ils donneraient |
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
| Détour par défaut à 20 % de la durée, jusqu'à 3 h | Trop pour les uns, pas assez pour les autres : quatre crans au choix (3.37.0) |
| Détour par défaut de 10 min au quotidien | 5 min : au-delà, personne n'en veut chaque jour |
| Liste des trajets repliée, étapes de la recherche réduites à celle en cours | Il faudrait cliquer pour voir par où on passe |
| Graphique grand d'office sur écran large, sans bouton | Agrandir y prend de la place à la carte : le bouton reste (22 décembre 2026) ; sur téléphone, il est toujours grand |
| Tous les trajets d'office dès que Max partage une pastille | Toucher la pastille ouvre le graphique, la retoucher le resserre : gardé (22 décembre 2026) |
| Prix d'un petit trajet au centime | Sous 30 min, le trajet passe en quotidien : 40 trajets par mois, les petits écarts se voient déjà |
| Écart avec le plus rapide à côté du prix | En double avec la pastille ; il ne revient que pour un trajet choisi à la main |
| Barre des dépenses avec sa légende dessous | Trop haut, trop de texte : les montants sont dans la barre |
| Max sans aucun seuil | Absurde : 1 h 43 de plus pour 3 € |
| Pilules « Détour acceptable » (retirées en 3.35.0) | Le graphique fait le même travail en montrant ce qu'on gagne |

## Mise à jour des chiffres

Procédure : [`MAINTENANCE.md`](MAINTENANCE.md) et le skill `maj-annuelle` (tâches programmées en février et en mai). Une ligne ici à chaque passage : date, ce qui a changé, ce qui attend.

- 9 décembre 2026 : prix de repli du carburant ramenés à 1,95 (essence) et 2,05 €/L (gazole).
