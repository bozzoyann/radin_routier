// Fond de carte repeint (fond.js) : chaque couleur d'OpenStreetMap est reconnue, le reste devient de la terre.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nature, table, repeindre, composantes } from '../fond.js';

const OSM = { terre: [242, 239, 233], eau: [170, 211, 223], foret: [173, 209, 158], culture: [238, 240, 213], ville: [224, 223, 223], autoroute: [232, 146, 162], nationale: [249, 178, 156],
  departementale: [252, 214, 164], secondaire: [247, 250, 191], limite: [141, 97, 139], nom: [34, 34, 34], halo: [255, 255, 255] };
const C = { terre: [244, 245, 247], eau: [207, 224, 238], foret: [230, 237, 228], ville: [230, 232, 236], route: [200, 206, 216], texte: [107, 116, 133] };
const peint = (c, pres) => [...repeindre(Uint8ClampedArray.from([...c, 255]), table(C, pres))];
const proche = (a, b, ecart = 6) => a.slice(0, 3).every((x, i) => Math.abs(x - b[i]) <= ecart);

test('terre, eau, forêt, ville, grandes routes et noms prennent les couleurs de l\'appli', () => {
  for (const [osm, appli] of [['terre', 'terre'], ['eau', 'eau'], ['foret', 'foret'], ['ville', 'ville'], ['autoroute', 'route'], ['nationale', 'route'], ['nom', 'texte'], ['secondaire', 'route']]) assert.ok(proche(peint(OSM[osm]), C[appli]), `${osm} → ${peint(OSM[osm])}`);
});
test('cultures, limites de régions et halos des noms se fondent dans la terre', () => {
  for (const k of ['culture', 'limite', 'halo']) assert.ok(proche(peint(OSM[k]), C.terre), `${k} → ${peint(OSM[k])}`);
});
test('une limite tracée sur la mer reste de l\'eau', () => assert.ok(nature(155, 155, 180).eau === 1 && nature(155, 155, 180).texte === 0));
test('carte zoomée : les rues blanches redeviennent des routes', () => assert.ok(proche(peint(OSM.halo, true), C.route)));
test('la transparence de l\'image est gardée', () => assert.deepEqual([...repeindre(Uint8ClampedArray.from([170, 211, 223, 128]), table(C))].at(-1), 128));
test('composantes d\'une couleur calculée par le navigateur', () => { assert.deepEqual(composantes('rgb(12, 34, 56)'), [12, 34, 56]); assert.deepEqual(composantes('rgba(1, 2, 3, 0.5)'), [1, 2, 3]); });
