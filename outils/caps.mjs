// Fabrique caps-data.js : les villes que les panneaux de chaque autoroute annoncent, les plus citées d'abord (feuille de route, 3.67.3).
//   node outils/caps.mjs [dossier]
// Lit les réponses gardées en cache (outils/cache par défaut : passer d'abord outils/banc.mjs), sans rien demander au serveur.
// - Un panneau compte une fois par endroit. Une bretelle nomme souvent les deux sens (« Paris, Bordeaux ») : on ne garde que les
//   villes dont on s'approche franchement sur les 20 km qui suivent.
// - En France seulement (à moins de FRANCE_KM d'une ville de la liste) : l'A5 italienne n'annonce pas Troyes.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { troncons, decode } from '../cost.js';
import { dkm } from '../mixtes.js';
import { simple, direction, enFrance } from '../etapes.js';
import { VILLES } from '../villes-data.js';

const ICI = new URL('.', import.meta.url), dossier = process.argv[2] ? new URL(`file://${process.argv[2].replace(/\/?$/, '/')}`) : new URL('cache/', ICI), PAR_ROUTE = 8;
const ville = new Map();
for (const v of VILLES) if (!(ville.get(simple(v[0]))?.[3] >= v[3])) ville.set(simple(v[0]), v);

const caps = new Map(), vus = new Set();
let lues = 0;
for (const f of readdirSync(dossier)) {
  if (!f.endsWith('.json')) continue;
  let trips;
  try { const { corps } = JSON.parse(readFileSync(new URL(f, dossier), 'utf8')), r = JSON.parse(corps); trips = [r.trip, ...(r.alternates || []).map(a => a.trip)]; } catch { continue; }   // pas une réponse d'itinéraire
  for (const leg of trips.flatMap(t => t?.legs || [])) {
    if (!leg.maneuvers || !leg.shape) continue;
    lues++;
    const pts = decode(leg.shape);
    for (const t of troncons(leg.maneuvers)) {
      if (!t.auto || !t.vers || !/^A\d/.test(t.ref || '') || !enFrance(pts[t.i0])) continue;
      const avance = (i, km) => { for (let d = 0; i < t.i1 && d < km; i++) d += dkm(pts[i], pts[i + 1]); return i; };
      const p = pts[avance(t.i0, t.vu || 0)], q = pts[avance(t.i0, (t.vu || 0) + 20)], d = dkm(p, q), cle = `${t.ref} ${p.map(x => x.toFixed(3))} ${t.vers}`;
      if (d < 3 || vus.has(cle)) continue;
      vus.add(cle);
      const c = caps.get(t.ref) || caps.set(t.ref, {}).get(t.ref);
      for (const n of new Set(t.vers.split(' | ').map(direction).filter(Boolean).flatMap(x => x.split(', ')).map(simple))) {
        const v = ville.get(n); if (v && dkm([v[1], v[2]], q) < dkm([v[1], v[2]], p) - 0.2 * d) c[v[0]] = (c[v[0]] || 0) + 1;
      }
    }
  }
}
const lignes = [...caps].filter(([, c]) => Object.keys(c).length).sort((a, b) => a[0].localeCompare(b[0], 'fr', { numeric: true }))
  .map(([ref, c]) => `${ref}:${Object.entries(c).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr')).slice(0, PAR_ROUTE).map(([n, k]) => `${n} ${k}`).join(',')}`);
writeFileSync(new URL('../caps-data.js', ICI), `// Fichier généré par outils/caps.mjs : ne pas modifier à la main.
// Source : © contributeurs OpenStreetMap (ODbL), panneaux des autoroutes dans les réponses d'itinéraires gardées par les outils.
/** Par autoroute, les villes que ses panneaux annoncent, tous sens mêlés, et combien d'entre eux les nomment. */
export const CAPS = \`
${lignes.join('\n')}\`;
`);
console.log(`${lues} trajets lus, ${vus.size} panneaux, ${lignes.length} autoroutes`);
