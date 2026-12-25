// Véhicules (garage.js) : conso d'après le type ou la moyenne, ordre de la liste, raccourcis.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TYPES, vehiculeMoyen, estMoyen, ramener, consoMoyenne, raccourcis, nomLibre, lesSiens, MELANGE, CONSOS } from '../garage.js';
import { PROFILS_TYPES, DEF } from '../cost.js';

const T = Object.fromEntries(PROFILS_TYPES.map(t => [t.nom, t]));
test('véhicule moyen : les profils types se retrouvent', () => {
  for (const [nom, g, c] of [['Citadine essence', 'citadine', 'SP95-E10'], ['Compacte essence', 'compacte', 'SP98'], ['Compacte diesel', 'compacte', 'Gazole'], ['SUV essence', 'suv', 'SP95-E10'], ['SUV diesel', 'suv', 'Gazole'], ['Fourgon diesel', 'fourgon', 'Gazole'], ['Électrique (essai)', 'compacte', 'Électrique']]) {
    const m = vehiculeMoyen(g, c); for (const k of CONSOS) assert.ok(Math.abs(m[k] - T[nom][k]) < 0.051, `${nom} ${k} : ${m[k]}`);
  }
  assert.ok(vehiculeMoyen('suv', 'Gazole').croute < T['SUV essence'].croute); assert.ok(vehiculeMoyen('compacte', 'E85').croute > DEF.croute * 1.2);
  assert.ok(vehiculeMoyen('ludospace', 'SP95-E10').cauto > DEF.cauto && vehiculeMoyen('ludospace', 'SP95-E10').cauto < T['SUV essence'].cauto);
  assert.equal(vehiculeMoyen('compacte', 'Électrique').usure, 0.055);
  assert.deepEqual(vehiculeMoyen(undefined, 'SP95-E10'), vehiculeMoyen('compacte', 'SP95-E10'));
});
test('chiffres moyens : reconnus tant qu\'on n\'y touche pas', () => {
  assert.ok(estMoyen(T['Compacte essence'], 'compacte', 'SP95-E10')); assert.ok(!estMoyen({ ...T['Compacte essence'], croute: 5 }, 'compacte', 'SP95-E10'));
  assert.ok(!estMoyen(T['Compacte turbo 115 ch'], 'compacte', 'SP95-E10'));
});
test('moyenne de l\'ordinateur de bord : les trois consos suivent, leur rapport reste', () => {
  assert.ok(Math.abs(Object.values(MELANGE).reduce((a, b) => a + b) - 1) < 1e-9);
  const p = T['Compacte essence'], r = ramener(p, 5.5);
  assert.ok(Math.abs(consoMoyenne(r) - 5.5) < 0.06); assert.ok(r.cville > r.cauto && r.cauto > r.croute);
  assert.deepEqual(ramener(p, NaN), { cville: p.cville, croute: p.croute, cauto: p.cauto }); assert.deepEqual(ramener(p, 0), ramener(p, NaN));
});
test('véhicules types à l\'ajout : tous au catalogue, chacun un gabarit et une énergie', () => {
  assert.equal(TYPES.length, 8); assert.ok(TYPES.every(Boolean));
  assert.ok(TYPES.every(t => t.nom.includes(' ')));   // « SUV diesel » : le gabarit, puis l'énergie sur la seconde ligne de la tuile
});
test('raccourcis : celui qui sert, les derniers utilisés, puis les autres ; choisir ne déplace rien', () => {
  const l = [1, 2, 3, 4, 5].map(i => ({ id: `v${i}` })), ids = (...a) => raccourcis(l, ...a).map(p => p.id);
  assert.deepEqual(ids('v1'), ['v1', 'v2', 'v3']); assert.deepEqual(ids('v5', ['v5', 'v2']), ['v1', 'v2', 'v5']);
  assert.deepEqual(ids('v2', ['v2', 'v5']), ['v1', 'v2', 'v5']);
  assert.deepEqual(ids('inconnu', ['parti', 'v4'], 2), ['v1', 'v4']); assert.deepEqual(ids(null, ['v3'], 1), ['v3']); assert.deepEqual(raccourcis([], null), []);
});
test('nom libre : jamais celui d\'un autre véhicule', () => {
  assert.equal(nomLibre('SUV diesel'), 'SUV diesel'); assert.equal(nomLibre('Compacte essence', ['compacte essence ', 'Compacte essence 2']), 'Compacte essence 3');
});
test('garage d\'avant la 3.68.0 : les siens, et ce que les types proposés ne rendraient pas', () => {
  const p = (id, nom) => ({ id, ...PROFILS_TYPES.find(t => t.nom === nom) }), avant = Date.UTC(2026, 11, 20).toString(36), apres = Date.UTC(2026, 11, 26).toString(36);
  const list = [p('a', 'Citadine essence'), p('b', 'Compacte turbo 115 ch'), p('c', 'SUV essence'), p('d', 'Compacte diesel'), { id: 'e', nom: 'Le mien' }], noms = l => l.map(x => x.nom);
  assert.deepEqual(noms(lesSiens({ list, actif: 'a', recents: ['d'] }, 4).list), ['Citadine essence', 'Compacte turbo 115 ch', 'Compacte diesel', 'Le mien']);
  const g = id => ({ list: [p(id, 'Citadine essence')], actif: id });
  assert.equal(lesSiens(g(avant + 'abcd'), 5).rendu.nom, 'Compacte turbo 115 ch');   // retiré par la 3.68.0 : rendu
  assert.equal(lesSiens({ list: [], actif: null, recents: [avant + 'abcd'] }, 5).rendu.nom, 'Compacte turbo 115 ch');
  assert.equal(lesSiens(g(avant + 'abcd'), 6).rendu, null);   // une seule fois : le supprimer reste possible
  assert.equal(lesSiens(g(apres + 'abcd'), 5).rendu, null); assert.equal(lesSiens({ list: [], actif: null }, 0).rendu, null);   // garage neuf
});
