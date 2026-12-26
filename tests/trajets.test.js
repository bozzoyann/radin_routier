// Trajets favoris et récents (trajets.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { noterTrajet, basculerFavori, aProposer, lieuxRecents, lireTrajets, nomCourt, cleTrajet, trouver, ICI, MAX_TRAJETS, departConnu, noterDepartConnu, lireDeparts, MAX_DEPARTS } from '../trajets.js';

const L = { t: { name: 'Toulouse (Haute-Garonne)', lat: 43.6045, lon: 1.444 }, l: { name: 'Lyon (Rhône)', lat: 45.7578, lon: 4.832 }, p: { name: 'Pau', lat: 43.2951, lon: -0.3708 }, n: { name: 'Nîmes', lat: 43.8367, lon: 4.3601 }, ici: { name: ICI, lat: 44, lon: 1 } };
const va = l => l.map(t => `${nomCourt(t.from.name)}>${nomCourt(t.to.name)}`);
test('récents : le dernier cherché en tête, une fois chacun ; un favori le reste', () => {
  let l = noterTrajet([], L.t, L.l, 1); l = noterTrajet(l, L.p, L.n, 2); l = noterTrajet(l, { ...L.t, lat: 43.60451 }, L.l, 3);
  assert.deepEqual(va(l), ['Toulouse>Lyon', 'Pau>Nîmes']); assert.equal(l[0].t, 3);
  l = basculerFavori(l, L.t, L.l); assert.ok(trouver(l, L.t, L.l).fav); l = noterTrajet(l, L.t, L.l, 4); assert.ok(l[0].fav); l = basculerFavori(l, L.t, L.l); assert.ok(!l[0].fav);
  assert.ok(basculerFavori([], L.t, L.l)[0].fav);   // jamais cherché : épinglé quand même
});
test('« Ma position » : un seul trajet, où qu\'on soit', () => {
  const l = noterTrajet(noterTrajet([], L.ici, L.l, 1), { ...L.ici, lat: 47 }, L.l, 2);
  assert.equal(l.length, 1); assert.equal(cleTrajet(l[0]).split('>')[0], 'ici');
});
test('proposés : favoris d\'abord et toujours à la même place, sans le trajet déjà saisi', () => {
  let l = []; for (const [a, b, t] of [['t', 'l', 1], ['p', 'n', 2], ['l', 't', 3], ['n', 'p', 4]]) l = noterTrajet(l, L[a], L[b], t);
  assert.deepEqual(va(aProposer(l)), ['Nîmes>Pau', 'Lyon>Toulouse']); assert.deepEqual(va(aProposer(l, { from: L.n, to: L.p })), ['Lyon>Toulouse', 'Pau>Nîmes']);
  l = basculerFavori(l, L.t, L.l); assert.deepEqual(va(aProposer(l)), ['Toulouse>Lyon', 'Nîmes>Pau']);
  l = basculerFavori(basculerFavori(l, L.p, L.n), L.l, L.t); assert.deepEqual(va(aProposer(l)), ['Toulouse>Lyon', 'Pau>Nîmes', 'Lyon>Toulouse', 'Nîmes>Pau']);
  assert.deepEqual(aProposer([]), []);
});
test('liste pleine : les plus vieux partent, pas les favoris', () => {
  let l = basculerFavori([], L.t, L.l, 0);
  for (let i = 1; i <= 40; i++) l = noterTrajet(l, L.t, { name: `V${i}`, lat: 44 + i / 10, lon: 2 }, i);
  assert.equal(l.length, MAX_TRAJETS); assert.ok(trouver(l, L.t, L.l)); assert.equal(l[0].to.name, 'V40');
});
test('lieux récents : filtrés par le début d\'un mot, accents ignorés', () => {
  const l = noterTrajet(noterTrajet(noterTrajet([], L.t, L.l, 1), L.p, L.n, 2), L.ici, L.l, 3), noms = (...a) => lieuxRecents(l, ...a).map(x => nomCourt(x.name));
  assert.deepEqual(noms(), ['Lyon', 'Nîmes', 'Pau', 'Toulouse']); assert.deepEqual(noms('ni'), ['Nîmes']); assert.deepEqual(noms('ouse'), []);
  assert.deepEqual(noms('', { sauf: [L.l.name], n: 2 }), ['Nîmes', 'Pau']);
});
test('liste abîmée : ignorée', () => { assert.deepEqual(lireTrajets('x'), []); assert.deepEqual(lireTrajets([null, {}, { from: L.t }, { from: L.t, to: { name: 'x', lat: null, lon: 2 } }]), []); assert.equal(lireTrajets([{ from: L.t, to: L.l }]).length, 1); });
test('« Ma position » tout près d\'un départ connu : le même point, pour que les réponses gardées servent (3.78.0)', () => {
  const ici = { name: ICI, lat: 43.6, lon: 1.44, t: 9 }, loin = L.l, l = noterDepartConnu([], ici, loin), a = m => ({ ...ici, lat: +(43.6 + m / 111200).toFixed(5), t: 10 });
  assert.deepEqual(departConnu(l, a(900), loin), { ...ici, t: 10 }, 'grand trajet : à 1 km près');
  assert.deepEqual(departConnu(l, a(1100), loin), a(1100));
  const pres = { name: 'Albi', lat: 43.7, lon: 1.6 };   // 17 km : à 340 m près
  assert.equal(departConnu(l, a(300), pres).lat, 43.6); assert.equal(departConnu(l, a(400), pres).lat, a(400).lat);
  const voisin = { name: 'x', lat: 43.62, lon: 1.44 };   // 2 km : 150 m
  assert.equal(departConnu(l, a(120), voisin).lat, 43.6); assert.equal(departConnu(l, a(200), voisin).lat, a(200).lat);
  // Deux départs proches : celui qui a déjà servi pour ce trajet passe avant le plus proche.
  const deux = noterDepartConnu(l, a(300), pres);
  assert.equal(departConnu(deux, a(290), loin).lat, 43.6); assert.equal(departConnu(deux, a(290), pres).lat, a(300).lat);
});
test('départs connus : sans doublon, vingt au plus, liste abîmée ignorée', () => {
  let l = []; for (let i = 0; i < 30; i++) l = noterDepartConnu(l, { lat: 44 + i, lon: 2 }, L.l);
  assert.equal(l.length, MAX_DEPARTS); assert.equal(l[0].lat, 73); assert.equal(noterDepartConnu(l, l[3], L.l).length, MAX_DEPARTS);
  assert.deepEqual(lireDeparts('x'), []); assert.deepEqual(lireDeparts([null, {}, { lat: null, lon: 1 }, { lat: 1, lon: 2 }]), [{ lat: 1, lon: 2 }]);
});
