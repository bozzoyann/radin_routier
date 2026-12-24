// Feuille (trajet le plus sobre), relief (dénivelé) et vent : cost.js et meteo.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plusSobre, denivele, litresRelief, RELIEF, ventKm, cost, jumeau110, A_SUR_B, DEF, GABARITS, PEAGE_CLASSE2, gabaritDe } from '../cost.js';
import { pointsVent, urlVent, lireVent } from '../meteo.js';
import { joindre } from '../mixtes.js';
import { routeUrl, PROFILES, VALHALLA } from '../routing.js';

const presque = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b}`);

test('plusSobre : le moins de litres, le premier à égalité, -1 si vide', () => {
  assert.equal(plusSobre([20, 18.5, 19, 18.5]), 1);
  assert.equal(plusSobre([7]), 0);
  assert.equal(plusSobre([]), -1);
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

test('pointsVent : départ, milieu, arrivée ; une seule URL', () => {
  const p = pointsVent({ lat: 45, lon: 5 }, { lat: 46, lon: 6 });
  assert.deepEqual(p, [{ lat: 45, lon: 5 }, { lat: 45.5, lon: 5.5 }, { lat: 46, lon: 6 }]);
  assert.match(urlVent(p), /latitude=45,45\.5,46&longitude=5,5\.5,6&hourly=wind_speed_10m,wind_direction_10m&past_hours=1&forecast_hours=24&timeformat=unixtime/);
  // Départ choisi : l'heure d'avant et les 23 suivantes, en temps universel.
  assert.match(urlVent(p, Date.UTC(2026, 11, 26, 8, 40)), /&start_hour=2026-12-26T07:00&end_hour=2026-12-27T07:00&timeformat=unixtime/);
});

test('lireVent : moyenne en vecteurs, réponse unique ou liste, réponse inutilisable', () => {
  const a = (v, dir) => ({ hourly: { time: [0], wind_speed_10m: [v], wind_direction_10m: [dir] } });
  const c = lireVent([a(10, 90), a(30, 90)]);
  presque(c(0, 0).v, 20); presque(c(50, 3).dir, 90);
  const oppose = lireVent([a(10, 270), a(10, 90)]);
  presque(oppose.moyen.v, 0);   // ouest et est s'annulent
  presque(lireVent(a(5, 350)).moyen.dir, 350);
  assert.equal(lireVent({ error: true }), null);
});

test('lireVent : vent à l\'heure de passage (départ, mi-parcours, arrivée)', () => {
  // Trois points, heures à 0, 1, 2, 3 h (secondes) : vent d'ouest de 10 km/h qui tourne à l'est (30 km/h) à partir de 2 h.
  const h = { time: [0, 3600, 7200, 10800], wind_speed_10m: [10, 10, 30, 30], wind_direction_10m: [270, 270, 90, 90] };
  const prev = [{ hourly: h }, { hourly: h }, { hourly: h }];
  const t0 = 600 * 1000;   // départ à 0 h 10 : heure la plus proche, 0 h
  const court = lireVent(prev, 60, t0);   // départ 0 h, milieu 0 h 40 (→ 1 h), arrivée 1 h 10 (→ 1 h) : ouest partout
  presque(court.moyen.v, 10); presque(court.moyen.dir, 270);
  assert.equal(court.cle, '0,3600,3600');
  const long = lireVent(prev, 180, t0);   // départ 0 h, milieu 1 h 40 (→ 2 h, est), arrivée 3 h 10 (→ 3 h, est)
  presque(long.moyen.v, (30 + 30 - 10) / 3); presque(long.moyen.dir, 90);
  assert.equal(long.cle, '0,7200,10800');
  // Au-delà de la prévision : la dernière heure ; sans durée : tout au départ.
  assert.equal(lireVent(prev, 6000, t0).cle, '0,10800,10800');
  assert.equal(lireVent(prev, undefined, t0).cle, '0,0,0');
  // Valeurs manquantes ignorées ; heures inutilisables : null.
  const trou = { time: [0, 3600], wind_speed_10m: [null, 20], wind_direction_10m: [0, 180] };
  presque(lireVent({ hourly: trou }, 0, 0).moyen.v, 20);
  assert.equal(lireVent({ hourly: { time: [0], wind_speed_10m: [null], wind_direction_10m: [null] } }), null);
});

test('gabarit : masse (relief), part de l\'air (vent), péage classe 2', () => {
  const s = { ...DEF, carbu: 'SP95-E10' };
  const r = { ...trajet, tollKm: 100, relief: { plus: 1000, moins: 0 } };
  const compacte = cost(r, s), fourgon = cost(r, { ...s, gabarit: 'fourgon' }), inconnu = cost(r, { ...s, gabarit: 'char' });
  presque(fourgon.toll, compacte.toll * PEAGE_CLASSE2);
  assert.equal(fourgon.classe, 2); assert.equal(compacte.classe, 1);
  presque(fourgon.relief, compacte.relief * GABARITS.fourgon.masse / GABARITS.compacte.masse);
  assert.deepEqual(inconnu, compacte);
  assert.ok(ventKm(trajet, venant(90), Infinity, GABARITS.fourgon.aSurB).auto > ventKm(trajet, venant(90)).auto);
});

test('gabaritDe : choisi, sinon deviné par le nom, sinon compacte', () => {
  assert.equal(gabaritDe({ nom: 'Ma voiture', gabarit: 'suv' }), 'suv');
  assert.equal(gabaritDe({ nom: 'Citadine essence' }), 'citadine');
  assert.equal(gabaritDe({ nom: 'SUV essence' }), 'suv');
  assert.equal(gabaritDe({ nom: 'Fourgon aménagé' }), 'fourgon');
  assert.equal(gabaritDe({ nom: 'Compacte turbo 115 ch', gabarit: 'bidon' }), 'compacte');
  assert.equal(gabaritDe(null), 'compacte');
});

test('profil type « Fourgon diesel » : gabarit fourgon, gazole, usure égale à son assistant', async () => {
  const { PROFILS_TYPES, USURE_FOURGON, USURE_DEF, usureParKm } = await import('../cost.js');
  const f = PROFILS_TYPES.find(t => t.nom === 'Fourgon diesel');
  assert.equal(f.gabarit, 'fourgon'); assert.equal(f.carbu, 'Gazole'); assert.equal(gabaritDe(f), 'fourgon');
  assert.equal(f.wiz, USURE_FOURGON);
  presque(usureParKm(USURE_FOURGON).total, f.usure, 0.002);
  assert.deepEqual(USURE_FOURGON.postes.map(p => p.nom), USURE_DEF.postes.map(p => p.nom));
});

test('bouchons : temps perdu (avec trafic moins sans trafic) × conso par heure de bouchon', async () => {
  const { litresBouchon, minutesBouchon, BOUCHON_H, cost } = await import('../cost.js');
  assert.equal(minutesBouchon({}), 0);
  assert.equal(minutesBouchon({ trafic: { min: 95, sansTrafic: 100 } }), 0);   // plus rapide que sans trafic : rien
  const r = { trafic: { min: 130, sansTrafic: 100 } };
  assert.equal(minutesBouchon(r), 30);
  assert.equal(litresBouchon(r), 0.5);                       // 30 min × 1 L/h
  assert.equal(litresBouchon(r, 'Gazole'), 0.4);
  assert.equal(litresBouchon(r, 'E85'), 0.5 * BOUCHON_H['SP95-E10']);   // carburant inconnu : comme l'essence
  // Dans le coût : les litres en plus, payés au prix du carburant.
  const base = { km: 100, hwKm: 0, routeKm: 100, villeKm: 0, min: 100, toll: 0 };
  const s = { carbu: 'SP95-E10', cville: 7, croute: 5, cauto: 6, usure: 0.08, peage: 0.09, prix: 2 };
  const a = cost(base, s), b = cost({ ...base, ...r }, s);
  assert.equal(b.bouchon, 0.5);
  assert.ok(Math.abs(b.litres - a.litres - 0.5) < 1e-9 && Math.abs(b.fuel - a.fuel - 1) < 1e-9, `${a.fuel} ${b.fuel}`);
});
