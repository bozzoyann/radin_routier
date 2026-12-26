// Accès aux serveurs publics : Photon (adresses) et Valhalla FOSSGIS (itinéraires).
import { garde, VIE_COMMUNE } from './garde.js';

export const VALHALLA = 'https://valhalla1.openstreetmap.de/route?json=';
export const PHOTON = 'https://photon.komoot.io/api/?lang=fr&lat=46.6&lon=2.4';
/** Secours quand Photon ne répond pas (3.35.0) : le géocodeur de l'État (Géoplateforme, IGN), sans clé, même forme de
 *  réponse. France seulement. */
export const PHOTON_SECOURS = 'https://data.geopf.fr/geocodage/search?index=address';
const DELAI_ADRESSE = 6000;   // au-delà, on passe au secours

/** Délai entre les départs de deux requêtes Valhalla, une à la fois. Règle du serveur public (FOSSGIS,
 *  https://routing.openstreetmap.de/about.html) : une requête par seconde au plus. Jusqu'à la 3.34.1, le délai partait de
 *  la fin de la réponse : un tiers plus lent, sans raison. */
export const DELAI_VALHALLA = 1000;
export const VALHALLA_TRACE = 'https://valhalla1.openstreetmap.de/trace_attributes';
const VALHALLA_TEMPS = 'https://valhalla1.openstreetmap.de/sources_to_targets?json=';

/**
 * fetch avec un délai maximal (ms), corps de la réponse compris. Sans lui, une requête restée sans réponse (réseau du
 * téléphone qui change, serveur figé) bloquait la recherche pour de bon, et toute la file Valhalla derrière elle
 * (retour d'essai du 11 décembre 2026). Le dépassement rejette avec une erreur nommée « TimeoutError ».
 */
export const DELAI_MAX = 15000;   // 15 s : décision du 11 décembre 2026 (30 s, c'était trop long à attendre)
export function fetchDelai(ms = DELAI_MAX) {
  return (url, opts = {}) => {
    if (opts.signal || typeof AbortController === 'undefined') return fetch(url, opts);
    const c = new AbortController();
    setTimeout(() => c.abort(new DOMException('délai dépassé', 'TimeoutError')), ms);   // sans effet une fois la réponse lue
    return fetch(url, { ...opts, signal: c.signal });
  };
}
// Réponses gardées sept jours, d'une ouverture à l'autre (garde.js) : les routes ne changent pas d'une semaine à l'autre. L'espacement
// des vraies requêtes Valhalla se fait là, pour qu'une réponse gardée revienne sans attente.
const LONGUE = { commun: true, vie: VIE_COMMUNE };
const fetchAdresse = garde(fetchDelai(DELAI_ADRESSE), LONGUE), fetchValhalla = garde(fetchDelai(), { ...LONGUE, delai: DELAI_VALHALLA });

/** Corps de la requête trace_attributes : limitation de vitesse, péage et noms de chaque arête le long d'un tracé
 *  (polyline encodée, précision 6), et l'arête de chaque point du tracé. */
export function traceCorps(shape) {
  return JSON.stringify({ encoded_polyline: shape, shape_match: 'walk_or_snap', costing: 'auto',
    filters: { attributes: ['edge.speed_limit', 'edge.toll', 'edge.names', 'edge.length', 'edge.roundabout', 'edge.traffic_signal', 'node.traffic_signal', 'matched.edge_index'], action: 'include' } });
}

/** Attributs des arêtes le long d'un tracé (cost.js segmentsTrace). POST en text/plain : pas de requête préalable
 *  CORS (le tracé ne tient pas dans une URL : 7,7 Ko pour 135 km). */
export async function traceSegments(shape, fetchFn = fetchValhalla) {
  const r = await fetchFn(VALHALLA_TRACE, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: traceCorps(shape) });
  if (!r.ok) throw new Error('attributs du tracé indisponibles');
  return r.json();
}

/** Réglages nommés, partagés avec les trajets mixtes, la recherche par étapes et l'exploration (explore.js). */
export const RAPIDE = { auto: { use_tolls: 1, use_highways: 1 } };
export const LIBRE = { auto: { use_tolls: 0, use_highways: 0 } };
export const MODERE = { auto: { use_tolls: 0.5, use_highways: 1 } };

/** 10 réglages pour obtenir des trajets variés. Les plus contrastés d'abord, pour afficher vite des choix différents. */
export const PROFILES = [
  RAPIDE,
  LIBRE,
  { auto: { use_tolls: 0, use_highways: 1 } },
  { auto: { shortest: true } },
  { auto: { use_tolls: 0, use_highways: 0.4 } },
  { auto: { use_tolls: 1, use_highways: 0.2 } },
  // Presque toujours une route déjà connue (59 fois sur 80 au banc) : pendant l'exploration (recherche.js plan).
  MODERE,
  { auto: { use_tolls: 0.2, use_highways: 1 } },
  { auto: { use_tolls: 1, use_highways: 0.6 } },
  { auto: { use_tolls: 0.2, use_highways: 0.6 } }
];
/** Ceux du début de la recherche. */
export const PREMIERS = 6;

/** Un bac sur la route (3.67.2) : les mêmes sans lui, demandés en plus. Il a ses horaires, et son billet dépasse parfois le détour. */
export const SANS_BAC = [{ auto: { use_tolls: 1, use_highways: 1, use_ferry: 0 } }, { auto: { use_tolls: 0, use_highways: 1, use_ferry: 0 } }];

/** Lit « lat, lon » saisi directement. Renvoie null si ce n'en est pas. */
export function parseLatLon(q) {
  const ll = /^\s*(-?\d+(?:\.\d+)?)\s*[,; ]\s*(-?\d+(?:\.\d+)?)\s*$/.exec(q);
  if (!ll) return null;
  const lat = +ll[1], lon = +ll[2];
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon, name: q.trim() } : null;
}

/** Variantes demandées avec chaque trajet : le serveur en rend 0 à 2 de plus, sans requête de plus (3.35.0 : partout ;
 *  avant, sur certains réglages seulement, et trois fois moins de pistes). */
export const VARIANTES = 2;

/** Construit l'URL GET Valhalla (GET : pas de requête préalable CORS). */
export function routeUrl(a, b, prof) {
  const req = {
    locations: [{ lat: a.lat, lon: a.lon }, { lat: b.lat, lon: b.lon }],
    costing: 'auto', costing_options: { auto: prof.auto },
    units: 'kilometers', language: 'fr-FR', directions_type: 'maneuvers',
    elevation_interval: 100,   // altitudes tous les 100 m le long du tracé, pour le relief (cost.js denivele)
    alternates: VARIANTES
  };
  return VALHALLA + encodeURIComponent(JSON.stringify(req));
}

/** Texte réduit à ses mots, sans accents ni casse, « St » écrit « Saint ». */
const mots = t => ` ${String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).map(m => ({ st: 'saint', ste: 'sainte' })[m] || m).join(' ')} `;
/** La commune d'un résultat, ou son code postal, est écrite dans la demande. Le secours ne connaît que la France et trouve
 *  toujours quelque chose : « Barcelone » y devient une rue du Var, notée 0,95 sur 1 (3.46.1). */
const communeEcrite = (q, { city, name, postcode } = {}) => [city || name, postcode].some(x => x && mots(q).includes(mots(x)));

// Photon en panne : on ne l'attend plus à chaque adresse (3.58.2 : muet, il coûtait 12 s par recherche, et plus aucune suggestion).
const RELAIS = 1500;           // ms sans réponse de Photon avant de lancer aussi le secours
const REPOS = 5 * 60e3;        // ms : après une panne, le secours passe devant, le temps que Photon revienne
let photonDort = 0;            // heure jusqu'à laquelle le secours passe devant
/** Lieux trouvés pour un texte (GeoJSON) : Photon, sinon le secours (`sur` : seulement ceux dont la commune est écrite).
 *  Photon tarde : le secours part aussi, et le premier qui trouve répond. Une demande annulée par l'appelant s'arrête là. */
async function chercherAdresse(q, n, fetchFn, signal, sur = false) {
  const fin = `&limit=${n}&q=${encodeURIComponent(q)}`, opt = () => (signal ? [{ signal: AbortSignal.any ? AbortSignal.any([signal, AbortSignal.timeout(DELAI_ADRESSE)]) : signal }] : []);
  const photon = async () => {
    try {
      const r = await fetchFn(PHOTON + fin, ...opt());
      if (!r.ok) throw new Error('Photon indisponible');
      const l = (await r.json()).features || [];
      photonDort = 0;
      return l;
    } catch (e) { if (!(signal && signal.aborted)) photonDort = Date.now() + REPOS; throw e; }
  };
  const secours = async () => {
    const r = await fetchFn(PHOTON_SECOURS + (sur ? fin.replace(`limit=${n}`, 'limit=8') : fin), ...opt());   // le bon lieu n'est pas toujours le premier
    if (!r.ok) throw new Error('recherche d\'adresse indisponible');
    const l = (await r.json()).features || [];
    if (!sur || !l.length) return l;
    const surs = l.filter(f => communeEcrite(q, f.properties));
    if (!surs.length) throw new Error(`lieu incertain : « ${q} ». Choisir une suggestion, ou écrire la commune`);
    return surs;
  };
  const annulee = () => signal && signal.aborted;
  if (Date.now() < photonDort) {   // le secours d'abord ; Photon seulement s'il ne trouve rien de sûr (lieu à l'étranger)
    let l, err;
    try { l = await secours(); if (l.length) return l; } catch (e) { if (annulee()) throw e; err = e; }
    try { return await photon(); } catch (e) { if (annulee() || !err) { if (l) return l; throw e; } throw err; }
  }
  const P = photon();
  P.catch(() => {});
  let minuteur;
  const vite = await Promise.race([P.catch(() => null), new Promise(r => { minuteur = setTimeout(r, RELAIS, null); })]);
  clearTimeout(minuteur);
  if (annulee()) throw signal.reason;
  if (vite) return vite;
  const S = secours(), trouve = p => p.then(l => (l.length ? l : Promise.reject(new Error('rien'))));
  try {
    const l = await Promise.any([trouve(S), trouve(P)]);
    S.then(x => { if (x === l) photonDort = Date.now() + REPOS; }, () => {});   // le secours a été plus rapide
    return l;
  } catch (e) { if (annulee()) throw signal.reason; }
  try { return await P; } catch (e) { return S; }   // personne n'a trouvé : la réponse vide de Photon, sinon celle du secours, ou son erreur
}

export async function geocode(q, fetchFn = fetchAdresse) {
  const ll = parseLatLon(q);
  if (ll) return ll;
  const [f] = await chercherAdresse(q, 1, fetchFn, undefined, true);
  if (!f) throw new Error(`lieu introuvable : « ${q} »`);
  return lieu(f, q);
}

/** Départements de métropole : repli quand Photon ne donne pas de code postal (cas des villes entières). */
const DEPARTEMENTS = Object.fromEntries('Ain=01|Aisne=02|Allier=03|Alpes-de-Haute-Provence=04|Hautes-Alpes=05|Alpes-Maritimes=06|Ardèche=07|Ardennes=08|Ariège=09|Aube=10|Aude=11|Aveyron=12|Bouches-du-Rhône=13|Calvados=14|Cantal=15|Charente=16|Charente-Maritime=17|Cher=18|Corrèze=19|Corse-du-Sud=2A|Haute-Corse=2B|Côte-d\'Or=21|Côtes-d\'Armor=22|Creuse=23|Dordogne=24|Doubs=25|Drôme=26|Eure=27|Eure-et-Loir=28|Finistère=29|Gard=30|Haute-Garonne=31|Gers=32|Gironde=33|Hérault=34|Ille-et-Vilaine=35|Indre=36|Indre-et-Loire=37|Isère=38|Jura=39|Landes=40|Loir-et-Cher=41|Loire=42|Haute-Loire=43|Loire-Atlantique=44|Loiret=45|Lot=46|Lot-et-Garonne=47|Lozère=48|Maine-et-Loire=49|Manche=50|Marne=51|Haute-Marne=52|Mayenne=53|Meurthe-et-Moselle=54|Meuse=55|Morbihan=56|Moselle=57|Nièvre=58|Nord=59|Oise=60|Orne=61|Pas-de-Calais=62|Puy-de-Dôme=63|Pyrénées-Atlantiques=64|Hautes-Pyrénées=65|Pyrénées-Orientales=66|Bas-Rhin=67|Haut-Rhin=68|Rhône=69|Haute-Saône=70|Saône-et-Loire=71|Sarthe=72|Savoie=73|Haute-Savoie=74|Paris=75|Seine-Maritime=76|Seine-et-Marne=77|Yvelines=78|Deux-Sèvres=79|Somme=80|Tarn=81|Tarn-et-Garonne=82|Var=83|Vaucluse=84|Vendée=85|Vienne=86|Haute-Vienne=87|Vosges=88|Yonne=89|Territoire de Belfort=90|Essonne=91|Hauts-de-Seine=92|Seine-Saint-Denis=93|Val-de-Marne=94|Val-d\'Oise=95'.split('|').map(x => x.split('=')));
// Variante rencontrée dans OpenStreetMap.
DEPARTEMENTS['Métropole de Lyon'] = '69';

/** Transforme un résultat Photon en lieu : coordonnées, nom et précision. Le nom dit la commune et le département : un même
 *  lieu-dit existe dans dix communes d'un département, et « Lieu-dit (56) » menait au mauvais sans le dire (3.59.0). */
export function lieu(f, q = '') {
  const p = f.properties || {};
  const code = p.postcode ? String(p.postcode).slice(0, 2) : DEPARTEMENTS[p.county] || DEPARTEMENTS[p.state];
  const dep = code && (!p.country || p.country === 'France') ? ` (${code})` : '';
  const nom = p.name || [p.housenumber, p.street].filter(Boolean).join(' ') || q;
  const ville = p.city && !mots(nom).startsWith(mots(p.city)) ? `, ${p.city}` : '';   // « Dijon-Ville » se passe de « Dijon »
  const detail = [p.postcode, p.country && p.country !== 'France' ? p.country : ''].filter(Boolean).join(' · ');
  return { lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], name: nom + ville + dep, detail };
}

/** Suggestions d'adresses pendant la frappe (5 au plus, doublons retirés). */
export async function suggest(q, { signal, fetchFn = fetch } = {}) {
  if (q.trim().length < 3 || parseLatLon(q)) return [];
  const out = [], vus = new Set();
  for (const f of await chercherAdresse(q, 6, fetchFn, signal)) {
    const l = lieu(f, q), k = l.name + '|' + l.detail;
    if (!vus.has(k)) { vus.add(k); out.push(l); }
  }
  return out.slice(0, 5);
}

/** Réponse d'un calcul Valhalla : l'objet lu (`trip`, `alternates`), ou une erreur au message court. */
async function lireTrip(r) {
  let d = {};
  try { d = await r.json(); } catch (e) { /* réponse non JSON (serveur saturé) */ }
  if (r.status === 429) throw new Error('serveur saturé');
  if (!r.ok || !d.trip) throw new Error(d.error || `erreur ${r.status}`);
  return d;
}

/** Un calcul Valhalla : renvoie le trajet principal et ses variantes. */
export async function route(a, b, prof, fetchFn = fetchValhalla) {
  const d = await lireTrip(await fetchFn(routeUrl(a, b, prof)));
  return [d.trip, ...(d.alternates || []).map(x => x.trip)];
}

/** Un calcul Valhalla entre des lieux donnés tels quels (cap, type de passage, filtre de recherche) : le trajet
 *  principal. Sert à vérifier un ticket coupé (tickets.js lireBoucle). */
export function lieuxUrl(locations, prof = RAPIDE) {
  return VALHALLA + encodeURIComponent(JSON.stringify({ locations, costing: 'auto', costing_options: { auto: prof.auto }, units: 'kilometers', directions_type: 'maneuvers' }));
}
export async function routeLieux(locations, prof = RAPIDE, fetchFn = fetchValhalla) {
  return (await lireTrip(await fetchFn(lieuxUrl(locations, prof)))).trip;
}

/** Entre `a` et `b`, points du trajet [lat, lon], passer par `s` : ce que ça ajoute, {km, min}, ou null. Une seule requête (tableau des temps). La
 *  station se rejoint par une vraie rue : visée sur son parking, le calcul y roulait à 8 km/h (jusqu'à 7 min de trop, 3.67.5). */
export async function detourPar(a, b, s, fetchFn = fetchValhalla) {
  const p = ([lat, lon]) => ({ lat: +lat.toFixed(5), lon: +lon.toFixed(5) }), st = { ...p(s), search_filter: { min_road_class: 'residential' } };
  const q = { sources: [p(a), st], targets: [st, p(b)], costing: 'auto', costing_options: { auto: MODERE.auto }, units: 'kilometers' };
  try {
    const r = await fetchFn(VALHALLA_TEMPS + encodeURIComponent(JSON.stringify(q)));
    if (!r.ok) return null;
    const [[aller, direct], [, retour]] = (await r.json()).sources_to_targets, plus = k => Math.max(0, aller[k] + retour[k] - direct[k]);
    return [aller, retour, direct].every(x => x.time >= 0 && x.distance >= 0 && x.time !== null) ? { km: plus('distance'), min: plus('time') / 60 } : null;
  } catch (e) { return null; }
}

/** Lit un lien de partage : …?de=…&dep=lat,lon&a=…&arr=lat,lon&temps=… (temps : minutes en plus acceptées, « inf » : peu
 *  importe). Le bouton qui les fabriquait est retiré (2.13.0) ; les liens déjà envoyés marchent toujours. Renvoie
 *  {de, a, limite} ou null ; de, a : {nom, lat, lon} (coordonnées absentes si le lien n'en a pas) ; limite : null si absente. */
export function lireTrajet(search) {
  const q = new URLSearchParams(search), nomDe = (q.get('de') || '').trim(), nomA = (q.get('a') || '').trim();
  if (!nomDe || !nomA) return null;
  const lieu = (nom, pos) => { const p = pos && parseLatLon(pos); return p ? { nom, lat: p.lat, lon: p.lon } : { nom }; };
  const t = q.get('temps');
  const limite = t === 'inf' ? Infinity : t !== null && t !== '' && Number.isFinite(+t) && +t >= 0 ? +t : null;
  return { de: lieu(nomDe, q.get('dep')), a: lieu(nomA, q.get('arr')), limite };
}

/**
 * Lien « Ouvrir dans Maps » (doc Google Maps URLs). `de` absent : Maps part de la position du téléphone et
 * propose « Démarrer » tout de suite. 9 points de passage au plus, la limite de l'appli Google Maps (3 dans un
 * navigateur mobile). `sansPeage` : le trajet n'a aucun péage, Maps les évite aussi entre deux points ; `sansBac` : il contourne un bac.
 */
export function lienMaps({ de, a, passages = [], sansPeage = false, sansBac = false }) {
  const ll = p => `${p[0].toFixed(5)},${p[1].toFixed(5)}`;
  const q = new URLSearchParams({ api: '1', travelmode: 'driving' });
  if (de) q.set('origin', ll(de));
  q.set('destination', ll(a));
  if (passages.length) q.set('waypoints', passages.slice(0, 9).map(ll).join('|'));
  const eviter = [...(sansPeage ? ['tolls'] : []), ...(sansBac ? ['ferries'] : [])];
  if (eviter.length) q.set('avoid', eviter.join(','));
  return `https://www.google.com/maps/dir/?${q}`;
}
