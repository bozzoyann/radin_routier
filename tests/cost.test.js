import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decode, classe, refsOf, analyse, dedupe, sansJumeaux, cost, along, DEF } from '../cost.js';

// Encodeur de polyline (inverse de decode), pour fabriquer des tracés de test.
function encode(pts, prec = 6) {
  const f = Math.pow(10, prec); let out = '', pl = 0, pn = 0;
  const enc = v => { v = v < 0 ? ~(v << 1) : v << 1; let s = ''; while (v >= 0x20) { s += String.fromCharCode((0x20 | (v & 0x1f)) + 63); v >>= 5; } return s + String.fromCharCode(v + 63); };
  for (const [lat, lon] of pts) { const a = Math.round(lat * f), b = Math.round(lon * f); out += enc(a - pl) + enc(b - pn); pl = a; pn = b; }
  return out;
}
const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);

test('decode : exemple de référence Google (précision 5)', () => {
  assert.deepEqual(decode('_p~iF~ps|U_ulLnnqC_mqNvxq`@', 5), [[38.5, -120.2], [40.7, -120.95], [43.252, -126.453]]);
});

test('decode : aller-retour en précision 6 (Valhalla)', () => {
  const pts = [[43.604652, 1.444209], [44.350000, 2.575000], [45.764043, 4.835659]];
  decode(encode(pts)).forEach((p, i) => { near(p[0], pts[i][0], 1e-6); near(p[1], pts[i][1], 1e-6); });
  assert.deepEqual(decode(''), []);
});

test('classe : autoroute, ville, route', () => {
  assert.equal(classe({ highway: true, length: 1, time: 600 }), 'autoroute');       // drapeau Valhalla, même lent
  assert.equal(classe({ street_names: ['A 75'], length: 10, time: 300 }), 'autoroute'); // nom « A » + numéro
  assert.equal(classe({ street_names: ['Avenue Foch'], length: 1, time: 120 }), 'ville'); // 30 km/h
  assert.equal(classe({ street_names: ['N88'], length: 20, time: 900 }), 'route');       // 80 km/h
  assert.equal(classe({ length: 5, time: 360 }), 'route');                               // 50 km/h pile : route
  assert.equal(classe({ length: 0, time: 0 }), 'route');                                 // pas de durée
});

test('refsOf : les routes de métropole, « M 6 » (3.65.1)', () => {
  assert.deepEqual(refsOf([{ length: 17, street_names: ['M 7', 'Quai de la Rive'] }, { length: 8, street_names: ['M6202'] }, { length: 9, street_names: ['Rue M 4'] }]), ['M7', 'M6202']);
});

test('refsOf : numéros de routes cumulés, petits tronçons compris', () => {
  const man = [
    { length: 2, street_names: ['N88'] }, { length: 2, street_names: ['N 88'] }, { length: 2, street_names: ['N88'] },
    { length: 40, street_names: ['A75', 'E11'] }, { length: 3, street_names: ['D911'] }, { length: 10, street_names: ['Rue de la Paix'] }
  ];
  assert.deepEqual(refsOf(man), ['A75', 'N88']); // N88 = 3 × 2 km ≥ 5 km ; D911 trop court
});

const trip = (man, summary, shape = encode([[43.6, 1.44], [45.76, 4.84]])) => ({ summary, legs: [{ maneuvers: man, shape }] });

test('analyse : répartition et recalage sur la distance du résumé', () => {
  const r = analyse(trip([
    { length: 100, time: 3600, highway: true, toll: true }, // autoroute à péage
    { length: 50, time: 2400 },                             // 75 km/h : route
    { length: 10, time: 1200 }                              // 30 km/h : ville
  ], { length: 176, time: 7200, has_toll: true }), { kAuto: 1, kRoute: 1, kVille: 1 });   // temps brut (sans correction)
  // Somme des manœuvres 160 km, résumé 176 km : facteur 1,1.
  near(r.hwKm, 110); near(r.routeKm, 55); near(r.villeKm, 11); near(r.tollKm, 110);
  near(r.hwKm + r.routeKm + r.villeKm, r.km);
  assert.equal(r.min, 120);
  assert.equal(r.pts.length, 2);
});

test('analyse : entrées et sorties d\'autoroute', () => {
  const shape = encode([[0, 0], [0, 0.1], [0, 0.2], [0, 0.3]]);
  const r = analyse(trip([
    { length: 10, time: 600, begin_shape_index: 0 },                 // route
    { length: 80, time: 2400, highway: true, begin_shape_index: 1 }, // on monte sur l'autoroute
    { length: 20, time: 900, begin_shape_index: 2 }                  // on en descend
  ], { length: 110, time: 3900 }, shape));
  assert.deepEqual(r.ech.map(e => [e.type, e.at]), [['entree', 10], ['sortie', 90]]);
  assert.deepEqual(r.ech[0].p, [0, 0.1]);
});

test('analyse : péage signalé sans manœuvre marquée → kilomètres d\'autoroute', () => {
  const r = analyse(trip([{ length: 80, time: 2400, highway: true }, { length: 20, time: 900 }], { length: 100, time: 3300, has_toll: true }));
  near(r.tollKm, 80);
  const g = analyse(trip([{ length: 80, time: 2400, highway: true }], { length: 80, time: 2400, has_toll: false }));
  near(g.tollKm, 0);
});

test('analyse : sans manœuvres, tout compte comme route', () => {
  const r = analyse(trip([], { length: 42, time: 1800 }));
  near(r.routeKm, 42); near(r.hwKm, 0);
});

test('cost : totaux vérifiables à la main', () => {
  const r = { km: 200, min: 150, hwKm: 120, routeKm: 70, villeKm: 10, tollKm: 100 };
  const c = cost(r, DEF);
  // litres = (10×7,5 + 70×5,5 + 120×6,5)/100 = (75 + 385 + 780)/100 = 12,4 L
  near(c.litres, 12.4);
  near(c.fuel, 12.4 * 1.95);   // 24,18 €
  near(c.wear, 200 * 0.085);   // 17 €
  near(c.toll, 100 * 0.09);    // 9 €
  near(c.eur, c.fuel + c.wear + c.toll);
  near(c.eur, 50.18);
});

test('dedupe : moins de 1 % d\'écart en distance ET en temps', () => {
  const a = { km: 500, min: 300 };
  const out = dedupe([a, { km: 504, min: 302 }, { km: 520, min: 301 }, { km: 501, min: 320 }]);
  assert.deepEqual(out, [a, { km: 520, min: 301 }, { km: 501, min: 320 }]);
  assert.deepEqual(dedupe([]), []);
});

test('sansJumeaux : entre deux presque jumeaux, celui qui coûte moins ou va plus vite reste, quel que soit l\'ordre', () => {
  const l = [{ n: 'cher', km: 500, min: 300, eur: 60 }, { n: 'moins cher', km: 501, min: 300.5, eur: 57 }, { n: 'plus rapide', km: 499, min: 298.5, eur: 59 }, { n: 'ailleurs', km: 520, min: 300, eur: 62 }];
  const ordres = [[0, 1, 2, 3], [3, 2, 1, 0], [1, 3, 0, 2], [2, 0, 3, 1]];
  for (const o of ordres) assert.deepEqual(sansJumeaux(o.map(i => l[i]), r => r.eur).map(r => r.n).sort(), ['ailleurs', 'moins cher', 'plus rapide']);
  // Au même prix et au même temps affichés, un seul.
  assert.equal(sansJumeaux([{ km: 500, min: 300, eur: 60 }, { km: 502, min: 300.4, eur: 60.2 }], r => r.eur).length, 1);
  // Mêmes km, mêmes minutes, mais une autre route (3.75.1) : les deux restent, dans un ordre comme dans l'autre.
  const tr = (ecart, x) => ({ pts: Array.from({ length: 101 }, (_, i) => [45 + ecart * Math.sin(i / 100 * Math.PI), 2 + i / 20]), ...x });
  const nord = tr(0.5, { km: 445, min: 277, eur: 119 }), sud = tr(-0.5, { km: 448, min: 280, eur: 121 }), presque = tr(0.51, { km: 446, min: 278, eur: 119.5 });
  for (const o of [[nord, sud, presque], [presque, sud, nord]]) assert.deepEqual(sansJumeaux(o, r => r.eur), [nord, sud]);
  assert.deepEqual(sansJumeaux([], r => r.eur), []);
});

test('dedupe : même route en apparence, mais pas les mêmes km payants : deux trajets', () => {
  const a = { km: 548, min: 413, tollKm: 330 }, b = { km: 550, min: 417, tollKm: 40 }, c = { km: 549, min: 414, tollKm: 327 };
  assert.deepEqual(dedupe([a, b, c]), [a, b]);
  // Les péages exacts, lus ensuite, ne séparent ni ne rapprochent deux trajets : on compare les valeurs de départ.
  assert.deepEqual(dedupe([{ ...a, toll0: 330, tollKm: 280 }, b, c]).length, 2);
});

test('along : points de passage à 25, 50 et 75 %', () => {
  const pts = [0, 1, 2, 3, 4].map(i => [0, i]); // équateur : pas de déformation
  assert.deepEqual(along(pts, [0, 0.25, 0.5, 0.75, 1]), [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]]);
});

import { usureParKm, USURE_DEF, USURE_TURBO, USURE_ANCIEN, PROFILS_TYPES, assistantPour, majAssistants } from '../cost.js';

test('usureParKm : exemple par défaut, vérifiable à la main', () => {
  const u = usureParKm(USURE_DEF);
  // pneus 480/40000 + géométrie 80/40000 + freins 900/80000 + embrayage 900/160000 + amortisseurs 900/100000
  // + distribution 750/150000 + huile 12/4000 + bougies et courroie 250/80000 + autres 800/100000
  // = 0,012 + 0,002 + 0,01125 + 0,005625 + 0,009 + 0,005 + 0,003 + 0,003125 + 0,008
  near(u.postes.reduce((a, b) => a + b), 0.059);
  near(u.decote, 2500 / 100000);        // 0,025 €/km
  near(u.revision, 0);                  // moins de 20 000 km/an : coût fixe, exclu
  near(u.total, 0.084);                 // ≈ 8,5 c€/km, comme le brief et DEF
  assert.ok(Math.abs(u.total - DEF.usure) < 0.0025);
});

test('usureParKm : détail du profil turbo, cohérent avec son usure', () => {
  const u = usureParKm(USURE_TURBO), turbo = PROFILS_TYPES.find(t => t.nom === 'Compacte turbo 115 ch');
  near(u.decote, 1500 / 50000);         // 0,03 €/km
  near(u.postes[6], 12 / 2000);         // appoint d'huile : 0,5 L/1000 km à 12 €/L
  assert.ok(Math.abs(u.total - turbo.usure) < 0.0025, String(u.total));
  assert.equal(turbo.wiz, USURE_TURBO);
  // Mêmes lignes, dans le même ordre, que l'exemple commun.
  assert.deepEqual(USURE_TURBO.postes.map(p => p.nom), USURE_DEF.postes.map(p => p.nom));
});

test('usureParKm : révision au km et valeurs absurdes ignorées', () => {
  const u = usureParKm({ ...USURE_DEF, revision: { actif: true, prix: 150, km: 20000 } });
  near(u.revision, 0.0075); near(u.total, 0.0915);
  const z = usureParKm({ postes: [{ prix: 500, km: 0 }, { prix: -3, km: 1000 }], decote: { actuelle: 3000, future: 5000, km: 1000 }, revision: { actif: true, prix: 100, km: 0 } });
  near(z.total, 0); // durée nulle, prix négatif, voiture qui prend de la valeur : rien
});

test('assistantPour : détail du profil type (copie), sinon exemple commun', () => {
  const a = assistantPour(' compacte TURBO 115 ch ');
  assert.deepEqual(a, USURE_TURBO); assert.notEqual(a, USURE_TURBO);
  a.postes[0].prix = 1; assert.equal(USURE_TURBO.postes[0].prix, 400);   // le catalogue reste intact
  assert.deepEqual(assistantPour('Ma voiture'), USURE_DEF);
});

test('majAssistants : ancien exemple remplacé, copie modifiée complétée, une seule fois', () => {
  const modifie = structuredClone(USURE_ANCIEN); modifie.postes[0].prix = 520;
  const list = [
    { nom: 'Compacte turbo 115 ch', wiz: structuredClone(USURE_ANCIEN) },   // jamais touché : détail du turbo
    { nom: 'Ma voiture', wiz: structuredClone(USURE_ANCIEN) },              // jamais touché : exemple commun
    { nom: 'Autre', wiz: modifie },                                          // modifié : lignes nouvelles ajoutées
    { nom: 'Sans assistant' }
  ];
  assert.equal(majAssistants(list, 2), 4);
  assert.deepEqual(list[0].wiz, USURE_TURBO);
  assert.deepEqual(list[1].wiz, USURE_DEF);
  assert.deepEqual(list[2].wiz.postes.map(p => p.nom), ['Pneus', 'Freins', 'Embrayage', 'Amortisseurs', 'Autres pièces et imprévus',
    'Géométrie', 'Distribution et pompe à eau', "Appoint d'huile (1 L)", "Bougies et courroie d'accessoires"]);
  assert.equal(list[2].wiz.postes[0].prix, 520);
  assert.deepEqual(list[3].wiz, USURE_DEF);
  assert.equal(majAssistants(list, 2), 0);      // deuxième passage : plus rien à ajouter
  assert.equal(majAssistants([{ nom: 'X', wiz: structuredClone(USURE_ANCIEN) }], 3), 0);   // catalogue déjà vu
});

import { domines } from '../cost.js';

test('domines : plus lent ET plus cher qu\'un autre', () => {
  const t = [
    { min: 220, eur: 106 }, // 0 le plus rapide
    { min: 227, eur: 83 },  // 1
    { min: 309, eur: 55 },  // 2
    { min: 334, eur: 65 },  // 3 dominé par 2
    { min: 233, eur: 110 }, // 4 dominé par 0 et 1
    { min: 344, eur: 54 }   // 5 le moins cher
  ];
  assert.deepEqual([...domines(t)].sort(), [3, 4]);
  assert.deepEqual([...domines([{ min: 1, eur: 1 }, { min: 1, eur: 1 }])], []); // égalité parfaite : aucun ne domine
});

import { ecartT } from '../cost.js';

test('ecartT : écart de temps lu sur les durées affichées (arrondies)', () => {
  assert.equal(ecartT(89.4, 91.6), 3);     // « 1 h 29 → 1 h 32 » : +3 min (l'écart exact, 2,2, aurait donné « +2 min »)
  assert.equal(ecartT(91.6, 120.6), 29);   // « 1 h 32 → 2 h 01 »
  assert.equal(ecartT(89.4, 91.6) + ecartT(91.6, 120.6), ecartT(89.4, 120.6));   // les marches s'additionnent
  assert.equal(ecartT(60.2, 60.4), 0);     // même durée affichée
});

import { rentable, MIN_PAR_EURO, SEUILS } from '../cost.js';
// L'escalier sans limite de temps (classer, marchesMax : celui que dessine le graphique).
const escalier = (t, n) => classer(t, Infinity, n).marchesMax;

test('rentable : au moins 2 € et 1 € toutes les N min (seuil d\'économie)', () => {
  assert.equal(MIN_PAR_EURO, 4); assert.ok(SEUILS.includes(MIN_PAR_EURO));
  assert.equal(rentable({ min: 0, eur: 50 }, { min: 12, eur: 47 }), true);      // 3 € pour 12 min : 1 € toutes les 4 min pile
  assert.equal(rentable({ min: 0, eur: 50 }, { min: 13, eur: 47 }), false);     // 13 min : trop lent
  assert.equal(rentable({ min: 0, eur: 50 }, { min: 1, eur: 48.5 }), false);    // 1,50 € : trop peu, même en 1 min
  assert.equal(rentable({ min: 0, eur: 50 }, { min: 13, eur: 47 }, 6), true);   // seuil plus économe : 1 € toutes les 6 min
  assert.equal(rentable({ min: 0, eur: 50 }, { min: 12, eur: 47 }, 2), false);  // seuil plus pressé : 1 € toutes les 2 min
});

test('escalier : une seule règle, chaque marche rentable par rapport à la précédente', () => {
  const t = [
    { min: 200, eur: 90 },  // 0 le plus rapide
    { min: 235, eur: 68 },  // 1 −22 € pour 35 min : marche
    { min: 260, eur: 64 },  // 2 −4 € pour 25 min depuis le 1 : trop lent
    { min: 290, eur: 61 },  // 3 −7 € pour 55 min : trop lent
    { min: 315, eur: 53 },  // 4 −15 € pour 80 min : trop lent (il en faudrait 20)
    { min: 330, eur: 70 }   // 5 dominé
  ];
  assert.deepEqual(escalier(t), [0, 1]);
  assert.deepEqual(escalier(t, 10), [0, 1, 2, 3, 4]);   // très économe (1 € toutes les 10 min) : chaque trajet est la première marche qui paie assez
  assert.deepEqual(escalier([{ min: 10, eur: 5 }]), [0]);
});

test('escalier : la première marche qui paie assez, à 2 min ou 2 € près la moins chère', () => {
  // +10 min pour −2,50 €, ou +11 min pour −4 € : à moins de 2 min l'un de l'autre, le moins cher est la marche.
  assert.deepEqual(escalier([{ min: 0, eur: 50 }, { min: 10, eur: 47.5 }, { min: 11, eur: 46 }]), [0, 2]);
  // +10 min pour −2,50 €, ou +16 min pour −4 € (rentable lui aussi) : 1,50 € d'écart, le second ne pourrait pas suivre
  // le premier (marche de moins de 2 €) ; le moins cher est la marche, on ne laisse pas 1,50 € sur la table.
  assert.deepEqual(escalier([{ min: 0, eur: 50 }, { min: 10, eur: 47.5 }, { min: 16, eur: 46 }]), [0, 2]);
  // −1 € de plus pour +6 min : ne vaut pas son temps (1 € toutes les 6 min), le premier reste la marche.
  assert.deepEqual(escalier([{ min: 0, eur: 50 }, { min: 10, eur: 47.5 }, { min: 16, eur: 46.5 }]), [0, 1]);
  // À 3 € d'écart, chacun sa marche.
  assert.deepEqual(escalier([{ min: 0, eur: 50 }, { min: 10, eur: 47.5 }, { min: 20, eur: 44.5 }]), [0, 1, 2]);
  // Le plus lent n'est pas rentable depuis le plus rapide : il ne peut pas passer devant.
  assert.deepEqual(escalier([{ min: 0, eur: 50 }, { min: 10, eur: 47.5 }, { min: 30, eur: 46 }]), [0, 1]);
  // Le doublon à 110 (−3 € pour +7 min) puis le recommandé (−12 € pour +25 min) : deux marches, même si aller tout
  // droit au recommandé (−15 € pour +32 min) rapporte un peu plus par minute (avant la v1.51.0, le doublon était sauté).
  assert.deepEqual(escalier([{ min: 89, eur: 39 }, { min: 96, eur: 36 }, { min: 121, eur: 24 }]), [0, 1, 2]);
  // Un trajet rentable plus loin n'est pas une marche s'il ne rapporte pas assez depuis la marche d'avant.
  assert.deepEqual(escalier([{ min: 0, eur: 50 }, { min: 4, eur: 46 }, { min: 30, eur: 41 }]), [0, 1]);
});

test('escalier : une marche affichée est toujours rentable (fini les 12 % sans regarder le temps)', () => {
  // −5 € (12,5 %) pour +1 h 30 : l'ancienne règle des 12 % en faisait « le moins cher rentable ».
  assert.deepEqual(escalier([{ min: 100, eur: 40 }, { min: 190, eur: 35 }]), [0]);
  // Trajet court : −1,30 € (13 %) ne fait plus une marche (moins de 2 €).
  assert.deepEqual(escalier([{ min: 20, eur: 10 }, { min: 26, eur: 8.7 }]), [0]);
});

import { choixLimite, LIMITE_DEF } from '../cost.js';
const cs = (t, l, n) => choixLimite(t, l, n);

test('choixLimite : le moins cher dans la limite, chaque pas rapportant au moins 2 € et 1 € toutes les 4 min', () => {
  assert.equal(LIMITE_DEF, 30);
  // Une variante à +19 min pour −7 € (1 € toutes les 2,7 min), puis +1 h 30 pour −17 € en tout.
  const t = [{ min: 264, eur: 121 }, { min: 283, eur: 114 }, { min: 354, eur: 104 }];
  assert.deepEqual(cs(t, 60), { choix: 1, marches: [0, 1] });   // la suite : 10 € pour 71 min, non
  assert.deepEqual(cs(t, 15), { choix: 0, marches: [0, 1] });    // +19 min : au-delà, mais une marche
  assert.equal(cs(t, Infinity).choix, 1);
  assert.equal(cs(t, 0).choix, 0);    // pressé : le plus rapide
  // 7 € pour 1 h : non. 14,50 € pour 2 h : non plus. 1,50 €, même en 2 min : trop peu.
  assert.deepEqual(cs([{ min: 100, eur: 100 }, { min: 160, eur: 93 }], 60).choix, 0);
  assert.deepEqual(cs([{ min: 0, eur: 121 }, { min: 120, eur: 106.5 }], 120).choix, 0);
  assert.deepEqual(cs([{ min: 0, eur: 100 }, { min: 2, eur: 98.5 }], 30).choix, 0);
  // Le seuil ne dépend pas du prix : 2 € en 5 min sur 25 €, oui ; 5 € en 5 min sur 300 € (vacances), oui aussi.
  assert.deepEqual(cs([{ min: 0, eur: 25 }, { min: 5, eur: 23 }], 30).choix, 1);
  assert.deepEqual(cs([{ min: 0, eur: 300 }, { min: 5, eur: 295 }], 30).choix, 1);
});

test('choixLimite : on avance pas à pas, et l\'escalier continue au-delà de la limite', () => {
  // +8 min pour −24 €, puis +1 h 21 pour −27 € de plus (1 € toutes les 3 min).
  const t = [{ min: 230, eur: 115 }, { min: 238, eur: 91 }, { min: 319, eur: 64 }];
  assert.equal(cs(t, 90).choix, 2);
  assert.deepEqual(cs(t, 30), { choix: 1, marches: [0, 1, 2] });   // +89 min : au-delà de 30, mais une marche
  // Un pas qui rapporte gros (3 € en 1 min), puis 7 € pour 29 min de plus : pas assez (il en faudrait 8), on s'arrête.
  assert.deepEqual(cs([{ min: 0, eur: 100 }, { min: 1, eur: 97 }, { min: 30, eur: 90 }], 60).choix, 1);
  // Cas réel : −15 € pour +47 min (1 € toutes les 3,3 min) dans 1 h acceptée : recommandé.
  assert.equal(cs([{ min: 86, eur: 35 }, { min: 133, eur: 20 }], 60).choix, 1);
  // −7 € pour +1 h : toujours refusé.
  assert.equal(cs([{ min: 100, eur: 50 }, { min: 160, eur: 43 }], 60).choix, 0);
});

test('choixLimite : au-delà de la limite, une marche doit rapporter autant', () => {
  const t = [{ min: 200, eur: 100 }, { min: 225, eur: 80 }];
  assert.deepEqual(cs([...t, { min: 275, eur: 65.6 }], 30), { choix: 1, marches: [0, 1, 2] });   // −14,40 € pour 50 min de plus
  assert.deepEqual(cs([...t, { min: 275, eur: 70 }], 30), { choix: 1, marches: [0, 1] });        // −10 € pour 50 min : non
  assert.deepEqual(cs([...t, { min: 295, eur: 50 }], 30), { choix: 1, marches: [0, 1, 2] });     // sans limite de temps
});

test('cost : tarif réel au km de l\'autoroute du tronçon (peages-data.js), sinon tarif estimé', () => {
  const tarifs = { A43: [0.136, 42], A6: [0.091, 196] };
  const r = { km: 200, min: 120, hwKm: 200, routeKm: 0, villeKm: 0, tollKm: 160,
    peages: [{ km: 100, i0: 0, i1: 1, ref: 'A43' }, { km: 50, i0: 1, i1: 2, ref: 'A75' }] };   // + 10 km sans tronçon
  const c = cost(r, DEF, tarifs);
  near(c.toll, 100 * 0.136 + 50 * 0.09 + 10 * 0.09);
  assert.deepEqual(c.tarifsReels, ['A43']);
  near(cost({ ...r, peages: [] }, DEF, tarifs).toll, 160 * 0.09);   // ancien trajet sans tronçons : tout au tarif estimé
});

test('analyse : numéro d\'autoroute des tronçons payants', () => {
  const r = analyse(trip([
    { length: 50, time: 1800, highway: true, toll: true, street_names: ['A 43', 'E 70'], begin_shape_index: 0, end_shape_index: 1 },
    { length: 10, time: 600, toll: true, street_names: ['N 205'], begin_shape_index: 1, end_shape_index: 1 }
  ], { length: 60, time: 2400, has_toll: true }));
  assert.deepEqual(r.peages.map(p => p.ref), ['A43', null]);
});

import { classer } from '../cost.js';

test('choixLimite : les marches, du plus rapide au moins cher rentable', () => {
  const t = [{ min: 230, eur: 115 }, { min: 238, eur: 91 }, { min: 319, eur: 64 }];
  assert.deepEqual(choixLimite(t, 30).marches, [0, 1, 2]);         // le choix, puis la marche au-delà
  assert.deepEqual(choixLimite(t, 0).marches, [0, 1, 2]);          // pressé : l'escalier reste le même
  assert.deepEqual(choixLimite([], 30), { choix: -1, marches: [] });
});

test('classer : écartés, escalier, variantes et choix', () => {
  const t = [
    { min: 264, eur: 121 },   // 0 : le plus rapide
    { min: 283, eur: 114 },   // 1 : −7 € pour +19 min (1 € toutes les 2,7 min) : marche
    { min: 354, eur: 104 },   // 2 : −10 € pour +71 min depuis le 1 : trop lent, variante
    { min: 300, eur: 125 },   // 3 : plus cher que le plus rapide : retiré (v1.59.0 ; avant, écarté)
    { min: 360, eur: 110 },   // 4 : dominé par le 2
    { min: 361, eur: 103.5 }, // 5 : 0,50 € de moins que le 2 pour 7 min : même prix, écarté
    { min: 355, eur: 104.5 }, // 6 : dominé par le 2
    { min: 330, eur: 112 }    // 7 : trop lent depuis le 1 : variante (l'ancienne « ligne » le cachait)
  ];
  const k = classer(t, 0);   // pressé : le plus rapide recommandé, l'escalier continue
  assert.deepEqual(k.escalier, [0, 1]);
  assert.deepEqual(k.variantes, [7, 2]);
  assert.deepEqual(k.masques, [6, 4, 5]);
  assert.deepEqual(k.retires, [3]);
  assert.equal(k.rapide, 0); assert.equal(k.choix, 0);
  assert.equal(classer(t, 15).choix, 0);   // +19 min : au-delà de 15
  assert.equal(classer(t, 30).choix, 1);
  // Très économe (1 € toutes les 10 min) : le 2 devient une marche (−10 € pour 71 min) ; le 7 (−2 € pour 47 min) non.
  assert.deepEqual(classer(t, Infinity, 10).escalier, [0, 1, 2]);
});

test('classer : quasi-jumeau d\'une marche moins chère, écarté', () => {
  // Le 2 : 1 min plus rapide que la marche 1, mais 3 € plus cher.
  const k = classer([{ min: 100, eur: 60 }, { min: 120, eur: 50 }, { min: 119, eur: 53 }], 30);
  assert.deepEqual(k.escalier, [0, 1]); assert.deepEqual(k.variantes, []); assert.deepEqual(k.masques, [2]);
});

test('classer : plus lent pour le même prix (moins de 1 €) qu\'un trajet montré, écarté', () => {
  const t = [
    { min: 89, eur: 40 },     // 0 : le plus rapide
    { min: 92, eur: 39.8 },   // 1 : son double à 110, +3 min pour 0,20 € : même prix que le plus rapide, retiré (v1.59.0)
    { min: 121, eur: 24 },    // 2 : −16 € pour +32 min : marche (recommandé)
    { min: 137, eur: 23.6 },  // 3 : +16 min pour 0,40 € : même prix
    { min: 139, eur: 23.3 },  // 4 : 0,70 € de moins que le 2 (le 3 est écarté) : même prix
    { min: 200, eur: 22.5 }   // 5 : 1,50 € de moins que le 2 pour 1 h 19 : montré (pas rentable, mais moins cher)
  ];
  const k = classer(t, 60);
  assert.deepEqual(k.escalier, [0, 2]); assert.equal(k.choix, 2);
  assert.deepEqual(k.variantes, [5]); assert.deepEqual(k.masques, [3, 4]); assert.deepEqual(k.retires, [1]);
});

test('classer : un trajet rentable dans la limite n\'est plus caché par une marche plus lointaine', () => {
  // Détour 15 min : −3 € pour +12 min suffit (1 € toutes les 4 min), même si −15 € pour +40 min rapporte plus.
  const t = [{ min: 100, eur: 50 }, { min: 112, eur: 47 }, { min: 140, eur: 35 }];
  const k = classer(t, 15);
  assert.equal(k.choix, 1); assert.deepEqual(k.escalier, [0, 1, 2]);
  // Long trajet, détour 30 min : −15 € pour +20 min est recommandé.
  const l = classer([{ min: 300, eur: 200 }, { min: 320, eur: 185 }, { min: 340, eur: 150 }], 30);
  assert.equal(l.choix, 1); assert.deepEqual(l.escalier, [0, 1, 2]);
});

test('classer : changer de pilule ne renumérote rien ; le seuil change l\'escalier', () => {
  const t = [{ min: 264, eur: 121 }, { min: 283, eur: 114 }, { min: 354, eur: 104 }];
  const a = classer(t, 0), b = classer(t, 60);
  assert.equal(a.choix, 0); assert.equal(b.choix, 1);
  assert.deepEqual([...a.numeros], [...b.numeros]);   // le trajet 3 reste le trajet 3
  assert.deepEqual([...b.numeros], [[0, 1], [1, 2], [2, 3]]);
  assert.deepEqual(a.marchesMax, [0, 1]); assert.deepEqual(b.marchesMax, [0, 1]);
  // 1 € toutes les 2 min : −7 € pour 19 min ne passe plus (il en faudrait 9,50).
  const c = classer(t, 60, 2);
  assert.deepEqual(c.escalier, [0]); assert.equal(c.choix, 0); assert.deepEqual(c.variantes, [1, 2]);
});

test('cost : péage remboursé (déplacement pro), calculé mais hors du prix', () => {
  const r = { km: 200, min: 150, hwKm: 120, routeKm: 70, villeKm: 10, tollKm: 100 };
  const c = cost(r, { ...DEF, rembourse: true });
  near(c.toll, 9);                  // toujours calculé, pour la note de frais
  near(c.eur, c.fuel + c.wear);     // mais il ne compte plus dans le prix, ni donc dans le tri
  assert.equal(c.rembourse, true);
  assert.equal(cost(r, DEF).rembourse, false);
});

import { margePro } from '../cost.js';

test('margePro : indemnités km (sur la distance de référence) moins le coût, péage remboursé à part', () => {
  const c = { fuel: 71.6, wear: 37.8, toll: 51.2 };   // conso + usure : 109 €
  const m = margePro(c, 0.636, 541);       // IK d'un 5 CV : 541 km × 0,636 = 344 €
  assert.deepEqual(m, { ik: 344, marge: 235 });   // le péage, remboursé au réel, s'annule
  // Un trajet plus lent mais sans péage, à IK égales : la marge suit le coût réel.
  assert.equal(margePro({ fuel: 60, wear: 32, toll: 0 }, 0.636, 541).marge, 252);
});

import { K_AUTOROUTE, K_ROUTE, K_VILLE, K_CAMPAGNE, K_VILLAGE, V_MAX_ROUTE, BOUT_KM, RAYON_VILLE, enCampagne } from '../cost.js';

test('analyse : temps corrigés (autoroute et route ouverte plus rapides, villes aux bouts plus lentes)', () => {
  const t = trip([
    { length: 100, time: 3600, highway: true },   // autoroute : 60 min × 0,90 = 54 min
    { length: 50, time: 3600 },                   // route (50 km/h pile) : 60 min × 0,82 = 49,2 min
    { length: 30, time: 2400 }                    // ville (45 km/h) à l'arrivée : 40 min × 1,20 = 48 min
  ], { length: 180, time: 9600 });
  assert.deepEqual([K_AUTOROUTE, K_ROUTE, K_VILLE, K_VILLAGE, V_MAX_ROUTE, BOUT_KM], [0.90, 0.82, 1.20, 0.60, 110, 10]);
  const r = analyse(t);
  near(r.min, 54 + 49.2 + 48);                  // 151,2 min au lieu de 160
  near(r.villeKm, 30); near(r.routeKm, 50);     // le classement (et donc la conso) reste celui de Valhalla
  near(analyse(t, { kAuto: 1, kRoute: 1, kVille: 1, kVillage: 1 }).min, 160);
});

test('analyse : passages lents aux bouts (× 1,20) ou en cours de route (villages, × 0,60)', () => {
  const t = trip([
    { length: 4, time: 480 },                     // sortie de ville (30 km/h) : 8 min × 1,20
    { length: 60, time: 3600 },                   // route (60 km/h) : 60 min × 0,82
    { length: 2, time: 240 },                     // village au km 64 (30 km/h) : 4 min × 0,60
    { length: 60, time: 3600 },                   // route
    { length: 3, time: 360 }                      // arrivée en ville (30 km/h) : 6 min × 1,20
  ], { length: 129, time: 8280 });
  near(analyse(t).min, 8 * 1.2 + 60 * 0.82 + 4 * 0.6 + 60 * 0.82 + 6 * 1.2);
  // Morceau assemblé par l'exploration : ni vrai départ ni vraie arrivée, ses bouts lents comptent comme des villages.
  near(analyse(t, { debut: false, fin: false }).min, 8 * 0.6 + 60 * 0.82 + 4 * 0.6 + 60 * 0.82 + 6 * 0.6);
  near(analyse(t, { fin: false }).min, 8 * 1.2 + 60 * 0.82 + 4 * 0.6 + 60 * 0.82 + 6 * 0.6);
});

test('analyse : petite route lente aux bouts (× 0,72 loin des villes, × 1,20 en ville ou hors de France)', () => {
  assert.deepEqual([K_CAMPAGNE, RAYON_VILLE], [0.72, 0.02]);
  const lente = (a, b) => analyse(trip([{ length: 5, time: 600, begin_shape_index: 0, end_shape_index: 1 }], { length: 5, time: 600 }, encode([a, b]))).min;
  near(lente([45.35, 0.5], [45.36, 0.5]), 10 * 0.72);      // pleine campagne
  near(lente([48.11, -1.67], [48.12, -1.67]), 10 * 1.2);   // Rennes
  near(lente([46.2, 6.14], [46.21, 6.14]), 10 * 1.2);      // Genève : absente de la liste française, connue quand même
  assert.equal(enCampagne([51.5, -0.1]), false, 'hors de France : on ne sait pas');
  assert.equal(enCampagne(undefined), false);
});

test('analyse : sur la route, jamais plus de 110 km/h de moyenne (voies express 2×2 qui passaient devant l\'autoroute)', () => {
  // 100 km en 1 h brute (100 km/h) : × 0,82 donnerait 49,2 min (122 km/h) ; plafonné à 110 km/h : 54,5 min.
  near(analyse(trip([{ length: 100, time: 3600 }], { length: 100, time: 3600 })).min, 100 / 110 * 60);
  // Une départementale à 60 km/h brut garde la correction entière (× 0,82 : 73 km/h).
  near(analyse(trip([{ length: 60, time: 3600 }], { length: 60, time: 3600 })).min, 60 * 0.82);
});

test('analyse : appelée par liste.map(analyse), l\'indice ne change rien (bug de la v1.24.0 : « 0 min »)', () => {
  const t = trip([{ length: 100, time: 3600, highway: true }, { length: 50, time: 3600 }], { length: 150, time: 7200 });
  const seule = analyse(t);
  for (const r of [t, t, t].map(analyse)) { near(r.min, seule.min); near(r.routeKm, seule.routeKm); }
  near(seule.min, 60 * K_AUTOROUTE + 60 * K_ROUTE);
});

test('cost : voiture électrique (prototype), même calcul en kWh', () => {
  const r = { km: 100, min: 75, hwKm: 50, routeKm: 40, villeKm: 10, tollKm: 0 };
  const c = cost(r, { ...DEF, prix: 0.25, cville: 15, croute: 14, cauto: 19, usure: 0.05 });
  near(c.litres, (10 * 15 + 40 * 14 + 50 * 19) / 100);   // 16,6 kWh
  near(c.fuel, 16.6 * 0.25); near(c.eur, 16.6 * 0.25 + 100 * 0.05);
});

test('profils types : valeurs plausibles, noms uniques', async () => {
  const { PROFILS_TYPES, DEF } = await import('../cost.js');
  const noms = PROFILS_TYPES.map(t => t.nom);
  assert.equal(new Set(noms).size, noms.length);
  for (const t of PROFILS_TYPES) {
    assert.ok(['SP95-E10', 'SP98', 'Gazole', 'E85', 'GPL', 'Électrique'].includes(t.carbu), t.nom);
    for (const k of ['cville', 'croute', 'cauto']) assert.ok(t[k] > 2 && t[k] < 25, `${t.nom} ${k}`);
    assert.ok(t.usure > 0.02 && t.usure < 0.2, t.nom);
  }
  // « Compacte essence » reste le défaut du modèle.
  const compacte = PROFILS_TYPES.find(t => t.nom === 'Compacte essence');
  assert.deepEqual([compacte.cville, compacte.croute, compacte.cauto, compacte.usure], [DEF.cville, DEF.croute, DEF.cauto, DEF.usure]);
});

test('profils types : les copies enregistrées suivent le catalogue, sauf les champs modifiés', async () => {
  const { PROFILS_TYPES, majProfilsTypes } = await import('../cost.js');
  const turbo = PROFILS_TYPES.find(t => t.nom === 'Compacte turbo 115 ch');
  assert.deepEqual([turbo.cville, turbo.croute, turbo.cauto, turbo.usure], [7, 6, 7.6, 0.09]);
  const list = [
    { nom: 'Compacte turbo 115 ch', cville: 8, croute: 5.5, cauto: 7.2, usure: 0.075 },   // jamais touché
    { nom: 'compacte turbo 115 ch', cville: 8, croute: 5.2, cauto: 7.2, usure: 0.067 },   // route et usure modifiées
    { nom: 'Ma voiture', cville: 8, croute: 5.5, cauto: 7.2, usure: 0.075 }               // homonyme de valeurs, autre nom
  ];
  assert.equal(majProfilsTypes(list, 1), 6);
  assert.deepEqual(list.map(p => [p.cville, p.croute, p.cauto, p.usure]), [[7, 6, 7.6, 0.09], [7, 5.2, 7.6, 0.067], [8, 5.5, 7.2, 0.075]]);
  // Une seule fois : catalogue déjà vu, ou deuxième passage.
  const copie = [{ nom: 'Compacte turbo 115 ch', cville: 8, croute: 5.5, cauto: 7.2, usure: 0.075 }];
  assert.equal(majProfilsTypes(copie, 3), 0);
  assert.equal(majProfilsTypes(copie, 2), 1);   // catalogue v2 vu : seule l'usure (v3) suit
  assert.equal(majProfilsTypes(list, 1), 0);
});

import { jumeau110, part130, V_110, V_130, V_MOY_130, CONSO_110, MIN_KM_110, PAS_PANNEAU } from '../cost.js';

test('jumeau « à 110 » : même tracé, temps × 130/110 et conso −20 % sur l\'autoroute roulée à 130', () => {
  assert.deepEqual([V_110, V_130, V_MOY_130, CONSO_110, MIN_KM_110, PAS_PANNEAU], [110, 130, 120, 0.80, 30, 80]);
  // 120 km d'autoroute en 4 000 s brutes : × 0,90 → 60 min, 120 km/h de moyenne, roulée à 130. Puis 40 km de route.
  const shape = encode([[45, 0], [45, 1.5], [45, 2]]);
  const r = analyse(trip([
    { length: 120, time: 4000, highway: true, toll: true, begin_shape_index: 0, end_shape_index: 1 },
    { length: 40, time: 2400, begin_shape_index: 1, end_shape_index: 2 }
  ], { length: 160, time: 6400, has_toll: true }, shape));
  near(r.a110.km, 120); near(r.a110.eco, 24);
  assert.equal(r.a110.p.length, 1);   // un panneau 110 au km 40 de l'autoroute (puis tous les 80 km)
  const j = jumeau110(r);
  near(j.min - r.min, 60 * (130 / 110 - 1), 1e-9);   // ≈ +10,9 min
  assert.ok(j.jumeau && !r.jumeau); assert.equal(j.src, r);
  assert.equal(j.km, r.km); assert.equal(j.tollKm, r.tollKm); assert.equal(j.pts, r.pts);
  const c = cost(r, DEF), cj = cost(j, DEF);
  near(c.litres - cj.litres, 120 * 0.2 * DEF.cauto / 100, 1e-9);   // −20 % sur les 120 km d'autoroute
  near(cj.wear, c.wear); near(cj.toll, c.toll);
});

test('jumeau « à 110 » : rien sur une autoroute déjà à 110, en proportion entre 110 et 120 de moyenne, pas sous 30 km', () => {
  near(part130(105), 0); near(part130(110), 0); near(part130(115), 0.5); near(part130(120), 1); near(part130(140), 1);
  // Autoroute de `km` km roulée à `kmh` km/h de moyenne corrigée.
  const auto = (km, kmh) => { const t = km / kmh * 3600 / K_AUTOROUTE; return analyse(trip([{ length: km, time: t, highway: true }], { length: km, time: t })); };
  assert.equal(jumeau110(auto(200, 108)), null);   // autoroute limitée à 110 : le jumeau serait le même trajet
  const mi = auto(200, 115);                        // à moitié roulée à 130
  near(mi.a110.eco, 200 * 0.2 * 0.5, 1e-9); near(mi.a110.s, 200 / 115 * 3600 * (130 / 110 - 1) * 0.5, 1e-6);
  assert.equal(jumeau110(auto(25, 125)), null);    // moins de 30 km d'autoroute ralentie
  assert.ok(jumeau110(auto(35, 125)));
});

import { readFileSync } from 'node:fs';

test('formulaire : aucun champ numérique à pas fixe (un champ caché hors pas bloquait « Comparer », v1.45.1)', () => {
  // Un pas fixe rend invalide toute valeur hors pas (12 € avec un pas de 10) : le navigateur refuse alors d'envoyer
  // le formulaire, sans message quand le champ est replié. Tous les champs numériques prennent step="any".
  for (const f of ['../index.html', '../app.js']) {
    const src = readFileSync(new URL(f, import.meta.url), 'utf8');
    assert.deepEqual(src.match(/step="(?!any")[^"]*"/g) || [], [], f);
  }
});

import { encode as encodeTrace, a110Limites, segmentsTrace, peagesExacts, decoupe, TRACE_MAX_KM, refsExactes, refsKm, classerRefs } from '../cost.js';
import { ouvragesTraverses } from '../ouvrages.js';

test('encode : inverse de decode, identique au tracé du serveur', () => {
  const j = JSON.parse(readFileSync(new URL('./fixtures/valhalla-paris-rouen-peage.json', import.meta.url), 'utf8'));
  const pts = decode(j.trip.legs[0].shape);
  assert.equal(encodeTrace(pts), j.trip.legs[0].shape);
  assert.deepEqual(decode(encodeTrace([[43.6, 1.44], [-45.76, -4.84]])), [[43.6, 1.44], [-45.76, -4.84]]);
});

test('a110Limites : ralentir seulement là où la limitation est 130', () => {
  // 100 km d'autoroute en une manœuvre (10 segments), comptés par le serveur à 100 km/h brut (90 corrigé... estimé : rien).
  const pts = Array.from({ length: 11 }, (_, k) => [45 + k * 0.08993, 2]);   // ≈ 10 km par segment
  const r = { pts, hw: [{ i0: 0, i1: 10, L: 100, tc: 3600 }] };
  const tout130 = a110Limites(r, () => 130);
  near(tout130.s, 100 * (1 / 110 - 1 / 130) * 3600, 1);   // ≈ 503 s, soit 8,4 min pour 100 km
  near(tout130.km, 100, 1e-6); near(tout130.eco, 20, 1e-6);
  assert.equal(tout130.p.length, 1);                      // un panneau 110 (au km 40, puis tous les 80 km)
  assert.deepEqual(a110Limites(r, () => 110), { s: 0, km: 0, eco: 0, p: [] });
  const moitie = a110Limites(r, i => (i < 5 ? 130 : 90));
  near(moitie.km, 50, 1e-6); near(moitie.s, tout130.s / 2, 1);
  // Limitation inconnue : l'estimation par la vitesse moyenne (100 km/h corrigé : sous 110, rien).
  assert.equal(a110Limites(r, () => 0).s, 0);
  const vite = { pts, hw: [{ i0: 0, i1: 10, L: 100, tc: 3000 }] };   // 120 km/h corrigé : tout à 130
  near(a110Limites(vite, () => 0).s, 3000 * (130 / 110 - 1), 1e-6);
});

test('a110Limites : Paris → Rouen, l\'estimation seule ne voyait pas les 76 km à 130', () => {
  const j = JSON.parse(readFileSync(new URL('./fixtures/valhalla-paris-rouen-peage.json', import.meta.url), 'utf8'));
  const t = JSON.parse(readFileSync(new URL('./fixtures/valhalla-paris-rouen-peage-trace.json', import.meta.url), 'utf8'));
  const r = analyse(j.trip);
  assert.equal(jumeau110(r), null);                       // le serveur compte l'A13 à 100 km/h : pas de jumeau
  const lim = segmentsTrace(t, r.pts).map(s => s.v);
  assert.equal(lim.length, r.pts.length - 1);
  r.a110 = a110Limites(r, i => lim[i]);
  near(r.a110.km, 76, 1); near(r.a110.s / 60, 6.4, 0.2);
  const tw = jumeau110(r), s = { ...DEF, prix: 2.05, cauto: 7.6 };   // prix fixé : le chiffre ne suit pas le prix de repli
  near(tw.min - r.min, 6.4, 0.2);
  near(cost(r, s).eur - cost(tw, s).eur, 2.36, 0.05);      // −2,36 € pour +6,4 min : 1 € toutes les 2,7 min
});

test('segmentsTrace : point sans arête ou limitation absente : 0', () => {
  const rep = { edges: [{ speed_limit: 130 }, {}, { speed_limit: 255 }], matched_points: [{ edge_index: 0 }, { edge_index: 1 }, {}, { edge_index: 2 }, { edge_index: 0 }] };
  assert.deepEqual(segmentsTrace(rep, [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]]).map(s => s.v), [130, 0, 0, 0]);
});


test('segmentsTrace : limitation, péage et numéro d\'autoroute de chaque segment', () => {
  const rep = { edges: [{ speed_limit: 130, toll: true, names: ['A 13', 'E 05', 'Autoroute de Normandie'] }, { toll: false, names: ['N 1014'] }],
    matched_points: [{ edge_index: 0 }, { edge_index: 1 }, {}] };
  assert.deepEqual(segmentsTrace(rep, [[0, 0], [0, 1], [0, 2], [0, 3]]),
    [{ v: 130, t: true, a: 'A13', n: 'A13' }, { v: 0, t: false, a: null, n: 'N1014' }, { v: 0, t: null, a: null, n: null }]);
});

test('segmentsTrace : tracé suivi arête par arête (sans points rattachés), réparti par longueur', () => {
  // 4 segments de même longueur ; arêtes de 1, 2 et 1 segments (longueurs du serveur à un facteur près).
  const pts = Array.from({ length: 5 }, (_, k) => [45 + k * 0.01, 2]);
  const rep = { edges: [{ length: 0.5, speed_limit: 90 }, { length: 1, speed_limit: 130, toll: true }, { length: 0.5, speed_limit: 110 }] };
  assert.deepEqual(segmentsTrace(rep, pts).map(x => x.v), [90, 130, 130, 110]);
  assert.deepEqual(segmentsTrace(rep, pts).map(x => x.t), [null, true, true, null]);
  assert.deepEqual(segmentsTrace({ edges: [] }, pts).map(x => x.v), [0, 0, 0, 0]);
});

test('peagesExacts : seuls les segments payants restent, avec le numéro de leurs arêtes', () => {
  const pts = Array.from({ length: 11 }, (_, k) => [45 + k * 0.08993, 2]);   // 10 segments d'environ 10 km
  const r = { pts, peages: [{ km: 100, i0: 0, i1: 10, ref: null }] };
  const t = [true, true, false, false, true, true, true, undefined, true, true];
  const a = [null, null, null, null, 'A14', 'A14', 'A13', null, null, null];
  const x = peagesExacts(r, i => (t[i] === undefined ? undefined : { t: t[i], a: a[i] }));
  assert.deepEqual(x.peages.map(p => [p.ref, p.i0, p.i1]), [[null, 0, 2], ['A14', 4, 6], ['A13', 6, 7], [null, 7, 10]]);
  near(x.tollKm, 80, 1e-6);                               // segment inconnu (7) : la manœuvre décide, il reste payant
  near(x.peages[1].km, 20, 1e-6);
  // Rien de connu : comme avant.
  const y = peagesExacts(r, () => undefined);
  assert.deepEqual(y.peages.map(p => [p.ref, p.i0, p.i1]), [[null, 0, 10]]); near(y.tollKm, 100, 1e-6);
  // Tronçon sans segment : gardé tel quel.
  assert.deepEqual(peagesExacts({ pts, peages: [{ km: 1, i0: 3, i1: 3, ref: 'A1' }] }, () => ({ t: false })).peages, [{ km: 1, i0: 3, i1: 3, ref: 'A1' }]);
});

test('peagesExacts : Paris → Rouen, 56 km payants au lieu de 110, et l\'A14 reconnue', () => {
  const j = JSON.parse(readFileSync(new URL('./fixtures/valhalla-paris-rouen-peage.json', import.meta.url), 'utf8'));
  const t = JSON.parse(readFileSync(new URL('./fixtures/valhalla-paris-rouen-peage-trace.json', import.meta.url), 'utf8'));
  const r = analyse(j.trip);
  near(r.tollKm, 110.2, 0.1);                             // par manœuvre : l'A14 est une manœuvre « N 1014 », sans tarif
  assert.deepEqual(r.peages.map(p => p.ref), [null, 'A13']);
  const seg = segmentsTrace(t, r.pts);
  const x = peagesExacts(r, i => seg[i]);
  near(x.tollKm, 55.7, 0.2);
  assert.deepEqual(x.peages.map(p => p.ref), ['A14', 'A13', 'A13']);
  near(x.peages[0].km, 16.2, 0.2);
  const r2 = { ...r, ...x };
  r2.ouvrages = ouvragesTraverses(r2); r.ouvrages = ouvragesTraverses(r);
  near(cost(r, DEF).toll, 9.77, 0.01);
  near(cost(r2, DEF).toll, 16.2 * 0.54 + 39.4 * 0.088, 0.15);   // A14 (péage de Montesson) + A13
});

test('refsExactes : Paris → Rouen, la manœuvre « N 1014 » roule sur l\'A14', () => {
  const j = JSON.parse(readFileSync(new URL('./fixtures/valhalla-paris-rouen-peage.json', import.meta.url), 'utf8'));
  const t = JSON.parse(readFileSync(new URL('./fixtures/valhalla-paris-rouen-peage-trace.json', import.meta.url), 'utf8'));
  const r = analyse(j.trip);
  assert.ok(r.refs.includes('N1014'));                   // nom de la manœuvre
  const seg = segmentsTrace(t, r.pts);
  const x = refsExactes(r, i => seg[i]);
  assert.ok(x.refs.includes('A14') && !x.refs.includes('N1014'), x.refs.join(' '));
  assert.deepEqual(x.refs, ['A13', 'A14', 'N338']);
  // Le tronçon « N1014 » (39 km) : 1,7 km de vraie N1014 (tunnel de la Défense), 18 km d'A14, 19 km d'A13.
  const t1014 = x.troncons.findIndex(c => c.ref === 'N1014');
  assert.deepEqual(x.troncons.slice(t1014, t1014 + 3).map(c => c.ref), ['N1014', 'A14', 'A13']);
  near(x.troncons[t1014 + 1].km, 18.3, 0.3);
});

test('refsExactes : un tronçon découpé selon l\'autoroute de ses arêtes', () => {
  const pts = Array.from({ length: 11 }, (_, i) => [48, 2 + i * 0.1]);   // 10 segments d'environ 7,4 km
  const r = { pts, refs: ['N1014', 'A13'], refsKm: { N1014: 60, A13: 40 },
    troncons: [{ ref: 'N1014', km: 60, i0: 0, i1: 6, vers: 'Rouen', sortie: '4' }, { ref: 'A13', km: 40, i0: 6, i1: 10 }] };
  // Segments 0-1 sans autoroute (la vraie N1014), 2-5 sur l'A14 (un 3 inconnu au milieu : reste A14).
  const x = refsExactes(r, i => (i === 3 ? undefined : i >= 2 && i < 6 ? { a: 'A14' } : i >= 6 ? { a: 'A13' } : { a: null }));
  assert.deepEqual(x.troncons.map(c => [c.ref, c.i0, c.i1, c.vers, c.sortie]), [['N1014', 0, 2, 'Rouen', null], ['A14', 2, 6, null, '4'], ['A13', 6, 10, undefined, undefined]]);
  near(x.troncons[0].km, 20, 1e-6); near(x.troncons[1].km, 40, 1e-6);
  assert.deepEqual(x.refs, ['A13', 'A14', 'N1014']);
  near(x.refsKm.A14, 40, 1e-6); near(x.refsKm.N1014, 20, 1e-6);
  // Un morceau de moins de 1 km rejoint son voisin : rien ne bouge (mêmes objets).
  const court = { ...r, pts: pts.map(([la, lo], i) => [la, 2 + i * 0.001]) };   // segments de 74 m
  const y = refsExactes(court, i => (i === 5 ? { a: 'A14' } : undefined));
  assert.equal(y.troncons, court.troncons); assert.equal(y.refs, court.refs);
  // Rien de connu : inchangé.
  assert.equal(refsExactes(r, () => undefined).troncons, r.troncons);
  // Une autoroute qui finit au milieu de sa manœuvre : la suite, lue hors autoroute, n'en porte plus le numéro (une aire, si).
  const lue = (deb, fin) => i => (i >= deb && i < fin ? { a: null, v: 110, t: false } : { a: 'A8', v: 130, t: true });
  const e = { pts, refs: ['A8'], refsKm: { A8: 100 }, troncons: [{ ref: 'A8', km: 100, i0: 0, i1: 10, auto: true, vers: 'Cap', sortie: null }] };
  assert.deepEqual(refsExactes(e, lue(6, 10)).troncons.map(c => [c.ref, c.auto, c.i0, c.i1]), [['A8', true, 0, 6], [null, false, 6, 10]]);
  near(refsExactes(e, lue(6, 10)).refsKm.A8, 60, 1e-6);
  // La suite porte le numéro de ses arêtes, s'il tient sur plus de la moitié (3.64.2) ; ses km lui reviennent.
  const suite = refsExactes(e, i => (i < 6 ? { a: 'A8', n: 'A8', v: 130 } : { a: null, n: i < 9 ? 'N9' : null, v: 110 }));
  assert.deepEqual(suite.troncons.map(c => [c.ref, c.auto, c.i0, c.i1]), [['A8', true, 0, 6], ['N9', false, 6, 10]]); near(suite.refsKm.N9, 40, 1e-6);
  assert.equal(refsExactes(e, i => (i < 6 ? { a: 'A8', n: 'A8', v: 130 } : { a: null, n: [, 'N9', 'D1'][i - 6] || null, v: 110 })).troncons[1].ref, null, 'aucun numéro sur la moitié : aucun');
  const eu = { ...e, refsKm: {}, troncons: [{ ...e.troncons[0], ref: null, e: 'E99' }] };
  assert.deepEqual(refsExactes(eu, lue(0, 4)).troncons.map(c => [c.ref, c.auto, c.e]), [[null, false, 'E99'], ['A8', true, 'E99']]);
  const serre = { ...e, pts: pts.map(([la], i) => [la, 2 + i * 0.05]) };   // segments de 3,7 km
  assert.equal(refsExactes(serre, lue(4, 5)).troncons, e.troncons);
  // refsKm et classerRefs : mêmes pastilles qu'avant (refsOf).
  const man = [{ length: 40, street_names: ['A75', 'E11'] }, { length: 4, street_names: ['N88'] }, { length: 6, street_names: ['D911'] }];
  assert.deepEqual(classerRefs(refsKm(man)), ['A75', 'D911']);
});

test('decoupe : morceaux de 180 km au plus, qui se touchent', () => {
  const pts = Array.from({ length: 41 }, (_, k) => [45 + k * 0.0899, 2]);   // 400 km, un point tous les 10 km (9,997 : pas pile sur la limite)
  const m = decoupe(pts);
  assert.deepEqual(m, [[0, 18], [18, 36], [36, 40]]);
  assert.ok(TRACE_MAX_KM < 200);                          // limite du serveur : 200 km
  assert.deepEqual(decoupe(pts.slice(0, 5)), [[0, 4]]);
  assert.deepEqual(decoupe([[45, 2]]), []);
});

test('unités des champs : usure et péage en €/100 km, IK en €/km, calcul en €/km', async () => {
  const { versChamp, depuisChamp } = await import('../cost.js');
  assert.equal(versChamp('usure', 0.085), 8.5);          // pas 8.500000000000002
  assert.equal(versChamp('peage', 0.09), 9);
  assert.equal(versChamp('usure', 0.08436), 8.44);       // total de l'assistant, arrondi au centime
  assert.equal(versChamp('ik', 0.665), 0.665);           // barème officiel, reste en €/km
  assert.equal(depuisChamp('usure', 8.5), 0.085);
  assert.equal(depuisChamp('peage', 9), 0.09);
  assert.equal(depuisChamp('ik', 0.665), 0.665);
  for (const v of [0.07, 0.085, 0.09, 0.1, 0.0925]) assert.ok(Math.abs(depuisChamp('usure', versChamp('usure', v)) - v) < 1e-12);
});

test('classer : les trajets sans 1 € de gain sur le plus rapide sont retirés, pas écartés (v1.59.0)', () => {
  const items = [
    { min: 100, eur: 50 },   // 0 le plus rapide
    { min: 120, eur: 40 },   // 1 marche : −10 € pour +20 min
    { min: 130, eur: 55 },   // 2 plus lent et plus cher que le plus rapide : retiré
    { min: 110, eur: 50 },   // 3 plus lent pour le même prix : retiré
    { min: 140, eur: 45 },   // 4 dominé par 1, mais moins cher que le plus rapide : écarté (pointillés)
    { min: 100, eur: 52 },   // 5 aussi rapide, plus cher : retiré
    { min: 125, eur: 49.4 }, // 6 0,60 € de moins que le plus rapide : même prix, retiré
    { min: 150, eur: 49 }    // 7 1 € de moins, mais dominé par 1 : écarté (pointillés)
  ];
  const k = classer(items, 30, 4);
  assert.deepEqual(k.escalier, [0, 1]);
  assert.deepEqual(k.masques, [4, 7]);
  assert.deepEqual(k.retires.sort((a, b) => a - b), [2, 3, 5, 6]);
  // Chaque trajet est dans une seule catégorie
  const tous = [...k.escalier, ...k.variantes, ...k.masques, ...k.retires].sort((a, b) => a - b);
  assert.deepEqual(tous, items.map((_, i) => i));
});

test('souplesse : 10 % de détour en plus, seulement si ça rapporte le double du seuil', async () => {
  const { classer } = await import('../cost.js');
  const t = (min, eur) => ({ min, eur }), choix = (l, ...x) => classer(l, ...x).choix;
  // 6 h 24 de trajet, détour d'une heure : 174 € à +63 min plutôt que 191 € à +52 min (17 € pour 11 min).
  assert.equal(choix([t(385, 208), t(437, 191), t(448, 174)], 60), 2);
  assert.equal(choix([t(385, 208), t(437, 191), t(452, 174)], 60), 1, '+67 min : au-delà des 10 %');
  assert.equal(choix([t(385, 208), t(437, 191), t(448, 186)], 60), 1, '5 € pour 11 min : rentable, mais pas deux fois');
  assert.equal(choix([t(385, 208), t(437, 191), t(448, 185.5)], 60), 2, '5,50 € pour 11 min : tout juste');
  assert.equal(choix([t(385, 250), t(437, 191), t(448, 185.5)], 60, 2), 1, 'seuil plus exigeant, souplesse aussi');
  assert.equal(choix([t(385, 208), t(437, 191), t(448, 174)], 60, 4, 10, 0), 1, 'détour choisi à la main : limite stricte');
  // L'escalier reste d'un seul tenant : le choix en est une marche.
  const k = classer([t(385, 208), t(437, 191), t(448, 174), t(500, 150)], 60);
  assert.ok(k.escalier.includes(k.choix)); assert.equal(k.escalier.at(-1), 3);
});

test('Pressé : le plus rentable, là où l\'escalier casse (3.60.0)', async () => {
  const { classerCran, plusRentable } = await import('../cost.js'), t = (min, eur) => ({ min, eur });
  // 28 € pour 2 min, puis 13 € pour 26 min : Pressé prend la première marche, les autres pastilles ne changent pas.
  const l = [t(262, 148), t(264, 120), t(278, 115), t(290, 107), t(309, 98), t(326, 92)];
  const k = classerCran(l, 262, 0);
  assert.equal(k.choix, 1); assert.equal(k.casse, true);
  assert.deepEqual(k.escalier, classer(l, 30).escalier, 'l\'escalier reste entier');
  for (const [c, d] of [[1, 60], [2, 120], [3, Infinity]]) assert.equal(classerCran(l, 262, c).choix, classer(l, d).choix);
  // Des marches qui se valent (12 € pour 10 min, puis 9 € pour 10) : rien ne casse, il va au bout.
  const m = classerCran([t(262, 100), t(272, 88), t(282, 79)], 262, 0);
  assert.equal(m.choix, 2); assert.equal(m.casse, false);
  // Le meilleur est à la fin : au bout aussi. Une seule marche, ou aucune : elle-même.
  assert.equal(plusRentable([t(0, 100), t(10, 95), t(20, 60)], [0, 1, 2]), 2);
  assert.equal(classerCran([t(262, 100), t(270, 90)], 262, 0).choix, 1); assert.equal(classerCran([t(262, 100)], 262, 0).choix, 0);
  // Une marche en remplace une autre pour 1,70 € et 6 min de plus : Pressé garde la première, qui entre dans l'escalier (3.62.3).
  const c = [t(400, 209.5), t(417.7, 194.3), t(423.6, 192.6), t(443.6, 185.5)], p = classerCran(c, 400, 0);
  assert.equal(p.choix, 1); assert.equal(p.casse, true); assert.deepEqual(p.escalier, [0, 1, 3]); assert.ok(p.variantes.includes(2));
  assert.equal(classer(c, 30).choix, 2, 'la règle générale ne change pas');
});

test('pastilles : même prix et même temps, un seul trajet, celui de la première (3.66.0)', async () => {
  const { classerCran, classerCrans } = await import('../cost.js'), t = (min, eur, petites) => ({ min, eur, petites }), choix = l => classerCrans(l, l[0].min).map(k => k.choix);
  // Deux routes de 36 € et 5 min de plus, à quelques centimes et secondes près : seules, les pastilles se partageaient les deux.
  const l = [t(163, 59), t(167.6, 36.4), t(168.2, 35.6)];
  assert.deepEqual([0, 1, 2, 3].map(c => classerCran(l, 163, c).choix), [1, 2, 2, 2]);
  assert.deepEqual(choix(l), [1, 1, 1, 1]);
  const m = [t(163, 59, 0), t(167.6, 35.6, 80), t(168.2, 36.4, 20)], seuls = [0, 1, 2, 3].map(c => classerCran(m, 163, c).choix);
  assert.deepEqual(seuls, [2, 2, 2, 1], 'la grande route, sauf Max'); assert.deepEqual(choix(m), [2, 2, 2, 2]);
  const k = classerCrans(m, 163);
  for (const x of k) assert.ok(x.escalier.includes(x.choix), 'le choix reste une marche');
  assert.equal(k[3].casse, false); assert.notEqual(k[3], k[2], 'un classement par pastille');
  // Une minute ou un euro d'écart à l'écran : deux pastilles.
  assert.deepEqual(choix([t(163, 59, 0), t(167.6, 35.6, 80), t(169, 36.4, 20)]), [2, 2, 2, 1]);
});

test('très bonne affaire : Pressé et Équilibré dépassent leur limite de moitié au plus, à 1 € la minute (3.64.0)', async () => {
  const { classerCran } = await import('../cost.js'), t = (min, eur) => ({ min, eur }), eur = (l, c, base = l[0].min, n) => l[classerCran(l, base, c, n).choix].eur;
  const l = [t(506, 294), t(512, 292.5), t(544, 267), t(550, 235), t(574, 227), t(626, 201)];
  assert.equal(eur(l, 0), 235, '59 € pour 44 min : au-delà de 30 min, dans les 45');
  assert.ok(classerCran(l, 506, 0).escalier.includes(3), 'le recommandé est une marche');
  assert.equal(eur([t(506, 294), t(552, 235)], 0), 294, '46 min : trop loin');
  assert.equal(eur([t(506, 294), t(550, 251)], 0), 294, '43 € pour 44 min : moins de 1 € la minute');
  assert.equal(eur([t(506, 294), t(550, 244)], 0, 506, 2), 294, 'seuil à 2 min : il faut 2 € la minute');
  assert.equal(eur([t(360, 200), t(420, 150), t(448, 120)], 1), 120, 'Équilibré : 30 € pour 28 min de plus');
  assert.equal(eur([t(360, 200), t(480, 150), t(500, 126)], 2), 150, 'Économe garde sa limite');
  assert.equal(eur([t(20, 60), t(22.8, 50)], 0), 60, 'pas au quotidien');
});

test('détour accepté : en pente de 3 h à 4 h de trajet, sans jamais redescendre', async () => {
  const { detourAuto } = await import('../cost.js');
  assert.deepEqual([180, 210, 225, 240].map(m => detourAuto(m)), [30, 45, 53, 60]);
  assert.deepEqual([0, 1, 2, 3].map(c => detourAuto(210, c)), [23, 45, 90, Infinity]);
  for (const c of [0, 1, 2]) for (let m = 1; m < 400; m++) assert.ok(detourAuto(m, c) >= detourAuto(m - 1, c), `cran ${c}, ${m} min`);
  for (let m = 181; m < 240; m++) assert.ok(detourAuto(m) - detourAuto(m - 1) <= 1, `${m} min : pas de saut`);
});

test('détour accepté : quatre crans, chacun au moins le double du précédent, sans limite au dernier', async () => {
  const { detourAuto, CRANS, CRAN_DEF, TRANCHES } = await import('../cost.js');
  assert.deepEqual(CRANS, ['Pressé', 'Équilibré', 'Économe', 'Max']); assert.equal(CRANS[CRAN_DEF], 'Équilibré');
  for (const [min, d] of [[12, [2, 5, 10]], [29, [2, 5, 10]], [30, [5, 10, 20]], [59, [5, 10, 20]], [60, [10, 20, 40]], [119, [10, 20, 40]],
    [120, [15, 30, 60]], [180, [15, 30, 60]], [240, [30, 60, 120]], [840, [30, 60, 120]]]) {
    assert.deepEqual([0, 1, 2, 3].map(c => detourAuto(min, c)), [...d, Infinity], `${min} min`);
    assert.equal(detourAuto(min), d[1], 'Équilibré par défaut');
  }
  assert.deepEqual([0, 1, 2, 3].map(c => detourAuto(Infinity, c)), [30, 60, 120, Infinity], 'sans recherche : le plus long');
  // Le tableau montré dit la même chose que la règle, minute par minute (3.59.0).
  const l = (await import('../cost.js')).lignesDetour();
  assert.deepEqual(l.map(x => x.de), [0, 30, 60, 120, 180, 240]);
  assert.deepEqual(l[4].max, [[15, 30], [30, 60], [60, 120]]);
  for (let m = 0; m < 600; m++) { const { max } = l.find(x => m >= x.de && m < x.a); for (const c of [0, 1, 2]) assert.ok(detourAuto(m, c) >= max[c][0] && detourAuto(m, c) <= max[c][1], `${m} min, cran ${c}`); }
  TRANCHES.forEach(([, p], t) => p.forEach((v, k) => {
    if (k) assert.ok(v >= 2 * p[k - 1], `tranche ${t}, cran ${k}`);
    if (t) assert.ok(v > TRANCHES[t - 1][1][k], 'plus le trajet est long, plus le détour accepté est long');
  }));
});

test('trajet quotidien : sous 30 min, montants au mois (20 trajets, aller seul), détour de 5 min', async () => {
  const { estQuotidien, auMois, detourAuto, JOURS_MOIS } = await import('../cost.js');
  assert.equal(JOURS_MOIS, 20);
  assert.ok(estQuotidien(29.9)); assert.ok(!estQuotidien(30));
  const c = { litres: 1, relief: 0.1, vent: 0, bouchon: 0, fuel: 0.6, wear: 0.35, toll: 0, eur: 0.95, tickets: 0 };
  const m = auMois(c);
  assert.equal(m.trajet, 0.95); assert.equal(m.mois, 20);
  assert.ok(Math.abs(m.eur - 19) < 1e-9); assert.ok(Math.abs(m.fuel - 12) < 1e-9); assert.ok(Math.abs(m.litres - 20) < 1e-9);
  assert.equal(c.eur, 0.95, 'le coût d\'un trajet ne change pas');
  assert.equal(detourAuto(20), 5); assert.equal(detourAuto(9), 5);
});

test('trajet quotidien : le classement compare des euros par mois à des minutes par trajet', async () => {
  const { classer, auMois, SEUIL_QUOTIDIEN } = await import('../cost.js');
  // Plus rapide 0,95 € en 14 min ; un autre 0,71 € en 17 min (−24 centimes par trajet, −4,80 € par mois pour +3 min).
  const un = [{ min: 14, eur: 0.95 }, { min: 17, eur: 0.71 }];
  assert.equal(classer(un, 5).choix, 0, 'au trajet, 24 centimes ne font pas une marche');
  const mois = un.map(x => ({ min: x.min, eur: auMois({ eur: x.eur }).eur }));
  assert.equal(classer(mois, 5, SEUIL_QUOTIDIEN).choix, 1, 'au mois : 4,80 € pour 3 min, recommandé');
  // 2,80 € par mois pour +3 min : sous le seuil de 4 € (recommandé jusqu'à la 3.35.0).
  assert.equal(classer([{ min: 14, eur: 38 }, { min: 17, eur: 35.2 }], 5, SEUIL_QUOTIDIEN).choix, 0);
  // −1,60 € par mois (8 centimes par trajet) : moins de 2 € par mois, pas une marche.
  const peu = [{ min: 14, eur: 38 }, { min: 16, eur: 36.4 }];
  assert.equal(classer(peu, 5, SEUIL_QUOTIDIEN).choix, 0);
  // 2,40 € par mois pour +5 min : en dessous de 4 €/mois pour 3 min.
  const lent = [{ min: 14, eur: 38 }, { min: 19, eur: 35.6 }];
  assert.equal(classer(lent, 10, SEUIL_QUOTIDIEN).choix, 0);
});

import { villeLimites, litresArrets, ARRET_L, ARRETS_KM } from '../cost.js';
test('villeLimites : limitation ≥ 70 en route, ville sinon, inconnue selon la manœuvre ; feux voisins comptés une fois', () => {
  // 5 segments de 1 km environ (0,009° de latitude ≈ 1 km) dans une seule manœuvre classée ville.
  const pts = [0, 1, 2, 3, 4, 5].map(k => [k * 0.009, 0]);
  const r = { pts, villeKm: 5, routeKm: 0, rv: [{ i0: 0, i1: 5, L: 5, c: 'ville' }] };
  const segs = [{ v: 50, f: true }, { v: 70 }, { v: 90, g: true }, { v: 0, g: true }, { v: 30, f: true }];
  const v = villeLimites(r, i => segs[i]);
  assert.ok(Math.abs(v.routeKm - 2) < 1e-6); assert.ok(Math.abs(v.villeKm - 3) < 1e-6);
  assert.equal(v.feux, 2); assert.equal(v.ronds, 1, 'un anneau parcouru sur deux segments : un rond-point');
  // Deux feux à moins de 80 m : un seul carrefour.
  const p2 = [[0, 0], [0.0003, 0], [0.0006, 0]];
  assert.equal(villeLimites({ pts: p2, villeKm: 0.07, routeKm: 0, rv: [{ i0: 0, i1: 2, L: 0.07, c: 'ville' }] }, () => ({ v: 50, f: true })).feux, 1);
});

test('litresArrets : seul l\'écart à la densité moyenne de la ville compte', () => {
  assert.equal(litresArrets({ villeKm: 5 }), 0, 'arrêts inconnus : rien');
  assert.equal(litresArrets({ villeKm: 5, arrets: { feux: 5 * ARRETS_KM, ronds: 0 } }), 0);
  assert.ok(Math.abs(litresArrets({ villeKm: 1, arrets: { feux: ARRETS_KM + 4, ronds: 0 } }) - 4 * ARRET_L['SP95-E10']) < 1e-9);
  assert.ok(litresArrets({ villeKm: 4, arrets: { feux: 1, ronds: 0 } }) < 0, 'moins d\'arrêts que la moyenne : un gain');
});

test('vehiculePerso : créé, renommé ou réglé ; un profil type intact reste « par défaut »', async () => {
  const { vehiculePerso, PROFILS_TYPES } = await import('../cost.js');
  for (const t of PROFILS_TYPES) assert.equal(vehiculePerso({ ...t }), false, t.nom);
  const t = PROFILS_TYPES[1];
  assert.equal(vehiculePerso({ ...t, gabarit: 'compacte' }), false, 'gabarit par défaut écrit en clair');
  assert.equal(vehiculePerso({ ...t, nom: 'Ma voiture' }), true);
  assert.equal(vehiculePerso({ ...t, cauto: t.cauto + 0.3 }), true);
  assert.equal(vehiculePerso({ ...t, carbu: 'E85' }), true);
});

test('Max (sans limite de temps) : plus loin que le seuil réglé, jusqu\'à 1 € toutes les 10 min', () => {
  // +1 h pour 9 € (1 € toutes les 6,7 min), puis +1 h 43 pour 3 € : hors seuil, même pour Max.
  const t = [{ min: 300, eur: 100 }, { min: 330, eur: 80 }, { min: 390, eur: 71 }, { min: 493, eur: 68 }];
  const k = classer(t, Infinity, 4);
  assert.equal(k.choix, 2); assert.equal(k.max, 2); assert.deepEqual(k.escalier, [0, 1], 'les marches gardent le seuil réglé');
  assert.deepEqual(k.variantes, [2, 3]);
  assert.equal(classer(t, 600, 4).choix, 1, 'même très large, une limite de temps garde le seuil réglé');
  assert.equal(classer(t, 0, 4).max, 2, 'ne dépend pas du détour');
  assert.equal(classer(t, Infinity, 10).choix, 2, 'seuil réglé à 10 min : la dernière marche');
  assert.equal(classer(t, Infinity, 4, 4).choix, 1, 'au quotidien : le seuil du mois, sans plus');
  assert.equal(classer([{ min: 300, eur: 100 }, { min: 330, eur: 101 }], Infinity).choix, 0, 'le plus rapide est le moins cher');
  // Le trajet de Max reste montré, même à moins de 1 € d'une variante plus rapide.
  const j = classer([{ min: 300, eur: 100 }, { min: 330, eur: 80 }, { min: 345, eur: 78.5 }, { min: 350, eur: 77.8 }], Infinity, 4);
  assert.equal(j.choix, 3); assert.ok(j.variantes.includes(3));
  assert.deepEqual(k.front, [0, 1, 2, 3]);
});

test('liste : dix lignes au plus, espacées de 2 % du prix, sans toucher aux trajets tenus', async () => {
  const { lignesListe, LIGNES_MAX } = await import('../cost.js');
  // 17 marches de 3 à 12 €, comme sur un long trajet.
  const eur = [208, 203, 191, 176, 174, 172, 168, 165, 156, 154, 149, 146, 142, 138, 133, 129, 123], items = eur.map((e, i) => ({ min: 385 + i * 9, eur: e }));
  const tous = eur.map((_, i) => i), l = lignesListe(items, tous, [0, 1, 4, 15, 16]);
  assert.ok(l.length <= LIGNES_MAX); for (const i of [0, 1, 4, 15, 16]) assert.ok(l.includes(i), `tenu ${i}`);
  assert.deepEqual(l, [...l].sort((a, b) => a - b), 'du plus rapide au plus lent');
  l.forEach((i, k) => { if (k && ![0, 1, 4, 15, 16].includes(i)) assert.ok(eur[l[k - 1]] - eur[i] >= 0.02 * 208); });
  // Peu de marches, bien espacées : rien ne bouge. Deux marches à 1,50 € : la plus serrée passe derrière « Voir N trajets de plus ».
  assert.deepEqual(lignesListe([{ min: 60, eur: 40 }, { min: 70, eur: 35 }, { min: 80, eur: 30 }], [0, 1, 2], [0, 2]), [0, 1, 2]);
  assert.deepEqual(lignesListe([{ min: 60, eur: 40 }, { min: 70, eur: 31.5 }, { min: 80, eur: 30 }], [0, 1, 2], [0, 2]), [0, 2]);
  assert.deepEqual(lignesListe(items, tous, tous), tous, 'tous tenus : tous gardés');
});

test('souplesse : la marche la plus lointaine qui la vaut, même si une autre, plus loin, ne la vaut pas', () => {
  const l = [{ min: 300, eur: 100 }, { min: 418, eur: 60 }, { min: 421, eur: 57 }, { min: 432, eur: 54.2 }];
  assert.equal(classer(l.slice(0, 3), 120, 4).choix, 2);
  const k = classer(l, 120, 4);
  assert.equal(k.choix, 2, 'une piste de plus ne fait pas perdre 3 €');
  assert.ok(k.escalier.includes(2)); assert.equal(new Set(k.escalier).size, k.escalier.length);
});

test('classer : la courbe du graphique passe par tous les meilleurs, aucun trajet affiché dessous (3.54.0)', () => {
  const l = [[0, 100.2], [3, 99.8], [6.8, 99], [18, 94.2], [24.5, 75.3], [30.4, 73.3], [33.8, 69.9], [37.1, 68.7], [39.8, 68.3], [46, 67.6], [57.9, 67.2], [64.5, 66.2], [42, 71], [29.6, 74.7], [60, 80]].map(([min, eur]) => ({ min, eur }));
  const k = classer(l, 40), affiches = [...k.escalier, ...k.variantes, ...k.masques], c = k.ligne.map(i => l[i]);
  assert.ok(!k.escalier.includes(6) && k.ligne.includes(6), '69,90 € : pas une marche, mais sur la courbe');
  assert.ok(!k.ligne.includes(1), 'un trajet retiré (moins de 1 € de gain) ne plie pas la courbe');
  for (const j of k.escalier) assert.ok(k.ligne.includes(j));
  for (const i of affiches) {
    const n = c.findIndex(p => p.min >= l[i].min); if (n < 1) continue;
    const [a, b] = [c[n - 1], c[n]], y = a.eur + (b.eur - a.eur) * (l[i].min - a.min) / (b.min - a.min);
    assert.ok(l[i].eur >= y - 1e-9, `${l[i].eur} € sous la courbe`);
  }
});

test("classer : à quelques euros près, le trajet où l'on croise une aire le plus souvent (3.75.0)", () => {
  const t = (min, eur, attente) => ({ min, eur, attente }), choix = (l, limite = 60, souplesse = undefined, pres = 5) => classer(l, limite, 4, 10, souplesse, { pres }).choix;
  const l = [t(300, 180, 8), t(330, 154.6, 12), t(336, 150, 20)];
  assert.equal(choix(l), 1, '5 € de plus à l\'écran, 6 min de moins, 12 min d\'attente au lieu de 20');
  assert.deepEqual(classer(l, 60, 4, 10, undefined, { pres: 5 }).escalier.slice(0, 2), [0, 1], 'le recommandé reste une marche');
  assert.equal(choix(l, 60, undefined, 4), 2, 'réglé sur 4 € : trop cher');
  assert.equal(classer(l, 60).choix, 2, `sans réglage : ${PRES_DEF} €`);
  assert.equal(choix(l.map(({ min, eur }) => ({ min, eur }))), 2, 'sans les aires, le moins cher');
  assert.equal(choix([l[0], t(330, 154.4, 18), l[2]]), 2, '2 min de moins : pas assez pour changer');
  assert.equal(choix([t(300, 151, 8), t(303, 150.3, 12), t(306, 149, 20)]), 2, 'la marche doit rester rentable : 0,70 € ne suffit pas');
  assert.equal(choix(l, 60, 0), 2, 'détour choisi à la main : rien ne bouge');
  assert.equal(choix(l, Infinity), 2, 'Max : le moins cher');
  // Un dixième d'attente en moins, au moins : 95 min au lieu de 99 ne changent rien au voyage (3.77.1).
  assert.equal(choix([t(265, 135, 200), t(341, 83.1, 99), t(345, 83.9, 95)], 90), 1); assert.equal(choix([t(265, 135, 200), t(341, 83.1, 99), t(345, 83.9, 88)], 90), 2);
  // Entre deux trajets à moins de 3 min d'attente, le meilleur prix ; l'attente d'un trajet hors du match n'est pas calculée.
  assert.equal(choix([l[0], l[1], t(331, 151, 14), l[2]]), 2, '14 min d\'attente pour 3,40 € de moins');
  const loin = { min: 380, eur: 149, petites: 0, get attente() { throw new Error('calculée pour rien'); } };
  assert.equal(choix([l[0], l[1], l[2], loin]), 1);
});

test("classer : match nul, une aire plus souvent, même un peu plus lent (3.73.0 à 3.75.0, demande de l'auteur)", () => {
  const t = (min, eur, attente) => ({ min, eur, attente }), regle = { presse: true, affaire: true, pres: 3 };
  const rapide = t(257, 144, 9), route = t(272, 118, 17);
  for (const min of [270, 272, 274, 277]) {   // le trafic bouge de quelques minutes : la recommandation, non
    const l = [rapide, route, t(min, 121, 11)], k = classer(l, 30, 4, 10, undefined, regle);
    assert.equal(k.choix, 2, `à ${min} min`); assert.deepEqual(k.escalier.slice(0, 2), [0, 2]); assert.ok(!k.escalier.slice(2).some(i => l[i].min <= min));
  }
  assert.equal(classer([rapide, route, t(278, 121, 11)], 30, 4, 10, undefined, regle).choix, 1, '6 min de plus : ce n\'est plus un match');
  assert.equal(classer([rapide, route, t(270, 121.6, 11)], 30, 4, 10, undefined, regle).choix, 1, '118 et 122 € à l\'écran : non plus');
  assert.equal(classer([rapide, route, t(270, 121.4, 11)], 30, 4, 10, undefined, regle).choix, 2, '118 et 121 € à l\'écran : 3 €');
  const petites = (a, b) => classer([rapide, { ...route, petites: a }, { ...t(272, 121, 11), petites: b }], 30, 4, 10, undefined, regle).choix;
  assert.equal(petites(92, 101), 2, 'à peine plus de petites routes'); assert.equal(petites(92, 115), 1, '23 km de petites routes de plus : non');
  // Les quatre pastilles suivent le même réglage, sauf Max.
  const l = [rapide, route, t(272, 121, 11)], par = p => quatre(l, 257, 4, undefined, p).map(k => k.choix);
  assert.deepEqual(par(3), [2, 2, 2, 1]); assert.deepEqual(par(1), [1, 1, 1, 1]); assert.deepEqual(par(0), [1, 1, 1, 1]);
  assert.equal(classer([rapide, route, t(272, 118, 11)], 30, 4, 10, undefined, { ...regle, pres: 0 }).choix, 1, '0 : désactivé, même au même prix');
});

import { petitesKm, PRES_DEF, classerCrans as quatre } from '../cost.js';
test('classer : à même prix, la grande route est préférée (3.65.0)', () => {
  const t = (min, eur, petites) => ({ min, eur, petites }), choix = (l, ...x) => classer(l, ...x).choix;
  const l = [t(220, 98, 0), t(235, 76.7, 100), t(240, 76.3, 60)];
  assert.equal(choix(l, 60), 2, '40 km de petites routes de moins, même prix, 5 min de plus');
  const k = classer(l, 60); assert.deepEqual(k.escalier, [0, 2], 'elle devient la marche'); assert.deepEqual(k.variantes, [1], 'l\'autre reste montré');
  assert.equal(choix(l.map(({ min, eur }) => ({ min, eur })), 60), 1, 'sans les km de petites routes, le plus rapide');
  assert.equal(choix([l[0], l[1], t(240.5, 76.3, 60)], 60), 1, 'plus de 5 min');
  assert.equal(choix([l[0], l[1], t(240, 77.8, 60)], 60), 1, 'plus de 1 €');
  assert.equal(choix([l[0], l[1], t(240, 76.3, 85)], 60), 1, '15 km de moins : pas assez');
  const d = [l[0], l[1], t(240, 77.5, 60), t(300, 55, 60)], kd = classer(d, 30);
  assert.equal(kd.choix, 2, '0,80 € de plus : encore le même prix'); assert.deepEqual(kd.escalier, [0, 2, 3]); assert.ok(kd.front.includes(2));
  assert.ok(!kd.ligne.includes(2), 'la courbe reste celle des moins chers'); assert.deepEqual([...kd.escalier, ...kd.variantes, ...kd.masques, ...kd.retires].sort(), [0, 1, 2, 3]);
  assert.equal(choix(l, 60, 4, 10, 0), 1, 'détour choisi à la main : rien ne bouge');
  assert.equal(choix([l[0], l[1], t(236, 76.5, 67), t(239, 77.6, 60)], 60), 2, '1 € de moins et plus rapide : 7 km de petites routes ne comptent pas (3.82.1)');
  assert.equal(choix([l[0], l[1], t(236, 76.5, 67), t(239, 77.6, 40)], 60), 3, '27 km de moins : si');
  assert.equal(choix([t(220, 98, 100), t(224, 97.5, 0)], 60), 0, 'le plus rapide n\'est pas remplacé');
  assert.equal(choix([l[0], t(235, 76.7, 100), t(236, 77.4, 60)], Infinity), 1, 'Max : le moins cher');
  assert.equal(petitesKm({ troncons: [{ ref: 'A1', km: 50, auto: true }, { ref: 'N2', km: 30 }, { ref: 'D3', km: 20 }, { ref: null, km: 5 }, { ref: null, e: 'E4', km: 9 }] }), 25);
});

import { enLice } from '../cost.js';
test('enLice : une piste battue de loin, en temps et en prix à la fois, sort ; les autres restent (3.58.0)', () => {
  const garde = l => enLice(l).map(i => `${l[i].min}/${l[i].eur}`), p = (...l) => l.map(([min, eur]) => ({ min, eur }));
  // Plus rapide 600 min : 8 % = 48 min, 16 % = 96, 24 % = 144.
  assert.deepEqual(garde(p([600, 400], [640, 470], [660, 420], [660, 460], [700, 300])), ['600/400', '640/470', '660/420', '700/300']);   // 660/460 : 60 min et 60 € de trop
  assert.deepEqual(garde(p([600, 400], [700, 300], [780, 310], [800, 310], [800, 320], [850, 301], [900, 299])), ['600/400', '700/300', '780/310', '800/310', '900/299']);
  assert.deepEqual(garde(p([40, 9], [48, 14], [52, 14], [52, 11])), ['40/9', '48/14', '52/11']);   // court : 10 min et 3 € au moins
  assert.deepEqual(enLice([]), []); assert.deepEqual(enLice([{ min: 5, eur: 1 }]), [0]);
});

import { parts } from '../cost.js';
test('parts : les morceaux font le prix affiché ; un péage remboursé est hors du prix, pas pris sur l\'usure (3.67.0)', () => {
  const c = { fuel: 35.4, wear: 27.7, toll: 21.5, eur: 84.6, rembourse: false };
  assert.deepEqual(parts(c), { tot: 85, conso: 35, usure: 28, peage: 22 });
  assert.deepEqual(parts({ ...c, eur: 63.1, rembourse: true }), { tot: 63, conso: 35, usure: 28, peage: 0 });
  // Avec le vrai calcul, sur des trajets variés : la somme juste, rien de négatif, l'usure à un euro près.
  for (const rembourse of [false, true]) for (const [km, tollKm] of [[12, 0], [118.3, 60], [431, 300], [790, 700]]) {
    const x = cost({ km, min: km, hwKm: tollKm, routeKm: km - tollKm, villeKm: 0, tollKm, pts: [[47, 1], [47, 2]] }, { ...DEF, rembourse }), p = parts(x);
    assert.equal(p.conso + p.usure + p.peage, p.tot); assert.ok(Math.min(p.conso, p.usure, p.peage) >= 0);
    assert.ok(Math.abs(p.usure - x.wear) <= 1.51, `${rembourse ? 'pro, ' : ''}${km} km : usure ${p.usure} € pour ${x.wear.toFixed(2)}`);
  }
});

test('classerCrans : une pastille plus loin ne coûte jamais plus cher sans aller plus vite (3.76.0)', () => {
  // Les aires départagent Équilibré, pas Pressé : seul, Équilibré prenait 27,60 € en 148 min, après Pressé à 25,90 € en 146 min.
  const t = (min, eur, petites, attente) => ({ min, eur, petites, attente });
  const l = [t(141.9, 31.3, 30, 50), t(148.5, 35, 30, 10), t(148.2, 27.6, 30, 30), t(146.4, 25.9, 20, 40), t(134.3, 53.5, 30, 50)];
  // Pressé recule à 31,30 € en 142 min (3.85.0) ; Équilibré, lui, ne prend toujours pas le trajet à 27,60 €.
  assert.deepEqual(quatre(l, 134.3).map(k => k.choix), [0, 3, 3, 3]);
});

test('classerCrans : Pressé au même trajet qu\'Équilibré et Économe recule d\'une marche (3.85.0)', () => {
  const t = (min, eur) => ({ min, eur, petites: 0, attente: 0 }), choix = l => quatre(l, l[0].min).map(k => k.choix);
  const l = [t(304, 176), t(329, 138), t(343, 102), t(365, 99)];
  assert.deepEqual(choix(l), [1, 2, 2, 3]);
  const k = quatre(l, 304)[0]; assert.deepEqual([...k.escalier, ...k.variantes, ...k.masques, ...k.retires].sort(), [0, 1, 2, 3]);
  assert.deepEqual(choix([l[0], t(308, 172), l[2], l[3]]), [2, 2, 2, 3], '4 € sur 74 : trop peu, elles restent ensemble');
  assert.deepEqual(choix([l[0], t(341, 110), l[2], l[3]]), [2, 2, 2, 3], '2 min de moins : autant prendre le même');
  assert.deepEqual(choix([t(304, 176), t(343, 102)]), [1, 1, 1, 1]);
});

test('classerCrans : Équilibré au même trajet qu\'Économe prend la marche du milieu (3.77.0)', () => {
  const t = (min, eur, petites = 0, attente = 0) => ({ min, eur, petites, attente }), choix = l => quatre(l, l[0].min).map(k => k.choix);
  const l = [t(263, 146), t(274, 124), t(286, 114), t(297, 105), t(305, 104), t(323, 89)];
  assert.deepEqual(choix(l), [1, 3, 5, 5], 'la plus loin sous la droite de Pressé à Économe');
  const k = quatre(l, 263)[1];
  assert.equal(k.casse, true, 'la zone bleue s\'arrête au choix'); assert.ok(k.escalier.includes(3));
  assert.deepEqual([...k.escalier, ...k.variantes, ...k.masques, ...k.retires].sort(), [0, 1, 2, 3, 4, 5], 'chaque trajet rangé une fois');
  // Rien entre les deux, ou un trajet au-dessus de la droite : les pastilles restent ensemble.
  assert.deepEqual(choix([l[0], l[1], l[5]]), [1, 2, 2, 2]);
  assert.deepEqual(choix([l[0], l[1], t(302, 106), l[5]]), [1, 3, 3, 3]);
  // Économe va plus loin : Équilibré garde le sien.
  assert.deepEqual(choix([...l, t(360, 75)]), [1, 5, 6, 6]);
  // Économe à moins d'une marche (2 €) d'Équilibré, c'est le même palier (3.77.1) : pour 0,60 € d'écart, Équilibré sautait au bout de son détour.
  assert.deepEqual(choix([t(263, 135.3), t(276, 110.9), t(294, 99.7), t(323, 83.8), t(325, 83.2)]), [1, 2, 4, 4]);
  // Les aires, qui départagent les autres pastilles à 3 € près, ne déplacent pas ce palier.
  assert.deepEqual(choix([l[0], l[1], t(297, 105, 0, 45), t(299, 107, 0, 10), l[5]]), [1, 2, 4, 4]);
});

test('petit trajet : une marche dès 50 centimes, sans toucher au prix de la minute (3.92.0)', async () => {
  const { classerCrans, regles, estPetit, SEUIL_QUOTIDIEN } = await import('../cost.js');
  assert.ok(estPetit(59.9)); assert.ok(!estPetit(60));
  const range = (l, r) => classerCrans(l.map(x => ({ min: x.min, eur: x.eur * r.ech })), l[0].min, r.n, r.nMax, r.pres).map(k => k.choix);
  // 3,83 € en 41 min ; 3,04 € en 46 min : −0,79 € pour +5 min, soit 1 € toutes les 6,3 min : en Max seulement (1 € toutes les 10 min).
  const l = [{ min: 41, eur: 3.83 }, { min: 46, eur: 3.04 }];
  assert.deepEqual(range(l, regles()), [0, 0, 0, 0], 'à 2 € par marche, rien');
  assert.deepEqual(range(l, regles({ petit: true })), [0, 0, 0, 1]);
  assert.deepEqual(range([l[0], { min: 43, eur: 3.04 }], regles({ petit: true })), [1, 1, 1, 1], '−0,79 € pour +2 min : partout');
  assert.deepEqual(range([l[0], { min: 43, eur: 3.4 }], regles({ petit: true })), [0, 0, 0, 0], '43 centimes : pas une marche');
  // Au mois, rien ne change : 4 € par mois pour 3 min de plus.
  assert.deepEqual(regles({ mois: true, petit: true, pres: 3 }), { ech: 1, n: SEUIL_QUOTIDIEN, nMax: 1.875, pres: 3 });   // Max : 1,60 € par mois pour 3 min
  const mois = regles({ mois: true });
  assert.deepEqual(range([{ min: 22, eur: 98 }, { min: 26, eur: 95 }], mois), [0, 0, 0, 1], '−3 € par mois pour +4 min : Max seulement');
  assert.deepEqual(range([{ min: 22, eur: 98 }, { min: 28, eur: 95 }], mois), [0, 0, 0, 0], '−3 € pour +6 min : pas même Max');
  assert.deepEqual(range([{ min: 22, eur: 98 }, { min: 23, eur: 96.5 }], mois), [0, 0, 0, 0], 'moins de 2 € par mois : jamais');
});

test('durée qui décide du mode : la plus courte entre l\'estimation et l\'affichage (3.92.0)', async () => {
  const { dureeRef } = await import('../cost.js');
  assert.equal(dureeRef({ min: 40 }), 40);
  assert.equal(dureeRef({ min: 27, min0: 40 }), 27, 'petites routes : l\'appli compte trop long');
  assert.equal(dureeRef({ min: 38, min0: 25 }), 25, 'bouchons : le trajet reste quotidien');
  assert.equal(dureeRef({ min: 38, min0: 40, trafic: { sansTrafic: 27 } }), 27, 'bouchons, et estimation trop longue');
});

test('parts : au centime, les additions tombent juste', async () => {
  const { parts } = await import('../cost.js');
  const p = parts({ eur: 5.174, fuel: 3.018, wear: 2.156, toll: 0 }, true);
  assert.deepEqual(p, { tot: 5.17, conso: 3.02, usure: 2.15, peage: 0 });
  assert.equal(Math.round((p.conso + p.usure + p.peage) * 100), 517);
});
