// Carte des autoroutes (autoroutes.js, 3.79.0) : péages et limitations sans requête.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lireAutoroutes, surCarte, attributs, ETATS, TROU } from '../autoroutes.js';
import { encode } from '../cost.js';
import { simplifier, enChaines, carte, kmParNumero } from '../outils/autoroutes.mjs';
import { AUTOROUTES } from '../autoroutes-data.js';
import { traces, taille } from '../carte-peages.js';

const LO = 2, KX = 111195 * Math.cos(45 * Math.PI / 180);   // une autoroute inventée, plein est, au 45e parallèle
const pt = (m, y = 0) => [45 + y / 111195, LO + m / KX], ligne = (a, b, y = 0) => encode([pt(a, y), pt(b, y)], 4);
const etat = (t, v) => ETATS.findIndex(x => x.t === t && x.v === v), fichier = l => { const o = {}; for (const [ref, t, v, s] of l) { const e = (o[ref] ??= ETATS.map(() => '')), n = etat(t, v); e[n] = e[n] ? `${e[n]} ${s}` : s; } return o; };
// A1 : 10 km payants à 130, puis 10 km libres à 110 ; l'autre sens, 40 m au nord, tout libre.
const c = lireAutoroutes(fichier([['A1', true, 130, ligne(0, 10000)], ['A1', false, 110, ligne(10000, 20000)], ['A1', false, 130, ligne(20000, 0, 40)]]));

test('la carte rend le péage, la limitation et le numéro de la bonne chaussée', () => {
  assert.deepEqual(surCarte(c, pt(2000, 5), pt(2100, 5)), { t: true, v: 130, a: 'A1', n: 'A1' });
  assert.deepEqual(surCarte(c, pt(15000, -8), pt(15100, -8)), { t: false, v: 110, a: 'A1', n: 'A1' });
  assert.equal(surCarte(c, pt(2100, 25), pt(2000, 25)).t, false, 'en sens inverse, l\'autre chaussée');
  assert.equal(surCarte(c, pt(2000, 200), pt(2100, 200)), null, 'une route voisine n\'est pas l\'autoroute');
  assert.equal(surCarte(c, pt(2000), pt(2000, 90)), null, 'ni une route qui la croise');
});

test('hors de la carte : bretelle courte à la manœuvre, voie express libre, longue autoroute inconnue au serveur', () => {
  const pts = Array.from({ length: 31 }, (_, i) => pt(i * 1000, i <= 20 ? 0 : 400)), u = pts.slice(1).map((_, i) => i);
  const r = { pts, peages: [{ i0: 0, i1: 10 }], troncons: [{ ref: 'A1', i0: 0, i1: 22 }, { ref: 'N2', i0: 22, i1: 30 }] };
  const { at, reste } = attributs(r, u, c);
  assert.deepEqual(reste, []);
  assert.equal(at[3].t, true); assert.equal(at[12].t, false);
  assert.equal(at[21].t, null, 'la manœuvre décide');
  assert.deepEqual([at[25].t, at[25].v, at[25].a], [false, 110, null]);
  const loin = attributs({ ...r, troncons: [{ ref: 'A1', i0: 0, i1: 30 }] }, u, c);
  assert.ok(loin.reste.length > TROU && loin.reste.every(i => i >= 19), 'plus de TROU km d\'autoroute inconnue : à demander');
  assert.equal(loin.at[3].t, true, 'le reste est su');
  const dep = attributs({ ...r, peages: [{ i0: 0, i1: 30 }], troncons: [{ ref: 'A1', i0: 0, i1: 22 }, { ref: 'D3', i0: 22, i1: 30 }] }, u, c);
  assert.deepEqual([dep.reste.length, dep.at[21].t, dep.at[25].t], [0, null, false], 'une départementale annoncée payante avec l\'autoroute est libre');
});

test('échangeur : un numéro tenu un instant entre deux morceaux d\'une même autoroute prend le leur', () => {
  const d = lireAutoroutes(fichier([['A1', true, 130, ligne(0, 5000)], ['A2', true, 110, ligne(5000, 6000)], ['A1', true, 130, ligne(6000, 12000)], ['A2', true, 130, ligne(12000, 20000)]]));
  const pts = Array.from({ length: 21 }, (_, i) => pt(i * 1000)), u = pts.slice(1).map((_, i) => i), { at } = attributs({ pts, peages: [{ i0: 0, i1: 20 }], troncons: [] }, u, d);
  assert.deepEqual([at[5].a, at[5].v, at[15].a], ['A1', 110, 'A2']);
});

test('fabrication : ligne simplifiée à 10 m près, tronçons reliés par sens', () => {
  assert.equal(simplifier([pt(0), pt(500, 4), pt(1000)], 10).length, 2);
  assert.equal(simplifier([pt(0), pt(500, 40), pt(1000)], 10).length, 3);
  const t = (a, b, p, s = 'Sens direct') => ({ c: [pt(a), pt(b)], n: 'A1', p, s, e: 'En service' });
  const ch = enChaines([t(1000, 2000, false), t(0, 1000, true), { ...t(5000, 6000, true), e: 'En construction' }]);
  assert.equal(ch.length, 1); assert.equal(ch[0].l.length, 2); assert.equal(ch[0].l[0].p, true, 'dans l\'ordre de la route');
  const x = carte([{ pts: [pt(0), pt(1000), pt(2000)], l: ch[0].l }]);   // sans lecture : le péage de l'IGN, limitation inconnue
  assert.deepEqual(Object.keys(x), ['A1']);
  assert.deepEqual(x.A1.map(s => !!s), ETATS.map(e => e.v === 0));
});

test('carte de France : la taille du réseau et quelques sections connues (à revoir si une concession commence ou finit)', () => {
  const km = kmParNumero(AUTOROUTES), France = lireAutoroutes(AUTOROUTES), S = i => Object.values(km).reduce((s, x) => s + x[i], 0);
  assert.ok(S(0) > 33000 && S(0) < 38000, `${S(0)} km de chaussées`);
  assert.ok(S(1) > 16000 && S(1) < 19000, `${S(1)} km payants`);
  for (const [nom, t, v, p, q] of [
    ['A7, vallée du Rhône', true, 130, [44.50062, 4.76864], [44.50122, 4.76887]],
    ['A7, au sud de Lyon', false, 110, [45.62571, 4.81568], [45.62639, 4.816]],
    ['A20, au nord de Limoges', false, 130, [46.49912, 1.49932], [46.49865, 1.4992]],
    ['A20, au nord de Cahors', true, 130, [44.52517, 1.51121], [44.52692, 1.51176]],
    ['A61, au sud de Toulouse', true, 130, [43.49928, 1.53772], [43.49679, 1.53954]],
    ['A75, près de Clermont-Ferrand', false, 130, [45.63212, 3.19227], [45.63236, 3.1922]],
    ['A75, viaduc de Millau', true, 130, [44.12833, 3.03065], [44.12804, 3.03073]]]) {
    const s = surCarte(France, p, q);
    assert.deepEqual(s && [s.t, s.v, s.a], [t, v, nom.split(',')[0]], nom);
  }
});

test('page « Carte des péages » : payant et gratuit dessinés en entier, traits plus épais de près (3.80.0)', () => {
  const { payant, gratuit } = traces(AUTOROUTES), km = l => l.reduce((s, t) => s + t.slice(1).reduce((d, q, i) => d + 111.2 * Math.hypot(q[0] - t[i][0], (q[1] - t[i][1]) * Math.cos(q[0] * Math.PI / 180)), 0), 0);
  assert.ok(km(payant) > 16000 && km(payant) < 19000, `${km(payant).toFixed(0)} km payants`); assert.ok(km(gratuit) > 17000 && km(gratuit) < 23000, `${km(gratuit).toFixed(0)} km gratuits`);
  assert.ok(taille(5.5).trait < taille(8).trait && taille(8).point < taille(12).point);
});
