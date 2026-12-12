// Les textes de « Méthode de calcul » suivent les données mises à jour chaque année (docs/MAINTENANCE.md).
// Ce test échoue pour rappeler un texte oublié lors de la mise à jour des tarifs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TARIFS_ANNEE, TARIFS_KM } from '../peages-data.js';
import { TARIFS_OUVRAGES, OUVRAGES } from '../ouvrages.js';
import { GARES_ANNEE, GARES } from '../gares-data.js';
import { ALIAS, POSITIONS } from '../outils/gares.mjs';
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
  const parNom = new Map(GARES.map(g => [g[0], g]));
  for (const [nom, [a, la, lo]] of Object.entries(POSITIONS)) {
    assert.ok(parNom.has(nom), `${nom} absent de gares-data.js`);
    assert.deepEqual(parNom.get(nom).slice(1, 4), [a, la, lo], nom);
  }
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
  const reels = Object.values(TARIFS_KM).filter(v => !String(v[2]).startsWith('estimé')).length;
  const autoroutes = [...html.matchAll(/(\d+) autoroutes/g)].map(m => +m[1]);
  const ouvrages = [...html.matchAll(/(\d+) ponts et tunnels/g)].map(m => +m[1]);
  assert.ok(autoroutes.length >= 2 && ouvrages.length >= 2, 'textes introuvables');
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
