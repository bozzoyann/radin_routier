// Aires de repos et de service où un trajet permet de s'arrêter, autoroute et voie express (classement, cost.js versAires ; 3.74.0).
import { plusProche, cumul, dkm } from './mixtes.js';

/** Une aire touche la route : à 250 m au plus de son milieu (au-delà, c'est celle d'une route voisine). */
export const PRES_AIRE = 0.25;
/** Deux aires à moins de 1 km l'une de l'autre, du même côté : un seul arrêt. */
export const MEME_ARRET = 1;

/** aires-data.js (latitude, longitude… en dix millièmes de degré) → [[lat, lon, deux sens ?], …]. */
export const lireAires = ({ AIRES = [], DEUX_SENS = [] }) => [AIRES, DEUX_SENS].flatMap((l, deux) => Array.from({ length: l.length >> 1 }, (_, i) => [l[2 * i] / 1e4, l[2 * i + 1] / 1e4, !!deux]));

/** Km des arrêts possibles le long du tracé `pts` : les aires `aires` du côté droit, celui où l'on roule, ou qui servent les deux sens. */
export function arrets(pts, aires) {
  let S = Infinity, N = -Infinity, O = Infinity, E = -Infinity;
  for (const [la, lo] of pts) { if (la < S) S = la; if (la > N) N = la; if (lo < O) O = lo; if (lo > E) E = lo; }
  const m = 0.01, D = cumul(pts), l = [];
  for (const p of aires) {
    const [la, lo, deux] = p;
    if (la < S - m || la > N + m || lo < O - m || lo > E + m) continue;
    const [d, i] = plusProche(pts, 0, pts.length - 1, p, PRES_AIRE);
    if (d > PRES_AIRE) continue;
    const a = pts[i], b = pts[i + 1];
    if (deux || (b[1] - a[1]) * (la - a[0]) < (b[0] - a[0]) * (lo - a[1])) l.push(D[i] + Math.min(dkm(a, p), dkm(a, b)));   // à droite du sens de la marche
  }
  return l.sort((a, b) => a - b).filter((x, i, t) => !i || x - t[i - 1] >= MEME_ARRET);
}

const vus = new WeakMap();
/** Nombre d'arrêts d'un tracé, compté une seule fois. */
export function nbArrets(pts, aires) {
  if (!vus.has(pts)) vus.set(pts, arrets(pts, aires).length);
  return vus.get(pts);
}
