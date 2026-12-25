// Démarrer quand le réseau est faible (3.67.5) : le service worker réessaie, la page se relance ou le dit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lire = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
/** Ce que le service worker répond quand le serveur donne, dans l'ordre, ces réponses (un nombre : le code ; null : coupure). */
async function parLeSW(suite) {
  const ecoute = {}, vus = []; let rep;
  const self = { addEventListener: (n, f) => { ecoute[n] = f; }, location: { origin: 'https://exemple.fr' } };
  const fetch = async q => { vus.push(q.url); const x = suite[vus.length - 1]; if (x === null) throw new TypeError('coupure'); return { status: x }; };
  new Function('self', 'fetch', 'Request', 'setTimeout', lire('sw.js'))(self, fetch, class { constructor(url, o) { Object.assign(this, { url }, o); } }, f => f());
  ecoute.fetch({ request: { url: 'https://exemple.fr/cost.js', method: 'GET' }, respondWith: p => { rep = p; } });
  return { status: await rep.then(r => r.status, () => 'coupure'), essais: vus.length };
}
test('service worker : un second essai si le serveur est occupé ou le réseau coupé, jamais plus', async () => {
  assert.deepEqual(await parLeSW([200]), { status: 200, essais: 1 }); assert.deepEqual(await parLeSW([404]), { status: 404, essais: 1 });
  assert.deepEqual(await parLeSW([503, 200]), { status: 200, essais: 2 }); assert.deepEqual(await parLeSW([null, 200]), { status: 200, essais: 2 });
  assert.deepEqual(await parLeSW([503, 503]), { status: 503, essais: 2 }); assert.deepEqual(await parLeSW([null, null]), { status: 'coupure', essais: 2 });
});
test('chaque fichier dont l\'appli a besoin pour démarrer prévient quand il manque', () => {
  const page = lire('index.html');
  for (const [b] of page.matchAll(/<(?:script[^>]* src|link rel="stylesheet")[^>]*>/g)) assert.ok(b.includes('onerror="manque()"'), b);
  assert.ok(page.indexOf('function manque()') < page.indexOf('onerror="manque()"'));
});
