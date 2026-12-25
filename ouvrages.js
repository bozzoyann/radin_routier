// Ouvrages à péage (ponts, tunnels, viaducs) : un prix fixe au lieu du péage estimé au kilomètre. Et, depuis la 3.67.2, les bacs et la
// vignette suisse.
// Fonctions pures, testées sous Node (tests/ouvrages.test.js).
import { dkm, plusProche } from './mixtes.js';

/** Année des tarifs : à mettre à jour chaque année (les péages changent au 1er février). */
export const TARIFS_OUVRAGES = 2026;

const entre = (date, [m1, j1], [m2, j2]) => {   // date comprise entre deux jours de l'année (bornes incluses)
  const x = (date.getMonth() + 1) * 100 + date.getDate();
  return x >= m1 * 100 + j1 && x <= m2 * 100 + j2;
};

/**
 * Prix voiture (classe 1) en 2026. `p` : un point sur l'ouvrage, relevé sur les tracés Valhalla.
 * `verifier` : sources en désaccord, prix à confirmer. `paye` : sens payant seulement (de → vers).
 */
export const OUVRAGES = [
  { nom: 'Viaduc de Millau', p: [44.079, 3.022], prix: d => (entre(d, [6, 15], [9, 15]) ? 13.8 : 11.3) },
  { nom: 'Pont de Normandie', p: [49.432, 0.274], prix: () => 6.1 },
  { nom: 'Pont de Tancarville', p: [49.473, 0.465], prix: () => 2.9 },
  { nom: 'Tunnel du Mont-Blanc', p: [45.859, 6.908], prix: () => 55.5 },
  { nom: 'Tunnel du Fréjus', p: [45.139, 6.693], prix: () => 55.5 },
  { nom: "Pont de l'île de Ré", p: [46.169, -1.237], prix: d => (entre(d, [6, 20], [9, 11]) ? 16 : 8), verifier: true,
    paye: { de: [46.1756, -1.2162], vers: [46.1623, -1.2581] } },   // payé vers l'île seulement
  { nom: 'Tunnel Maurice-Lemaire', p: [48.2726, 7.1565], prix: () => 6.8, verifier: true },
  { nom: 'Tunnel du Puymorens', p: [42.5646, 1.8112], prix: () => 7.8, verifier: true },
  { nom: 'Tunnel Prado-Carénage', p: [43.2873, 5.3824], prix: () => 3.3, verifier: true },
  { nom: 'Duplex A86', p: [48.8274, 2.157], prix: () => 8, verifier: true }   // de 2 à 15 € selon l'heure : prix moyen
];

/** Bacs qui passent les voitures : prix d'un aller en 2026, voiture et conducteur, le même jusqu'à 3,5 t. `p` : au milieu de l'eau, `km` autour. */
const ete = d => entre(d, [4, 1], [10, 31]);   // haute saison des bacs de Gironde
export const BACS = [
  { nom: 'Bac Le Verdon – Royan', p: [45.592, -1.047], km: 6, prix: d => (ete(d) ? 44 : 25) },
  { nom: 'Bac Blaye – Lamarque', p: [45.111, -0.68], km: 6, prix: d => (ete(d) ? 31 : 17) },
  { nom: 'Bac de Barcarin', p: [43.419, 4.746], km: 3, prix: () => 7, verifier: true },
  { nom: 'Bac de Seine', p: [49.43, 0.78], km: 27, prix: () => 0 },   // huit passages, gratuits
  { nom: 'Bac de Loire', p: [47.204, -1.713], km: 8, prix: () => 0 }   // deux passages, gratuits
];
/** Le bac connu à cet endroit, ou undefined. */
export const bacConnu = p => BACS.find(b => dkm(b.p, p) < b.km);

/** Vignette des autoroutes suisses : 40 francs en 2027, environ 43 €, valable du 1er décembre au 31 janvier de l'année d'après. En
 *  dessous de `VIGNETTE_KM`, le tracé longe la frontière plus qu'il ne la passe. */
export const VIGNETTE = 43, VIGNETTE_KM = 1;

/**
 * Prix fixes d'un trajet, sans tronçon à remplacer (`i` : −1) et les mêmes pour un fourgon (`fixe`) : ses bacs (`bac` : la traversée,
 * `inconnu` : le billet n'est pas dans la liste), puis la vignette suisse (`deja` : déjà achetée). Connus dès l'arrivée du trajet :
 * le premier tri (cost.js enLice) écartait sinon ce qui contourne la Suisse, 43 € trop tôt.
 */
export function prixFixes(r, date, deja = false) {
  const bacs = r.bacs || [], suisse = r.suisse || [];
  if (!bacs.length && !suisse.length) return [];
  const out = bacs.map(bac => {
    const b = bacConnu(r.pts[(bac.i0 + bac.i1) >> 1]), prix = b ? b.prix(date || new Date()) : 0;
    return { nom: b ? b.nom : bac.nom, prix, i: -1, verifier: !!b?.verifier, gratuit: !!b && !prix, fixe: true, bac, inconnu: !b };
  });
  if (suisse.reduce((t, x) => t + x.km, 0) >= VIGNETTE_KM) out.push({ nom: 'Vignette suisse', prix: deja ? 0 : VIGNETTE, i: -1, verifier: false, gratuit: deja, fixe: true, vignette: true });
  return out;
}

/**
 * Ouvrages traversés par un trajet analysé (voir cost.js analyse : `pts` et `peages`, les tronçons payants).
 * Un ouvrage compte s'il est à moins de `tol` km d'un tronçon payant ; ce tronçon est alors facturé
 * au prix de l'ouvrage au lieu du prix au kilomètre. Renvoie [{nom, prix, i (indice du tronçon), verifier, gratuit}].
 * Ses prix fixes suivent (prixFixes ; `vignette` : déjà achetée).
 */
export function ouvragesTraverses(r, date = new Date(), { tol = 1, ouvrages = OUVRAGES, vignette = false } = {}) {
  const out = [];
  for (const o of ouvrages) {
    for (const [i, seg] of (r.peages || []).entries()) {
      if (plusProche(r.pts, Math.max(seg.i0, 0), Math.min(seg.i1, r.pts.length - 1), o.p, tol)[0] > tol) continue;
      // Sens gratuit (pont de Ré au retour) : le tronçon ne coûte rien, mais il est retiré du prix au kilomètre.
      const debut = r.pts[seg.i0];
      const gratuit = !!o.paye && dkm(debut, o.paye.de) > dkm(debut, o.paye.vers);
      out.push({ nom: o.nom, prix: gratuit ? 0 : o.prix(date), i, verifier: !!o.verifier, gratuit });
      break;
    }
  }
  return [...out, ...prixFixes(r, date, vignette)];
}
