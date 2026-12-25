import { test } from 'node:test';
import assert from 'node:assert/strict';
import { villesTraversees } from '../villes.js';
import { VILLES } from '../villes-data.js';

// Petit jeu de villes fictives à l'équateur (1° ≈ 111 km).
const villes = [
  ['Départ-Ville', 0, 0.01, 500000],
  ['Grande', 0.02, 0.3, 200000],      // à ~2 km du tracé
  ['Moyenne', 0, 0.6, 80000],
  ['Petite', 0.01, 0.45, 5000],
  ['Loin', 0.5, 0.5, 900000],         // à ~55 km : ignorée
  ['Arrivée-Ville', 0, 0.99, 300000]
];
const trace = Array.from({ length: 101 }, (_, k) => [0, k / 100]);

test('villesTraversees : grandes villes proches, dans l\'ordre du trajet', () => {
  assert.deepEqual(villesTraversees(trace, { villes, ecart: 0 }), ['Grande', 'Petite', 'Moyenne']);
  assert.deepEqual(villesTraversees(trace, { villes, max: 2, ecart: 0 }), ['Grande', 'Moyenne']); // les 2 plus peuplées, remises dans l'ordre
});

test('villesTraversees : villes espacées d\'au moins 25 % du trajet', () => {
  const voisines = [['A', 0, 0.4, 100000], ['B', 0, 0.42, 90000], ['C', 0, 0.8, 50000]];
  assert.deepEqual(villesTraversees(trace, { villes: voisines }), ['A', 'C']);           // B à 2 km de A
  assert.deepEqual(villesTraversees(trace, { villes: voisines, ecart: 0 }), ['A', 'B', 'C']);
});

test('villesTraversees : départ, arrivée et villes lointaines ignorés', () => {
  const v = villesTraversees(trace, { villes, max: 10 });
  assert.ok(!v.includes('Départ-Ville') && !v.includes('Arrivée-Ville') && !v.includes('Loin'));
  assert.deepEqual(villesTraversees([[0, 0]], { villes }), []);
});

test('VILLES : données intégrées plausibles', () => {
  assert.ok(VILLES.length > 400);
  const paris = VILLES.find(v => v[0] === 'Paris');
  assert.ok(Math.abs(paris[1] - 48.85) < 0.05 && Math.abs(paris[2] - 2.35) < 0.05);
  for (const [nom, la, lo] of VILLES) assert.ok(la > 41 && la < 51.2 && lo > -5.2 && lo < 9.7, nom); // métropole
});

import { villesEtapes } from '../villes.js';

test('villesEtapes : grandes villes au milieu des trajets, espacées', () => {
  const long = Array.from({ length: 301 }, (_, k) => [0, 3 * k / 300]);   // ~333 km
  const villes = [
    ['Debut', 0, 0.3, 900000],     // à 10 % du trajet : trop tôt
    ['Milieu', 0, 1.5, 300000],
    ['Voisine', 0, 1.52, 250000],  // à 2 km de Milieu : écartée
    ['Fin', 0, 2.25, 120000],      // à 75 % du trajet
    ['Petite', 0, 1.8, 20000],     // moins de 50 000 habitants
    ['Ailleurs', 1, 1.5, 800000]   // loin du tracé
  ];
  assert.deepEqual(villesEtapes([{ pts: long }], { villes }).map(v => v.nom), ['Milieu', 'Fin']);
  assert.deepEqual(villesEtapes([{ pts: long }], { villes, n: 1 }).map(v => v.nom), ['Milieu']);
  assert.deepEqual(villesEtapes([], { villes }), []);
});

import { nomsTrajets } from '../villes.js';

test('nomsTrajets : les villes du parcours, dans l\'ordre', () => {
  assert.deepEqual(nomsTrajets([['Albi', 'Mende', 'Saint-Étienne'], ['Albi', 'Clermont-Ferrand'], []]),
    ['par Albi · Mende · Saint-Étienne', 'par Albi · Clermont-Ferrand', '']);
  // Trop long pour une ligne : les deux villes les moins communes aux autres trajets, toujours dans l'ordre.
  assert.deepEqual(nomsTrajets([['Montauban', 'Brive-la-Gaillarde', 'Clermont-Ferrand'], ['Albi', 'Clermont-Ferrand']])[0], 'par Montauban · Brive-la-Gaillarde');
});

test('nomsTrajets : mêmes villes, la route qui fait la différence, puis un numéro', () => {
  assert.deepEqual(nomsTrajets([['Rodez', 'Millau'], ['Rodez', 'Millau'], ['Mende']], [['A75', 'N88', 'D911'], ['D999', 'D911'], ['N106']]),
    ['par Rodez · Millau', 'par Rodez · Millau (D999)', 'par Mende']);
  assert.deepEqual(nomsTrajets([['Albi'], ['Albi']], [['N88'], ['N88']]), ['par Albi', 'par Albi (2)']);
});

test('nomsTrajets : sans ville repère, la route', () => {
  assert.deepEqual(nomsTrajets([[], []], [['A35', 'D422'], ['D422', 'D500']]), ['par l\'A35', 'par la D500']);
  assert.deepEqual(nomsTrajets([[], [], []], [['D974'], ['D974'], []]), ['par la D974', 'par la D974 (2)', '']);   // la même route : nommée quand même
});

import { villesProches, villesDistinctives } from '../villes.js';

test('villesDistinctives : ce qui sépare un trajet des autres d\'abord, les plus grandes villes ensuite', () => {
  // Trois trajets de 200 km à l'équateur ; au milieu, l'un monte par « Nord », l'autre descend par « Sud ».
  const v = [['Commune', 0, 0.3, 200000], ['Nord', 0.3, 0.9, 12000], ['Sud', -0.3, 0.9, 9000], ['Fin', 0, 1.5, 90000], ['Longée', 0.06, 1.2, 30000]];
  const haut = [[0, 0], [0, 0.6], [0.3, 0.9], [0, 1.2], [0, 1.8]], bas = [[0, 0], [0, 0.6], [-0.3, 0.9], [0, 1.2], [0, 1.8]], droit = [[0, 0], [0, 1.8]];
  const p = [haut, bas, droit].map(x => villesProches(x, { villes: v }));
  const [a, b, c] = villesDistinctives(p);
  assert.ok(a.includes('Nord') && b.includes('Sud'), `${a} / ${b}`);
  assert.deepEqual(a, [...a].sort((x, y) => v.find(z => z[0] === x)[2] - v.find(z => z[0] === y)[2]), "dans l'ordre du parcours");
  assert.ok(c.includes('Commune') && !c.includes('Nord'), `${c}`);
  assert.deepEqual(villesDistinctives([p[0]], { max: 2 })[0].length, 2, 'seul : les plus grandes');
  assert.deepEqual(villesDistinctives([villesProches([[0, 0]], { villes: v })]), [[]]);
});

import { routesDistinctives } from '../villes.js';

test('routesDistinctives : aux mêmes villes, les routes qui changent ; sinon les plus longues', () => {
  const v = ['Riom', 'Libourne'];
  const a = { villes: v, refs: ['A89', 'A20', 'D941', 'D1089'], refsKm: { A89: 400, A20: 16, D941: 22, D1089: 42 } };
  const b = { villes: v, refs: ['A89', 'A20', 'D942', 'D2089'], refsKm: { A89: 440, A20: 16, D942: 11, D2089: 26, D941: 4 } };
  const c = { villes: ['Guéret'], refs: ['N7', 'A714', 'N141', 'D46', 'A20'], refsKm: { N7: 100, A714: 118, N141: 186, D46: 30, A20: 37 } };
  const [x, y, z] = routesDistinctives([a, b, c]);
  assert.ok(x[0] === 'A89' && x.includes('D941') && !y.includes('D941'), `${x} / ${y}`);
  assert.ok(y.some(r => ['D942', 'D2089'].includes(r)), `${y}`);
  assert.deepEqual(z, ['N7', 'A714', 'N141']);
  assert.deepEqual(routesDistinctives([{ villes: [], refs: [], refsKm: {} }]), [[]]);
});

test('villesEcart : loin de toute route trouvée, sans grand détour, espacées, les plus directes d\'abord', async () => {
  const { villesEcart } = await import('../villes.js');
  const a = { lat: 0, lon: 0 }, b = { lat: 0, lon: 3 }, routes = [{ pts: Array.from({ length: 3001 }, (_, i) => [0, i / 1000]) }];
  const villes = [['Sur la route', 0.05, 1.5, 90000], ['Loin', 0.6, 1.5, 90000], ['Directe', 0.3, 2, 20000], ['Voisine', 0.35, 2.1, 90000],
    ['Village', 0.3, 1, 5000], ['Détour', 1.5, 1.5, 90000], ['Près du départ', 0.15, 0.1, 90000]];
  assert.deepEqual(villesEcart(routes, a, b, { villes }).map(v => v.nom), ['Directe', 'Loin']);
  assert.deepEqual(villesEcart(routes, a, b, { villes, n: 1 }), [{ nom: 'Directe', lat: 0.3, lon: 2 }]);
  assert.deepEqual(villesEcart(routes, a, { lat: 0, lon: 0.3 }, { villes }), [], 'trajet court : aucune');
});
