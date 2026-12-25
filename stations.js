// Le plein le moins cher sur la route (3.67.0) : prix du jour de chaque station le long du trajet (même flux officiel que
// carburant.js), celles qui valent le détour. Une requête par trajet affiché, une fois la recherche finie.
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
/**
 * Les stations qui valent l'arrêt, dans l'ordre de la route : trois au plus, espacées. Le gain compte un plein de 40 L face au prix du
 * calcul (`prixRef`), moins le détour (`kmCout`, €/km). Écartées : trop loin, sans automate (peut-être fermées), sur l'autoroute, ou
 * au bord d'une autoroute dont on ne sort pas là, ou bien trop de minutes pour le gain (`seuil` : 1 € toutes les `seuil` min) : la mesure tranche ensuite.
 */
export function stationsUtiles(r, stations, { prixRef, kmCout = 0.2, n = 3, mini = 0.5, seuil = Infinity } = {}) {
  const temps = s => s.d * DETOUR / KMH * 60 / seuil, euros = s => s.gain - temps(s);   // les minutes, en euros ; le gain, elles payées
  const pts = r.pts, G = grossier(pts), total = G.at(-1)[2], hw = r.hw || [];
  const surAuto = i => hw.some(h => i >= h.i0 && i <= h.i1);
  const vues = stations.filter(s => s.h24 && !s.auto).map(s => {
    const o = situer(G, s.p), dep = dkm(s.p, pts[0]);
    const la = dep <= DEPART_KM && o.km <= DEPART_KM * 2 ? { d: Math.min(o.d, dep), km: o.km } : o.d <= PRES_KM && !surAuto(o.i) ? o : null;
    return la && { ...s, d: la.d, km: la.km, gain: gainPlein(s, la.d * DETOUR, { prixRef, kmCout }) };
  }).filter(s => s && s.gain >= mini && temps(s) <= 2 * s.gain).sort((a, b) => euros(b) - euros(a));
  const ecart = Math.max(3, total * 0.12), out = [];
  for (const s of vues) if (out.length < n && out.every(o => Math.abs(o.km - s.km) >= ecart)) out.push(s);
  return out.sort((a, b) => a.km - b.km);
}
/** Les stations qui valent leur détour, une fois celui-ci mesuré (`detours` : id → {km, min}, null si inconnu) : 1 € gagné toutes les `seuil` min, comme un trajet. */
export function valentLeDetour(l, detours, { seuil, mini = 0.5, ...prix }) {
  return l.map(s => { const d = detours.get(s.id); return d && { ...s, min: d.min, gain: gainPlein(s, d.km, prix) }; }).filter(s => s && s.gain >= mini && s.min <= s.gain * seuil);
}
/** Les points de passage pour Maps, la station comprise : elle prend la place du plus proche quand il y en a déjà `max`. */
export function passagesAvec(pts, passages, station, max = 3) {
  if (!station) return passages;
  const G = grossier(pts), km = p => situer(G, p).km;
  const l = passages.map(p => ({ p, km: km(p) }));
  while (l.length > max - 1) l.splice(l.reduce((m, x, i) => (Math.abs(x.km - station.km) < Math.abs(l[m].km - station.km) ? i : m), 0), 1);
  return [...l, { p: station.p, km: station.km }].sort((a, b) => a.km - b.km).map(x => x.p);
}
