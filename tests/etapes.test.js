import { test } from 'node:test';
import assert from 'node:assert/strict';
import { refDe, troncons, texteSigne } from '../cost.js';
import { grandsTroncons, libelle, etapes, pointApres, exNationales, villesDePassage } from '../etapes.js';
import { joindre } from '../mixtes.js';

// Manœuvre fictive : longueur en km, noms, indices dans le tracé, panneau éventuel.
const m = (length, names, b, e, extra = {}) => ({ length, street_names: names, begin_shape_index: b, end_shape_index: e, ...extra });
const panneau = (vers, num) => ({ sign: { ...(vers ? { exit_toward_elements: [{ text: vers }] } : {}), ...(num ? { exit_number_elements: [{ text: num }] } : {}) } });

test('refDe : autoroute avant nationale avant départementale ; null sans numéro', () => {
  assert.equal(refDe({ street_names: ['N 1014', 'A 13'] }), 'A13');
  assert.equal(refDe({ street_names: ['D 960', 'N 249'] }), 'N249');
  assert.equal(refDe({ street_names: ['A 89', 'E 70'] }), 'A89');
  assert.equal(refDe({ street_names: ['Rue de la Gare'] }), null);
  assert.equal(refDe({}), null);
});

// Départ en ville, bretelle vers l'A10, sortie 24, D960, puis rues de l'arrivée.
const man = [
  m(2, ['Rue du Départ'], 0, 2),
  m(0.5, [], 2, 3, panneau('Bordeaux')),                       // bretelle d'entrée
  m(100, ['A 10', 'E 5'], 3, 10, { highway: true }),
  m(15, ['A 10'], 10, 12, { highway: true }),
  m(0.8, [], 12, 13, panneau('Cholet', '24')),                  // bretelle de sortie
  m(1, ['D 20'], 13, 14),                                       // court raccord
  m(70, ['D 960'], 14, 20),
  m(1.5, ['Rue de l\'Arrivée'], 20, 21)
];

test('troncons : regroupe par numéro, retient la direction et la sortie', () => {
  const t = troncons(man);
  assert.deepEqual(t.map(x => x.ref), [null, 'A10', 'D20', 'D960']);
  const a10 = t[1];
  assert.equal(a10.km, 115.8);                 // l'A10 et la bretelle de sortie
  assert.equal(a10.i0, 3); assert.equal(a10.i1, 13);
  assert.equal(a10.auto, true);
  assert.equal(a10.vers, 'Bordeaux');          // panneau de la bretelle d'entrée
  assert.equal(a10.sortie, '24');
  assert.equal(t[2].vers, 'Cholet');           // panneau de la bretelle de sortie
  assert.equal(t[3].km, 71.5);                 // rues de l'arrivée rattachées
});

test('texteSigne : saute les directions qui ne nomment aucun lieu', () => {
  assert.equal(texteSigne([{ text: 'Toutes Directions' }, { text: 'Cholet' }]), 'Cholet');
  for (const g of ['Toutes directions', 'Autres Directions', 'Centre-Ville', 'Centre', 'Gare SNCF', 'Hôpital', 'Z.I. Nord', 'ZA des Landes', "Zone d'activités"])
    assert.equal(texteSigne([{ text: g }]), null, g);
  assert.equal(texteSigne([{ text: 'Centre-Bretagne' }]), 'Centre-Bretagne');   // un vrai nom qui commence pareil
  assert.equal(texteSigne([{ text: 'Zanzibar' }]), 'Zanzibar');
  assert.equal(texteSigne([{ text: 'A 75' }]), 'A75');
});

test('troncons : un panneau « Toutes directions » ne donne pas de direction', () => {
  const t = troncons([m(2, ['Rue A'], 0, 1), m(0.5, [], 1, 2, panneau('Toutes Directions')), m(40, ['D 960'], 2, 9)]);
  assert.equal(t.at(-1).vers, null);
});

test('grandsTroncons : écarte les tronçons courts et les rues du départ', () => {
  const g = grandsTroncons(troncons(man));
  assert.deepEqual(g.map(x => x.ref), ['A10', 'D960']);
  assert.equal(g[0].sortie, '24');             // la sortie reste attachée à l'autoroute
  assert.equal(g[1].avant, true);
});

test('grandsTroncons : jamais plus de max, en gardant les plus longs dans l\'ordre', () => {
  const t = [10, 40, 5, 60, 8, 30, 20].map((km, j) => ({ ref: 'D' + (j + 1), km, i0: j, i1: j + 1, auto: false, vers: null, sortie: null }));
  const g = grandsTroncons(t, { max: 4 });
  assert.equal(g.length, 4);
  assert.deepEqual(g.map(x => x.ref), ['D2', 'D4', 'D6', 'D7']);
  assert.equal(g.reduce((s, x) => s + x.km, 0), 163);   // les tronçons écartés prolongent le précédent ; le premier (D1) disparaît
});

test('grandsTroncons : deux tronçons de même numéro séparés par un court se rejoignent', () => {
  const t = [['A10', 50, true], ['N10', 1, false], ['A10', 40, true]].map(([ref, km, auto], j) => ({ ref, km, i0: j, i1: j + 1, auto, vers: null, sortie: null }));
  const g = grandsTroncons(t);
  assert.equal(g.length, 1);
  assert.equal(g[0].km, 91);
});

test('grandsTroncons : trajet en ville, sans route numérotée : aucun repère', () => {
  assert.deepEqual(grandsTroncons(troncons([m(2, ['Rue A'], 0, 1), m(1, ['D 1'], 1, 2), m(0.5, ['Rue B'], 2, 3)])), []);
});

test('libelle : autoroute avec direction, sortie puis route et ville', () => {
  assert.equal(libelle({ ref: 'A10', auto: true, vers: 'Bordeaux' }), 'A10 → Bordeaux');
  assert.equal(libelle({ ref: 'A10', auto: true, vers: null }), 'A10');
  assert.equal(libelle({ ref: 'A10', auto: true, vers: 'Bordeaux' }, 'Poitiers'), 'A10 par Poitiers');   // la ville traversée l'emporte sur le panneau
  assert.equal(libelle({ ref: 'D960', auto: false, vers: 'Cholet', avant: true, sortieAvant: '24' }, 'Cholet'), 'Sortie 24, D960 par Cholet');
  assert.equal(libelle({ ref: 'D960', auto: false, vers: 'Cholet', avant: true, sortieAvant: null }), 'D960 → Cholet');
  assert.equal(libelle({ ref: 'N7', auto: false, vers: null, avant: false, sortieAvant: '3' }), 'N7');   // pas de sortie hors autoroute
});

// Tracé fictif à l'équateur : un point tous les 0,01° de longitude (≈ 1,11 km).
const pts = Array.from({ length: 22 }, (_, j) => [0, j * 0.01]);

test('pointApres : le repère se pose quelques km après le début du tronçon, sans le dépasser', () => {
  assert.deepEqual(pointApres(pts, 3, 13, 3), [0, 0.06]);
  assert.deepEqual(pointApres(pts, 3, 4, 3), [0, 0.04]);
});

test('etapes : repères numérotés, avec la ville traversée', () => {
  const loin = Array.from({ length: 22 }, (_, j) => [0, j * 0.1]);   // un point tous les 11 km
  const villes = [['Bourg', 0.01, 1.65, 30000]];   // sur la D960 (indices 14 à 20)
  const e = etapes({ pts: loin, troncons: troncons(man) }, { villes });
  assert.deepEqual(e.map(x => x.texte), ['A10 → Bordeaux', 'Sortie 24, D960 par Bourg']);
  assert.equal(e[0].p.length, 2);
});

test('etapes : trajet joint (mixtes.js) : indices décalés, tronçons de même numéro réunis', () => {
  const r1 = { km: 50, min: 30, hwKm: 50, routeKm: 0, villeKm: 0, tollKm: 0, refs: ['A10'], pts: pts.slice(0, 11), peages: [],
    troncons: [{ ref: 'A10', km: 50, i0: 0, i1: 10, auto: true, vers: 'Bordeaux', sortie: null }] };
  const r2 = { km: 60, min: 40, hwKm: 30, routeKm: 30, villeKm: 0, tollKm: 0, refs: ['A10', 'D960'], pts: pts.slice(11), peages: [],
    troncons: [{ ref: 'A10', km: 30, i0: 0, i1: 3, auto: true, vers: null, sortie: '24' }, { ref: 'D960', km: 30, i0: 3, i1: 10, auto: false, vers: null, sortie: null }] };
  const j = joindre(r1, r2, { sens: 'etape', p: pts[10] });
  assert.equal(j.troncons[1].i0, 11);
  const e = etapes(j, { villes: [] });
  assert.deepEqual(e.map(x => x.texte), ['A10 → Bordeaux', 'Sortie 24, D960']);
});

test('etapes : trajet sans tronçons (ancien format) : aucun repère', () => {
  assert.deepEqual(etapes({ pts }), []);
});

test('exNationales : une nationale déclassée, renumérotée par département, forme un seul tronçon', () => {
  const t = [['D389', 20], ['D489', 15], ['D1089', 40], ['D2089', 30], ['D915', 10], ['D6014', 12]]
    .map(([ref, km], j) => ({ ref, km, i0: j, i1: j + 1, auto: false, vers: null, sortie: null }));
  const e = exNationales(t);
  assert.deepEqual(e.map(x => x.ref), ['ex-N89', 'D915', 'D6014']);   // D915 et D6014 : numéros d'origine différents
  assert.equal(e[0].km, 105); assert.equal(e[0].i1, 4);
  assert.deepEqual(exNationales([{ ref: 'D960', km: 5, auto: false }, { ref: 'D60', km: 5, auto: false }]).map(x => x.ref), ['D960', 'D60']);
});

test('grandsTroncons : seuil relatif sur un long trajet ; direction identique au numéro ignorée', () => {
  const t = [['A89', 140, true, 'Bordeaux'], ['A711', 11, true, 'A711'], ['N89', 5, true, null]]
    .map(([ref, km, auto, vers], j) => ({ ref, km, i0: j, i1: j + 1, auto, vers, sortie: null }));
  assert.deepEqual(grandsTroncons(t).map(x => x.ref), ['A89', 'A711']);              // 6 % de 156 km ≈ 9 km : la N89 s'efface
  assert.deepEqual(grandsTroncons(t, { part: 0.1 }).map(x => x.ref), ['A89']);
  assert.equal(grandsTroncons(t)[1].vers, null);
});

test('villesDePassage : les plus peuplées dans l\'ordre du trajet, espacées, loin des bouts, sans celles déjà nommées', () => {
  const loin = Array.from({ length: 22 }, (_, j) => [0, j * 0.1]);   // 0° à 2,1° de longitude, environ 233 km
  const villes = [
    ['Depart', 0, 0.01, 900000],      // au départ : ignorée
    ['Banlieue', 0.01, 0.15, 500000], // à 17 km du départ, moins de 8 % du trajet : ignorée
    ['Voisine', 0.01, 0.85, 250000],  // à 6 km de Beta, plus peuplée : écartée (villes espacées de 10 % du trajet)
    ['Alpha', 0.01, 0.4, 60000], ['Beta', 0.01, 0.8, 300000], ['Gamma', 0.02, 1.2, 40000],
    ['Delta', 0.01, 1.5, 120000], ['Epsilon', 0.01, 1.8, 20000], ['Loin', 1, 1, 2000000]
  ];
  assert.deepEqual(villesDePassage({ pts: loin }, { villes }).map(v => v.nom), ['Alpha', 'Beta', 'Gamma', 'Delta']);
  assert.deepEqual(villesDePassage({ pts: loin }, { villes, deja: ['Beta'] }).map(v => v.nom), ['Alpha', 'Gamma', 'Delta', 'Epsilon']);
  assert.deepEqual(villesDePassage({ pts: loin }, { villes, popMin: 50000 }).map(v => v.nom), ['Alpha', 'Beta', 'Delta']);
  assert.deepEqual(villesDePassage({ pts: loin }, { villes, max: 2 })[0], { nom: 'Beta', p: [0.01, 0.8] });
});

import { pointsAPart } from '../etapes.js';

test('pointsAPart : le prix se pose là où le trajet s\'écarte des autres', () => {
  const droit = Array.from({ length: 101 }, (_, i) => [45, i / 100]);
  const arc = droit.map(([la, lo]) => [la + Math.sin(lo * Math.PI) * 0.3, lo]);   // même départ, même arrivée, au plus loin au milieu
  const ps = pointsAPart(arc, [droit]);
  assert.ok(Math.abs(ps[0][1] - 0.5) < 0.03, `${ps[0]}`);
  assert.ok(ps.length > 1 && ps.length <= 5);
  assert.equal(pointsAPart(arc, []).length, 1);   // seul sur la carte : un point, vers le milieu
  assert.ok(pointsAPart([[45, 0], [45, 1]], [droit]).length >= 1);
});

import { reseauTraces } from '../etapes.js';
test('reseauTraces : une route partagée n\'est dessinée qu\'une fois, et aucune ne manque (3.56.0)', () => {
  const ligne = (a, b, n = 200) => Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
  const tronc = ligne([47, 1], [46, 1]), est = ligne([46, 1], [45, 2]), ouest = ligne([46, 1], [45, 0]);
  const A = [...tronc, ...est.slice(1)], B = [...tronc, ...ouest.slice(1)];
  const long = l => l.reduce((s, m) => s + m.slice(1).reduce((t, p, i) => t + Math.hypot(p[0] - m[i][0], p[1] - m[i][1]), 0), 0);
  const total = 1 + 2 * Math.SQRT2;
  assert.ok(Math.abs(long(reseauTraces([A, B, A, B, B])) - total) < 0.03, 'le tronc commun compte une fois');
  assert.equal(reseauTraces([A, A]).length, 1);
  assert.ok(Math.abs(long(reseauTraces([A, B], [A])) - Math.SQRT2) < 0.03, 'la route du trajet en trait plein n\'est pas repassée');
  assert.deepEqual(reseauTraces([]), []);
});
