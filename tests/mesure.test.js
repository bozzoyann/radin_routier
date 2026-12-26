// Compteurs anonymes et signalement (mesure.js) : rien de personnel ne part.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adresseCompte, endroit, rapport, COMPTES, COMPTEUR } from '../mesure.js';

test('compteur : éteint sans nom de site, et muet hors de la liste', () => {
  assert.equal(adresseCompte('', 'ouverture'), null); assert.equal(adresseCompte('essai', 'Toulouse → Lyon'), null);
  assert.equal(adresseCompte('essai.exemple.fr/x', 'ouverture'), null);   // jamais un autre serveur
  assert.ok(COMPTES.every(n => adresseCompte('essai', n)));
});
test('compteur : l\'événement, son détail et la version, rien d\'autre', () => {
  const u = new URL(adresseCompte('essai', 'maps', { detail: 'Pressé', version: '3.69.0', hasard: 'k1' }));
  assert.equal(u.origin + u.pathname, 'https://essai.goatcounter.com/count');
  assert.deepEqual(Object.fromEntries(u.searchParams), { p: 'maps : Pressé', t: '3.69.0', e: 'true', rnd: 'k1' });
});
test('erreur : son endroit dans le code, jamais son texte', () => {
  const err = new TypeError('adresse introuvable : 3 rue des Lilas'); err.stack = 'run@https://exemple.fr/app.js?r=2:120:14\nautre@https://exemple.fr/cost.js:4:1';
  assert.equal(endroit({ error: err }), 'TypeError app.js:120'); assert.equal(endroit({ reason: err }), 'TypeError app.js:120');
  assert.equal(endroit({ filename: 'https://exemple.fr/routing.js?x', lineno: 7 }), 'Erreur routing.js:7'); assert.equal(endroit({}), 'Erreur');
});
test('signalement : de quoi chercher, une ligne à remplir', () => {
  const t = rapport({ version: '3.69.0', appareil: 'Firefox', ecran: '1031 × 689', sombre: false, recherche: 'finie', trajets: 1, trafic: false, enLigne: false, vehicule: 'compacte, SP95-E10', erreurs: ['TypeError app.js:120'] });
  assert.deepEqual(t.split('\n'), ['Routier économe, un problème :', '', '', 'Version 3.69.0 · écran 1031 × 689, clair · hors connexion', 'Recherche finie · 1 trajet · trafic non', 'Véhicule compacte, SP95-E10', 'Erreurs : TypeError app.js:120', 'Firefox']);
});
test('le compteur branché est un nom de compte, pas une adresse', () => assert.match(COMPTEUR, /^[a-z0-9-]*$/));
