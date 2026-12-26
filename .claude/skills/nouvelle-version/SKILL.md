---
name: nouvelle-version
description: Préparer une version publiable de Routier économe - numéro de version, note de version, tests, captures, documents, commit et envoi sur la branche de la session. À utiliser à la fin de tout changement visible par l'utilisateur, ou quand l'auteur dit « nouvelle version », « publie », « monte la version », « note de version ».
---

# Nouvelle version

Le numéro s'affiche en bas de page : c'est ce qui permet à l'auteur de vérifier que son téléphone a la dernière version.

1. **Numéro** : `VERSION` en tête de `app.js`.
   - x.y.**Z** : une correction ; x.**Y**.0 : une nouveauté ; **X**.0.0 : une étape de la feuille de route (`docs/BRIEF.md`), décidée par l'auteur.
2. **Note** : une ligne en tête de `NOTES` dans `notes.js` (version, date, une seule idée en 46 caractères au plus : ce qui change pour l'utilisateur, pas le code ; le reste va dans l'historique). `tests/notes.test.js` vérifie que la première ligne est `VERSION`.
3. **Contrôles**
   - `node --test` : tout passe.
   - Interface touchée : captures avec le skill `essai-appli` (dépôt privé), en rejeu, sur 1031 × 689 et 412 × 960 (rien d'autre), en clair et en sombre. **Regarder les images** : carte visible, graphique visible, rien de coupé.
   - Recherche ou classement touchés : skill `banc-recherche`.
4. **Textes** : « Méthode de calcul » (`index.html`) et `docs/BRIEF.md` disent toujours ce que fait l'appli.
5. **Documents** : `docs/IDEES.md` (retirer ce qui est fait, ajouter ce qui est écarté, avec la raison) ; une entrée en tête de `docs/HISTORIQUE.md` (mesures, essais, choix).
6. **Relire le diff** avant de valider : aucun lieu, trajet ni nom personnel, aucune clé.
7. Commit en français, puis envoi **sur la branche de la session**. Ni fusion, ni demande de fusion sans ordre de l'auteur ; ne pas le proposer.
