import { test } from 'node:test';
import assert from 'node:assert/strict';
import { refDe, troncons, texteSigne } from '../cost.js';
import { villesCarte, direction, nomPeage, peagesPlaces, lirePanneaux, lireBourgs, feuilleRoute, numSortie, routesLues } from '../etapes.js';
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

test('troncons : tous les lieux du panneau, dans l\'ordre, sans les mentions générales (3.67.1)', () => {
  const noms = l => ({ sign: { exit_toward_elements: l.map(text => ({ text })) } });
  const t = troncons([m(10, ['A 1'], 0, 1), m(0.5, [], 1, 2, noms(['Bourg', 'Toutes directions', 'Pont', 'Centre-ville', 'Val'])), m(40, ['A 2'], 2, 9)]);
  assert.equal(t[1].vers, 'Bourg | Pont | Val');
});

// Tracé fictif à l'équateur : un point tous les 0,01° de longitude (≈ 1,11 km).
const pts = Array.from({ length: 22 }, (_, j) => [0, j * 0.01]);

test('villesCarte : les plus peuplées d\'abord, espacées, loin des bouts (3.76.0)', () => {
  const loin = Array.from({ length: 22 }, (_, j) => [0, j * 0.1]);   // 0° à 2,1° de longitude, environ 233 km
  const villes = [
    ['Depart', 0, 0.01, 900000],      // au départ : ignorée
    ['Banlieue', 0.01, 0.15, 500000], // à 17 km du départ, moins de 8 % du trajet : ignorée
    ['Voisine', 0.01, 0.85, 250000],  // à 6 km de Beta, moins peuplée : écartée (villes espacées de 10 % du trajet)
    ['Alpha', 0.01, 0.4, 60000], ['Beta', 0.01, 0.8, 300000], ['Gamma', 0.02, 1.2, 40000],
    ['Delta', 0.01, 1.5, 120000], ['Epsilon', 0.01, 1.8, 20000], ['Loin', 1, 1, 2000000]
  ];
  const noms = o => villesCarte({ pts: loin }, { villes, ...o }).map(v => v.nom);
  assert.deepEqual(noms({ max: 4 }), ['Beta', 'Delta', 'Alpha', 'Gamma']);
  assert.deepEqual(noms(), ['Beta', 'Delta', 'Alpha', 'Gamma', 'Epsilon'], 'la fin du trajet, longue et vide, reçoit la sienne');
  assert.deepEqual(noms({ grandes: 1, max: 1 }), ['Beta']);
  assert.deepEqual(villesCarte({ pts: loin }, { villes })[0].ps, [[0, 0.8]], 'le point est sur le tracé, à la hauteur de la ville');
  assert.deepEqual(villesCarte({ pts: [] }), []);
});

test('villesCarte : un bourg au milieu de chaque long trou, sept noms au plus (3.76.0)', () => {
  const bourg = (nom, km) => villeA(nom, km, 0).slice(0, 3), r = { pts: est(400) }, villes = [villeA('Cité', 100, 90000)];
  // Trou de 300 km après Cité : le plus gros bourg de sa moitié centrale (175 à 325 km), puis on recommence de part et d'autre.
  const bourgs = [bourg('Gros', 110), bourg('Milieu', 220), bourg('Petit', 250), bourg('Suite', 310)];
  assert.deepEqual(villesCarte(r, { villes, bourgs }).map(v => v.nom), ['Cité', 'Milieu', 'Suite', 'Petit']);
  assert.deepEqual(villesCarte(r, { villes }).map(v => v.nom), ['Cité'], 'sans la liste des bourgs, les villes seules');
  assert.equal(villesCarte(r, { villes: [], bourgs: Array.from({ length: 79 }, (_, i) => bourg(`B${i}`, 5 * i + 5)), max: 3 }).length, 3);
});

test('villesCarte : la route prise à la hauteur de la ville, pas le bout de rocade', () => {
  const r = trajet([['A1', 190], ['N844', 10], ['A2', 100], [null, 100, { e: 'E99' }]]), refs = villesCarte(r, { villes: [villeA('Cité', 195, 90000), villeA('Bourg', 340, 30000)] }).map(v => [v.nom, v.ref]);
  assert.deepEqual(refs, [['Cité', 'A1'], ['Bourg', 'E99']], 'et son numéro européen, faute de mieux');
  assert.equal(villesCarte({ pts: est(400) }, { villes: [villeA('Cité', 195, 90000)] })[0].ref, null);
});

test('villesCarte : la métropole contournée, pas sa banlieue', () => {
  const r = { pts: est(400) }, loin = (nom, km, nord, pop) => { const v = villeA(nom, km, pop); v[1] += nord / 111.2; return v; };
  assert.deepEqual(villesCarte(r, { villes: [loin('Métropole', 200, 8, 300000), loin('Banlieue', 195, 2, 50000), loin('Trop loin', 100, 8, 50000)] }).map(v => v.nom), ['Métropole']);
});

test('villesCarte : en Suisse, aucune ville française d\'en face', () => {
  const pts = Array.from({ length: 41 }, (_, i) => [46.2 + i * 0.02, 6.1 + i * 0.03]), en = parLa => villesCarte({ pts }, { villes: [['Bord', ...pts[parLa], 50000]] }).length;
  assert.equal(en(20), 0);
});

test('bourgs-data : les bourgs de la carte, sans les villes repères ni les banlieues', async () => {
  const { BOURGS } = await import('../bourgs-data.js'), { VILLES } = await import('../villes-data.js'), noms = new Set(BOURGS.map(b => b[0]));
  assert.ok(BOURGS.length > 1500 && BOURGS.every(([n, la, lo]) => n && la > 41 && la < 51.5 && lo > -5.5 && lo < 10));
  for (const n of ['Crest', 'Saulieu', 'Bourgoin-Jallieu']) assert.ok(noms.has(n), n);
  assert.ok(!noms.has('Vénissieux') && !VILLES.slice(0, 50).some(v => noms.has(v[0])));
});

/* ---------- Feuille de route (3.61.0) ---------- */

test('direction : le lieu d\'un panneau, sans « centre » ni numéro de route', () => {
  const cas = { 'Nice-Centre': 'Nice', 'Pau - Centre': 'Pau', 'Metz - Nancy': 'Metz, Nancy', 'Sᵗ-Malo': 'Saint-Malo', SAVONA: 'Savona', sète: 'Sète', 'La-Ferté-Bernard': 'La Ferté-Bernard',
    'Lyon par A 5': 'Lyon', 'Rouen péage': 'Rouen', A77: null, 'A 4 - A 1 (Paris)': null, Est: null, 'Rocade Est': null, 'Tunnel sous Fourvière': null, 'Turin-Milan': 'Turin-Milan', 'Bourg-en-Bresse': 'Bourg-en-Bresse',
    '[A 5] Bourg': 'Bourg', 'Clermont Fd': 'Clermont-Ferrand', 'Clermont-Fd': 'Clermont-Ferrand', 'Clermont Ferrand': 'Clermont-Ferrand' };
  Object.assign(cas, { 'S 41': null, 'Autoroute A7': null, 'Vers N1': null, 'Cap 38': null, 'Circuit des 24 H.': null, 'Passage du Pont': null, 'Cimetière': null, 'Voie Georges Pompidou': null, 'Évry - A 6': 'Évry',
    'Paris / Charles de Gaulle': 'Paris, Charles de Gaulle', 'Mûrs-Erigné – Loire': 'Mûrs-Erigné, Loire', 'Le Passage': 'Le Passage', 'Parçay-Meslay': 'Parçay-Meslay', Voiron: 'Voiron', Espalion: 'Espalion' });   // 3.67.3
  for (const [a, b] of Object.entries(cas)) assert.equal(direction(a), b, a);
  for (const x of [null, '104']) assert.equal(direction(x), null);
  // 3.82.1 : l'écriture officielle, deux villes collées, ce qui n'est pas un lieu.
  const neufs = { 'St Dizier': 'Saint-Dizier', Montelimar: 'Montélimar', 'Aix en Provence': 'Aix-en-Provence', 'Conflans Ste Honorine': 'Conflans-Sainte-Honorine', 'Lons le S.': 'Lons-le-Saunier', 'La Roche-sur-Yon.': 'La Roche-sur-Yon',
    'Dijon Beaune (péage)': 'Dijon, Beaune', 'Cergy Pontoise': 'Cergy-Pontoise', 'Niort - ': 'Niort', '\u200b Pontoise': 'Pontoise', 'St Laurent': 'Saint-Laurent', 'Dijon - Zone Industrielle': 'Dijon', "Antony -Zone d'activités": 'Antony',
    'Zone Industrielle': null, 'Autres Directions': null, 'Hôtel de police': null, 'P+R Vallier': null, 'Lac de Serre-Ponçon': null, "Aire d'Hattencourt": null, 'Aire-sur-la-Lys': 'Aire-sur-la-Lys', Lacanau: 'Lacanau', Garennes: 'Garennes' };
  for (const [a, b] of Object.entries(neufs)) assert.equal(direction(a), b, a);
});

test('nomPeage : la gare d\'un ticket, lisible', () => {
  const cas = { 'MONTREUIL (REIMS)': 'Reims', 'BOURGES (LIM.CONC.)': 'Bourges', 'NIORT-S': 'Niort', 'TOURS-C/MONNAIE': 'Monnaie', 'BELLEVILLE S/SAONE': 'Belleville-sur-Saone', 'ABBEVILLE EST N°22': 'Abbeville Est',
    'CLERMONT-BARRIERE': 'Clermont', 'PARIS / NOISY-LE-GRAND (péage de Coutevroult)': 'Coutevroult', 'GALLARGUES (F)': 'Gallargues',
    'LA FOLIE-B/PARIS': 'Saint-Arnoult', 'ARRAS NORD (A26) N°7': 'Arras Nord', 'HORDAIN (péage d\'Hordain)': 'Hordain', 'FONTENAY /LOING': 'Fontenay-sur-Loing', 'PONT D AIN': 'Pont d\'Ain', 'TARARE EST F': 'Tarare Est', 'A150 BARENTIN': 'Barentin', 'PEAGE DE MONTESSON TARIF DE BASE': 'Montesson',
    'CRIQUEBEUF N°20 à MAISON-BRÛLEE N°24 / ROUEN LES ESSARTS (A139)': 'Criquebeuf' };
  Object.assign(cas, { 'LE MANS ZI NORD': 'Le Mans Nord', 'NIMES CENTRE': 'Nîmes Centre', 'MACON SUD': 'Mâcon Sud', 'ST AMAND-MONTROND': 'Saint-Amand-Montrond', 'ST ROMAIN SUR CHER': 'Saint-Romain-sur-Cher', 'ST JEAN DE LUZ SUD': 'Saint-Jean-de-Luz Sud', 'ST QUENTIN FAL. BARRIERE': 'Saint-Quentin', 'NICE ST ISIDORE': 'Nice Saint-Isidore' });
  for (const [a, b] of Object.entries(cas)) assert.equal(nomPeage(a), b, a);
});

// Tracé droit vers l'est, un point tous les 5 km ; tronçons bout à bout.
const est = km => Array.from({ length: km / 5 + 1 }, (_, i) => [47, i * 5 / (111.2 * Math.cos(47 * Math.PI / 180))]);
const bouts = l => { let i = 0; return l.map(([ref, km, plus = {}]) => ({ ref, km, i0: i, i1: (i += km / 5), auto: ref?.[0] === 'A', vers: null, sortie: null, ...plus })); };
const trajet = l => ({ pts: est(l.reduce((s, x) => s + x[1], 0)), troncons: bouts(l) });
const villeA = (nom, km, pop) => [nom, 47, km / (111.2 * Math.cos(47 * Math.PI / 180)), pop];

test('feuilleRoute : les grandes lignes, dans l\'ordre, sans perdre de km', () => {
  const r = trajet([[null, 5], ['D1', 40], ['N2', 5], ['D1', 30], ['A3', 70], ['A4', 150, { sortie: '12' }], ['N5', 60, { vers: 'Cap' }], ['N6', 40, { vers: 'Cap' }], ['N7', 25, { vers: 'Phare' }], ['D8', 5], ['D9', 5]]);
  const f = feuilleRoute(r, { villes: [villeA('Bourg', 145, 145000), villeA('Pont', 220, 50000), villeA('Grande', 290, 220000)] });
  assert.deepEqual(f.map(e => e.ref), ['D1', 'A3', 'A4', 'N5', 'N6', 'N7']);
  assert.deepEqual(f.map(e => e.km), [80, 70, 150, 60, 40, 35]);               // les rues du départ et le retour sur la D1 dedans
  assert.equal(f[0].i0, 0); assert.equal(f.at(-1).i1, r.pts.length - 1);        // la carte montre tout le trajet, sans trou
  assert.deepEqual(f.map(e => e.vers), ['Bourg', 'Bourg', 'Grande', 'Cap', 'Cap', 'Phare']);
  assert.deepEqual([f[2].sortie, f[3].sortie], [{ n: '12', ref: null }, null]); assert.deepEqual(f.at(-1).puis, ['D8', 'D9']);
  assert.deepEqual(f[0].puis, [], 'on revient sur la D1 : la N2 ne se dit pas');
  assert.deepEqual(feuilleRoute({ pts: [], troncons: [] }), []);
});

test('feuilleRoute : au plus `max` étapes ; même direction réunie d\'abord', () => {
  const l = [['D1', 50], ['A2', 50], ['N3', 60, { vers: 'Cap' }], ['N4', 40, { vers: 'Cap' }], ['A5', 50], ['D6', 30], ['A7', 50]];
  assert.equal(feuilleRoute(trajet(l), { villes: [] }).length, 7);   // sept par défaut (3.62.2)
  assert.equal(feuilleRoute(trajet([...l, ['N8', 50], ['A9', 50]]), { villes: [] }).length, 7);
  const f = feuilleRoute(trajet(l), { max: 6, villes: [] });
  assert.deepEqual(f.map(e => e.ref), ['D1', 'A2', 'N3', 'A5', 'D6', 'A7']); assert.deepEqual(f[2].puis, ['N4']);
  for (const max of [1, 3, 5]) { const g = feuilleRoute(trajet(l), { max, villes: [] }); assert.equal(g.length, max); assert.equal(g.reduce((s, e) => s + e.km, 0), 330); }
});

test('feuilleRoute : un panneau dont on s\'éloigne n\'est pas la direction', () => {
  const villes = [villeA('Paris', -100, 2e6), villeA('Bourg', 90, 33000)];
  assert.equal(feuilleRoute(trajet([['D1', 20], ['A2', 80, { vers: 'Paris' }], ['N7', 60]]), { villes })[1].vers, 'Bourg');
  assert.equal(feuilleRoute(trajet([['D1', 20], ['A2', 80, { vers: 'Lyon' }], ['N7', 60]]), { villes })[1].vers, 'Lyon');   // ville inconnue de la liste : on croit le panneau
  assert.equal(feuilleRoute(trajet([['D1', 60]]), { villes: [] })[0].vers, null); assert.equal(feuilleRoute(trajet([['D1', 60]]), { villes: [], arrivee: 'Ici' })[0].vers, 'Ici');
});

test('feuilleRoute : sur un panneau qui nomme plusieurs lieux, le bon (3.67.1)', () => {
  const villes = [villeA('Val', 20, 9000), villeA('Bourg', 100, 50000), villeA('Pont', 300, 120000), villeA('Loin', 900, 200000), villeA('Derriere', -60, 300000)];
  const vers = (noms, arrivee) => { const [e] = feuilleRoute(trajet([['A1', 100, { vers: noms }], ['N2', 200]]), { villes, arrivee }); return `${e.vers}${e.lu ? ', lu' : ', déduit'}`; };
  assert.equal(vers('Val | Arrivée | Bourg', 'Arrivée'), 'Arrivée, lu', 'l\'arrivée d\'abord');
  assert.equal(vers('Hameau | Bourg | Derriere'), 'Bourg, lu', 'une ville où l\'on passe, pas un hameau ni une ville derrière soi');
  assert.equal(vers('Val | Bourg'), 'Bourg, lu', 'celle qui sert jusqu\'au bout de l\'étape');
  assert.equal(vers('Bourg | Pont'), 'Pont, lu', 'la plus grande de celles où l\'on passe');
  assert.equal(vers('Loin | Val'), 'Loin, lu', 'le premier nom, s\'il sert plus longtemps que la petite ville dépassée');
  assert.equal(vers('Hameau | Loin'), 'Loin, lu', 'plutôt qu\'un hameau inconnu, une grande ville dans ce sens');
  assert.equal(vers('Périphérique | Loin'), 'Bourg, déduit', 'une ville lointaine citée en second ne dit rien');
  assert.equal(vers('Derriere | Hameau'), 'Bourg, déduit');
});

test('feuilleRoute : sur l\'autoroute, l\'arrivée s\'annonce de loin si c\'est une grande ville (3.67.1)', () => {
  const villes = [villeA('Bourg', 200, 40000), villeA('Cité', 400, 800000), villeA('Hameau', 400, 900)], panneaux = { poles: new Set(['cite']), vertes: new Map() };
  const dir = (arrivee, l = [['A1', 400]]) => feuilleRoute(trajet(l), { villes, arrivee, panneaux })[0].vers;
  assert.equal(dir('Cité'), 'Cité', 'pas la petite ville du milieu');
  assert.equal(dir('Hameau'), 'Bourg', 'un village d\'arrivée ne s\'annonce pas');
  assert.equal(dir('Cité', [['N1', 400]]), 'Bourg', 'ni une grande ville, sur une route ordinaire');
  assert.equal(dir('Cité', [['A1', 200], ['N1', 200]]), 'Bourg', 'ni une arrivée loin de la fin de l\'autoroute');
});

test('feuilleRoute : la ville du panneau passée bien avant la fin, la direction suivante se dit (3.64.1)', () => {
  const villes = [villeA('Bourg', 100, 90000), villeA('Pont', 180, 20000), villeA('Bout', 235, 50000), villeA('Loin', 290, 80000)];
  const suite = (l, plus = {}) => feuilleRoute(trajet(l), { villes, ...plus })[0].suite;
  assert.equal(suite([['N4', 230, { vers: 'Bourg' }], ['A5', 70]]), 'Bout');                       // Bourg à 100 km, puis 130 km de route : la plus grande ville devant
  assert.equal(suite([['N4', 130, { vers: 'Bourg' }], ['A5', 170]]), '', 'plus que 30 km : rien à ajouter');
  assert.equal(suite([['N4', 230, { vers: 'Loin' }], ['A5', 70]]), '', 'la ville du panneau est encore devant');
  assert.equal(suite([['A4', 230, { vers: 'Inconnue' }], ['N5', 70]]), '', 'ville absente de la liste : on ne sait pas');
  assert.equal(suite([['N4', 230, { vers: 'Bourg' }], ['A5', 70]], { villes: [villeA('Bourg', 100, 90000), villeA('Avant', 130, 60000), villeA('Pont', 200, 20000)] }), 'Pont', 'plutôt la ville qui sert jusqu\'au bout');
  assert.equal(suite([['N4', 230, { vers: 'Bourg' }], ['A5', 70]], { villes: [villeA('Bourg', 100, 90000), villeA('Banlieue', 200, 20000), villeA('Capitale', 206, 200000)].map((v, i) => i === 2 ? [v[0], 47.07, v[2], v[3]] : v) }), 'Capitale', 'la grande ville, pas sa banlieue');
  const deux = [['N4', 160, { vers: 'Bourg' }], ['D6', 80], ['A5', 60, { vers: 'Loin' }]];
  assert.equal(suite(deux, { max: 2 }), 'D6 vers Bout', 'la ville vient après le changement de route');
  assert.equal(suite([['N4', 200, { vers: 'Bourg' }], ['D6', 30], ['A5', 70]], { max: 2, villes: villes.filter(v => v[0] !== 'Bout') }), 'Pont, D6', 'et avant, si on y passe avant');
});

test('feuilleRoute : la grande ville plutôt que sa banlieue, 25 km autour de Paris (3.65.1)', () => {
  const vers = (villes, l = [['A4', 200], ['N5', 40]], arrivee = 'Ici') => feuilleRoute(trajet(l), { villes, arrivee })[0].vers;
  const paris = villeA('Paris', 200, 2e6), proche = villeA('Palaiseau', 180, 35000);
  assert.equal(vers([paris, proche]), 'Paris');
  assert.equal(vers([villeA('Moyenne', 200, 200000), proche].map((v, i) => i ? v : [v[0], 47.12, v[2], v[3]])), 'Palaiseau', 'à 20 km d\'une ville moyenne : pas sa banlieue');
  assert.equal(vers([villeA('Paris', 0, 2e6), villeA('Sartrouville', 18, 52000)], [['A4', 30], ['N5', 170]]), 'Ici', 'la banlieue de la ville qu\'on quitte');
});
test('feuilleRoute : un panneau lu loin dans l\'étape n\'en dit pas la direction (3.65.0)', () => {
  const villes = [villeA('Bourg', 100, 90000)], un = l => { const e = feuilleRoute(trajet(l), { villes })[0]; return [e.vers, e.lu]; };
  assert.deepEqual(un([['A4', 60], ['A4', 90, { vers: 'Hameau' }], ['N5', 70]]), ['Bourg', false], 'lu à 60 km sur 150 : une sortie');
  assert.deepEqual(un([['A4', 30], ['A4', 120, { vers: 'Hameau' }], ['N5', 70]]), ['Hameau', true], 'lu à 30 km : gardé');
  assert.deepEqual(un([['A4', 150, { vers: 'Hameau', vu: 60 }], ['N5', 70]]), ['Bourg', false], 'lu au milieu du tronçon');
  assert.deepEqual(un([['A4', 260, { vers: 'Hameau' }], ['N5', 70]]), ['Bourg', false], 'une petite commune pour 260 km d\'autoroute');
  // Hors autoroute, 80 km et plus : seulement une ville connue, près du trajet (3.65.1).
  assert.deepEqual(un([['N4', 100, { vers: 'Hameau' }], ['A5', 70]]), ['Bourg', false], 'un hameau pour 100 km');
  assert.deepEqual(un([['N4', 70, { vers: 'Hameau' }], ['A5', 70]]), ['Hameau', true], 'pour 70 km, si');
  const loin = [...villes, ['Capitale', 47.8, 1.5, 900000]], vers = l => feuilleRoute(trajet(l), { villes: loin })[0].vers;
  assert.equal(vers([['N4', 100, { vers: 'Capitale' }], ['A5', 70]]), 'Bourg', 'une grande ville, mais à 80 km du trajet');
  assert.equal(vers([['A4', 100, { vers: 'Capitale' }], ['N5', 70]]), 'Capitale', 'une autoroute annonce loin');
});

test('feuilleRoute : la direction de l\'étape suivante, seulement si la route en approche (3.67.0)', () => {
  const vers = (l, villes) => feuilleRoute(trajet(l), { villes, arrivee: 'Ici' })[0].vers;
  const loin = ['Capitale', 47.8, 2.6, 900000], pres = villeA('Cap', 150, 5000);   // la capitale : jamais à moins de 90 km
  assert.equal(vers([['D1', 110], ['N10', 60, { vers: 'Capitale' }], ['D9', 40]], [loin]), 'Ici', 'une ville que la route n\'approche pas : l\'arrivée');
  assert.equal(vers([['D1', 110], ['N10', 60, { vers: 'Cap' }], ['D9', 40]], [pres]), 'Cap', 'une ville qu\'on approche');
  assert.equal(vers([['D1', 118], ['N5', 60, { vers: 'Hameau' }], ['D9', 40]], []), 'Ici', 'un lieu inconnu, 118 km avant : l\'arrivée');
  assert.equal(vers([['D1', 60], ['N5', 60, { vers: 'Hameau' }], ['D9', 40]], []), 'Hameau', '60 km avant, si');
  assert.equal(vers([['A1', 110], ['A2', 90, { vers: 'Capitale' }], ['D9', 40]], [loin]), 'Capitale', 'une autoroute annonce loin');
  const dernier = (km, arrivee) => feuilleRoute(trajet([['D1', 60], ['A2', km, { vers: 'Hameau' }]]), { villes: [], arrivee })[1].vers;
  assert.equal(dernier(118, 'Ici'), 'Ici', 'dernière étape : un hameau pour 118 km ne vaut pas l\'arrivée');
  assert.equal(dernier(118, null), 'Hameau', 'arrivée sans nom : le panneau');
  assert.equal(dernier(40, 'Ici'), 'Ici', 'même court : rien ne dit que le hameau est du bon côté');
  const e = feuilleRoute(trajet([['D1', 60], ['D2', 20, { vers: 'Hameau' }]]), { villes: [], arrivee: 'Hameau' })[1];
  assert.deepEqual([e.vers, e.lu], ['Hameau', true], 'le panneau qui nomme l\'arrivée est bien lu');
});

test('feuilleRoute : couleur du panneau, bleu, vert ou blanc', () => {
  const r = trajet([['D1', 60], ['A2', 60], ['N3', 60], ['D4', 60]]), villes = [villeA('Bourg', 50, 9000), villeA('Grande', 110, 90000), villeA('Verte', 170, 60000), villeA('Village', 175, 99000)];
  const pts = r.pts.slice(24, 37).map(p => p.map(x => Math.round(x * 100)).join(',')).join(',');
  const panneaux = lirePanneaux({ POLES: ['verte', 'grande'], VERTES: `\nN3:${pts}\nD9:0,0` });
  const f = feuilleRoute(r, { villes, arrivee: 'Verte', panneaux });
  assert.deepEqual(f.map(e => [e.vers, e.panneau]), [['Bourg', 'blanc'], ['Grande', 'bleu'], ['Verte', 'vert'], ['Verte', 'blanc']]);   // D4 : hors du réseau vert
  assert.equal(feuilleRoute(r, { villes })[2].panneau, 'blanc', 'sans les données : blanc');
  const lus = feuilleRoute(trajet([['D1', 20], ['A2', 80, { vers: 'Grande' }], ['N3', 60]]), { villes, arrivee: 'Verte' });
  assert.deepEqual(lus.map(e => e.lu), [false, true, false], 'panneau lu ou direction déduite');
});

test('peagesPlaces : chaque péage à sa place, le total juste', () => {
  const r = { ...trajet([['A1', 100], ['A2', 100], ['N3', 50], ['A4', 50]]), peages: [{ km: 100, i0: 0, i1: 20 }, { km: 100, i0: 20, i1: 40 }, { km: 40, i0: 50, i1: 58 }, { km: 2, i0: 58, i1: 60 }],
    tickets: [{ troncons: [0, 1], billets: [['DEPART SUD', 'VILLE (LA PORTE)', 21, 33]], p1: 21, p2: 33 }], ouvrages: [{ i: 3, nom: 'Pont', prix: 6 }] };
  const gares = [{ nom: 'DEPART SUD', pos: [{ p: r.pts[0] }] }], { peages, entrees } = peagesPlaces(r, { toll: 31, gares });
  assert.deepEqual(peages, [{ i: 60, texte: 'Pont', prix: 6, environ: false }, { i: 40, texte: 'Péage à La Porte', prix: 21, environ: false }, { i: 58, texte: 'Péage', prix: 4, environ: true }]);
  assert.deepEqual(entrees, [{ i: 0, nom: 'Depart Sud' }]);
  assert.deepEqual(peagesPlaces(r, { gares: [{ nom: 'DEPART SUD', pos: [{ p: r.pts[30] }] }] }).entrees, [], 'gare loin du tracé : on ne la nomme pas');
  assert.equal(peagesPlaces(r, { classe: 2, toll: 42, facteur: 1.5 }).peages.reduce((s, p) => s + p.prix, 0), 42);
  const f = feuilleRoute(r, { peages, villes: [] });
  assert.deepEqual(f.map(e => e.peages.map(p => p.prix)), [[], [21], [], [6, 4]]);
});

test('feuilleRoute : le péage avant les routes qui le suivent (3.75.1)', () => {
  const r = trajet([[null, 5], ['D1', 75], ['A3', 70], ['A4', 150], ['N5', 60, { vers: 'Cap' }], ['N6', 40, { vers: 'Cap' }], ['N7', 25, { vers: 'Phare' }], ['D8', 5], ['D9', 5]]), f = i => feuilleRoute(r, { peages: [{ i, texte: 'Péage à Ville', prix: 9 }], villes: [] }).at(-1);
  assert.deepEqual(f(85).puis, ['D8', 'D9']); assert.equal(f(85).payeAvant, true); assert.equal(f(87).payeAvant, false, 'payé plus loin');
});

test('troncons : numéro européen d\'une route sans numéro français', () => {
  const t = troncons([m(40, ['E 60'], 0, 9), m(60, ['N 12', 'E 60'], 9, 20)]);
  assert.equal(t[0].ref, null); assert.equal(t[0].e, 'E60'); assert.equal(t[1].e, undefined);
});

test('panneaux-data : villes en vert et routes du réseau vert', async () => {
  const { poles, vertes } = lirePanneaux(await import('../panneaux-data.js'));
  for (const n of ['le mans', 'rennes', 'metz', 'nancy', 'geneve', 'le puy en velay']) assert.ok(poles.has(n), n);
  assert.ok(![...poles].some(n => /^id /.test(n)) && poles.size > 380);
  assert.ok(vertes.size > 1000 && !vertes.has('A10')); assert.ok(vertes.get('N7').every(([la, lo]) => la > 41 && la < 51.5 && lo > -5.5 && lo < 10));
});

test('troncons : une route qui n\'a qu\'un numéro européen n\'allonge pas la précédente', () => {
  const t = troncons([m(60, ['N 3'], 0, 5), m(1, ['Rue du Pont'], 5, 6), m(50, ['E 99'], 6, 9), m(2, [], 9, 10), m(90, ['A 8', 'E 99'], 10, 20, { highway: true })]);
  assert.deepEqual(t.map(x => [x.ref, x.e ?? null, x.km, x.i0, x.i1]), [['N3', null, 61, 0, 6], [null, 'E99', 52, 6, 10], ['A8', null, 90, 10, 20]]);
});

test('feuilleRoute : numéro français retrouvé sous le numéro européen, petite route du départ rattachée', () => {
  const r = trajet([['D1', 10], ['N3', 40], [null, 50, { e: 'E99' }], ['A8', 90]]), p = km => villeA('', km, 0).slice(1, 3).map(v => Math.round(v * 100)).join();
  const panneaux = lirePanneaux({ POLES: [], VERTES: `\nN3:${p(20)},${p(40)},${p(60)}\nN5:${p(60)},${p(75)},${p(90)}` });
  assert.deepEqual(feuilleRoute(r, { villes: [], panneaux }).map(e => [e.ref, e.km]), [['N3', 50], ['N5', 50], ['A8', 90]]);
  r.troncons[2].auto = true;   // une autoroute garde son numéro européen, pas celui de la nationale qui la longe (3.67.0)
  assert.deepEqual(feuilleRoute(r, { villes: [], panneaux }).map(e => e.ref), ['N3', 'E99', 'A8']);
  assert.equal(feuilleRoute(r, { villes: [] })[1].ref, 'E99', 'sans les données : le numéro européen');
});

/* ---------- Ce que tous les trajets savent des routes (3.67.3) ---------- */

// Un trajet qui arrive du nord sur la ligne de `est` au km `a`, et la suit jusqu'au km `b` (vers l'ouest si b < a).
const parLeNord = (ref, a, b, plus = {}, km = Math.abs(b - a)) => {
  const long = x => villeA('', x, 0)[2], nord = [0.4, 0.2, 0.1].map(d => [47 + d, long(a)]), l = Array.from({ length: km / 5 + 1 }, (_, i) => [47, long(a + Math.sign(b - a) * i * 5)]);
  return { pts: [...nord, ...l], troncons: [{ ref: 'D50', km: 45, i0: 0, i1: 3, auto: false, vers: null, sortie: null }, { ref, km, i0: 3, i1: 3 + km / 5, auto: ref[0] === 'A', vers: null, sortie: null, ...plus }] };
};

test('feuilleRoute : le panneau qu\'un autre trajet a lu sur la même route, dans le même sens (3.67.3)', () => {
  const villes = [villeA('Bourg', 180, 30000), villeA('Relais', 60, 12000)], moi = trajet([['N2', 100], ['A3', 60, { vers: 'Phare' }]]);
  const vers = (autres, r = moi) => { const e = feuilleRoute(r, { villes, arrivee: 'Ici', lues: autres && routesLues([r, ...autres]) })[0]; return `${e.vers}${e.lu ? ', lu' : ''}`; };
  assert.equal(vers(null), 'Relais', 'sans panneau : la ville devant soi');
  assert.equal(vers([parLeNord('N2', 10, 100, { vers: 'Bourg' })]), 'Bourg, lu', 'le panneau de la bretelle, 10 km plus loin');
  assert.equal(vers([parLeNord('N2', 60, 100, { vers: 'Bourg' })]), 'Relais', 'trop loin dans l\'étape');
  assert.equal(vers([parLeNord('N2', 10, 0, { vers: 'Bourg' })]), 'Relais', 'l\'autre sens de la même route');
  assert.equal(vers([parLeNord('D7', 10, 100, { vers: 'Bourg' })]), 'Relais', 'une autre route');
  assert.equal(vers([parLeNord('N2', 10, 100, { vers: 'Hameau' })]), 'Relais', 'un lieu inconnu n\'apprend rien');
  assert.equal(vers([parLeNord('N2', 10, 100, { vers: 'Bourg' })], trajet([['N2', 100, { vers: 'Relais' }], ['A3', 60]])), 'Relais, lu', 'le panneau du trajet passe avant');
  const bac = feuilleRoute(trajet([['N2', 60], [null, 5, { bac: 'Bac du Bourg' }], ['D3', 100]]), { villes, arrivee: 'Ici', lues: routesLues([parLeNord('N2', 10, 100, { vers: 'Bourg' })]) })[0];
  assert.deepEqual([bac.vers, bac.auBac], [null, true], 'avant un bac, sans panneau à soi : « Jusqu\'au bac »');
});

test('feuilleRoute : la ville où mène une route ordinaire au-delà de l\'étape (3.67.3)', () => {
  // On quitte la N2 au km 60, vers le nord ; un autre trajet la suit jusqu'au km 200, sous un autre numéro à partir du km 90.
  const moi = ref => ({ pts: [...est(60), ...[1, 2, 3, 4, 5, 6].map(k => [47 + k * 0.1, est(60).at(-1)[1]])], troncons: [...bouts([[ref, 60]]), { ref: 'D9', km: 66, i0: 12, i1: 18, auto: ref[0] === 'A', vers: null, sortie: null }] });
  const autre = ref => trajet([[ref, 90], [ref[0] === 'A' ? ref : 'D102', 110]]), villes = [villeA('Village', 80, 3000), villeA('Bourg', 120, 30000), villeA('Capitale', 195, 400000)];
  const vers = (ref, lues, v = villes) => { const e = feuilleRoute(moi(ref), { villes: v, arrivee: 'Ici', lues })[0]; return [e.vers, e.lu]; };
  assert.deepEqual(vers('N2', null), ['Ici', false], 'seul, il ne sait pas');
  assert.deepEqual(vers('N2', routesLues([autre('N2')])), ['Bourg', false], 'la première de 10 000 habitants, en pointillés');
  assert.deepEqual(vers('N2', routesLues([autre('N2')]), villes.slice(0, 1)), ['Village', false], 'sinon la première');
  assert.deepEqual(vers('N2', routesLues([autre('N8')])), ['Ici', false], 'une autre route');
  assert.deepEqual(vers('A2', routesLues([autre('A2')])), ['Ici', false], 'pas sur autoroute, où les panneaux annoncent plus loin');
  assert.deepEqual(feuilleRoute(moi('N2'), { villes, arrivee: 'Ici', lues: routesLues([autre('N2')]) })[1].vers, 'Ici', 'la dernière étape : l\'arrivée');
  const jumeau = { pts: autre('N2').pts, src: autre('N2') };
  assert.deepEqual(vers('N2', routesLues([jumeau, { pts: [] }, {}])), ['Bourg', false], 'un trajet à 110 lit les tronçons de son modèle ; un trajet vide ne gêne pas');
});

test('feuilleRoute : sur une autoroute sans panneau lu, le cap que ses panneaux annoncent (3.67.3)', () => {
  const villes = [villeA('Départ', 0, 50000), villeA('Bourgade', 60, 9000), villeA('Relais', 190, 20000), villeA('Capitale', 400, 900000), ['Ouest', 47, -2, 300000]];
  const vers = (caps, arrivee = 'Ici', l = [['A1', 100], ['D2', 100]], v = villes) => feuilleRoute(trajet(l), { villes: v, arrivee, panneaux: lirePanneaux({ POLES: [], VERTES: '', CAPS: caps }) })[0].vers;
  assert.equal(vers(''), 'Bourgade', 'sans la table : la ville devant soi');
  assert.equal(vers('A1:Ouest 9,Capitale 5'), 'Capitale', 'la plus citée dans ce sens');
  assert.equal(vers('A2:Capitale 5'), 'Bourgade', 'la table d\'une autre autoroute');
  assert.equal(vers('A1:Capitale 5,Bourgade 3'), 'Bourgade', 'la ville devant soi, si les panneaux la nomment presque autant');
  assert.equal(vers('A1:Capitale 5,Bourgade 2'), 'Capitale');
  assert.equal(vers('A1:Capitale 1'), 'Bourgade', 'un seul panneau ne suffit pas');
  assert.equal(vers('A1:Capitale 9,Relais 1', 'Relais'), 'Relais', 'l\'arrivée, si l\'autoroute l\'annonce');
  assert.equal(vers('D1:Capitale 9', 'Ici', [['D1', 100], ['D2', 100]]), 'Bourgade', 'pas sur une route ordinaire');
  assert.equal(vers('A1:Capitale 9', 'Ici', undefined, [villeA('Capitale', 400, 900000)]), 'Ici', 'loin de toute ville de la liste : une autoroute étrangère du même numéro');
  const lu = feuilleRoute(trajet([['A1', 100, { vers: 'Relais' }], ['D2', 100]]), { villes, arrivee: 'Ici', panneaux: lirePanneaux({ POLES: [], VERTES: '', CAPS: 'A1:Capitale 9' }) })[0];
  assert.deepEqual([lu.vers, lu.lu], ['Relais', true], 'un panneau lu passe avant');
});

test('caps-data : les grandes autoroutes annoncent leurs deux bouts', async () => {
  const { caps } = lirePanneaux({ POLES: [], VERTES: '', ...await import('../caps-data.js') });
  for (const [ref, ...noms] of [['A1', 'Lille', 'Paris'], ['A6', 'Lyon', 'Paris'], ['A7', 'Marseille', 'Lyon'], ['A10', 'Bordeaux', 'Paris'], ['A11', 'Nantes', 'Paris'], ['A13', 'Rouen', 'Paris'], ['A20', 'Limoges', 'Toulouse']]) {
    const l = caps.get(ref).map(x => x[0]); for (const n of noms) assert.ok(l.slice(0, 4).includes(n), `${ref} : ${n} dans ${l}`);
  }
  assert.ok(caps.size > 90); for (const [ref, l] of caps) { assert.match(ref, /^A\d+[a-z]?$/); assert.ok(l.length && l.every(([n, k]) => n && k > 0), ref); }
});

test('troncons : le numéro de sortie d\'une voie express, et celui qui mène aux rues de l\'arrivée (3.80.0)', () => {
  const sorties = l => troncons(l).map(t => `${t.ref} ${t.sortie}`);
  assert.deepEqual(sorties([m(30, ['N 1'], 0, 2), m(0.5, [], 2, 3, panneau('Bourg', '26')), m(40, ['D 2'], 3, 9)]), ['N1 26', 'D2 null']);
  assert.deepEqual(sorties([m(99, ['A 1'], 0, 2), m(0.5, [], 2, 3, panneau('Centre', '1')), m(2, ['Rue A'], 3, 4)]), ['A1 1']);
  assert.deepEqual(sorties([m(50, ['A 1'], 0, 2), m(0.5, [], 2, 3, panneau(null, '5')), m(50, ['A 1'], 3, 4), m(0.5, [], 4, 5), m(9, ['D 2'], 5, 6)]), ['A1 null', 'D2 null'], 'on est resté sur l\'autoroute');
  assert.deepEqual(sorties([m(50, ['A 1'], 0, 2), m(0.5, [], 2, 3, panneau(null, '7')), m(3, [], 3, 4), m(0.5, [], 4, 5, panneau(null, '35')), m(9, ['D 2'], 5, 6)]), ['A1 7', 'D2 null'], 'le premier numéro est celui de l\'autoroute');
});

test('numSortie : comme sur le panneau', () => {
  assert.deepEqual(['24', '7 b', '39A', 'Sortie 5', '1.2', 'A750', '', null].map(numSortie), ['24', '7b', '39a', '5', '1.2', null, null, null]);
});

test('feuilleRoute : la sortie à prendre, sur la ligne de la route qu\'on quitte (3.80.0)', () => {
  const f = l => feuilleRoute(trajet(l), { villes: [] }).map(e => [e.ref, e.sortie && `${e.sortie.n}${e.sortie.ref ? ` ${e.sortie.ref}` : ''}`, e.suite]);
  assert.deepEqual(f([['A1', 100, { sortie: '7' }], ['D2', 100]]), [['A1', '7', ''], ['D2', null, '']]);
  // Autoroute quittée sur une petite route, réunie à elle : le numéro reste.
  assert.deepEqual(f([['A1', 200, { sortie: '7' }], ['D3', 3], ['N2', 200]]), [['A1', '7', 'D3'], ['N2', null, '']]);
  // La sortie est sur l'autoroute d'après, trop courte pour une étape : son nom suit le numéro.
  assert.deepEqual(f([['A1', 200], ['A4', 2, { sortie: '7' }], ['D3', 3], ['N2', 200]])[0], ['A1', '7 A4', 'D3']);
  // Une sortie plus loin, après une route nommée.
  assert.deepEqual(f([['D3', 200], ['D5', 6], ['A4', 2, { sortie: '36' }], ['N2', 200]])[0], ['D3', null, 'D5, A4 sortie 36']);
});

test('feuilleRoute : les rues de l\'arrivée au bout de la dernière route, avec ses péages (3.80.0)', () => {
  const r = trajet([['D2', 100], ['A1', 100], [null, 10, { sortie: '1' }]]), f = feuilleRoute(r, { villes: [], peages: [{ i: 41, texte: 'Péage à Bourg', prix: 9 }] });
  assert.deepEqual(f.map(e => [e.ref, e.km, e.sortie?.n ?? null, e.peages.length]), [['D2', 100, null, 0], ['A1', 110, '1', 1]]);
});

test('feuilleRoute : sur une route du réseau vert, le prochain pôle s\'annonce, même contourné (3.82.1)', () => {
  const villes = [villeA('Bourg', 90, 12000), villeA('Cité', 100, 140000), villeA('Loin', 250, 200000), villeA('Fin', 300, 5000)].map(v => (v[0] === 'Cité' ? [v[0], 47.07, v[2], v[3]] : v));   // Cité : à 8 km de la route
  const vertes = new Map([['D1', est(300)]]), dir = (vertes, poles = ['cite', 'loin']) => feuilleRoute(trajet([['D1', 60], ['D1A', 240]]), { villes, arrivee: 'Fin', panneaux: { poles: new Set(poles), vertes } })[0];
  assert.deepEqual([dir(vertes).vers, dir(vertes).lu, dir(vertes).panneau], ['Cité', false, 'vert']);
  assert.notEqual(dir(new Map()).vers, 'Cité', 'pas sur une route ordinaire');
});

// En dernier : les bourgs, une fois lus, servent à tout le fichier.
test('feuilleRoute : un quartier ou un hameau d\'aucune liste ne dit rien sur 25 km et plus (3.82.1)', () => {
  const villes = [villeA('Cité', 100, 90000), villeA('Milieu', 50, 20000), villeA('Pré', 5, 20000)], vers = (km, nom) => { const e = feuilleRoute(trajet([['N1', km, { vers: nom }], ['N2', 100 - km]]), { villes, arrivee: 'Cité' })[0]; return `${e.vers}${e.lu ? '' : ', déduit'}`; };
  assert.equal(vers(30, 'Le Quartier'), 'Le Quartier', 'les bourgs pas encore chargés : rien ne change');
  lireBourgs([['Petit-Bourg', 47, 0.4]]);
  assert.notEqual(vers(30, 'Le Quartier').split(',')[0], 'Le Quartier'); assert.equal(vers(20, 'Le Quartier'), 'Le Quartier');
  assert.equal(vers(30, 'Petit Bourg'), 'Petit-Bourg', 'un bourg, si, sous son vrai nom');
});
