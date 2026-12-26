// Fabrique autoroutes-data.js : où l'autoroute est payante, et où elle est limitée à 130 (autoroutes.js, 3.79.0).
//   NODE_USE_ENV_PROXY=1 node outils/autoroutes.mjs        (IGN : 2 min ; serveur d'itinéraires : 10 min, une requête par seconde)
// - Où passent les autoroutes : BD TOPO de l'IGN (Licence Ouverte 2.0), tronçons « Type autoroutier » en service (voies
//   express comprises), un par chaussée et par sens. Reliés bout à bout en chaînes de 180 km au plus.
// - Péage et limitation de chaque morceau : le serveur d'itinéraires (OpenStreetMap), le même que l'appli interrogeait à chaque recherche ;
//   il suit le tracé de l'IGN. L'IGN donne le péage des bouts trop courts pour être lus (moins de MIN_KM), et des nationales à 2 chaussées,
//   gardées pour leur numéro.
// - Tout est gardé dans outils/cache : interrompu, il reprend. Effacer les fichiers `ign-*` et `auto-*` pour tout relire l'année suivante.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { encode, decode, numAutoroute, refDe } from '../cost.js';
import { ETATS } from '../autoroutes.js';
import { VALHALLA_TRACE } from '../routing.js';

const CACHE = new URL('./cache/', import.meta.url), WFS = 'https://data.geopf.fr/wfs/ows', PAGE = 5000, DE_FRONT = 4, MIN_KM = 1, MIN_NAT = 0.5, MAX_KM = 180;
const pause = ms => new Promise(r => setTimeout(r, ms)), lire = async f => JSON.parse(await readFile(new URL(f, CACHE), 'utf8').catch(() => 'null')), garder = (f, x) => writeFile(new URL(f, CACHE), JSON.stringify(x));
const dist = (a, b) => 111.2 * Math.hypot(b[0] - a[0], (b[1] - a[1]) * Math.cos(a[0] * Math.PI / 180));   // [lat, lon], km

/** Une page de tronçons de l'IGN : {c : [[lat, lon], …], n : numéro, p : payant, s : sens}. `couche` : autoroutes, ou nationales à 2 chaussées. */
const COUCHES = { auto: "nature='Type autoroutier'", nat: "nature='Route à 2 chaussées' AND cpx_numero LIKE 'N%'" };
async function pageIGN(couche, i, essai = 1) {
  const f = `ign-${couche}-${i}.json`, vu = await lire(f);
  if (vu) return vu;
  const q = new URLSearchParams({ SERVICE: 'WFS', VERSION: '2.0.0', REQUEST: 'GetFeature', TYPENAMES: 'BDTOPO_V3:troncon_de_route', SRSNAME: 'EPSG:4326', OUTPUTFORMAT: 'application/json', COUNT: PAGE, STARTINDEX: i * PAGE, SORTBY: 'cleabs',
    PROPERTYNAME: 'geometrie,cpx_numero,acces_vehicule_leger,sens_de_circulation,etat_de_l_objet', CQL_FILTER: COUCHES[couche] });
  try {
    const rep = await fetch(`${WFS}?${q}`, { signal: AbortSignal.timeout(90000) });
    if (!rep.ok) throw new Error(`IGN : ${rep.status}`);
    const l = (await rep.json()).features.map(({ geometry: g, properties: x }) => ({ c: (g.type === 'LineString' ? g.coordinates : g.coordinates.flat()).map(([lo, la]) => [+la.toFixed(6), +lo.toFixed(6)]), n: x.cpx_numero, p: x.acces_vehicule_leger === 'A péage', s: x.sens_de_circulation, e: x.etat_de_l_objet }));
    await garder(f, l); console.error(`IGN, ${couche}, page ${i} : ${l.length}`);
    return l;
  } catch (e) { if (essai >= 4) throw e; await pause(2000 * essai); return pageIGN(couche, i, essai + 1); }
}

/** Les tronçons, un par sens de circulation, reliés bout à bout : chacun choisit sa suite (tout droit, même numéro d'abord), et n'y est relié
 *  que si elle le choisit aussi. Aux échangeurs, l'autoroute continue et la branche s'arrête : 431 lectures en 2026, au lieu de 1 536. */
export function enChaines(troncons) {
  const T = troncons.filter(x => x.e === 'En service').flatMap(({ c, n, p, s }) => [...(s === 'Sens inverse' ? [] : [{ c, n, p }]), ...(s === 'Sens direct' ? [] : [{ c: [...c].reverse(), n, p }])]);
  const cle = p => p.join(','), departs = new Map(), arrivees = new Map(), noter = (m, k, t) => { const l = m.get(k); if (l) l.push(t); else m.set(k, [t]); };
  for (const t of T) { t.km = t.c.slice(1).reduce((s, q, i) => s + dist(t.c[i], q), 0); noter(departs, cle(t.c[0]), t); noter(arrivees, cle(t.c.at(-1)), t); }
  const cap = (a, b) => { const x = (b[1] - a[1]) * Math.cos(a[0] * Math.PI / 180), y = b[0] - a[0], n = Math.hypot(x, y) || 1; return [x / n, y / n]; };
  const accord = (t, x) => { const u = cap(t.c.at(-2), t.c.at(-1)), w = cap(x.c[0], x.c[1]); return u[0] * w[0] + u[1] * w[1] + (x.n === t.n ? 0.5 : 0); };
  const mieux = (l, f) => (l || []).map(x => ({ x, s: f(x) })).filter(o => o.s > 0.5).sort((a, b) => b.s - a.s)[0]?.x;
  const suite = new Map(), suivis = new Set();
  for (const t of T) { const s = mieux(departs.get(cle(t.c.at(-1))), x => accord(t, x)); if (s && mieux(arrivees.get(cle(s.c[0])), y => accord(y, s)) === t) { suite.set(t, s); suivis.add(s); } }
  const pris = new Set(), chaines = [];
  for (const t of [...T.filter(t => !suivis.has(t)), ...T]) {   // les débuts d'abord, puis les anneaux
    if (pris.has(t)) continue;
    let km = 0, l = [];
    for (let x = t; x && !pris.has(x); x = suite.get(x)) { if (l.length && km + x.km > MAX_KM) { chaines.push({ km, l }); l = []; km = 0; } pris.add(x); l.push(x); km += x.km; }
    chaines.push({ km, l });
  }
  return chaines;
}

/** Péage, limitation et numéro de chaque segment d'une chaîne, lus au serveur d'itinéraires ; null s'il refuse. */
let dernier = 0;
async function lireChaine(pts, essai = 1) {
  const corps = JSON.stringify({ encoded_polyline: encode(pts), shape_match: 'map_snap', costing: 'auto', filters: { attributes: ['edge.speed_limit', 'edge.toll', 'edge.names', 'edge.length', 'matched.edge_index', 'matched.type'], action: 'include' } });
  const f = `auto-${createHash('sha1').update(corps).digest('hex')}.json`, vu = await lire(f);
  if (vu) return vu;
  await pause(Math.max(0, dernier + 1100 - Date.now())); dernier = Date.now();
  try {
    const rep = await fetch(VALHALLA_TRACE, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: corps, signal: AbortSignal.timeout(60000) });
    if (rep.status === 400) { await garder(f, { refus: true }); return { refus: true }; }   // tracé que la carte ne suit pas
    if (!rep.ok) throw new Error(`serveur : ${rep.status}`);
    const { edges, matched_points: mp } = await rep.json();
    const x = { a: edges.map(e => [e.speed_limit || 0, e.toll ? 1 : 0, (e.names || []).join('|'), e.length]), i: mp.map(m => (m.type === 'unmatched' ? -1 : m.edge_index ?? -1)) };
    await garder(f, x); return x;
  } catch (e) { if (essai >= 4) throw e; await pause(5000 * essai); return lireChaine(pts, essai + 1); }
}

/** Toutes les pages d'une couche, DE_FRONT de front. */
async function coucheIGN(couche) {
  const pages = []; let fin = false, suivante = 0;
  await Promise.all(Array.from({ length: DE_FRONT }, async () => { while (!fin) { const i = suivante++; pages[i] = await pageIGN(couche, i); if (pages[i].length < PAGE) fin = true; } }));
  return pages.flat();
}
const tracer = l => enChaines(l).map(({ km, l }) => ({ km, l, pts: l.flatMap(({ c }, k) => (k ? c.slice(1) : c)) }));

/** Les chaînes et leurs attributs : [{pts, km, l : tronçons IGN, lu}]. */
export async function relever() {
  await mkdir(CACHE, { recursive: true });
  const chaines = tracer(await coucheIGN('auto')), nationales = tracer(await coucheIGN('nat')).filter(c => c.km >= MIN_NAT);
  const aLire = chaines.filter(c => c.km >= MIN_KM);
  for (const [k, c] of aLire.entries()) { c.lu = await lireChaine(c.pts); if (k % 50 === 0) console.error(`lecture ${k + 1}/${aLire.length}`); }
  return [...chaines, ...nationales.map(c => ({ ...c, express: true }))];   // une nationale : 110 au plus, rien à lire
}

/** Ligne simplifiée : aucun point retiré ne s'écarte de plus de `m` mètres (Douglas-Peucker). */
export function simplifier(pts, m) {
  const garde = new Uint8Array(pts.length), pile = [[0, pts.length - 1]]; garde[0] = garde[pts.length - 1] = 1;
  while (pile.length) {
    const [i, j] = pile.pop(), kx = 111195 * Math.cos(pts[i][0] * Math.PI / 180), xy = p => [(p[1] - pts[i][1]) * kx, (p[0] - pts[i][0]) * 111195], [ux, uy] = xy(pts[j]), L2 = ux * ux + uy * uy || 1;
    let pire = m, k = -1;
    for (let n = i + 1; n < j; n++) { const [x, y] = xy(pts[n]), t = Math.max(0, Math.min(1, (x * ux + y * uy) / L2)), d = Math.hypot(x - t * ux, y - t * uy); if (d > pire) { pire = d; k = n; } }
    if (k > 0) { garde[k] = 1; pile.push([i, k], [k, j]); }
  }
  return pts.filter((_, n) => garde[n]);
}

/** Les chaînes relevées → {numéro : [lignes par état]} (autoroutes.js ETATS). Par endroits, le serveur suit un chemin parallèle au lieu de
 *  l'autoroute (moins de 1 % des km) : là, le péage et le numéro de l'IGN, et la limitation d'avant. `bilan` : km lus, et ceux-là. */
export const ECART = 15;   // m
export function carte(chaines, bilan = { lus: 0, deraille: 0 }) {
  const out = {}, numero = noms => noms.map(numAutoroute).find(Boolean) || refDe({ street_names: noms }) || '';
  for (const { pts, l, lu, express } of chaines) {
    const ign = l.flatMap(t => t.c.slice(1).map(() => t)), lignes = [];
    let avant = express ? 110 : 0;
    for (let k = 0; k + 1 < pts.length; k++) {
      const sur = numero([ign[k].n || '']), e = lu?.a?.[lu.i[k]], vu = e ? numero(e[2].split('|')) : '', ok = e && (/^A/.test(sur) ? /^[ANM]/.test(vu) : vu || !sur);
      if (lu?.a) bilan[ok ? 'lus' : 'deraille'] += dist(pts[k], pts[k + 1]);
      if (ok) avant = !e[0] ? 0 : e[0] >= 120 ? 130 : 110;
      const t = ok ? !!e[1] : ign[k].p, ref = ok ? vu : sur, n = ETATS.findIndex(x => x.t === t && x.v === avant), der = lignes.at(-1);
      if (der && der.n === n && der.ref === ref) der.pts.push(pts[k + 1]); else lignes.push({ n, ref, pts: [pts[k], pts[k + 1]] });
    }
    for (const x of lignes) { const s = encode(simplifier(x.pts, ECART), 4), o = (out[x.ref] ??= ETATS.map(() => [])); o[x.n].push(s); }
  }
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b, 'fr', { numeric: true })).map(([ref, e]) => [ref, e.map(l => l.join(' '))]));
}

/** Km de chaussée par numéro : {A10: [total, payants], …}. */
export function kmParNumero(donnees) {
  return Object.fromEntries(Object.entries(donnees).map(([ref, etats]) => [ref, etats.reduce(([T, P], s, e) => {
    const km = s ? s.split(' ').reduce((t, l) => t + decode(l, 4).reduce((u, q, i, p) => u + (i ? dist(p[i - 1], q) : 0), 0), 0) : 0;
    return [T + km, P + (ETATS[e].t ? km : 0)];
  }, [0, 0])]));
}

if (process.argv[1]?.endsWith('autoroutes.mjs')) {
  const FICHIER = new URL('../autoroutes-data.js', import.meta.url), avant = kmParNumero((await import(FICHIER).catch(() => ({ AUTOROUTES: {} }))).AUTOROUTES);
  const c = await relever(), bilan = { lus: 0, deraille: 0 }, x = carte(c, bilan), km = f => Math.round(c.filter(f).reduce((s, y) => s + y.km, 0)), apres = kmParNumero(x), payant = Math.round(Object.values(apres).reduce((s, [, p]) => s + p, 0));
  const texte = `// Fichier généré par outils/autoroutes.mjs : ne pas modifier à la main. Relevé le ${new Date().toISOString().slice(0, 10)}.
// Autoroutes et voies express de France, un tracé par sens (polylignes au dix-millième de degré) : libres puis payantes, chacune à 130, à 110
// ou moins, inconnue. Sources : IGN, BD TOPO (Licence Ouverte 2.0) ; © contributeurs OpenStreetMap (ODbL), par le serveur Valhalla de FOSSGIS.
export const AUTOROUTES = ${JSON.stringify(x).replace(/\],"/g, '],\n"')};
`;
  await writeFile(FICHIER, texte);
  console.error(`${km(() => true)} km de chaussées, dont ${km(y => y.express)} de nationales et ${payant} payants ; ${Object.keys(x).length} numéros ; ${(100 * bilan.lus / km(y => !y.express)).toFixed(1)} % des km d'autoroute lus au serveur, ${Math.round(bilan.deraille)} km déraillés ; ${Math.round(texte.length / 1024)} Ko`);
  for (const ref of new Set([...Object.keys(avant), ...Object.keys(apres)])) {   // ce qui a changé depuis le fichier d'avant
    const a = avant[ref]?.[1] || 0, b = apres[ref]?.[1] || 0;
    if (Object.keys(avant).length && Math.abs(a - b) > 5) console.error(`${ref || 'sans numéro'} : ${a.toFixed(0)} → ${b.toFixed(0)} km payants`);
  }
}
