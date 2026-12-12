---
name: maj-annuelle
description: Mise à jour annuelle des chiffres de Routier radin (péages au 1er février : tarif au km et tickets de gare à gare, dont les grilles PDF Sanef et SAPN et l'arrêté tarifaire du Journal officiel pour l'A63, l'A65 et l'A40 d'ATMB ; ponts et tunnels, indemnités km, prix de repli du carburant, classe 2), en suivant docs/MAINTENANCE.md, contrôle des tickets sur de grands axes (outils/axes.mjs), puis demande de fusion ouverte pour relecture. À utiliser quand on demande « mise à jour annuelle », « mettre à jour les tarifs », ou à la tâche programmée de février et de mai.
---

# Mise à jour annuelle des chiffres

But : refaire, sans compter sur la mémoire d'une conversation, tout ce que l'appli ne lit pas en direct. La référence est `docs/MAINTENANCE.md` : ce skill en donne l'ordre et les garde-fous.

## Avant de commencer

1. Lire `CLAUDE.md`, `docs/MAINTENANCE.md`, puis `docs/IDEES.md` (ligne « Mise à jour des chiffres » de l'année précédente).
2. Noter la date du jour et l'année visée (`TARIFS_ANNEE` dans `peages-data.js`).
3. Dépôt public : aucun lieu, trajet ni coordonnée personnels, ni dans les fichiers ni dans les messages de commit.
4. **Demander tout de suite à l'auteur les grilles Sanef et SAPN** (le reste peut avancer en attendant) : leurs sites refusent les robots (Cloudflare, 403), ne pas chercher à contourner. Lui demander de télécharger depuis un navigateur, page « Grilles des tarifs de péage » d'autoroutes.sanef.com, la brochure Sanef, la grille SAPN (Paris-Normandie) et la grille modulée de l'A1, puis de les envoyer dans la conversation. Les copies de l'année précédente sont dans le dépôt privé (`grilles/AAAA/`).
5. **Mentions temporaires** à retirer quand leur date est passée : « Méthode de calcul » (`index.html`, rubrique Péage) signale la gratuité de Montesson (A14) en semaine pendant les travaux de l'A13, jusqu'à fin août 2027 (3.6.1) ; la retirer à la mise à jour de février 2028 (ou de mai 2027 si les travaux sont finis plus tôt), avec la ligne de `docs/IDEES.md`.

## Ordre de travail

Faire chaque étape seulement si sa source est publiée ; sinon la noter « en attente » et passer à la suite.

| Étape | Quand c'est publié | Section de `docs/MAINTENANCE.md` |
|---|---|---|
| Péages au km (`outils/peages.mjs` → `peages-data.js`) | février, quelques semaines après le 1er | 1 |
| Grilles Sanef et SAPN (`node outils/sanef.mjs grille.pdf > outils/grilles/sanef.csv`, puis `sapn.csv`) | février, PDF envoyés par l'auteur | 1 bis, point 2 |
| Arrêté tarifaire des petites sociétés (Journal officiel, fin janvier) : A65 (`node outils/jo.mjs arrete.pdf A65 > outils/grilles/alienor.csv`), ATMB (`node outils/jo.mjs arrete.pdf B41 A40 > outils/grilles/atmb.csv`), A28 (`… A28 > outils/grilles/alis.csv`), A88 (`… A88 > outils/grilles/alicorne.csv`), Atlandes (prix de l'A63 à recopier dans `A_LA_MAIN` d'`outils/gares.mjs`) | fin janvier ; PDF sur legifrance.gouv.fr (accès ouvert dans l'environnement « Routier radin », comme www.a63-atlandes.fr, qui le reprend) | 1 bis, point 3 |
| Tickets de gare à gare (`outils/gares.mjs` → `gares-data.js`, après les deux lignes du dessus), puis contrôle des grands axes (`outils/axes.mjs --coupes`) | février, mêmes fichiers que les péages au km | 1 bis |
| Ponts et tunnels (`ouvrages.js`) | février | 2 |
| Classe 2 (`cost.js` `PEAGE_CLASSE2`, 1,5 en 2026) | février : comparer 3 ou 4 trajets classe 1 et classe 2 sur les grilles publiées | 1 |
| Indemnités km (`cost.js` `DEF.ik`, aide du réglage) | printemps (barème fiscal) | 3 |
| Prix de repli du carburant (`FUEL_DEF`, `DEF.prix`) | toujours | 4 |

Garde-fous :
- Générer `peages-data.js` dans un fichier à part, puis le déplacer seulement si le script a réussi. En session cloud, préfixer les commandes réseau par `NODE_USE_ENV_PROXY=1`.
- Une autoroute qui bouge de plus de 15 %, disparaît ou change d'origine : la comprendre avant de publier.
- Tickets de gare à gare (3.0.0) : après `gares-data.js`, lancer `NODE_USE_ENV_PROXY=1 node outils/axes.mjs --coupes` et comparer à la base 2026 (`docs/MAINTENANCE.md`, 1 bis, point 6) : prix de la presse plus la hausse de l'année (chercher les nouveaux prix, les reporter dans `REFERENCES` du script) ; au moins 85 % des km payants au ticket (100 % en 2026 depuis la 3.6.0 : un axe qui recule est à comprendre) ; Paris–Rouen : Montesson puis deux portiques de l'A13 ; un seul ticket sur Paris–Lyon et Narbonne–Lyon ; une coupe rentable sur Paris–Lyon. Un axe qui retombe au tarif au km : gare renommée (ajouter un alias dans `ALIAS` d'`outils/gares.mjs`) ou prix hors du garde-fou (`tickets.js` `PRIX_KM`).
- `tests/maintenance.test.js` échoue si la barrière de l'A10 près de Paris (placée par alias) disparaît : revoir `ALIAS` avec les noms de la nouvelle grille, ne pas retirer le test.
- Sanef et SAPN (3.6.0) : `outils/sanef.mjs` écrit sur la sortie d'erreur chaque tableau (2026 : Sanef 3 tableaux, 1 367 lignes ; SAPN 2 tableaux, 158 lignes). « Bord inconnu » ou « N cases pour M colonnes » : la mise en page a changé, lire la méthode en tête du script. Contrôle sûr : une gare Sanef de l'A4 ou de l'A26 coûte l'écart des deux tickets APRR de part et d'autre de Charmont (20 sur 20 au centime en 2026 ; script `scripts/croise-sanef.py` du dépôt privé). Un nom Sanef nouveau ou changé : le rattacher au référentiel par `ALIAS` (la grille modulée de l'A1 donne les noms du référentiel en tête de colonne) ; `REVUE=sanef,sapn node outils/gares.mjs …` montre chaque rattachement.
- Arrêté du Journal officiel (3.7.0, 3.8.0, 3.10.0, 3.11.0) : `outils/jo.mjs` doit trouver l'A65 avec 10 gares et 41 couples (Langon → Pau 28,90 € en 2026), et l'annexe ATMB (« B41 ») avec 17 gares et 131 couples (Saint-Julien → Eloise 4,40 €) ; ATMB : vérifier que la grille APRR a encore « VIRY », « ELOISE » et « BELLEGARDE » (les noms ATMB y sont fondus), et qu'il n'y a aucun couple contradictoire (sortie d'erreur de `outils/gares.mjs`, `ECARTS=1` pour le détail) ; « Langon (A62) », « Pau (A64) » et « Aire-sur-l'Adour centre » sont placés à la main (`POSITIONS`) avec « LIMITE A62-A65 » et « LIMITE A64-A65 » de la grille ASF : vérifier que ces noms existent encore dans les deux grilles. Atlandes : un prix « à chaque barrière » (annexe IX en 2026), classes 1 et 2.
- Barrières APRR en système ouvert (3.12.3) : vérifier que la grille APRR a encore « DORDIVES », « MYENNES », « QUINCIEUX BARRIERE », « VICHY » et « FONTAINE-LARIVIERE » (et, chez AREA, « SAINT EXUPERY ») vers « Système Ouvert » (sinon la sortie d'erreur d'`outils/gares.mjs` dit « Barrière ouverte … absent »), et chercher les nouvelles lignes « Système Ouvert » : une barrière pleine voie (type « Bpv » du référentiel, ou OpenStreetMap) va dans `OUVERTES`, une sortie non.
- A63 basque (3.12.0) : barrières de Biarritz et de Biriatou dans `OUVERTES` (couples ASF « BIARRITZ BARRIERE → BAYONNE » et « BIRIATOU → ST JEAN DE LUZ ») : vérifier que les deux couples existent encore dans la grille ASF ; repères 2,80 € et 2,00 € dans `tests/maintenance.test.js`.
- Bretelles à péage (3.13.0) : `RAMPES` (`outils/gares.mjs`), 44 en 2026, chacune avec le couple de grille qui donne son prix et ses cabines (positions de l'export OpenStreetMap, à réutiliser telles quelles). La sortie d'erreur « Bretelle … absent » signale un couple disparu ou renommé : retrouver le nouveau nom dans la grille. Une nouvelle bretelle (nom vu une seule fois, prix bas, « Système Ouvert » chez APRR) : chercher ses cabines dans l'export OSM, sur la bretelle et non sur la place d'une barrière voisine, puis l'ajouter (et en tête de `SANS_POSITION` si elle ne doit pas devenir une gare). Les noms d'accent de la grille restent tels quels (pas de « Gacé » : décision du 12 décembre 2026). Gondreville (A19, 3.15.0) : « GONDREVILLE LA FRANCHE NORD / SUD » sont placées sur leurs bretelles (`POSITIONS`, type « R ») ; vérifier que la grille Cofiroute les nomme encore ainsi et que Souppes → Orléans donne 16,00 € (plus la hausse) ; Monaco (« NICE EST → MONACO », `RAMPES`). Chambourcy (A14) a ses cabines tirées du référentiel des gares (absentes d'OSM) et Thenon Est les cabines extérieures de la place de Thenon (3.14.0) : garder ces positions. Repères : Le Tourneau 3,80 €, Gerzat 1,40 €, Capbreton 2,00 €, Mansac 1,00 €, Cagnes Est 0,70 €, Chambray 0,90 €, Dourdan 1,70 €, Chambourcy 2,60 €, Thenon Est 4,60 €.
- A28 et A88 (3.11.0) : `outils/jo.mjs` doit trouver l'A28 avec 7 gares et 21 couples (Alençon → A13 34,80 € en 2026) et l'A88 avec 7 gares et 13 couples (Falaise Ouest → Argentan ouest 4,60 €). Les noms ALIS sont ramenés à ceux de Cofiroute (`RENOMME.alis`) : vérifier que la grille Cofiroute a encore « ALENCON NORD », « SEES », « GACE », « ORBEC », « BERNAY », « BRIONNE », « ROUMOIS » et « ARGENTAN », et qu'aucun couple n'est contradictoire (les prix ALIS et Cofiroute doivent être égaux). A88 : seule la barrière de Ronai sert (`OUVERTES`), son prix suit l'annexe.
- A41 nord (3.9.0) : rien à saisir, son prix est dans le ticket AREA « ST MARTIN BELLEVUE A41 N ». Contrôle : vers une gare d'AREA (Annecy Nord), ce ticket dépasse celui d'« ALLONZIER » du prix de la barrière de Villy-le-Pelloux dans l'arrêté (annexe VI ; 8,40 € et 15,60 € en 2026). Vérifier que les deux noms de Saint-Martin-Bellevue (A41 N, A410) existent encore dans la grille AREA (placés à la main, `POSITIONS`).
- Repères à 10 % près dans `tests/maintenance.test.js` (barrières à prix fixe, bretelles, Sanef et SAPN, A8 fermé, A65, Saint-Martin-Bellevue, ATMB, A28 et A88) : les mettre à jour avec la hausse de l'année, après vérification sur la grille ou un itinéraire publié.
- Recaler les tests qui suivent les tarifs (liste dans `docs/MAINTENANCE.md`) seulement après avoir vérifié que l'écart vient bien des nouveaux tarifs.
- Serveur Valhalla public : au moins une seconde entre deux requêtes.

## Pour finir

1. `node --test` : tout passe.
2. `VERSION` en tête de `app.js` : x.y.Z + 1 (mise à jour de chiffres).
3. `docs/IDEES.md` : une ligne « Mise à jour des chiffres » avec la date, ce qui a changé et ce qui reste en attente (souvent les IK en février).
4. Valider, pousser sur la branche de travail, puis ouvrir une demande de fusion vers `main`, support de relecture, avec la liste de ce qui a changé (hausse moyenne des péages, autoroutes à surveiller, résultat d'`outils/axes.mjs`, ce qui est en attente). Règle absolue de `CLAUDE.md` : ne pas demander ni proposer de fusionner ; la fusion attend l'ordre de l'auteur.
5. Dépôt privé (`bozzoyann/Radin-routier-priv-`), s'il est dans la session : copier les PDF de l'année (grilles Sanef, SAPN, modulée de l'A1, arrêté du Journal officiel) dans `grilles/AAAA/`, ajouter une entrée au journal (`donnees/routier-radin-donnees.md`), valider et pousser.
6. Résumer pour l'auteur, en français, en commençant par l'essentiel : ce qui a changé (dont les prix des grands axes, avant et après), ce qui attend, ce qu'il doit vérifier sur son téléphone.
