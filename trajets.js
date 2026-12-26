// Trajets favoris et récents (3.67.0) : gardés dans le navigateur, jamais envoyés. Fonctions pures sur une liste de
// {from, to, fav, t} ; un lieu est {name, lat, lon}. « Ma position » se relocalise à chaque départ : ses coordonnées ne comptent pas.
import { dkm } from './mixtes.js';

export const ICI = 'Ma position', MAX_TRAJETS = 30;
const lieu = l => ({ name: l.name, lat: +(+l.lat).toFixed(5), lon: +(+l.lon).toFixed(5) });
const cleLieu = l => (l.name === ICI ? 'ici' : `${(+l.lat).toFixed(3)},${(+l.lon).toFixed(3)}`);   // à 100 m près
export const cleTrajet = t => `${cleLieu(t.from)}>${cleLieu(t.to)}`;
export const valable = l => !!l && typeof l.name === 'string' && isFinite(l.lat) && isFinite(l.lon) && l.lat !== null && l.lon !== null;
/** La liste lue dans le navigateur, sans ce qui serait abîmé. */
export const lireTrajets = l => (Array.isArray(l) ? l.filter(t => t && valable(t.from) && valable(t.to)) : []);

const enTete = (liste, t) => {
  const reste = liste.filter(x => cleTrajet(x) !== cleTrajet(t)), l = [t, ...reste];
  while (l.length > MAX_TRAJETS) { const i = l.findLastIndex(x => !x.fav); l.splice(i < 0 ? l.length - 1 : i, 1); }   // les plus vieux s'effacent, pas les favoris
  return l;
};
export const trouver = (liste, from, to) => liste.find(x => cleTrajet(x) === cleTrajet({ from, to }));
/** Un trajet vient d'être cherché : en tête, favori s'il l'était. */
export const noterTrajet = (liste, from, to, t = Date.now()) => enTete(liste, { from: lieu(from), to: lieu(to), fav: !!trouver(liste, from, to)?.fav, t });
/** L'étoile : épingle le trajet, ou le détache. */
export function basculerFavori(liste, from, to, t = Date.now()) {
  const x = trouver(liste, from, to);
  return x ? liste.map(y => (y === x ? { ...x, fav: !x.fav } : y)) : enTete(liste, { from: lieu(from), to: lieu(to), fav: true, t });
}

/** Les trajets proposés d'un toucher : les favoris (dans l'ordre alphabétique : ils ne bougent pas), puis les derniers cherchés, sans
 *  celui déjà saisi. Par paires, deux au moins, six au plus. */
export function aProposer(liste, actuel = null, max = 6) {
  const cle = actuel && cleTrajet(actuel), l = liste.filter(t => cleTrajet(t) !== cle);
  const fav = l.filter(t => t.fav).sort((a, b) => a.to.name.localeCompare(b.to.name, 'fr') || a.from.name.localeCompare(b.from.name, 'fr'));
  const n = Math.min(max, Math.max(2, 2 * Math.ceil(fav.length / 2)));
  return [...fav, ...l.filter(t => !t.fav).sort((a, b) => b.t - a.t)].slice(0, n);
}

const simple = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
/** Les lieux déjà utilisés qui commencent par `debut` (un mot au moins), le plus récent d'abord ; `sauf` : nom à taire. */
export function lieuxRecents(liste, debut = '', { sauf = [], n = 5 } = {}) {
  const q = simple(debut), vus = new Set(), out = [];
  for (const t of [...liste].sort((a, b) => b.t - a.t)) for (const l of [t.to, t.from]) {
    const k = cleLieu(l), nom = simple(l.name);
    if (l.name === ICI || vus.has(k) || sauf.includes(l.name) || (q && !(' ' + nom).includes(' ' + q))) continue;
    vus.add(k); out.push(l);
  }
  return out.slice(0, n);
}
/** « Ma position » bouge de quelques mètres à chaque lecture : la recherche de la veille ne servait plus (3.78.0). Un départ déjà connu est
 *  repris s'il est tout près : à 1 km dès 50 km de trajet, à 2 % du trajet en dessous, jamais moins de 150 m. D'abord un départ déjà
 *  utilisé pour ce trajet (ses réponses sont gardées), sinon le plus proche. `autre` : l'autre bout du trajet. */
export function departConnu(liste, ici, autre) {
  const rayon = Math.min(1, Math.max(0.15, dkm([ici.lat, ici.lon], [autre.lat, autre.lon]) / 50)), vers = cleLieu(autre);
  const [p] = liste.map(p => ({ p, d: dkm([p.lat, p.lon], [ici.lat, ici.lon]), autre: p.vers !== vers })).filter(x => x.d < rayon).sort((x, y) => x.autre - y.autre || x.d - y.d);
  return p ? { ...ici, lat: p.p.lat, lon: p.p.lon } : ici;
}
export const MAX_DEPARTS = 20;
export const noterDepartConnu = (liste, { lat, lon }, autre) => { const p = { lat, lon, vers: cleLieu(autre) }; return [p, ...liste.filter(x => x.lat !== lat || x.lon !== lon || x.vers !== p.vers)].slice(0, MAX_DEPARTS); };
export const lireDeparts = l => (Array.isArray(l) ? l.filter(p => p && isFinite(p.lat) && isFinite(p.lon) && p.lat !== null && p.lon !== null) : []);
/** Le nom sur une tuile : sans le département entre parenthèses. */
export const nomCourt = nom => nom.replace(/\s*\([^()]*\)$/, '') || nom;
