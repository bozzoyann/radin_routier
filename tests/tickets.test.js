import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reseau, suites, ticketSuite, ticketsTrajet } from '../tickets.js';
import { cost, DEF } from '../cost.js';
import { GARES, TICKETS, GARES_ANNEE } from '../gares-data.js';
import { norm, nomGare, repare, wgs84 } from '../outils/gares.mjs';

const near = (a, b, eps = 0.01) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);

// Réseau inventé, sur une ligne droite (latitude 45) : entrée A, échangeur X à côté du tracé, barrière B, sortie C,
// gare D au loin. Prix en dixièmes d'euro, classe 1 puis classe 2.
const G = [
  ['A', 'A99', 45, 1.0, 'E'],
  ['X', 'A99', 45.001, 1.1, 'E'],
  ['B', 'A99', 45, 1.2, 'B'],
  ['C', 'A99', 45, 1.4, 'E'],
  ['D', 'A99', 45.5, 1.2, 'E']
];
const T = [[2, 50, 75, 3, 99, 150, 1, 10, 15], [], [3, 30, 45], [], []];   // A→B 5 €, A→C 9,90 €, A→X 1 € ; B→C 3 €
const res = reseau(G, T);
const ligne = (lon0, lon1, n) => Array.from({ length: n + 1 }, (_, k) => [45, lon0 + (lon1 - lon0) * k / n]);
const pts = ligne(0.99, 1.41, 42);   // un point tous les 0,01°, A à l'indice 1, C à l'indice 41

test('reseau : prix dans les deux sens, positions', () => {
  assert.deepEqual(res.prix(0, 2), [5, 7.5]);
  assert.deepEqual(res.prix(2, 0), [5, 7.5]);   // grille donnée dans un seul sens
  assert.equal(res.prix(0, 4), null);
  assert.equal(res.positions.length, 5);
});

test('ticketSuite : entrée, barrière traversée, sortie ; l\'échangeur voisin du tracé est ignoré', () => {
  assert.deepEqual(ticketSuite(pts, 0, 42, res), { billets: [['A', 'B', 5, 7.5], ['B', 'C', 3, 4.5]], p1: 8, p2: 12 });
});

test('ticketSuite : barrière sans prix depuis l\'entrée, le ticket va jusqu\'à la sortie', () => {
  const sansAB = reseau(G, [[3, 99, 150], [], [3, 30, 45], [], []]);
  assert.deepEqual(ticketSuite(pts, 0, 42, sansAB), { billets: [['A', 'C', 9.9, 15]], p1: 9.9, p2: 15 });
});

test('ticketSuite : sortie sans prix, ou une seule gare traversée : rien (le tarif au km reste)', () => {
  const sansSortie = reseau(G, [[1, 10, 15], [], [], [], []]);
  assert.equal(ticketSuite(pts, 0, 42, sansSortie), null);
  assert.equal(ticketSuite(ligne(0.99, 1.05, 6), 0, 6, res), null);
});

test('ticketSuite : la sortie après une barrière payée peut être hors grille (système ouvert)', () => {
  const ouvert = reseau(G, [[2, 50, 75], [], [], [], []]);   // A→B seulement, C sans prix
  assert.deepEqual(ticketSuite(pts, 0, 42, ouvert), { billets: [['A', 'B', 5, 7.5]], p1: 5, p2: 7.5 });
});

test('ticketSuite : barrière payée, le ticket suivant part de la barrière d\'après', () => {
  // A → B (fin de réseau), puis E (barrière, début du réseau suivant) → C ; pas de prix de B à E.
  const G2 = [...G.slice(0, 3), ['C', 'A99', 45, 1.4, 'E'], ['E', 'A99', 45, 1.3, 'B']];
  const r2 = reseau(G2, [[2, 50, 75], [], [], [], [3, 20, 30]]);
  assert.deepEqual(ticketSuite(pts, 0, 42, r2), { billets: [['A', 'B', 5, 7.5], ['E', 'C', 2, 3]], p1: 7, p2: 10.5 });
});

test('ticketSuite : entrée loin du début du tronçon payant, ou trop de route payante après le dernier paiement', () => {
  const avant = ligne(0.9, 1.41, 51);   // 8 km payants avant A (un échangeur) : entrée douteuse
  assert.equal(ticketSuite(avant, 0, 51, res), null);
  const ouvert = reseau(G, [[2, 50, 75], [], [], [], []]);
  const apres = ligne(0.99, 1.7, 71);   // 40 km payants après la barrière B, sortie C sans prix : inconnu
  assert.equal(ticketSuite(apres, 0, 71, ouvert), null);
});

test('suites : tronçons qui se suivent regroupés, un ouvrage coupe la suite', () => {
  const p = [{ i0: 0, i1: 10 }, { i0: 10, i1: 20 }, { i0: 25, i1: 30 }, { i0: 30, i1: 40 }];
  assert.deepEqual(suites(p), [[0, 1], [2, 3]]);
  assert.deepEqual(suites(p, new Set([1])), [[0], [2, 3]]);
});

test('ticketsTrajet et cost : les tronçons couverts par un ticket ne sont plus comptés au km', () => {
  const r = { km: 34, min: 20, hwKm: 33, routeKm: 1, villeKm: 0, tollKm: 33, pts, peages: [{ km: 16, i0: 0, i1: 21, ref: 'A99' }, { km: 17, i0: 21, i1: 42, ref: 'A99' }] };
  const tickets = ticketsTrajet(r, res);
  assert.deepEqual(tickets, [{ troncons: [0, 1], billets: [['A', 'B', 5, 7.5], ['B', 'C', 3, 4.5]], p1: 8, p2: 12 }]);
  near(cost(r, DEF).toll, 33 * DEF.peage);                       // sans ticket : tarif au km
  const c = cost({ ...r, tickets }, DEF);
  near(c.toll, 8);
  assert.equal(c.tickets, 1);
  assert.equal(c.kmMoyen, 0);
  near(cost({ ...r, tickets }, { ...DEF, gabarit: 'fourgon' }).toll, 12);   // classe 2 : prix de la grille
  // Un tronçon payant de plus, hors ticket : au km, signalé (kmMoyen).
  const r2 = { ...r, tollKm: 43, peages: [...r.peages, { km: 10, i0: 42, i1: 42, ref: null }] };
  const c2 = cost({ ...r2, tickets }, DEF);
  near(c2.toll, 8 + 10 * DEF.peage);
  near(c2.kmMoyen, 10);
});

test('outils/gares.mjs : noms comparables, nom du référentiel sans le sens', () => {
  assert.equal(norm('ST JEAN-DE-LUZ'), norm('Saint Jean de Luz'));
  assert.equal(norm('BELLEVILLE S/SAONE'), norm('Belleville sur Saône'));
  assert.equal(nomGare('Gace 1'), 'Gace');
  assert.equal(nomGare('Thenon vers Brives'), 'Thenon');
});

test('outils/gares.mjs : nom d\'entrée coupé au premier espace (grille APRR), recollé entre deux noms connus', () => {
  const l = [];
  for (let k = 0; k < 5; k++) l.push({ gare_entree: 'UN', gare_sortie: 'VAL NORD' }, { gare_entree: 'UN', gare_sortie: 'DEUX' }, { gare_entree: 'DEUX', gare_sortie: 'UN' });
  for (let k = 0; k < 5; k++) l.push({ gare_entree: 'DEUX', gare_sortie: 'VAL NORD' });
  l.push({ gare_entree: 'VAL', gare_sortie: 'NORD UN' });
  const { lignes, perdus } = repare(l);
  assert.equal(perdus, 0);
  assert.deepEqual(lignes.at(-1), { gare_entree: 'VAL NORD', gare_sortie: 'UN' });
});

test('outils/gares.mjs : Lambert 93 → degrés', () => {
  const [lat, lon] = wgs84(700000, 6600000);
  near(lat, 46.5, 0.001);
  near(lon, 3, 0.001);
});

test('gares-data.js : grilles cohérentes', () => {
  assert.ok(GARES_ANNEE >= 2026);
  assert.ok(GARES.length > 300);
  assert.equal(TICKETS.length, GARES.length);
  for (const [nom, a, ...p] of GARES) {
    assert.ok(nom && /^A\d+$/.test(a));
    assert.equal(p.length % 3, 0);
    for (let k = 0; k < p.length; k += 3) {
      assert.ok(p[k] > 41 && p[k] < 51.5 && p[k + 1] > -5.5 && p[k + 1] < 9.8, `${nom} hors de France`);
      assert.ok(p[k + 2] === 'E' || p[k + 2] === 'B');
    }
  }
  let n = 0;
  for (const t of TICKETS) {
    assert.equal(t.length % 3, 0);
    for (let k = 0; k < t.length; k += 3) { n++; assert.ok(t[k] >= 0 && t[k] < GARES.length && t[k + 1] > 0 && t[k + 2] >= t[k + 1]); }
  }
  assert.ok(n > 20000);
});
