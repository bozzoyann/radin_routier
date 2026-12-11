// Vent prévu (Open-Meteo, sans clé) : un vent moyen pour tout le trajet, une seule requête par recherche.

import { fetchDelai } from './routing.js';

export const OPEN_METEO = 'https://api.open-meteo.com/v1/forecast';

/** Trois points : départ, milieu, arrivée (décision du 11 décembre 2026 : un vent moyen suffit, pas de grille). */
export function pointsVent(a, b) {
  const r = x => +x.toFixed(3);
  return [a, { lat: (a.lat + b.lat) / 2, lon: (a.lon + b.lon) / 2 }, b].map(p => ({ lat: r(p.lat), lon: r(p.lon) }));
}

/** URL de la requête : vent actuel à 10 m (km/h, direction d'où il vient) pour tous les points. */
export const urlVent = pts => `${OPEN_METEO}?latitude=${pts.map(p => p.lat).join(',')}&longitude=${pts.map(p => p.lon).join(',')}`
  + '&current=wind_speed_10m,wind_direction_10m&wind_speed_unit=kmh';

/** Lit la réponse (un objet pour un point, une liste sinon) et fait la moyenne des vents en vecteurs (un vent d'ouest
 *  et un vent d'est s'annulent). Renvoie le champ de vent, le même partout ({v: km/h, dir: degrés d'où il vient}),
 *  ou null si la réponse est inutilisable. */
export function lireVent(json) {
  const vents = (Array.isArray(json) ? json : [json]).map(d => d?.current)
    .filter(c => Number.isFinite(c?.wind_speed_10m) && Number.isFinite(c?.wind_direction_10m));
  if (!vents.length) return null;
  const rad = Math.PI / 180;
  let x = 0, y = 0;
  for (const c of vents) { x += c.wind_speed_10m * Math.sin(c.wind_direction_10m * rad); y += c.wind_speed_10m * Math.cos(c.wind_direction_10m * rad); }
  x /= vents.length; y /= vents.length;
  const moyen = { v: Math.hypot(x, y), dir: (Math.atan2(x, y) / rad + 360) % 360 };
  const champ = () => moyen;
  champ.moyen = moyen;
  return champ;
}

/** Vent moyen prévu sur le trajet a → b : le champ (lireVent), ou null en cas d'échec (le calcul se fait alors sans vent). */
export async function ventPrevu(a, b, fetchFn = fetchDelai(20000)) {
  try {
    const r = await fetchFn(urlVent(pointsVent(a, b)));
    return r.ok ? lireVent(await r.json()) : null;
  } catch (e) { return null; }
}
