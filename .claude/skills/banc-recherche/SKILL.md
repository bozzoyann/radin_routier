---
name: banc-recherche
description: Mesurer ce que rapporte la recherche de Routier économe sur 20 trajets entre villes (outils/banc.mjs) - euros gagnés et pistes ajoutées par étape, nombre de requêtes. À utiliser avant et après tout changement de recherche.js, mixtes.js, explore.js, des réglages PROFILES ou du classement, et quand on demande si l'exploration vaut le coup, « combien ça rapporte », « banc de recherche ». Ne pas confondre avec le banc d'essai de la voiture (dépôt privé).
---

# Banc de la recherche

Un seul trajet ne prouve rien, et le même jeu de trajets finit par tromper : garder dix trajets jamais utilisés pour juger à la fin.  sur trois trajets, l'exploration semblait inutile ; sur vingt, elle change le choix sept fois (jusqu'à −40 €).

```sh
NODE_USE_ENV_PROXY=1 node outils/banc.mjs --trajets 1-5 --json avant.json   # vraies requêtes, puis cache
node outils/banc.mjs --sans-reseau --json apres.json                       # rejeu, quelques secondes par trajet
```

- **Premier passage** : 3 à 5 min par trajet (serveur partagé, un départ par seconde). Le lancer en arrière-plan, **jamais en même temps qu'une autre recherche réelle**. Interrompu, il reprend où il en était.
- **Cache** : `outils/cache/`, jamais versionné, perdu avec la session. Un changement qui demande de nouveaux morceaux n'est pas couvert : le rejeu les compte en échecs.
- **Prix du banc** : comparables entre eux, pas à ceux de l'appli (ni limitations, ni 110, ni sortie-reprise, ni vent, ni péages exacts : l'A20, en partie gratuite, y est comptée payante de bout en bout, jusqu'à 36 € de trop sur Paris → Toulouse). Un gain du banc se confirme dans l'appli, avec et sans le changement (skill `essai-appli`).

## Lire le résultat

| Colonne | Question |
|---|---|
| Recommandé après 3, 10, … requêtes | Le bon choix arrive-t-il tôt ? |
| Exploration : a → b pistes | Combien de routes en plus ? |
| Gain jusqu'à x € (détour y) | Le meilleur prix a-t-il baissé, à au moins un détour ? |

## Règles

1. Lancer **avant** le changement, garder le JSON, relancer **après**, comparer trajet par trajet.
2. Refuser un changement qui perd plus de 1 € sur un trajet, même s'il va plus vite. L'auteur tient au maximum de pistes.
3. Résultat dans `docs/HISTORIQUE.md`, en tableau, avec les trajets où ça perd.
