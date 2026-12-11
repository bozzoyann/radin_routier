// Trafic (TomTom, API Orbis, v2.0.0) : temps d'un trajet de l'appli avec le trafic du moment, sur le même tracé.
// Le tracé part en points d'appui (un tous les 300 m) : TomTom reconstruit le même chemin et rend son temps (trafic
// habituel à cette heure et incidents du moment), son retard dû au trafic et sa longueur, qui sert de contrôle.
// La clé est celle de l'utilisateur : gardée dans son navigateur, jamais dans le code ; envoyée en en-tête.
// Essai du 11 décembre 2026 (dépôt privé) : tracés repris à 99-100 % ; sur un long trajet mesuré au GPS, TomTom
// tombe juste à la minute par portion. Demandé d'un seul tenant, un long trajet est une fois reparti sur 10 % de
// km en plus : longueur contrôlée (ECART_KM), découpe en morceaux sinon.

export const TOMTOM = 'https://api.tomtom.com/maps/orbis/routing/calculateRoute';
export const PAS_APPUI = 300;      // m entre deux points d'appui
export const ECART_KM = 0.03;      // longueur rendue à ±3 % de la nôtre, sinon le tracé n'a pas été suivi
export const MORCEAU_KM = 150;     // découpe d'un long trajet mal suivi d'un seul tenant
export const BUDGET = 40;          // requêtes au plus par recherche (20 000 par mois dans l'offre gratuite)
export const MAX_ECARTES = 10;     // trajets écartés recalculés en plus de l'escalier et des variantes
export const PAUSE_MS = 300;       // entre deux requêtes

const R = 6371000, RAD = Math.PI / 180;
/** Distance en mètres entre deux points [lat, lon]. */
export function distance(a, b) {
  const x = (b[1] - a[1]) * RAD * Math.cos((a[0] + b[0]) / 2 * RAD), y = (b[0] - a[0]) * RAD;
  return R * Math.hypot(x, y);
}

/** Points d'appui : le premier, puis un point tous les `pas` mètres au moins, et le dernier. */
export function appuis(pts, pas = PAS_APPUI) {
  if (pts.length < 2) return pts.slice();
  const out = [pts[0]];
  let d = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    d += distance(pts[i - 1], pts[i]);
    if (d >= pas) { out.push(pts[i]); d = 0; }
  }
  out.push(pts.at(-1));
  return out;
}

/** Morceaux du tracé d'environ `km` kilomètres (bornes partagées : chaque morceau repart du dernier point du précédent). */
export function morceaux(pts, km = MORCEAU_KM) {
  const out = [];
  let debut = 0, d = 0;
  for (let i = 1; i < pts.length; i++) {
    d += distance(pts[i - 1], pts[i]);
    if (d >= km * 1000 && i < pts.length - 1) { out.push(pts.slice(debut, i + 1)); debut = i; d = 0; }
  }
  out.push(pts.slice(debut));
  return out;
}

const fixe = p => `${p[0].toFixed(5)},${p[1].toFixed(5)}`;
/** Requête pour un tracé : adresse et corps (POST). Départ maintenant ; tracé rendu compressé (le plus léger). */
export function requete(pts) {
  const ap = appuis(pts);
  return {
    url: `${TOMTOM}/${fixe(ap[0])}:${fixe(ap.at(-1))}/json?apiVersion=2&computeTravelTimeFor=all&traffic=live&routeRepresentation=encodedPolyline`,
    corps: JSON.stringify({ supportingPoints: ap.map(p => ({ latitude: +p[0].toFixed(5), longitude: +p[1].toFixed(5) })) })
  };
}

/** Lit la réponse : minutes avec trafic, retard dû au trafic, minutes sans trafic, km ; null si illisible. */
export function lireReponse(j) {
  const s = j && j.routes && j.routes[0] && j.routes[0].summary;
  if (!s || !(s.travelTimeInSeconds > 0) || !(s.lengthInMeters > 0)) return null;
  return {
    min: s.travelTimeInSeconds / 60,
    retard: (s.trafficDelayInSeconds || 0) / 60,
    sansTrafic: (s.noTrafficTravelTimeInSeconds || s.travelTimeInSeconds) / 60,
    km: s.lengthInMeters / 1000
  };
}

/** Somme des morceaux d'un trajet découpé. */
export const sommer = liste => liste.reduce((a, b) => ({ min: a.min + b.min, retard: a.retard + b.retard, sansTrafic: a.sansTrafic + b.sansTrafic, km: a.km + b.km }));

/** Vrai si TomTom a suivi notre tracé : même longueur à ECART_KM près. */
export const suivi = (t, km) => !!t && km > 0 && Math.abs(t.km - km) / km <= ECART_KM;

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

/**
 * Trajets à recalculer, dans l'ordre : escalier (le plus rapide d'abord), variantes, puis les `max` premiers écartés
 * (par durée). Un jumeau « à 110 » renvoie à son tracé (`src`). `fait(r)` : déjà recalculé ou en échec.
 * `rows` : [{ r }] ; `k` : résultat de cost.js classer.
 */
export function aRecalculer(rows, k, fait, max = MAX_ECARTES) {
  const out = [];
  for (const j of [...k.escalier, ...k.variantes, ...k.masques.slice(0, max)]) {
    const r = rows[j].r.src || rows[j].r;
    if (!out.includes(r) && !fait(r)) out.push(r);
  }
  return out;
}
