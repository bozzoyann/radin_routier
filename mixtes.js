// Trajets mixtes : repérer où un trajet sans autoroute rejoint (ou quitte) un trajet par autoroute,
// pour proposer « sans autoroute jusque-là, puis autoroute » (et l'inverse).
// Fonctions pures, sans réseau ni DOM, testées sous Node (tests/mixtes.test.js).

/** Distance approchée en km entre deux points [lat, lon] (suffisant à l'échelle d'une région). Appelée des millions de fois : une racine
 *  plutôt que Math.hypot, trois fois plus lent (3.67.0). */
export const dkm = (p, q) => { const y = p[0] - q[0], x = (p[1] - q[1]) * Math.cos(p[0] * Math.PI / 180); return 111.2 * Math.sqrt(x * x + y * y); };

/** Km cumulés depuis le départ, à chaque point du tracé ([0, …, longueur]). */
export function cumul(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dkm(pts[i - 1], pts[i]));
  return cum;
}

/** Cap du tracé au segment i, en degrés (0 : nord, 90 : est). */
export function capDeg(pts, i) {
  const [a, b] = [pts[i], pts[Math.min(i + 1, pts.length - 1)]];
  const k = Math.cos(a[0] * Math.PI / 180);
  return (Math.atan2((b[1] - a[1]) * k, b[0] - a[0]) * 180 / Math.PI + 360) % 360;
}

/** Garde un point environ tous les `pas` km, en conservant le premier et le dernier. */
export function reechantillonne(pts, pas = 1) {
  if (pts.length < 2) return pts.slice();
  const out = [pts[0]];
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    acc += dkm(pts[i - 1], pts[i]);
    if (acc >= pas) { out.push(pts[i]); acc = 0; }
  }
  if (out.at(-1) !== pts.at(-1)) out.push(pts.at(-1));
  return out;
}

/** Distance en km du point `p` au segment [a, b] (projection plane locale). `k` : cosinus de la latitude de `p`, s'il est déjà connu. */
export function dSegment(p, a, b, k = Math.cos(p[0] * Math.PI / 180)) {
  const ax = (a[1] - p[1]) * k, ay = a[0] - p[0], bx = (b[1] - p[1]) * k, by = b[0] - p[0];
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)) : 0;
  const x = ax + t * dx, y = ay + t * dy;
  return 111.2 * Math.sqrt(x * x + y * y);
}

// Un tracé rangé en paquets de segments, chacun dans sa boîte (latitudes et longitudes extrêmes), calculé une fois par tracé.
const PAQUET = 32, boites = new WeakMap();
function boitesDe(pts) {
  let B = boites.get(pts);
  if (B) return B;
  const n = Math.ceil((pts.length - 1) / PAQUET);
  boites.set(pts, B = new Float64Array(4 * n));
  for (let k = 0; k < n; k++) {
    let s = Infinity, h = -Infinity, o = Infinity, e = -Infinity;
    for (let i = k * PAQUET; i <= Math.min((k + 1) * PAQUET, pts.length - 1); i++) {
      const [la, lo] = pts[i];
      if (la < s) s = la; if (la > h) h = la; if (lo < o) o = lo; if (lo > e) e = lo;
    }
    B.set([s, h, o, e], 4 * k);
  }
  return B;
}
/** Segment du tracé le plus proche de `p`, entre les points i0 et i1 : [distance en km, indice], ou [Infinity, i0] si rien n'est à
 *  `max` km ou moins. Même résultat que dSegment sur chaque segment, mais un paquet trop loin est sauté d'un coup : des
 *  centaines de gares contre des centaines de tracés bloquaient l'écran pendant l'exploration (3.58.0). */
export function plusProche(pts, i0, i1, p, max = Infinity) {
  const B = boitesDe(pts), k = Math.cos(p[0] * Math.PI / 180);
  let d = Infinity, at = i0, lim = max;
  for (let i = i0; i < i1;) {
    const q = Math.floor(i / PAQUET), fin = Math.min(i1, (q + 1) * PAQUET), b = 4 * q;
    const dy = Math.max(0, B[b] - p[0], p[0] - B[b + 1]), dx = Math.max(0, B[b + 2] - p[1], p[1] - B[b + 3]) * k;
    if (111.2 * Math.sqrt(dx * dx + dy * dy) > lim + 1e-6) { i = fin; continue; }
    for (; i < fin; i++) {
      const x = dSegment(p, pts[i], pts[i + 1], k);
      if (x < d && x <= max) { d = x; at = i; lim = x; }
    }
  }
  return [d, at];
}

/** Un trajet « libre » (sans péage, peu d'autoroute) et un trajet « autoroute ». */
export const estLibre = r => r.tollKm < 1 && r.hwKm < 0.3 * r.km;
export const estAutoroute = r => r.hwKm >= 0.3 * r.km;

/**
 * Points où le tracé libre `f` rejoint (sens 'rejoint') ou quitte (sens 'quitte') le tracé `m`.
 * `pres` : écart en km sous lequel les deux tracés sont confondus ; `marge` : km ignorés au départ et à l'arrivée.
 * Chaque point : {p: [lat, lon], sens, at (km depuis le départ, le long de f)}.
 */
export function bascules(f, m, { pres = 0.4, marge = 15 } = {}) {
  const F = reechantillonne(f.pts), M = reechantillonne(m.pts), out = [];
  let avant = null, dist = 0;
  for (let i = 0; i < F.length; i++) {
    if (i) dist += dkm(F[i - 1], F[i]);
    const p = F[i];
    const proche = plusProche(M, 0, M.length - 1, p, pres)[0] < pres;
    if (avant !== null && proche !== avant && dist > marge && f.km - dist > marge) {
      out.push({ p: F[i], sens: proche ? 'rejoint' : 'quitte', at: dist });
    }
    avant = proche;
  }
  return out;
}

/** Choisit `n` éléments répartis régulièrement dans une liste triée. */
function repartis(liste, n) {
  if (liste.length <= n) return liste;
  return Array.from({ length: n }, (_, k) => liste[Math.round(k * (liste.length - 1) / (n - 1 || 1))]);
}

/**
 * Points de bascule à essayer, au plus `max` : regroupés à 10 km près, répartis le long du trajet.
 * Priorité à « sans autoroute puis autoroute » (le cas le plus fréquent), une place gardée pour l'inverse.
 */
export function candidats(routes, max = 4) {
  const libres = routes.filter(estLibre), autos = routes.filter(estAutoroute), tous = [];
  // On ignore les bascules trop près du départ ou de l'arrivée : 8 % du trajet, 15 km au moins.
  for (const f of libres) for (const m of autos) tous.push(...bascules(f, m, { marge: Math.max(15, 0.08 * f.km) }));
  const uniques = [];
  for (const c of tous) if (!uniques.some(u => u.sens === c.sens && dkm(u.p, c.p) < 10)) uniques.push(c);
  const parSens = s => uniques.filter(c => c.sens === s).sort((a, b) => a.at - b.at);
  const quitte = repartis(parSens('quitte'), 1);
  const rejoint = repartis(parSens('rejoint'), max - quitte.length);
  return [...rejoint, ...quitte].slice(0, max);
}

/** Les deux réglages Valhalla d'un trajet mixte : [première moitié, seconde moitié]. */
export const reglagesMixte = (sens, rapide, libre) => (sens === 'rejoint' ? [libre, rapide] : [rapide, libre]);

/** Assemble deux moitiés analysées (voir cost.js analyse) en un seul trajet mixte. `c.texte` remplace la description automatique. */
export function joindre(a, b, c) {
  const route = r => r.refs.find(x => x[0] === 'A') || r.refs[0] || '';
  const z = { s: 0, km: 0, eco: 0, p: [] }, a1 = a.a110 || z, b1 = b.a110 || z;   // jumeau « à 110 » (cost.js)
  // Morceaux repérés par indices dans le tracé : ceux de la seconde moitié sont décalés de la longueur de la première.
  const suite = k => [...(a[k] || []), ...(b[k] || []).map(x => ({ ...x, i0: x.i0 + a.pts.length, i1: x.i1 + a.pts.length }))];
  const refsKm = { ...a.refsKm };   // km par numéro de route : sans eux, une pastille corrigée effaçait toutes les autres (3.34.1)
  for (const [k, v] of Object.entries(b.refsKm || {})) refsKm[k] = (refsKm[k] || 0) + v;
  return {
    km: a.km + b.km, min: a.min + b.min,
    hwKm: a.hwKm + b.hwKm, routeKm: a.routeKm + b.routeKm, villeKm: a.villeKm + b.villeKm, tollKm: a.tollKm + b.tollKm,
    bacKm: (a.bacKm || 0) + (b.bacKm || 0), bacs: suite('bacs'), suisse: suite('suisse'),
    refs: [...new Set([...a.refs, ...b.refs])].slice(0, 6), refsKm,
    pts: [...a.pts, ...b.pts],
    troncons: suite('troncons'), peages: suite('peages'),
    a110: { s: a1.s + b1.s, km: a1.km + b1.km, eco: a1.eco + b1.eco, p: [...a1.p, ...b1.p] },
    hw: suite('hw'), air: suite('air'), rv: suite('rv'),   // rv : trajet quotidien (cost.js villeLimites)
    relief: a.relief && b.relief ? { plus: a.relief.plus + b.relief.plus, moins: a.relief.moins + b.relief.moins } : null,
    mixte: {
      // ex. « Sans autoroute sur 156 km, puis A81 » ou « A10 sur 128 km, puis sans autoroute »
      texte: c.texte ? c.texte : c.sens === 'rejoint'
        ? `Sans autoroute sur ${Math.round(a.km)} km, puis ${route(b) || 'autoroute'}`
        : `${route(a) || 'Autoroute'} sur ${Math.round(a.km)} km, puis sans autoroute`
    }
  };
}

/** Près du départ et de l'arrivée (8 km, un dixième d'un court trajet), le GPS choisit ses rues : une étape de plus n'y sert à rien (3.72.1). */
export const BOUTS_KM = 8;
export function horsBouts(pts, bouts = BOUTS_KM) {
  const b = Math.min(bouts, pts.reduce((s, p, i) => (i ? s + dkm(pts[i - 1], p) : 0), 0) / 10);
  return p => dkm(p, pts[0]) > b && dkm(p, pts.at(-1)) > b;
}

/** Une étape posée au calme (3.97.0, retour d'essai de l'auteur) : à l'arrivée à une étape, Maps demande de toucher « Prochain arrêt », puis laisse
 *  le tracé en gris un moment, sans dire où tourner. Posée 850 m avant un rond-point, elle cachait la manœuvre. On la veut juste après une
 *  manœuvre, avec de la route libre devant : 2 km, 3 sur autoroute. */
export const APRES_KM = 0.3, DEVANT_KM = 2, DEVANT_AUTO_KM = 3, DEPLACE_KM = 10, DEGAGE_KM = 1;   // DEGAGE_KM : en dessous, l'étape gêne
/** Km de route libre devant l'étape `p`, jusqu'à la manœuvre suivante. */
export function libreDevant({ pts, hw, rv }, p) {
  const k = plusProche(pts, 0, pts.length - 1, p)[1], m = [...(hw || []), ...(rv || [])].find(x => x.i0 <= k && k < x.i1);
  let km = m ? dkm(p, pts[k + 1]) : Infinity;
  for (let i = k + 1; m && i < m.i1; i++) km += dkm(pts[i], pts[i + 1]);
  return km;
}
/** Déplace l'étape `p` du trajet `r` ({pts, hw, rv, bacs} : ses manœuvres) au plus près d'un endroit calme, sans quitter le morceau qui s'écarte de
 *  `autre` (tracé que le GPS suivrait sans elle) : ailleurs, elle ne le retiendrait plus. Aucun endroit assez calme : le plus dégagé. */
export function auCalme(r, p, autre = null) {
  const { pts } = r, cum = cumul(pts), k = plusProche(pts, 0, pts.length - 1, p)[1], fin = cum.at(-1), libre = horsBouts(pts);
  const ecarte = autre && autre !== pts ? q => plusProche(autre, 0, autre.length - 1, q, 0.1)[0] > 0.1 : null, force = ecarte && ecarte(pts[k]);
  const max = Math.min(DEPLACE_KM, force ? Infinity : fin / 8), tient = i => Math.abs(cum[i] - cum[k]) <= max && libre(pts[i]) && (!force || ecarte(pts[i]));
  let lo = k, hi = k;
  while (lo > 0 && tient(lo - 1)) lo--;
  while (hi < pts.length - 1 && tient(hi + 1)) hi++;
  let mieux = null;
  for (const [l, devant] of [[r.hw, DEVANT_AUTO_KM], [r.rv, DEVANT_KM]]) for (const { i0, i1 } of l || []) {
    const a = Math.max(cum[i0] + APRES_KM, cum[lo]), b = Math.min(cum[i1] - devant, cum[hi]);
    if (a > Math.min(cum[i1], cum[hi])) continue;
    const x = b >= a ? Math.min(b, Math.max(a, cum[k])) : a, note = b >= a ? [1, -Math.abs(x - cum[k])] : [0, cum[i1] - a];
    if (!mieux || note[0] > mieux.note[0] || (note[0] === mieux.note[0] && note[1] > mieux.note[1])) mieux = { x, note };
  }
  if (!mieux) return p;
  const i = Math.max(1, cum.findIndex(x => x >= mieux.x)), f = (mieux.x - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);   // entre deux points : une ligne droite en a peu
  return [0, 1].map(j => pts[i - 1][j] + (pts[i][j] - pts[i - 1][j]) * f);
}

/**
 * Points de passage qui obligent un GPS (Google Maps…) à suivre le trajet `pts` plutôt que le trajet `ref`
 * (le plus rapide, que le GPS choisirait de lui-même). On repère les portions où `pts` s'écarte de `ref` de plus
 * de `seuil` km et on y répartit au plus `n` points : 1 par portion, les plus longues d'abord, le reste dans la
 * plus longue. Dans une portion, les points se placent à 15 %, 50 % et 85 % de sa longueur : un court détour est
 * verrouillé à l'entrée, au milieu et à la sortie, un long sur toute sa longueur. Points espacés d'au moins 5 km,
 * dans l'ordre du trajet. Si les deux trajets se confondent : points répartis (25 %, 50 %, 75 %).
 */
export function pointsDePassage(pts, ref, { n = 3, seuil = 2, pas = 1 } = {}) {
  const R = reechantillonne(pts, pas), F = reechantillonne(ref, 2);
  const repartis = () => [0.25, 0.5, 0.75].slice(0, n).map(f => R[Math.min(R.length - 1, Math.round(f * (R.length - 1)))]);
  if (R.length < 3 || F.length < 2) return repartis();
  const libre = horsBouts(R), d = R.map(p => (libre(p) ? plusProche(F, 0, F.length - 1, p, seuil)[0] : 0));   // Infinity : à plus de `seuil`
  // Les portions qui s'écartent du trajet de référence : [début, fin].
  const sections = [];
  for (let i = 0; i < R.length; i++) {
    if (d[i] < seuil) continue;
    let j = i;
    while (j + 1 < R.length && d[j + 1] >= seuil) j++;
    sections.push({ s: i, e: j, long: j - i, c: 0 });
    i = j;
  }
  if (!sections.length) return repartis();
  sections.sort((x, y) => y.long - x.long);
  for (let k = 0; k < n; k++) sections[k < sections.length ? k : 0].c++;
  const fractions = { 1: [0.5], 2: [0.25, 0.75], 3: [0.15, 0.5, 0.85] };
  const choisis = [];
  for (const x of sections) {
    for (const f of fractions[Math.min(3, x.c)] || []) {
      const k = x.s + Math.round(f * (x.e - x.s));
      if (choisis.every(c => Math.abs(c - k) * pas >= 5)) choisis.push(k);
    }
  }
  return choisis.sort((x, y) => x - y).map(k => R[k]);
}
