// Recollage (recoller.js) : enchaîner les morceaux des trajets reçus, sans requête.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recoller } from '../recoller.js';
import { recherche } from '../recherche.js';
import { analyse, encode, decode, DEF } from '../cost.js';

const a = { lat: 45, lon: 0 }, b = { lat: 45, lon: 4 };
// Un tronçon = une manœuvre : du point p au point q, passant par `par`, en 20 segments par moitié.
const ligne = (p, q) => Array.from({ length: 20 }, (_, i) => [p[0] + (q[0] - p[0]) * (i + 1) / 20, p[1] + (q[1] - p[1]) * (i + 1) / 20].map(x => +x.toFixed(6)));
/** Un trajet du serveur, fait de tronçons {vers, par, km, min, nom, peage}. */
function trip(depart, troncons) {
  const pts = [depart], maneuvers = [];
  for (const t of troncons) {
    const i0 = pts.length - 1;
    if (t.par) pts.push(...ligne(pts.at(-1), t.par));
    pts.push(...ligne(pts.at(-1), t.vers));
    maneuvers.push({ type: 1, length: t.km, time: t.min * 60, begin_shape_index: i0, end_shape_index: pts.length - 1, highway: t.nom[0] === 'A', toll: !!t.peage, street_names: [t.nom], instruction: '' });
  }
  const s = k => maneuvers.reduce((x, m) => x + m[k], 0);
  return { summary: { length: s('length'), time: s('time'), has_toll: maneuvers.some(m => m.toll) }, legs: [{ shape: encode(pts), maneuvers }] };
}
const recu = (t, de = a, vers = b) => ({ de, vers, trip: t, pts: decode(t.legs[0].shape) });
const P = [45, 1], Q = [45, 3], A = [45, 0], B = [45, 4];
// Deux façons d'aller de A à P et de Q à B ; le milieu P → Q est commun.
const cher1 = { vers: P, par: [45.2, 0.5], km: 80, min: 45, nom: 'A1', peage: true }, radin1 = { vers: P, par: [44.8, 0.5], km: 80, min: 70, nom: 'N1' };
const milieu = { vers: Q, km: 160, min: 95, nom: 'A2' };
const cher2 = { vers: B, par: [45.2, 3.5], km: 80, min: 45, nom: 'A3', peage: true }, radin2 = { vers: B, par: [44.8, 3.5], km: 80, min: 70, nom: 'N3' };

test('deux trajets qui partagent leur milieu : les deux économies se cumulent', async () => {
  const x = recu(trip(A, [cher1, milieu, radin2])), y = recu(trip(A, [radin1, milieu, cher2]));
  const l = await recoller([x, y], a, b);
  const sansPeage = l.find(r => r.tollKm === 0), rapide = l.find(r => r.tollKm > 159);
  assert.ok(sansPeage && rapide, 'le trajet sans péage et le plus rapide, absents des trajets reçus');
  assert.ok(Math.abs(sansPeage.km - 320) < 1e-6);
  assert.deepEqual([sansPeage.refsKm.N1, sansPeage.refsKm.A2, sansPeage.refsKm.N3].map(Math.round), [80, 160, 80]);
  // Même calcul que si le serveur avait répondu ce trajet.
  const direct = analyse(trip(A, [radin1, milieu, radin2]));
  assert.ok(Math.abs(sansPeage.min - direct.min) < 0.01, `${sansPeage.min} et ${direct.min}`);
  assert.equal(sansPeage.pts.length, direct.pts.length + 1);   // le point de couture compte deux fois, comme dans joindre
  assert.equal(sansPeage.coutures, 1);
  assert.ok(l.every(r => r.explore && r.coutures >= 1), 'jamais un trajet déjà reçu');
});

test('un simple croisement, ou la même route en sens inverse, ne se recolle pas', async () => {
  const C = [45, 2];
  // Les deux trajets passent par C sans y partager de tronçon : le virage peut être interdit, le pont passer au-dessus.
  const x = recu(trip(A, [{ vers: C, par: [45.2, 1], km: 160, min: 90, nom: 'A1', peage: true }, { vers: B, par: [44.8, 3], km: 160, min: 140, nom: 'N3' }]));
  const y = recu(trip(A, [{ vers: C, par: [44.8, 1], km: 160, min: 140, nom: 'N1' }, { vers: B, par: [45.2, 3], km: 160, min: 90, nom: 'A3', peage: true }]));
  assert.deepEqual(await recoller([x, y], a, b), []);
  const z = recu(trip(A, [{ vers: Q, par: [44.7, 1.5], km: 240, min: 200, nom: 'N9' }, { vers: P, km: 160, min: 95, nom: 'A2' }, { vers: B, par: [44.6, 2.5], km: 240, min: 200, nom: 'N8' }]));
  const l = await recoller([recu(trip(A, [cher1, milieu, cher2])), z], a, b);
  assert.deepEqual(l, []);
});

test('morceaux demandés à part (ville étape) : la couture se fait à la ville', async () => {
  const V = { lat: P[0], lon: P[1] };
  const l = await recoller([recu(trip(A, [radin1]), a, V), recu(trip(P, [milieu, radin2]), V, b)], a, b);
  assert.equal(l.length, 1);
  assert.equal(l[0].tollKm, 0); assert.ok(Math.abs(l[0].km - 320) < 1e-6);
});

test('un seul trajet, ou deux fois le même : rien à recoller', async () => {
  const x = recu(trip(A, [cher1, milieu, cher2]));
  assert.deepEqual(await recoller([x], a, b), []);
  assert.deepEqual(await recoller([x, recu(trip(A, [cher1, milieu, cher2]))], a, b), []);
});

test('une manœuvre coupée en deux : km, temps et altitudes au prorata', async () => {
  // Chez x, le milieu et la fin ne font qu'une manœuvre de 240 km.
  const t = trip(A, [cher1, milieu, radin2]), [m1, m2, m3] = t.legs[0].maneuvers;
  t.legs[0].maneuvers = [m1, { ...m2, length: m2.length + m3.length, time: m2.time + m3.time, end_shape_index: m3.end_shape_index, street_names: ['N2'], highway: false }];
  const y = trip(A, [radin1, milieu, cher2]);
  for (const z of [t, y]) Object.assign(z.legs[0], { elevation: Array.from({ length: 321 }, () => 100), elevation_interval: 1000 });
  const l = await recoller([recu(t), recu(y)], a, b), r = l.find(z => z.tollKm === 0);
  assert.ok(r); assert.ok(r.km > 300 && r.km < 340, String(r.km));
  assert.deepEqual(r.relief, { plus: 0, moins: 0 });
});

test('la recherche recolle ses propres morceaux, sans requête ; le plan d\'exploration ne change pas', async () => {
  let n = 0;
  const m = recherche(a, b, async () => [++n % 2 ? trip(A, [cher1, milieu, radin2]) : trip(A, [radin1, milieu, cher2])], { reglages: () => ({ ...DEF, prix: 2 }) });
  for await (const x of m.itineraires());
  const avant = n, pistes = m.trouves.length;
  for await (const x of m.recollage());
  assert.equal(n, avant); assert.ok(m.trouves.length > pistes); assert.equal(m.echecs, 0);
  assert.ok(m.trouves.some(r => r.tollKm === 0));
  assert.ok(m.plan().every(c => c.morceaux.length));
});

test('recoller tôt ne change ni les requêtes suivantes ni le plan d\'exploration', async () => {
  const jouer = async tot => {
    const demandes = [];
    let n = 0;
    const m = recherche(a, b, async (...x) => { demandes.push(JSON.stringify(x)); return [n++ % 2 ? trip(A, [radin1, milieu, cher2]) : trip(A, [cher1, milieu, radin2])]; }, { reglages: () => ({ ...DEF, prix: 2 }) });
    for (const e of ['itineraires', 'combinaisons', 'etapes']) {
      for await (const x of m[e]());
      if (tot) for await (const x of m.recollage(e !== 'etapes'));
    }
    return { demandes, plan: JSON.stringify(m.plan()), pistes: m.trouves.length };
  };
  const tot = await jouer(true), tard = await jouer(false);
  assert.deepEqual(tot.demandes, tard.demandes); assert.equal(tot.plan, tard.plan);
  assert.ok(tot.pistes > tard.pistes);
});

test('rien de neuf depuis le dernier recollage : rien à refaire', async () => {
  let n = 0;
  const m = recherche(a, b, async () => [n++ % 2 ? trip(A, [radin1, milieu, cher2]) : trip(A, [cher1, milieu, radin2])], { reglages: () => ({ ...DEF, prix: 2 }) });
  for await (const x of m.itineraires());
  const jets = async p => { for await (const x of m.recollage(p)); return m.trouves.filter(r => r.coutures).map(r => r.provisoire); };
  for await (const x of m.recollage(true));
  const maj = m.maj, avant = [...m.trouves];
  assert.ok((await jets(true)).every(p => p === true)); assert.ok((await jets(false)).every(p => p === false), 'le premier jet devient définitif');
  assert.equal(m.maj, maj); assert.deepEqual(m.trouves, avant);
});

test('un premier jet recollé cède la place au suivant, sauf s\'il est déjà tenu par l\'appli', async () => {
  for (const tenu of [false, true]) {
    let n = 0;
    const m = recherche(a, b, async () => [n++ % 2 ? trip(A, [radin1, milieu, cher2]) : trip(A, [cher1, milieu, radin2])], { reglages: () => ({ ...DEF, prix: 2 }), garder: r => tenu && r.marque });
    for await (const x of m.itineraires());
    for await (const x of m.recollage(true));
    const jet = m.trouves.filter(r => r.coutures); assert.ok(jet.length); assert.ok(jet.every(r => r.provisoire));
    // Un premier jet qu'aucun recollage ne retrouve : 3 % plus court que le vrai.
    const faux = { ...jet[0], km: jet[0].km * 0.97, marque: true }; m.trouves.push(faux);
    const maj = m.maj;
    for await (const x of m.exploration());   // de nouveaux morceaux
    for await (const x of m.recollage());
    assert.equal(m.trouves.includes(faux), tenu);
    assert.ok(m.trouves.includes(jet[0]), 'retrouvé à l\'identique : le même objet'); assert.equal(jet[0].provisoire, false);
    if (!tenu) assert.ok(m.maj > maj, 'l\'appli voit le changement');
  }
});

test('un trajet tenu cède à sa version moins chère, sauf choisi à la main ; le trafic ne trompe pas les doublons', async () => {
  for (const main of [false, true]) {
    let n = 0;
    const m = recherche(a, b, async () => [n++ % 2 ? trip(A, [radin1, milieu, cher2]) : trip(A, [cher1, milieu, radin2])], { reglages: () => ({ ...DEF, prix: 2 }), garder: r => r.lu, choisi: r => main && r.marque });
    for await (const x of m.itineraires());
    for await (const x of m.recollage(true));
    // Le premier jet, plus cher de 0,9 % de route en plus, a déjà ses péages lus et son temps avec trafic.
    const bon = m.trouves.find(r => r.coutures), i = m.trouves.indexOf(bon), autres = m.trouves.length;
    const gonfle = o => ({ ...o, km: o.km * 1.009, villeKm: o.villeKm + 60 });
    const vieux = { ...gonfle(bon), brut: gonfle(bon.brut), min0: bon.min, min: bon.min * 1.05, lu: true, marque: true }; m.trouves[i] = vieux;
    for await (const x of m.exploration());
    for await (const x of m.recollage());
    assert.equal(m.trouves.includes(vieux), main); assert.ok(m.trouves.length >= autres);
    if (!main) assert.ok(m.trouves.some(r => r.coutures && Math.abs(r.km - bon.km) < 1e-6), 'la version moins chère est là');
  }
  // Repris du premier jet avec son temps estimé (min), il se compare aux autres sur son temps de départ (min0).
  let n = 0;
  const m = recherche(a, b, async () => [n++ % 2 ? trip(A, [radin1, milieu, cher2]) : trip(A, [cher1, milieu, radin2])], { reglages: () => ({ ...DEF, prix: 2 }) });
  for await (const x of m.itineraires());
  for await (const x of m.recollage(true));
  const r = m.trouves.find(x => x.coutures), autre = { ...r, coutures: undefined, provisoire: false, min: r.min * 1.05 };
  r.min0 = r.min; r.min *= 1.05; m.trouves.push(autre);   // même route, 5 % plus lente au départ : pas un doublon
  for await (const x of m.exploration());
  for await (const x of m.recollage());
  assert.ok(m.trouves.includes(r) && m.trouves.includes(autre));
});
