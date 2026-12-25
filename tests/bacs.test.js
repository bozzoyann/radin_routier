// Bacs, ferries et vignette suisse (3.67.2) : ni carburant ni usure sur l'eau, un prix fixe au lieu d'un péage au km.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyse, classe, cost, encode, DEF, PEAGE_CLASSE2 } from '../cost.js';
import { bacConnu, ouvragesTraverses, prixFixes, VIGNETTE } from '../ouvrages.js';
import { enSuisse, autorouteSuisse } from '../suisse.js';
import { joindre } from '../mixtes.js';
import { feuilleRoute, peagesPlaces, etapes } from '../etapes.js';
import { recherche } from '../recherche.js';
import { recoller } from '../recoller.js';
import { lienMaps, PROFILES, SANS_BAC } from '../routing.js';

const hiver = new Date(2026, 11, 25), ete = new Date(2026, 6, 14), pres = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);
/** Faux trajet du serveur : des morceaux bout à bout, `{vers: [lat, lon], km, min, …}`. */
function trip(de, morceaux) {
  const pts = [de], maneuvers = [];
  for (const { vers, km, min, ...m } of morceaux) {
    const a = pts.at(-1), n = 20, i0 = pts.length - 1;
    for (let k = 1; k <= n; k++) pts.push([a[0] + (vers[0] - a[0]) * k / n, a[1] + (vers[1] - a[1]) * k / n]);
    maneuvers.push({ type: 8, length: km, time: min * 60, begin_shape_index: i0, end_shape_index: pts.length - 1, ...m });
  }
  const somme = k => maneuvers.reduce((s, m) => s + m[k], 0);
  return { summary: { length: somme('length'), time: somme('time'), has_toll: maneuvers.some(m => m.toll) }, legs: [{ shape: encode(pts), maneuvers }] };
}
const LESPARRE = [45.3075, -0.9372], VERDON = [45.5675, -1.064], QUAI = [45.6173, -1.0304], ROYAN = [45.6285, -1.0281];
const route = { vers: VERDON, km: 36, min: 36, street_names: ['D 1215'] }, bac = { vers: QUAI, km: 6.4, min: 25, type: 28, ferry: true, toll: true, street_names: ['Bac Le Verdon-Royan'] };
const medoc = () => analyse(trip(LESPARRE, [route, bac, { vers: ROYAN, km: 1.6, min: 3, type: 29, street_names: ['D 25'] }]));

test('bac : une classe à part, sans correction de temps, hors des km payants', () => {
  assert.equal(classe({ type: 28, length: 6, time: 1500 }), 'bac');
  assert.equal(classe({ ferry: true, length: 6, time: 1500, highway: true }), 'bac');
  const r = medoc(), sans = analyse(trip(LESPARRE, [route]));
  pres(r.bacKm, 6.4); pres(r.km, 44); assert.equal(r.tollKm, 0); assert.deepEqual(r.peages, []);
  assert.deepEqual(r.bacs, [{ nom: 'Bac Le Verdon-Royan', km: 6.4, min: 25, i0: 20, i1: 40 }]);
  assert.ok(r.min > sans.min + 25, 'les 25 min de traversée comptent en entier');
  pres(r.hwKm + r.routeKm + r.villeKm, 37.6);
});

test('bac : ni carburant ni usure sur l\'eau, le billet dans le péage, selon la saison', () => {
  const r = medoc(), terre = 37.6;
  r.ouvrages = ouvragesTraverses(r, hiver);
  assert.deepEqual(r.ouvrages.map(o => [o.nom, o.prix, o.i, o.inconnu]), [['Bac Le Verdon – Royan', 25, -1, false]]);
  const c = cost(r, DEF);
  pres(c.wear, terre * DEF.usure); assert.ok(c.fuel < terre * 0.08 * DEF.prix); assert.equal(c.toll, 25);
  assert.equal(prixFixes(r, ete)[0].prix, 44);
  // Sans les ouvrages lus (premier tri, cost.js enLice), le billet compte déjà ; un fourgon paie le même.
  delete r.ouvrages;
  assert.equal(cost(r, { ...DEF, jour: Math.floor(+hiver / 864e5) }).toll, 25);
  assert.equal(cost(r, { ...DEF, jour: Math.floor(+hiver / 864e5), gabarit: 'fourgon' }).toll, 25);
  assert.equal(cost(r, { ...DEF, rembourse: true, jour: Math.floor(+hiver / 864e5) }).eur, cost(r, DEF).fuel + cost(r, DEF).wear);
});

test('bac inconnu : le billet est signalé, pas inventé ; bacs de Seine et de Loire gratuits', () => {
  const mer = analyse(trip([43.69, 7.28], [{ vers: [41.92, 8.74], km: 250, min: 390, type: 28, ferry: true, street_names: ['Ajaccio (F)', 'Nice - Ajaccio'] }]));
  const [o] = prixFixes(mer, ete);
  assert.deepEqual([o.nom, o.prix, o.inconnu, o.gratuit], ['Nice - Ajaccio', 0, true, false]);
  const c = cost(mer, DEF);
  assert.equal(c.wear, 0); assert.equal(c.fuel, 0); assert.equal(mer.tollKm, 0);
  assert.equal(bacConnu([49.43, 0.82]).prix(ete), 0); assert.equal(bacConnu([47.21, -1.75]).prix(ete), 0);
  assert.equal(bacConnu([48, 2]), undefined);
});

test('has_toll sans manœuvre payante : les km d\'autoroute, comme avant ; avec un bac payant, non', () => {
  const t = trip([45, 0], [{ vers: [45, 1], km: 80, min: 45, highway: true, street_names: ['A 9'] }]);
  t.summary.has_toll = true;
  pres(analyse(t).tollKm, 80);
  const u = trip([45, 0], [{ vers: [45, 1], km: 80, min: 45, highway: true, street_names: ['A 75'] }, bac]);
  assert.equal(analyse(u).tollKm, 0);
});

test('enSuisse : les villes de part et d\'autre de la frontière', () => {
  for (const p of [[46.2, 6.14], [46.52, 6.63], [47.55, 7.59], [47.42, 9.37], [46.32, 7.99], [46.0, 8.95], [47.42, 7.08]]) assert.ok(enSuisse(p), p.join());
  for (const p of [[45.9, 6.13], [46.19, 6.24], [46.9, 6.35], [47.59, 7.55], [47.75, 7.34], [45.81, 9.08], [47.24, 9.6], [47.06, 6.6], [48.85, 2.35]]) assert.ok(!enSuisse(p), p.join());
  assert.ok(autorouteSuisse(['A1', 'E 25'], [46.52, 6.63]));
  assert.ok(!autorouteSuisse(['A 40'], [46.2, 6.14]), 'autoroute française qui longe la frontière');
});

const suisse = { vers: [46.78, 6.64], km: 70, min: 42, highway: true, toll: true, street_names: ['A1', 'E 25'] };
const parSuisse = () => analyse(trip([46.23, 6.09], [suisse, { vers: [46.99, 6.93], km: 35, min: 22, highway: true, toll: true, street_names: ['A5'] }, { vers: [47.3, 7.0], km: 40, min: 45, street_names: ['18'] }]));

test('Suisse : une vignette, pas un péage au kilomètre ; déjà achetée, elle ne compte plus', () => {
  const r = parSuisse();
  assert.equal(r.tollKm, 0); assert.deepEqual(r.peages, []); assert.equal(r.suisse.length, 2);
  assert.equal(cost(r, DEF).toll, VIGNETTE); assert.equal(cost(r, { ...DEF, gabarit: 'fourgon' }).toll, VIGNETTE);
  assert.ok(PEAGE_CLASSE2 > 1);
  assert.equal(cost(r, { ...DEF, vignette: true }).toll, 0);
  assert.equal(ouvragesTraverses(r, hiver, { vignette: true })[0].gratuit, true);
  // Deux moitiés jointes : une seule vignette, et l'indice de la seconde suit le tracé.
  const j = joindre(r, parSuisse(), { sens: 'rejoint' });
  assert.equal(prixFixes(j, hiver).length, 1); assert.equal(j.suisse[2].i0, r.pts.length);
  assert.equal(joindre(medoc(), medoc(), { sens: 'rejoint' }).bacs.length, 2);
});

test('feuille de route : le bac est une étape, « Jusqu\'au bac » avant lui ; prix au bon endroit', () => {
  const r = medoc();
  r.ouvrages = ouvragesTraverses(r, hiver);
  const { peages } = peagesPlaces(r, { toll: cost(r, DEF).toll }), f = feuilleRoute(r, { arrivee: 'Royan', peages, villes: [] });
  assert.deepEqual(f.map(e => [e.ref, e.bac || null, !!e.auBac, e.vers, Math.round(e.km)]), [['D1215', null, true, null, 36], [null, 'Bac Le Verdon-Royan', false, null, 6], ['D25', null, false, 'Royan', 2]]);
  assert.deepEqual(f.map(e => e.peages.map(p => p.prix)), [[], [25], []]);
  assert.ok(etapes(r, { villes: [] }).every(e => e.texte.startsWith('D')), 'pas de repère de route sur l\'eau');
  const s = parSuisse(); s.ouvrages = ouvragesTraverses(s, hiver);
  const g = feuilleRoute(s, { arrivee: 'Ici', peages: peagesPlaces(s, { toll: VIGNETTE }).peages, villes: [] });
  assert.deepEqual(g[0].peages, [{ texte: 'Vignette suisse', prix: VIGNETTE, environ: false }]);
  assert.equal(g.slice(1).flatMap(e => e.peages).length, 0);
});

test('en Suisse, le premier nom du panneau : la liste des villes est française', () => {
  const panneau = { sign: { exit_toward_elements: ['Neuchâtel', 'Bern', 'Besançon'].map(text => ({ text })) } };
  const r = analyse(trip([46.23, 6.09], [{ ...suisse, ...panneau }, { vers: [47.3, 7.0], km: 40, min: 45, street_names: ['D 9'] }]));
  assert.equal(feuilleRoute(r, { arrivee: 'Ici' })[0].vers, 'Neuchâtel');
});

test('recherche : un bac sur la route, deux demandes de plus sans bateau ; sinon rien de plus', async () => {
  const A = { lat: LESPARRE[0], lon: LESPARRE[1] }, B = { lat: ROYAN[0], lon: ROYAN[1] }, vus = [];
  const parTerre = trip(LESPARRE, [{ vers: [44.9, -0.5], km: 90, min: 70, highway: true, toll: true, street_names: ['A 10'] }, { vers: ROYAN, km: 120, min: 80, street_names: ['D 730'] }]);
  const m = recherche(A, B, async (de, vers, prof) => { vus.push(prof); return [prof.auto.use_ferry === 0 ? parTerre : trip(LESPARRE, [route, bac, { vers: ROYAN, km: 1.6, min: 3, street_names: ['D 25'] }])]; });
  const pas = [];
  for await (const x of m.itineraires()) pas.push(x);
  assert.deepEqual(vus.slice(-2), SANS_BAC);
  assert.equal(vus.length, PROFILES.length + 2, 'le bac est payant pour le serveur : aucune réponse devinée');
  assert.deepEqual(pas.at(-1), { n: 12, sur: 12, fini: true }); assert.equal(pas.filter(x => x.fini).length, 1);
  assert.deepEqual(m.trouves.map(r => r.bacKm > 0), [true, false]);
});

test('recollage : sur l\'eau, le billet et rien d\'autre', async () => {
  const pt = ([lat, lon]) => ({ lat, lon }), bout = { vers: ROYAN, km: 1.6, min: 3, street_names: ['D 25'] };
  // Deux façons d'aller au bac, deux d'en repartir : le recollage prend la meilleure de chaque.
  const lent = [{ ...route, km: 36, min: 60 }, bac, bout], vite = [route, bac, { ...bout, min: 9 }];
  const recus = [lent, vite].map(m => { const t = trip(LESPARRE, m); return { de: pt(LESPARRE), vers: pt(ROYAN), trip: t, pts: analyse(t).pts }; });
  for (const r of await recoller(recus, pt(LESPARRE), pt(ROYAN))) { pres(r.bacKm, 6.4, 0.01); assert.equal(r.bacs.length, 1); assert.equal(r.tollKm, 0); }
});

test('lienMaps : éviter les bacs, avec ou sans les péages', () => {
  const l = o => new URL(lienMaps({ de: LESPARRE, a: ROYAN, ...o })).searchParams.get('avoid');
  assert.equal(l({}), null); assert.equal(l({ sansPeage: true }), 'tolls'); assert.equal(l({ sansBac: true }), 'ferries'); assert.equal(l({ sansPeage: true, sansBac: true }), 'tolls,ferries');
});
