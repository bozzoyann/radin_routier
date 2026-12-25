import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLatLon, routeUrl, route, geocode, PROFILES, VALHALLA, lireTrajet } from '../routing.js';

test('parseLatLon : coordonnées saisies à la main', () => {
  assert.deepEqual(parseLatLon(' 43.6, 1.44 '), { lat: 43.6, lon: 1.44, name: '43.6, 1.44' });
  assert.deepEqual(parseLatLon('45.76;4.84'), { lat: 45.76, lon: 4.84, name: '45.76;4.84' });
  assert.equal(parseLatLon('Lyon'), null);
  assert.equal(parseLatLon('95, 10'), null); // latitude impossible
});

test('routeUrl : requête GET Valhalla complète', () => {
  const u = routeUrl({ lat: 1, lon: 2 }, { lat: 3, lon: 4 }, PROFILES[0]);
  assert.ok(u.startsWith(VALHALLA));
  const req = JSON.parse(decodeURIComponent(u.slice(VALHALLA.length)));
  assert.deepEqual(req.locations, [{ lat: 1, lon: 2 }, { lat: 3, lon: 4 }]);
  assert.equal(req.units, 'kilometers');
  assert.equal(req.alternates, 2);
});

test('PROFILES : 10 réglages distincts', () => {
  assert.equal(PROFILES.length, 10);
  assert.equal(new Set(PROFILES.map(p => JSON.stringify(p.auto))).size, 10);
});

const fakeFetch = (status, body) => async () => ({ ok: status < 400, status, json: async () => { if (body === undefined) throw new Error('pas JSON'); return body; } });

test('route : trajet principal et variantes', async () => {
  const t = await route({}, {}, PROFILES[0], fakeFetch(200, { trip: { id: 1 }, alternates: [{ trip: { id: 2 } }] }));
  assert.deepEqual(t, [{ id: 1 }, { id: 2 }]);
});

test('route : serveur saturé ou en erreur', async () => {
  await assert.rejects(route({}, {}, PROFILES[0], fakeFetch(429)), /saturé/);
  await assert.rejects(route({}, {}, PROFILES[0], fakeFetch(400, { error: 'No path could be found' })), /No path/);
});

test('geocode : premier résultat Photon avec département', async () => {
  const g = await geocode('Lyon', fakeFetch(200, { features: [{ geometry: { coordinates: [4.83, 45.76] }, properties: { name: 'Lyon', postcode: '69001' } }] }));
  assert.deepEqual(g, { lat: 45.76, lon: 4.83, name: 'Lyon (69)', detail: '69001' });
  await assert.rejects(geocode('Zzz', fakeFetch(200, { features: [] })), /introuvable/);
});

import { suggest, lieu } from '../routing.js';

test('lieu : nom court, département et précision', () => {
  const f = (properties) => ({ geometry: { coordinates: [4.8, 45.7] }, properties });
  assert.deepEqual(lieu(f({ name: 'Lyon', postcode: '69001', city: 'Lyon', country: 'France' })), { lat: 45.7, lon: 4.8, name: 'Lyon (69)', detail: '69001' });
  assert.equal(lieu(f({ housenumber: '12', street: 'Rue Neuve', city: 'Lyon' })).name, '12 Rue Neuve, Lyon');
  assert.equal(lieu(f({ name: 'Genève', country: 'Suisse' })).detail, 'Suisse');
});

test('suggest : pas de requête avant 3 lettres ni pour des coordonnées', async () => {
  let appels = 0; const ff = async () => { appels++; return { ok: true, json: async () => ({ features: [] }) }; };
  assert.deepEqual(await suggest('Ly', { fetchFn: ff }), []);
  assert.deepEqual(await suggest('45.7, 4.8', { fetchFn: ff }), []);
  assert.equal(appels, 0);
});

test('suggest : doublons retirés, 5 au plus', async () => {
  const feat = (name, postcode) => ({ geometry: { coordinates: [0, 0] }, properties: { name, postcode } });
  const features = [feat('Lyon', '69001'), feat('Lyon', '69001'), ...['a', 'b', 'c', 'd', 'e'].map(n => feat(n, '75001'))];
  const s = await suggest('Lyon', { fetchFn: async () => ({ ok: true, json: async () => ({ features }) }) });
  assert.equal(s.length, 5);
  assert.deepEqual(s.map(x => x.name), ['Lyon (69)', 'a (75)', 'b (75)', 'c (75)', 'd (75)']);
});

test('lieu : département retrouvé sans code postal (ville entière)', () => {
  const f = (properties) => ({ geometry: { coordinates: [0, 0] }, properties });
  assert.equal(lieu(f({ name: 'Brest', county: 'Finistère', country: 'France' })).name, 'Brest (29)');
  assert.equal(lieu(f({ name: 'Dijon', county: "Côte-d'Or", country: 'France' })).name, 'Dijon (21)');
  assert.equal(lieu(f({ name: 'Paris', state: 'Paris', country: 'France' })).name, 'Paris (75)');
  assert.equal(lieu(f({ name: 'Nulle-part', country: 'France' })).name, 'Nulle-part');
  assert.equal(lieu(f({ name: 'Genève', postcode: '1201', country: 'Suisse' })).name, 'Genève'); // pas de faux département
});

test('liens de partage déjà envoyés : relus', () => {
  assert.deepEqual(lireTrajet('?de=Place+du+Capitole%2C+Toulouse&dep=43.6045%2C1.4442&a=Lyon&temps=60'), { de: { nom: 'Place du Capitole, Toulouse', lat: 43.6045, lon: 1.4442 }, a: { nom: 'Lyon' }, limite: 60 });
  assert.deepEqual(lireTrajet('?de=Rouen&a=Paris&temps=inf'), { de: { nom: 'Rouen' }, a: { nom: 'Paris' }, limite: Infinity });
  assert.deepEqual(lireTrajet('?de=Rouen&a=Paris&dep=n%27importe+quoi'), { de: { nom: 'Rouen' }, a: { nom: 'Paris' }, limite: null });
  assert.deepEqual(lireTrajet('?de=Rouen&a=Paris&temps=abc').limite, null);
  assert.equal(lireTrajet('?de=Rouen'), null);
  assert.equal(lireTrajet(''), null);
});

test('lienMaps : départ, 9 points de passage au plus, péages évités si le trajet n\'en a pas', async () => {
  const { lienMaps } = await import('../routing.js');
  const de = [43.6045, 1.44463], a = [45.75783, 4.83196], p = [[43.9, 2.1], [44.5, 3.3], [45.3, 4.2], [45.5, 4.5]];
  const u = new URL(lienMaps({ de, a, passages: p }));
  assert.equal(u.origin + u.pathname, 'https://www.google.com/maps/dir/');
  assert.equal(u.searchParams.get('api'), '1');
  assert.equal(u.searchParams.get('origin'), '43.60450,1.44463');
  assert.equal(u.searchParams.get('destination'), '45.75783,4.83196');
  assert.equal(u.searchParams.get('waypoints').split('|').length, 4);
  assert.equal(new URL(lienMaps({ de, a, passages: [...p, ...p, ...p] })).searchParams.get('waypoints').split('|').length, 9);
  assert.equal(u.searchParams.get('avoid'), null);
  // « Ma position » : pas de départ (Maps part du téléphone) ; trajet sans péage : avoid=tolls.
  const v = new URL(lienMaps({ de: null, a, passages: p.slice(0, 1), sansPeage: true }));
  assert.equal(v.searchParams.has('origin'), false);
  assert.equal(v.searchParams.get('avoid'), 'tolls');
  assert.equal(v.searchParams.get('waypoints'), '43.90000,2.10000');
});

import { fetchDelai } from '../routing.js';
test('fetchDelai : une requête sans réponse est abandonnée après le délai', async () => {
  const vrai = globalThis.fetch;
  // Serveur figé : la réponse ne vient jamais, seule l'annulation termine la requête.
  globalThis.fetch = (url, { signal }) => new Promise((ok, ko) => signal.addEventListener('abort', () => ko(signal.reason)));
  try {
    await assert.rejects(fetchDelai(30)('https://exemple.invalid/'), e => e.name === 'TimeoutError');
    // Un signal fourni par l'appelant (suggestions annulées à la frappe) est gardé tel quel.
    const c = new AbortController(), p = fetchDelai(10000)('https://exemple.invalid/', { signal: c.signal });
    c.abort(); await assert.rejects(p, e => e.name === 'AbortError');
  } finally { globalThis.fetch = vrai; }
});

// Le module se souvient d'une panne de Photon : un module neuf par cas.
let neufs = 0;
const neuf = () => import(`../routing.js?neuf=${++neufs}`);
test('lieu : la commune est dans le nom, deux lieux-dits du même nom ne se confondent plus (3.59.0)', () => {
  const l = (name, city, postcode, country = 'France') => lieu({ geometry: { coordinates: [4, 45] }, properties: { name, city, postcode, country } });
  assert.equal(l('Le Moulin', 'Cluny', '71250').name, 'Le Moulin, Cluny (71)');
  assert.notEqual(l('Le Moulin', 'Cluny', '71250').name, l('Le Moulin', 'Tournus', '71700').name);
  assert.equal(l('Le Moulin', 'Cluny', '71250').detail, '71250');
  assert.equal(l('Dijon-Ville', 'Dijon', '21000').name, 'Dijon-Ville (21)', 'pas deux fois la commune');
  assert.equal(l('Route de Cluny', 'Cluny', '71250').name, 'Route de Cluny, Cluny (71)', 'cette route existe aussi ailleurs');
  assert.equal(l('Rue du Rhône', 'Genève', '1204', 'Suisse').name, 'Rue du Rhône, Genève');
});

test('adresses : le secours prend le relais quand Photon ne répond pas', async () => {
  const secours = { features: [{ geometry: { coordinates: [4.83, 45.76] }, properties: { name: 'Lyon', city: 'Lyon', postcode: '69001', type: 'municipality' } }] };
  const reponse = o => ({ ok: true, json: async () => o });
  for (const panne of [async () => ({ ok: false }), async () => { throw new TypeError('réseau'); }]) {
    const { geocode, suggest } = await neuf(), vues = [], ff = async url => { vues.push(new URL(url).hostname); return url.includes('photon') ? panne() : reponse(secours); };
    assert.equal((await geocode('Lyon', ff)).name, 'Lyon (69)');
    assert.equal((await suggest('Lyon', { fetchFn: ff }))[0].name, 'Lyon (69)');
    assert.deepEqual(vues, ['photon.komoot.io', 'data.geopf.fr', 'data.geopf.fr'], 'en panne, Photon n\'est plus attendu (3.58.2)');
  }
  const { geocode, suggest } = await neuf();
  // Les deux en panne : un message clair. Un lieu inconnu de Photon n'appelle pas le secours.
  await assert.rejects((await neuf()).geocode('Lyon', async () => ({ ok: false })), /indisponible/);
  let n = 0;
  await assert.rejects(geocode('Zzz', async () => { n++; return reponse({ features: [] }); }), /introuvable/);
  assert.equal(n, 1);
  // Frappe annulée : pas de seconde demande.
  const c = new AbortController(); c.abort(); n = 0;
  await assert.rejects(suggest('Lyon', { signal: c.signal, fetchFn: async () => { n++; throw new DOMException('annulée', 'AbortError'); } }));
  assert.equal(n, 1);
});

test('adresses : Photon muet, le secours répond en moins de 3 s, puis tout de suite (3.58.2)', async () => {
  const { geocode } = await neuf(), f = (name, postcode) => ({ geometry: { coordinates: [5, 45] }, properties: { name, city: name, postcode } }), ok = l => ({ ok: true, json: async () => ({ features: l }) });
  const muet = async url => (url.includes('photon') ? new Promise(() => {}) : ok([f('Lyon', '69001')])), t = Date.now();
  assert.equal((await geocode('Lyon', muet)).name, 'Lyon (69)');
  assert.ok(Date.now() - t < 3000);
  const t2 = Date.now(); await geocode('Lyon', muet); assert.ok(Date.now() - t2 < 300, 'la seconde adresse n\'attend plus');
  // À l'étranger, le secours n'est sûr de rien : Photon, même lent ou endormi, garde le dernier mot.
  const lent = async url => { if (!url.includes('photon')) return ok([f('Saint-Maximin', '83470')]); await new Promise(r => setTimeout(r, 1800)); return ok([f('Barcelone', '08001')]); };
  assert.match((await geocode('Barcelone', lent)).name, /^Barcelone/);
  assert.match((await (await neuf()).geocode('Barcelone', lent)).name, /^Barcelone/);
});

test('adresses, secours : une commune qui n\'est pas écrite dans la demande n\'est jamais prise pour l\'arrivée', async () => {
  const f = (city, postcode, name = city) => ({ geometry: { coordinates: [5, 45] }, properties: { city, postcode, name, score: 0.95 } });
  const ff = (...l) => async url => (url.includes('photon') ? { ok: false } : { ok: true, json: async () => ({ features: l }) });
  await assert.rejects(geocode('Barcelone', ff(f('Saint-Maximin-la-Sainte-Baume', '83470', 'Barcelone'))), /lieu incertain/);
  await assert.rejects(geocode('Rome', ff(f('Rom', '79120'))), /lieu incertain/);
  assert.equal((await geocode('St Etienne', ff(f('Saint-Étienne', '42000')))).name, 'Saint-Étienne (42)');
  assert.equal((await geocode('10 rue de la Paix 75002', ff(f('Paris', '75002', '10 Rue de la Paix')))).lat, 45);
  assert.equal((await geocode('Gare de Dijon', ff(f('Beaune', '21200', 'Rue de la Gare'), f('Dijon', '21000', 'Gare')))).name, 'Gare, Dijon (21)', 'le premier dont la commune est écrite');
  await assert.rejects(geocode('Zzzz', ff()), /lieu introuvable/);
});
