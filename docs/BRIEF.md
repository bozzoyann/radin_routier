# Routier radin : brief pour Claude Code

> Nom officiel depuis le 29 novembre 2026 : « Routier radin » (avant : « Radin routier »). Le dépôt et l'adresse du site gardent `radin_routier`. (Le thème luxe, qui affichait « Voyageur économe », a été retiré le 9 décembre 2026.)

25 novembre 2026. Version éditable : le doc « Le vrai prix du trajet : brief pour Claude Code » sur Claude.

## Objectif

Construire une petite appli web qui compare plusieurs itinéraires en voiture et affiche, pour chacun, une ligne : durée et coût réel (carburant, usure, péage). L'appli classe, elle ne choisit pas : l'utilisateur décide en ayant le temps et l'argent sous les yeux.

- **Pourquoi** : Waze et Google Maps optimisent le temps seul. Un détour de 50 km et 15 € de péage pour gagner une minute revient à payer son heure environ 1 400 €.
- **Ce qui manque ailleurs** : ViaMichelin, Mappy ou Roole Map affichent un coût, mais il faut cliquer trajet par trajet, l'usure n'est pas comptée et on ne peut pas trier par prix.
- **Principe de calcul** : le coût marginal. On ne compte que ce qui varie avec les kilomètres et le type de route. Assurance, contrôle technique et révision annuelle sont exclus : ils sont payés quelle que soit la route.
- **Trajets de référence** : Toulouse → Lyon (l'autoroute à péage fait un grand détour par la vallée du Rhône, face à la route directe par Rodez et Le Puy) et Paris → Rouen (A13 payante contre N14 gratuite, presque parallèles). Voiture type : compacte essence 1.2 turbo (SP95-E10, 6 CV) à fort kilométrage.

## Point de départ : le prototype

Un prototype qui fonctionne tient dans un seul fichier, `index.html`, à la racine du dépôt. Il a été testé avec des réponses simulées, mais jamais contre les vrais serveurs : c'est la première chose à vérifier.

- **Adresses** : géocodage avec Photon (premier résultat, recherche orientée vers la France). On peut aussi saisir directement « lat, lon ».
- **Itinéraires** : 6 requêtes Valhalla avec des réglages différents (`use_tolls` 1, 0,5 ou 0 ; `use_highways` 1, 0,4 ou 0 ; `shortest`), avec `alternates` quand c'est possible. Les requêtes partent une par une, à 1,1 s d'intervalle. Deux trajets à moins de 1 % d'écart en distance et en temps comptent comme un seul.
- **Une ligne par trajet** : la durée, le total en euros, les numéros de routes (A81, N157…), le détail carburant, usure et péage, la répartition autoroute, route et ville, et la comparaison avec le plus rapide (« +18 min pour 37 € économisés, soit 122 €/h »).
- **Tri et repères** : tri par temps, par euros ou par compromis ; badges « le plus rapide », « le moins cher » et « meilleur compromis ».
- **Carte** : schéma en SVG des tracés, sans fond de carte. Toucher une ligne met son tracé en évidence.
- **Exports** : un lien Google Maps avec 3 points de passage (à 25, 50 et 75 % du trajet) et un fichier GPX.
- **Réglages** : mémorisés dans le navigateur (localStorage), avec un prix par carburant.

## Modèle de coût

Chaque trajet reçoit deux totaux : les euros dépensés, puis un « compromis » qui ajoute le temps passé, valorisé au prix de l'heure choisi par l'utilisateur.

```math
C = \frac{L_v c_v + L_r c_r + L_a c_a}{100} \, p + L \, u + L_p \, t
```

```math
C_{\text{compromis}} = C + \frac{T}{60} \, h
```

- `L` = distance totale (km), découpée en `L_v` ville, `L_r` route et `L_a` autoroute ; `L_p` = kilomètres à péage.
- `c_v`, `c_r`, `c_a` = consommation en L/100 km selon le type de route ; `p` = prix du litre (€).
- `u` = usure en €/km (voir la section suivante) ; `t` = péage estimé en €/km ; `T` = durée (min) ; `h` = valeur de l'heure (€/h).
- Depuis la v2.18.0, le terme `L_p t` est remplacé, là où c'est possible, par le prix officiel des tickets de gare à gare (`tickets.js`).

Classement des tronçons, à partir des manœuvres Valhalla :

1. Autoroute : le champ `highway` est vrai, ou le nom de route commence par A suivi d'un numéro.
2. Ville : vitesse moyenne de la manœuvre (`length` / `time`) inférieure à 50 km/h.
3. Route : tout le reste.

Les kilomètres à péage sont d'abord ceux des manœuvres dont le champ `toll` est vrai. Si le résumé indique un péage (`has_toll`) mais qu'aucune manœuvre n'est marquée, on prend les kilomètres d'autoroute. Depuis la v1.49.0, à la fin de la recherche, ils sont affinés arête par arête (`trace_attributes`, attributs `edge.toll` et `edge.names` : `cost.js` segmentsTrace, peagesExacts), avec le numéro d'autoroute de chaque arête ; le tracé part en morceaux de 180 km au plus (le serveur refuse au-delà de 200 km).

Pour chaque trajet, on affiche aussi ce que rapporte l'heure perdue par rapport au plus rapide : (C du plus rapide − C du trajet) ÷ (minutes en plus ÷ 60). Si ce taux dépasse `h`, le détour « paie mieux » que l'heure de l'utilisateur.

## Coût au km d'une compacte essence à fort kilométrage

Valeur retenue : **8,5 c€/km** d'usure, affichée **8,5 €/100 km** dans l'appli (fourchette 6 à 11), hors carburant. On n'additionne que les postes qui augmentent avec les kilomètres. Les prix sont ceux d'un garage, main-d'œuvre comprise (devis moyens en ligne relevés en décembre 2026), et les valeurs viennent d'annonces relevées en 2026. Revu le 7 décembre 2026 (v1.45.0, 7 c€/km auparavant) pour être exhaustif : distribution, appoint d'huile, bougies et courroie d'accessoires, géométrie et volant moteur ont leur ligne, amortisseurs au prix garage.

| Poste | Base de calcul | c€/km |
| --- | --- | --- |
| Pneus | 4 pneus posés, 400 à 560 €, environ 40 000 km ([fiches-auto](https://www.fiches-auto.fr/articles-auto/argent-economie/s-2951-quel-est-le-cout-d-usage-d-une-voiture-pour-100-km-.php), dimensions courantes 195/60 R16 ou 205/50 R17) | 1,2 |
| Géométrie | Parallélisme, environ 80 €, à chaque train de pneus | 0,2 |
| Freins | Disques et plaquettes avant et arrière, environ 700 €, plus un jeu de plaquettes avant (≈ 200 €), tous les 80 000 km environ (devis moyens en ligne) | 1,1 |
| Embrayage et volant moteur | Kit et volant (souvent bimasse sur les petits turbos), environ 900 €, durée de vie de 150 000 à 200 000 km | 0,6 |
| Amortisseurs | 4 amortisseurs posés, environ 900 € au garage, environ 100 000 km (un poste souvent oublié) | 0,9 |
| Distribution et pompe à eau | Courroie (environ 120 000 km) ou chaîne qui s'allonge (150 000 à 200 000 km) : environ 750 € avec la pompe | 0,5 |
| Appoint d'huile | Consommation normale ≈ 0,25 L aux 1 000 km, au-delà de 0,5 L anormale ([L'argus](https://www.largus.fr/actualite-automobile/enquete-fiabilite-surconsommation-dhuile-les-moteurs-a-risque-7671384.html)) ; environ 12 € le litre. Certains petits turbos essence en brûlent jusqu'à 1 L aux 1 000 km ([Que Choisir](https://www.quechoisir.org/actualite-moteur-1-2-renault-400-000-voitures-en-danger-n67215/)) | 0,3 |
| Bougies et courroie d'accessoires | Environ 100 € et 150 €, tous les 60 000 à 80 000 km | 0,3 |
| Autres pièces et imprévus | Batterie, échappement, turbo, silentblocs, optiques… Une voiture de 10 ans demande 2,59 c€/km de maintenance selon Audatex ([L'argus](https://www.largus.fr/actualite-automobile/les-vieilles-25-plus-cheres-a-lusage-4891379.html)), révision comprise | 0,8 |
| Décote liée aux km | Compacte d'une dizaine d'années à fort kilométrage : de 5 000 à 7 000 € selon les annonces relevées en 2026. Au-delà de 100 000 km, la perte par km ralentit ([Capcar](https://www.capcar.fr/blog/impact-kilometrage-prix-voiture)) | 2,5 |
| **Total** | 8,4, arrondi | **8,5** |
| Révision, seulement au-delà de 20 000 km/an | 120 à 170 € tous les 20 000 km ou tous les ans (devis moyens en ligne) | +1,0 |

- **Exhaustif, donc plutôt haut** : hors décote, ces postes font 5,9 c€/km, plus du double de la moyenne Audatex (2,6), qui mêle des voitures bien et mal entretenues et des pièces moins chères que le garage. Un propriétaire qui achète ses pièces en ligne ou ne fait que le nécessaire peut baisser chaque ligne.
- **Profil « Compacte turbo 115 ch »** : son propre détail, à environ 9 c€/km (petit turbo essence 1.2 à chaîne, en fin de vie) : volant bimasse, amortisseurs ≈ 940 €, chaîne et pompe ≈ 800 €, appoint d'huile doublé (≈ 0,5 L aux 1 000 km, moteur réputé gourmand), décote de fin de vie ≈ 3 c€/km (1 500 € sur 50 000 km).
- **La révision** a lieu tous les 20 000 km ou tous les ans, au premier des deux termes atteint. En dessous de 20 000 km par an, c'est l'échéance annuelle qui tombe en premier : c'est alors un coût fixe, exclu du calcul.
- **La décote** est l'estimation la plus fragile. Elle vient de quelques annonces, pas d'une cote officielle.
- **Le barème fiscal** (37,4 c€/km au-delà de 5 000 km pour une 6 CV) inclut l'assurance et la décote d'une voiture moyenne, neuves comprises. Il ne mesure donc pas ce qu'on cherche ici ([economie.gouv.fr](https://www.economie.gouv.fr/particuliers/gerer-mon-impot-sur-le-revenu/impot-sur-le-revenu-tout-savoir-sur-le-bareme-des-frais)).
- **Les vraies factures sont la meilleure source.** L'appli doit permettre de remplacer chaque ligne de ce tableau par ses propres chiffres (section suivante).

## Spécifications fonctionnelles

L'écran tient en une colonne sur téléphone : la saisie, les réglages repliables, puis la liste des trajets. Tout réglage modifié recalcule la liste instantanément, sans relancer les requêtes.

1. **Saisie** : départ et arrivée, avec un bouton pour inverser les deux. Les adresses sont suggérées pendant la frappe (Photon), au lieu de prendre d'office le premier résultat comme le prototype.
2. **Profil véhicule**, mémorisé, avec la possibilité d'en avoir plusieurs : nom, carburant, prix du litre, consommations ville, route et autoroute, usure. Valeurs par défaut : « Compacte essence », SP95-E10, 1,95 €/L, 7,5 / 5,5 / 6,5 L/100 km, 8,5 €/100 km d'usure (affichée par 100 km comme la conso depuis la v1.58.0 ; calculée en €/km).
3. **Assistant usure** : le tableau de la section précédente, modifiable. Chaque poste a un prix et une durée de vie en km ; la décote se calcule à partir de la valeur actuelle de la voiture et de sa valeur estimée N km plus tard. Une case « plus de 20 000 km par an » ajoute la révision. Le total remplit le champ usure du profil.
4. **Critères** : péage estimé (9 €/100 km par défaut, soit 0,09 €/km) et **temps en plus accepté** par rapport au trajet le plus rapide : trois pilules selon la durée du plus rapide, en chiffres ronds (3.25.0, grille interpolée en 3.27.0, `cost.js` TRANCHES, detoursPour) : 10·20·30 min sous 30 min ; 20·30·40 min sous 1 h ; 20·40 min·1 h sous 1 h 30 ; 30·40 min·1 h sous 2 h 30 ; 30 min·1 h·1 h 30 sous 5 h ; 1 h·1 h 30·2 h sous 8 h ; 1·2·3 h au-delà ; plus « Max » partout (avant : 30 min, 1 h, 2 h pour tous ; 15 min retiré en 2.7.0) ; libellé « Détour acceptable » toujours entier ; par défaut, à chaque recherche, 20 % de la durée du plus rapide, arrondi au détour le plus proche de sa tranche (2.9.0 ; `cost.js` detourAuto, durée de l'appli sans trafic) ; un choix hors de la tranche (lien, plus rapide qui change pendant la recherche) passe au détour le plus proche ; une pilule touchée vaut pour la recherche en cours, un lien de partage garde son détour ; « 0 min » retiré le 27 novembre 2026 : le plus rapide est toujours en tête de liste), choisi par une barre segmentée « Détour acceptable » tout en haut du volet des résultats, au-dessus de la synthèse (v2.4.1, 11 décembre 2026 ; avant : dans la synthèse, juste avant « Ouvrir dans Maps » ; décision du 29 novembre 2026 : plus de rangée de pastilles sur la carte). « Recommandé » est la dernière marche de l'escalier (voir 6) dans cette limite : chaque pas doit faire gagner au moins 2 €, quel que soit le prix du trajet, et au moins 1 € toutes les N min perdues, N étant le **seuil de radinerie** (4 min par défaut, soit 15 €/h ; 3 min au départ, passé à 4 le 27 novembre 2026 : −15 € pour +47 min doit passer ; réglable depuis la v1.46.0 dans « Méthode de calcul » : 2, 3, 4, 6 ou 10 min, le même en voyage pro). « Au-delà » (« Avec plus de détour ») continue de la même façon jusqu'à 3 fois la limite (décision du 7 décembre 2026 : plus simple que l'ancienne règle, 2 fois, ou 3 fois pour 20 % d'économie). Les marches affichent ce qu'elles rapportent en « 1 € toutes les X min ». (Décision du 25 novembre 2026 : 7 € pour une heure de plus, ce n'est pas acceptable ; radin, mais pas trop.) (Décisions du 25 novembre 2026 : la valeur de l'heure en €/h, fixe puis automatique, n'était pas parlante ; on raisonne en minutes acceptées, comme un humain.)
5. **Liste des trajets**, une carte par trajet :
   - chaque trajet se nomme par sa ville repère la plus distinctive (« par Albi », `villes.js` nomsTrajets) ; les variantes et les trajets sans intérêt sont rangés sous un seul repli « Autres trajets (N) », et n'apparaissent sur la carte (en pointillés pour les seconds) que s'il est ouvert ;
   - deux rangées et une barre fine, comme Waze : prix, durée, kilomètres et rôle ; puis routes et villes ; dépliées, les variantes s'intercalent par durée et chaque bulle compare les deux trajets entre lesquels elle se trouve (« −1 € pour +2 min », décision du 7 décembre 2026, forme unique depuis la 2.11.0) ; toucher la carte ouvre le détail et la rangée « Ouvrir dans Maps » + « GPX » (décision du 27 novembre 2026 : maquette B, −24 % de hauteur ; depuis la 2.12.0, la même rangée qu'en tête, trajet recommandé compris) ;
   - les numéros de routes ; le trajet choisi déplie son détail (conso, usure et péage, avec un petit anneau, puis la répartition autoroute, route et ville ; sans titre « Détail du prix » ni chevron depuis la v3.1.0). **Textes du détail (2.11.0)** : une règle par sorte de ligne. Les faits du trajet en « Libellé : valeur (précision) » (« Trafic : +4 min de ralentissement (TomTom) », « À 110 au lieu de 130 : +28 min, −5,1 L (335 km d'autoroute) ») ; les montants en « Libellé **montant** (précision) », relief, vent et bouchons entre parenthèses sur la ligne du carburant (« Carburant 58 € (relief +0,8 L · bouchons +0,3 L) ») ; le péage ne signale que le tarif estimé ; « Total 110 € · −29 € pour +38 min » ; puis « Autoroute 166 km · route 251 km · ville 20 km » et « Dénivelé +1 046 m, −1 116 m » ;
   - entre deux trajets successifs, une « marche » : « −23 € pour +8 min » et ce qu'elle rapporte (toujours « 1 € toutes les 2,6 min », en secondes sous la minute : « 1 € toutes les 29 s » ; séparé de l'écart par un filet, 2.15.0 et 2.16.1), en vert jusqu'au trajet recommandé, en orange jusqu'à « au-delà », en gris ensuite ;
   - en tête, la synthèse : le trajet recommandé, son écart avec le plus rapide et un anneau des dépenses (conso en bleu foncé, usure en bleu clair, péage en jaune, économie en gris ; palette validée pour les daltoniens, montants écrits à côté). Chaque carte porte une barre fine (6 px) des mêmes parts, à la même échelle (le prix du plus rapide) : à kilométrage égal, l'usure a la même longueur, le péage fond et le gris grandit en descendant l'escalier (décisions du 27 novembre 2026 : une seule barre par carte, pas de barre du temps ; des barres prix et temps sur chaque carte faisaient fouillis ; « IK / note de frais » parlait moins que conso, usure et péage, et l'usure est ce que les autres GPS ne comptent pas) ;
   - **une place par information** (v2.4.0) : distinctions en pastilles sur leur propre ligne (rôle : « Recommandé », « Le plus rapide », « Le plus économique » ; « Le plus écologique » avec sa feuille, 2.9.0), puis chiffres, jauge, itinéraire (panneau 110, routes, villes ; ce qui donne son nom au trajet en gras ou cerclé) ; une marche donne toujours l'écart puis le rendement.
   - un seul badge, « Meilleur choix pour toi » : l'escalier montre déjà le plus rapide (en haut) et le moins cher (en bas).
6. **L'escalier** remplace le tri : les trajets utiles sont rangés du plus rapide au moins cher. Depuis la v1.46.0 (7 décembre 2026), **une seule règle** pour l'escalier, le recommandé et la suggestion : depuis le plus rapide, chaque marche est le premier trajet qui fait gagner au moins 2 € et 1 € toutes les N min (seuil de radinerie), à 2 min ou 2 € près le moins cher, s'il vaut lui aussi 1 € toutes les N min de plus que ce premier trajet (depuis la v1.52.0 ; v1.51.0 : à 2 min près ; avant, celui qui rapportait le plus par minute) ; d'abord dans le détour acceptable (la dernière atteinte est recommandée), puis jusqu'à 3 fois le détour (« Avec plus de détour »), puis sans limite (la dernière marche : « le plus économique »). « Voir N trajets de plus » montre tous les autres trajets moins chers que le plus rapide ; ceux qui ne font pas gagner au moins 1 € sur le plus rapide sont retirés de partout, carte et graphique compris (v1.59.0, `cost.js` classer, `retires`) ; seuls sont écartés (pointillés sur la carte) les trajets dominés (un autre est plus rapide et moins cher) les quasi-jumeaux (moins de 2 min d'une marche pas plus chère) et, depuis la v1.47.1, les « même prix » (moins de 1 € de moins que le trajet montré juste plus rapide). Le rangement complet est la fonction `classer` de `cost.js`, testée sous Node ; les numéros des trajets ne changent pas d'une pilule à l'autre. Un nuage de points des trajets (temps en plus, prix, escalier, détour acceptable, ligne du seuil depuis chaque marche ; toucher un point sélectionne le trajet) est toujours visible : sur téléphone dans le panneau, sous la synthèse (depuis la v1.52.0) ; en écran large, en vignette sur la carte, réductible en pilule « Graphique » et dépliée à chaque recherche (depuis la v1.53.0) ; légende sur une ligne (depuis la v1.54.0). Sur téléphone et pliant fermé, la poignée du panneau le range (seule la poignée reste) pour laisser la carte en grand (toucher ou glisser, depuis la v1.54.0). « Méthode de calcul » montre le schéma du classement en puces, un exemple du choix de la marche suivante, le réglage du seuil et le détail du calcul ; depuis la v1.47.0, elle s'ouvre en plein écran par-dessus l'appli (en écran large : classement à gauche, détail du calcul à droite), et se referme par son en-tête ou Échap. (Décision du 25 novembre 2026 : le tri par « compromis » et les €/h n'étaient pas compris. Abandonnés le 7 décembre 2026 : la marche à 12 % du prix, la « bonne affaire » à 5 € et 1 €/min, le trajet « dérisoire » et la règle « au-dessus de la ligne », qui se contredisaient : voir docs/IDEES.md.)
7. **Carte** : un schéma SVG en première version, un vrai fond de carte ensuite. Elle reste visible en haut de l'écran pendant qu'on fait défiler la liste. Le trajet recommandé est mis en évidence par défaut ; toucher un trajet met son tracé en évidence ; toucher un tracé sélectionne le trajet dans la liste.
   - Chaque trajet indique jusqu'à 3 villes repères traversées (« par Albi · Mende · Saint-Étienne »), espacées d'au moins 25 % du trajet, tirées d'une liste intégrée de 519 préfectures, sous-préfectures et villes de 25 000 habitants et plus (générée par `outils/villes.mjs`).
8. **Raccourcis** (revus le 29 novembre 2026, pour compacter) : l'interrupteur « Voyage pro : péage remboursé » est dans les réglages simples, sous le véhicule (2.16.0 ; avant : pilule en haut à droite de l'accueil ; mode pro actif, les indemnités km juste dessous, 2.16.2) (jusqu'en 2.16.1, une fois les résultats affichés : une mallette dans le bloc de recherche, depuis la v1.56.0, sur tous les écrans depuis la v1.56.1), et s'allume quand le mode pro est actif ; le changer recalcule aussitôt les trajets déjà trouvés. Le véhicule se choisit dans les réglages, ouverts en mode simple sous « Comparer » tant que la recherche n'est pas lancée : le véhicule, le voyage pro et les options d'itinéraire (« Comparer à 110 km/h », « Sortir et re-rentrer au péage ») ; dessous, « Gérer mon profil de véhicule » (nom, ajout, suppression, détails) et « Paramètres » (clé TomTom, seuil de radinerie, repris de « Méthode de calcul », cache) (3.31.0, dessin de l'auteur ; avant : « Plus de réglages »). En mode pro, la synthèse montre un ticket de note de frais « Indemnités km − Coût du trajet = Marge » (le mode pro change les prix : on ne doit pas pouvoir l'oublier) ; le péage remboursé y est tamponné sur le bord, avec son montant (« Péage 51 € remboursé, hors coût », v1.44.0), à la place d'une mention dans la légende. Ce bouton et la mallette sont les seules commandes du mode pro (la case « Voyage pro » des réglages a disparu en v1.58.0) ; les indemnités km se règlent sous l'interrupteur, où elles n'apparaissent qu'en mode pro. La version, sans date, s'affiche en bas de page.
8 bis. **Profils types** (29 novembre 2026) : citadine essence, compacte essence, compacte turbo 115 ch, compacte diesel, SUV essence, hybride essence, électrique (essai), fourgon diesel (v2.3.0, gabarit fourgon : classe 2 au péage), avec des consommations réelles moyennes (`cost.js` PROFILS_TYPES). Tous à la première visite ; chez quelqu'un qui a déjà ses profils, ajoutés une seule fois, sans doublon de nom ; un profil type supprimé ne revient pas de lui-même, mais le bouton « Remettre les profils types » (« Gérer mon profil de véhicule », visible seulement s'il en manque, v1.40.1) le remet aux valeurs du catalogue. Quand le catalogue change une valeur (v1.39.4 : compacte turbo 115 ch recalée sur des mesures réelles, 7 / 6 / 7,6 L/100), les copies déjà enregistrées suivent, champ par champ, sauf les champs que l'utilisateur a modifiés.
9. **Partager** (bouton retiré en 2.13.0, à la demande de l'auteur ; les liens reçus marchent toujours, `routing.js` lireTrajet) : un bouton à côté de « Ouvrir dans Maps » partageait un lien `…/radin_routier/?de=…&a=…&temps=…` (menu de partage du téléphone, sinon copie). Ouvert, ce lien remplit le trajet ; la recherche part sur « Comparer », le temps de vérifier les raccourcis (voiture, mode pro) ; « Ma position » y devient des coordonnées arrondies à 100 m environ.
9 bis. **Exploration** : démarre seule à chaque recherche. Son avancement (texte et barre) est dans la plaque du trajet, en haut, au-dessus du résultat, avec « Arrêter » en icône ■ ; le panneau des résultats ne bouge pas pendant la recherche (v1.43.0). Quand la plaque sort de l'écran (on lit l'escalier), la barre est épinglée en haut de l'écran ; et ce qu'on lit garde sa place quand la liste est refaite (v2.6.0 : l'appli note la place de la première carte lue et la rétablit après chaque affichage, l'ancrage du navigateur étant coupé). La barre épinglée porte aussi « Arrêter » (■) pendant l'exploration (2.7.0). Avec le trafic, une ligne sous le prix du recommandé dit l'heure des temps : « Durée selon le trafic de 17 h 03 » (2.8.0, à la place de la pastille « Trafic pris en compte »). Le bilan est en bas de la liste, en une ligne courte : « 58 trajets comparés · 32 en pointillés » (+ « exploration arrêtée », « N échecs » s'il y a lieu ; v1.59.3).
10. **Pour partir** : un lien Google Maps avec 3 points de passage placés là où le trajet s'écarte du plus rapide (entrée, milieu et sortie du détour, `mixtes.js` pointsDePassage), pour que le GPS ne reprenne pas l'autoroute (testé : Google refait le même trajet à 1 km près sur 477). 3 points, c'est la limite des navigateurs mobiles (9 dans l'appli Maps). Trajet sans péage : `avoid=tolls` en plus. Départ « Ma position » : pas de départ envoyé, Maps part du téléphone et propose « Démarrer » (`routing.js` lienMaps). Et un fichier GPX pour OsmAnd ou Organic Maps. Waze n'accepte pas de points de passage dans un lien, il est donc exclu.
11. **Confort** : des boutons d'au moins 44 px, et un affichage lisible en mode clair comme en mode sombre.
12. **Thème « luxe »** (29 novembre 2026, **retiré le 9 décembre 2026**, v1.58.0) : bleu nuit et or, Bodoni Moda et Jost, mots changés (`MOTS_LUXE`). Retiré après l'audit de la valeur : il doublait le coût de chaque nouveauté (jetons, mots, vérifications dans deux thèmes) pour un intérêt de plaisir seulement.
13. **Trajet « à 110 »** (v1.40.0, 4 décembre 2026 ; limitations réelles depuis la v1.48.0) : chaque trajet avec au moins 30 km d'autoroute limitée à 130 reçoit un jumeau, même tracé et même péage, régulateur à 110 sur ces portions (`cost.js` jumeau110, a110Limites : limitations OpenStreetMap lues par trace_attributes, une requête par morceau de 180 km, cache par segment ; à défaut, estimation par la vitesse moyenne) : temps de l'autoroute × 130/110, conso de l'autoroute −20 % (mesures d'un aller à 110 et d'un retour à 130 : 16 min et environ 4 L d'écart sur 200 km d'autoroute) ; rien ne change là où la moyenne est déjà de 110 ou moins. Le jumeau est un trajet comme les autres (escalier, recommandé, repli). Panneau 110 devant les numéros de route et dans le nom (« · à 110 », « · allure apaisée » en luxe), marche avec son rendement, comme les autres (« même tracé à 110 » retiré en v2.4.0), consigne « Régulateur à 110 sur l'autoroute : N km » sous « Ouvrir dans Maps », panneaux 110 sur la carte. Option « Comparer aussi à 110 km/h » dans les réglages, active par défaut.
14. **Relief, vent et feuille** (v2.1.0, 11 décembre 2026) : les litres de chaque trajet comptent le relief (altitudes renvoyées par le serveur d'itinéraires avec le trajet, `elevation_interval`, sans requête de plus ; ≈ 0,17 L d'essence par 100 m de montée, la moitié rendue en descente, `cost.js` denivele, litresRelief) et le vent prévu au départ (Open-Meteo, une requête par recherche pour une grille de points, `meteo.js` ; effet sur la part de l'air dans la conso, `cost.js` ventKm). Une feuille verte marque le trajet montré qui brûle le moins, avec ses litres et son CO₂ dans le détail. Depuis la v2.2.0 : vent moyen sur trois points (départ, milieu, arrivée ; à l'heure de passage depuis la 2.13.0 : prévision heure par heure, départ au moment de la recherche, milieu et arrivée selon la durée du plus rapide, `meteo.js` lireVent), feuille toujours affichée, et un **gabarit** par profil (citadine, compacte, SUV, ludospace, fourgon de plus de 2 m : masse, part de l'air, péage classe 2 estimé à 1,5 fois la classe 1).

## Architecture technique

Tout tourne dans le navigateur, sans serveur à maintenir.

```mermaid
flowchart LR
  R["Réglages et profils<br/>(localStorage)"] <--> P["Page statique<br/>GitHub Pages<br/>calcule, trie, affiche"]
  P --> E["Exports<br/>Google Maps ou GPX"]
  P --> PH["Photon<br/>adresses en coordonnées"]
  P --> V["Valhalla (FOSSGIS)<br/>6 calculs par recherche"]
  P -.-> C["Prix carburants (v2)<br/>open data"]
```

La page appelle directement Photon et Valhalla depuis le navigateur. Les réglages restent sur le téléphone : il n'y a ni compte, ni base de données, ni serveur à nous.

- **Itinéraires** : Valhalla, moteur libre basé sur OpenStreetMap, via le serveur public FOSSGIS (`https://valhalla1.openstreetmap.de/route?json=…`, en GET pour éviter les requêtes préalables CORS). Champs utilisés : `trip.summary.length` / `time` / `has_toll`, et pour chaque manœuvre `length`, `time`, `toll`, `highway`, `street_names`, plus le tracé `shape` (polyline à 6 décimales). La [référence de l'API](https://valhalla.github.io/valhalla/api/turn-by-turn/api-reference) décrit tous ces champs.
- **Adresses** : Photon (`https://photon.komoot.io/api/?q=…&lang=fr`), recherche orientée vers le centre de la France.
- **Notes de version** (v2.17.0, `notes.js`) : tout l'historique, de la 1.0.0 à la dernière, par étape puis par jour ; ouvertes en plein écran d'un clic sur le numéro de version (pied de page).
- **Écran allumé pendant la recherche** (v2.14.0, `app.js` majEveil) : API Wake Lock, du clic sur « Comparer » à la fin de l'exploration et du trafic ; sans l'API, rien ne change.
- **Délai maximal par requête** (v2.10.1, `routing.js` fetchDelai ; 15 s pour toutes depuis la 2.11.0, décision de l'auteur : 30 s, trop long à attendre). Une requête sans réponse est abandonnée : la recherche continue (deux échecs d'affilée sans aucun trajet arrêtent tout, avec « Serveur sans réponse. Réessayer dans une minute. »).
- **Pile technique** : HTML, CSS et JavaScript simples, sans framework. Des tests en Node. Une publication sur GitHub Pages depuis la branche principale.
- **Attribution** obligatoire : « © contributeurs OpenStreetMap », visible dans la page.

## Feuille de route

La v1 consiste à remettre le prototype au propre et à le mettre en ligne. La v2 rend les chiffres plus justes. La v3 ajoute les ruses du radin que les GPS ne proposent pas. Il faut finir chaque version avant d'attaquer la suivante.

**v1 : une appli fiable, utilisable sur téléphone**

- [x] Tester le prototype contre les vrais serveurs sur les trajets de référence, et corriger ce qui casse.
- [x] Découper le code en quelques fichiers (`index.html`, `app.js`, `cost.js`, `routing.js`, `styles.css`), sans framework ni étape de compilation.
- [x] Écrire des tests unitaires sous Node, sans dépendance, pour le décodage des tracés, le classement des tronçons, les totaux et la suppression des doublons.
- [x] Ajouter le profil véhicule et l'assistant usure.
- [x] Ajouter les suggestions d'adresses pendant la saisie.
- [x] Publier sur GitHub Pages (en ligne depuis la v1 ; coché le 11 décembre 2026).

La v1 est terminée quand, sur téléphone, Toulouse → Lyon affiche au moins 3 trajets différents en moins de 15 secondes, et que chaque total se retrouve à la main à partir de son détail.

**v1.2 : trajets mixtes (fait)**

- [x] Après les 6 calculs, repérer les endroits où un trajet sans autoroute rejoint (ou quitte) un trajet par autoroute, et calculer « sans autoroute jusque-là, puis autoroute » (et l'inverse) : 4 points au plus, 8 requêtes, environ 10 s de plus. Le point de bascule sert d'étape au lien Google Maps.

**v1.6 : découpage par villes étapes (fait)**

- [x] Après les trajets mixtes, choisir 2 grandes villes (50 000 habitants et plus) traversées entre 30 et 80 % d'un trajet trouvé, espacées de 50 km. Pour chacune : variantes du premier morceau (rapide avec variantes, péage modéré), puis le plus rapide jusqu'à l'arrivée. 6 requêtes, environ 7 s. Sur un long trajet, le serveur ignore des variantes qu'il propose sur un morceau plus court.

**v1.7 : profils en plus et exploration approfondie (fait)**

- [x] Banc d'essai sur 2 trajets (environ 140 requêtes) de 4 générateurs : entrées et sorties d'autoroute, double bascule, 5 villes étapes avec variantes des deux côtés, profils supplémentaires. Seuls les profils (péage faible, autoroute modérée) ont ajouté un trajet utile : ils rejoignent la recherche normale (10 profils, environ 35 s).
- [x] Les trois autres générateurs forment un bouton « Explorer encore » (environ 55 calculs, 1 min 30), avec progression, bouton Arrêter et nouveaux trajets marqués 🆕 (devenue automatique à chaque recherche ; bouton retiré en v1.59.2). Chaque morceau de trajet n'est calculé qu'une fois et resservi dans toutes les combinaisons.

**v2 : des chiffres plus justes (version 2.0.0, 11 décembre 2026)**

- [x] Prix du carburant du jour (`carburant.js`) : moyenne des stations à moins de 30 km du départ ayant mis leur prix à jour depuis moins de 7 jours (flux « Prix des carburants en France », data.economie.gouv.fr), sinon moyenne nationale ; case « Prix du jour » cochée par défaut, le prix manuel reste mémorisé.
- [x] Ponts et tunnels à péage à leur prix réel (`ouvrages.js`, tarifs 2026, à mettre à jour chaque 1er février) : viaduc de Millau (tarif d'été), ponts de Normandie, de Tancarville et de l'île de Ré (payant vers l'île), tunnels du Mont-Blanc, du Fréjus, Maurice-Lemaire, du Puymorens, Prado-Carénage, Duplex A86. Un ouvrage remplace le prix au kilomètre du tronçon payant qui le contient : Valhalla marque parfois tout un axe comme payant (329 km d'A75 pour le seul viaduc de Millau).
- [x] Tarif réel au kilomètre de 39 autoroutes (`outils/peages.mjs`, à relancer chaque année) : APRR et AREA à partir des grilles entrée-sortie de data.gouv.fr (avec distance tarifaire) ; ASF, Escota et Cofiroute à partir des tarifs internes publiés en texte par VINCI Autoroutes, la distance étant estimée à vol d'oiseau entre les gares (coordonnées data.gouv.fr) × un facteur de détour de 1,12 mesuré sur APRR. Autoroute peu mesurée : médiane de sa société. L'A75 reste gratuite (seul le viaduc est payant). Sanef et SAPN (A1, A2, A4, A13, A14, A16, A29) : grilles PDF difficiles à lire automatiquement, estimation à la main sur de longs trajets (environ 0,10 €/km, 0,54 €/km pour l'A14), affichée « tarif estimé ».
- [x] Un vrai fond de carte : Leaflet 1.9.4 copié dans `vendor/leaflet/` (licence BSD-2, pas de CDN), tuiles OpenStreetMap passées en gris (filtre CSS ; anthracite en mode sombre) pour que la couleur reste aux tracés ; CARTO, plus sobre, a été écarté : il exige désormais une clé nominative qui serait publique dans le dépôt ; la carte se recadre quand de nouveaux trajets élargissent la zone, pas à chaque sélection.
- [x] Appli installable sur l'écran d'accueil (PWA) : manifeste, icônes (dont une « maskable » pour Android), service worker minimal sans cache (il ne sert qu'à l'installation : hors ligne, l'appli ne peut rien calculer ; message « Pas de connexion » clair), bouton « Installer l'appli » quand le navigateur le propose.

- [x] Voiture électrique, en prototype (27 novembre 2026) : carburant « Électrique (essai) », prix du kWh saisi (pas de flux officiel du jour), conso en kWh/100 km (15 en ville, 14 sur route, 19 sur autoroute par défaut) ; même modèle de coût.
- [x] Temps avec le trafic (v2.0.0, 11 décembre 2026) : clé TomTom de l'utilisateur, voir « Limites connues » et `docs/IDEES.md`.
- [x] Trajet « à 110 » (v1.40.0, 4 décembre 2026) : un jumeau de chaque trajet avec de l'autoroute, même tracé à 110, en concurrent à part entière ; option pour le couper.

**v3 : les ruses du radin, « Et si on sort et qu'on re-rentre ? » (version 3.0.0, 11 décembre 2026)**

Les ruses du radin : payer le péage à son vrai prix, puis le payer moins cher, comme un habitué le ferait.

- [x] Prix officiel du ticket de gare à gare (v2.18.0, `outils/gares.mjs` → `gares-data.js`, `tickets.js`) : grilles APRR, AREA, ASF, Escota et Cofiroute (classes 1 et 2), gares placées grâce au référentiel des gares de péage ; sur le tracé, gares traversées (entrée, barrières pleine voie, sortie), puis prix de chaque ticket. Le tarif au km reste pour le reste (Sanef, SAPN, gare non reconnue), signalé dans le détail (« dont 18 km au tarif moyen »). Grilles chargées au premier trajet à péage (environ 110 Ko compressé). Vérifié : un long trajet par l'A10 passe de −18 % à −2 % du prix payé ; un trajet de test de 500 km sur trois réseaux à barrières de 49 € (tarif au km) à 61 €. Pas de clé de service : TomTom ne donne pas le montant des péages (essai du 11 décembre 2026).
- [x] Ticket coupé (v2.19.0, `tickets.js`) : sortir à un échangeur, payer, reprendre aussitôt un ticket quand deux tickets coûtent moins qu'un ; au plus 2 coupes. Détour vérifié par le serveur d'itinéraires (boucle sortie-retour contre trajet direct ; demi-échangeur refusé), plus 2 min d'arrêt par coupe. Chaque coupe rentable donne un trajet à part (« · ticket coupé »), classé comme les autres, sur le trajet et sur son jumeau « à 110 ». Le nom de l'échangeur est dans le détail, la synthèse et sur la carte (ciseaux) ; le lien Maps et le GPX passent par lui ; interrupteur dans les réglages (v3.0.0) (voir `docs/IDEES.md`).
- [x] Trajet « à 110 » (v1.40.0) : rattaché à la v3, c'est la première ruse (voir plus haut).
- [x] Toutes les étapes de la recherche affichées d'emblée, chacune s'efface une fois faite (v3.0.0).
- [ ] Plus tard : les stations-service près des sorties (pas dans la 3.0.0 ; reportées après la v4, décision de l'auteur du 16 décembre 2026).

La v3 est terminée quand : le prix réel du ticket couvre au moins 80 % des km payants d'une douzaine de grands trajets ; les prix publiés pour ces trajets (presse ou simulateur de la société) se retrouvent à 5 % près ; un ticket coupé n'est proposé qu'après vérification du détour par le serveur d'itinéraires, avec le point de sortie dans « Ouvrir dans Maps » ; décoché, l'interrupteur ne coûte aucune requête ; la recherche ne prend pas plus de 20 s de plus ; et l'affichage tient à 1031 × 689, 412 × 960 et 360 × 840, en clair comme en sombre.

**v4 : le radin du quotidien (nom provisoire ; ouverte le 16 décembre 2026)**

Le trajet répété (domicile-travail) : ce qu'il coûte au mois, et le meilleur chemin à l'heure où on le fait.

- [x] Prototype bêta (3.28.0) : sous 30 min, montants au mois (20 jours ouvrés aller-retour, 40 trajets), prix d'un trajet au centime, classement en euros par mois contre minutes par trajet, détours 2 · 5 · 10 min.
- [ ] Heure de pointe (3.29) : avec une clé TomTom, temps prévus d'après le trafic habituel, aller à 8 h et retour à 18 h, sur le même tracé.
- [ ] Le plus régulier (3.30) : plusieurs heures de départ, écart des temps ; un trajet régulier peut passer devant un trajet plus rapide mais imprévisible.
- [ ] Seuil de radinerie du mode quotidien tranché après essais (3.28.0 : 2 € par mois pour 3 min, soit 1 € de l'heure perdue).

La v4 (4.0.0, bêta retirée) est terminée quand, sur un vrai trajet domicile-travail, le trajet recommandé à 8 h tient compte du trafic et que le choix reste le même d'un jour à l'autre.

**Plus tard, des idées** : des étapes intermédiaires, l'historique des trajets, le trafic en temps réel (fait en v2.0.0 avec une clé TomTom par utilisateur, voir `docs/IDEES.md`), « ton trajet habituel » repéré d'une recherche à l'autre, l'heure d'arrivée, un bouton aller-retour, une exigence qui suit la pilule (« patience » : 1 € toutes les 2 min avec 15 min, toutes les 8 min sans limite ; à décider sur un trajet où la pilule ne change rien), un mode pro complet (IK au barème). Fait : l'interrupteur « Voyage pro (péage remboursé) » (même réglage que le bouton du haut) retire le péage des prix et du classement, en le laissant dans le détail, et affiche ta marge : note de frais (IK au barème, 0,665 €/km par défaut, soit 6 CV, sur la distance du trajet le plus rapide, plus le péage) moins le coût réel (`cost.js` margePro).

## Limites et points à vérifier

Le prototype a été testé contre les vrais serveurs le 25 novembre 2026 : Toulouse → Lyon donne 7 trajets distincts en 10 s, Paris → Rouen 6 trajets en 9 s. Photon et Valhalla renvoient tous deux `Access-Control-Allow-Origin: *`. Reste à confirmer sur téléphone, depuis GitHub Pages.

- **Accès depuis le navigateur** : il faut vérifier que Photon et Valhalla acceptent bien les requêtes venant d'une page publiée sur GitHub Pages (en-têtes CORS).
- **Serveur public Valhalla (FOSSGIS)** : il est gratuit mais partagé. Il faut garder des requêtes espacées et afficher un message clair si le serveur sature. Si ça ne suffit pas, il reste une instance hébergée soi-même ou un service payant basé sur Valhalla.
- **Durées sans trafic, sauf avec une clé TomTom** (v2.0.0, `trafic.js`) : l'escalier, les variantes et les 10 premiers écartés sont recalculés sur le même tracé (points d'appui tous les 300 m, longueur contrôlée à ±3 %, découpe en morceaux de 150 km sinon), avec le trafic du moment ; le classement repart de ces temps (`min`), le temps de l'appli reste dans `min0` (doublons). Au plus 40 requêtes par recherche ; quota gratuit de 20 000 par mois. Sans clé, quota atteint ou clé refusée : durées sans trafic. Les trajets pas (encore) recalculés prennent un temps estimé (v2.5.0, `trafic.js` `modeleTT`) : un rapport TomTom / appli par type de route (autoroute, route, ville), moindres carrés tirés vers 1, bornés à [0,7 ; 1,4], tirés des trajets déjà recalculés ; avant le premier, de la moyenne mémorisée des recherches précédentes (temps TomTom **sans** trafic, `rr-ratios-tt`). Tous se comparent ainsi sur la même base.
- **Temps corrigés** (`cost.js` K_AUTOROUTE = 0,90, K_ROUTE = 0,74 plafonné à 110 km/h, K_VILLE = 1,20 dans les 10 premiers et derniers km, K_VILLAGE = 0,60 en cours de route ; recalés le 4 décembre 2026) : Valhalla est trop lent sur la route ouverte (N20 : 2 h 16 contre 1 h 39 chez Waze), sur autoroute (long trajet par l'A10 : 4 h 53 contre 4 h 33 chez Google) et dans les traversées de villages, et un peu trop rapide pour sortir d'une ville ou y arriver. Le plafond de 110 km/h évite que les voies express 2×2 (N10, N141) passent devant l'autoroute. Une trace GPS rejouée dans Valhalla a montré que, hors ville, le calcul tombait juste à 1 % près, et que l'erreur venait des deux bouts du trajet : d'où la séparation entre bouts et villages. Calé sur 24 comparaisons avec Waze et Google Maps en circulation normale. Validation croisée (erreur sur un trajet laissé hors du calage) : 6,8 % d'écart moyen (pire cas 19 %), contre 8,7 % avec une seule correction des villes (pire cas 35 %) et 12,8 % sans correction. Les écarts restants tiennent surtout au trafic du moment chez Google. Les morceaux assemblés par l'exploration savent s'ils partent du vrai départ ou arrivent à la vraie arrivée.
- **Trajet « à 110 »** : temps et conso mesurés sur une seule voiture (compacte essence) et un seul aller-retour ; le gain réel dépend de la voiture, du vent et du trafic. On suppose que l'autoroute se roule à 130 quand sa moyenne corrigée atteint 120 km/h.
- **Péage au kilomètre** : l'estimation peut s'écarter du vrai tarif, surtout sur les tronçons courts et les autoroutes chères. Exemple constaté : le viaduc de Millau (A75) coûte environ 11 € pour quelques kilomètres, alors que l'estimation n'en compte que 6 € sur 59 km.
- **Seuil « ville » à 50 km/h de moyenne** : c'est une approximation, à ajuster après quelques trajets réels.
- **Usure et décote** : ce sont des estimations, à remplacer par les vraies factures.
- **Relief et vent** (v2.1.0) : masse (1,5 t), rendement et part rendue en descente supposés, pas mesurés ; tunnels et viaducs suivent le terrain ; vent moyen à l'heure de passage (trois points, durée du plus rapide pour tous les trajets), de face seulement ; gabarits autres que la compacte déduits, pas mesurés ; classe 2 estimée.
- **Bouchons** (v2.10.0, `cost.js` litresBouchon) : avec une clé TomTom, le temps perdu dans le trafic (durée avec trafic moins sans trafic) coûte ≈ 1 L d'essence par heure (0,8 L de gazole, 0,5 kWh en électrique) : hypothèse, pas une mesure ; les trajets pas recalculés par TomTom n'en ont pas.
- **Prix du carburant** : moyenne des stations (prix du jour) ; 1,95 €/L (gazole 2,05) seulement si le service est injoignable. La moyenne locale peut s'écarter du prix de la station où l'on fait réellement le plein.
- **Lien Google Maps** : Google peut recalculer son propre tracé entre les 3 points de passage (sauf les péages, évités si le trajet n'en a pas). À vérifier : que « Éviter les péages » ne reste pas coché dans Maps après un lien.
