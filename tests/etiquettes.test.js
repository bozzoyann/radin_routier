import test from 'node:test';
import assert from 'node:assert/strict';
import { placerPrix } from '../etiquettes.js';

const cadre = [0, 0, 340, 150];
const touche = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

test('placerPrix : quinze marches serrées, aucun prix ne se touche ni ne cache un point', () => {
  const pts = Array.from({ length: 15 }, (_, i) => ({ x: 50 + i * 11, y: 20 + i * 7, r: 5.5 }));
  const items = [...pts.slice(7, 8), pts[0], pts[14], ...pts].map((p, i) => ({ ...p, w: 40, h: i ? 15 : 30, force: !i }));
  const traits = pts.slice(1).map((p, i) => [pts[i].x, pts[i].y, p.x, p.y]);
  const poses = placerPrix(items, { points: pts, traits, cadre }).map((p, i) => p && { ...p, w: 40, h: items[i].h });
  assert.ok(poses[0] && poses[1] && poses[2], 'le choisi et les deux bouts sont écrits');
  const la = poses.filter(Boolean);
  for (const [i, a] of la.entries()) {
    for (const b of la.slice(i + 1)) assert.ok(!touche(a, b));
    if (i) for (const p of pts) assert.ok(p.x < a.x || p.x > a.x + a.w || p.y < a.y || p.y > a.y + a.h, 'point caché');
    assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= 340 && a.y + a.h <= 150);
  }
});

test('placerPrix : sans place, le prix est omis ; le trajet choisi reste écrit', () => {
  const mur = Array.from({ length: 200 }, (_, i) => ({ x: (i % 20) * 17, y: Math.floor(i / 20) * 15, r: 5 }));
  const un = { x: 100, y: 75, r: 6, w: 40, h: 15 };
  assert.deepEqual(placerPrix([un], { points: mur, cadre }), [null]);
  assert.ok(placerPrix([{ ...un, force: true }], { points: mur, cadre })[0]);
  assert.equal(placerPrix([un], { cadre })[0].ancre, 'end', 'seul : à gauche de son point');
});

test('placerPrix : un trait qui traverse la place la rend mauvaise', () => {
  const un = { x: 100, y: 75, r: 6, w: 40, h: 15 };
  const [p] = placerPrix([un], { traits: [[0, 75, 94, 75]], cadre });
  assert.ok(p && !(p.y < 75 && p.y + 15 > 75 && p.x < 94), JSON.stringify(p));
});

test('placerPrix : un trait fin s\'évite, sans faire omettre le prix', () => {
  const un = { x: 100, y: 75, r: 6, w: 40, h: 15 };
  const p = placerPrix([un], { fins: [[0, 75, 94, 75]], cadre })[0];
  assert.ok(p.y >= 75 || p.y + 15 <= 75 || p.x >= 94);
  assert.ok(placerPrix([un], { fins: Array.from({ length: 30 }, (_, i) => [0, i * 5, 340, i * 5]), cadre })[0]);
});

test('placerPrix : au bord droit, l\'étiquette se décale au lieu de couper la courbe', () => {
  const bout = { x: 332, y: 110, r: 8, w: 80, h: 30, force: true };
  const [p] = placerPrix([bout], { traits: [[40, 60, 332, 110]], points: [{ x: 300, y: 125, r: 5 }], cadre: [38, 0, 340, 150] });
  assert.ok(p.x + 80 <= 340 && p.y + 30 < 110 - 8, JSON.stringify(p));
});

test('placerPrix : un prix reste plus près de son point que de tout autre', () => {
  // Le point voisin, plus gros, occupe les places proches : écrire plus loin tromperait, le prix est omis ou reste au plus près.
  const pts = Array.from({ length: 12 }, (_, i) => ({ x: 60 + i * 12, y: 30 + i * 7, r: i === 6 ? 8 : 5.5 }));
  const poses = placerPrix(pts.map(p => ({ ...p, w: 40, h: 15 })), { points: pts, cadre });
  const loin = (p, q) => Math.hypot(q.x - Math.max(p.x, Math.min(q.x, p.x + 40)), q.y - Math.max(p.y, Math.min(q.y, p.y + 15))) - q.r;
  assert.ok(poses.filter(Boolean).length >= 4);
  poses.forEach((p, i) => { if (p) for (const q of pts) assert.ok(loin(p, q) >= loin(p, pts[i]) - 0.51); });
});
