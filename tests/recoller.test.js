// Recollage (recoller.js) : enchaîner les morceaux des trajets reçus, sans requête.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recoller } from '../recoller.js';
import { recherche } from '../recherche.js';
import { analyse, encode, decode, cost, sansJumeaux, DEF } from '../cost.js';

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
      if (tot) for await (const x of m.recollage());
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
  for await (const x of m.recollage());
  const maj = m.maj, avant = [...m.trouves];
  for await (const x of m.recollage());
  assert.equal(m.maj, maj); assert.deepEqual(m.trouves, avant);
});

test('un premier jet recollé reste, que l\'appli l\'ait déjà lu ou non : la même recherche donne toujours le même résultat', async () => {
  let n = 0;
  const m = recherche(a, b, async () => [n++ % 2 ? trip(A, [radin1, milieu, cher2]) : trip(A, [cher1, milieu, radin2])], { reglages: () => ({ ...DEF, prix: 2 }) });
  for await (const x of m.itineraires());
  for await (const x of m.recollage());
  const jet = m.trouves.filter(r => r.coutures); assert.ok(jet.length);
  // Un premier jet qu'aucun recollage ne retrouve : 3 % plus court que le vrai, péages pas encore lus.
  const seul = { ...jet[0], km: jet[0].km * 0.97 }; m.trouves.push(seul);
  for await (const x of m.exploration());   // de nouveaux morceaux
  for await (const x of m.recollage());
  assert.ok(m.trouves.includes(seul));
  assert.ok(m.trouves.includes(jet[0]), 'retrouvé à l\'identique : le même objet');
  assert.equal(m.trouves.filter(r => Math.abs(r.km - jet[0].km) < 1e-6 && r.tollKm === jet[0].tollKm).length, 1, 'pas de copie');
});

test('un premier jet reste, sa version moins chère s\'ajoute ', async () => {
  let n = 0;
  const m = recherche(a, b, async () => [n++ % 2 ? trip(A, [radin1, milieu, cher2]) : trip(A, [cher1, milieu, radin2])], { reglages: () => ({ ...DEF, prix: 2 }) });
  for await (const x of m.itineraires());
  for await (const x of m.recollage());
  // Le premier jet, plus cher de 0,9 % de route en plus, a déjà ses péages lus et son temps avec trafic.
  const bon = m.trouves.find(r => r.coutures), i = m.trouves.indexOf(bon), autres = m.trouves.length;
  const gonfle = o => ({ ...o, km: o.km * 1.009, villeKm: o.villeKm + 60 });
  const vieux = { ...gonfle(bon), brut: gonfle(bon.brut), min0: bon.min, min: bon.min * 1.05, lu: true }; m.trouves[i] = vieux;
  for await (const x of m.exploration());
  for await (const x of m.recollage());
  assert.ok(m.trouves.includes(vieux)); assert.ok(m.trouves.length > autres);
  const mieux = m.trouves.find(r => r !== vieux && r.coutures && Math.abs(r.km - bon.km) < 1e-6 && r.tollKm === bon.tollKm);
  assert.ok(mieux, 'la version moins chère est là');
  // À l'écran, au vrai prix, il n'en reste qu'une.
  assert.deepEqual(sansJumeaux([vieux, mieux], r => cost(r, { ...DEF, prix: 2 }).eur), [mieux]);
});

test('un trajet au temps estimé avec trafic (min) se compare aux autres sur son temps de départ (min0)', async () => {
  let n = 0;
  const m = recherche(a, b, async () => [n++ % 2 ? trip(A, [radin1, milieu, cher2]) : trip(A, [cher1, milieu, radin2])], { reglages: () => ({ ...DEF, prix: 2 }) });
  for await (const x of m.itineraires());
  for await (const x of m.recollage());
  const r = m.trouves.find(x => x.coutures), autre = { ...r, coutures: undefined, min: r.min * 1.05 };
  r.min0 = r.min; r.min *= 1.05; m.trouves.push(autre);   // même route, 5 % plus lente au départ : pas un doublon
  for await (const x of m.exploration());
  for await (const x of m.recollage());
  assert.ok(m.trouves.includes(r) && m.trouves.includes(autre));
});

test('presque jumeaux : une autre gare de péage reste, même arrivée après ; une copie moins bonne non', async () => {
  // Trois routes à 1 % près : la première arrivée, la même en un peu plus long, et une qui sort du péage 12 km plus tôt.
  const paye = { vers: Q, km: 240, min: 135, nom: 'A1', peage: true }, fin = { vers: B, par: [44.8, 3.5], km: 80, min: 70, nom: 'N3' };
  const longue = { ...fin, km: 81, min: 71 }, tot = { vers: [45, 2.85], km: 233, min: 131, nom: 'A1', peage: true }, libre = { vers: Q, km: 7, min: 4, nom: 'A1' };
  const jouer = async l => {
    let n = 0;
    const m = recherche(a, b, async () => [l[Math.min(n++, l.length - 1)]], { reglages: () => ({ ...DEF, prix: 2 }) });
    for await (const x of m.itineraires());
    return m.trouves.map(r => `${r.km} km dont ${Math.round(r.tollKm)} payants`).sort();
  };
  const x = trip(A, [paye, fin]), y = trip(A, [paye, longue]), z = trip(A, [tot, libre, fin]);
  assert.deepEqual(await jouer([x, y, z]), ['320 km dont 233 payants', '320 km dont 240 payants']);
  // Dans n'importe quel ordre, les meilleurs sont là.
  for (const l of [[y, x, z], [z, y, x], [y, z, x], [z, x, y], [x, z, y]]) { const r = await jouer(l); for (const k of await jouer([x, y, z])) assert.ok(r.includes(k), r.join(' ; ')); }
});

test('réseau gardé d\'un recollage à l\'autre : le même résultat qu\'en repartant de zéro ; une autre voiture le refait', async () => {
  const V = { lat: P[0], lon: P[1] }, tout = [
    recu(trip(A, [cher1, milieu, radin2])), recu(trip(A, [radin1, milieu, cher2])), recu(trip(A, [{ ...radin1, par: [44.6, 0.5], km: 95, min: 72 }]), a, V),
    recu(trip(P, [milieu, { ...radin2, par: [44.6, 3.5], km: 90, min: 66 }]), V, b), recu(trip(P, [milieu, cher2]), V, b)];
  const voir = l => l.map(r => `${r.km.toFixed(3)} ${r.min.toFixed(3)} ${r.tollKm.toFixed(3)} ${r.coutures} ${r.pts.length}`).sort();
  const liste = [];
  for (const x of tout) {
    liste.push(x);
    assert.deepEqual(voir(await recoller(liste, a, b)), voir(await recoller([...liste], a, b)), `${liste.length} trajets`);
  }
  const chere = { ...DEF, prix: 3, usure: 0.2 };
  assert.deepEqual(voir(await recoller(liste, a, b, { couts: chere })), voir(await recoller([...liste], a, b, { couts: chere })));
});

test('beaucoup de points : la table grandit sans rien perdre ; un bout décalé de 20 cm se soude', async () => {
  // 60 000 points par trajet, un point tous les 5 m : la table commence à 65 536 cases.
  const long = (dep, vers, par, n, reste) => {
    const pts = [dep]; for (let i = 1; i <= n; i++) { const f = i / n, c = Math.sin(Math.PI * f); pts.push([dep[0] + (vers[0] - dep[0]) * f + (par - 45) * c, dep[1] + (vers[1] - dep[1]) * f]); }
    return { ...reste, pts };
  };
  const monter = l => {
    const pts = [], maneuvers = [];
    for (const t of l) { const i0 = Math.max(0, pts.length - 1); pts.push(...(pts.length ? t.pts.slice(1) : t.pts)); maneuvers.push({ type: 1, length: t.km, time: t.min * 60, begin_shape_index: i0, end_shape_index: pts.length - 1, highway: t.nom[0] === 'A', toll: !!t.peage, street_names: [t.nom], instruction: '' }); }
    const s = k => maneuvers.reduce((x, m) => x + m[k], 0);
    return { summary: { length: s('length'), time: s('time'), has_toll: maneuvers.some(m => m.toll) }, legs: [{ shape: encode(pts), maneuvers }] };
  };
  const c1 = long(A, P, 45.2, 20000, { km: 80, min: 45, nom: 'A1', peage: true }), r1 = long(A, P, 44.8, 20000, { km: 80, min: 70, nom: 'N1' });
  const mil = long(P, Q, 45, 20000, { km: 160, min: 95, nom: 'A2' });
  const c2 = long(Q, B, 45.2, 20000, { km: 80, min: 45, nom: 'A3', peage: true }), r2 = long(Q, B, 44.8, 20000, { km: 80, min: 70, nom: 'N3' });
  const l = await recoller([recu(monter([c1, mil, r2])), recu(monter([r1, mil, c2]))], a, b);
  assert.deepEqual(l.map(r => Math.round(r.tollKm)).sort((x, y) => x - y), [0, 160]);
  // Deux morceaux bout à bout, leur point commun écrit à un chiffre près : ils se suivent quand même par la rue qui y mène.
  const V = { lat: P[0], lon: P[1] }, P2 = [P[0] + 2e-6, P[1] - 1e-6], bouge = { ...milieu };
  const m = await recoller([recu(trip(A, [cher1, milieu, cher2])), recu(trip(A, [{ ...radin1, vers: P2 }]), a, V), recu(trip(P2, [bouge, radin2]), V, b)], a, b);
  assert.ok(m.some(r => Math.round(r.tollKm) === 80), 'du morceau décalé à la route connue');
});

// Une section annoncée payante, que la carte des autoroutes sait gratuite : au péage estimé, elle perd contre l'autoroute libre, plus longue.
const gratuite = { vers: P, par: [45.2, 0.5], km: 80, min: 50, nom: 'A84', peage: true }, longue = { vers: P, par: [44.8, 0.5], km: 95, min: 48, nom: 'A13' };
const lireCarte = r => r.pts.map(p => (p[1] <= 1 ? { t: false } : undefined)), duree = r => Math.round(r.km);

test('au vrai péage : une section gratuite annoncée payante se recolle, sans perdre une piste (3.98.0)', async () => {
  const l = [recu(trip(A, [gratuite, milieu, cher2])), recu(trip(A, [longue, milieu, radin2]))], sans = await recoller(l, a, b);
  const l2 = l.map(x => ({ ...x, at: lireCarte(x) })), avec = await recoller(l2, a, b);
  assert.ok(sans.every(r => avec.some(x => duree(x) === duree(r) && x.min === r.min)));   // tout ce qui était trouvé l'est encore
  assert.equal(avec.length, sans.length + 1);
  const neuve = avec.find(x => !sans.some(r => duree(x) === duree(r) && x.min === r.min));
  assert.equal(duree(neuve), 320); assert.equal(Math.round(neuve.tollKm), 80);   // la section gratuite, puis la nationale sans péage
  // Carte d'accord avec l'annonce : rien de plus.
  assert.equal((await recoller(l.map(x => ({ ...x, at: x.pts.map(() => ({ t: true })) })), a, b)).length, sans.length);
});

test('la carte arrive après les premières réponses : elles sont relues au recollage (3.98.0)', async () => {
  const essai = async lire => {
    let n = 0; const m = recherche(a, b, async () => [++n % 2 ? trip(A, [gratuite, milieu, cher2]) : trip(A, [longue, milieu, radin2])], lire && { lire: r => lire(r) });
    for await (const x of m.itineraires()); lire &&= lireCarte;
    for await (const x of m.recollage());
    return m.trouves.length;
  };
  assert.equal(await essai(() => null), await essai() + 1);
});
