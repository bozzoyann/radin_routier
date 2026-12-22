import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reseau, suites, ticketSuite, ticketsTrajet, transitsTrajet, coupesSuite, coupesTrajet, choisirCoupes, jumeauCoupe, lireBoucle, appuis, FORFAIT_COUPE, DETOUR_MAX } from '../tickets.js';
import { capDeg } from '../mixtes.js';
import { cost, DEF, encode } from '../cost.js';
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
  // Pas de ticket direct de A à C : la barrière B se paie (A → B, puis B → C).
  const sansAC = reseau(G, [[2, 50, 75, 1, 10, 15], [], [3, 30, 45], [], []]);
  assert.deepEqual(ticketSuite(pts, 0, 42, sansAC), { billets: [['A', 'B', 5, 7.5], ['B', 'C', 3, 4.5]], p1: 8, p2: 12 });
});

test('ticketSuite : au départ, la barrière franchie passe avant un échangeur voisin au même km (3.24.2)', () => {
  // Le tracé part de la barrière Gi ; l'échangeur M est à 330 m, au même km, sans prix vers la sortie (A20, Gignac et Martel).
  const G2 = [['M', 'A99', 45.003, 1.0, 'E'], ['Gi', 'A99', 45, 1.0, 'B'], ['S', 'A99', 45, 1.4, 'E']];
  const r2 = reseau(G2, [[], [2, 159, 246], []]);
  assert.deepEqual(ticketSuite(ligne(1.0, 1.4, 40), 0, 40, r2), { billets: [['Gi', 'S', 15.9, 24.6]], p1: 15.9, p2: 24.6 });
  // Échangeur franchi (à moins de 150 m) : il garde sa place, comme avant.
  const G3 = [['M', 'A99', 45.0005, 1.0, 'E'], ['Gi', 'A99', 45, 1.0, 'B'], ['S', 'A99', 45, 1.4, 'E']];
  const r3 = reseau(G3, [[2, 100, 150], [2, 159, 246], []]);
  assert.equal(ticketSuite(ligne(1.0, 1.4, 40), 0, 40, r3).billets[0][0], 'M');
});

test('ticketSuite : sortie juste après la fin du péage, essayée quand une barrière plus tôt n\'a pas de prix (3.24.2)', () => {
  // La carte arrête le péage 800 m avant la sortie C ; la barrière B, au milieu, n'a pas de prix depuis A (A42, Pont-d'Ain).
  const seulAC = reseau(G, [[3, 49, 73], [], [], [], []]);
  assert.deepEqual(ticketSuite(pts, 0, 40, seulAC), { billets: [['A', 'C', 4.9, 7.3]], p1: 4.9, p2: 7.3 });
});

test('ticketSuite : un seul ticket jusqu\'à la sortie, la barrière croisée n\'est pas payée (3.0.0)', () => {
  // La société vend A → C d'un seul ticket : la barrière B est sur une bretelle voisine du tracé.
  assert.deepEqual(ticketSuite(pts, 0, 42, res), { billets: [['A', 'C', 9.9, 15]], p1: 9.9, p2: 15 });
});

test('ticketSuite : prix sans rapport avec la longueur payante, rejeté (le tarif au km reste)', () => {
  assert.equal(ticketSuite(pts, 0, 42, reseau(G, [[3, 5, 8], [], [], [], []])), null);      // 0,50 € pour 33 km
  assert.equal(ticketSuite(pts, 0, 42, reseau(G, [[3, 250, 380], [], [], [], []])), null);  // 25 € pour 33 km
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

test('ticketSuite : ticket repris à une barrière et jamais payé, loin de la fin : inconnu (3.9.0)', () => {
  // A → B payé, puis la barrière E (début du réseau suivant), sans prix jusqu'à la sortie C, 9 km plus loin : le prix
  // du ticket pris à E manque (3.9.0 : l'A40 après l'A41 nord, 22 km, passait pour gratuite).
  const G2 = [...G.slice(0, 3), ['C', 'A99', 45, 1.4, 'E'], ['E', 'A99', 45, 1.3, 'B']];
  assert.equal(ticketSuite(pts, 0, 42, reseau(G2, [[2, 50, 75], [], [], [], []])), null);
  // E juste avant la fin du tronçon payant (moins de 2 km) : le ticket A → B suffit.
  const G3 = [...G.slice(0, 3), ['C', 'A99', 45, 1.4, 'E'], ['E', 'A99', 45, 1.395, 'B']];
  assert.deepEqual(ticketSuite(pts, 0, 42, reseau(G3, [[2, 50, 75], [], [], [], []])), { billets: [['A', 'B', 5, 7.5]], p1: 5, p2: 7.5 });
});

test('ticketSuite : sans prix jusqu\'à la sortie, le ticket se paie à la dernière barrière qui en a un (3.10.1)', () => {
  // A → K et A → F ont un prix, pas A → C : on paie à F (K est une barrière de bretelle voisine), puis F → C.
  // 3.10.1 : Paris → Annecy payait à la barrière de la bretelle de l'A38 (Pouilly), 2,20 € de moins que Fleury → Viry.
  const G4 = [['A', 'A99', 45, 1.0, 'E'], ['K', 'A99', 45, 1.15, 'B'], ['F', 'A99', 45, 1.3, 'B'], ['C', 'A99', 45, 1.4, 'E']];
  const r4 = reseau(G4, [[1, 50, 75, 2, 80, 120], [], [3, 20, 30], []]);
  assert.deepEqual(ticketSuite(pts, 0, 42, r4), { billets: [['A', 'F', 8, 12], ['F', 'C', 2, 3]], p1: 10, p2: 15 });
});

test('ticketSuite : gare à deux positions, échangeur puis barrière : la barrière compte (3.12.1)', () => {
  // X : échangeur à 1,20, barrière à 1,22, 15 km avant la fin du tronçon payant, sans gare au bout : X est la sortie.
  // 3.12.1 : Annecy → Lyon, la barrière de Saint-Quentin-Fallavier passait pour un échangeur (vu le premier).
  const G7 = [['A', 'A99', 45, 1.0, 'E'], ['X', 'A99', 45, 1.20, 'E', 45, 1.22, 'B']];
  assert.deepEqual(ticketSuite(pts, 0, 42, reseau(G7, [[1, 60, 90], []])), { billets: [['A', 'X', 6, 9]], p1: 6, p2: 9 });
});

test('ticketSuite : jusqu\'à 40 km payants après la dernière barrière payée (3.12.2)', () => {
  // A → barrière B (5 €), puis 39 km marqués payants sans gare : le prix de la barrière les couvre. À 47 km : inconnu.
  // 3.12.2 : Le Mans → Tours, 36 km d'A28 et d'A10 après la barrière de Saint-Christophe.
  const G8 = [['A', 'A99', 45, 1.0, 'E'], ['B', 'A99', 45, 1.1, 'B']], r8 = reseau(G8, [[1, 50, 75], []]);
  assert.deepEqual(ticketSuite(ligne(0.99, 1.59, 60), 1, 60, r8), { billets: [['A', 'B', 5, 7.5]], p1: 5, p2: 7.5 });
  assert.equal(ticketSuite(ligne(0.99, 1.7, 71), 1, 71, r8), null);
});

test('ticketSuite : entrée sans aucun prix, le ticket se prend à la première barrière (3.11.0)', () => {
  // A (gare d'une autre société, au début du tronçon payant) n'a de prix vers aucune gare : le ticket se prend à la
  // barrière F, 4 km plus loin. 3.11.0 : Rouen → Alençon partait de la gare de l'A13, que la grille de l'A28 ignore.
  const G5 = [['A', 'A99', 45, 1.0, 'E'], ['F', 'A99', 45, 1.05, 'B'], ['C', 'A99', 45, 1.4, 'E']];
  assert.deepEqual(ticketSuite(pts, 0, 42, reseau(G5, [[], [2, 50, 75], []])), { billets: [['F', 'C', 5, 7.5]], p1: 5, p2: 7.5 });
  // Barrière à plus de 40 km de l'entrée (APRES_BARRIERE_KM, en dernier recours depuis la 3.24.3 ; RESTE_KM, 30 km,
  // avant) : la route d'avant ne passe pas pour gratuite.
  const G6 = [['A', 'A99', 45, 0.5, 'E'], ['F', 'A99', 45, 1.05, 'B'], ['C', 'A99', 45, 1.4, 'E']];
  assert.equal(ticketSuite(ligne(0.5, 1.41, 91), 0, 91, reseau(G6, [[], [2, 50, 75], []])), null);
  // 35 km (Tours → Le Mans : 36 km marqués payants avant la barrière de Saint-Christophe) : le ticket s'y prend.
  const G7 = [['A', 'A99', 45, 0.6, 'E'], ['F', 'A99', 45, 1.05, 'B'], ['C', 'A99', 45, 1.4, 'E']];
  assert.deepEqual(ticketSuite(ligne(0.6, 1.41, 70), 0, 70, reseau(G7, [[], [2, 50, 75], []])).billets, [['F', 'C', 5, 7.5]]);
});

test('ticketSuite : entrée loin du début du tronçon payant, ou trop de route payante après le dernier paiement', () => {
  // 11 km payants avant A, échangeur frôlé : ce n'est pas l'entrée ; la barrière B l'est (3.0.0), sinon rien.
  const avant = ligne(0.86, 1.41, 55);
  assert.deepEqual(ticketSuite(avant, 0, 55, res), { billets: [['B', 'C', 3, 4.5]], p1: 3, p2: 4.5 });
  const sansBarriere = reseau(G.map(g => (g[0] === 'B' ? [...g.slice(0, 4), 'E'] : g)), T);
  assert.equal(ticketSuite(avant, 0, 55, sansBarriere), null);
  // À 6 km du début, l'échangeur est pris pour l'entrée (la carte marque parfois du payant avant la gare).
  assert.deepEqual(ticketSuite(ligne(0.92, 1.41, 49), 0, 49, sansBarriere).p1, 9.9);
  // Un échangeur frôlé à 9 km de la fin n'est pas la sortie : sans barrière près de la fin, rien.
  assert.equal(ticketSuite(ligne(0.99, 1.52, 53), 0, 53, sansBarriere), null);
  const ouvert = reseau(G, [[2, 50, 75], [], [], [], []]);
  const apres = ligne(0.99, 1.7, 71);   // 40 km payants après la barrière B, sortie C sans prix : inconnu
  assert.equal(ticketSuite(apres, 0, 71, ouvert), null);
});

test('suites : tronçons qui se suivent regroupés, un ouvrage coupe la suite', () => {
  const p = [{ i0: 0, i1: 10 }, { i0: 10, i1: 20 }, { i0: 25, i1: 30 }, { i0: 30, i1: 40 }];
  assert.deepEqual(suites(p), [[0, 1], [2, 3]]);
  assert.deepEqual(suites(p, new Set([1])), [[0], [2, 3]]);
});

test('suites : une courte route gratuite entre deux tronçons (bretelle) ne coupe pas la suite (3.4.0)', () => {
  // pts : un point tous les 0,79 km. Un pas d'écart (une bretelle) : même suite ; cinq pas (3,9 km) : deux suites.
  const p = [{ i0: 0, i1: 10 }, { i0: 11, i1: 20 }, { i0: 25, i1: 30 }];
  assert.deepEqual(suites(p, new Set(), pts), [[0, 1], [2]]);
  assert.deepEqual(suites(p), [[0], [1], [2]]);   // sans le tracé : comme avant
});

test('ticketSuite : barrière de sortie juste après la fin du tronçon payant (3.4.0)', () => {
  // La carte arrête le péage 0,8 km avant la barrière Z : elle reste la sortie. Un échangeur au même endroit, non.
  const GZ = [['A', 'A99', 45, 1.0, 'E'], ['Z', 'A99', 45, 1.4, 'B']], gz = reseau(GZ, [[1, 45, 68], []]);
  assert.deepEqual(ticketSuite(pts, 0, 40, gz), { billets: [['A', 'Z', 4.5, 6.8]], p1: 4.5, p2: 6.8 });
  assert.equal(ticketSuite(pts, 0, 37, gz), null);   // fin à 3,1 km de la barrière (plus de 2 km) : ignorée
});

test('ticketSuite : échangeur traversé juste après la fin du tronçon payant, en dernier recours (3.4.4)', () => {
  // La carte arrête le péage 0,8 km avant l'échangeur Z (comme à Troyes) : il devient la sortie. À 1,6 km, ou à 0,4 km
  // du tracé, non ; et une gare sur le tronçon passe avant lui.
  const GE = [['A', 'A99', 45, 1.0, 'E'], ['Z', 'A99', 45, 1.4, 'E']], ge = reseau(GE, [[1, 45, 68], []]);
  assert.deepEqual(ticketSuite(pts, 0, 40, ge), { billets: [['A', 'Z', 4.5, 6.8]], p1: 4.5, p2: 6.8 });
  assert.equal(ticketSuite(pts, 0, 39, ge), null);
  const GL = [['A', 'A99', 45, 1.0, 'E'], ['Z', 'A99', 45.004, 1.4, 'E']];
  assert.equal(ticketSuite(pts, 0, 40, reseau(GL, [[1, 45, 68], []])), null);
  const GY = [['A', 'A99', 45, 1.0, 'E'], ['Y', 'A99', 45, 1.38, 'E'], ['Z', 'A99', 45, 1.4, 'E']];
  assert.deepEqual(ticketSuite(pts, 0, 40, reseau(GY, [[1, 40, 60, 2, 45, 68], [], []])).billets, [['A', 'Y', 4, 6]]);
});

test('ticketSuite : barrières d\'un système ouvert, à prix fixe, faute de ticket de gare à gare (3.5.0)', () => {
  // Aucune entrée ni sortie dans la grille : la barrière B franchie coûte son prix fixe.
  assert.deepEqual(ticketSuite(pts, 0, 42, reseau(G, [[], [], [], [], []], [[2, 26, 42]])), { billets: [['B', 'B', 2.6, 4.2]], p1: 2.6, p2: 4.2 });
  // Un ticket de gare à gare passe avant (A → C vendu d'un seul ticket).
  assert.deepEqual(ticketSuite(pts, 0, 42, reseau(G, T, [[2, 26, 42]])).billets, [['A', 'C', 9.9, 15]]);
  // Prix sans rapport avec la longueur (0,50 € pour 33 km), échangeur (X) ou barrière loin du tracé : rien.
  assert.equal(ticketSuite(pts, 0, 42, reseau(G, [[], [], [], [], []], [[2, 5, 8]])), null);
  assert.equal(ticketSuite(pts, 0, 42, reseau(G, [[], [], [], [], []], [[1, 26, 42]])), null);
  assert.equal(ticketSuite(ligne(0.99, 1.15, 16), 0, 16, reseau(G, [[], [], [], [], []], [[2, 26, 42]])), null);
  // Barrière à 200 m du tracé (une bretelle voisine, pas la barrière) : rien (3.5.1).
  assert.equal(ticketSuite(pts, 0, 42, reseau([['B', 'A99', 45.0018, 1.2, 'B']], [[]], [[0, 26, 42]])), null);
  assert.equal(ticketSuite(pts, 0, 42, reseau([['B', 'A99', 45.001, 1.2, 'B']], [[]], [[0, 26, 42]])).p1, 2.6);
  // Deux barrières sur la même suite : la somme.
  const G2 = [['B1', 'A99', 45, 1.1, 'B'], ['B2', 'A99', 45, 1.3, 'B']];
  assert.deepEqual(ticketSuite(pts, 0, 42, reseau(G2, [[], []], [[0, 26, 44], [1, 26, 42]])), { billets: [['B1', 'B1', 2.6, 4.4], ['B2', 'B2', 2.6, 4.2]], p1: 5.2, p2: 8.6 });
});

test('ticketSuite : ticket puis barrière à prix fixe dans la même suite, la barrière à son prix (3.5.1)', () => {
  // A → K au ticket (5 €), puis la barrière F (3,50 €) ; la grille a aussi K → F (1,70 €, la sortie voisine) : ignoré.
  const G3 = [['A', 'A99', 45, 1.0, 'E'], ['K', 'A99', 45, 1.15, 'B'], ['F', 'A99', 45, 1.3, 'B'], ['C', 'A99', 45, 1.4, 'E']];
  const r3 = reseau(G3, [[1, 50, 75], [2, 17, 25], [], []], [[2, 35, 52]]);
  assert.deepEqual(ticketSuite(pts, 0, 42, r3), { billets: [['A', 'K', 5, 7.5], ['F', 'F', 3.5, 5.2]], p1: 8.5, p2: 12.7 });
  // Dans l'autre sens : la barrière d'abord, puis le ticket pris à K.
  const retour = pts.slice().reverse();
  assert.deepEqual(ticketSuite(retour, 0, 42, r3), { billets: [['F', 'F', 3.5, 5.2], ['K', 'A', 5, 7.5]], p1: 8.5, p2: 12.7 });
});

test('ticketSuite : bretelle à péage franchie au début ou à la fin d\'une suite (3.13.0)', () => {
  const vide = [[], [], [], [], []], court = ligne(0.99, 1.05, 6);   // 4,7 km payants
  const R = (lat, lon) => [['R', 11, 17, lat, lon]];
  // Seule : la bretelle à son prix ; cabine à 30 m du tracé (bretelle d'en face) ou au milieu d'une longue suite : rien.
  assert.deepEqual(ticketSuite(court, 0, 6, reseau(G, vide, [], R(45, 0.995))), { billets: [['R', 'R', 1.1, 1.7]], p1: 1.1, p2: 1.7 });
  assert.deepEqual(ticketSuite(court.slice().reverse(), 0, 6, reseau(G, vide, [], R(45, 0.995))).billets, [['R', 'R', 1.1, 1.7]]);
  assert.equal(ticketSuite(court, 0, 6, reseau(G, vide, [], R(45.0003, 0.995))), null);
  assert.equal(ticketSuite(pts, 0, 42, reseau(G, vide, [], R(45, 1.2))), null);
  // En plus du ticket de gare à gare (sortie C, bretelle 1,6 km après la fin, à 2,4 km de C : une autre place).
  const loin = ligne(0.99, 1.45, 46);
  assert.deepEqual(ticketSuite(loin, 0, 42, reseau(G, T, [], R(45, 1.43))).billets, [['A', 'C', 9.9, 15], ['R', 'R', 1.1, 1.7]]);
  // À moins d'1 km d'une gare des billets (même place) : une seule se paie.
  assert.deepEqual(ticketSuite(pts, 0, 42, reseau(G, T, [], R(45, 1.405))).billets, [['A', 'C', 9.9, 15]]);
  // Suite qui paie une barrière à prix fixe : la bretelle fait payer ceux qui ne la passent pas, rien de plus.
  assert.deepEqual(ticketSuite(pts, 0, 42, reseau(G, vide, [[2, 26, 42]], R(45, 0.995))).billets, [['B', 'B', 2.6, 4.2]]);
});

test('ticketSuite : bretelle sur la place même d\'une barrière à prix fixe, au début ou à la fin : elle la remplace (3.14.0)', () => {
  const vide = [[], [], [], [], []], R = [['R', 46, 69, 45, 1.2003]];   // cabine à 24 m de la barrière B
  const depart = ligne(1.2, 1.41, 21), r = reseau(G, vide, [[2, 86, 131]], R);
  assert.deepEqual(ticketSuite(depart, 0, 21, r), { billets: [['R', 'R', 4.6, 6.9]], p1: 4.6, p2: 6.9 });
  assert.deepEqual(ticketSuite(depart.slice().reverse(), 0, 21, r).billets, [['R', 'R', 4.6, 6.9]]);
  // Barrière au milieu du trajet : la bretelle n'est pas prise, la barrière se paie.
  assert.deepEqual(ticketSuite(pts, 0, 42, r).billets, [['B', 'B', 8.6, 13.1]]);
});

test('ticketSuite : point de bretelle (type R), franchi à 5 m au plus, entrée jusqu\'à 30 km du bout (3.15.0)', () => {
  // R : place à deux prix selon la bretelle ; A → C au ticket. R franchi à 10 km du début : l'entrée.
  const GR = [['R', 'A99', 45, 1.12, 'R'], ['C', 'A99', 45, 1.4, 'E']], r = reseau(GR, [[1, 40, 60], []]);
  assert.deepEqual(ticketSuite(pts, 0, 42, r).billets, [['R', 'C', 4, 6]]);
  // Bretelle d'en face, à 20 m du tracé : pas franchie, pas d'entrée.
  assert.equal(ticketSuite(pts, 0, 42, reseau([['R', 'A99', 45.00018, 1.12, 'R'], GR[1]], [[1, 40, 60], []])), null);
  // Barrière à prix fixe à 400 m du tracé, au bout : pas une borne ; la bretelle reste l'entrée.
  const GF = [['F', 'A99', 45.0036, 1.0, 'B'], ...GR];
  assert.deepEqual(ticketSuite(pts, 0, 42, reseau(GF, [[], [2, 40, 60], []], [[0, 60, 90]])).billets, [['R', 'C', 4, 6]]);
});

test('ticketSuite : entrée par une bretelle de la grille, sortie sans couple : le prix de la bretelle (3.15.0)', () => {
  // N : gare et bretelle (même nom, cabine sur le tracé) ; C : sortie sans couple depuis N.
  const GN = [['N', 'A99', 45, 0.995, 'E'], ['C', 'A99', 45, 1.4, 'E']], R = [['N', 17, 31, 45, 0.995]];
  assert.deepEqual(ticketSuite(pts, 0, 42, reseau(GN, [[], []], [], R)), { billets: [['N', 'N', 1.7, 3.1]], p1: 1.7, p2: 3.1 });
  // Une autre bretelle que l'entrée ou la sortie : la chaîne impossible reste sans prix.
  assert.equal(ticketSuite(pts, 0, 42, reseau(GN, [[], []], [], [['Z', 17, 31, 45, 0.995]])), null);
});

test('ticketSuite : barrière à prix fixe qui vend aussi des tickets (3.16.0)', () => {
  // A, barrière K, puis B : prix fixe 2,40 € sans ticket en main, et gare de ticket (A → B 12,50 €).
  const G4 = [['A', 'A99', 45, 1.0, 'E'], ['K', 'A99', 45, 1.1, 'B'], ['B', 'A99', 45, 1.24, 'B']], court = ligne(0.99, 1.25, 26);
  const r = (T, aussi = 1) => reseau(G4, T, [[2, 24, 39, ...(aussi ? [1] : [])]]);
  // Ticket en main jusqu'à B : il s'y paie, la barrière K est franchie avec lui.
  assert.deepEqual(ticketSuite(court, 0, 26, r([[1, 60, 90, 2, 125, 190], [], []])).billets, [['A', 'B', 12.5, 19]]);
  // Ticket payé à K (pas de prix jusqu'à B) : B à son prix fixe.
  assert.deepEqual(ticketSuite(court, 0, 26, r([[1, 60, 90], [], []])).billets, [['A', 'K', 6, 9], ['B', 'B', 2.4, 3.9]]);
  // Barrière à prix fixe ordinaire : son prix, même avec un couple jusqu'à elle (souvent celui de la sortie voisine).
  assert.deepEqual(ticketSuite(court, 0, 26, r([[2, 125, 190], [], []], 0)).billets, [['B', 'B', 2.4, 3.9]]);
  // Dans l'autre sens, départ de B : un ticket B → A ; sans prix, le prix fixe puis la barrière K.
  const retour = court.slice().reverse();
  assert.deepEqual(ticketSuite(retour, 0, 26, r([[1, 60, 90, 2, 125, 190], [], []])).billets, [['B', 'A', 12.5, 19]]);
  assert.deepEqual(ticketSuite(retour, 0, 26, r([[1, 60, 90], [], []])).billets, [['B', 'B', 2.4, 3.9], ['K', 'A', 6, 9]]);
});

test('ticketsTrajet et cost : les tronçons couverts par un ticket ne sont plus comptés au km', () => {
  const r = { km: 34, min: 20, hwKm: 33, routeKm: 1, villeKm: 0, tollKm: 33, pts, peages: [{ km: 16, i0: 0, i1: 21, ref: 'A99' }, { km: 17, i0: 21, i1: 42, ref: 'A99' }] };
  const sansAC = reseau(G, [[2, 50, 75, 1, 10, 15], [], [3, 30, 45], [], []]);
  const tickets = ticketsTrajet(r, sansAC);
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

// Ticket coupé (2.19.0) : réseau fermé inventé, entrée A, échangeurs X (à côté du tracé) et Y (traversé), sortie C.
// A → C 10 € ; coupe en X : 2 + 6 ; coupe en Y : 5 + 3 ; deux coupes : 2 + 1,50 + 3.
const GC = [['A', 'A99', 45, 1.0, 'E'], ['X', 'A99', 45.001, 1.1, 'E'], ['Y', 'A99', 45, 1.25, 'E'], ['C', 'A99', 45, 1.4, 'E']];
const TC = [[3, 100, 150, 1, 20, 30, 2, 50, 75], [3, 60, 90, 2, 15, 22], [3, 30, 45], []];
const resC = reseau(GC, TC);

test('coupesSuite : une coupe à chaque échangeur, deux coupes si elles font mieux que chacune seule', () => {
  const c = coupesSuite(pts, 0, 42, resC);
  assert.deepEqual(c.base, { billets: [['A', 'C', 10, 15]], p1: 10, p2: 15 });
  const vue = c.options.map(o => [o.coupes.map(x => GC[x.i][0]).join('+'), o.p1, o.gain]);
  assert.deepEqual(vue, [['X', 8, 2], ['Y', 8, 2], ['X+Y', 6.5, 3.5]]);
  assert.deepEqual(c.options[2].billets.map(b => b.slice(0, 3)), [['A', 'X', 2], ['X', 'Y', 1.5], ['Y', 'C', 3]]);
  assert.equal(c.options[0].coupes[0].cle, '1:2');   // gare X, cap est (2e huitième de tour)
  // Coupe sans prix jusqu'à la sortie : impossible.
  const sansXC = reseau(GC, [[3, 100, 150, 1, 20, 30, 2, 50, 75], [2, 15, 22], [3, 30, 45], []]);
  assert.deepEqual(coupesSuite(pts, 0, 42, sansXC).options.map(o => o.coupes.map(x => GC[x.i][0]).join('+')), ['Y', 'X+Y']);
});

test('coupesSuite : un ticket repris à une coupe ne s\'efface pas à une barrière à prix fixe (3.12.4)', () => {
  // A → K (barrière) 8 €, puis F, barrière à prix fixe (2 €), avant la sortie C. Coupe en M (A → M, 1 €) : aucun prix de
  // M à K, le ticket pris en M n'est payé nulle part ; F ne doit pas le faire disparaître (gain de 7 € inventé).
  // 3.12.4 : Grenoble → Mâcon, coupe à Moirans, 11,80 € de « gain » avec la barrière de Saint-Exupéry.
  const G9 = [['A', 'A99', 45, 1.0, 'E'], ['M', 'A99', 45, 1.1, 'E'], ['K', 'A99', 45, 1.25, 'B'], ['F', 'A99', 45, 1.32, 'B'], ['C', 'A99', 45, 1.4, 'E']];
  const r9 = reseau(G9, [[1, 10, 15, 2, 80, 120], [], [], [], []], [[3, 20, 30]]);
  const c = coupesSuite(pts, 0, 42, r9);
  assert.deepEqual(c.base.billets.map(b => b.slice(0, 3)), [['A', 'K', 8], ['F', 'F', 2]]);
  assert.deepEqual(c.options, []);
});

test('choisirCoupes : vérifier d\'abord les échangeurs retenus, puis les options dont tous le sont', () => {
  const r = { pts, peages: [{ km: 33, i0: 0, i1: 42, ref: 'A99' }] };
  const sc = coupesTrajet(r, resC);
  const p = [45.002, 1.1];
  // Rien de vérifié : X (le premier à valeur égale) et Y à vérifier.
  const a = choisirCoupes(sc, resC, () => undefined, 4);
  assert.deepEqual(a.aVerifier.map(c => GC[c.i][0]), ['X', 'Y']);
  assert.deepEqual(a.options, []);
  // Y refusé (demi-échangeur) : il reste la coupe en X, 2 min de détour + l'arrêt.
  const b = choisirCoupes(sc, resC, cle => (cle.startsWith('1:') ? { min: 2, km: 1, p } : null), 4);
  assert.deepEqual(b.aVerifier, []);
  assert.equal(b.options.length, 1);
  assert.deepEqual({ ...b.options[0], parSuite: undefined }, { n: 1, gain: 2, min: 2 + FORFAIT_COUPE, km: 1, parSuite: undefined, gares: [{ i: 1, nom: 'X', a: 'A99', p, min: 2, km: 1 }] });
  assert.deepEqual(b.options[0].parSuite[0].p1, 8);
  // Les deux vérifiés : une coupe (en X, la première) et deux coupes.
  const c = choisirCoupes(sc, resC, () => ({ min: 1, km: 0.5, p }), 4);
  assert.deepEqual(c.options.map(o => [o.n, o.gain, o.min]), [[1, 2, 1 + FORFAIT_COUPE], [2, 3.5, 2 * (1 + FORFAIT_COUPE)]]);
  // Un détour trop long pour ce qu'il rapporte (1 € toutes les 4 min) : rien.
  assert.deepEqual(choisirCoupes(sc, resC, () => ({ min: 15, km: 9, p }), 4).options, []);
  // Deux seuils (3.46.1) : ce que Max accepte (1 € toutes les 10 min) s'ajoute, sans doubler ce que le premier retient déjà.
  const lent = () => ({ min: 7, km: 4, p });
  assert.deepEqual(choisirCoupes(sc, resC, lent, 4).options, []);
  assert.deepEqual(choisirCoupes(sc, resC, lent, [4, 10]).options, choisirCoupes(sc, resC, lent, 10).options);
  assert.ok(choisirCoupes(sc, resC, lent, [4, 10]).options.length);
  assert.deepEqual(choisirCoupes(sc, resC, () => ({ min: 1, km: 0.5, p }), [4, 10]).options, c.options);
});

test('jumeauCoupe et cost : tickets coupés, détour en temps et en km', () => {
  const r = { id: 3, km: 34, min: 20, hwKm: 33, routeKm: 1, villeKm: 0, tollKm: 33, pts, peages: [{ km: 33, i0: 0, i1: 42, ref: 'A99' }] };
  r.tickets = ticketsTrajet(r, resC);
  near(cost(r, DEF).toll, 10);
  const o = choisirCoupes(coupesTrajet(r, resC), resC, () => ({ min: 1, km: 0.5, p: [45.002, 1.1] }), 4).options[1];
  const j = jumeauCoupe(r, o);
  near(cost(j, DEF).toll, 6.5);
  near(cost(j, { ...DEF, gabarit: 'fourgon' }).toll, 3 + 2.2 + 4.5);   // classe 2 : prix de la grille
  near(j.min, 20 + 2 * (1 + FORFAIT_COUPE));
  near(j.km, 35);
  near(j.routeKm, 2);
  assert.equal(j.src, r);
  assert.equal(j.id, undefined);
  assert.deepEqual(r.tickets[0].p1, 10);   // le trajet n'est pas touché
});

test('appuis et capDeg : 5 km avant et après l\'échangeur, sur la partie payante, avec le cap de la route', () => {
  near(capDeg(pts, 3), 90, 0.5);
  const [A, B] = appuis(pts, 20);
  near(A.lon, 1.19 - 0.07, 0.0001);   // 7 segments de 0,79 km : le premier point à 5 km ou plus
  near(B.lon, 1.20 + 0.07, 0.0001);
  assert.equal(A.heading, 90);
  const [A2] = appuis(pts, 20, 18);   // pas avant le début de la partie payante
  near(A2.lon, 1.17, 0.0001);
});

test('lireBoucle : sortie près de la gare, détour en minutes et km ; refusée sinon', () => {
  const g = [45.01, 1.2];
  const forme = [[45, 1.15], [45.005, 1.19], [45.01, 1.2], [45.005, 1.21], [45, 1.25]];
  const trajet = (man, time, length = 12, shape = forme) => ({ summary: { time, length }, legs: [{ shape: encode(shape), maneuvers: man }] });
  const direct = { summary: { time: 300, length: 10 } };
  const bonne = trajet([{ toll: true, length: 4, begin_shape_index: 0, end_shape_index: 1 }, { toll: false, length: 0.5, begin_shape_index: 1, end_shape_index: 3 }, { toll: true, length: 4, begin_shape_index: 3, end_shape_index: 4 }, { length: 0, begin_shape_index: 4, end_shape_index: 4 }], 540);
  const d = lireBoucle(bonne, direct, g);
  assert.deepEqual({ min: d.min, km: d.km }, { min: 4, km: 2 });
  assert.deepEqual(d.p, [45.01, 1.2]);
  assert.equal(d.sortie, undefined);   // pas de panneau dans la réponse : pas de numéro
  // Numéro de sortie (3.1.0) : la première bretelle de sortie (type 20 ou 21) et son panneau.
  const panneau = { type: 20, sign: { exit_number_elements: [{ text: '25' }], exit_toward_elements: [{ text: 'Ville' }] } };
  const avecSortie = trajet([bonne.legs[0].maneuvers[0], panneau, ...bonne.legs[0].maneuvers.slice(1), { type: 21, sign: { exit_number_elements: [{ text: '26' }] } }], 540);
  assert.equal(lireBoucle(avecSortie, direct, g).sortie, '25');
  // Jamais sortie du réseau payant, ou sortie loin de la gare (un autre échangeur) : refusée.
  assert.equal(lireBoucle(trajet([{ toll: true, length: 12, begin_shape_index: 0, end_shape_index: 4 }], 540), direct, g), null);
  assert.equal(lireBoucle(bonne, direct, [45.2, 1.2]), null);
  // Demi-échangeur : le détour dépasse DETOUR_MAX.
  assert.equal(lireBoucle({ ...bonne, summary: { time: 300 + (DETOUR_MAX + 1) * 60, length: 40 } }, direct, g), null);
  assert.equal(lireBoucle(null, direct, g), null);
});

test('méthode de calcul : le ticket coupé, avec les constantes de tickets.js', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const { MAX_COUPES } = await import('../tickets.js');
  assert.ok(html.includes(`plus ${FORFAIT_COUPE}&nbsp;min d'arrêt par coupe`), `forfait ${FORFAIT_COUPE} min absent de la méthode`);
  assert.ok(html.includes(`(au plus ${MAX_COUPES} coupes)`), `${MAX_COUPES} coupes au plus, absent de la méthode`);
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
  // 3.12.3 : une barrière à une seule ligne (« DORDIVES → Système Ouvert ») passe si son nom est connu d'avance.
  const l2 = [...l, { gare_entree: 'SEULE', gare_sortie: 'UN' }];
  assert.equal(repare(l2).perdus, 1);
  assert.equal(repare(l2, ['SEULE']).perdus, 0);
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
      assert.ok(['E', 'B', 'R'].includes(p[k + 2]));   // R : point de bretelle (3.15.0)
    }
  }
  let n = 0;
  for (const t of TICKETS) {
    assert.equal(t.length % 3, 0);
    for (let k = 0; k < t.length; k += 3) { n++; assert.ok(t[k] >= 0 && t[k] < GARES.length && t[k + 1] > 0 && t[k + 2] >= t[k + 1]); }
  }
  assert.ok(n > 20000);
});

test('A79 en flux libre : deux portiques d\'un même point de péage, prix « Transit » (3.23.0)', () => {
  const G = [['O', 'A79', 46, 3, 'B'], ['E', 'A79', 46, 3.1, 'B'], ['X', 'A79', 46, 3.5, 'B']];
  const res = reseau(G, [[], [], []], [[0, 4, 7], [1, 11, 17], [2, 19, 28]], [], [['P', 0, 1, 12, 20]]);
  // les deux portiques, dans deux suites (la carte coupe parfois le péage entre eux) : un seul billet « Transit »
  const out = transitsTrajet([{ billets: [['O', 'O', 0.4, 0.7]], p1: 0.4, p2: 0.7 }, { billets: [['E', 'E', 1.1, 1.7], ['X', 'X', 1.9, 2.8]], p1: 3, p2: 4.5 }], res);
  assert.deepEqual(out.map(x => x.billets.map(b => b[0])), [['P'], ['X']]);
  assert.equal(out.reduce((s, x) => s + x.p1, 0).toFixed(2), '3.10');
  // un seul portique : son prix
  const seul = transitsTrajet([{ billets: [['E', 'E', 1.1, 1.7]], p1: 1.1, p2: 1.7 }], res);
  assert.equal(seul[0].p1, 1.1);
});
