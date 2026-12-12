// Lecture des grilles Sanef et SAPN (outils/sanef.mjs, 3.6.0) sur une petite grille fabriquée : même mise en page que
// les PDF (sortie de `pdftotext -bbox`), tableau en escalier, une page par classe.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { grille, mots } from '../outils/sanef.mjs';

// Un mot : position (x, y), hauteur 6 (texte du tableau) ou plus (titres, ignorés par les lignes).
const mot = (x, y, t, h = 6) => `<word xMin="${x}" yMin="${y}" xMax="${x + t.length * 4}" yMax="${y + h}">${t}</word>`;
const nom = (x, y, s) => s.split(' ').map(t => { const m = mot(x, y, t); x += t.length * 4 + 3; return m; }).join('');
const prix = (x, y, p) => mot(x, y, p.toFixed(2).replace('.', ','));

// Colonnes : ALPHA (bord 10), BETA (40), L'ISLE (70), puis MEAUX (100) ; DELTA n'a pas de colonne (la ligne suivante a
// autant de cases) ; case grise entre BETA et DELTA ; nom sur deux lignes ; péage à prix fixe sous le tableau.
function page(classe, k) {
  return `<page width="600" height="400">${mot(300, 0, 'CLASSE', 12)}${mot(330, 0, String(classe), 12)}
${mot(10, 15, 'AUTOROUTES', 12)}${mot(55, 15, 'A1', 12)}${mot(70, 15, '-', 12)}${mot(80, 15, 'A2', 12)}
${nom(10, 30, 'ALPHA')}
${prix(12, 40, 1.5 * k)}${nom(40, 40, 'BETA')}
${prix(12, 50, 2 * k)}${prix(42, 50, 0.8 * k)}${nom(70, 50, 'L&apos;ISLE')}
${prix(12, 60, 3.1 * k)}${prix(72, 60, 1.1 * k)}${nom(100, 60, 'DELTA')}
${prix(12, 70, 3.3 * k)}${prix(42, 70, 2 * k)}${prix(72, 70, 1.3 * k)}${nom(100, 70, 'MEAUX')}
${prix(12, 80, 4 * k)}${prix(42, 80, 3 * k)}${prix(72, 80, 2 * k)}${prix(102, 80, 0.9 * k)}${nom(130, 80, 'ZETA')}
${nom(130, 88, '(péage de Zed)')}
${nom(10, 100, 'LA NEUVILLETTE')}${prix(100, 100, 0.9 * k)}
</page>`;
}
const xhtml = `<doc>${page(1, 1)}${page(2, 2)}</doc>`;

test('sanef : mots lus avec leur position, entités décodées', () => {
  const ws = mots(xhtml);
  assert.equal(ws.length, 2);
  assert.ok(ws[0].some(w => w.t === "L'ISLE" && w.x0 === 70 && w.y0 === 50));
});

test('sanef : tableau en escalier, colonne lue au bord du nom, case grise sans prix', () => {
  const { lignes, tableaux } = grille(xhtml);
  assert.equal(tableaux.length, 1);
  assert.deepEqual(tableaux[0].autoroutes, ['A1', 'A2']);
  const Z = 'ZETA (péage de Zed)';
  assert.deepEqual(lignes.filter(l => l[2] !== 'fixe').map(l => l.slice(1)), [
    ['ALPHA', 'BETA', 1.5, 3], ['ALPHA', "L'ISLE", 2, 4], ['BETA', "L'ISLE", 0.8, 1.6],
    ['ALPHA', 'DELTA', 3.1, 6.2], ["L'ISLE", 'DELTA', 1.1, 2.2],   // case grise : pas de BETA → DELTA
    ['ALPHA', 'MEAUX', 3.3, 6.6], ['BETA', 'MEAUX', 2, 4], ["L'ISLE", 'MEAUX', 1.3, 2.6],
    ['ALPHA', Z, 4, 8], ['BETA', Z, 3, 6], ["L'ISLE", Z, 2, 4], ['MEAUX', Z, 0.9, 1.8]   // MEAUX colonne, pas DELTA
  ]);
  assert.ok(lignes.every(l => l[0] === 'A1 A2'));
});

test('sanef : péage à prix fixe hors tableau, sortie « fixe »', () => {
  const { lignes } = grille(xhtml);
  assert.deepEqual(lignes.filter(l => l[2] === 'fixe'), [['A1 A2', 'LA NEUVILLETTE', 'fixe', 0.9, 1.8]]);
});

test('sanef : page de classe 2 absente, erreur', () => {
  assert.throws(() => grille(`<doc>${page(1, 1)}</doc>`), /classes 1 et 2/);
});
