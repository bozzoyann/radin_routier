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
