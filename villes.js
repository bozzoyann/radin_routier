// Villes repères traversées par un trajet (« par Le Mans · Laval »), sans requête réseau.
import { VILLES } from './villes-data.js';
import { dkm, cumul, plusProche, reechantillonne } from './mixtes.js';

/** Tracé rééchantillonné tous les 2 km et km cumulés à chacun de ses points. */
function suivi(pts) {
  const R = reechantillonne(pts, 2);
  return { R, cum: cumul(R) };
}

/** Distance du point `v` au tracé `R` (km) et position de son point le plus proche, en km depuis le départ. */
function projette(v, R, cum) {
  const [d, j] = plusProche(R, 0, R.length - 1, v);
  return { best: d, at: d === Infinity ? 0 : cum[j] + Math.sqrt(Math.max(0, dkm(R[j], v) ** 2 - d * d)) };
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

/**
 * Villes à l'écart de toutes les routes trouvées (3.47.0) : le serveur n'y passe jamais de lui-même, et la bonne nationale est
 * parfois là. À `loin` km au moins de tout tracé, sans allonger le vol d'oiseau de `a` à `b` de plus de `ratio`, espacées ;
 * les plus directes d'abord. `routes` : trajets analysés ; `a`, `b` : {lat, lon} ; `evite` : villes déjà choisies, espacées des
 * nouvelles. Renvoie [{nom, lat, lon}].
 */
export function villesEcart(routes, a, b, { n = 6, loin = 15, ratio = 1.25, espace = 35, bout = 25, popMin = 15000, evite = [], villes = VILLES } = {}) {
  const A = [a.lat, a.lon], B = [b.lat, b.lon], direct = dkm(A, B), out = [];
  const pts = routes.flatMap(r => r.pts.filter((_, i) => i % 25 === 0));   // un point sur 25 : quelques km d'écart, assez pour 15 km
  const candidates = villes.filter(v => (v[3] ?? Infinity) >= popMin).map(([nom, lat, lon]) => ({ nom, lat, lon, p: [lat, lon] }))
    .map(v => ({ ...v, da: dkm(A, v.p), db: dkm(v.p, B) })).filter(v => v.da > bout && v.db > bout && v.da + v.db <= ratio * direct)
    .sort((x, y) => x.da + x.db - y.da - y.db);
  for (const v of candidates) {
    if (out.length >= n) break;
    if ([...evite, ...out].some(o => dkm([o.lat, o.lon], v.p) < espace) || pts.some(q => Math.abs(q[0] - v.lat) < 0.3 && dkm(q, v.p) < loin)) continue;
    out.push(v);
  }
  return out.map(({ nom, lat, lon }) => ({ nom, lat, lon }));
}

/** Écart (km) au-delà duquel un trajet « ne passe pas » par une ville qu'un autre traverse : l'autoroute qui longe Tulle à
 *  8 km ne vaut pas la nationale qui passe dedans. */
const A_COTE = 3;
/** Les villes proches du tracé, avec leur distance : la matière de villesDistinctives, à calculer une fois par tracé. */
export function villesProches(pts, { rayon = 5, marge = 15, villes = VILLES } = {}) {
  if (pts.length < 2) return { L: 0, villes: new Map() };
  const { R, cum } = suivi(pts), A = pts[0], B = pts.at(-1), loin = rayon + A_COTE, out = new Map();
  let la0 = 90, la1 = -90, lo0 = 180, lo1 = -180;
  for (const [la, lo] of R) { la0 = Math.min(la0, la); la1 = Math.max(la1, la); lo0 = Math.min(lo0, lo); lo1 = Math.max(lo1, lo); }
  for (const [nom, la, lo, pop] of villes) {
    if (la < la0 - 0.1 || la > la1 + 0.1 || lo < lo0 - 0.15 || lo > lo1 + 0.15) continue;
    const v = [la, lo];
    if (dkm(v, A) < marge || dkm(v, B) < marge) continue;
    const { best, at } = projette(v, R, cum);
    if (best <= loin) out.set(nom, { nom, pop, at, d: best, dedans: best <= rayon });
  }
  return { L: cum.at(-1), villes: out };
}

/**
 * Les villes qui distinguent chaque trajet des autres (3.38.0, demande de l'auteur : cinq trajets de suite disaient
 * « Clermont-Ferrand · Brive-la-Gaillarde · Libourne »). Pour chacun, jusqu'à `max` villes traversées, une à une : celle qui
 * écarte le plus d'autres trajets encore confondus, à avantage égal la plus grande ; puis les plus grandes, réparties, s'il
 * reste de la place. Dans l'ordre du parcours. `proches[i]` : villesProches du trajet i.
 */
export function villesDistinctives(proches, { max = 3 } = {}) {
  return proches.map((x, i) => {
    const miennes = [...x.villes.values()].filter(v => v.dedans), prises = [];
    const libre = (v, part) => prises.every(p => Math.abs(p.at - v.at) >= part * x.L);
    let confondus = proches.filter((_, j) => j !== i);
    const passe = (o, v) => { const w = o.villes.get(v.nom); return !!w && w.d <= v.d + A_COTE; };
    while (prises.length < max && confondus.length) {
      let best = null, note = 0;
      for (const v of miennes) {
        if (prises.includes(v) || !libre(v, 0.1)) continue;
        const n = confondus.filter(o => !passe(o, v)).length * Math.log10(v.pop);
        if (n > note) { note = n; best = v; }
      }
      if (!best) break;
      prises.push(best); confondus = confondus.filter(o => passe(o, best));
    }
    for (const v of miennes.sort((a, b) => b.pop - a.pop)) if (prises.length < max && !prises.includes(v) && libre(v, 0.25)) prises.push(v);
    return prises.sort((a, b) => a.at - b.at).map(v => v.nom);
  });
}

/**
 * Les routes à montrer sur chaque trajet (3.38.0). Aux mêmes villes, seule la route change (« A89, D2089 » ou « A89, D1089 »
 * le long de la même autoroute) : la principale d'abord, puis celles qui écartent les trajets de mêmes villes, puis les plus
 * longues, trois au moins, `max` au plus. `liste[i]` : {refs (de la principale à la moindre), refsKm, villes (montrées)}.
 */
export function routesDistinctives(liste, { max = 4, min = 3 } = {}) {
  const cle = x => (x.villes || []).join('|'), km = (x, r) => x.refsKm?.[r] || 0;
  return liste.map((x, i) => {
    const prises = x.refs.slice(0, 1);
    let confondus = liste.filter((o, j) => j !== i && cle(o) === cle(x));
    const passe = (o, r) => km(o, r) >= km(x, r) / 2;   // l'autre la prend aussi, sur une bonne part
    while (prises.length < max && confondus.length) {
      let best = null, note = 0;
      for (const r of x.refs) {
        const n = prises.includes(r) ? 0 : confondus.filter(o => !passe(o, r)).length;
        if (n > note) { note = n; best = r; }
      }
      if (!best) break;
      prises.push(best); confondus = confondus.filter(o => passe(o, best));
    }
    for (const r of x.refs) if (prises.length < min && !prises.includes(r)) prises.push(r);
    return x.refs.filter(r => prises.includes(r));
  });
}

/** Longueur au-delà de laquelle un nom ne tient plus sur une ligne de téléphone : deux villes au lieu de trois. */
const NOM_MAX = 36;
/**
 * Noms des trajets montrés, par leurs villes dans l'ordre du parcours : « par Albi · Mende · Saint-Étienne » (3.35.0 :
 * avant, la seule ville ou route qui faisait la différence, « par l'A7 » pour une route qui passe par Albi et Mende).
 * Trop long : les deux villes les moins communes aux autres trajets. Mêmes villes : le premier garde ce nom, les suivants
 * prennent aussi la route qui fait la différence, la plus longue d'abord (« par Albi (A75) ») ; mêmes routes aussi : un
 * numéro. Sans ville repère : la route propre au trajet, sinon sa plus longue (3.67.0 : « Trajet 2 » ne disait rien).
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
    if (n) return `par ${n}${r ? ` (${r})` : ''}`;
    const route = r || routes[i]?.[0]; return route ? `par ${article(route)}` : '';
  });
  const vus = new Map();
  return noms.map(n => { if (!n) return n; const k = (vus.get(n) || 0) + 1; vus.set(n, k); return k > 1 ? `${n} (${k})` : n; });
}
