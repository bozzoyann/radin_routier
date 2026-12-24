// Carnet et tirelire (carnet.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lireCarnet, noterDepart, aConfirmer, repondre, noterReel, gain, tirelire, comparer, calage } from '../carnet.js';

const H = 3600e3, T = (id, t, plus = {}) => ({ id, t, de: 'Toulouse', a: 'Lyon', km: 500, min: 300, eur: 65.4, litres: 30, peage: 0, prix: 2, rapide: { eur: 92.2, min: 270 }, veh: { id: 'v' }, ...plus });
test('départ : le même trajet repris remplace le précédent, sauf confirmé ou plus vieux', () => {
  let l = noterDepart([], T('a', 0)); l = noterDepart(l, T('b', 2 * H)); assert.deepEqual(l.map(x => x.id), ['b']);
  l = noterDepart(l, T('c', 20 * H)); assert.deepEqual(l.map(x => x.id), ['c', 'b']); l = repondre(l, 'c', true); l = noterDepart(l, T('d', 21 * H)); assert.deepEqual(l.map(x => x.id), ['d', 'c', 'b']);
  assert.equal(noterDepart(l, T('e', 21 * H, { a: 'Pau' })).length, 4);
});
test('à confirmer : une fois arrivé, pendant deux semaines, le dernier d\'abord', () => {
  const l = [T('a', 0), T('b', 10 * H)];
  assert.equal(aConfirmer(l, 1 * H), null); assert.equal(aConfirmer(l, 4 * H).id, 'a'); assert.equal(aConfirmer(l, 14 * H).id, 'b'); assert.equal(aConfirmer(l, 20 * 24 * H), null);
  assert.equal(aConfirmer(repondre(l, 'b', false), 14 * H).id, 'a'); assert.equal(aConfirmer(repondre(l, 'b', true), 14 * H).id, 'a');
});
test('tirelire : les euros affichés, sur les trajets faits seulement', () => {
  const l = [T('a', 0, { fait: true }), T('b', 1, { fait: true, eur: 92.2, min: 270 }), T('c', 2), T('d', 3, { fait: true, eur: 99 })];
  assert.equal(gain(l[0]), 27); assert.equal(gain(l[3]), 0); assert.deepEqual(tirelire(l), { n: 3, eur: 27, min: 60, km: 1500 }); assert.deepEqual(tirelire([]), { n: 0, eur: 0, min: 0, km: 0 });
});
test('prévu et réel : le coût suit la conso et le péage relevés', () => {
  const [x] = noterReel([T('a', 0)], 'a', { min: 320, conso: 5, peage: 4.5 }), { prevu, reel } = comparer(x);
  assert.ok(x.fait); assert.equal(prevu.conso, 6); assert.equal(reel.min, 320); assert.ok(Math.abs(reel.eur - (65.4 - 10 + 4.5)) < 1e-9);
  assert.ok(Math.abs(comparer({ ...x, pro: true }).reel.eur - 55.4) < 1e-9);   // voyage pro : péage remboursé, hors du coût
  assert.deepEqual(comparer(T('b', 0)).reel, comparer(T('b', 0)).prevu); assert.equal(comparer({ ...x, reel: { min: null, conso: NaN } }).reel.min, 300);
});
test('calage : un vrai écart, pas une faute de frappe', () => {
  const x = T('a', 0); assert.ok(Math.abs(calage(x, 5.4) - 0.9) < 1e-9); assert.equal(calage(x, 6.1), null); assert.equal(calage(x, 54), null); assert.equal(calage(x), null); assert.equal(calage(x, NaN), null);
});
test('carnet abîmé : ignoré', () => { assert.deepEqual(lireCarnet({}), []); assert.equal(lireCarnet([T('a', 0), {}, null, T('b', 'x'), T('c', 0, { rapide: null }), T('d', 0, { km: 0 })]).length, 1); });
