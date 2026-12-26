// Aires de repos et de service où un trajet permet de s'arrêter, autoroute et voie express (classement, cost.js versAires ; 3.74.0).
import { plusProche, cumul, dkm } from './mixtes.js';

/** Une aire touche la route : à 250 m au plus de son milieu (au-delà, c'est celle d'une route voisine). */
export const PRES_AIRE = 0.25;
/** Deux aires à moins de 1 km l'une de l'autre, du même côté : un seul arrêt. */
export const MEME_ARRET = 1;

/** aires-data.js (latitude, longitude… en dix millièmes de degré) → [[lat, lon, deux sens ?], …]. */
export const lireAires = ({ AIRES = [], DEUX_SENS = [] }) => [AIRES, DEUX_SENS].flatMap((l, deux) => Array.from({ length: l.length >> 1 }, (_, i) => [l[2 * i] / 1e4, l[2 * i + 1] / 1e4, !!deux]));

/** Celles où faire le plein (page « Carte des péages »). */
export const airesAvecStation = d => { const l = lireAires(d); return (d.STATIONS || []).map(i => l[i]); };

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

/** L'attente ne compte qu'après le premier quart du trajet, et jamais avant une heure de route (3.75.0, choix de l'auteur). */
export const QUART = 0.25, PREMIERE_HEURE = 60;
const V_VILLE = 40;   // km/h, là où l'itinéraire ne donne pas de temps (rues)

/** Minutes depuis le départ à chaque point du tracé, sans le trafic : la recommandation ne bouge pas avec lui. */
function chrono(r, D) {
  const v = new Float64Array(r.pts.length).fill(V_VILLE), T = [0];
  for (const p of r.air || []) if (p.tc > 0 && p.L > 0) v.fill(p.L / p.tc * 3600, p.i0, p.i1);
  for (let i = 1; i < D.length; i++) T.push(T[i - 1] + (D[i] - D[i - 1]) / v[i - 1] * 60);
  return T;
}
/** Si l'on veut s'arrêter à un moment au hasard, minutes avant la prochaine aire (ou l'arrivée), en moyenne. Des aires régulières
 *  battent des aires groupées : un trou de 60 min pèse quatre fois plus que deux trous de 30. */
export function attente(r, aires) {
  const D = cumul(r.pts), T = chrono(r, D), fin = T.at(-1), debut = Math.max(QUART * fin, PREMIERE_HEURE);
  if (!(fin > debut)) return 0;
  const minute = km => { let a = 0, b = D.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (D[m] <= km) a = m; else b = m; } return T[a] + (T[b] - T[a]) * Math.min(1, (km - D[a]) / (D[b] - D[a] || 1)); };
  const t = [debut, ...arrets(r.pts, aires).map(minute).filter(x => x > debut), fin];
  return t.slice(1).reduce((s, x, i) => s + (x - t[i]) ** 2, 0) / 2 / (fin - debut);
}

const vues = new WeakMap();
/** L'attente d'un trajet, calculée une seule fois par tracé. */
export function attenteDe(r, aires) {
  if (!vues.has(r.pts)) vues.set(r.pts, attente(r, aires));
  return vues.get(r.pts);
}
