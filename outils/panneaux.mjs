// Fabrique panneaux-data.js : de quoi donner à une direction la couleur de son panneau (feuille de route, 3.61.0).
//   NODE_USE_ENV_PROXY=1 node outils/panneaux.mjs [tronçons.json]
// - Villes en vert (« pôles verts ») : arrêté du 16 avril 2025, JO du 3 mai 2025, en CSV sur data.gouv.fr (CC0).
// - Routes du réseau vert : BD TOPO de l'IGN (Licence Ouverte 2.0), attribut `itineraire_vert`, hors autoroutes. 400 000 tronçons :
//   un sur dix suffit (identifiants finissant par 7), soit 9 pages de 20 s. Puis un point tous les 5 km par numéro de route.
// `tronçons.json` : [[numéro, lat, lon], …] déjà téléchargés ; sinon, le téléchargement y est gardé (outils/cache/verts.json).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dkm } from '../mixtes.js';
import { simple } from '../etapes.js';

const JEU = 'https://www.data.gouv.fr/api/1/datasets/6ad218c00d6eb761081d34cf/', WFS = 'https://data.geopf.fr/wfs/ows', ICI = new URL('.', import.meta.url);
const PAS = 5;

const { resources } = await (await fetch(JEU)).json();
const csv = async debut => (await (await fetch(resources.find(r => simple(r.title).startsWith(debut)).url)).text()).trim().split(/\r?\n/).slice(1).map(l => l.split(',')[0].replace(/"/g, ''));
// Les aéroports et les quartiers (« ID2 … ») ne sont pas des villes ; « METZ|NANCY » en nomme deux.
const poles = [...new Set([...await csv('poles verts fr'), ...await csv('poles verts eu')].filter(n => !/^ID\d/.test(n)).flatMap(n => n.split('|')).map(simple))].sort();

async function troncons() {
  if (process.argv[2]) return JSON.parse(readFileSync(process.argv[2]));
  const out = [];
  for (let i = 0; ; i += 5000) {
    const q = new URLSearchParams({ SERVICE: 'WFS', VERSION: '2.0.0', REQUEST: 'GetFeature', TYPENAMES: 'BDTOPO_V3:troncon_de_route', COUNT: 5000, STARTINDEX: i, SORTBY: 'cleabs',
      SRSNAME: 'EPSG:4326', OUTPUTFORMAT: 'application/json', PROPERTYNAME: 'cleabs,cpx_numero,geometrie',
      CQL_FILTER: "itineraire_vert=true AND cpx_classement_administratif<>'Autoroute' AND cpx_numero IS NOT NULL AND cleabs LIKE '%7'" });
    const { features } = await (await fetch(`${WFS}?${q}`)).json();
    for (const { geometry: g, properties: p } of features) {
      const c = g.type === 'LineString' ? g.coordinates : g.coordinates[0], m = c[c.length >> 1];
      out.push([p.cpx_numero, +m[1].toFixed(4), +m[0].toFixed(4)]);
    }
    console.log(`${out.length} tronçons`);
    if (features.length < 5000) break;
  }
  mkdirSync(new URL('cache/', ICI), { recursive: true }); writeFileSync(new URL('cache/verts.json', ICI), JSON.stringify(out));
  return out;
}

const routes = new Map();
for (const [num, la, lo] of (await troncons()).sort((a, b) => a[1] - b[1] || a[2] - b[2])) {
  for (const n of num.toUpperCase().split('/')) {
    if (!/^[ND]\d/.test(n)) continue;
    const l = routes.get(n) || routes.set(n, []).get(n);
    if (l.every(p => dkm(p, [la, lo]) >= PAS)) l.push([la, lo]);
  }
}
const lignes = [...routes].sort((a, b) => a[0].localeCompare(b[0], 'fr', { numeric: true })).map(([n, l]) => `${n}:${l.map(p => p.map(x => Math.round(x * 100)).join(',')).join(',')}`);
writeFileSync(new URL('../panneaux-data.js', ICI), `// Fichier généré par outils/panneaux.mjs : ne pas modifier à la main.
// Couleur des panneaux de direction. Sources : arrêté du 16 avril 2025 (JO du 3 mai 2025), villes en vert, d'après data.gouv.fr (CC0) ;
// IGN, BD TOPO (Licence Ouverte 2.0), routes du réseau vert hors autoroutes.
/** Villes écrites en vert, sans accents ni majuscules (etapes.js simple). */
export const POLES = '${poles.join('|')}'.split('|');
/** Routes du réseau vert : numéro, puis un point tous les ${PAS} km (latitude, longitude, en centièmes de degré). */
export const VERTES = \`
${lignes.join('\n')}\`;
`);
console.log(`${poles.length} villes, ${lignes.length} routes, ${[...routes.values()].reduce((s, l) => s + l.length, 0)} points`);
