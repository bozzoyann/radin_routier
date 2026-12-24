// Moteur de recherche : dans quel ordre demander les morceaux de trajet au serveur, et comment les assembler. Sans DOM ni
// réseau (`demander` est fourni) : l'appli (app.js) et le banc d'essai (outils/banc.mjs) font exactement la même recherche.
// Testé sous Node (tests/recherche.test.js).
import { analyse, cost, decode, dedupe, memeTrajet, DEF } from './cost.js';
import { candidats, reglagesMixte, joindre } from './mixtes.js';
import { villesEtapes } from './villes.js';
import { PROFILES, RAPIDE, LIBRE, MODERE } from './routing.js';
import { planExploration, coutPlan, produit, assembler, cleMorceau } from './explore.js';
import { recoller, PAS_EUR } from './recoller.js';

/** Morceaux nouveaux entre deux recollages pendant l'exploration : assez souvent pour que le bon prix monte tôt, assez rarement pour ne
 *  pas charger le téléphone (cinq à sept fois sur un long trajet). */
const PAS_JET = 12;
/** Même point (départ ou arrivée) : un morceau qui en part ou y arrive a ses km de ville comptés comme tels. */
const memePoint = (p, q) => p.lat === q.lat && p.lon === q.lon;
const lieu = p => ({ lat: p[0], lon: p[1] });

/**
 * Une recherche de `a` à `b` ({lat, lon}). `demander(de, vers, réglage)` renvoie les trajets du serveur (le principal et
 * ses variantes) ou échoue. Les trajets analysés s'ajoutent à `trouves` ; chaque étape est un générateur, qui rend la
 * main avant chaque pas ({n, sur} : numéro du pas, nombre de pas) et une dernière fois à la fin ({fini: true}) : c'est
 * là que l'appelant affiche, lit les péages du trajet recommandé, ou s'arrête. `reglages()` : la voiture (cost.js DEF),
 * pour le recollage ; `pause()` : rend la main à l'écran entre deux lots de calcul ; `garder(trajet)` : vrai pour un trajet
 * recollé que l'appelant tient déjà (péages lus), remplacé seulement par sa version moins chère ; `choisi(trajet)` : à la
 * main, jamais remplacé.
 */
export function recherche(a, b, demander, { reglages, pause, garder = () => false, choisi = () => false } = {}) {
  const trouves = [], analyses = new Map(), recus = [];   // recus : réponses du serveur, tracé décodé (recoller.js)
  // Les trajets du serveur seuls, sans les recollés : la suite de la recherche se décide sur eux. Recoller tôt ne change
  // donc aucune des pistes demandées ensuite (3.45.0).
  const serveur = [];
  const m = { trouves, testes: 0, echecs: 0, maj: 0 };   // maj : compte les changements de `trouves`

  /** Trajets analysés d'un morceau (analysés une seule fois par recherche). */
  async function etudier(de, vers, prof) {
    const k = cleMorceau(de, vers, prof), su = !analyses.has(k) && dejaSu(de, vers, prof);
    if (su) analyses.set(k, su);
    if (!analyses.has(k)) analyses.set(k, (await demander(de, vers, prof)).map(t => {
      const r = analyse(t, { debut: memePoint(de, a), fin: memePoint(vers, b) });
      recus.push({ de, vers, trip: t, pts: r.pts });
      return r;
    }));
    return analyses.get(k);
  }
  /** Réponse connue d'avance (3.67.0) : au même réglage d'autoroute, moins tolérant au péage, une route qui n'en paie aucun reste la
   *  meilleure (les autres ne font que renchérir). Vérifié sur 27 réponses du banc : mêmes routes, variantes comprises. */
  function dejaSu(de, vers, { auto }) {
    if (auto.shortest) return null;
    const connu = PROFILES.find(({ auto: o }) => !o.shortest && o.use_highways === auto.use_highways && o.use_tolls > auto.use_tolls
      && (analyses.get(cleMorceau(de, vers, { auto: o })) || [{ tollKm: 1 }]).every(r => (r.toll0 ?? r.tollKm) === 0));
    return connu ? analyses.get(cleMorceau(de, vers, connu)) : null;
  }
  /** Ajoute les enchaînements des variantes de chaque morceau. Un doublon est reconnu sur les sommes, avant l'assemblage
   *  (copier des milliers de points pour rien prenait l'essentiel du temps). `colle` : trajet recollé, pas du serveur. */
  function ajouter(listes, assemble, colle = false) {
    for (const parts of produit(listes)) {
      m.testes++;
      const somme = f => parts.reduce((t, r) => t + f(r), 0);
      // Les valeurs de départ (min0, toll0) : un trajet repris du premier jet porte peut-être déjà son temps avec trafic (3.46.1).
      const s = { km: somme(r => r.km), min: somme(r => r.min0 ?? r.min), tollKm: somme(r => r.toll0 ?? r.tollKm) };
      const ou = [trouves, ...(colle ? [] : [serveur])].filter(l => !l.some(o => memeTrajet(o, s)));
      if (!ou.length) continue;
      const r = assemble(parts);
      for (const l of ou) l.push(r);
      if (ou.includes(trouves)) m.maj++;
    }
  }
  /** Déroule des pas l'un après l'autre ; un pas raté n'empêche pas les autres. */
  async function* derouler(pas) {
    for (const [k, faire] of pas.entries()) {
      yield { n: k + 1, sur: pas.length };
      try { await faire(); } catch (err) { m.echecs++; }
    }
    yield { n: pas.length, sur: pas.length, fini: true };
  }

  /** 1. Dix réglages contrastés sur le trajet complet. Deux échecs d'affilée sans aucun trajet : inutile d'insister. */
  m.itineraires = async function* () {
    for await (const x of derouler(PROFILES.map(p => async () => ajouter([await etudier(a, b, p)], ([r]) => r)))) {
      yield x;
      if (!trouves.length && m.echecs >= 2) return;
    }
  };

  /** 2. Trajets mixtes, là où un trajet sans autoroute rejoint (ou quitte) un trajet par autoroute. */
  m.combinaisons = () => derouler(candidats(dedupe(serveur)).map(c => async () => {
    const P = lieu(c.p), [r1, r2] = reglagesMixte(c.sens, RAPIDE, LIBRE);
    ajouter([await etudier(a, P, r1), await etudier(P, b, r2)], ([x, y]) => joindre(x, y, c));
  }));

  /** 3. Trajet coupé à une grande ville traversée : sur un morceau plus court, le serveur propose des variantes qu'il
   *  ignore sur le trajet complet. */
  m.etapes = () => derouler(villesEtapes(dedupe(serveur)).map(v => async () => {
    const V = { lat: v.lat, lon: v.lon };
    const debuts = [...await etudier(a, V, RAPIDE), ...await etudier(a, V, MODERE)];
    ajouter([debuts, await etudier(V, b, RAPIDE)], ([x, y]) => joindre(x, y, { texte: `Variante jusqu'à ${v.nom}, puis le plus rapide` }));
  }));

  /** Recollage (3.36.0) : les meilleurs enchaînements de tous les morceaux reçus, sans une requête de plus (recoller.js).
   *  Après chaque étape (3.45.0 ; avant, seulement autour de l'exploration) : le bon prix arrive dès les dix réglages.
   *  `provisoire` : un premier jet, avec peu de morceaux. Le recollage suivant le refait en entier : sinon un trajet du
   *  premier jet bloquerait sa version améliorée, à 1 % près (memeTrajet ; jusqu'à 2 € perdus au banc). */
  let colles = 0, jetA = 0;   // jetA : morceaux connus au dernier jet
  m.recollage = (provisoire = false) => derouler([async () => {
    jetA = analyses.size;
    if (recus.length === colles) {   // rien de neuf : le dernier jet reste, et devient définitif s'il le faut
      if (!provisoire) for (const r of trouves) if (r.provisoire) r.provisoire = false;
      return;
    }
    const neufs = await recoller(recus, a, b, { couts: reglages && reglages(), pause });
    colles = recus.length;
    const jet = trouves.filter(r => r.provisoire), partis = jet.filter(r => !garder(r) && !choisi(r));
    if (partis.length) {
      m.maj++;
      trouves.splice(0, trouves.length, ...trouves.filter(r => !partis.includes(r)));
      for (const r of serveur) if (!trouves.some(o => memeTrajet(o, r))) trouves.push(r);   // celui qu'un premier jet cachait
    }
    // Un trajet tenu par l'appli (péages déjà lus) ne bloque pas non plus sa version améliorée (3.46.1) : moins chère, elle
    // prend sa place, les deux estimés tels que reçus (`brut`). Un trajet choisi à la main, lui, ne bouge pas.
    const tenus = jet.filter(r => !partis.includes(r));
    for (const r of tenus) r.provisoire = provisoire;
    const s = { ...DEF, ...(reglages && reglages()) }, estime = r => cost(r.brut || r, s).eur;
    for (const r of neufs) {
      const i = tenus.findIndex(o => !choisi(o) && memeTrajet(o, r) && estime(r) < estime(o) - PAS_EUR);
      if (i >= 0) { trouves.splice(trouves.indexOf(tenus[i]), 1); tenus.splice(i, 1); m.maj++; }
      const x = partis.find(o => memeTrajet(o, r, 1e-9)) || r;   // retrouvé tel quel : le même objet, son numéro ne bouge pas
      x.provisoire = provisoire; x.brut ??= { ...x };
      ajouter([[x]], ([y]) => y, true);
    }
  }]);

  /** Plan de l'exploration, calculé une fois, à partir des trajets du serveur trouvés jusque-là. */
  let plan = null;
  m.plan = () => (plan ??= planExploration(serveur, a, b));
  /** Requêtes que l'exploration fera encore (`connus` : morceaux déjà demandés). */
  m.cout = connus => coutPlan(m.plan(), connus);

  /** 4. Exploration : entrées et sorties d'autoroute, doubles bascules, villes étapes des deux côtés (explore.js). */
  m.exploration = () => derouler(m.plan().map(comb => async () => {
    const listes = [];
    for (const x of comb.morceaux) listes.push(await etudier(...x));
    ajouter(listes, parts => assembler(parts, comb));
    // Un premier jet de temps en temps (3.67.0) : le bon prix sortait souvent du tout dernier recollage.
    if (analyses.size - jetA >= PAS_JET) for await (const _ of m.recollage(true)) ;
  }));
  return m;
}

/** Part de chaque temps dans la barre d'avancement, selon le nombre de requêtes : recherche, exploration, trafic. */
export const POIDS = { rech: 4, expl: 6, tt: 2 };
/** Avancement d'ensemble, de 0 à 100 (3.37.0) : une seule barre pour toute la course. Avant, elle repartait de zéro à
 *  chaque temps, et la fin du premier passait pour la fin. `temps` : ceux de la course, dans l'ordre ; `fait` : part (0 à 1)
 *  de celui en cours ; `avant` : le dernier avancement montré, jamais dépassé en arrière. */
export function avancement(temps, encours, fait, avant = 0) {
  const somme = l => l.reduce((s, k) => s + POIDS[k], 0), i = temps.indexOf(encours);
  if (i < 0) return avant;
  return Math.max(avant, Math.round(100 * (somme(temps.slice(0, i)) + POIDS[encours] * Math.min(1, Math.max(0, fait))) / somme(temps)));
}
