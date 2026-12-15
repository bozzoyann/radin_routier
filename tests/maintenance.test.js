// Les textes de « Méthode de calcul » suivent les données mises à jour chaque année (docs/MAINTENANCE.md).
// Ce test échoue pour rappeler un texte oublié lors de la mise à jour des tarifs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TARIFS_ANNEE, TARIFS_KM } from '../peages-data.js';
import { TARIFS_OUVRAGES, OUVRAGES } from '../ouvrages.js';
import { GARES_ANNEE, GARES, TICKETS, BARRIERES, RAMPES } from '../gares-data.js';
import { reseau } from '../tickets.js';
import { ALIAS, POSITIONS, SANS_POSITION, OUVERTES, EN_PLUS, RAMPES as BRETELLES } from '../outils/gares.mjs';
import { DEF } from '../cost.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('maintenance : péages et ouvrages, tarifs de la même année', () => {
  assert.equal(TARIFS_OUVRAGES, TARIFS_ANNEE);
  assert.equal(GARES_ANNEE, TARIFS_ANNEE);   // tickets de gare à gare (outils/gares.mjs)
  assert.ok(html.includes(`tarifs ${TARIFS_ANNEE}`), `« tarifs ${TARIFS_ANNEE} » absent de la méthode de calcul`);
});

test('maintenance : barrières placées par alias, toujours dans les tickets de gare à gare', () => {
  // outils/gares.mjs ALIAS : une grille qui renomme la barrière la ferait disparaître sans bruit (plus aucun ticket depuis
  // Paris vers le sud-ouest). Revoir ALIAS avec les noms de la nouvelle grille (docs/MAINTENANCE.md, section 1 bis).
  const noms = new Set(GARES.map(g => g[0]));
  assert.ok(Object.keys(ALIAS).some(n => noms.has(n)), `aucun nom d'ALIAS dans gares-data.js : ${Object.keys(ALIAS).join(', ')}`);
});

test('maintenance : gares placées d\'après OpenStreetMap, toujours dans les tickets de gare à gare', () => {
  // outils/gares.mjs POSITIONS (3.4.0) : gares absentes du référentiel. Un nom changé dans la grille les ferait disparaître.
  // Deux noms au même point (« DEUX CHAISES » chez APRR, « DEUX-CHAISES » chez Cofiroute) font une gare, au premier nom.
  const parPoint = new Map();
  for (const [nom, [a, la, lo]] of Object.entries(POSITIONS)) parPoint.set(`${a},${la},${lo}`, [...(parPoint.get(`${a},${la},${lo}`) || []), nom]);
  // Ou fondus dans une gare du référentiel au même point (3.10.0 : « Saint-Julien » d'ATMB dans « VIRY » d'APRR) : le
  // repère de prix d'ATMB, plus bas, vérifie que le nom existe encore.
  for (const [cle, noms] of parPoint) {
    const g = GARES.find(g => noms.includes(g[0])) || GARES.find(g => g.slice(1, 4).join(',') === cle);
    assert.ok(g, `${noms.join(' / ')} absent de gares-data.js`);
    assert.equal(g.slice(1, 4).join(','), cle, noms.join(' / '));
  }
});

test('maintenance : Montreuil-aux-Lions, échangeur et barrière séparés malgré des noms croisés entre grilles', () => {
  // 3.4.3 : « MONTREUIL AUX LIONS » est la barrière chez APRR et l'échangeur chez Cofiroute (outils/gares.mjs RENOMME).
  // La barrière coûte 2,20 € de plus que l'échangeur, vers une gare APRR (Thennelières) comme vers une gare Cofiroute.
  const n = nom => GARES.findIndex(g => g[0] === nom), ech = n('MONTREUIL (REIMS)'), bar = n('MONTREUIL AUX LIONS');
  assert.equal(GARES[ech]?.[4], 'E');
  assert.equal(GARES[bar]?.[4], 'B');
  const res = reseau(GARES, TICKETS);
  for (const d of ['THENNELIERES', 'BLOIS']) assert.equal(+(res.prix(bar, n(d))[0] - res.prix(ech, n(d))[0]).toFixed(2), 2.2, d);
});

test('maintenance : gares laissées sans position, absentes des tickets de gare à gare', () => {
  // 3.4.2 : Gondreville (A19), deux gares au même point aux prix différents ; ticket de l'A19 donné à un trajet par l'A77.
  for (const nom of SANS_POSITION) assert.ok(!GARES.some(g => g[0] === nom), nom);
});

test('maintenance : chaque barrière de système ouvert garde son prix fixe, sur une barrière placée (3.5.0)', () => {
  const noms = new Map(GARES.map((g, i) => [g[0], i]));
  assert.equal(BARRIERES.length, Object.keys(OUVERTES).length, 'une barrière ouverte sans prix (voir la sortie de outils/gares.mjs)');
  for (const nom of Object.keys(OUVERTES)) {
    const i = noms.get(nom), b = BARRIERES.find(x => x[0] === i);
    assert.ok(b, `${nom} absente de BARRIERES`);
    assert.ok(GARES[i].some((x, k) => k >= 4 && (k - 4) % 3 === 0 && x === 'B'), `${nom} n'est pas une barrière`);
  }
  // Repères vérifiés sur des itinéraires publiés (tarifs 2026) : à revoir à chaque mise à jour, la hausse est faible.
  const prix = nom => BARRIERES.find(x => x[0] === noms.get(nom))[1] / 10;
  for (const [nom, p] of [['MURET', 1.8], ['LA CIOTAT', 2.6], ['ANTIBES', 3.5], ['THENON', 8.6], ['ANCENIS', 10.4], ['CASTETS', 4.4], ['SAUGNACQ-ET-MURET', 4.4]])
    assert.ok(Math.abs(prix(nom) - p) <= p * 0.1, `${nom} : ${prix(nom)} € (repère ${p} €)`);
  // 3.12.0 : A63 au Pays basque, prix de la grille ASF (pas encore vus sur un itinéraire publié) ;
  for (const [nom, p] of [['BIARRITZ BARRIERE', 2.8], ['BIRIATOU', 2],
    // 3.12.3 : barrières APRR en système ouvert, prix de la grille.
    ['DORDIVES', 6], ['MYENNES', 4.2], ['QUINCIEUX BARRIERE', 3.6], ['VICHY', 1.2], ['FONTAINE-LARIVIERE', 3.1], ['SAINT EXUPERY', 2.3],
    // 3.16.0 : La Boisse, prix fixe pour qui arrive sans ticket (elle vend aussi des tickets).
    ['LA BOISSE', 2.4]])
    assert.ok(Math.abs(prix(nom) - p) <= p * 0.1, `${nom} : ${prix(nom)} € (repère ${p} €)`);
});

test('maintenance : chaque bretelle à péage garde son prix et ses cabines (3.13.0)', () => {
  assert.equal(RAMPES.length, Object.keys(BRETELLES).length, 'une bretelle sans prix (voir la sortie de outils/gares.mjs)');
  for (const nom of Object.keys(BRETELLES)) {
    const r = RAMPES.find(x => x[0] === nom);
    assert.ok(r, `${nom} absente de RAMPES`);
    assert.ok(r.length >= 5 && (r.length - 3) % 2 === 0, `${nom} : cabines mal données`);
  }
  // Repères de la grille (tarifs 2026) : à revoir à chaque mise à jour, la hausse est faible.
  const prix = nom => RAMPES.find(x => x[0] === nom)[1] / 10;
  for (const [nom, p] of [['LE TOURNEAU', 3.8], ['GERZAT-VILLE', 1.4], ['CAPBRETON', 2], ['MANSAC', 1], ['CAGNES EST', 0.7], ['CHAMBRAY', 0.9], ['DOURDAN', 1.7],
    // 3.14.0 : cabines du référentiel (Chambourcy, A14) ; Thenon Est, sur la place de la barrière de Thenon (8,60 €).
    ['PEAGE DE CHAMBOURCY', 2.6], ['THENON EST', 4.6],
    // 3.17.0 : bretelles de Nécy (A88), au nord de la barrière de Ronai.
    ['Nécy', 1.8]])
    assert.ok(Math.abs(prix(nom) - p) <= p * 0.1, `${nom} : ${prix(nom)} € (repère ${p} €)`);
});

test('maintenance : tronçon fermé de l\'A8, barrières d\'entrée et de sortie placées (3.5.1)', () => {
  const res = reseau(GARES, TICKETS), i = nom => GARES.findIndex(g => g[0] === nom);
  // Repères Mappy 2026 (à 10 % près) : Aix → Cannes, Aubagne → Cannes, Toulon → Cannes, payés au Capitou.
  for (const [e, p] of [['ORIGINE A8', 17.7], ['AUBAGNE EST', 18.4], ['ORIGINE A57 TOULON', 13.6]]) {
    const t = res.prix(i(e), i('MANDELIEU'));
    assert.ok(t && Math.abs(t[0] - p) <= p * 0.1, `${e} → MANDELIEU : ${t && t[0]} € (repère ${p} €)`);
  }
});

test('maintenance : Sanef et SAPN au ticket, repères de la grille (3.6.0)', () => {
  // Grilles PDF lues par outils/sanef.mjs. Repères 2026 (à 10 % près) : Paris → Lille (Ulys, 18,90 €), Paris → Metz,
  // Charmont → Metz (même prix que l'écart des deux tickets APRR de part et d'autre de Charmont), portique de Buchelay (A13).
  const res = reseau(GARES, TICKETS), i = nom => GARES.findIndex(g => g[0] === nom);
  for (const [e, s, p] of [
    ['PARIS / ROISSY (péage de Chamant)', 'LILLE / DOURGES (péage de Fresnes)', 18.9],
    ['PARIS / NOISY-LE-GRAND (péage de Coutevroult)', 'BEAUMONT', 29.5],
    ['CHARMONT (LIM.CONC)', 'BEAUMONT', 22.1],
    ['POISSY / ORGEVAL N°7 à MANTES-SUD N°12', 'CHAUFOUR N°15 à GAILLON N°17', 3]
  ]) {
    const t = res.prix(i(e), i(s));
    assert.ok(t && Math.abs(t[0] - p) <= p * 0.1, `${e} → ${s} : ${t && t[0]} € (repère ${p} €)`);
  }
  // A13 en flux libre : chaque groupe de sorties de la grille est placé aux deux bouts de sa zone gratuite (POSITIONS).
  for (const nom of ['CHAUFOUR N°15 à GAILLON N°17', "PONT L'EVÊQUE, DEAUVILLE (A132)"])
    assert.equal(GARES[i(nom)].length, 2 + 3 * 2, `${nom} : deux positions`);
  // Barrière de Coutevroult (A4), de Setques (A26), Metz (A4) : une position de plus là où la carte fait commencer le péage
  // (sur la gare fondue, qui peut porter le nom d'une autre grille : « METZ (A31) » est « BEAUMONT » chez APRR).
  for (const [nom, [a, la, lo]] of Object.entries(EN_PLUS))
    assert.ok(GARES.some(g => g[1] === a && g.some((x, k) => k >= 2 && (k - 2) % 3 === 0 && x === la && g[k + 1] === lo)), `${nom} : position en plus absente`);
});

test('maintenance : A65 au ticket, relais avec l\'A62 et l\'A64 aux limites de concession (3.8.0)', () => {
  // Grille de l'arrêté du Journal officiel (outils/jo.mjs) : Langon → Pau 28,90 € ; ASF jusqu'aux limites (grille VINCI).
  // Repères 2026 (à 10 % près). La limite et la gare A'liénor du même bout font une seule gare.
  const res = reseau(GARES, TICKETS), i = nom => GARES.findIndex(g => g[0] === nom);
  for (const [e, s, p] of [['LIMITE A62-A65', 'LIMITE A64-A65', 28.9], ['SAINT-SELVE', 'LIMITE A62-A65', 3.8],
    ['LIMITE A62-A65', "Aire-sur-l'Adour centre", 19.1], ["Aire-sur-l'Adour centre", 'LIMITE A64-A65', 9.7]]) {
    const t = res.prix(i(e), i(s));
    assert.ok(t && Math.abs(t[0] - p) <= p * 0.1, `${e} → ${s} : ${t && t[0]} € (repère ${p} €)`);
  }
});

test('maintenance : Saint-Martin-Bellevue (A41), un ticket AREA par branche, placé au début de la branche (3.9.0)', () => {
  // Gare commune à l'A41 nord (ADELAC) et à l'A410 : le ticket de l'A41 nord compte aussi l'A41 nord (8,40 € de plus
  // que depuis Allonzier, le prix de l'arrêté tarifaire). Repères 2026 (à 10 % près).
  const res = reseau(GARES, TICKETS), i = nom => GARES.findIndex(g => g[0] === nom);
  for (const [e, s, p] of [['ST MARTIN BELLEVUE A41 N', 'ANNECY CENTRE', 10.2], ['ST MARTIN BELLEVUE A410', 'ANNECY CENTRE', 5.1],
    ['ALLONZIER', 'ANNECY NORD', 1], ['ST MARTIN BELLEVUE A41 N', 'ANNECY NORD', 9.4]]) {
    const t = res.prix(i(e), i(s));
    assert.ok(t && Math.abs(t[0] - p) <= p * 0.1, `${e} → ${s} : ${t && t[0]} € (repère ${p} €)`);
  }
  // Chaque branche a sa gare, à plus de 10 km de la gare commune (Allonzier) : une gare pleine voie (« B »).
  const g = nom => GARES.find(x => x[0] === nom), km = (a, b) => 111 * Math.hypot(a[2] - b[2], (a[3] - b[3]) * Math.cos(a[2] * Math.PI / 180));
  for (const nom of ['ST MARTIN BELLEVUE A41 N', 'ST MARTIN BELLEVUE A410']) {
    assert.equal(g(nom)?.[4], 'B', nom);
    assert.ok(km(g(nom), g('ALLONZIER')) > 10, `${nom} trop près de la gare commune`);
  }
});

test('maintenance : ATMB (A40) au ticket, Saint-Julien à la barrière de Viry, Annemasse à celle de Nangy (3.10.0)', () => {
  // Grille de l'arrêté du Journal officiel (annexe I, outils/jo.mjs). Repères 2026 (à 10 % près). « Saint-Julien »,
  // « Bellegarde » et « Eloise » sont fondus dans les gares APRR au même point (VIRY, BELLEGARDE, ELOISE).
  const res = reseau(GARES, TICKETS), i = nom => GARES.findIndex(g => g[0] === nom);
  for (const [e, s, p] of [['VIRY', 'ELOISE', 4.4], ['BELLEGARDE', 'ELOISE', 1.4], ['Etrembières - Annemasse', 'Findrol', 2.2],
    ['Etrembières - Annemasse', 'Sallanches', 7], ['Scientrier', 'Sallanches', 4.8], ['Cluses-Est', 'Sallanches', 2.5]]) {
    const t = res.prix(i(e), i(s));
    assert.ok(t && Math.abs(t[0] - p) <= p * 0.1, `${e} → ${s} : ${t && t[0]} € (repère ${p} €)`);
  }
});

test('maintenance : A28 (ALIS) et A88 (Alicorne) au ticket, barrière de Ronai (3.11.0)', () => {
  // Grilles de l'arrêté du Journal officiel (annexes de l'A28 et de l'A88, outils/jo.mjs), noms ALIS ramenés à ceux de
  // Cofiroute. Repères 2026 (à 10 % près) ; Argentan → Alençon Nord compte l'A88 (4,10 €) et ALIS (6,40 €).
  const res = reseau(GARES, TICKETS, BARRIERES), i = nom => GARES.findIndex(g => g[0] === nom);
  for (const [e, s, p] of [['BERNAY', 'ROUMOIS', 6.6], ['GACE', 'ROUMOIS', 15.7], ['ORBEC', 'BERNAY', 1.8],
    ['ALENCON NORD', 'ROUMOIS', 34.8], ['ARGENTAN', 'ALENCON NORD', 10.5]]) {
    const t = res.prix(i(e), i(s));
    assert.ok(t && Math.abs(t[0] - p) <= p * 0.1, `${e} → ${s} : ${t && t[0]} € (repère ${p} €)`);
  }
  const f = res.fixe(i('RONAI A88'));
  assert.ok(f && Math.abs(f[0] - 4.6) <= 0.46, `Ronai : ${f && f[0]} €`);
  assert.equal(GARES[i('ARGENTAN')][4], 'B');
});

test('maintenance : une gare de la grille reste sur son autoroute (pas d\'homonyme lointain)', () => {
  // 3.0.0 à 3.3.2 : « BEAUMONT SUR SARTHE » (A28) était placé sur la barrière de Beaumont (A4, Lorraine), et
  // « ST GERMAIN L. » (A89) sur l'échangeur de Saint-Germain (A11) : des prix de la Sarthe sur l'A4.
  const parNom = new Map(GARES.map(g => [g[0], g]));
  assert.equal(parNom.get('BEAUMONT SUR SARTHE')?.[1], 'A28');
  assert.equal(parNom.get('ST GERMAIN L.')?.[1], 'A89');
});

test('maintenance : nombre d\'autoroutes au tarif réel et d\'ouvrages, comme dans la méthode de calcul', () => {
  const reels = Object.values(TARIFS_KM).filter(v => !String(v[2]).startsWith('estimé')).length;
  assert.ok(html.includes(`tarif moyen au kilomètre de ${reels} autoroutes`), `${reels} autoroutes au tarif moyen`);
  assert.ok(html.includes(`Prix exact de ${OUVRAGES.length} ponts et tunnels`), `${OUVRAGES.length} ouvrages`);
});

test('maintenance : partout dans la page, le même nombre d\'autoroutes au tarif réel et d\'ouvrages', () => {
  // Les textes d'aide des réglages aussi (« Tarif réel sur 40 autoroutes » restait faux à côté de la méthode).
  // (3.23.0 : le texte d'aide du péage est parti avec son réglage ; la méthode reste.)
  const reels = Object.values(TARIFS_KM).filter(v => !String(v[2]).startsWith('estimé')).length;
  const autoroutes = [...html.matchAll(/(\d+) autoroutes/g)].map(m => +m[1]);
  const ouvrages = [...html.matchAll(/(\d+) ponts et tunnels/g)].map(m => +m[1]);
  assert.ok(autoroutes.length >= 1 && ouvrages.length >= 1, 'textes introuvables');
  assert.deepEqual([...new Set(autoroutes)], [reels], `autoroutes : ${autoroutes.join(', ')} au lieu de ${reels}`);
  assert.deepEqual([...new Set(ouvrages)], [OUVRAGES.length], `ouvrages : ${ouvrages.join(', ')} au lieu de ${OUVRAGES.length}`);
});

test('maintenance : indemnités km par défaut, comme dans le texte d\'aide', () => {
  assert.ok(html.includes(`6 CV ${String(DEF.ik).replace('.', ',')} €/km`), `IK ${DEF.ik} absente du texte d'aide`);
});

test('maintenance : usure et péage par défaut, en €/100 km dans la méthode de calcul', () => {
  const f = v => String(Math.round(v * 10000) / 100).replace('.', ',');   // 0,085 €/km → « 8,5 »
  assert.ok(html.includes(`${f(DEF.usure)}&nbsp;€/100&nbsp;km par défaut`), `usure ${DEF.usure} absente de la méthode`);
  assert.ok(html.includes(`ailleurs, ${f(DEF.peage)}&nbsp;€/100&nbsp;km`), `péage ${DEF.peage} absent de la méthode`);
  assert.ok(!/c€/.test(html), 'plus de c€/km dans la page');
});
