// Le plein le moins cher sur la route (3.67.0) : prix du jour de chaque station le long du trajet (même flux officiel que
// carburant.js), une par portion du trajet. Une requête par trajet affiché, une fois la recherche finie.
import { API_CARBU, CHAMPS } from './carburant.js';
import { dkm, cumul } from './mixtes.js';
import { fetchDelai } from './routing.js';
import { garde } from './garde.js';

const fetchStations = garde(fetchDelai(), { vie: 3 * 3600e3 });

export const PLEIN_L = 40;       // litres du plein qui sert à chiffrer le gain
const PRES_KM = 1.5;             // à vol d'oiseau de la route
const DEPART_KM = 4;             // au départ, on accepte d'aller un peu plus loin : le quartier est connu
const DETOUR = 2.8;              // aller-retour, par les rues : km parcourus par km à vol d'oiseau
const KMH = 25;                  // sur ce détour, en ville : 2 à 4 min par km parcouru, mesuré sur onze stations
const AIRE_KM = 0.6;             // une aire d'autoroute borde la chaussée
const JOURS = 4;                 // prix plus vieux : ignorés

/** Le trajet découpé en boîtes [sud, ouest, nord, est] qui le contiennent, avec `marge` km autour. Quarante au plus : l'adresse reste courte. */
export function boites(pts, { marge = DEPART_KM, max = 40 } = {}) {
  const cum = cumul(pts), pas = Math.max(12, cum.at(-1) / max), out = [];
  let b = null, n = 0;
  pts.forEach(([la, lo], i) => {
    if (!b || cum[i] > n * pas) { b = [la, lo, la, lo]; out.push(b); n = Math.floor(cum[i] / pas) + 1; if (i) { const [a, o] = pts[i - 1]; etendre(b, a, o); } }
    etendre(b, la, lo);
  });
  return out.slice(0, max + 1).map(([s, o, n, e]) => { const dla = marge / 111.2, dlo = marge / (111.2 * Math.cos(s * Math.PI / 180)); return [s - dla, o - dlo, n + dla, e + dlo].map(x => +x.toFixed(3)); });
}
const etendre = (b, la, lo) => { b[0] = Math.min(b[0], la); b[1] = Math.min(b[1], lo); b[2] = Math.max(b[2], la); b[3] = Math.max(b[3], lo); };

/** Toutes les stations de ces boîtes qui vendent ce carburant, prix récent. */
export function urlStations(carbu, pts) {
  const c = CHAMPS[carbu];
  if (!c || !pts || pts.length < 2) return null;
  const p = new URLSearchParams({ select: `id,ville,adresse,pop,geom,horaires_automate_24_24 as h,${c}_prix as p`,
    where: `${c}_prix > 0 and ${c}_maj >= now(days=-${JOURS}) and (${boites(pts).map(b => `in_bbox(geom,${b.join(',')})`).join(' or ')})` });
  return `${API_CARBU.replace(/records$/, 'exports/json')}?${p}`;
}

/** « GIEN », « gien » → « Gien » ; les petits mots restent en minuscules. */
export const nomVille = s => (/[a-z][A-Z]|[A-Z][a-z]/.test(s = String(s || '').trim()) ? s : s.toLowerCase().replace(/(^|[\s'’-])([\p{L}])/gu, (m, a, l) => a + l.toUpperCase()).replace(/([\s-])(De|Du|Des|Le|La|Les|En|Sur|Sous|Et|Aux?|L|D)(?=[\s'’-])/gu, (m, a, x) => a + x.toLowerCase()));
export const lireStations = json => (Array.isArray(json) ? json : []).filter(x => x && x.p > 0 && x.geom && isFinite(x.geom.lat) && isFinite(x.geom.lon))
  .map(x => ({ id: x.id, ville: nomVille(x.ville), adresse: nomVille(x.adresse), auto: x.pop === 'A', h24: x.h === 'Oui', prix: x.p, p: [x.geom.lat, x.geom.lon] }));

/** Le tracé à un point tous les 300 m environ : [lat, lon, km depuis le départ, indice]. Largement assez fin pour « à 1,5 km ». */
function grossier(pts) {
  const cum = cumul(pts), out = [];
  pts.forEach((p, i) => { if (!i || i === pts.length - 1 || cum[i] - out.at(-1)[2] >= 0.3) out.push([p[0], p[1], cum[i], i]); });
  return out;
}
/** Les stations le long du tracé, ou null (hors ligne, service indisponible, pas de carburant au litre). */
export async function chercherStations(carbu, pts, fetchFn = fetchStations) {
  const url = urlStations(carbu, pts);
  if (!url) return null;
  try { const r = await fetchFn(url); return r.ok ? lireStations(await r.json()) : null; } catch (e) { return null; }
}

/** Où la station se trouve par rapport au trajet : {d : km à vol d'oiseau, km : km depuis le départ, i : point du tracé}. */
function situer(G, p) {
  let d = Infinity, i = 0, km = 0;
  const kx = Math.cos(p[0] * Math.PI / 180);
  for (let j = 1; j < G.length; j++) {
    const a = G[j - 1], b = G[j], ay = a[0] - p[0], by = b[0] - p[0];
    if (ay * by > 0 && Math.min(Math.abs(ay), Math.abs(by)) > 0.1) continue;   // loin au nord ou au sud
    const ux = (b[1] - a[1]) * kx, uy = b[0] - a[0], vx = (p[1] - a[1]) * kx, vy = -ay, l = ux * ux + uy * uy, f = l ? Math.max(0, Math.min(1, (ux * vx + uy * vy) / l)) : 0;
    const e = 111.2 * Math.hypot(vx - f * ux, vy - f * uy);
    if (e < d) { d = e; i = f < 0.5 ? a[3] : b[3]; km = a[2] + f * (b[2] - a[2]); }
  }
  return { d, km, i };
}

/** Euros gagnés sur un plein, le détour (`km`) payé. */
export const gainPlein = (s, km, { prixRef, kmCout = 0.2 }) => PLEIN_L * (prixRef - s.prix) - km * kmCout;
/** Les deux points du trajet entre lesquels mesurer le détour d'une station (routing.js detourPar) : 3 km avant, 3 km après ; dès le départ si elle est tout près. */
export function autour(pts, km, marge = 3) {
  const cum = cumul(pts), a = x => pts[Math.max(0, cum.findIndex(c => c >= Math.min(x, cum.at(-1))))];
  return km < marge ? [pts[0], a(2 * marge)] : [a(km - marge), a(km + marge)];
}
/** Le trajet en portions égales, de 200 km environ, trois au moins : une station chacune (3.83.0), car ni le réservoir ni le niveau au départ ne sont connus. */
const PORTION_KM = 200, PORTIONS = [3, 8];
const portions = total => Math.max(PORTIONS[0], Math.min(PORTIONS[1], Math.round(total / PORTION_KM)));
/** Un trajet court ne force pas à s'arrêter : seules les stations qui font gagner. Au-delà, il en faut une par portion, même plus chère. */
const COURT_KM = 100, ARRET_MIN = 5;   // minutes de détour au plus, quand la station ne rapporte rien
const A_SEC_KM = 15;   // parti presque à sec : une station de plus, dans les premiers km
/** À droite du sens de la marche : l'aire d'en face ne sert à rien. */
function aDroite(pts, i, p) {
  const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], kx = Math.cos(p[0] * Math.PI / 180);
  return (b[1] - a[1]) * kx * (p[0] - a[0]) - (b[0] - a[0]) * (p[1] - a[1]) * kx <= 0;
}
/** Une station mesurée vaut-elle l'arrêt ? 1 € gagné toutes les `seuil` min ; sur un long trajet (`long`), un détour court suffit. */
const vautArret = (s, { seuil, mini = 0.5, long }) => (s.gain >= mini && s.min <= s.gain * seuil) || (long && s.min <= ARRET_MIN);
/**
 * Une station au départ, puis une par portion du trajet, dans l'ordre de la route : la meilleure, minutes du détour comprises. Le gain compte un plein de
 * 40 L face au prix du calcul (`prixRef`), moins le détour (`kmCout`, €/km) ; négatif, la station coûte plus que la moyenne. `detours` :
 * ceux déjà mesurés (id → {km, min}, null si inconnu), les autres sont estimés. Écartées : trop loin, sans automate (peut-être fermées),
 * aire d'en face, et celles du bord d'une autoroute, sauf ses aires : on n'en sort pas là.
 */
export function stationsUtiles(r, stations, { prixRef, kmCout = 0.2, mini = 0.5, seuil = Infinity, detours = new Map() } = {}) {
  const pts = r.pts, G = grossier(pts), total = G.at(-1)[2], hw = r.hw || [], long = total >= COURT_KM;
  const surAuto = i => hw.some(h => i >= h.i0 && i <= h.i1);
  const euros = s => s.gain - s.min / seuil;   // les minutes, en euros ; le gain, elles payées
  const vues = stations.filter(s => s.auto || s.h24).map(s => {
    const o = situer(G, s.p), dep = dkm(s.p, pts[0]), auto = surAuto(o.i), m = detours.get(s.id);
    if (detours.has(s.id) && !m) return null;
    const la = s.auto ? (long && auto && o.d <= AIRE_KM && aDroite(pts, o.i, s.p) ? { d: 0, km: o.km } : null)
      : dep <= DEPART_KM && o.km <= DEPART_KM * 2 ? { d: Math.min(o.d, dep), km: o.km } : o.d <= PRES_KM && !auto ? o : null;
    if (!la) return null;
    const km = m ? m.km : la.d * DETOUR, min = m ? m.min : la.d * DETOUR / KMH * 60;
    const x = { ...s, km: la.km, min, gain: gainPlein(s, km, { prixRef, kmCout }) };
    return m ? vautArret(x, { seuil, mini, long }) && x : ((x.gain >= mini && min / seuil <= 2 * x.gain) || long) && x;   // pas encore mesurée : le doute profite
  }).filter(Boolean).sort((a, b) => euros(b) - euros(a));
  const n = portions(total), pas = total / n, prises = new Map();
  const loin = (s, part) => [...prises].every(([j, o]) => j < 0 || Math.abs(o.km - s.km) >= pas * part);
  for (const s of vues) {
    const k = long && s.km <= A_SEC_KM ? -1 : Math.min(n - 1, Math.floor(s.km / pas));
    if (!prises.has(k) && (k < 0 || loin(s, 0.36))) prises.set(k, s);
  }
  // Une portion sans station : une autre portion en donne deux, pour en garder trois au moins.
  if (long) for (const s of vues) if (prises.size < PORTIONS[0] && s.km > A_SEC_KM && loin(s, 0.2)) prises.set(n + prises.size, s);
  return [...prises.values()].sort((a, b) => a.km - b.km);
}
/** Les points de passage pour Maps, la station comprise : elle prend la place du plus proche quand il y en a déjà `max`. */
export function passagesAvec(pts, passages, station, max = 3) {
  if (!station) return passages;
  const G = grossier(pts), km = p => situer(G, p).km;
  const l = passages.map(p => ({ p, km: km(p) }));
  while (l.length > max - 1) l.splice(l.reduce((m, x, i) => (Math.abs(x.km - station.km) < Math.abs(l[m].km - station.km) ? i : m), 0), 1);
  return [...l, { p: station.p, km: station.km }].sort((a, b) => a.km - b.km).map(x => x.p);
}
