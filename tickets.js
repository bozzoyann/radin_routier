// Prix réel du péage (2.18.0) : tickets de gare à gare, d'après les grilles officielles (gares-data.js, généré par
// outils/gares.mjs : APRR, AREA, ASF, Escota, Cofiroute ; Sanef et SAPN depuis la 3.6.0 ; A65, ATMB, A28 et A88 d'après
// l'arrêté tarifaire du Journal officiel, 3.8.0, 3.10.0 et 3.11.0). Le tarif médian au km
// (peages-data.js) reste pour le reste (gare introuvable). Fonctions pures, testées sous Node (tests/tickets.test.js).
import { dkm, dSegment } from './mixtes.js';
import { decode, MIN_PAR_EURO } from './cost.js';

export const RAYON_PASSE = 0.25;   // km : gare traversée par le tracé (à cette distance au plus)
export const BOUT_KM = 2;          // km : gare d'entrée au plus à cette distance du début du tronçon payant
export const RESTE_KM = 30;        // km : route payante tolérée avant une barrière d'entrée
// km : route payante tolérée après la dernière barrière payée (3.12.2 : de Saint-Christophe, sur l'A28, à Tours, la
// carte marque 36 km payants, déjà compris dans le prix de la barrière)
export const APRES_BARRIERE_KM = 40;
export const BOUT_LOIN = 8;        // km : à défaut, une gare d'entrée ou de sortie jusqu'à cette distance du bout (3.0.0)
export const PRIX_KM = [0.03, 0.5]; // €/km (classe 1) : un ticket hors de ces bornes sur sa suite est rejeté (3.0.0)
export const PRIX_FIXE = 3;       // € : en plus de la borne haute (une barrière d'agglomération coûte vite 2 à 3 € pour peu de km)
export const JONCTION_KM = 1;     // km : route gratuite entre deux tronçons payants qui ne coupe pas le ticket (bretelle, 3.4.0)
export const MARGE_BARRIERE = 2;  // km : barrière pleine voie juste avant ou après un bout du tronçon payant (3.4.0)
export const MARGE_ECHANGEUR = 1; // km : échangeur traversé juste avant ou après un bout, en dernier recours (3.4.4)
export const RAYON_BARRIERE = 0.15; // km : barrière à prix fixe franchie (3.5.1 : la bretelle de Monaco passe à 220 m de celle de La Turbie)
export const RAYON_RAMPE = 0.005;  // km : cabine d'une bretelle à péage franchie (un point de la route : 3.13.0, à 20 m, Paris → Bordeaux payait la bretelle de Chambray, le long de l'A10)
export const VOISINE_KM = 1;       // km : bretelle ignorée à côté d'une gare des billets (une seule des deux places se paie)
export const MEME_PLACE_KM = 0.05; // km : bretelle sur la place même d'une barrière (cabines communes, 3.14.0)
export const RAMPE_KM = 3;         // km : bretelle comptée dans les 3 premiers ou derniers km d'une suite payante (ou 2 km au-delà)

/** Réseau prêt à l'emploi : gares (positions), prix d'un couple, dans un sens ou dans l'autre, et prix fixe d'une
 *  barrière de système ouvert (BARRIERES, 3.5.0), bretelles à péage (RAMPES, 3.13.0 : [nom, p1, p2, lat, lon…]) et
 *  points de péage en flux libre (TRANSITS, 3.23.0 : [nom, portique ouest, portique est, p1, p2]). */
export function reseau(GARES, TICKETS, BARRIERES = [], RAMPES = [], TRANSITS = []) {
  const gares = GARES.map(([nom, a, ...p], i) => {
    const pos = [];
    for (let k = 0; k < p.length; k += 3) pos.push({ i, p: [p[k], p[k + 1]], type: p[k + 2] });
    return { nom, a, pos };
  });
  const N = gares.length, tab = new Map();
  TICKETS.forEach((t, i) => { for (let k = 0; k < t.length; k += 3) tab.set(i * N + t[k], [t[k + 1] / 10, t[k + 2] / 10]); });
  const prix = (i, j) => tab.get(i * N + j) || tab.get(j * N + i) || null;
  const fixes = new Map(BARRIERES.map(([i, p1, p2]) => [i, [p1 / 10, p2 / 10]]));
  const aussi = new Set(BARRIERES.filter(b => b[3]).map(b => b[0]));
  const rampes = RAMPES.map(([nom, p1, p2, ...c]) => {
    const cab = [];
    for (let k = 0; k < c.length; k += 2) cab.push([c[k], c[k + 1]]);
    return { nom, t: [p1 / 10, p2 / 10], cab };
  });
  const transits = TRANSITS.map(([nom, o, e, p1, p2]) => ({ nom, o: gares[o].nom, e: gares[e].nom, t: [p1 / 10, p2 / 10] }));
  return { gares, positions: gares.flatMap(g => g.pos), prix, fixe: i => fixes.get(i) || null, aussiTicket: i => aussi.has(i), rampes, transits };
}

/**
 * Bretelles à péage franchies au début ou à la fin d'une suite payante (3.13.0) : le tracé passe sur une de leurs
 * cabines (RAYON_RAMPE), entre MARGE_BARRIERE km avant le premier point payant et RAMPE_KM km après, ou de même à la
 * fin (la carte ne marque pas toujours la bretelle payante). Bretelle sur la place même d'une barrière à prix fixe
 * payée (MEME_PLACE_KM, 3.14.0 : Thenon Est, 4,60 €, sur la place de la barrière de Thenon, 8,60 €) : le trajet entre ou
 * sort là, la bretelle remplace la barrière. Sinon, sur un réseau ouvert, la bretelle fait payer ceux qui ne passent
 * pas la barrière : aucune bretelle quand la suite paie déjà une barrière à prix fixe (Cagnes Est puis Saint-Isidore).
 * Une bretelle déjà dans les billets (gare de la grille au même nom) n'est pas comptée deux fois, ni une bretelle à moins
 * de VOISINE_KM d'une gare des billets (Capbreton à côté de la barrière de Bénesse, Gerzat sur la place de Clermont : le
 * tracé franchit les deux, une seule se paie). Renvoie [[nom, nom, p1, p2]] à ajouter, et `remplace` : barrière → billet.
 */
function rampesSuite(pts, i0, i1, res, billets = []) {
  const out = [];
  out.remplace = new Map();
  if (!res.rampes?.length) return out;
  const vus = new Set(billets.flatMap(b => [b[0], b[1]])), fen = [];
  const pos = n => (res.gares.find(g => g.nom === n)?.pos || []);
  const fixes = billets.filter(([de, a]) => de === a && pos(de).some(q => res.fixe(q.i))).map(([de]) => de);
  const pousse = (de, sens, avant, apres) => {   // indices des segments autour d'un bout
    let a = de, b = de;
    for (let d = 0; a > 0 && d < (sens > 0 ? avant : apres); a--) d += dkm(pts[a - 1], pts[a]);
    for (let d = 0; b < pts.length - 1 && d < (sens > 0 ? apres : avant); b++) d += dkm(pts[b], pts[b + 1]);
    fen.push([a, b]);
  };
  pousse(i0, 1, MARGE_BARRIERE, RAMPE_KM);
  pousse(i1, -1, MARGE_BARRIERE, RAMPE_KM);
  const passees = res.rampes.filter(r => !vus.has(r.nom) && r.cab.some(c => fen.some(([a, b]) => {
    for (let i = a; i < b; i++) if (dSegment(c, pts[i], pts[i + 1]) <= RAYON_RAMPE) return true;
    return false;
  })));
  for (const r of passees) {
    const f = fixes.find(n => !out.remplace.has(n) && pos(n).some(q => r.cab.some(c => dkm(c, q.p) < MEME_PLACE_KM)));
    if (f) { out.remplace.set(f, [r.nom, r.nom, ...r.t]); vus.add(r.nom); }
  }
  if (fixes.some(n => !out.remplace.has(n))) return out;
  const payees = [...vus].flatMap(n => pos(n)).map(q => q.p);
  for (const r of passees) {
    if (vus.has(r.nom) || r.cab.some(c => payees.some(p => dkm(c, p) < VOISINE_KM))) continue;
    out.push([r.nom, r.nom, ...r.t]); vus.add(r.nom);
  }
  return out;
}

/** Tronçons payants qui se suivent (l'un commence où l'autre finit) : un seul trajet sur le réseau payant. Avec le
 *  tracé `pts`, une route gratuite de JONCTION_KM au plus entre deux tronçons ne coupe pas la suite (3.4.0 : la bretelle
 *  de l'A28 à l'A11 au nord du Mans, gratuite sur la carte, coupait en deux un ticket vendu d'un bout à l'autre). Les
 *  tronçons d'un ouvrage (pont, tunnel : prix fixe) coupent la suite. Renvoie [[k, …] indices dans r.peages]. */
export function suites(peages, exclus = new Set(), pts = null) {
  const out = [];
  let cur = null;
  const proche = (a, b) => {
    if (a >= b) return true;
    if (!pts) return false;
    let d = 0;
    for (let i = a; i < b && d <= JONCTION_KM; i++) d += dkm(pts[i], pts[i + 1]);
    return d <= JONCTION_KM;
  };
  peages.forEach((t, k) => {
    if (exclus.has(k)) { cur = null; return; }
    if (cur && proche(peages[cur.at(-1)].i1, t.i0)) cur.push(k);
    else out.push(cur = [k]);
  });
  return out;
}

/** Position d'un point le long du tracé (entre i0 et i1) : [distance au tracé en km, indice du segment le plus proche]. */
function projete(pts, i0, i1, p) {
  let best = [Infinity, i0];
  for (let i = i0; i < i1; i++) {
    const d = dSegment(p, pts[i], pts[i + 1]);
    if (d < best[0]) best = [d, i];
  }
  return best;
}

/** Distance parcourue depuis i0, point par point, et gares à moins de `rayon` km du morceau de tracé [i0, i1], dans
 *  l'ordre : {L, proches: [{i, p, type, d (km du tracé), km (le long du morceau), seg (indice du segment)}]}. Une
 *  barrière pleine voie jusqu'à MARGE_BARRIERE km avant ou après le morceau compte aussi (km négatif, ou au-delà de L) :
 *  la carte arrête parfois le péage un peu avant la barrière (3.4.0 : 1 km avant celle de La Gravelle, sur l'A81).
 *  Un échangeur traversé (RAYON_PASSE) jusqu'à MARGE_ECHANGEUR km d'un bout est gardé, marqué `hors` : bornes ne le
 *  prend qu'en dernier recours (3.4.4 : la carte arrête le péage 600 m avant la gare de Thennelières, à Troyes). */
function garesProches(pts, i0, i1, res, rayon) {
  let j0 = i0, j1 = i1;
  for (let d = 0; j0 > 0 && d < MARGE_BARRIERE; j0--) d += dkm(pts[j0 - 1], pts[j0]);
  for (let d = 0; j1 < pts.length - 1 && d < MARGE_BARRIERE; j1++) d += dkm(pts[j1], pts[j1 + 1]);
  const cum = [0];
  let s = Infinity, n = -Infinity, w = Infinity, e = -Infinity;
  for (let i = j0; i <= j1; i++) {
    const [la, lo] = pts[i];
    s = Math.min(s, la); n = Math.max(n, la); w = Math.min(w, lo); e = Math.max(e, lo);
    if (i > j0) cum.push(cum.at(-1) + dkm(pts[i - 1], pts[i]));
  }
  const o = cum[i0 - j0], m = rayon / 111 + 0.002, proches = [];   // boîte élargie du rayon (en degrés, large en longitude)
  for (const q of res.positions) {
    if (!(q.p[0] > s - m && q.p[0] < n + m && q.p[1] > w - m * 1.5 && q.p[1] < e + m * 1.5)) continue;
    // Sur le morceau d'abord (une gare d'entrée tombe souvent juste avant le premier point payant) ; hors du morceau,
    // seule une barrière compte (un échangeur voisin d'un bout n'est pas l'entrée).
    let [d, i] = projete(pts, i0, i1, q.p), km = null;
    if (d > rayon && (j0 < i0 || j1 > i1)) {
      const [d2, i2] = projete(pts, j0, j1, q.p);
      if (q.type === 'B') [d, i] = [d2, i2];
      else if (d2 <= RAYON_PASSE) {   // échangeur : position exacte le long du segment, à MARGE_ECHANGEUR km au plus d'un bout
        const k = cum[i2 - j0] - o + Math.sqrt(Math.max(0, dkm(pts[i2], q.p) ** 2 - d2 ** 2)), L = cum[i1 - j0] - o;
        if (k < 0 ? -k <= MARGE_ECHANGEUR : k > L && k - L <= MARGE_ECHANGEUR) [d, i, km] = [d2, i2, k];
      }
    }
    // Point de bretelle (type « R », 3.15.0 : Gondreville, deux prix sur une même place) : franchi à RAYON_RAMPE au plus.
    if (d <= rayon && !(q.type === 'R' && d > RAYON_RAMPE)) proches.push({ ...q, d, km: km ?? cum[i - j0] - o, seg: i, ...(km !== null && { hors: true }) });
  }
  proches.sort((a, b) => a.km - b.km);
  return { L: cum[i1 - j0] - o, proches };
}

/** Gares traversées (à `rayon` km au plus), une fois chacune, dans l'ordre. */
function traversees(proches, rayon) {
  const vus = new Set();
  return proches.filter(q => q.d <= rayon && !vus.has(q.i) && vus.add(q.i));
}

/**
 * Entrée et sortie d'une suite, parmi les gares proches du tracé (dans l'ordre) : l'entrée est une gare au début du
 * tronçon payant (à `bout` km au plus), sinon la première barrière traversée à `reste` km au plus (avant elle, la
 * route peut être gratuite) ; la sortie, de même, à la fin. Aux bouts, une gare compte jusqu'à 2 × rayon du tracé
 * (la position du référentiel est parfois décalée) ; à défaut, une gare jusqu'à BOUT_LOIN km du bout (la carte marque
 * parfois l'autoroute payante quelques km au-delà de la dernière gare). Un échangeur frôlé plus loin d'un bout n'est
 * ni une entrée ni une sortie (3.0.0 : sur un long trajet par l'A7, un échangeur frôlé avant la barrière d'entrée
 * faisait perdre le prix réel de tout le trajet). Renvoie {u (gares traversées), E, S} ou null.
 */
function bornes(proches, L, { rayon = RAYON_PASSE, bout = BOUT_KM, reste = RESTE_KM, apres = APRES_BARRIERE_KM, loin = BOUT_LOIN } = {}, res = null) {
  const dans = proches.filter(q => !q.hors), hors = proches.filter(q => q.hors);
  // uB : barrières traversées, par leur position de barrière (3.12.1 : la gare de Saint-Quentin-Fallavier, sur l'A43,
  // a une position d'échangeur et une de barrière ; d'Annecy vers Lyon, le tracé passe d'abord par la première, et
  // traversees ne gardait qu'elle : pas de sortie, 120 km au tarif au km).
  // Barrière à prix fixe (sans ticket) : borne seulement si elle est franchie (3.15.0 : Souppes → Orléans entre à
  // l'échangeur de Dordives, à 470 m de la barrière du Val-de-Loing, et la prenait pour entrée : aucun prix).
  const pres = dans.filter(q => q.d <= 2 * rayon && !(q.d > RAYON_BARRIERE && res?.fixe?.(q.i)));
  const u = traversees(dans, rayon), uB = traversees(dans.filter(q => q.type === 'B'), rayon);
  // Points de bretelle (type « R », 3.15.0) franchis : aussi sûrs qu'une barrière, entrée ou sortie à `reste` km du bout
  // (Souppes → Orléans : l'A77 est marquée payante 15 km avant la place de Gondreville) ; jamais payés au milieu.
  const uBR = [...uB, ...traversees(dans.filter(q => q.type === 'R'), rayon)].sort((a, b) => a.km - b.km);
  // Au bout même, quand la gare retenue n'est que voisine du tracé (plus de RAYON_BARRIERE), une barrière franchie passe
  // devant (3.24.2 : trajet qui part de la barrière de Gignac, sur l'A20 ; l'échangeur de Martel, à 330 m, au même km,
  // était pris pour entrée : aucun prix). Une gare déjà franchie garde sa place (Le Boulou, Mussidan : prix vérifiés), et
  // un échangeur ne passe jamais devant (Aire-sur-l'Adour, A65 : le tracé frôle l'échangeur Sud, la sortie est au centre).
  const franchie = q => q.type === 'B' && q.d <= RAYON_BARRIERE, voisine = q => q && q.d > RAYON_BARRIERE;
  const debut = pres.filter(q => q.km <= bout), fin = pres.filter(q => q.km >= L - bout);
  const E = (voisine(debut[0]) && debut.find(franchie)) || debut[0] || uBR.find(q => q.km <= reste) || pres.find(q => q.km <= loin)
    || hors.findLast(q => q.km < 0);
  const S = (voisine(fin.at(-1)) && fin.findLast(franchie)) || fin.at(-1) || uBR.findLast(q => q.km >= L - apres)
    || pres.findLast(q => q.km >= L - loin) || hors.find(q => q.km > L);
  // Barrières à prix fixe franchies (3.5.1), une fois chacune : leur position de barrière (une gare peut aussi avoir
  // des positions d'échangeur, que traversees prendrait la première).
  const fixes = new Map();
  for (const q of dans) if (q.type === 'B' && q.d <= RAYON_BARRIERE && !fixes.has(q.i) && res?.fixe?.(q.i)) fixes.set(q.i, q);
  // Échangeur traversé juste au-delà d'un bout (`hors`) : gardé comme autre choix, essayé si la chaîne échoue (3.24.2 :
  // Beynost → Pont-d'Ain, sur l'A42, la carte arrête le péage 600 m avant la sortie ; la barrière de La Côtière, 37 km
  // plus tôt, était prise pour sortie : aucun prix).
  // De même, une barrière d'entrée jusqu'à `apres` km du début, comme pour la sortie (3.24.3 : Tours → Le Mans, la carte
  // marque l'A28 payante 36 km avant la barrière de Saint-Christophe ; l'échangeur de Tours Nord était pris : aucun prix).
  const E2 = hors.findLast(q => q.km < 0), S2 = hors.find(q => q.km > L), E3 = uBR.find(q => q.km <= apres);
  const ok = (e, s) => e && s && s.km > e.km && e.i !== s.i;
  const autres = [[E2 || E, S2 || S], [E3, S]].filter(([e, s]) => (e !== E || s !== S) && ok(e, s)).map(([e, s]) => ({ u, uB, E: e, S: s, fixes }));
  const b = { u, uB, E, S, fixes, autres };
  return ok(E, S) ? b : autres.length ? { ...autres[0], autres: autres.slice(1) } : null;
}

/**
 * La chaîne des tickets d'une suite, de l'entrée E à la sortie S (voir bornes) : entre les deux, seules les barrières
 * pleine voie comptent (un échangeur voisin du tracé n'est pas pris). Une barrière se paie si la grille donne un prix
 * depuis le ticket en cours jusqu'à elle, mais pas jusqu'à la sortie, ni jusqu'à une barrière plus loin (3.10.1 : la
 * dernière qui a un prix ; Paris → Annecy payait à la bretelle de l'A38, à Pouilly, au lieu de Fleury → Viry) : quand la société vend le trajet d'un seul
 * ticket, la barrière est sur une bretelle voisine du tracé (3.0.0 : Paris → Lyon payé en deux tickets à la barrière
 * de la bretelle de l'A38, 1 € de moins que le vrai ticket). Sinon elle se franchit avec ce ticket ; après une
 * barrière payée, le ticket suivant part de la gare traversée suivante ; repris à une barrière et jamais payé, il
 * laisse le prix inconnu, sauf à moins de MARGE_BARRIERE km de la fin (3.9.0 : après le ticket de l'A41 nord, rendu au
 * début de l'A40, 22 km d'A40 passaient pour gratuits). `coupes` (ticket coupé, 2.19.0) :
 * échangeurs où l'on sort payer pour reprendre aussitôt un ticket ; chacun doit avoir un prix depuis le ticket en
 * cours, sinon la chaîne est impossible (null). Une barrière à prix fixe franchie (système ouvert, `fixes`, 3.5.1) se
 * paie à son prix, à l'entrée, au milieu ou à la sortie, et le ticket suivant part d'elle : sur l'A8, Toulon → Capitou
 * au ticket, puis la barrière d'Antibes (3,50 €), et non la sortie d'Antibes depuis Mandelieu (1,70 €).
 */
function chaine({ u, uB = u.filter(q => q.type === 'B'), E, S, fixes = new Map() }, L, res, coupes = [], { reste = RESTE_KM, apres = APRES_BARRIERE_KM } = {}) {
  const C = new Set(coupes), entre = q => q.km > E.km && q.km < S.km && q.i !== E.i && q.i !== S.i;
  const milieu = [...uB.filter(q => entre(q) && !fixes.has(q.i)), ...[...fixes.values()].filter(entre), ...coupes]
    .sort((a, b) => a.km - b.km);
  const billets = [];
  // libre : rien en main après une barrière à prix fixe ; ses couples dans la grille sont ceux de l'échangeur voisin
  // (Antibes → Mandelieu, 1,70 €), pas un ticket : le suivant se prend à la barrière d'après.
  let cur = E, paye = false, libre = false, p1 = 0, p2 = 0, finPaye = 0, repris = false;
  const payer = (de, X, t) => {
    billets.push([res.gares[de.i].nom, res.gares[X.i].nom, t[0], t[1]]);
    p1 += t[0]; p2 += t[1]; cur = X; paye = true; finPaye = X.km; libre = de === X; repris = false;
  };
  const liste = [...milieu, S];
  // Barrière à prix fixe qui vend aussi des tickets (3.16.0, La Boisse) : un ticket en main avec un prix jusqu'à elle
  // s'y paie, et elle délivre un ticket à qui part d'elle vers une gare qui a un prix ; sinon, son prix fixe.
  const enMain = X => res.aussiTicket?.(X.i) && !libre && !(paye && cur.km === finPaye) && res.prix(cur.i, X.i);
  if (fixes.has(E.i) && !(res.aussiTicket?.(E.i) && liste.some(Y => res.prix(E.i, Y.i)))) { const B = fixes.get(E.i); payer(B, B, res.fixe(B.i)); }   // entrée par une barrière à prix fixe
  // Entrée sans aucun prix (3.11.0 : la gare de l'A13 au début de Rouen → Alençon, que la grille de l'A28 ignore) :
  // la route jusqu'à la première barrière est gratuite, le ticket s'y prend (à `reste` km au plus, comme dans bornes).
  const B0 = milieu[0];
  if (B0 && !fixes.has(E.i) && !C.has(B0) && !fixes.has(B0.i) && B0.km - E.km <= reste && !liste.some(Y => res.prix(E.i, Y.i))) cur = B0;
  const plusLoin = k => {
    for (const Y of liste.slice(k + 1)) { if (Y === S || C.has(Y) || (fixes.has(Y.i) && !res.aussiTicket?.(Y.i))) return false; if (res.prix(cur.i, Y.i)) return true; }
    return false;
  };
  for (const [k, X] of liste.entries()) {
    if (X !== S && !C.has(X) && !libre && res.prix(cur.i, S.i)) continue;   // un seul ticket jusqu'à la sortie
    // Le ticket va jusqu'à une barrière plus loin (avant une coupe ou une barrière à prix fixe) : on ne paie pas ici.
    if (X !== S && !C.has(X) && !fixes.has(X.i) && !libre && plusLoin(k)) continue;
    if (!C.has(X) && fixes.has(X.i) && !enMain(X)) {
      // Ticket repris à une coupe et pas encore payé : la barrière à prix fixe ne l'efface pas (3.12.4 : Grenoble →
      // Mâcon, une coupe à Moirans faisait disparaître le ticket jusqu'à Saint-Quentin-Fallavier, 11,80 € de « gain »).
      if (C.has(cur)) return null;
      const B = fixes.get(X.i); payer(B, B, res.fixe(B.i)); continue;
    }
    const t = libre ? null : res.prix(cur.i, X.i);
    if (t) payer(cur, X, t);
    else if (C.has(X)) return null;   // pas de prix jusqu'à la gare de la coupe : impossible
    else if (paye && cur.km === finPaye && cur.type === 'B') { cur = X; libre = false; repris = X.type === 'B'; }   // ticket rendu à la barrière : on en reprend un
  }
  // Rien de payé, ou trop de route payante après le dernier paiement (une sortie sans prix) : inconnu. Le ticket
  // repris à une coupe doit se payer plus loin (sinon la coupe paraîtrait gagner tout le reste du trajet), comme
  // celui repris à une barrière loin de la fin (3.9.0).
  if (!paye || L - finPaye > apres || C.has(cur) || (repris && L - cur.km > MARGE_BARRIERE)) return null;
  // Garde-fou : un prix sans rapport avec la longueur payante (une gare voisine prise pour l'entrée : 337 km pour
  // 6,10 € en 2.18) laisse le tarif au km. Une coupe, elle, peut baisser le prix sous le minimum : jugée sur la base.
  if (!coupes.length && (p1 < PRIX_KM[0] * L || p1 > PRIX_FIXE + PRIX_KM[1] * L)) return null;
  return { billets, p1: +p1.toFixed(2), p2: +p2.toFixed(2) };
}

/**
 * Barrières d'un système ouvert (3.5.0) : sans ticket de gare à gare (ni entrée ni sortie dans une grille), une suite
 * qui franchit des barrières à prix fixe coûte la somme de leurs prix (3.5.0 : la barrière de Muret, sur l'A64, seule
 * dans ses 8 km payants ; La Ciotat et Bandol, sur l'A50). Même garde-fou que la chaîne : le prix doit aller avec la
 * longueur payante (une barrière ne paie pas 150 km de route fermée dont les gares manquent). Le tracé franchit la
 * barrière : 150 m au plus (RAYON_BARRIERE ; les passages réels sont à moins de 120 m, une bretelle voisine à 220 m).
 */
function ouvertes(proches, L, res, { rayon = RAYON_BARRIERE } = {}) {
  const vus = new Set(), billets = [];
  let p1 = 0, p2 = 0;
  for (const q of proches) {
    const f = q.type === 'B' && !q.hors && q.d <= rayon && !vus.has(q.i) && res.fixe?.(q.i);
    if (!f) continue;
    vus.add(q.i);
    billets.push([res.gares[q.i].nom, res.gares[q.i].nom, f[0], f[1]]);
    p1 += f[0]; p2 += f[1];
  }
  if (!billets.length || p1 < PRIX_KM[0] * L || p1 > PRIX_FIXE + PRIX_KM[1] * L) return null;
  return { billets, p1: +p1.toFixed(2), p2: +p2.toFixed(2) };
}

/**
 * Tickets d'une suite de tronçons payants, de l'indice i0 à i1 du tracé. Les bouts du tronçon ne tombent pas
 * toujours sur une gare (la carte marque parfois l'autoroute payante au-delà d'une barrière) : on garde les gares que
 * le tracé traverse, dans l'ordre (voir chaine). À défaut, les barrières à prix fixe franchies (voir ouvertes ; un
 * billet de la barrière à elle-même). Renvoie {billets: [[de, à, classe 1, classe 2]], p1, p2} ou null si l'entrée, la
 * sortie ou un prix manque (le tarif au km reste alors).
 */
export function ticketSuite(pts, i0, i1, res, opts = {}) {
  const { L, proches } = garesProches(pts, i0, i1, res, 2 * (opts.rayon || RAYON_PASSE));
  const b = bornes(proches, L, opts, res);
  let t = b && chaine(b, L, res, [], opts);
  for (const x of b?.autres || []) t = t || chaine(x, L, res, [], opts);
  t = t || ouvertes(proches, L, res);
  // Bretelles à péage (3.13.0) : en plus du ticket ; seules, quand la suite n'a ni entrée ni sortie de grille (système
  // ouvert sans barrière franchie), avec le même garde-fou de longueur que la chaîne.
  const r = rampesSuite(pts, i0, i1, res, t?.billets);
  // Chaîne impossible entre une entrée et une sortie de grille : pas de bretelle seule, sauf si l'une des deux est la
  // bretelle (3.15.0 : Neuillé-Pont-Pierre → Tours, sortie à Tours Nord sans couple, la bretelle vend Neuillé → Tours).
  const borne = b && r.some(x => [b.E, b.S].some(q => res.gares[q.i].nom === x[0]));
  if ((!r.length && !r.remplace.size) || (!t && b && !borne)) return t;
  const billets = [...(t?.billets || []).map(x => r.remplace.get(x[0]) && x[0] === x[1] ? r.remplace.get(x[0]) : x), ...r], p1 = billets.reduce((s, x) => s + x[2], 0), p2 = billets.reduce((s, x) => s + x[3], 0);
  if (!t && (p1 < PRIX_KM[0] * L || p1 > PRIX_FIXE + PRIX_KM[1] * L)) return null;
  return { billets, p1: +p1.toFixed(2), p2: +p2.toFixed(2) };
}

/**
 * Tickets d'un trajet analysé (cost.js analyse puis peagesExacts) : pour chaque suite de tronçons payants, le prix de
 * gare à gare s'il est connu. `exclus` : tronçons portés par un ouvrage (prix fixe, ouvrages.js).
 * Renvoie [{troncons: [k…], billets, p1, p2}] (les suites sans prix n'y sont pas).
 */
export function ticketsTrajet(r, res, exclus = new Set(), opts) {
  if (!res || !r.peages || !r.peages.length) return [];
  const out = [];
  for (const suite of suites(r.peages, exclus, r.pts)) {
    const i0 = r.peages[suite[0]].i0, i1 = r.peages[suite.at(-1)].i1;
    const t = ticketSuite(r.pts, i0, Math.min(i1, r.pts.length - 1), res, opts);
    if (t) out.push({ troncons: suite, ...t });
  }
  return transitsTrajet(out, res);
}

/**
 * Flux libre de l'A79 (3.23.0) : à chaque point de péage, un portique de part et d'autre de l'échangeur. Qui franchit
 * les deux paie le prix « Transit », moins que la somme : les deux billets deviennent un. Sur tout le trajet, pas
 * seulement dans une suite : la carte coupe parfois le péage entre les deux portiques (Molinet, vers l'est).
 */
export function transitsTrajet(out, res) {
  for (const tr of res.transits || []) {
    const o = out.find(x => x.billets.some(b => b[0] === tr.o && b[1] === tr.o));
    const e = out.find(x => x.billets.some(b => b[0] === tr.e && b[1] === tr.e));
    if (!o || !e) continue;
    e.billets = e.billets.filter(b => !(b[0] === tr.e && b[1] === tr.e));
    o.billets = o.billets.map(b => (b[0] === tr.o && b[1] === tr.o ? [tr.nom, tr.nom, ...tr.t] : b));
    for (const x of [o, e]) {
      x.p1 = +x.billets.reduce((s, b) => s + b[2], 0).toFixed(2);
      x.p2 = +x.billets.reduce((s, b) => s + b[3], 0).toFixed(2);
    }
  }
  return out;
}

/* ---------- Ticket coupé (2.19.0) ---------- */
// Sortir à un échangeur, payer, reprendre aussitôt un ticket : deux tickets coûtent parfois moins qu'un seul (les
// grilles ne suivent pas la distance). Au plus 2 coupes par trajet ; le détour (sortie, péage, rond-point, retour)
// est demandé au serveur d'itinéraires, plus un forfait pour l'arrêt au péage (décisions du 11 décembre 2026).
export const RAYON_COUPE = 3;      // km : échangeur assez proche du tracé pour y sortir
export const MAX_COUPES = 2;
export const FORFAIT_COUPE = 2;    // min : arrêt pour payer puis reprendre un ticket, en plus du détour
export const DETOUR_SUPPOSE = 4;   // min : détour d'une coupe pas encore vérifiée (pour choisir quoi vérifier)
export const GAIN_MIN = 1;         // € : une coupe qui fait gagner moins n'est pas proposée
export const DETOUR_MAX = 20;      // min : au-delà, la boucle fait un grand tour (demi-échangeur) : refusée
export const MARGE_BOUT = 1;       // km : pas de coupe à moins de 1 km de l'entrée ou de la sortie
export const APPUI_KM = 5;         // km : points d'appui de la boucle, avant et après l'échangeur, sur le tracé

/** Cap du tracé au segment i, en degrés (0 : nord, 90 : est). */
export function capDeg(pts, i) {
  const [a, b] = [pts[i], pts[Math.min(i + 1, pts.length - 1)]];
  const k = Math.cos(a[0] * Math.PI / 180);
  return (Math.atan2((b[1] - a[1]) * k, b[0] - a[0]) * 180 / Math.PI + 360) % 360;
}

/**
 * Coupes possibles d'une suite de tronçons payants (de i0 à i1) : les échangeurs à moins de RAYON_COUPE km du tracé,
 * entre l'entrée et la sortie, et le prix de la chaîne avec une ou deux coupes (voir chaine). Renvoie null sans
 * ticket de base, sinon {base, options: [{coupes: [échangeur], billets, p1, p2, gain}]} ; un échangeur :
 * {i, km, type, cle, pos: [{p, d, seg}] (ses positions proches, de la plus proche à la plus loin)}. `cle` : la gare
 * et le sens de passage (le détour vérifié vaut pour tous les trajets qui y passent dans ce sens).
 */
export function coupesSuite(pts, i0, i1, res, { rayon = RAYON_PASSE, rayonCoupe = RAYON_COUPE, ...opts } = {}) {
  const { L, proches } = garesProches(pts, i0, i1, res, Math.max(2 * rayon, rayonCoupe));
  const bo = bornes(proches, L, { rayon, ...opts }, res), base = bo && chaine(bo, L, res, [], opts);
  if (!base) return null;
  const { E, S } = bo, parGare = new Map();
  for (const q of [...proches].sort((a, b) => a.d - b.d)) {
    if (q.type !== 'E' || q.i === E.i || q.i === S.i || q.km < E.km + MARGE_BOUT || q.km > S.km - MARGE_BOUT) continue;
    if (!parGare.has(q.i)) parGare.set(q.i, { i: q.i, km: q.km, type: 'E', cle: `${q.i}:${Math.round(capDeg(pts, q.seg) / 45) % 8}`, pos: [] });
    parGare.get(q.i).pos.push({ p: q.p, d: q.d, seg: q.seg });
  }
  const cands = [...parGare.values()].sort((a, b) => a.km - b.km), options = [];
  const essai = coupes => {
    const c = chaine(bo, L, res, coupes, opts), gain = c && +(base.p1 - c.p1).toFixed(2);
    if (c && gain > 0) options.push({ coupes, ...c, gain });
    return c;
  };
  const seules = cands.map(c => essai([c]));
  if (MAX_COUPES >= 2) {
    for (let a = 0; a < cands.length; a++) for (let b = a + 1; b < cands.length; b++) {
      const c = chaine(bo, L, res, [cands[a], cands[b]], opts), gain = c && +(base.p1 - c.p1).toFixed(2);
      // Deux coupes : seulement si elles font mieux que chacune seule.
      if (c && gain > 0 && [seules[a], seules[b]].every(x => !x || c.p1 < x.p1 - 0.005)) options.push({ coupes: [cands[a], cands[b]], ...c, gain });
    }
  }
  return { base, options };
}

/** Coupes possibles d'un trajet, suite par suite (mêmes suites que ticketsTrajet) : [{troncons, base, options}]. */
export function coupesTrajet(r, res, exclus = new Set(), opts) {
  if (!res || !r.peages || !r.peages.length) return [];
  const out = [];
  for (const suite of suites(r.peages, exclus, r.pts)) {
    const i0 = r.peages[suite[0]].i0, i1 = r.peages[suite.at(-1)].i1;
    const c = coupesSuite(r.pts, i0, Math.min(i1, r.pts.length - 1), res, opts);
    if (c && c.options.length) out.push({ troncons: suite, ...c });
  }
  return out;
}

/**
 * La meilleure option à une coupe et la meilleure à deux (deux dans une suite, ou une dans chacune de deux suites),
 * chacune jugée sur son gain moins son temps perdu (1 € toutes les `n` min, le seuil de radinerie) : détour vérifié,
 * ou DETOUR_SUPPOSE tant qu'il ne l'est pas, plus FORFAIT_COUPE par coupe. `detour(cle)` : {min, km, p} si vérifié,
 * null si refusé, undefined si pas encore demandé. Renvoie {aVerifier: [échangeur], options} : les échangeurs retenus
 * pas encore vérifiés, et les options retenues dont tous les échangeurs le sont : [{n, gain, min, km,
 * gares: [{i, nom, a, p, min, km, sortie (numéro du panneau, s'il est connu)}], parSuite: {premier tronçon: {billets, p1, p2}}}]. On vérifie, on recommence,
 * jusqu'à ce qu'il n'y ait plus rien à vérifier.
 */
export function choisirCoupes(sc, res, detour, n = MIN_PAR_EURO) {
  const un = [], deux = [];
  for (const s of sc) for (const o of s.options) (o.coupes.length === 1 ? un : deux).push([{ s, o }]);
  for (let a = 0; a < un.length; a++) for (let b = a + 1; b < un.length; b++) if (un[a][0].s !== un[b][0].s) deux.push([un[a][0], un[b][0]]);
  const coupesDe = x => x.flatMap(({ o }) => o.coupes), gainDe = x => x.reduce((t, { o }) => t + o.gain, 0);
  const minDe = x => coupesDe(x).reduce((t, c) => { const d = detour(c.cle); return d === null ? Infinity : t + (d ? d.min : DETOUR_SUPPOSE) + FORFAIT_COUPE; }, 0);
  const meilleur = liste => {
    let m = null;
    for (const x of liste) {
      const g = gainDe(x), v = g - minDe(x) / n;
      if (g >= GAIN_MIN && v > 0 && (!m || v > m.v)) m = { x, v };
    }
    return m && m.x;
  };
  const choix = [meilleur(un), meilleur(deux)].filter(Boolean);
  const vus = new Set(), aVerifier = choix.flatMap(coupesDe).filter(c => detour(c.cle) === undefined && !vus.has(c.cle) && vus.add(c.cle));
  const options = choix.filter(x => coupesDe(x).every(c => detour(c.cle))).map(x => {
    const gares = coupesDe(x).map(c => { const d = detour(c.cle), g = res.gares[c.i]; return { i: c.i, nom: g.nom, a: g.a, p: d.p, min: d.min, km: d.km, ...(d.sortie ? { sortie: d.sortie } : {}) }; });
    const parSuite = {};
    for (const { s, o } of x) parSuite[s.troncons[0]] = { billets: o.billets, p1: o.p1, p2: o.p2 };
    return { n: gares.length, gain: +gainDe(x).toFixed(2), min: +minDe(x).toFixed(1), km: +gares.reduce((t, g) => t + g.km, 0).toFixed(2), gares, parSuite };
  });
  return { aVerifier, options };
}

/** Points d'appui de la boucle de vérification, sur le tracé : APPUI_KM avant et après le segment `seg`, sans sortir de
 *  [i0, i1] (la partie payante), avec le cap de la route pour que le serveur prenne la bonne chaussée. */
export function appuis(pts, seg, i0 = 0, i1 = pts.length - 1, km = APPUI_KM) {
  let a = seg, b = seg + 1, da = 0, db = 0;
  while (a > i0 && da < km) { da += dkm(pts[a - 1], pts[a]); a--; }
  while (b < i1 && db < km) { db += dkm(pts[b], pts[b + 1]); b++; }
  const lieu = i => ({ lat: pts[i][0], lon: pts[i][1], heading: Math.round(capDeg(pts, Math.min(i, pts.length - 2))) });
  return [lieu(a), lieu(b)];
}

/**
 * Détour d'une coupe, d'après la boucle (A → échangeur → B, sans demi-tour) et le trajet direct (A → B) du serveur :
 * {min, km, p} ou null. Il faut que la boucle quitte la partie payante (sinon elle n'est pas sortie), près de la
 * gare `g` ([lat, lon]) : une partie gratuite à plus de `rayon` km d'elle, c'est une sortie par un autre échangeur.
 * Au-delà de DETOUR_MAX, refusé (demi-échangeur : il faut aller faire demi-tour plus loin). `p` : un point de la
 * partie gratuite, pour la carte et le GPS.
 */
export function lireBoucle(boucle, direct, g, { rayon = RAYON_COUPE } = {}) {
  if (!boucle || !direct || !boucle.legs) return null;
  const libres = [];
  for (const leg of boucle.legs) {
    const pts = decode(leg.shape);
    for (const m of leg.maneuvers || []) {
      if (m.toll || !(m.length > 0)) continue;
      for (let i = m.begin_shape_index; i <= m.end_shape_index && i < pts.length; i++) libres.push(pts[i]);
    }
  }
  if (!libres.length || libres.some(p => dkm(p, g) > rayon)) return null;
  const min = (boucle.summary.time - direct.summary.time) / 60, km = boucle.summary.length - direct.summary.length;
  if (!(min <= DETOUR_MAX)) return null;
  // Numéro de la sortie (panneau) : la première bretelle de sortie de la boucle, celle qui quitte l'autoroute (3.1.0).
  const sortie = (boucle.legs[0].maneuvers || []).find(m => m.type === 20 || m.type === 21)?.sign?.exit_number_elements?.[0]?.text;
  return { min: +Math.max(0, min).toFixed(1), km: +Math.max(0, km).toFixed(2), p: libres[Math.floor(libres.length / 2)], ...(sortie ? { sortie } : {}) };
}

/** Trajet avec ses tickets coupés (option de choisirCoupes), tiré du trajet `b` (le trajet, ou son jumeau « à 110 ») :
 *  tickets remplacés, minutes et km du détour en plus (le détour roule sur route). */
export function jumeauCoupe(b, opt) {
  const { id, j110, coupesT, passage, vent, ventVu, ...base } = b;
  const tickets = (b.tickets || []).map(t => (opt.parSuite[t.troncons[0]] ? { ...t, ...opt.parSuite[t.troncons[0]] } : t));
  return { ...base, tickets, min: b.min + opt.min, km: b.km + opt.km, routeKm: b.routeKm + opt.km, coupe: opt, src: b.src || b };
}
