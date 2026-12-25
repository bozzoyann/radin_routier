// Notes de version (notes.js) : à jour avec VERSION, dans l'ordre, et rendues en HTML.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NOTES, ETAPES, notesHtml, dateTxt, insecables } from '../notes.js';

const num = v => v.split('.').map(Number);
const avant = (a, b) => { const x = num(a), y = num(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };

test('notes : la première ligne est la version publiée (VERSION dans app.js)', () => {
  const version = /export const VERSION = '([\d.]+)'/.exec(readFileSync(new URL('../app.js', import.meta.url), 'utf8'))[1];
  assert.equal(NOTES[0][0], version);
});

test('notes : versions de la plus récente à la plus ancienne, dates dans le même ordre, textes renseignés', () => {
  for (let i = 0; i < NOTES.length; i++) {
    const [v, d, t] = NOTES[i];
    assert.match(v, /^\d+\.\d+\.\d+$/);
    assert.match(d, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(t && t.length <= 46, `une ligne sur téléphone : ${v}, ${t.length} caractères`);
    assert.ok(ETAPES[num(v)[0]], `étape de ${v}`);
    if (i) { assert.ok(avant(NOTES[i - 1][0], v), `${NOTES[i - 1][0]} avant ${v}`); assert.ok(NOTES[i - 1][1] >= d, `date de ${v}`); }
  }
  assert.equal(NOTES.at(-1)[0], '1.0.0');
});

test('notes : HTML par étape et par jour, textes échappés', () => {
  assert.equal(dateTxt('2026-12-11'), '11 décembre 2026');
  assert.equal(dateTxt('2026-12-01'), '1er décembre 2026');
  const h = notesHtml([['2.1.0', '2026-12-11', 'A & B'], ['2.0.0', '2026-12-11', 'C'], ['1.0.0', '2026-11-25', '<D>']], { 2: 'Deux', 1: 'Un' });
  assert.equal(h, '<section class="etape"><h2>Version 2 · Deux</h2><h3>11 décembre 2026</h3><ul><li><b>2.1.0</b><span>A &amp; B</span></li><li><b>2.0.0</b><span>C</span></li></ul></section>'
    + '<section class="etape"><h2>Version 1 · Un</h2><h3>25 novembre 2026</h3><ul><li><b>1.0.0</b><span>&lt;D&gt;</span></li></ul></section>');
  assert.equal(notesHtml([]), '');
  // Étape avec sous-titre (3.0.0) : [titre, sous-titre], guillemets insécables.
  assert.equal(notesHtml([['3.0.0', '2026-12-11', 'E']], { 3: ['Trois', 'Et si\u00a0?'] }),
    '<section class="etape"><h2>Version 3 · Trois</h2><p class="sous-titre">«\u00a0Et si\u00a0?\u00a0»</p><h3>11 décembre 2026</h3><ul><li><b>3.0.0</b><span>E</span></li></ul></section>');
});

test('notes : espaces insécables dans les guillemets et avant les unités', () => {
  assert.equal(insecables('« 1 € toutes les 16 s » et 12 %'), '«\u00a01\u00a0€ toutes les 16\u00a0s\u00a0» et 12\u00a0%');
  assert.equal(insecables('2 Le Mans, 3 sites'), '2 Le Mans, 3 sites');   // pas d'unité : rien ne change
});
