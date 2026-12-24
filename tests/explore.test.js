import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planExploration, coutPlan, produit, assembler, cleMorceau } from '../explore.js';
import { LIBRE, RAPIDE, MODERE } from '../routing.js';

const a = { lat: 0, lon: 0 }, b = { lat: 0, lon: 3 };   // ~333 km à l'équateur
// Un trajet par autoroute : entrée à lon 0,5, sortie à lon 2,5 ; plus une entrée trop près du départ.
const route = { km: 333, pts: [[0, 0], [0, 3]], ech: [
  { p: [0, 0.1], type: 'entree', at: 11 },     // à 11 km du départ : ignorée
  { p: [0, 0.5], type: 'entree', at: 55 },
  { p: [0, 0.55], type: 'entree', at: 61 },    // à 5,5 km de la précédente : fusionnée
  { p: [0, 2.5], type: 'sortie', at: 278 }
] };

test('planExploration : entrées, sorties et double bascule, les plus utiles d\'abord (3.67.0)', () => {
  const plan = planExploration([route], a, b, { villes: [] });
  assert.deepEqual(plan.map(c => c.gen), ['double', 'entree', 'sortie']);
  assert.deepEqual(plan[0].morceaux.map(m => m[2]), [LIBRE, RAPIDE, LIBRE]);
  assert.deepEqual(plan[1].morceaux.map(m => m[2]), [LIBRE, RAPIDE]);       // sans autoroute, puis rapide
  assert.deepEqual(plan[2].morceaux.map(m => m[2]), [RAPIDE, LIBRE]);       // rapide, puis sans autoroute
  assert.equal(coutPlan(plan), 5);   // A→E libre, E→B rapide, A→S rapide, S→B libre, E→S rapide (A→E et S→B réutilisés)
});

test('planExploration : villes étapes, 3 × 3 réglages', () => {
  const plan = planExploration([route], a, b, { villes: [['Milieu', 0, 1.5, 100000]] });
  const v = plan.filter(c => c.gen === 'ville');
  assert.equal(v.length, 9);
  assert.equal(coutPlan(v), 6);   // 3 débuts + 3 fins, combinés 9 fois
  // Les morceaux déjà demandés par la recherche par étapes (rapide et péage modéré jusqu'à la ville,
  // le plus rapide ensuite) ne se redemandent pas.
  const V = { lat: 0, lon: 1.5 }, connus = new Set([cleMorceau(a, V, RAPIDE), cleMorceau(a, V, MODERE), cleMorceau(V, b, RAPIDE)]);
  assert.equal(coutPlan(v, connus), 3);
});

test('planExploration : villes à l\'écart des routes trouvées, au péage modéré', () => {
  const plan = planExploration([{ ...route, pts: Array.from({ length: 3001 }, (_, i) => [0, i / 1000]) }], a, b, { villes: [['Écart', 0.4, 1.5, 20000]] });
  const v = plan.filter(c => c.gen === 'ecart');
  assert.deepEqual(v.map(c => [c.ville, c.morceaux.map(m => m[2])]), [['Écart', [MODERE, MODERE]]]);
  assert.equal(coutPlan(v), 2);
  const p = { km: 100, min: 60, hwKm: 0, routeKm: 100, villeKm: 0, tollKm: 0, refs: ['N7'], pts: [[0, 0], [0, 1]] };
  assert.equal(assembler([p, p], v[0]).mixte.texte, "Par Écart, à l'écart des autres routes");
});

test('planExploration : une ville où ne passe qu\'une route lente est essayée aussi (Roanne, 3.48.0)', () => {
  const ligne = lat => Array.from({ length: 3001 }, (_, i) => [lat * Math.sin(Math.PI * i / 3000), i / 1000]);
  const rapide = { min: 200, pts: ligne(0) }, lente = { min: 500, pts: ligne(0.4) }, detour = { min: 230, pts: ligne(-0.4) };
  const villes = [['Nord', 0.4, 1.5, 35000], ['Sud', -0.4, 1.5, 35000], ['Loin', 0.75, 1.5, 35000]], ecart = r => planExploration(r, a, b, { villes }).filter(c => c.gen === 'ecart').map(c => c.ville);
  assert.deepEqual(ecart([rapide, lente, detour]), ['Loin', 'Nord'], 'loin de tout, puis loin des seules rapides ; Sud est sur une bonne route');
  assert.deepEqual(ecart([rapide, { ...lente, min: 230 }, detour]), ['Loin']);
  assert.deepEqual(ecart([rapide, { ...lente, min0: 500, min: 210 }, detour]), ['Loin', 'Nord'], 'sur le temps de départ, sans trafic');
});

test('produit : toutes les combinaisons de variantes', () => {
  assert.deepEqual(produit([['a1', 'a2'], ['b1']]), [['a1', 'b1'], ['a2', 'b1']]);
  assert.deepEqual(produit([['a'], []]), []);
});

test('assembler : sommes et description', () => {
  const p = (km, min, refs) => ({ km, min, hwKm: 0, routeKm: km, villeKm: 0, tollKm: 0, refs, pts: [[0, 0], [0, 1]] });
  const t = assembler([p(50, 60, ['D955']), p(200, 120, ['A11']), p(80, 70, ['N24'])], { gen: 'double' });
  assert.equal(t.km, 330); assert.equal(t.min, 250);
  assert.equal(t.mixte.texte, 'Sans autoroute, puis A11 sur 200 km, puis sans autoroute');
  assert.ok(t.explore);
});

test('cleMorceau : identique pour le même morceau', () => {
  assert.equal(cleMorceau(a, b, LIBRE), cleMorceau({ lat: 0.00001, lon: 0 }, b, LIBRE));
  assert.notEqual(cleMorceau(a, b, LIBRE), cleMorceau(a, b, RAPIDE));
});

