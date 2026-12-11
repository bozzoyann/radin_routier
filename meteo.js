// Vent prévu (Open-Meteo, sans clé) : une seule requête par recherche, pour une grille de points autour du trajet.

export const OPEN_METEO = 'https://api.open-meteo.com/v1/forecast';
/** Pas de la grille (degrés, ≈ 55 km en latitude) et nombre de points au plus (on élargit le pas au-delà). */
export const PAS_GRILLE = 0.5, MAX_POINTS = 60;

/** Grille de points couvrant le rectangle des deux lieux, élargi d'un pas de chaque côté (les détours en sortent peu). */
export function grilleVent(a, b, pas = PAS_GRILLE, max = MAX_POINTS) {
  const s = Math.min(a.lat, b.lat) - pas, n = Math.max(a.lat, b.lat) + pas;
  const o = Math.min(a.lon, b.lon) - pas, e = Math.max(a.lon, b.lon) + pas;
  const nLat = Math.floor((n - s) / pas) + 1, nLon = Math.floor((e - o) / pas) + 1;
  if (nLat * nLon > max) return grilleVent(a, b, pas * 1.5, max);
  const pts = [];
  for (let i = 0; i < nLat; i++) for (let j = 0; j < nLon; j++)
    pts.push({ lat: +(s + i * pas).toFixed(3), lon: +(o + j * pas).toFixed(3) });
  return pts;
}

/** URL de la requête : vent actuel à 10 m (km/h, direction d'où il vient) pour tous les points. */
export const urlVent = pts => `${OPEN_METEO}?latitude=${pts.map(p => p.lat).join(',')}&longitude=${pts.map(p => p.lon).join(',')}`
  + '&current=wind_speed_10m,wind_direction_10m&wind_speed_unit=kmh';

/** Lit la réponse (un objet pour un point, une liste sinon) : le champ de vent, vent du point de grille le plus proche,
 *  ou null si la réponse est inutilisable. */
export function lireVent(json, pts) {
  const liste = Array.isArray(json) ? json : [json];
  const vents = liste.map((d, k) => ({ ...pts[k], v: d?.current?.wind_speed_10m, dir: d?.current?.wind_direction_10m }))
    .filter(p => Number.isFinite(p.v) && Number.isFinite(p.dir) && Number.isFinite(p.lat));
  if (!vents.length) return null;
  const champ = (lat, lon) => {
    let best = null, d0 = Infinity;
    const c = Math.cos(lat * Math.PI / 180);
    for (const p of vents) {
      const d = (p.lat - lat) ** 2 + ((p.lon - lon) * c) ** 2;
      if (d < d0) { d0 = d; best = p; }
    }
    return best;
  };
  champ.moyen = vents.reduce((t, p) => t + p.v, 0) / vents.length;   // km/h, pour l'affichage
  return champ;
}

/** Vent prévu autour du trajet a → b : le champ (lireVent), ou null en cas d'échec (le calcul se fait alors sans vent). */
export async function ventPrevu(a, b, fetchFn = fetch) {
  const pts = grilleVent(a, b);
  try {
    const r = await fetchFn(urlVent(pts));
    return r.ok ? lireVent(await r.json(), pts) : null;
  } catch (e) { return null; }
}
