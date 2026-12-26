import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lireAires, airesAvecStation, arrets, attente, attenteDe } from '../aires.js';
import { AIRES, DEUX_SENS, STATIONS } from '../aires-data.js';
import { vraieAire, avecStation } from '../outils/aires.mjs';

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
