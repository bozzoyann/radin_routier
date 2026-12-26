// Modèle de coût : fonctions pures, sans DOM, testées sous Node (tests/cost.test.js).
import { TARIFS_KM } from './peages-data.js';
import { dkm, cumul, capDeg, plusProche } from './mixtes.js';
import { autorouteSuisse } from './suisse.js';
import { prixFixes } from './ouvrages.js';
import { VILLES } from './villes-data.js';

/** Valeurs par défaut du profil et des critères (voir docs/BRIEF.md). */
export const DEF = {prix: 1.95, usure: 0.085, cville: 7.5, croute: 5.5, cauto: 6.5, peage: 0.09, ik: 0.665};

/** Unités affichées (v1.58.0, décision du 9 décembre 2026) : usure et péage en €/100 km, comme la conso ; les IK restent
 *  en €/km (barème officiel). Le calcul garde tout en €/km : seuls les champs convertissent, à l'écriture et à la lecture. */
export const PAR_100 = { usure: 100, peage: 100 };
export const versChamp = (k, v) => PAR_100[k] ? Math.round(v * PAR_100[k] * 100) / 100 : v;   // 0,085 €/km → 8,5
export const depuisChamp = (k, v) => PAR_100[k] ? v / PAR_100[k] : v;                          // 8,5 → 0,085 €/km

/** Indemnités kilométriques par défaut : 6 CV, 0,665 €/km (barème fiscal 2026, gelé depuis 2023, jusqu'à 5 000 km par an ; 5 CV : 0,636). */

/** Sous ce seuil de vitesse moyenne (km/h), une manœuvre hors autoroute compte comme « ville ». */
export const SEUIL_VILLE = 50;

/** Encode [[lat, lon], …] en polyline (précision 6), l'inverse de decode : pour renvoyer un tracé au serveur. */
export function encode(pts, prec = 6) {
  const f = Math.pow(10, prec);
  let out = '', plat = 0, plon = 0;
  const num = v => { let n = v < 0 ? ~(v << 1) : v << 1; while (n >= 0x20) { out += String.fromCharCode((0x20 | (n & 0x1f)) + 63); n >>= 5; } out += String.fromCharCode(n + 63); };
  for (const [la, lo] of pts) { const a = Math.round(la * f), b = Math.round(lo * f); num(a - plat); num(b - plon); plat = a; plon = b; }
  return out;
}

/** Décode une polyline encodée (Valhalla : précision 6). Renvoie [[lat, lon], …]. */
export function decode(str, prec = 6) {
  let i = 0, lat = 0, lon = 0;
  const out = [], f = Math.pow(10, prec);
  while (i < str.length) {
    for (const k of [0, 1]) {
      let b, s = 0, r = 0;
      do { b = str.charCodeAt(i++) - 63; r |= (b & 0x1f) << s; s += 5; } while (b >= 0x20);
      const d = (r & 1) ? ~(r >> 1) : (r >> 1);
      if (k === 0) lat += d; else lon += d;
    }
    out.push([lat / f, lon / f]);
  }
  return out;
}

// Numéros de route lus dans un nom de rue : « A 75 » → 'A75', « D 960a » → 'D960a' ; null pour une rue sans numéro.
// « M 6 » : une route de métropole (Lyon, Nice, Toulouse…), souvent une ancienne autoroute ou départementale (3.65.1).
const numRoute = n => { const x = /^([ANMD])\s?(\d+[a-z]?)\b/i.exec(n.trim()); return x ? x[1].toUpperCase() + x[2] : null; };
export const numAutoroute = n => { const x = /^A\s?(\d+)\b/.exec(n.trim()); return x ? 'A' + x[1] : null; };
const estAutoroute = m => !!m.highway || (m.street_names || []).some(n => /^A\s?\d/.test(n.trim()));   // A6b comprise

/**
 * Correction des temps de Valhalla (serveur FOSSGIS), recalée le 4 décembre 2026 sur 24 comparaisons avec Waze et
 * Google Maps en circulation normale, mêmes départs et arrivées (plaine, voies express, départementales, villages,
 * Massif central, Alpes, long trajet par l'A10) : Valhalla est trop lent sur autoroute (× 0,90) et sur la route ouverte
 * (× 0,82), mais sans dépasser 110 km/h de moyenne sur la route : sinon les voies express 2×2 (N10, N141…) devenaient
 * plus rapides que l'autoroute, et le trajet le plus rapide n'était plus celui de Google.
 * Les passages lents (moins de 50 km/h bruts) se traitent selon leur place dans le trajet :
 *  - dans les 10 premiers et les 10 derniers km (sortie et arrivée en ville : feux, carrefours), Valhalla est un peu
 *    trop rapide (× 1,20) ;
 *  - en cours de route (traversées de villages, ronds-points), il est bien trop lent (× 0,60).
 * Une trace GPS rejouée (décembre 2026) a montré que hors ville l'appli tombait juste, et que l'erreur venait des deux
 * bouts : d'où cette séparation. Écart moyen sur un trajet laissé hors du calage : 6,8 %, contre 8,7 % avec le réglage
 * précédent (une seule correction des villes, × 1,18) et 12,8 % sans correction ; pire écart : 19 % au lieu de 35 %.
 * La route est passée de × 0,74 à × 0,82 en 3.49.0, d'après les durées de TomTom sur nos propres tracés (33 trajets) : la
 * route était comptée trop rapide, et les détours annoncés sans clé étaient trop courts de 13 min en moyenne en Équilibré.
 * Petites routes (3.94.0) : dans les 10 km des bouts, une départementale lente passait pour une sortie de ville (× 1,20) : 88 min
 * annoncées pour 53. Loin d'une ville, × 0,72. Mesuré sur 59 tracés, contre TomTom en trafic habituel et 14 relevés de Waze et Google
 * Maps, chacun jugé hors du calage : campagne 25 → 7 % d'écart, abords des villes 17 → 13 %, relevés 7,4 → 7,8 %.
 */
export const K_AUTOROUTE = 0.90, K_ROUTE = 0.82, K_VILLE = 1.20, K_VILLAGE = 0.60, V_MAX_ROUTE = 110, BOUT_KM = 10;
export const K_CAMPAGNE = 0.72, RAYON_VILLE = 0.02;   // rayon d'une ville : 0,02 × √habitants km (3 km pour 25 000, 9,6 pour Rennes, 29 pour Paris)
// Villes étrangères près de la frontière, absentes de VILLES : [lat, lon, habitants].
const VOISINES = [[46.204, 6.143, 203000], [46.52, 6.633, 140000], [47.558, 7.588, 173000], [47.995, 7.85, 236000], [49.234, 6.997, 181000], [49.612, 6.13, 133000],
  [50.411, 4.444, 203000], [50.454, 3.952, 96000], [50.606, 3.388, 68000], [50.828, 3.265, 79000], [43.318, -1.981, 188000], [43.339, -1.789, 62000], [43.738, 7.424, 38000]];
const URBAINES = [...VILLES.map(([, lat, lon, n]) => [lat, lon, n]), ...VOISINES].map(([lat, lon, n]) => [lat, lon, RAYON_VILLE * Math.sqrt(n)]);
/** Loin de toute ville, en France (une ville de la liste à moins de 30 km) ? Ailleurs, on ne sait pas : non. */
export function enCampagne(p) {
  let france = false;
  if (p) for (const [lat, lon, rayon] of URBAINES) {
    if (Math.abs(lat - p[0]) > 0.27) continue;
    const d = dkm([lat, lon], p);
    if (d <= rayon) return false;
    if (d < 30) france = true;
  }
  return france;
}

/**
 * Jumeau « à 110 » : le même trajet, régulateur à 110 km/h sur l'autoroute au lieu de 130. Mesures de décembre 2026
 * (aller à 110 et retour à 130 sur un long trajet par l'A10, mêmes péages) : 16 min de plus à 110 pour environ 200 km
 * d'autoroute, soit le rapport 130/110 des vitesses ; consommation réelle, sans vent et à 10 °C, de 6,1 L/100 à 110
 * contre 7,6 à 130, soit −20 %. Une portion d'autoroute compte comme roulée à 130 quand sa moyenne corrigée atteint
 * V_MOY_130 (120 km/h, l'allure moyenne du modèle sur autoroute à 130) ; à 110 km/h de moyenne ou moins (autoroute
 * limitée à 110, ralentissements), rien ne change ; entre les deux, en proportion (part130).
 * Un jumeau n'existe que si l'autoroute ralentie fait au moins MIN_KM_110 km. Sur la carte, un panneau 110 tous les
 * PAS_PANNEAU km d'autoroute ralentie.
 */
export const V_110 = 110, V_130 = 130, V_MOY_130 = 120, CONSO_110 = 0.80, MIN_KM_110 = 30, PAS_PANNEAU = 80;
export const part130 = v => Math.min(1, Math.max(0, (v - V_110) / (V_MOY_130 - V_110)));

/**
 * Attributs de chaque segment du tracé `pts` (segment i : de pts[i] à pts[i + 1]), d'après la réponse du serveur à
 * trace_attributes (attributs edge.speed_limit, edge.toll, edge.names, edge.length et matched.edge_index) :
 * v : limitation en km/h (0 si inconnue) ; t : payant (true, false, ou null si le point n'est rattaché à aucune
 * arête) ; a : numéro d'autoroute de l'arête (« A 14 » → 'A14', null sinon) ; n : son numéro, autoroute ou non (« N 10 » → 'N10').
 */
const feu = x => !!(x.traffic_signal || (x.end_node && x.end_node.traffic_signal));
export function segmentsTrace(rep, pts) {
  const e = rep.edges || [], mp = rep.matched_points || [];
  let arete = i => e[mp[i]?.edge_index];
  if (!mp.length && e.length) {
    // Tracé suivi arête par arête (le cas normal : c'est un tracé du serveur) : la réponse ne rattache pas les points.
    // Les arêtes se suivent dans l'ordre du tracé : chaque segment prend l'arête où tombe son milieu, les longueurs
    // des arêtes (edge.length) étant recalées sur celle du tracé.
    const cum = cumul(pts);
    const L = e.reduce((t, x) => t + (x.length || 0), 0), f = L > 0 ? cum.at(-1) / L : 0;
    let k = 0, fin = (e[0].length || 0) * f;
    arete = i => {
      const m = (cum[i] + cum[i + 1]) / 2;
      while (k < e.length - 1 && m > fin) { if (feu(e[k])) feuPasse[i] = true; fin += (e[++k].length || 0) * f; }
      return f > 0 ? e[k] : undefined;
    };
  }
  const feuPasse = [];   // feu au bout d'une arête finie avant le milieu du segment i (arêtes plus courtes que les segments)
  const ar = pts.slice(0, -1).map((_, i) => arete(i));
  return ar.map((x, i) => {
    if (!x) return { v: 0, t: null, a: null, n: null };
    const l = x.speed_limit;
    const o = { v: l > 0 && l < 200 ? l : 0, t: typeof x.toll === 'boolean' ? x.toll : null, a: (x.names || []).map(numAutoroute).find(Boolean) || null, n: refDe({ street_names: x.names }) };
    // Feu au bout de l'arête : porté par son dernier segment. Rond-point : chaque segment de l'anneau (4.0 bêta).
    if (feu(x) && ar[i + 1] !== x) o.f = true;
    if (feuPasse[i + 1]) o.f = true;
    if (x.roundabout) o.g = true;
    return o;
  });
}

/** Longueurs (km) des segments d'un morceau du tracé (indices i0 à i1) et leur somme. */
function longueurs(pts, { i0, i1 }) {
  const d = [];
  for (let i = i0; i < i1; i++) d.push(dkm(pts[i], pts[i + 1]));
  return { d, D: d.reduce((x, y) => x + y, 0) };
}

/**
 * Trajet quotidien (4.0 bêta) : ville ou route d'après les limitations réelles, et arrêts (feux, ronds-points).
 * Valhalla compte en ville toute portion lente selon lui, même une voie rapide limitée à 70 (20 km/h supposés sur
 * une route principale urbaine, décembre 2026). Ici, chaque segment d'une manœuvre hors autoroute est classé par sa
 * limitation : V_ROUTE_MIN km/h ou plus → route, moins → ville ; inconnue : la manœuvre décide (classe).
 * Arrêts : feux (deux feux à moins de ECART_FEUX km comptent pour un carrefour : une route à deux chaussées en porte
 * deux) et ronds-points (une entrée par anneau parcouru). `seg(i)` : attributs du segment i (segmentsTrace) ou
 * undefined. Renvoie {villeKm, routeKm, feux, ronds} ; les km sont recalés sur ceux de l'analyse.
 */
export const V_ROUTE_MIN = 70, ECART_FEUX = 0.08;
export function villeLimites(r, seg) {
  let ville = 0, route = 0, feux = 0, ronds = 0, dFeu = Infinity, anneau = false;
  for (const m of r.rv || []) {
    const { d, D } = longueurs(r.pts, m);
    if (!(D > 0)) { if (m.c === 'ville') ville += m.L; else route += m.L; continue; }
    d.forEach((x, k) => {
      const s = seg(m.i0 + k), L = x * m.L / D, v = s ? s.v : 0;
      if (v >= V_ROUTE_MIN || (!v && m.c === 'route')) route += L; else ville += L;
      dFeu += x;
      if (s && s.f) { if (dFeu > ECART_FEUX) feux++; dFeu = 0; }
      if (s && s.g && !anneau) ronds++;
      anneau = !!(s && s.g);
    });
  }
  const T = ville + route, f = T > 0 ? (r.villeKm + r.routeKm) / T : 0;
  return { villeKm: ville * f, routeKm: route * f, feux, ronds };
}

/**
 * Le serveur refuse un tracé de plus de 200 km (trace_attributes, « max distance limit », décembre 2026) : on le
 * découpe en morceaux d'au plus TRACE_MAX_KM km (à vol d'oiseau entre points voisins, donc la longueur du tracé).
 * Renvoie des couples [premier point, dernier point] ; deux morceaux voisins partagent un point.
 */
export const TRACE_MAX_KM = 180;
export function decoupe(pts, maxKm = TRACE_MAX_KM) {
  const out = [];
  let i0 = 0, d = 0;
  for (let i = 1; i < pts.length; i++) {
    const x = dkm(pts[i - 1], pts[i]);
    if (d + x > maxKm && i - 1 > i0) { out.push([i0, i - 1]); i0 = i - 1; d = 0; }
    d += x;
  }
  if (pts.length > 1) out.push([i0, pts.length - 1]);
  return out;
}

/**
 * Vrais kilomètres payants. analyse repère le péage par manœuvre : une manœuvre qui contient un bout payant compte
 * en entier (110 km payants au lieu de 56 sur un trajet de 135 km par l'A13, décembre 2026). Ici, seuls les segments
 * dont l'arête est payante restent, regroupés en tronçons ; chaque tronçon prend le numéro d'autoroute de ses arêtes
 * (une manœuvre « N 1014 » roule en fait sur l'A14), à défaut celui de la manœuvre. `seg(i)` : attributs du segment i
 * (segmentsTrace) ou undefined ; segment inconnu : la manœuvre décide, comme avant. Les km d'un tronçon de manœuvre
 * sont répartis entre ses segments au prorata de leur longueur. Renvoie {peages, tollKm}.
 */
export function peagesExacts(r, seg) {
  const peages = [];
  let cur = null;
  for (const p of r.peages || []) {
    const { d, D } = longueurs(r.pts, p);
    if (!(D > 0)) { peages.push(cur = { ...p }); continue; }
    d.forEach((x, k) => {
      const i = p.i0 + k, s = seg(i);
      if (s && s.t === false) { cur = null; return; }
      const ref = (s && s.a) || p.ref, L = x * p.km / D;
      if (cur && cur.i1 === i && cur.ref === ref) { cur.km += L; cur.i1 = i + 1; }
      else peages.push(cur = { km: L, i0: i, i1: i + 1, ref });
    });
  }
  return { peages, tollKm: peages.reduce((t, p) => t + p.km, 0) };
}

/**
 * Jumeau « à 110 » d'après les limitations de vitesse réelles (OpenStreetMap, lues par le serveur d'itinéraires) :
 * sur l'autoroute, chaque segment limité à 130 est ralenti à 110 : temps + km × (1/110 − 1/130) (environ 8,4 min
 * pour 100 km : la mesure donnait 16 min pour 200 km), conso −20 % ; limité à 110 ou moins : rien ; limitation
 * inconnue : l'estimation par la vitesse moyenne (part130), comme dans analyse. Le serveur compte les autoroutes à
 * 130 bien trop lentement (100 km/h brut sur l'A13), d'où l'erreur de l'estimation seule (décembre 2026).
 * `limite(i)` : limitation du segment i du tracé (0 si inconnue). Renvoie un nouvel a110 {s, km, eco, p}.
 */
export function a110Limites(r, limite) {
  const a = { s: 0, km: 0, eco: 0, p: [] };
  let prochain = PAS_PANNEAU / 2;
  for (const h of r.hw || []) {
    const { d, D } = longueurs(r.pts, h), estime = h.tc > 0 ? part130(h.L / h.tc * 3600) : 0;
    if (!(D > 0)) {   // manœuvre sans segment de tracé : estimation sur la manœuvre entière, sans panneau
      if (estime > 0) { a.s += h.tc * (V_130 / V_110 - 1) * estime; a.km += h.L; a.eco += h.L * (1 - CONSO_110) * estime; }
      continue;
    }
    d.forEach((x, k) => {
      const L = x * h.L / D, lim = limite(h.i0 + k);
      const p = lim > 0 ? Math.min(1, Math.max(0, (lim - V_110) / (V_130 - V_110))) : estime;
      if (p <= 0) return;
      a.s += lim > 0 ? L * p * (1 / V_110 - 1 / V_130) * 3600 : h.tc * (L / h.L) * (V_130 / V_110 - 1) * p;
      a.km += L; a.eco += L * (1 - CONSO_110) * p;
      if ((prochain -= L) <= 0) { a.p.push(r.pts[h.i0 + k]); prochain += PAS_PANNEAU; }
    });
  }
  return a;
}

/** Le jumeau « à 110 » d'un trajet analysé (même tracé, même péage, temps et conso de l'autoroute revus), ou null. */
export function jumeau110(r) {
  const a = r.a110;
  if (!a || a.km < MIN_KM_110 || a.s < 60) return null;
  const { id, j110, passage, vent, ventVu, ...base } = r;   // vent : refait pour le jumeau, à 110 sur l'autoroute
  return { ...base, min: r.min + a.s / 60, jumeau: true, src: r };
}

/** Classe une manœuvre (temps brut de Valhalla) : 'bac' (moteur coupé), 'autoroute', 'ville' (moins de 50 km/h) ou 'route'. */
export function classe(m) {
  if (m.ferry || m.type === 28) return 'bac';   // (3.67.2 : avant, 250 km de mer coûtaient du carburant et de l'usure)
  if (estAutoroute(m)) return 'autoroute';
  const L = m.length || 0, t = m.time || 0;
  const vitesse = t > 0 ? L / (t / 3600) : Infinity;
  return vitesse < SEUIL_VILLE ? 'ville' : 'route';
}

/** Le nom d'une traversée : « Nice - Ajaccio » plutôt que « Dover (UK) », quand il y en a plusieurs. */
const nomBac = m => (m.street_names || []).find(n => /\s[-–]\s/.test(n)) || (m.street_names || [])[0] || 'Bac';

/** Km parcourus sur chaque numéro de route A, N, M et D (A81, N157, M6, D924… ; les numéros européens E sont ignorés). */
export function refsKm(man) {
  const km = {};
  for (const m of man) {
    const L = m.length || 0;
    for (const k of (m.street_names || []).map(numRoute)) if (k) km[k] = (km[k] || 0) + L;
  }
  return km;
}
/** Les numéros parcourus sur au moins `minKm` km, par longueur décroissante (les pastilles des trajets). */
export const classerRefs = (km, minKm = 5, max = 6) => Object.entries(km).filter(([, k]) => k >= minKm).sort((a, b) => b[1] - a[1]).slice(0, max).map(([k]) => k);
export const refsOf = (man, minKm = 5, max = 6) => classerRefs(refsKm(man), minKm, max);

/**
 * Numéros d'autoroute corrigés par les arêtes lues (trace_attributes, segmentsTrace) : le serveur nomme parfois toute
 * une manœuvre d'après sa première rue (« N 1014 » : 39 km, dont 16 sur l'A14 et 20 sur l'A13). Chaque tronçon est
 * découpé en morceaux contigus selon l'autoroute de ses arêtes (segment inconnu ou sans autoroute : le morceau d'avant ;
 * au début : le numéro du tronçon) ; un morceau de moins de REF_MIN_KM rejoint son voisin. Les km passent aux numéros
 * réels pour les pastilles. Des arêtes lues hors autoroute sur REF_HORS_KM au moins rendent la suite à la route ordinaire
 * (3.62.1 : l'autoroute s'arrêtait sinon 50 km trop loin), sous le numéro que portent ses arêtes sur plus de la moitié de sa
 * longueur (3.64.2 : une autoroute que prolonge une nationale). `seg(i)` : segment i du tracé ({a, n, v, t}) ou undefined.
 * Renvoie {troncons, refs, refsKm}, les mêmes objets si rien ne bouge.
 */
export const REF_MIN_KM = 1, REF_HORS_KM = 5;
export function refsExactes(r, seg) {
  const km = { ...(r.refsKm || {}) };
  let change = false;
  const troncons = [];
  for (const t of r.troncons || []) {
    if (t.bac) { troncons.push(t); continue; }
    let m = [], L = 0;
    for (let i = t.i0; i < t.i1; i++) {
      const d = dkm(r.pts[i], r.pts[i + 1]), s = seg(i) || {}, a = s.a || null, der = m.at(-1);
      const hors = !a && (s.v > 0 || typeof s.t === 'boolean');   // arête lue, et ce n'est pas une autoroute
      L += d;
      if (der && (a ? a === der.ref : !hors || der.hors)) { der.d += d; der.i1 = i + 1; }
      else m.push({ ref: a || (hors && /^A/.test(t.ref || '') ? null : t.ref), d, i0: i, i1: i + 1, hors, nums: {} });
      if (hors && s.n) m.at(-1).nums[s.n] = (m.at(-1).nums[s.n] || 0) + d;
    }
    // Hors autoroute, mais trop court (une aire, un pont sans numéro) : le morceau d'avant continue.
    const joindre = (der, x) => { der.d += x.d; der.i1 = x.i1; if (!der.ref && x.hors) { der.hors = true; for (const [n, d] of Object.entries(x.nums)) der.nums[n] = (der.nums[n] || 0) + d; } };   // sans numéro : ceux des arêtes comptent ensemble (3.79.0)
    m = m.reduce((o, x) => { const der = o.at(-1); if (der && (x.hors && x.d < REF_HORS_KM || der.ref === x.ref)) joindre(der, x); else o.push(x); return o; }, []);
    // Petits morceaux, du plus petit au plus grand : dans le plus grand de leurs voisins ; puis voisins de même numéro réunis.
    while (m.length > 1) {
      let k = -1;
      m.forEach((x, q) => { if (x.d < REF_MIN_KM && (k < 0 || x.d < m[k].d)) k = q; });
      if (k < 0) break;
      const g = m[k - 1], dr = m[k + 1], v = !g ? dr : !dr ? g : g.d >= dr.d ? g : dr;
      v.d += m[k].d; v.i0 = Math.min(v.i0, m[k].i0); v.i1 = Math.max(v.i1, m[k].i1); m.splice(k, 1);
    }
    m = m.reduce((o, x) => { const der = o.at(-1); if (der && der.ref === x.ref) joindre(der, x); else o.push(x); return o; }, []);
    for (const x of m) if (x.hors && !x.ref) x.ref = Object.entries(x.nums).find(([, k]) => k * 2 > x.d)?.[0] || null;
    if (m.length <= 1 && (!m.length || m[0].ref === t.ref && !(m[0].hors && t.auto))) { troncons.push(t); continue; }
    change = true;
    m.forEach((x, k) => {
      const kmx = L > 0 ? t.km * x.d / L : 0;
      if (x.ref !== t.ref) {
        if (t.ref && km[t.ref] != null) km[t.ref] = Math.max(0, km[t.ref] - kmx);
        if (x.ref) km[x.ref] = (km[x.ref] || 0) + kmx;
      }
      troncons.push({ ...t, ref: x.ref, km: kmx, i0: k ? x.i0 : t.i0, i1: k === m.length - 1 ? t.i1 : x.i1,
        auto: x.hors ? false : x.ref === t.ref ? t.auto : /^A/.test(x.ref || ''), vers: k ? null : t.vers, sortie: k === m.length - 1 ? t.sortie : null });
    });
  }
  return change ? { troncons, refs: classerRefs(km), refsKm: km } : { troncons: r.troncons, refs: r.refs, refsKm: r.refsKm };
}

/** Numéro de route d'une manœuvre (« A 89 » → A89), autoroute d'abord, puis nationale, métropolitaine, départementale ;
 *  null pour une rue ou une bretelle sans numéro. */
export function refDe(m) {
  const refs = (m.street_names || []).map(numRoute).filter(Boolean);
  return ['A', 'N', 'M', 'D'].map(l => refs.find(r => r[0] === l)).find(Boolean) || null;
}

// Textes utiles d'un panneau, numéros de route resserrés (« A 75 » → A75). Les mentions qui ne nomment aucun
// lieu (« Toutes directions », « Centre-ville », « Gare »…) sont sautées : « D960 → Toutes Directions » n'apprend rien.
const GENERIQUE = /^(toutes|autres) directions?$|^centre([ -]ville)?$|^gare( sncf)?$|^h[ôo]pital$|^(z\.? ?(ac|[aic])\.?|zone (industrielle|artisanale|commerciale|d'activit[ée]s?))( .*)?$/i;
const textes = l => (l || []).map(e => (e.text || '').trim().replace(/^([ANMD]) (\d)/, '$1$2')).filter(s => s && !GENERIQUE.test(s));
/** Le premier texte utile (numéro de sortie, route). */
export const texteSigne = l => textes(l)[0] || null;
/** Tous les lieux du panneau, dans l'ordre : « Lavaur | Albi | Castres ». Le bon se choisit avec le trajet (etapes.js nomsPanneau, 3.67.1). */
export const lieuxSigne = l => textes(l).join(' | ') || null;

// Numéro européen (« E 60 » → E60), pour une route que la carte ne nomme pas autrement (feuille de route, 3.61.0).
const euro = m => (m.street_names || []).map(n => /^E\s?(\d+)$/.exec(n.trim())).filter(Boolean).map(x => `E${x[1]}`)[0] || null;

/**
 * Découpe les manœuvres en tronçons par numéro de route, dans l'ordre du trajet :
 * [{ref, km, i0, i1, auto, vers, sortie}] (i0, i1 : indices dans le tracé). Les manœuvres sans numéro (bretelles,
 * rues) prolongent le tronçon en cours. `vers` : les directions du panneau à l'entrée du tronçon
 * (« Bordeaux », « Lavaur | Albi | Castres »), ou plus loin (`vu` : à combien de km de son début) ; `sortie` : numéro de la sortie qui quitte ce tronçon, autoroute ou voie express (« 24 ») ; `e` : numéro européen d'un
 * tronçon sans numéro : une route qui n'a que lui fait son propre tronçon (3.62.1 ; avant, elle allongeait la route d'avant).
 */
export function troncons(man) {
  const out = [];
  let vers = null, num = null;   // panneaux vus sur les bretelles, en attente du tronçon suivant
  for (const m of man) {
    const ref = refDe(m), L = m.length || 0, s = m.sign || {};
    const v = lieuxSigne(s.exit_toward_elements) || texteSigne(s.exit_branch_elements), n = texteSigne(s.exit_number_elements);
    const der = out.at(-1), i1 = m.end_shape_index ?? m.begin_shape_index ?? 0, e = ref === null ? euro(m) : null;
    if (classe(m) === 'bac') { out.push({ ref: null, km: L, i0: m.begin_shape_index || 0, i1, auto: false, vers: null, sortie: null, bac: nomBac(m) }); vers = null; num = null; continue; }
    if (der && !der.bac && (ref === der.ref ? !e || !der.e || e === der.e : ref === null && !e)) {
      der.km += L; der.i1 = Math.max(der.i1, i1);
      if (ref === null) { vers = v || vers; num ||= n; der.e ||= e; } else { num = null; if (!der.vers && v) { der.vers = v; der.vu = der.km - L; } }   // on reste sur la route : ce n'était pas une sortie
      continue;
    }
    if (der) der.sortie = num || n;   // le premier numéro vu : celui qui quitte cette route
    out.push({ ref, km: L, i0: m.begin_shape_index || 0, i1, auto: estAutoroute(m), vers: v || vers, sortie: null, ...(ref === null ? { e } : {}) });
    vers = null; num = null;
  }
  if (num) out.at(-1).sortie = num;   // la sortie mène aux rues de l'arrivée
  return out;
}

/** Résume un trajet Valhalla : distances par type de route, péage, durée, tracé, entrées et sorties d'autoroute.
 *  Les temps sont corrigés (voir K_AUTOROUTE ; {kAuto: 1, kRoute: 1, kVille: 1, kCampagne: 1, kVillage: 1} : temps brut).
 *  `debut` / `fin` : faux quand le morceau ne part pas du vrai départ, ou n'arrive pas à la vraie arrivée (trajets
 *  assemblés par l'exploration) ; ses premiers ou derniers km ne comptent alors pas comme une sortie ou une arrivée en ville.
 *  Réglages passés dans un objet : `liste.map(analyse)` passe l'indice en 2e argument, qui doit être sans effet. */
export function analyse(trip, { kAuto = K_AUTOROUTE, kRoute = K_ROUTE, kVille = K_VILLE, kCampagne = K_CAMPAGNE, kVillage = K_VILLAGE, vMax = V_MAX_ROUTE,
  boutKm = BOUT_KM, debut = true, fin = true } = {}) {
  const leg = trip.legs[0], man = leg.maneuvers || [], pts = leg.pts || decode(leg.shape);   // pts : trajet recollé (recoller.js)
  const long = man.reduce((s, m) => s + (m.length || 0), 0);
  const km = { autoroute: 0, ville: 0, route: 0, bac: 0 };
  let tollKm = 0, sum = 0, avant = null;
  const bacs = [], suisse = [];   // traversées en bateau : {nom, km, min, i0, i1}, sans carburant, ni usure, ni correction de temps ; autoroutes suisses, à vignette (3.67.2)
  const ech = [];   // entrées et sorties d'autoroute : {p: [lat, lon], type: 'entree'|'sortie', at: km}
  const peages = [];   // tronçons payants : {km, i0, i1, ref} (indices dans pts, numéro d'autoroute)
  let gain = 0;   // secondes retirées par la correction (négatif si les villes ralentissent plus qu'on ne gagne)
  const hwm = [];   // manœuvres d'autoroute : indices dans pts, km, temps corrigé (s), pour le jumeau « à 110 » (a110Limites)
  const rv = [];   // manœuvres hors autoroute : indices, km, classe, pour le trajet quotidien (villeLimites)
  const air = [];   // manœuvres d'autoroute et de route : indices, km, temps corrigé (s), pour le vent (ventKm)
  for (const m of man) {
    const L = m.length || 0, c = classe(m);
    const hw = c === 'autoroute';
    const t = m.time || 0;
    if (hw) {
      gain += t * (1 - kAuto);
      hwm.push({ i0: m.begin_shape_index || 0, i1: m.end_shape_index || 0, L, tc: t * kAuto });
      air.push({ i0: m.begin_shape_index || 0, i1: m.end_shape_index || 0, L, tc: t * kAuto, auto: true });
    }
    else if (c === 'route') {
      const tc = Math.max(t * kRoute, vMax ? L / vMax * 3600 : 0);   // jamais plus de vMax km/h de moyenne
      gain += t - tc;
      air.push({ i0: m.begin_shape_index || 0, i1: m.end_shape_index || 0, L, tc, auto: false });
    }
    if (c === 'bac') bacs.push({ nom: nomBac(m), km: L, min: t / 60, i0: m.begin_shape_index || 0, i1: m.end_shape_index || 0 });
    else if (!hw) rv.push({ i0: m.begin_shape_index || 0, i1: m.end_shape_index || 0, L, c });
    if (c === 'ville') {
      // Premiers ou derniers km du trajet complet : sortie ou arrivée en ville, ou petite route de campagne ; sinon traversée de village.
      const bout = (debut && sum < boutKm) || (fin && long - sum - L < boutKm);
      gain += t * (1 - (!bout ? kVillage : enCampagne(pts[((m.begin_shape_index || 0) + (m.end_shape_index || 0)) >> 1]) ? kCampagne : kVille));
    }
    if (avant !== null && hw !== avant && pts[m.begin_shape_index]) ech.push({ p: pts[m.begin_shape_index], type: hw ? 'entree' : 'sortie', at: sum });
    avant = hw; sum += L;
    km[c] += L;
    if (hw && autorouteSuisse(m.street_names, pts[((m.begin_shape_index || 0) + (m.end_shape_index || 0)) >> 1])) suisse.push({ km: L, i0: m.begin_shape_index || 0, i1: m.end_shape_index || 0 });
    else if (m.toll && c !== 'bac') {
      // Numéro d'autoroute du tronçon payant (« A 75 » → A75), pour lui appliquer son tarif réel (peages-data.js).
      tollKm += L; peages.push({ km: L, i0: m.begin_shape_index || 0, i1: m.end_shape_index || 0, ref: (m.street_names || []).map(numAutoroute).find(Boolean) || null });
    }
  }
  const total = trip.summary.length;
  if (sum === 0) km.route = total;
  if (trip.summary.has_toll && !man.some(m => m.toll)) tollKm = km.autoroute;
  // Les longueurs des manœuvres sont arrondies : on les recale sur la distance totale du résumé.
  const f = sum > 0 ? total / sum : 1;
  const hw = hwm.map(h => ({ ...h, L: h.L * f }));
  return {
    km: total, min: (trip.summary.time - gain) / 60,
    hwKm: km.autoroute * f, villeKm: km.ville * f, routeKm: km.route * f, tollKm: tollKm * f, bacKm: km.bac * f, bacs, suisse,
    refs: refsOf(man), refsKm: refsKm(man), pts, ech, troncons: troncons(man).map(t => ({ ...t, km: t.km * f })), peages: peages.map(p => ({ ...p, km: p.km * f })),
    // Jumeau « à 110 » (jumeau110) estimé d'après la vitesse moyenne ; revu avec les limitations réelles quand elles arrivent.
    a110: a110Limites({ pts, hw }, () => 0), hw,
    air: air.map(a => ({ ...a, L: a.L * f })), rv: rv.map(m => ({ ...m, L: m.L * f })),
    // Relief : altitudes du serveur d'itinéraires (elevation_interval), dénivelé lissé ; null si absentes.
    relief: leg.elevation && leg.elevation.length > 1 ? denivele(leg.elevation, leg.elevation_interval || PAS_RELIEF) : null
  };
}

/** Écart de km payants au-delà duquel deux trajets de même longueur et de même durée ne sont pas des doublons : environ
 *  1 €, l'écart de prix que l'appli sait montrer (3.35.0 : avant, une route à 126 € disparaissait derrière une à 162 €). */
export const MEME_PEAGE_KM = 8;
/** Doublon : moins de 1 % d'écart en distance ET en temps, et autant de km payants. Sur les valeurs de départ (`min0`,
 *  `toll0`, gardées quand le trafic ou les péages exacts les remplacent) : deux doublons le restent toute la recherche. */
export function memeTrajet(o, r, tol = 0.01) {
  const t = x => x.min0 ?? x.min, p = x => x.toll0 ?? x.tollKm ?? 0;
  return Math.abs(o.km - r.km) / o.km < tol && Math.abs(t(o) - t(r)) / t(o) < tol && Math.abs(p(o) - p(r)) < MEME_PEAGE_KM;
}
/** Supprime les doublons, garde le premier vu. */
export const dedupe = (list, tol) => list.reduce((out, r) => { if (!out.some(o => memeTrajet(o, r, tol))) out.push(r); return out; }, []);
/** Même route ? Sept points de `o`, à intervalles réguliers, passent à MEME_ROUTE_KM km au plus de `r` (3.75.1 : deux routes à des dizaines
 *  de km l'une de l'autre, de même longueur à 1 % près, passaient pour un doublon ; l'une des deux disparaissait selon l'ordre des réponses).
 *  D'abord les repères face à face : proches, c'est bon ; à plus de MEME_ROUTE_KM et 5 % du trajet, non. On ne cherche le long du tracé
 *  que dans le doute. */
export const MEME_ROUTE_KM = 3;
const reperes = new WeakMap(), compares = new WeakMap();   // par tracé : ses sept points ; par paire de tracés : la réponse
const reperesDe = pts => reperes.get(pts) || reperes.set(pts, along(pts, [1, 2, 3, 4, 5, 6, 7].map(i => i / 8))).get(pts);
export function memeRoute(o, r) {
  if (!o.pts || !r.pts || o.pts === r.pts) return true;
  const vus = compares.get(o.pts) || compares.set(o.pts, new WeakMap()).get(o.pts);
  if (!vus.has(r.pts)) {
    const b = reperesDe(r.pts), l = reperesDe(o.pts).map((p, i) => [p, dkm(p, b[i])]), loin = MEME_ROUTE_KM + 0.05 * r.km;
    vus.set(r.pts, !l.some(([, d]) => d > loin) && l.every(([p, d]) => d <= MEME_ROUTE_KM || plusProche(r.pts, 0, r.pts.length - 1, p, MEME_ROUTE_KM)[0] <= MEME_ROUTE_KM));
  }
  return vus.get(r.pts);
}
/** Les trajets une fois leurs prix connus (3.67.0) : un presque jumeau ne sort que si l'autre le vaut en prix et en temps, à ce que
 *  l'écran sait montrer (un demi-euro, une minute). Le plus avantageux passe d'abord : aucun ne sort à cause d'un trajet lui-même sorti. */
export function sansJumeaux(liste, prix) {
  const l = liste.map(r => ({ r, eur: prix(r) })).sort((x, y) => x.eur + x.r.min / 2 - y.eur - y.r.min / 2), garde = [];
  for (const x of l) if (!garde.some(o => o.eur <= x.eur + 0.5 && o.r.min <= x.r.min + 1 && memeTrajet(o.r, x.r) && memeRoute(o.r, x.r))) garde.push(x);
  return garde.map(x => x.r);
}

/** Trajets encore en lice (3.58.0, demande de l'auteur : 700 pistes, jusqu'à +12 h, « ça devient absurde »). Une piste sort quand une
 *  autre la bat de loin, en temps et en prix à la fois : [part du temps du plus rapide, part du prix]. Plus elle est lente, moins il
 *  faut d'écart de prix. Ces marges couvrent ce qui n'est pas encore connu : vrais péages, limitations, bouchons. Mesuré sur
 *  40 trajets : 20 % des pistes gardées, aucun choix changé, même avec 3 % de hasard sur les durées ; plus serré, il en changeait. */
export const LICE = [[0.08, 0.08], [0.16, 0.04], [0.24, 0]], LICE_MIN = 10, LICE_EUR = 3;   // petit trajet : 10, 20 et 30 min d'écart au moins, et 3 €
/** `items` : [{min, eur}], estimés de la même façon pour toutes. Renvoie les indices gardés, du plus rapide au plus lent. */
export function enLice(items) {
  const tri = items.map((_, i) => i).sort((a, b) => items[a].min - items[b].min);
  if (!tri.length) return tri;
  const t0 = items[tri[0]].min, regles = LICE.map(([t, p], n) => ({ avance: Math.max(LICE_MIN * (n + 1), t * t0), p, j: 0, prix: Infinity }));
  return tri.filter(i => regles.every(g => {
    const x = items[i];
    while (items[tri[g.j]].min <= x.min - g.avance) g.prix = Math.min(g.prix, items[tri[g.j++]].eur);   // le moins cher de ceux qui ont assez d'avance
    return g.prix > x.eur - (g.p ? Math.max(LICE_EUR, g.p * x.eur) : 0);
  }));
}

/** Coût d'un trajet analysé avec les réglages `s` (voir DEF), en euros, poste par poste.
 *  `s.rembourse` (déplacement pro) : le péage est remboursé, il reste calculé (`toll`) mais sort du prix (`eur`).
 *  `s.jour` (jours depuis 1970) et `s.vignette` (déjà achetée) : pour les prix fixes d'un trajet dont les ouvrages ne sont pas encore lus. */
export function cost(r, s, tarifs = TARIFS_KM) {
  // Jumeau « à 110 » : une partie de l'autoroute consomme 20 % de moins (a110.eco : km d'autoroute « économisés »).
  const hwConso = r.jumeau ? r.hwKm - r.a110.eco : r.hwKm;
  // Relief (montées moins une part des descentes) et vent (de face ou de dos) : des litres en plus ou en moins.
  const g = GABARITS[s.gabarit] || GABARITS.compacte;
  const relief = litresRelief(r.relief, s.carbu, g.masse), vent = r.vent ? (r.vent.auto * s.cauto + r.vent.route * s.croute) / 100 : 0;
  const bouchon = litresBouchon(r, s.carbu), arrets = litresArrets(r, s.carbu, g.masse);
  const litres = Math.max(0, (r.villeKm * s.cville + r.routeKm * s.croute + hwConso * s.cauto) / 100 + relief + vent + bouchon + arrets);
  // Péage (2.18.0) : d'abord les tickets de gare à gare (grilles officielles, tickets.js), classe 1 ou 2 exacte ;
  // puis chaque tronçon restant au tarif médian au km de son autoroute s'il est connu (peages-data.js), sinon au tarif
  // estimé s.peage ; un tronçon qui porte un ouvrage (ouvrages.js) est remplacé par le prix de l'ouvrage.
  const ouv = r.ouvrages || prixFixes(r, s.jour && new Date(s.jour * 864e5), s.vignette), surOuvrage = new Set(ouv.map(o => o.i)), reels = new Set();
  const tickets = r.tickets || [], parTicket = new Set(tickets.flatMap(t => t.troncons));
  const prixTickets = tickets.reduce((t, x) => t + (g.classe === 2 ? x.p2 : x.p1), 0);
  let peageTroncons = 0, kmTroncons = 0, kmMoyen = 0;
  (r.peages || []).forEach((seg, k) => {
    kmTroncons += seg.km;
    if (surOuvrage.has(k) || parTicket.has(k)) return;
    const t = seg.ref && tarifs[seg.ref];
    if (t) reels.add(seg.ref);
    peageTroncons += seg.km * (t ? t[0] : s.peage);
    kmMoyen += seg.km;
  });
  const somme = l => l.reduce((t, o) => t + o.prix, 0), prixOuv = somme(ouv.filter(o => !o.fixe)), fixes = somme(ouv.filter(o => o.fixe));   // fixe : bac ou vignette, le même prix pour un fourgon
  // Kilomètres payants sans tronçon identifié (résumé « péage » sans manœuvre marquée) : tarif estimé.
  const sansTroncon = Math.max(0, r.tollKm - kmTroncons);
  kmMoyen += sansTroncon;
  const fuel = litres * s.prix, wear = (r.km - (r.bacKm || 0)) * s.usure + usureArrets(r);
  // Fourgon de plus de 2 m : classe 2. Tickets : prix de la classe 2 ; le reste : classe 1 × PEAGE_CLASSE2 (estimé).
  const toll = prixTickets + (peageTroncons + sansTroncon * s.peage + prixOuv) * (g.classe === 2 ? PEAGE_CLASSE2 : 1) + fixes;
  const eur = fuel + wear + (s.rembourse ? 0 : toll);
  return { litres, relief, vent, bouchon, arrets, fuel, wear, toll, eur, classe: g.classe, rembourse: !!s.rembourse, tarifsReels: [...reels],
    tickets: tickets.length, kmMoyen };
}

/* ---------- Feuille : le trajet le plus sobre ---------- */

/** Indice du trajet qui brûle le moins (litres ou kWh) ; à égalité, le premier ; -1 si la liste est vide. */
export function plusSobre(litres) {
  let k = -1;
  litres.forEach((l, j) => { if (k < 0 || l < litres[k]) k = j; });
  return k;
}

/* ---------- Relief ---------- */

/** Pas des altitudes demandées au serveur (m), lissage (m) et seuil d'hystérésis (m) : le relief numérique est
 *  bruité (quelques mètres d'un point à l'autre) : sans lissage, une vallée de 60 km comptait 850 m de montée. Les bosses de moins de 20 m, rendues par l'élan et déjà dans la conso mesurée, ne comptent pas.
 *  Un long trajet par autoroute en plaine : 1 960 m avec 300 m et 5 m, 1 120 m ainsi. */
export const PAS_RELIEF = 100, LISSAGE_RELIEF = 500, SEUIL_RELIEF = 20;

/** Dénivelé cumulé d'une suite d'altitudes espacées de `pas` m : {plus, moins} en mètres. */
export function denivele(alt, pas = PAS_RELIEF, lissage = LISSAGE_RELIEF, seuil = SEUIL_RELIEF) {
  const n = alt.length, k = Math.max(0, Math.round(lissage / pas / 2));
  const lisse = alt.map((_, i) => {
    let t = 0, c = 0;
    for (let j = Math.max(0, i - k); j <= Math.min(n - 1, i + k); j++) { t += alt[j]; c++; }
    return t / c;
  });
  let plus = 0, moins = 0, ref = lisse[0];
  for (const x of lisse) {
    if (x - ref >= seuil) { plus += x - ref; ref = x; }
    else if (ref - x >= seuil) { moins += ref - x; ref = x; }
  }
  return { plus, moins };
}

/** Monter coûte m·g·h ; en descente, une partie revient (injection coupée, roue libre, recharge), le reste part
 *  dans les freins. Voiture chargée de 1,5 t ; rendement moteur ≈ 27 % (déduit des mesures d'une compacte turbo),
 *  essence 32 MJ/L, gazole 36 MJ/L avec un rendement de 30 % ; électrique : 85 % de la batterie aux roues.
 *  Soit environ 0,17 L d'essence, 0,14 L de gazole ou 0,48 kWh par 100 m de montée. À caler sur des mesures. */
export const MASSE = 1500, G = 9.81;
export const RELIEF = {
  'SP95-E10': { parM: MASSE * G / (0.27 * 32e6), rendu: 0.5 },
  'Gazole': { parM: MASSE * G / (0.30 * 36e6), rendu: 0.5 },
  'Électrique': { parM: MASSE * G / (0.85 * 3.6e6), rendu: 0.6 }
};

/** Litres (ou kWh) en plus dus au relief : montées moins la part rendue des descentes (négatif si l'on descend),
 *  pour une voiture chargée de `masse` kg (gabarit). */
export function litresRelief(rel, carbu = 'SP95-E10', masse = MASSE) {
  if (!rel) return 0;
  const k = RELIEF[carbu] || RELIEF['SP95-E10'];
  return k.parM * (masse / MASSE) * (rel.plus - k.rendu * rel.moins);
}

/* ---------- Bouchons (2.10.0) ---------- */

/** Conso pendant le temps perdu dans le trafic (ralenti et relances au pas), par heure. Hypothèse du 11 décembre
 *  2026, à mesurer (moteur tournant à l'arrêt, ordinateur de bord) : ≈ 1 L/h pour une essence, un peu moins en gazole ;
 *  électrique : pas de ralenti, chauffage et accessoires. */
export const BOUCHON_H = { 'SP95-E10': 1.0, 'Gazole': 0.8, 'Électrique': 0.5 };
/** Minutes perdues dans le trafic : temps TomTom avec trafic moins sans trafic ; 0 sans temps TomTom. */
export const minutesBouchon = r => (r.trafic ? Math.max(0, r.trafic.min - r.trafic.sansTrafic) : 0);
/** Litres (ou kWh) en plus dus aux bouchons. Le temps, lui, est déjà dans la durée avec trafic. */
export function litresBouchon(r, carbu = 'SP95-E10') {
  return minutesBouchon(r) / 60 * (BOUCHON_H[carbu] ?? BOUCHON_H['SP95-E10']);
}

/* ---------- Arrêts : feux et ronds-points (4.0 bêta) ---------- */

/** Hypothèse du 16 décembre 2026, à caler sur des traces GPS : un feu sur deux arrête la voiture ; repartir de 50 km/h
 *  (≈ 145 kJ pour 1 500 kg, moteur à 25 %) coûte ≈ 0,02 L d'essence, d'où ≈ 0,01 L par feu ; un rond-point, ralenti
 *  sans arrêt, ≈ 0,006 L. Gazole : un peu moins ; électrique : le freinage récupère une part de l'énergie. La conso de
 *  ville du profil comprend déjà des arrêts : ne compte que l'écart à ARRETS_KM arrêts par km de ville (négatif si moins).
 *  Usure (freins, embrayage) : USURE_ARRET € par arrêt, sur le même écart. */
export const ARRET_L = { 'SP95-E10': 0.010, 'Gazole': 0.008, 'Électrique': 0.006 }, ROND_POINT = 0.6;
export const ARRETS_KM = 2, USURE_ARRET = 0.004;
const arretsEnTrop = r => (r.arrets ? r.arrets.feux + ROND_POINT * r.arrets.ronds - ARRETS_KM * r.villeKm : 0);
export function litresArrets(r, carbu = 'SP95-E10', masse = MASSE) {
  return arretsEnTrop(r) * (ARRET_L[carbu] ?? ARRET_L['SP95-E10']) * masse / MASSE;
}
export const usureArrets = r => arretsEnTrop(r) * USURE_ARRET;

/* ---------- Gabarit du véhicule ---------- */

/** Gabarit (décision du 11 décembre 2026) : masse chargée (relief), rapport a/b du modèle de conso (vent : plus il est
 *  petit, plus l'air pèse) et classe de péage. Compacte : mesurée. Les autres sont déduits de la compacte (décembre
 *  2026, ordres de grandeur) : b suit le SCx (compacte ≈ 0,63 m², SUV ≈ 0,85, ludospace ≈ 0,85, fourgon ≈ 1,3), a la
 *  masse (frottement des pneus). Citadine : plus légère, l'air y pèse un peu plus. Fourgon de plus de 2 m : classe 2. */
export const GABARITS = {
  citadine: { nom: 'Citadine', masse: 1250, aSurB: 6000, classe: 1 },
  compacte: { nom: 'Compacte ou berline', masse: 1500, aSurB: 6900, classe: 1 },
  suv: { nom: 'SUV', masse: 1750, aSurB: 6000, classe: 1 },
  ludospace: { nom: 'Ludospace', masse: 1650, aSurB: 5600, classe: 1 },
  fourgon: { nom: 'Fourgon de plus de 2 m', masse: 2200, aSurB: 4900, classe: 2 }
};
/** Classe 2 : environ 1,5 fois la classe 1 sur les grilles des sociétés d'autoroutes (estimation). */
export const PEAGE_CLASSE2 = 1.5;

/** Gabarit d'un profil : celui choisi, sinon deviné d'après son nom, sinon compacte. */
export function gabaritDe(p) {
  if (p && GABARITS[p.gabarit]) return p.gabarit;
  const n = String(p?.nom || '');
  return /citadine/i.test(n) ? 'citadine' : /\bsuv\b|4x4/i.test(n) ? 'suv' : /fourgon|utilitaire|\bvan\b|camping/i.test(n) ? 'fourgon'
    : /ludospace|kangoo|berlingo|partner/i.test(n) ? 'ludospace' : 'compacte';
}

/* ---------- Vent ---------- */

/** Modèle calé sur une compacte (mesures de décembre 2026) : conso = a + b × (vitesse air)², a/b ≈ 6 900 (km/h)².
 *  À la vitesse v, la part de l'air dans la conso vaut v² / (v² + A_SUR_B) : ≈ 70 % à 130, 54 % à 90. Le vent de
 *  face w (à hauteur de voiture : vent à 10 m × 0,7) change cette part de (v + w)² / v². Vent de travers : ignoré. */
export const A_SUR_B = 6900, VENT_HAUTEUR = 0.7, V_MIN_VENT = 20;
const RAD = Math.PI / 180;

/** Effet du vent sur un trajet analysé : {auto, route}, en « km de conso » (litres = (auto × cauto + route × croute) / 100).
 *  `champ(lat, lon)` donne le vent à 10 m : {v: km/h, dir: degrés d'où il vient}. `vAuto` : vitesse plafond sur
 *  l'autoroute (110 pour le jumeau « à 110 »). La ville (moins de 50 km/h) est ignorée. */
export function ventKm(r, champ, vAuto = Infinity, aSurB = A_SUR_B) {
  const out = { auto: 0, route: 0 };
  for (const p of r.air || []) {
    if (!(p.tc > 0) || !(p.L > 0)) continue;
    // v0 : vitesse du trajet (celle de la conso du profil) ; v : vitesse roulée (plafonnée à 110 pour le jumeau).
    // Surplus d'air b·((v + w)² − v²), rapporté à la conso à v0, a + b·v0² : (… ) / (v0² + A_SUR_B).
    const v0 = p.L / p.tc * 3600, v = Math.min(v0, p.auto ? vAuto : Infinity);
    if (v < V_MIN_VENT) continue;
    let somme = 0, long = 0;
    for (let i = p.i0; i < p.i1 && i + 1 < r.pts.length; i++) {
      const km = dkm(r.pts[i], r.pts[i + 1]);
      if (!km) continue;
      const w = champ(r.pts[i][0], r.pts[i][1]);
      const face = w ? VENT_HAUTEUR * w.v * Math.cos((w.dir - capDeg(r.pts, i)) * RAD) : 0;
      somme += km * ((v + face) ** 2 - v * v); long += km;
    }
    if (long > 0) out[p.auto ? 'auto' : 'route'] += somme * (p.L / long) / (v0 * v0 + aSurB);
  }
  return out;
}

/** Points situés à des fractions données de la longueur du tracé (pour les points de passage). */
export function along(pts, fracs) {
  const cum = cumul(pts), tot = cum.at(-1);
  return fracs.map(f => { const i = cum.findIndex(c => c >= f * tot); return pts[i < 0 ? pts.length - 1 : i]; });
}

/**
 * Exemple de départ de l'assistant usure : compacte essence d'une dizaine d'années
 * à fort kilométrage, prix garage main-d'œuvre comprise (voir le tableau de docs/BRIEF.md).
 * Prix en €, durée de vie en km. « Appoint d'huile » : prix d'un litre, km entre deux appoints d'un litre.
 */
export const USURE_DEF = {
  postes: [
    { nom: 'Pneus', prix: 480, km: 40000 },
    { nom: 'Géométrie', prix: 80, km: 40000 },
    { nom: 'Freins', prix: 900, km: 80000 },
    { nom: 'Embrayage et volant moteur', prix: 900, km: 160000 },
    { nom: 'Amortisseurs', prix: 900, km: 100000 },
    { nom: 'Distribution et pompe à eau', prix: 750, km: 150000 },
    { nom: "Appoint d'huile (1 L)", prix: 12, km: 4000 },
    { nom: "Bougies et courroie d'accessoires", prix: 250, km: 80000 },
    { nom: 'Autres pièces et imprévus', prix: 800, km: 100000 }
  ],
  decote: { actuelle: 6000, future: 3500, km: 100000 },
  revision: { actif: false, prix: 150, km: 20000 }
};

/** Exemple de l'assistant avant la v1.45.0 : une copie enregistrée restée identique est remplacée par le nouveau. */
export const USURE_ANCIEN = {
  postes: [
    { nom: 'Pneus', prix: 480, km: 40000 },
    { nom: 'Freins', prix: 800, km: 80000 },
    { nom: 'Embrayage', prix: 800, km: 160000 },
    { nom: 'Amortisseurs', prix: 400, km: 80000 },
    { nom: 'Autres pièces et imprévus', prix: 1000, km: 100000 }
  ],
  decote: { actuelle: 6000, future: 3500, km: 100000 },
  revision: { actif: false, prix: 150, km: 20000 }
};

/**
 * Détail de l'assistant pour « Compacte turbo 115 ch » (petit turbo essence 1.2 à chaîne, fin de vie, devis garage
 * relevés en décembre 2026) : pneus 16 pouces, freins avant et arrière plus un jeu de plaquettes avant, volant bimasse,
 * amortisseurs avant et arrière, chaîne et pompe à eau, appoint d'huile d'un moteur réputé gourmand (≈ 0,5 L/1000 km,
 * le double de la normale), décote de fin de vie. Total ≈ 9 c€/km.
 */
export const USURE_TURBO = {
  postes: [
    { nom: 'Pneus', prix: 400, km: 40000 },
    { nom: 'Géométrie', prix: 80, km: 40000 },
    { nom: 'Freins', prix: 920, km: 80000 },
    { nom: 'Embrayage et volant moteur', prix: 880, km: 160000 },
    { nom: 'Amortisseurs', prix: 940, km: 100000 },
    { nom: 'Distribution et pompe à eau', prix: 800, km: 180000 },
    { nom: "Appoint d'huile (1 L)", prix: 12, km: 2000 },
    { nom: "Bougies et courroie d'accessoires", prix: 280, km: 80000 },
    { nom: 'Autres pièces et imprévus', prix: 800, km: 100000 }
  ],
  decote: { actuelle: 4000, future: 2500, km: 50000 },
  revision: { actif: false, prix: 150, km: 20000 }
};

/**
 * Détail de l'assistant pour « Fourgon diesel » (utilitaire 2.0 diesel d'une dizaine d'années, fort kilométrage,
 * ordres de grandeur de devis garage relevés en décembre 2026) : pneus renforcés 16 pouces, freins plus lourds,
 * embrayage et volant bimasse, bougies de préchauffage, imprévus d'un diesel (filtre à particules, vanne EGR,
 * injecteurs), décote d'un utilitaire recherché. Total ≈ 11 c€/km. Mêmes lignes que l'assistant par défaut.
 */
export const USURE_FOURGON = {
  postes: [
    { nom: 'Pneus', prix: 560, km: 40000 },
    { nom: 'Géométrie', prix: 80, km: 40000 },
    { nom: 'Freins', prix: 1100, km: 80000 },
    { nom: 'Embrayage et volant moteur', prix: 1300, km: 160000 },
    { nom: 'Amortisseurs', prix: 700, km: 120000 },
    { nom: 'Distribution et pompe à eau', prix: 900, km: 150000 },
    { nom: "Appoint d'huile (1 L)", prix: 12, km: 6000 },
    { nom: "Bougies et courroie d'accessoires", prix: 350, km: 100000 },
    { nom: 'Autres pièces et imprévus', prix: 1500, km: 100000 }
  ],
  decote: { actuelle: 12000, future: 8000, km: 100000 },
  revision: { actif: false, prix: 150, km: 20000 }
};

/** Profils types proposés d'office : consommations réelles moyennes (L ou kWh/100 km, pas les chiffres constructeur),
 *  usure en €/km. « Compacte essence » reprend DEF. « Compacte turbo 115 ch » est mesurée (décembre 2026, petit turbo
 *  essence à fort kilométrage) : plein à plein, ordinateur de bord corrigé de son optimisme (≈ 9 %), autoroute à 130
 *  ramenée à un temps sans vent à 10 °C ; ville entre départ à froid (≈ 7,5) et moteur chaud (≈ 6,5). Son usure a son
 *  propre détail (`wiz`). Les autres usures suivent l'écart de la compacte (+1,5 c€/km en v1.45.0 : distribution,
 *  appoint d'huile, bougies, géométrie, amortisseurs au prix garage), un peu moins pour l'électrique (ni distribution,
 *  ni huile, ni embrayage). */
export const PROFILS_TYPES = [
  { nom: 'Citadine essence', gabarit: 'citadine', carbu: 'SP95-E10', cville: 6.5, croute: 4.8, cauto: 6.2, usure: 0.07 },
  { nom: 'Compacte essence', carbu: 'SP95-E10', cville: DEF.cville, croute: DEF.croute, cauto: DEF.cauto, usure: DEF.usure },
  { nom: 'Compacte turbo 115 ch', carbu: 'SP95-E10', cville: 7, croute: 6, cauto: 7.6, usure: 0.09, wiz: USURE_TURBO },
  { nom: 'Compacte diesel', carbu: 'Gazole', cville: 6, croute: 4.3, cauto: 5.5, usure: 0.09 },
  { nom: 'SUV essence', gabarit: 'suv', carbu: 'SP95-E10', cville: 9, croute: 6.3, cauto: 8, usure: 0.105 },
  { nom: 'SUV diesel', gabarit: 'suv', carbu: 'Gazole', cville: 7.2, croute: 4.9, cauto: 6.8, usure: 0.11 },   // le SUV essence, au rapport des deux compactes
  { nom: 'Hybride essence', carbu: 'SP95-E10', cville: 4.6, croute: 4.8, cauto: 6.3, usure: 0.075 },
  { nom: 'Électrique (essai)', carbu: 'Électrique', cville: 15, croute: 14, cauto: 19, usure: 0.055 },
  // Fourgon (v2.3.0) : utilitaire 2.0 diesel, consommations réelles moyennes ; classe 2 au péage (gabarit).
  { nom: 'Fourgon diesel', gabarit: 'fourgon', carbu: 'Gazole', cville: 10, croute: 7.5, cauto: 10.5, usure: 0.11, wiz: USURE_FOURGON }
];
export const PROFILS_TYPES_VERSION = 6;

/** Valeurs remplacées dans le catalogue : `version` est celle qui les a changées. Sert à mettre à jour les copies
 *  enregistrées dans le navigateur, champ par champ, tant que l'utilisateur ne les a pas modifiées. */
export const PROFILS_TYPES_ANCIENS = [
  { version: 2, nom: 'Compacte turbo 115 ch', avant: { cville: 8, croute: 5.5, cauto: 7.2 } },
  { version: 3, nom: 'Citadine essence', avant: { usure: 0.055 } },
  { version: 3, nom: 'Compacte essence', avant: { usure: 0.07 } },
  { version: 3, nom: 'Compacte turbo 115 ch', avant: { usure: 0.075 } },
  { version: 3, nom: 'Compacte diesel', avant: { usure: 0.075 } },
  { version: 3, nom: 'SUV essence', avant: { usure: 0.09 } },
  { version: 3, nom: 'Hybride essence', avant: { usure: 0.06 } },
  { version: 3, nom: 'Électrique (essai)', avant: { usure: 0.05 } }
];

/** Version du catalogue qui a enrichi l'assistant usure (distribution, huile, bougies, géométrie). */
const ASSISTANT_VERSION = 3;
const memeValeur = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Exemple de l'assistant usure pour un profil : le détail de son profil type s'il en a un, sinon l'exemple commun. */
export function assistantPour(nom) {
  const t = PROFILS_TYPES.find(x => x.nom.toLowerCase() === String(nom).trim().toLowerCase());
  return structuredClone((t && t.wiz) || USURE_DEF);
}

/** Met à jour l'assistant usure des profils enregistrés (modifiés sur place) quand il s'est enrichi : une copie
 *  restée à l'ancien exemple prend le nouveau ; une copie modifiée garde ses chiffres et reçoit les seules lignes
 *  nouvelles (à remplir ou à mettre à zéro). Le champ usure du profil ne bouge pas ici. Renvoie le nombre de profils changés. */
export function majAssistants(profils, vu = 0) {
  if (vu >= ASSISTANT_VERSION) return 0;
  const nouvelles = USURE_DEF.postes.filter(p => !USURE_ANCIEN.postes.some(a => a.nom === p.nom) && p.nom !== 'Embrayage et volant moteur');
  let n = 0;
  for (const p of profils) {
    if (!p.wiz || memeValeur(p.wiz, USURE_ANCIEN)) { p.wiz = assistantPour(p.nom); n++; continue; }
    const noms = new Set(p.wiz.postes.map(x => x.nom)), ajout = nouvelles.filter(x => !noms.has(x.nom));
    if (ajout.length) { p.wiz.postes.push(...structuredClone(ajout)); n++; }
  }
  return n;
}

/** Un véhicule à soi (3.37.0) : créé ou renommé par l'utilisateur, ou profil type dont un réglage a été changé. Sert à
 *  ne garder que les siens au passage au garage (3.68.0). */
export function vehiculePerso(p) {
  const t = PROFILS_TYPES.find(x => x.nom.toLowerCase() === String(p.nom).trim().toLowerCase());
  if (!t) return true;
  return (p.gabarit || 'compacte') !== (t.gabarit || 'compacte') || p.carbu !== t.carbu
    || ['cville', 'croute', 'cauto', 'usure'].some(k => Math.abs((p[k] ?? DEF[k]) - t[k]) > 5e-4);
}

/** Met à jour, dans `profils` (modifiés sur place), les champs des profils types restés à une ancienne valeur du
 *  catalogue. Un champ modifié par l'utilisateur n'est pas touché. Renvoie le nombre de champs changés. */
export function majProfilsTypes(profils, vu = 0) {
  let n = 0;
  for (const { version, nom, avant } of PROFILS_TYPES_ANCIENS) {
    if (version <= vu) continue;
    const neuf = PROFILS_TYPES.find(t => t.nom === nom);
    for (const p of profils) {
      if (!neuf || String(p.nom).trim().toLowerCase() !== nom.toLowerCase()) continue;
      for (const [k, v] of Object.entries(avant)) if (p[k] === v) { p[k] = neuf[k]; n++; }
    }
  }
  return n;
}

const parKm = (prix, km) => (prix > 0 && km > 0 ? prix / km : 0);

/** Usure en €/km : somme des postes, décote, et révision si on dépasse 20 000 km par an. */
export function usureParKm(u) {
  const postes = u.postes.map(p => parKm(p.prix, p.km));
  const decote = parKm(u.decote.actuelle - u.decote.future, u.decote.km);
  const revision = u.revision.actif ? parKm(u.revision.prix, u.revision.km) : 0;
  return { postes, decote, revision, total: postes.reduce((a, b) => a + b, 0) + decote + revision };
}

/**
 * Trajets « sans intérêt » : un autre trajet est à la fois au moins aussi rapide
 * et au moins aussi bon marché, et strictement meilleur sur l'un des deux.
 * `items` : [{min, eur}] ; renvoie les indices dominés.
 */
export function domines(items) {
  const out = new Set();
  items.forEach((x, i) => {
    if (items.some((o, j) => j !== i && o.min <= x.min && o.eur <= x.eur && (o.min < x.min || o.eur < x.eur))) out.add(i);
  });
  return out;
}

/**
 * Écart de temps à afficher, en minutes : la différence des durées telles qu'on les lit (arrondies), pour que les
 * bulles tombent juste avec les cartes (« 1 h 29 → 1 h 32 » : +3 min ; l'écart exact, 2,2 min, donnait « +2 min »).
 * Les prix font déjà de même. Le classement, lui, garde les valeurs exactes (`marche`).
 */
export const ecartT = (a, b) => Math.round(b) - Math.round(a);

/** En dessous de 2 min d'écart, deux trajets prennent « le même temps » : le moins cher l'emporte (quasi-jumeaux). */
export const MEME_TEMPS = 2;
/** Moins de 1 € d'écart : « même prix ». Un trajet plus lent pour le même prix qu'un trajet montré n'apporte rien. */
export const MEME_PRIX = 1;

/** Temps en plus accepté par défaut (minutes), par rapport au trajet le plus rapide. */
export const LIMITE_DEF = 30;

/**
 * Détour accepté : quatre crans au choix (3.37.0, décision de l'auteur), chacun le double du précédent, puis Max : ni
 * limite de temps, et un seuil plus souple (SEUIL_MAX, 3.38.1, voir classer).
 * Les avis se partagent : sur 14 h de route, l'un refuse d'en ajouter une minute, l'autre n'est plus à 2 h près. Bornes de
 * l'auteur sur un long trajet : 30 min au moins, 2 h au plus ; presque rien sur un trajet court. Avant : 20 % de la
 * durée pour tous, jusqu'à 3 h.
 */
export const CRANS = ['Pressé', 'Équilibré', 'Économe', 'Max'], CRAN_DEF = 1;
/** Minutes acceptées selon la durée du plus rapide (borne haute, en minutes) : Pressé, Équilibré, Économe. */
export const TRANCHES = [[30, [2, 5, 10]], [60, [5, 10, 20]], [120, [10, 20, 40]], [240, [15, 30, 60]], [Infinity, [30, 60, 120]]];
/** De 3 h à 4 h de trajet, le détour monte peu à peu d'une tranche à la suivante (3.45.0) : il doublait d'un coup, et un trajet
 *  de 3 h 40 se voyait refuser 36 € pour 30 min de plus. Pas de pente ailleurs : elle renchérit des trajets de 1 à 2 h. */
export const PENTE = [180, 240];
const palier = (min, cran) => (TRANCHES.find(([borne]) => min < borne) || TRANCHES.at(-1))[1][cran] ?? Infinity;
/** Détour accepté (minutes) pour un trajet dont le plus rapide prend `minRapide` ; Infinity au dernier cran. Durée de
 *  l'appli, sans trafic : le choix ne bouge pas quand les temps TomTom arrivent. */
export function detourAuto(minRapide, cran = CRAN_DEF) {
  const d = palier(minRapide, cran), [de, a] = PENTE;
  if (d === Infinity || minRapide <= de || minRapide >= a) return d;
  return Math.round(d + (palier(a, cran) - d) * (minRapide - de) / (a - de));
}

// ---------- Trajet quotidien (bêta, 3.28.0, décision de l'auteur du 16 décembre 2026) ----------
// Sous 30 min (plus rapide, durée de l'appli sans trafic), le trajet est pris pour un trajet répété : domicile-travail.
// Les montants passent au mois : 20 jours ouvrés, l'aller seul, soit 20 trajets (3.90.0, décision de l'auteur ; 40 avant,
// avec le retour). Le classement compare des euros par mois à des minutes par trajet : c'est ainsi qu'on raisonne
// (« 2 € de moins par mois pour 3 min de plus par trajet »). Les seuils en euros (2 € par marche, 1 € de gain)
// valent alors par mois ; le seuil d'économie devient SEUIL_QUOTIDIEN.
/** Durée du plus rapide (min) sous laquelle un trajet est quotidien. */
export const QUOTIDIEN_MAX = 30;
/** Jours ouvrés d'un mois : un trajet par jour, le retour n'est pas compté. */
export const JOURS_MOIS = 20;
/** Seuil d'économie du mode quotidien : 4 € par mois pour 3 min de plus par trajet (décision de l'auteur, 22 décembre
 *  2026 ; 2 € avant) : une minute de plus chaque jour coûte cher dans la tête, bien plus que ses 2 € de l'heure. */
export const SEUIL_QUOTIDIEN = 0.75;
export const estQuotidien = minRapide => minRapide < QUOTIDIEN_MAX;
/** Petit trajet (3.92.0, accord de l'auteur) : sous une heure. Ville ou campagne s'y jugent aux vraies limitations (villeLimites), et une marche
 *  y vaut le coup dès PAS_PETIT € : à 2 €, un trajet de 5 € n'avait jamais qu'une proposition. */
export const PETIT_MAX = 60, PAS_PETIT = 0.5;
export const estPetit = minRapide => minRapide < PETIT_MAX;
/** La durée qui dit si un trajet est petit, ou quotidien : la plus courte entre l'estimation de l'appli (`min0`), celle affichée et celle de TomTom sans bouchons.
 *  L'estimation seule comptait 40 min pour 27 sur des petites routes ; la durée affichée seule changerait de mode dans les bouchons. */
export const dureeRef = r => Math.min(r.min0 ?? r.min, r.min, r.trafic?.sansTrafic || Infinity);
/** Ce que le classement doit recevoir : euros multipliés par `ech`, seuil `n`, seuil du cran Max `nMax`, prix de l'aire `pres`. Un petit trajet
 *  se classe en quarts d'euro : toutes les règles en euros (2 € par marche, 1 € « même prix ») y valent quatre fois moins, le prix de la minute reste. */
export function regles({ mois = false, petit = false, seuil = MIN_PAR_EURO, pres = PRES_DEF } = {}) {
  // Max, 2,5 fois plus souple que les autres au quotidien aussi (3.95.0, accord de l'auteur) : 1,60 € par mois pour 3 min.
  if (mois) return { ech: 1, n: SEUIL_QUOTIDIEN, nMax: SEUIL_QUOTIDIEN * SEUIL_MAX / MIN_PAR_EURO, pres };
  const ech = petit ? PAS_EUR / PAS_PETIT : 1;
  return { ech, n: seuil / ech, nMax: petit ? Math.max(seuil, SEUIL_MAX) / ech : undefined, pres: pres * ech };
}
/** Le coût d'un trajet ramené au mois (`n` trajets ; jours réglables, 3.32.0) ; `trajet` garde le prix d'un seul trajet. */
export function auMois(c, n = JOURS_MOIS) {
  const k = ['litres', 'relief', 'vent', 'bouchon', 'arrets', 'fuel', 'wear', 'toll', 'eur'];
  return Object.assign({}, c, Object.fromEntries(k.map(x => [x, c[x] * n])), { trajet: c.eur, mois: n });
}


/** Chaque marche doit faire gagner au moins 2 €, quel que soit le prix du trajet (l'erreur sur l'écart vient
 *  de la partie des trajets qui diffère, pas du prix total)… */
export const PAS_EUR = 2;
/** …et au moins 1 € toutes les N minutes perdues : le « seuil d'économie », réglable (4 par défaut, soit 15 € de
 *  l'heure ; 3 min refusait −15 € pour +47 min, 27/11/2026). Choix proposés (min par euro) : SEUILS, de 30 s à 10 min (3.37.0). */
export const MIN_PAR_EURO = 4;
export const SEUILS = [0.5, 1, 2, 4, 10];
/** Les limites à montrer (« Méthode de calcul ») : une ligne par tranche de durée `de` à `a` (minutes), et pour Pressé,
 *  Équilibré et Économe le détour accepté au début et à la fin de la tranche (différents sur la pente seulement). */
export function lignesDetour() {
  const bornes = [0, ...TRANCHES.map(([b]) => b).filter(b => b < Infinity), PENTE[0]].sort((x, y) => x - y);
  return bornes.map((de, i) => {
    const a = bornes[i + 1] ?? Infinity;
    return { de, a, max: [0, 1, 2].map(c => [detourAuto(de, c), de === PENTE[0] ? detourAuto(a, c) : detourAuto(de, c)]) };
  });
}

/** Seuil du cran Max : 1 € toutes les 10 min, même si le seuil réglé est plus exigeant (3.38.1, décision de l'auteur : sans
 *  seuil du tout, il conseillait 1 h 43 de plus pour 3 €). */
export const SEUIL_MAX = 10;
/** Souplesse du détour accepté (3.45.0, accord de l'auteur) : jusqu'à 10 % de plus, si ce dépassement rapporte le double du
 *  seuil (1 € toutes les 2 min, au seuil de 4 min). Sans elle, 17 € étaient refusés pour 3 min de trop sur un trajet de 6 h. */
export const SOUPLESSE = 0.1;
/** Très bonne affaire (3.64.0, accord de l'auteur) : Pressé et Équilibré vont jusqu'à une fois et demie leur limite, si chaque
 *  minute de plus rapporte au moins 1 €, et quatre fois le seuil. Sans elle, Pressé refusait 59 € pour 44 min sur 8 h 26. */
export const AFFAIRE = 1.5, AFFAIRE_MIN = 1;

/** Vrai si passer du trajet `a` au trajet `b`, plus lent, rapporte assez : au moins 2 €, et 1 € toutes les `n` min. */
export function rentable(a, b, n = MIN_PAR_EURO) {
  const de = a.eur - b.eur, dt = b.min - a.min;
  return de >= PAS_EUR && de * n >= dt;
}

// Depuis le trajet `depart`, on descend tant qu'un trajet plus lent (jusqu'à `maxMin`) est rentable ; à chaque pas,
// on prend le premier qui rapporte assez (le plus rapide), puis on repart de lui. Un trajet rentable moins cher, à
// 2 min (MEME_TEMPS, comme pour les quasi-jumeaux) ou 2 € (PAS_EUR) près de ce premier, prend sa place s'il vaut son
// temps par rapport à lui (1 € toutes les n min) ; le moins cher de ceux-là. Sinon, à moins de 2 € du premier, il ne
// pourrait pas le suivre (marche trop petite) : on laisserait de l'argent sur la table (v1.52.0).
// Renvoie les trajets atteints, dans l'ordre. Avant la v1.51.0, on prenait celui qui rapportait le plus par minute :
// un trajet rentable pouvait être sauté pour quelques centimes (doublon à 110 à 28 centimes de la ligne, déc. 2026).
function chemin(items, depart, maxMin, n) {
  const out = [];
  for (let cur = depart; ;) {
    const c = items[cur];
    const ok = items.map((_, i) => i).filter(i => items[i].min > c.min && items[i].min <= maxMin && rentable(c, items[i], n));
    if (!ok.length) return out;
    const p = ok.reduce((a, b) => (items[b].min < items[a].min || (items[b].min === items[a].min && items[b].eur < items[a].eur) ? b : a));
    const P = items[p], pres = x => x.min < P.min + MEME_TEMPS || x.eur > P.eur - PAS_EUR;
    const vaut = x => x.eur < P.eur && (P.eur - x.eur) * n >= x.min - P.min;   // 1 € toutes les n min de plus que P
    const next = ok.filter(i => pres(items[i]) && vaut(items[i])).reduce((a, b) => (items[b].eur < items[a].eur ? b : a), p);
    out.push(next); cur = next;
  }
}

/**
 * L'escalier et le recommandé, d'une seule règle (voir rentable).
 * `items` : trajets non dominés, du plus rapide au plus lent ({min, eur}). On part du plus rapide et on avance de marche en
 * marche : la suivante est le premier trajet qui rapporte assez. La dernière marche dans la limite (minutes de plus que
 * le plus rapide) est le recommandé ; l'escalier continue ensuite, sans limite de temps.
 * Renvoie {choix, marches (indices de l'escalier, le plus rapide en tête)}.
 */
export function choixLimite(items, limite, n = MIN_PAR_EURO) {
  if (!items.length) return { choix: -1, marches: [] };
  const dedans = chemin(items, 0, items[0].min + limite, n), choix = dedans.length ? dedans.at(-1) : 0;
  return { choix, marches: [0, ...dedans, ...chemin(items, choix, Infinity, n)] };
}

/** Le même, avec la souplesse du détour (voir SOUPLESSE) : la marche d'un détour un peu plus long, si elle le vaut bien. */
function choixSouple(items, limite, n, souplesse) {
  const strict = choixLimite(items, limite, n);
  if (!souplesse || !items.length || limite === Infinity) return strict;
  // La plus lointaine des marches du dépassement qui le vaut (3.46.1 ; avant, la dernière seulement : une piste de plus
  // pouvait faire perdre 3 € au recommandé).
  const large = choixLimite(items, limite * (1 + souplesse), n), loin = large.marches.slice(0, large.marches.indexOf(large.choix) + 1);
  const choix = loin.filter(j => items[j].min > items[0].min + limite && rentable(items[strict.choix], items[j], n / 2)).at(-1);
  return choix === undefined ? strict : { choix, marches: [...loin.slice(0, loin.indexOf(choix) + 1), ...chemin(items, choix, Infinity, n)] };
}

/** La très bonne affaire juste après la limite (voir AFFAIRE) : depuis le recommandé, la marche qui rapporte le plus par minute,
 *  puis la suivante, tant que chacune rapporte assez. */
function versAffaire(items, cl, limite, n) {
  const t0 = items[0].min, taux = (a, b) => (items[a].eur - items[b].eur) / (items[b].min - items[a].min), suite = [];
  for (let c = cl.choix; ;) {
    const ok = items.map((_, i) => i).filter(i => i > c && items[i].min > t0 + limite && items[i].min <= t0 + limite * AFFAIRE
      && rentable(items[c], items[i], Math.min(AFFAIRE_MIN, n / 4)));
    if (!ok.length) break;
    c = ok.reduce((a, b) => (taux(c, b) > taux(c, a) ? b : a)); suite.push(c);
  }
  if (!suite.length) return cl;
  return { choix: suite.at(-1), marches: [...cl.marches.slice(0, cl.marches.indexOf(cl.choix) + 1), ...suite, ...chemin(items, suite.at(-1), Infinity, n)] };
}

/** Match nul : le trajet où l'on croise une aire le plus souvent (3.75.0, demande de l'auteur ; avant, le nombre d'aires, et avant
 *  encore la part d'autoroute). Il prend la place du recommandé si l'on y attend une aire au moins MOINS_ATTENTE min et un dixième de moins
 *  en moyenne (3.77.1 : 95 min au lieu de 99 ne changent rien au voyage ; aires.js attente : voies express comprises, premier quart du trajet non compté), et s'il coûte au plus `pres` € de plus, aux prix affichés
 *  (réglage « Favoriser l'autoroute », 0 pour s'en passer, 3.75.0 ; avant, 3 % et 5 € au plus), pour GRANDE_MIN min de plus au maximum.
 *  Jamais au prix de GRANDE_KM km de petites routes de plus : elles n'ont pas d'aires, et ce sont les plus dangereuses. */
export const PRES = [0, 1, 2, 3, 4, 5], PRES_DEF = 3, MOINS_ATTENTE = 3, MOINS_PART = 0.1;

// Le trajet qui prend la place de `choix`, ou `choix`. `avant(i)` : la marche d'avant, après laquelle `i` doit rester rentable.
// `attente` : lue seulement pour les trajets du match ; sans elle, rien ne change.
function versAires(items, choix, avant, n, pres) {
  if (!pres) return choix;
  const c = items[choix], prix = Math.round(c.eur) + pres, score = i => items[i].eur + items[i].min / n;
  const match = items.map((_, i) => i).filter(i => i !== choix && Math.round(items[i].eur) <= prix && items[i].min <= c.min + GRANDE_MIN && (items[i].petites || 0) < (c.petites || 0) + GRANDE_KM
    && avant(i) !== undefined && rentable(items[avant(i)], items[i], n));
  if (!match.length) return choix;
  const la = c.attente || 0, seuil = la - Math.max(MOINS_ATTENTE, MOINS_PART * la), t = new Map(match.map(i => [i, items[i].attente || 0])), min = Math.min(...t.values());
  if (min > seuil) return choix;
  return match.filter(i => t.get(i) < min + MOINS_ATTENTE && t.get(i) <= seuil).reduce((a, b) => (score(b) < score(a) ? b : a));   // à moins de 3 min près, le meilleur prix
}

/** À même prix, la grande route (3.65.0, choix de l'auteur) : un trajet qui a au moins GRANDE_KM km de petites routes de moins
 *  prend la place du recommandé, à 1 € près (MEME_PRIX), pour GRANDE_MIN min de plus au maximum. */
export const GRANDE_KM = 20, GRANDE_MIN = 5;
/** Km de petites routes d'un trajet : ni autoroute, ni nationale (départementales, rues ; une route au seul numéro européen est grande). */
export const petitesKm = r => (r.troncons || []).reduce((s, t) => s + (t.auto || t.e || t.bac || /^[AN]/.test(t.ref || '') ? 0 : t.km), 0);

// Le trajet qui prend la place de `choix`, ou `choix`. `avant` : la marche d'avant, après laquelle il doit rester rentable.
// `petites` : km de petites routes ; sans eux, rien ne change.
function versGrande(items, choix, avant, n) {
  const c = items[choix], p = items[avant], score = x => x.eur + x.min / n;
  const ok = !p ? [] : items.map((_, i) => i).filter(i => items[i].petites <= c.petites - GRANDE_KM && items[i].min <= c.min + GRANDE_MIN
    && items[i].eur <= c.eur + MEME_PRIX && items[i].min > p.min && rentable(p, items[i], n));
  if (!ok.length) return choix;
  // Pas celui qu'un autre candidat bat d'1 € et en temps, à moins de GRANDE_KM km de petites routes près (3.82.1 : 66 € et 254 min pris au lieu de 65 € et 251 min, pour 7 km).
  const bons = ok.filter(i => !ok.some(j => items[j].min <= items[i].min && items[j].eur <= items[i].eur - MEME_PRIX && items[j].petites < items[i].petites + GRANDE_KM));
  const moins = Math.min(...bons.map(i => items[i].petites));
  return bons.filter(i => items[i].petites <= moins + 1).reduce((a, b) => (score(items[b]) < score(items[a]) ? b : a));
}

/**
 * Range les trajets pour l'affichage. `items` : [{min, eur, attente, petites}] (facultatifs : `attente`, min avant une aire, voir MOINS_ATTENTE ; `petites`, km de petites routes, voir GRANDE_KM) ; `limite` : minutes en plus acceptées ;
 * `n` : seuil d'économie (1 € toutes les `n` min). Une seule règle (voir rentable et choixLimite) :
 *  - retirés (`retires`, ni liste, ni carte ; v1.59.0 ; de simples points gris sur le graphique, 3.91.0) : ceux qui ne font pas gagner
 *    au moins 1 € (`MEME_PRIX`) sur le plus rapide, plus lents pour rien ;
 *  - écartés (`masques`, seulement en pointillés sur la carte et en gris sur le graphique) : les autres trajets
 *    dominés (un autre est au moins aussi rapide et au moins aussi bon marché), les quasi-jumeaux (moins de 2 min
 *    d'écart avec une marche pas plus chère) et les « même prix » (moins de 1 € de moins que le trajet montré
 *    juste plus rapide) ;
 *  - l'escalier : du plus rapide, marche par marche, chacune rapportant au moins 2 € et 1 € toutes les `n` min ;
 *    le choix en est une marche ;
 *  - les variantes (« Voir N trajets de plus ») : tous les autres, moins chers que le plus rapide.
 * Sans limite de temps (`limite` : Infinity, le cran Max), le choix est `max` : depuis la dernière marche, on continue tant
 * qu'un trajet rapporte au moins 2 € et 1 € toutes les `nMax` min (SEUIL_MAX). C'est une marche, ou la variante montrée après.
 * `souplesse` : dépassement toléré du détour (SOUPLESSE ; 0 : la limite est stricte, pour un détour choisi à la main).
 * `affaire` : la limite peut être dépassée pour une très bonne affaire (AFFAIRE).
 * `presse` : le choix s'arrête au plus rentable du détour (versRentable), et `casse` dit que c'est avant sa fin.
 * `front` : les trajets non dominés, qui ne dépendent ni du détour ni du seuil. `ligne` : les mêmes sans les retirés, la courbe
 * du graphique ; aucun trajet affiché ne passe dessous (3.54.0).
 * `marchesMax` : l'escalier sans limite de temps (ne change pas avec le détour choisi).
 * Les numéros des trajets (`numeros` : indice → n°) ne dépendent pas de la limite : changer de détour
 * ne renumérote rien. Tous les indices renvoyés sont ceux de `items`.
 */
export function classer(items, limite = LIMITE_DEF, n = MIN_PAR_EURO, nMax = Math.max(n, SEUIL_MAX), souplesse = SOUPLESSE, { presse = false, affaire = false, pres = PRES_DEF } = {}) {
  const parTemps = (a, b) => items[a].min - items[b].min || items[a].eur - items[b].eur;
  const dom = domines(items);
  const front = items.map((_, i) => i).filter(i => !dom.has(i)).sort(parTemps);
  const pts = front.map(i => items[i]);
  const souple0 = choixSouple(pts, limite, n, souplesse), souple = affaire ? versAffaire(pts, souple0, limite, n) : souple0;
  const cl = presse ? versRentable(pts, souple, n) : souple;
  let esc = cl.marches.map(j => front[j]), choisi = front[cl.choix];
  if (souplesse && limite !== Infinity) {
    const debut = esc.slice(0, esc.indexOf(choisi)), avant = i => debut.filter(j => j !== i && items[j].min < items[i].min);
    const g = versAires(items, versGrande(items, choisi, debut.at(-1), n), i => avant(i).at(-1), n, pres);
    if (g !== choisi) {   // il peut être dominé, de peu : il devient quand même une marche
      const l = [...new Set([...front, g])].sort(parTemps);
      esc = [...avant(g), g, ...chemin(l.map(i => items[i]), l.indexOf(g), Infinity, n).map(j => l[j])]; choisi = g;
    }
  }
  const sansLimite = choixLimite(pts, Infinity, n).marches, marchesMax = sansLimite.map(j => front[j]);
  const max = front[chemin(pts, sansLimite.at(-1), Infinity, nMax).at(-1) ?? sansLimite.at(-1)];
  const prixRapide = items[esc[0]].eur;
  const doublon = i => esc.some(j => Math.abs(items[j].min - items[i].min) < MEME_TEMPS && items[j].eur <= items[i].eur);
  const autres = front.filter(i => !esc.includes(i));
  // Les autres trajets, du plus rapide au plus lent : montrés s'ils font gagner au moins 1 € par rapport au trajet
  // montré juste plus rapide (le moins cher des trajets montrés plus rapides : le front est trié par prix décroissant).
  const variantes = esc.includes(max) ? [] : [max], montres = [...esc, ...variantes];
  for (const i of autres) {
    if (i === max || items[i].eur >= prixRapide || doublon(i)) continue;
    const ref = Math.min(...montres.filter(j => items[j].min <= items[i].min).map(j => items[j].eur));
    if (ref - items[i].eur < MEME_PRIX) continue;
    variantes.push(i); montres.push(i);
  }
  variantes.sort(parTemps);
  const reste = items.map((_, i) => i).filter(i => !esc.includes(i) && !variantes.includes(i)).sort(parTemps);
  const sansGain = i => prixRapide - items[i].eur < MEME_PRIX;   // même prix que le plus rapide, ou plus cher
  const retires = reste.filter(sansGain), masques = reste.filter(i => !sansGain(i));
  const fixes = [...marchesMax, ...front.filter(i => !marchesMax.includes(i))];
  const numeros = new Map([...fixes, ...items.map((_, i) => i).filter(i => dom.has(i)).sort(parTemps)].map((i, k) => [i, k + 1]));
  return {
    rapide: esc[0], escalier: esc, variantes, masques, retires, marchesMax, front: front.includes(choisi) ? front : [...front, choisi].sort(parTemps), ligne: front.filter(i => !retires.includes(i)), max,
    choix: limite === Infinity ? max : choisi, numeros, casse: cl.choix !== souple.choix
  };
}

/** Pressé prend le plus rentable (3.60.0, idée de l'auteur) : la marche où l'escalier casse, si chaque minute de plus rapporte
 *  ensuite au moins CASSURE fois moins. Avant, il allait au bout de son détour : 13 € pour 26 min, après 28 € pour 2 min. */
export const CASSURE = 2;
/** `marches` : indices de `items`, du plus rapide au choix du détour accepté. La cassure est la marche la plus loin sous la
 *  droite qui joint ces deux bouts. Renvoie l'indice choisi : le dernier si rien ne casse nettement. */
export function plusRentable(items, marches) {
  const a = items[marches[0]], fin = marches.at(-1), z = items[fin];
  let b = -1, creux = 1e-9;
  for (const i of marches.slice(1, -1)) {
    const c = (a.eur - items[i].eur) / (a.eur - z.eur) - (items[i].min - a.min) / (z.min - a.min);
    if (c > creux) { creux = c; b = i; }
  }
  if (b < 0) return fin;
  const parMin = (x, y) => (x.eur - y.eur) / (y.min - x.min);
  return parMin(a, items[b]) >= CASSURE * parMin(items[b], z) ? b : fin;
}

// Pressé, de bout en bout : le plus rentable parmi les marches du détour et les trajets qu'elles sautent. Une marche peut en
// remplacer une autre pour 1,70 € de moins et 6 min de plus (voir chemin) : la première, 15 € pour 18 min, compte aussi (3.62.3).
function versRentable(items, cl, n) {
  const marches = cl.marches.slice(0, cl.marches.indexOf(cl.choix) + 1);
  const sautes = items.map((_, i) => i).filter(i => i < cl.choix && !marches.includes(i) && rentable(items[marches.filter(j => j < i).at(-1) ?? i], items[i], n));
  const choix = plusRentable(items, [...marches, ...sautes].sort((a, b) => a - b));
  return cl.marches.includes(choix) ? { ...cl, choix } : { choix, marches: [...marches.filter(j => j < choix), choix, ...chemin(items, choix, Infinity, n)] };
}

/** Le classement pour une pastille (indice de CRANS) : le détour accepté selon la durée du plus rapide (`minRapide`), et pour
 *  Pressé, le plus rentable dans ce détour. Une très bonne affaire juste après la limite compte pour Pressé et Équilibré, pas au
 *  quotidien (une minute y coûte cher chaque jour). Mêmes champs que classer, plus `casse` : le choix s'arrête avant la fin du détour. */
export function classerCran(items, minRapide, cran = CRAN_DEF, n = MIN_PAR_EURO, nMax = undefined, pres = PRES_DEF) {
  return classer(items, detourAuto(minRapide, cran), n, nMax, SOUPLESSE, { presse: cran === 0, affaire: cran < 2 && !estQuotidien(minRapide), pres });
}

/** Les classements des quatre pastilles. Deux pastilles voisines au même prix et au même temps, tels qu'affichés (à l'euro et à la
 *  minute), n'en font qu'une : la suivante prend le trajet de la précédente (3.66.0, décision de l'auteur). De même si la suivante coûte plus
 *  sans aller plus vite : les aires pouvaient départager l'une et pas l'autre (3.76.0). */
export function classerCrans(items, minRapide, n = MIN_PAR_EURO, nMax = undefined, pres = PRES_DEF) {
  const inutile = (a, b) => ecartT(a.min, b.min) >= 0 && Math.round(b.eur) >= Math.round(a.eur);   // ni plus rapide, ni moins cher
  return CRANS.map((_, c) => classerCran(items, minRapide, c, n, nMax, pres))
    .reduce((l, k) => [...l, l.length && l.at(-1).choix !== k.choix && inutile(items[l.at(-1).choix], items[k.choix]) ? { ...l.at(-1), casse: false } : k], [])
    .map((k, c, l) => (c === 1 && items[k.choix].eur - items[l[2].choix].eur < PAS_EUR ? entreDeux(items, l[0].choix, k, n)
      : c === 0 && k.choix === l[1].choix && k.choix === l[2].choix && !estQuotidien(minRapide) ? avant(items, k, n) : k));
}

/** Pressé au même trajet qu'Équilibré et Économe (3.85.0, l'auteur veut au moins trois propositions) : il s'arrête à une marche d'avant.
 *  Elle doit valoir le coup : un quart du gain au moins, trois quarts du détour au plus. La moins chère l'emporte. Aucune : ils restent ensemble. */
const PART_AVANT = 0.25;
function avant(items, k, n) {
  const a = items[k.rapide], z = items[k.choix];
  const l = [...k.escalier, ...k.variantes].filter(i => a.eur - items[i].eur >= PART_AVANT * (a.eur - z.eur) && items[i].min - a.min <= (1 - PART_AVANT) * (z.min - a.min)
    && items[i].min > a.min && items[i].eur > z.eur && rentable(a, items[i], n));
  return l.length ? arreter(items, k, l.reduce((x, y) => (items[y].eur < items[x].eur ? y : x)), n) : k;
}

/** Équilibré au même trajet qu'Économe, ou à moins d'une marche de lui (3.77.1 : pour 55 centimes d'écart, il sautait de 106 à 84 €), prend
 *  la marche du milieu (3.77.0, accord de l'auteur, déçu de voir trois pastilles n'en faire qu'une) : celle qui passe le plus loin sous la droite de Pressé (`p`) à Économe. Les aires n'y changent rien : c'est le meilleur palier.
 *  Sans marche sous cette droite, il reste avec Économe : un trajet moins intéressant ne sert pas à remplir une pastille. */
function entreDeux(items, p, k, n) {
  const a = items[p], z = items[k.choix], loin = x => (a.eur - x.eur) / (a.eur - z.eur) - (x.min - a.min) / (z.min - a.min);
  const l = [...k.escalier, ...k.variantes].filter(i => items[i].min > a.min && items[i].min < z.min && rentable(a, items[i], n) && rentable(items[i], z, n) && loin(items[i]) > 0);
  if (!l.length) return k;
  return arreter(items, k, l.reduce((x, y) => (loin(items[y]) > loin(items[x]) ? y : x)), n);
}
/** Le classement `k`, arrêté au trajet `choix` de son escalier ou de ses variantes. */
function arreter(items, k, choix, n) {
  if (k.escalier.includes(choix)) return { ...k, choix, casse: true };
  // Un trajet que l'escalier sautait : les marches repartent de lui, celles qu'il remplace restent montrées.
  const escalier = [...k.escalier.filter(i => items[i].min < items[choix].min), choix, ...chemin(k.front.map(i => items[i]), k.front.indexOf(choix), Infinity, n).map(i => k.front[i])];
  return { ...k, choix, casse: true, escalier, variantes: [...k.escalier, ...k.variantes].filter(i => !escalier.includes(i)).sort((x, y) => items[x].min - items[y].min) };
}

/** La liste des trajets (3.46.0, décision de l'auteur) : au plus LIGNES_MAX lignes, et 2 % du prix entre deux lignes. */
export const LIGNES_MAX = 10, ECART_LIGNES = 0.02;
/**
 * Les lignes de la liste : `montres` (indices de `items`), sans les marches trop serrées. On retire une à une celle qui est la
 * plus proche en prix d'une voisine, jusqu'à ce que toutes soient espacées et que la liste soit assez courte. `tenus` : jamais
 * retirés (le plus rapide, les pastilles, le trajet choisi…). Rien d'autre ne change : le graphique et la carte gardent tout.
 */
export function lignesListe(items, montres, tenus, max = LIGNES_MAX) {
  const l = [...new Set(montres)].sort((a, b) => items[a].min - items[b].min || items[b].eur - items[a].eur);
  const pas = Math.max(PAS_EUR, ECART_LIGNES * Math.max(...l.map(i => items[i].eur)));
  const ecart = k => Math.min(...[l[k - 1], l[k + 1]].filter(j => j !== undefined).map(j => Math.abs(items[j].eur - items[l[k]].eur)));
  for (;;) {
    const libres = l.map((_, k) => k).filter(k => !tenus.includes(l[k]));
    if (!libres.length) return l;
    const k = libres.reduce((a, b) => (ecart(b) < ecart(a) ? b : a));
    if (l.length <= max && ecart(k) >= pas) return l;
    l.splice(k, 1);
  }
}

/** Les parts d'un prix, arrondies pour que les additions tombent juste : conso (carburant) + usure + péage. L'écart d'arrondi va
 *  à l'usure, une estimation : le péage est un vrai prix, celui de la feuille de route (3.64.2 : 4,20 € s'y lisait 5 €). Remboursé
 *  (voyage pro), il est hors du prix : l'ôter quand même vidait l'usure (3.67.0 : 6 € au lieu de 28). `cents` : au centime (petit trajet, 3.92.0). */
export function parts(c, cents = false) {
  const u = cents ? 100 : 1, r = v => Math.round(v * u), tot = r(c.eur), conso = r(c.fuel), peage = c.rembourse ? 0 : r(c.toll);
  return { tot: tot / u, conso: conso / u, usure: (tot - conso - peage) / u, peage: peage / u };
}

/**
 * Déplacement pro : ce que rapporte un trajet une fois remboursé. Les IK (`ik` €/km) se comptent sur une
 * distance de référence fixe `refKm` (celle du trajet le plus rapide, que l'employeur peut vérifier) ;
 * le péage est remboursé au réel, il s'annule. Montants arrondis pour que les additions tombent juste.
 * Renvoie {ik, marge}.
 */
export function margePro(c, ik, refKm) {
  const ikTot = Math.round(ik * refKm);
  return { ik: ikTot, marge: ikTot - Math.round(c.fuel + c.wear) };
}
