// Vent prévu (Open-Meteo, sans clé) : un vent moyen pour tout le trajet, à l'heure de passage, une seule requête par recherche.

import { fetchDelai } from './routing.js';
import { garde } from './garde.js';

const fetchVent = garde(fetchDelai(), { vie: 3600e3 });   // prévision gardée le temps de l'onglet, une heure au plus (garde.js)

export const OPEN_METEO = 'https://api.open-meteo.com/v1/forecast';

/** Trois points : départ, milieu, arrivée (décision du 11 décembre 2026 : un vent moyen suffit, pas de grille). */
export function pointsVent(a, b) {
  const r = x => +x.toFixed(3);
  return [a, { lat: (a.lat + b.lat) / 2, lon: (a.lon + b.lon) / 2 }, b].map(p => ({ lat: r(p.lat), lon: r(p.lon) }));
}

const heureUTC = ms => new Date(ms).toISOString().slice(0, 13) + ':00';
/** URL de la requête : vent à 10 m heure par heure (km/h, direction d'où il vient), de l'heure passée aux 24 suivantes,
 *  pour tous les points (2.13.0 ; avant : le vent du moment). Trois points, 24 heures, deux variables : trois appels
 *  comptés par Open-Meteo, comme avant. `depart` (ms) : les mêmes 24 heures autour d'un départ choisi (3.62.0). */
export const urlVent = (pts, depart = null) => `${OPEN_METEO}?latitude=${pts.map(p => p.lat).join(',')}&longitude=${pts.map(p => p.lon).join(',')}`
  + `&hourly=wind_speed_10m,wind_direction_10m&${depart ? `start_hour=${heureUTC(depart - 36e5)}&end_hour=${heureUTC(depart + 23 * 36e5)}` : 'past_hours=1&forecast_hours=24'}` + '&timeformat=unixtime&wind_speed_unit=kmh';

/** Le vent d'un point à l'instant t (secondes) : l'heure prévue la plus proche ({v, dir, t}), sinon null. */
function ventA(d, t) {
  const h = d?.hourly, ok = (v, dir) => Number.isFinite(v) && Number.isFinite(dir);
  let mieux = null;
  if (h && Array.isArray(h.time)) {
    h.time.forEach((ti, i) => {
      const v = h.wind_speed_10m?.[i], dir = h.wind_direction_10m?.[i];
      if (ok(v, dir) && (!mieux || Math.abs(ti - t) < Math.abs(mieux.t - t))) mieux = { v, dir, t: ti };
    });
  }
  return mieux;
}

/**
 * Vent moyen à l'heure de passage : départ à t0, milieu à mi-parcours, arrivée à t0 + `minutes` (points répartis
 * ainsi dans l'ordre de la réponse : un objet pour un point, une liste sinon). Moyenne en vecteurs (un vent d'ouest et
 * un vent d'est s'annulent). Renvoie le champ de vent, le même partout ({v: km/h, dir: degrés d'où il vient}), avec
 * `cle` (les heures lues : le calcul n'est refait que si elles changent), ou null si la réponse est inutilisable.
 */
export function lireVent(json, minutes = 0, t0 = Date.now()) {
  const pts = Array.isArray(json) ? json : [json], n = pts.length;
  const vents = pts.map((d, i) => ventA(d, t0 / 1000 + minutes * 60 * (n > 1 ? i / (n - 1) : 0))).filter(Boolean);
  if (!vents.length) return null;
  const rad = Math.PI / 180;
  let x = 0, y = 0;
  for (const c of vents) { x += c.v * Math.sin(c.dir * rad); y += c.v * Math.cos(c.dir * rad); }
  x /= vents.length; y /= vents.length;
  const moyen = { v: Math.hypot(x, y), dir: (Math.atan2(x, y) / rad + 360) % 360 };
  const champ = () => moyen;
  champ.moyen = moyen;
  champ.cle = vents.map(c => c.t).join(',');
  return champ;
}

/** Prévision de vent sur le trajet a → b : la réponse d'Open-Meteo, à lire avec lireVent une fois la durée connue ; null
 *  en cas d'échec (le calcul se fait alors sans vent). */
export async function ventPrevu(a, b, depart = null, fetchFn = fetchVent) {
  try {
    const r = await fetchFn(urlVent(pointsVent(a, b), depart));
    if (!r.ok) return null;
    const json = await r.json();
    return lireVent(json) ? json : null;
  } catch (e) { return null; }
}
