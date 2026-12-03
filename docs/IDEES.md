# Routier radin : suivi des idées

Un fichier unique pour ne plus perdre les idées. Statuts : **À étudier**, **En attente** (d'une mesure ou d'une décision), **Écartée** (avec la raison), **Faite** (avec la version).
Règle : aucun lieu ni trajet personnel ici (dépôt public).

## À étudier

### Voir les grands changements d'itinéraire du trajet retenu
*Retour d'utilisateurs, 3 décembre 2026.* Une fois le trajet choisi, ils n'ont pas assez confiance pour « Ouvrir dans Maps », et le GPX ne leur parle pas. Ils voudraient mieux voir le trajet. Sur un petit téléphone, la carte est peu visible (sur un écran large, elle est sur le côté).
- Montrer seulement les **grands changements** : entrer sur l'autoroute, en sortir, prendre une nationale ou une départementale, la quitter. Pas chaque changement de rue.
- Utile au-delà de 50 à 100 km hors ville ; inutile sur un trajet court.
- Pistes à comparer en maquette :
  - une **feuille de route** de 3 à 8 lignes sous le trajet recommandé (« A10 sur 115 km », « A85 jusqu'à la sortie Saumur », « D960 sur 70 km ») ; toucher une ligne centre la carte sur ce passage ;
  - des **repères numérotés** sur la carte aux mêmes endroits ;
  - un bouton **« Voir le trajet »** qui agrandit la carte en plein écran avec le seul trajet retenu.
- Matière déjà disponible : numéros de route et entrées et sorties d'autoroute (`cost.js` analyse : `refs`, `ech`).

### Ligne « À 110 sur autoroute »
*Idée du 3 décembre 2026.* Dans la carte du trajet recommandé, si plus de 30 km d'autoroute : « À 110 sur autoroute : −5 € et −2 L pour +15 min ». Montre que réduire la vitesse rapporte souvent plus que changer de route.
- **En attente** : mesure réelle sur un même trajet, aller à 110, retour à 130 (ordinateur de bord, relevés aux péages). Estimation de départ : −18 % de conso sur autoroute.

### Mieux accompagner l'estimation (conso et usure) : un prompt à copier dans son propre assistant
*Idée du 3 décembre 2026.* Les tableaux de réglages sont simples, mais encore faut-il les remplir avec de bonnes valeurs. Pas de modèle de langage hébergé dans l'appli (coût, clé d'API, données) : l'appli **génère un texte tout prêt** que l'utilisateur colle dans son propre assistant (Claude ou autre), qui lui pose les bonnes questions.
- **Conso mesurée sur un vrai trajet** : pour le trajet choisi, l'appli propose les points de relevé (péages, sorties d'autoroute, arrivée), les heures estimées et quoi noter sur l'ordinateur de bord (heure, km, conso moyenne). La conso de chaque portion se retrouve par différence. L'appli peut porter seule la liste des points ; l'accompagnement pas à pas passe par l'assistant.
- **Usure** : questionnaire guidé selon la gamme de la voiture et son kilométrage (un même poste coûte très différemment d'une citadine à un SUV), les factures et l'entretien dont on se souvient, et les « bobos » d'usure souvent oubliés : silentblocs, amortisseurs, pédale ou câble d'embrayage, optiques de phares ternies, batterie. Les accidents restent hors du calcul.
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
- **En attente** : relevés par portion, et la trace GPX du retour pour compter les relances.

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
- **En attente** : une dizaine de comparaisons Waze de plus sur des départementales, et les relevés de temps par portion.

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
