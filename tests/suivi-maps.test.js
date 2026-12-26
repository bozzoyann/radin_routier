// Étapes du lien Maps (suivi-maps.js) : ajoutées là où le GPS quitte la route, et seulement là.
import test from 'node:test';
import assert from 'node:assert/strict';
import { completer, ecart, enOrdre, urlGps, lireGps, ETAPES_MAX } from '../suivi-maps.js';
import { encode } from '../cost.js';
import { pointsDePassage, horsBouts, dkm } from '../mixtes.js';

// La route à suivre va vers l'est par trois bosses ; le GPS, lui, va tout droit, sauf vers une étape posée sur une bosse.
const X = Array.from({ length: 601 }, (_, i) => i / 200);   // longitudes 0 à 3
const bosse = x => (x % 1 > 0.2 && x % 1 < 0.8 ? 0.1 : 0);
const route = X.map(x => [45 + bosse(x), x]);
const gpsPar = etapes => X.map(x => [45 + (etapes.some(p => p[0] > 45 && Math.floor(p[1]) === Math.floor(x)) ? bosse(x) : 0), x]);

test('ecart : ce que le GPS ne suit pas, et le milieu du plus long morceau', () => {
  const { hors, p } = ecart(route, gpsPar([]));
  assert.ok(hors > 130 && hors < 145, `${hors}`);
  assert.ok(p[0] === 45.1 && Math.abs((p[1] % 1) - 0.5) < 0.02);
  assert.deepEqual(ecart(route, route), { hors: 0, p: null });
});

test('completer : une étape par écart, dans l\'ordre, puis plus rien', async () => {
  let n = 0;
  const l = await completer(route, [[45.1, 1.5]], async e => { n++; return gpsPar(e); });
  assert.equal(n, 3); assert.equal(l.length, 3);
  assert.deepEqual(l.map(p => Math.floor(p[1])), [0, 1, 2]);
  assert.equal(ecart(route, gpsPar(l)).hors, 0);
});

test('completer : route déjà suivie, une seule question et les mêmes étapes', async () => {
  let n = 0; const e = [route[100]];
  assert.equal(await completer(route, e, async () => { n++; return route; }), e); assert.equal(n, 1);
});

test('completer : sans réponse, une étape qui n\'aide pas ou un GPS têtu, on s\'arrête', async () => {
  const e = [route[100]];
  assert.equal(await completer(route, e, async () => null), e);
  let n = 0; assert.equal(await completer(route, e, async () => { n++; return gpsPar([]); }), e); assert.equal(n, 3);
  // Une étape qui fait faire demi-tour (60 km de plus) n'est pas gardée.
  const detour = [...route, [45, 3.8], [45, 3]];
  assert.equal(await completer(route, e, async l => (l.length > 1 ? detour : gpsPar([[45.1, 0.5], [45.1, 1.5]]))), e);
  const plein = Array.from({ length: ETAPES_MAX }, (_, i) => route[60 * (i + 1)]);
  assert.equal((await completer(route, plein, async () => gpsPar([]))).length, ETAPES_MAX);
});

test('enOrdre, urlGps, lireGps', () => {
  assert.deepEqual(enOrdre([route[500], route[10], route[250]], route), [route[10], route[250], route[500]]);
  const u = new URL(urlGps([[45, 1], [45.1, 2]], { sansPeage: true, sansBac: true }));
  assert.ok(u.pathname.endsWith('/45.00000,1.00000:45.10000,2.00000/json')); assert.deepEqual(u.searchParams.getAll('avoid'), ['tollRoads', 'ferries']);
  assert.equal(new URL(urlGps([[45, 1], [45.1, 2]])).searchParams.has('avoid'), false);
  assert.equal(lireGps(null), null); assert.equal(lireGps({ routes: [{ legs: [] }] }), null);
  assert.deepEqual(lireGps({ routes: [{ legs: [{ points: [{ latitude: 1, longitude: 2 }, { latitude: 3, longitude: 4 }] }] }] }), [[1, 2], [3, 4]]);
  const p = [[45, 1], [45.5, 1.5]];
  assert.deepEqual(lireGps({ routes: [{ legs: [{ encodedPolyline: encode(p), encodedPolylinePrecision: 6 }] }] }), p);
});

test('près du départ et de l\'arrivée, le GPS choisit ses rues : ni écart, ni étape', () => {
  // Une autre rue dans les quatre derniers km : rien à corriger. La même à 20 km de l'arrivée : une étape.
  const autre = (a, b) => X.map(x => [45 + bosse(x) + (x > a && x < b ? 0.03 : 0), x]);
  assert.equal(ecart(route, autre(2.95, 2.999)).hors, 0); assert.ok(ecart(route, autre(2.7, 2.75)).hors > 2);
  const p = pointsDePassage(autre(2.95, 2.999), route), fin = route.at(-1);
  assert.ok(p.every(q => dkm(q, fin) > 8));
  // Court trajet : un dixième de sa longueur seulement.
  const court = route.slice(0, 41), libre = horsBouts(court);
  assert.equal(libre(court[1]), false); assert.equal(libre(court[8]), true);
});

test('completer : une étape gênante se déplace si le GPS suit aussi bien, et n\'est jamais retirée (3.98.0)', async () => {
  const milieu = k => [45.1, k + 0.5], deux = [0.4, 0.5].map(x => [45.1, x]), ailleurs = [45.1, 0.65], demandes = [];
  const suivre = l => { demandes.push(l.length); return Promise.resolve(gpsPar(l)); }, tout = [...deux, milieu(1), milieu(2)];
  const vers = (p, q) => ({ gene: x => x === p, poser: x => (x === p ? q : x) });
  // Seule sur son détour, ou à deux : elle passe à l'endroit dégagé, le nombre d'étapes ne change pas.
  assert.deepEqual(await completer(route, tout.slice(1), suivre, vers(deux[1], ailleurs)), [ailleurs, milieu(1), milieu(2)]);
  assert.deepEqual(await completer(route, tout, suivre, vers(deux[0], ailleurs)), [deux[1], ailleurs, milieu(1), milieu(2)]);
  // Aucun endroit dégagé : elle reste, même si le GPS suivrait sans elle.
  assert.deepEqual(await completer(route, tout, suivre, { gene: p => p === deux[0] }), tout);
  // Le seul endroit dégagé ne retient plus la route : elle reste.
  assert.deepEqual(await completer(route, tout.slice(1), suivre, vers(deux[1], [45, 1.02])), tout.slice(1));
  // Rien de gênant : une seule question. Sans réponse : les étapes ne changent pas.
  demandes.length = 0; await completer(route, tout, suivre); assert.deepEqual(demandes, [4]);
  assert.deepEqual(await completer(route, tout, async () => null, { gene: () => true }), tout);
});
