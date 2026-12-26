# 🐢💸 Routier économe

> Parce qu'une minute ne vaut pas 15 € de péage.

Les GPS cherchent le trajet le plus rapide. Routier économe cherche **ce que chaque minute coûte** : il compare des dizaines d'itinéraires et montre, pour chacun, la durée et le vrai prix (carburant, usure de la voiture, péage).

**[Ouvrir l'appli](https://bozzoyann.github.io/routier-econome/)** · rien à installer, pas de compte.

## Mode d'emploi

1. Saisir le départ et l'arrivée, choisir un véhicule, puis « Comparer ».
2. Lire la carte, le prix recommandé et le graphique : chaque point est un trajet, avec son temps en plus et son prix. Toucher un point pour choisir.
3. « Feuille de route » pour les grandes lignes, puis « Maps » pour partir sur cette route. Au retour, la tirelire compte les euros gagnés.

Réglages, véhicules, favoris et tirelire restent dans le navigateur.

## Comment ça calcule

| Dépense | D'où elle vient |
|---|---|
| **Carburant** | Prix moyen du jour autour du départ, conso en ville, sur route et sur autoroute, relief et vent |
| **Usure** | 8,5 €/100 km par défaut, poste par poste, à remplacer par ses factures |
| **Péage** | Ticket officiel de gare à gare, sinon tarif au km de l'autoroute |

Et des ruses : rouler à 110, ou sortir puis reprendre l'autoroute quand deux tickets coûtent moins qu'un.

**Trafic (facultatif)** : avec une clé TomTom gratuite. Elle reste dans le navigateur, jamais dans ce dépôt ni dans la page.

Le détail est dans l'appli (« Méthode de calcul ») et dans [`docs/BRIEF.md`](docs/BRIEF.md).

## Développer

```sh
python3 -m http.server   # l'appli sur http://localhost:8000 (les modules ne se chargent pas par double-clic)
node --test              # les tests, sans dépendance
```

| Document | Contenu |
|---|---|
| [`docs/BRIEF.md`](docs/BRIEF.md) | Ce que fait l'appli, l'architecture, la feuille de route |
| [`docs/IDEES.md`](docs/IDEES.md) | Les pistes ouvertes et les idées écartées |
| [`docs/HISTORIQUE.md`](docs/HISTORIQUE.md) | Le détail de chaque chantier |
| [`docs/MAINTENANCE.md`](docs/MAINTENANCE.md) | Les tarifs à mettre à jour chaque année |

## Crédits

- Itinéraires : [Valhalla](https://valhalla.github.io/valhalla/), par le serveur public [FOSSGIS](https://routing.openstreetmap.de/about.html).
- Adresses : [Photon](https://photon.komoot.io), et la [Géoplateforme](https://geoservices.ign.fr) (IGN) en secours.
- Trafic (avec une clé) : [TomTom](https://developer.tomtom.com). Vent : [Open-Meteo](https://open-meteo.com/).
- Carte : [Leaflet](https://leafletjs.com) (BSD-2, copié dans `vendor/leaflet/`), données © contributeurs [OpenStreetMap](https://www.openstreetmap.org/copyright) (ODbL).
- Polices : [Inter](https://github.com/rsms/inter) et [Barlow](https://github.com/jpt/barlow) (SIL OFL 1.1, copiées dans `vendor/polices/`).
- Tarifs APRR et AREA, gares de péage : data.gouv.fr (Licence Ouverte, ODC-BY) ; VINCI Autoroutes et Sanef : tarifs publiés par les sociétés.
- Couleur des panneaux de direction : villes en vert, arrêté du 16 avril 2025, d'après data.gouv.fr (CC0) ; routes du réseau vert, IGN, BD TOPO (Licence Ouverte 2.0).
- Aires de repos et de service : IGN, BD TOPO ; celles qui ont une station : prix des carburants en France, ministère de l'Économie (Licence Ouverte 2.0).
- Carte des péages et des limitations d'autoroute (`autoroutes-data.js`) : tracés IGN, BD TOPO (Licence Ouverte 2.0) ; péages et limitations © contributeurs OpenStreetMap ([ODbL](https://opendatacommons.org/licenses/odbl/)), par le serveur FOSSGIS.
- Villes et bourgs : Insee, IGN (Licence Ouverte) et GeoNames (CC-BY 4.0). Prix des carburants : ministère de l'Économie (Licence Ouverte).

## Licence

© 2026 bozzoyann. **GNU AGPL-3.0 ou ultérieure** ([`LICENSE`](LICENSE)) : le code peut être réutilisé et modifié, mais toute version modifiée, y compris mise en ligne comme service web, doit publier son code sous la même licence.
