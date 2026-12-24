// Recollage (3.36.0) : tous les trajets reçus du serveur forment un seul réseau de routes ; on y cherche les meilleurs
// enchaînements, sans une requête de plus. Un trajet long qui prend la nationale au départ, l'autoroute gratuite au
// milieu et la départementale à la fin existait souvent en morceaux, dans des trajets différents, sans être montré.
// On ne passe d'un trajet à l'autre que sur un tronçon commun, dans le même sens (ou à une ville étape) : jamais à un
// simple croisement, où le virage peut être interdit et le pont passer au-dessus.
// Fonctions pures, sans réseau ni DOM, testées sous Node (tests/recoller.test.js).
import { analyse, classe, DEF, K_AUTOROUTE, K_ROUTE, K_VILLE, K_VILLAGE, V_MAX_ROUTE, BOUT_KM } from './cost.js';
import { dkm } from './mixtes.js';
import { TARIFS_KM } from './peages-data.js';

/** Écarts en dessous desquels deux débuts de trajet se valent (min, €), et temps au-delà du plus rapide (min). */
export const PAS_MIN = 0.5, PAS_EUR = 0.3, PLUS_MAX = 130;
/** Poids du péage estimé au km : les tickets réels s'en écartent, trois fronts au lieu d'un ratissent plus large. */
export const POIDS_PEAGE = [0.8, 1, 1.25];
const TRANCHE = 25;   // ms de calcul entre deux pauses, pour que l'écran réponde (3.58.0 ; avant, tous les 20 trajets : jusqu'à 0,6 s)

const refAutoroute = m => { for (const n of m.street_names || []) { const x = /^A\s?(\d+)\b/.exec(n.trim()); if (x) return 'A' + x[1]; } return null; };

/** Tas binaire : le plus petit `min` d'abord. */
function tas() {
  const t = [];
  return {
    get length() { return t.length; },
    push(l) {
      let i = t.length; t.push(l);
      while (i) { const p = (i - 1) >> 1; if (t[p].min <= t[i].min) break; [t[p], t[i]] = [t[i], t[p]]; i = p; }
    },
    pop() {
      const r = t[0], z = t.pop();
      if (t.length) {
        t[0] = z;
        for (let i = 0; ;) {
          let m = i; const g = 2 * i + 1;
          if (g < t.length && t[g].min < t[m].min) m = g;
          if (g + 1 < t.length && t[g + 1].min < t[m].min) m = g + 1;
          if (m === i) break;
          [t[m], t[i]] = [t[i], t[m]]; i = m;
        }
      }
      return r;
    }
  };
}

// Longueurs et sommets de chaque trajet reçu, gardés d'un recollage à l'autre : la liste ne fait que grandir (3.58.0).
const lus = new WeakMap();
/** Le réseau : arêtes orientées (deux points voisins d'un tracé), puis chaînes d'arêtes sans carrefour. */
async function reseauDe(recus, a, b, couts, pause) {
  const A = [a.lat, a.lon], B = [b.lat, b.lon], rang = new Map(), aretes = [], lieux = new Map();
  if (!lus.has(recus)) lus.set(recus, { sommets: new Map(), faits: [] });
  const { sommets, faits } = lus.get(recus);
  const sommet = p => {
    const k = (Math.round(p[0] * 1e6) + 9e7) * 4e8 + Math.round(p[1] * 1e6) + 2e8;
    let i = sommets.get(k);
    if (i === undefined) sommets.set(k, i = sommets.size);
    return i;
  };
  const lieu = p => {
    const k = `${p.lat.toFixed(4)},${p.lon.toFixed(4)}`;
    if (!lieux.has(k)) lieux.set(k, { arrivees: new Set(), departs: new Set() });
    return lieux.get(k);
  };
  const T = [];
  let t0 = performance.now();
  for (const [q, { de, vers, trip, pts }] of recus.entries()) {
    if (performance.now() - t0 > TRANCHE) { await pause(); t0 = performance.now(); }
    const man = trip.legs[0].maneuvers || [], suite = new Int32Array(pts.length).fill(-1);
    if (faits[q]?.pts !== pts) {
      const L = new Float64Array(pts.length);
      for (let i = 1; i < pts.length; i++) L[i] = L[i - 1] + dkm(pts[i - 1], pts[i]);
      faits[q] = { pts, L, S: Int32Array.from(pts, sommet) };
    }
    const { L, S } = faits[q];
    T.push({ leg: trip.legs[0], man, pts, L, suite });
    let avant = -1;
    for (const m of man) {
      const i0 = m.begin_shape_index, i1 = m.end_shape_index, d = L[i1] - L[i0];
      if (!(i1 > i0) || !(d > 0)) continue;
      // Temps, conso, usure et péage au km de tracé, comme dans analyse et cost (sans relief ni vent).
      const c = classe(m), f = (m.length || 0) / d, t = (m.time || 0) / 60 / d, ref = m.toll ? refAutoroute(m) : null;
      const km = ((c === 'ville' ? couts.cville : c === 'route' ? couts.croute : couts.cauto) / 100 * couts.prix + couts.usure) * f;
      const peage = m.toll && !couts.rembourse ? (ref && TARIFS_KM[ref] ? TARIFS_KM[ref][0] : couts.peage) * f : 0;
      let u = S[i0];
      for (let i = i0; i < i1; i++) {
        const w = S[i + 1];
        if (u === w) continue;
        const k = u * 4194304 + w;
        let e = rang.get(k);
        if (e === undefined) {
          const l = L[i + 1] - L[i];
          let min = l * t * K_AUTOROUTE;
          if (c === 'route') min = Math.max(l * t * K_ROUTE, l * f / V_MAX_ROUTE * 60);
          if (c === 'ville') min = l * t * (dkm(pts[i], A) < BOUT_KM * 0.8 || dkm(pts[i], B) < BOUT_KM * 0.8 ? K_VILLE : K_VILLAGE);
          rang.set(k, e = aretes.length);
          aretes.push({ min, eur: l * km, peage: l * peage, suiv: [], prec: 0 });
        }
        suite[i] = e;
        if (avant >= 0) { if (!aretes[avant].suiv.includes(e)) aretes[avant].suiv.push(e); } else lieu(de).departs.add(e);
        avant = e; u = w;
      }
    }
    if (avant >= 0) lieu(vers).arrivees.add(avant);
  }
  await pause();
  for (const l of lieux.values()) for (const x of l.arrivees) for (const y of l.departs) if (!aretes[x].suiv.includes(y)) aretes[x].suiv.push(y);
  for (const e of aretes) for (const x of e.suiv) aretes[x].prec++;

  const departs = lieu(a).departs, arrivees = lieu(b).arrivees, tetes = new Set(departs), chaineDe = new Int32Array(aretes.length).fill(-1), chaines = [];
  for (const l of lieux.values()) for (const x of l.departs) tetes.add(x);   // un trajet commence là : couture possible
  aretes.forEach((e, i) => { if (e.prec !== 1) tetes.add(i); if (e.suiv.length > 1 || arrivees.has(i)) for (const x of e.suiv) tetes.add(x); });
  for (const tete of tetes) {
    const c = { tete, bout: tete, min: 0, eur: 0, peage: 0, fin: false, trajets: [] };
    for (let x = tete; ;) {
      const e = aretes[x];
      chaineDe[x] = chaines.length; c.bout = x; c.min += e.min; c.eur += e.eur; c.peage += e.peage;
      if (arrivees.has(x)) { c.fin = true; break; }
      if (e.suiv.length !== 1 || tetes.has(e.suiv[0])) break;
      x = e.suiv[0];
    }
    chaines.push(c);
  }
  for (const c of chaines) c.suiv = c.fin ? [] : aretes[c.bout].suiv.map(x => chaineDe[x]);
  // Les trajets reçus qui parcourent chaque chaîne en entier : {q, i0, i1}.
  T.forEach((t, q) => {
    let deb = 0, ch = -1;
    t.suite.forEach((x, i) => {
      if (x < 0) return;
      const c = chaineDe[x];
      if (chaines[c].tete === x) { deb = i; ch = c; }
      if (ch === c && chaines[c].bout === x) chaines[c].trajets.push({ q, i0: deb, i1: i + 1 });
    });
  });
  return { T, chaines, departs: [...departs].map(e => chaineDe[e]) };
}

/** Le front (temps, prix) des enchaînements de chaînes, du départ à l'arrivée : à chaque carrefour, on garde tous les
 *  débuts de trajet qu'aucun autre ne bat à la fois en temps et en prix. */
function front({ chaines, departs }, poids, plusMax) {
  const vus = chaines.map(() => []), file = tas(), fins = [];
  let plafond = Infinity;
  const ouvrir = (c, min, eur, av) => {
    min += chaines[c].min; eur += chaines[c].eur + poids * chaines[c].peage;
    if (min > plafond || vus[c].some(l => l.min <= min + PAS_MIN && l.eur <= eur + PAS_EUR)) return;
    const l = { c, min, eur, av };
    vus[c].push(l); file.push(l);
  };
  for (const c of departs) ouvrir(c, 0, 0, null);
  while (file.length) {
    const l = file.pop();
    if (l.min > plafond) break;
    if (chaines[l.c].fin) { if (plafond === Infinity) plafond = l.min + plusMax; fins.push(l); continue; }
    for (const y of chaines[l.c].suiv) ouvrir(y, l.min, l.eur, l);
  }
  let mieux = Infinity;
  const out = [];
  for (const l of fins) if (l.eur < mieux - PAS_EUR) {   // du plus rapide au plus lent
    mieux = l.eur;
    const ch = [];
    for (let x = l; x; x = x.av) ch.push(x.c);
    out.push(ch.reverse());
  }
  return out;
}

/** Un enchaînement de chaînes en morceaux de trajets reçus, avec le moins de coutures possible : à chaque fois, le
 *  trajet qui va le plus loin (une manœuvre coupée en deux répartit son temps et son péage au prorata). */
function morceauxDe(chemin, chaines) {
  const out = [];
  for (let k = 0; k < chemin.length;) {
    let l = chaines[chemin[k]].trajets, n = k + 1;
    if (!l.length) return null;
    for (; n < chemin.length; n++) {
      const suite = chaines[chemin[n]].trajets, garde = [];
      for (const x of l) { const y = suite.find(z => z.q === x.q && z.i0 >= x.i1 && z.i0 - x.i1 < 3); if (y) garde.push({ q: x.q, i0: x.i0, i1: y.i1 }); }
      if (!garde.length) break;
      l = garde;
    }
    out.push(l[0]); k = n;
  }
  return out;
}

/** Les morceaux mis bout à bout, comme une réponse du serveur : le même calcul (analyse) s'applique ensuite. */
function assemblerMorceaux(morceaux, T) {
  const pts = [], maneuvers = [], elevation = [];
  let length = 0, time = 0;
  for (const { q, i0, i1 } of morceaux) {
    const { leg, man, L, pts: P } = T[q], dec = pts.length - i0;
    for (let i = i0; i <= i1; i++) pts.push(P[i]);
    for (const m of man) {
      const x0 = Math.max(m.begin_shape_index, i0), x1 = Math.min(m.end_shape_index, i1), d = L[m.end_shape_index] - L[m.begin_shape_index];
      if (!(x1 > x0) || !(d > 0)) continue;
      const f = (L[x1] - L[x0]) / d;
      length += m.length * f; time += m.time * f;
      maneuvers.push({ ...m, length: m.length * f, time: m.time * f, begin_shape_index: x0 + dec, end_shape_index: x1 + dec, sign: x0 === m.begin_shape_index ? m.sign : undefined });
    }
    const alt = leg.elevation, G = L[L.length - 1];
    if (alt && alt.length > 1) for (let i = Math.round(L[i0] / G * (alt.length - 1)), fin = Math.round(L[i1] / G * (alt.length - 1)); i < fin; i++) elevation.push(alt[i]);
  }
  return { legs: [{ pts, maneuvers, elevation, elevation_interval: T[morceaux[0].q].leg.elevation_interval }], summary: { length, time, has_toll: maneuvers.some(m => m.toll) } };
}

/**
 * Les trajets de `a` à `b` à recoller à partir des trajets reçus : [{de, vers, trip, pts}] (`pts` : tracé décodé).
 * `couts` : réglages de la voiture (cost.js DEF) ; `pause` : rend la main entre deux lots, pour que l'écran réponde.
 * Renvoie des trajets analysés, au moins une couture chacun.
 */
export async function recoller(recus, a, b, { couts = DEF, poids = POIDS_PEAGE, plusMax = PLUS_MAX, pause = async () => {} } = {}) {
  if (recus.length < 2) return [];
  const R = await reseauDe(recus, a, b, couts, pause), chemins = new Map();
  for (const p of couts.rembourse ? [0] : poids) { await pause(); for (const ch of front(R, p, plusMax)) chemins.set(ch.join(), ch); }
  await pause();
  const out = [], vus = new Set();
  for (const ch of chemins.values()) {
    const m = morceauxDe(ch, R.chaines);
    if (!m || m.length < 2) continue;   // d'un seul tenant : déjà trouvé
    const cle = m.map(x => `${x.q}:${x.i0}-${x.i1}`).join();
    if (vus.has(cle)) continue;
    vus.add(cle);
    const n = new Set(m.map(x => x.q)).size;
    out.push({ ...analyse(assemblerMorceaux(m, R.T)), mixte: { texte: `Mélange de ${n} itinéraires, trouvé par l'appli` }, explore: true, coutures: m.length - 1 });
  }
  return out;
}
