// Fabrique aires-data.js : les aires de repos et de service de France, voies express comprises (classement, 3.74.0), et aires-fiches.js :
// nom, route et services de celles qui ont une station (page « Carte des péages », 3.81.0).
//   NODE_USE_ENV_PROXY=1 node outils/aires.mjs [--force]        (2 min)
// - Source : BD TOPO de l'IGN (Licence Ouverte 2.0). Équipements de transport « Aire de repos ou de service », en service, en métropole ;
//   une position par aire, le milieu de son contour.
// - Un sens ou les deux : en général chaque chaussée a son aire, et aires.js garde celles du côté droit. Mais des autoroutes récentes
//   (A89, A75) n'en ont qu'une pour les deux sens, avec un pont. On suit donc les tronçons de route à rebours depuis l'aire : si deux
//   chaussées de sens opposés de la même route y mènent, en DETOUR km de bretelles au plus, elle compte des deux côtés.
// - Avec station (3.80.0, page « Carte des péages ») : l'État y connaît une pompe (prix des carburants, Licence Ouverte), voir `avecStation`.
// - Services (3.81.0) : déclarés à l'État par chaque station (même source), voir `servicesDesAires`.
// - Une vraie aire (3.76.1) : l'IGN range aussi sous ce nom des haltes de départementale, un parking au bord d'un rond-point (`vraieAire`).
import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { SERVICES } from '../carte-peages.js';

const POMPES = 'https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/prix-des-carburants-en-france-flux-instantane-v2/exports/json';
const WFS = 'https://data.geopf.fr/wfs/ows', FICHIER = new URL('../aires-data.js', import.meta.url), FICHES = new URL('../aires-fiches.js', import.meta.url), PAGE = 1000, ECART = 0.1;
const RAYON = 2.2, DETOUR = 1.5, VOIES = 0.15, DE_FRONT = 4, AU_BORD = 0.3, KM = 111.2;   // km ; quatre demandes de front (l'IGN en accepte 30 par seconde)

const pause = ms => new Promise(r => setTimeout(r, ms));
async function demander(type, params, essai = 1) {
  const q = new URLSearchParams({ SERVICE: 'WFS', VERSION: '2.0.0', REQUEST: 'GetFeature', TYPENAMES: `BDTOPO_V3:${type}`, SRSNAME: 'EPSG:4326', OUTPUTFORMAT: 'application/json', ...params });
  try {
    const rep = await fetch(`${WFS}?${q}`, { signal: AbortSignal.timeout(20000) });
    if (!rep.ok) throw new Error(`IGN : ${rep.status}`);
    return (await rep.json()).features;
  } catch (e) { if (essai >= 4) throw e; await pause(1500 * essai); return demander(type, params, essai + 1); }
}
const plat = c => (typeof c[0] === 'number' ? [c] : c.flatMap(plat)), milieu = l => (Math.min(...l) + Math.max(...l)) / 2;
const dist = (a, b) => KM * Math.hypot(a[1] - b[1], (a[0] - b[0]) * Math.cos(a[1] * Math.PI / 180));   // [lon, lat]

// Contours (« MultiPolygon » du WFS) → anneaux ; un point est dedans s'il en coupe un nombre impair.
const anneaux = g => (g.type === 'Polygon' ? g.coordinates : g.coordinates.flat());
const dedans = ([x, y], l) => l.reduce((oui, a) => a.reduce((o, [xi, yi], i) => { const [xj, yj] = a[(i || a.length) - 1]; return (yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi ? !o : o; }, oui), false);

/** Km de `lieu` [lon, lat] à une ligne. */
function ecartLigne(c, lieu) {
  const kx = KM * Math.cos(lieu[1] * Math.PI / 180), xy = p => [(p[0] - lieu[0]) * kx, (p[1] - lieu[1]) * KM];
  return Math.min(...c.slice(1).map((q, i) => { const [ax, ay] = xy(c[i]), [bx, by] = xy(q), dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(ax + t * dx, ay + t * dy); }));
}
const ligneDe = g => (g.type === 'LineString' ? g.coordinates : g.coordinates[0]);

/** Une vraie aire : de service, ou au bord d'une autoroute ou d'une voie express. L'IGN les dit toutes deux « Type autoroutier » ; une route
 *  à 2 chaussées en est une si elle traverse tout le carré relu autour de l'aire, pas si elle se dédouble pour un rond-point ou une côte. */
export function vraieAire(troncons, aire, service = false) {
  if (service) return true;
  const lignes = n => troncons.filter(x => x.properties.nature === n).map(x => ligneDe(x.geometry)), au = l => l.some(c => ecartLigne(c, aire) <= AU_BORD);
  if (au(lignes('Type autoroutier'))) return true;
  const deux = lignes('Route à 2 chaussées');
  return au(deux) && deux.flatMap(c => c.slice(1).map((q, i) => dist(c[i], q))).reduce((s, d) => s + d, 0) >= 4 * RAYON;   // deux chaussées, sur deux rayons
}

/** Les autoroutes et les routes à deux chaussées numérotées à 1 km de l'aire au plus, de la plus proche à la plus lointaine. */
export function routesPres(troncons, aire) {
  const l = troncons.filter(x => x.properties.cpx_numero && /^(Type autoroutier|Route à 2 chaussées)$/.test(x.properties.nature)).map(x => ({ n: x.properties.cpx_numero, d: ecartLigne(ligneDe(x.geometry), aire) }));
  return [...new Set(l.filter(x => x.d <= 1).sort((a, b) => a.d - b.d).map(x => x.n))];
}
/** Celle de l'aire : écrite dans l'adresse de sa station (« RN 10 », « AUTOROUTE A 75 »), sinon la plus proche. */
export const routeDe = (routes, adresse = '') => { const a = adresse.toUpperCase().replace(/\bRN/g, 'N').replace(/\b([AND])\s+(?=\d)/g, '$1'); return routes.find(r => new RegExp(`\\b${r}(?!\\d)`).test(a)) || routes[0] || ''; };

/** L'aire (`lieu` [lon, lat], `contour`) sert-elle les deux sens d'une même route ? `troncons` : tronçons de route de l'IGN autour d'elle. */
export function deuxSens(troncons, aire, contour) {
  const cle = p => `${p[0].toFixed(5)},${p[1].toFixed(5)}`, vers = new Map(), arcs = [];
  for (const { geometry: g, properties: p } of troncons) {
    const c = g.type === 'LineString' ? g.coordinates : g.coordinates[0], grande = /^(Type autoroutier|Route à 2 chaussées)$/.test(p.nature);
    const km = c.slice(1).reduce((s, x, i) => s + dist(c[i], x), 0), m = c.length >> 1, coeur = !grande && dedans([(c[m - 1][0] + c[m][0]) / 2, (c[m - 1][1] + c[m][1]) / 2], contour), pres = grande ? Infinity : Math.min(...c.map(x => dist(x, aire)));
    if (p.sens_de_circulation !== 'Sens inverse') arcs.push({ de: c[0], a: c.at(-1), km, pres, coeur, grande, num: p.cpx_numero });
    if (p.sens_de_circulation !== 'Sens direct') arcs.push({ de: c.at(-1), a: c[0], km, pres, coeur, grande, num: p.cpx_numero });
  }
  for (const x of arcs) (vers.get(cle(x.a)) || vers.set(cle(x.a), []).get(cle(x.a))).push(x);
  // Un contour réduit au bâtiment ne contient aucune voie : la plus proche, à VOIES km au plus.
  const proche = Math.min(VOIES, ...arcs.map(x => x.pres)), depart = arcs.some(x => x.coeur) ? x => x.coeur : x => x.pres <= proche;
  const vu = new Map(), file = arcs.filter(depart).map(x => [cle(x.de), 0]), caps = new Map();
  for (const [n] of file) vu.set(n, 0);
  while (file.length) {
    const [n, d] = file.shift();
    if (d > vu.get(n)) continue;
    for (const x of vers.get(n) || []) {
      if (x.grande) { if (x.num) caps.set(x.num, [...(caps.get(x.num) || []), Math.atan2((x.a[0] - x.de[0]) * Math.cos(aire[1] * Math.PI / 180), x.a[1] - x.de[1])]); continue; }
      const e = d + x.km, k = cle(x.de);
      if (e <= DETOUR && e < (vu.get(k) ?? Infinity)) { vu.set(k, e); file.push([k, e]); }
    }
  }
  return [...caps.values()].some(l => l.some(a => l.some(b => Math.cos(a - b) < -0.5)));   // plus de 120° d'écart
}

/** Les aires où faire le plein. Une aire de service, si une station officielle existe à PRES_POMPE km (ces positions sont parfois celles du
 *  bourg) ; une aire dite « de repos », si une station d'autoroute est dessus et n'a pas d'aire plus proche. `stations` : [{p: [lon, lat], auto}]. */
const PRES_POMPE = 2.5, SUR_AIRE = 0.3;
export function avecStation(toutes, stations) {
  const aires = toutes.filter(a => !/^ancienne /i.test(a.nom || ''));   // l'IGN garde quelques aires fermées, sous ce nom
  const pres = (l, p, max) => l.reduce((m, x) => { const d = Math.abs(x.p[1] - p[1]) * KM > max ? Infinity : dist(x.p, p); return d <= max && d < m.d ? { d, x } : m; }, { d: Infinity, x: null }).x;
  const lieux = aires.map(a => ({ p: a.lieu, a })), dessus = new Set(stations.filter(s => s.auto).map(s => pres(lieux, s.p, SUR_AIRE)?.a));
  return aires.filter(a => dessus.has(a) || (a.service && pres(stations, a.lieu, PRES_POMPE)));
}

/** Les mots d'un nom, sans accent ni majuscule ; « AlbonSens » en fait deux. Ceux de toutes les aires ne disent rien. */
const mots = t => t.replace(/([a-zà-ÿ])([A-Z])/g, '$1 $2').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const VIDES = new Set('aire aires service services relais des les sur autoroute route nationale sens nord sud est ouest saint sainte'.split(' ')), COTES = ['nord', 'sud', 'est', 'ouest'];
/** Le côté d'un nom (« Toulouse Sud Nord » : nord), pas celui d'une direction (« sens Nord Sud »). */
const cote = m => { const i = m.findIndex(x => /^(sens|direction|vers)$/.test(x)); return (i < 0 ? m : m.slice(0, i)).filter(x => COTES.includes(x)).at(-1); };
/** Combien le nom de l'aire se retrouve dans l'adresse de la station. */
function ressemblance(nom, adresse) {
  const n = mots(nom), m = mots(adresse), k = n.filter(x => x.length > 2 && !VIDES.has(x) && m.includes(x)).length, a = cote(n), b = cote(m);
  return k && a && b ? k + (a === b ? 0.5 : -0.5) : k;
}
/** Les services de chaque aire (lettres de SERVICES), '' s'ils ne sont pas connus. Deux aires se font souvent face, et la station la plus
 *  proche est alors celle d'en face 1 fois sur 13. D'abord, l'aire nommée dans l'adresse ; puis, par élimination, la seule qui reste ;
 *  sinon les services communs à toutes les stations possibles. `stations` : [{p, auto, adresse, services}]. */
const FACE = 1;   // km : au-delà, pas d'hésitation entre deux aires
export function servicesDesAires(aires, stations) {
  const sures = new Map(), floues = new Map(), retenir = (a, s) => { const d = dist(s.p, a.lieu); if (!(sures.get(a)?.d <= d)) sures.set(a, { s, d }); };
  const l = stations.map(s => ({ s, l: aires.map(a => ({ a, d: dist(s.p, a.lieu) })).filter(x => x.d <= (s.auto ? PRES_POMPE : SUR_AIRE)).sort((x, y) => x.d - y.d) })).filter(x => x.l.length);
  const reste = l.filter(({ s, l }) => {
    const n = l.map(({ a }) => ({ a, k: ressemblance(a.nom, s.adresse) })).sort((x, y) => y.k - x.k);
    if (!n[0].k || n[1]?.k === n[0].k) return true;
    retenir(n[0].a, s); return false;
  });
  const nommees = new Set(sures.keys());
  for (const { s, l } of reste) {
    const proches = l.filter(x => x.d <= l[0].d + FACE && !nommees.has(x.a));
    if (proches.length === 1) retenir(proches[0].a, s);
    else for (const { a } of proches) (floues.get(a) || floues.set(a, []).get(a)).push(s);
  }
  return aires.map(a => {
    const s = sures.has(a) ? [sures.get(a).s] : floues.get(a)?.length > 1 ? floues.get(a) : [];
    return s.length && s.every(x => x.services) ? [...s[0].services].filter(c => s.every(x => x.services.includes(c))).join('') : '';
  });
}
/** « Aire de Service de Beaune » → « Aire de Beaune ». Sans nom : la commune de la station la plus proche. */
export const nomAire = (nom, ville) => nom.replace(/^Aires? de (Service|Repos) /i, 'Aire ') || (ville ? `Aire de service, ${ville}` : 'Aire de service');

async function lirePompes() {
  const q = new URLSearchParams({ select: 'geom,pop,adresse,ville,services_service' }), rep = await fetch(`${POMPES}?${q}`, { signal: AbortSignal.timeout(60000) });
  if (!rep.ok) throw new Error(`Prix des carburants : ${rep.status}`);
  const l = (await rep.json()).filter(x => x.geom).map(x => ({ p: [x.geom.lon, x.geom.lat], auto: x.pop === 'A', adresse: x.adresse || '', ville: x.ville || '',
    services: SERVICES.filter(([, , officiel]) => x.services_service?.includes(officiel)).map(([c]) => c).join('') }));
  if (l.length < 8000) throw new Error(`${l.length} stations seulement : réponse tronquée`);
  return l;
}

async function fabriquer() {
  const aires = new Map();
  for (let i = 0; ; i += PAGE) {
    const l = await demander('equipement_de_transport', { COUNT: PAGE, STARTINDEX: i, SORTBY: 'cleabs', CQL_FILTER: "nature='Aire de repos ou de service' AND etat_de_l_objet='En service'" });
    for (const { geometry, properties: p } of l) {
      const xy = plat(geometry.coordinates), lieu = [milieu(xy.map(c => c[0])), milieu(xy.map(c => c[1]))];
      if (lieu[1] > 41) aires.set(p.cleabs, { lieu, contour: anneaux(geometry), nom: p.toponyme || '', service: p.nature_detaillee === 'Aire de service' });   // outre-mer : l'appli n'y cherche pas de trajet
    }
    if (l.length < PAGE) break;
  }
  const toutes = [...aires.values()].sort((a, b) => b.lieu[1] - a.lieu[1] || a.lieu[0] - b.lieu[0]), reste = [...toutes];
  await Promise.all(Array.from({ length: DE_FRONT }, async () => {
    for (let x; (x = reste.shift());) {
      const [lo, la] = x.lieu, dy = RAYON / KM, dx = dy / Math.cos(la * Math.PI / 180);
      const troncons = await demander('troncon_de_route', { COUNT: 5000, PROPERTYNAME: 'nature,sens_de_circulation,cpx_numero,geometrie',
        CQL_FILTER: `BBOX(geometrie,${lo - dx},${la - dy},${lo + dx},${la + dy},'EPSG:4326') AND nature IN ('Type autoroutier','Route à 2 chaussées','Bretelle','Route à 1 chaussée','Rond-point') AND acces_vehicule_leger IN ('Libre','A péage')` });
      x.vraie = vraieAire(troncons, x.lieu, x.service); x.deux = deuxSens(troncons, x.lieu, x.contour); x.routes = routesPres(troncons, x.lieu);
      if (reste.length && reste.length % 400 === 0) console.log(`encore ${reste.length}`);
    }
  }));
  const l = toutes.filter(x => x.vraie), stations = await lirePompes(), pompes = new Set(avecStation(l, stations)), ordre = [...l.filter(x => !x.deux), ...l.filter(x => x.deux)];   // l'ordre du fichier
  // Une réponse tronquée ne remplace pas la liste : plus de 10 % d'écart avec la précédente est à comprendre d'abord.
  const vieux = existsSync(FICHIER) ? await import(FICHIER) : null, avant = vieux ? (vieux.AIRES.length + (vieux.DEUX_SENS || []).length) / 2 : l.length;
  if (Math.abs(l.length / avant - 1) > ECART && !process.argv.includes('--force')) throw new Error(`${l.length} aires, ${avant} avant : à vérifier (--force pour garder)`);
  const ecrire = t => `[${t.map(x => [x.lieu[1], x.lieu[0]].map(v => Math.round(v * 1e4)).join(',')).join(',\n')}]`;
  await writeFile(FICHIER, `// Fichier généré par outils/aires.mjs : ne pas modifier à la main.
// Aires de repos et de service d'autoroute et de voie express, France métropolitaine, en service. Source : IGN, BD TOPO (Licence Ouverte 2.0).
// Latitude, longitude, latitude, longitude… en dix millièmes de degré (11 m).
/** Aires d'un seul sens de circulation : elles comptent du côté droit de la route. */
export const AIRES = ${ecrire(l.filter(x => !x.deux))};
/** Aires où mènent les deux sens. */
export const DEUX_SENS = ${ecrire(l.filter(x => x.deux))};
/** Celles qui ont une station : leur rang dans AIRES puis DEUX_SENS. Station connue de l'État (prix des carburants, Licence Ouverte 2.0). */
export const STATIONS = [${ordre.flatMap((x, i) => (pompes.has(x) ? [i] : [])).join(',')}];
`);
  const f = ordre.filter(x => pompes.has(x)), services = servicesDesAires(f, stations), proche = (p, max) => stations.reduce((m, s) => { const d = dist(s.p, p); return d < m.d ? { d, s } : m; }, { d: max, s: null }).s;
  for (const x of f) x.route = routeDe(x.routes, proche(x.lieu, SUR_AIRE)?.adresse);
  await writeFile(FICHES, `// Fichier généré par outils/aires.mjs : ne pas modifier à la main.
// Les aires avec station, dans l'ordre de STATIONS (aires-data.js) : nom|route|services (lettres de SERVICES, carte-peages.js ; rien : inconnus).
// Sources, Licence Ouverte 2.0 : noms et routes, IGN, BD TOPO ; services, prix des carburants en France, ministère de l'Économie.
export const FICHES = \`${f.map((x, i) => [nomAire(x.nom, proche(x.lieu, PRES_POMPE)?.ville), x.route, services[i]].join('|')).join('\n')}\`.split('\\n');
`);
  console.log(`services connus : ${services.filter(Boolean).length} aires sur ${f.length} ; sans route : ${f.filter(x => !x.route).length} ; sans nom : ${f.filter(x => !x.nom).length}`);
  if (process.env.REVUE) await writeFile(process.env.REVUE, JSON.stringify(l.map(x => [x.lieu[1], x.lieu[0], x.nom, x.deux])));
  console.log(`${l.length} aires, dont ${l.filter(x => x.service).length} de service, ${pompes.size} avec station et ${l.filter(x => x.deux).length} pour les deux sens (${avant} avant) ; ${toutes.length - l.length} haltes de départementale écartées`);
}
if (process.argv[1] === new URL(import.meta.url).pathname) await fabriquer();
