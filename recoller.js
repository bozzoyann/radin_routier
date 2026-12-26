// Recollage (3.36.0) : tous les trajets reçus du serveur forment un seul réseau de routes ; on y cherche les meilleurs
// enchaînements, sans une requête de plus. Un trajet long qui prend la nationale au départ, l'autoroute gratuite au
// milieu et la départementale à la fin existait souvent en morceaux, dans des trajets différents, sans être montré.
// On ne passe d'un trajet à l'autre que sur un tronçon commun, dans le même sens (ou à une ville étape) : jamais à un
// simple croisement, où le virage peut être interdit et le pont passer au-dessus.
// Fonctions pures, sans réseau ni DOM, testées sous Node (tests/recoller.test.js).
import { analyse, classe, enCampagne, DEF, K_AUTOROUTE, K_ROUTE, K_VILLE, K_CAMPAGNE, K_VILLAGE, V_MAX_ROUTE, BOUT_KM } from './cost.js';
import { dkm } from './mixtes.js';
import { TARIFS_KM } from './peages-data.js';
import { bacConnu } from './ouvrages.js';
import { autorouteSuisse } from './suisse.js';

/** Écarts en dessous desquels deux trajets entiers se valent (min, €), et temps au-delà du plus rapide (min). */
export const PAS_MIN = 0.5, PAS_EUR = 0.3, PLUS_MAX = 130;
/** Écarts en dessous desquels deux débuts de trajet se valent. Bien plus fins (3.67.0) : écartés à 30 centimes près à chaque carrefour,
 *  les petits gains d'un long trajet se perdaient un par un (jusqu'à 4,50 € au banc). */
export const FIN_MIN = 0.03, FIN_EUR = 0.02;
/** Poids du péage estimé au km : les tickets réels s'en écartent, trois fronts au lieu d'un ratissent plus large. */
export const POIDS_PEAGE = [0.8, 1, 1.25], POIDS_VRAI = [0.8, 1, 1.25];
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

/** Numérote des paires d'entiers, dans l'ordre où elles arrivent. Table à adressage ouvert : une Map à clés décimales prenait l'essentiel
 *  du temps du recollage, avec des centaines de milliers de points. */
function numeroteur() {
  let cap = 1 << 16, X = new Int32Array(cap), Y = new Int32Array(cap), N = new Int32Array(cap), n = 0;   // N : numéro + 1, 0 pour une case vide
  const place = (x, y) => {
    let h = Math.imul(x, 0x9E3779B1) ^ Math.imul(y, 0x85EBCA6B);
    h = (h ^ (h >>> 15)) & (cap - 1);
    while (N[h] && (X[h] !== x || Y[h] !== y)) h = (h + 1) & (cap - 1);
    return h;
  };
  const poser = (h, x, y, num) => { X[h] = x; Y[h] = y; N[h] = num; };
  const numero = (x, y) => {
    const h = place(x, y);
    if (N[h]) return N[h] - 1;
    poser(h, x, y, ++n);
    if (n * 2 > cap) {
      const [x0, y0, n0] = [X, Y, N];
      cap *= 2; X = new Int32Array(cap); Y = new Int32Array(cap); N = new Int32Array(cap);
      for (let i = 0; i < n0.length; i++) if (n0[i]) poser(place(x0[i], y0[i]), x0[i], y0[i], n0[i]);
    }
    return n - 1;
  };
  numero.connu = (x, y) => N[place(x, y)] - 1;   // −1 : inconnu
  return numero;
}

// Le réseau est gardé d'un recollage à l'autre (3.67.0) : la liste des trajets reçus ne fait que grandir, seuls les nouveaux s'y
// ajoutent. Avant, tout était refait à chaque fois : jusqu'à 4 s de calcul sur un long trajet, bien plus sur un téléphone.
const reseaux = new WeakMap();   // liste des trajets reçus → son réseau
const RIEN = [];
// Le bout d'un trajet tombe au milieu d'une rue, arrondi au millionième de degré : d'une réponse à l'autre, le même point change
// parfois d'un chiffre ou deux (20 cm). Les bouts se soudent donc au point connu le plus proche ; le reste du tracé est exact.
const AUTOUR = [-2, -1, 0, 1, 2].flatMap(x => [-2, -1, 0, 1, 2].map(y => [x, y])).sort((p, q) => Math.hypot(...p) - Math.hypot(...q));
/** Le réseau : arêtes orientées (deux points voisins d'un tracé), puis chaînes d'arêtes sans carrefour. */
async function reseauDe(recus, a, b, couts, pause) {
  const A = [a.lat, a.lon], B = [b.lat, b.lon], cle = JSON.stringify([A, B, couts]);
  let R = reseaux.get(recus);
  // Une autre voiture, d'autres bouts : les prix des arêtes changent, tout est repris.
  if (!R || R.cle !== cle || R.T.some((t, q) => t.pts !== recus[q]?.pts)) {
    // Arêtes en listes parallèles : temps, euros, péage, première arête suivante (−1 : aucune) ; `suivs` : les autres suivantes, aux carrefours.
    // Une manœuvre ne donne que sa moyenne : 40 km de nationale et ses dix villages au même rythme. Deux avis sur chaque arête, donc
    // deux recherches de chemins (3.67.0) : le premier reçu, et celui de la manœuvre la plus courte (`…2`, `long` : sa longueur).
    // `vrai` : le péage selon la carte des autoroutes (3.98.0) ; `reel` : il change quelque part.
    R = { cle, sommets: numeroteur(), rang: numeroteur(), min: [], eur: [], peage: [], vrai: [], min2: [], eur2: [], peage2: [], vrai2: [], reel: false, long: [], fixe: [], suiv: [], suivs: new Map(), lieux: new Map(), T: [] };
    reseaux.set(recus, R);
  }
  const { sommets, rang, min, eur, peage, vrai, min2, eur2, peage2, vrai2, long, fixe, suiv, suivs, lieux, T } = R;
  const sommet = p => sommets(Math.round(p[0] * 1e6), Math.round(p[1] * 1e6));
  const bout = p => {
    const x = Math.round(p[0] * 1e6), y = Math.round(p[1] * 1e6);
    for (const [dx, dy] of AUTOUR) { const i = sommets.connu(x + dx, y + dy); if (i >= 0) return i; }
    return sommets(x, y);
  };
  const lieu = p => {
    const k = `${p.lat.toFixed(4)},${p.lon.toFixed(4)}`;
    if (!lieux.has(k)) lieux.set(k, { arrivees: new Set(), departs: new Set() });
    return lieux.get(k);
  };
  const suivre = (x, y) => {   // l'arête y suit l'arête x
    if (suiv[x] < 0) suiv[x] = y;
    else if (suiv[x] !== y) { const l = suivs.get(x); if (!l) suivs.set(x, [y]); else if (!l.includes(y)) l.push(y); }
  };
  let t0 = performance.now();
  for (let q = T.length; q < recus.length; q++) {
    if (performance.now() - t0 > TRANCHE) { await pause(); t0 = performance.now(); }
    const { de, vers, trip, pts, at } = recus[q], man = trip.legs[0].maneuvers || [], suite = new Int32Array(pts.length).fill(-1), L = new Float64Array(pts.length);
    for (let i = 1; i < pts.length; i++) L[i] = L[i - 1] + dkm(pts[i - 1], pts[i]);
    T.push({ leg: trip.legs[0], man, pts, L, suite });
    let avant = -1;
    for (const m of man) {
      const i0 = m.begin_shape_index, i1 = m.end_shape_index, d = L[i1] - L[i0];
      if (!(i1 > i0) || !(d > 0)) continue;
      // Temps, conso, usure et péage au km de tracé, comme dans analyse et cost (sans relief ni vent).
      const c = classe(m), f = (m.length || 0) / d, t = (m.time || 0) / 60 / d, ref = m.toll ? refAutoroute(m) : null;
      const eau = c === 'bac', km = eau ? 0 : ((c === 'ville' ? couts.cville : c === 'route' ? couts.croute : couts.cauto) / 100 * couts.prix + couts.usure) * f;
      // `fixe` : un bac, une autoroute suisse. Leur prix ne se compte pas au km : des chemins sans eux sont cherchés à part (recoller).
      const milieu = pts[(i0 + i1) >> 1], ch = c === 'autoroute' && autorouteSuisse(m.street_names, milieu), evitable = eau || (ch && !couts.vignette);
      const billet = eau && !couts.rembourse ? bacConnu(milieu)?.prix(couts.jour ? new Date(couts.jour * 864e5) : new Date()) || 0 : 0;
      const auKm = eau ? billet / d : m.toll && !ch && !couts.rembourse ? (ref && TARIFS_KM[ref] ? TARIFS_KM[ref][0] : couts.peage) * f : 0;
      const vraiKm = i => {   // une section sans péage, ou une autre société que celle annoncée
        const s = at && auKm && !eau ? at[i] : null;
        return !s ? auKm : s.t === false ? 0 : TARIFS_KM[s.a] ? TARIFS_KM[s.a][0] * f : auKm;
      };
      const kBout = c === 'ville' && enCampagne(milieu) ? K_CAMPAGNE : K_VILLE;
      let u = (i0 ? sommet : bout)(pts[i0]);
      for (let i = i0; i < i1; i++) {
        const w = (i + 2 < pts.length ? sommet : bout)(pts[i + 1]);
        if (u === w) continue;
        const e = rang(u, w), neuve = e === min.length;
        if (neuve || d < long[e]) {
          const l = L[i + 1] - L[i], v = vraiKm(i);
          if (v !== auKm) R.reel = true;
          let duree = l * t * (eau ? 1 : K_AUTOROUTE);
          if (c === 'route') duree = Math.max(l * t * K_ROUTE, l * f / V_MAX_ROUTE * 60);
          if (c === 'ville') duree = l * t * (dkm(pts[i], A) < BOUT_KM * 0.8 || dkm(pts[i], B) < BOUT_KM * 0.8 ? kBout : K_VILLAGE);
          if (neuve) { min.push(duree); eur.push(l * km); peage.push(l * auKm); vrai.push(l * v); fixe.push(evitable); suiv.push(-1); }
          min2[e] = duree; eur2[e] = l * km; peage2[e] = l * auKm; vrai2[e] = l * v; long[e] = d;
        }
        suite[i] = e;
        if (avant >= 0) suivre(avant, e); else lieu(de).departs.add(e);
        avant = e; u = w;
      }
    }
    if (avant >= 0) lieu(vers).arrivees.add(avant);
  }
  await pause();
  // Aux villes étapes, on passe d'un trajet qui arrive à un trajet qui part. Refait à chaque fois, à côté du réseau gardé.
  const n = min.length, departs = lieu(a).departs, arrivees = lieu(b).arrivees, liens = new Map(), prec = new Int32Array(n), aPart = new Uint8Array(n);   // aPart : arête à plusieurs suites, ou fin d'un trajet
  const suites = x => liens.get(x) || (suiv[x] < 0 ? RIEN : suivs.has(x) ? [suiv[x], ...suivs.get(x)] : [suiv[x]]);
  for (let x = 0; x < n; x++) if (suiv[x] >= 0) prec[suiv[x]]++;
  for (const [x, l] of suivs) { aPart[x] = 1; for (const y of l) prec[y]++; }
  for (const l of lieux.values()) for (const x of l.arrivees) for (const y of l.departs) {
    const s = suites(x);
    if (!s.includes(y)) { liens.set(x, [...s, y]); aPart[x] = 1; prec[y]++; }
  }
  for (const x of arrivees) aPart[x] = 1;

  const tetes = [], estTete = new Uint8Array(n), estBout = new Uint8Array(n), tete = x => { if (!estTete[x]) { estTete[x] = 1; tetes.push(x); } };
  for (const x of departs) tete(x);
  for (const l of lieux.values()) for (const x of l.departs) tete(x);   // un trajet commence là : couture possible
  for (let x = 0; x < n; x++) { if (prec[x] !== 1) tete(x); if (aPart[x]) { const s = suites(x); if (s.length > 1 || arrivees.has(x)) for (const y of s) tete(y); } }
  const chaineDe = new Int32Array(n).fill(-1), chaines = [];
  for (const debut of tetes) {
    const c = { tete: debut, bout: debut, min: 0, eur: 0, peage: 0, vrai: 0, min2: 0, eur2: 0, peage2: 0, vrai2: 0, fixe: false, fin: false, trajets: [] };
    for (let x = debut; ;) {
      chaineDe[x] = chaines.length; c.bout = x;
      c.min += min[x]; c.eur += eur[x]; c.peage += peage[x]; c.vrai += vrai[x];
      c.min2 += min2[x]; c.eur2 += eur2[x]; c.peage2 += peage2[x]; c.vrai2 += vrai2[x]; c.fixe ||= fixe[x];
      if (arrivees.has(x)) { c.fin = true; break; }
      const s = aPart[x] ? suites(x) : null, y = s ? (s.length === 1 ? s[0] : -1) : suiv[x];
      if (y < 0 || estTete[y]) break;
      x = y;
    }
    estBout[c.bout] = 1;
    chaines.push(c);
  }
  for (const c of chaines) c.suiv = c.fin ? [] : suites(c.bout).map(x => chaineDe[x]);
  // Les trajets reçus qui parcourent chaque chaîne en entier : {q, i0, i1}.
  for (const [q, { suite }] of T.entries()) {
    for (let i = 0, deb = 0, ch = -1; i < suite.length; i++) {
      const x = suite[i];
      if (x < 0) continue;
      if (estTete[x]) { deb = i; ch = chaineDe[x]; }
      if (estBout[x] && ch === chaineDe[x] && chaines[ch].bout === x) chaines[ch].trajets.push({ q, i0: deb, i1: i + 1 });
    }
  }
  return { T, chaines, reel: R.reel, departs: [...departs].map(e => chaineDe[e]) };
}

/** Le front (temps, prix) des enchaînements de chaînes, du départ à l'arrivée : à chaque carrefour, on garde tous les
 *  débuts de trajet qu'aucun autre ne bat à la fois en temps et en prix. `court` : d'après la manœuvre la plus courte ;
 *  `sansFixe` : sans bac ni autoroute suisse ; `reel` : au vrai péage. */
function front({ chaines, departs }, poids, plusMax, court, sansFixe, reel) {
  const vus = chaines.map(() => []), file = tas(), fins = [];
  let plafond = Infinity;
  const ouvrir = (c, min, eur, av) => {
    const k = chaines[c];
    if (sansFixe && k.fixe) return;
    if (court) { min += k.min2; eur += k.eur2 + poids * (reel ? k.vrai2 : k.peage2); } else { min += k.min; eur += k.eur + poids * (reel ? k.vrai : k.peage); }
    if (min > plafond || vus[c].some(l => l.min <= min + FIN_MIN && l.eur <= eur + FIN_EUR)) return;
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
 * Les trajets de `a` à `b` à recoller à partir des trajets reçus : [{de, vers, trip, pts, at}] (`pts` : tracé décodé ; `at` : la carte, facultatif).
 * `couts` : réglages de la voiture (cost.js DEF) ; `pause` : rend la main entre deux lots, pour que l'écran réponde.
 * Renvoie des trajets analysés, au moins une couture chacun.
 */
export async function recoller(recus, a, b, { couts = DEF, poids = POIDS_PEAGE, poidsVrai = POIDS_VRAI, plusMax = PLUS_MAX, pause = async () => {} } = {}) {
  if (recus.length < 2) return [];
  const R = await reseauDe(recus, a, b, couts, pause), chemins = new Map();
  // Au péage estimé, puis au vrai : le vrai seul perdait des pistes (jusqu'à 3,70 €), les deux n'en perdent pas (3.98.0).
  const essais = couts.rembourse ? [[0]] : [...poids.map(p => [p]), ...(R.reel ? poidsVrai.map(p => [p, true]) : [])];
  for (const sansFixe of R.chaines.some(c => c.fixe) ? [false, true] : [false]) for (const [p, reel] of essais) for (const court of [false, true]) {
    await pause();
    for (const ch of front(R, p, plusMax, court, sansFixe, reel)) chemins.set(ch.join(), ch);
  }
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
