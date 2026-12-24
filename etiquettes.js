// Où écrire les prix du graphique sans qu'ils se touchent ni cachent un point (3.38.2).

const boites = (a, b, e) => a[0] < b[0] + b[2] + e && b[0] < a[0] + a[2] + e && a[1] < b[1] + b[3] + e && b[1] < a[1] + a[3] + e;
/** Blanc entre le disque (x, y, r) et la boîte [x, y, largeur, hauteur] ; négatif s'ils se touchent. */
const blanc = ([x, y, w, h], p) => Math.hypot(p.x - Math.max(x, Math.min(p.x, x + w)), p.y - Math.max(y, Math.min(p.y, y + h))) - p.r;
/** Le segment [x1, y1, x2, y2] traverse-t-il la boîte ? (découpage de Liang et Barsky) */
function segment([x, y, w, h], [x1, y1, x2, y2]) {
  let t0 = 0, t1 = 1;
  for (const [p, q] of [[x1 - x2, x1 - x], [x2 - x1, x + w - x1], [y1 - y2, y1 - y], [y2 - y1, y + h - y1]]) {
    if (p === 0) { if (q < 0) return false; continue; }
    const t = q / p;
    if (p < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
  }
  return t0 <= t1;
}

/**
 * Place les prix, dans l'ordre donné : le plus important d'abord. Chacun essaie les places autour de son point, sous la
 * courbe d'abord (coin toujours vide : un trajet placé là serait la marche), puis au-dessus.
 * `items` : [{x, y, r (rayon du point), w, h, force}] ; `points` : [{x, y, r}], à ne pas cacher ; `traits` : [[x1, y1, x2, y2]],
 * à ne pas couper ; `fins` : d'autres traits, à éviter si une place libre le permet ;
 * `cadre` : [x0, y0, x1, y1] ; `ecart` : blanc entre deux prix.
 * Un prix plus près d'un autre point que du sien se lirait comme celui de l'autre : il gêne, comme s'il le cachait.
 * Un prix qui gêne est omis, sauf `force` (le trajet choisi) : il prend alors la moins mauvaise place.
 * Renvoie, pour chacun, {x, y (coin haut gauche), ancre: 'start' | 'middle' | 'end'} ou null.
 */
export function placerPrix(items, { points = [], traits = [], fins = [], cadre, ecart = 4 }) {
  const poses = [];
  return items.map(({ x, y, r, w, h, force }) => {
    const places = [], centre = Math.max(cadre[0], Math.min(x - w / 2, cadre[2] - w));   // au bord, l'étiquette se décale
    for (const g of [2, 8]) {
      const d = r + g;
      places.push([x - d - w, y - h / 2, 'end'], [x - d * 0.6 - w, y + d * 0.5, 'end'], [centre, y + d, 'middle'],
        [x + d * 0.6, y - d * 0.5 - h, 'start'], [x + d, y - h / 2, 'start'], [centre, y - d - h, 'middle'], [x + d * 0.6, y + d * 0.5, 'start']);
    }
    let best = null, mini = Infinity;
    places.forEach(([a, b, ancre], i) => {
      const B = [a, b, w, h];
      if (a < cadre[0] || b < cadre[1] || a + w > cadre[2] || b + h > cadre[3]) return;
      const sien = blanc(B, { x, y, r }), heurts = 100 * poses.filter(p => boites(B, p, ecart)).length + 10 * points.filter(p => !(p.x === x && p.y === y) && blanc(B, p) < Math.max(0, sien - 0.5)).length
        + 5 * traits.filter(t => segment(B, t)).length;
      if (heurts && !force) return;
      const note = heurts + fins.filter(t => segment(B, t)).length + i / 100;
      if (note < mini) { mini = note; best = [B, ancre]; }
    });
    if (!best) return null;
    poses.push(best[0]);
    return { x: best[0][0], y: best[0][1], ancre: best[1] };
  });
}
