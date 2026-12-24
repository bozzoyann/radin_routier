// Moteur de recherche (recherche.js) : ordre des étapes, doublons écartés avant l'assemblage, échecs, plan d'exploration.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recherche } from '../recherche.js';
import { encode } from '../cost.js';
import { PROFILES, LIBRE, RAPIDE } from '../routing.js';

const a = { lat: 45, lon: 0 }, b = { lat: 45, lon: 3 };
/** Faux trajet du serveur, en ligne droite : `km` d'autoroute (payante ou non) ou de départementale. */
function trip(de, vers, { km = 200, min = 120, auto = false, peage = false } = {}) {
  const n = 40, pts = Array.from({ length: n + 1 }, (_, i) => [de.lat + (vers.lat - de.lat) * i / n, de.lon + (vers.lon - de.lon) * i / n]);
  return { summary: { length: km, time: min * 60, has_toll: peage }, legs: [{ shape: encode(pts), maneuvers: [
    { type: 1, length: km, time: min * 60, begin_shape_index: 0, end_shape_index: n, highway: auto, toll: peage, street_names: [auto ? 'A9' : 'D9'], instruction: '' }] }] };
}
const derouler = async gen => { const pas = []; for await (const x of gen) pas.push(x); return pas; };

test('itinéraires : un pas par réglage, doublons fusionnés, variantes gardées', async () => {
  const vus = [];
  const m = recherche(a, b, async (de, vers, prof) => { vus.push(prof); return prof === RAPIDE ? [trip(de, vers, { auto: true, peage: true }), trip(de, vers, { km: 230, min: 140 })] : [trip(de, vers, { auto: true, peage: true })]; });
  const pas = await derouler(m.itineraires());
  assert.deepEqual(vus, PROFILES);
  assert.equal(pas.length, PROFILES.length + 1);
  assert.deepEqual(pas.at(-1), { n: 10, sur: 10, fini: true });
  assert.equal(m.trouves.length, 2);       // le principal et sa variante
  assert.equal(m.testes, PROFILES.length + 1);
});

test('itinéraires : deux échecs d\'affilée au départ, on n\'insiste pas ; un échec isolé n\'arrête rien', async () => {
  let n = 0;
  const m = recherche(a, b, async () => { n++; throw new Error('panne'); });
  await derouler(m.itineraires());
  assert.equal(n, 2); assert.equal(m.trouves.length, 0);
  let k = 0;
  const m2 = recherche(a, b, async (de, vers) => { if (++k === 4) throw new Error('panne'); return [trip(de, vers, { peage: true })]; });
  await derouler(m2.itineraires());
  assert.equal(k, 10); assert.equal(m2.echecs, 1); assert.equal(m2.trouves.length, 1);
});

test('l\'appelant peut s\'arrêter entre deux pas', async () => {
  let n = 0;
  const m = recherche(a, b, async (de, vers) => { n++; return [trip(de, vers)]; });
  for await (const x of m.itineraires()) if (x.n === 3) break;
  assert.equal(n, 2);
});

test('sans péage à éviter, les réglages plus économes ne sont pas demandés : réponse connue d\'avance (3.67.0)', async () => {
  const vus = [];
  const m = recherche(a, b, async (de, vers, prof) => { vus.push(prof); return [trip(de, vers)]; });
  await derouler(m.itineraires());
  assert.deepEqual(vus, PROFILES.filter(({ auto: o }) => o.shortest || o.use_tolls === 1 || o.use_highways < 0.5));
  assert.equal(m.echecs, 0); assert.equal(m.trouves.length, 1);
});

test('exploration : le plan est fixé à son début, chaque morceau n\'est demandé qu\'une fois', async () => {
  const cles = [];
  const m = recherche(a, b, async (de, vers, prof) => { cles.push(JSON.stringify([de, vers, prof])); return [trip(de, vers, { km: 100 + 90 * Math.abs(vers.lon - de.lon), min: 60 + 60 * Math.abs(vers.lon - de.lon), auto: prof !== LIBRE, peage: prof === RAPIDE })]; });
  await derouler(m.itineraires()); await derouler(m.combinaisons()); await derouler(m.etapes());
  assert.equal(m.plan(), m.plan());
  await derouler(m.exploration());
  assert.equal(new Set(cles).size, cles.length);
  assert.ok(m.trouves.every(r => r.km > 0 && r.pts.length > 1));
});

test('avancement : une seule barre pour toute la course, qui ne recule jamais', async () => {
  const { avancement } = await import('../recherche.js');
  const temps = ['rech', 'expl', 'tt'];
  assert.equal(avancement(temps, 'rech', 0), 0);
  assert.equal(avancement(temps, 'rech', 1), 33);
  assert.equal(avancement(temps, 'expl', 0, 33), 33, "l'exploration part d'où la recherche s'est arrêtée");
  assert.equal(avancement(temps, 'expl', 0.5), 58);
  assert.equal(avancement(temps, 'tt', 1), 100);
  assert.equal(avancement(['tt'], 'tt', 0.5), 50, 'trafic seul');
  assert.equal(avancement(temps, 'expl', 0.1, 60), 60, 'total revu à la hausse : la voiture attend');
  assert.equal(avancement(['rech', 'expl'], 'tt', 0.5, 90), 90, 'temps imprévu : la voiture attend');
  assert.equal(avancement(['rech'], 'rech', 7), 100);
});
