// Prix réel du péage (2.18.0) : tickets de gare à gare, d'après les grilles officielles (gares-data.js, généré par
// outils/gares.mjs : APRR, AREA, ASF, Escota, Cofiroute). Le tarif médian au km (peages-data.js) reste pour le reste
// (Sanef, SAPN, gare introuvable). Fonctions pures, testées sous Node (tests/tickets.test.js).
import { dkm, dSegment } from './mixtes.js';

export const RAYON_PASSE = 0.25;   // km : gare traversée par le tracé (à cette distance au plus)
export const BOUT_KM = 2;          // km : gare d'entrée au plus à cette distance du début du tronçon payant
export const RESTE_KM = 30;        // km : route payante tolérée avant une barrière d'entrée ou après le dernier paiement

/** Réseau prêt à l'emploi : gares (positions) et prix d'un couple, dans un sens ou dans l'autre. */
export function reseau(GARES, TICKETS) {
  const gares = GARES.map(([nom, a, ...p], i) => {
    const pos = [];
    for (let k = 0; k < p.length; k += 3) pos.push({ i, p: [p[k], p[k + 1]], type: p[k + 2] });
    return { nom, a, pos };
  });
  const N = gares.length, tab = new Map();
  TICKETS.forEach((t, i) => { for (let k = 0; k < t.length; k += 3) tab.set(i * N + t[k], [t[k + 1] / 10, t[k + 2] / 10]); });
  const prix = (i, j) => tab.get(i * N + j) || tab.get(j * N + i) || null;
  return { gares, positions: gares.flatMap(g => g.pos), prix };
}

/** Tronçons payants qui se suivent (l'un commence où l'autre finit) : un seul trajet sur le réseau payant. Les
 *  tronçons d'un ouvrage (pont, tunnel : prix fixe) coupent la suite. Renvoie [[k, …] indices dans r.peages]. */
export function suites(peages, exclus = new Set()) {
  const out = [];
  let cur = null;
  peages.forEach((t, k) => {
    if (exclus.has(k)) { cur = null; return; }
    if (cur && peages[cur.at(-1)].i1 >= t.i0) cur.push(k);
    else out.push(cur = [k]);
  });
  return out;
}

/** Position d'un point le long du tracé (entre i0 et i1) : [distance au tracé en km, indice du segment le plus proche]. */
function projete(pts, i0, i1, p) {
  let best = [Infinity, i0];
  for (let i = i0; i < i1; i++) {
    const d = dSegment(p, pts[i], pts[i + 1]);
    if (d < best[0]) best = [d, i];
  }
  return best;
}

/**
 * Tickets d'une suite de tronçons payants, de l'indice i0 à i1 du tracé. Les bouts du tronçon ne tombent pas
 * toujours sur une gare (la carte marque parfois l'autoroute payante au-delà d'une barrière) : on garde les gares que
 * le tracé traverse, dans l'ordre. La première est l'entrée (au début du tronçon, ou une barrière), la dernière la
 * sortie ; entre les deux, seules les barrières pleine voie comptent (un échangeur voisin du tracé n'est pas pris).
 * Chaque barrière se paie si la grille donne un prix depuis le ticket en cours ; sinon elle se franchit avec ce
 * ticket ; après une barrière payée, le ticket suivant part de la gare traversée suivante. Renvoie
 * {billets: [[de, à, classe 1, classe 2]], p1, p2} ou null si l'entrée, la sortie ou un prix manque (le tarif au km
 * reste alors).
 */
export function ticketSuite(pts, i0, i1, res, { rayon = RAYON_PASSE, bout = BOUT_KM, reste = RESTE_KM } = {}) {
  // Distance parcourue depuis i0, point par point, et boîte du morceau de tracé.
  const cum = [0];
  let s = Infinity, n = -Infinity, w = Infinity, e = -Infinity;
  for (let i = i0; i <= i1; i++) {
    const [la, lo] = pts[i];
    s = Math.min(s, la); n = Math.max(n, la); w = Math.min(w, lo); e = Math.max(e, lo);
    if (i > i0) cum.push(cum.at(-1) + dkm(pts[i - 1], pts[i]));
  }
  const L = cum.at(-1), m = 0.01;
  const passes = [];
  for (const q of res.positions) {
    if (!(q.p[0] > s - m && q.p[0] < n + m && q.p[1] > w - m * 1.5 && q.p[1] < e + m * 1.5)) continue;
    const [d, i] = projete(pts, i0, i1, q.p);
    if (d <= rayon) passes.push({ ...q, km: cum[i - i0] });
  }
  passes.sort((a, b) => a.km - b.km);
  const vus = new Set(), uniques = passes.filter(q => !vus.has(q.i) && vus.add(q.i));
  if (uniques.length < 2) return null;
  const arrets = uniques.filter((q, k) => k === 0 || k === uniques.length - 1 || q.type === 'B');
  // Entrée : au début du tronçon payant, sauf une barrière (avant elle, la route peut être gratuite).
  const E = arrets[0];
  if (E.km > (E.type === 'B' ? reste : bout)) return null;
  const billets = [];
  let cur = E, paye = false, p1 = 0, p2 = 0, finPaye = 0;
  for (const X of arrets.slice(1)) {
    const t = res.prix(cur.i, X.i);
    if (t) {
      billets.push([res.gares[cur.i].nom, res.gares[X.i].nom, t[0], t[1]]);
      p1 += t[0]; p2 += t[1]; cur = X; paye = true; finPaye = X.km;
    } else if (paye && cur.km === finPaye && cur.type === 'B') cur = X;   // ticket rendu à la barrière : on en reprend un
  }
  // Rien de payé, ou trop de route payante après le dernier paiement (une sortie sans prix) : inconnu.
  if (!paye || L - finPaye > reste) return null;
  return { billets, p1: +p1.toFixed(2), p2: +p2.toFixed(2) };
}

/**
 * Tickets d'un trajet analysé (cost.js analyse puis peagesExacts) : pour chaque suite de tronçons payants, le prix de
 * gare à gare s'il est connu. `exclus` : tronçons portés par un ouvrage (prix fixe, ouvrages.js).
 * Renvoie [{troncons: [k…], billets, p1, p2}] (les suites sans prix n'y sont pas).
 */
export function ticketsTrajet(r, res, exclus = new Set(), opts) {
  if (!res || !r.peages || !r.peages.length) return [];
  const out = [];
  for (const suite of suites(r.peages, exclus)) {
    const i0 = r.peages[suite[0]].i0, i1 = r.peages[suite.at(-1)].i1;
    const t = ticketSuite(r.pts, i0, Math.min(i1, r.pts.length - 1), res, opts);
    if (t) out.push({ troncons: suite, ...t });
  }
  return out;
}
