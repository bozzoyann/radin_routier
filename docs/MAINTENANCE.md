# Routier radin : maintenance des chiffres

Ce que l'appli ne peut pas lire en direct, et comment le remettre à jour : quoi, quand, d'où, avec quelle commande.
Objectif : ne rien laisser à la mémoire d'une conversation. À suivre pas à pas, puis cocher la liste de fin.

Rappel (dépôt public) : aucun lieu, trajet ni coordonnée personnels dans les fichiers, les tests ou les messages de commit.

## Ce qui est déjà en direct

- **Prix du carburant du jour** (`carburant.js`) : moyenne des stations autour du départ, sinon moyenne nationale (flux « Prix des carburants en France », data.economie.gouv.fr).
- **Itinéraires, limitations de vitesse, kilomètres payants** : serveur Valhalla FOSSGIS (`routing.js`).
- **Adresses** : Photon (`routing.js`).
- **Altitudes** : dans la réponse de Valhalla (`elevation_interval`). **Vent** : Open-Meteo (`meteo.js`), sans clé ; limite d'usage gratuite (10 000 appels par jour et par adresse, trois par recherche).

Tout le reste est écrit dans le code, et vieillit.

## Calendrier

| Quand | Quoi | Fichiers | Source |
|---|---|---|---|
| **Février** (hausse du 1er février ; données publiées dans les semaines qui suivent) | Tarif au km des autoroutes | `peages-data.js`, généré par `outils/peages.mjs` | data.gouv.fr (APRR, AREA, gares), VINCI Autoroutes, grilles Sanef et SAPN |
| **Février** | Prix du ticket de gare à gare (2.18.0) | `gares-data.js`, généré par `outils/gares.mjs` | mêmes fichiers que la ligne précédente ; Sanef et SAPN : grilles PDF téléchargées à la main par l'auteur (3.6.0) ; A63, A65 et ATMB (A40) : arrêté tarifaire du Journal officiel, fin janvier (3.7.0, 3.8.0, 3.10.0) |
| **Février** | Prix des ponts et tunnels | `ouvrages.js` | site de chaque exploitant |
| **Février** | Péage classe 2 (fourgons de plus de 2 m) | `cost.js` `PEAGE_CLASSE2` (1,5 en 2026) | grilles des sociétés d'autoroutes : comparer classe 1 et classe 2 sur quelques trajets |
| **Printemps** (publication du barème) | Indemnités kilométriques | `cost.js` `DEF.ik`, `index.html` (réglage IK) | barème kilométrique de l'administration fiscale (BOFiP, BOI-BAREME-000001) |
| **Une fois par an**, ou si les prix bougent fort | Prix de repli du carburant | `app.js` `FUEL_DEF`, `cost.js` `DEF.prix` | moyenne nationale du jour (commande plus bas) |
| **De temps en temps** | Calage des temps, profils types et usure, villes repères, serveurs, Leaflet | voir plus bas | voir plus bas |

Le skill `.claude/skills/maj-annuelle` suit ce fichier pas à pas ; une tâche programmée le lance le 3 février et le 3 mai (v2.2.0).

## 1. Péages au kilomètre (février)

Le script calcule un tarif médian au km par autoroute (voitures, classe 1). Méthode et sources détaillées en tête de `outils/peages.mjs`.

1. **Trouver les nouveaux fichiers.** Les adresses de data.gouv.fr changent à chaque publication. Liste des fichiers d'un jeu de données (APRR et AREA sont dans le même jeu) :
   ```sh
   curl -s https://www.data.gouv.fr/api/1/datasets/tarifs-autoroutes-aprr/ \
     | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{for(const r of JSON.parse(s).resources)console.log(r.title,'|',r.url)})"
   ```
   Même commande avec `gares-de-peage-du-reseau-routier-national-concede` pour les gares (référentiel mis à jour plus rarement ; nom tiré de l'adresse actuelle du fichier). Les fichiers VINCI (ASF, Escota, Cofiroute) gardent la même adresse d'une année à l'autre ; vérifier quand même qu'ils sont datés de l'année.
2. **Mettre à jour `outils/peages.mjs`** : `SOURCES` (nouvelles adresses), `ANNEE`, et revoir `ESTIMATIONS` (Sanef et SAPN, grilles PDF lues à la main : prix d'un long trajet ÷ distance à vol d'oiseau entre les villes × 1,12, comme indiqué dans le script). Une autoroute gratuite hormis un ouvrage payant (l'A75 et le viaduc de Millau) reste dans `GRATUITES` : jamais de tarif au km, l'ouvrage est compté à part.
3. **Générer**, sans écraser le fichier en place si le script échoue :
   ```sh
   node outils/peages.mjs > /tmp/peages-data.js && mv /tmp/peages-data.js peages-data.js
   ```
   Derrière un proxy (session Claude Code dans le cloud), préfixer par `NODE_USE_ENV_PROXY=1`. Sans réseau : `node outils/peages.mjs dossier` avec les fichiers téléchargés à la main (noms attendus dans l'en-tête du script).
4. **Contrôler** : le script écrit sur la sortie d'erreur le facteur de détour et le tarif de chaque autoroute. `git diff peages-data.js` : on attend une hausse de quelques pour cent. Une autoroute qui bouge de plus de 15 %, qui disparaît ou qui passe de « mesuré » à « médiane » est à comprendre avant de publier.
5. **Textes** : « Méthode de calcul » (`index.html`, rubrique Péage) donne l'année des tarifs et le nombre d'autoroutes au tarif réel. `tests/maintenance.test.js` échoue tant qu'ils ne suivent pas les données.

## 1 bis. Tickets de gare à gare (février, 2.18.0)

`gares-data.js` : position de chaque gare (référentiel des gares de péage) et prix de chaque couple entrée-sortie, classes 1 et 2 (grilles APRR, AREA, ASF, Escota, Cofiroute, Sanef, SAPN, A'liénor). L'appli s'en sert d'abord (`tickets.js`) ; le tarif au km reste pour le reste.

1. **Mêmes fichiers que la section 1** : reporter les nouvelles adresses dans `SOURCES` de `outils/gares.mjs` et l'année dans `ANNEE`.
2. **Sanef et SAPN** (3.6.0) : leur site refuse les robots (Cloudflare) ; télécharger à la main, depuis un navigateur, les deux grilles de la page « Grilles des tarifs de péage » (autoroutes.sanef.com : brochure Sanef et grille SAPN Paris-Normandie), puis :
   ```sh
   node outils/sanef.mjs grille-sanef.pdf > outils/grilles/sanef.csv
   node outils/sanef.mjs grille-sapn.pdf > outils/grilles/sapn.csv
   ```
   Il faut `pdftotext` (paquet poppler-utils). La sortie d'erreur donne chaque tableau (autoroutes, gares, couples) : en 2026, Sanef 3 tableaux (A16 A29 : 22 gares ; A1 A2 A26 A29 : 33 ; A4 A26 : 38), 1 367 lignes ; SAPN 2 tableaux (A29 : 8 ; A13 A29 : 20), 158 lignes. Une erreur « Bord inconnu » ou « N cases pour M colonnes » : la mise en page a changé (méthode de lecture en tête du script). Contrôle sûr : une gare Sanef de l'A4 ou de l'A26 coûte l'écart des deux tickets APRR de part et d'autre de Charmont (« CHARMONT (LIM.CONC) ») ; 20 sur 20 au centime en 2026. Les noms Sanef (« SAINT-QUENTIN NORD N°10 ») sont rattachés au référentiel par `ALIAS` ; la grille « modulée » de l'A1 donne, en tête de colonne, les noms du référentiel de ce tableau. A13 en flux libre : la grille vend par groupes de sorties (« CHAUFOUR N°15 à GAILLON N°17 »), un groupe par zone gratuite entre deux portiques ; `POSITIONS` place chacun aux deux bouts de sa zone. `EN_PLUS` ajoute une position aux barrières dont la carte fait commencer le péage plus loin (Coutevroult, Setques, Metz). Pas comptés : la modulation du week-end de l'A1, les réductions d'abonnement (Montesson à tarif réduit), les sorties à péage fixe (Vallée de la Hem, La Neuvillette, Saint-Witz, Chambourcy).
3. **Arrêté tarifaire des petites sociétés** (3.7.0, 3.8.0, 3.10.0) : publié au Journal officiel fin janvier (en 2026 : arrêté du 28 janvier, texte 37 du 30 janvier), sur legifrance.gouv.fr ; le site d'Atlandes (www.a63-atlandes.fr) en reprend le PDF. Deux hôtes ouverts dans l'environnement « Routier radin ». Puis :
   ```sh
   node outils/jo.mjs arrete.pdf A65 > outils/grilles/alienor.csv
   node outils/jo.mjs arrete.pdf B41 A40 > outils/grilles/atmb.csv
   ```
   et reporter les prix d'Atlandes (A63, « à chaque barrière », classes 1 et 2) dans `A_LA_MAIN` d'`outils/gares.mjs`. Détails et contrôles plus bas (A65, ATMB, prix saisis à la main).
4. **Générer**, sans écraser le fichier en place si le script échoue :
   ```sh
   NODE_USE_ENV_PROXY=1 node outils/gares.mjs > /tmp/gares-data.js && mv /tmp/gares-data.js gares-data.js
   ```
   Sans réseau (data.gouv.fr coupe souvent la liaison) : `node outils/gares.mjs dossier`, avec les fichiers de la section 1.
5. **Contrôler** la sortie d'erreur : couples APRR réparés (le fichier 2026 coupe le nom d'entrée au premier espace ; si la réparation perd plus de quelques dizaines de lignes, le format a changé), noms de grille placés sur une gare (522 sur 583 en 2026, depuis la 3.4.1), couples placés (environ 95 %), couples retirés pour prix contradictoires (0 en 2026 depuis la 3.4.3 ; s'il en revient, chercher deux gares fondues au même point ou sous un même nom, voir ci-dessous). Un recul net de l'un de ces chiffres est à comprendre avant de publier.
   - **Alias** (3.0.0) : une barrière dont la grille porte un autre nom que le référentiel est placée à la main par `ALIAS` (`outils/gares.mjs`). En 2026 : la barrière de l'A10 et de l'A11 près de Paris (« PARIS (LA FOLIE BESSIN) » chez Cofiroute, « LA FOLIE-B/PARIS » chez APRR, « Saint-Arnoult » au référentiel) ; sans elle, aucun ticket depuis Paris vers le sud-ouest. `tests/maintenance.test.js` échoue si elle disparaît de `gares-data.js`. Une grande barrière qui manque dans la liste « Sans position » : lui ajouter un alias.
   - **Échangeurs renommés** (3.4.0) : beaucoup de noms de grille sont ceux d'une ville voisine (« BROU » pour l'échangeur de Luigny, « ROMORANTIN » pour celui de Villefranche-sur-Cher). Avant d'ajouter un alias, le vérifier : la ville à 15 km au plus de la gare ; ou les mêmes prix vers toutes les destinations communes qu'un autre nom déjà placé (même gare) ; Cofiroute donne aussi le numéro de sortie dans sa grille. Deux noms au même prix ne prouvent rien seuls (des coïncidences existent sur les petites grilles).
   - **Gares absentes du référentiel** (3.4.0, 3.4.1) : `POSITIONS` (`outils/gares.mjs`), position prise dans OpenStreetMap, type « E » sauf barrière pleine voie certaine. Meilleure méthode (3.4.1) : un trajet du serveur Valhalla depuis la ville vers une destination au-delà de la sortie, puis `trace_attributes` avec `node.type` : le premier nœud `toll_booth` franchi est la gare (2 requêtes ; vérifier qu'il n'est pas une gare déjà placée, sinon c'est un alias ; si c'est la barrière suivante, la sortie est sur un tronçon gratuit : rien à placer). Overpass (overpass-api.de) refuse les sessions d'essai (adresse bannie, décembre 2026) ; Photon ne trouve que les gares dessinées comme bâtiment. Restent sans position en 2026 : Fontenay-le-Comte (A83, ambigu avec Fontenay Ouest), Gondreville (A19, voir `SANS_POSITION`), Toulouse Sud-Ouest et Nord-Est (même barrière qu'un autre nom, autre direction, prix différents), Escota (points de section du système ouvert, voir `OUVERTES` ; depuis la 3.5.1, les barrières du tronçon fermé de l'A8 sont placées : « ORIGINE A8 » à La Barque, « MANDELIEU » au Capitou, « ORIGINE A57 TOULON » à Puget-Ville, « AUBAGNE EST » et « BELCODENE » sur l'A52), le Sud-Ouest d'ASF (un couple chacun), les sorties des tronçons gratuits (Tours Centre, Joué-lès-Tours, Angers, Nantes) et les bornes de grille (« LIMITE … », « Système ouvert »). `tests/maintenance.test.js` vérifie qu'elles restent dans `gares-data.js`.
   - **Audit contre OpenStreetMap** (3.4.2) : un export overpass-turbo (GeoJSON) des nœuds `barrier=toll_booth` et `highway=motorway_junction` de France, fait depuis un appareil personnel (l'adresse des sessions d'essai est bannie d'Overpass), puis, pour chaque position de `gares-data.js`, la gare OSM la plus proche. En 2026 : 476 sur 481 à moins de 1,5 km ; les 5 autres sur la bonne autoroute (Valhalla `/locate`), décalées le long de l'axe, dont 4 recalées dans `POSITIONS`. Chercher aussi, parmi les noms sans position, ceux qui débloquent le plus de couples (Deux-Chaises : 252).
   - **Deux gares au même point** (3.4.2) : deux noms de grille placés au même point font une seule gare ; si leurs prix diffèrent (Gondreville A77/N et A77/S, 4,50 € d'écart vers toutes les destinations), tous leurs couples sont retirés. Les laisser sans position (`SANS_POSITION`), sauf position distincte sûre. Avant de placer une gare au bout d'un tronçon payant, vérifier sur un trajet qui ne fait que la frôler (Paris → Montargis par l'A77 recevait le ticket de l'A19 à Gondreville).
   - **Même nom, autre gare selon la grille** (3.4.3) : à Montreuil-aux-Lions (A4), « MONTREUIL AUX LIONS » est la barrière chez APRR et l'échangeur chez Cofiroute. Pour le voir : comparer chaque nom à une gare voisine commune aux deux grilles (Château-Thierry) ; l'écart est constant pour une même gare (échangeur + 2,60 €, barrière + 4,80 €). `RENOMME` (`outils/gares.mjs`) renomme le nom d'une grille avant tout le reste. Vérifier aussi la position d'une barrière sur ses cabines (OSM) : le référentiel fait la moyenne de ses deux sens, et le second point peut être l'échangeur voisin.
   - **Barrières d'un système ouvert** (3.5.0) : `OUVERTES` (`outils/gares.mjs`) donne, pour une barrière à prix fixe (pas de ticket d'entrée), le couple de la grille qui la traverse ; la sortie d'erreur signale une barrière sans position ou un couple disparu. Attention au couple qui porte le nom de la barrière : chez Escota, c'est souvent la sortie voisine (« AUBAGNE EST → LA CIOTAT », 1,40 €, alors que la barrière de La Ciotat coûte 2,60 €, « AUBAGNE EST → LE CASTELLET ») ; vérifier une barrière nouvelle sur un itinéraire publié (Mappy, Ulys). `tests/maintenance.test.js` garde cinq repères à 10 % près (Muret, La Ciotat, Antibes, Thenon, Ancenis) : les mettre à jour avec la hausse de l'année. Barrières APRR en système ouvert (3.12.3) : la grille APRR range sous « Système Ouvert » les barrières à prix fixe (une ligne chacune : la réparation des noms coupés, `repare`, ne les gardait pas ; les noms d'`OUVERTES` sont désormais connus d'avance). Comptées : Val-de-Loing (« DORDIVES », A77, 6,00 €, placée à la main), Myennes (A77, 4,20 €), Quincieux (A46, 3,60 €) et Vichy (A719, 1,20 €), recalées sur OpenStreetMap, et Fontaine (« FONTAINE-LARIVIERE », A36, 3,10 €, absente du référentiel). Saint-Exupéry (AREA, A432, 2,30 €, 3.12.4) aussi. Sorties de bretelle : voir `RAMPES` ci-dessous (Lussé, Vienne… restent hors compte). La Boisse a une ligne « Système Ouvert » (2,40 €) mais vend aussi des tickets (Fleury → La Boisse 46,80 €) : pas dans `OUVERTES`. A63 au Pays basque (3.12.0) : barrières pleine voie de Biarritz (« BIARRITZ BARRIERE → BAYONNE », 2,80 € ; placée à la main sur la barrière, le référentiel la met à l'échangeur) et de Biriatou (« BIRIATOU → ST JEAN DE LUZ », 2,00 €), prix de la grille ASF à confirmer sur un itinéraire publié. Les autres noms basques de la grille (« BAYONNE MOUSSEROLLES », « ST JEAN DE LUZ NORD »…) sont des cabines de bretelle, sans position : pas comptées.
   - **A65, A'liénor** (3.8.0) : grille de l'arrêté annuel relatif aux péages des petites sociétés concessionnaires (Journal officiel, fin janvier ; en 2026 : arrêté du 28 janvier, texte 37 du 30 janvier, annexe VII ; PDF sur legifrance.gouv.fr, ou repris sur le site d'Atlandes). `node outils/jo.mjs arrete.pdf A65 > outils/grilles/alienor.csv` (il faut `pdftotext`) ; attendu en 2026 : 10 gares, 41 couples, Langon → Pau 28,90 €. Les bouts de l'A65 n'ont pas de barrière : « LIMITE A62-A65 » et « LIMITE A64-A65 » (grille ASF) sont placées avec « Langon (A62) » et « Pau (A64) » (A'liénor) aux jonctions (`POSITIONS`), et la gare d'Aire-sur-l'Adour centre aux deux bouts de la traversée gratuite de la ville. Le même lecteur lit aussi l'annexe de l'A41 nord (ADELAC), utile seulement pour contrôler (voir le point suivant) ; les autres annexes (A88, A28, A19, B41 et A40 d'ATMB, A43) ont une autre mise en page.
   - **ATMB, A40** (3.10.0) : annexe I de l'arrêté, titrée « autoroute blanche B41 » (`node outils/jo.mjs arrete.pdf B41 A40`, la seconde autoroute est celle écrite dans le CSV) ; attendu en 2026 : 17 gares, 131 couples, Saint-Julien → Eloise 4,40 €, Annemasse → Sallanches 7,00 €. Mise en page : prix alignés à gauche sous le nom, « x » sans prix, « 0,00 » pour la section gratuite autour de Genève (ignorée), et une ligne à deux gares (« Findrol » et « Scientrier »). Placement (`POSITIONS`, cabines et échangeurs d'OpenStreetMap) : à l'ouest, la grille APRR compte déjà ATMB jusqu'à Viry (Viry → Sylans moins Eloise → Sylans = Saint-Julien → Eloise) : « Saint-Julien » est placé à la barrière de Viry, « Bellegarde » et « Eloise » sur leurs gares APRR (une gare chacune) ; à l'est, Annemasse à la barrière de Nangy, Findrol à la sortie 15 où la carte arrête le péage, Scientrier à l'échangeur de l'A410 où elle le reprend, Sallanches à la sortie 20. Sans position (`SANS_POSITION`) : la zone gratuite (Genève, Archamps, Gaillard), Châtillon (limite avec APRR), Le Fayet et la plate-forme du tunnel du Mont-Blanc (gratuits depuis Sallanches).
   - **Bretelles à péage** (3.13.0) : `RAMPES` (`outils/gares.mjs`), 44 en 2026 : nom, couple de la grille qui donne le prix (souvent « Système Ouvert » chez APRR, la sortie voisine chez ASF, Escota, Cofiroute, Sanef), puis les cabines (latitude, longitude) prises dans l'export OpenStreetMap des péages (`barrier=toll_booth`, cabines de la bretelle, pas de la place voisine). Comptée quand le tracé passe à 5 m d'une cabine (`RAYON_RAMPE`) dans les 3 premiers ou derniers km d'une suite payante ; pas à moins d'1 km d'une gare des billets (`VOISINE_KM` : Capbreton à côté de Bénesse, Gerzat sur la place de Clermont), ni sur une suite qui paie une barrière à prix fixe (la bretelle fait payer ceux qui ne la passent pas). À chaque mise à jour : la sortie d'erreur signale un couple disparu (« Bretelle … absent ») ; une nouvelle cabine de bretelle dans une grille (nom vu une seule fois, prix bas, pas de position) se cherche dans l'export OSM et s'ajoute avec ses cabines. Ajoutées en 3.14.0 : Chambourcy (SAPN, A14, « PEAGE DE CHAMBOURCY », 2,60 € : cabines du référentiel des gares, absentes d'OSM, recalées sur la route à 6-8 m avec un trajet en cache) et Thenon Est (ASF, A89, « THENON EST → PERIGUEUX », 4,60 € : cabines extérieures de la place de la barrière de Thenon ; une bretelle à moins de 50 m d'une barrière à prix fixe, `MEME_PLACE_KM`, la remplace quand le trajet entre ou sort là). Écartées en 2026 : Vienne (ticket de gare à gare), Lestelle (sans prix à elle), Monaco et La Turbie (déjà des gares de la grille), Lussé (c'est le tunnel Maurice-Lemaire, dans `ouvrages.js`), sorties de Nécy (prix différent selon le sens), Cruseilles (décision de l'auteur). Les bretelles qui ne doivent pas devenir des gares sont en tête de `SANS_POSITION`. `tests/maintenance.test.js` vérifie que chacune garde un prix et neuf repères (Le Tourneau 3,80 €, Gerzat 1,40 €, Capbreton 2,00 €, Chambourcy 2,60 €, Thenon Est 4,60 €…).
   - **A28 (ALIS) et A88 (Alicorne)** (3.11.0) : annexes de l'A28 et de l'A88 (`node outils/jo.mjs arrete.pdf A28 > outils/grilles/alis.csv`, puis `A88 > outils/grilles/alicorne.csv`) ; attendu en 2026 : A28, 7 gares, 21 couples (Alençon → A13 34,80 €, Bernay → A13 6,60 €), prix juste à droite du nom ; A88, 7 gares, 13 couples (Falaise Ouest → Argentan ouest 4,60 €), une ligne sans prix (« Argentan sud »). La grille Cofiroute vend déjà les tickets d'ALIS avec ses gares, et ceux du sud de l'A88 (« ARGENTAN » = gare de Sées : vers Alençon Nord, 10,50 € = 4,10 € de l'A88 + 6,40 € d'ALIS) : les noms ALIS sont ramenés à ceux de Cofiroute (`RENOMME`, « Broglie » = « ORBEC », « A13 » = « ROUMOIS ») et ne font qu'ajouter les couples du nord (Bernay → Roumois) ; vérifier qu'aucun couple n'est contradictoire. De l'A88, seule sert la barrière de Ronai (`OUVERTES`, Falaise → Argentan) ; les autres noms sont dans `SANS_POSITION` (sorties de Nécy sur les bretelles, sud déjà chez Cofiroute). « ARGENTAN » est une barrière (`POSITIONS`, type « B ») : à 9 km du début du péage, elle sert d'entrée depuis Caen.
   - **Saint-Martin-Bellevue, A41 nord et A410** (3.9.0) : une gare de péage commune, et dans la grille AREA un ticket par branche. « ST MARTIN BELLEVUE A41 N » compte aussi l'A41 nord d'ADELAC : son prix vers une gare d'AREA dépasse celui d'« ALLONZIER » (l'échangeur de la gare commune) du prix de la barrière de Villy-le-Pelloux dans l'arrêté (8,40 € en 2026, annexe VI) ; vérifier cet écart chaque année. Les deux noms sont placés au début de leur branche (`POSITIONS`), là où la carte fait commencer le péage, et non à la gare commune, qui ne dit pas d'où vient le trajet ; celui de l'A41 nord à plus de 2 km de l'A40 (3.10.0 : plus près, un trajet par l'A40 le prenait pour son entrée).
   - **Prix saisis à la main** (3.7.0) : `A_LA_MAIN` (`outils/gares.mjs`), barrières à prix fixe absentes des grilles en fichier : Atlandes (A63, Saugnacq-et-Muret et Castets), d'après l'arrêté annuel relatif aux péages des petites sociétés concessionnaires (Journal officiel, fin janvier ; en 2026 : arrêté du 28 janvier, annexe IX). Reporter les prix de l'année (classes 1 et 2) ; `tests/maintenance.test.js` garde 4,40 € comme repère.
   - **Homonymes** (3.4.0) : un nom de grille n'est cherché sur une autre autoroute que par son nom exact (« NIMES-O », grille de l'A9, rangé sur l'A54) ; « BEAUMONT SUR SARTHE » (A28) tombait sinon sur la barrière de Beaumont (A4). Contrôle utile : la médiane des prix au km à vol d'oiseau d'une gare (au-dessous de 0,04 €/km, elle est sans doute mal placée).
6. **Contrôler les grands axes** (3.0.0) : `NODE_USE_ENV_PROXY=1 node outils/axes.mjs --coupes` (12 axes, 1 à 3 min, serveur Valhalla public). Pour chaque axe : km payants, km au prix du ticket, tickets et prix, écart au prix publié par la presse, coupes vérifiées. Attendu (base 2026) :
   - Paris–Lyon 41,30 €, Lyon–Marseille 28,10 €, Paris–Bordeaux 60,90 € au centime, plus la hausse de l'année (quelques %). Chercher les prix de l'année dans la presse (« prix péage Paris Lyon 2027 ») et les reporter dans `REFERENCES` du script ;
   - un seul ticket de bout en bout sur Paris–Lyon et Narbonne–Lyon (la barrière de la bretelle de l'A38 et celles de l'A709 à Montpellier ne sont pas sur le chemin) ;
   - au moins 85 % des km payants au ticket (100 % en 2026 depuis la 3.6.0) ; Paris–Rouen : Montesson 10,80 € (A14) puis les portiques de l'A13, 3,00 € et 4,50 € (3.6.0) ; Marseille–Nice : Aubagne → Capitou 18,40 € et la barrière d'Antibes 3,50 € ;
   - un ticket coupé rentable au moins sur Paris–Lyon (en 2026 : −2,70 € pour +4,8 min).
   Un axe qui retombe au tarif au km : chercher la gare d'entrée ou de sortie dans « Sans position » (alias), ou un prix hors des bornes du garde-fou (`tickets.js` `PRIX_KM`, `PRIX_FIXE`). L'outil d'essai du dépôt privé (`window.__tickets()`, `window.__coupes()`) montre les mêmes tickets dans l'appli.
7. `tests/maintenance.test.js` vérifie que `GARES_ANNEE` suit `TARIFS_ANNEE`.

## 2. Ponts et tunnels (février)

`ouvrages.js` : un prix fixe par ouvrage (voiture, classe 1), à la place du tarif au km.

- Relever chaque prix sur le site de l'exploitant : viaduc de Millau (Compagnie Eiffage du Viaduc de Millau), ponts de Normandie et de Tancarville (CCI Seine Estuaire), tunnel du Mont-Blanc (ATMB), tunnel du Fréjus (SFTRF), pont de l'île de Ré (Département de la Charente-Maritime), tunnel Maurice-Lemaire (APRR), tunnel Prado-Carénage (SMTPC), Duplex A86 (VINCI Autoroutes), tunnel du Puymorens (site de son exploitant).
- Vérifier aussi les **périodes** des tarifs saisonniers (Millau en été, Ré en été) et le **sens payant** (Ré : vers l'île seulement).
- `verifier: true` : sources en désaccord, prix affiché « à vérifier ». Le retirer une fois le prix confirmé à la source.
- Mettre à jour `TARIFS_OUVRAGES` (année) : le test de maintenance vérifie qu'elle suit `TARIFS_ANNEE`.

## 3. Indemnités kilométriques (printemps)

- `cost.js` `DEF.ik` : 6 CV jusqu'à 5 000 km par an (0,665 €/km au barème 2026). Son commentaire donne aussi le 5 CV.
- `index.html` : le texte d'aide du réglage IK (« Barème 2026… 6 CV 0,665 €/km, 5 CV 0,636 €/km »).
- Les utilisateurs restés sur l'ancienne valeur par défaut passent seuls à la nouvelle (`app.js`, `ikDef`) ; une valeur saisie à la main n'est pas touchée.

## 4. Prix de repli du carburant (une fois par an)

Valeur du champ Prix tant qu'aucun prix n'a été saisi à la main : c'est elle qui compte quand le flux du jour ne répond pas.

```sh
NODE_USE_ENV_PROXY=1 node --input-type=module -e "import { prixDuJour } from './carburant.js'; for (const c of ['SP95-E10', 'Gazole']) console.log(c, await prixDuJour(c));"
```

Reporter des valeurs arrondies dans `app.js` `FUEL_DEF` et `cost.js` `DEF.prix` (essence). Le prix du kWh (électrique) n'a pas de flux officiel : prix moyen d'un kWh à domicile, à revoir à chaque changement de tarif réglementé.

## 5. De temps en temps

- **Calage des temps** (`cost.js` `K_AUTOROUTE`, `K_ROUTE`, `K_VILLE`, `K_VILLAGE`) : le serveur Valhalla évolue. Comparer une vingtaine de trajets variés avec Waze ou Google Maps en circulation normale ; recaler si l'écart moyen dépasse nettement celui du dernier calage (6,8 % sur un trajet laissé hors calage, décembre 2026). Méthode dans le commentaire de `K_AUTOROUTE` ; les relevés ne sont pas dans ce dépôt.
- **Profils types et usure** (`cost.js` `PROFILS_TYPES`, `USURE_*`) : pour changer une valeur sans perdre les réglages des utilisateurs, ajouter l'ancienne valeur dans `PROFILS_TYPES_ANCIENS` avec `version` = `PROFILS_TYPES_VERSION` + 1, puis augmenter `PROFILS_TYPES_VERSION`. Un nouveau profil prend `depuis` = cette nouvelle version. Les copies enregistrées suivent, sauf les champs modifiés à la main (tests « profils types » dans `tests/cost.test.js`).
- **Villes repères** (`villes-data.js`, généré par `outils/villes.mjs`, commande en tête du script) : à relancer seulement si l'Insee publie des populations très différentes ou si une ville manque. Versions des paquets à monter dans la commande.
- **Serveurs** (`routing.js`) : adresses de Valhalla et de Photon, limite de longueur d'un tracé pour `trace_attributes` (200 km, d'où `cost.js` `TRACE_MAX_KM` à 180). Au moindre doute, une vraie recherche (en saisissant des coordonnées « lat, lon », sans passer par Photon), au moins une seconde entre deux requêtes.
- **Leaflet** (`vendor/leaflet/`, 1.9.4) : copie locale, sans CDN. Une mise à jour = remplacer les fichiers et la licence, puis vérifier la carte en clair et en sombre.

## Tests qui suivent les tarifs

Ils comparent à des prix réels de l'année : à recaler quand les tarifs changent, après avoir vérifié que l'écart vient bien des nouveaux tarifs.

- `tests/cost.test.js`, « peagesExacts : Paris → Rouen » : péage par manœuvre (9,77 € en 2026) et tarifs A14 et A13 écrits en clair.
- `tests/ouvrages.test.js` : prix du viaduc de Millau et du pont de l'île de Ré, avec leurs dates d'été.
- `tests/maintenance.test.js` : années et compteurs affichés dans « Méthode de calcul » ; il échoue pour rappeler les textes à suivre. Il garde aussi des repères de prix à 10 % près : barrières à prix fixe (dont Castets et Saugnacq-et-Muret), A8 fermé, Sanef et SAPN (Paris → Lille, Paris → Metz, Charmont → Metz, portique de Buchelay), A65 (Langon → Pau), Saint-Martin-Bellevue (A41 nord : 8,40 € de plus qu'Allonzier), ATMB (Viry → Eloise, Annemasse → Sallanches).

## Liste de fin

- [ ] `node --test` : tout passe.
- [ ] `VERSION` en tête de `app.js` augmentée (x.y.Z + 1 pour une mise à jour de chiffres).
- [ ] `docs/IDEES.md` : une ligne « Mise à jour des chiffres » avec la date et ce qui a changé.
- [ ] Après publication : le pied de page affiche la nouvelle version, et une recherche avec péage donne un prix plausible.
