# Routier économe : idées et décisions

Ce qui est ouvert, ce qui est écarté, et rien d'autre : le détail des chantiers faits est dans [`HISTORIQUE.md`](HISTORIQUE.md).
Règle : aucun lieu ni trajet personnel ici (dépôt public).

## Principes tenus (décisions de l'auteur)

- **Le trajet se voit toujours sur une carte** ; seul un geste sur la poignée fait passer le panneau par-dessus (22 décembre 2026).
- **Un écart dans la liste se lit face à la marche du dessus**, jamais face au plus rapide ; celui de la synthèse et des pastilles, face au plus rapide (22 décembre 2026).
- **La carte ne montre que les trajets des quatre pastilles**, chacun dans sa couleur, sans prix, et le trajet choisi ; les autres sont sur le graphique (22 décembre 2026). Le trajet choisi y nomme ses villes, chacune avec sa route dans la couleur du panneau (25 décembre 2026).
- **Chercher un maximum de pistes, ne proposer que celles en lice** : ce qui est battu de loin, en temps et en prix, sort du classement (23 décembre 2026), mais **reste en point gris sur le graphique**, pour montrer que l'appli a essayé. La carte, elle, n'en montre rien (26 décembre 2026).
- **Le graphique reste**, et l'appli exploite **un maximum de pistes** : ne jamais proposer d'en réduire le nombre pour aller plus vite.
- Usage privé : l'auteur, quelques proches et collègues (confirmé le 25 décembre 2026). Un peu d'inconfort est accepté (saisir une clé). Piste préférée pour aller plus loin : proposer l'idée à une appli de navigation française.
- **Au quotidien, une minute coûte cher** : détour par défaut de 5 min, pas plus, et 4 € par mois au moins pour 3 min (22 décembre 2026, après un tour de table entre collègues : le moindre ajout pèse beaucoup dans la tête).
- **Tout est visible sans cliquer** : les villes de passage de chaque trajet, les noms de toutes les étapes de la recherche (22 décembre 2026).
- **À quelques euros près, le trajet où l'on croise une aire le plus souvent**, autoroute et voie express, même pour 5 min de plus. Rien ne compte dans le premier quart du trajet. Le prix se règle, de 0 (désactivé) à 5 € (« Favoriser l'autoroute ») ; seule une vraie aire compte, pas une station de village ni une halte de départementale ; qui ne veut pas d'autoroute a déjà les trajets sans péage (25 décembre 2026 ; remplace « l'autoroute », du 22 décembre).
- **À même prix, la grande route** plutôt que les départementales, pour 5 min de plus au maximum (24 décembre 2026).
- **Un seul seuil pour Pressé, Équilibré et Économe** (1 € toutes les 4 min, réglable) : seul le détour accepté les sépare, et ses limites ne bougent pas, même sur un très long trajet (23 décembre 2026).
- **Pressé prend le plus rentable**, la bonne affaire évidente ; Équilibré, Économe et Max disent jusqu'où gratter (24 décembre 2026). Équilibré tombe au même endroit qu'Économe, ou à moins de 2 € : il prend le meilleur palier entre Pressé et lui (25 décembre 2026).
- **Une très bonne affaire vaut un dépassement** : Pressé et Équilibré vont jusqu'à une fois et demie leur limite, à 1 € la minute au moins. Économe et le quotidien gardent la leur (24 décembre 2026).
- **Lire le trajet avant de partir** : la feuille de route à côté de Maps, en sept étapes, avec la vraie couleur des panneaux (24 décembre 2026).
- **Un toucher pour un trajet connu** : favoris et récents à l'accueil (demande de l'auteur, 25 décembre 2026).
- **Rien de personnel ne quitte le navigateur** : véhicules, favoris, carnet et tirelire y restent (25 décembre 2026).
- **Mesurer l'usage, sans suivre personne** : un compteur anonyme et « Signaler un problème » (choix de l'auteur, 25 décembre 2026). Jamais un lieu ni un trajet ; allumé d'office, toujours refusable, et muet si le navigateur refuse le suivi. Un bloqueur n'est pas contourné.
- **Trafic gardé 15 min**, puis redemandé (choix confirmé par l'auteur, 25 décembre 2026).
- **Deux formats d'écran** : le pliant ouvert et le téléphone classique (21/9). Le pliant fermé ne compte pas, on ne l'essaie pas (26 décembre 2026).
- **Une fonction, un seul endroit** : les pastilles choisissent, la carte du résultat fait tout, l'escalier compare (26 décembre 2026).
- Une information, une place ; textes courts et factuels ; rien qui ne soit demandé.

## À trancher par l'auteur

- **Max un cran au-dessus du seuil réglé** (idée de l'auteur, 26 décembre 2026) : au réglage par défaut (4 min), il y est déjà (10 min) ; aux autres réglages, il reste à 10 min.
- **Vignette suisse** (3.67.2) : comptée en entier (43 €) tant que « Déjà achetée » n'est pas touché. L'autre choix : ne la compter que sur demande.
- **Doser l'exploration** (3.78.0) : jusqu'à 94 requêtes. À 60 au plus, un long trajet finit 25 s plus tôt, 29 trajets sur 30 gardent leur conseil, le dernier perd 1,20 €, un cinquième des points gris disparaît. L'auteur, le 26 décembre 2026 : la carte des péages d'abord, ne rien limiter pour l'instant.

## Pistes ouvertes

| Piste | Ce qui manque |
|---|---|
| **Chercher au vrai péage** : la recherche trie encore ses morceaux sur un péage estimé (faux de plus de 1 € sur 489 routes sur 1 728) ; la carte embarquée (3.79.0) lui donnerait le vrai, sans requête | Mesurer sur les 30 trajets avant et après : une piste perdue coûte plus que le temps gagné |
| **Serveur d'itinéraires à soi** : lève la limite d'une requête par seconde, qui fait presque toute l'attente | L'auteur est d'accord, plus tard (26 décembre 2026) |
| **Compteurs anonymes** (3.70.0) : branchés ([GoatCounter](https://www.goatcounter.com)) | Quelques semaines de chiffres, puis décider : ce qui casse, ce qui ne sert pas (tirelire en tête) |
| **Heure de départ, fiabilité** (3.62.0) : le trafic habituel d'un jour et d'une heure, sans les incidents. Comparer les heures voisines n'est pas demandé | Un trajet prévu la veille, puis comparé au temps réel |
| **Feuille de route, directions déduites** : en pointillés quand la carte ne connaît pas le panneau. Panneaux cachés, la bonne ville est trouvée trois fois sur quatre sur autoroute, une sur deux ailleurs (3.82.1 : 56 % sur nationale, 54 % sur départementale) | Un trajet fait avec la feuille en main : noter les panneaux qui ne collent pas |
| **Voie express comptée en autoroute** : dans une manœuvre de 150 km à numéro européen, 55 km de voie express prennent la conso d'autoroute | Mesurer l'écart de prix ; au plus ≈ 1 € attendu |
| **Le plus régulier** (quotidien) : même arrivée du lundi au vendredi, écart des temps | Mesuré le 26 décembre 2026 (quatre trajets, trafic habituel de TomTom) : la route la plus rapide en moyenne est aussi la meilleure le pire jour, partout ; la régularité ne changerait aucun conseil. Écart entre jours : moins d'une minute à la campagne, 1 min dans une ville moyenne, jusqu'à 5 min et plus à l'entrée d'une grande ville. Accidents et météo non vus. À écarter, sauf avis contraire de l'auteur |
| **Crochets dans les temps TomTom** : un point d'appui (un tous les 300 m) tombé du mauvais côté d'une voie double fait faire un détour à TomTom, et l'appli, qui ne compare que les longueurs (± 0,5 km), l'accepte. Un trajet sur cinq touché : deux routes sur six comptées 5 min de trop, deux autres refusées | Comparer le tracé rendu au nôtre, en mètres, et redemander avec des points plus espacés (1,5 puis 3 km) seulement s'il s'en écarte : 300 m reste le meilleur réglage ailleurs |
| **Le plus confortable** : le moins de feux et de ronds-points. Les ronds-points sont déjà dans chaque réponse du serveur (30 trajets : 8 en moyenne au plus rapide, 35 en Équilibré, 71 en Max) | Vérifier que les comptes reflètent le ressenti |
| **Rennes → Paris** : par Laval et la N12, 79 € à +46 min, trouvé par TomTom seulement (l'appli a 70 € à +58 min) | Un second cas du même genre, avant d'ajouter des requêtes |
| **Voiture louée (LOA, LLD)** : l'usure n'y pèse pas pareil. Sous le forfait de km, elle est déjà payée par le loyer, au plus près de 0 ; au-delà, chaque km est facturé, [5 à 10 centimes](https://www.maif.fr/vehicule-mobilite/guide-achat-voiture/depassement-kilometrage-loa) ou plus selon le contrat, l'ordre de grandeur de l'usure actuelle | Chantier à prévoir (demande de l'auteur, 22 décembre 2026) : voir un ou deux vrais contrats (forfait, prix du km en trop, pneus et entretien compris ou non). En attendant, le champ « Usure » se règle à la main |
| **Abonnement trajets fréquents** (badge, ≈ −30 %) | Relever les vraies offres |
| **Départ à froid** : ≈ 0,1 L par départ, coût fixe | Quelques petits trajets mesurés de plus |
| **Coût d'une relance** (feu, rond-point) : 0,01 L par feu, supposé | Traces GPS en ville et sur départementale |
| **Relief** : part rendue en descente supposée (la moitié) | Une montée et une descente mesurées |
| **Appoint d'huile** du petit turbo | Quantité ajoutée entre deux niveaux, km à l'appui |
| **Traversées de villages** : temps parfois trop longs | D'autres comparaisons sur départementales lentes |
| **Questions prêtes pour son assistant** (conso, usure) : un texte à copier | Rien : petit chantier |
| **Ce que vaut une minute au quotidien** : le sujet fait débat entre collègues | Recueillir leurs réponses (minutes acceptées, pour combien par mois, régularité ou durée) |
| **Seuil d'économie** : le garder ou non | L'auteur l'essaie (30 s à 10 min). Sur 30 trajets, passer de 4 à 10 min change le prix de moins de 1 € |
| Marge d'erreur affichée | Pas urgent |
| **Réponse de Valhalla** à l'annonce de l'appli ([discussion 6639](https://github.com/valhalla/valhalla/discussions/6639), postée le 22 décembre 2026) | La charge leur convient-elle ? L'en-tête `Origin` suffit-il pour reconnaître l'appli ? Suivre la limite qu'ils donneraient |
| **Plein sur la route** (3.67.0) : une station tous les 200 km environ, trois au moins, depuis la 3.83.0 (demande de l'auteur, 26 décembre 2026) | Quelques longs trajets, pour voir si la liste sert |
| **Maps sur iPhone** (3.72.0) : le lien ouvre-t-il l'appli Google Maps, avec toutes ses étapes ? Dans un navigateur mobile, trois seulement | Un essai sur un iPhone ; sinon, le lien propre à iOS (`comgooglemapsurl://`) |
| **Tirelire et « trajet fait ? »** (3.67.0) : gardées le temps de recaler l'appli avec les durées réelles, à retirer à terme (auteur, 25 décembre 2026) | Une dizaine de trajets notés |
| **Pays voisins** (3.67.2) : péages italiens et espagnols au tarif moyen français ; vignettes d'Autriche et de Slovénie, billets des ferries non comptés | Quelqu'un qui y va |
| Étapes intermédiaires, coût par personne | Pas demandé pour l'instant |

## Écarté, ne pas reproposer

| Idée | Raison |
|---|---|
| Plus de routes cherchées sur un trajet quotidien (passages de côté) | Neuf trajets, six requêtes chacun, 42 routes nouvelles : un seul gain, 1,40 €/mois. Les réglages de l'appli trouvent déjà le moins cher (26 décembre 2026) |
| Pressé un cran sous le seuil réglé | Essayé à 1 € toutes les 2 min (3.55.0), retiré (3.58.1) : 13 trajets sur 40 sans aucun détour, contre 5 ; la règle du plus rentable gagne autant (26 décembre 2026) |
| Régler le seuil du trajet quotidien | 4 € par mois pour 3 min, fixe (26 décembre 2026) |
| Guidage dans l'appli | On force les applis GPS avec des points de passage |
| Ouvrir le trajet dans Waze | Son lien n'accepte que la destination : il prendrait sa propre route (25 décembre 2026) |
| Numéro de sortie de l'IGN quand le serveur se tait | Souvent celui de la route d'à côté, 3.80.0 : un faux numéro est pire que pas de numéro |
| Bouton aller-retour | Non (les favoris, écartés eux aussi au début, sont faits en 3.67.0 à la demande de l'auteur) |
| Heure d'arrivée affichée | Inutile (hors trajet quotidien) |
| Thème « luxe » | Doublait le coût de chaque nouveauté |
| Détour en pourcentage, valeur de l'heure en €/h | Pas parlants |
| Détour accepté en pente à toutes les durées | Deux trajets de 1 à 2 h plus chers (5 et 9 €) ; la pente ne sert qu'entre 3 h et 4 h (3.45.0) |
| Forcer l'affichage du trajet à 110 | Proposé seulement s'il gagne |
| Interrupteur « prix garage / prix économe » | Prix garage, chaque ligne modifiable |
| Demander un point de passage | L'appli doit le trouver seule |
| Temps corrigés par catégorie de route | Aucun gain hors calage, une requête de plus |
| Recolleur : le temps du trajet le plus proche pour chaque tronçon | Jusqu'à 6 min d'erreur ; deux avis par tronçon font mieux (25 décembre 2026) |
| Conso et « à 110 » calculés par TomTom | Moins justes que nos mesures |
| Relance automatique d'une recherche | « Super pénible » |
| Interdire un tronçon payant pour chercher ailleurs | 1 € de mieux au plus pour 9 requêtes |
| Barre des dépenses en violet, brique et jaune | Laid : rester dans la famille du bleu de la marque |
| Détour par défaut à 20 % de la durée, jusqu'à 3 h | Trop pour les uns, pas assez pour les autres : quatre crans au choix (3.37.0) |
| Détour par défaut de 10 min au quotidien | 5 min : au-delà, personne n'en veut chaque jour |
| Liste des trajets repliée, étapes de la recherche réduites à celle en cours | Il faudrait cliquer pour voir par où on passe |
| Graphique grand d'office sur écran large, sans bouton | Agrandir y prend de la place à la carte : le bouton reste (22 décembre 2026) ; sur téléphone, il est toujours grand |
| Retirer de l'exploration les sorties et les doubles bascules, même contre d'autres villes | Ensemble, elles évitent jusqu'à 9 € de perte (mesuré sur 30 trajets, 22 décembre 2026) |
| Tous les trajets d'office dès que Max partage une pastille | Toucher la pastille ouvre le graphique, la retoucher le resserre : gardé (22 décembre 2026) |
| Séparer autoroute et voie express, par une couleur ou un trait | Les couleurs des panneaux suffisent : c'est ce qu'on voit sur la route (25 décembre 2026) |
| Quatre pastilles toujours différentes | Au moins trois si possible (3.77.0, 3.85.0) ; quand rien d'intéressant n'existe entre deux, elles restent ensemble : pas de mauvais trajet pour remplir une case (25 décembre 2026) |
| Économe au palier du milieu quand il rejoint Max | Économe doit rester économe : les deux restent réunis (25 décembre 2026) |
| Numéro de route seul sur la carte | L'auteur ne le situe pas : la ville d'abord, la route avec (25 décembre 2026) |
| Pressé moins strict (cassure à 3 au lieu de 2) | Deux trajets changent sur vingt, 3 à 6 € pour 10 min ; et il saute les marches du milieu au lieu de s'y arrêter (25 décembre 2026) |
| Écart avec le plus rapide à côté du prix | En double avec la pastille ; il ne revient que pour un trajet choisi à la main |
| Barre des dépenses avec sa légende dessous | Trop haut, trop de texte : les montants sont dans la barre |
| Autoroute payée au kilomètre (un bonus par km) | À 10 € d'écart sur un long trajet, le moins cher l'emporte, même avec 224 km d'autoroute de moins et 14 min de plus : la règle des 3 % suffit (22 décembre 2026) |
| Pressé plus exigeant, 1 € toutes les 2 min (3.55.0, retiré en 3.58.1) | Il ne proposait presque plus rien : le plus rapide sur 13 trajets sur 40 |
| Limites de détour qui grandissent au-delà de 6 h de route | L'auteur garde 30 min, 1 h et 2 h, même sur un très long trajet ; seule une très bonne affaire les dépasse (3.64.0) |
| Max sans aucun seuil | Absurde : 1 h 43 de plus pour 3 € |
| Grande route à même prix : jusqu'à 10 min de plus sur un long trajet | L'auteur garde 5 min partout : simple à retenir (24 décembre 2026) |
| Feuille de route : taire la direction suivante quand la ligne d'en dessous la redit | L'auteur la garde : chaque ligne se lit seule (24 décembre 2026) |
| Feuille de route : cacher une direction déduite quand elle est peu sûre | L'auteur la garde, en pointillés (26 décembre 2026) |
| Feuille de route sans le petit texte gris (routes suivantes, entrée, péage) | L'auteur le garde : il tient sur la ligne (24 décembre 2026) |
| Export GPX (retiré en 3.63.0) | Personne ne s'en servait ; la feuille de route dit par où on passe, Maps guide |
| Plusieurs écarts sur une même ligne de la liste (taux « 1 € toutes les N s », écart avec le plus rapide) | « Un bordel » : un seul écart par ligne, avec la marche du dessus (26 décembre 2026) |
| Note d'explication sous la liste des stations | Du bruit : les explications vont dans « Méthode de calcul », en restant courtes ; un titre d'une ligne au-dessus suffit (3.84.1, 26 décembre 2026) |
| Adresse sous le nom de la station (retirée en 3.85.1) | La ville suffit ; l'arrêt s'ajoute à Maps d'un toucher (26 décembre 2026) |
| La carte du résultat ouverte dans l'escalier, à la place de la marche choisie | Maps change de place à chaque pastille et sort de l'écran sur téléphone (3.86.0, 26 décembre 2026) |
| Boutons ou détail sur les marches de l'escalier | Une fonction, un seul endroit : la carte du résultat ; l'escalier ne sert qu'à comparer (3.86.0, 26 décembre 2026) |
| Quatre boutons côte à côte (détail, étapes, plein, Maps) | Trop chargé : « Étapes » et « Maps » au départ, le reste se déplie (3.86.0, 26 décembre 2026) |
| Montants, total et couleurs répétés dans le détail du coût | Déjà dans la barre juste au-dessus : le détail n'explique que ce qui a besoin de l'être (3.88.0, 26 décembre 2026) |
| Détail du coût : retirer « Distance », ou écrire « Coupures » pour « sorties-rentrées » | L'auteur garde les deux tels quels (26 décembre 2026) |
| Seuil du quotidien à 2 € par mois, pour compenser le passage à 20 trajets | L'auteur garde 4 € par mois pour 3 min de plus par trajet (26 décembre 2026) |
| Heure du relevé du trafic dans le détail (retirée en 3.86.0) | Ne sert à rien : « dont 9 min de bouchons » suffit (26 décembre 2026) |
| « Même durée » à la place de « +0 min » | L'auteur garde « +0 min » (26 décembre 2026) |
| Demander la taille du réservoir | Mauvais critère : certains ne descendent jamais sous la moitié du plein (26 décembre 2026) |
| Remettre « Leaflet » et son drapeau sur la carte | Ni la licence ni l'outil ne l'exigent (option prévue pour l'ôter) ; Leaflet reste cité dans « Méthode de calcul » (26 décembre 2026) |
| Le mot « radin » dans l'appli (retiré en 3.84.0) | Il vexe des utilisateurs : « économe » et sa famille (26 décembre 2026) |
| Coche devant le prix, anneau qui tourne pendant la recherche (3.37.0, retirés en 3.82.2) | N'apportent rien : la barre, les tirets et les reflets disent déjà que ça cherche (26 décembre 2026) |
| Changer de véhicule à côté du prix (3.67.0, retiré en 3.67.4) | Alourdit le résultat pour rien : la voiture se choisit avant de comparer. Depuis la 3.68.0, plus dans les réglages des résultats non plus : « Modifier » |
| Prix du trajet avec chaque véhicule (3.67.0, retiré en 3.68.0) | Servait au changement de véhicule en pleine recherche, jugé inutile |
| Tous les véhicules types d'office dans la liste (retirés en 3.68.0) | Le garage ne montre que les siens |
| Coût de 100 km sous chaque consommation (retiré en 3.67.6) | Trop chargé, et il change avec le prix du jour |
| Décor de saison (3.67.0, retiré en 3.67.5) | Du code mort à charger toute l'année |
| Pilules « Détour acceptable » (retirées en 3.35.0) | Le graphique fait le même travail en montrant ce qu'on gagne |

## Mise à jour des chiffres

Procédure : [`MAINTENANCE.md`](MAINTENANCE.md) et le skill `maj-annuelle` (tâches programmées en février et en mai). Une ligne ici à chaque passage : date, ce qui a changé, ce qui attend.

- 9 décembre 2026 : prix de repli du carburant ramenés à 1,95 (essence) et 2,05 €/L (gazole).
