// Véhicules (3.67.0) : la conso d'une voiture dont on ne connaît que le type ou la moyenne, et l'ordre de la liste. Fonctions pures.
import { DEF, PROFILS_TYPES, vehiculePerso } from './cost.js';

export const CONSOS = ['cville', 'croute', 'cauto'];
const type = nom => PROFILS_TYPES.find(t => t.nom === nom), arrondi = x => Math.round(x * 10) / 10;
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

/** Coût de 100 km, usure comprise, au mélange moyen de routes (€). */
export const cout100 = (p, prix) => consoMoyenne(p) * prix + (p.usure ?? DEF.usure) * 100;

/** La liste : les véhicules à soi d'abord, puis ceux du catalogue, chacun dans l'ordre d'ajout. */
export const ordreVehicules = liste => [...liste.filter(vehiculePerso), ...liste.filter(p => !vehiculePerso(p))];
/** Les `n` véhicules proposés d'un seul toucher : celui qui sert, le dernier utilisé parmi les siens, les derniers utilisés, les
 *  autres siens, puis des types bien différents. Rangés comme dans la liste : en choisir un ne les fait pas changer de place. */
const REPERES = ['Compacte essence', 'Citadine essence', 'SUV essence'];
export function raccourcis(liste, actif, recents = [], n = 3) {
  const vus = recents.map(id => liste.find(p => p.id === id)).filter(Boolean), siens = liste.filter(vehiculePerso);
  const pris = [liste.find(p => p.id === actif), vus.find(vehiculePerso) || siens[0], ...vus, ...siens, ...REPERES.map(nom => liste.find(p => p.nom === nom)), ...liste];
  const garde = new Set([...new Set(pris.filter(Boolean))].slice(0, n));
  return ordreVehicules(liste).filter(p => garde.has(p));
}

const ARTICLE = { citadine: 'Ma citadine', compacte: 'Ma compacte', suv: 'Mon SUV', ludospace: 'Mon ludospace', fourgon: 'Mon fourgon' };
const COURT = { 'SP95-E10': 'essence', SP98: 'essence', Gazole: 'diesel', 'Électrique': 'électrique' };
/** Nom proposé pour un véhicule ajouté sans nom : « Mon SUV diesel », « Ma compacte essence 2 » si le premier existe. */
export function nomPropose(gabarit, carbu, pris = []) {
  const nom = `${ARTICLE[gabarit] || ARTICLE.compacte} ${COURT[carbu] || carbu}`, deja = new Set(pris.map(x => String(x).trim().toLowerCase()));
  let essai = nom;
  for (let i = 2; deja.has(essai.toLowerCase()); i++) essai = `${nom} ${i}`;
  return essai;
}
