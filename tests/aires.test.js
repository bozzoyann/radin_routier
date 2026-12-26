import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lireAires, airesAvecStation, arrets, attente, attenteDe } from '../aires.js';
import { AIRES, DEUX_SENS, STATIONS } from '../aires-data.js';
import { FICHES } from '../aires-fiches.js';
import { lireFiche, viser, SERVICES } from '../carte-peages.js';
import { vraieAire, avecStation, servicesDesAires, routesPres, routeDe, nomAire } from '../outils/aires.mjs';

// Une route droite vers le nord, 0,01° de latitude = 1,11 km ; à cette latitude, 0,001° de longitude = 79 m.
const nord = Array.from({ length: 41 }, (_, i) => [45 + i / 100, 3]), sud = [...nord].reverse();

test('arrets : les aires du côté où l\'on roule, à 250 m au plus', () => {
  const droite = [45.1, 3.001], gauche = [45.1, 2.999], loin = [45.2, 3.005];
  assert.equal(arrets(nord, [droite, gauche, loin]).length, 1);
  assert.ok(Math.abs(arrets(nord, [droite])[0] - 11.1) < 1.2, 'km depuis le départ');
  assert.equal(arrets(sud, [droite]).length, 0, 'dans l\'autre sens, elle est à gauche');
  assert.equal(arrets(sud, [gauche]).length, 1);
  assert.equal(arrets(sud, [[...droite, true]]).length, 1, 'une aire pour les deux sens compte des deux côtés');
  assert.equal(arrets(nord, []).length, 0);
});

test('arrets : deux aires voisines comptent pour un arrêt', () => {
  const l = arrets(nord, [[45.1, 3.001], [45.102, 3.0012], [45.25, 3.001]]);
  assert.equal(l.length, 2); assert.ok(l[0] < l[1]);
});

test('attente : minutes avant la prochaine aire, après le premier quart et la première heure', () => {
  // 445 km vers le nord à 111,2 km/h : 4 h, un point toutes les 36 s ; le premier quart fait une heure.
  const pts = Array.from({ length: 401 }, (_, i) => [43 + i / 100, 3]), r = { pts, air: [{ i0: 0, i1: 400, L: 444.8, tc: 4 * 3600 }] };
  const a = (...h) => attente(r, h.map(x => [43 + x, 3.001])), pres = (x, y) => assert.ok(Math.abs(x - y) < 0.5, `${x} au lieu de ${y}`);   // une aire à x heures du départ
  pres(a(), 90);   // rien pendant trois heures : 1 h 30 en moyenne
  pres(a(0.2, 0.5, 0.8), 90);   // dans le premier quart, elles ne comptent pas
  pres(a(2, 3), 30);
  pres(a(2.4, 2.5, 2.6), 39.4);   // trois aires groupées valent moins que deux régulières
  const court = { pts: pts.slice(0, 101), air: [{ i0: 0, i1: 100, L: 111.2, tc: 3500 }] };
  assert.equal(attente(court, []), 0, 'moins d\'une heure de route : pas de règle');
  assert.equal(attenteDe(r, []), attenteDe(r, [[45, 3.001]]), 'calculée une seule fois par tracé');
});

test('aires-data.js : la France entière, des positions plausibles', () => {
  const l = lireAires({ AIRES, DEUX_SENS });
  assert.ok(l.length > 1200 && l.length < 1800, `${l.length} aires`); assert.equal(AIRES.length % 2 + DEUX_SENS.length % 2, 0);
  assert.ok(l.some(([la, lo, deux]) => deux && Math.hypot(la - 45.622, lo - 2.457) < 0.002), 'A89, aire du Chavanon : une seule pour les deux sens');
  assert.ok(l.every(([la, lo]) => la > 41 && la < 51.5 && lo > -5.5 && lo < 10), 'métropole et Corse');
});

test('avecStation : l\'aire de service si une pompe existe, l\'aire de repos si une pompe d\'autoroute est dessus (3.80.0)', () => {
  const aire = (lat, service) => ({ lieu: [3, lat], service }), pompe = (lat, auto = true) => ({ p: [3, lat], auto });   // 0,009° de latitude = 1 km
  const a = aire(45, true), sans = aire(46, true), repos = aire(47, false), voisine = aire(48, false), service = aire(48.003, true);
  const l = [a, sans, repos, voisine, service], ps = [pompe(45.018, false), pompe(47.001), pompe(48.002)];
  assert.deepEqual(avecStation(l, ps), [a, repos, service], 'la pompe de 48,002 est à l\'aire de service, plus proche');
  assert.deepEqual(avecStation([repos], [pompe(47.001, false)]), [], 'une station de bourg au bord d\'une aire de repos ne compte pas');
  assert.deepEqual(avecStation([{ ...a, nom: 'Ancienne Aire de Service du Quartz' }], [pompe(45)]), [], 'fermée, même avec une pompe à côté');
});

test('aires-data.js : les aires avec station', () => {
  const l = airesAvecStation({ AIRES, DEUX_SENS, STATIONS }), pres = (la, lo) => l.some(p => Math.hypot(p[0] - la, p[1] - lo) < 0.005);
  assert.ok(l.length > 450 && l.length < 580, `${l.length} aires avec station`); assert.equal(new Set(STATIONS).size, STATIONS.length); assert.ok(l.every(Boolean));
  assert.ok(pres(45.622, 2.457), 'A89, aire du Chavanon'); assert.ok(pres(48.412, 4.144), 'A26, aire de Charmont : dite « de repos » par l\'IGN, avec une pompe');
});

test('vraieAire : autoroute ou voie express, sinon une aire de service (3.76.1)', () => {
  // Une route plein nord à `est` degrés de l'aire, longue de `km` (0,009° de latitude = 1 km).
  const route = (nature, est, km) => ({ geometry: { type: 'LineString', coordinates: [[3 + est, 45 - km * 0.0045], [3 + est, 45 + km * 0.0045]] }, properties: { nature } }), aire = [3, 45];
  assert.equal(vraieAire([route('Type autoroutier', 0.002, 4)], aire), true, 'à 160 m');
  assert.equal(vraieAire([route('Type autoroutier', 0.01, 4)], aire), false, 'à 790 m : une autre route la dessert');
  assert.equal(vraieAire([route('Route à 1 chaussée', 0.0005, 4), route('Rond-point', 0.0005, 0.1)], aire), false, 'halte de départementale');
  const deux = km => [route('Route à 2 chaussées', 0.0005, km), route('Route à 2 chaussées', 0.0007, km)];
  assert.equal(vraieAire(deux(4.6), aire), true, 'voie express, deux chaussées d\'un bout à l\'autre');
  assert.equal(vraieAire(deux(1.5), aire), false, 'dédoublée pour un rond-point');
  assert.equal(vraieAire([], aire, true), true, 'une aire de service compte partout');
});

test('servicesDesAires : le nom d\'abord, puis l\'élimination, sinon les services communs (3.81.0)', () => {
  const aire = (nom, lat) => ({ nom, lieu: [3, lat] }), pompe = (adresse, lat, services, auto = true) => ({ adresse, p: [3, lat], services, auto });   // 0,001° de latitude = 111 m
  const face = [aire('Aire de Service du Granit', 45), aire('Aire de Service de l\'Ardoise', 45.002)];
  assert.deepEqual(servicesDesAires(face, [pompe('AUTOROUTE A1 AIRE DU GRANIT', 45.002, 'TR')]), ['TR', ''], 'posée sur celle d\'en face : le nom décide');
  assert.deepEqual(servicesDesAires(face, [pompe('AIRE DU GRANIT', 45.002, 'TR'), pompe('A1 km 12', 45.002, 'TB')]), ['TR', 'TB'], 'l\'autre station, par élimination');
  assert.deepEqual(servicesDesAires(face, [pompe('A1 km 12', 45, 'TRD'), pompe('A1 km 12', 45.002, 'TBD')]), ['TD', 'TD'], 'rien ne tranche : ce qu\'elles ont toutes les deux');
  assert.deepEqual(servicesDesAires(face, [pompe('A1 km 12', 45, 'TRD')]), ['', ''], 'une seule station pour deux aires, sans nom : on ne sait pas');
  assert.deepEqual(servicesDesAires(face, [pompe('A1 km 12', 45, 'TRD'), pompe('A1 km 12', 45.002, '')]), ['', ''], 'une station ne déclare rien');
  const cotes = [aire('Aire de Service du Quartz Nord', 45), aire('Aire de Service du Quartz Sud', 45.002)];
  assert.deepEqual(servicesDesAires(cotes, [pompe('A1 AIRE DU QUARTZ SUD', 45, 'T'), pompe('A1 Aire du QuartzNord sens Nord Sud', 45.002, 'R')]), ['R', 'T']);
  assert.deepEqual(servicesDesAires([face[0]], [pompe('Rue du Bourg', 45.01, 'T', false), pompe('Rue du Port', 45.001, 'B', false)]), ['B'], 'une station de bourg ne compte que sur l\'aire');
});

test('routesPres, routeDe, nomAire : la route devant l\'aire, un nom court', () => {
  const route = (nature, n, est) => ({ geometry: { type: 'LineString', coordinates: [[3 + est, 44.99], [3 + est, 45.01]] }, properties: { nature, cpx_numero: n } });
  assert.deepEqual(routesPres([route('Route à 2 chaussées', 'N2', 0.005), route('Route à 1 chaussée', 'D1', 0.0002), route('Type autoroutier', 'A1', 0.001), route('Type autoroutier', 'A1', 0.002), route('Type autoroutier', 'A9', 0.02)], [3, 45]), ['A1', 'N2']);
  assert.deepEqual([routeDe(['D8', 'A75'], 'AUTOROUTE A 75 - AIRE'), routeDe(['A1', 'N2'], 'RN 2'), routeDe(['A1', 'A11'], 'A11 km 3'), routeDe(['A89', 'A20'], 'AUTOROUTE A8'), routeDe(['A1', 'N2']), routeDe([])], ['A75', 'N2', 'A11', 'A89', 'A1', '']);
  assert.deepEqual([nomAire('Aire de Service du Quartz', 'X'), nomAire('Aires de Service de Granit', 'X'), nomAire('Relais du Quartz', 'X'), nomAire('', 'Bourg'), nomAire('', '')], ['Aire du Quartz', 'Aire de Granit', 'Relais du Quartz', 'Aire de service, Bourg', 'Aire de service']);
});

test('aires-fiches.js : une fiche par aire avec station, nom, route, services', () => {
  const l = FICHES.map(lireFiche);
  assert.equal(l.length, STATIONS.length, 'même ordre, même nombre');
  assert.ok(l.every(f => f.nom && !/[<>&"]/.test(f.nom) && /^[ANDM]\d+[A-Z]?$/.test(f.route)), l.find(f => !/^[ANDM]\d+[A-Z]?$/.test(f.route))?.nom);
  assert.ok(l.filter(f => f.services.length).length > 0.7 * l.length, 'services connus sur trois aires sur quatre environ');
  assert.ok(l.every(f => !/^ancienne/i.test(f.nom)), 'une ancienne aire n\'a plus de station');
  const c = l[airesAvecStation({ AIRES, DEUX_SENS, STATIONS }).findIndex(([la, lo]) => Math.hypot(la - 45.622, lo - 2.457) < 0.002)];
  assert.equal(`${c.nom} ${c.route}`, 'Aire du Chavanon A89'); assert.ok(c.services.some(([, n]) => n === 'Douches'));
  assert.equal(c.maps, 'https://www.google.com/maps/search/?api=1&query=Aire%20du%20Chavanon%20A89');
  assert.equal(new Set(SERVICES.map(([x]) => x)).size, SERVICES.length);
});

test('viser : l\'aire la plus proche du doigt, à 24 px au plus, puis celle d\'en face', () => {
  const l = [{ x: 0, y: 0 }, { x: 30, y: 0 }];
  assert.deepEqual([viser(l, { x: 14, y: 0 }), viser(l, { x: 16, y: 0 }), viser(l, { x: 0, y: 25 }), viser([], { x: 0, y: 0 })], [0, 1, -1, -1]);
  assert.deepEqual([viser(l, { x: 14, y: 0 }, 0), viser(l, { x: 14, y: 0 }, 1), viser(l, { x: 0, y: 0 }, 0)], [1, 0, 0], 'toucher encore : la suivante, ou la même si elle est seule');
});
