// Cache des réponses des serveurs le temps de l'onglet (garde.js) : clé, réponses gardées, erreurs, espacement.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { garde, cleRequete, viderGarde, compterGarde, vieille, VIEUX_MS } from '../garde.js';

// Faux serveur : compte les appels, répond `reponses[i]` (statut, texte).
function faux(reponses) {
  const f = async (url, opts) => { f.appels.push({ url, opts }); const [s, t] = reponses[f.appels.length - 1] ?? [200, 'ok']; return new Response(t, { status: s }); };
  f.appels = [];
  return f;
}
// Faux magasin (IndexedDB de l'onglet) : une Map.
const magasinMap = (m = new Map()) => ({ m, lire: async k => m.get(k), ecrire: async (k, v) => { m.set(k, v); } });

test('clé : méthode, adresse et corps, sans les en-têtes', () => {
  assert.equal(cleRequete('https://a/b'), 'GET https://a/b');
  assert.equal(cleRequete('https://a/b', { method: 'post', body: '{"x":1}', headers: { 'TomTom-Api-Key': 'secret' } }), 'POST https://a/b\n{"x":1}');
  assert.notEqual(cleRequete('https://a', { method: 'POST', body: '1' }), cleRequete('https://a', { method: 'POST', body: '2' }));
});

test('une réponse réussie revient du cache, sans second appel', async () => {
  const f = faux([[200, '{"n":1}']]), g = garde(f, { magasin: null });
  const r1 = await g('https://a'), r2 = await g('https://a');
  assert.equal(f.appels.length, 1);
  assert.deepEqual(await r1.json(), { n: 1 });
  assert.deepEqual(await r2.json(), { n: 1 });
  assert.ok(r2.ok);
  assert.ok(+r2.headers.get('x-garde-heure') > 0);
});

test('une erreur n\'est pas gardée : on redemande', async () => {
  const f = faux([[429, 'quota'], [200, 'ok']]), g = garde(f, { magasin: null });
  assert.equal((await g('https://a')).status, 429);
  assert.equal(await (await g('https://a')).text(), 'ok');
  assert.equal(f.appels.length, 2);
});

test('page rechargée : une nouvelle garde relit le magasin de l\'onglet', async () => {
  const mag = magasinMap();
  await garde(faux([[200, 'trajet']]), { magasin: mag })('https://v', { method: 'POST', body: 'x' });
  const f2 = faux([]), r = await garde(f2, { magasin: mag })('https://v', { method: 'POST', body: 'x' });
  assert.equal(await r.text(), 'trajet');
  assert.equal(f2.appels.length, 0);
});

test('magasin qui ne répond pas : la requête part quand même, et n\'attend qu\'une fois (3.58.2)', async () => {
  const f = faux([]), g = garde(f, { magasin: { lire: () => new Promise(() => {}), ecrire: async () => {} } }), t = Date.now();
  assert.equal(await (await g('https://a')).text(), 'ok');
  const t2 = Date.now(); assert.ok(t2 - t < 2500);
  await g('https://b'); assert.ok(Date.now() - t2 < 300);
});

test('ménage : seules les autres sessions, ouvertes il y a plus de 12 h, sont effacées', () => {
  const t = Date.now(), s = h => `${(t - h).toString(36)}-abc123`;
  assert.equal(vieille(s(VIEUX_MS + 1000), s(0), t), true); assert.equal(vieille(s(3600e3), s(0), t), false);
  assert.equal(vieille(s(VIEUX_MS * 2), s(VIEUX_MS * 2), t), false, 'jamais la nôtre'); assert.equal(vieille('-', s(0), t), true);
});

test('espacement : seules les vraies requêtes attendent', async () => {
  let t = 0; const attentes = [];
  const g = garde(faux([]), { delai: 1100, magasin: null, maintenant: () => t, attendre: async ms => { attentes.push(ms); t += ms; } });
  await g('https://1');            // première : pas d'attente
  await g('https://1');            // gardée : pas d'attente
  t += 100; await g('https://2');  // vraie : attend le reste des 1,1 s
  assert.deepEqual(attentes, [1000]);
});

test('espacement : compté de départ à départ, pas depuis la fin de la réponse', async () => {
  let t = 0; const departs = [];
  const lent = async () => { departs.push(t); t += departs.length === 2 ? 3000 : 400; return new Response('ok'); };   // la deuxième réponse est lente
  const g = garde(lent, { delai: 1100, magasin: null, maintenant: () => t, attendre: async ms => { t += ms; } });
  for (const u of ['https://1', 'https://2', 'https://3']) await g(u);
  assert.deepEqual(departs, [0, 1100, 4100]);   // jamais deux à la fois : la troisième part dès la fin de la deuxième
});

test('serveur saturé (429) : la requête suivante attend plus longtemps', async () => {
  let t = 0; const attentes = [];
  const g = garde(faux([[429, 'trop']]), { delai: 1100, recul: 10000, magasin: null, maintenant: () => t, attendre: async ms => { attentes.push(ms); t += ms; } });
  await g('https://1'); await g('https://2');
  assert.deepEqual(attentes, [10000]);
});

test('viderGarde : mémoire et magasin vidés, la requête suivante repart au serveur', async () => {
  const mag = { ...magasinMap(), vider: async () => { mag.m.clear(); } };
  const f = faux([[200, 'a'], [200, 'b']]), g = garde(f, { magasin: mag });
  assert.equal(await (await g('https://v')).text(), 'a');
  await viderGarde(mag);
  assert.equal(mag.m.size, 0);
  assert.equal(await (await g('https://v')).text(), 'b');
});

test('compterGarde : nombre de réponses du magasin, null sans magasin', async () => {
  const mag = { ...magasinMap(), compter: async () => mag.m.size };
  const g = garde(faux([[200, 'a'], [200, 'b']]), { magasin: mag });
  await g('https://v/1'); await g('https://v/2');
  assert.equal(await compterGarde(mag), 2);
  assert.equal(await compterGarde(null), null);
});

test('réponse trop vieille : redemandée, en mémoire comme dans le magasin (3.67.0)', async () => {
  let t = 1000; const mag = magasinMap(), f = faux([[200, 'matin'], [200, 'soir'], [200, 'nuit']]);
  const ouvrir = () => garde(f, { magasin: mag, vie: 900, maintenant: () => t }), g = ouvrir();
  assert.equal(await (await g('https://t')).text(), 'matin');
  t += 900; assert.equal(await (await g('https://t')).text(), 'matin', 'encore bonne');
  t += 1; assert.equal(await (await g('https://t')).text(), 'soir');
  t += 901; assert.equal(await (await ouvrir()('https://t')).text(), 'nuit', 'page rechargée : le magasin non plus');
  assert.equal(f.appels.length, 3);
});

test('la vie d\'une réponse peut dépendre de l\'adresse', async () => {
  let t = 0; const f = faux([]), g = garde(f, { magasin: null, vie: u => (u.includes('vif') ? 10 : 1000), maintenant: () => t });
  await g('https://vif'); await g('https://lent'); t = 500; await g('https://vif'); await g('https://lent');
  assert.deepEqual(f.appels.map(a => a.url), ['https://vif', 'https://lent', 'https://vif']);
});

test('réponses communes à toutes les sessions : le magasin le sait', async () => {
  const vus = [], mag = { lire: async (k, commun) => { vus.push(['lire', commun]); }, ecrire: async (k, v, commun) => { vus.push(['ecrire', commun]); } };
  await garde(faux([]), { magasin: mag, commun: true })('https://v'); await garde(faux([]), { magasin: mag })('https://t');
  assert.deepEqual(vus, [['lire', true], ['ecrire', true], ['lire', false], ['ecrire', false]]);
});

test('espacement : trois requêtes lancées ensemble partent l\'une après l\'autre', async () => {
  const departs = []; let t = 0, file = [];
  const g = garde(async u => { departs.push([u, t]); return new Response('ok'); }, { delai: 300, magasin: null, maintenant: () => t, attendre: ms => new Promise(r => { file.push([t + ms, r]); }) });
  const tout = Promise.all(['a', 'b', 'c'].map(u => g(u)));
  while (file.length || departs.length < 3) { await new Promise(r => setImmediate(r)); file.sort((x, y) => x[0] - y[0]); const n = file.shift(); if (n) { t = n[0]; n[1](); } }
  await tout;
  assert.deepEqual(departs, [['a', 0], ['b', 300], ['c', 600]]);
});

test('stockage interdit par le navigateur : les réponses arrivent quand même', async () => {
  const interdit = { configurable: true, get() { throw new Error('SecurityError'); } };
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: { getItem: () => null, setItem() {} } });
  Object.defineProperty(globalThis, 'indexedDB', interdit);
  try {
    const neuf = await import('../garde.js?interdit');   // module neuf : son magasin n'est pas encore ouvert
    let n = 0; const f = neuf.garde(async () => { n++; return new Response('{"ok":1}', { status: 200 }); });
    assert.deepEqual(await (await f('https://x/1')).json(), { ok: 1 }); assert.deepEqual(await (await f('https://x/1')).json(), { ok: 1 });
    assert.equal(n, 1, 'gardée en mémoire');
    await neuf.viderGarde(); assert.equal(await neuf.compterGarde(), null);
  } finally { delete globalThis.indexedDB; delete globalThis.sessionStorage; }
});
