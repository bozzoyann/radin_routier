// Véhicules (garage.js) : conso d'après le type ou la moyenne, ordre de la liste, raccourcis.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { vehiculeMoyen, estMoyen, ramener, consoMoyenne, cout100, ordreVehicules, raccourcis, nomPropose, MELANGE, CONSOS } from '../garage.js';
import { PROFILS_TYPES, DEF } from '../cost.js';

const T = Object.fromEntries(PROFILS_TYPES.map(t => [t.nom, t]));
test('véhicule moyen : les profils types se retrouvent', () => {
  for (const [nom, g, c] of [['Citadine essence', 'citadine', 'SP95-E10'], ['Compacte essence', 'compacte', 'SP98'], ['Compacte diesel', 'compacte', 'Gazole'], ['SUV essence', 'suv', 'SP95-E10'], ['Fourgon diesel', 'fourgon', 'Gazole'], ['Électrique (essai)', 'compacte', 'Électrique']]) {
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
test('coût de 100 km : carburant et usure', () => assert.ok(Math.abs(cout100({ cville: 6, croute: 6, cauto: 6, usure: 0.08 }, 2) - 20) < 1e-9));
test('ordre et raccourcis : les siens, les derniers utilisés ; choisir ne déplace rien', () => {
  const l = PROFILS_TYPES.slice(0, 7).map((t, i) => ({ ...t, id: `t${i}` })); l.push({ id: 'moi', nom: 'La rouge', carbu: 'Gazole', cville: 5, croute: 4, cauto: 5, usure: 0.1 });
  const ids = (...a) => raccourcis(l, ...a).map(p => p.id);
  assert.deepEqual(ordreVehicules(l).map(p => p.id), ['moi', 't0', 't1', 't2', 't3', 't4', 't5', 't6']);
  assert.deepEqual(ids('t3', ['t3', 't1']), ['moi', 't1', 't3']); assert.deepEqual(ids('t1', ['t1', 't3']), ['moi', 't1', 't3']);
  assert.deepEqual(ids('t6', ['t6', 't5', 't3', 't1']), ['moi', 't5', 't6']);   // le sien reste, même après trois essais
  assert.deepEqual(raccourcis(l.slice(0, 7), 't1', []).map(p => p.id), ['t0', 't1', 't4']);   // première visite : citadine, compacte, SUV
  assert.deepEqual(ids('inconnu', ['parti'], 2), ['moi', 't1']);
});
test('nom proposé : jamais celui d\'un autre véhicule', () => {
  assert.equal(nomPropose('suv', 'Gazole'), 'Mon SUV diesel'); assert.equal(nomPropose('compacte', 'SP98', ['Ma compacte essence', 'ma compacte essence 2']), 'Ma compacte essence 3');
  assert.equal(nomPropose('inconnu', 'E85'), 'Ma compacte E85');
});
