// Banc d'essai de la recherche : 20 trajets entre villes, avec le moteur de l'appli (recherche.js), hors navigateur.
// Ce que chaque étape rapporte, en euros et en pistes, pour décider sur des chiffres et non sur un seul trajet.
//
//   node outils/banc.mjs [--cache dossier] [--trajets 1-5,8] [--sans-reseau] [--json fichier]
//
// - Réponses gardées dans le dossier (outils/cache par défaut, jamais versionné) : le premier passage dure 3 à 5 minutes
//   par trajet (un départ par seconde au plus, une requête à la fois : règle du serveur public), les suivants quelques
//   secondes. Ne pas lancer pendant une autre recherche réelle.
// - Prix : véhicule par défaut, tickets de gare à gare d'après les manœuvres (sans lecture des tracés), sans double à 110,
//   ni sortie-rentrée, ni trafic, ni vent. Assez pour comparer des étapes entre elles, pas pour annoncer un prix.
// - Derrière un proxy : NODE_USE_ENV_PROXY=1.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { recherche } from '../recherche.js';
import { route, DELAI_VALHALLA } from '../routing.js';
import { petitesKm, cost, DEF, classer, detourAuto, sansJumeaux } from '../cost.js';
import { lireAires, attenteDe } from '../aires.js';
import * as AIRES from '../aires-data.js';
import { ouvragesTraverses } from '../ouvrages.js';
import { reseau, ticketsTrajet } from '../tickets.js';
import { GARES, TICKETS, BARRIERES, RAMPES, TRANSITS } from '../gares-data.js';
import { VILLES } from '../villes-data.js';
import { lireAutoroutes, attributs } from '../autoroutes.js';
import { AUTOROUTES } from '../autoroutes-data.js';

// Variés : longs et courts, à péage ou non, plaine et montagne, avec et sans autoroute directe.
const TRAJETS = [['Toulouse', 'Lyon'], ['Paris', 'Rouen'], ['Nantes', 'Strasbourg'], ['Lille', 'Marseille'], ['Bordeaux', 'Clermont-Ferrand'],
  ['Rennes', 'Paris'], ['Dijon', 'Nice'], ['Montpellier', 'Grenoble'], ['Brest', 'Bordeaux'], ['Metz', 'Dijon'],
  ['Limoges', 'Bourges'], ['Tours', 'Le Mans'], ['Pau', 'Perpignan'], ['Caen', 'Amiens'], ['Besançon', 'Annecy'],
  ['Reims', 'Orléans'], ['Valence', 'Gap'], ['Angers', 'Poitiers'], ['Nancy', 'Mulhouse'], ['Avignon', 'Toulon']];
const DETOURS = [10, 20, 30, 45, 60, 90, 120];

const args = process.argv.slice(2), opt = (nom, def) => { const i = args.indexOf(nom); return i < 0 ? def : args[i + 1]; };
const CACHE = opt('--cache', join(dirname(fileURLToPath(import.meta.url)), 'cache')), SANS_RESEAU = args.includes('--sans-reseau');
const numeros = opt('--trajets', `1-${TRAJETS.length}`).split(',').flatMap(x => { const [a, b = a] = x.split('-').map(Number); return Array.from({ length: b - a + 1 }, (_, i) => a + i); });
const lieu = nom => { const v = VILLES.find(x => x[0] === nom); if (!v) throw new Error(`ville inconnue : ${nom}`); return { lat: v[1], lon: v[2] }; };
const res = reseau(GARES, TICKETS, BARRIERES, RAMPES, TRANSITS), pause = ms => new Promise(r => setTimeout(r, ms));

// fetch avec cache sur disque et un départ par seconde au plus
let depart = 0, vraies = 0;
async function demander(url) {
  const f = join(CACHE, `${createHash('sha1').update(`GET ${url} `).digest('hex')}.json`);
  try { const { status, corps } = JSON.parse(await readFile(f, 'utf8')); return new Response(corps, { status }); } catch (e) { /* pas encore demandée */ }
  if (SANS_RESEAU) throw new Error('hors cache');
  await pause(Math.max(0, depart + DELAI_VALHALLA - Date.now()));
  depart = Date.now(); vraies++;
  const r = await fetch(url, { signal: AbortSignal.timeout(30000) }), corps = await r.text();
  if (r.status === 429) { console.error('  serveur saturé : dix secondes de pause'); depart += 10000; }
  // Un « pas de chemin » (400) est une vraie réponse, gardée aussi ; une panne ne l'est pas.
  if (r.status === 200 || r.status === 400) { await mkdir(CACHE, { recursive: true }); await writeFile(f, JSON.stringify({ url, status: r.status, type: 'application/json', corps })); }
  return new Response(corps, { status: r.status });
}

// La carte des autoroutes, lue par la recherche comme dans l'appli (app.js lirePeages, 3.98.0).
const carte = lireAutoroutes(AUTOROUTES), indices = l => (l || []).flatMap(h => Array.from({ length: h.i1 - h.i0 }, (_, k) => h.i0 + k));
const lire = r => (r.peages && r.peages.length ? attributs(r, [...indices(r.hw), ...indices(r.peages)], carte).at : []);
const lesAires = lireAires(AIRES), s = { ...DEF, carbu: 'SP95-E10', gabarit: 'compacte' };
const prix = r => {
  r.ouvrages ??= ouvragesTraverses(r, new Date());
  r.tickets ??= r.tollKm >= 1 ? ticketsTrajet(r, res, new Set(r.ouvrages.map(o => o.i))) : [];
  return cost(r, s).eur;
};
/** État après une étape : pistes, trajet recommandé au détour par défaut, meilleur prix à chaque détour. */
function photo(trouves) {
  const l = sansJumeaux(trouves, prix), items = l.map(r => ({ min: r.min, eur: prix(r), attente: attenteDe(r, lesAires), petites: petitesKm(r) })), t0 = Math.min(...items.map(x => x.min));
  const k = classer(items, detourAuto(t0)), c = items[k.choix];
  return { pistes: l.length, choix: { eur: c.eur, plus: c.min - t0 }, prix: DETOURS.map(d => Math.min(...items.filter(x => x.min - t0 <= d).map(x => x.eur))) };
}

const bilans = [];
for (const n of numeros) {
  const [de, a] = TRAJETS[n - 1], etats = {};
  let requetes = 0;
  const m = recherche(lieu(de), lieu(a), (...x) => { requetes++; return route(...x, demander); }, { lire });
  // Même ordre que l'appli (app.js run) : on recolle après chaque étape.
  const RECOLLE = ['tot', 'tot2', 'recollage', 'final'];
  for (const cle of ['itineraires', 'tot', 'combinaisons', 'tot2', 'etapes', 'recollage', 'exploration', 'final']) {
    for await (const x of RECOLLE.includes(cle) ? m.recollage() : m[cle]()) if (cle === 'itineraires' && x.n === 4 && !x.fini && m.trouves.length) etats.debut = { ...photo(m.trouves), requetes };
    if (!m.trouves.length) break;
    etats[cle] = { ...photo(m.trouves), requetes };
  }
  if (!etats.final) { console.log(`${n}. ${de} → ${a} : aucun trajet`); continue; }
  // `serveur` : ce que le serveur a donné tel quel ; `final` : avec les morceaux recollés (recoller.js).
  const e = etats, gain = DETOURS.map((_, i) => e.exploration.prix[i] - e.final.prix[i]), max = Math.max(...gain);
  bilans.push({ n, de, a, etats, gain: max, echecs: m.echecs });
  const c = x => `${x.choix.eur.toFixed(0)} € (+${x.choix.plus.toFixed(0)} min)`;
  console.log(`${n}. ${de} → ${a} : ${c(e.debut)} après 3 requêtes · ${c(e.etapes)} après ${e.etapes.requetes} · recollé ${c(e.recollage)} · exploré ${c(e.exploration)} après ${e.exploration.requetes} · recollé ${c(e.final)}`
    + ` | ${e.etapes.pistes} → ${e.recollage.pistes} → ${e.final.pistes} pistes | dernier recollage : ${max >= 0.5 ? `jusqu'à −${max.toFixed(0)} € (détour ${DETOURS[gain.indexOf(max)]} min)` : 'rien de mieux'}${m.echecs ? ` | ${m.echecs} échecs` : ''}`);
}
const N = bilans.length, nb = f => bilans.filter(f).length, moy = f => bilans.reduce((t, b) => t + f(b), 0) / N;
if (N) {
  // Le recommandé final est-il déjà là (à 1 € près) ? Prix du recommandé, en moyenne, à chaque étape.
  const ETAPES = [['debut', 'après 3 requêtes'], ['itineraires', 'après les six réglages'], ['tot', 'recollés aussitôt'], ['tot2', 'avec les trajets mixtes'], ['recollage', 'avec les villes étapes'], ['exploration', 'après l\'exploration'], ['final', 'dernier recollage']];
  console.log(`\nBilan sur ${N} trajets (${vraies} vraies requêtes, ${moy(b => b.etats.exploration.requetes).toFixed(0)} par trajet en moyenne)`);
  for (const [k, nom] of ETAPES) console.log(`  ${nom.padEnd(26)} ${moy(b => b.etats[k].choix.eur).toFixed(1)} € recommandés, ${moy(b => b.etats[k].pistes).toFixed(0)} pistes, choix final déjà là ${nb(b => Math.abs(b.etats[k].choix.eur - b.etats.final.choix.eur) < 1)}/${N}`);
}
if (opt('--json')) await writeFile(opt('--json'), JSON.stringify(bilans, null, 1));
