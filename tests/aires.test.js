import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lireAires, arrets, nbArrets } from '../aires.js';
import { AIRES, DEUX_SENS } from '../aires-data.js';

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
  const pts = nord.slice(); assert.equal(nbArrets(pts, [[45.1, 3.001]]), 1); assert.equal(nbArrets(pts, []), 1, 'compté une seule fois par tracé');
});

test('aires-data.js : la France entière, des positions plausibles', () => {
  const l = lireAires({ AIRES, DEUX_SENS });
  assert.ok(l.length > 1200 && l.length < 1800, `${l.length} aires`); assert.equal(AIRES.length % 2 + DEUX_SENS.length % 2, 0);
  assert.ok(l.some(([la, lo, deux]) => deux && Math.hypot(la - 45.622, lo - 2.457) < 0.002), 'A89, aire du Chavanon : une seule pour les deux sens');
  assert.ok(l.every(([la, lo]) => la > 41 && la < 51.5 && lo > -5.5 && lo < 10), 'métropole et Corse');
});
