// Feuille (trajet le plus sobre), relief (dénivelé) et vent : cost.js et meteo.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plusSobre, CO2_L, denivele, litresRelief, RELIEF, ventKm, cost, jumeau110, A_SUR_B, DEF } from '../cost.js';
import { grilleVent, urlVent, lireVent, MAX_POINTS } from '../meteo.js';
import { joindre } from '../mixtes.js';
import { routeUrl, PROFILES, VALHALLA } from '../routing.js';

const presque = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b}`);

test('plusSobre : le moins de litres, le premier à égalité, -1 si vide', () => {
  assert.equal(plusSobre([20, 18.5, 19, 18.5]), 1);
  assert.equal(plusSobre([7]), 0);
  assert.equal(plusSobre([]), -1);
  assert.equal(CO2_L['SP95-E10'], 2.3);
});

test('denivele : plat bruité ≈ 0, montée franche comptée, descente aussi', () => {
  const bruit = Array.from({ length: 200 }, (_, i) => 200 + (i % 2 ? 2 : -2));   // ±2 m : bruit du relief numérique
  const plat = denivele(bruit);
  assert.ok(plat.plus < 5 && plat.moins < 5, JSON.stringify(plat));
  const col = [...Array.from({ length: 100 }, (_, i) => 200 + i * 5), ...Array.from({ length: 100 }, (_, i) => 695 - i * 5)];   // +500, −500 (pente 5 %)
  const d = denivele(col);
  presque(d.plus, 480, 40); presque(d.moins, 480, 40);   // le lissage arrondit le sommet
  const bosse = [...Array.from({ length: 20 }, (_, i) => 200 + i * 0.75), ...Array.from({ length: 20 }, (_, i) => 215 - i * 0.75)];
  assert.equal(denivele(bosse).plus, 0);   // bosse de 15 m : rendue par l'élan, ignorée
});

test('litresRelief : 0,17 L par 100 m de montée, la moitié rendue en descente', () => {
  presque(litresRelief({ plus: 100, moins: 0 }), 0.170, 0.002);
  presque(litresRelief({ plus: 1000, moins: 1000 }), 0.85, 0.01);   // aller-retour au col : la moitié perdue
  assert.ok(litresRelief({ plus: 0, moins: 500 }) < 0);              // on descend : on brûle moins
  assert.equal(litresRelief(null), 0);
  presque(litresRelief({ plus: 100, moins: 0 }, 'Électrique'), 0.48, 0.01);
  assert.ok(RELIEF.Gazole.parM < RELIEF['SP95-E10'].parM);
});

// Trajet d'essai : 100 km plein est à l'équateur, une seule portion d'autoroute à 130 km/h.
const pts = Array.from({ length: 101 }, (_, k) => [0, k * 0.9]);
const trajet = { km: 100, min: 46, hwKm: 100, villeKm: 0, routeKm: 0, tollKm: 0, pts, air: [{ i0: 0, i1: 100, L: 100, tc: 100 / 130 * 3600, auto: true }] };
const venant = dir => () => ({ v: 20, dir });   // vent de 20 km/h à 10 m

test('ventKm : vent de face coûte, de dos rapporte, de travers rien', () => {
  const face = ventKm(trajet, venant(90)).auto, dos = ventKm(trajet, venant(270)).auto, travers = ventKm(trajet, venant(0)).auto;
  // Face : 14 km/h à hauteur de voiture ; (144² − 130²) / (130² + 6 900) × 100 km
  presque(face, 100 * (144 ** 2 - 130 ** 2) / (130 ** 2 + A_SUR_B), 0.5);
  assert.ok(face > 0 && dos < 0 && Math.abs(dos) < face);
  presque(travers, 100 * (14 ** 2 * 0) / 1, 1);   // cos 90° : rien (au carré près, négligeable)
  assert.deepEqual(ventKm(trajet, () => null), { auto: 0, route: 0 });
  // Jumeau à 110 : moins sensible au vent
  assert.ok(ventKm(trajet, venant(90), 110).auto < face);
});

test('cost : relief et vent ajoutés aux litres et au prix', () => {
  const s = { ...DEF, carbu: 'SP95-E10' };
  const base = cost(trajet, s);
  const avec = cost({ ...trajet, relief: { plus: 600, moins: 200 }, vent: { auto: 10, route: 0 } }, s);
  presque(avec.relief, litresRelief({ plus: 600, moins: 200 }));
  presque(avec.vent, 10 * DEF.cauto / 100);
  presque(avec.litres, base.litres + avec.relief + avec.vent);
  presque(avec.fuel - base.fuel, (avec.relief + avec.vent) * DEF.prix);
  assert.equal(base.relief, 0); assert.equal(base.vent, 0);
});

test('jumeau110 : le vent du trajet n\'est pas recopié (refait à 110)', () => {
  const r = { ...trajet, a110: { s: 900, km: 100, eco: 100, p: [] }, vent: { auto: 5, route: 0 }, ventVu: 1, relief: { plus: 10, moins: 0 } };
  const j = jumeau110(r);
  assert.equal(j.vent, undefined); assert.equal(j.ventVu, undefined);
  assert.deepEqual(j.relief, r.relief);
});

test('joindre : relief additionné, portions du vent décalées', () => {
  const m = (km, rel) => ({ km, min: km, hwKm: 0, routeKm: km, villeKm: 0, tollKm: 0, refs: [], pts: [[0, 0], [0, 1]], troncons: [], peages: [], hw: [], air: [{ i0: 0, i1: 1, L: km, tc: km * 40, auto: false }], relief: rel });
  const j = joindre(m(50, { plus: 100, moins: 20 }), m(60, { plus: 30, moins: 300 }), { sens: 'etape', p: [0, 0], texte: 'x' });
  assert.deepEqual(j.relief, { plus: 130, moins: 320 });
  assert.equal(j.air[1].i0, 2);
  assert.equal(joindre(m(1, null), m(1, { plus: 1, moins: 1 }), { sens: 'etape', p: [0, 0], texte: 'x' }).relief, null);
});

test('routeUrl : altitudes demandées tous les 100 m', () => {
  const req = JSON.parse(decodeURIComponent(routeUrl({ lat: 1, lon: 2 }, { lat: 3, lon: 4 }, PROFILES[0]).slice(VALHALLA.length)));
  assert.equal(req.elevation_interval, 100);
});

test('grilleVent : rectangle élargi, pas plus de MAX_POINTS', () => {
  const g = grilleVent({ lat: 45, lon: 5 }, { lat: 45.5, lon: 6 });
  assert.equal(g.length, 4 * 5);   // 44,5 → 46 (4) × 4,5 → 6,5 (5)
  const loin = grilleVent({ lat: 43, lon: -1 }, { lat: 50, lon: 7 });
  assert.ok(loin.length <= MAX_POINTS && loin.length > 10, String(loin.length));
  assert.match(urlVent(g.slice(0, 2)), /latitude=44\.5,44\.5&longitude=4\.5,5&current=wind_speed_10m,wind_direction_10m/);
});

test('lireVent : point le plus proche, réponse unique ou liste, réponse inutilisable', () => {
  const pts = [{ lat: 45, lon: 5 }, { lat: 46, lon: 5 }];
  const c = lireVent([{ current: { wind_speed_10m: 10, wind_direction_10m: 90 } }, { current: { wind_speed_10m: 30, wind_direction_10m: 270 } }], pts);
  assert.equal(c(45.2, 5.1).v, 10); assert.equal(c(45.9, 4.8).dir, 270);
  assert.equal(c.moyen, 20);
  assert.equal(lireVent({ current: { wind_speed_10m: 5, wind_direction_10m: 0 } }, pts.slice(0, 1))(0, 0).v, 5);
  assert.equal(lireVent({ error: true }, pts), null);
});
