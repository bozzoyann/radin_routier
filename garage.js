// Mon garage : les véhicules types à y faire entrer, la conso d'une voiture dont on ne connaît que le type ou la moyenne. Fonctions pures.
import { PROFILS_TYPES, vehiculePerso } from './cost.js';

export const CONSOS = ['cville', 'croute', 'cauto'];
const type = nom => PROFILS_TYPES.find(t => t.nom === nom), arrondi = x => Math.round(x * 10) / 10;
/** Les véhicules proposés à l'ajout (3.68.0) : les plus courants, chacun avec sa motorisation la plus courante. */
export const TYPES = ['Citadine essence', 'Compacte essence', 'Compacte diesel', 'SUV essence', 'SUV diesel', 'Hybride essence', 'Électrique (essai)', 'Fourgon diesel'].map(type);
/** Ce que pèse chaque conso dans la moyenne de l'ordinateur de bord : un tiers de ville, un tiers d'autoroute, un peu plus de route. */
export const MELANGE = { cville: 0.3, croute: 0.4, cauto: 0.3 };
export const consoMoyenne = p => CONSOS.reduce((s, k) => s + MELANGE[k] * p[k], 0);

// Essence, par gabarit : les profils types. Le ludospace est entre la compacte et le SUV ; le fourgon n'existe au catalogue qu'en gazole.
const ESSENCE = type('Compacte essence'), GAZOLE = type('Compacte diesel'), ELEC = type('Électrique (essai)');
const milieu = (a, b) => Object.fromEntries([...CONSOS, 'usure'].map(k => [k, (a[k] + b[k]) / 2]));
const BASES = { citadine: type('Citadine essence'), compacte: ESSENCE, suv: type('SUV essence'), ludospace: milieu(ESSENCE, type('SUV essence')) };
// Autres carburants, face à l'essence : gazole et électrique d'après les profils types ; E85 et GPL, moins riches au litre.
const FACTEURS = { E85: () => 1.28, GPL: () => 1.25, Gazole: k => GAZOLE[k] / ESSENCE[k], 'Électrique': k => ELEC[k] / ESSENCE[k] };

/** Consommations et usure d'un véhicule moyen de ce gabarit et de ce carburant. */
export function vehiculeMoyen(gabarit, carbu) {
  const fourgon = gabarit === 'fourgon', b = fourgon ? type('Fourgon diesel') : BASES[gabarit] || ESSENCE;
  const f = k => (FACTEURS[carbu] ? FACTEURS[carbu](k) : 1) / (fourgon ? FACTEURS.Gazole(k) : 1);
  return { ...Object.fromEntries(CONSOS.map(k => [k, arrondi(b[k] * f(k))])), usure: Math.round(b.usure * (carbu === 'Électrique' ? ELEC.usure / ESSENCE.usure : 1) * 1000) / 1000 };
}
/** Le véhicule a-t-il encore les chiffres moyens de son type ? Alors ils suivent un changement de gabarit ou de carburant. */
export const estMoyen = (p, gabarit, carbu, cles = CONSOS) => { const m = vehiculeMoyen(gabarit, carbu); return cles.every(k => Math.abs(p[k] - m[k]) < 1e-6); };

/** Les trois consommations ramenées à une moyenne lue sur l'ordinateur de bord, sans changer leur rapport. */
export function ramener(p, moyenne) {
  const m = consoMoyenne(p);
  return moyenne > 0 && m > 0 ? Object.fromEntries(CONSOS.map(k => [k, arrondi(p[k] * moyenne / m)])) : Object.fromEntries(CONSOS.map(k => [k, p[k]]));
}

/** Un garage d'avant la 3.68.0 (`vu` : version de son catalogue) ne garde que les véhicules de l'utilisateur : à lui, choisi, déjà utilisé,
 *  ou introuvable parmi les types proposés. La 3.68.0 oubliait ce dernier cas : le type retiré par erreur est rendu une fois (3.69.1), et
 *  `rendu` le montre à côté de celui qui sert. */
export function lesSiens({ list, actif, recents = [] }, vu) {
  const proposes = new Set(TYPES.map(t => t.nom)), hors = PROFILS_TYPES.filter(t => !proposes.has(t.nom));
  if (vu < 5) return { list: list.filter(p => vehiculePerso(p) || p.id === actif || recents.includes(p.id) || !proposes.has(p.nom)), rendu: null };
  const ancien = [...list.map(p => p.id), ...recents].some(id => parseInt(String(id).slice(0, 8), 36) < Date.UTC(2026, 11, 25, 10, 40));   // l'identifiant commence par sa date
  return { list, rendu: (vu === 5 && ancien && hors.find(t => !list.some(p => p.nom === t.nom))) || null };
}

/** Les `n` véhicules montrés sur l'accueil : celui qui sert, les derniers utilisés, puis les autres. Dans l'ordre du garage : en choisir
 *  un ne les fait pas changer de place. */
export function raccourcis(liste, actif, recents = [], n = 3) {
  const garde = new Set([...new Set([actif, ...recents, ...liste.map(p => p.id)])].filter(id => liste.some(p => p.id === id)).slice(0, n));
  return liste.filter(p => garde.has(p.id));
}

/** Un nom qui n'est pas déjà dans le garage : « Compacte essence 2 » si le premier existe. */
export function nomLibre(nom, pris = []) {
  const deja = new Set(pris.map(x => String(x).trim().toLowerCase()));
  let essai = nom;
  for (let i = 2; deja.has(essai.toLowerCase()); i++) essai = `${nom} ${i}`;
  return essai;
}
