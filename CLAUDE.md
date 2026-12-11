# Routier radin : consignes pour Claude Code

- En début de session, lis `docs/IDEES.md` (idées, décisions, mesures et leur statut) ; mets-le à jour à la fin de chaque chantier (fait, écarté, en attente, avec la raison).
- Le cahier des charges complet est dans `docs/BRIEF.md`. Lis-le avant toute modification et suis sa feuille de route, version par version.
- Dépôt public : aucun lieu, trajet, coordonnée ni nom de profil personnel de l'auteur (ni dans le code, ni dans les tests, ni dans la doc, ni dans les messages de commit). Les mesures personnelles vivent dans un dépôt privé séparé ; on n'en reprend ici que des résultats en termes neutres (« long trajet par l'A10 »).
- Le prototype de départ est `index.html` (un seul fichier). La première tâche de la v1 est de le tester contre les vrais serveurs Photon et Valhalla.
- Réponds et commente en français.
- Pile technique : HTML, CSS et JavaScript simples, sans framework, sans dépendance et sans étape de compilation. L'appli doit rester publiable telle quelle sur GitHub Pages.
- Tests : sous Node, sans dépendance (`node --test`). Le modèle de coût doit être testé : décodage des tracés, classement des tronçons, totaux, suppression des doublons.
- Garde visible l'attribution « © contributeurs OpenStreetMap ».
- Trafic (TomTom, v1.60.0) : **aucune clé dans le dépôt ni dans la page**. Chaque utilisateur colle la sienne (gardée dans son navigateur) ou la reçoit par lien privé `#cle=…`. Essais : clé en secret réseau de l'environnement (voir le dépôt privé).
- Ne bombarde pas le serveur public Valhalla : laisse au moins une seconde entre deux requêtes.
- Essais dans le navigateur : l'outil d'essai, qui garde les réponses des serveurs en cache le temps d'une session, est dans le dépôt privé (voir ses consignes). Préférer son rejeu à une nouvelle recherche réelle.
- Mobile d'abord : boutons d'au moins 44 px, et un affichage lisible en mode clair comme en mode sombre.
- Écran de référence : grand pliant ouvert, **tenu en paysage**, appli installée : **1031 × 689 px CSS** (mise en page large). Vérifier ensuite un téléphone 21:9 (412 × 960 et 360 × 840). Le portrait du pliant (environ 778 × 942) n'est pas utilisé. Mesures et détail dans le dépôt privé.
- Version : à chaque modification publiée, augmente `VERSION` en tête de `app.js` (1.0.x pour une correction, 1.x.0 pour une nouveauté). Elle s'affiche en bas de page (pied), sans date, pour vérifier que le navigateur a la dernière version (décision du 8 décembre 2026).
- Appli installable (PWA) : `sw.js` reste minimal, sans cache (l'appli ne peut rien calculer hors ligne, et on veut toujours la dernière version).
- Style : appli de navigation, moderne et sobre (carte plein écran, recherche flottante, pilules, panneau arrondi par-dessus la carte ou sur le côté en écran large ; bleu roi #1c3f94, coins arrondis, ombres douces, police Inter). Pas d'émoji dans l'interface (pictogrammes SVG dessinés), textes courts, factuels et impersonnels, sans tutoiement ni vouvoiement (« −65 € pour +1 h 19 », « Recommandé », « Saisir le départ »), une seule page (« Méthode de calcul » s'ouvre en plein écran par-dessus l'appli, sans changer de page, et se referme d'un geste), rien à tirer ou glisser pour voir l'essentiel. Toute nouvelle couleur ou police passe par un jeton de `:root` (`styles.css`), pour que les modes clair et sombre suivent. Thème « luxe » retiré le 9 décembre 2026 (v1.58.0). Unités : conso, usure et péage par 100 km (L/100 km, €/100 km) ; seules les indemnités km restent en €/km (barème officiel) ; le calcul, lui, reste en €/km.
