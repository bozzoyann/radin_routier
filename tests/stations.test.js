// Le plein le moins cher sur la route (stations.js), sans réseau : un trajet droit vers l'est, au 45e parallèle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boites, urlStations, lireStations, stationsUtiles, passagesAvec, gainPlein, valentLeDetour, autour, nomVille, PLEIN_L } from '../stations.js';
import { detourPar } from '../routing.js';

const KM = 1 / (111.2 * Math.cos(45 * Math.PI / 180)), pts = Array.from({ length: 1001 }, (_, i) => [45, i * 0.2 * KM]);   // 200 km, un point tous les 200 m
const st = (id, km, nord, prix, plus = {}) => ({ id, ville: `V${id}`, adresse: '', auto: false, h24: true, prix, p: [45 + nord / 111.2, km * KM], ...plus });
test('boîtes : tout le trajet dedans, quarante au plus', () => {
  const b = boites(pts); assert.ok(b.length >= 15 && b.length <= 41);
  for (const [la, lo] of pts) assert.ok(b.some(([s, o, n, e]) => la >= s && la <= n && lo >= o && lo <= e));
  const long = Array.from({ length: 3000 }, (_, i) => [43 + i * 0.003, 2]); assert.ok(boites(long).length <= 41);
});
test('adresse : carburant, prix récents, zones ; rien pour l\'électrique', () => {
  const u = decodeURIComponent(urlStations('Gazole', pts).replace(/\+/g, ' '));
  assert.match(u, /exports\/json\?/); assert.match(u, /gazole_prix as p/); assert.match(u, /gazole_maj >= now\(days=-4\)/); assert.match(u, /in_bbox\(geom,44\.964,/);
  assert.equal(urlStations('Électrique', pts), null); assert.ok(urlStations('SP95-E10', pts).length < 4000);
});
test('lecture : sans prix ou sans place, ignorée ; noms remis en forme', () => {
  const l = lireStations([{ id: 1, ville: 'SAINT-JEAN-DE-LUZ', adresse: '12 RUE DU PORT', pop: 'R', h: 'Oui', p: 1.8, geom: { lat: 43, lon: -1 } }, { id: 2, p: null, geom: { lat: 1, lon: 1 } }, { id: 3, p: 1.7 }, null]);
  assert.equal(l.length, 1); assert.equal(l[0].ville, 'Saint-Jean-de-Luz'); assert.equal(l[0].adresse, '12 Rue du Port'); assert.ok(l[0].h24 && !l[0].auto);
  assert.deepEqual(lireStations({ error_code: 'x' }), []); assert.equal(nomVille("L'Union"), "L'Union"); assert.equal(nomVille("l'isle-d'abeau"), "L'Isle-d'Abeau");
});
test('stations utiles : gain net du détour, espacées, dans l\'ordre de la route', () => {
  const l = [st(1, 100, 0.5, 1.7), st(2, 103, 0.2, 1.71), st(3, 160, 0.3, 1.75), st(4, 30, 0.1, 1.8), st(5, 60, 5, 1.5), st(6, 120, 0.1, 1.95)];
  const u = stationsUtiles({ pts }, l, { prixRef: 1.95, kmCout: 0.2 });
  assert.deepEqual(u.map(s => s.id), [4, 1, 3]);   // 2 : trop près de 1 ; 5 : à 5 km ; 6 : aucun gain
  const s1 = u.find(s => s.id === 1); assert.ok(Math.abs(s1.gain - (PLEIN_L * 0.25 - 0.5 * 2.8 * 0.2)) < 0.05); assert.ok(Math.abs(s1.km - 100) < 0.5);
});
test('écartées : sur l\'autoroute ou à côté, sans automate ; près du départ, un détour plus long passe', () => {
  const r = { pts, hw: [{ i0: 200, i1: 800 }] };   // autoroute du km 40 au km 160
  const l = [st(1, 100, 0.5, 1.6), st(2, 20, 0.5, 1.7), st(3, 180, 0.2, 1.7, { h24: false }), st(4, 170, 0.2, 1.6, { auto: true }), st(5, 1, 3.2, 1.65)];
  assert.deepEqual(stationsUtiles(r, l, { prixRef: 1.95 }).map(s => s.id), [5]);   // 2 est à moins de 24 km de 5, qui rapporte plus
  assert.deepEqual(stationsUtiles(r, l.slice(0, 4), { prixRef: 1.95 }).map(s => s.id), [2]);
  assert.deepEqual(stationsUtiles(r, l, { prixRef: 1.6 }), []);
});
test('Maps : la station prend la place du point le plus proche', () => {
  const p = [pts[150], pts[500], pts[850]], s = { p: [45.004, 110 * KM], km: 110 };
  assert.deepEqual(passagesAvec(pts, p, s), [pts[150], s.p, pts[850]]); assert.deepEqual(passagesAvec(pts, p.slice(0, 1), s), [pts[150], s.p]);
  assert.deepEqual(passagesAvec(pts, p, null), p); assert.deepEqual(passagesAvec(pts, [], { p: pts[10], km: 2 }), [pts[10]]);
});
test('détour : mesuré entre 3 km avant et 3 km après, dès le départ si la station en est proche', () => {
  const km = p => p[1] / KM, [a, b] = autour(pts, 100); assert.ok(Math.abs(km(a) - 97) < 0.3 && Math.abs(km(b) - 103) < 0.3);
  assert.deepEqual(autour(pts, 1)[0], pts[0]); assert.ok(Math.abs(km(autour(pts, 1)[1]) - 6) < 0.3); assert.deepEqual(autour(pts, 199)[1], pts.at(-1));
  assert.ok(Math.abs(gainPlein({ prix: 1.7 }, 5, { prixRef: 1.95, kmCout: 0.2 }) - 9) < 1e-9);
});
test('détour : aller et retour par la station, moins la route directe ; jamais négatif ; null si le serveur ne sait pas', async () => {
  const rep = (sas, sb, ab) => async url => { const q = JSON.parse(decodeURIComponent(url.split('json=')[1])); assert.equal(q.sources[1].search_filter.min_road_class, 'residential'); assert.equal(q.targets.length, 2);
    return new Response(JSON.stringify({ sources_to_targets: [[sas, ab], [{ time: 0, distance: 0 }, sb]] })); };
  const x = (time, distance) => ({ time, distance }), d = await detourPar(pts[0], pts[9], pts[5], rep(x(200, 3.4), x(220, 3.1), x(240, 6)));
  assert.equal(d.min, 3); assert.ok(Math.abs(d.km - 0.5) < 1e-9);
  assert.deepEqual(await detourPar(pts[0], pts[9], pts[5], rep(x(100, 3), x(100, 2.9), x(240, 6))), { km: 0, min: 0 });
  assert.equal(await detourPar(pts[0], pts[9], pts[5], rep(x(null, null), x(1, 1), x(1, 1))), null);
  assert.equal(await detourPar(pts[0], pts[9], pts[5], async () => new Response('', { status: 503 })), null);
  assert.equal(await detourPar(pts[0], pts[9], pts[5], async () => { throw new TypeError('coupure'); }), null);
});
test('une station ne se montre que si elle vaut son détour, au seuil de radinerie choisi', () => {
  const l = [{ id: 1, prix: 1.9 }, { id: 2, prix: 1.9 }, { id: 3, prix: 1.8 }, { id: 4, prix: 1.8 }, { id: 5, prix: 1.8 }], d = new Map([[1, { km: 4, min: 12 }], [2, { km: 0, min: 0 }], [3, { km: 1, min: 5 }], [4, null]]), prix = { prixRef: 1.95, kmCout: 0.2 };
  assert.deepEqual(valentLeDetour(l, d, { ...prix, seuil: 4 }).map(s => s.id), [2, 3]);   // 1 : 12 min pour 1,20 € ; 4 et 5 : détour inconnu
  assert.deepEqual(valentLeDetour(l, d, { ...prix, seuil: 0.5 }).map(s => s.id), [2]); assert.deepEqual(valentLeDetour(l, d, { ...prix, seuil: 10 }).map(s => s.id), [1, 2, 3]);
  assert.equal(valentLeDetour(l, d, { ...prix, seuil: 4 })[1].min, 5);
});
test('candidates : à gain égal ou presque, celle du bord de la route ; trop de minutes pour le gain, écartée d\'avance', () => {
  const l = [st(1, 100, 1.2, 1.7), st(2, 103, 0.05, 1.71), st(3, 160, 1.4, 1.91)];
  assert.deepEqual(stationsUtiles({ pts }, l, { prixRef: 1.95, seuil: 4 }).map(s => s.id), [2]); assert.deepEqual(stationsUtiles({ pts }, l, { prixRef: 1.95 }).map(s => s.id), [2, 3]);
});
