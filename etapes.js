// Grands changements d'itinéraire du trajet sélectionné, en repères numérotés sur la carte :
// « A10 → Bordeaux », « Sortie 24, D960 par Cholet ». Fonctions pures, testées sous Node (tests/etapes.test.js).
import { villesTraversees } from './villes.js';
import { dkm } from './mixtes.js';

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

/** Texte d'un repère : autoroute « A10 → Bordeaux » ; sinon « Sortie 24, D960 par Cholet » (ville traversée, sinon direction). */
export function libelle(t, ville = null) {
  const sortie = t.avant && !t.auto && t.sortieAvant ? `Sortie ${t.sortieAvant}, ` : '';
  if (t.auto) return t.vers ? `${t.ref} → ${t.vers}` : t.ref;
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
 * Repères du trajet `r` (résultat de cost.js analyse ou de mixtes.js joindre) : [{n, p: [lat, lon], ps, texte}] ;
 * `ps` : emplacements possibles le long de la route nommée, du meilleur au moins bon (`p` = le premier).
 * Au plus `max`. Aucun repère si le trajet n'a qu'un tronçon de rues sans numéro.
 */
export function etapes(r, { max = 5, villes } = {}) {
  const s = grandsTroncons(r.troncons || [], { max });
  return s.map((t, j) => {
    const sortieAvant = j > 0 ? s[j - 1].sortie : null;
    if (j > 0 && t.vers === s[j - 1].vers) t = { ...t, vers: null };   // même direction que le repère précédent : inutile de la répéter
    // Ville repère traversée par une route hors autoroute (au moins 15 km, pour ne pas nommer le village voisin).
    const seg = r.pts.slice(t.i0, t.i1 + 1);
    const ville = !t.auto && t.km >= 15 && seg.length > 1 ? villesTraversees(seg, { rayon: 3, marge: 5, max: 1, ...(villes ? { villes } : {}) })[0] : null;
    const ps = [0.4, 0.25, 0.6, 0.15, 0.8].map(f => pointApres(r.pts, t.i0, t.i1, f * t.km));
    return { n: j + 1, p: ps[0], ps, texte: libelle({ ...t, sortieAvant }, ville) };
  });
}
