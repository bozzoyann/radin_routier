// Contrôle des tickets de gare à gare sur de grands axes (3.0.0), à relancer après chaque mise à jour des grilles
// (docs/MAINTENANCE.md, section 1 bis) ou de tickets.js. Pour chaque axe : le plus rapide (serveur Valhalla public),
// ses péages exacts (trace_attributes), puis la chaîne des tickets (tickets.js) : km payants, km au prix du ticket,
// tickets et prix, écart au prix de référence publié par la presse quand il y en a un.
//
//   NODE_USE_ENV_PROXY=1 node outils/axes.mjs                 (tous les axes ; NODE_USE_ENV_PROXY derrière un proxy)
//   node outils/axes.mjs Paris-Lyon,Lyon-Marseille --coupes   (quelques axes ; --coupes : ticket coupé, détours vérifiés)
//
// Environ 4 requêtes par axe (6 de plus par axe avec --coupes), 1,1 s entre deux : 1 à 2 minutes en tout.
// Ce qu'on attend (tarifs 2026) : le prix de référence au centime ; un seul ticket de bout en bout sur Paris-Lyon et
// Narbonne-Lyon (la barrière de la bretelle de l'A38 et celles de l'A709 à Montpellier ne sont pas sur le chemin) ;
// Paris-Rouen et Marseille-Nice au tarif au km (pas de grille Sanef ; sur l'A8, barrières à prix fixe du système ouvert,
// absentes des fichiers VINCI, qui ne couvrent que les tronçons fermés d'Escota).
import { GARES, TICKETS, BARRIERES } from '../gares-data.js';
import { TARIFS_ANNEE } from '../peages-data.js';
import * as T from '../tickets.js';
import * as C from '../cost.js';
import * as R from '../routing.js';

const VILLES = {
  Paris: [48.8566, 2.3522], Lyon: [45.7578, 4.832], Marseille: [43.2965, 5.3698], Bordeaux: [44.8378, -0.5792],
  Montpellier: [43.6108, 3.8767], Perpignan: [42.6887, 2.8948], Narbonne: [43.1843, 3.0042], Nice: [43.7102, 7.262],
  Nantes: [47.2184, -1.5536], Grenoble: [45.1885, 5.7245], Clermont: [45.7772, 3.087], Rouen: [49.4432, 1.0999],
};
// Prix d'un ticket classe 1 publiés par la presse (tarifs au 1er février 2026). Après une mise à jour : quelques % de plus.
const REFERENCES = { 2026: { 'Paris-Lyon': 41.30, 'Lyon-Marseille': 28.10, 'Paris-Bordeaux': 60.90 } };
const AXES = 'Paris-Lyon,Lyon-Marseille,Paris-Bordeaux,Lyon-Montpellier,Narbonne-Lyon,Montpellier-Perpignan,Paris-Clermont,Lyon-Grenoble,Nantes-Paris,Bordeaux-Narbonne,Paris-Rouen,Marseille-Nice';

const args = process.argv.slice(2), coupes = args.includes('--coupes');
const axes = (args.find(a => !a.startsWith('--')) || AXES).split(',');
const ref = REFERENCES[TARIFS_ANNEE] || REFERENCES[Math.max(...Object.keys(REFERENCES).map(Number))];
const res = T.reseau(GARES, TICKETS, BARRIERES);
const sleep = ms => new Promise(f => setTimeout(f, ms));
let requetes = 0, dernier = 0;
async function demande(url, opts) {
  await sleep(Math.max(0, dernier + 1100 - Date.now()));   // serveur public : au moins une seconde entre deux requêtes
  dernier = Date.now(); requetes++;
  const rep = await fetch(url, opts);
  return rep.json();
}
const euros = x => x.toFixed(2).replace('.', ','), dec = x => String(x).replace('.', ',');

let total = 0, couverts = 0;
for (const axe of axes) {
  const [a, b] = axe.split('-').map(n => VILLES[n]);
  if (!a || !b) { console.log(`${axe} : ville inconnue (${Object.keys(VILLES).join(', ')})`); continue; }
  const d = await demande(R.routeUrl({ lat: a[0], lon: a[1] }, { lat: b[0], lon: b[1] }, R.RAPIDE));
  if (!d.trip) { console.log(`${axe} : pas de trajet (${d.error || 'serveur'})`); continue; }
  const r = C.analyse(d.trip);
  const segs = new Map(), cle = (pts, i) => `${pts[i]}>${pts[i + 1]}`;
  for (const [x, y] of C.decoupe(r.pts)) {
    const bout = r.pts.slice(x, y + 1);
    const t = await demande(R.VALHALLA_TRACE, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: R.traceCorps(C.encode(bout)) });
    C.segmentsTrace(t, bout).forEach((s, i) => segs.set(cle(bout, i), s));
  }
  Object.assign(r, C.peagesExacts(r, i => segs.get(cle(r.pts, i))));
  if (r.tollKm < 1) { console.log(`${axe.padEnd(22)} sans péage`); continue; }
  const tickets = T.ticketsTrajet(r, res);
  const km = tickets.reduce((s, x) => s + x.troncons.reduce((u, k) => u + r.peages[k].km, 0), 0);
  const prix = tickets.reduce((s, x) => s + x.p1, 0);
  total += r.tollKm; couverts += km;
  const ecart = ref[axe] && prix ? ` · référence ${euros(ref[axe])} € (${prix >= ref[axe] ? '+' : ''}${dec((100 * (prix / ref[axe] - 1)).toFixed(1))} %)` : '';
  console.log(`${axe.padEnd(22)} ${String(Math.round(r.tollKm)).padStart(4)} km payants, ${String(Math.round(km)).padStart(4)} au ticket · ${prix ? `${euros(prix)} €` : 'tarif au km'}${ecart}`);
  for (const t of tickets) console.log(`      ${t.billets.map(([de, vers, p1]) => `${de} → ${vers} ${euros(p1)} €`).join(' + ')}`);
  if (!coupes || !tickets.length) continue;
  // Ticket coupé : comme l'appli (app.js couperTickets), les échangeurs retenus sont vérifiés par deux requêtes chacun.
  r.tickets = tickets;
  const sc = T.coupesTrajet(r, res), detours = new Map();
  let options = [];
  for (let tour = 0; tour < 8; tour++) {
    const ch = T.choisirCoupes(sc, res, c => detours.get(c));   // seuil de radinerie par défaut
    options = ch.options;
    if (!ch.aVerifier.length) break;
    for (const c of ch.aVerifier) {
      const s = sc.find(x => x.options.some(o => o.coupes.includes(c)));
      const i0 = r.peages[s.troncons[0]].i0, i1 = Math.min(r.peages[s.troncons.at(-1)].i1, r.pts.length - 1);
      let meilleur = null;
      for (const q of c.pos.slice(0, 2)) {
        const [P, Q] = T.appuis(r.pts, q.seg, i0, i1);
        const direct = await demande(R.lieuxUrl([P, Q]));
        const boucle = await demande(R.lieuxUrl([P, { lat: q.p[0], lon: q.p[1], type: 'through', search_filter: { exclude_toll: true } }, Q]));
        const x = direct.trip && boucle.trip && T.lireBoucle(boucle.trip, direct.trip, q.p);
        if (x && (!meilleur || x.min < meilleur.min)) meilleur = x;
      }
      detours.set(c.cle, meilleur);
    }
  }
  if (!options.length) console.log('      ticket coupé : rien de rentable');
  for (const o of options) console.log(`      ticket coupé ×${o.n} : −${euros(o.gain)} € pour +${dec(o.min)} min · ${o.gares.map(g => `${g.nom} (détour ${dec(g.min)} min)`).join(' + ')}`);
}
console.log(`Total : ${Math.round(total)} km payants, ${Math.round(couverts)} au ticket (${Math.round(100 * couverts / Math.max(1, total))} %) · tarifs ${TARIFS_ANNEE} · ${requetes} requêtes`);
