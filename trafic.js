// Trafic (TomTom, API Orbis, v2.0.0) : temps d'un trajet de l'appli avec le trafic du moment, sur le même tracé.
// Le tracé part en points d'appui (un tous les 300 m) : TomTom reconstruit le même chemin et rend son temps (trafic
// habituel à cette heure et incidents du moment), son retard dû au trafic et sa longueur, qui sert de contrôle.
// La clé est celle de l'utilisateur : gardée dans son navigateur, jamais dans le code ; envoyée en en-tête.
// Essai du 11 décembre 2026 (dépôt privé) : tracés repris à 99-100 % ; sur un long trajet mesuré au GPS, TomTom
// tombe juste à la minute par portion. Demandé d'un seul tenant, un long trajet est une fois reparti sur 10 % de
// km en plus : longueur contrôlée (ECART_KM), découpe en morceaux sinon.

import { dkm, plusProche, reechantillonne } from './mixtes.js';
import { decoupe } from './cost.js';

export const TOMTOM = 'https://api.tomtom.com/maps/orbis/routing/calculateRoute';
export const PAS_APPUI = 300;      // m entre deux points d'appui
export const ECART_KM = 0.03;      // longueur rendue à ±3 % de la nôtre, sinon le tracé n'a pas été suivi
export const MORCEAU_KM = 150;     // découpe d'un long trajet mal suivi d'un seul tenant
export const BUDGET = 40;          // requêtes au plus par recherche (20 000 par mois dans l'offre gratuite)
export const MAX_ECARTES = 10;     // trajets écartés recalculés en plus de l'escalier et des variantes
export const PAUSE_MS = 300;       // entre deux départs de requête (cinq par seconde permises)
export const ENSEMBLE = 3;         // requêtes en même temps (3.67.0) : un long tracé met une seconde à répondre
/** Âge maximal d'une réponse gardée (garde.js) : le trafic du moment, un quart d'heure ; le trafic habituel d'une heure choisie, la
 *  demi-journée. Avant la 3.67.0, « Comparer » le soir reprenait le trafic du matin si l'appli était restée ouverte. */
export const vieTrafic = url => (/[?&](arriveAt|departAt)=/.test(url) ? 12 * 3600e3 : 15 * 60e3);

/** Bouts laissés au choix de TomTom (km) quand il cale : un tracé qui passe, en centre-ville, par une rue qu'il refuse aux
 *  voitures le laisse sans réponse (22 décembre 2026, trois trajets vers une même ville ; 1 km ne suffit pas). */
export const BOUT_LIBRE = 2;

/** Points d'appui : le premier, puis un point tous les `pas` mètres au moins, et le dernier. `libre` : aucun à moins de tant de
 *  km (à vol d'oiseau) des deux bouts, eux gardés. */
export function appuis(pts, pas = PAS_APPUI, libre = 0) {
  if (pts.length < 2) return pts.slice();
  const out = [pts[0]];
  let d = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    d += dkm(pts[i - 1], pts[i]) * 1000;
    if (d >= pas) { out.push(pts[i]); d = 0; }
  }
  out.push(pts.at(-1));
  return libre ? out.filter((p, i) => !i || i === out.length - 1 || (dkm(p, pts[0]) > libre && dkm(p, pts.at(-1)) > libre)) : out;
}

/** Morceaux du tracé d'au plus `km` kilomètres (cost.js decoupe ; bornes partagées : chaque morceau repart du dernier point du précédent). */
export function morceaux(pts, km = MORCEAU_KM) {
  return decoupe(pts, km).map(([a, b]) => pts.slice(a, b + 1));
}

const fixe = p => `${p[0].toFixed(5)},${p[1].toFixed(5)}`;
/** Requête pour un tracé : adresse et corps (POST). Départ maintenant ; ou, avec le trafic habituel à cette heure (texte ISO),
 *  `quand` : {arriveAt} (trajet quotidien, 3.30.0) ou {departAt} (heure de départ choisie, 3.62.0). Tracé rendu compressé. */
export function requete(pts, quand = null, libre = 0, pas = PAS_APPUI) {
  const ap = appuis(pts, pas, libre);
  const heure = Object.entries(quand || {}).map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('');
  return {
    url: `${TOMTOM}/${fixe(ap[0])}:${fixe(ap.at(-1))}/json?apiVersion=2&computeTravelTimeFor=all&traffic=live${heure}&routeRepresentation=encodedPolyline`,
    corps: JSON.stringify({ supportingPoints: ap.map(p => ({ latitude: +p[0].toFixed(5), longitude: +p[1].toFixed(5) })) })
  };
}

/** Lit la réponse : minutes avec trafic, minutes sans trafic, km ; null si illisible. (Le retard annoncé par TomTom
 *  n'est pas lu : les bouchons se comptent en durée moins durée sans trafic.) */
export function lireReponse(j) {
  const s = j && j.routes && j.routes[0] && j.routes[0].summary;
  if (!s || !(s.travelTimeInSeconds > 0) || !(s.lengthInMeters > 0)) return null;
  return {
    min: s.travelTimeInSeconds / 60,
    sansTrafic: (s.noTrafficTravelTimeInSeconds || s.travelTimeInSeconds) / 60,
    km: s.lengthInMeters / 1000,
    ...(s.departureTime ? { depart: s.departureTime } : {})   // heure de départ (ISO) : avec une heure d'arrivée, celle qu'il faut tenir
  };
}

/** Somme des morceaux d'un trajet découpé. */
export const sommer = liste => liste.reduce((a, b) => ({ min: a.min + b.min, sansTrafic: a.sansTrafic + b.sansTrafic, km: a.km + b.km }));

/** Vrai si TomTom a suivi notre tracé : même longueur à ECART_KM près. */
export const suivi = (t, km) => !!t && km > 0 && Math.abs(t.km - km) <= Math.max(ECART_KM * km, ECART_MIN_KM);
/** Écart toléré au moins (km) : en ville, 3 % d'un trajet de 12 km font 350 m, moins qu'un pâté de maisons (3.29.0). */
export const ECART_MIN_KM = 0.5;

/** Crochets (3.96.1) : un point d'appui tombé du mauvais côté d'une voie double fait faire un détour à TomTom, sans toujours changer
 *  assez la longueur pour se voir (jusqu'à 5 min de trop sur un trajet de 23 km). On compare donc les deux tracés, et on redemande avec
 *  des points plus espacés s'ils s'écartent. Pas au-delà de MORCEAU_KM : un crochet y pèse peu, et les requêtes sont comptées. */
export const PAS_LARGES = [1500, 3000];   // m
export const PRES_KM = 0.06;              // plus près : la même route
export const HORS_KM = 0.25;              // km d'écart laissés (ou 1 % du trajet)
export const AUTRE = 0.05;                // part du trajet au-delà de laquelle une nouvelle réponse suit une autre route : ignorée

const horsDe = (a, b) => reechantillonne(a, 0.05).reduce((s, p, i, R) => s + (i && plusProche(b, 0, b.length - 1, p, PRES_KM)[0] > PRES_KM ? dkm(R[i - 1], p) : 0), 0);
const long = pts => pts.reduce((s, p, i) => s + (i ? dkm(pts[i - 1], p) : 0), 0);
/** Km parcourus par un seul des deux tracés : ce que TomTom ajoute, ce qu'il saute, et ses allers-retours sur notre route (longueur en trop). */
export const horsTrace = (pts, rendu) => (rendu ? horsDe(rendu, pts) + horsDe(pts, rendu) + Math.max(0, long(rendu) - long(pts)) : Infinity);

/** La réponse la plus fidèle à un tracé de `km` : `t`, la première ({ km, hors }) ou null ; `demander(pas)`, la même avec d'autres points d'appui (null : sans réponse). */
export async function plusFidele(t, km, demander) {
  let bon = t;
  for (const pas of PAS_LARGES) {
    if (suivi(bon, km) && bon.hors <= Math.max(HORS_KM, km / 100)) break;
    const x = await demander(pas);
    if (x && x.hors <= km * AUTRE && (!bon || (suivi(x, km) === suivi(bon, km) ? x.hors < bon.hors : suivi(x, km)))) bon = { ...x, pas };
  }
  return bon;
}

/** Nature d'un refus : 'quota' (quota du mois atteint, trop de requêtes), 'cle' (clé refusée), 'autre'. */
export function refus(status, j) {
  const m = JSON.stringify(j || '').toLowerCase();
  if (status === 429 || /limit|quota|over (the|rate|qps)/.test(m)) return 'quota';   // « Over the limit », « Developer Over Rate »…
  if (status === 401 || status === 403) return 'cle';
  return 'autre';
}

/** Clé plausible (lettres, chiffres, tirets ; TomTom : 32 caractères). */
export const cleValide = c => typeof c === 'string' && /^[A-Za-z0-9_-]{16,128}$/.test(c);

/** Clé reçue par lien privé (`#cle=…`) : jamais envoyée au serveur de la page (ce qui suit # reste dans le navigateur). */
export function cleDuLien(hash) {
  const m = /(?:^#|&)cle=([^&]*)/.exec(hash || '');
  const c = m ? decodeURIComponent(m[1]) : null;
  return cleValide(c) ? c : null;
}

/** Lien privé qui transmet la clé : l'adresse de l'appli, sans recherche ni ancre, suivie de `#cle=…`. */
export const lienCle = (adresse, cle) => `${adresse.split(/[?#]/)[0]}#cle=${encodeURIComponent(cle)}`;

/** Même tracé (deux trajets trouvés par deux chemins de calcul) : une seule requête. */
export const cleTrace = r => `${r.pts.length}|${Math.round(r.km * 10)}|${r.pts[Math.floor(r.pts.length / 2)]}`;

/** Trajets retirés (plus lents et pas moins chers sur le papier) aussi recalculés par TomTom (3.33.0) : avec les
 *  bouchons, l'un d'eux peut devenir le plus rapide. Essai sur un trajet quotidien en ville : la voie rapide de
 *  contournement, estimée à 24 min sans trafic, en met 15 à l'heure de pointe, moins que la traversée du centre ;
 *  retirée, elle n'était jamais recalculée. */
export const MAX_RETIRES = 5;

/**
 * Trajets à recalculer, dans l'ordre : escalier (le plus rapide d'abord), variantes, puis les `max` premiers écartés
 * (par durée), puis les `retires` premiers retirés (par durée). Un jumeau « à 110 » renvoie à son tracé (`src`). `fait(r)` : déjà recalculé ou en échec.
 * `rows` : [{ r }] ; `k` : résultat de cost.js classer.
 */
export function aRecalculer(rows, k, fait, max = MAX_ECARTES, retires = 0) {
  const out = [];
  for (const j of [...k.escalier, ...k.variantes, ...k.masques.slice(0, max), ...(k.retires || []).slice(0, retires)]) {
    const r = rows[j].r.src || rows[j].r;
    if (!out.includes(r) && !fait(r)) out.push(r);
  }
  return out;
}

/* ---------- Trajets pas encore recalculés : temps estimé d'après ceux qui le sont ---------- */
// Sans cela, pendant le recalcul (et au-delà du budget), un trajet recalculé se compare à des trajets restés à
// l'estimation de l'appli : un détour intéressant pouvait sortir du détour acceptable parce que seul le plus rapide
// avait reçu son temps TomTom (essai du 11 décembre 2026 : −31 min sur le plus rapide, détour inchangé, +52 min).

/** Minutes de l'estimation de l'appli par type de route [autoroute, route, ville] : portions analysées (r.air,
 *  temps corrigés), la ville est le reste. `min` : le temps de l'appli (r.min0 une fois le trafic appliqué). */
export function compo(r, min = r.min) {
  let a = 0, o = 0;
  for (const p of r.air || []) { if (p.auto) a += p.tc || 0; else o += p.tc || 0; }
  a /= 60; o /= 60;
  if (a + o > min) { const f = min / (a + o); a *= f; o *= f; }
  return [a, o, Math.max(0, min - a - o)];
}

export const PRIOR_TT = 0.1, RATIO_MIN = 0.7, RATIO_MAX = 1.4;
/** Rapports « temps TomTom / temps de l'appli » par type de route, ajustés sur les trajets recalculés (moindres
 *  carrés, faiblement tirés vers 1 : un type de route que les trajets recalculés ne parcourent guère reste à 1).
 *  `ech` : [{ m: compo(r), t: minutes TomTom }]. null si aucun trajet recalculé. */
export function modeleTT(ech, prior = PRIOR_TT) {
  if (!ech.length) return null;
  const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], b = [0, 0, 0];
  for (const { m, t } of ech) for (let i = 0; i < 3; i++) { b[i] += m[i] * t; for (let j = 0; j < 3; j++) A[i][j] += m[i] * m[j]; }
  const tot = ech.reduce((s, e) => s + e.m[0] + e.m[1] + e.m[2], 0) / ech.length;
  // Même rappel vers 1 pour les trois rapports (à l'échelle du temps total) : l'écart observé se répartit selon les
  // minutes de chaque type de route ; un type peu parcouru bouge peu.
  for (let i = 0; i < 3; i++) { const l = prior * tot * tot; A[i][i] += l; b[i] += l; }
  return resoudre(A, b).map(x => Math.min(RATIO_MAX, Math.max(RATIO_MIN, x)));
}

/** Temps estimé avec le trafic : chaque type de route multiplié par son rapport. */
export const tempsEstime = (m, ratios) => m[0] * ratios[0] + m[1] * ratios[1] + m[2] * ratios[2];

/** Système linéaire 3 × 3 (élimination de Gauss avec pivot partiel). */
function resoudre(A, b) {
  const M = A.map((l, i) => [...l, b[i]]), n = 3;
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let i = c + 1; i < n; i++) if (Math.abs(M[i][c]) > Math.abs(M[p][c])) p = i;
    [M[c], M[p]] = [M[p], M[c]];
    for (let i = c + 1; i < n; i++) { const f = M[i][c] / M[c][c]; for (let j = c; j <= n; j++) M[i][j] -= f * M[c][j]; }
  }
  const x = [0, 0, 0];
  for (let i = n - 1; i >= 0; i--) x[i] = (M[i][n] - M[i].slice(i + 1, n).reduce((s, v, k) => s + v * x[i + 1 + k], 0)) / M[i][i];
  return x;
}

/**
 * Rapports à appliquer aux trajets sans temps TomTom. Pendant une recherche, dès qu'un trajet est recalculé : ceux
 * de la recherche (temps avec trafic). Avant : ceux mémorisés des recherches précédentes, tirés des temps TomTom
 * **sans trafic** (l'écart de modèle entre l'appli et TomTom, stable d'une fois à l'autre ; décision du 11 décembre
 * 2026, pour que les premiers résultats ne sautent plus à l'arrivée du trafic). `fait` : [{ m, trafic }] des trajets
 * recalculés ; `memo` : rapports mémorisés ou null. Renvoie { ratios, source: 'trafic'|'memo'|null, memo } : le memo
 * à garder, moyenne de l'ancien et de celui de cette recherche.
 */
export function ratiosTT(fait, memo) {
  if (!fait.length) return { ratios: memo || null, source: memo ? 'memo' : null, memo: memo || null };
  const vif = modeleTT(fait.map(x => ({ m: x.m, t: x.trafic.min })));
  const libre = modeleTT(fait.map(x => ({ m: x.m, t: x.trafic.sansTrafic })));
  return { ratios: vif, source: 'trafic', memo: memo ? memo.map((x, i) => (x + libre[i]) / 2) : libre };
}

/* ---------- Trajet quotidien : heure d'arrivée (3.30.0 ; 3.29.0 : départs fixes à 8 h et 18 h) ---------- */
// Essai du 16 décembre 2026 : avec une heure future, TomTom rend le temps du trafic habituel à cette heure (court
// trajet urbain : 19 min la nuit, 31 min à 8 h) ; son « retard » reste à 0 (incidents du moment seulement) : le
// ralentissement se lit comme ailleurs, durée moins durée sans trafic. Avec `arriveAt`, il rend aussi l'heure de
// départ (pour arriver à 8 h 30 : partir à 7 h 59). Le retour n'est pas calculé (décision de l'auteur : ce n'est
// pas forcément le même trajet) ; le mois compte 20 trajets, l'aller seul.
/** Prochain jour ouvré (lundi à vendredi) à `h` h `m`, heure locale, après `maintenant`. */
export function prochainOuvre(h, m = 0, maintenant = new Date()) {
  const d = new Date(maintenant);
  d.setHours(h, m, 0, 0);
  if (d <= maintenant) d.setDate(d.getDate() + 1);
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
  return d;
}
/** Date au format ISO avec le décalage horaire local : « 2026-12-17T08:00:00+01:00 ». */
export function isoLocal(d) {
  const p = n => String(Math.abs(n)).padStart(2, '0'), o = -d.getTimezoneOffset();
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:00${o >= 0 ? '+' : '-'}${p(Math.trunc(o / 60))}:${p(o % 60)}`;
}
/* ---------- Heure de départ choisie (3.62.0) ---------- */
const jourLocal = d => isoLocal(d).slice(0, 10), decale = (d, n) => { const x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() + n); return x; };
/** Le jour d'une date, vu de `maintenant` : « aujourd'hui », « demain », « sam. 26 déc. ». */
export const nomJour = (d, maintenant = new Date()) => ["aujourd'hui", 'demain'].find((_, n) => jourLocal(decale(maintenant, n)) === jourLocal(d))
  || d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
/** Les jours proposés, aujourd'hui compris : [{v: '2026-12-26', nom: 'Sam. 26 déc.'}]. Deux semaines : la portée de la prévision de vent. */
export const joursDepart = (maintenant = new Date(), n = 14) => Array.from({ length: n }, (_, i) => decale(maintenant, i))
  .map(d => ({ v: jourLocal(d), nom: nomJour(d, maintenant).replace(/^./, c => c.toUpperCase()) }));
/** Le départ choisi (Date) ; null pour « Maintenant », ou si l'heure est passée. */
export function departChoisi(jour, heure, maintenant = new Date()) {
  const m = lireHeure(heure);
  if (!/^\d{4}-\d\d-\d\d$/.test(jour || '') || m === null) return null;
  const [a, mo, j] = jour.split('-').map(Number), d = new Date(a, mo - 1, j, Math.floor(m / 60), m % 60);
  return d > maintenant ? d : null;
}
/** Heure « 08:30 » (champ du navigateur) → minutes depuis minuit ; null si vide ou illisible. */
export function lireHeure(t) {
  const m = /^(\d{1,2}):(\d{2})/.exec(t || '');
  return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null;
}
/** Arrivée demandée à TomTom : le prochain jour ouvré à `minutes` (depuis minuit), moins `avance` minutes. */
export const arriveeISO = (minutes, avance = 0, maintenant = new Date()) => {
  const t = minutes - avance;
  return isoLocal(prochainOuvre(Math.floor(t / 60), t % 60, maintenant));
};
/** Arriver plus tôt : 10 et 20 min (demande de l'auteur), proposés pour le trajet recommandé. */
export const PLUS_TOT = [10, 20];
