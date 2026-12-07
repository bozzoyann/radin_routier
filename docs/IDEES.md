# Routier radin : suivi des idées

Un fichier unique pour ne plus perdre les idées. Statuts : **À étudier**, **En attente** (d'une mesure ou d'une décision), **Écartée** (avec la raison), **Faite** (avec la version).
Règle : aucun lieu ni trajet personnel ici (dépôt public).

## À étudier

### Voir les grands changements d'itinéraire du trajet retenu : **faite (v1.42.0)**
*Retour d'utilisateurs, 3 décembre 2026.* Une fois le trajet choisi, ils n'ont pas assez confiance pour « Ouvrir dans Maps », et le GPX ne leur parle pas. Sur un petit téléphone, la carte est peu visible.
- **Retenu** : des repères **sur la carte seulement** (un point sur le tracé et son étiquette ; les numéros, jugés inutiles au premier essai sur téléphone pliant, ont été retirés, comme la bulle prix et durée, déjà dans le panneau), sur le trajet mis en avant (ils suivent la sélection), 5 au plus, pour rendre le résultat explicite, pas pour guider. Étiquettes courtes et toujours visibles, sans kilomètres : « A10 → Bordeaux » (direction des panneaux), « Sortie 24, D960 par Cholet » (numéro de sortie, ville repère traversée, sinon direction).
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
- **Corrigé (v1.48.0, 7 décembre 2026)** : la vitesse moyenne du serveur ne permet pas de reconnaître une autoroute à 130 : il compte l'A13 à 100 km/h brut (109 corrigé), d'où aucun jumeau sur Paris → Rouen, et sur l'A10 un jumeau « même prix » (+3 min, moins de 1 €) au lieu d'environ −2,50 € pour +8 min. Le péage ne suffit pas non plus (34 km d'A13 à 130 sont gratuits). Désormais, l'appli lit les **limitations réelles** (OpenStreetMap) par `trace_attributes` du même serveur (POST en text/plain, sans requête préalable CORS) : une requête par trajet dont un segment d'autoroute n'est pas encore connu, cache par segment de tracé (les trajets qui partagent une autoroute ne la redemandent pas), à la fin de la recherche (« Limitations de vitesse ») et de l'exploration. Segment limité à 130 : +km × (1/110 − 1/130), soit 8,4 min pour 100 km (mesure : 16 min pour 200 km), conso −20 % ; 110 ou moins : rien ; inconnu ou requête en échec : l'estimation par la vitesse reste. Paris → Rouen : 76 km à 130, −2,36 € pour +6,4 min (1 € toutes les 2,7 min), alors que l'estimation ne donnait aucun jumeau. `cost.js` a110Limites, limitesParSegment, encode ; tests sur la réponse réelle du serveur (fixture).
- **À suivre** : le gain dépend de la voiture (mesuré sur une seule) ; une voiture plus lourde ou moins profilée gagnerait plus, une électrique aussi (pas mesuré).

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
- **Retenu** : une seule règle (`cost.js` rentable, choixLimite, classer). Chaque marche : au moins 2 € et 1 € toutes les N min, celle qui rapporte le plus par minute ; recommandé = dernière marche dans le détour ; « Avec plus de détour » : jusqu'à 3 fois le détour, sans condition de gain (v1.46.1 ; avant : 2 fois, ou 3 fois pour 20 %) ; puis l'escalier continue sans limite. « Voir N trajets de plus » : tous les trajets moins chers que le plus rapide, sauf les dominés et les quasi-jumeaux (moins de 2 min d'une marche pas plus chère).
- **Réglage** : « Seuil de radinerie » (« Taux de change du temps » en luxe), seuil seul (les 2 € par pas restent fixes), le même en voyage pro (décision du 7 décembre 2026), choix 2, 3, 4, 6, 10 min, dans « Méthode de calcul », mémorisé dans le navigateur.
- **Méthode de calcul** : schéma du classement (étapes et sorties : écartés, autres trajets, au-delà) et nuage de points des trajets de la recherche (temps en plus, prix, escalier, recommandé, zone du détour acceptable, ligne du seuil depuis le plus rapide ; toucher un point sélectionne le trajet).
- **Quasi-jumeaux (v1.46.1, question du 7 décembre 2026)** : « 2 min de plus pour 25 € de moins, ne pas le jeter ». Ce n'est pas le cas : la règle n'écarte que le plus cher des deux (à moins de 2 min d'une marche, et plus cher qu'elle) ; le trajet qui fait gagner 25 € est une marche (25 € pour 2 min, bien au-dessus du seuil). Texte du schéma reformulé pour lever l'ambiguïté.
- **Écartés** : montrer aussi les trajets dominés sous « Voir N trajets de plus » (décision du 7 décembre 2026 : non) ; régler aussi les 2 € par pas (non) ; un seuil différent en voyage pro (non).
- **« Même prix » écartés (v1.47.1, retour d'essai du 7 décembre 2026)** : sans « dérisoire », « Voir N trajets de plus » montrait des trajets plus lents pour le même prix (« +16 min · même prix », double à 110 « +3 min · même prix »). Règle symétrique des quasi-jumeaux : un autre trajet n'est montré que s'il coûte au moins 1 € de moins que le trajet montré juste plus rapide (`cost.js` MEME_PRIX).
- **Plein écran (v1.47.0, décision du 7 décembre 2026)** : « Méthode de calcul » s'ouvre par-dessus l'appli. En écran large (pliant ouvert, 1031 × 689), schéma et seuil à gauche, nuage de points à droite, dessiné à la taille de sa place (texte à taille fixe, graduations plus nombreuses) ; le trajet touché s'écrit sous le graphique (pas de bulle au survol au doigt). Écarté : garder le nuage dans le panneau de 460 px (trop petit à côté d'une carte de 570 px).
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

### Conso : compter les relances (ronds-points, changements de limitation)
*Mesure du 3 décembre 2026.* Sur une départementale chargée en ronds-points et en changements d'allure (50, 70, 90, 110), la conso mesurée est la même que sur l'autoroute à 110 (5,5 contre 5,2 à 5,4 L/100), bien au-dessus de ce qu'on obtient d'habitude sur nationale. Le modèle ne compte que trois types de route (ville, route, autoroute).
- Piste : ajouter un coût par relance (ronds-points et carrefours repérés dans les manœuvres Valhalla, traversées de villages), calé sur des mesures.
- Trace GPS du 4 décembre 2026 sur une départementale du même type : 17 passages sous 55 km/h en 73 km (environ un tous les 4 km), 80 km/h de moyenne, 5,3 L/100 affichés.
- **À étudier** : compter les ronds-points et villages dans les manœuvres Valhalla du même tronçon et comparer aux 17 relances ; il faudra d'autres traces pour en tirer un coût par relance.

### Départ à froid
*Mesure du 4 décembre 2026.* En ville, moteur froid : 6,9 L/100 ; moteur et pneus chauds : 6,0 L/100, soit environ +15 % à froid.
- Négligeable sur un long trajet (0,1 à 0,2 L), sensible sur un trajet court. Il ne départage pas deux itinéraires (même surcoût des deux côtés) : utile seulement pour un coût annuel (voir ci-dessous).

### Mode radin, trajet du boulot
*Idée du 4 décembre 2026.* Pour un trajet court et répété, ramener le résultat à l'année : « Trajet du boulot : 1 150 € par an ; par la rocade : −260 € par an pour +4 min par jour ». Une économie de 0,60 € par jour ne parle à personne ; 260 € par an, si.
- Faisable sans rien de nouveau : le résultat actuel × 2 trajets × nombre de jours travaillés.
- **Point faible** : aux heures de pointe, le trafic pèse plus que tout, et aucune source de trafic gratuite n'existe. Le temps affiché reste celui d'une route dégagée : l'utilisateur seul sait ce que vaut sa rocade à 8 h.
- Piste faible pour l'instant.

### Vent
*Constat du 4 décembre 2026.* Un vent de face d'environ 8 km/h a coûté près de 10 % de conso à 130. Open-Meteo donne le vent prévu sans clé d'API.
- Changerait le coût affiché, mais rarement le choix entre deux trajets (même vent des deux côtés). Faible priorité.

### Calage personnel des temps
Saisir la durée réelle d'un trajet fait ; l'appli ajuste les coefficients de l'utilisateur, gardés dans son navigateur.

### Marge d'erreur affichée
« 4 h 32 (± 20 min) » : rend la prédiction plus honnête sans la rendre plus juste.

### Heures de pointe
Ralentir les traversées de grandes villes selon l'heure de départ. Pas de données pour le caler.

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
- **Lier le thème luxe au mode pro**, 29 novembre 2026 : les deux restent séparés.
- **Guidage dans l'appli**, novembre 2026 : on force les applis GPS avec des points de passage.
- **Favoris et aller-retour**, novembre 2026 : non.
- **Trafic en temps réel** : aucune source gratuite.

## Plus anciennes (voir aussi `docs/BRIEF.md`, « Plus tard, des idées »)
- Étapes intermédiaires, historique des trajets, « trajet habituel ».
- Plus de 3 points de passage dans le lien Google Maps (jusqu'à 9 dans l'appli, 3 dans un navigateur mobile).
- Lien de partage qui relance la recherche tout seul : question restée sans réponse.
