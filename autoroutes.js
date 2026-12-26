// Où l'autoroute est payante, et où elle est limitée à 130 (3.79.0) : carte de la France gardée dans l'appli (autoroutes-data.js, faite
// par outils/autoroutes.mjs). Avant, chaque trajet était relu au serveur, 1 à 16 requêtes par recherche, et son prix restait estimé d'ici là.
import { decode } from './cost.js';
import { dkm } from './mixtes.js';

/** Une route est sur la carte à 35 m près, dans le même sens (à 35° près) : l'autre chaussée roule à l'envers. */
export const PRES = 35, MEME_CAP = 0.82;
/** Trou admis dans une autoroute annoncée par le serveur (bretelle, échangeur), en km. Au-delà, la carte ne la connaît pas (étranger, section
 *  neuve) : le serveur est interrogé, comme avant. */
export const TROU = 3;
/** Décimales des points du fichier. */
export const PREC = 4;
const CASE = 0.02, KY = 111195, RAD = Math.PI / 180;   // m par degré de latitude ; cases de 2 km environ
/** Les états d'une ligne de la carte, dans l'ordre du fichier. */
export const ETATS = [false, true].flatMap(t => [130, 110, 0].map(v => ({ t, v })));

/** autoroutes-data.js ({A10: [lignes par état], …}, points au dix-millième de degré) → segments rangés par case. */
export function lireAutoroutes(donnees) {
  const cases = new Map(), segs = [];
  const ranger = (la, lo, n) => { const k = la * 1e5 + lo, l = cases.get(k); if (l) l.push(n); else cases.set(k, [n]); };
  for (const [ref, etats] of Object.entries(donnees)) etats.forEach((lignes, e) => {
    if (!lignes) return;
    const s = { ...ETATS[e], a: /^A\d+$/.test(ref) ? ref : null, n: ref || null };   // partagé par toute la ligne
    for (const ligne of lignes.split(' ')) decode(ligne, PREC).forEach((q, i, l) => {
      if (!i) return;
      const p = l[i - 1], n = segs.push([p[0], p[1], q[0], q[1], s]) - 1, m = 0.0004;
      const [a, b] = [Math.min(p[0], q[0]) - m, Math.max(p[0], q[0]) + m].map(x => Math.floor(x / CASE)), [c, d] = [Math.min(p[1], q[1]) - m, Math.max(p[1], q[1]) + m].map(x => Math.floor(x / CASE));
      for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) ranger(i, j, n);
    });
  });
  return { cases, segs, der: -1 };
}

/** Ce que la carte dit du segment p → q : {v, t, a, n}, ou null s'il n'y est pas. Un trajet avance le long de la même ligne : le dernier
 *  segment trouvé et le suivant sont essayés d'abord, à SUR m près. */
const SUR = 8;
export function surCarte(carte, p, q) {
  const { cases, segs } = carte, la = (p[0] + q[0]) / 2, lo = (p[1] + q[1]) / 2, KX = KY * Math.cos(la * RAD), dx = (q[1] - p[1]) * KX, dy = (q[0] - p[0]) * KY, D = Math.hypot(dx, dy);
  const ecart = s => {   // m, ou Infinity si la ligne va ailleurs
    const ax = (s[1] - lo) * KX, ay = (s[0] - la) * KY, ux = (s[3] - lo) * KX - ax, uy = (s[2] - la) * KY - ay, L2 = ux * ux + uy * uy;
    if (!L2 || (D && ux * dx + uy * dy < MEME_CAP * Math.sqrt(L2) * D)) return Infinity;
    const t = Math.max(0, Math.min(1, -(ax * ux + ay * uy) / L2)), x = ax + t * ux, y = ay + t * uy;
    return Math.sqrt(x * x + y * y);
  };
  for (const n of [carte.der, carte.der + 1]) if (segs[n] && ecart(segs[n]) < SUR) { carte.der = n; return segs[n][4]; }
  let mieux = -1, m = PRES;
  for (const n of cases.get(Math.floor(la / CASE) * 1e5 + Math.floor(lo / CASE)) || []) { const d = ecart(segs[n]); if (d < m) { m = d; mieux = n; } }
  if (mieux < 0) return null;
  carte.der = mieux;
  return segs[mieux][4];
}

const BRETELLE = { v: 0, t: null, a: null, n: null }, EXPRESS = { v: 110, t: false, a: null, n: null };
/**
 * Attributs des segments du trajet `r`, comme cost.js segmentsTrace : {at : par segment {v, t, a, n}, reste : ceux des segments `utiles` que
 * la carte ne connaît pas}. Sont cherchés les segments utiles, et les tronçons numérotés A ou sans numéro : la carte leur en donne un.
 * Hors de la carte, un court morceau (bretelle, pont) garde ce qu'en dit la manœuvre ; une route ni payante ni numérotée A, ou une
 * départementale annoncée payante avec l'autoroute qui la suit, est libre et limitée à 110 au plus ; une autoroute inconnue sur plus de
 * TROU km va dans `reste`.
 */
export function attributs(r, utiles, carte) {
  const N = r.pts.length, annonce = new Uint8Array(N), utile = new Uint8Array(N), voir = new Uint8Array(N), at = [], reste = [], tr = r.troncons || [], A = tr.filter(t => /^A/.test(t.ref || ''));
  for (const i of utiles) utile[i] = voir[i] = 1;
  for (const x of tr) if (!x.ref && !x.bac) voir.fill(1, x.i0, x.i1);
  for (const x of A) voir.fill(1, x.i0, x.i1);
  for (const x of [...(r.peages || []), ...A]) annonce.fill(1, x.i0, x.i1);
  for (const x of tr) if (/^D/.test(x.ref || '')) for (let i = x.i0; i < x.i1; i++) if (annonce[i]) annonce[i] = 2;
  let trou = [], L = 0, T = 0;   // km utiles du trou, km en tout
  const fermer = () => {
    const inconnue = L > TROU && annonce[trou[0]] !== 2, route = L > TROU || (T > TROU && at[trou[0] - 1]?.a);   // l'autoroute quittée depuis longtemps, sans que la manœuvre change
    for (const i of trou) if (!inconnue) at[i] = route ? EXPRESS : BRETELLE; else if (utile[i]) reste.push(i);
    trou = []; L = 0; T = 0;
  };
  for (let i = 0; i + 1 < N; i++) {
    if (!voir[i]) { fermer(); continue; }
    const s = surCarte(carte, r.pts[i], r.pts[i + 1]);
    if (s || !annonce[i]) { fermer(); at[i] = s || EXPRESS; continue; }
    if (trou.length && annonce[i] !== annonce[i - 1]) fermer();
    const d = dkm(r.pts[i], r.pts[i + 1]); trou.push(i); T += d; if (utile[i]) L += d;
  }
  fermer(); lisser(at, r.pts);
  return { at, reste };
}

/** Échangeurs : la bretelle d'une autoroute longe l'autre, et la carte y lit le mauvais numéro. Un numéro tenu moins de CROISE km entre deux
 *  morceaux d'un même autre prend le leur ; péage et limitation ne bougent pas. */
const CROISE = 2;
function lisser(at, pts) {
  const suites = [];
  at.forEach((s, i) => { if (!s.n) return; let d = suites.at(-1); if (!d || d.n !== s.n) suites.push(d = { n: s.n, km: 0, l: [] }); d.km += dkm(pts[i], pts[i + 1]); d.l.push(i); });
  suites.forEach((x, k) => { const a = suites[k - 1], b = suites[k + 1]; if (a && b && a.n === b.n && x.km < CROISE) for (const i of x.l) at[i] = { ...at[i], a: at[a.l[0]].a, n: a.n }; });
}
