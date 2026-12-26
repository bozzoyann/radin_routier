# Routier économe : le brief

Ce que l'appli fait **aujourd'hui** (3.67.1) et ce qui vient. Les raisons et les essais sont dans [`HISTORIQUE.md`](HISTORIQUE.md) ; la version longue d'avant la 3.35.0 est dans l'historique Git de ce fichier.

## Objectif

Comparer plusieurs itinéraires en voiture et montrer, pour chacun, **la durée et le coût réel** (carburant, usure, péage). L'appli recommande, l'utilisateur décide.

- **Pourquoi** : les GPS optimisent le temps seul. Payer 15 € de péage pour gagner une minute, c'est payer son heure 900 €.
- **Ce qui manque ailleurs** : l'usure n'est jamais comptée, et il faut ouvrir les trajets un par un pour comparer.
- **Principe** : le coût marginal. On ne compte que ce qui change avec la route. Assurance, contrôle technique et révision annuelle sont exclus.
- **Trajets de référence** : Toulouse → Lyon (long, l'autoroute fait un grand détour) et Paris → Rouen (court, autoroute et nationale presque parallèles).

## Comment l'appli cherche

`recherche.js`, commun à l'appli et au banc d'essai. Un départ de requête par seconde au plus, une à la fois ; les deux prochaines sont déjà dans la file pendant un calcul, pour qu'elle ne reste pas vide. Les réponses sont gardées sept jours : depuis « Ma position », un départ déjà connu est repris à 1 km près (2 % du trajet sous 50 km, `departConnu`, 3.78.0), et Maps part quand même du téléphone.

```mermaid
flowchart LR
  A["Prix du carburant<br/>et vent"] --> B["1. Six réglages<br/>6 requêtes"]
  B --> C["2. Trajets mixtes<br/>8 au plus"]
  C --> D["3. Villes étapes<br/>6 au plus"]
  D --> E["4. Exploration<br/>80 requêtes au plus"]
  B -.-> P["Péages et limitations<br/>carte embarquée"]
  D --> F["Trafic<br/>(avec une clé)"]
  E --> G["5. Sorties-rentrées<br/>vérifiées"]
```

1. **Six réglages** contrastés sur le trajet complet, chacun avec ses variantes. Les péages exacts viennent de la carte embarquée (`autoroutes.js`, 3.79.0), avant le premier affichage : le premier prix est le bon. Le serveur ne les lit plus qu'hors de France et sur un trajet quotidien (feux, ronds-points).
2. **Trajets mixtes** : sans autoroute là où elle fait un détour, autoroute là où elle est directe.
3. **Villes étapes** : sur un morceau plus court, le serveur propose des variantes qu'il ignore sur le trajet complet.
4. **Exploration** : entrées et sorties d'autoroute, doubles bascules, cinq villes étapes des deux côtés, six villes à l'écart de toutes les routes trouvées, et trois où ne passent que des routes lentes (3.48.0). Elle change le trajet recommandé sur 7 trajets d'essai sur 20 : elle reste, et tourne à chaque recherche. Quatre réglages de plus sur le trajet complet y passent après les écarts et les doubles bascules ; s'ils apportent une route, les pistes qu'elle ouvre sont ajoutées à la fin (3.78.0).
5. **Recollage** (`recoller.js`) : tous les trajets reçus deviennent un seul réseau, et l'appli y cherche elle-même les meilleurs mélanges. Aucune requête ; après chaque étape (3.45.0), pour que le bon prix arrive tôt. Pendant l'exploration, tous les six morceaux nouveaux. L'exploration, elle, se décide sur les seuls trajets du serveur. Son réseau est gardé d'un passage à l'autre : seuls les nouveaux trajets s'y ajoutent (3.67.0). Chaque mélange se cherche au péage estimé, puis au vrai, lu sur la carte embarquée (3.98.0).
6. **Ruses** : chaque trajet reçoit un double à 110 sur autoroute, et une version « sortie puis reprise » quand deux tickets coûtent moins qu'un (détour vérifié par le serveur).

Doublon : moins de 1 % d'écart en km **et** en temps, **et** autant de km payants (à 8 km près), **et** la même route à 3 km près (`memeRoute`). Rien n'est retiré en route : le moins cher des deux reste, au vrai prix (`sansJumeaux`, 3.67.0). La même recherche donne donc toujours le même résultat.

## Comment l'appli choisit

Une seule règle (`cost.js` classer), depuis le trajet le plus rapide :

- une **marche** est le premier trajet qui fait gagner au moins **2 €** et **1 € toutes les N min** (N : seuil d'économie, 4 min par défaut, réglable de 30 s à 10 min) ;
- à 2 min ou 2 € près, on prend le moins cher s'il le vaut ;
- **recommandé** : la dernière marche dans le détour accepté (Pressé, **Équilibré**, Économe ou Max, au choix : 30 min, 1 h ou 2 h au-delà de 4 h de trajet, moins sur un trajet plus court, en pente entre 3 h et 4 h ; dépassé de 10 % au plus si ça rapporte le double du seuil ; en Pressé et Équilibré, dépassé de moitié au plus si chaque minute de plus rapporte 1 € et quatre fois le seuil, sauf au quotidien, `AFFAIRE`, 3.64.0 ; Max : sans limite, tant que ça rapporte 1 € toutes les 10 min) ; toucher un point du graphique change ce détour ;
- **Pressé prend le plus rentable** (`versRentable`, `plusRentable`, `CASSURE`) : dans son détour, la marche où l'escalier casse, si chaque minute rapporte ensuite au moins deux fois moins ; sinon, la dernière marche comme les autres (3.60.0). Les trajets rentables que l'escalier saute comptent aussi (3.62.3) ;
- **Pressé au même trajet qu'Équilibré et Économe recule d'une marche** (`avant`, 3.85.0) : la moins chère qui garde un quart du gain au moins, pour trois quarts du détour au plus ; sinon, les pastilles restent ensemble. Pas au quotidien ;
- **Équilibré au même trajet qu'Économe, ou à moins de 2 € de lui, prend la marche du milieu** (`entreDeux`, 3.77.0) : celle qui passe le plus loin sous la droite de Pressé à Économe, sans regarder les aires ; s'il n'y en a pas, les deux pastilles restent ensemble ;
- à quelques euros près (réglage « Favoriser l'autoroute », de 0, désactivé, à 5 €, 3 par défaut), **une aire le plus souvent possible** (`versAires`, `aires.js`) : le trajet où l'on attend la prochaine aire au moins 3 min et un dixième de moins, en moyenne, devient le recommandé, pour 5 min de plus au maximum et sans 20 km de petites routes de plus, sauf en Max. Voies express comprises ; le premier quart du trajet, et la première heure, ne comptent pas (3.75.0) ;
- à même prix (1 € près), **la grande route** (`versGrande`, `GRANDE_KM`, `GRANDE_MIN`) : un trajet avec 20 km de petites routes de moins (ni autoroute, ni nationale) devient le recommandé, pour 5 min de plus au maximum, sauf en Max, au quotidien et pour un détour choisi à la main (3.65.0) ;
- **retirés** : moins de 1 € de gain sur le plus rapide, ou battus de loin (`enLice`) : seulement des points gris sur le graphique ; **écartés** (en gris) : un autre trajet est plus rapide et moins cher, ou presque pareil.

**Petit trajet** (moins d'une heure, `estPetit`, `regles`, 3.92.0) : une marche dès **50 centimes**, toutes les règles en euros quatre fois plus fines, prix au centime ; le prix de la minute ne change pas. Ville ou route jugée aux vraies limitations (`villeLimites`), feux et ronds-points comptés, douze trajets retirés lus en plus (`LUS_PETIT`).

**Deux modes, deux seuils** (tableau « Détour accepté » de « Méthode de calcul », 3.93.0) : trajet quotidien, 4 €/mois pour 3 min (Max : 1,60 €, 3.95.0) et 2 €/mois au moins ; trajet unique, 1 € pour 4 min (réglable), 2 € au moins, 50 centimes sous une heure. Mêmes minutes de détour sous 30 min. Le réglage du seuil n'agit que sur le trajet unique.

**Trajet quotidien** (moins de 30 min, bêta ; la plus courte entre la durée de l'appli et celle affichée, `dureeRef`, 3.92.0) : la même règle avec des euros **par mois** (20 jours, l'aller seul : 20 trajets, 3.90.0) contre des minutes par trajet ; avec une clé TomTom, trafic à l'heure d'arrivée voulue.

**Heure de départ** (3.62.0, avec une clé TomTom) : maintenant, ou un jour sur 14 et une heure ; trafic habituel et vent prévu à cette heure.

## Modèle de coût

```math
C = \\frac{L_v c_v + L_r c_r + L_a c_a}{100} \\, p + L \\, u + \\text{péage}
```

`L` : km, en ville, route et autoroute ; `c` : conso (L/100 km) ; `p` : prix du litre ; `u` : usure (€/km).

| Terme | D'où il vient |
|---|---|
| **Type de route** | Autoroute : champ `highway` ou nom en A ; ville : moins de 50 km/h de moyenne ; route : le reste |
| **Temps** | Valhalla corrigé : autoroute × 0,90, route × 0,82 (110 km/h au plus ; × 0,74 avant la 3.49.0), dans les 10 premiers et derniers km : ville × 1,20, petite route loin d'une ville × 0,72 (`enCampagne`, 3.94.0) ; villages × 0,60 |
| **Péage** | Ticket officiel de gare à gare (`tickets.js`), sinon tarif au km de l'autoroute, sinon 9 €/100 km ; ponts, tunnels, bacs et vignette suisse à leur prix (`ouvrages.js`) |
| **Carburant** | Prix moyen du jour à moins de 30 km du départ |
| **Relief** | ≈ 0,17 L d'essence par 100 m de montée, la moitié rendue en descente |
| **Vent** | Prévision à l'heure de passage, sur la part de l'air dans la conso |
| **Bouchons** | ≈ 1 L par heure perdue (avec une clé TomTom) |
| **À 110** | Autoroute limitée à 130 : temps × 130/110, conso −20 % (mesuré sur un aller-retour) |
| **Voyage pro** | Indemnités km − coût ; péage remboursé, hors coût |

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
- **Les vraies factures sont la meilleure source.** Chaque ligne de ce tableau se remplace dans l'appli (« Affiner »).

## L'interface

Mobile d'abord ; écran de référence 1031 × 689 (panneau à gauche, carte à droite), puis téléphones 21:9.

- **La carte est toujours là** : en haut de l'écran sur téléphone, la liste défile dessous ; à droite en écran large, dès l'accueil.
- **Saisie** : départ, arrivée (lieux déjà utilisés, puis suggestions pendant la frappe ; le nom dit la commune et le département), trois astuces en tuiles, le garage, « Comparer ». Le reste est replié dans « Réglages », sur un seul niveau. Les deux lieux choisis, les premiers itinéraires partent d'avance (`prendreAvance`, 3.67.0).
- **Favoris et récents** (`trajets.js`, 3.67.0) : des tuiles sous la saisie ; un toucher remplit et lance.
- **Mon garage** (`garage.js`, 3.68.0) : à la première ouverture, « Quel véhicule ? » propose neuf types courants et « Autre » ; celui qu'on touche entre au garage avec ses chiffres moyens. Ensuite, une ligne par véhicule (conso, usure), le crayon pour le régler sur place (nom, gabarit, énergie, conso, usure), « Ajouter » pour un autre. Pas sur les résultats : on en change par « Modifier ».
- **Prix des carburants** (`carburant.js`, 3.67.7) : dans les réglages, un par énergie ; celui du jour autour du départ, ou celui qu'on saisit.
- **Résultat** : en tête, hors de la carte du trajet, les quatre détours et leur gain, ceux qui donnent le même trajet, ou deux trajets au même prix et au même temps (3.66.0 : celui de la première, `classerCrans`), réunis en une pastille, « Pressé (idem Équilibré et Économe) » ; Max garde la sienne (3.96.0) : au même trajet que les autres, « Déjà le moins cher », ou « Rien de rentable » si une piste moins chère demande trop de temps ; « Le plus rapide » quand il n'y a pas de détour utile (séparées et en tirets tant que la recherche tourne, 3.50.0 ; leurs noms seuls avant 20 %, 3.51.0 ; le résultat principal attend aussi, 3.52.0, un seul réglage : `MONTANTS_PC` ; la choisie s'ouvre sur la carte du résultat, comme un onglet, 3.53.0) ; puis le nom du trajet, les astuces à appliquer en route (limiteur à 110, sortie-rentrée ; 3.88.0), le prix et la durée ; la barre des dépenses (carburant, usure, péage, économie, montants dedans ; sa longueur est le prix du plus rapide ; la toucher ouvre le détail du coût, un relevé de ce qui l'explique : litres et prix du litre, relief, vent, bouchons, limiteur, sections payantes et leur prix (3.89.0), gain de la sortie-rentrée (astuces sur fond gris, comme en haut ; au quotidien, tout est par trajet, 3.89.1), km par type de route), « Étapes » et « Maps », puis le **graphique** (temps en plus, prix ; toucher un point choisit ce trajet ; en Max, tous les trajets y sont), puis l'escalier, qui ne sert qu'à comparer (3.86.0 ; toucher une ligne la choisit et ramène à la carte du résultat) : une ligne par trajet, dix au plus (les marches serrées passent dans « Voir N trajets de plus »), son écart avec la ligne du dessus, ses routes, ses villes. Une option qui rapporte affiche son gain.
- **Étapes** (`etapes.js` feuilleRoute, 3.61.0) : un bouton à côté de « Maps », dans la carte du résultat seulement (3.86.0), déplie les grandes lignes du trajet choisi, sept étapes au plus ; pour chacune, la route, le panneau à suivre dans sa couleur (bleu, vert, blanc ; en pointillés s'il est déduit), la sortie, le péage, le limiteur à 110, les km. Une ligne de 38 px par étape, les longs détails dessous ; à l'ouverture, l'appli défile juste assez pour la montrer entière (3.64.0). Quand la ville du panneau est passée bien avant la fin de l'étape, le texte gris dit la direction suivante (`suite`, 3.64.1). Une banlieue laisse la place à sa grande ville, et un panneau de carrefour ne sert pas de direction à une longue étape (3.65.1). Sur un panneau qui nomme plusieurs lieux, l'arrivée d'abord, sinon la ville où l'on passe et qui sert le plus longtemps (`nomsPanneau`, 3.67.1) ; sur l'autoroute, une grande ville d'arrivée s'annonce de loin. Sans panneau connu, la direction vient d'un autre trajet qui l'a lu sur la même route, sinon du cap habituel de l'autoroute (`caps-data.js`), sinon de la ville où mène la route (3.67.3). La carte dit la même direction. Toucher une étape la montre sur la carte ; la toucher encore remontre tout.
- **Le plein sur la route** (`stations.js`, 3.67.0) : la pompe, au bout des étapes, à côté de « Maps » (3.86.0), montre le litre le moins cher près du trajet ; ouverte, une station au départ, puis une tous les 200 km environ, trois au moins (3.83.0), aires d'autoroute comprises, ajoutées d'un toucher à Maps. Chaque détour est mesuré (3.67.5) ; sans gain, 5 min au plus. Sous 100 km de trajet, seulement celles qui valent leur détour au seuil d'économie.
- **Carnet et tirelire** (`carnet.js`, 3.67.0) : « Maps » note le trajet prévu ; l'heure d'arrivée passée, l'appli demande s'il est fait ; oui, et l'écart avec le plus rapide entre dans la tirelire. Durée, conso et péage réels s'y notent, et peuvent recaler le véhicule. Rien n'est envoyé.
- **Signaler un problème** (`mesure.js`, 3.69.0), dans les réglages : un message prêt à partager, sans lieu ni trajet. Compteurs anonymes dans le même module (GoatCounter, 3.70.0) : une liste fermée d'événements, refusables dans les réglages.
- **Graphique, sur écran large** : en vignette sur la carte, à réduire en pilule ou à agrandir (toute la largeur à droite du panneau ; la carte garde une bande au-dessus, recadrée sur le trajet). La courbe relie tous les trajets que rien ne bat ; les marches y sont les points pleins (3.54.0). Toutes les pistes de la recherche y sont, en points gris, même plus chères que le plus rapide (3.91.0) ; celles qui dépassent le cadre se serrent dans une bande à droite, qui finit au temps de la plus longue.
- **Graphique, sur téléphone** : toujours grand, sous la barre des dépenses, « Ouvrir dans Maps » et la consigne d'un ticket coupé (« Limiteur à 110 », le 110 dans son panneau, s'écrit en tête, à côté de « Recommandé ») ; il reste en place quand on touche un point.
- **Panneau, sur téléphone** : trois hauteurs, en glissant la poignée. Rangé (la carte prend l'écran), à mi-hauteur (par défaut, carte visible), monté sous la plaque pour lire la liste.
- **Recherche en cours** : une voiture roule vers un drapeau, une seule barre pour toutes les étapes ; prix, bouton, graphique et carte bougent, sans un mot. À la fin, tout se pose et le bouton devient plein.
- **Carte** : les trajets des quatre pastilles, chacun dans sa couleur, le choisi en trait épais avec ses étapes ; ni prix ni trajets écartés (3.57.0). Le fond est repeint aux couleurs de l'appli (`fond.js`, 3.67.0) ; les villes de passage y sont nommées avec leur route, dans sa couleur de panneau (`villesCarte`, 3.76.0) : quatre grandes, puis un bourg dans chaque long trou, sept au plus ; une étiquette ne cache pas plus d'un dixième du trajet, sinon elle ne garde que la ville, ou s'efface. Les noms du départ et de l'arrivée se posent du côté qui montre le plus de trajet (`cadrerNoms`, 3.67.1).
- **Un trajet se nomme par ses villes**, celles qui le distinguent des autres d'abord ; aux mêmes villes, ses routes font la différence. Tout est écrit en entier, sans rien déplier.
- **Méthode de calcul** : trois gestes, sur le graphique de la recherche en cours, le prix, le seuil, le tableau des limites de détour (tiré de `TRANCHES`, la ligne de la recherche surlignée), puis des sujets repliés.
- **Charte** (`styles.css`, en tête) : bleu = la marque et le recommandé, vert = les euros gagnés ; la barre des dépenses reste dans la famille : bleu de la marque, bleu ciel et or (conso, usure, péage) ; six tailles de texte, trois arrondis. Jamais une couleur seule : le chiffre est écrit à côté.

## Architecture

Une page statique (GitHub Pages), sans serveur, sans compte, sans dépendance à installer. Réglages dans le navigateur.

| Fichier | Rôle |
|---|---|
| `index.html`, `styles.css`, `app.js` | La page, la charte, l'interface |
| `suivi-maps.js` | Étapes ajoutées au lien Maps là où le GPS quitterait la route |
| `recherche.js`, `mixtes.js`, `explore.js`, `recoller.js` | Le moteur de recherche, sans DOM ni réseau |
| `cost.js` | Le coût, les temps, le classement, les profils |
| `routing.js`, `garde.js` | Adresses et itinéraires, gardés sept jours ; trafic, vent et prix, quelques minutes à quelques heures |
| `trajets.js`, `garage.js`, `carnet.js`, `stations.js` | Favoris et récents ; véhicules ; carnet et tirelire ; plein sur la route |
| `mesure.js` | Signalement, compteurs anonymes |
| `tickets.js`, `ouvrages.js`, `suisse.js`, `gares-data.js`, `peages-data.js` | Les péages |
| `trafic.js`, `meteo.js`, `carburant.js` | Trafic, vent, prix du jour |
| `autoroutes.js`, `autoroutes-data.js` | Où l'autoroute est payante et limitée à 130, chaussée par chaussée : péages exacts sans requête |
| `aires.js`, `aires-data.js` | Aires de repos et de service du côté du trajet, pour départager un match nul ; celles qui ont une station |
| `carte-peages.js`, `aires-fiches.js` | Page « Carte des péages » : payant, gratuit, aires avec station ; toucher une aire donne son nom, sa route, ses services et sa page Maps (chargée à son ouverture) |
| `villes.js`, `etapes.js`, `villes-data.js`, `bourgs-data.js`, `panneaux-data.js`, `caps-data.js` | Noms des trajets, repères sur la carte, feuille de route |
| `etiquettes.js`, `fond.js`, `silhouettes.js` | Place des prix sur le graphique ; couleurs du fond de carte ; dessins des véhicules |
| `vendor/` | Leaflet et les polices, servis par l'appli |
| `notes.js`, `sw.js` | Notes de version (chargées à la demande) ; installation sur l'écran d'accueil, second essai si le réseau manque (sans cache) |
| `outils/` | Tarifs annuels et banc d'essai (`banc.mjs`) |

| Service | Usage | Clé | En panne |
|---|---|---|---|
| Valhalla (FOSSGIS) | Itinéraires ; péages et limitations hors de France | non | Message, réessayer |
| Photon | Adresses | non | Géoplateforme (IGN) prend le relais |
| data.economie.gouv.fr | Prix du carburant, stations sur la route | non | Prix de repli, pas de pompe |
| Open-Meteo | Vent | non | Sans vent |
| TomTom | Trafic | celle de l'utilisateur | Temps de l'appli |

## Feuille de route

| Étape | État |
|---|---|
| **v1** Une appli fiable, utilisable sur téléphone | ✓ |
| **v2** Des chiffres plus justes (tarifs réels, trafic, relief, vent) | ✓ |
| **v3** Les ruses de l'économe (ticket de gare à gare, sortie-reprise, à 110) | ✓ |
| **v4** L'économe du quotidien | en bêta |

**v4, reste à faire** : seuil du quotidien à trancher ; option abonnement. Terminée quand, sur un vrai trajet domicile-travail, le trajet recommandé à 8 h tient compte du trafic et reste le même d'un jour à l'autre.

## Limites connues

- **Temps sans trafic**, sauf avec une clé TomTom.
- **Un seul véhicule mesuré** : conso, relief et trajet à 110 calés sur une compacte essence ; les autres gabarits sont déduits.
- **Hypothèses, pas des mesures** : bouchons (1 L/h), feux (0,01 L), usure en ville.
- **Péage** : une gare non reconnue retombe sur le tarif au km (signalé dans le détail).
- **Google Maps** refait son tracé entre les étapes du lien : trois sans clé TomTom ; avec une clé, le lien du trajet en tête en reçoit d'autres là où le GPS quitterait la route, neuf au plus, aucune à moins de 8 km des deux bouts (`suivi-maps.js`). Chaque étape se pose loin des carrefours (3.97.0, `mixtes.js` `auCalme`) : Maps y demande un toucher, et son tracé peut rester gris jusqu'à la manœuvre suivante.
- **Serveur public** : partagé, sans garantie. Au-delà d'un cercle privé, il faudrait un serveur à soi.
