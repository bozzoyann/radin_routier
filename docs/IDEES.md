# Routier radin : suivi des idées

Un fichier unique pour ne plus perdre les idées. Statuts : **À étudier**, **En attente** (d'une mesure ou d'une décision), **Écartée** (avec la raison), **Faite** (avec la version).
Règle : aucun lieu ni trajet personnel ici (dépôt public).

## À étudier

### Voir les grands changements d'itinéraire du trajet retenu : **faite (v1.40.0)**
*Retour d'utilisateurs, 3 décembre 2026.* Une fois le trajet choisi, ils n'ont pas assez confiance pour « Ouvrir dans Maps », et le GPX ne leur parle pas. Sur un petit téléphone, la carte est peu visible.
- **Retenu** : des repères numérotés **sur la carte seulement**, sur le trajet mis en avant (ils suivent la sélection), 5 au plus, pour rendre le résultat explicite, pas pour guider. Étiquettes courtes et toujours visibles, sans kilomètres : « A10 → Bordeaux » (direction des panneaux), « Sortie 24, D960 par Cholet » (numéro de sortie, ville repère traversée, sinon direction).
- `cost.js` `troncons()` découpe les manœuvres Valhalla par numéro de route (panneaux `exit_toward_elements`, `exit_number_elements`) ; `etapes.js` garde les grands tronçons (au moins 3 km et 6 % du trajet, les plus courts écartés d'abord) et écrit les étiquettes.
- **Nationales déclassées** : l'ex-N89 renumérotée D389, D489, D1089, D2089 par chaque département prenait 4 repères sur 5 ; deux départementales voisines de même numéro d'origine forment un seul repère « ex-N89 ».
- **Carte minuscule sur téléphone** (environ 390 × 180 px visibles) : chaque repère essaie 5 emplacements le long de sa route, étiquette à droite, à gauche, au-dessus puis au-dessous, sans recouvrir le prix, le départ, l'arrivée ni le panneau ; sinon le numéro seul. Sur un trajet entier vu de loin, souvent 1 ou 2 étiquettes sur 3 ; toutes en zoomant.
- **Écartés pour l'instant** : la feuille de route en liste sous le trajet (choix : tout sur la carte) et le bouton « Voir le trajet » en plein écran. À reprendre si les étiquettes restent trop souvent masquées sur petit téléphone.

### Ligne « À 110 sur autoroute »
*Idée du 3 décembre 2026.* Dans la carte du trajet recommandé, si plus de 30 km d'autoroute : « À 110 sur autoroute : −5 € et −2 L pour +15 min ». Montre que réduire la vitesse rapporte souvent plus que changer de route.
- **Mesuré les 3 et 4 décembre 2026** (compacte turbo essence, trajet de 270 km dont 200 d'autoroute, aller à 110, retour à 130, vitesses réelles au GPS, vent et température corrigés avec Open-Meteo) :
  - conso réelle sans vent, à 10 °C : 4,8 L/100 à 90 ; 6,1 à 110 ; 7,6 à 130. **130 au lieu de 110 : environ +26 %** (les +42 % relevés bruts venaient en partie d'un vent de face et d'un air plus froid au retour) ;
  - modèle qui colle aux mesures (écart ≤ 0,2 L/100) : conso = a + b × densité de l'air × (vitesse air)² ; à 130, les trois quarts du carburant servent à pousser l'air ;
  - sur ce trajet : 110 coûte 16 min de plus et fait économiser environ 4 L, soit 7 €. Un euro pour à peine 2 min : bien en dessous du seuil de l'appli (1 € pour 4 min), donc 110 l'emporte.
- **Prête à étudier** : appliquer ce rapport (−20 % de conso autoroute entre 130 et 110) au profil, et le temps en plus aux seuls kilomètres d'autoroute.

### Mieux accompagner l'estimation (conso et usure) : un prompt à copier dans son propre assistant
*Idée du 3 décembre 2026.* Les tableaux de réglages sont simples, mais encore faut-il les remplir avec de bonnes valeurs. Pas de modèle de langage hébergé dans l'appli (coût, clé d'API, données) : l'appli **génère un texte tout prêt** que l'utilisateur colle dans son propre assistant (Claude ou autre), qui lui pose les bonnes questions.
- **Conso mesurée sur un vrai trajet** : pour le trajet choisi, l'appli propose les points de relevé (péages, sorties d'autoroute, arrivée), les heures estimées et quoi noter sur l'ordinateur de bord (heure, km, conso moyenne). La conso de chaque portion se retrouve par différence. L'appli peut porter seule la liste des points ; l'accompagnement pas à pas passe par l'assistant.
- **Usure** : questionnaire guidé selon la gamme de la voiture et son kilométrage (un même poste coûte très différemment d'une citadine à un SUV), les factures et l'entretien dont on se souvient, et les « bobos » d'usure souvent oubliés : silentblocs, amortisseurs, pédale ou câble d'embrayage, optiques de phares ternies, batterie. Les accidents restent hors du calcul.
- À dire dans l'accompagnement : l'ordinateur de bord est souvent optimiste (mesuré : environ −9 % par rapport à un plein à plein), et le compteur kilométrique compte un peu trop (+2 % mesuré au GPS). Le plein à plein reste la référence.
- Retour déjà fait, pas encore intégré : il manque les **amortisseurs** (environ 0,5 c€/km) dans les postes par défaut de l'assistant usure (`cost.js` USURE_DEF). Les profils types sont déjà à 7,5 c€/km pour une compacte turbo.
- Dans l'appli, garder l'écran actuel très simple et ajouter un bouton « Préparer les questions pour mon assistant ».

### Seuil de radinerie réglable (et des règles de calcul plus faciles à comprendre)
*Idée du 3 décembre 2026.* Pouvoir régler le « 1 € vaut 4 minutes » (`cost.js` MIN_PAR_EURO, passé de 3 à 4 le 27 novembre 2026).
- Nom : « Seuil de radinerie » en classique ; un nom stylé en luxe, à trouver (pistes : « Seuil d'élégance », « Taux de change du temps »).
- En mode pro, on est souvent moins prêt à perdre du temps pour quelques euros (on est en mission) : seuil différent en pro ? Pas tranché.
- Contrainte : l'affichage doit rester condensé.
- **À étudier sérieusement**, avec une explication claire des arbitrages : même le concepteur a du mal à suivre le calcul. Aujourd'hui, plusieurs règles se superposent :
  - marche de l'escalier : au moins 12 % d'économie, ou 5 € à 1 €/min ;
  - trajet recommandé : chaque pas fait gagner au moins 2 € et 1 € toutes les 4 min, dans le détour acceptable ;
  - « Avec plus de détour » : jusqu'à 2 fois le détour, ou 3 fois si l'économie dépasse 20 %.
  Piste liée : une seule règle pour l'escalier et le choix, plus facile à expliquer, et une page « comment ça choisit » illustrée.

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

## En attente

### Mieux reconnaître les traversées de villages (temps)
Valhalla fait rouler certaines départementales de campagne vers 50 km/h, quand Waze compte environ 75 km/h. La règle « moins de 50 km/h = ville » les ralentit encore.
- Essai du 3 décembre 2026 (« lent **et** près d'une ville repère ») : 8,7 % → 8,0 % d'écart hors calage sur 24 trajets. Gain trop faible, non publié.
- Trace GPS du 4 décembre 2026 : 80 km/h de moyenne réelle sur 73 km de départementale avec ronds-points et villages, là où Valhalla compte environ 50 km/h. Sur ce trajet de 270 km, l'appli annonçait 3 h 11 ; réel : 2 h 32 à 130, 2 h 48 à 110. **C'est la plus grosse source d'erreur sur les temps.**
- **En attente** : une dizaine de comparaisons Waze de plus sur des départementales (ou d'autres traces GPS), pour caler une correction sans surapprendre sur un seul trajet.

## Écartées

- **Correction des temps par type de route** (catégorie Valhalla de chaque tronçon), 3 décembre 2026 : pas de gain hors calage (9,5 à 11,5 % contre environ 9 %), et une requête de plus par trajet.
- **Détour acceptable en pourcentage**, 30 novembre 2026 : abstrait, et moins bon sur les trajets courts.
- **Lier le thème luxe au mode pro**, 29 novembre 2026 : les deux restent séparés.
- **Guidage dans l'appli**, novembre 2026 : on force les applis GPS avec des points de passage.
- **Favoris et aller-retour**, novembre 2026 : non.
- **Trafic en temps réel** : aucune source gratuite.

## Plus anciennes (voir aussi `docs/BRIEF.md`, « Plus tard, des idées »)
- Étapes intermédiaires, historique des trajets, « trajet habituel ».
- Plus de 3 points de passage dans le lien Google Maps (jusqu'à 9 dans l'appli, 3 dans un navigateur mobile).
- Lien de partage qui relance la recherche tout seul : question restée sans réponse.
