// Villes repères traversées par un trajet (« par Le Mans · Laval »), sans requête réseau.
import { VILLES } from './villes-data.js';
import { dkm, cumul, dSegment, reechantillonne } from './mixtes.js';

/** Tracé rééchantillonné tous les 2 km et km cumulés à chacun de ses points. */
function suivi(pts) {
  const R = reechantillonne(pts, 2);
  return { R, cum: cumul(R) };
}

/** Distance du point `v` au tracé `R` (km) et position de son point le plus proche, en km depuis le départ. */
function projette(v, R, cum) {
  let best = Infinity, at = 0;
  for (let j = 1; j < R.length; j++) {
    const d = dSegment(v, R[j - 1], R[j]);
    if (d < best) { best = d; at = cum[j - 1] + Math.sqrt(Math.max(0, dkm(R[j - 1], v) ** 2 - d * d)); }
  }
  return { best, at };
}

/**
 * Les `max` plus grandes villes à moins de `rayon` km du tracé, dans l'ordre du trajet.
 * Les villes à moins de `marge` km du départ ou de l'arrivée sont ignorées (on les connaît déjà),
 * et deux villes retenues sont espacées d'au moins `ecart` km le long du trajet (par défaut 25 % de sa longueur),
 * pour qu'elles soient réparties sur tout le parcours.
 * `villes` : [[nom, lat, lon, population], …] (par défaut, la liste intégrée).
 * `detail` : renvoie [{nom, pop, p: [lat, lon], at (km depuis le départ)}] au lieu des seuls noms.
 */
export function villesTraversees(pts, { rayon = 5, marge = 15, max = 3, ecart = null, villes = VILLES, detail = false } = {}) {
  if (pts.length < 2) return [];
  const { R, cum } = suivi(pts), A = pts[0], B = pts.at(-1);
  // Boîte englobante élargie (≈ 0,1° ≈ 8 à 11 km) pour écarter vite les villes lointaines.
  let la0 = 90, la1 = -90, lo0 = 180, lo1 = -180;
  for (const [la, lo] of R) { la0 = Math.min(la0, la); la1 = Math.max(la1, la); lo0 = Math.min(lo0, lo); lo1 = Math.max(lo1, lo); }
  const trouvees = [];
  for (const [nom, la, lo, pop] of villes) {
    if (la < la0 - 0.1 || la > la1 + 0.1 || lo < lo0 - 0.15 || lo > lo1 + 0.15) continue;
    const v = [la, lo];
    if (dkm(v, A) < marge || dkm(v, B) < marge) continue;
    const { best, at } = projette(v, R, cum);
    if (best <= rayon) trouvees.push({ nom, pop, at, p: v });
  }
  const mini = ecart ?? 0.25 * cum.at(-1);
  const choisies = [];
  for (const v of trouvees.sort((x, y) => y.pop - x.pop)) {
    if (choisies.length < max && choisies.every(c => Math.abs(c.at - v.at) >= mini)) choisies.push(v);
  }
  return choisies.sort((x, y) => x.at - y.at).map(x => (detail ? { nom: x.nom, pop: x.pop, p: x.p, at: x.at } : x.nom));
}

/**
 * Villes étapes pour couper le trajet en deux : grandes villes (au moins `popMin` habitants) traversées
 * par l'un des trajets déjà trouvés, entre `de` et `a` de sa longueur (30 % à 80 % par défaut).
 * On garde les `n` plus peuplées, espacées d'au moins 50 km. Renvoie [{nom, lat, lon}].
 */
export function villesEtapes(routes, { n = 2, popMin = 50000, de = 0.3, a = 0.8, rayon = 5, villes = VILLES } = {}) {
  const vues = new Map();
  for (const r of routes) {
    const { R, cum } = suivi(r.pts);
    const L = cum.at(-1) || 1;
    for (const [nom, la, lo, pop] of villes) {
      if (pop < popMin || vues.has(nom)) continue;
      const { best, at } = projette([la, lo], R, cum);
      if (best <= rayon && at / L >= de && at / L <= a) vues.set(nom, { nom, lat: la, lon: lo, pop });
    }
  }
  const out = [];
  for (const v of [...vues.values()].sort((x, y) => y.pop - x.pop)) {
    if (out.length < n && out.every(o => dkm([o.lat, o.lon], [v.lat, v.lon]) >= 50)) out.push(v);
  }
  return out.map(({ nom, lat, lon }) => ({ nom, lat, lon }));
}

/** Longueur au-delà de laquelle un nom ne tient plus sur une ligne de téléphone : deux villes au lieu de trois. */
const NOM_MAX = 36;
/**
 * Noms des trajets montrés, par leurs villes dans l'ordre du parcours : « par Albi · Mende · Saint-Étienne » (3.35.0 :
 * avant, la seule ville ou route qui faisait la différence, « par l'A7 » pour une route qui passe par Albi et Mende).
 * Trop long : les deux villes les moins communes aux autres trajets. Mêmes villes : le premier garde ce nom, les suivants
 * prennent aussi la route qui fait la différence, la plus longue d'abord (« par Albi (A75) ») ; mêmes routes aussi : un
 * numéro. Sans ville repère : la route propre au trajet.
 * `listes[i]` : villes du trajet i ; `routes[i]` : ses numéros de route, du plus long au plus court.
 */
export function nomsTrajets(listes, routes = []) {
  const freq = new Map();
  for (const l of listes) for (const v of new Set(l)) freq.set(v, (freq.get(v) || 0) + 1);
  const bases = listes.map(l => {
    const u = [...new Set(l)];
    if (u.join(' · ').length <= NOM_MAX) return u.join(' · ');
    const rares = [...u].sort((a, b) => freq.get(a) - freq.get(b)).slice(0, 2);
    return u.filter(v => rares.includes(v)).join(' · ');
  });
  const article = r => `${/^[AEIOU]/.test(r) ? "l'" : 'la '}${r}`;
  const noms = bases.map((n, i) => {
    const jumeaux = bases.flatMap((m, j) => (j !== i && m === n ? [j] : []));
    if (n && jumeaux.every(j => j > i)) return `par ${n}`;
    const autres = new Set(jumeaux.flatMap(j => routes[j] || [])), r = (routes[i] || []).find(x => !autres.has(x));
    return n ? `par ${n}${r ? ` (${r})` : ''}` : r ? `par ${article(r)}` : '';
  });
  const vus = new Map();
  return noms.map(n => { if (!n) return n; const k = (vus.get(n) || 0) + 1; vus.set(n, k); return k > 1 ? `${n} (${k})` : n; });
}
