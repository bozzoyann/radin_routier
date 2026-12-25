// Carnet (3.67.0) : les trajets partis vers Maps, ce qu'ils ont fait gagner sur le plus rapide (la tirelire), et le réel face au prévu.
// Gardé dans le navigateur, jamais envoyé. Fonctions pures sur une liste de
// {id, t (départ, ms), de, a, km, min, eur, litres, peage, prix, unite, pro, rapide: {eur, min}, veh: {id, nom}, fait, reel: {min, conso, peage}}.
export const MAX_CARNET = 200;
const H = 3600e3, nombre = x => typeof x === 'number' && isFinite(x);

/** La liste lue dans le navigateur, sans ce qui serait abîmé. */
export const lireCarnet = l => (Array.isArray(l) ? l.filter(x => x && x.id && [x.t, x.km, x.min, x.eur, x.litres, x.peage].every(nombre) && x.km > 0 && x.rapide && nombre(x.rapide.eur) && nombre(x.rapide.min)) : []);
/** Un départ, noté au toucher de « Maps ». Le même trajet repris dans les 12 h remplace le précédent, tant qu'il n'est pas confirmé. */
export const noterDepart = (liste, x) => [{ ...x, fait: null }, ...liste.filter(y => !(y.fait == null && y.de === x.de && y.a === x.a && Math.abs(y.t - x.t) < 12 * H))].slice(0, MAX_CARNET);
/** Le trajet à confirmer : le dernier qui devrait être arrivé, parti depuis moins de deux semaines. */
export const aConfirmer = (liste, t = Date.now()) => liste.filter(x => x.fait == null && t > x.t + x.min * 60e3 * 0.7 && t < x.t + 14 * 24 * H).sort((a, b) => b.t - a.t)[0] || null;
/** Fait : dans la tirelire. Pas fait : effacé. */
export const repondre = (liste, id, fait) => (fait ? liste.map(x => (x.id === id ? { ...x, fait: true } : x)) : liste.filter(x => x.id !== id));
export const noterReel = (liste, id, reel) => liste.map(x => (x.id === id ? { ...x, fait: true, reel } : x));

/** Euros gagnés sur le plus rapide, comme affichés (arrondis à l'euro) ; jamais négatifs : le plus rapide ne retire rien. */
export const gain = x => Math.max(0, Math.round(x.rapide.eur) - Math.round(x.eur));
export function tirelire(liste) {
  const l = liste.filter(x => x.fait);
  return { n: l.length, eur: l.reduce((s, x) => s + gain(x), 0), min: l.reduce((s, x) => s + Math.max(0, x.min - x.rapide.min), 0), km: l.reduce((s, x) => s + x.km, 0) };
}

/** Le prévu et le réel : {min, conso (aux 100 km), peage, eur}. Ce qui n'a pas été relevé vaut le prévu ; le coût suit la conso et le péage réels. */
export function comparer(x) {
  const prevu = { min: x.min, conso: x.litres / x.km * 100, peage: x.peage, eur: x.eur }, r = x.reel || {}, ou = k => (nombre(r[k]) && r[k] >= 0 ? r[k] : prevu[k]);
  const reel = { min: ou('min'), conso: ou('conso'), peage: ou('peage') };
  reel.eur = x.eur + (reel.conso - prevu.conso) * x.km / 100 * x.prix + (x.pro ? 0 : reel.peage - prevu.peage);
  return { prevu, reel };
}
/** Ce que la voiture consomme en vrai, face au calcul (0,92 : 8 % de moins) ; null si l'écart est petit ou invraisemblable (faute de frappe). */
export function calage(x, conso = x.reel?.conso) {
  const f = conso / (x.litres / x.km * 100);
  return f > 0.6 && f < 1.6 && Math.abs(f - 1) >= 0.03 ? f : null;
}
