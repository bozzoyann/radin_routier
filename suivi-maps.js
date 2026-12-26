// Étapes du lien Maps (3.72.0). Maps refait sa route entre les étapes du lien : avec trois, un trajet qui ne prend l'autoroute que
// par morceaux partait ailleurs sur 76 km (essai du 25 décembre 2026). On demande donc à un GPS (TomTom) sa route avec les mêmes
// étapes, et on en ajoute une au milieu du plus long écart, tant qu'il en reste. Une étape de trop s'annonce en route : on n'en
// pose que là où il faut. Sans clé TomTom, rien ne change : trois étapes.

import { TOMTOM } from './trafic.js';
import { decode } from './cost.js';
import { dkm, plusProche, reechantillonne, horsBouts } from './mixtes.js';

export const ETAPES_MAX = 9;     // au plus dans l'appli Google Maps (trois dans un navigateur mobile)
export const PRES_KM = 0.1;      // plus près : la même route
export const PAREIL_KM = 0.3;    // une étape gênante retirée ne laisse pas plus d'écart que ça
export const ASSEZ_KM = 3;       // écart total laissé : un échangeur, une rue du centre

const fixe = p => `${p[0].toFixed(5)},${p[1].toFixed(5)}`;
/** Adresse de la route la plus rapide par ces points (GET), avec les mêmes consignes que le lien Maps. */
export const urlGps = (points, { sansPeage = false, sansBac = false } = {}) => `${TOMTOM}/${points.map(fixe).join(':')}/json?apiVersion=2&traffic=live${sansPeage ? '&avoid=tollRoads' : ''}${sansBac ? '&avoid=ferries' : ''}&routeRepresentation=encodedPolyline`;

/** Tracé de la réponse, ou null. */
export function lireGps(j) {
  const l = j && j.routes && j.routes[0] && j.routes[0].legs;
  const pts = Array.isArray(l) ? l.flatMap(x => (x.encodedPolyline ? decode(x.encodedPolyline, x.encodedPolylinePrecision || 5) : (x.points || []).map(p => [p.latitude, p.longitude]))) : [];
  return pts.length > 1 ? pts : null;
}

const long = pts => pts.reduce((s, p, i) => (i ? s + dkm(pts[i - 1], p) : 0), 0);

/** Ce que le GPS ne suit pas du tracé `pts`, ses deux bouts mis à part : `hors`, km en tout ; `p`, le milieu du plus long morceau (null : tout est suivi). */
export function ecart(pts, gps, pres = PRES_KM) {
  const R = reechantillonne(pts, 0.25), libre = horsBouts(R), loin = R.map(p => libre(p) && plusProche(gps, 0, gps.length - 1, p, pres)[0] > pres);
  let hors = 0, max = 0, p = null;
  for (let i = 0; i < R.length; i++) {
    if (!loin[i]) continue;
    let j = i, km = 0;
    while (j + 1 < R.length && loin[j + 1]) { km += dkm(R[j], R[j + 1]); j++; }
    hors += km;
    if (km > max) { max = km; p = R[Math.round((i + j) / 2)]; }
    i = j;
  }
  return { hors, p };
}

/** Points remis dans l'ordre du tracé. */
export const enOrdre = (points, pts) => points.map(p => [plusProche(pts, 0, pts.length - 1, p)[1], p]).sort((a, b) => a[0] - b[0]).map(x => x[1]);

/**
 * Complète les `etapes` d'un lien jusqu'à ce que le GPS suive `pts`. `suivre(etapes)` : promesse du tracé du GPS (null : on s'arrête
 * là) ; `poser(p, gps)` : déplace une étape mal placée (en pleine eau, juste avant une manœuvre). `gene(p)` : étape mal
 * placée sans remède (en ville, entre deux ronds-points), retirée si le GPS suit aussi bien sans elle, sinon
 * déplacée (3.97.0). Rend les étapes les plus fidèles : une étape qui fait faire un
 * détour (demi-tour sur l'autre chaussée) n'est pas gardée.
 */
export async function completer(pts, etapes, suivre, { max = ETAPES_MAX, assez = ASSEZ_KM, poser = p => p, gene = () => false } = {}) {
  const km = long(pts), note = gps => ecart(pts, gps).hors + Math.max(0, long(gps) - km);
  for (const p of etapes.filter(gene)) {
    const avec = await suivre(etapes), reste = etapes.filter(x => x !== p), sans = avec && await suivre(reste);
    if (!sans) break;
    const bien = note(avec) + PAREIL_KM;
    if (note(sans) <= bien) { etapes = reste; continue; }
    // Elle retient la route : ailleurs sur ce que le GPS quitterait sans elle, à un endroit dégagé.
    const q = poser(p, sans), l = enOrdre([...reste, q], pts), gps = gene(q) ? null : await suivre(l);
    if (gps && note(gps) <= bien) etapes = l;
  }
  let bon = etapes, mieux = Infinity, rates = 0;
  for (let l = etapes; ;) {
    const gps = await suivre(l);
    if (!gps) return bon;
    const { hors, p } = ecart(pts, gps), cout = note(gps);
    if (cout < mieux) { mieux = cout; bon = l; rates = 0; } else if (++rates > 1) return bon;
    if (hors <= assez || !p || l.length >= max) return bon;
    l = enOrdre([...l, poser(p, gps)], pts);
  }
}
