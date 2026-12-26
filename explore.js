// Exploration, à la fin de chaque recherche : de nouvelles combinaisons de morceaux de trajet.
// Fonctions pures, sans réseau ni DOM, testées sous Node (tests/explore.test.js).
import { dkm, joindre } from './mixtes.js';
import { villesEtapes, villesEcart } from './villes.js';
import { detourAuto } from './cost.js';
import { RAPIDE, LIBRE, MODERE } from './routing.js';

/** Clé d'un morceau de trajet : chaque morceau n'est calculé qu'une fois, puis réutilisé (recherche par étapes
 *  comprise). */
export const cleMorceau = (a, b, prof) => `${a.lat.toFixed(4)},${a.lon.toFixed(4)}>${b.lat.toFixed(4)},${b.lon.toFixed(4)}|${JSON.stringify(prof.auto)}`;

const pt = p => ({ lat: p[0], lon: p[1] });

/**
 * Le plan d'exploration : une liste de combinaisons, chacune faite de morceaux [de, vers, réglage].
 *  - G1, entrées et sorties d'autoroute des trajets trouvés : « sans autoroute jusqu'à l'entrée, puis
 *    le plus rapide », et « le plus rapide jusqu'à la sortie, puis sans autoroute » (8 de chaque au plus) ;
 *  - G2, double bascule : sans autoroute, autoroute de l'entrée à la sortie, puis sans autoroute (10 paires) ;
 *  - G3, 5 villes étapes, variantes des deux côtés (3 réglages × 3 réglages) ;
 *  - G4, 6 villes à l'écart de toutes les routes trouvées, puis 3 à l'écart des seules routes rapides (détour Économe au
 *    plus), au péage modéré (3.47.0 et 3.48.0) : une route lente qui traverse Roanne ne dit rien de la bonne route par Roanne.
 * Dans l'ordre où elles rapportent (ORDRE, 3.67.0) : au banc, le bon prix arrive un tiers plus tôt, et le résultat final est le même.
 * `routes` : trajets analysés (avec `ech`, voir cost.js analyse) ; `a`, `b` : {lat, lon}.
 */
const ORDRE = ['ecart', 'double', 'ville', 'entree', 'sortie'];
export function planExploration(routes, a, b, { marge = 20, ecart = 15, maxEch = 8, maxPaires = 10, villes } = {}) {
  const A = [a.lat, a.lon], B = [b.lat, b.lon], plan = [];
  const ech = [];
  for (const r of routes) for (const e of r.ech || []) {
    if (dkm(e.p, A) < marge || dkm(e.p, B) < marge) continue;
    if (!ech.some(x => x.type === e.type && dkm(x.p, e.p) < ecart)) ech.push(e);
  }
  const entrees = ech.filter(e => e.type === 'entree').slice(0, maxEch);
  const sorties = ech.filter(e => e.type === 'sortie').slice(0, maxEch);
  for (const e of entrees) plan.push({ gen: 'entree', morceaux: [[a, pt(e.p), LIBRE], [pt(e.p), b, RAPIDE]] });
  for (const s of sorties) plan.push({ gen: 'sortie', morceaux: [[a, pt(s.p), RAPIDE], [pt(s.p), b, LIBRE]] });
  let paires = 0;
  for (const e of entrees) for (const s of sorties) {
    if (paires >= maxPaires || dkm(e.p, s.p) < 30 || dkm(A, e.p) >= dkm(A, s.p)) continue;
    paires++;
    plan.push({ gen: 'double', morceaux: [[a, pt(e.p), LIBRE], [pt(e.p), pt(s.p), RAPIDE], [pt(s.p), b, LIBRE]] });
  }
  for (const v of villesEtapes(routes, { n: 5, popMin: 30000, ...(villes ? { villes } : {}) })) {
    const V = { lat: v.lat, lon: v.lon };
    for (const p1 of [RAPIDE, MODERE, LIBRE]) for (const p2 of [RAPIDE, MODERE, LIBRE]) {
      plan.push({ gen: 'ville', ville: v.nom, morceaux: [[a, V, p1], [V, b, p2]] });
    }
  }
  const t = r => r.min0 ?? r.min, t0 = Math.min(...routes.map(t)), rapides = routes.filter(r => t(r) <= t0 + detourAuto(t0, 2));
  const choix = villes ? { villes } : {}, loin = villesEcart(routes, a, b, choix);
  loin.push(...villesEcart(rapides, a, b, { ...choix, n: 3, evite: loin }));
  for (const v of loin) {
    const V = { lat: v.lat, lon: v.lon };
    plan.push({ gen: 'ecart', ville: v.nom, morceaux: [[a, V, MODERE], [V, b, MODERE]] });
  }
  const doux = c => (c.gen === 'ville' && c.morceaux.some(([, , p]) => p === MODERE) ? 10 : 0);
  return plan.sort((x, y) => doux(x) - doux(y) || ORDRE.indexOf(x.gen) - ORDRE.indexOf(y.gen));   // tri stable : l'ordre de chaque groupe reste
}

/** Nombre de morceaux distincts à calculer pour un plan (le coût en requêtes), sans ceux déjà `connus` (clés). */
export const coutPlan = (plan, connus = new Set()) => new Set(plan.flatMap(c => c.morceaux.map(m => cleMorceau(...m))).filter(k => !connus.has(k))).size;

/** Toutes les façons d'enchaîner les variantes de chaque morceau : [[a1, a2], [b1]] → [[a1, b1], [a2, b1]]. */
export const produit = listes => listes.reduce((acc, l) => acc.flatMap(x => l.map(y => [...x, y])), [[]]);

/** Assemble une suite de morceaux analysés en un trajet, décrit selon le générateur. */
export function assembler(parts, comb) {
  const ref = r => r.refs.find(x => x[0] === 'A') || r.refs[0] || 'autoroute';
  const texte = {
    entree: `Sans autoroute sur ${Math.round(parts[0].km)} km, puis ${ref(parts[1])}`,
    sortie: `${ref(parts[0])} sur ${Math.round(parts[0].km)} km, puis sans autoroute`,
    double: `Sans autoroute, puis ${ref(parts[1])} sur ${Math.round(parts[1].km)} km, puis sans autoroute`,
    ville: `Par ${comb.ville}, variantes des deux côtés`,
    ecart: `Par ${comb.ville}, à l'écart des autres routes`
  }[comb.gen];
  return { ...parts.reduce((x, y) => joindre(x, y, { texte })), explore: true };
}

