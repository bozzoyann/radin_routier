import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analyse, refsExactes } from '../cost.js';
import { dkm, dSegment, reechantillonne, estLibre, estAutoroute, bascules, candidats, reglagesMixte, joindre } from '../mixtes.js';

// Tracés synthétiques à l'équateur (1° de longitude ≈ 111 km), un point tous les ~1 km.
const ligne = (from, to, n) => Array.from({ length: n + 1 }, (_, k) => [from[0] + (to[0] - from[0]) * k / n, from[1] + (to[1] - from[1]) * k / n]);
// Autoroute : tout droit de lon 0 à lon 1, sur la latitude 0.
const auto = { km: 111, hwKm: 111, tollKm: 111, pts: ligne([0, 0], [0, 1], 111) };
// Route libre : part vers le nord (lat 0,1, soit ~11 km à côté), revient sur l'autoroute à lon 0,6, puis la suit.
const libre = { km: 130, hwKm: 0, tollKm: 0, pts: [...ligne([0, 0], [0.1, 0.1], 15), ...ligne([0.1, 0.1], [0.1, 0.5], 45), ...ligne([0.1, 0.5], [0, 0.6], 15), ...ligne([0, 0.6], [0, 1], 45)] };

test('dkm et reechantillonne', () => {
  assert.ok(Math.abs(dkm([0, 0], [0, 1]) - 111.2) < 0.01);
  const r = reechantillonne(auto.pts, 5);
  assert.deepEqual(r[0], [0, 0]); assert.deepEqual(r.at(-1), [0, 1]);
  assert.ok(r.length > 20 && r.length < 26);
});

test('dSegment : distance à un segment', () => {
  assert.ok(Math.abs(dSegment([0.01, 0.5], [0, 0], [0, 1]) - 1.112) < 0.001); // au-dessus du milieu
  assert.ok(Math.abs(dSegment([0, 2], [0, 0], [0, 1]) - 111.2) < 0.01);        // au-delà du bout
});

test('estLibre / estAutoroute', () => {
  assert.ok(estLibre(libre) && !estAutoroute(libre));
  assert.ok(estAutoroute(auto) && !estLibre(auto));
});

test('bascules : la route libre rejoint l\'autoroute vers lon 0,6', () => {
  const b = bascules(libre, auto);
  assert.equal(b.length, 1);
  assert.equal(b[0].sens, 'rejoint');
  assert.ok(Math.abs(b[0].p[1] - 0.6) < 0.02 && Math.abs(b[0].p[0]) < 0.01, JSON.stringify(b[0].p));
  // Au départ, les deux tracés sont confondus puis se séparent : c'est dans la marge de 15 km, ignoré.
});

test('bascules : un départ commun hors marge donne une bascule « quitte »', () => {
  const b = bascules(libre, auto, { marge: 0.5 });
  assert.deepEqual(b.map(x => x.sens), ['quitte', 'rejoint']);
});

test('candidats : au plus 4, répartis, une place pour « quitte »', () => {
  const pts = [];
  // Route libre en dents de scie : 8 allers-retours vers l'autoroute.
  for (let k = 0; k < 8; k++) pts.push(...ligne([0, k / 8], [0.1, (k + 0.5) / 8], 7), ...ligne([0.1, (k + 0.5) / 8], [0, (k + 1) / 8], 7));
  const scie = { km: 150, hwKm: 0, tollKm: 0, pts };
  const c = candidats([scie, auto]);
  assert.equal(c.length, 4);
  assert.deepEqual(c.map(x => x.sens), ['rejoint', 'rejoint', 'rejoint', 'quitte']);
  const at = c.slice(0, 3).map(x => x.at);
  assert.ok(at[0] < at[1] && at[1] < at[2]);
  assert.deepEqual(candidats([auto]), []);   // pas de trajet libre : rien à essayer
});

test('reglagesMixte : ordre des deux moitiés', () => {
  assert.deepEqual(reglagesMixte('rejoint', 'R', 'L'), ['L', 'R']);
  assert.deepEqual(reglagesMixte('quitte', 'R', 'L'), ['R', 'L']);
});

test('joindre : sommes, tracé et description', () => {
  const a = { km: 156, min: 150, hwKm: 0, routeKm: 140, villeKm: 16, tollKm: 0, refs: ['D2157', 'D357'], pts: [[0, 0], [0, 1]] };
  const b = { km: 119, min: 71, hwKm: 115, routeKm: 2, villeKm: 2, tollKm: 115, refs: ['A81', 'D357'], pts: [[0, 1], [0, 2]] };
  const j = joindre(a, b, { sens: 'rejoint', p: [0, 1] });
  assert.equal(j.km, 275); assert.equal(j.min, 221); assert.equal(j.tollKm, 115);
  assert.equal(j.hwKm + j.routeKm + j.villeKm, j.km);
  assert.deepEqual(j.refs, ['D2157', 'D357', 'A81']);
  assert.equal(j.pts.length, 4);
  assert.equal(j.mixte.texte, 'Sans autoroute sur 156 km, puis A81');
  assert.equal(joindre(b, a, { sens: 'quitte', p: [0, 1] }).mixte.texte, 'A81 sur 119 km, puis sans autoroute');
});

import { pointsDePassage } from '../mixtes.js';

test('pointsDePassage : dans le détour, pas sur la portion commune avec le plus rapide', () => {
  // Le plus rapide : tout droit vers l'est (≈ 111 km). Le trajet choisi s'en écarte de ≈ 11 km entre 0,3 et 0,7.
  const ref = Array.from({ length: 101 }, (_, i) => [0, i / 100]);
  const choisi = [...Array.from({ length: 31 }, (_, i) => [0, i / 100]), ...Array.from({ length: 41 }, (_, i) => [0.1, 0.3 + i / 100]), ...Array.from({ length: 31 }, (_, i) => [0, 0.7 + i / 100])];
  const p = pointsDePassage(choisi, ref);
  assert.equal(p.length, 3);
  for (const q of p) assert.equal(q[0], 0.1);                          // tous dans le détour
  assert.ok(p[0][1] < 0.4 && p[2][1] > 0.6);                           // entrée et sortie du détour
  assert.ok(p[0][1] < p[1][1] && p[1][1] < p[2][1]);                  // dans l'ordre du trajet
  // Même trajet que le plus rapide : points répartis à 25, 50 et 75 %.
  const r = pointsDePassage(ref, ref);
  assert.equal(r.length, 3); assert.ok(Math.abs(r[1][1] - 0.5) < 0.02);
  assert.equal(pointsDePassage(choisi, ref, { n: 1 }).length, 1);
});

test('joindre : jumeau « à 110 », sommes des deux morceaux (morceau sans donnée : zéro)', () => {
  const m = (s, km, p) => ({ km, min: 0, hwKm: km, routeKm: 0, villeKm: 0, tollKm: 0, refs: [], pts: [[0, 0]], a110: { s, km, eco: km / 5, p } });
  const j = joindre(m(100, 50, [[1, 1]]), m(200, 80, [[2, 2]]), { sens: 'etape', p: [0, 0] });
  assert.deepEqual(j.a110, { s: 300, km: 130, eco: 26, p: [[1, 1], [2, 2]] });
  const { a110, ...vieux } = m(100, 50, []);
  assert.deepEqual(joindre(vieux, m(200, 80, [[2, 2]]), { sens: 'etape', p: [0, 0] }).a110, { s: 200, km: 80, eco: 16, p: [[2, 2]] });
});

test('joindre : manœuvres d\'autoroute (pour les limitations), indices décalés sur le tracé assemblé', () => {
  const m = (n, hw) => ({ km: 1, min: 0, hwKm: 1, routeKm: 0, villeKm: 0, tollKm: 0, refs: [], pts: Array.from({ length: n }, () => [0, 0]), hw });
  const j = joindre(m(5, [{ i0: 1, i1: 3, L: 2, tc: 60 }]), m(4, [{ i0: 0, i1: 2, L: 1, tc: 30 }]), { sens: 'etape', p: [0, 0] });
  assert.deepEqual(j.hw, [{ i0: 1, i1: 3, L: 2, tc: 60 }, { i0: 5, i1: 7, L: 1, tc: 30 }]);
  assert.deepEqual(joindre(m(2), m(2), { sens: 'etape', p: [0, 0] }).hw, []);
});

test('joindre : km par route additionnés, manœuvres hors autoroute gardées (3.34.1)', () => {
  const m = (n, refsKm, rv) => ({ km: 1, min: 0, hwKm: 0, routeKm: 1, villeKm: 0, tollKm: 0, refs: [], pts: Array.from({ length: n }, () => [0, 0]), refsKm, rv });
  const j = joindre(m(5, { N10: 20, D7: 8 }, [{ i0: 0, i1: 4, L: 28, c: 'route' }]), m(3, { N10: 5, A10: 90 }, [{ i0: 0, i1: 2, L: 2, c: 'ville' }]), {});
  assert.deepEqual(j.refsKm, { N10: 25, D7: 8, A10: 90 });
  assert.deepEqual(j.rv, [{ i0: 0, i1: 4, L: 28, c: 'route' }, { i0: 5, i1: 7, L: 2, c: 'ville' }]);
});

test('trajet assemblé : une référence corrigée garde les autres pastilles, comme sur un trajet direct (3.34.1)', () => {
  const r = analyse(JSON.parse(readFileSync(new URL('./fixtures/valhalla-paris-rouen-peage.json', import.meta.url))).trip);
  const t = r.troncons[0], lu = i => (i >= t.i0 + 5 && i < t.i0 + 400 ? { a: 'A999' } : undefined);   // un bout du premier tronçon, renommé
  const direct = refsExactes(r, lu).refs, assemble = refsExactes(joindre(r, r, {}), lu).refs;
  assert.ok(direct.length > 1 && direct.includes('A999'));
  assert.deepEqual(direct.filter(x => !assemble.includes(x)), []);   // aucune perdue (avant : seule « A999 » restait)
});

import { plusProche } from '../mixtes.js';
test('plusProche : le même segment et la même distance qu\'en mesurant tout le tracé (3.58.0)', () => {
  let g = 7; const h = () => (g = (g * 16807) % 2147483647) / 2147483647;   // hasard rejouable
  const pts = [[45, 2]]; for (let i = 0; i < 700; i++) pts.push([pts[i][0] + (h() - 0.45) * 0.01, pts[i][1] + (h() - 0.4) * 0.01]);
  const naif = (i0, i1, p, max) => { let b = [Infinity, i0]; for (let i = i0; i < i1; i++) { const d = dSegment(p, pts[i], pts[i + 1]); if (d < b[0] && d <= max) b = [d, i]; } return b; };
  for (let n = 0; n < 400; n++) {
    const q = pts[Math.floor(h() * 700)], p = [q[0] + (h() - 0.5) * 0.2, q[1] + (h() - 0.5) * 0.2], i0 = Math.floor(h() * 300), i1 = i0 + Math.floor(h() * 400), max = [Infinity, 6, 0.5][n % 3];
    assert.deepEqual(plusProche(pts, i0, i1, p, max), naif(i0, i1, p, max));
  }
  assert.deepEqual(plusProche(pts, 5, 5, [45, 2]), [Infinity, 5]);
});

test('étape au calme : juste après une manœuvre, de la route libre devant, sans quitter le détour (3.97.0)', async () => {
  const { auCalme, dkm } = await import('../mixtes.js');
  // 60 km vers le nord, un point tous les 100 m ; manœuvres aux km donnés.
  const pts = Array.from({ length: 601 }, (_, i) => [45 + i * 0.1 / 111.2, 2]), km = p => dkm(pts[0], p), a = x => pts[Math.round(x * 10)];
  const trajet = (kms, hw = []) => { const l = kms.slice(1).map((x, i) => ({ i0: Math.round(kms[i] * 10), i1: Math.round(x * 10) })); return { pts, rv: l.filter((_, i) => !hw.includes(i)), hw: l.filter((_, i) => hw.includes(i)) }; };
  const pres = (p, x) => assert.ok(Math.abs(km(p) - x) < 0.11, `${km(p).toFixed(2)} au lieu de ${x}`);
  const r = trajet([0, 30, 30.9, 45, 60]);
  pres(auCalme(r, a(20)), 20);        // déjà au calme : ne bouge pas
  pres(auCalme(r, a(29.2)), 28);      // 800 m avant une manœuvre : bien avant
  pres(auCalme(r, a(30.4)), 31.2);    // entre deux manœuvres serrées : après la seconde
  pres(auCalme(trajet([0, 30, 60], [0]), a(28)), 27);   // sur autoroute, 3 km devant
  // Retenue dans le morceau qui s'écarte de l'autre route : ici du km 29 au km 33.
  const autre = [...pts.slice(0, 290), ...pts.slice(290, 331).map(([y, x]) => [y, x + 0.05]), ...pts.slice(331)];
  const q = km(auCalme(trajet([0, 28.5, 32.9, 60]), a(32), autre)); assert.ok(q >= 28.9 && q <= 30.91, `${q}`);
  // Aucun endroit assez calme : le plus dégagé du voisinage, jamais une erreur.
  pres(auCalme(trajet(Array.from({ length: 61 }, (_, i) => i).filter(i => i !== 31)), a(33)), 30.3);
  assert.deepEqual(auCalme({ pts }, a(20)), a(20));   // manœuvres inconnues
  const { libreDevant } = await import('../mixtes.js');
  assert.ok(Math.abs(libreDevant(r, a(30.4)) - 0.5) < 0.02); assert.ok(Math.abs(libreDevant(r, [45 + 10.05 / 111.2, 2]) - 19.95) < 0.02); assert.equal(libreDevant({ pts }, a(20)), Infinity);
});
