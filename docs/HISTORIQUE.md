# Routier radin : historique des chantiers

Le détail de chaque chantier, mesures et essais compris, du plus récent au plus ancien. **À ouvrir seulement pour retrouver une raison ou un chiffre** (chercher un mot, ne pas tout lire) : ce qui reste ouvert et ce qui est écarté tient dans [`IDEES.md`](IDEES.md).
Règle : aucun lieu ni trajet personnel ici (dépôt public).

## Chantiers

### La recherche trie au vrai péage : **3.98.0 (26 décembre 2026)**
- **Le défaut** : en recollant ses morceaux, l'appli comparait les routes sur un péage estimé d'après les manœuvres, faux de plus de 1 € sur 489 routes sur 1 728. Une section gratuite annoncée payante pouvait faire écarter une bonne route.
- **La règle** (`recoller.js`, `app.js` `lirePeages`) : chercher les enchaînements au péage estimé, puis au péage de la carte embarquée (3.79.0). Aucune requête de plus. Les réponses reçues avant la carte sont relues au recollage suivant.
- **Mesuré** sur 30 trajets, dont dix jamais utilisés :

| | Meilleur prix |
|---|---|
| Paris → Rouen | −4,90 € à +10 et +20 min |
| Avignon → Toulon | −1,20 € à +20 min |
| Lille → Marseille | −0,90 € à +120 min |
| Caen → Amiens | −0,70 € à +60 min |
| Les 26 autres, dont les dix neufs | inchangé (0,14 € de plus au pire) |
| Pistes | 8 224 → 8 299 |
| Temps de calcul | +4 % (Lille → Marseille, le pire : 25 → 31 s) |

- **Dans l'appli, Paris → Rouen** : le gain dépend du point de départ. Depuis le point du banc, Pressé passe de −3 € (+7 min) à −8 € (+5 min) ; depuis celui que l'appli donne à « Paris », deux pistes de plus et aucun prix changé.
- **Effet de bord** : dans ce premier cas, Équilibré passe de −21 € (+28 min) à −9 € (+14 min). Sa limite est de 20 min ; il ne la dépassait que faute d'un bon trajet dedans. Économe garde les −21 €.
- **Essayé, écarté** : le vrai péage à la place de l'estimé (jusqu'à 3,70 € perdus : moins de pistes) ; un seul poids au vrai péage (Avignon → Toulon perdu, pour 3 % de calcul).
- **Décision de l'auteur** : gardé, bien que le gain moyen ne soit que de quelques centimes.
- **Étapes du lien Maps** : une étape gênante se déplace, elle n'est plus jamais retirée. L'auteur ne veut pas en perdre : Google pourrait choisir une autre route que TomTom.
- **À retenir** : le premier rejeu ne changeait rien, ni en bien ni en mal. Le nouveau calcul ne se lançait pas, et c'est le test qui l'a dit : une mesure parfaitement nulle se vérifie.

### Étapes du lien Maps posées au calme : **3.97.0 (26 décembre 2026)**
- **Retour de l'auteur, sur la route** : à une étape, Google Maps demande de toucher « Prochain arrêt », puis laisse le tracé en gris jusqu'au rond-point suivant. Cause inconnue, aucun cas semblable trouvé en ligne : la version contourne, elle ne corrige pas.
- **La règle** (`mixtes.js` `auCalme`) : une étape se pose au moins 300 m après une manœuvre et 2 km avant la suivante (3 km sur autoroute), à 10 km au plus de sa place, sans quitter le morceau qui s'écarte de la plus rapide. À défaut, à l'endroit le plus dégagé.
- **Avec une clé TomTom** (`suivi-maps.js` `completer`, `gene`) : une étape à moins de 1 km d'une manœuvre est retirée si le GPS suit aussi bien sans elle, sinon déplacée si une place dégagée tient la route (retrait abandonné en 3.98.0).
- **Mesuré** sur 299 étapes : à moins de 1 km d'une manœuvre, 51 → 1. Tracé rendu par TomTom sur 35 routes : 2 263,5 → 2 279,7 km hors route (+0,7 %).
- **Limites** : le point d'une sortie-rentrée ne bouge pas (la partie gratuite est trop courte) ; en ville, une étape indispensable peut rester entre deux ronds-points. À confirmer sur la route.

### Temps TomTom faussés par un crochet : **3.96.1 (26 décembre 2026)**
- **Trouvé en mesurant la régularité** (idée écartée, `docs/IDEES.md`). Un point d'appui tombé du mauvais côté d'une voie double fait faire un crochet à TomTom. Si la longueur passe, l'appli compte ce temps en trop ; sinon, elle garde sa propre estimation, sans trafic.
- **La règle** (`trafic.js` `horsTrace`, `plusFidele`) : comparer le tracé rendu au nôtre (km ajoutés, km sautés, allers-retours sur la même route). Au-delà de 0,25 km ou de 1 % du trajet, redemander avec un point tous les 1,5 km, puis 3 km, et garder la réponse la plus fidèle. Une réponse à plus de 5 % d'écart suit une autre route : ignorée. Trajets de moins de 150 km seulement.
- **Mesuré** sur 28 routes de cinq trajets quotidiens : quatre temps corrigés, tous sur le même trajet (un compté 4,7 min de trop, trois refusés), 24 inchangés, 16 requêtes de plus en tout. Sur ce trajet, avec une arrivée à 8 h 45, le conseil passe de « aucun détour rentable » à −8 €/mois pour +3 min.
- **À retenir** : l'écart latéral seul ne voit pas un demi-tour sur notre propre route ; retirer seulement les points fautifs ne marche pas, espacer tous les points, oui. Des points espacés partout seraient moins bons en ville : 300 m reste le premier essai.

### Max garde sa pastille, même sans mieux : **3.96.0 (26 décembre 2026)**
- **Retour de l'auteur** : Max ne propose pas autre chose que les autres, surtout sur les petits trajets.
- **Pastille** : Max n'est plus fondue dans « idem ». Au même trajet que les autres, elle dit « Déjà le moins cher », ou « Rien de rentable » quand une piste moins chère demande trop de temps.
- **Pas une affaire de seuil** : sur 6 trajets où Max répétait les autres, un seuil trois fois plus souple n'en changeait aucun.
- **Essayé, retiré avant publication** : six passages de côté sur un trajet quotidien. Une première mesure promettait 4 à 13 €/mois sur trois trajets. Elle était fausse : le relief comptait pour les routes de l'appli, pas pour les nouvelles. Refaite à armes égales sur neuf trajets : 42 routes nouvelles, un seul gain, 1,40 €/mois, pour une dizaine de secondes de plus.
- **À retenir** : comparer des prix seulement entre réponses demandées de la même façon (altitudes comprises), et juger sur des trajets neufs avant de publier.

### Max plus souple au quotidien aussi : **3.95.0 (26 décembre 2026)**
- **Parti de** : −3 €/mois pour +4 min, affiché comme « le plus écologique », mais absent de Max. Au quotidien, Max avait le seuil des autres pastilles.
- **Règle** (accord de l'auteur) : 1,60 €/mois pour 3 min, 2,5 fois plus souple, comme en trajet unique. Toujours 2 €/mois au moins. Pressé, Équilibré et Économe gardent 4 €.

### Petites routes : la durée juste sans clé TomTom : **3.94.0 (26 décembre 2026)**
- **Le défaut** : dans les 10 premiers et derniers km, toute route lente passait pour une sortie de ville (× 1,20). Un petit trajet n'est fait que de bouts : 88 min annoncées pour 53, et le mode quotidien ne se déclenchait pas.
- **La règle** (`cost.js`, `enCampagne`, `K_CAMPAGNE`) : loin d'une ville, × 0,72. Le rayon d'une ville suit sa population (0,02 × √habitants km), d'après la liste déjà dans l'appli, plus treize villes étrangères proches de la frontière. Aucune requête en plus. Loin de la France, rien ne change.
- **Mesuré** sur 59 tracés, chacun jugé sans son propre trajet dans le calage :

| Écart moyen de durée | 3.93.0 | 3.94.0 |
|---|---|---|
| Campagne (33 tracés, contre TomTom) | 25 % (pire 67) | **7 %** (pire 23) |
| Abords de grandes villes (12, contre TomTom) | 17 % | **13 %** |
| Relevés Waze et Google Maps (14) | 7,4 % (pire 16) | 7,8 % (pire 16) |

- **La cible** : le trafic habituel d'un mardi à 10 h. Les relevés de Waze et Google Maps en sont à 8 %, contre 14 % pour TomTom route vide.
- **Essayé, moins bon** : recaler toute la ville (relevés à 12 %, déjà refusé en 3.49.0) ; feux, limitations ou densité lus sur le tracé (pas mieux, une requête par trajet).
- **Longs trajets** : deux rejoués, mêmes durées et mêmes choix, sauf un Max (2 min et 0,22 € d'écart).
- **Reste** : en grande ville, la durée reste un peu longue face à TomTom (+9 %), pas face à Waze et Google Maps.

### Deux modes, deux seuils, dans le tableau du détour : **3.93.0 (26 décembre 2026)**
- **Demande** : on ne savait plus si le quotidien avait ses propres règles. Il en a : 4 € par mois pour 3 min, 2 € par mois au moins, Max au même seuil. Le tableau les sépare du trajet unique, et surligne la ligne du mode en cours.
- **Trouvé** : le réglage « Seuil d'économie » n'agit pas au quotidien, et la page n'en disait rien ; « 1 € toutes les 4 min » s'affichait même au quotidien. Corrigé.
- **Pastilles** : « −8 €/mois » au quotidien, comme le prix (demande de l'auteur).

### Petits trajets : le bon mode, le bon prix, plus de choix : **3.92.0 (26 décembre 2026)**
- **Parti de** : une seule proposition sur un trajet de 22 min, et pas de mode quotidien. L'appli s'estimait à 40 min pour 27 (TomTom) et comptait 17 km sur 24 en ville, en pleine campagne. Les vraies limitations corrigent cela, mais ne se lisaient qu'en mode quotidien : un cercle vicieux.
- **Mode** : le quotidien se décide sur la plus courte des deux durées, l'estimation et celle affichée. Celle affichée seule aurait changé de mode dans les bouchons : la durée TomTom sans bouchons compte aussi, et un trajet reconnu quotidien le reste pour toute la recherche. S'il se révèle avec le trafic et qu'une heure d'arrivée est réglée, les temps se redemandent une fois.
- **Prix** : sous une heure, tout le tracé est lu (une requête par trajet, une par seconde).
- **Choix** : une marche dès 50 centimes au lieu de 2 € (accord de l'auteur), classement en quarts d'euro (`regles`), prix et écarts au centime. Au quotidien, rien ne change : 2 € et 4 € par mois.
- **Reste** : sans clé TomTom, la durée reste trop longue sur ces routes (`docs/IDEES.md`).

### Toutes les pistes en gris sur le graphique : **3.91.0 (26 décembre 2026)**
- **Demande** : sur un petit trajet, une seule proposition, et rien ne dit que l'appli a cherché. Un point gris pour chaque piste de la recherche, même plus chère que le plus rapide. Règles de la carte inchangées. Revient en partie sur la 1.59.0 (retirés) et la 3.58.0 (en lice), pour le graphique seulement.
- **Tout y est** (6, 37, 353 et 408 pistes à l'essai) : l'échelle reste celle des marches ; les pistes plus longues se serrent dans une bande à droite, qui finit au temps de la plus longue (« +6 h 39 »). Au-dessus du plus rapide, un tiers de la hauteur au plus. Sans marche à montrer, les points gris prennent la place.
- **Prix** : le vrai pour une piste classée, l'estimation d'arrivée pour une piste sortie ; son temps suit l'écart de trafic du plus rapide. Un seul tracé SVG pour tous, l'affichage ne ralentit pas.

### Trajet quotidien : 20 allers par mois : **3.90.0 (26 décembre 2026)**
- **Décision de l'auteur** : le retour ne se compte pas, 20 trajets par mois au lieu de 40 (3.28.0). Tous les montants au mois sont divisés par deux, indemnités km comprises ; le prix d'un trajet ne change pas. Libellé : « 20 allers par mois ».
- **Seuil gardé** : 4 € par mois pour 3 min de plus par trajet. À 20 trajets, un détour de 3 min doit donc rapporter 20 centimes par trajet, au lieu de 10 : moins de détours recommandés.

### Détail du coût au quotidien, par trajet : **3.89.1 (26 décembre 2026)**
- **Trouvé en vérifiant** un trajet quotidien avec péage : litres du mois, km et tickets d'un trajet dans le même relevé. Tout y est maintenant pour un trajet, « × 40 par mois » en tête ; la barre au-dessus reste au mois.
- **Demande** : une astuce garde dans le détail le fond gris qu'elle a sous le nom du trajet (limiteur, sortie-rentrée) ; on retrouve d'un coup d'œil ce qu'elle rapporte.

### Litres et sections payantes dans le détail : **3.89.0 (26 décembre 2026)**
- **Demande** : à côté de « Carburant », les litres et le prix du litre ; sous « Péage », chaque section payante et son prix, à la place des km payants.
- **Ce qui s'affiche** : chaque ticket de gare à gare (« Toulouse-Sud/Est → Béziers-Ouest, 19,70 € »), les ouvrages, puis le reste avec « ≈ » quand il n'a pas de prix officiel. Une sortie-rentrée se lit dans les tickets ; son gain et ses minutes sont dessous.

### Les astuces en haut, le détail en relevé : **3.88.0 (26 décembre 2026)**
- **Demande** : le limiteur à 110 et la sortie-rentrée comptent autant que la route à prendre ; ils étaient sous Maps, ou en petite pastille. Ils sont sous le nom du trajet, avant le prix.
- **En haut, quoi faire ; dans le détail, ce que ça rapporte** : le limiteur sous le carburant (litres), la sortie-rentrée sous le péage (euros), avec les minutes.
- **Détail du coût** : un relevé, nom à gauche, valeur et unité à droite, une ligne par chose, sans phrase. Seulement ce qui explique : montants, total et couleurs sont déjà dans la barre, l'usure n'a rien à ajouter.
- **Essayé sur le pire cas**, simulé : 110, deux sorties-rentrées (le maximum), relief, vent, bouchons, un tunnel payant, un pont gratuit. Un volet plus haut que l'écran s'ouvrait par sa fin : il s'ouvre maintenant par son début.
- **Écrans** : on n'essaie plus que le pliant ouvert et le téléphone classique (choix de l'auteur).

### La station rejoint Maps : **3.87.0 (26 décembre 2026)**
- **Demande** : montrer que la station ajoutée part bien dans Maps. Une pompe quitte la ligne (ou l'étiquette de la carte) et se pose sur le bouton, où elle reste. 0,9 s en tout ; rien ne bouge si le téléphone demande moins d'animations.

### Tout au même endroit : **3.86.0 (26 décembre 2026)**
- **Demande** : étapes, coût, stations et Maps étaient répartis entre la carte du résultat et les marches de l'escalier, et pas les mêmes des deux côtés.
- **La règle** : les pastilles choisissent, la carte du résultat fait tout, l'escalier compare. Une marche ne se déplie plus : la toucher la choisit et ramène à la carte du résultat.
- **Deux boutons au départ**, « Étapes » et « Maps ». Les étapes dépliées, Maps passe au bout, à côté de la pompe : jamais deux à l'écran, et partir ne demande qu'un toucher. Les stations prennent la place des étapes.
- **Détail du coût** : toucher la barre des dépenses. La ligne « Trafic relevé à… » est retirée, les bouchons sont déjà à côté de la durée.
- **Station ajoutée** : une pompe sur le bouton Maps le rappelle, étapes repliées.
- **Essayé en maquette, écarté** : la carte du résultat ouverte dans l'escalier. Maps bougeait à chaque pastille et sortait de l'écran sur téléphone. Quatre boutons sur une ligne : trop chargé.

### Stations sans adresse : **3.85.1 (26 décembre 2026)**
- **Demande** : la ville suffit. L'adresse n'est plus affichée, ni demandée au service des prix.

### Pressé se détache : **3.85.0 (26 décembre 2026)**
- **Demande** : au moins trois propositions. La 3.77.0 ne séparait que les dernières pastilles, pas Pressé quand il rejoignait Équilibré et Économe.
- **La règle** (`cost.js` `avant`) : il recule à la marche la moins chère qui garde un quart du gain au moins, pour trois quarts du détour au plus. Aucune : les pastilles restent réunies.
- **Toulouse → Lyon** : −74, −74, −74, −77 € devient −38 € (+25 min), −74, −74, −77 €. Équilibré, le conseil par défaut, ne bouge pas.
- **Banc** non lancé : il classe chaque pastille seule et ne voit pas cette règle, qui ne change ni la recherche ni les autres pastilles.

### Un titre au-dessus des stations : **3.84.1 (26 décembre 2026)**
- **Demande** : dire en une ligne comment elles sont choisies. « Stations les plus rentables, tous les 200 km » à partir de 500 km de trajet ; plus court, « Les 3 stations les plus rentables » (leur vrai nombre).

### « Radin » devient « économe » : **3.84.0 (26 décembre 2026)**
- **Demande** : le mot vexe des utilisateurs. Partout où il se lit : nom de l'appli (« Routier économe »), pastille « Économe », « Seuil d'économie », partages, notes de version, documents.
- **Dépôt renommé** par l'auteur le même jour, `radin_routier` → `routier-econome` : le site change d'adresse, sans page de renvoi (son choix). L'ancien lien ne marche plus.
- **Inchangés** : le compteur de statistiques (`radin-routier`) et ce qui est gardé dans le navigateur : les liens, les chiffres et les réglages restent. Ci-dessous, l'historique garde les mots d'origine.
- **Déjà installée** : l'icône du téléphone peut garder l'ancien nom jusqu'à une nouvelle installation.

### Le plein : une station tous les 200 km, trois au moins : **3.83.0 (26 décembre 2026)**
- **Demande** : une seule station sur un trajet de près de 10 h, « ça va pas » : ni le réservoir ni le niveau au départ ne sont connus.
- **Cause** : l'appli ne gardait que les stations qui font gagner, trois au plus, et écartait tout ce qui borde une autoroute, aires comprises.
- **La règle** (`stations.js`) : une station dans les 15 premiers km, puis la meilleure de chaque portion de 200 km environ (trois à huit portions, choix de l'auteur), même plus chère que la moyenne : l'écart s'affiche alors en « +3 € », sans vert.
- **Détour** : carburant et usure déduits du gain, minutes affichées à côté. Il faut 1 € toutes les 4 min (seuil réglable) ; une station sans gain ne passe qu'à 5 min au plus.
- **Aires d'autoroute** : 371 au flux officiel, le gazole y coûte environ 20 centimes de plus qu'ailleurs. Celles du bon côté seulement.
- **Sous 100 km**, rien ne change : seules celles qui font gagner.
- **Coût** : une requête par station, 16 au plus par trajet affiché (5 avant), une par seconde ; elles s'affichent une à une.
- **Essai** : Toulouse → Lyon, trois stations sur le plus rapide (trois aires, 0 à 2 min de détour), quatre sur le moins cher, départ compris.
- **Sans note sous la liste** : le détail du calcul est dans « Méthode de calcul », et le « + » se comprend seul.
- **Détail d'un trajet de la liste, allégé** (demande de l'auteur) : trois écarts s'y contredisaient en apparence. « 1 € toutes les 47 s » redisait l'écart du haut, et celui du total se comptait face au plus rapide, non face à la marche du dessus. Il reste l'écart du haut ; celui avec le plus rapide est sur les pastilles. Partent aussi « Mélange de N itinéraires » (et ses variantes) et « (TomTom) », déjà nommé en bas de page.

### Plus de coche devant le prix : **3.82.2 (26 décembre 2026)**
- **Demande** : retirer la coche devant le prix, « ça n'apporte rien ».
- **L'anneau qui tournait pendant la recherche part aussi** : c'était le même dessin, à la même place. Seul, il aurait décalé le prix de 38 px à la fin. La barre, les étapes, les tirets des pastilles et les reflets disent déjà que ça cherche.
- Le prix s'aligne maintenant sur le nom du trajet et sur la barre des dépenses.

### Chasse aux bugs, directions plus justes : **3.82.1 (26 décembre 2026)**
- **Méthode** : gestes au hasard avec des pannes de réseau, dix trajets relus à l'œil, puis toutes les directions de 13 800 trajets en cache (76 500 lignes), avant et après, ligne à ligne.
- **Une direction devinée était fausse plus d'une fois sur deux** hors autoroute. Panneaux connus cachés, l'appli devine, on compare au vrai panneau (8 500 étapes différentes) :

| Route | Avant | Après |
|---|---|---|
| Autoroute | 77 % | 77 % |
| Nationale | 44 % | 56 % |
| Départementale et autres | 40 % | 54 % |

- **La règle** (`etapes.js` prochainPole) : une route du réseau vert annonce le prochain pôle devant soi, même si le trajet le contourne à 10 km ou change de route avant. C'est la logique des vrais panneaux. Réglée sur un quart des trajets, vérifiée sur les autres. Ces directions restent en pointillés.
- **Un quartier ou un hameau** lu sur un panneau de carrefour ne sert plus de direction sur 25 km et plus ; un bourg de la liste, si.
- **Pas des lieux** : « Zone Industrielle », « Autres Directions », « Hôtel de police » ne s'affichent plus.
- **Écriture officielle** : « St Dizier » → Saint-Dizier, « Montelimar » → Montélimar, « Dijon Beaune » → Dijon, Beaune. Même règle pour les gares : une sortie-rentrée portait encore le nom brut de la grille. Noms de gares douteux : 48 avant, 2 après.
- **Grande route à même prix** (`cost.js` versGrande) : elle retenait le trajet au moins de petites routes, même quand un autre candidat, à 7 km près, était plus rapide et 1 € moins cher. Moins de 20 km d'écart ne compte plus dans ce cas. Banc : 20 trajets sur 20 inchangés.
- **Contraste** : le bouton « Feuille de route » de la ligne choisie, en sombre, passait sous le seuil de lecture (4,0 pour 4,5).
- **Erreur non rattrapée** : téléphone tourné ou thème changé pendant que la carte des péages échouait à se charger.

### Feuille de route sur chaque trajet de la liste : **3.82.0 (26 décembre 2026)**
- **Demande** : « il faudrait la feuille de route ici aussi », sur un trajet déplié de la liste, qui n'avait que Maps.
- **Deux boutons côte à côte**, « Feuille de route » et « Maps », comme dans la carte du résultat. La même feuille : toucher une étape la montre sur la carte.
- Elle suit la carte : c'est toujours celle du trajet choisi. Ligne restée ouverte après un changement de pastille : ouvrir sa feuille la choisit. Ouverte une fois, elle s'ouvre aussi sur les lignes suivantes.
- **Corrigé au passage** : plus de feuille à l'écran, et la carte restait zoomée sur la dernière étape touchée ; sur un téléphone étroit, une direction en deux mots se coupait à côté d'une sortie.

### Nom et services des aires : **3.81.0 (26 décembre 2026)**
- **Demande** : le nom des aires sur la carte des péages, « et c'est possible d'avoir les services, ou un lien vers le site ? ».
- **Toucher une aire** ouvre sa fiche, à la place de la légende : nom, route, services en pictogrammes, et « Voir sur Maps » (photos, avis, horaires, site). La carte se décale si la fiche cache l'aire. Le doigt vise à 24 px près ; toucher encore au même endroit passe à l'aire d'en face, confondue de loin.
- **Services** : ceux que chaque station déclare à l'État avec ses prix (Licence Ouverte), onze utiles en route sur vingt-sept. Gardés dans l'appli (`aires-fiches.js`, 18 Ko, chargé avec la page) : aucune requête de plus. Connus pour 393 aires sur 514.
- **Incomplets, et c'est écrit** : la station déclare ce qu'elle tient. Un restaurant d'une autre enseigne n'y est pas toujours, et une grande aire n'y dit pas ses toilettes. La fiche montre ce qui est déclaré, jamais « pas de ».
- **Le piège : deux aires face à face.** La station la plus proche sur le papier est celle d'en face 1 fois sur 13 (11 sur 148 où le nom et la distance pouvaient se comparer). `servicesDesAires` : le nom écrit dans l'adresse d'abord, puis l'élimination, sinon seulement les services communs aux stations possibles.
- **La route** vient de l'adresse de la station si elle passe à moins de 1 km, sinon c'est la plus proche.
- **Pas de lien vers le site officiel** : chaque société d'autoroute a le sien, sans adresse régulière par aire. La page Maps le donne.
- Une aire que l'IGN dit « ancienne » sort de la liste.

### Numéro de sortie, et page « Carte des péages » : **3.80.0 (26 décembre 2026)**
- **Numéro de sortie** (demande : « il manque une info cruciale, quel numéro de sortie je prends »). Le serveur le donnait, la feuille de route le perdait : route quittée puis réunie à de petites routes, voie express au lieu d'autoroute, sortie qui mène droit à l'arrivée. Sur 2 267 trajets gardés en cache : 2 126 numéros connus, 694 montrés avant, **2 032 maintenant**.
- **Où** : sur la ligne de la route qu'on quitte, à côté du panneau à suivre (avant : en gris, sur la ligne d'après). Si elle est sur une autre autoroute, trop courte pour une ligne, son nom suit (« Sortie 7 A4 ») ; plus loin dans l'étape, « puis A89 **sortie 36** » (`etapes.js`, `numSortie`).
- **Écarté : le numéro de l'IGN quand le serveur se tait.** BD TOPO a 2 351 échangeurs numérotés, d'accord avec le serveur 92 fois sur 100 en quittant une autoroute, 83 en quittant une nationale (à moins de 700 m). Mais un serveur muet veut surtout dire une rocade ou une fin d'autoroute : l'IGN donne alors le numéro de la route d'à côté. Un faux numéro est pire que pas de numéro.
- **Rues de l'arrivée** : réunies à la dernière route, comme celles du départ. Seules sur une ligne sans numéro, elles prenaient les péages de l'autoroute.
- **Carte des péages** (`carte-peages.js`), sous « Méthode de calcul » : la France payante et gratuite de la 3.79.0, et les 515 aires avec station. Rien à charger tant qu'elle est fermée ; aucune requête, hors le fond de carte. Couleurs `--payant` et `--gratuit`, distinctes pour un œil daltonien, 3 pour 1 au moins sur le fond, en clair et en sombre.
- **Aires avec station** : « aire de service » de l'IGN, croisée avec les stations du prix des carburants (`outils/aires.mjs`, `avecStation`). Quelques aires de service sans pompe connue sortent, autant d'aires « de repos » avec une pompe entrent : 515 avant comme après.
- **Fluidité** : dans Firefox, 17 ms par image en glissant. Processeur ralenti quatre fois (Chromium) : 33 ms en glissant, mais jusqu'à 450 ms pour une image en zoomant.

### Carte des péages embarquée : **3.79.0 (26 décembre 2026)**
- **La demande** : les tarifs sont dans l'appli, pourquoi interroger un serveur pour les « péages exacts » ? Parce qu'il manquait l'endroit précis où l'autoroute devient payante, et où elle est limitée à 130. Chaque trajet important était relu, une requête par morceau de 180 km.
- **La carte** (`autoroutes-data.js`, 279 Ko, 193 compressés) : 36 613 km de chaussées, un tracé par sens, dont 16 489 payants. Tracés de l'IGN (BD TOPO), péages et limitations lus une fois au serveur (816 requêtes, 15 min). Refaite une fois par an (`docs/MAINTENANCE.md`, 1 ter ; skill `maj-annuelle`).
- **À l'usage** (`autoroutes.js`) : chaque segment du trajet prend l'état de la chaussée la plus proche, à 35 m près et dans le même sens. Tous les trajets passent dessus avant le premier affichage, pas seulement ceux des pastilles : 1 à 2 ms chacun.
- **Le serveur reste en secours** : à l'étranger, sur une section trop neuve pour l'IGN (A69), sur un trajet quotidien (feux et ronds-points), ou si la carte n'a pas pu se charger. L'étape « Péages exacts » ne s'affiche plus que dans ces cas.
- **Contrôle, sur 1 728 routes déjà lues au serveur** :

| Écart de prix avec la lecture au serveur | Estimation (avant lecture) | Carte |
|---|---|---|
| Plus de 0,30 € | 568 routes | 1 route |
| Plus de 1 € | 489 | 0 |
| Plus de 10 € | 120 | 0 |

- **Mesuré** (téléphone ralenti quatre fois, réponses rejouées avec leur attente, sans trafic) :

| Trajet | Lectures au serveur | Conseil définitif | Recherche finie |
|---|---|---|---|
| Long trajet | 16 → 2 | 88 → 73 s | 125 → 108 s |
| Paris → Rouen | 9 → 0 | 25 → 15 s | 73 → 63 s |
| Valence → Gap | 1 → 0 | 12 → 11 s | 35 → 35 s |

- **Même conseil à la fin** sur sept trajets de contrôle sur dix, à 1 € et 2 min près. Sur les trois autres, l'ancienne version classait encore des prix estimés (jusqu'à plus de la moitié des pistes d'un long trajet) ; la nouvelle n'a plus que des prix exacts.
- **Deux pièges** : par endroits, le serveur suivait un chemin parallèle à l'autoroute (129 km) et la disait gratuite, jusqu'à 13 € d'écart sur un ticket ; l'outil compare donc les numéros à ceux de l'IGN. Aux échangeurs, une bretelle longe l'autre autoroute : un numéro tenu moins de 2 km entre deux morceaux d'une même route prend le sien (`lisser`).
- **Au passage** (`cost.js` `refsExactes`) : un tronçon sans numéro garde celui que portent la plupart de ses arêtes, même s'il commence par une bretelle ; une nationale de 55 km restait sans nom.

### Le bon conseil arrive plus tôt : **3.78.0 (26 décembre 2026)**
- **La demande** : aller plus vite, en regardant surtout l'ordre des étapes.
- **Où passe le temps** : le serveur répond en 0,3 à 0,9 s ; la recherche attend surtout son tour (un départ par seconde). Seul l'ordre des demandes peut avancer le conseil.
- **Le nouvel ordre** (`recherche.js`, `app.js`) :
  - six réglages au début au lieu de dix ; les quatre autres, qui redonnent une route connue 59 fois sur 80, passent dans l'exploration, après les écarts et les doubles bascules. S'ils apportent une route, les pistes qu'elle ouvre sont ajoutées à la fin (`complement`) ;
  - les sorties-rentrées une seule fois, à la fin, vérifiées en une requête au lieu de deux (même tracé et même temps, vérifié sur trois vrais cas) ;
  - pendant l'exploration, seuls les péages des quatre pastilles sont lus ; les autres à la fin ;
  - les deux demandes suivantes déjà dans la file pendant un calcul (`prendreAvance`), un recollage tous les 6 morceaux au lieu de 12, un départ par 1,0 s au lieu de 1,1. Le trafic part avec l'exploration.
- **Mesuré** (téléphone ralenti quatre fois, réponses rejouées avec leur attente, sans trafic) :

| Trajet | Conseil définitif | Recherche finie |
|---|---|---|
| Long trajet (120 requêtes) | 110 → 87 s | 141 → 124 s |
| Paris → Rouen | 34 → 25 s | 74 → 73 s |
| Valence → Gap | 15 → 12 s | 44 → 35 s |

- **Sur 30 trajets** : le résultat final reste le même, à 0,60 € près, avec un gain de 1,80 € sur un trajet. Les quatre pastilles sont justes à la 22ᵉ requête en moyenne au lieu de la 25ᵉ. Une perte : sur un long trajet, elles le sont à la 103ᵉ au lieu de la 90ᵉ.
- **Leçon** : sur les 20 trajets du banc, mettre les quatre réglages tout à la fin semblait le mieux ; sur dix autres, l'un d'eux apportait la bonne route à la toute dernière requête. Changer un ordre se juge aussi hors du banc.
- **Essayé, écarté** : lire seulement les péages des pastilles ou de l'escalier avant l'exploration (Pressé juste 40 s plus tard) ; ranger l'exploration au potentiel, au plus direct, au moins coûteux, à tour de rôle (jamais mieux).
- **« Ma position »** (`trajets.js` `departConnu`) : par la cible ou par un trajet récent, le GPS bougeait de quelques mètres et toute la recherche repartait. Un départ connu est repris à 1 km près dès 50 km de trajet, à 2 % du trajet en dessous, à 150 m au moins : aucune requête le lendemain, au lieu de 35 sur Valence → Gap. Maps part toujours du téléphone.
- **Ce que vaut l'exploration, en 30 trajets** : 20 ont déjà leurs quatre pastilles justes avant elle ; pour les dix autres, elle vaut 1 à 15 € (temps compris). Après 50 requêtes, 29 sur 30 sont justes ; le dernier y gagne 2 € à la 85ᵉ. S'arrêter « quand plus rien ne change » marche mal : après 18 requêtes calmes, cinq trajets perdent encore, jusqu'à 15 €.

### Contrôle général : relancer donne le même conseil : **3.77.1 (25 décembre 2026)**
- **La demande** : prendre du recul ; bugs, performance, interface, code mort.
- **Le bug** : la même recherche, relancée dans la même page, changeait de conseil (Équilibré : 100 €, puis 108 € par une autre route). L'exploration recolle les morceaux reçus toutes les douze réponses ; chaque jet retirait les trajets du précédent, sauf ceux dont les péages étaient déjà lus. La première fois, la lecture arrivait trop tard et un bon trajet se perdait ; la seconde, tout était en mémoire et il restait.
- **La règle** (`recherche.js` `recollage`) : les trajets de chaque jet restent. Le tri datait d'avant la 3.67.0, quand un premier jet pouvait bloquer sa version améliorée ; ce n'est plus le cas. `garder`, `choisi` et `provisoire` disparaissent avec lui.
- **Le palier du milieu ne tient plus à 55 centimes** : Radin trouvait un trajet à peine moins cher, et Équilibré sautait de 106 à 84 €. À moins d'une marche (2 €) de Radin, c'est le même palier. La limite notée en 3.77.0 est levée.
- **Les aires, à l'échelle du trajet** : attendre 95 min au lieu de 99 faisait payer 1 € et 4 min. Il faut maintenant un dixième d'attente en moins, en plus des 3 min.
- **Mesuré** : le long trajet de l'auteur, relancé trois fois dans chaque sens avec le trafic, garde ses quatre pastilles (à 0,60 € et 2 min près). Son Pressé gagne au passage un trajet à +8 min pour −22 €, au lieu de +14 min pour −24 €. Banc : 0 à 48 trajets de plus, jusqu'à −2,90 € (Montpellier → Grenoble), jamais plus de 0,20 € perdu, même temps de calcul.
- **Performance** : rien n'a ralenti depuis la 3.72.1 (téléphone ralenti quatre fois : 33 s pour rejouer une longue recherche, avant comme après). Au doigt : 60 images par seconde sur la carte et la liste, 0,1 à 0,4 s pour une pastille ou la feuille de route. Mémoire stable après quatre recherches.
- **Interface** : contraste, textes coupés et taille des boutons contrôlés à la machine, sept écrans, clair et sombre : aucun défaut de contraste. Corrigés : une virgule en début de ligne dans la feuille de route, « Carburant » coupé et le total sans son signe égal dans la méthode sur téléphone, « 1 h » coupé en deux dans le tableau des détours, une phrase en double sous la clé TomTom.
- **Code mort** : un import, trois règles CSS, trois réglages de la recherche. Les fonctions jamais appelées pendant 900 gestes au hasard ont toutes un usage vérifié.

### Équilibré, le palier du milieu : **3.77.0 (25 décembre 2026)**
- **La demande** : l'auteur est déçu quand Équilibré, Radin et Max ne font qu'une pastille.
- **La règle** (`cost.js` `entreDeux`) : quand Équilibré tombe sur le trajet de Radin, il prend la marche entre Pressé et Radin qui passe le plus loin sous la droite qui les joint. Aucune sous cette droite : les pastilles restent ensemble.
- **Sur un long trajet de l'auteur** : 121 €, 89 €, 89 €, 89 € devient 121 €, 107 €, 89 €, 89 €. Équilibré étant la pastille de départ, le conseil par défaut y coûte 18 € de plus pour 29 min de moins : dit avant, accepté.
- **Banc** : un trajet change sur vingt (Toulouse → Lyon, Équilibré : 105 → 108 €, 13 min de moins). Trois autres gardent leurs quatre pastilles réunies : rien d'autre à proposer.
- **Les aires n'y comptent pas** : à 3 € près, elles menaient à 110 € par une autre route, 4 min de plus, au lieu du palier à 107 €, celui que l'auteur a validé.
- **Limite connue** : dès que Radin trouve un trajet un peu moins cher que celui d'Équilibré, la règle ne joue plus, et Équilibré retourne au bout de son détour.

### Une vraie aire : **3.76.1 (25 décembre 2026)**
- **La décision** : seule une vraie aire compte comme un arrêt, d'autoroute ou de voie express ; ni station de village, ni halte.
- **Le défaut** : l'IGN range sous « Aire de repos ou de service » 108 haltes de départementale (un parking au bord d'un rond-point, par exemple). Sur un long trajet de l'auteur, l'une d'elles coupait en deux un trou de 135 km : la route paraissait bien pourvue.
- **La règle** (`outils/aires.mjs` `vraieAire`) : une aire de service compte partout ; une aire de repos, à 300 m au plus d'une route « Type autoroutier », ou d'une route à deux chaussées d'un bout à l'autre du carré relu. 1 321 aires au lieu de 1 429.
- **Banc** : aucun conseil ne change sur les 20 trajets.

### Carte : les villes, avec leur route : **3.76.0 (25 décembre 2026)**
- **La demande** : l'auteur ne situe pas une route à son seul numéro. Il veut les villes et les routes ensemble, dans leur couleur de panneau.
- **Les étiquettes** : « A13 Vernon », « D93 Die » ; sans place, la ville seule. Quatre grandes villes d'abord, puis un bourg au milieu de chaque trou de plus d'un cinquième du trajet, sept noms au plus (`etapes.js` `villesCarte`). La route est celle qui fait le plus de km à la hauteur de la ville, pas le bout de rocade. En zoomant, les noms qui manquaient de place reviennent.
- **Les bourgs** : `bourgs-data.js` (1 855 noms, 25 Ko compressés, chargés au premier trajet), généré par `outils/villes.mjs --bourgs` : 1 000 habitants et plus, aucune commune plus peuplée à 8 km. Les banlieues sortent d'elles-mêmes.
- **Une métropole se contourne de loin** : 10 km de rayon au lieu de 5 à partir de 100 000 habitants. Sinon, la carte nommait la banlieue traversée.
- **Retirés** : les repères « Sortie 24, D960 → Cholet » et leur code (`etapes`, `libelle`, `grandsTroncons`, `exNationales`, `villesDePassage`). Les sorties et les directions sont dans la feuille de route.
- **Conseil stable, suite de la 3.75.1** : le trafic arrive en dernier et rebat le classement ; les trajets qui y entraient alors n'avaient ni vrais péages ni sorties-rentrées. Les finitions repassent après lui (`finirApresTrafic`). Le cas de l'auteur : 15 ou 19 sorties-rentrées selon l'essai avant, 19 à chaque essai après.
- **Ordre des pastilles** : sur Paris → Rouen, Équilibré coûtait 1 € de plus que Pressé pour le même temps (les aires départageaient l'une et pas l'autre). Une pastille ni plus rapide ni moins chère que la précédente prend son trajet. Banc : aucun autre changement.
- **Pressé moins strict, mesuré, non retenu à ce stade** : avec une cassure à 3 au lieu de 2, deux trajets du banc sur vingt changent (Lille → Marseille : −6 € pour +10 min ; Pau → Perpignan : −3 € pour +9 min, dès 2,5). Sur le cas de l'auteur, il saute la marche du milieu et va jusqu'au bout : deux marches qui rapportent autant par minute se prennent ensemble ou pas du tout.

### Deux routes différentes ne se cachent plus : **3.75.1 (25 décembre 2026)**
- **Le constat** (captures de l'auteur) : la même recherche, relancée, ne conseille pas la même route. Rejouée ici, la route attendue manquait selon les essais.
- **La cause** : le dernier tri des doublons (`cost.js` `sansJumeaux`) ne comparait que les km, la durée et les km payants, à 1 % près. Deux routes à des dizaines de km l'une de l'autre, de même longueur, passaient pour la même ; la moins bonne sortait, sans que son temps avec trafic soit demandé. Sans effet tant que seule la meilleure pouvait être conseillée ; gênant depuis que les aires départagent (3.73.0 et suivantes).
- **La règle** (`memeRoute`) : sept points de l'une passent à 3 km au plus de l'autre, sinon les deux restent. Repères comparés face à face d'abord, le tracé seulement dans le doute : le premier essai bloquait jusqu'à 1,6 s sur 646 trajets, 0,4 s maintenant, avec les mêmes routes gardées sur les 20 trajets du banc. Réponse mémorisée par paire de tracés.
- **Mesuré** : le cas de l'auteur donne le même conseil à chaque essai. Banc : aucune recommandation ne change, 0 à 9 vraies routes de plus en lice (Nantes → Strasbourg : 79 au lieu de 70).
- **Prix affichés** : le réglage « Favoriser l'autoroute » compare les euros arrondis, ceux qu'on lit (118 et 121 € : 3 €). Rien ne change au banc à 3 €, un trajet à 2 €, trois à 5 €.
- **Feuille de route** : le péage se lit avant les routes qui le suivent (« péage X, puis D1 » et non « puis D1, péage X »).
- **Limite connue** : pendant la recherche (`recherche.js` `ajouter`), deux routes de même longueur aux mêmes gares (ou sans péage) se remplacent encore si l'une fait mieux en prix et en temps.

### Une aire le plus souvent possible, et un réglage : **3.75.0 (25 décembre 2026)**
- **La demande** (auteur) : dans le premier quart du trajet, l'absence d'aire ne gêne pas ; ensuite, il en faut le plus souvent possible. Et le prix accepté pour cela dépend des gens : un réglage, de 0 (désactivé) à 5 €.
- **La mesure** (`aires.js` `attente`) : si l'on veut s'arrêter à un moment au hasard, combien de minutes avant la prochaine aire, en moyenne. Elle remplace le nombre d'aires de la 3.74.0, qui comptait autant des aires groupées que des aires régulières. Le début ne compte pas : premier quart du trajet, une heure au moins. Temps sans trafic, pour que la recommandation ne bouge pas avec lui.
- **La règle** (`cost.js` `versAires`) : au moins 3 min d'attente de moins (`MOINS_ATTENTE`). Le réglage « Favoriser l'autoroute » (`PRES`, 3 € par défaut) remplace « 3 %, 5 € au plus » : ce qui est écrit est ce qui est fait.
- **Mesuré** : le cas de l'auteur s'inverse encore. Après le premier quart, 14 aires contre 12, mais 25 km d'attente contre 17 : la dernière heure du premier trajet n'en a aucune. Réglé sur 1 €, il garde le premier trajet ; dès 2 €, il passe au second. Banc de 20 trajets, le réglage change la recommandation de 3 trajets au plus : Limoges → Bourges dès 1 € (0,40 €, 32 min d'attente au lieu de 36), Dijon → Nice en Radin dès 3 € (2,20 €, 64 min au lieu de 104, 4 min plus rapide), Brest → Bordeaux en Radin dès 4 €.

### Match nul : le trajet avec le plus d'aires : **3.74.0 (25 décembre 2026)**
- **La demande** (auteur) : ce qui compte, c'est de pouvoir s'arrêter ; une aire de voie express vaut une aire d'autoroute. La règle de la 3.73.0 (part d'autoroute), en ligne une heure, est **remplacée**, pas complétée.
- **La règle** (`cost.js` `versAires`) : même match (3 %, 5 € au plus, 5 min de plus au maximum, pas 20 km de petites routes de plus) ; le trajet qui a au moins deux aires de plus gagne. Une aire d'écart ne compte pas : le meilleur prix décide.
- **Les aires** (`outils/aires.mjs`, `aires-data.js`, 20 Ko, chargé au premier résultat) : BD TOPO de l'IGN, 1 429 en métropole. `aires.js` garde celles à 250 m au plus du tracé (au-delà de 200 m, il n'y en a presque plus) et du côté droit, celui où l'on roule ; deux aires à moins de 1 km font un seul arrêt.
- **Une aire pour les deux sens** : l'A89 et l'A75 en ont souvent une seule, avec un pont ; à gauche, elle était oubliée. L'outil suit les bretelles à rebours depuis l'intérieur du contour de l'aire : 172 sont dans ce cas. Premier essai trop large (954) : un rayon de 150 m attrapait les voies de l'aire d'en face.
- **Mesuré** : le cas de l'auteur s'inverse par rapport à la 3.73.0, 19 arrêts contre 15, la voie express et une autoroute bien équipée l'emportent sur la plus grande part d'autoroute. Banc de 20 trajets, par rapport à la 3.72.1 : deux recommandations changent, Lille → Marseille en Pressé (73 aires au lieu de 58, −0,30 €, +3 min) et Bordeaux → Clermont-Ferrand en Équilibré (−1,90 €, +2 min : l'ancienne règle payait un peu plus d'autoroute pour une seule aire).

### Match nul : la plus grande part d'autoroute : **3.73.0 (25 décembre 2026)**
- **Le constat** (essai de l'auteur) : deux longs trajets à 3 € et 2 min près ; relancée quatre minutes plus tard, la recherche avait changé d'avis. La règle de l'autoroute (3.49.0) ne départageait pas : elle lisait `hwKm`, qui comptait 55 km de voie express comme de l'autoroute, et ne regardait que les trajets plus rapides.
- **La règle** (choix de l'auteur) : à prix presque égal (3 %, 5 € au plus) et à 5 min de plus au maximum, la plus grande **part** de vraie autoroute l'emporte, avec 5 points d'avance au moins (`PART_AUTOROUTE`, `autorouteKm`). La part ne dépend pas du trafic : la recommandation ne bascule plus pour une minute.
- **Garde-fou** : jamais au prix de 20 km de petites routes de plus. L'auteur vise deux choses, des aires où s'arrêter et moins d'accidents : la voie express (chaussées séparées) est proche de l'autoroute pour la seconde, pas pour la première ; la petite route perd sur les deux. Mortalité 2025 : 1,3 tué par milliard de km sur autoroute, 7,3 en moyenne ailleurs ([ONISR](https://www.onisr.securite-routiere.gouv.fr/sites/default/files/2026-09/Bilan%20SR%202025_Publication_14.09.2026.pdf), lu dans un extrait).
- **Mesuré** : le cas de l'auteur, rejoué, choisit le trajet à 50 % d'autoroute au lieu de 37 %, pour 1,60 € et 1 min. Sur les 20 trajets du banc, en Pressé, Équilibré et Radin : aucune recommandation ne change.

### Pas d'étape près de l'arrivée : **3.72.1 (25 décembre 2026)**
- **Le constat** (captures de l'auteur) : une des étapes du lien Maps tombait à 3 ou 4 km de l'arrivée, dans la ville, pour une rue de différence. Sept trajets sur sept en recevaient une.
- **La règle** (`mixtes.js` `horsBouts`) : à moins de 8 km du départ ou de l'arrivée (un dixième d'un court trajet), le GPS choisit ses rues. Vaut pour les trois étapes de départ et pour celles ajoutées. À 5 km, il en restait deux.
- **Station du plein** : les étapes ajoutées se cherchent sans elle ; la choisir l'ajoute au lien tout de suite, sans nouvelle question à TomTom et sans en retirer une.

### Maps suit mieux la route : **3.72.0 (25 décembre 2026)**
- **Le constat** : Maps refait sa route entre les étapes du lien. Avec trois, un long trajet qui ne prend l'autoroute que par morceaux partait ailleurs sur 76 km (15 % de la route) : « éviter les péages » ne s'applique pas, et trois points ne suffisent pas. Les trajets tout autoroute ou sans péage étaient suivis à 94 % et plus.
- **La règle** (`suivi-maps.js`) : la recherche finie, l'appli demande à TomTom sa route avec les étapes du lien, repère le plus long morceau non suivi (à plus de 100 m), y pose une étape au milieu, et recommence jusqu'à 3 km d'écart au plus ou neuf étapes. Une étape qui rallonge (demi-tour sur l'autre chaussée) n'est pas gardée. Neuf étapes d'office : écarté, chacune s'annonce en route.
- **Mesuré** sur quatre trajets d'environ 440 km, km non suivis avant et après :

| Trajet | 3 étapes | Après |
|---|---|---|
| Autoroute par morceaux | 63 km | 0 km, 6 étapes |
| Sans péage | 27 km | 0 km, 5 étapes |
| Autoroute et départementales | 12 km | 2 km, 4 étapes |
| Rocade et départementales | 9 km | 0 km, 5 étapes |

- **Ce que ça coûte** : 1 à 4 calculs TomTom et une seconde environ par trajet mis en tête, dans le budget de 40 par recherche. Bouton touché avant la fin, ou sans clé : trois étapes, comme avant.
- **Vérifié dans Google Maps** par l'auteur : six étapes acceptées dans l'appli Android, à 1 km près. Dans un navigateur mobile, Google n'en promet que trois.
- **Waze** : écarté par l'auteur, son lien n'accepte que la destination ; il prendrait sa propre route.

### Contrôle dans le moteur de Safari : **3.71.3 (25 décembre 2026)**
- **Première relecture dans WebKit** (WebKitGTK 2.52, cadre de 393 × 660 px, la taille d'un iPhone courant) : accueil, réglages, lien ouvert ou collé, recherche rejouée, feuille de route, « Modifier ». Aucune erreur, rien ne dépasse, aucun champ sous 16 px (iOS zoomerait), aucun bouton trop petit. Seul défaut : les pictogrammes des astuces n'étaient pas alignés quand « Sortie-rentrée » passe à la ligne, corrigé.
- **iOS 17.5 au moins** : les couleurs passent par `light-dark()`, sans repli. Un iPhone X ou plus ancien (bloqué à iOS 16) les perdrait.
- **Données sur iPhone** : Safari efface celles d'un site après sept jours d'usage sans y revenir ; l'appli ajoutée à l'écran d'accueil a les siennes, à part. La clé s'y met en collant le lien (3.71.0).
- Non vu ici : les barres de Safari, le clavier, le partage et la veille d'un vrai iPhone.

### Un lien pour la clé et la voiture : **3.71.0 (25 décembre 2026)**
- **« Copier clé et voiture »** (demande de l'auteur, qui efface souvent ses données pour essayer une version), à côté de « Partager la clé » : un lien privé à garder pour soi. Ouvert sur un appareil neuf, il remet la clé et la voiture (nom, gabarit, énergie, consommations, usure). « Partager la clé » reste sans voiture : un proche a la sienne.
- **Un lien se colle aussi à la place de la clé** : l'appli installée n'a pas de barre d'adresse, et un lien peut s'ouvrir dans un onglet privé.
- Une voiture du même nom déjà au garage n'est pas modifiée. Tout ce qui arrive par le lien est contrôlé (`voitureDuLien`). Le détail de l'assistant usure n'y est pas, seulement son total.
- **3.71.2** : un lien `#voiture=…` sans clé est accepté ; la clé déjà sur l'appareil est conservée.
- **3.71.1** : « Statistiques anonymes » touchait le trait du dessus ; espacé comme les autres lignes.
- **« Compacte turbo 115 ch » parmi les véhicules proposés** : neuf types, « Autre » sur sa propre ligne. La reprise de la 3.69.1 (type rendu une fois) n'a plus d'objet, retirée.

### Notes en une ligne, tout supprimer : **3.70.1 (25 décembre 2026)**
- **Notes de version** (demande de l'auteur) : une idée, 46 caractères au plus, une ligne sur téléphone. Elles étaient passées de 53 caractères en moyenne (version 1) à 132 (version 3). 231 notes réécrites, 24 900 → 9 300 caractères ; les textes d'avant restent dans l'historique de git. Un test refuse une note plus longue.
- **« Supprimer toutes les données »**, sous « Vider le cache » : véhicules, favoris, tirelire, réglages, clé de trafic, réponses gardées, après confirmation ; la page repart comme à la première visite. Seules les clés de l'appli partent : l'adresse du site est commune à d'autres pages.

### Compteurs anonymes branchés : **3.70.0 (25 décembre 2026)**
- Compte GoatCounter créé par l'auteur ; son nom est dans `COMPTEUR` (`mesure.js`), public par nature. Le reste du code date de la 3.69.0.
- **Dit et refusable** : une ligne dans les réglages, coupée d'un geste, et une mention dans les sources. Le refus du navigateur vaut refus : l'interrupteur est alors éteint et figé. C'est le cas d'office en navigation privée dans Firefox.
- **Ce qui part**, relevé dans la page : le nom de l'événement, un détail court, la version. Le navigateur ajoute l'adresse du site, sans le trajet ni la clé de trafic.

### Signaler un problème, et des compteurs prêts mais éteints : **3.69.0 (25 décembre 2026)**
- **« Signaler un problème »**, dans les réglages : un message tout prêt (version, écran, état de la recherche, véhicule type et énergie, trois dernières erreurs), à envoyer par l'appli de son choix. Ni compte à créer, ni adresse publiée. Sans partage possible, il se copie. Aucun lieu, aucun trajet, aucun nom de véhicule.
- **Compteurs anonymes** (`mesure.js`) : ouverture, recherche, recherche ratée, « Maps » (avec la pastille), feuille de route, signalement, erreur (son endroit dans le code, jamais son texte). Une liste fermée : un autre nom ne part pas.
- **Éteints** tant que `COMPTEUR` est vide : rien n'est envoyé, le réglage reste caché. Une fois branchés : « Statistiques anonymes » dans les réglages pour refuser ; le refus du navigateur (GPC, « ne pas me suivre ») compte aussi.
- Contrôlé sur un faux site : éteint et refusé, aucun envoi ; branché, six événements, aucun lieu.
- **Documentation lue** ([pixel](https://www.goatcounter.com/help/pixel), [vie privée](https://www.goatcounter.com/help/privacy), [sessions](https://www.goatcounter.com/help/sessions)) : mêmes paramètres et même envoi que le script officiel, sans le charger. Ni cookie, ni adresse IP gardée. Un même événement compte une fois par visiteur et par tranche de 8 h : on lit des personnes, pas des clics. Les essais automatiques ne comptent pas.
- **3.69.1** : le rangement de la 3.68.0 sortait du garage « Compacte turbo 115 ch », utilisé avant que l'appli ne note les derniers véhicules, et absent des huit types proposés. Un type qu'on ne peut plus ajouter reste désormais ; aux garages déjà rangés, il est rendu une fois (`lesSiens`).

### Mon garage : **3.68.0 (25 décembre 2026)**
- **Première ouverture : « Quel véhicule ? »** (demande de l'auteur), dans la page, sous le trajet et les astuces. Huit véhicules types, chacun avec sa motorisation courante, et « Autre ». Un toucher, il entre au garage avec ses chiffres moyens. « Comparer » sans véhicule montre la question au lieu de chercher.
- **Ensuite, seulement les siens** : une ligne par véhicule (conso, usure), trois au plus puis « Voir les autres ». Le crayon ouvre la fiche sur place ; « Ajouter » rouvre les types. Celui qui sert est en tête à l'ouverture.
- **SUV diesel** ajouté au catalogue : les chiffres du SUV essence, au rapport des deux compactes.
- **Garages d'avant repris** : véhicules créés ou réglés, celui qui sert, ceux déjà utilisés. Les types jamais touchés s'en vont.
- **Retirés** : la fenêtre « Tous les véhicules », le prix du trajet avec chacun, « Remettre les véhicules types », et le véhicule dans les réglages des résultats (retour de l'auteur : inutile au milieu d'une recherche). On en change par « Modifier ».
- **3.68.1** : « Compacte ou berline » coupé dans la fiche, à côté de l'énergie ; corrigé.
- **Test ajouté** : chaque module se lit sans faute de syntaxe. Une faute dans `app.js` donnait une page muette sans faire échouer un seul test.

### Le prix du carburant quitte le véhicule : **3.67.7 (25 décembre 2026)**
- **« Prix des carburants » dans les réglages** (demande de l'auteur) : six prix, un par énergie. Celui du jour autour du départ, sauf saisie ; champ vidé ou « Prix du jour », on y revient.
- Avant, un seul interrupteur valait pour toutes les énergies : saisir le prix du kWh coupait aussi le prix du jour de l'essence. Les prix saisis en mode manuel sont repris.
- **Prix de repli** : E85 (0,95 €/L) et GPL (1,10) n'en avaient pas, et comptaient au prix de l'essence quand le service ne répondait pas.
- Le véhicule ne garde que son **énergie**, à côté du gabarit.

### Des litres, pas des euros, sous la consommation : **3.67.6 (25 décembre 2026)**
- **Le coût de 100 km sous chaque consommation** et sa légende sont retirés (retour de l'auteur : trop d'information, et elle change avec le prix du jour).
- **Pompe** : une mesure refusée par le serveur (« 429 », vu en l'essayant en ligne) faisait perdre la meilleure station. Elle est redemandée une fois.

### Le détour jusqu'à la pompe, les astuces à part, un démarrage plus solide : **3.67.5 (25 décembre 2026)**
Question de l'auteur sur le plein : « est-ce que ça indique le détour ? » Non : il était déduit du gain, mais estimé à vol d'oiseau, et les minutes n'étaient pas montrées.

- **Mesure** sur onze stations, le long de sept trajets : les kilomètres estimés tenaient (0,5 km d'écart en moyenne, 2,2 au pire), les minutes n'étaient pas prévisibles, de 0 à 8. Un arrêt proposé coûtait 12 min pour 0,50 €.
- **Le vrai détour** (`detourPar`) : une requête par station (tableau des temps de Valhalla), entre 3 km avant et 3 km après, moins la route directe. La station se rejoint par une vraie rue : visée sur son parking, le calcul y roulait à 8 km/h (5,8 min au lieu de 1,4).
- **Une station ne se montre que si elle vaut son détour**, au seuil de radinerie réglé, comme un trajet. Écartée, elle laisse sa place à une voisine ; cinq mesures au plus par trajet. L'écran dit « −3 € pour +5 min », ou « −2 € sur la route ».
- **Astuces** (À 110, Sortie-rentrée, Pro) dans leur propre carte, au-dessus de « Véhicule » : elles tiennent au trajet (demande de l'auteur).
- **Conso, prix et usure** avec le véhicule : le résumé et « Régler » quittent « Réglages », qui ne garde que le trafic, le seuil de radinerie, les jours de travail et le cache (demande de l'auteur).
- **« Comparer » reste à l'écran** : avec une heure de départ, des favoris et un trajet à noter, il passait sous le bord en 1031 × 689.
- **Réseau faible** : un seul fichier manquant empêchait l'appli de démarrer, sans un mot (vu en l'essayant en ligne : un « 503 » passager). Le service worker réessaie une fois, la page se recharge une fois, puis dit « Réseau trop faible » avec un bouton. Cinq fichiers, première visite et suivantes : 20 cas sur 20 bloqués avant ; après, 10 rattrapés (le fichier manque une fois) et 8 annoncés (il manque pour de bon). Restent les grilles de péage jamais reçues : le tarif au km sert, sans le dire. Piège évité : dans Firefox, quitter la page interrompt aussi ses fichiers, et la relance y ramenait de force.
- **Grilles de péage** : si elles n'arrivent pas, elles sont redemandées ; avant, le tarif au km restait jusqu'à la fermeture, sans le dire.
- **Plus léger** : décor de Noël retiré (bonnet, traîneau, neige : demande de l'auteur), notes de version chargées à la demande (12 Ko sur 324).

### Le véhicule quitte le résultat : **3.67.4 (25 décembre 2026)**
Retour de l'auteur sur la 3.67.0 : changer de véhicule au milieu d'une recherche alourdit l'interface et ne sert pas.

- La puce à droite du prix est retirée. Le véhicule se choisit à l'accueil, ou dans les réglages, comme avant la 3.67.0.
- L'écart d'un trajet choisi à la main (« −27 € pour +25 min ») retrouve sa place sur la ligne du prix. La puce l'avait repoussé dessous : une ligne de moins.

### Directions déduites, plus souvent justes : **3.67.3 (25 décembre 2026)**
La carte ne connaît le panneau que d'une étape sur trois. Pour les autres, la feuille de route écrivait la ville suivante, en pointillés, sans qu'on sache si elle tombait juste.

**La mesure.** Sur les 20 trajets du banc, on cache un panneau connu, on laisse l'appli deviner, on compare.

| Où | Avant | Maintenant |
|---|---|---|
| Toutes les routes | 54 % | **67 %** |
| Autoroutes | 59 % | **75 %** |

Trois sources s'ajoutent, dans cet ordre (`etapes.js`) :
1. **Le panneau qu'un autre trajet a lu** sur la même route, dans le même sens (`routesLues`). Juste à 84 %, et compté comme un vrai panneau. On vérifie qu'on passe devant, puis 1,5 km plus loin : une bretelle porte souvent les deux sens.
2. **Le cap de l'autoroute** (`capAuto`) : la ville que ses panneaux nomment le plus dans ce sens, ou l'arrivée s'ils l'annoncent. « A6 → Lyon », plus « A6 → Autun ». La table (`caps-data.js`, 103 autoroutes, 6 ko) vient des panneaux déjà reçus par les outils (banc et essais), sans une requête de plus (`outils/caps.mjs`).
3. **La ville où mène une route ordinaire** au-delà de l'étape (`mene`) : « N88 → Le Puy-en-Velay », plus « N88 → Lyon ». 22 directions gagnées, 3 perdues.

- **Contrôle croisé** : la table est tirée d'une moitié des trajets et jugée sur l'autre. Sinon elle se noterait elle-même.
- Essayé, sans gain : la règle « où elle mène » sur les autoroutes (14 contre 10). Leurs panneaux annoncent un grand cap, pas la ville d'après.
- La table s'arrête à la frontière (`enFrance`) : l'A5 italienne n'annonce pas Troyes.
- « Cimetière », « Passage… », « Voie… », « Espace… », « S 41 » ne sont plus pris pour des villes. Avant un bac, sans panneau : « Jusqu'au bac ».
- Coût : 4 à 47 ms une fois par recherche, puis moins d'une milliseconde par feuille. Ni les prix ni les trajets ne changent.

### Bacs, Suisse et « Ma position » : **3.67.2 (25 décembre 2026)**
Suite de la chasse aux bugs de la nuit, sur des trajets que personne n'avait essayés : par un bac, vers une île, par un pays voisin, et des gestes faits au mauvais moment.

**1. Un bac était compté comme une route.** Carburant et usure sur l'eau, et le billet au tarif de l'autoroute (1 € au lieu de 25). `cost.js classe` a une quatrième classe, `bac` : ni carburant, ni usure, ni correction de temps, ni bouchons.

**2. Les autoroutes suisses se payaient au kilomètre**, au tarif français du même numéro (l'A1 suisse au prix de l'A1 de Lille). C'est une vignette : 43 €, entière, une seule fois. `suisse.js` : le contour du pays, et l'espace du numéro (« A1 » en Suisse, « A 1 » en France) pour les autoroutes qui longent la frontière.

| Trajet | Avant | Vrai prix |
|---|---|---|
| Médoc → Royan, par le bac | 9 € | **32 €** |
| Besançon → Annecy, le plus rapide | 67 € | **100 €** |
| Annecy → Mulhouse, recommandé | 80 €, par la Suisse | **97 €, par la France** (108 € par la Suisse) |

- **Prix des bacs** (`ouvrages.js BACS`) : estuaire de la Gironde selon la saison, Barcarin ; Seine et Loire, gratuits. Ailleurs, le billet n'est pas inventé : « 1 € + bac ».
- **« Déjà achetée »** retire la vignette, jusqu'au 31 janvier. Au quotidien, elle n'est pas comptée (elle vaut un an).
- **« Éviter »** (le bac) montre le meilleur trajet par la terre. Deux demandes de plus au serveur, seulement quand un bac est sur la route (`SANS_BAC`).
- **Un prix fixe ne se répartit pas au kilomètre** : le recollage cherche une seconde fois, sans bac ni autoroute suisse. Sans ça, les bonnes routes françaises étaient battues par des suisses, 43 € trop tôt. Même raison pour le premier tri (`prixFixes` dans `cost`).
- Carte : un bateau au milieu de la traversée. Feuille de route : le bac est une étape, « Jusqu'au bac » avant lui. Maps : jamais de point de passage en pleine eau.
- Banc de 20 trajets : 19 inchangés ; le vingtième (Besançon → Annecy) avait le mauvais prix.

**3. « Ma position » restait celle de la dernière fois.** L'appli rouverte ailleurs repartait de l'ancien endroit. La position est relue si elle a plus de 5 min ; à moins de 150 m, les réponses gardées servent encore.

**4. Une recherche en cours bloquait la suivante.** « Comparer » et les favoris restaient grisés 20 à 60 s. Une nouvelle recherche prend maintenant la place de l'ancienne, dès les premiers résultats.

**Et aussi** : départ et arrivée au même endroit, un message clair au lieu d'une erreur ; « Puis Ma position » ne s'écrit plus dans la feuille de route ; en Suisse, la direction vient des panneaux seulement (« A1 → Besançon » à 67 km de Besançon) ; prix d'été ou d'hiver relus quand la date de départ change.

### Tout le panneau, et aucun toucher perdu : **3.67.1 (25 décembre 2026)**
Quatre défauts trouvés en relisant la 3.67.0 **en ligne**, sur un trajet neuf (Toulouse → Albi, 1 h 05).

**1. L'appli ne lisait que le premier nom d'un panneau.** « Lavaur | Albi | Castres » donnait « A68 → Lavaur » sur la route d'Albi. Or 87 % des panneaux reçus en nomment plusieurs. Le tronçon garde maintenant tous les noms (`lieuxSigne`), et `nomsPanneau` les classe avec le trajet :

| Rang | Le nom choisi sur le panneau |
|---|---|
| 1 | L'arrivée : « Lavaur \| **Albi** \| Castres » |
| 2 | Une ville où l'on passe, et qui sert jusqu'au bout de l'étape ; la plus grande d'abord |
| 3 | Le premier nom, si c'est une ville plus loin dans ce sens |
| 4 | Une ville dépassée en chemin |
| 5 | Une autre ville dans ce sens, près de la route (loin d'elle, seulement si le premier nom est inconnu) |
| 6 | Le premier nom, même inconnu |

- Sur sept trajets (2 662 lignes de feuille) : **366 directions changées** (14 %), 853 lues sur un panneau au lieu de 714.
- **Sans panneau lu, sur l'autoroute** : une grande ville d'arrivée s'annonce de loin, au lieu d'une ville plus petite en chemin.
- **La carte dit comme la feuille.** Une étiquette prenait aussi le panneau de la petite route d'après : « N88 → Castres » en arrivant à Albi.
- Essayé et rejeté : la plus grande ville du panneau, sans regarder où elle est : elle est souvent au bout d'une autre autoroute.
- Les villes se cherchent par un index : 9 → 2 ms par feuille.

**2. Des touchers perdus pendant la recherche.** L'écran se redessine à chaque réponse : le bouton visé disparaissait entre l'appui et le relâchement. À la souris : **22 % de clics perdus** en 3.66.0, 8 % en 3.67.0, **0 sur 78** maintenant. Rien n'est redessiné sous un appui (`appuye`), et les prix de la fenêtre des véhicules s'écrivent sans refaire la liste. Au clavier, le bouton visé reste visé (`garderVise`).

**3. Deux étiquettes l'une sur l'autre.** La taille d'une étiquette, mesurée une fois puis gardée, l'était parfois pendant un mouvement de la carte : décalée pour toujours. Elle se mesure maintenant autour de son propre repère.

**4. Les noms du départ et de l'arrivée gênaient la carte.** Celui du nord-est passait sous les boutons de zoom ; posé d'office au-dessus de son point, il cachait la fin du trajet. `cadrerNoms` essaie chaque nom au-dessus, au-dessous ou à l'extérieur, lui donne juste la marge qu'il lui faut, et garde la combinaison qui montre le plus de trajet (un dixième caché vaut une carte d'un cinquième plus petite).

| Sur dix trajets | Avant | Après |
|---|---|---|
| Trajet caché par les deux noms, au pire | 8 % | 1 % |
| Taille du trajet, écran ouvert et plié | | **+9 à +10 %** (de 0 à +15 %) |

Au passage : la largeur d'un nom se calculait en 13 px pour un texte écrit en 14, il dépassait de l'écran de quelques pixels.

**Et aussi** : « Rien sous 40 min » s'affichait alors que Max gagnait 4 € en 30 min ; la pastille dit alors « Aucun détour rentable ». L'A6b a son cartouche rouge sur la carte.

**Contrôles** : 356 tests ; dix trajets relus avec le vrai serveur, puis hors ligne avec la version finale, aucun point suspect ; vrai Firefox ; page en ligne essayée de bout en bout avec les vrais serveurs (ouverte en 1 s, résultat définitif en 20 s, adresses en secours : Photon était en panne).

### La nuit de Noël : **3.67.0 (25 décembre 2026)**
**Une nuit de travail, sans l'auteur**, sur ses six objectifs : bugs, interface, résultat plus vite, nouvelles fonctions, profil, carte plus lisible.

**1. Nouvelles fonctions**

| Fonction | Règle | Code |
|---|---|---|
| **Changer de véhicule** | Trois tuiles à l'accueil, une puce à côté du prix ; la fenêtre donne le prix de **ce trajet** pour chaque véhicule | `garage.js`, `silhouettes.js`, `prixAvec` |
| **Ajouter un véhicule** | Trois questions : gabarit, carburant, moyenne de l'ordinateur de bord ; ville, route, autoroute et usure viennent d'un véhicule moyen du même type | `vehiculeMoyen`, `ramener` |
| **Favoris et récents** | Un toucher remplit et lance ; lieux déjà utilisés proposés dès le toucher du champ | `trajets.js` |
| **Le plein sur la route** | Trois stations au plus, à 1,5 km du trajet, ajoutées d'un toucher à Maps ; gain sur 40 L face au prix moyen, détour déduit | `stations.js` |
| **Carnet et tirelire** | « Maps » note le trajet ; l'heure d'arrivée passée, « fait ? » ; l'écart avec le plus rapide entre dans la tirelire. Durée, conso, péage réels à côté du prévu, véhicule recalé si on veut. Rien ne quitte le navigateur | `carnet.js` |
| **Noël** | Du 24 au 26 décembre : un traîneau à la place de la voiture, un bonnet sur la marque | `NOEL` |

- **Le plein rapporte peu** : 1 à 2 € sur les trajets essayés. Il évite surtout la station d'autoroute.
- **Les favoris étaient écartés** depuis le début ; l'auteur les a demandés le 24 décembre. Toujours pas de bouton aller-retour.

**2. Résultat plus vite**, sans une piste de moins

| Mesure | Avant | Après |
|---|---|---|
| Dernière pastille fixée (12 trajets, somme des numéros de requête) | 608 | 416 (−32 %) |
| Premier résultat, si on a hésité 1,5 s avant « Comparer » (serveur simulé) | 1 062 ms | 187 ms |
| Recherche déjà en mémoire | 4 957 ms | 3 082 ms |
| La même, processeur quatre fois plus lent | 23 106 ms | 13 603 ms |
| Recollages de Lille → Marseille | 3 600 ms | 1 742 ms |
| Première image quand le serveur de polices ne répond pas | 6,2 s | 0,6 s |

- **Ordre d'exploration** : les morceaux les plus prometteurs d'abord. Un trajet y perd (Avignon → Toulon, 35 → 51).
- **Avance silencieuse** (`prendreAvance`) : les deux lieux choisis, quatre itinéraires au plus partent sans attendre « Comparer ».
- **Itinéraires gardés sept jours** (`garde.js`) : un trajet déjà cherché ne redemande rien, même hors ligne. Prix 3 h, vent 1 h.
- **Trafic** : trois requêtes à la fois, et **15 min de vie** au plus. Avant, un trafic du matin servait encore le soir si l'appli était restée ouverte (choix du 12 décembre : à confirmer par l'auteur).
- **Affichage** : le classement suit chaque réponse, le dessin quatre fois par seconde au plus ; mises en page 4 313 → 314.

**3. Même recherche, même résultat**. Deux recherches identiques pouvaient différer de 3 à 5 € : de deux presque jumeaux (à 1 % près), le premier arrivé bloquait l'autre, même moins cher à une gare de péage près. Rien n'est plus retiré en route ; `sansJumeaux` les départage à la fin, au vrai prix. Quatre vitesses de réponse, quatre fois les mêmes pastilles.

Le recolleur garde son réseau d'un passage à l'autre, avec un tri plus fin (`PAS_MIN`, `PAS_EUR`) et deux avis sur le temps de chaque tronçon. Banc de 20 trajets, mêmes requêtes, 4 265 → 4 623 pistes. À durée égale (1 min près) :

| Trajet | Pistes | Le mieux | Le pire |
|---|---|---|---|
| Dijon → Nice | 373 → 411 | −4,53 € à +86 min | +0,59 € à +113 min |
| Bordeaux → Clermont | 226 → 239 | −4,49 € à +60 min | = |
| Toulouse → Lyon | 293 → 316 | −3,69 € à +41 min ; plus rapide de 0,9 min | = |
| Brest → Bordeaux | 337 → 366 | −2,71 € à +70 min ; plus rapide de 3,1 min | = |
| Lille → Marseille | 436 → 528 | −2,61 € à +125 min | = |
| Avignon → Toulon | 175 → 176 | −2,30 € à +19 min | +0,02 € |
| Montpellier → Grenoble | 122 → 142 | −1,53 € à +105 min | +0,10 € à +59 min |
| Les 13 autres | | de 0 à −2,82 € | +0,04 € |

Temps des trajets recollés, relus par le serveur (28) : 0,7 min d'écart en moyenne, de −2,0 à +2,0 (avant : jusqu'à +4,4). Essayé et rejeté : prendre le temps du trajet le plus proche de chaque tronçon, jusqu'à 5,9 min d'erreur.

**4. La carte**
- **Fond repeint** aux couleurs de l'appli (`fond.js`) : terre, eau, forêt et villes pâles, routes discrètes, un jeu pour le sombre. Une fois par image, à son arrivée. Navigateur qui brouille la lecture des images : retour au gris.
- **Le trajet choisi domine** : plus large, bordé d'une teinte de sa couleur, détaché par un halo ; les autres plus fins.
- **Étiquettes** : le numéro dans son cartouche ; « A10 par Tours » se pose devant Tours ; aucune ne cache plus d'un dixième du trajet (sinon le numéro seul, sinon rien) ; une ville n'est nommée qu'une fois.

**5. Bugs corrigés**

| Bug | Cause |
|---|---|
| Voyage pro : « Usure 6 € » au lieu de 28 (total juste) | L'arrondi de la 3.64.2 retirait de l'usure le péage remboursé, alors qu'il est hors du prix (`parts`, désormais testé) |
| Fond de carte effacé quand le téléphone passe du clair au sombre | Images redemandées au zoom exact de la carte (« 5.7 »), qui n'existe pas |
| Écran blanc quand le serveur de polices ne répond pas | Polices chez Google : servies par l'appli, plus aucune requête vers Google |
| Recherche sans fin quand le navigateur interdit le stockage | `garde.js` levait une erreur à la première lecture |
| Un lien de la carte quittait l'appli et perdait les résultats | Liens extérieurs ouverts à part (`tests/page.test.js`) |
| « NaN € » dans l'exemple de la méthode de calcul | Pas de péage dans l'exemple |
| Prix du carburant à la moyenne nationale après un changement de véhicule | Le lieu de départ n'était pas repris |
| Feuille de route : une autoroute au numéro de la nationale voisine, une direction à 110 km de la route, un hameau en dernière étape | `numeroVert` ne sert plus aux autoroutes ; une direction doit être approchée à moins de 60 km (`APPROCHE_KM`) |
| Noms coupés sur petit écran (véhicule, direction, « Sortie-rentrée ») | |

**Contrôles** : 352 tests ; un singe (gestes au hasard, réseau coupé, écran plié et déplié) sur 31 parties ; dix trajets relus, aucun point suspect ; vrai Firefox, clair et sombre ; passage de la 3.66.0 à la 3.67.0 et retour, réglages intacts.

### Pastilles jumelles, et « Le plus rapide » : **3.66.0 (24 décembre 2026)**
**Deux restes de la relecture**, tranchés par l'auteur.

- **Même prix et même temps à l'écran** (à l'euro et à la minute) : une seule pastille, avec le trajet de la première (`classerCrans`). Avant, deux pastilles « −23 €, +5 min » menaient à deux routes différentes. Le trajet écarté reste sur le graphique.
- **Aucun détour utile** : la pastille dit « Le plus rapide », plus « 0 €, +0 min » ; le même mot disparaît de la ligne du dessous.
- **Contrôle** : dix trajets relus, un seul change, celui des jumelles.

### Première relecture de dix trajets : **3.65.1 (24 décembre 2026)**
**Un outil** (dépôt privé, skill `relecture`) relit dix trajets variés : la machine contrôle chaque trajet qui s'ouvre, puis les captures se lisent à l'œil. Huit défauts, tous d'affichage : aucun prix ni choix changé.

| Défaut | Trouvé par | Cause |
|---|---|---|
| « M 6 », « M 7 »… sans numéro (17 km dans Lyon) | la machine | Seuls A, N et D étaient lus ; cartouche bleu clair ajouté (`--metropole`) |
| Une banlieue en direction, sur 100 km d'autoroute vers Paris | l'œil | Banlieue cherchée à 10 km ; 25 autour de Paris, et jamais celle de la ville qu'on quitte (`grandeVoisine`) |
| Un hameau, ou une ville à l'écart, pour plus de 100 km de départementale | la machine | Le panneau d'un carrefour : dès 80 km (250 sur autoroute), il faut une ville connue, à moins de 30 km du trajet (`sert`) |
| « Route de Quarante Sous » en direction | l'œil | Un nom de rue (`direction`) |
| Péages mal écrits (« Macon Sud », « Zi Nord ») | la machine, l'œil | Grilles en capitales, sans accents : `nomPeage` reprend ceux de la ville |
| « ≈ 7,36 € » | l'œil | Un péage estimé s'arrondit à l'euro |
| « D10 → A4-A26 » sur la carte | l'œil | L'étiquette passe aussi par `direction` |
| Arrivée cachée par l'attribution, écran plié | l'œil | Marge du bas de la carte : 40 → 60 px |

Banc de la recherche, deux trajets par Lyon : même résultat avant et après.

### À même prix, la grande route : **3.65.0 (24 décembre 2026)**
**Le cas** : l'appli quittait une nationale pour 40 km de départementales, 5 min plus rapides, au même prix. Choix de l'auteur : rester sur la grande route.

- **Règle** (`versGrande`) : au moins 20 km de petites routes de moins (ni autoroute, ni nationale), à 1 € près (`MEME_PRIX`), 5 min de plus au maximum. Entre plusieurs, le moins de petites routes, puis le meilleur prix compte tenu du temps.
- **Pas concernés** : Max (le moins cher), le quotidien, un détour choisi à la main, et le plus rapide quand rien d'autre n'est rentable.
- **Graphique** : le trajet écarté reste montré, en point creux.

| Pastille, 40 trajets | Changés | Prix | Temps | Petites routes |
|---|---|---|---|---|
| Pressé | 1 | −1,10 € | +5 min | −40 km |
| Équilibré | 2 | −3 € | +2 min | −128 km |
| Radin | 1 | −0,40 € | +4 min | −22 km |
| Max | 0 | | | |

**Au passage**, feuille de route : le panneau d'une petite sortie, lu à 62 km du début, passait pour la direction d'une étape de 154 km. Un panneau ne compte plus que s'il est lu dans le premier tiers de l'étape (`vu`).

### Route sans numéro, péage à 5 € : **3.64.2 (24 décembre 2026)**
**Une capture de l'auteur**, relue à sa demande. Écran reproduit au kilomètre près par une vraie recherche. Contrôle sur les 246 trajets de deux recherches :

| Défaut | Cause | Avant | Après |
|---|---|---|---|
| Une étape de 43 km sans numéro | Le serveur nomme « autoroute » une nationale qui la prolonge ; l'appli voyait la fin de l'autoroute (3.62.1), sans relire le numéro de la suite | 114 étapes | 0 |
| Péage à 5 € dans la barre, 4,20 € dans la feuille | Les arrondis du carburant et de l'usure se reportaient sur le péage, compté en dernier | 51 trajets | 0 |
| Bas du cadre coupé de quelques pixels | Avec sept étapes, il finissait à 690 px pour un écran de 689 | 690 px | 680 px |

- **Numéro** : chaque arête lue garde le sien (`segmentsTrace`, `n`) ; la suite d'une autoroute porte celui qui tient sur plus de la moitié de sa longueur (`refsExactes`).
- **Arrondi** (`parts`) : l'écart va à l'usure, une estimation ; le péage est un vrai prix.

### La direction suivante, dans la feuille de route : **3.64.1 (24 décembre 2026)**
**Le trou** : une étape de 230 km par une nationale ne nommait que la ville passée vers la moitié ; ensuite, plus de direction pendant une centaine de kilomètres. Accord de l'auteur : l'ajouter dans ce cas seulement.

- **Quand** : la ville du panneau est passée (à moins de 10 km), et il reste au moins 40 km et le quart de l'étape (`villePassee`).
- **Quoi** : la plus grande ville devant soi, de préférence une ville de 10 000 habitants qui serve jusqu'au bout de l'étape ; sinon la direction de l'étape d'après. Une banlieue laisse la place à sa grande ville : « Bordeaux », pas « Bègles » (`grandeVoisine`).
- **Où** : dans le texte gris, dans l'ordre de la route : « Puis Reims », « Puis N3, N4 vers Metz », « Puis Metz, N3 ».
- **Mesure** : 74 étapes sur 310 (47 trajets gardés) ont une direction de plus.

**Au passage** : un panneau lu était rejeté quand le trajet dépassait sa ville et finissait plus loin d'elle qu'au départ. Sept étapes y gagnent leur vrai panneau (109 lus au lieu de 102).

### Très bonne affaire, feuille de route dense : **3.64.0 (24 décembre 2026)**
**Trois retours de l'auteur**, captures à l'appui, sur un trajet de 8 h 26.

**1. Pressé refusait 59 € pour 44 min** : sa limite est de 30 min. Règle acceptée par l'auteur pour Pressé et Équilibré (`versAffaire`, `AFFAIRE`) : jusqu'à une fois et demie la limite, si chaque minute de plus rapporte au moins 1 €, et quatre fois le seuil (réglable). Pas au quotidien, où une minute coûte cher. Sur 40 trajets :

| Pastille | Trajets changés | Effet |
|---|---|---|
| Pressé | 1 | −28 € pour +10 min |
| Équilibré | 2 | −35 € pour +33 min en tout |
| Radin, Max | 0 | aucun |

La préférence pour l'autoroute passe après : elle garde deux choix de plus que l'essai fait avant accord (4 changés, −40 €). Au-delà de la moitié : écarté, Équilibré doublait presque son détour (55 € pour 53 min de plus).

**2. « Ça rentre pas sur un écran »** : la feuille de route passe de 546 à 275 px (écran plié, sept étapes).
- Une ligne par étape : route, panneau, détails, km ; le prix du péage à droite, sous les km. Les détails trop longs passent dessous.
- Départ et arrivée retirés : ils sont dans l'en-tête. On ne peut donc plus les toucher pour zoomer dessus ; la première et la dernière étape y mènent.
- À l'ouverture, l'appli défile juste assez pour la montrer entière.
- Lignes de 38 px, sous les 44 des boutons : le prix pour que sept étapes tiennent. Essayé par l'auteur sur son téléphone plié : elles se touchent bien.

**3. Les numéros de route passaient par-dessus la carte** en défilant, écran plié : leur niveau d'affichage (2) dépassait celui de la carte (1). `#list` est maintenant isolée : rien n'en sort.

### Noms de péage, repères de la carte : **3.63.1 (24 décembre 2026)**
Vu sur deux captures de l'auteur, sur un trajet de plus de 8 h.

- **Noms de péage** (`nomPeage`) : « Péage à La Folie-B » devient « Saint-Arnoult ». 36 noms de la grille étaient mal rendus : une route à la place du lieu (« Péage à A26 »), « Péage à Péage D'Hordain », « Fontenay » pour Fontenay-sur-Loing. Quatre abréviations ont leur nom en clair (`BARRIERES_NOMS`).
- **Repères de la carte** : étiquette au-dessus du point, le point devenait une ellipse noire, décalée de 14 px. La classe `haut` de l'étiquette était aussi celle de l'en-tête de la page. Classes renommées `et-haut`, `et-bas`, `et-gauche`.
- **« Rien sous 30 min »** au lieu de « Aucun détour rentable » : la phrase était fausse quand un détour très rentable existait juste au-delà de la limite.

### Bouton GPX retiré : **3.63.0 (24 décembre 2026)**
- **Demande de l'auteur** : « personne ne s'en servira ». Le 3 décembre, des utilisateurs disaient déjà que le GPX ne leur parlait pas.
- **Fait** : bouton, fonction `gpx()` et styles retirés, en tête et sur chaque trajet. « Feuille de route » et « Maps » font la même largeur (à 360 px, 158 px et 138 px : le texte de la première touchait les bords).
- **Ce qu'on perd** : le tracé exact. Maps recalcule sa route entre des points de passage ; la feuille de route sert à le vérifier.

### Barre bloquée à 100 %, Pressé plus net : **3.62.3 (24 décembre 2026)**
**Retour de l'auteur, captures à l'appui** : le 100 % reste affiché.

- **Cause : une boucle sans fin, avec une clé TomTom, depuis la 3.51.0 (22 décembre).** Chaque affichage lance `majTrafic`. Sans rien à recalculer, il se disait quand même « en cours », puis « fini » ; les pastilles, passées de provisoires à définitives, redemandaient un affichage. L'appli se redessinait 2 fois par seconde, sans fin, et gardait l'écran allumé.
- **Correction** : `majTrafic` ne démarre que s'il reste un trajet à recalculer (`resteTT`). Au repos : 0 affichage en 4 s, contre 9 ; la barre s'efface 1,75 s après la fin.
- **Pourquoi c'est passé** : les essais courants tournent sans trafic, et là, pas de boucle ; avec trafic, la barre figée était sur une capture, sans être relevée. L'outil d'essai compte maintenant les affichages au repos et prévient. Contrôlé aussi au quotidien (heure d'arrivée, « Partir maintenant ») et budget TomTom épuisé.
- **Pressé** (`versRentable`) : une marche peut en remplacer une autre pour 1,70 € de moins et 6 min de plus, une sortie-rentrée par exemple. Pressé ne voyait que la seconde. Il compare maintenant les deux et s'arrête à la première si la suite rapporte deux fois moins. 40 trajets : un seul change (−0,8 €, 3 min gagnées) ; les autres pastilles, jamais.
- **Économie** : son bloc garde la place du montant (« −17 € » laissait un bloc vert vide).

### Où finit l'autoroute : **3.62.1 (24 décembre 2026)**
**Une capture de l'auteur** montrait une nationale de 117 km et une autoroute au panneau blanc. Le serveur donne parfois 150 km en une seule manœuvre, sous le seul numéro européen : une voie express, puis l'autoroute.

- **Découpe** (`troncons`) : une route qui n'a qu'un numéro européen fait son propre tronçon ; elle allongeait la précédente.
- **Fin d'autoroute** (`refsExactes`) : 5 km lus hors autoroute, et la suite n'en porte plus le numéro ni la couleur.
- **Numéro français** : celui de la route du réseau vert (IGN) qui suit le tracé ; sinon, le numéro européen.
- **Départ** : une petite route de moins de 15 km entre dans l'étape suivante si celle-ci est au moins deux fois plus longue.

Sur un long trajet par l'ouest, dans les deux sens : autoroute de 94 km au lieu de 149, voie express de 55 km en vert. Prix et durées inchangés : ils viennent des manœuvres. 47 trajets relus, aucune anomalie de km ni de péage.

**3.62.2, sept étapes au plus** (choix de l'auteur) : la voie express séparée de l'autoroute repoussait une nationale en petit, son panneau avec. 6,6 étapes en moyenne sur les 47 trajets, contre 5,8.

### Heure de départ, directions en pointillés : **3.62.0 (24 décembre 2026)**
**Demandes de l'auteur** : des pointillés pour les directions devinées, et chercher la veille pour le lendemain.

- **Quand** : « Maintenant » (par défaut, à chaque ouverture), ou un jour sur 14 et une heure. Le champ n'apparaît qu'avec une clé TomTom : sans elle, les durées ne changeraient pas.
- **Heure passée** : « Aujourd'hui » prend la prochaine heure pleine ; une heure ramenée dans le passé vaut pour le lendemain.
- **Trafic** : `departAt`, le trafic habituel à cette heure, sans les incidents. Un long trajet découpé avance l'heure de chaque morceau.
- **Vent et prix fixes** : ceux du départ choisi.
- **Changer l'heure sans changer le trajet** : aucune requête d'itinéraire, seuls le trafic et le vent sont redemandés.
- **Affichage** : « Départ demain, 9 h 00 », « arrivée vers 14 h 25 » (à 5 min près). Sur un trajet quotidien, une heure choisie donne le prix d'un trajet, comme « Partir maintenant ».
- **Pointillés** : `feuilleRoute` rend `lu` ; le panneau déduit garde sa couleur, en trait seulement. Essayé aussi : fond plein cerné de pointillés, trop proche du vrai panneau.

Essais à 1031 × 689, 520 × 731 et 360 × 840, clair et sombre, avec un trafic et un vent simulés. Vraie requête TomTom sur 63 km : 54 min le soir même, 57 min deux jours plus tard à 10 h. **Pas vérifié en vrai** : le vent d'un départ futur (quota Open-Meteo du jour épuisé), seulement son format dans la documentation.

### Feuille de route : **3.61.0 (24 décembre 2026)**
**Demande de l'auteur, en route** : la carte est trop synthétique pour comprendre ce qu'on propose, et le trajet dans Maps difficile à explorer. Choix sur maquette : le bouton à côté de « Maps » (plutôt que devant), six étapes, un toucher pour zoomer. Puis : « le code couleur des panneaux à suivre (bleu, vert ou blanc) ».

- **Six étapes au plus** (`feuilleRoute`) : on réunit les deux routes voisines dont la seconde manquerait le moins. Une même direction rapproche ; entrer sur l'autoroute, en sortir ou arriver éloigne. Les routes réunies restent écrites (« puis D8, D9 »).
- **Direction** : le panneau de la carte (OpenStreetMap), nettoyé. Une bretelle nomme souvent les deux sens : une ville dont on s'éloigne est refusée. Sans panneau, la grande ville devant soi, jamais celle du premier tiers de l'étape.
- **Couleur** : bleu sur autoroute. Vert si la ville est un « pôle vert » (arrêté du 16 avril 2025) et la route au réseau vert (IGN, BD TOPO, `itineraire_vert`). Blanc sinon. 421 villes, 1 248 routes, 33 Ko compressés, chargés à la première feuille ouverte.
- **Péages** : chaque ticket sur l'étape où il se paie ; la gare d'entrée n'est nommée que si elle est au bord du tracé.

Contrôle sur 47 trajets de trois recherches : 5,8 étapes en moyenne, km et péages justes au total. Essais à 1031 × 689, 520 × 731, 412 × 960 et 360 × 840, clair et sombre, sans débord ; 5 à 10 ms de plus par affichage quand elle est ouverte.

**À vérifier sur la route** : les directions déduites, qui peuvent différer du vrai panneau.

### Pressé, le plus rentable : **3.60.0 (24 décembre 2026)**
**Idée de l'auteur, en route** : la première marche faisait gagner 28 € pour 2 min, les suivantes 13 € pour 26 min. Pressé allait au bout de son détour et proposait la dernière ; à deux dans la voiture, le choix a été la première.

- **Règle** (`plusRentable`) : la marche la plus loin sous la droite qui joint le plus rapide au bout du détour, si chaque minute rapporte ensuite au moins deux fois moins (`CASSURE`). Sinon rien ne change. L'escalier reste entier, la zone bleue s'arrête au choix.
- **Équilibré, Radin, Max** : inchangés.

| 40 trajets, Pressé | Avant | Après | Essai à 1 € toutes les 2 min (3.55.0) |
|---|---|---|---|
| Économie moyenne | 16,1 € | 13,7 € | 13,7 € |
| Détour moyen | 14,0 min | 9,1 min | 7,4 min |
| Reste au plus rapide | 5 | 5 | 13 |

14 choix changés. Sans la règle du double, deux de plus, où l'escalier descend presque droit (25 € pour 21 min ramenés à 21 € pour 16) : écarté. Perte la plus forte : 51 € pour 28 min devient 38 € pour 11 min.

### La commune dans le nom, les limites en tableau : **3.59.0 (24 décembre 2026)**
**Constat, sur un vrai trajet** : l'arrivée choisie était un homonyme, dans une autre commune du même département. L'appli affichait « Lieu-dit (56) », rien ne le signalait.

- **Nom d'un lieu** : « Lieu-dit, Commune (56) » partout (saisie, plaque, carte, fichier GPX). La commune est omise si le nom commence par elle. Sur la carte, elle passe à la ligne ; sur la plaque, deux lignes au plus.
- **Limites de détour** : demande de l'auteur, qui les voulait visibles, « si ce n'est pas trop complexe ». En tableau dans « Méthode de calcul », une colonne par pastille, la ligne de la recherche surlignée avec sa limite exacte. Écrit à partir de la règle (`lignesDetour`), un test vérifie minute par minute qu'ils s'accordent.
- **Écarté** : trois seuils réglables, un par pastille. Le seuil est commun (décision du 23 décembre), et déjà réglable.

### Une panne d'adresses qui ne bloque plus : **3.58.2 (23 décembre 2026)**
**Retour de l'auteur** : « ça reste bloqué à l'étape recherche des adresses ». Photon était en panne : muet, il faisait attendre 6 s par adresse avant le secours, à chaque recherche, et plus aucune suggestion ne venait pendant la frappe.

- **Relais** : sans réponse de Photon en 1,5 s, le secours (Géoplateforme) part aussi ; le premier qui trouve répond. Après une panne, le secours passe devant pendant 5 min ; Photon garde les lieux dont le secours n'est pas sûr (étranger).
- **Cache des réponses** : le ménage relisait toutes les anciennes réponses à l'ouverture, et la première adresse attendait derrière. Il saute maintenant de session en session, 5 s après l'ouverture ; un magasin qui ne répond pas en 1,5 s est laissé de côté.

| Mesure | Avant | Après |
|---|---|---|
| Photon muet, les deux adresses trouvées | 12,5 s | 1,9 s |
| Photon et secours muets, message d'erreur | 12,1 s | 7,6 s |
| Cache de 240 Mo, première adresse (Firefox) | 0,66 s | 0,01 s |

### Pressé revient au seuil commun : **3.58.1 (23 décembre 2026)**
**Demande de l'auteur**, après essai : avec 1 € toutes les 2 min (3.55.0), « il n'y a jamais de résultat ». Mesure sur 40 trajets : Pressé en restait au plus rapide 13 fois ; avec 4 min, 5 fois (gain moyen 14 → 16 €, détour moyen +7 → +14 min). `SEUIL_PRESSE` et `seuilCran` retirés.

**Limites de détour gardées** : les faire grandir au-delà de 6 h de route (1 h → 1 h 50 pour 11 h en Équilibré) changeait 10 choix sur 18 ; l'auteur préfère les laisser.

### Une exploration qui ne fige plus l'écran, un graphique lisible : **3.58.0 (23 décembre 2026)**
**Retours de l'auteur** sur un trajet de 1 250 km : « ça rame toujours super fort une fois qu'il fait l'exploration », et « une quantité astronomique […], des trucs tellement loin du trajet le plus long, ça devient absurde ».

**Le coupable n'était pas la carte** (3.56.0) mais les calculs, refaits sur toutes les pistes à chaque nouvelle : distance de chaque gare de péage à chaque segment, segments déjà lus relus un par un, points de passage pour Maps, réseau du recollage.

| Trajet de 1 250 km, réponses en cache (Chrome) | 3.57.0 | 3.58.0 |
|---|---|---|
| Écran bloqué, en tout | 47 s | 6 s |
| Le plus long blocage | 3,8 s | 0,5 s |
| Tracés suivis | 406 | 87 |
| Points sur le graphique | 847 | 223 |

- **Pistes en lice** (`enLice`, cost.js) : une piste sort quand une autre la bat de 8 % en temps et 8 % en prix, ou 16 % et 4 %, ou 24 % en temps à prix au plus égal (petit trajet : 10, 20, 30 min et 3 € au moins). Les mêmes requêtes partent : la recherche garde tout, l'appli ne suit que ce qui peut encore servir. Voiture ou péage remboursé changés, le tri est refait. Rien n'est trié sur un trajet quotidien.
- **Marges mesurées** sur 40 trajets, 11 210 pistes : 20 % gardées, aucun des 160 choix changé, aucun point de la ligne perdu, même avec 3 % de hasard sur les durées. Plus serré (12 % et 4 %, 16 % et 0) : deux choix changés, jusqu'à 4 €.
- **Calculs** : tracés rangés en boîtes (`plusProche`, mixtes.js, même résultat que segment par segment), lecture reprise où elle s'était arrêtée (`lecture`, app.js), réseau du recollage gardé d'une étape à l'autre, longs calculs coupés en tranches de 25 à 30 ms.
- **Bilan** : « N trajets comparés » compte les tracés, sans leurs doubles à 110 ni leurs sorties-rentrées.
- **À confirmer sur un vrai téléphone**, dans Firefox : mesuré ici dans Chrome seulement.

### Quatre trajets sur la carte, aux couleurs des pastilles : **3.57.0 (22 décembre 2026)**
**Demande de l'auteur**, après la 3.56.0 : « enlève les prix sur la carte et trace seulement les quatre trajets des quatre propositions en respectant le code couleur des pastilles ».

- **Dessinés** : le trajet de chaque pastille, dans sa couleur, le choisi en trait épais avec ses étapes. Un liseré à l'encre du thème garde le bleu pâle de Pressé et le bleu roi de Radin lisibles, en clair comme en sombre. Toucher un tracé choisit sa pastille. Un trajet choisi à la main hors des quatre s'ajoute, en gris.
- **Retirés de la carte** : les prix, les autres marches, le plus rapide s'il n'est proposé par aucune pastille, les trajets écartés (réseau de pointillés de la 3.56.0). Tous restent sur le graphique ; le bilan dit « N écartés » au lieu de « N en pointillés ».
- **« trafic 23 h 44 »** se lisait comme une durée ou une heure d'arrivée. À la place : « dont 12 min de bouchons », à partir de 5 min, rien sinon. L'heure du relevé passe dans le détail du trajet.

### Carte plus fluide et plus lisible : **3.56.0 (22 décembre 2026)**
**D'où ça part.** Un très long trajet essayé par l'auteur sur téléphone pliant, dans Firefox : « c'est un peu le bazar », et la carte « rame de fou ». Dix prix, cinq étapes, 337 tracés écartés.

- **Les trajets écartés, dessinés une seule fois** (`etapes.js`, `reseauTraces`) : chaque bout de route une fois, même si cent trajets y passent, sur un canevas à part. Avant, leurs pointillés s'empilaient jusqu'à former un gros trait plein, plus voyant que les bons trajets. Toutes les pistes restent dessinées ; 13 fois moins de points.
- **Le fond grisé une seule fois** (`fondDeCarte`) : le filtre CSS était recalculé sur toute la carte à chaque image d'un geste. Il s'applique maintenant à chaque image du fond, à son arrivée.
- **Les prix, seulement sur les trajets des pastilles et le plus rapide.** Les autres marches restent en trait plus fin, touchables ; leur prix est sur le graphique et dans la liste. Chaque prix essaie 12 places au lieu de 5, et aucun texte ne cache le départ ni l'arrivée.
- **Mesuré dans Firefox 162, sans carte graphique, sur une page d'essai avec ces tracés** (temps médian par pas) :

| Geste | 3.55.0 | Fond grisé une fois | 3.56.0 |
|---|---|---|---|
| Glisser | 217 ms | 33 ms | 34 ms |
| Lâcher | 518 ms | 616 ms | 34 ms |
| Zoomer | 478 ms | 426 ms | 65 ms |

- Dans Chrome, le défaut se voyait peu : pour la fluidité de la carte, essayer dans Firefox.

### Pressé, plus exigeant : **3.55.0 (22 décembre 2026)**
**D'où ça part.** Pressé, Équilibré et Radin demandaient le même gain par minute ; seul le détour permis changeait. Sur un long trajet, Pressé acceptait 14 min de plus pour 6 €. L'auteur : « rends le mode Pressé plus exigeant ».

- **La règle** (`cost.js`, `SEUIL_PRESSE`, `seuilCran`) : en Pressé, 1 € toutes les 2 min au moins, ou le seuil réglé s'il est plus strict. Les autres pastilles et le quotidien ne changent pas. Le graphique suit : sous Pressé, ses pointillés sont plus raides et les marches moins nombreuses.
- **Mesuré sur 41 trajets, sans trafic** (Pressé, face au plus rapide) :

| Seuil de Pressé | Trajets changés | Gain moyen | Détour moyen | Garde le plus rapide |
|---|---|---|---|---|
| 4 min (avant) | | 16,5 € | +13 min | 7 |
| 3 min | 4 | 15,9 € | +12 min | 9 |
| **2 min (retenu)** | 20 | 14,3 € | +8 min | 15 |
| 1 min | 28 | 11,8 € | +5 min | 20 |

- **Effet de bord** : la préférence pour l'autoroute ne joue que si sa marche est rentable ; à 2 min, elle s'efface une fois (4 € de moins, même durée, 21 km d'autoroute de moins).
- **Tickets coupés** : les coupes sont aussi choisies au seuil de Pressé. Aucune requête de plus sur le trajet rejoué.

### La courbe du graphique suit le vrai front : **3.54.0 (22 décembre 2026)**
**D'où ça part.** L'auteur voit des ronds creux (« Autres ») sous la ligne, donc meilleurs qu'elle. Elle ne reliait que les marches : quand trois trajets se tiennent à moins de 2 € (69,90 €, 68,70 €, 68,30 €), un seul en devient une, le moins cher s'il vaut son temps, et les deux autres passaient dessous.

- **La courbe** passe par tous les trajets que rien ne bat (`classer`, `ligne`), sauf les retirés, invisibles. Un test vérifie qu'aucun point affiché n'est dessous. Elle traverse donc aussi quelques points gris (moins de 1 € de gain).
- **Inchangés** : les marches (points pleins), leurs prix, le seuil en tirets, les conseils, la liste. L'auteur confirme la règle : 68 € à +40 min plutôt que 70 € à +34.
- **3.54.1** : dans la légende, « Petits gains » remplace « Autres » (choix de l'auteur) : ça dit pourquoi ces ronds ne sont pas des marches. L'aide devient « Toucher pour choisir », pour tenir sur une ligne à 360 px.

### La pastille choisie devient un onglet : **3.53.0 (22 décembre 2026)**
Idée de l'auteur, à la place du titre « Recommandé » de la 3.52.0 : montrer que la carte du résultat est le détail de la pastille choisie. Les deux partagent un seul contour bleu, sans trait entre elles ; la teinte de la pastille se fond dans la carte. En tirets pendant la recherche, plein à la fin. Un trajet choisi à la main n'a pas d'onglet : sa carte garde le cadre pâle. « Recommandé » reste écrit dans la liste et sur le graphique.

### Le résultat principal attend aussi 20 %, « Recommandé » en titre : **3.52.0 (22 décembre 2026)**
Deux demandes de l'auteur.

**Attendre.** Le prix, la durée, les villes et la barre des coûts attendent comme les pastilles. À leur place, des barres qui miroitent ; les boutons « Ouvrir dans Maps » et « GPX » sont inactifs. Un trajet touché sur le graphique ou la carte se montre quand même. La carte, le graphique et la liste restent en direct ; dans la liste, la ligne recommandée ne se colore qu'à 20 %.

**Un seul réglage** : `MONTANTS_PC` (`app.js`), lu par `etatResultat()`, pour les pastilles, le résultat principal et la ligne recommandée de la liste.

**« Recommandé »** n'est plus une pastille mais le titre du cadre, posé sur son trait : une ligne de moins à lire, et le trait bleu relie la carte à la pastille choisie (tirets pendant la recherche, plein à la fin). Un trajet choisi à la main garde le cadre pâle, sans titre. Le cadre revient aussi sur téléphone, autour du résultat seul (graphique dehors) : essayé d'abord avec un simple trait, l'auteur préfère le cadre entier.

### Noms seuls au début, autoroute jusqu'à 3 % : **3.51.0 (22 décembre 2026)**
Deux choix de l'auteur, au vu des chiffres de la 3.49.0 et de la 3.50.0.

- **Pastilles** : avant 20 % de la recherche, leurs noms seuls, des barres à la place des montants. Les premiers montants trompaient : sur un trajet, l'Équilibré annonçait −37 € à 10 %, −28 € à la fin.
- **Autoroute à prix presque égal** : 3 % et 5 € au plus, au lieu de 1 % et 2 €. En Équilibré, elle change le conseil sur **6 trajets sur 41** (2 avant) :

| Équilibré, sans clé | Prix | Durée | Autoroute | Ronds-points |
|---|---|---|---|---|
| Strasbourg → Montpellier | 202 → 205 € | −1 min | +49 km | 46 → 37 |
| Lyon → Bordeaux | 147 → 150 € | −1 min | +23 km | 35 → 43 |
| Strasbourg → Bordeaux | 206 → 208 € | −4 min | +22 km | 47 → 42 |
| Lille → Brest | 160 → 161 € | −2 min | +21 km | 66 → 49 |

### Pastilles provisoires : **3.50.0 (22 décembre 2026)**
**D'où ça part.** Dès les premiers résultats (11 %), les quatre détours donnaient souvent le même trajet, et leurs pastilles n'en faisaient plus qu'une, large comme l'écran : on la prenait pour le résultat. L'auteur demande les quatre pastilles tant que ça calcule, et un signe que rien n'est définitif.

- **Pendant la recherche** (exploration et trafic compris) : quatre pastilles séparées, même identiques. Les montants miroitent comme le prix, le trait de couleur devient des tirets qui avancent, le contour de la choisie aussi est en tirets.
- **À la fin** : les traits se remplissent, et celles qui donnent le même trajet se rejoignent (« Équilibré (idem Radin) »).
- **Mots** : « Pas de péage » remplace « Sans péage », partout. Dans la barre des coûts, le bloc vert le garde même étroit (« Pas de péage, −28 € »).

### Durées sans clé, autoroute à prix égal, TomTom qui cale : **3.49.0 (22 décembre 2026)**
**D'où ça part.** L'auteur demande de chasser d'autres trous. Sur 41 trajets, TomTom ne propose que rarement mieux (un seul écart net, Rennes → Paris, noté dans `IDEES.md`). Mais ses durées, sur nos tracés exacts, montrent autre chose : **sans clé, les détours annoncés étaient trop courts**. La route était comptée trop rapide, et le classement choisit justement les trajets où l'on se trompe dans ce sens.

**Le recalage.** Un seul chiffre change : route × 0,74 → **× 0,82**. Réglé sur 33 trajets (183 tracés). Baisser aussi la ville collait mieux à TomTom, mais éloignait de Waze et Google Maps (6 → 14 % d'écart sur 15 relevés) : refusé. Baisser l'autoroute (× 0,88) ne gagnait qu'une minute et touchait le double à 110 : refusé.

| Détour annoncé moins détour de TomTom (sans trafic), 37 trajets | 3.48.0 | 3.49.0 |
|---|---|---|
| Équilibré : erreur moyenne (biais) | 14,3 min (−12,9) | **7,4 min (−3,0)** |
| Radin | 20,9 min (−19,2) | **9,6 min (−1,6)** |
| Max | 25,2 min (−24,4) | **12,4 min (−0,8)** |
| 6 longs trajets jamais vus par le réglage, Équilibré | 13,2 min (−12,3) | **9,1 min (+1,4)** |

- **Où ça perd** : en Équilibré, le prix conseillé monte de 6,70 € en moyenne (119,80 → 126,46 €), pour 12 vraies minutes de moins. Les trajets d'avant dépassaient en vrai le détour accepté. Requêtes (79,8) et pistes (264 → 266) inchangées.
- Sur les 15 relevés de Waze et Google Maps, l'écart moyen sur la durée totale passe de 5,9 à 6,9 %.
- L'écart avec TomTom, mémorisé d'une recherche à l'autre, change de nom dans le navigateur (`rr-ratios-tt-2`) : l'ancien aurait corrigé deux fois.

**L'autoroute à prix presque égal.** Demande de l'auteur : on s'y arrête plus facilement, et elle est plus sûre. Un trajet plus rapide, avec 20 km d'autoroute de plus, devient le recommandé s'il coûte au plus **1 %** de plus, et **2 €** au plus (sauf en Max). Elle joue sur 2 trajets sur 41 en Équilibré (Lille → Brest : +1 €, 17 ronds-points de moins). À 3 % et 5 €, c'était 6 sur 36 ; l'auteur a choisi le plus strict.

**TomTom qui cale.** Certains tracés vers le centre de Bordeaux le laissaient sans réponse : après trois échecs, l'appli abandonnait le trafic pour toute la recherche. Au premier silence, elle lui laisse désormais les 2 km de chaque bout, et s'en souvient jusqu'à la recherche suivante.

### Paris → Marseille : le trajet manquant, trouvé : **3.48.0 (22 décembre 2026)**
**La cause.** Une seule ville suffit : en passant par Roanne, le serveur rend 218 € à +50 min (contre 236 € à +4 min). Mais une route lente et chère, déjà trouvée, traverse Roanne : la 3.47.0, qui cherche loin de *toutes* les routes, la croyait vue. (La première explication, « ses villes ne sont pas parmi les six plus directes », était fausse.)

**La règle.** Aux six villes loin de tout s'ajoutent trois villes loin des seules routes *rapides* (au plus le détour du cran Radin). Six façons mesurées sur les 30 trajets, écart avec la 3.47.0 :

| Règle | Requêtes | Paris → Marseille, Équilibré | Pertes |
|---|---|---|---|
| Loin du front, ou loin des rapides, 6 villes | +0,5 à +1,2 | −29 à −32 € | Rennes → Grenoble +3,90 €, Strasbourg → Montpellier +3,50 € |
| 4 loin de tout et 2 loin des rapides | +0,3 | −29 € | Strasbourg → Montpellier +3,50 € |
| 6 et 3, sans la cinquième ville étape | 0 | −29 € | Rennes → Grenoble +2,00 €, moins de pistes |
| **6 loin de tout et 3 loin des rapides** | **+3,3, 6 au plus** | **−29 €** | **aucune** |

**Banc**, 30 trajets, code publié : 74,8 → 78,1 requêtes, 252 → 262 pistes ; Équilibré 115,55 → 114,58 €, Radin 102,76 → 102,58 €, Pressé et Max inchangés ; aucun prix ne monte.

**Cinq longs trajets neufs**, jamais utilisés pour choisir la règle : Paris → Nice 264 → 251 € en Équilibré ; Nantes → Marseille, Strasbourg → Bordeaux, Rouen → Toulouse et Nancy → Montpellier ne changent pas.

**Dans l'appli** (110 et sorties-rentrées compris, sans les péages exacts), Paris → Marseille en Équilibré : 212 €, 8 h 21 → 198 €, 8 h 25, par l'A77, Nevers, la N7, Roanne et l'A72. Le gain est plus petit qu'au banc : les ruses avaient déjà fait baisser l'autoroute.

**Correction, même jour : avec les durées de TomTom, le gain n'est que de 3 €** (212 €, 8 h 31 → 209 €, 8 h 37, par Roanne puis Lyon). La N7 de bout en bout dépasse alors les 60 min du cran Équilibré.

### Six villes à l'écart des routes trouvées : **3.47.0 (22 décembre 2026)**
Accord de l'auteur sur la mesure de la 3.46.1 (tableau plus bas). `villes.js` villesEcart, à la fin du plan d'exploration (`explore.js`) : villes de 15 000 habitants au moins, à 15 km de tout tracé, à plus de 25 km du départ et de l'arrivée, détour de 25 % au plus, 35 km entre elles ; les six plus directes, au péage modéré des deux côtés (deux requêtes par ville). Un trajet court n'en a aucune.

| 30 trajets | 3.46.1 | 3.47.0 |
|---|---|---|
| Requêtes, en moyenne | 67,3 | 74,8 (0 à 12 de plus par trajet, 12 sur les longs) |
| Pistes, en moyenne | 234 | 252 |
| Pressé · Équilibré · Radin · Max | 127,97 · 115,75 · 102,76 · 97,50 € | 127,91 · 115,55 · 102,76 · 97,39 € |

Baissent : Rennes → Grenoble −3,90 €, Strasbourg → Montpellier −3,50 €, Bordeaux → Clermont-Ferrand −2,10 €, Brest → Bordeaux −1,90 €. Aucun ne monte. Dans l'appli, Lyon → Bordeaux compare 697 trajets au lieu de 659, au même prix.

### Chasse aux défauts : **3.46.1 (22 décembre 2026)**
Relecture de tout le code changé depuis la 3.34.1, à la demande de l'auteur. Neuf défauts, chacun reproduit ou vérifié, tous corrigés.

| Défaut | Effet | Correction |
|---|---|---|
| Barre d'avancement épinglée par-dessus la croix de « Modifier » | Toucher la croix arrêtait la recherche | Barre cachée quand la saisie est ouverte |
| Adresse introuvable après une recherche finie | Résultats rendus sans leur bilan, trafic arrêté | L'état d'avant est remis (`run`, `avant`) |
| Recommandé tenu dès le premier recollage (péages lus) | Sa version améliorée, à moins de 1 %, était jetée comme doublon | Elle prend sa place si elle coûte moins, à estimation égale (`brut`) ; un trajet choisi à la main ne bouge pas |
| Trajet repris du premier jet avec son temps de trafic estimé | Pris à tort pour le doublon d'un autre | Doublons comparés sur les temps de départ (`min0`) |
| Souplesse : seule la dernière marche du dépassement était essayée | Une piste de plus pouvait faire perdre 3 € au recommandé | La plus lointaine qui la vaut |
| Sorties-rentrées choisies au seuil réglé seulement | En Max, une coupe de 2,50 € pour 14 min oubliée | Choisies aussi au seuil de Max |
| Tuile « Sortie-rentrée » : « aucun gain ici » sans calcul | Ruse écartée à tort | Le gain ne s'écrit qu'une fois les échangeurs vérifiés |
| « Méthode de calcul » en trajet quotidien : coût du mois, « par trajet » | 40 fois le vrai prix | « par mois » |
| Secours d'adresses : prend toujours le premier résultat | « Barcelone » devenait une rue du Var (note 0,95 sur 1) | Commune ou code postal écrits dans la demande, sinon « lieu incertain » |

Aussi, demandé par l'auteur : « Limiteur à » et le petit panneau 110, en couleur, en tête, à côté de « Recommandé » ; la ligne « Limiteur à 110 sur l'autoroute : N km » disparaît. Le panneau reste aussi sur la carte.

**Banc**, 30 trajets en cache, mêmes requêtes, 234 pistes en moyenne avant et après : aucun prix ne change (127,97, 115,75, 102,76 et 97,50 € aux quatre pastilles). En imitant l'appli, qui tient le recommandé dès le premier recollage (ce que le banc ne fait pas), trois prix baissent et aucun ne monte : Lyon → Bordeaux −0,70 € en Équilibré, Lille → Brest −0,50 €. Secours d'adresses essayé sur le vrai service : communes, adresses et codes postaux trouvés, « Barcelone », « Milano » et « Genève » refusés.

**Mesuré, pas appliqué : des villes à l'écart des routes trouvées** (vraies requêtes, 30 trajets, 0 à 6 villes par trajet). « À l'écart » : à 15 km au moins de tout tracé, détour de 25 % au plus, 35 km entre elles, les plus directes d'abord.

| Exploration | Requêtes | Pistes | Prix des pastilles |
|---|---|---|---|
| Aujourd'hui | 67 | 234 | |
| Sans sorties ni doubles bascules, 4 villes à la place | 59 | 159 | 4 trajets baissent (2,10 € au mieux), 5 montent d'au moins 0,90 € (Nantes → Lyon +9,40 €, Toulouse → Lyon +4,50 €) |
| Tout garder, 6 villes en plus (réglage modéré seul) | 75 | 252 | 4 trajets baissent (1,90 à 3,90 €), aucun ne monte |

Retirées une par une, les sorties et les doubles bascules semblaient presque inutiles (2 € au pire) ; retirées ensemble, elles font perdre jusqu'à 9 € : chacune rattrape ce que l'autre manque. Elles restent. Le cas connu de Paris → Marseille par l'A77, la N7 et l'A72 n'est pas trouvé non plus (cause trouvée en 3.48.0, plus haut).

### Liste de dix lignes, économie dans la barre, réglages à plat : **3.46.0 (22 décembre 2026)**
Suite de la relecture, trois accords de l'auteur.
- **Liste** (`cost.js` lignesListe) : au plus dix lignes, espacées de 2 % du prix ; les marches trop serrées passent derrière « Voir N trajets de plus ». Lyon → Bordeaux : 14 → 9 lignes. Sur 30 trajets et quatre crans : 17 → 10 au plus, 6,5 → 5,3 en moyenne. Le premier essai montait la marche minimale à 2 % du prix : il changeait aussi le recommandé (0,20 € perdus en moyenne). Seule la liste se resserre donc : le recommandé, le graphique et la carte gardent tout. Le plus rapide, les quatre pastilles, le plus sobre et le trajet choisi restent toujours dans la liste.
- **Barre** : le bloc vert dit « Économie 38 € », « Économie, sans péage » quand il n'y en a pas, ou « −8 € » s'il est trop étroit.
- **Réglages** : « Paramètres » disparaît, son contenu est directement dans « Réglages » (trafic TomTom, seuil, jours de travail, cache). La ligne de résumé ne répète plus le véhicule, écrit juste au-dessus : elle tient en entier de 360 à 1031 px et dit « usure ». Champs de consommation à 44 px de haut.
- **Détail d'un trajet** : « Mélange de 5 itinéraires, trouvé par l'appli » au lieu de « Assemblé avec 5 des trajets reçus ».

### Détour souple, recollage tôt, retour depuis « Modifier » : **3.45.0 (22 décembre 2026)**
Suite de la relecture d'ensemble (interface et recherche) ; quatre points sur sept acceptés par l'auteur, les autres dans [`IDEES.md`](IDEES.md). Mesures : 30 trajets entre villes, cache rejoué, avant et après.
- **Souplesse** (`cost.js` SOUPLESSE) : le recommandé peut dépasser le détour de 10 % si ce dépassement rapporte le double du seuil. Dijon → Nice, dans l'appli : 191 € à +52 min (468 km à 110 et une sortie-rentrée) → 174 € à +63 min, sans ruse. Sur le graphique, la zone bleue va jusqu'au recommandé. Un détour choisi à la main ou reçu par un lien reste strict.
- **Pente** (PENTE) : de 3 h à 4 h de trajet, le détour monte peu à peu au lieu de doubler d'un coup. Pau → Perpignan : 116 → 80 €. Essayée à toutes les durées, elle renchérissait deux trajets de 1 à 2 h (5 et 9 €) : écartée.

| Cran | Avant | Après | Changent | Plus chers |
|---|---|---|---|---|
| Pressé | 129,0 € +13 min | 128,0 € +14 min | 6 | 0 |
| Équilibré | 120,8 € +28 min | 115,7 € +33 min | 8 | 0 |
| Radin | 103,5 € +60 min | 102,8 € +61 min | 3 | 0 |
| Max | 97,5 € +85 min | 97,5 € +85 min | 0 | 0 |

- **Recollage après chaque étape** (`recherche.js`) : le recommandé final (Équilibré, 1 € près) est là dès 10 requêtes sur 20 trajets sur 30, au lieu de 9. Mêmes requêtes et mêmes pistes sur les 30 trajets, environ 0,7 s de calcul en plus par recherche. Deux pièges : la suite de la recherche se décide sur les seuls trajets du serveur, sinon un recollé en cacherait un et changerait le plan ; un premier jet est provisoire et refait au recollage suivant, sinon il bloquait sa version améliorée, à 1 % près (jusqu'à 2 € de plus en Radin sur 3 trajets). Un trajet dont les péages sont lus, ou choisi à la main, n'est jamais remplacé.
- **« Modifier »** : une croix (ou Échap) ramène aux résultats, avec le départ et l'arrivée d'origine ; avant, il fallait relancer la recherche. Sur téléphone, plein écran sur fond plein : les résultats ne dépassent plus entre les blocs. Une adresse introuvable laisse la croix.

### Graphique toujours grand sur téléphone, « Limiteur » : **3.44.0 (22 décembre 2026)**
Essai de l'auteur, pliant fermé : le bouton d'agrandissement n'apporte rien, le graphique est donc grand d'office (299 px de haut en 520 × 731, 418 en 412 × 960) et le bouton disparaît du téléphone. Il reste sur grand écran, où agrandir prend de la place à la carte.
Toucher un point ne ramène plus en haut : le graphique garde sa place au pixel près, même quand une consigne apparaît au-dessus.
La consigne « à 110 » (et celle du ticket coupé) passe entre Maps et le graphique, et dit « Limiteur » au lieu de « Régulateur ».

### Maps avant le graphique, économie en vert : **3.43.0 (22 décembre 2026)**
Deux accords de l'auteur. Sur téléphone, « Ouvrir dans Maps » passe entre la barre des dépenses et le graphique : en 520 × 731, il se touche sans défiler (560 à 608 px, contre 755 à 803). Contrepartie : le graphique descend de 56 px, son bas et le bouton d'agrandissement demandent un petit défilement. Agrandi, il laisse Maps visible au-dessus de lui (299 px de haut sur cet écran, au lieu de 327).
Dans la barre, l'argent économisé passe du gris au vert pâle (jeton `--eco`) : le vert est déjà la couleur des euros gagnés.

### Graphique agrandi : **3.41.0 et 3.42.0 (22 décembre 2026)**
Demande de l'auteur, sur le pliant ouvert : un bouton pour agrandir le graphique. En 1031 × 689, il passe de 351 × 263 à 535 × 412 px, et de 7 à 12 prix écrits. La carte garde une bande de 247 px au-dessus, recadrée sur le trajet : les deux restent visibles. Le choix est gardé d'une recherche à l'autre, jusqu'à la fermeture.
Sur téléphone (3.42.0, « à tester si ça n'encombre pas trop ») : le bouton tient au bout de la légende, sans rien ajouter en hauteur. Agrandi, le graphique double (161 → 327 px de haut en 520 × 731, 198 → 418 en 412 × 960), se cale sous la poignée, et « Ouvrir dans Maps » arrive à l'écran. Toucher un point ne ramène plus en haut tant qu'il est agrandi. Il reprend sa taille à chaque recherche.
Corrigé au passage, vu sur sa capture : un péage de 13 € s'écrivait à côté de son bloc, dans le gris, et le gris avait l'air d'être le péage. Chaque bloc garde maintenant au moins 44 px, la place de son texte ; la longueur d'un tout petit péage est donc un peu exagérée, son montant est écrit dessus.

### Barre des dépenses à montants dedans, pastilles fusionnées : **3.40.0 à 3.40.2 (22 décembre 2026)**
Demandes de l'auteur : une visualisation des coûts dans la place libérée, et une seule pastille pour les détours qui donnent le même trajet, les autres noms entre parenthèses.
- **Barre** : une seule ligne de 38 px au lieu d'une barre et d'une légende. Chaque bloc porte son poste et son montant ; la longueur entière est le prix du plus rapide, le gris ce qui est économisé. Sans péage, le gris le dit. Essais écartés : « Péage 29 € » sur une ligne (le mot disparaissait sur les petits écrans), puis écrit dans le gris (on croyait que le gris était le péage). Contraste des textes d'au moins 4,5 pour 1, vérifié par un test.
- **Pastilles** : tous les crans voisins qui donnent le même trajet se réunissent, pas seulement Radin et Max : « Équilibré (idem Radin et Max) » (3.40.2 ; « Équilibré (Radin, Max) » ne disait pas que c'était le même trajet). Le trait du haut garde leurs couleurs.
- **Place** (3.40.1, demande de l'auteur) : les pastilles sortent de la carte du trajet et passent au-dessus. On choisit, puis on lit le résultat.
- **Max fondu dans une autre pastille** : le graphique reste resserré sur les marches ; toucher la pastille l'ouvre sur tous les trajets, la retoucher le resserre. Sinon, l'ouverture d'office écraserait les marches à gauche, même pour qui n'a jamais choisi Max.

### Synthèse sur une ligne : **3.39.1 (22 décembre 2026)**
Remarque de l'auteur, capture hachurée à l'appui : sous le nom du trajet, tout était devenu un doublon. L'écart est dans la pastille ; carburant, usure, péage et leur barre sont dans le détail du trajet. Restent le prix et la durée, que les pastilles ne donnent pas, et l'heure du trafic, sur la même ligne. L'écart ne revient que pour un trajet choisi à la main, quand aucune pastille n'est active. Au quotidien, l'heure de départ reste ; en mode pro, la note de frais aussi.
Corrigé au passage : le trait noir de la pastille « Radin · Max » perçait dans le coin du bas.

### Escalier compact, panneau qui remonte, Max grand ouvert : **3.39.0 (22 décembre 2026)**
Quatre retours de l'auteur, à l'usage, sur le pliant.
- **Max resserrait le graphique** : l'axe s'arrêtait aux marches montrées, sans détour pour l'élargir. Il va maintenant jusqu'au trajet le plus lent. Quand Max n'apporte rien de plus que Radin (15 trajets sur 30 au banc), les deux pastilles n'en font qu'une, large comme deux. L'axe suit la pastille, pas le trajet touché.
- **Escalier compact** : la maquette du matin, enfin appliquée. Une ligne par trajet au lieu d'une carte et d'une bulle ; km, barre des dépenses et « 1 € toutes les … » passent dans le détail, au toucher. Des villes identiques à celles de la ligne du dessus s'écrivent « mêmes villes » : les routes font alors la différence, et le détail les donne en entier. Lyon → Bordeaux, 14 trajets, en 412 px : 2 071 → 1 067 px.
- **Écart avec la marche du dessus** : la maquette comparait au plus rapide. Avant elle, une marche placée après une variante affichée se comparait à la marche d'avant, pas à la ligne qu'on lisait. Chaque ligne se compare maintenant à celle juste au-dessus, liste dépliée ou non, et un titre de colonne le dit.
- **Panneau bloqué sur téléphone** : depuis la 3.35.0 il s'arrêtait à 60 % de l'écran, trop peu sur un pliant fermé et court (520 × 731). Tirer la poignée vers le haut le monte sous la plaque ; la carte ne bouge pas, elle est seulement cachée. Le panneau part dès 24 px, sans attendre que le doigt se lève.
- Trouvé en rejouant les gestes au doigt : après un glissement de la poignée, le toucher suivant était ignoré.
- **Carte qui perdait le trajet** : bougée à la main, elle n'était plus jamais recadrée, même au pliage. Elle retrouve le trajet s'il est hors de vue quand le panneau bouge, au pliage ou quand on choisit un trajet. Un zoom sur un bout du trajet reste en place.

### Contour des champs : **3.38.3 (22 décembre 2026)**
Remarque de l'auteur, capture à l'appui : dans les réglages, on ne voyait pas les champs. Mesuré : 1,02 pour 1 entre un champ et son panneau en paysage, 1,2 au mieux ailleurs, en clair comme en sombre (repère : 3 pour 1). Tout ce qui se remplit ou se coche a maintenant un contour (jeton `--bord`, au moins 3 pour 1, vérifié par `tests/contraste.test.js`) et le fond `--surf` ; les exemples grisés prennent `--mut`. `--champ` reste pour les fonds sans saisie.

### Prix du graphique lisibles : **3.38.2 (22 décembre 2026)**
Au-delà de dix marches, les prix se touchaient et couvraient les points. Chaque prix essaie maintenant quatorze places autour de son point (`etiquettes.js`) : il ne touche ni un autre prix, ni un point, ni la courbe, et évite les pointillés du seuil. Il reste aussi plus près de son point que de tout autre : sans cette règle, « 149 € » s'écrivait sous le point du 146 €. Sans place libre, il est omis ; toucher le point le donne toujours. Ordre : le trajet choisi (toujours écrit), le recommandé, les deux bouts, les quatre détours, puis les autres marches.
Mesuré sur 60 graphiques (30 trajets, crans Équilibré et Max), textes affichés :

| Largeur | Prix qui se touchent | Points cachés | Prix écrits |
|---|---|---|---|
| Téléphone 412 px | 4 → 0 | 49 → 2 | 331 → 317 |
| Téléphone 360 px | 4 → 0 | 67 → 6 | 300 → 280 |

### Pastilles sous le prix, Max plus souple, villes qui distinguent : **3.38.0 et 3.38.1 (22 décembre 2026)**
Décisions de l'auteur sur maquettes : les quatre pastilles et le graphique en haut, **l'escalier reste dessous** ; rien à toucher pour voir par où passe un trajet.
- **Max** : sans limite de temps, et 1 € toutes les 10 min au lieu du seuil réglé. Avant, il donnait le même trajet que Radin 23 fois sur 30. Premier essai sans aucun seuil (3.38.0) : l'absurde, 1 h 43 de plus pour 3 € sur Lyon → Bordeaux, 4 h 10 pour 32 € sur Nice → Bordeaux. Avec ce seuil (3.38.1, décision de l'auteur), Max diffère de Radin 15 fois sur 30, pour **11 € de mieux et 47 min de plus en moyenne**. Les plus gros : Lille → Marseille, −35 € pour +2 h ; Nice → Bordeaux, −28 € pour +2 h 44.
- Le trajet de Max est toujours affiché dans l'escalier, même s'il n'est pas une marche (comme le plus écologique). Au quotidien, Max garde le seuil du mois, déjà plus souple.
- **Villes** : sur Lyon → Bordeaux, des trajets de suite s'écrivaient tous « Clermont-Ferrand · Brive-la-Gaillarde · Libourne ». Chaque trajet montre d'abord les villes que les autres n'ont pas (Tulle, Bellac, Confolens). Une ville longée à moins de 3 km près ne distingue pas.
- **Routes** : souvent, les villes sont vraiment les mêmes (six trajets de suite, ici), seule la sortie change. Les panneaux montrent alors les routes qui font la différence (D2089, D1089, D6089), quatre au plus. Restent quelques jumeaux qui ne diffèrent que par les km faits sur chaque route : 146, 145 et 142 € sur ce trajet.
- Le choix se fait face à tous les trajets non dominés : les noms ne changent ni avec la pastille, ni avec le seuil.

### Contre-examen de la recherche, recollage, détour en quatre crans : **3.36.0 et 3.37.0 (22 décembre 2026)**
Question de l'auteur : la 3.35.0 a-t-elle été réglée pour le seul trajet d'exemple, et passe-t-elle à côté de routes ailleurs ? Contrôle sur **dix grands trajets jamais utilisés**, face à trois juges : l'ancienne recherche (3.34.1), les itinéraires de TomTom, et une force brute (40 requêtes de plus par trajet).

**Ce qui était vrai dans le soupçon**
- « Le bon prix en 5 secondes » (3.35.0) ne valait que pour Toulouse → Lyon : sur les 20 trajets du banc, le bon choix n'est là dès la 3ᵉ requête que 6 fois.
- La 3.35.0 regardait 3 à 5 fois plus de pistes que la 3.34.1, mais son prix conseillé ne changeait que sur 2 trajets neufs sur 10.
- Les juges battaient l'appli : non faute d'avoir vu les bons morceaux de route, mais faute de les avoir assemblés.

**Le remède, « recollage »** (`recoller.js`) : tous les trajets reçus forment un réseau, et l'appli y cherche elle-même les meilleurs mélanges (temps, prix). Couture seulement sur un tronçon commun, dans le même sens. Aucune requête, 0,2 à 3 s de calcul. Après lui, la force brute ne change le prix conseillé sur aucun des dix trajets ; TomTom ne gagne qu'une fois (Paris → Marseille par l'A77, la N7 et l'A72, 18 € de moins au banc à une heure de détour, à revérifier dans l'appli), et une fois en apparence (Paris → Toulouse, à cause du péage de l'A20, voir plus bas).

**Dans l'appli complète** (110, sorties-reprises et péages exacts compris), sans puis avec le recollage, chaque fois par une vraie recherche :

| Trajet | Équilibré, sans | avec | Radin, sans | avec |
|---|---|---|---|---|
| Rennes → Grenoble | 242 €, 8 h 25 | 184 €, 8 h 24 | 206 €, 9 h 31 | 157 €, 9 h 30 |
| Lyon → Bordeaux | 165 €, 5 h 57 | 146 €, 6 h 09 | 123 €, 6 h 51 | 121 €, 6 h 51 |
| Paris → Toulouse | 170 €, 7 h 08 | 168 €, 7 h 12 | 170 €, 7 h 08 | 147 €, 8 h 02 |
| Paris → Bordeaux | 140 €, 6 h 36 | 130 €, 6 h 38 | 119 €, 7 h 20 | 111 €, 7 h 21 |
| Le Havre → Clermont-Ferrand | 149 €, 6 h 30 | 130 €, 6 h 52 | 113 €, 7 h 40 | 114 €, 7 h 31 |
| Nantes → Lyon | 163 €, 7 h 08 | 151 €, 7 h 11 | 117 €, 8 h 05 | 115 €, 7 h 38 |
| Nice → Bordeaux | 245 €, 8 h 29 | 236 €, 8 h 27 | 245 €, 8 h 29 | 211 €, 9 h 16 |
| Strasbourg → Montpellier | 202 €, 8 h 28 | 192 €, 8 h 28 | 174 €, 9 h 23 | 165 €, 9 h 23 |
| Paris → Marseille | 209 €, 8 h 21 | 209 €, 8 h 21 | 209 €, 8 h 21 | 178 €, 9 h 24 |
| Lille → Brest | 150 €, 8 h 05 | 149 €, 8 h 06 | 150 €, 8 h 05 | 149 €, 8 h 06 |

En moyenne, avec le recollage : Pressé −13 € et +6 min (moins cher 10 fois, plus cher 0) ; Équilibré −14 € et +4 min (moins cher 9 fois, plus cher 0) ; Radin −16 € et +13 min (moins cher 9 fois, plus cher 1) ; Max 0 € et −19 min (moins cher 5 fois, plus cher 5). Plus cher au cran Max : l'appli y prend un trajet nettement plus court pour quelques euros de plus.

**Contrôle des prix** : 71 trajets recollés relus tronçon par tronçon par le serveur (`trace_route`). Prix identique à 1 € près pour 65, temps à 3 min près pour tous. Plus gros écart : Paris → Toulouse, 17 € de trop, parce que le serveur dit payante toute l'A20 ; l'étape « Péages exacts » de l'appli le corrige.

**Leçons** : un banc sans péages exacts exagère (Paris → Toulouse y gagnait bien plus que dans l'appli), le jugement final se fait dans l'appli ; et le premier essai dans le navigateur a trouvé un plantage au démarrage que 251 tests n'avaient pas vu.

**Détour accepté** (3.37.0) : les avis entre collègues vont de « pas une minute » à « 2 h, c'est bon » sur 14 h de route. Au lieu de 20 % pour tous (jusqu'à 3 h), quatre crans, chacun le double du précédent : Pressé, Équilibré (par défaut), Radin, Max. Chaque pastille montre ce qu'elle rapporte sur la recherche en cours. Le seuil de radinerie reste réglable (30 s à 10 min), à la demande de l'auteur, le temps de le régler.

**Recherche en cours** (3.37.0) : des utilisateurs croyaient que c'était fini dès la première seconde. Une seule barre pour toute la course (avant, elle repartait de zéro à chaque étape), une voiture et un drapeau ; prix, bouton, graphique et carte bougent, sans texte ; une coche à la fin.

**Véhicules** (3.37.0) : la liste sépare « Mes véhicules » (créés ou réglés) et « Véhicules par défaut ».

### Recherche, interface et charte : critique et propositions : **appliquées en 3.35.0 (22 décembre 2026)**
**Fait en 3.35.0**, sur accord de l'auteur (« applique toutes tes trouvailles », avec une condition : le trajet se voit toujours sur une carte). La critique d'origine est gardée dessous.

- **Moteur à part** (`recherche.js`), commun à l'appli et au banc de 20 trajets (`outils/banc.mjs`).
- **Cadence** : un départ par seconde au lieu d'une seconde après chaque réponse (règle du serveur vérifiée à la source : https://routing.openstreetmap.de/about.html).
- **Le bon prix d'abord** : péages exacts du recommandé dès la 3ᵉ requête. Toulouse → Lyon : prix définitif à 5,4 s, contre un choix qui changeait jusqu'à 59 s.
- **Plus de pistes** : variantes sur chaque morceau, doublons reconnus aussi aux km payants. Toulouse → Lyon : 431 trajets comparés au lieu de 104.
- **Adresses** : la Géoplateforme (IGN) prend le relais si Photon ne répond pas en 6 s.
- **Téléphone** : la carte garde le haut de l'écran, la liste défile dessous ; le graphique remonte sous le prix (revient sur la décision du 9 décembre : il commande maintenant le détour).
- **Le graphique remplace les pilules « Détour acceptable »** : toucher un point choisit le trajet et le détour. « Avec plus de détour » et l'anneau des dépenses disparaissent (déjà dits par le graphique et par la barre).
- **Saisie** : véhicule et ruses en tuiles au-dessus de « Comparer » ; après la recherche, chaque ruse affiche ce qu'elle rapporte.
- **Noms** : les villes traversées, dans l'ordre, au lieu d'une route.
- **Méthode** : trois gestes sur le graphique de la recherche en cours, douze sujets repliés.
- **Charte** : une couleur par rôle, six tailles, trois arrondis, gris secondaire assombri. Barre des dépenses : un premier jeu violet, terre cuite et jaune, choisi pour passer tous les contrôles d'un outil de palettes, a été jugé laid par l'auteur ; remplacé par bleu de la marque, bleu ciel et or, mieux séparés pour un œil daltonien (écart 24 contre un minimum de 8). Leçon : l'harmonie d'abord, le contrôle ensuite.
- **Documents** : `IDEES.md` (180 Ko) scindé en suivi court et historique ; brief et consignes récrits ; skills `nouvelle-version` et `banc-recherche`.

**Banc de 20 trajets** (`outils/banc.mjs`, 1 157 requêtes ; prix comparables entre eux, pas à ceux de l'appli) : ce que l'exploration change au trajet recommandé.

| Trajet | Avant exploration | Après | Temps en plus |
|---|---|---|---|
| Bordeaux → Clermont-Ferrand | 119 € | 96 € | +0 → +55 min |
| Dijon → Nice | 209 € | 169 € | +0 → +81 min |
| Brest → Bordeaux | 154 € | 152 € | +14 → +12 min |
| Metz → Dijon | 78 € | 63 € | +0 → +24 min |
| Limoges → Bourges | 43 € | 40 € | +0 → +6 min |
| Besançon → Annecy | 45 € | 46 € | +27 → +23 min |
| Avignon → Toulon | 44 € | 40 € | +26 → +24 min |

- **7 trajets sur 20** changent de recommandé, 12 € de moins en moyenne sur ceux-là ; 41 € au plus à un détour donné. L'exploration reste, à chaque recherche. (La critique ci-dessous, sur trois trajets seulement, concluait à tort qu'elle ne rapportait rien.)
- Bon choix déjà trouvé après 3 requêtes sur 6 trajets, après 10 sur 11, avant l'exploration sur 13.
- Six gains sur sept tombent dans sa première moitié (entrées et sorties d'autoroute), le dernier (2 €) à la toute fin (villes étapes) : ordre gardé, et aucune étape à couper.
- 38 pistes avant, 171 après, en moyenne ; 58 requêtes.

**La critique d'origine (3.34.0)**

Trois recherches réelles chronométrées (3.34.0), requêtes comptées par étape ; essais rejoués hors navigateur (péages au tarif médian au km).

| Trajet | Durée | Trouver les routes | Péages, sorties-rentrées | Exploration |
|---|---|---|---|---|
| Paris → Rouen | 76 s | 30 s | 11 s | 35 s |
| Toulouse → Lyon | 193 s | 42 s | 44 s | 107 s |
| Nantes → Strasbourg | 213 s | 46 s | 46 s | 121 s |

- **Constat** : la route recommandée sort en 5 à 8 s ; près des deux tiers du temps sont des pauses (1,1 s après chaque réponse, environ 0,5 s de calcul). Sur Toulouse → Lyon, un autre trajet est recommandé de 7 à 59 s, tant que les péages exacts manquent.
- **Exploration** : aucune marche de l'escalier ne vient d'elle sur ces trois trajets ; meilleur prix inchangé à +10, 20, 30, 45, 60, 90 et 120 min. Trois trajets ne suffisent pas à conclure. L'auteur tient à garder un maximum de pistes.
- **Doublons trop larges** (`cost.js` dedupe : moins de 1 % d'écart en km et en temps, sans regarder le prix ni le tracé) : sur Toulouse → Lyon, 11 des 48 trajets fusionnés passaient ailleurs, dont un à 126 € jeté pour un à 162 €. Avec le prix en plus : +6, +0 et +13 pistes. Pas corrigé : change les résultats, à valider.
- **Variantes sur chaque morceau exploré** (`alternates: 2`) : 56 → 193 pistes (Toulouse → Lyon), 25 → 75 (Paris → Rouen), même nombre de requêtes ; meilleur prix inchangé.
- **Interdire un tronçon payant** (`exclude_locations`, 9 requêtes par trajet) : 1 € de mieux au plus. Laissé de côté.
- **Proposé** : un départ de requête par seconde, une à la fois (règle du serveur à vérifier à la source ; durée estimée −40 %) ; péages des meilleurs dès la 3ᵉ requête ; variantes et doublons ci-dessus ; points posés un par un sur le graphique pendant l'exploration ; banc d'essai de 20 trajets (euros gagnés par étape) avant tout choix sur l'exploration ; second service d'adresses en secours (Photon en panne pendant les essais : la recherche ne part pas).
- **Interface, proposé** : graphique sous le prix, toucher une marche fixe le détour (les pilules donnent la même réponse sur deux trajets sur trois ; revient sur la décision du 9 décembre pour le téléphone) ; trajet nommé par ses villes (« par l'A7 » nomme une route qui passe par Albi et Mende) ; véhicule et ruses en pastilles au-dessus de « Comparer » ; gain de chaque option affiché sous son interrupteur ; méthode en trois gestes sur le graphique de l'utilisateur (près de 1 400 mots aujourd'hui).
- **Charte, proposé** : une couleur par rôle (le recommandé est rose sur la carte, bleu dans la liste, vert sur le graphique) ; 6 tailles de texte au lieu de 15 ; 3 arrondis au lieu de 12 ; gris secondaire plus foncé (4,35 → 5,7 de contraste sur les cartes).

### Ménage du code : **fait (3.34.1, 22 décembre 2026)**
- **Code mort retiré** : case cachée du prix automatique (une variable), enveloppe `auto`, départ fixe et retard TomTom, vent « du moment », fabrication des liens de partage (la lecture reste), `CO2_L`, champs jamais lus (`mixte.via`, `points`, `n`, `km`…), une vingtaine de règles CSS.
- **Doublons réunis** : km cumulés, cap et longueurs de segments (`mixtes.js` cumul, capDeg ; `cost.js` longueurs), découpe d'un tracé, lecture des réponses Valhalla, lecture d'un nombre saisi, fins de recherche et d'exploration (`FINITIONS`), choix d'un trajet (`choisirTrajet`), règles `[hidden]`, `summary` et `.maps`.
- **Corrigé** : `joindre` perdait les km par route et les manœuvres hors autoroute : pastilles incomplètes sur les trajets assemblés (« A89 A6 » au lieu de « A89 A20 A62 ») et, au quotidien, ni feux ni ronds-points. Lien de la licence (404).
- **Contrôle** : 239 tests ; Toulouse → Lyon rejoué avant et après, mêmes prix, mêmes durées, même escalier (clair, pro sombre), trajet court identique ; seules les pastilles corrigées changent.
- **Reste** : `joindre` ne garde pas les entrées et sorties d'autoroute (`ech`) ; les ajouter changerait le plan d'exploration.

### La recherche ne part que sur « Comparer » : **fait (3.26.0, 15 décembre 2026)**
- **Demande de l'auteur** : la relance automatique (3.2.0, recherche relancée au rechargement de la page) est « super pénible », avec des effets de bord (rafraîchir, changer un réglage).
- **Fait** : plus de relance au chargement (`relance` retiré de `garde.js`, message « Reprise de la dernière recherche… » et « recherche reprise » retirés) ; la touche Entrée dans un champ n'envoie plus le formulaire. Le cache de l'onglet reste : après un rechargement, « Comparer » rejoue la recherche en quelques secondes.
- Revient sur la demande du collègue (3.2.0) : il garde ses résultats en un appui au lieu de zéro.

### Détour acceptable à l'échelle du trajet : **fait (3.25.0, grille interpolée en 3.27.0, 15 décembre 2026)**
*Idée d'un utilisateur, reprise par l'auteur.* Les pilules 30 min, 1 h, 2 h n'ont pas de sens sur un trajet d'une demi-heure (« +2 h, ça n'a pas de sens »).
- **3.25.0** : grille de l'auteur, trois pilules par tranche (base, double, triple), **en chiffres ronds** (exigence de l'auteur : dizaines de minutes sous 1 h, puis heures et demi-heures ; « 1 h 20, c'est n'importe quoi ») ; « Max » partout ; détour par défaut : 20 % de la durée, arrondi à la pilule la plus proche de la tranche (gardé).
- **Essai réel (3 trajets)** : trajet moyen de 1 h 52 (20 % = 22 min) → 20 min par défaut, « aucun détour rentable » ; le détour rentable à +30 min (−21 €), recommandé avant, passait dans « Avec plus de détour », et la tranche n'avait pas de pilule 30 min.
- **3.27.0, grille interpolée** (choix de l'auteur) : ses quatre lignes, plus trois lignes intercalées où chaque pilule n'avance que d'un cran (aucune ne recule ; testé).

  | Plus rapide | Pilules | Défaut (20 %) |
  |---|---|---|
  | < 30 min | 10 · 20 · 30 min | 10 min |
  | 30 min à 1 h | 20 · 30 · 40 min | 20 min |
  | 1 h à 1 h 30 | 20 · 40 min · 1 h | 20 min |
  | 1 h 30 à 2 h 30 | 30 · 40 min · 1 h | 30 min |
  | 2 h 30 à 5 h | 30 min · 1 h · 1 h 30 | 30 min, 1 h dès 3 h 45 |
  | 5 h à 8 h | 1 h · 1 h 30 · 2 h | 1 h, 1 h 30 dès 6 h 15 |
  | ≥ 8 h | 1 h · 2 h · 3 h | 2 h |

- Rejeu (412 × 960) : trajet court (≈ 50 min) 20 · 30 · 40, défaut 20, −4 € pour +4 min ; trajet moyen (1 h 52) 30 · 40 · 1 h, défaut 30, le détour à +30 min (−21 €) redevient recommandé ; long trajet (≈ 5 h) 1 h · 1 h 30 · 2 h, défaut 1 h, recommandé inchangé (98 € contre 174 €). « 1 h 30 » tient à 360 px (sombre).
- Un choix hors de la tranche (lien de partage, plus rapide qui change pendant la recherche) passe au détour proposé le plus proche (à égalité, le plus long).
- **Écartés** : la grille de l'utilisateur (5 · 10 · 15 sous 15 min…) ; une version « racine carrée » (base 10, 15, 20, 30, 40 ; refusée pour 1 h 20) ; une échelle glissante (trois barreaux consécutifs de 10 min à 3 h : « trop éloignée de ma grille ») ; un défaut à 25 % (inutile avec la grille interpolée) ; une pilule « Auto » au détour exact (pas rond).
- **Doute** : sur un trajet court sans péage, les petits détours rapportent rarement 2 € : les pilules 10 et 20 min diront souvent « aucun détour rentable ».

### Couverture du prix réel des péages, lots 1 à 3 : **faits (3.4.0 à 3.6.0, 12 décembre 2026)**
- **Demande** : « continuer la couverture du prix des péages exact ». Plan en lots accepté par l'auteur : 1 (gares sans position : alias et positions OpenStreetMap), 2 (contrôle des axes) ; 3 (Sanef, SAPN) et 4 (A63, A65) plus tard.
- **Constat** : 90 noms de grille sur 583 sans position (5 200 couples perdus sur 35 600). Moitié : un autre nom dans le référentiel (« AMBOISE CH.RENAULT », « Amboise Chateau Renault ») ; le reste : gares récentes ou absentes.
- **Fait** (`outils/gares.mjs`) :
  - alias vérifiés par la distance à la ville (15 km au plus) ou par l'empreinte des prix (mêmes prix vers toutes les destinations communes : « ROMORANTIN » = « VILLEFRANCHE S/ CHER », 161 sur 161) ; Cofiroute donne aussi le numéro de sortie ;
  - `POSITIONS` : 5 gares absentes du référentiel placées d'après OpenStreetMap (bâtiment de la gare, ou échangeur) : Chalon Centre, Illiers-Combray, Reims Sud, Saint-Quentin-Fallavier (bretelle), Agen Ouest. Overpass refuse la connexion depuis la session d'essai : positions lues par Photon (même base) ;
  - accent perdu dans le référentiel (« Chamb�ry Nord ») ; « A7N » lu A7 ;
  - deux erreurs anciennes corrigées : « BEAUMONT SUR SARTHE » (A28) placé sur la barrière de Beaumont (A4, Lorraine), « ST GERMAIN L. » (A89) sur un échangeur de l'A11 : des prix de la Sarthe pouvaient s'appliquer sur l'A4. Un début de nom ne cherche plus sur une autre autoroute quand la grille donne la sienne.
  - Bilan : 517 noms placés sur 583 (493 avant), 27 268 couples (24 887), 456 gares (439).
- **Fait** (`tickets.js`, trouvé par le contrôle) :
  - une route gratuite de 1 km au plus entre deux tronçons payants (bretelle de l'A28 à l'A11 au nord du Mans) ne coupe plus le ticket (`JONCTION_KM`) ;
  - une barrière pleine voie jusqu'à 2 km après la fin (ou avant le début) du tronçon payant compte comme sortie (ou entrée) : la carte arrête le péage 1 km avant la barrière de l'A81 près de Vitré (`MARGE_BARRIERE`). Un échangeur hors du tronçon, non (piège trouvé à l'essai : l'entrée, juste avant le premier point payant, se perdait).
- **Contrôle** (mêmes réponses du serveur avant et après, 22 trajets) : 12 grands axes inchangés, 91 %, mêmes prix au centime, mêmes coupes ; avec 10 trajets d'essai partant de villes voisines des gares ajoutées : 74 % → 86 % des km payants au ticket. Gagnés : Brou, Illiers-Combray, Amboise → Paris, Agen → Bordeaux, Romorantin → Tours, Évron → Rennes (5,30 €). Beaumont-sur-Sarthe → Tours : avant, un faux ticket de 1,80 € sur 19 km (sortie au Mans) ; maintenant le bon (11,70 € jusqu'à la barrière de Saint-Christophe), mais 36 km encore payants après la barrière dépassent la tolérance de 30 km : le trajet garde le tarif au km. 191 tests.
- **3.4.1 (demande : « Réessaye avec Overpass »)** : Overpass répond « Your queries are permanently banned » (adresse de sortie des sessions cloud bannie) ; essai arrêté aussitôt. Méthode de remplacement, sur le serveur Valhalla déjà utilisé (OpenStreetMap aussi) : trajet depuis la ville, puis le nœud « gare de péage » franchi (`trace_attributes`, `node.type`) ; validée sur la barrière de Saint-Arnoult (même position que le référentiel). Placés : Gidy (A10, sortie 13.1), Connerré (A11, 6), Le Mans Centre Université (A11, 8) ; alias : Saint-Maixent / Lusignan = Soudan (A10, 31 ; même gare vue de Cofiroute et d'ASF), Argentan = la gare « Sées Argentan » (A28). 522 noms placés, 27 800 couples. Depuis la 3.3.2, sur 27 trajets : 68 % → 87 % des km payants au ticket ; 12 grands axes inchangés (91 %). 26 requêtes.
- **3.4.2 (audit contre un export OpenStreetMap fait par l'auteur ; accord : « toutes tes propositions »)** : 476 positions sur 481 à moins de 1,5 km d'une gare OSM. Les 5 autres, des barrières, sont sur la bonne autoroute (Valhalla `/locate`) mais décalées le long de l'axe ; 4 recalées sur la gare OSM : Pouilly-en-Auxois (9,7 km trop au nord, sur l'A6 : une entrée à Pouilly vers le sud n'avait pas de ticket), Val de Saône (A406), Saint-Exupéry (A432), Saint-Arnoult (A10, 1,6 km : la vérification de la 3.4.1 était trop large). La cinquième (Ormes, A26) n'a pas de gare OSM à comparer. Ajoutée : Deux-Chaises (A79, sortie 34, barrière APRR traversée par Moulins → Clermont ; prix de Montmarault + 0,40 €) : Moulins ↔ Clermont passent au ticket (7,70 €). Écartés après essai : Gondreville (A19), deux gares au même point (A77/N, A77/S) dont les prix diffèrent de 4,50 € : fondues, leurs 308 prix se contredisaient ; la seule A77/N placée donnait 14,40 € à Paris → Montargis par l'A77, qui sort en réalité à la barrière du Val-de-Loing (environ 4 €, absente des grilles) : laissées sans position (`SANS_POSITION`). Saint-Martin-Bellevue A41 N : placée, elle ne change rien (la barrière de l'A410, 170 m plus au nord, reste prise). Contrôle sur 37 trajets : 34 identiques, 3 gagnés (Moulins ↔ Clermont, Villefranche → Bourg) ; 12 axes inchangés (91 %). 460 gares, 28 048 couples, 268 couples contradictoires retirés (578). 192 tests.
- **3.4.3 (demande : « Lance Montreuil-aux-Lions »)** : les trois noms de Montreuil-aux-Lions ne font que deux gares, et le même nom ne désigne pas la même chez APRR et chez Cofiroute (« MONTREUIL AUX LIONS » : barrière chez l'un, échangeur chez l'autre ; preuve : écart constant avec Château-Thierry, + 2,60 € et + 4,80 €). Rangés sous un nom, leurs 252 prix se contredisaient et étaient tous retirés. `RENOMME` corrige le nom côté Cofiroute ; l'échangeur prend sa position du référentiel, la barrière celle de ses cabines (OSM : la moyenne du référentiel tombait sur la boucle de sortie de l'échangeur, une entrée à l'échangeur aurait payé 2,20 € de trop). Saint-Michel-de-Maurienne (A43) : échangeur et barrière sur la même place de péage, l'échangeur 2 € moins cher ; seule la barrière (trafic de passage) garde une position. Plus aucun couple contradictoire (578 avant la 3.4.2). Gagnés : Troyes → La Ferté-sous-Jouarre (21,00 €, sortie à l'échangeur), Modane ↔ Chambéry (14,40 €). 39 autres trajets inchangés. 461 gares, 28 566 couples. 193 tests.
- **Restent sans position** : Fontenay-le-Comte (ambigu avec Fontenay Ouest, prix différents), Gondreville (voir 3.4.2), Toulouse Sud-Ouest et Nord-Est (même barrière qu'un autre nom, autre direction, prix différents : les placer ferait écarter les deux), le Sud-Ouest d'ASF (un couple chacun) ; sorties de tronçons gratuits (Tours Centre, Joué-lès-Tours, Angers, Nantes) et bornes de grille, sans objet. Argentan → Alençon reste au km : la carte marque l'A88 payante 9,4 km avant la gare (au-delà des 8 km tolérés).
- **Escota** (constat de la 3.4.2, corrigé en 3.5.0) : les barrières à prix fixe du système ouvert sont bien dans les fichiers VINCI, mais en sections entre deux points (« MANDELIEU → ST LAURENT », 3,50 € : la barrière d'Antibes), sans couple qui porte leur nom. Voir 3.5.0.
- **En attente (décision de l'auteur)** : lot 4 (A63 Atlandes, A65 A'liénor : gares au référentiel, aucune grille chargée), tolérance de 30 km après le dernier paiement (Beaumont-sur-Sarthe → Tours).
- **3.4.4** : arrivée à Troyes par l'A26 : la carte arrête le péage 600 m avant la gare de Thennelières, que le tracé traverse ensuite. Un échangeur traversé (250 m) à 1 km au plus d'un bout du tronçon payant compte maintenant, en dernier recours (`MARGE_ECHANGEUR`, distance mesurée le long du segment) ; la décision de la 3.4.0 (« un échangeur hors du tronçon, non ») est assouplie d'autant. Gagnés : Reims → Troyes (13,30 €), La Ferté-sous-Jouarre → Troyes (21,00 €), chacun au prix du sens inverse. 40 autres trajets et toutes les coupes inchangés. 194 tests.
- **3.5.0 : barrières des systèmes ouverts** (recherche autonome, demande : « continue de chercher tant que tu n'as pas besoin de mon intervention »). Relevé des trajets en cache : 9 suites payantes sans ticket ne franchissent qu'une barrière à prix fixe (Muret sur l'A64, La Ciotat et Bandol sur l'A50, Thenon sur l'A89, Bénesse sur l'A63, Ancenis sur l'A11, Antibes sur l'A8). Le prix est dans les grilles, mais pas toujours sous le nom de la barrière : chez Escota, « AUBAGNE EST → LA CIOTAT » (1,40 €) est la sortie de La Ciotat, et la barrière coûte 2,60 € (« AUBAGNE EST → LE CASTELLET ») ; de même Antibes (3,50 €, pas 1,70 €), La Turbie (3,40 €, pas 1,20 €), Ancenis (10,40 €, pas 5,20 €). Le calcul automatique (« le seul couple de la barrière ») aurait donc été faux de moitié : table `OUVERTES` (`outils/gares.mjs`) faite à la main, 10 barrières, chaque prix vérifié sur des itinéraires publiés (Mappy, Ulys ; Le Crozet, sur un site tiers seulement). `gares-data.js` exporte `BARRIERES` ; `tickets.js` (`ouvertes`) : faute de ticket de gare à gare, une suite coûte la somme des barrières à prix fixe franchies (même garde-fou de prix au km). Contrôle sur les 77 trajets en cache : 9 gagnés (Marseille → Toulon et Aix → Toulon 5,20 € ; Toulouse → Bayonne et Pau → Toulouse + 1,80 € ; Clermont → Bordeaux + 8,60 € ; Nantes → Paris + 10,40 € ; Bayonne → Bordeaux 4,30 € ; Marseille → Nice et Nice → Toulon 3,50 €), 68 inchangés, coupes inchangées ; 12 axes : 91 % → 94 % des km au ticket. Écartée : Saint-Exupéry (A432, « Système Ouvert » 2,30 €), prix non confirmé. 196 tests.
- **3.5.1 : tronçon fermé de l'A8 (Escota)**. La grille nomme ses barrières d'entrée et de sortie par le bout du tronçon : « ORIGINE A8 » (ticket pris à La Barque), « AUBAGNE EST » (ticket à Aubagne, sur l'A52), « ORIGINE A57 TOULON » (Puget-Ville), « MANDELIEU » (paiement au Capitou), et l'échangeur « BELCODENE » (A52, sortie 33 : ses cabines sont sur la bretelle ; en barrière, Aix → Aubagne y payait un ticket de trop). Placées : trois par alias sur les barrières du référentiel, deux (A52, absentes du référentiel) sur leurs cabines OpenStreetMap. Plus la barrière de Saint-Isidore (Nice, système ouvert, 1,50 €). Vérifié sur de vrais trajets, au centime de Mappy : Aix → Cannes 17,70 €, Aubagne → Cannes 18,40 €, Toulon → Cannes 13,60 €, Aubagne → Fuveau 2,10 € (Belcodène), Nice → Menton 3,40 € (La Turbie). Corrigé au passage (présent en 3.5.0) : la bretelle de Monaco passe à 220 m de la barrière de La Turbie sans la franchir, et Nice → Monaco recevait 3,40 € ; une barrière à prix fixe doit maintenant être à 150 m au plus du tracé (`RAYON_BARRIERE` ; passages réels : moins de 120 m). Nice → Monaco revient au tarif au km (sa sortie à péage, 2,40 €, n'est pas comptée). Trouvé à l'essai Marseille → Nice (64 trajets) : quand la carte fait un seul tronçon payant de Toulon à Antibes, la chaîne payait la sortie d'Antibes depuis Mandelieu (1,70 €) au lieu de la barrière (3,50 €) ; une barrière à prix fixe franchie se paie maintenant aussi au milieu d'une chaîne de tickets (`chaine`, `fixes`), et ses couples de grille (ceux de l'échangeur voisin) ne servent pas de ticket après elle. Sur 85 trajets en cache : 10 changés, tous attendus, coupes inchangées ; 12 axes : 94 % → 98 % des km au ticket (Marseille → Nice : 18,40 € + 3,50 €). 467 gares, 28 619 couples, 11 barrières à prix fixe. 198 tests.
- **3.6.0 : Sanef et SAPN au ticket (lot 3)**. Le site de Sanef refuse les robots (Cloudflare, accès ouvert par l'auteur sans effet) : l'auteur a téléchargé les trois grilles PDF 2026 (Sanef, SAPN, grille modulée de l'A1). `outils/sanef.mjs` les lit avec `pdftotext -bbox` (position de chaque mot) : tableau en escalier, colonne d'une case lue au bord gauche du nom des lignes, une gare devient colonne quand la ligne suivante s'allonge d'une case (les demi-échangeurs de Meaux et Saint-Jean n'en ont pas), noms sur deux lignes recollés, péages à prix fixe hors tableau à part. Sortie dans `outils/grilles/sanef.csv` et `sapn.csv` (1 367 et 158 lignes), lus par `outils/gares.mjs`. Contrôle de la lecture : 20 gares Sanef de l'A4 et de l'A26 sur 20 coûtent, au centime, l'écart des deux tickets APRR de part et d'autre de Charmont. Placement : une quarantaine d'`ALIAS` vérifiés (grille modulée : noms du référentiel en tête de colonne ; sinon distance et prix), A13 en flux libre (la grille vend par groupes de sorties, un par zone gratuite entre deux portiques : chaque groupe placé aux deux bouts de sa zone, `POSITIONS` à plusieurs points), `EN_PLUS` pour trois barrières dont la carte fait commencer le péage plus loin (Coutevroult : 4,5 km ; Setques : l'A26 est payante 32 km de plus, au-delà des 30 km tolérés ; Metz, péage vers Strasbourg). Barrière de Montesson (A14, flux libre, 10,80 €) dans `OUVERTES`. Essayée puis écartée : élargir partout la tolérance (`MARGE_BARRIERE` 5 km, `RESTE_KM` 35 km) ; elle comptait deux fois la barrière de Saint-Isidore sur Antibes → Nice. Vérifié sur de vrais trajets, tous égaux à la grille : Paris → Lille 18,90 € (Ulys : 18,90 €), Reims 12,60 €, Metz 29,50 €, Strasbourg 44,70 €, Calais 25,20 €, Boulogne 25,00 €, Amiens 10,20 € ; Paris → Rouen 18,30 € (Montesson + 3,00 € + 4,50 €), Caen 28,80 €, Deauville, Le Havre ; Calais → Reims, Lille → Reims, Reims → Metz, Metz → Strasbourg, Le Havre → Amiens, Rouen → Caen. Sur 101 trajets en cache : 18 gagnés, aucun ancien changé ; coupes : 15 trajets en gagnent, une seule ancienne liste change (Reims → Dijon : coupes de plus sur l'A26 Sanef, même ticket de base) ; 12 axes : 98 % → 100 % des km au ticket. Le nom affiché d'une gare coupée perd son « N°… » (le numéro de sortie s'affiche à part) ; « de », « la » restent en capitale (« Vallee De La Somme »), comme sur les autres réseaux (décision de l'auteur). 559 gares, 30 037 couples, 12 barrières à prix fixe, 0 couple contradictoire. 203 tests.
- **À étudier (trouvé en 3.6.0)** : A14 gratuite à Montesson en semaine (hors jours fériés) pendant la fermeture du tube nord du tunnel de Saint-Cloud (A13, sens Paris → province, 16 novembre 2026 à fin août 2027), d'après la presse : l'appli compte encore 10,80 €. Précisé ensuite : vers la province du 16 novembre 2026 au 30 juin 2027, dans les deux sens en juillet et août 2027 (fermeture du viaduc), classes 1, 2 et 5 ; l'entrée de Chambourcy reste payante. **Décision de l'auteur (3.6.1) : signalée dans « Méthode de calcul », pas déduite.** Pas comptés : modulation du week-end de l'A1 (vers Paris), tarif réduit de Montesson (6,60 €), sorties à péage fixe (Vallée de la Hem, La Neuvillette, Saint-Witz, Chambourcy). Sans position : Freyming-Merlebach (A320), Chenard (A29), La Haie-Tondue (A13), Bonnières-sur-Seine (A13a), Meaux / Crécy (A140) ; Saint-Romain-de-Colbosc (à 250 m de la barrière d'Épretot, comme Saint-Michel-de-Maurienne) ; noms Cofiroute « REIMS - TAISSY » et « REIMS - TINQUEUX ». Départ de Saint-Omer : l'échangeur de l'Audomarois est à 150 m de la barrière de Setques, pas essayé.
- **3.7.0 : Atlandes (lot 4, demande de l'auteur : « 3a »)**. Source trouvée : l'arrêté du 28 janvier 2026 relatif aux péages des petites sociétés (ATMB, SFTRF, CEVM, ALIS, ARCOUR, ADELAC, A'LIÉNOR, ALICORNE, ATLANDES, ALBEA, ARCOS, ALIAE ; Journal officiel du 30 janvier 2026). Annexe IX : A63 entre Salles et Saint-Geours-de-Maremne, 4,40 € (classe 2 : 6,60 €) à chaque barrière. `A_LA_MAIN` (`outils/gares.mjs`) : prix saisis à la main, rangés comme un péage à prix fixe (`OUVERTES`) ; barrières placées par alias sur le référentiel (un point par sens). La carte ne marque payants que les abords des barrières (6 et 11 km) : chaque suite paie sa barrière. Gagnés : Bordeaux → Dax 8,80 € (100 % au ticket), Bayonne → Bordeaux 13,10 € (avec Bénesse). Sur 101 trajets en cache : 1 changé, coupes inchangées. 561 gares, 14 barrières à prix fixe. Le même arrêté donne les grilles de l'A65 (A'liénor), de l'A41 nord (ADELAC) et de l'A28 (ALIS) : à lire (accès au Journal officiel demandé à l'auteur).
- **Essai dans le navigateur (3.12.4, 12 décembre 2026)** : Rouen → Le Mans (1031 × 689 et 412 × 960) : recommandé par Alençon, ticket coupé à Brionne et Gacé, 69 € (−16 € pour +28 min), péage 27 € ; lecture correcte sur les deux écrans. Bayonne → Hendaye (1031 × 689) : A63 14 €, recommandé sans péage 7 € (+17 min). **Idée écartée par l'auteur (3.13.0)** : les noms de gares de Cofiroute s'affichent sans accent (« Gace » pour Gacé) ; laissés tels quels.
- **Fait en 3.12.4 (Mâcon ↔ Grenoble)** : la barrière AREA de Saint-Exupéry (A432, « Système Ouvert », 2,30 €) passe dans `OUVERTES` : Paris → Grenoble et Mâcon ↔ Grenoble la paient (cabines à 80-100 m du tracé, barrière large). Elle a révélé un défaut de la chaîne : un ticket repris à une coupe, jamais payé, s'effaçait à une barrière à prix fixe (Grenoble → Mâcon, coupe à Moirans : 11,80 € de « gain ») ; la chaîne est désormais impossible dans ce cas. **Écarté** : un couple Villefranche-Limas → La Boisse déduit par différence (Mâcon Sud n'a pas de ticket vers La Boisse) : les écarts entre « X → La Boisse » et « X → Villefranche-Limas » vont de 1,20 à 5,50 € selon X, la grille n'est pas additive. Mâcon Sud → Grenoble garde 80 km au tarif au km. 186 trajets : 3 changés ; 217 tests.
- **Fait en 3.12.3 (lot c, A77, et ce qu'il a fait trouver)** : la grille APRR range 13 péages en « Système Ouvert », une ligne chacun, presque tous perdus à la lecture (réparation des noms coupés, qui ne gardait que les noms vus 5 fois). Ajoutés à `OUVERTES` (barrières pleine voie) : Val-de-Loing (« DORDIVES », A77, 6,00 € : sa distance tarifaire est celle de Fleury, le ticket pris à Fleury s'y rend ; la note de 3.4.2, « environ 4 € », n'avait pas de source), Myennes (A77, 4,20 €), Quincieux (A46, 3,60 €), Vichy (A719, 1,20 €), Fontaine (A36, 3,10 €). Quincieux et Vichy recalées sur OpenStreetMap (référentiel à 2,6 et 10 km). Paris ↔ Montargis 6,00 € ; Paris ↔ Nevers 6,00 + 4,20 € ; Besançon → Mulhouse + 3,10 € ; Clermont ↔ Vichy + 1,20 €. 179 trajets : 5 changés ; coupes inchangées ; 216 tests. Prix de la grille, pas vus sur un itinéraire publié. Gondreville (A77/A19) reste sans position (raison de 3.4.2).
- **Écarté (3.12.3)** : Troyes → Château-Thierry, 191 km « sans ticket » : le point d'arrivée de l'essai est sur l'A4 même, le trajet n'en sort pas ; Thennelières → Montreuil existe (21,00 €).
- **À étudier (trouvé en 3.12.3)** : Mâcon ↔ Grenoble : voir 3.12.4. Sorties à péage d'APRR (Le Tourneau 3,80 €, Genay, Mionnay…) : voir 3.13.0.
- **Fait en 3.13.0 (bretelles à péage)** : 44 bretelles (`RAMPES`, cabines prises dans l'export OpenStreetMap des péages) comptées quand le tracé passe sur une cabine (5 m) dans les 3 premiers ou derniers km d'une suite payante : Dourdan → Paris 1,70 €, Mansac (A89) 1,00 €, Condrieu 1,10 €, Cassis 1,10 €, Cagnes Est 0,70 €, Survilliers 1,00 €. Garde-fous trouvés aux essais : à 20 m, Paris → Bordeaux payait la bretelle de Chambray, le long de l'A10 (rayon ramené à 5 m) ; Capbreton et Biarritz sont sur la place d'une barrière, Gerzat sur celle de Clermont (une seule se paie : bretelle ignorée à moins d'1 km d'une gare des billets) ; sur un réseau ouvert la bretelle fait payer ceux qui ne passent pas la barrière (ignorée quand la suite en paie une). Bug corrigé au passage : la fenêtre de fin était vide quand la suite finit au dernier point du tracé. Écartées : Vienne, Thenon Est, Lestelle, Monaco, La Turbie, Lussé, Chambourcy, Nécy, Cruseilles (couple ambigu ou cabine sur une barrière). 221 trajets : 6 changés, coupes inchangées ; 219 tests. **Écarté par l'auteur** : les accents des noms de gares (« Gace ») restent tels que dans les grilles.
- **Fait en 3.14.0 (bretelles écartées revues)** : Chambourcy (A14, 2,60 €) : cabines du référentiel des gares recalées sur la route ; Saint-Germain → Rouen n'a plus 4 km au km. Thenon Est (A89, 4,60 €) : sur la place même de la barrière de Thenon (8,60 €) ; une bretelle à moins de 50 m d'une barrière payée au début ou à la fin du trajet la remplace (Thenon → Périgueux 4,60 €). Restent écartées : Vienne (ticket), Lestelle (sans prix), Monaco et La Turbie (gares de la grille), Lussé (tunnel Maurice-Lemaire, déjà compté), Nécy (prix selon le sens), Cruseilles. Essai navigateur de la 3.13.0 : Dourdan → Paris, ticket DOURDAN 1,70 € sur les 6 trajets payants, lecture correcte sur les deux écrans ; la synthèse arrondit le péage à 1 € pour que les parts tombent juste. 230 trajets : 6 changés ; coupes inchangées ; 220 tests.
- **Fait en 3.15.0 (trous de couverture, lot B)** : inventaire des 237 trajets en cache (97,5 % des km au ticket avant, 98,1 % après). A19 : Gondreville placée sur ses bretelles (type « R », franchie à 5 m ; entrée ou sortie jusqu'à 30 km du bout) : Souppes ↔ Orléans 16,00 €, Pithiviers → Montargis 9,80 € ; la barrière de Dordives, à 470 m, n'est plus prise pour entrée faute d'être franchie. Monaco : Nice Est → Monaco 2,40 € à la place de Monaco (Nice ↔ Monaco, Cannes et Eze ↔ Monaco). Neuillé-Pont-Pierre → Tours 1,70 € : la bretelle compte quand elle est l'entrée retenue. 8 trajets changés ; coupes : 3 nouvelles sur l'A19 ; 222 tests. **Restent au km** : l'A41 vers Cruseilles (décision de l'auteur), et quelques km de routes suisses marquées payantes (vignette) autour de Genève. Faux trou : Troyes → un point d'essai posé sur l'A4, sans sortie.
- **Fait en 3.16.0 (Mâcon ↔ Grenoble)** : La Boisse (place de La Côtière, A432) dans `OUVERTES` à 2,40 € (« Système Ouvert » de la grille APRR), marquée « vend aussi des tickets » : un ticket en main jusqu'à elle s'y paie (Chalon → La Boisse 17,50 €, Fleury → La Boisse 46,80 € inchangés), sinon le prix fixe. Mâcon Sud ne vend aucun ticket vers l'A42 ou l'A432 : Limas 6,00 € puis La Boisse 2,40 € ; Mâcon ↔ Grenoble 24,40 €. **À confirmer** : aucun prix publié trouvé ; écart de 4,10 € avec Mâcon Nord (12,50 € jusqu'à La Boisse), d'où des tickets coupés de 3 à 4 € sur Chalon → Grenoble (sortie à Mâcon Sud, Belleville, Villefranche-Nord). Couverture des 240 trajets en cache (France seule) : 99,0 %. 223 tests.
- **En attente (plus tard, décision de l'auteur du 15 décembre 2026)** : présenter l'appli à Roulemap (appli française dont l'auteur aimerait aider le développement) : une page qui dit ce qu'elle calcule et comment. Lié : dépôt public plus léger (outils de construction dans le dépôt privé). **Pas maintenant** : déplacer les outils risque qu'une session sans le dépôt privé ne les trouve plus et refasse le travail ; gain faible (≈ 250 Ko, l'historique les garde). À revoir au moment du partage (par exemple, un export propre de l'appli et de ses données).
- **Audit du réseau à péage (15 décembre 2026)** : une autoroute à péage sur deux gares extrêmes, dans les deux sens (136 trajets, 54 autoroutes) : **96,6 % des km payants au prix officiel**, 32 trous (528 km), dont beaucoup dans un seul sens (effets de bord de la méthode, à vérifier). Plus longs : A20 près de Montauban, A709/A9 à Montpellier, A42, A410/A41 nord, A88/A28 autour d'Argentan. Outil et détail dans le dépôt privé. **Fait en 3.24.2 (5 plus gros trous, demande de l'auteur)** : deux vrais défauts de `tickets.js` (bornes), trois faux trous. (1) A20 : trajet qui part de la barrière de Gignac ; l'échangeur de Martel, à 330 m, au même km, était pris pour entrée (aucun prix) : quand la gare retenue au bout n'est que voisine (plus de 150 m), une barrière franchie passe devant ; une gare déjà franchie garde sa place (une première version plus large changeait Le Boulou, Mussidan, l'A40 et l'A65 : écartée). (2) A42 : la carte arrête le péage 600 m avant Pont-d'Ain, et la barrière de La Côtière, 37 km plus tôt, était prise pour sortie ; si la chaîne échoue, l'échangeur traversé juste au-delà du bout est essayé (`autre`). Faux trous, vérifiés sur de vrais trajets : Montpellier (A709/A9 : le trajet d'audit part d'une barrière de la traversée urbaine et fait demi-tour ; Montpellier ↔ Nîmes, Sète, Lunel au ticket), Annecy ↔ Genève (10,20 €, au ticket), autour d'Argentan (Caen, Alençon, Le Mans : 100 %). **Audit : 96,6 % → 97,6 %** ; 16 grands axes identiques au centime ; 228 tests. **À étudier** : l'audit part de la position des gares (souvent une cabine), ce qui fabrique de faux trous ; partir des villes voisines des bouts de chaque autoroute donnerait un taux plus juste. Restent les petits trous (moins de 21 km chacun).
- **Fait en 3.24.3 (petits trous, demande de l'auteur : « B »)** : les 30 petits trous de l'audit sont presque tous des effets de bord (le trajet d'audit finit pile sur une cabine, souvent après un demi-tour, et ce dernier morceau n'a ni entrée ni sortie). Vérifiés par 28 trajets de ville à ville dans les mêmes zones (Tours, Dourdan, Aix, Pau, Vichy, Toulouse, Metz, Saint-Étienne, Nice, Niort, Villefranche, Sisteron, Senlis, Chambéry, Tancarville, Amiens) : tous au ticket, sauf un vrai défaut corrigé : **Tours → Le Mans** sans ticket (le retour en avait un, 8,90 €) : la carte marque l'A28 payante 36 km avant la barrière de Saint-Christophe ; l'entrée ne tolérait que 30 km (la sortie : 40 km depuis la 3.12.2). Si la chaîne échoue, la première barrière jusqu'à 40 km du début est essayée (`autres` dans `bornes`). Audit et 16 grands axes inchangés ; 228 tests. **À vérifier** (fonctionnement réel inconnu, pas deviné) : Paris → Senlis (9 km d'A1 marqués payants avant la sortie de Senlis, aucun prix dans la grille Sanef depuis Paris) ; Dourdan → Orléans 13,70 € (1,70 € de Dourdan à la barrière de Saint-Arnoult en plus du ticket) contre 12,00 € dans l'autre sens.
- **« Ticket coupé » renommé (3.24.1, choix de l'auteur : « ça ne me parle pas »)** : « Sortir et re-rentrer au péage » (réglage, méthode, qui garde « ticket coupé » entre guillemets) ; « · sortie-rentrée à Vierzon » sur les trajets et dans le détail ; « Sorties-rentrées » dans l'avancement. Noms internes (code, notes de version anciennes) inchangés.
- **Réglages allégés : fait (3.24.0, 15 décembre 2026, propositions acceptées par l'auteur : « c'est lourd, pas très dense, pas très élégant »)** : une ligne par option, libellé à gauche, interrupteur à droite, sans texte d'aide dessous (l'explication est dans « Méthode de calcul ») : Voyage pro, Comparer à 110, Ticket coupé ; « Trafic TomTom » en ligne repliée avec son état (« Sans clé », « Clé active »), la clé et un mode d'emploi d'une ligne au toucher (le reste dans la méthode) ; un seul champ prix, à côté du carburant (prix du jour tant qu'on n'y touche pas, une saisie passe en prix manuel, lien « Prix du jour » pour y revenir ; interrupteur retiré) ; barème des IK en une ligne ; « Vider le cache » en petite ligne discrète tout en bas (gardé, choix de l'auteur) ; blocs Péage, Autoroute, Trafic et Cache fondus dans « Itinéraires ». Écarté : retirer 110 et ticket coupé des réglages (l'auteur les garde).
- **Fait en 3.23.0 (péages sans condition, demande de l'auteur : « fais tout ce qui est normal sans condition »)** : A150 (ALBEA) : barrière unique, 4,20 € (classe 2 : 6,70 €), prix de l'arrêté (annexe X), cabines OpenStreetMap ; SAPN « YVETOT / A150 » placée (l'A150 rejoint l'A29 sans cabine) : Rouen → Le Havre 9,90 € (4,20 + 5,70), au km avant. A79 (ALIAE, flux libre, annexe XII) : six portiques, une paire de part et d'autre de l'échangeur du Montet, de Montbeugny et de Molinet (nœuds « toll_gantry » de Valhalla, mêmes positions dans les deux sens) ; un portique seul : prix « Ouest » ou « Est » ; les deux : prix « Transit », moins que la somme (`TRANSITS`, `transitsTrajet`, sur tout le trajet : la carte coupe parfois le péage entre deux portiques). Montmarault ↔ Digoin 4,40 € (+ 0,60 € de Deux-Chaises vers l'ouest), Moulins → Digoin 3,20 €, Le Montet → Digoin 4,30 €. 16 axes comparés avant et après : seul Moulins → Digoin change ; Paris → Lyon 41,30 €, Lyon → Marseille 28,10 €, Paris → Bordeaux 60,90 € inchangés. 226 tests.
- **Réglage « Autres autoroutes » (€/100 km) retiré (3.23.0, demande de l'auteur)** : à 99 % des km payants au prix officiel, un réglage pour le reste n'apporte rien et allège les réglages. La valeur (9 €/100 km, `DEF.peage`) reste dans « Méthode de calcul ».
- **Pas fait, laissé au tarif moyen (décision de l'auteur, 3.23.0 : « les trucs avec condition, on laisse »)** : A355 (contournement de Strasbourg : prix selon le jour et l'heure, 18 plages) ; tarif réduit des véhicules électriques sur l'A79 ; portique « Ouest » de Deux-Chaises (0,20 €, sur une bretelle, pas vu sur les tracés) ; périphérique nord de Lyon (prix officiel introuvable). Trouvé au passage : de Montmarault vers l'est, la barrière APRR de Deux-Chaises (0,60 €) n'est pas comptée (déjà le cas avant ; vers l'ouest, oui).
- **Fait en 3.17.0 (suite de la couverture)** : Nécy (A88) en bretelle (« Falaise Ouest → Nécy », 1,80 € ; Caen → Argentan au ticket). Échantillon élargi de 42 trajets sur des autoroutes pas encore testées (Lille → Reims, Bordeaux → Toulouse, Aix → Nice, Clermont → Saint-Étienne, Metz → Reims…) : tous à 100 %, sauf le périphérique nord de Lyon et l'A1 suisse. Couverture des 273 trajets en cache, France seule, ouvrages comptés à part : 99,2 % (99,86 % sans le faux trou d'un point d'essai posé sur l'A4). Faux trous vérifiés : tunnel Prado-Carénage et pont de Tancarville (ouvrages, déjà comptés), Coutevroult (A4 : la carte coupe 1,2 km avant une portion gratuite, ticket trouvé, environ 0,10 € compté en trop au km). **En attente** : le périphérique nord de Lyon (BPNL, péage de la Métropole, 6 à 7 km) : tarif officiel introuvable depuis la session (site de la Métropole hors du réseau autorisé ; un guide tiers donne 2,20 € en 2025, non vérifié) ; à ajouter dans `ouvrages.js` avec un prix sûr. Restent au km : l'A41 vers Cruseilles (décision de l'auteur). 223 tests.
- **Fait en 3.12.2** : jusqu'à 40 km payants tolérés après la dernière barrière payée (`APRES_BARRIERE_KM`, 30 km avant ; l'entrée garde 30 km). Le Mans → Tours : après la barrière de Saint-Christophe (A28), la carte marque encore 36 km payants (A28 puis A10 dans Tours), compris dans son prix : 11,70 € depuis Beaumont-sur-Sarthe, 26,00 € depuis Argentan. 2 trajets changés sur 176, aucun autre à 35 ou 40 km.
- **Fait en 3.12.1 (inventaire des trous, 176 trajets en cache : 95,7 % des km payants au ticket)** : une gare à deux positions (échangeur et barrière) ne compte plus que la première vue ; les barrières traversées sont cherchées par leur position de barrière. Annecy → Lyon : 17,70 € (120 km au tarif au km avant). 1 trajet changé, 96,3 %.
- **Fait en 3.12.0 (lot b)** : barrières pleine voie de Biarritz (2,80 €) et de Biriatou (2,00 €) dans `OUVERTES` ; Bayonne → Hendaye 4,80 €, Bordeaux → Hendaye 100 % (5 barrières), Bayonne → Saint-Jean-de-Luz 2,80 €. 176 trajets en cache : 7 changés, tous sur l'A63 basque ; coupes inchangées ; 214 tests. Prix de la grille ASF, pas trouvés sur un itinéraire publié (recherche web sans résultat) : à confirmer. Restent hors compte les cabines de bretelle (Ondres → Mousserolles 1,00 €, Bayonne Sud → Nord 0,80 €, Saint-Jean-de-Luz Sud → Nord 0,70 €…), comme les autres sorties à péage des systèmes ouverts (3.5.0).
- **Trouvé en 3.7.0** : Bayonne → Hendaye (A63, ASF) : 31 km sans ticket, les gares basques de la grille ASF (« BAYONNE MOUSSEROLLES », « ST JEAN DE LUZ NORD »…) n'ont pas de position. Bordeaux → Pau et Mont-de-Marsan : fait en 3.8.0.
- **3.8.0 : A65 (A'liénor, fin du lot 4)**. L'auteur a ouvert l'accès au PDF de l'arrêté (Journal officiel). `outils/jo.mjs` lit l'annexe VII avec `pdftotext -bbox` : escalier, un prix sous le nom de la gare de sa colonne, noms sur plusieurs lignes, « - » et cases vides sans prix ; 10 gares, 41 couples. Pas de barrière aux bouts de l'A65 : la grille ASF vend l'A62 et l'A64 jusqu'aux « LIMITE A62-A65 » et « LIMITE A64-A65 », placées avec « Langon (A62) » et « Pau (A64) » d'A'liénor aux jonctions (une gare « B » : la chaîne des tickets y passe d'une grille à l'autre ; au nord, deux points, bretelles vers Bordeaux et vers Toulouse). La carte marque l'A65 gratuite sur 5 km à Aire-sur-l'Adour : la gare « centre » est placée aux deux bouts, comme les groupes de l'A13 (Langon → centre → Pau : 28,80 €, ticket entier 28,90 €). Vérifié sur de vrais trajets (une vingtaine de requêtes) : Bordeaux → Pau 33,00 € (3,80 + 19,10 + 9,70 + 0,40), Pau → Bordeaux, Bordeaux → Mont-de-Marsan 17,50 €, Toulouse ↔ Mont-de-Marsan 32,30 €, Mont-de-Marsan ↔ Tarbes, Langon → Pau 30,00 € (presse : 30,20 €). Sur 114 trajets en cache : 9 gagnés, aucun ancien changé ; coupes : 9 trajets en gagnent (la grille de l'A65 rend la coupe à Bazas rentable, 3,40 € sur Bordeaux → Pau). 571 gares, 30 108 couples. 207 tests.
- **Mise à jour annuelle outillée pour Sanef, SAPN, A63 et A65** (demande de l'auteur, 12 décembre 2026) : skill `maj-annuelle` et `docs/MAINTENANCE.md` (1 bis, points 2 et 3) : demander d'emblée les PDF Sanef et SAPN à l'auteur, lire l'arrêté du Journal officiel avec `outils/jo.mjs`, contrôles et repères, mention temporaire de l'A14 à retirer après août 2027.
- **3.9.0 : A41 nord (ADELAC, lot 2a)**. Pas de grille à ajouter : à Saint-Martin-Bellevue, gare commune de l'A41 nord et de l'A410, AREA vend un ticket par branche, et celui de l'A41 nord compte aussi l'A41 nord (vers toutes les gares d'AREA, 8,40 € de plus que depuis l'échangeur d'Allonzier, le prix de l'arrêté ; classe 2 : 15,60 €). Le nom « ST MARTIN BELLEVUE A41 N » n'était pas placé, et celui de l'A410 était à la gare commune : tout trajet par l'A41 nord payait le ticket de l'A410 (5,10 € au lieu de 10,20 € vers Annecy ; Valhalla y fait passer aussi les trajets depuis Annemasse, par l'A40 gratuite). Chaque nom est placé au début de sa branche (« B »). Nouvelle règle de la chaîne : un ticket repris à une barrière et jamais payé, à plus de 2 km de la fin, laisse le prix inconnu (sinon, vers Bellegarde, les 22 km d'A40 d'ATMB après l'A41 nord passaient pour gratuits). Sur 135 trajets en cache : 12 changés, tous sur l'A41 nord (Paris → Annecy : 10,20 € au lieu de 5,10 € pour la fin) ; l'A410 (La Roche-sur-Foron, Thonon, Chamonix) garde 5,10 €. 572 gares, 30 158 couples. 209 tests.
- **À étudier (trouvé en 3.9.0)** : ATMB : fait en 3.10.0. Saint-Julien → Copponex (2,90 €) et → Cruseilles (« BSE Nord », 8,00 €) pas comptés : les cabines de Copponex sont à 60-85 m de l'A41 nord, une barrière à prix fixe y ferait payer les trajets qui passent. **Décision de l'auteur (3.10.0) : laissés de côté.**
- **3.10.0 : ATMB (A40 en Haute-Savoie)**. Annexe I de l'arrêté (« autoroute blanche B41 ») : `outils/jo.mjs` lit maintenant les prix alignés à gauche, les cases « x » et une ligne à deux gares (« Findrol Scientrier ») ; 17 gares, 131 couples (les « 0,00 » de la zone gratuite autour de Genève sont ignorés). À l'ouest, la grille APRR compte déjà ATMB jusqu'à Viry : « Saint-Julien » est placé à la barrière de Viry, « Bellegarde » et « Eloise » sur leurs gares APRR (une gare chacune, aucun couple contradictoire). À l'est : Annemasse à la barrière de Nangy, Findrol à la sortie 15 (la carte y arrête le péage, puis le reprend à l'échangeur de l'A410, Scientrier), Bonneville, Cluses, Sallanches ; gratuits au-delà de Sallanches. Défaut de la 3.9.0 corrigé : la gare de l'A41 nord, à 400 m de l'A40, était prise pour l'entrée des trajets par l'A40 vers Bellegarde ; déplacée de 2,7 km vers le sud. Vérifié sur une trentaine de trajets (31 requêtes) : Genève → Chamonix 7,00 € (2,20 + 4,80, le prix de la grille), Chamonix → Annecy 4,80 + 5,10 €, Annecy ↔ Bellegarde 10,20 + 4,40 €, Genève → Bellegarde 4,40 €, Chamonix → Lyon 4,80 + 2,20 + 18,90 €, Annecy → Cluses 5,10 + 2,30 €. Sur 149 trajets en cache : 20 changés, tous en Haute-Savoie et dans l'Ain. Axes : 100 %. 580 gares, 30 209 couples. 211 tests.
- **Fait en 3.10.1 (trouvé en 3.10.0)** : la chaîne paie désormais à la dernière barrière qui a un prix (avant une coupe ou une barrière à prix fixe) ; sur 149 trajets en cache, seul Paris → Annecy change (54,60 € jusqu'à Viry), coupes : 1 différence. 212 tests. Constat : Paris → Annecy paie 22,20 € à la barrière de Pouilly-en-Auxois puis 30,20 € jusqu'à Viry (52,40 €), alors que Paris → Chamonix fait un seul ticket Fleury → Viry (54,60 €) : faute de prix jusqu'à la sortie, la chaîne paie à la première barrière qui a un prix, peut-être une barrière de bretelle (l'A38). Payer plutôt à la dernière barrière qui a un prix ? À essayer sur tous les trajets en cache.
- **3.11.0 : A28 (ALIS) et A88 (Alicorne), lots 2a et c**. Constat : la grille Cofiroute vend déjà les tickets d'ALIS (Alençon Nord → Roumois 34,80 €) et du sud de l'A88 (« ARGENTAN » = gare de Sées : vers Alençon, 10,50 € = 4,10 € + 6,40 €, prix de l'arrêté). Manquaient : la barrière de Ronai (A88 nord, 4,60 €, `OUVERTES`), les couples du nord d'ALIS (Bernay → Roumois 6,60 €, grille de l'arrêté, noms ramenés à ceux de Cofiroute, aucun couple contradictoire), « ARGENTAN » en barrière (à 9 km du début du péage, entrée depuis Caen) et « ORBEC » (sortie de Broglie). Nouvelle règle de la chaîne : une entrée sans aucun prix (gare de l'A13 au début de Rouen → Alençon) prend le ticket à la première barrière, à 30 km au plus. `outils/jo.mjs` : trois alignements de prix essayés par tableau (A28 : juste à droite du nom), ligne sans prix permise (A88). Sur 164 trajets en cache, 11 changent, tous en Normandie, tous de « tarif au km » à « ticket » ; 12 grands axes à 100 %. 214 tests.
- **À étudier (trouvé en 3.8.0)** : le même arrêté donne les grilles de l'A41 nord (ADELAC, déjà lue par `outils/jo.mjs` ; en fait comprise dans le ticket AREA, voir 3.9.0), d'ATMB (fait en 3.10.0), de l'A88 et de l'A28 (faits en 3.11.0), de l'A150 (ALBEA), de l'A355 (ARCOS) et de l'A79 (ALIAE) ; mises en page différentes, sauf l'A41.
- **À étudier (trouvé en 3.5.0)** : Atlandes (A63) : fait en 3.7.0. Sorties à péage des systèmes ouverts (Cassis, Gerzat, Terrasson, Monaco, La Turbie échangeur…) : prix connus, pas comptés quand le trajet y entre ou en sort.
- **À étudier (trouvé par l'audit 3.4.2)** : Saint-Michel-de-Maurienne : une entrée depuis la ville paierait 2 € de trop ; barrière du Val-de-Loing (A77), absente des grilles ; péage de l'A41 nord (ADELAC) non compté (Saint-Julien-en-Genevois → Chambéry : 10,70 €, sans lui ; fait en 3.9.0, 15,20 €) ; portiques en flux libre de l'A79 non comptés quand le ticket de Deux-Chaises s'applique (une quinzaine de km tolérés avant la barrière).

### Le plus rapide change de prix pendant le calcul : **laissé (12 décembre 2026)**
- **Constat de l'auteur** (téléphone, long trajet, avec trafic) : « Le plus rapide » passe de 159 € (434 km, 3 h 44, à « Itinéraires 5/10 ») à 156 € (427 km, 3 h 36) à la fin.
- **Causes possibles** : un trajet plus rapide trouvé plus tard (autres réglages, combinaisons, étapes, exploration ; ici, km différents) ; péages exacts lus en phase 4 seulement (tarif moyen au km avant) ; trafic (temps, et donc le plus rapide). Pas mesuré.
- **Piste proposée** : lire les vrais péages du plus rapide dès qu'il apparaît (aucune requête de plus, seulement plus tôt). **Décision de l'auteur : laisser en l'état.**

### Garder les résultats au rechargement de la page : **fait (3.2.0)**
- **Demande** (12 décembre 2026, un collègue de l'auteur) : ne pas perdre les résultats quand la page se recharge. Cas réel : l'appli installée, fermée par le téléphone en arrière-plan, se recharge au retour.
- **Choix de l'auteur** : garder les réponses des serveurs plutôt que les résultats eux-mêmes (le calcul reste le même, une recherche interrompue reprend où elle en était) ; le temps de l'onglet ; prix, météo et trafic rejoués tels quels (pas de nouvelle requête TomTom).
- **Fait** : `garde.js` (testé) enveloppe les appels à Valhalla, Photon, prix des carburants, Open-Meteo et TomTom : une réponse réussie est gardée dans IndexedDB sous un numéro de session (sessionStorage) ; les erreurs, jamais ; la clé TomTom (en-tête) n'entre ni dans la clé ni dans le cache. L'espacement des vraies requêtes passe dans `garde.js` (1,1 s pour Valhalla, 300 ms pour TomTom) : une réponse gardée revient sans attente. Au chargement, si l'onglet a lancé une recherche, elle repart d'elle-même (pas après un lien reçu). L'heure du trafic affichée reste celle de la vraie requête. Réponses des autres sessions effacées après 12 h.
- **Vérifié** (navigateur d'essai, trajet de 140 km) : rechargement après la fin → résultat identique en 3 s, aucune requête.
- **Fait en 3.18.0 (demande de l'auteur)** : bouton « Vider le cache des trajets » (Plus de réglages, rubrique « Cache »). `viderGarde` (`garde.js`, testé) vide la mémoire de chaque garde et tout le magasin IndexedDB (toutes sessions) ; la recherche suivante redemande les serveurs. Pas de relance automatique (elle durerait plusieurs minutes sur un long trajet). Les réglages et la clé TomTom (localStorage) ne sont pas touchés. 224 tests. **Décisions de l'auteur** (même jour) : usage prévu, essais et débogage ; pas de relance de la recherche après le vidage ; **écarté**, un bouton « Actualiser le trafic » à part. **Fait en 3.19.0** : le bouton reste visible pour tous (décision de l'auteur) ; le nombre de réponses gardées (toutes sessions, `compterGarde`) s'affiche à l'ouverture de « Plus de réglages » (« 312 réponses des serveurs gardées », « Cache vide ») et après le vidage. 225 tests. **Écartés** (décision de l'auteur) : compte mis à jour en direct pendant la recherche ; taille du cache en Mo.
- **Message de reprise (3.3.0, demande de l'auteur)** : « Reprise de la dernière recherche… » pendant le calcul (au lieu de « Recherche des adresses… »), puis « recherche reprise » au bout du bilan (une ligne à 412 px). Vérifié : rechargement en 2,9 s, aucune requête, synthèse identique.
- **À surveiller** : si le téléphone tue complètement l'appli, Android peut rouvrir une nouvelle session (sessionStorage vide) : rien n'est alors repris. Si le collègue le constate, passer à « jusqu'à la recherche suivante » (durée de vie dans IndexedDB seul).

### Bouton « Arrêter » pendant toute la recherche : **fait (3.3.1)**
- **Demande de l'auteur** (12 décembre 2026, après la reprise automatique au rechargement) : le bouton tout le temps, plus seulement pendant l'exploration.
- **Fait** : visible tant que quelque chose tourne (recherche, exploration, trafic), dans la plaque et dans la barre épinglée. Un appui arrête tout après la requête en cours : les trajets déjà trouvés restent ; les étapes suivantes (combinaisons, étapes, péages exacts, tickets coupés), l'exploration et le trafic ne partent pas. Sans aucun trajet : « Recherche arrêtée. » sous la saisie. Bilan : « recherche arrêtée », « exploration arrêtée » ou « trafic arrêté » selon le moment.
- **Péages exacts (3.3.2, choix de l'auteur)** : en 3.3.1, arrêtée avant les péages exacts, la recherche gardait le tarif moyen au km (essai : 39 € au lieu de 41 € pour le plus rapide). Désormais les péages exacts se calculent quand même sur les trajets trouvés ; seuls les combinaisons, étapes, tickets coupés, exploration et trafic sautent.
- **Décisions de l'auteur** : un rechargement après un arrêt relance toute la recherche (depuis le cache) ; arrêter pendant l'exploration coupe aussi le trafic.
- **Vérifié** (navigateur d'essai, 412 × 960) : arrêt aux itinéraires 4/10 → 5 trajets, « recherche arrêtée », bouton masqué ensuite.

### Message « Nouveau » de l'exploration : **retiré (3.2.1)**
- **Décision de l'auteur** (12 décembre 2026) : la ligne « Nouveau · L'exploration a trouvé un trajet… » de la synthèse est retirée ; le compteur de l'avancement (« Exploration · 12 testés · 2 nouveaux ») suffit. Le prix du recommandé reste en vert quand l'exploration a trouvé une marche de l'escalier. Une fois l'exploration finie, plus rien ne signale la trouvaille (le trajet est dans l'escalier, comme les autres) : validé par l'auteur, comme le prix en vert.

### Ticket coupé (sortir puis reprendre l'autoroute) : **fait (2.18.0, 2.19.0, 3.0.0 et 3.1.0)**
- **Demande** : reprendre le principe d'un site gratuit de calcul de péage : sortir à une gare, reprendre aussitôt un ticket ; deux tickets coûtent parfois moins qu'un seul (presse : jusqu'à 20 %, quelques minutes perdues). Ce site ne calcule pas d'itinéraire.
- **Constat** : impossible avec le tarif médian au km (couper ne change rien). Préalable : le prix réel de gare à gare.
- **Choix de l'auteur** (11 décembre 2026) : les grilles officielles, sans clé (« option de radin »), plutôt qu'un service payant (HERE, Google, TollGuru). TomTom ne donne pas le montant des péages (essai sur la vraie API : portions payantes seulement).
- **Fait, étape 1 (2.18.0)** : prix du ticket de gare à gare (`outils/gares.mjs` → `gares-data.js`, `tickets.js`).
  - Données : grilles APRR, AREA (data.gouv.fr), ASF, Escota, Cofiroute (VINCI) ; 583 noms de grille, 494 placés sur une gare du référentiel (nom, puis début de nom ; un nom peut couvrir plusieurs gares au même prix) ; 24 500 couples. Le fichier APRR 2026 coupe le nom d'entrée au premier espace : recollé (21 479 lignes sur 21 505). Les noms d'une même gare dans deux grilles sont fusionnés ; 544 couples à deux prix (une gare et sa barrière confondues) retirés.
  - Sur le tracé : gares traversées à moins de 250 m, dans l'ordre ; l'entrée au début du tronçon payant (ou une barrière), la sortie à la fin ; entre les deux, seules les barrières comptent (un échangeur voisin du tracé est ignoré). Une barrière se paie si la grille donne un prix depuis le ticket en cours, sinon elle se franchit ; après une barrière payée, le ticket suivant part de la gare d'après. Entrée douteuse, ou plus de 30 km payants après le dernier paiement : tarif au km.
  - Vérifié : long trajet par l'A10 avec tickets réels (dépôt privé) : deux tickets exacts au centime ; écart au prix payé de −18 % à −2 % (une barrière manque au référentiel). Trajet de test de 500 km sur trois réseaux à barrières : 49 € au km, 61 € en tickets (28,20 + 32,80).
  - Détail du prix : « dont 18 km au tarif moyen » pour la part hors ticket ; classe 2 : prix de la grille.
  - Défauts trouvés en route et corrigés : un échangeur voisin pris pour l'entrée (337 km payants pour 6 €), des noms à barre oblique confondus (sud-est et sud-ouest d'une même ville).
- **Choix de l'auteur pour l'étape 2** (11 décembre 2026) : 2 coupes au plus ; temps du détour demandé au serveur, plus un forfait pour l'arrêt au péage.
- **Fait, étape 2 (2.19.0)** : `tickets.js` coupesSuite, choisirCoupes, lireBoucle, jumeauCoupe ; `app.js` couperTickets (phase 5 de la recherche, et après l'exploration).
  - Candidats : les échangeurs à moins de 3 km du tracé, entre l'entrée et la sortie (une gare traversée compte aussi). Pour chaque coupe ou paire de coupes, la chaîne des tickets est refaite ; une coupe sans prix jusqu'à elle, ou dont le ticket repris n'est jamais payé, est impossible (piège trouvé par les tests : sans cette règle, la coupe semblait gagner tout le reste du trajet).
  - Choix : la meilleure option à une coupe et la meilleure à deux, jugées sur le gain moins le temps perdu au seuil de radinerie (1 € toutes les 4 min par défaut) ; moins de 1 € de gain : rien. Détour supposé de 4 min tant qu'il n'est pas vérifié ; on vérifie les échangeurs retenus, on recommence (6 au plus par trajet).
  - Vérification : deux requêtes au serveur d'itinéraires, une boucle (point à 5 km avant, avec le cap de la route ; l'échangeur, de passage sans demi-tour, accroché à la route gratuite la plus proche ; point à 5 km après) et le trajet direct. Détour = différence. Refusée si la boucle ne quitte pas la partie payante, la quitte à plus de 3 km de la gare (autre échangeur) ou perd plus de 20 min (demi-échangeur : il faut aller faire demi-tour plus loin). Un échangeur vérifié vaut pour toute la recherche, dans ce sens. Forfait d'arrêt : 2 min par coupe.
  - Affichage : un trajet à part « · ticket coupé » (« ×2 » pour deux coupes), avec des ciseaux, classé comme les autres (une marche de l'escalier s'il rapporte assez) ; détail « Ticket coupé à X : sortir, payer, reprendre un ticket · −3,00 € pour +6 min (détour et arrêt) » ; dans la synthèse, où sortir ; sur la carte, des ciseaux à chaque coupe ; le lien Maps et le GPX passent par la route gratuite juste après le péage. Nom de l'échangeur sans l'autoroute de la grille (un nom couvre parfois deux échangeurs voisins sur deux autoroutes).
  - Essai (trajet de test de 500 km sur trois réseaux à barrières, rejeu) : une coupe à −3,00 € pour +6 min (détour vérifié 4,3 min) devient la deuxième marche de l'escalier ; deux coupes à −5,40 € pour +12 min, moins intéressantes que le trajet suivant. Un demi-échangeur (boucle de 51 km) et une position accrochée à la mauvaise route (+24 min) écartés d'eux-mêmes. Sur un réseau fermé du centre, aucune coupe ne rapporte 1 € : rien n'est proposé. 6 requêtes en 8 s.
  - **Décisions de l'auteur après essai** : forfait d'arrêt de 2 min gardé ; interrupteur « Proposer le ticket coupé » dans les réglages (fait, 3.0.0 : décoché, ni trajets coupés ni requêtes de vérification ; recoché après une recherche, les coupes se cherchent en silence ; coché par défaut). Pas d'essai sur route prévu pour l'instant.
  - Le nom de l'échangeur est affiché pour la coupe (il faut savoir où sortir) : la décision « pas de nom de gare dans le détail » vaut pour le prix des tickets ordinaires.
- **Fait, 3.0.0 (audit de l'étape v3, 11 décembre 2026)** : la chaîne des tickets revue sur 12 grands trajets, péages exacts.
  - Entrée et sortie (`bornes`) : un échangeur frôlé loin d'un bout n'est plus pris pour l'entrée (sur un long trajet par l'A7, il faisait perdre le prix réel de tout le trajet) ; à défaut, première barrière à 30 km au plus, puis une gare à 8 km au plus du bout.
  - Barrière franchie ou voisine : une barrière n'est pas payée quand la grille vend un seul ticket jusqu'à la sortie. Paris–Lyon passait à 40,30 € en deux tickets (barrière de la bretelle de l'A38) ; il revient à 41,30 €, le prix annoncé par la presse. Même règle sur un long trajet par l'A61, l'A9 et l'A7 : 59,80 € en un ticket au lieu de 61 € en deux, car la nouvelle A9 contourne Montpellier sans barrière pour le transit (les deux barrières sont sur l'A709). Pas vérifié sur un vrai ticket (l'auteur ne repassera pas par là) : règle gardée sur la foi des sources et de la grille, qui vend ce ticket unique.
  - Barrière de l'A10 et de l'A11 près de Paris retrouvée (deux noms de grille, un alias dans `outils/gares.mjs`) : sans elle, aucun ticket depuis Paris vers le sud-ouest.
  - Garde-fou : un ticket hors de 0,03 à 0,50 €/km (plus 3 € de marge) laisse le tarif au km.
  - Couverture (km payants au prix réel) : 42 % → 90 % sur 12 grands trajets ; 98 % sur ceux des réseaux à grille ; 87 % sur 19 trajets, Sanef, Escota et Atlandes compris (ceux-là restent au km, sans prix farfelu).
  - Prix contre la presse (tarifs 2026, classe 1) : Paris–Lyon 41,30 €, Lyon–Marseille 28,10 €, Paris–Bordeaux 60,90 € : au centime. Un trajet par l'A61 et l'A9 : 22,50 € contre 21,90 € sur un comparateur (3 %). Non tranché : un blog annonce 15,40 € pour Montpellier–Perpignan, la grille officielle donne 17,40 € depuis la barrière de Saint-Jean-de-Védas.
  - Coupes vérifiées par le serveur sur ces trajets (exemples) : Paris–Lyon −2,70 € pour +4,8 min (Joigny) ; Lyon–Montpellier −4,80 € pour +14,9 min (deux coupes) ; Montpellier–Perpignan −2,40 € pour +4,9 min (Narbonne-Sud). Dans l'appli (Paris–Lyon) : le trajet coupé est la deuxième marche de l'escalier.
  - Coût en temps : 6 requêtes de vérification sur Paris–Lyon, environ 7 s.
- **Retour d'essai de l'auteur sur téléphone (12 décembre 2026) → 3.1.0** : sur un long trajet par l'A10, l'appli propose une coupe à −2,40 € pour +5 min. Demandes :
  - le nom de la gare de coupe dans le titre : fait. Sur la tuile, ciseaux, puis la gare et le numéro de sortie (« Joigny (sortie 18) »), puis les autoroutes et le chevron ; les villes passent sur une deuxième ligne (sinon, à 412 px, elles tenaient dans une colonne trop étroite). Le numéro vient du panneau de la première bretelle de sortie du détour vérifié (`lireBoucle`, manœuvre de type 20 ou 21) ; il manque si le serveur ne le donne pas. Dans le nom du trajet (synthèse, graphique) : « · ticket coupé à Joigny » (au lieu de « · ticket coupé » et « ×2 ») ; le point GPX porte aussi le numéro ;
  - « Trouvé par l'exploration » retiré du détail (la synthèse annonce déjà les trouvailles, « Nouveau ») ;
  - ligne du dénivelé retirée du détail (le relief reste dans la conso : « relief +1,3 L ») ;
  - plus de titre « Détail du prix » ni de chevron : le détail est ouvert dès que le trajet est choisi, fermé sinon.
- **Constat** (12 décembre 2026) : GitHub Pages publie la branche de travail de la session, pas `main` : chaque envoi est en ligne aussitôt (la 3.0.0 l'était, contrairement à ce qui avait été dit). D'où la 3.1.0 pour ces changements.
- **Comment fait le site d'origine** (lu le 11 décembre 2026) : aucun temps compté. Pour une entrée et une sortie, il liste la meilleure solution à 1, 2, 3, 4 et 5 paiements, avec l'économie et les sorties (exemple de la page d'accueil : 18,90 € → 15,90 € en 2 paiements, −28 % en 5). Il ne calcule pas d'itinéraire, ignore les systèmes ouverts (pas de coupe possible), gère les tarifs modulés d'un concessionnaire, et propose stations-service et bornes près des sorties.
- **Décision de l'auteur** : pas de nom de gare dans le détail du prix (le prix suffit).
- **En attente (questions posées à l'auteur le 12 décembre 2026, sans réponse)** :
  - numéro de sortie absent de la réponse du serveur : le nom seul s'affiche pour l'instant (autre choix : « sortie inconnue ») ;
  - stations-service près des sorties : en 3.2 ou plus tard ;
  - Montpellier–Perpignan : 17,40 € dans la grille officielle contre 15,40 € sur un blog ; la grille fait foi tant qu'une autre source ne la contredit pas.
- **Fusion** : versions 2.1.0 à 3.1.0 fusionnées dans `main` le 12 décembre 2026, sur ordre de l'auteur (demande de fusion n° 18).
- **Points ouverts** : Sanef et SAPN (grilles en PDF) ; Escota (gares absentes du référentiel) ; Atlandes ; licence de redistribution des tarifs VINCI (publiés par la société) ; les barrières absentes du référentiel des gares ; stations-service près des sorties (pas dans la 3.0.0, décision de l'auteur).

### Étape v3 « Les ruses du radin » (« Et si on sort et qu'on re-rentre ? ») : **ouverte et couronnée (3.0.0, 11 décembre 2026)**
- **Demande** : « C'est quand même une v3 ça non ? ». Recommandation : ouvrir une étape v3 (une version X.0.0 marque une étape du brief).
- **Choix de l'auteur** : le nom « Les ruses du radin », avec sa phrase « Et si on sort et qu'on re-rentre ? » en sous-titre (12 décembre 2026 ; sous-titre en italique sous le titre de l'étape, dans les notes de version) ; l'étape regroupe les ruses du radin (à 110, prix réel du ticket, ticket coupé), pas encore les stations-service. « Publier sur GitHub Pages » coché en v1 (l'appli est en ligne).
- **Fait** : 2.20.0 renumérotée 3.0.0 (jamais publiée) ; `ETAPES[3]` dans `notes.js` (titre et sous-titre) ; v3 et ses critères de fin dans `docs/BRIEF.md` ; règle des versions dans `CLAUDE.md`.
- **Audit** (critères du brief) : couverture 90 % (au moins 80 %) ; prix au centime sur les trois trajets publiés par la presse, 3 % d'écart sur un quatrième (comparateur), un doute non tranché (un blog, 11 % sous la grille officielle) ; simulateurs des sociétés injoignables depuis la session d'essai ; coupe proposée seulement après vérification, point de sortie dans « Ouvrir dans Maps » ; interrupteur décoché : aucune requête ; 7 s de plus ; affichage vérifié à 1031 × 689, 412 × 960 et 360 × 840, clair et sombre ; 181 tests.

### Mise à jour annuelle des tickets : **outillée (3.0.0)**
- **Demande** : « pense à mettre à jour le skill » (après le travail sur les péages).
- **Fait** : `outils/axes.mjs` (12 grands axes : le plus rapide, péages exacts, chaîne des tickets, écart au prix publié par la presse ; `--coupes` vérifie le ticket coupé ; 40 requêtes, environ 1 min) ; `docs/MAINTENANCE.md` (1 bis : alias de grille, base 2026 à retrouver : 91 % des km au ticket, trois prix au centime, un seul ticket sur Paris–Lyon et Narbonne–Lyon, une coupe sur Paris–Lyon) ; test de l'alias dans `tests/maintenance.test.js` ; skill `maj-annuelle` : contrôle des axes après les grilles, demande de fusion ouverte pour relecture sans proposer de fusionner (règle de `CLAUDE.md`). Tâche programmée du 3 février et du 3 mai : ligne « tickets de gare à gare » ajoutée ; la tâche du 10 février (simple état des lieux, en doublon) est supprimée (décision de l'auteur, 12 décembre 2026).

### Barre d'avancement : toutes les étapes d'emblée : **faite (3.0.0)**
- **Demande** : « au lieu d'afficher les étapes les unes après les autres, montre tout ce que tu vas faire tout de suite et fais disparaître au fur et à mesure ».
- **Fait** : sous la plaque du trajet (et dans la barre épinglée), une pilule par étape dès le clic : Itinéraires, Combinaisons, Étapes, Péages exacts, Tickets coupés (si l'option est cochée), Exploration, Trafic (avec une clé). Celle en cours est en bleu avec son compte (« Itinéraires 2/6 », « Exploration · 12 testés ») ; une étape faite s'efface en fondu (0,6 s, sans animation si le système la réduit). La barre suit l'étape en cours.
- **Essai** (rejeu, Paris–Lyon) : 6 pilules sur deux lignes à 412 px, trois lignes à 360 px au début, puis une seule ligne ; lisible en mode sombre. Barre épinglée (page défilée pendant la recherche) : mêmes pilules, pourcentage et arrêt de l'exploration. Avec une clé de trafic (1031 × 689) : « Trafic » dès le départ, active en même temps que l'exploration, puis seule.
- **Cas limite corrigé** : une étape absente de la liste du départ (ticket coupé coché pendant la recherche) se montre seule, sans ramener les étapes faites.
- **Écarté pour l'instant** : une seule barre pour toute la recherche (la durée de l'exploration et du trafic n'est pas connue au départ).

### Options de l'API TomTom (exploration du 11 décembre 2026) : **conso et « à 110 » testés, écartés ; ZFE et heure de départ pas retenus pour l'instant**
- **Demande** : « explore toute la doc de TomTom, si y'a la moindre option intéressante on lui saute dessus ».
- **Essayé sur la vraie API** (un trajet de 225 km, clé de l'appli) :
  - modèle de consommation thermique (courbe L/100 km selon la vitesse, masse, rendements en accélération et en côte) : rend des litres par trajet, avec les vraies vitesses et le trafic ; peut passer dans la requête trafic déjà envoyée (sans requête de plus) ; à comparer d'abord aux mesures réelles du dépôt privé ;
  - vitesse maximale (`vehicleMaxSpeed=110`) : +10 min et −1,6 L sur ce trajet ; un temps « à 110 » plus juste, trafic compris (une requête de plus par jumeau) ;
  - zones à faibles émissions (`sectionType=lowEmissionZone`) : 2 zones repérées ; alerte possible sans requête de plus ;
  - départ à une heure choisie (`departAt`, trafic habituel) : pour comparer deux heures de départ ;
  - aussi : limitations de vitesse et zones urbaines par portion, routes à éviter (péages, autoroutes), jusqu'à 5 variantes, route « économe » (`routeType=efficient`, ici le même tracé).
- **Écarté** : prix des carburants TomTom (réservé aux constructeurs), recalage de traces GPS (rien à gagner ici), montant des péages (n'existe pas).
- **Choix de l'auteur** : tester la conso et le temps « à 110 » ; pas les ZFE ni l'heure de départ pour l'instant.
- **Essai (11 décembre 2026)** contre les mesures réelles du dépôt privé (trajet de 262 km, aller à 110 plein à plein, retour à 130 avec trace GPS ; courbe de conso de la voiture tirée de ces mesures, masse 1 400 kg, rendements par défaut de TomTom) :
  - temps à 130 : TomTom juste à la minute (portion par portion et au total), comme le trafic (2.0.0) ;
  - conso à 130 : 19,5 L, égale à l'estimation réelle, mais par compensation (+20 % sur la départementale, −4 % sur l'autoroute, vent de face ignoré) ; à 110 : 17,7 L contre 15,5 mesurés (+14 %). L'appli : +5 % et −3 % ;
  - écart 110/130 : TomTom +11 min et −2 L ; l'appli (limitations réelles) +13,8 min ; mesuré environ 16 min ;
  - piège : une trace renvoyée à l'envers tombe sur la chaussée d'en face (demi-tours, 3 h 57 au lieu de 2 h 44) ; points d'appui espacés de 4 km : tracé juste.
- **Verdict** : pas mieux que le modèle de l'appli, déjà calé sur ces mesures ; aucun intérêt à ajouter des requêtes. Le temps de TomTom reste utile par le trafic (2.0.0).

### Garder l'écran allumé pendant la recherche : **faite (2.14.0)**
*Idée de l'auteur, 11 décembre 2026.* Une recherche complète (calcul, exploration, trafic) dure plusieurs minutes ; si le téléphone se verrouille, l'appli est mise en pause.
- **Pourquoi** : écran verrouillé, le navigateur fige ou ralentit fortement la page (minuteries suspendues, requêtes coupées). La recherche s'arrête ou reprend mal, ce qui peut expliquer en partie la recherche bloquée de la 2.10.1.
- **Comment** : l'API Wake Lock du navigateur (`navigator.wakeLock.request('screen')`), sans permission à demander, sur Chrome Android et Safari récents. Demandée au lancement de la recherche, rendue à la fin (exploration et trafic compris) ou sur « Arrêter » ; redemandée au retour sur l'appli (elle tombe quand la page est cachée). Sans l'API : rien ne change. Une dizaine de lignes.
- **Décision de l'auteur** : pendant la recherche seulement, du clic sur « Comparer » à la fin de l'exploration et du trafic (pas pendant la lecture des résultats : batterie).
- **Fait (2.14.0)** : `app.js` majEveil, appelé à chaque avancement ; demandé dans le geste du clic, rendu 3 s après la fin (le trafic suit l'exploration de près), redemandé au retour sur la page. Vérifié dans le navigateur d'essai avec un faux verrou : demande au clic, coupure simulée par le système puis nouvelle demande, rendu 3 s après la fin du trafic.
- **Firefox** (navigateur de l'auteur) : API prise en charge sur ordinateur depuis Firefox 126 (mai 2024) ; pour Firefox Android, les tableaux de compatibilité indiquent une prise en charge plus tardive (version 157 selon caniuse). **Vérifié par l'auteur** sur son téléphone avec Firefox (« c'est tout OK », 11 décembre 2026, en 2.16.3).

### Public de l'appli et ambitions (décision du 9 décembre 2026)
- Usage **privé** : l'auteur, quelques amis et collègues. Pas de vocation à s'étendre : un peu d'inconfort est accepté (saisir une clé, suivre une procédure).
- Si l'appli devait un jour s'ouvrir à plus de monde, une page GitHub Pages qui interroge des serveurs publics ne serait pas la bonne réponse ; elle serait de toute façon vite copiée par les grandes applis de navigation.
- Piste préférée de l'auteur : **proposer l'idée à une appli de navigation française** (Roole Map), pour contribuer plutôt que concurrencer. Le code est sous licence AGPL-3.0. **Mail de présentation à préparer plus tard** (l'auteur veut vraiment les aider ; pas le sujet du moment).

### Trafic pour les grands départs : clé de chaque utilisateur : **faite (v2.0.0)**
*Question du 9 décembre 2026.* Le principe de l'appli, ce sont les grands départs : le trafic y compte (vendredis soir, samedis rouges ou noirs). Le trajet du boulot n'est pas à l'ordre du jour.
- **Revu** : « aucune source gratuite » n'est plus vrai. Des offres gratuites avec clé existent : TomTom (20 000 requêtes de calcul d'itinéraire par mois d'après le tableau de bord, clé limitable au domaine de l'appli ; on peut lui envoyer nos propres tracés et il rend le temps sans trafic, le temps habituel à l'heure de départ choisie et le temps avec les incidents du moment), HERE (trafic et péages réels, quota gratuit à vérifier), Mapbox (calcule son propre trajet, moins adapté). Google : carte bancaire obligatoire.
- **Contrainte** : aucune clé ni compte de l'auteur dans le dépôt public, ni dans la page publiée.
- **Pistes** :
  - sans clé, l'appli reste comme aujourd'hui (temps sans trafic) ; une ligne discrète propose d'ajouter le trafic ;
  - **chacun sa clé**, gardée dans son navigateur (jamais dans le dépôt) : procédure courte dans les réglages (créer le compte gratuit, copier la clé, la limiter au domaine de l'appli, la coller, « Tester ») ;
  - **lien de configuration privé** (`#cle=…`, envoyé par message à un collègue ou vers son autre appareil) : ce qui suit `#` n'est jamais envoyé au serveur de la page ; l'appli garde la clé et l'efface de l'adresse ;
  - écartés pour l'instant : un relais gratuit (Cloudflare Worker) qui garderait la clé (un serveur à entretenir, pour quelques utilisateurs) ; une clé injectée au déploiement par GitHub Actions (elle finirait quand même dans la page publiée).
- **Décisions du 9 décembre 2026** : les collègues peuvent utiliser la clé de l'auteur ; départ « maintenant » seulement pour commencer (le choix d'une heure de départ viendra si le besoin se confirme).
- **Idée de l'auteur : une clé de test intégrée à l'appli**, sur un compte dédié (adresse dédiée, sans carte bancaire) : tout le monde la partage ; quota atteint, l'appli le dit et explique comment créer son compte et coller sa propre clé. Aucun risque pour la vie privée (compte sans lien avec l'auteur) ; le lien privé reste utile pour passer une clé d'un appareil à l'autre.
- **En attente** : le calendrier Bison Futé (jours orange, rouges, noirs, prévus des mois à l'avance) : il aide à choisir *quand* partir, pas *par où* ; avec un départ « maintenant », le trafic du moment le remplace. Utile seulement si l'appli propose un jour de choisir l'heure de départ.
- **Essais (Claude)** : la clé passe par le formulaire sécurisé de la session (jamais dans la conversation), le proxy l'ajoute en en-tête `TomTom-Api-Key` ; l'outil d'essai envoie l'adresse de l'appli comme origine (méthode que TomTom recommande pour un relais) et garde les réponses en cache.
- **Vie privée** (question de l'auteur) : la clé est une suite de caractères sans nom ni adresse ; elle ne donne pas accès au compte. Son seul risque est l'épuisement du quota (l'appli repasse sans trafic jusqu'au lendemain ; la clé se régénère). Le service voit les trajets cherchés avec la clé, rattachés au compte, comme Valhalla et Photon les voient déjà (sans compte). La limitation au domaine se contourne hors navigateur (en-tête `Origin` forgé) : elle arrête les autres sites, pas un script.
- **À mesurer avant de coder** : le service garde-t-il nos tracés ? Ses temps habituels voient-ils un samedi noir ? Comparer avec un grand départ déjà mesuré (dépôt privé).
- **Essai du 11 décembre 2026 (compte de test, API Orbis de TomTom)** : nos tracés, envoyés en points d'appui (un tous les 300 m), sont repris à l'identique (99 à 100 % du tracé, mêmes km). Sur un trajet moyen et un long trajet, un vendredi vers 10 h : peu de bouchons (0 à 6 min de retard), mais le « temps habituel » de TomTom est plus long que nos temps, peu sur l'autoroute (+0 à +7 min), beaucoup hors autoroute (+14 à +28 min). L'écart entre le recommandé et le plus rapide passe de +27 à +48 min (trajet moyen) et de +19 à +33 min (long trajet) : de quoi changer la recommandation. Nos temps étant calés sur des trajets réels, il faut savoir qui a raison : rejouer dans TomTom un grand trajet déjà mesuré (dépôt privé), même jour et même heure. L'API Routing v1 ne lit pas la clé en en-tête ; l'API Orbis (`apiVersion=2`) oui.
- **Contre une trace GPS réelle (11 décembre 2026)** : un long trajet départementale puis autoroute déjà mesuré, rejoué pour un départ au même jour de la semaine et à la même heure, portion par portion : TomTom tombe juste à la minute (somme 152 min, réel 152 min ; −3 à +2 % par portion), comme l'appli sur ce trajet bien calé. Les écarts des trajets de test viennent donc sans doute des passages urbains et périurbains chargés, où l'appli est la plus faible. Piège : demandé d'un seul tenant, le même trajet est reparti sur 290 km au lieu de 263 ; contrôler la longueur rendue et découper les longs trajets.
- **Fait (v2.0.0, 11 décembre 2026)** : `trafic.js` (testé) et `app.js`. Réglage « Trafic » dans « Plus de réglages » : clé TomTom gardée dans le navigateur (`vpt-tomtom`), bouton « Partager la clé » (lien privé `#cle=…`, lu puis effacé de l'adresse au chargement). Après la recherche, puis au fil de l'exploration, l'escalier, les variantes et les 10 premiers écartés sont recalculés un par un (API Orbis, clé en en-tête `TomTom-Api-Key`, points d'appui tous les 300 m, longueur contrôlée à ±3 %, sinon morceaux de 150 km ; au plus 40 requêtes par recherche) ; le classement repart de ces temps, jumeau « à 110 » compris (temps avec trafic + écart à 110). Puce « Trafic pris en compte » dans la synthèse (2.0.1 : « Avec trafic » se lisait comme « embouteillé ») ; « Détail du prix » : temps avec trafic, ralentissements, sans trafic, estimation de l'appli ; bilan « trafic pris en compte » (sans le nombre : une ligne dès 412 px), ou « quota TomTom atteint », « clé TomTom refusée ». Méthode, sources et pied de page mentionnent TomTom. `dedupe` compare les temps de l'appli (`min0`) pour garder les doublons comme doublons.
  - Essais avant mise en ligne (11 décembre 2026, vraie clé, temps du moment) : long trajet 14 trajets recalculés, trajet moyen 26, aucun échec. Cas simulés : clé refusée (403), quota (429, et page d'erreur 403 « Over Rate » non JSON), réseau coupé (arrêt après 3 échecs), clé retirée pendant le recalcul (retour aux temps de l'appli, plus aucune requête), nouvelle recherche pendant le recalcul (l'ancien s'arrête) : bons. Deux corrections : l'état sous le champ de la clé dit aussi le refus, le quota ou TomTom injoignable (avant, seul le bilan le disait) ; une réponse d'erreur non JSON est lue comme texte pour reconnaître le quota.
  - Essai (rejeu, trajet moyen, vendredi matin) : 24 trajets recalculés en 24 requêtes ; le recommandé passe de « par Cergy, −16 € pour +27 min » à « le plus rapide » (par Cergy : +43 min avec le trafic, au-delà des 30 min de détour acceptable ; proposé en « Avec plus de détour »).
- **Piège** : ne recalculer que les 3 à 5 trajets montrés peut rater une nationale écartée qui gagnerait dans les bouchons ; recalculer aussi une dizaine de candidats.

### « Limitations et péages » trop long et muet : **faite (2.0.2)**
*Constat du 11 décembre 2026, essai sur téléphone d'un très long trajet (environ 1 200 km).* Les trajets sont affichés, mais la recherche traîne encore sur « Limitations et péages 0/10 » sans dire pourquoi : le compteur compte les trajets, et le premier, à lui seul, demande environ 7 requêtes (une par morceau de 180 km, limite du serveur ; environ 0,7 s de serveur plus 1,1 s de pause chacune).
- **Fait (2.0.2)** : ne sont lus que les trajets qui comptent (escalier, autres choix, 10 premiers écartés, comme pour le trafic), un par un, l'escalier d'abord ; le classement est refait après chaque lecture (un trajet peut y entrer). Les autres gardent les estimations (jumeau « à 110 » par la vitesse, péage par manœuvre). Même règle pendant l'exploration. Libellé « Péages et limitations exacts 2/9… », compté à partir de 1, et barre qui avance à chaque requête, pas seulement à chaque trajet.
- Mesure (long trajet, 11 décembre 2026, vraies requêtes) : 38 → 23 requêtes au serveur public ; recherche complète 76 → 48 s ; phase « péages et limitations » 40 → 33 s seulement (les trajets qui comptent sont ceux qui ont le plus d'autoroute à lire). Recommandation identique.
- Le reste du temps tient au nombre de morceaux de 180 km d'autoroute à lire : pas de gain sans enfreindre la pause d'une seconde.

### Une place par information sur les cartes : **faite (v2.4.0)**
*Retour d'essai sur téléphone, 11 décembre 2026 : « c'est un peu le bazar ».* Le coin droit de la ligne du prix montrait tantôt le rôle (« Recommandé », « Le plus rapide », « Le moins cher rentable »), tantôt le nom du trajet (« par Vierzon · à 110 »), parfois avec la feuille ; la bulle d'une marche finissait tantôt par le rendement, tantôt par « même tracé à 110 ». Règle retenue : **un emplacement ne change jamais de nature**.
- **Distinctions** (rôle dans le classement, feuille du plus sobre) : pastilles sur leur propre ligne, en tête de carte, seulement s'il y en a une. « Recommandé » pleine (bleue, blanche sur la carte bleue), les autres grises, la feuille dans une pastille vert pâle. Essai d'abord à droite du prix : elles débordaient à 412 px (« Le moins cher rentable » + feuille), d'où la ligne à part.
- **Chiffres** : prix, durée, km, seuls sur leur ligne. **Coût** : la jauge.
- **Itinéraire** : panneau 110 (allure), numéros de route, villes. Le nom du trajet n'est plus écrit dans la carte : ce qui le donne est mis en évidence (« par Vierzon » : Vierzon en gras ; « par la D2020 » : la D2020 cerclée, ajoutée si elle n'était pas parmi les trois routes montrées). Le nom complet reste dans la synthèse, le graphique et l'étiquette d'accessibilité de la ligne.
- **Marches** : écart (temps et euros) puis toujours le rendement ; « même tracé à 110 » disparaît (le panneau 110 et les mêmes villes le disent).
- Vérifié à 412 × 960, 360 × 840 en sombre et 1031 × 689.
- **Détour acceptable en tête du volet (v2.4.1, même jour)** : la barre sort de la synthèse (où elle était entre la légende de l'anneau et « Ouvrir dans Maps ») et devient le premier élément du volet des résultats : c'est le réglage qui décide du recommandé, il se lit avant lui. Libellé court « Détour » sur téléphone, comme avant.

### Le recommandé disparaît pendant le recalcul du trafic : **faite (v2.5.0)**
*Retour d'essai sur téléphone, 11 décembre 2026 : sur un long trajet vers le Sud-Ouest, un trajet intéressant disparaît soudain de la recommandation pendant le calcul.* Journal du recommandé pendant la recherche (outil d'essai, rejeu) :
- **Cause 1, comparaison boiteuse** : TomTom recalcule les trajets un par un, le plus rapide d'abord. Le plus rapide gagnait 31 min (autoroute : l'appli plus lente que TomTom d'environ 8 %) quand les autres gardaient le temps de l'appli : le détour passait de +21 à +52 min et sortait des 30 min avant d'être lui-même recalculé.
- **Cause 2, vraie** : recalculé, ce détour (nationale puis autoroute) reste à +40 min du plus rapide avec le trafic. Il sort donc à bon droit du détour de 30 min (« Avec plus de détour »).
- **Fait (v2.5.0)** :
  - temps estimé pour les trajets pas encore recalculés : un rapport TomTom / appli par type de route, tiré de ceux qui le sont (`modeleTT`) ;
  - avant le premier recalcul, rapport mémorisé des recherches précédentes (temps TomTom sans trafic, moyenne glissante) : les premiers résultats sont déjà sur la base TomTom ;
  - ~~ligne « Trafic » dans la synthèse quand le recommandé d'avant sort du détour (« par X : +40 min avec le trafic, hors détour »)~~ : **retirée en 2.5.1** (essai sur téléphone, même jour : incomprise, et redondante avec « Avec plus de détour », qui montre déjà ce trajet, compté depuis le recommandé et non depuis le plus rapide).
- Mesure (rejeu) : premier recommandé à +30 min au lieu de +21 (déjà au bord), puis +40 avec le trafic ; temps estimés à 1 à 6 min des temps TomTom.
- **Écarté** : garder le recommandé d'avant (« collant ») au-delà du détour choisi : cacherait un vrai +40 min.
- **À suivre** : la mémoire part de zéro sur un nouvel appareil (premier trajet comme avant). L'écart de l'appli sur autoroute (environ 8 %) contredit le calage sur traces réelles (+1 %) : à revoir sur d'autres longs trajets.

### Recherche bloquée sur « Recherche des adresses… » : **corrigée (2.10.1)**
- **Constat** (essai sur téléphone, 11 décembre 2026) : départ « Ma position », arrivée choisie dans les suggestions ; bouton grisé, message figé. Serveurs rapides au même moment (0,4 à 1,2 s par calcul) : une requête restée sans réponse (réseau du téléphone, serveur figé) bloquait la recherche pour de bon, et toute la file Valhalla derrière elle. Le message ne changeait qu'à la première réponse : « Recherche des adresses… » restait affiché pendant le calcul.
- **Fait** : délai maximal sur chaque requête (15 s pour toutes depuis la 2.11.0 : 30 s, « trop long » pour l'auteur) ; « Calcul des itinéraires 1/10… » s'affiche dès les adresses trouvées ; deux échecs d'affilée sans trajet arrêtent la recherche avec « Serveur sans réponse. Réessayer dans une minute. ». Vérifié dans le navigateur d'essai : une première requête figée est abandonnée à 30 s, la recherche continue (un échec compté).
- **Écarté** : relocaliser « Ma position » à chaque recherche. Gardée d'une visite à l'autre, elle garde ses coordonnées ; l'auteur touche l'icône de visée quand il a bougé (choix du 11 décembre 2026).

### Croix de « Méthode de calcul » cachée pendant la recherche : **corrigée (2.17.1)**
- **Constat de l'auteur** (capture sur téléphone, 11 décembre 2026) : pendant l'exploration, la barre d'avancement épinglée en haut passait par-dessus le plein écran ; la croix était dessous, impossible de refermer. Même défaut pour les notes de version.
- **Cause** : la barre est hors de `main`, qui forme son propre empilement (`z-index:1`) ; le plein écran, dedans, restait sous elle malgré son `z-index:900`.
- **Fait** : la barre se masque tant qu'un plein écran est ouvert, et revient à la fermeture. Vérifié en 1031 × 689 et 412 × 960 : la croix est bien l'élément touché.

### Notes de version au clic sur le numéro : **faite (2.17.0)**
- **Demande** (11 décembre 2026) : des notes de version complètes, avec l'historique, en touchant le numéro de version.
- **Fait** : `notes.js`, 162 versions de la 1.0.0 à la 2.17.0, réécrites pour l'utilisateur d'après l'historique Git (une phrase par version) ; par étape de la feuille de route, puis par jour. Plein écran comme « Méthode de calcul » (croix, Échap). Zone de toucher du numéro : 49 × 45 px. `tests/notes.test.js` : première ligne = `VERSION`, ordre des versions et des dates, rendu HTML, espaces insécables.
- **Règle** (`CLAUDE.md`) : chaque version publiée ajoute sa ligne en tête de `notes.js`.
- **Décisions de l'auteur** : une ligne par version, correctifs compris ; les fonctions retirées depuis (thème luxe, partage, pluie de billets…) restent dans l'historique.

### Réglages refermés à chaque trajet trouvé : **corrigé (2.16.3)**
- **Constat de l'auteur** : rouverts pendant la recherche, les réglages se refermaient à chaque trajet trouvé (« c'est chiant ») ; la saisie rouverte au crayon aussi.
- **Corrigé** : la saisie et les réglages ne se replient qu'aux premiers trajets. Vérifié dans le navigateur d'essai : ouverts au premier trajet, ils restent ouverts jusqu'à la fin.

### Voyage pro dans les réglages : **faite (2.16.0)**
- **Demande** (11 décembre 2026) : passer « Voyage pro » dans les réglages, parmi ceux qu'on voit sans déplier « Plus de réglages », pour qu'il reste facile à trouver.
- **Fait** : interrupteur « Voyage pro : péage remboursé » sous le véhicule ; la pilule de l'en-tête disparaît.
- **Puis (2.16.2, choix de l'auteur)** : mallette des résultats retirée (l'interrupteur suffit) ; mode pro actif, « Indemnités km » et le barème apparaissent juste sous l'interrupteur (avant : sous « Plus de réglages ») ; les réglages restent ouverts quand on le bascule.

### Bulles des marches plus lisibles : **faite (2.15.0)**
- **Demande** (11 décembre 2026, sur téléphone) : un seul format « 1 € toutes les X min », et de l'espace entre l'écart et le rendement (« un peu dur à lire »).
- **Fait** : « 2,1 € par minute » devient « 1 € toutes les 0,5 min » ; « gain négligeable » devient « 1 € toutes les 45 min » ; un filet vertical sépare « −21 € pour +10 min » du rendement.
- **Puis (2.16.1)** : sous la minute, en secondes (« 1 € toutes les 29 s ») ; filet vertical gardé (choix de l'auteur).

### Ouvrir dans Maps et GPX : une seule rangée partout : **faite (2.12.0)**
- **Demande** (11 décembre 2026) : remplacer le symbole du GPX par le texte « GPX », et faire partout comme en tête.
- **Fait** : rangée « Ouvrir dans Maps » + bouton texte « GPX » en tête (synthèse) et sur chaque trajet ouvert, trajet recommandé compris ; « Télécharger le GPX » quitte le bas du détail. Vérifié à 360 × 840 (en tête : Maps 160 px, GPX 68 px, partage 48 px) et 1031 × 689.
- **Partage du lien : retiré (2.13.0)**. Le symbole en tête n'était pas le GPX mais « Partager ce trajet » ; l'auteur ne s'en sert pas. Les liens reçus (`?de=…&a=…&temps=…`) marchent toujours. « GPX » en majuscules (sigle) : validé.

### Vent à l'heure de passage : **faite (2.13.0)**
- **Écarté le matin même (2.2.0)** avec la grille (« pas dans le poil ») ; repris parce qu'il ne coûte plus rien : mêmes trois points, une seule requête, trois appels comptés par Open-Meteo.
- **Fait** : prévision heure par heure (de l'heure passée aux 24 suivantes) ; vent du départ au moment de la recherche, du milieu à mi-parcours, de l'arrivée à l'arrivée du plus rapide (durée de l'appli, sans trafic) ; l'heure prévue la plus proche ; moyenne en vecteurs, la même pour tous les trajets (comparés à armes égales). Recalcul seulement si les heures lues changent (`meteo.js` lireVent, testé).
- **Vérifié** avec une prévision simulée (Open-Meteo refusait l'adresse du serveur d'essai ce jour-là) : vent d'ouest de 10 km/h au départ, d'est à 40 km/h dès +2 h ; sur un long trajet vers le nord-est, « vent de face +3,5 L » sur le plus rapide, là où le vent du moment aurait donné un vent de dos.
- **Limites** : une seule durée pour tous les trajets (un trajet plus long arrive plus tard) ; départ « maintenant » seulement.

### Textes du détail plus légers et homogènes : **faite (2.11.0)**
- **Constat** : quatre façons d'écrire un écart (« +11 min · −33 € », « −63 € pour +54 min », « 63 € de moins que le plus rapide », « plus de 1 € par minute ») ; « Relief : » et « Bouchons : » avec deux-points, « Carburant 61 € » sans ; phrase du trafic à trois durées ; kilomètres répétés (usure, répartition) ; « +3435 m » sans espace des milliers.
- **Fait** : un écart s'écrit partout « −63 € pour +54 min » (marches, synthèse, graphique, total) ; rendement « 1 € toutes les 3,5 min » (seule forme depuis la 2.15.0) ; faits en « Libellé : valeur (précision) » (« Trafic : +7 min de ralentissement (TomTom) », « À 110 au lieu de 130 : +38 min, −5,8 L (452 km d'autoroute) ») ; relief, vent et bouchons entre parenthèses sur la ligne du carburant ; péage : seul le tarif estimé est signalé ; « Autoroute 534 km · ville 7 km » et « Dénivelé +1 119 m, −1 110 m ».
- **Corrigé au passage** : « Trafic : fluide » à côté de « bouchons +0,1 L ». La ligne du trafic lisait le retard annoncé par TomTom, les bouchons la durée avec trafic moins sans trafic : les deux lisent maintenant la seconde.
- **Retiré** : « sans trafic 4 h 47 ; estimation de l'appli 4 h 49 » (utile au calage, pas au choix du trajet ; les chiffres restent dans les données du trajet).

### Micro-ajustements du 11 décembre 2026 (soir) : **2.9.0 à 2.10.0**
- **Détour par défaut : 20 %** (10 % « pas assez ambitieux, pas très significatif ») de la durée du plus rapide, arrondi au détour **le plus proche** (à égalité, le plus long) : 30 min jusqu'à 3 h 45, 1 h jusqu'à 7 h 30, 2 h au-delà. Le détour choisi reste ainsi entre 13 et 27 % du temps (au-delà de 2 h 30) ; « arrondi au-dessus » donnait jusqu'à 40 % (2 h dès 5 h de trajet). Le saut d'une pilule à l'autre (« la marche ») est inévitable avec trois pilules.
- **« Le moins cher rentable » → « Le plus économique »** (pastille, graphique, méthode).
- **Feuille → « Le plus écologique »** : la pastille porte le texte et la feuille.
- **Détail du prix** : ligne « Le plus sobre : 23,4 L, environ 54 kg de CO₂ » retirée (« ça n'apporte rien ») ; relief et vent restent.
- **Surconsommation dans les bouchons : faite (2.10.0)** : temps perdu = durée TomTom avec trafic moins sans trafic ; ≈ 1 L d'essence par heure (0,8 L de gazole, 0,5 kWh en électrique ; hypothèse acceptée par l'auteur, à mesurer moteur tournant à l'arrêt) ; ligne « Bouchons : +0,1 L » dans le détail. Effet : +0,1 à +0,2 L pour les 5 à 10 min habituels, ≈ +0,8 L pour 45 min. Limite : les trajets pas recalculés par TomTom (temps estimés) n'en ont pas.
- **Relief et vent dans le détail du prix** : gardés.
- **Bulle prix et temps du plus écologique : faite (3.20.0, 15 décembre 2026)** : quand il est replié (hors de l'escalier), sa carte suit le trajet de l'escalier juste avant lui (par durée), avec la bulle « −3 € pour +21 min · 1 € toutes les 7 min » comparée à ce trajet (couleurs des marches : grise au-delà du détour accepté). Plus cher que ce trajet : « +2 € pour +16 min », sans taux. Essai Toulouse → Lyon, 412 × 960 : correct.
- **Litres de moins dans la pastille « Le plus écologique » : faite (3.21.0)** : « Le plus écologique · −0,8 L », comparé au recommandé (au plus rapide s'il est lui-même recommandé) ; pas dans la bulle (choix de l'auteur). Bulle grise au-delà du détour : gardée (choix de l'auteur).
- **3.22.0 (décisions de l'auteur)** : litres de la pastille comparés au **plus rapide** (plus au recommandé) ; bulle en litres essayée puis retirée (3.22.1, « juste temps argent par rapport à la marche au-dessus ») : plus cher que le trajet au-dessus, elle dit « +2 € pour +16 min », sans taux ; les litres restent dans la pastille seule. Cas jamais vu à l'écran (aucun exemple connu). CO₂ : toujours non.
- **« Le plus économique » et « Le plus écologique » souvent en bas de l'escalier** : voulu (« c'est le calcul qui le dit »).
- **Animations** : glissement du recommandé retiré (2.9.1, invisible) ; **pluie de billets retirée (2.10.0)** (« ça ne sert à rien ») ; la voiture de la barre d'avancement reste.

### Réponses du 11 décembre 2026 (fin de journée) : **2.7.0 et 2.8.0**
- **Détour acceptable** : 15 min retiré (« un quart d'heure, c'est trop peu ») ; pilules 30 min, 1 h, 2 h, Max ; un ancien choix ou un lien à 15 min passe à 30. Libellé « Détour acceptable » toujours entier, téléphone compris (« Détour » seul ne dit pas à quoi ça sert) : il tient avec quatre pilules jusqu'à 360 px.
- **Détour par défaut selon la durée : fait (2.8.0)** : à chaque recherche, la pilule qui couvre 10 % du temps du plus rapide (palier au-dessus : 30 min jusqu'à 5 h, 1 h jusqu'à 10 h, 2 h au-delà ; `detourAuto`, testé). Durée de l'appli sans trafic, pour que le choix ne bouge pas à l'arrivée des temps TomTom. Une pilule touchée vaut pour la recherche en cours (choix A, préféré à « automatique tant qu'aucune pilule n'a jamais été touchée ») ; le détour n'est plus gardé d'une recherche à l'autre ; un lien de partage garde le sien. Effet : long trajet vers le Sud-Ouest (6 h) → 1 h, le détour à +40 min (−36 €) redevient recommandé ; trajet de 5 h 05 → 1 h aussi. Parler en pourcentage : écarté (difficile à comprendre).
- **Barre épinglée** : juste la barre, sans départ ni arrivée (fait en 2.6.0), avec « Arrêter » (■) pendant l'exploration (fait).
- **Changement de recommandé : glissement retiré en 2.9.1** (« je ne la vois pas sur le téléphone : du travail et des performances pour rien ») ; il faisait glisser la carte du recommandé en place (0,45 s, une fois) quand il change après la recherche (exploration, trafic, autre détour) ; rien pendant la recherche (les trajets arrivent en rafale), rien si l'utilisateur a demandé moins d'animations. À juger à l'usage.
- **« Trafic pris en compte » : remplacé (2.8.0)** : quatre maquettes sans pictogramme (pastille actuelle, pastille avec l'heure, ligne sous le prix, mention à côté de la durée) ; choisie : la ligne sous le prix, « Durée selon le trafic de 17 h 03 » (heure où les temps TomTom ont été reçus). La mention à côté de la durée renvoyait la durée sous le prix.
- **Écart de l'appli sur autoroute (≈ 8 % plus lente que TomTom sur un long trajet)** : chantier de calage sur de vrais trajets ; série de 5 relevés Waze retenue (au lieu de 11) : deux anciennes références (dérive), un long trajet d'autoroute et son détour par une nationale, un trajet périurbain où l'appli et TomTom divergent. En attente des captures.
- **Barre « Détour acceptable » pendant le calcul** : gardée dès les premiers trajets (on peut régler le détour sans attendre la fin).
- Pastilles des distinctions sur leur propre ligne : validées (« c'est joli »).

### Lire l'escalier pendant l'exploration : **faite (v2.6.0)**
*Retour d'essai sur téléphone, 11 décembre 2026 : « ça arrête pas de sauter et remonter quand on veut lire l'escalier avant la fin de l'exploration ».* Demande : épingler la barre d'avancement en haut quand on fait défiler les résultats.
- **Mesure** (outil d'essai, long trajet, panneau défilé jusqu'à l'escalier) : le défilement ne bougeait pas, mais la carte lue glissait vers le bas à chaque affichage (+29, +56, +29 px… jusqu'à +260 px pendant l'exploration). La liste est réécrite d'un bloc toutes les 400 ms au plus : l'ancrage du navigateur perd son repère ; tout ce qui grandit au-dessus (ligne « Nouveau » de la synthèse, cartes ajoutées) pousse ce qu'on lit.
- **Fait** :
  - ce qu'on lit garde sa place : avant chaque affichage, l'appli note la place des premiers éléments lus (cartes, synthèse, graphique ; d'abord ce qui commence à l'écran), puis rétablit celle du premier encore là (`reperesLecture`, `recaler`) ; ancrage du navigateur coupé pendant les résultats ; rien pendant un défilement lancé par l'appli (remonter en haut, aller à un trajet) ;
  - barre d'avancement épinglée en haut de l'écran dès que la plaque en sort (téléphone et écran large), seulement pendant le calcul.
- Mesure après : la première carte lue reste au pixel près. Reste un décalage quand l'exploration insère un trajet **entre** deux cartes visibles : c'est le contenu qui change, pas un saut.

### Prix du carburant : interrupteur d'abord : **faite (v2.5.0)**
*Demande du 11 décembre 2026.* « Carburant » et l'interrupteur « Prix du jour » sur la même ligne ; dessous, le prix : grisé (lecture seule) quand l'interrupteur est mis, à saisir sinon ; la source (stations, date) sous le champ.

### Audit de la valeur : fonctions et affichage en trop ou manquants
*Audit du 9 décembre 2026 (v1.57.1), recherche réelle Paris → Rouen sur l'écran de référence (1031 × 689) et sur un téléphone 21:9 (412 × 960) : 2 min 30 de recherche, 58 trajets calculés, 3 montrés ; exploration : 45 essais, aucun trajet meilleur.* Chaque fonction notée de 1 à 5 en valeur et en coût (code, place, attente, requêtes, entretien dans les deux thèmes). Rien n'est décidé : liste à trier.
- **Décisions du 9 décembre 2026** (utilisateurs : l'auteur et quelques collègues) :
  - **Fait (v1.57.2)**, bug : les réglages disaient « Tarif réel sur 40 autoroutes », la Méthode « 39 ». Corrigé ; `tests/maintenance.test.js` vérifie désormais tous les nombres d'autoroutes et d'ouvrages de la page, pas seulement la Méthode.
  - **Gardés** : les tracés écartés sur la carte (ils montrent la valeur ajoutée : tout ce qui a été cherché), le graphique (il fait comprendre l'escalier sans tout lire), le mode pro (utile à l'auteur).
  - **Exploration** : elle trouve parfois mieux ; gardée automatique. Piste future : aller encore plus loin.
  - **Fait (v1.58.0) : thème luxe retiré** (il doublait le coût de chaque nouveauté : jetons, mots, vérifications dans deux thèmes). −198 lignes (styles, interrupteurs, dictionnaire `MOTS_LUXE`, polices Bodoni et Jost) ; le choix enregistré (`vpt-luxe`) est effacé à l'ouverture.
  - **Fait (v1.58.0) : usure et péage en €/100 km**, comme la conso (« 8,5 €/100 km », « 9 €/100 km ») ; les indemnités km restent en €/km (barème officiel), le prix du carburant en €/L. Affichage seulement : le calcul et les réglages enregistrés restent en €/km (`cost.js` versChamp, depuisChamp, testés). Assistant usure, résumé des réglages, Méthode et README suivent ; plus aucun « c€/km » dans la page (test de maintenance).
  - **Fait (v1.58.0) : mode pro, une commande par écran.** Le bouton « Voyage pro » de l'accueil et la mallette des résultats restent (toujours visibles, hors des réglages) ; la case des réglages disparaît. Les indemnités km (« Voyage pro : indemnités km ») ne s'affichent dans « Plus de réglages » qu'en mode pro.
  - **Gardé** : « −15 € économisés » au centre de l'anneau (doublon de la pilule accepté). Écartés : « 41 € plus rapide » (ne veut rien dire), un pourcentage, un anneau muet.
  - **Écartée** : l'heure d'arrivée (inutile).
  - **Fait (v1.59.1) : sur téléphone, le graphique passe après l'escalier** (et son « Voir N trajets de plus »), juste avant le bilan : la synthèse et les marches d'abord, le graphique pour qui veut comprendre. Écran large inchangé (vignette sur la carte). Vérifié à 412 × 960 et 360 × 840 (l'outil d'essai fait désormais une seconde capture, panneau défilé jusqu'au graphique).
  - **Fait (v1.59.2) : bouton « Explorer encore » retiré** (code mort : l'exploration démarre seule à la fin de chaque recherche, le bouton n'apparaissait qu'un instant). Avec lui : l'icône loupe, le style `.lien` et le gestionnaire de clic. Le bilan garde « N trajets comparés en X s » quand il n'y a rien à explorer.
  - **Fait (v1.59.3) : bilan en une ligne courte**, « 58 trajets comparés · 32 en pointillés » (la preuve de tout ce qui a été cherché, et la légende des pointillés de la carte) ; « · exploration arrêtée » et « · N échecs » seulement s'il y a lieu. Retirés : la durée de la recherche et le sort de l'exploration (« aucun trajet meilleur », « N nouveaux », déjà annoncés dans la synthèse).
  - **Gardés tels quels** : le graphique déplié par défaut en écran large (il l'était déjà : il se rouvre à chaque recherche) ; le délai avant le premier trajet (largement acceptable sur le téléphone réel) ; les champs de conso à 36 px (acceptables).
  - **Gardée** : la règle des retirés (moins de 1 € de gain sur le plus rapide), à revoir avec le petit trajet quotidien (voir la question plus bas).
- **Audit terminé le 9 décembre 2026** : tous les points triés (v1.57.2 à v1.59.3).
- **Exploration, aller plus loin (chantier futur)** : elle trouve parfois mieux ; l'auteur veut des pistes pour chercher encore plus loin. Première étape utile : noter, sur quelques trajets de référence, quel générateur trouve les trajets retenus, pour savoir où creuser.
- **Ajouter** : coût par personne dans le partage (P3) ; trajet du boulot ramené à l'année (P3, voir plus bas) ; marge d'erreur (P3, voir plus bas) ; prompt pour l'assistant (P3, voir plus bas).
- **Gardés tels quels** : saisie, escalier et recommandé, Ouvrir dans Maps, détour acceptable, prix du jour, profils, repères de carte, limitations et péages réels, jumeau à 110, Méthode, partage, installation, GPX, électrique.

### Retirer les trajets plus chers que le plus rapide (graphique et carte) : **faite (v1.59.0)**
*Idée du 9 décembre 2026, pour plus tard.* Un trajet plus lent **et** plus cher que le plus rapide n'a aucun intérêt : il pourrait disparaître du graphique et des tracés en pointillés de la carte.
- **Mesuré le 9 décembre 2026** (outil d'essai avec cache, dépôt privé ; v1.58.0) : Paris → Rouen, 21 des 55 trajets écartés coûtent plus que le plus rapide (41 €), soit 14 tracés sur la carte (les jumeaux à 110 suivent le même tracé) ; Toulouse → Lyon, 12 sur 97 (162 €), soit 9 tracés.
- Aujourd'hui, le graphique les coupe déjà au-delà d'une petite marge au-dessus du plus rapide (`svgNuage` ymax = prix du plus rapide + 12 % de l'étendue, 2 € au moins) ; ceux de la marge restent visibles, en gris. La carte les dessine tous.
- **Fait (v1.59.0, 9 décembre 2026)** : `cost.js` classer sépare des écartés les **retirés** (`retires`) : les trajets qui ne font pas gagner au moins 1 € sur le plus rapide (même règle « même prix » que `MEME_PRIX`), plus chers ou au même prix. Ni dans la liste, ni sur la carte (ni en pointillés, ni dans le cadrage), ni sur le graphique ; le jumeau à 110 du plus rapide qui ne gagne que quelques centimes en fait partie. Le bilan ne les compte plus parmi les écartés (en pointillés) ; ils restent « comparés ». Méthode de calcul : une puce dans « Écartés ». Tests mis à jour (un trajet plus cher que le plus rapide n'est plus « écarté »).
  - Résultat (rejeu des réponses du serveur, mêmes trajets) : Paris → Rouen, 55 → 32 écartés (23 retirés) ; Toulouse → Lyon, 97 → 83 (14 retirés). Choix, escalier et autres trajets inchangés.
  - Premier essai : la carte dessinait les retirés en couleur (elle tenait pour visible tout trajet non écarté) ; corrigé avant publication.
  - **Question en attente (9 décembre 2026 ; règle gardée, à revoir avec le petit trajet quotidien) : le seuil de 1 € et le trajet du boulot ramené à l'année.** 1 € par trajet, c'est 442 € sur 221 jours (aller et retour). Ce n'est pas propre à cette règle : tous les seuils du classement sont fixés par trajet (`MEME_PRIX` 1 €, `MEME_TEMPS`, 2 € par marche de l'escalier) ; seul le seuil de radinerie (1 € toutes les N min) ne dépend pas de l'échelle. Le jour où le mode annuel existe, il faudra choisir : classer sur les montants d'un trajet puis multiplier (seuils inchangés, mais un retiré à 0,80 € de gain vaut 350 € par an), ou classer sur les montants annuels (seuils à revoir). Rien n'est perdu entre-temps : les retirés sont recalculés à chaque affichage.
  - Choix fait au passage : « plus cher » compris comme « sans 1 € de gain » ; à 0,20 € près, c'est le même prix pour l'appli (pilules « même prix »).
- **Constat au passage** : « 103 trajets comparés » compte les jumeaux à 110 (47 sur Toulouse → Lyon, 14 sur 58 pour Paris → Rouen) ; le serveur n'a calculé que 56 et 44 tracés.

### Audit du code : ménage et performance : **faite (v1.57.0)**
*Audit du 8 décembre 2026, fait le 9 décembre 2026.* Recherche de code mort, de doublons, de tests inutiles et de pertes de temps. 120 tests passent, et le résultat d'une vraie recherche est identique avant et après.
- **Recherche plus courte** : l'exploration redemandait au serveur les morceaux déjà calculés par la recherche par étapes (départ → ville étape, ville étape → arrivée), car elle avait son propre cache et nommait le réglage « péage modéré » autrement (`alt: 0` contre rien). Un seul cache par recherche (`app.js` morceau, clé `explore.js` cleMorceau normalisée), et les réglages nommés sont définis une seule fois (`routing.js` RAPIDE, LIBRE, MODERE, RAPIDE_VARIANTES). Mesuré sur un long trajet (Toulouse → Lyon, vraie recherche) : 123 → 117 requêtes, 6 doublons → 0, 205 → 196 s.
- **Cadence du serveur** : une file unique (`app.js` valhalla) laisse au moins 1,1 s entre la fin d'une requête et le début de la suivante (mesuré : 1,1 s au plus juste) ; le temps d'affichage ne s'ajoute plus à l'attente.
- **Affichage** : le plan d'exploration est calculé une fois par recherche (il l'était trois fois de suite, 40 ms et plus) ; pendant l'exploration, un affichage toutes les 400 ms au plus (les combinaisons déjà connues arrivaient en rafale) ; les réglages ne s'écrivent dans le navigateur que s'ils ont changé ; le tracé allégé de la carte est calculé une fois par tracé.
- **Code mort retiré** : `cost.js` marche, escalier (celui de `classer`, marchesMax, le remplace dans les tests), limitesParSegment ; règles CSS `.ex-acc`, `.n-l-seuil`, `.n-l-zone`.
- **Doublons réunis** : une seule distance (`mixtes.js` dkm ; `cost.js` avait sa formule de haversine et `along` une troisième) ; une seule estimation du jumeau « à 110 » (`analyse` passe par `a110Limites`, limitations inconnues) ; lecture des numéros de route (`cost.js` numRoute, numAutoroute) ; projection d'une ville sur le tracé (`villes.js` projette) ; décalage des indices dans `joindre` ; pluriels et tri des trajets dans `app.js`.
- **Gardé** : le code de migration des réglages enregistrés (`USURE_ANCIEN`, `PROFILS_TYPES_ANCIENS`, v1.45.0, deux jours plus tôt) et le nettoyage de cache de `sw.js`, tant que des navigateurs n'ont pas rouvert l'appli ; `TARIFS_ANNEE` et `TARIFS_OUVRAGES`, jamais lus mais utiles comme repère de mise à jour annuelle.
- **Écarté pour l'instant** (exploration jugée fluide sur le pliant, 9 décembre 2026) : garder les lignes de la carte d'un affichage à l'autre (elle les recrée toutes, pointillés des trajets écartés compris). À reprendre si des saccades se voient.

### Voir les grands changements d'itinéraire du trajet retenu : **faite (v1.42.0)**
*Retour d'utilisateurs, 3 décembre 2026.* Une fois le trajet choisi, ils n'ont pas assez confiance pour « Ouvrir dans Maps », et le GPX ne leur parle pas. Sur un petit téléphone, la carte est peu visible.
- **Retenu** : des repères **sur la carte seulement** (un point sur le tracé et son étiquette ; les numéros, jugés inutiles au premier essai sur téléphone pliant, ont été retirés, comme la bulle prix et durée, déjà dans le panneau), sur le trajet mis en avant (ils suivent la sélection), 5 au plus, pour rendre le résultat explicite, pas pour guider. Étiquettes courtes et toujours visibles, sans kilomètres : « A10 → Bordeaux » (direction des panneaux), « Sortie 24, D13 par telle ville » (numéro de sortie, ville repère traversée, sinon direction).
- `cost.js` `troncons()` découpe les manœuvres Valhalla par numéro de route (panneaux `exit_toward_elements`, `exit_number_elements`) ; `etapes.js` garde les grands tronçons (au moins 3 km et 6 % du trajet, les plus courts écartés d'abord) et écrit les étiquettes.
- **Nationales déclassées** : l'ex-N89 renumérotée D389, D489, D1089, D2089 par chaque département prenait 4 repères sur 5 ; deux départementales voisines de même numéro d'origine forment un seul repère « ex-N89 ».
- **Carte minuscule sur téléphone** (environ 390 × 180 px visibles) : chaque repère essaie 5 emplacements le long de sa route, étiquette à droite, à gauche, au-dessus puis au-dessous, sans recouvrir le prix, le départ, l'arrivée ni le panneau ; sinon le repère est caché. Sans les numéros ni la bulle, les étiquettes tiennent bien mieux, même sur un écran étroit.
- **Villes de passage (v1.42.0)** : la ville traversée prend le pas sur la direction des panneaux, autoroute comprise (« A10 par Tours » plutôt que « A10 → Toulouse », ville lointaine qui inquiète). En plus, les 4 plus grandes villes de passage sont nommées sur la carte (petites capitales, sans cadre), sauf celles déjà dans une étiquette. Villes à moins de 8 % du trajet (15 km au moins) du départ ou de l'arrivée ignorées : sinon, au départ d'une grande ville, ce sont ses banlieues qui sortent. Espacées de 10 % du trajet. Essai : « les 4 plus grandes » ; piste suivante si c'est trop chargé : 50 000 habitants et plus (`POP_VILLE_CARTE` dans `app.js`).
- **Directions génériques (v1.42.2)** : les mentions de panneau qui ne nomment aucun lieu (« Toutes directions », « Autres directions », « Centre-ville », « Gare », « Hôpital », zones d'activités) sont sautées ; le repère prend la direction suivante du panneau, sinon le seul numéro de route. Vu sur un téléphone pliant : « D960 → Toutes Directions ».
- **Écartés pour l'instant** : la feuille de route en liste sous le trajet (choix : tout sur la carte) et le bouton « Voir le trajet » en plein écran. À reprendre si les étiquettes restent trop souvent masquées sur petit téléphone.

### Ergonomie sur téléphone pliant et format 21:9 : **faite (v1.42.1)**
*Audit du 5 décembre 2026* (Playwright, de 320 à 1020 px de large ; pliant ouvert en largeur, environ 1020 × 680 px CSS une fois installé).
- Format 21:9 (360 à 411 px de large), pliant fermé ou ouvert : aucun débordement, boutons d'au moins 44 px, synthèse et deux trajets visibles ouvert.
- **Corrigé (v1.42.1)** : plier, déplier ou tourner le téléphone avec les résultats affichés ne recadrait pas la carte (tracé sous le panneau ou hors écran). La carte se recadre désormais quand sa largeur change, sauf si elle a été déplacée ou zoomée à la main. La hauteur seule ne déclenche rien (barre d'adresse qui se replie).
- **Note de frais compacte (v1.42.3, publiée avec la v1.43.0)** : en mode pro, sur téléphone (moins de 720 px de large), le cadre « Indemnités km − Coût du trajet = Marge » tient sur une ligne avec des intitulés courts (« IK 360 € − Coût 105 € = Marge +255 € ») : 38 px de haut au lieu de 57. Écran large inchangé.
- **Avancement dans la plaque du trajet (v1.43.0)** : vérification du 7 décembre 2026 sur un écran plié mesuré (525 × 739 px CSS) : une recherche passe par trois phases (calcul ≈ 15 à 30 s, exploration ≈ 1 min 30, fin). Pendant l'exploration, le bloc d'avancement et son bouton « Arrêter » repoussaient « Ouvrir dans Maps » de 49 px sous l'écran, puis tout remontait d'environ 90 px à la fin (bouton qui se dérobe sous le doigt).
  - Retour d'utilisateurs : l'avancement doit rester visible. Il passe donc dans la plaque Départ/Arrivée, en haut, sur toute la largeur (texte, pourcentage, barre), et « Arrêter » devient une icône ■ à côté du crayon.
  - Résultat sur l'écran plié : « Ouvrir dans Maps » au même endroit dans les trois phases, à 58 px du bas de l'écran. La plaque grandit de 35 px pendant la recherche ; la carte se recadre quand la plaque change de hauteur, pour qu'aucune étiquette ne passe dessous.
  - Écarté : mettre l'avancement sous « Ouvrir dans Maps » (moins visible) ; resserrer le bloc dans le panneau (bouton encore coupé d'environ 15 px).
- **Format 21:9 étroit (v1.43.1)** : en mode pro, à 360 px de large dans le navigateur (≈ 360 × 710 px), « Ouvrir dans Maps » était coupé de 4 à 24 px selon le trajet, et de 13 px en luxe. En mode perso, rien à signaler. Sous 420 px de large :
  - « Détour acceptable » devient « Détour », sur la même ligne que ses pilules (texte des pilules en 12 px) : −23 px ;
  - la pastille devient « Aucun détour rentable » (la durée choisie se lit sur la pilule allumée) : −21 px quand elle passait sur deux lignes ;
  - anneau de 76 px au lieu de 88 ; en luxe, prix en 38 px et pilules sans espacement des capitales (le prix et la durée tiennent sur une ligne) ;
  - note de frais un peu plus serrée.
  - Résultat (recherche réelle, mode pro) : bouton entier à 344 × 780, 360 × 710, 360 × 780 et 411 × 860, en classique comme en luxe (19 px de marge au plus juste) ; écran plié de 525 px inchangé.
  - Reste : à 320 px de large, la carte et le panneau sont trop petits pour tout montrer ; à 344 px, la note de frais passe parfois sur deux lignes (sans couper le bouton).
- **Péage remboursé lisible (v1.44.0)** : en mode pro, la légende affichait « Péage remboursé » seul sur sa ligne, sans montant ni lien avec la note de frais. Quatre maquettes comparées (aujourd'hui, « Économie » retirée, ligne sous la note, tampon sur la note) ; retenu : le tampon.
  - « Péage 51 € remboursé, hors coût » posé sur le bord pointillé de la note de frais (« hors coût » plutôt que « à part » : dit que le péage n'est pas dans le « Coût » juste dessous) ;
  - la légende perd « Péage remboursé » (mode pro) et « Économie » (dans les deux modes : déjà au centre de l'anneau et dans la pastille) ;
  - lecteur d'écran : l'anneau disait « sans péage » quand le péage était remboursé, il dit maintenant « péage 51 € remboursé, hors du total » ;
  - Résultat (recherche réelle) : « Ouvrir dans Maps » remonte de 15 px à 360 × 710 (34 px de marge en classique, 42 en luxe) ; écran plié de 525 px : 8 px de plus, 50 px de marge.
  - Écartés : la ligne sous la note (+21 px à 525 px pour un gain nul à 360) ; retirer « Économie » seul (rien gagné, « Péage remboursé » gardait sa ligne).
- **Texte d'exploration (v1.44.1)** : « Exploration · 12 trajets testés · 2 nouveaux trajets » était coupé à 344 et 360 px (en classique), justement sur les trajets nouveaux. Il devient « Exploration · 12 testés · 2 nouveaux » (200 px au lieu de 277). Retour d'essai : « 0 trajets testés » restait affiché à 50 % sur un trajet court (le compteur ne compte que les trajets terminés) ; il n'apparaît plus tant qu'aucun trajet n'est terminé (le pourcentage montre que ça avance), et « 1 testé » est au singulier. Les textes de la phase de calcul tiennent partout : inchangés.
- **Nom en thème luxe (v1.44.1)** : « Voyageur économe » était coupé sans points de suspension (« VOYAGEUR ÉCON ») à côté de « Voyage d'affaires », de 440 à 600 px de large et dans le panneau du pliant ouvert. Il passe sur deux lignes quand la place manque, et le numéro de version n'est plus affiché en luxe (décision du 7 décembre 2026 ; pour le vérifier, passer en classique) : pas de hauteur en plus. Reste : coupé sur une tablette de 768 px en portrait (pas d'appareil de test de ce format).
- **Réglages (v1.44.2)** : audit de 344 à 1020 px, accueil et résultats, classique et luxe : aucune cible sous 44 px, rien ne déborde, le bas se lit partout. Retouches :
  - le résumé à côté de « Réglages » (« Compacte essence · 2,05… », coupé sous 420 px) est masqué quand les réglages sont ouverts : le véhicule est juste dessous ;
  - l'interrupteur « Péage remboursé (déplacement pro) » devient « Voyage pro (péage remboursé) » (« Voyage d'affaires » en luxe) : on voit que c'est le même réglage que le bouton du haut ;
  - luxe : les unités restent en minuscules dans les titres en capitales (« CONSOMMATION (L/100 km) », « 15 min », « 1 h ») ;
  - sur les résultats, choisir un autre véhicule dans les réglages simples les referme (sur l'écran plié, le nouveau prix tombait sous les réglages) ; avec « Plus de réglages » ouvert, ils restent ouverts ;
  - « Estimer l'usure du véhicule », fermé, faisait un titre orphelin sous « Estimer » : il n'apparaît plus qu'ouvert (par « Estimer »), avec un chevron pour le refermer.
  - Vérifié sur le téléphone : les champs affichent la virgule (« 1,934 »). Écarté : séparer les milliers dans l'assistant d'usure (« 160000 ») : un champ numérique ne peut pas afficher d'espaces.
- **Trajet déplié et méthode (v1.44.3)** : audit de 344 à 1020 px, classique et luxe : aucune cible sous 44 px, rien ne déborde (les liens des crédits, dans une phrase, sont l'exception admise). Retouches :
  - trajet déplié : toutes les villes s'affichent (elles restaient coupées, « Albi · Mende · Sain… ») ; « Détail du prix » a un chevron comme les autres volets ;
  - « Méthode de calcul » : sous 460 px, l'intitulé passe au-dessus de son texte (la colonne ne faisait que 220 px de large) : 1 905 → 1 566 px de haut à 360 (−18 %) ;
  - « Escalier » (comment « Recommandé » est choisi) passe en tête de la méthode : c'est la première question d'un utilisateur ; la rubrique Péage mentionne la note de frais ;
  - gardé tel quel : la rubrique Temps et ses coefficients (décision du 7 décembre 2026 : la transparence d'abord).
- **Bulles entre les trajets, variantes dépliées (v1.44.4)** : retour d'essai. Dépliée, une variante portait son écart en bout de ligne (« +2 min · −1 € »), alors que les marches ont une bulle entre les cartes ; et la bulle de la marche suivante, placée sous la variante, comparait encore le trajet d'au-dessus (« +32 min · −5 € » du recommandé au moins cher). Désormais, dépliées, les variantes s'intercalent par durée et chaque bulle compare les deux cartes entre lesquelles elle se trouve (« même tracé à 110 » d'un trajet à son jumeau, « même prix » sous 1 € d'écart). Repliées : inchangé. Dans le détail, les parts nulles ne s'affichent plus (« autoroute 534 · ville 6 », sans « route 0 »).
- **« Le moins cher rentable » (v1.44.5)** : variantes dépliées, la carte « Le moins cher » (dernière marche de l'escalier) pouvait être suivie de trajets moins chers mais trop lents pour valoir le détour (sur un Toulouse → Lyon : 94 €, puis 88 € et 86 € pour +36 min). Option retenue le 7 décembre 2026 : renommer l'étiquette « Le moins cher rentable » (luxe : « Économie avisée », à la place de « Meilleur prix »), expliquée dans « Escalier » de la méthode. Écartée : ne l'afficher que si c'est vraiment le moins cher de la liste visible. Sous 411 px, l'étiquette passe sous le prix sur sa carte (+27 px) ; c'était déjà le cas à 344 px avec un prix à 3 chiffres.
- **Écarts de temps lus sur les durées affichées (v1.44.6)** : retour d'essai. Les cartes affichaient « 1 h 29 → 1 h 32 → 2 h 01 » et les bulles « +2 min » puis « +30 min » : les écarts venaient des durées exactes, arrondies ensuite (89,4 → 91,6 min : +2,2). Les bulles, la pastille (« −5 € pour +32 min »), « Avec plus de détour » et la ligne « à 110 » du détail se calculent désormais sur les durées arrondies, comme les prix (`cost.js` ecartT, testé) ; le taux de la bulle aussi (« +36 min · −6 € » : « 1 € toutes les 6 min »). Le classement garde les valeurs exactes.
- **Ménage de fin de chantier (v1.44.7)** : fait. Règle CSS `.info-autres` et sélecteur luxe `body.resultats .ver` supprimés (plus d'élément correspondant) ; le mot luxe « Économie » n'était plus utilisé : les info-bulles de l'anneau passent désormais par le dictionnaire luxe (« Entretien », « Épargne »), comme le reste de l'interface. Branches de travail fusionnées supprimées ; les deux constats du 4 décembre sur le jumeau « à 110 » (voies express à 110, limite sur l'A10), restés sur une branche jamais fusionnée, sont repris plus bas.
- **Écartés** : resserrer la synthèse sur les écrans peu hauts (inutile à 680 px de haut) ; abaisser le seuil de 720 px de la mise en page large (pliant ouvert en portrait, environ 680 px : la carte au-dessus reste plus lisible qu'une carte de 280 px à côté du panneau). **Mesure corrigée le 7 décembre 2026** : en portrait, le pliant ouvert fait environ 778 px CSS de large (680 était la hauteur utile en paysage) ; il est donc déjà en mise en page large, avec une carte d'environ 350 px. **Décision du 7 décembre 2026** : le pliant ouvert se tient en paysage ; le portrait n'est pas une cible, le seuil de 720 px reste.

### Trajet « à 110 » sur autoroute
*Idée du 3 décembre 2026 : une ligne « À 110 sur autoroute : −5 € et −2 L pour +15 min » sous le trajet recommandé. Montre que réduire la vitesse rapporte souvent plus que changer de route.*
- **Mesuré les 3 et 4 décembre 2026** (compacte turbo essence, trajet de 270 km dont 200 d'autoroute, aller à 110, retour à 130, vitesses réelles au GPS, vent et température corrigés avec Open-Meteo) :
  - conso réelle sans vent, à 10 °C : 4,8 L/100 à 90 ; 6,1 à 110 ; 7,6 à 130. **130 au lieu de 110 : environ +26 %** (les +42 % relevés bruts venaient en partie d'un vent de face et d'un air plus froid au retour) ;
  - modèle qui colle aux mesures (écart ≤ 0,2 L/100) : conso = a + b × densité de l'air × (vitesse air)² ; à 130, les trois quarts du carburant servent à pousser l'air ;
  - sur ce trajet : 110 coûte 16 min de plus et fait économiser environ 4 L, soit 7 €. Un euro pour à peine 2 min : bien en dessous du seuil de l'appli (1 € pour 4 min), donc 110 l'emporte.
- **Fait (v1.39.4)** : le profil type « Compacte turbo 115 ch » reprend ces mesures (ville 7, route 6, autoroute à 130 : 7,6 L/100).
- **Fait (v1.40.0)** : plutôt qu'une ligne d'information, un **trajet concurrent à part entière** (décision du 4 décembre 2026, après maquette) : chaque trajet avec au moins 30 km d'autoroute roulée à 130 a un jumeau « à 110 », même tracé et même péage, classé par les mêmes règles que les autres. Panneau 110 devant les numéros de route et dans le nom (« par … · à 110 »), marche « même tracé à 110 », consigne sous « Ouvrir dans Maps » (« Régulateur à 110 sur l'autoroute : 335 km » ; Maps ne sait pas imposer une vitesse), panneaux 110 le long de l'autoroute sur la carte. Luxe : « allure apaisée », « Croisière à 110 ». Option « Comparer aussi à 110 km/h » dans les réglages (active par défaut).
  - Modèle : temps de l'autoroute × 130/110 et conso de l'autoroute −20 %, sur les portions dont la moyenne corrigée atteint 120 km/h ; rien sous 110 de moyenne (autoroute limitée à 110, ralentissements) ; en proportion entre les deux.
  - La maquette supposait « 110 de moyenne au plus » : sur le trajet mesuré, cela donnait environ 9 min de plus au lieu des 16 mesurées. Le rapport 130/110 retombe sur la mesure (environ 17 min).
  - Sur un long trajet d'essai (Toulouse → Lyon) : environ 1 € pour 3,2 min, sous le seuil de 1 € pour 4 min. Les jumeaux des trajets tout autoroute sont souvent battus par un trajet moins cher par la nationale, mais celui d'un trajet mixte peut devenir le moins cher.
- **Constat du 4 décembre 2026, premier essai réel** : aucun panneau 110 visible. Les règles de l'escalier cachent souvent le jumeau : une marche demande 12 % d'économie, ou 5 € à 1 €/min au moins, alors que ralentir rapporte environ 1 € pour 3 min ; et un détour qui rapporte plus par minute le fait passer « au-dessus de la ligne » (trajet écarté). **Décision du 4 décembre 2026 : on ne force rien.** Le jumeau n'est montré que s'il bat les détours selon les mêmes règles que les autres trajets ; s'il est caché, c'est qu'un détour rapporte plus. *(v1.46.0 : les 12 % et la « ligne » ont disparu ; le jumeau est une marche s'il rapporte au moins 2 € et 1 € toutes les N min, sinon il reste sous « Voir N trajets de plus ».)*
- **Vérifié le 4 décembre 2026** sur un premier essai réel : les voies express et rocades à 110 sont comptées en route, pas en autoroute ; le jumeau ne les ralentit pas. Seules les autoroutes à 130 le sont.
- **Limite connue (A10)**, corrigée en v1.48.0 (voir ci-dessous) : sur l'A10, le serveur d'itinéraires compte environ 114 km/h de moyenne corrigée, alors qu'elle est limitée à 130 ; le jumeau n'en ralentit que 40 % (part130). Le temps perdu et l'économie y sont sous-estimés dans la même proportion : le rapport € par minute, donc le classement face au trajet d'origine, ne change pas ; seul le gain affiché est trop petit, ce qui rend le jumeau un peu moins souvent gagnant face aux détours. **En attente** : reconnaître une autoroute à 130 autrement que par sa vitesse moyenne (limitation de vitesse fournie par le serveur, si elle existe), à étudier si l'écart gêne.
- **Corrigé (v1.48.0, 7 décembre 2026)** : la vitesse moyenne du serveur ne permet pas de reconnaître une autoroute à 130 : il compte l'A13 à 100 km/h brut (109 corrigé), d'où aucun jumeau sur Paris → Rouen, et sur l'A10 un jumeau « même prix » (+3 min, moins de 1 €) au lieu d'environ −2,50 € pour +8 min. Le péage ne suffit pas non plus (34 km d'A13 à 130 sont gratuits). Désormais, l'appli lit les **limitations réelles** (OpenStreetMap) par `trace_attributes` du même serveur (POST en text/plain, sans requête préalable CORS) : une requête par trajet dont un segment d'autoroute n'est pas encore connu, cache par segment de tracé (les trajets qui partagent une autoroute ne la redemandent pas), à la fin de la recherche (« Limitations de vitesse ») et de l'exploration. Segment limité à 130 : +km × (1/110 − 1/130), soit 8,4 min pour 100 km (mesure : 16 min pour 200 km), conso −20 % ; 110 ou moins : rien ; inconnu ou requête en échec : l'estimation par la vitesse reste. Paris → Rouen : 76 km à 130, −2,36 € pour +6,4 min (1 € toutes les 2,7 min), alors que l'estimation ne donnait aucun jumeau. `cost.js` a110Limites, segmentsTrace, encode ; tests sur la réponse réelle du serveur (fixture).
- **À suivre** : le gain dépend de la voiture (mesuré sur une seule) ; une voiture plus lourde ou moins profilée gagnerait plus, une électrique aussi (pas mesuré).

### Vrais kilomètres payants : **faite (v1.49.0)**
*Constat du 7 décembre 2026, en lisant les limitations de vitesse.* Le péage était repéré par manœuvre : une manœuvre qui contient un bout payant comptait en entier. La même requête `trace_attributes` donne le péage de chaque arête (`edge.toll`) et son nom (`edge.names`).
- **Fait (v1.49.0)** : seuls les segments dont l'arête est payante restent (`cost.js` segmentsTrace, peagesExacts) ; chaque tronçon prend le numéro d'autoroute de ses arêtes, à défaut celui de la manœuvre ; segment inconnu ou requête en échec : la manœuvre décide, comme avant. Ponts et tunnels recalculés sur les nouveaux tronçons. Le détail du prix affiche les km payants (« 56 km payants ; tarif estimé A14, A13 »). La requête part aussi pour les trajets à péage avec peu d'autoroute (étape « Limitations et péages »).
- **Paris → Rouen (fixture de test)** : 110 km payants comptés, 56 réels ; l'A14 (manœuvre nommée « N 1014 », comptée au tarif par défaut) est reconnue : péage 9,77 → 12,22 € (le péage de l'A14 seul coûte 6,60 à 10,80 €).
- **Corrigé au passage** : le serveur refuse un tracé de plus de 200 km (« max distance limit ») ; en v1.48.0, les limitations réelles échouaient donc sans bruit sur les longs trajets (l'estimation restait). Le tracé est maintenant découpé en morceaux de 180 km (`cost.js` decoupe, une requête par morceau utile, une seconde d'écart). Autre surprise : quand le serveur suit le tracé arête par arête (le cas normal), il ne rattache pas les points aux arêtes ; on répartit alors les segments par la longueur des arêtes (accord de 95 % avec le rattachement exact pour la limitation, 100 % pour le péage).
- **Vérifié sur un long trajet par l'A10 avec tickets réels** (dépôt privé) : 184 → 169 km payants ; péage calculé 18,15 → 16,81 €, payé 21,30 €. L'écart restant vient du tarif médian au km de l'autoroute, plus bas que sur cette portion, pas des kilomètres. Jumeau à 110 avec les limitations réelles : +13,8 min et −4,39 € (estimation seule : +8,5 min ; mesuré : environ 16 min).
- **Fait (2.18.0)** : le prix réel de gare à gare (tarifs officiels par couple d'entrée et de sortie, et position des gares) ; voir « Ticket coupé » plus haut. Sur ce trajet, l'écart au prix payé passe de −18 % à −2 %.
- **Fait (v1.56.3, 8 décembre 2026) : pastilles « N1014 » pour l'A14.** Le serveur nomme toute une manœuvre d'après sa première rue : sur Paris → Rouen, « N 1014 » couvre 39 km, dont 1,7 de vraie N1014 (tunnel de la Défense), 18 d'A14 et 19 d'A13. Avec les arêtes déjà lues (même requête que péages et limitations), chaque tronçon est découpé selon l'autoroute de ses arêtes (`cost.js` refsExactes ; morceau de moins de 1 km rattaché à son plus grand voisin) ; les km passent aux vrais numéros. Pastilles « A13 N1014 N338 » → « A13 A14 N338 », étiquette de carte « A14 par Sartrouville ». Seulement pour les trajets dont les arêtes sont lues (autoroute ou péage) ; sinon, le nom de la manœuvre reste.

### Mieux accompagner l'estimation (conso et usure) : un prompt à copier dans son propre assistant
*Idée du 3 décembre 2026.* Les tableaux de réglages sont simples, mais encore faut-il les remplir avec de bonnes valeurs. Pas de modèle de langage hébergé dans l'appli (coût, clé d'API, données) : l'appli **génère un texte tout prêt** que l'utilisateur colle dans son propre assistant (Claude ou autre), qui lui pose les bonnes questions.
- **Conso mesurée sur un vrai trajet** : pour le trajet choisi, l'appli propose les points de relevé (péages, sorties d'autoroute, arrivée), les heures estimées et quoi noter sur l'ordinateur de bord (heure, km, conso moyenne). La conso de chaque portion se retrouve par différence. L'appli peut porter seule la liste des points ; l'accompagnement pas à pas passe par l'assistant.
- **Usure** : questionnaire guidé selon la gamme de la voiture et son kilométrage (un même poste coûte très différemment d'une citadine à un SUV), les factures et l'entretien dont on se souvient, et les « bobos » d'usure souvent oubliés : silentblocs, amortisseurs, pédale ou câble d'embrayage, optiques de phares ternies, batterie. Les accidents restent hors du calcul.
- À dire dans l'accompagnement : l'ordinateur de bord est souvent optimiste (mesuré : environ −9 % par rapport à un plein à plein), et le compteur kilométrique compte un peu trop (+2 % mesuré au GPS). Le plein à plein reste la référence.
- **Fait (v1.39.4)** : les **amortisseurs** (environ 0,5 c€/km) ont leur ligne dans l'assistant usure, pris sur « Autres pièces et imprévus » (total par défaut inchangé).
- **Fait (v1.45.0), usure exhaustive au prix garage** (7 décembre 2026). Question de départ : en voyage pro, les IK (0,665 €/km) dépassent de loin le coût calculé (carburant + usure ≈ 0,2 €/km) ; a-t-on oublié un poste ? Réponse : quelques postes, mais l'écart vient surtout de ce que l'IK paie et que l'appli ne compte pas exprès (assurance, contrôle technique, révision annuelle, décote liée à l'âge d'une voiture moyenne ; le taux de 0,665 vaut pour 5 000 km par an au plus). Ajouts à l'assistant : **géométrie**, **volant moteur** (avec l'embrayage), **distribution et pompe à eau**, **appoint d'huile** (prix d'un litre, km entre deux appoints), **bougies et courroie d'accessoires** ; amortisseurs au prix garage (≈ 900 €). Défaut 7 → **8,5 c€/km** ; les autres profils types suivent (+1,5 c€/km, électrique +0,5) ; « Compacte turbo 115 ch » a son propre détail (≈ 9 c€/km : appoint d'huile doublé, chaîne, volant bimasse, décote de fin de vie). Les profils enregistrés suivent s'ils n'ont pas été modifiés ; un assistant modifié reçoit seulement les lignes nouvelles. Choix assumé : exhaustif plutôt que minimal, quitte à surestimer (hors décote, 2 fois la moyenne Audatex). Écarté : batterie à part (elle vieillit plus qu'elle ne s'use : reste dans « Autres »), accidents et amendes.
- **Corrigé (v1.45.1)** : « Comparer les itinéraires » ne faisait plus rien en v1.45.0. La ligne « Appoint d'huile » (12 €) sortait du pas du champ (10 €) : le navigateur jugeait le formulaire invalide et refusait la recherche, sans message puisque l'assistant était replié. Tous les champs numériques passent à `step="any"` (un montant de facture n'a pas de pas), et un test refuse tout pas fixe.
- **Écartée** : un interrupteur « prix garage / prix radin » dans l'assistant (décision du 7 décembre 2026) ; on garde le prix garage, chaque ligne reste modifiable.
- **En attente** : mesurer l'appoint d'huile réel (km au niveau maxi, quantité ajoutée au mini suivant) sur la voiture d'essai, pour caler la ligne du profil turbo.
- Dans l'appli, garder l'écran actuel très simple et ajouter un bouton « Préparer les questions pour mon assistant ».

### Seuil de radinerie réglable (et des règles de calcul plus faciles à comprendre) : **faite (v1.46.0)**
*Idée du 3 décembre 2026, faite le 7 décembre 2026.* Pouvoir régler le « 1 € vaut 4 minutes » (`cost.js` MIN_PAR_EURO, passé de 3 à 4 le 27 novembre 2026), et rendre le classement compréhensible.
- **Constat (analyse du 7 décembre 2026)** : 5 familles de seuils empilées, qui se contredisaient (cas vérifiés en exécutant `classer`) :
  - la règle « au-dessus de la ligne » cachait un trajet rentable dans la limite : détour 15 min, −3 € pour +12 min caché à cause d'une marche à +40 min, et « Aucun détour rentable en 15 min » affiché ; sur un long trajet, −15 € pour +20 min caché de même. Elle suppose une valeur du temps fixe, alors que le détour acceptable est un plafond ;
  - l'escalier (12 % du prix, ou 5 € à 1 €/min) et le recommandé (2 € et 1 € toutes les 4 min) ne suivaient pas la même règle : −5 € pour +1 h 30 (12,5 %) devenait « le moins cher rentable » sans être recommandable, même en « Max » ; sur un trajet court, une marche de 1,30 € s'affichait sans jamais pouvoir être choisie ;
  - « dérisoire » (moins de 1 € pour plus de 5 min) faisait doublon avec les 2 € par pas.
- **Retenu** : une seule règle (`cost.js` rentable, choixLimite, classer). Chaque marche : au moins 2 € et 1 € toutes les N min, le premier trajet qui paie assez ; à 2 min ou 2 € près, le moins cher s'il vaut aussi 1 € toutes les N min de plus (v1.52.0 ; v1.51.0 : à 2 min près ; avant : celle qui rapportait le plus par minute) ; recommandé = dernière marche dans le détour ; « Avec plus de détour » : jusqu'à 3 fois le détour, sans condition de gain (v1.46.1 ; avant : 2 fois, ou 3 fois pour 20 %) ; puis l'escalier continue sans limite. « Voir N trajets de plus » : tous les trajets moins chers que le plus rapide, sauf les dominés et les quasi-jumeaux (moins de 2 min d'une marche pas plus chère).
- **Réglage** : « Seuil de radinerie » (« Taux de change du temps » en luxe), seuil seul (les 2 € par pas restent fixes), le même en voyage pro (décision du 7 décembre 2026), choix 2, 3, 4, 6, 10 min, dans « Méthode de calcul », mémorisé dans le navigateur.
- **Méthode de calcul** : schéma du classement (étapes et sorties : écartés, autres trajets, au-delà), en puces, avec un petit exemple du choix de la marche suivante, puis « Détail du calcul » en puces. Le nuage de points (temps en plus, prix, escalier, recommandé, zone du détour acceptable, ligne du seuil depuis chaque marche ; toucher un point sélectionne le trajet) est dans le panneau depuis la v1.52.0.
- **Quasi-jumeaux (v1.46.1, question du 7 décembre 2026)** : « 2 min de plus pour 25 € de moins, ne pas le jeter ». Ce n'est pas le cas : la règle n'écarte que le plus cher des deux (à moins de 2 min d'une marche, et plus cher qu'elle) ; le trajet qui fait gagner 25 € est une marche (25 € pour 2 min, bien au-dessus du seuil). Texte du schéma reformulé pour lever l'ambiguïté.
- **Écartés** : montrer aussi les trajets dominés sous « Voir N trajets de plus » (décision du 7 décembre 2026 : non) ; régler aussi les 2 € par pas (non) ; un seuil différent en voyage pro (non).
- **« Même prix » écartés (v1.47.1, retour d'essai du 7 décembre 2026)** : sans « dérisoire », « Voir N trajets de plus » montrait des trajets plus lents pour le même prix (« +16 min · même prix », double à 110 « +3 min · même prix »). Règle symétrique des quasi-jumeaux : un autre trajet n'est montré que s'il coûte au moins 1 € de moins que le trajet montré juste plus rapide (`cost.js` MEME_PRIX).
- **Plein écran (v1.47.0, décision du 7 décembre 2026)** : « Méthode de calcul » s'ouvre par-dessus l'appli. En écran large (pliant ouvert, 1031 × 689), schéma et seuil à gauche, nuage de points à droite (depuis la v1.52.0 : « Détail du calcul » à droite, le nuage étant dans le panneau), dessiné à la taille de sa place (texte à taille fixe, graduations plus nombreuses) ; le trajet touché s'écrit sous le graphique (pas de bulle au survol au doigt). Écarté : garder le nuage dans le panneau de 460 px (trop petit à côté d'une carte de 570 px).
- **Ligne du seuil depuis chaque marche (v1.50.0, retour d'essai du 7 décembre 2026)** : une seule ligne « 1 € toutes les N min » depuis le plus rapide ne montrait pas la vraie règle, qui se juge marche par marche (un point sous cette ligne pouvait ne pas être retenu). Désormais, une ligne part de chaque marche jusqu'à la suivante, qui passe dessous (un trait fin montre l'écart) ; celle de la dernière marche va jusqu'au bord. Écarté : une ligne depuis chaque point du front (les autres trajets ne servent jamais de départ à une marche : des lignes presque parallèles, illisibles). Possible plus tard : la ligne du point touché.
- **La première marche qui paie assez (v1.51.0, décision du 7 décembre 2026 : « au plus simple »)** : sur un essai, le doublon à 110 du plus rapide (−3 € pour +7 min, 1 € toutes les 2,3 min) n'était pas une marche, parce qu'aller tout droit au recommandé rapportait un peu plus par minute (1 € toutes les 2,1 min) : il était à 28 centimes de la ligne, et le schéma disait « marche trop petite », ce qui était faux. Désormais, chaque marche est le premier trajet qui paie assez ; à 2 min près, le moins cher (sinon un trajet 1 min plus lent et 1,50 € moins cher ne pourrait plus suivre, faute de 2 €). Plus de marches dans la liste principale (au plus une tous les 2 €) ; « Autres trajets » veut maintenant vraiment dire « marche trop petite ». Écartée : une tolérance « à 1 € près » de la ligne (une exception de plus).
- **La demi-règle (v1.52.0, décision du 7 décembre 2026)** : « à 2 min près » laissait de l'argent : un trajet 4 min plus lent et 1,80 € moins cher que la marche trouvée ne pouvait plus la suivre (moins de 2 €). Désormais, à 2 min **ou 2 €** près de la première marche qui paie assez, le moins cher prend sa place, à condition de valoir lui aussi 1 € toutes les N min de plus qu'elle (sans cette condition, un trajet 7 min plus lent pour 50 centimes passait). Écartée : la règle complète (chercher la meilleure suite de marches), trop longue à expliquer. Le schéma le montre avec un exemple à trois points (une marche et sa ligne, le premier trajet sous la ligne, le moins cher à moins de 2 € qui prend sa place).
- **Graphique toujours visible, dans le panneau (v1.52.0, décision du 7 décembre 2026 : « panneau, téléphone inclus »)** : le nuage quitte « Méthode de calcul » et la vignette sur la carte ; il est sous la synthèse, sur tous les écrans. Le chevron « Méthode de calcul » ne déplie plus que le schéma et les explications. Textes en puces (boîtes du schéma et « Détail du calcul »). L'étiquette « Recommandé » se place en bas à gauche du point (toujours vide : l'escalier descend vers la droite), sinon à gauche, sinon en haut à droite ; elle tombait sur un autre point. Écartée sur téléphone : la vignette (pas la place).
- **Écran large : la vignette revient (v1.53.0, décision du 7 décembre 2026 : « en déplié, le graphique reste une vignette à droite »)** : pliant ouvert ou ordinateur, le graphique est en vignette sur la carte (en bas à droite, avec légende et trajet touché), réductible en pilule « Graphique » (choix retenu) ; il n'est plus dans le panneau. Sur téléphone, il reste sous la synthèse. Le bouton qui ouvrait « Méthode de calcul » depuis la vignette disparaît (le graphique n'y est plus).
- **Pliage après un geste : même zoom, même endroit (v1.55.0, demande du 8 décembre 2026)** : si la carte a été déplacée ou zoomée à la main, plier ou déplier garde le zoom et le point au centre de la partie visible (hors panneau, recherche, vignette), qui revient au centre de la nouvelle partie visible. La carte retient ce point à chaque fin de mouvement ; au changement de largeur, elle le replace 200 ms plus tard (le temps que la vignette apparaisse ou disparaisse). Sans geste, elle se recadre sur les trajets, comme avant.
- **Carte enfin touchable sur téléphone (v1.55.0)** : en mise en page étroite, `main` (transparent, au-dessus de la carte) prenait le doigt : seul l'en-tête laissait passer les gestes, la carte ne se déplaçait pas, même panneau rangé. Désormais, seuls le panneau et les pastilles du haut prennent le doigt ; ailleurs, on déplace, zoome ou touche un trajet sur la carte. Le panneau défile en le glissant lui-même.
- **Plus de ligne du haut sur téléphone, résultats affichés (v1.56.0, décision du 8 décembre 2026 : « je te fais confiance, quitte à déplacer la version en bas de page »)** : la ligne du haut (nom, « Voyage pro », thème) prenait 54 px sur les 340 px de carte du pliant fermé, et ses 44 px venaient des boutons, pas du nom. Elle disparaît une fois les résultats affichés (moins de 720 px de large) : « Voyage pro » devient une mallette dans le bloc de recherche (allumée quand le mode est actif), l'interrupteur du thème passe dans les réglages. Carte visible : 218 → 272 px sur le pliant fermé. L'accueil garde la ligne du haut. La version passe en bas de page, partout. v1.56.1 (même jour : « on continue avec la version pliée ») : pareil sur le pliant ouvert (la liste remonte de 54 px), et la version s'affiche aussi en luxe (la décision du 7 décembre de la cacher est levée). v1.56.2 : en luxe, l'interrupteur des réglages s'appelle « Mode prestige ».
- **Version à droite du nom (v1.54.2, demande du 8 décembre 2026 ; en bas de page depuis la v1.56.0)** : sur la même ligne que le nom, dessous sur un téléphone de moins de 400 px (pas la place à côté de « Voyage pro »). Aucun gain de hauteur : la ligne du haut reste à 44 px, fixée par « Voyage pro » et l'interrupteur (cibles au doigt).
- **Carte : pliage et points de passage (v1.54.1, retour d'essai du 8 décembre 2026)** : (1) au pliage ou au dépliage, la carte ne se recadrait plus : un cadrage animé signale son début une image plus tard, et passait pour un geste de la main ; désormais, seuls les vrais gestes (glisser, pincer, double toucher, boutons + et −, molette, clavier) figent le cadrage. Et le retard de la carte quand le panneau remonte (v1.54.0) ne s'applique plus au pliage. Une carte déplacée à la main n'est toujours pas recadrée (voulu). (2) Les points de passage se décalaient de plus en plus le long du trajet, avec un petit trait dessous : les règles `.etape` du schéma « Méthode de calcul » s'appliquaient aussi aux repères de la carte (position relative, grille, trait vertical). Le schéma utilise désormais `.flux>.etape`. (3) Panneaux 110 : gardés partout sur l'autoroute du jumeau (décision du 8 décembre 2026), même serrés.
- **Légende au minimum, vignette dépliée à chaque recherche (v1.54.0, décision du 8 décembre 2026)** : une ligne (Escalier · Recommandé · Autres trajets), sur téléphone comme dans la vignette ; ligne pointillée, zone verte et points gris sont expliqués dans « Méthode de calcul » ; le trajet touché ne s'écrit qu'après un toucher. La vignette passe de 320 à 260 px de haut sur le pliant ouvert. Elle s'ouvre dépliée à chaque recherche (la réduction n'est plus gardée d'une recherche à l'autre).
- **Panneau rangé à la demande (v1.54.0, suggestion du 8 décembre 2026, pliant fermé et téléphone)** : la poignée du panneau devient un bouton (44 px) ; la toucher, ou la glisser vers le bas, range le panneau (seule la poignée reste, depuis la v1.54.1 ; en v1.54.0, une bande avec le trajet recommandé et son prix) et la carte prend l'écran pour s'y promener ; un nouveau toucher, un glisser vers le haut ou le défilement le remonte. Rien à faire pour voir l'essentiel : le panneau reste à mi-hauteur par défaut, et revient à chaque recherche. Écartés : une pilule « Carte » en plus (un élément de plus), un panneau à crans à tirer.
- **Vignette sur la carte en écran large (v1.50.0, retirée en v1.52.0, rétablie en v1.53.0)** : le nuage reste visible en bas à droite de la carte, au-dessus de l'attribution (pliant ouvert, ordinateur ; pas sur téléphone, faute de place). Toucher un point allume le trajet sur la carte, juste à côté ; la carte se recadre au-dessus de la vignette. Bouton « Graphique » pour la réduire en pilule (choix retenu), bouton pour ouvrir « Méthode de calcul » en plein écran. Écartés : dans le panneau (la liste descend) ou une bascule Carte / Graphique (l'un ou l'autre).
- **À suivre** : sans « dérisoire » ni « ligne », la liste « Voir N trajets de plus » s'allonge après une exploration ; à surveiller sur de vrais trajets. Le jumeau « à 110 » y apparaît plus souvent.

### Mise à jour des chiffres sans compter sur la mémoire de Claude
*Idée du 3 décembre 2026.* Rendre dynamique tout ce qui peut l'être. Pour le reste, une procédure écrite et automatisée (skill, tâche programmée chaque année en février), pour ne rien perdre d'une conversation à l'autre.
- **Déjà dynamique** : prix du jour des carburants (`carburant.js`, data.economie.gouv.fr).
- **À mettre à jour chaque année** :
  - tarifs des péages au 1er février : `peages-data.js`, généré par `outils/peages.mjs` (APRR et AREA en open data, VINCI publié, Sanef et SAPN estimés) ;
  - prix des ponts et tunnels payants (`ouvrages.js`) ;
  - barème des indemnités km, publié au printemps (`cost.js` DEF.ik).
- **À vérifier de temps en temps** : calage des temps (Valhalla évolue, ex. `outils/` + comparaisons Waze/Google), prix de repli des carburants (`app.js` FUEL_DEF), usure et profils types (`cost.js`), liste des villes repères (`villes-data.js`, `outils/villes.mjs`).
- Proposition : un `docs/MAINTENANCE.md` (quoi, source, quand, commande) et un skill « mise à jour annuelle » qui le suit et propose une PR ; éventuellement une tâche programmée début février.
- **Fait (v1.57.1, 9 décembre 2026)** : `docs/MAINTENANCE.md` (calendrier, sources, commandes vérifiées, tests à recaler, liste de fin). Nouveau `tests/maintenance.test.js` : les textes de « Méthode de calcul » doivent suivre les données (année des tarifs, autoroutes au tarif réel, ouvrages, IK par défaut). Il a trouvé une erreur dès le premier lancement : « 40 autoroutes » au tarif réel au lieu de 39 (46 en tout, dont 7 estimées pour Sanef et SAPN), corrigé. Les constantes `TARIFS_ANNEE` et `TARIFS_OUVRAGES`, jusque-là jamais lues, servent à ce test.
- **Constat du 9 décembre 2026** : les prix de repli du carburant (`app.js` FUEL_DEF) sont au-dessus de la moyenne nationale du jour (essence 2,05 contre 1,91 €/L ; gazole 2,20 contre 2,02). **Fait (v1.57.1)** : 1,95 et 2,05 €/L, un peu au-dessus de la moyenne (décision du 9 décembre 2026).
- **Fait (v2.2.0, 11 décembre 2026)** : skill `.claude/skills/maj-annuelle` (suit `docs/MAINTENANCE.md`, ouvre une demande de fusion, ne fusionne rien) et tâche programmée **le 3 février et le 3 mai à 10 h 17** (heure de Paris), une nouvelle session à chaque fois, notification sur le téléphone. Mai : les indemnités km (barème du printemps) et ce qui attendait en février.

### Conso : compter les relances (ronds-points, changements de limitation)
*Mesure du 3 décembre 2026.* Sur une départementale chargée en ronds-points et en changements d'allure (50, 70, 90, 110), la conso mesurée est la même que sur l'autoroute à 110 (5,5 contre 5,2 à 5,4 L/100), bien au-dessus de ce qu'on obtient d'habitude sur nationale. Le modèle ne compte que trois types de route (ville, route, autoroute).
- Piste : ajouter un coût par relance (ronds-points et carrefours repérés dans les manœuvres Valhalla, traversées de villages), calé sur des mesures.
- Trace GPS du 4 décembre 2026 sur une départementale du même type : 17 passages sous 55 km/h en 73 km (environ un tous les 4 km), 80 km/h de moyenne, 5,3 L/100 affichés.
- **À étudier** : compter les ronds-points et villages dans les manœuvres Valhalla du même tronçon et comparer aux 17 relances ; il faudra d'autres traces pour en tirer un coût par relance.

### Départ à froid
*Mesure du 4 décembre 2026.* En ville, moteur froid : 6,9 L/100 ; moteur et pneus chauds : 6,0 L/100, soit environ +15 % à froid.
- Négligeable sur un long trajet (0,1 à 0,2 L), sensible sur un trajet court. Il ne départage pas deux itinéraires (même surcoût des deux côtés) : utile seulement pour un coût annuel (voir ci-dessous).
- **Mesure du 13 décembre 2026** : tout petits trajets en ville (moins de 1 km chacun), moteur froid : **14 L/100 affichés** (≈ 15 réels), plus du double de la ville moteur chaud (6,0). Cohérent avec un surcoût **fixe** par départ à froid : 8 L/100 de trop sur environ 1 km ≈ 0,08 L. Piste : compter un coût fixe par départ (≈ 0,1 L) plutôt qu'un pourcentage ; à reprendre avec « Petit trajet en ville » (aller et retour : deux départs, le second moteur tiède).

### Mode radin, trajet du boulot
*Idée du 4 décembre 2026.* Pour un trajet court et répété, ramener le résultat à l'année : « Trajet du boulot : 1 150 € par an ; par la rocade : −260 € par an pour +4 min par jour ». Une économie de 0,60 € par jour ne parle à personne ; 260 € par an, si.
- Faisable sans rien de nouveau : le résultat actuel × 2 trajets × nombre de jours travaillés.
- **Pas à l'ordre du jour** (9 décembre 2026). Si on y vient : badge de télépéage « trajets fréquents » (−30 % après 20 passages par mois sur un trajet déclaré, chez un seul concessionnaire), qui peut inverser le choix.
- **Point faible** : aux heures de pointe, le trafic pèse plus que tout. **Levé en partie (v2.0.0)** : avec une clé TomTom, le temps tient compte du trafic du moment ; pour la rocade à 8 h, il faut chercher à 8 h (pas d'heure de départ choisie).
- Piste faible pour l'instant.
- **Prototype bêta (3.28.0, 16 décembre 2026, branche `claude/trajet-quotidien-beta`, décisions de l'auteur)** : mode « Trajet quotidien » **automatique** quand le plus rapide fait moins de 30 min (durée de l'appli, sans trafic) ; bouton « Un seul trajet » pour en sortir (pour la recherche en cours). Montants **au mois : 20 jours ouvrés, aller et retour, 40 trajets** (période fixe, pas de calendrier) ; prix d'un trajet au centime (« 2,45 € le trajet »). Le classement compare des **euros par mois à des minutes par trajet** (idée de l'auteur) : les seuils en euros (2 € par marche, 1 € de gain) valent par mois, seuil de radinerie `SEUIL_QUOTIDIEN` = 1 €/mois toutes les 1,5 min (exemple de l'auteur : 2 € par mois pour 3 min). Détours 2 · 5 · 10 min. `cost.js` estQuotidien, auMois ; 2 tests (235 avec la 3.29.0).
  - **Constat à l'essai** (court trajet urbain par rocade, 27 min) : recommandé −2 €/mois pour +3 min par trajet, soit 6 centimes par trajet. **À trancher** : ce seuil vaut 1 € de l'heure réellement perdue (3 min × 40 = 2 h pour 2 €), contre 15 €/h en mode normal (l'équivalent serait 10 €/mois par minute).
  - **Confirmé par l'auteur** : 20 allers-retours (40 trajets) ; nom de l'étape v4 « Le radin du quotidien » (`docs/BRIEF.md`), 4.0.0 quand son critère est atteint ; stations-service après la v4. Seuil : à trancher par un banc d'essai (combinaisons à proposer). **Écarté (3.29.0)** : le bouton « Un seul trajet » (pas compris).
- **Heure de pointe (3.29.0, 16 décembre 2026)** : avec une clé TomTom, en mode quotidien, chaque tracé est demandé deux fois, `departAt` le prochain jour ouvré : aller à 8 h, retour (tracé à l'envers) à 18 h ; durée = moyenne (`trafic.js` prochainOuvre, isoLocal, allerRetour). Vérifié à l'essai : une heure future rend le trafic habituel (trajet test : 19 min la nuit, 31 min à 8 h, 36 min à 18 h) ; le « retard » TomTom y vaut 0, le ralentissement se lit en durée moins durée sans trafic (déjà le cas). Tolérance de longueur : au moins 500 m (`ECART_MIN_KM`) : 3 % d'un trajet urbain de 12 km, c'est 350 m. Les deux sens sont exigés : un trajet que TomTom ne suit qu'au retour (sens unique, +1,1 km à l'aller) passait devant avec son seul temps du soir ; sinon, temps estimé d'après les trajets recalculés.
- **Heure d'arrivée (3.30.0, 16 décembre 2026, réponses de l'auteur)** : le retour n'est plus calculé (« ce n'est pas forcément le même trajet ») ; 40 trajets au prix de l'aller. Champ « Arrivée » vide, à remplir (avec une clé TomTom), mémorisé : TomTom `arriveAt`, prochain jour ouvré, rend aussi l'heure de départ (« Partir à 8 h 01 · arrivée 8 h 30 »). Sans heure : trafic du moment. Arriver 10 et 20 min plus tôt (`PLUS_TOT`) : demandé pour le recommandé, affiché seulement s'il raccourcit d'au moins 2 min. Bouton « Partir maintenant » bien visible (trajet unique : prix d'un trajet, trafic du moment ; « Trajet quotidien » pour revenir). Les départs fixes de la 3.29.0 (8 h et 18 h, moyenne) sont retirés. Note d'essai : le navigateur de l'outil d'essai est en UTC ; lancer avec `TZ=Europe/Paris`, sinon l'arrivée part avec une heure d'écart.
- **Banc d'essai du seuil (16 décembre 2026, page privée de l'auteur)** : 5 trajets types publics × 4 seuils (2, 4, 6, 15 € par mois pour 3 min) × détours 5 et 10 min, arrivée 8 h 30. Le seuil ne change le recommandé que 2 fois sur 20 (−4 €/mois pour +1 min refusé à 15 € ; −16 €/mois pour +3 min contre −12 €/mois pour +1 min à partir de 6 €) ; 3 trajets sur 5 : rien ne bat le plus rapide. Le détour décide : sur un trajet à deux ponts, 5 min cachent −47 €/mois pour +8 min (premier gain à +5,3 min). **Proposé, en attente de l'auteur** : un seuil simple (4 € pour 3 min) et un détour par défaut de 10 min en mode quotidien. Limite : 5 trajets, dont 2 au-dessus de 30 min (montants ramenés au mois pour l'essai).
- **Réglages réorganisés (3.31.0, dessin de l'auteur)** : en tête, véhicule, voyage pro, « Comparer à 110 km/h » et « Sortir et re-rentrer au péage » (légende « Itinéraires » retirée) ; « Plus de réglages » devient « Gérer mon profil de véhicule » (nom du profil avec les boutons ajouter et supprimer, détails, estimation de l'usure) ; nouveau bloc « Paramètres » : trafic TomTom, seuil de radinerie (le même que dans « Méthode de calcul », les deux suivent), cache.
- **Valeurs en dur passées en revue (16 décembre 2026)** : seul le nombre de jours de travail par mois mérite un réglage (télétravail, temps partiel) : **fait en 3.32.0**, dans « Paramètres » (1 à 31, 20 par défaut, mémorisé ; trajets du mois = jours × 2). Masse du véhicule : déjà déduite du gabarit (choix de l'auteur : sans champ). Laissés dans le code : règles du classement (2 €, 1 €, 2 min), réglages des péages, budget TomTom, rayon des prix du carburant, coefficients de temps ; écartés : durée du mode quotidien (30 min), détour par défaut (les pilules suffisent), surconso dans les bouchons (hypothèse, pas une mesure).
- **Essai de l'auteur sur son trajet quotidien (16 décembre 2026, détail dans le dépôt privé)** : un court trajet urbain où Waze prend une voie rapide de contournement (2×2) ; l'appli ne la montrait pas. Causes : (1) **les trajets retirés n'étaient jamais recalculés par TomTom** : la voie rapide, estimée à 24 min sans trafic, plus longue et plus chère, était retirée ; à 8 h 45, TomTom la donne à 15 min, plus rapide que la traversée du centre (18 min). **Corrigé en 3.33.0** : les 5 premiers retirés sont recalculés aussi (`trafic.js` MAX_RETIRES, après l'escalier, les variantes et les écartés). (2) **Toute la voie rapide est comptée en ville** (7,5 L/100, 16 km/h de moyenne selon l'appli, 10,7 min sans trafic selon TomTom) : sur un trajet court, tout est à moins de 10 km d'un bout (K_VILLE) et la moyenne de l'appli passe sous 50 km/h. **À corriger** (classer par type de voie ou vitesse TomTom). (3) Un trajet qui apparaît puis disparaît pendant la recherche : à l'arrivée des temps TomTom, le carburant des bouchons le rend plus cher que le plus rapide ; il est alors retiré (attendu, mais déroutant).
- **3.34.0 (16 décembre 2026) : ville ou route d'après les limitations, et arrêts dans le coût.** En trajet quotidien, tout le tracé des trajets qui comptent (retirés compris) est lu (`trace_attributes` : limitation, feux `edge.traffic_signal` et `node.traffic_signal`, ronds-points) ; chaque segment hors autoroute limité à 70 km/h ou plus passe en route (`cost.js` villeLimites). Feux à moins de 80 m comptés pour un seul carrefour (deux chaussées). **Hypothèse à caler par traces GPS** : 0,01 L par feu (un sur deux arrête la voiture, relance depuis 50 km/h), 0,6 fois ça par rond-point, 0,4 centime d'usure par arrêt ; seul l'écart à 2 arrêts par km de ville compte (la conso de ville du profil en contient déjà). TomTom donne aussi les limitations (les mêmes que Valhalla sur la voie rapide de l'essai : 70), mais son repère « ville » couvre tout le trajet : inutilisable pour classer. **Résultat sur le trajet de l'essai** : la voie rapide n'a pas moins de feux d'après OpenStreetMap (14 feux et 4 ronds-points, contre 10 et 2 par le centre) ; son passage en route (2,1 km) ne compense pas : 70 €/mois contre 51, le centre reste recommandé (−19 €/mois pour +3 min). À confronter au ressenti de l'auteur (nombre de feux réellement rencontrés). Le temps sans clé TomTom reste celui de Valhalla (la voie rapide y reste lente).
- **Choix segmenté « Arriver à 08:45 | Partir maintenant » (3.34.0)** : remplace le bouton qui changeait d'intitulé ; seul le mode actif est en bleu. Sans clé : « Chaque jour | Partir maintenant ».
- **Idée de l'auteur, en attente : une étiquette « Le plus confortable »** (le moins d'arrêts, conduite continue). Les comptes de feux et de ronds-points existent maintenant ; reste à voir s'ils reflètent le ressenti.
  - **Remarques de collègues de l'auteur** : le matin en ville, forte surconsommation (arrêts, feux) ; usure plus forte en ville que sur une voie rapide ; confort de rouler sans s'arrêter. Rejoint la piste « coût par relance » (section départementale chargée en ronds-points). **Idée de l'auteur** : en mode quotidien, filtrer moins (garder visibles des trajets un peu plus chers). **À faire (remarque de l'auteur)** : « Arrivée » et « Partir maintenant » en barre à deux choix (on ne voit pas quel mode est actif). Écarté par l'auteur : demander un point de passage à l'utilisateur.
  - **Suite** : banc d'essai du seuil (5 trajets types × 4 seuils, résultats en page visuelle) ; 3.31 « le plus régulier » (même arrivée du lundi au vendredi) ; 3.32 option « Abonnement trajets fréquents » dans les réglages (vraies offres à vérifier). Plus tard : badge, départ à froid.

### Vent : **faite (v2.1.0)**
*Constat du 4 décembre 2026.* Un vent de face d'environ 8 km/h a coûté près de 10 % de conso à 130. Open-Meteo donne le vent prévu sans clé d'API.
- Changerait le coût affiché, mais rarement le choix entre deux trajets (même vent des deux côtés). Faible priorité.
- **Relancée le 10 décembre 2026 (pour plus tard)** : la résistance de l'air croît avec le carré de la vitesse de l'air ; un vent de face pèse donc plus à 130 qu'à 80 ou 110. Il peut faire basculer le choix autoroute ou nationale, et rendre le trajet « à 110 » plus intéressant. Un modèle simple a été calé sur une voiture (dépôt privé) : conso = a + b × densité relative de l'air × (vitesse air)², vent à 10 m × 0,7 à hauteur de voiture. L'auteur fournira d'autres mesures pour l'affiner. Vent prévu : Open-Meteo, sans clé (regrouper les points dans une seule requête).
- **Type de véhicule (idée du 10 décembre 2026)** : l'effet du vent dépend du gabarit (surface frontale × coefficient de traînée, SCx). Ordres de grandeur : berline ≈ 0,6 à 0,7 m², SUV ≈ 0,8 à 1 m², camionnette ≈ 1,1 à 1,5 m². Un type par profil (berline, SUV, camionnette ; pas de camion) donnerait le bon coefficient b. Les profils actuels (compactes, SUV) ont déjà un nom de ce genre. Au passage : une camionnette de plus de 2 m de haut paie le péage en classe 2 (plus cher) ; à prévoir avec ce type. Peu de travail : `outils/peages.mjs` lit déjà les grilles officielles, qui donnent chaque classe (il ne garde aujourd'hui que `tarif_classe_1` et `classe1`) ; un tableau de plus dans `peages-data.js`. **Reste à étudier** (le vent v2.1.0 suppose le gabarit de la compacte mesurée).
- **Fait (v2.1.0, 11 décembre 2026)** : `meteo.js` demande le vent actuel à 10 m à Open-Meteo, **une seule requête par recherche** pour une grille de points (pas de 0,5°, au plus 60 points, élargi d'un pas autour du départ et de l'arrivée), lancée en parallèle des itinéraires ; sans réponse, le calcul se fait sans vent. `cost.js` ventKm : pour chaque portion d'autoroute ou de route (la ville est ignorée), vent du point de grille le plus proche, composante de face à hauteur de voiture (× 0,7), surplus d'air b·((v + w)² − v²) rapporté à la conso du profil (a/b ≈ 6 900 (km/h)², tiré du modèle calé : l'air fait ≈ 70 % de la conso à 130, 54 % à 90). Le jumeau « à 110 » est refait à 110 (moins sensible). Détail du prix : « Vent de face : +0,8 L » ou « de dos ». Méthode et pied de page (attribution Open-Meteo, CC BY 4.0) suivent. Tests : `tests/relief-vent.test.js`.
- **Limites** : vent du moment, pas celui de l'heure de passage (fait en 2.13.0) ; vent de travers et densité de l'air (température) ignorés.
- **Simplifié (v2.2.0, décision du 11 décembre 2026)** : un **vent moyen** pour tout le trajet (moyenne en vecteurs de trois points : départ, milieu, arrivée), au lieu d'une grille jusqu'à 60 points. Une requête, trois appels comptés par Open-Meteo au lieu de 35 : la limite gratuite tient. Écartés : le vent à l'heure de passage et la grille (« pas dans le poil »).
- **Type de véhicule : fait (v2.2.0)**, réglage « Gabarit » du profil (`cost.js` GABARITS) : citadine, compacte ou berline, SUV, ludospace, fourgon de plus de 2 m. Il donne la masse (relief : 1 250 à 2 200 kg), la part de l'air (vent : a/b de 6 900 pour la compacte mesurée à 4 900 pour le fourgon, déduits du SCx et de la masse) et la classe de péage (fourgon : classe 2, tarif × 1,5, estimé, `PEAGE_CLASSE2` ; détail du prix « classe 2, estimée »). Profils existants : gabarit deviné d'après le nom (citadine, SUV, fourgon…), sinon compacte. **Fait (v2.3.0)** : profil type « Fourgon diesel » (gazole ; 10, 7,5 et 10,5 L/100 ; usure 11 €/100 km avec son propre assistant : pneus renforcés, freins plus lourds, imprévus d'un diesel, décote d'un utilitaire), ajouté une seule fois aux listes existantes (`PROFILS_TYPES_VERSION` 4). Écarté pour l'instant : les vraies grilles de classe 2 par autoroute (`outils/peages.mjs` pourrait les lire ; la vérification du coefficient est dans la mise à jour annuelle).

### Dénivelé : **faite (v2.1.0)**
*Idée du 10 décembre 2026.* En montagne, la conso explose : le modèle ne compte que la distance par type de route, sans le relief.
- Ordre de grandeur : monter 1 000 m avec une compacte d'environ 1 400 kg demande environ 14 MJ aux roues, soit **environ 1,7 L d'essence** (rendement moteur d'environ 25 %). En descente, une partie revient (injection coupée, roue libre), mais tout ce qui est freiné est perdu.
- Peut **départager deux itinéraires** (col contre vallée, plateau contre détour par la plaine), contrairement au vent.
- Source possible : le service de relief de Valhalla (`/height`) à partir du tracé, sans clé. Mais c'est une requête de plus par trajet (au moins une seconde entre deux requêtes).
- Piste : compter le **dénivelé positif cumulé** de chaque trajet et ajouter un coût par 100 m de montée, calé sur des mesures.
- **Fait (v2.1.0, 11 décembre 2026)** : **sans requête de plus**. Le serveur d'itinéraires renvoie les altitudes dans la réponse même (`elevation_interval: 100`, vérifié sur le serveur public), y compris pour les variantes. `cost.js` denivele : moyenne glissante sur 500 m puis seuil de 20 m (le relief numérique est bruité : une vallée de 60 km comptait 850 m de montée brute ; un long trajet par autoroute en plaine, 1 960 m avec 300 m et 5 m, 1 120 m avec 500 m et 20 m ; les petites bosses, rendues par l'élan et déjà dans la conso mesurée, ne comptent pas). litresRelief : m·g·(montée − ½ descente) / (rendement × énergie du litre), voiture chargée de 1,5 t, rendement 27 % (déduit des mesures de la compacte turbo) : **≈ 0,17 L d'essence par 100 m de montée**, 0,14 de gazole, 0,48 kWh en électrique (60 % rendu en descente). Détail du prix : « Relief : +640 m, −580 m (+0,6 L) » au-delà de 50 m de montée. Trajets assemblés (mixtes, exploration) : dénivelés additionnés.
- **Essai réel du 11 décembre 2026 (Toulouse → Lyon, 101 trajets)** : le plus rapide par l'A9 et l'A7, +1 120 m (+1 L) ; le recommandé par Clermont-Ferrand, +4 170 m (+3,6 L) ; par Mende, +3 440 m (+2,9 L). Le recommandé passe de 127 à 134 € (la v2.0.2 l'affichait à 127 €) et le détour rapporte 30 € au lieu de 35 : le relief rogne l'avantage des trajets de montagne sans renverser l'escalier. Vent essayé avec une réponse factice (Open-Meteo refusait l'adresse partagée du serveur d'essai, limite du jour atteinte) : 30 km/h du nord-nord-est, +5,4 L sur le plus rapide, +4,4 L sur le plus sobre à 110.
- **Calage proposé (11 décembre 2026)** : une montée de moyenne montagne mesurée par le serveur à +590 m et −20 m sur 29 km, faite dans les deux sens, ordinateur de bord remis à zéro en bas et en haut, avec un tronçon plat de référence le même jour. L'appli prévoit environ +1 L à la montée. Lieu et relevés dans le dépôt privé.
- **Limites** : les tunnels et viaducs suivent le relief du terrain, pas la route (fausse montée sous une colline) ; masse et part rendue en descente non mesurées. **En attente** : une trace de montagne (pleins ou ordinateur de bord sur un col dans les deux sens) pour caler ces deux chiffres ; les tunnels pourraient se repérer avec les attributs déjà lus pour les limitations (`trace_attributes`, `edge.tunnel`).

### Petite feuille sur le trajet le plus sobre : **faite (v2.1.0)**
*Idée du 10 décembre 2026.* Un clin d'œil « greenwashing » : un petit pictogramme de feuille (SVG, pas d'émoji) sur le trajet qui brûle le moins de carburant.
- Critère simple : le moins de litres (donc le moins de CO₂, environ 2,3 kg par litre d'essence). Pas de score écologique inventé.
- Souvent le même que le moins cher : le radin est écolo malgré lui, c'est le sel de l'idée.
- Rien à calculer de nouveau : les litres sont déjà dans le détail de chaque trajet.
- **Fait (v2.1.0, 11 décembre 2026)** : feuille verte (SVG `.sobre`, jeton `--vert`, blanche sur la carte bleue du recommandé) devant le rôle du trajet montré (escalier ou « Voir N trajets de plus ») qui brûle le moins ; dans son détail : « Le plus sobre : 23,4 L, environ 54 kg de CO₂ » (2,3 kg/L d'essence, 2,6 de gazole ; rien pour l'électrique). Elle tient compte du relief et du vent. `cost.js` plusSobre, testé.
- **Fait (v2.2.0, décision du 11 décembre 2026)** : le plus sobre **reste affiché** même s'il fait partie des trajets repliés (liste et carte) ; « Voir N trajets de plus » ne le compte plus.

### Petit trajet en ville : aller-retour d'office, au centime près
*Idée du 13 décembre 2026.* Pour un tout petit trajet (dans la même ville, ou la ville voisine), on ne prépare pas un voyage : on va quelque part et on revient. Sous un seuil de distance, l'appli compterait d'office l'aller et le retour, et montrerait les écarts au centime près.
- **Critère de distance à choisir.** Pistes : distance à vol d'oiseau (par exemple moins de 15 km, connue avant tout calcul), durée du plus rapide (par exemple moins de 20 min), ou départ et arrivée dans la même commune (Photon donne la ville).
- **Au centime : les seuils actuels l'empêchent.** Un trajet qui ne gagne pas 1 € sur le plus rapide est retiré (`MEME_PRIX`), une marche de l'escalier doit rapporter au moins 2 € : sur un petit trajet, presque tout tient sous ces seuils. Il faudrait des seuils à l'échelle du trajet (par exemple proportionnels au prix du plus rapide), sinon l'affichage au centime ne montre rien de plus. Voir la question en attente sur le seuil de 1 € et le trajet quotidien.
- **Le retour.** Il n'est pas toujours le symétrique de l'aller (sens uniques, bretelles) : soit on double l'aller (simple, aucune requête de plus), soit on calcule le retour (deux fois plus de requêtes au serveur d'itinéraires).
- **Liens.** « Favoris et aller-retour » écarté en novembre 2026 (un bouton à toucher ; ici, rien à toucher) ; « Mode radin, trajet du boulot » (ramener à l'année) ; « Départ à froid » (+15 % en ville moteur froid ; 14 L/100 affichés sur moins de 1 km).

### Calage personnel des temps
Saisir la durée réelle d'un trajet fait ; l'appli ajuste les coefficients de l'utilisateur, gardés dans son navigateur.

### Marge d'erreur affichée
« 4 h 32 (± 20 min) » : rend la prédiction plus honnête sans la rendre plus juste.

### Heures de pointe
Ralentir les traversées de grandes villes selon l'heure de départ. Pas de données pour le caler.
- **Couvert en partie (v2.0.0)** : avec une clé TomTom, les temps tiennent compte du trafic habituel à l'heure du départ et des incidents du moment. Reste : un départ à une autre heure que maintenant.

### Temps en ville aux deux bouts du trajet
**Fait (v1.39.5).** *Diagnostic du 4 décembre 2026 : trace GPS rejouée dans Valhalla (`trace_route`) puis passée dans `analyse`, sur un trajet de 270 km (départementale puis autoroute).*
- Hors ville, l'appli tombait juste (252 km : 153 min calculées, 151 réelles) ; l'erreur venait des deux traversées urbaines (15 km comptés 39 min).
- Essais en validation croisée sur 24 comparaisons : supprimer le × 1,18, vitesse plancher en ville ou correction selon la vitesse brute n'apportent rien (8,7 à 9,5 %). **Séparer les bouts du trajet (10 premiers et derniers km, × 1,20) des passages lents en cours de route (villages, ronds-points, × 0,60)** : 8,7 % → 6,8 %, pire cas 35 % → 19 %, stable de 5 à 20 km de bout.
- Restent mal prédits : quelques trajets à fort trafic chez Google (jusqu'à ±19 %), dont un centre-ville à centre-ville de 270 km encore à +13 % (arrivée par un centre-ville très lent dans Valhalla).
- Mesure utile : chronométrer de temps en temps une entrée ou une sortie de grande ville (heure, km, temps).

## En attente

### Mieux reconnaître les traversées de villages (temps)
Constat du 3 décembre 2026 : sur certaines départementales de campagne, Valhalla compte environ 50 km/h quand Waze compte environ 75 km/h, et la règle « moins de 50 km/h = ville » les ralentit encore.
- Essai du 3 décembre 2026 (« lent **et** près d'une ville repère ») : 8,7 % → 8,0 % d'écart hors calage sur 24 trajets. Gain trop faible, non publié.
- Trace GPS du 4 décembre 2026 sur 73 km de départementale avec ronds-points et villages : 80 km/h réels, 71 km/h bruts dans Valhalla, 86 km/h après correction. Ici, l'appli est un peu **trop rapide** (−7 %), pas trop lente : le problème ne touche que certaines départementales. La v1.39.5 accélère les traversées de villages en cours de route (× 0,60), ce qui traite une partie de ce constat.
- **En attente** : d'autres traces ou comparaisons Waze sur des départementales lentes dans Valhalla.

## Écartées

- **Correction des temps par type de route** (catégorie Valhalla de chaque tronçon), 3 décembre 2026 : pas de gain hors calage (9,5 à 11,5 % contre environ 9 %), et une requête de plus par trajet.
- **Détour acceptable en pourcentage**, 30 novembre 2026 : abstrait, et moins bon sur les trajets courts.
- **Forcer l'affichage du jumeau « à 110 »** (ligne fixe sous le trajet recommandé, ou seuil plus bas pour les jumeaux), 4 décembre 2026 : non, le 110 n'est proposé que s'il est plus intéressant que le détour.
- **Thème « luxe »** (créé le 29 novembre 2026), retiré le 9 décembre 2026 (v1.58.0) : il doublait le coût de chaque nouveauté pour un intérêt de plaisir seulement. (Avant : « Lier le thème luxe au mode pro », écarté le 29 novembre.)
- **Guidage dans l'appli**, novembre 2026 : on force les applis GPS avec des points de passage.
- **Favoris et aller-retour**, novembre 2026 : non.
- **Trafic en temps réel** : « aucune source gratuite » ; revu le 9 décembre 2026, voir « Trafic pour les grands départs » (à l'étude).

## Plus anciennes (voir aussi `docs/BRIEF.md`, « Plus tard, des idées »)
- Étapes intermédiaires, historique des trajets, « trajet habituel ».
- Plus de 3 points de passage dans le lien Google Maps : fait en 3.72.0.
- Lien de partage qui relance la recherche tout seul : question restée sans réponse.
