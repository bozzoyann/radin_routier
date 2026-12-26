import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dkm } from '../mixtes.js';
import { appuis, morceaux, requete, lireReponse, sommer, suivi, horsTrace, plusFidele, refus, cleValide, cleDuLien, lienCle, cleTrace, aRecalculer, ECART_KM } from '../trafic.js';
import { dedupe } from '../cost.js';

// Ligne droite vers le nord : un point tous les 100 m (0,0009° de latitude ≈ 100 m)
const ligne = (n, pas = 0.0009) => Array.from({ length: n }, (_, i) => [45 + i * pas, 2]);

test('dkm : 1° de latitude ≈ 111 km', () => {
  assert.ok(Math.abs(dkm([45, 2], [46, 2]) - 111.2) < 0.05);
});

test('appuis : un point tous les 300 m, premier et dernier gardés', () => {
  const pts = ligne(31), ap = appuis(pts);   // 3 km
  assert.deepEqual(ap[0], pts[0]);
  assert.deepEqual(ap.at(-1), pts.at(-1));
  assert.ok(ap.length >= 10 && ap.length <= 12, `${ap.length} appuis`);
  for (let i = 1; i < ap.length - 1; i++) assert.ok(dkm(ap[i - 1], ap[i]) >= 0.299);
  assert.deepEqual(appuis([[45, 2]]), [[45, 2]]);
});

test('appuis : bouts libres quand TomTom cale (centre-ville), départ et arrivée gardés', () => {
  const pts = ligne(3001), ap = appuis(pts, 300, 2);   // 300 km
  assert.deepEqual(ap[0], pts[0]); assert.deepEqual(ap.at(-1), pts.at(-1));
  assert.ok(dkm(ap[0], ap[1]) > 2 && dkm(ap[0], ap[1]) < 2.4); assert.ok(dkm(ap.at(-2), ap.at(-1)) > 2 && dkm(ap.at(-2), ap.at(-1)) < 2.4);
  assert.ok(JSON.parse(requete(pts, null, 2).corps).supportingPoints.length < JSON.parse(requete(pts).corps).supportingPoints.length);
});

test('morceaux : environ 150 km chacun, bornes partagées, rien de perdu', () => {
  const pts = ligne(4001, 0.009);   // 4 000 × 1 km
  const m = morceaux(pts);
  assert.equal(m.length, 27);
  for (let i = 1; i < m.length; i++) assert.deepEqual(m[i][0], m[i - 1].at(-1));
  assert.deepEqual(m[0][0], pts[0]); assert.deepEqual(m.at(-1).at(-1), pts.at(-1));
  assert.equal(morceaux(ligne(10)).length, 1);
});

test('requête : départ et arrivée dans l\'adresse, points d\'appui dans le corps, sans clé', () => {
  const { url, corps } = requete(ligne(31));
  assert.match(url, /calculateRoute\/45\.00000,2\.00000:45\.02700,2\.00000\/json\?apiVersion=2&/);
  assert.match(url, /traffic=live/); assert.match(url, /routeRepresentation=encodedPolyline/);
  assert.doesNotMatch(url, /key=/);
  const b = JSON.parse(corps);
  assert.equal(b.supportingPoints[0].latitude, 45);
  assert.equal(b.supportingPoints.at(-1).latitude, 45.027);
});

test('lecture de la réponse, somme des morceaux, contrôle de la longueur', () => {
  const j = { routes: [{ summary: { lengthInMeters: 137000, travelTimeInSeconds: 7080, trafficDelayInSeconds: 240, noTrafficTravelTimeInSeconds: 6060 } }] };
  const t = lireReponse(j);
  assert.deepEqual(t, { min: 118, sansTrafic: 101, km: 137 });
  assert.equal(lireReponse({}), null);
  assert.equal(lireReponse({ routes: [{ summary: { lengthInMeters: 0, travelTimeInSeconds: 10 } }] }), null);
  assert.deepEqual(sommer([t, t]), { min: 236, sansTrafic: 202, km: 274 });
  assert.ok(suivi(t, 137 * (1 + ECART_KM * 0.9)));
  assert.ok(!suivi(t, 137 * 1.1));   // reparti sur un autre chemin
  assert.ok(!suivi(null, 137));
});

test('refus : quota, clé, autre', () => {
  assert.equal(refus(429, {}), 'quota');
  assert.equal(refus(403, { detailedError: { message: 'Over the limit' } }), 'quota');
  assert.equal(refus(403, { detailedError: { code: 'InvalidReferer' } }), 'cle');
  assert.equal(refus(403, '<h1>Developer Over Rate</h1>'), 'quota');   // page d'erreur, pas du JSON
  assert.equal(refus(401, {}), 'cle');
  assert.equal(refus(500, {}), 'autre');
});

test('clé : validité, lien privé (ancre), lecture du lien', () => {
  const c = 'AbCd1234EfGh5678IjKl9012MnOp3456';
  assert.ok(cleValide(c));
  assert.ok(!cleValide('court')); assert.ok(!cleValide('avec espace 1234567890')); assert.ok(!cleValide(null));
  const lien = lienCle('https://exemple.github.io/appli/?de=a&a=b#x', c);
  assert.equal(lien, `https://exemple.github.io/appli/#cle=${c}`);
  assert.equal(cleDuLien(`#cle=${c}`), c);
  assert.equal(cleDuLien(`#x=1&cle=${c}`), c);
  assert.equal(cleDuLien('#cle=<script>'), null);
  assert.equal(cleDuLien(''), null);
});

test('même tracé, même clé ; à recalculer : escalier, variantes, puis 10 écartés, jumeau ramené à son tracé', () => {
  const r = i => ({ km: 100 + i, pts: [[45, 2], [45 + i, 2], [46, 3]] });
  assert.equal(cleTrace(r(1)), cleTrace(r(1)));
  assert.notEqual(cleTrace(r(1)), cleTrace(r(2)));
  const R = Array.from({ length: 16 }, (_, i) => r(i));
  const j110 = { ...R[0], jumeau: true, src: R[0] };
  const rows = [...R, j110].map(x => ({ r: x }));
  const k = { escalier: [0, 16, 3], variantes: [5], masques: [1, 2, 4, 6, 7, 8, 9, 10, 11, 12, 13, 14] };
  const out = aRecalculer(rows, k, x => x === R[3]);
  assert.deepEqual(out.map(x => R.indexOf(x)), [0, 5, 1, 2, 4, 6, 7, 8, 9, 10, 11, 12]);   // 16 = jumeau de 0 ; 3 déjà fait
  // Retirés (3.33.0) : à la fin, seulement si demandés.
  const kr = { escalier: [0], variantes: [], masques: [], retires: [13, 14, 15] };
  assert.deepEqual(aRecalculer(rows, kr, () => false).map(x => R.indexOf(x)), [0]);
  assert.deepEqual(aRecalculer(rows, kr, () => false, 10, 2).map(x => R.indexOf(x)), [0, 13, 14]);
});

test('dedupe : un trajet recalculé avec le trafic reste le doublon de son jumeau de calcul', () => {
  const a = { km: 500, min: 330, min0: 300 }, b = { km: 501, min: 301 };
  assert.deepEqual(dedupe([a, b]), [a]);
});

test('compo : autoroute et route lues dans les portions, la ville est le reste', async () => {
  const { compo } = await import('../trafic.js');
  const r = { min: 100, air: [{ auto: true, tc: 3600 }, { auto: false, tc: 1200 }, { auto: true, tc: 600 }] };
  assert.deepEqual(compo(r), [70, 20, 10]);
  assert.deepEqual(compo(r, 45), [35, 10, 0]);   // portions plus longues que le temps : ramenées au total
  assert.deepEqual(compo({ min: 30 }), [0, 0, 30]);
});

test('modeleTT : rapports par type de route, tirés vers 1 quand les données manquent', async () => {
  const { modeleTT, tempsEstime, RATIO_MIN } = await import('../trafic.js');
  assert.equal(modeleTT([]), null);
  // Données variées et cohérentes : autoroute × 0,9, route × 1,2, ville × 1 retrouvés.
  const vrai = [0.9, 1.2, 1], ms = [[300, 50, 20], [100, 250, 30], [200, 150, 60], [50, 300, 10]];
  const r = modeleTT(ms.map(m => ({ m, t: tempsEstime(m, vrai) })), 1e-6);
  r.forEach((x, i) => assert.ok(Math.abs(x - vrai[i]) < 0.01, `${i} : ${x}`));
  // Un seul trajet, surtout d'autoroute, 8 % plus rapide : l'autoroute apprend, la route reste près de 1.
  const un = modeleTT([{ m: [350, 30, 8], t: 357 }]);
  assert.ok(un[0] < 0.95 && un[0] > 0.85, String(un[0]));
  assert.ok(Math.abs(un[1] - 1) < 0.1, String(un[1]));
  // Bornes
  assert.ok(modeleTT([{ m: [100, 0, 0], t: 10 }])[0] >= RATIO_MIN);
});

test('ratiosTT : mémoire (temps sans trafic) avant le premier recalcul, puis les temps de la recherche', async () => {
  const { ratiosTT } = await import('../trafic.js');
  assert.deepEqual(ratiosTT([], null), { ratios: null, source: null, memo: null });
  assert.deepEqual(ratiosTT([], [0.9, 1, 1]), { ratios: [0.9, 1, 1], source: 'memo', memo: [0.9, 1, 1] });
  const fait = [{ m: [350, 30, 8], trafic: { min: 357, sansTrafic: 351 } }];
  const r = ratiosTT(fait, null), avecMemo = ratiosTT(fait, [1, 1, 1]);
  assert.equal(r.source, 'trafic');
  assert.ok(r.ratios[0] < 0.95 && r.memo[0] < r.ratios[0], `${r.ratios[0]} ${r.memo[0]}`);   // sans trafic : plus rapide
  assert.ok(Math.abs(avecMemo.memo[0] - (1 + r.memo[0]) / 2) < 1e-9);   // moyenne avec l'ancienne mémoire
});

test('trajet quotidien : prochain jour ouvré à l\'heure d\'arrivée, date ISO locale', async () => {
  const { prochainOuvre, isoLocal, lireHeure, arriveeISO } = await import('../trafic.js');
  const mer = new Date(2026, 11, 16, 7, 30);   // mercredi 7 h 30
  assert.equal(prochainOuvre(8, 0, mer).getDate(), 16);
  assert.equal(prochainOuvre(8, 0, new Date(2026, 11, 16, 9)).getDate(), 17);   // 9 h passé : demain
  assert.equal(prochainOuvre(8, 0, new Date(2026, 11, 18, 19)).getDate(), 21);   // vendredi soir : lundi
  assert.equal(prochainOuvre(8, 0, new Date(2026, 11, 19, 10)).getDay(), 1);   // samedi : lundi
  assert.match(isoLocal(new Date(2026, 11, 17, 8)), /^2026-12-17T08:00:00[+-]\d\d:\d\d$/);
  assert.equal(lireHeure('08:30'), 510); assert.equal(lireHeure(''), null); assert.equal(lireHeure('25:00'), null);
  assert.match(arriveeISO(510, 0, mer), /^2026-12-16T08:30:00/);
  assert.match(arriveeISO(510, 20, mer), /^2026-12-16T08:10:00/);
});

test('trajet quotidien : requête avec heure d\'arrivée, heure de départ lue', async () => {
  const { requete, lireReponse } = await import('../trafic.js');
  const pts = [[43.6, 1.3], [43.61, 1.44]];
  assert.match(requete(pts, { arriveAt: '2026-12-17T08:30:00+01:00' }).url, /arriveAt=2026-12-17T08%3A30%3A00%2B01%3A00/);
  assert.match(requete(pts, { departAt: '2026-12-17T08:30:00+01:00' }).url, /&departAt=2026-12-17T08%3A30%3A00%2B01%3A00&/);
  assert.doesNotMatch(requete(pts).url, /arriveAt|departAt/);
  const t = lireReponse({ routes: [{ summary: { travelTimeInSeconds: 1866, noTrafficTravelTimeInSeconds: 1164, lengthInMeters: 11700, departureTime: '2026-12-17T07:58:53+01:00' } }] });
  assert.equal(t.depart, '2026-12-17T07:58:53+01:00'); assert.equal(Math.round(t.min), 31);
});

test('heure de départ : jours proposés, heure choisie, heure passée', async () => {
  const { joursDepart, nomJour, departChoisi, isoLocal } = await import('../trafic.js');
  const soir = new Date(2026, 11, 30, 23, 30);   // la fin d'année ne casse pas la suite des jours
  const j = joursDepart(soir);
  assert.equal(j.length, 14);
  assert.deepEqual(j.slice(0, 3).map(x => x.v), ['2026-12-30', '2026-12-31', '2027-01-01']);
  assert.deepEqual(j.slice(0, 2).map(x => x.nom), ["Aujourd'hui", 'Demain']);
  assert.match(j[2].nom, /^Ven\.? 1/);
  assert.equal(nomJour(new Date(2026, 11, 31, 0, 5), soir), 'demain');
  assert.match(isoLocal(departChoisi('2026-12-31', '09:15', soir)), /^2026-12-31T09:15:00/);
  assert.equal(departChoisi('2026-12-30', '08:00', soir), null, 'heure passée');
  assert.equal(departChoisi('', '08:00', soir), null, 'maintenant');
  assert.equal(departChoisi('2026-12-31', '', soir), null, 'sans heure');
  // Passage à l'heure d'été (dernier dimanche de mars) : ni jour sauté, ni jour doublé.
  assert.equal(new Set(joursDepart(new Date(2027, 2, 20, 0, 30)).map(x => x.v)).size, 14);
});

test('trafic gardé : un quart d\'heure pour celui du moment, la demi-journée pour une heure choisie (3.67.0)', async () => {
  const { vieTrafic, requete } = await import('../trafic.js'), pts = [[45, 1], [45.1, 1.1]];
  assert.equal(vieTrafic(requete(pts).url), 15 * 60e3);
  assert.equal(vieTrafic(requete(pts, { departAt: '2026-12-27T14:00:00+01:00' }).url), 12 * 3600e3);
  assert.equal(vieTrafic(requete(pts, { arriveAt: '2026-12-28T08:30:00+01:00' }).url), 12 * 3600e3);
});

test('crochet de TomTom : vu en comparant les tracés, même quand la longueur passe (3.96.1)', () => {
  const pts = Array.from({ length: 201 }, (_, i) => [45 + i * 0.001, 2]);   // 22 km vers le nord
  assert.equal(horsTrace(pts, pts), 0); assert.equal(horsTrace(pts, null), Infinity);
  // Même route, prise 200 m plus à l'est sur un kilomètre environ : ajouté et sauté comptent.
  const cote = pts.map(([a, b], i) => [a, i >= 100 && i < 110 ? b + 0.0026 : b]), h = horsTrace(pts, cote);
  assert.ok(h > 1.5 && h < 3.5, `${h}`);
  // Un aller-retour sur la même route (demi-tour au rond-point suivant) : rien à côté, 1,1 km de trop deux fois.
  const retour = [...pts.slice(0, 111), ...pts.slice(100, 110).reverse(), ...pts.slice(101)], d = horsTrace(pts, retour);
  assert.ok(d > 2 && d < 2.4, `${d}`);
  // Un autre découpage du même tracé n'est pas un écart.
  assert.ok(horsTrace(pts, pts.filter((_, i) => i % 7 === 0 || i === 200)) < 0.01);
});

test('crochet de TomTom : redemandé avec des points plus espacés, la réponse la plus fidèle est gardée (3.96.1)', async () => {
  const essai = async (t, km, rep) => { const vus = []; const bon = await plusFidele(t, km, async pas => { vus.push(pas); return rep[pas] ?? null; }); return [bon, vus]; };
  const juste = { min: 30, km: 23.3, hors: 0.1 }, faux = { min: 37, km: 23.7, hors: 0.5 };
  assert.deepEqual(await essai(juste, 23.3, {}), [juste, []], 'tracé suivi : aucune requête de plus');
  assert.deepEqual(await essai(faux, 23.3, { 1500: { ...juste, hors: 0 } }), [{ ...juste, hors: 0, pas: 1500 }, [1500]]);
  // Rien de mieux, ou pas de réponse : la première reste.
  assert.deepEqual(await essai(faux, 23.3, { 1500: { ...faux, hors: 0.9 } }), [faux, [1500, 3000]]);
  // Une longueur juste passe avant : première réponse refusée, ou absente.
  const loin = { min: 38, km: 25, hors: 9 };
  assert.equal((await essai(loin, 23.3, { 1500: { ...loin, km: 26, hors: 4 }, 3000: { ...juste, hors: 0.4 } }))[0].pas, 3000);
  assert.equal((await essai(null, 23.3, { 1500: juste }))[0].min, 30);
  assert.equal((await essai(null, 23.3, {}))[0], null);
  // Une longueur juste par hasard, sur une autre route : ignorée.
  assert.equal((await essai(loin, 23.3, { 1500: { ...juste, hors: 5 } }))[0], loin);
});

test('points d\'appui plus espacés : moins nombreux, mêmes bouts', () => {
  const pts = ligne(301), n = pas => JSON.parse(requete(pts, null, 0, pas).corps).supportingPoints;
  assert.ok(n(3000).length < n(1500).length && n(1500).length < n().length); assert.deepEqual(n(3000)[0], n()[0]); assert.deepEqual(n(3000).at(-1), n().at(-1));
});
