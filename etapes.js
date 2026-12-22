// Grands changements d'itinéraire du trajet sélectionné, en repères sur la carte :
// « A10 → Bordeaux », « Sortie 24, D960 par Cholet ». Fonctions pures, testées sous Node (tests/etapes.test.js).
import { villesTraversees } from './villes.js';
import { dkm, cumul } from './mixtes.js';

/** Fusionne les tronçons voisins de même numéro et rattache au précédent les tronçons sans numéro. */
function fusionne(liste) {
  const out = [];
  for (const t of liste) {
    const der = out.at(-1);
    if (der && (t.ref === null || t.ref === der.ref)) {
      der.km += t.km; der.i1 = Math.max(der.i1, t.i1); der.sortie = t.sortie || (t.ref === null ? der.sortie : null);
      if (!der.vers) der.vers = t.vers;
    } else out.push({ ...t });
  }
  return out;
}

/** Numéro d'origine d'une nationale déclassée : D389, D1089 → 89 (le département a ajouté un chiffre devant). */
const origine = ref => { const x = /^D(\d)(\d{2,3})$/.exec(ref || ''); return x ? String(+x[2]) : null; };

/**
 * Anciennes nationales : deux départementales voisines de même numéro d'origine (D389 puis D489, D1089, D2089 : l'ex-N89
 * renumérotée par chaque département) forment un seul tronçon, nommé « ex-N89 ».
 */
export function exNationales(liste) {
  const out = [];
  for (const t of liste) {
    const der = out.at(-1), o = origine(t.ref);
    if (der && o && !t.auto && !der.auto && (der.ex === o || origine(der.ref) === o)) {
      der.ref = `ex-N${o}`; der.ex = o; der.km += t.km; der.i1 = Math.max(der.i1, t.i1); der.sortie = t.sortie; der.vers = der.vers || t.vers;
    } else out.push({ ...t });
  }
  return out;
}

/**
 * Les `max` grands tronçons d'un trajet, dans l'ordre : on écarte d'abord ceux de moins de `minKm` km (ou de `part` de la
 * longueur du trajet), puis les plus
 * courts, jusqu'à n'en garder que `max` (un tronçon écarté prolonge le précédent, et deux voisins de même numéro se
 * rejoignent). Chaque étape : {ref, km, i0, i1, auto, vers, sortie, avant} (`avant` : l'étape précédente est une autoroute).
 */
export function grandsTroncons(troncons, { max = 5, minKm = 3, part = 0.06 } = {}) {
  let s = fusionne(troncons.map(t => ({ ...t, vers: t.vers === t.ref ? null : t.vers })));   // « A711 → A711 » : direction inutile
  // Seuil : `minKm`, ou `part` du trajet s'il est plus long (sur 200 km, une portion de 8 km n'est pas un grand changement).
  minKm = Math.max(minKm, part * s.reduce((x, t) => x + t.km, 0));
  s = fusionne(s.map(t => (t.ref !== null && t.km < minKm && s.length > 1 ? { ...t, ref: null } : t)));
  // Le premier tronçon sans numéro (rues du départ) ne compte pas.
  s = exNationales(s.filter(t => t.ref !== null));
  while (s.length > max) {
    let k = 0;
    for (let j = 1; j < s.length; j++) if (s[j].km < s[k].km) k = j;
    s = fusionne(s.map((t, j) => (j === k ? { ...t, ref: null } : t)));
    if (s[0]?.ref === null) s.shift();   // le plus court était le premier : on le retire simplement
  }
  return s.map((t, j) => ({ ...t, avant: j > 0 && s[j - 1].auto }));
}

/** Texte d'un repère : route et ville traversée (« A10 par Tours », « Sortie 24, D960 par Cholet ») ; sans ville, la
 *  direction des panneaux (« A10 → Bordeaux »), qui peut nommer une ville bien au-delà de l'arrivée. */
export function libelle(t, ville = null) {
  const sortie = t.avant && !t.auto && t.sortieAvant ? `Sortie ${t.sortieAvant}, ` : '';
  return `${sortie}${t.ref}${ville ? ` par ${ville}` : t.vers ? ` → ${t.vers}` : ''}`;
}

/** Point du tracé `d` km après l'indice `i0` (sans dépasser `i1`) : le repère se pose sur la route qu'il nomme, vers son
 *  milieu (40 % : loin des départ et arrivée, souvent chargés, et à côté du prix, posé au milieu du trajet). */
export function pointApres(pts, i0, i1, d) {
  let s = 0;
  for (let j = i0 + 1; j <= Math.min(i1, pts.length - 1); j++) {
    s += dkm(pts[j - 1], pts[j]);
    if (s >= d) return pts[j];
  }
  return pts[Math.min(i1, pts.length - 1)] || pts[i0];
}

/**
 * Repères du trajet `r` (résultat de cost.js analyse ou de mixtes.js joindre) : [{p: [lat, lon], ps, texte}] ;
 * `ps` : emplacements possibles le long de la route nommée, du meilleur au moins bon (`p` = le premier).
 * Au plus `max`. Aucun repère si le trajet n'a qu'un tronçon de rues sans numéro.
 */
const longueur = pts => cumul(pts).at(-1);
/** Distance aux bouts sous laquelle une ville ne compte pas comme ville de passage : 8 % du trajet, au moins 15 km
 *  (sinon, sur un départ de Paris, les villes de passage seraient Massy, Palaiseau et Versailles). */
const margeBouts = pts => Math.max(15, 0.08 * longueur(pts));

export function etapes(r, { max = 5, villes } = {}) {
  const s = grandsTroncons(r.troncons || [], { max });
  const marge = r.pts && r.pts.length > 1 ? margeBouts(r.pts) : 15, A = r.pts?.[0], B = r.pts?.at(-1);
  const loinDesBouts = v => dkm(v.p, A) >= marge && dkm(v.p, B) >= marge;
  return s.map((t, j) => {
    const sortieAvant = j > 0 ? s[j - 1].sortie : null;
    if (j > 0 && t.vers === s[j - 1].vers) t = { ...t, vers: null };   // même direction que le repère précédent : inutile de la répéter
    // Ville repère traversée (tronçon d'au moins 15 km, pour ne pas nommer le village voisin) : la plus peuplée,
    // à 6 km au plus d'une autoroute ou d'une nationale (elles contournent les villes), 3 km d'une départementale,
    // loin du départ et de l'arrivée.
    const seg = r.pts.slice(t.i0, t.i1 + 1);
    const ville = t.km >= 15 && seg.length > 1 ? villesTraversees(seg, { rayon: t.auto || t.ref[0] === 'N' ? 6 : 3, marge: 5, max: 50, ecart: 0, detail: true, ...(villes ? { villes } : {}) })
      .filter(loinDesBouts).sort((a, b) => b.pop - a.pop)[0]?.nom ?? null : null;
    const ps = [0.4, 0.25, 0.6, 0.15, 0.8].map(f => pointApres(r.pts, t.i0, t.i1, f * t.km));
    return { p: ps[0], ps, texte: libelle({ ...t, sortieAvant }, ville) };
  });
}

/**
 * Grandes villes de passage du trajet `r`, à nommer sur la carte : les `max` plus peuplées à moins de `rayon` km du
 * tracé, d'au moins `popMin` habitants, loin du départ et de l'arrivée (voir margeBouts), espacées d'au moins `ecart`
 * du trajet (10 %), sans celles que les étiquettes de route nomment déjà (`deja`, qui comptent pour l'espacement).
 * Renvoie [{nom, p: [lat, lon]}], dans l'ordre du trajet.
 */
export function villesDePassage(r, { max = 4, popMin = 0, rayon = 5, ecart = 0.1, deja = [], villes } = {}) {
  if (!r.pts || r.pts.length < 2) return [];
  const L = longueur(r.pts);
  const toutes = villesTraversees(r.pts, { rayon, marge: margeBouts(r.pts), max: 100, ecart: 0, detail: true, ...(villes ? { villes } : {}) });
  const prises = toutes.filter(v => deja.includes(v.nom)), gardees = [];
  for (const v of toutes.filter(v => v.pop >= popMin && !deja.includes(v.nom)).sort((a, b) => b.pop - a.pop)) {
    if (gardees.length < max && [...prises, ...gardees].every(x => Math.abs(x.at - v.at) >= ecart * L)) gardees.push(v);
  }
  return gardees.sort((a, b) => a.at - b.at).map(v => ({ nom: v.nom, p: v.p }));
}

/**
 * Où écrire le prix d'un trajet sur la carte : ses points les plus éloignés des autres trajets dessinés, du plus à part au
 * moins à part, assez espacés entre eux. `pts` : le tracé ; `autres` : les autres tracés ; `n` : points rendus au plus.
 * Seul sur la carte : son milieu.
 */
export function pointsAPart(pts, autres, n = 5) {
  const L = pts.length, k = Math.cos((pts[0][0] * Math.PI) / 180), d2 = (p, q) => (p[0] - q[0]) ** 2 + ((p[1] - q[1]) * k) ** 2;
  const N = Math.min(40, L), essais = Array.from({ length: N }, (_, i) => pts[Math.round((0.08 + 0.84 * i / Math.max(1, N - 1)) * (L - 1))]);
  if (!autres.length) return [essais[essais.length >> 1]];
  const reste = autres.flatMap(a => a.filter((_, i) => i % 4 === 0));
  const notes = essais.map(p => ({ p, d: Math.min(...reste.map(q => d2(p, q))) })).sort((a, b) => b.d - a.d);
  const ecart = d2(pts[0], pts[L - 1]) / 400, out = [];   // un vingtième de la distance à vol d'oiseau
  for (const { p } of notes) if (out.length < n && out.every(q => d2(p, q) > ecart)) out.push(p);
  return out;
}

// Un tracé réduit à une grille : le premier point de chaque case de `pas` degrés (0,01 : environ 1 km), et le numéro de la case.
// Deux trajets sur la même route y laissent les mêmes cases. Calculé une fois par tracé.
const cases = new Map(), grilles = new WeakMap();
function grille(pts, pas) {
  if (grilles.has(pts)) return grilles.get(pts);
  const ids = [], points = [];
  pts.forEach((p, i) => {
    const c = Math.round(p[0] / pas) * 1e5 + Math.round(p[1] / pas);
    let n = cases.get(c); if (n === undefined) cases.set(c, n = cases.size);
    if (n !== ids.at(-1)) { ids.push(n); points.push(p); } else if (i === pts.length - 1) points[points.length - 1] = p;
  });
  const g = { ids, points }; grilles.set(pts, g);
  return g;
}
/**
 * Le réseau que dessinent des tracés : chaque bout de route une seule fois, même si cent trajets y passent (3.56.0 ; avant, leurs
 * pointillés s'empilaient jusqu'à former un trait plein, et la carte redessinait des centaines de tracés à chaque geste).
 * `dessus` : tracés déjà dessinés en trait plein, dont le réseau n'a pas à repasser les routes.
 * Renvoie des morceaux [[lat, lon], …] ; mis bout à bout, ils couvrent toutes les routes de `traces`.
 */
export function reseauTraces(traces, dessus = [], pas = 0.01) {
  const vus = new Set(), out = [];
  const cle = (a, b) => (a < b ? a * 2 ** 26 + b : b * 2 ** 26 + a);
  for (const pts of dessus) { const { ids } = grille(pts, pas); for (let i = 1; i < ids.length; i++) vus.add(cle(ids[i - 1], ids[i])); }
  for (const pts of traces) {
    const { ids, points } = grille(pts, pas);
    let m = null;
    for (let i = 1; i < ids.length; i++) {
      const c = cle(ids[i - 1], ids[i]);
      if (vus.has(c)) { m = null; continue; }
      vus.add(c);
      if (m) m.push(points[i]); else out.push(m = [points[i - 1], points[i]]);
    }
  }
  return out;
}
