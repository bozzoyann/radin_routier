// Lecture des grilles de l'arrêté tarifaire du Journal officiel (outils/jo.mjs, 3.8.0) sur une petite annexe
// fabriquée : même mise en page que le PDF (sortie de `pdftotext -bbox`), deux classes sur une page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { grille, escalier } from '../outils/jo.mjs';
import { mots } from '../outils/sanef.mjs';

// Un mot : position (x, y), hauteur 7 (texte du tableau) ou 11 (titres).
const mot = (x, y, t, h = 7) => `<word xMin="${x}" yMin="${y}" xMax="${x + t.length * 5}" yMax="${y + h}">${t}</word>`;
const prix = (x, y, p) => mot(x, y, p.toFixed(2).replace('.', ','));

// Gares : NORD (A62) (nom au centre 80), Ville (125), Mont- / de-Haut (sur deux lignes, 275), Sud (demi-échangeur,
// prix vers le nord seulement : case vide sous lui), FIN. Une case « - » : pas de prix.
function classe(n, y0, k) {
  const y = d => y0 + d;
  return `${mot(249, y(0), 'Véhicules', 11)}${mot(297, y(0), 'de', 11)}${mot(311, y(0), 'classe', 11)}${mot(341, y(0), String(n), 11)}
${mot(55, y(25), 'NORD')}${mot(80, y(25), '(A62)')}
${prix(67, y(52), 2 * k)}${mot(115, y(52), 'Ville')}
${prix(67, y(80), 5.7 * k)}${prix(118, y(80), 3 * k)}${mot(264, y(80), 'Mont-')}
${mot(262, y(88), 'de-Haut')}
${prix(67, y(108), 6 * k)}${prix(116, y(108), 4.4 * k)}${mot(265, y(108), '-')}${mot(310, y(108), 'Sud')}
${prix(67, y(136), 9.7 * k)}${prix(116, y(136), 6.4 * k)}${prix(266, y(136), 2.1 * k)}${mot(360, y(136), 'FIN')}
${mot(358, y(144), '(A64)')}`;
}
const xhtml = `<doc><page width="595" height="842">${mot(266, 70, 'ANNEXE', 11)}${mot(314, 70, 'VII', 11)}
${mot(300, 90, 'L’AUTOROUTE', 11)}${mot(380, 90, 'A99', 11)}
${classe(1, 120, 1)}${classe(2, 320, 2)}</page></doc>`;

test('jo : escalier, colonne d\'après le nom le plus proche, noms sur deux lignes, cases vides', () => {
  const { lignes, gares } = grille(xhtml, 'A99');
  assert.deepEqual(gares, ['NORD (A62)', 'Ville', 'Mont-de-Haut', 'Sud', 'FIN (A64)']);
  assert.deepEqual(lignes, [
    ['A99', 'NORD (A62)', 'Ville', 2, 4],
    ['A99', 'NORD (A62)', 'Mont-de-Haut', 5.7, 11.4], ['A99', 'Ville', 'Mont-de-Haut', 3, 6],
    ['A99', 'NORD (A62)', 'Sud', 6, 12], ['A99', 'Ville', 'Sud', 4.4, 8.8],   // « - » : pas de Mont-de-Haut → Sud
    ['A99', 'NORD (A62)', 'FIN (A64)', 9.7, 19.4], ['A99', 'Ville', 'FIN (A64)', 6.4, 12.8],
    ['A99', 'Mont-de-Haut', 'FIN (A64)', 2.1, 4.2]   // case vide sous Sud : pas de Sud → FIN
  ]);
});

test('jo : autoroute absente de l\'arrêté, erreur', () => {
  assert.throws(() => grille(xhtml, 'A98'), /introuvable/);
});

test('jo : case loin de toute colonne, erreur plutôt qu\'un prix mal rangé', () => {
  const ws = mots(`<doc><page>${mot(55, 10, 'NORD')}${prix(67, 30, 2)}${mot(115, 30, 'Ville')}${prix(200, 50, 3)}${mot(300, 50, 'Loin')}</page></doc>`)[0];
  assert.throws(() => escalier(ws), /sans colonne/);
});

test('jo : prix alignés à gauche, « x », deux gares sur une ligne, section gratuite (ATMB, 3.10.0)', () => {
  // Nom long : son centre est loin de la case, son bord gauche non. « Un » et « Deux » : deux gares, mêmes prix.
  const ws = mots(`<doc><page>${mot(55, 10, 'Ouest')}
${prix(55, 30, 1.3)}${mot(85, 30, 'Gare-Longue-Nom')}
${prix(55, 50, 2.7)}${prix(85, 50, 1.4)}${mot(116, 50, 'Un')}${mot(150, 50, 'Deux')}
${prix(55, 70, 3)}${mot(85, 70, 'x')}${prix(116, 70, 0)}${prix(150, 70, 1)}${mot(180, 70, 'Fin')}</page></doc>`)[0];
  const { gares, couples } = escalier(ws);
  assert.deepEqual(gares, ['Ouest', 'Gare-Longue-Nom', 'Un', 'Deux', 'Fin']);
  assert.deepEqual(couples, [['Ouest', 'Gare-Longue-Nom', 1.3], ['Ouest', 'Un', 2.7], ['Gare-Longue-Nom', 'Un', 1.4],
    ['Ouest', 'Deux', 2.7], ['Gare-Longue-Nom', 'Deux', 1.4], ['Ouest', 'Fin', 3], ['Un', 'Fin', 0], ['Deux', 'Fin', 1]]);
});
