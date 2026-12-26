// Villes de passage nommées sur la carte et feuille de route du trajet choisi. Fonctions pures, testées sous Node (tests/etapes.test.js).
import { villesTraversees } from './villes.js';
import { VILLES } from './villes-data.js';
import { dkm, cumul, plusProche } from './mixtes.js';
import { enSuisse } from './suisse.js';

// La liste des villes est française : en Suisse, elle nommait Besançon sur l'autoroute de Neuchâtel (3.67.2). Là, seuls les panneaux parlent.
const suisse = (pts, i0, i1) => enSuisse(pts[Math.min(pts.length - 1, (i0 + i1) >> 1)]);

/** Numéro d'origine d'une nationale déclassée : D389, D1089 → 89 (le département a ajouté un chiffre devant). */
const origine = ref => { const x = /^D(\d)(\d{2,3})$/.exec(ref || ''); return x ? String(+x[2]) : null; };

const longueur = pts => cumul(pts).at(-1);
/** Distance aux bouts sous laquelle une ville ne compte pas comme ville de passage : 8 % du trajet, au moins 15 km
 *  (sinon, sur un départ de Paris, les villes de passage seraient Massy, Palaiseau et Versailles). */
const margeBouts = pts => Math.max(15, 0.08 * longueur(pts));

/**
 * Villes à nommer sur la carte, avec leur route (3.76.0 ; avant, des numéros de route seuls ou presque, que l'auteur ne situait pas) : les `grandes` plus peuplées à
 * moins de 5 km du tracé (10 pour une métropole), espacées d'un dixième du trajet, loin du départ et de l'arrivée ; puis, tant qu'il reste un trou de plus d'un
 * cinquième du trajet, la plus grande ville ou le plus gros bourg vers son milieu (`bourgs` : [[nom, lat, lon], …], du plus au moins peuplé).
 * Renvoie [{nom, ref: la route prise là, ps: [point du tracé]}], la plus utile d'abord : sur la carte, les premières servies gardent leur place.
 */
export const TROU_VILLES = 0.2, METROPOLE = 100000;
export function villesCarte(r, { villes = VILLES, bourgs = [], grandes = 4, max = 7 } = {}) {
  if (!r.pts || r.pts.length < 2) return [];
  const L = longueur(r.pts), marge = margeBouts(r.pts), n = r.pts.length - 1, out = [];
  const rang = v => { const j = plusProche(r.pts, 0, n, v.p)[1], k = Math.min(n, j + 1); return dkm(r.pts[k], v.p) < dkm(r.pts[j], v.p) ? k : j; }, surTrace = v => r.pts[rang(v)];
  // La route qui fait le plus de km à la hauteur de la ville (un vingtième du trajet, avant et après) : la grande, pas le bout de rocade.
  const cum = cumul(r.pts), route = i => {
    const km = {}, autour = Math.max(3, 0.05 * L), a = cum[i] - autour, b = cum[i] + autour;
    for (const t of r.troncons || []) { const x = Math.min(b, cum[Math.min(n, t.i1)]) - Math.max(a, cum[t.i0]), ref = t.ref || t.e; if (ref && x > 0) km[ref] = (km[ref] || 0) + x; }
    return Object.keys(km).sort((x, y) => km[y] - km[x])[0] || null;
  };
  // Les listes sont françaises : en Suisse, elles nommeraient la ville d'en face, de l'autre côté de la frontière.
  const lire = (l, rayon) => villesTraversees(r.pts, { rayon, marge, max: l.length, ecart: 0, detail: true, villes: l }).sort((a, b) => b.pop - a.pop).filter(v => !enSuisse(surTrace(v)));
  // Une métropole se contourne de plus loin : sans ces 10 km, la carte nommait sa banlieue.
  const V = [...lire(villes.filter(v => v[3] >= METROPOLE), 10), ...lire(villes.filter(v => v[3] < METROPOLE), 5)], B = lire(bourgs.map(([nom, la, lo], i) => [nom, la, lo, -i]), 2.5);
  for (const v of V) if (out.length < grandes && out.every(x => Math.abs(x.at - v.at) >= 0.1 * L)) out.push(v);
  while (out.length < max) {
    const bornes = [0, ...out.map(x => x.at).sort((a, b) => a - b), L];
    const trous = bornes.slice(1).map((b, i) => [bornes[i], b]).filter(([a, b]) => b - a > TROU_VILLES * L).sort((x, y) => y[1] - y[0] - x[1] + x[0]);
    const milieu = ([a, b]) => { const dans = x => x.at >= a + (b - a) / 4 && x.at <= b - (b - a) / 4; return V.find(dans) || B.find(dans); };
    const v = trous.map(milieu).find(Boolean);
    if (!v) break;
    out.push(v);
  }
  return out.map(v => { const i = rang(v); return { nom: v.nom, ref: route(i), ps: [r.pts[i]] }; });
}

/* ---------- Feuille de route (3.61.0) ---------- */

// L'écriture officielle d'une ville (« St Dizier », « Montelimar » → Saint-Dizier, Montélimar), ou undefined.
let ecritures = null, bourgs = null;
function officiel(n) {
  ecritures ||= new Map(VILLES.map(v => [simple(v[0]), v[0]]));
  return ecritures.get(simple(n));
}
/** Les bourgs (bourgs-data.js, chargés à la demande) : leur écriture, et de quoi reconnaître un quartier ou un hameau, que nulle liste n'a. */
export function lireBourgs(l) { bourgs = new Map(l.map(v => [simple(v[0]), v[0]])); lues1.clear(); }
const connu = n => !!officiel(n) || bourgs.has(simple(n)) || [ecritures, bourgs].some(m => [...m.keys()].some(k => k.startsWith(`${simple(n)} `)));   // même en abrégé : « Thonon »
// « Orléans Chartres », deux villes d'un seul tenant → « Orléans, Chartres » ; null si un morceau n'est pas une ville.
function collees(n) {
  const m = n.split(' '), out = [];
  for (let i = 0, k; i < m.length; i = k) {
    for (k = m.length; k > i && !officiel(m.slice(i, k).join(' ')); k--);
    if (k === i) return null;
    out.push(officiel(m.slice(i, k).join(' ')));
  }
  return out.length > 1 ? out.join(', ') : null;
}
const PAS_UN_LIEU = /^(rocade|p[ée]riph[ée]rique|tunnel|a[ée]roport|p[ée]age|quai|place|rue|route|chemin|avenue|boulevard|z\.? ?[ai]\.?|p\.? ?a\.?|p ?\+ ?r|centre|passage|voie|espace|parc|cimeti[eè]re|zone|h[ôo]tel|gare|parking|stade|universit[ée]|h[ôo]pital|domaine|usine|(autres|toutes) directions|(aire|lac) (de|du|d))(?!\p{L})/iu;
/** Nom lisible d'une direction de panneau, ou null si elle ne nomme pas un lieu : « Nice - Centre » → Nice,
 *  « Metz - Nancy » → « Metz, Nancy », « Sᵗ-Malo » → Saint-Malo ; « A 4 - A 1 (Paris) », « Est », « Rocade Sud », « Zone Industrielle » → null. Aucune
 *  commune n'a de chiffre dans son nom : « S 41 » (itinéraire bis), « Autoroute A7 », « Cap 38 » n'en sont pas (3.67.3). */
export function direction(t) {
  if (!t) return null;
  if (!lues1.has(t)) lues1.set(t, lireDirection(t));
  return lues1.get(t);
}
const lues1 = new Map();   // les mêmes panneaux reviennent sur des centaines de trajets
function lireDirection(t) {
  let s = t.normalize('NFKC').replace(/\u200b/g, '').replace(/^\[[^\]]*\]\s*/, '').replace(/\bPce\b/, 'Provence').replace(/\bClermont[ -]F(erran)?d\b\.?/i, 'Clermont-Ferrand').replace(/\bLons[ -]le[ -]S\./i, 'Lons-le-Saunier').replace('Cergy Pontoise', 'Cergy-Pontoise')
    .replace(/\s*\([^)]*\)/g, '').replace(/\s+par .*$/i, '').replace(/ [-–] ?(ville|zone|parc)(?!\p{L}).*$/iu, '').replace(/ [-–]\s*$/, '').trim();
  for (let a = ''; a !== s;) { a = s; s = s.replace(/(\s*-\s*|\s+)(centre([ -]ville)?|p[ée]age|nord|sud|est|ouest)$/i, ''); }
  if (/^[ADENM]\s?\d/.test(s) || /^(nord|sud|est|ouest)([ -](nord|sud|est|ouest))?$/i.test(s) || PAS_UN_LIEU.test(s)) return null;
  if (s === s.toUpperCase()) s = s.toLowerCase();
  return s.split(/ [-–/] /).filter(x => !/\d/.test(x)).map(x => officiel(x) || bourgs?.get(simple(x)) || collees(x) || x.replace(/^St(e?)[ -](?=\p{Lu})/u, 'Saint$1-')).join(', ')
    .replace(/^(la|le|les)-/i, '$1 ').replace(/^\p{L}/u, c => c.toUpperCase()) || null;
}

// Barrières que la grille abrège, sous le nom que lit le conducteur (3.63.1 : « Péage à La Folie-B »).
const BARRIERES_NOMS = { 'LA FOLIE-B/PARIS': 'Saint-Arnoult', 'TOURS-C/MONNAIE': 'Monnaie', 'ST GERMAIN L.': 'Saint-Germain-Laval', 'AMBOISE CH.RENAULT': 'Amboise', LANCON: 'Lançon', EVRON: 'Évron' };
// Les grilles écrivent sans accent, et « ST » : « MACON SUD », « ST AMAND-MONTROND » reprennent le nom de la ville.
function accentuer(n) {
  for (let m = n.split(/(?=[\s-])/), k = m.length; k; k--) { const v = officiel(m.slice(0, k).join('')); if (v) return v + m.slice(k).join(''); }
  return n;
}
// Une petite commune que la liste n'a pas : « St Romain Sur Cher » → Saint-Romain-sur-Cher.
const saint = n => n.replace(/\bSt(e?)[ -](.+?)((?: (?:Nord|Sud|Est|Ouest|Centre))?)$/, (m, e, nom, cap) => `Saint${e}-${nom.replace(/ /g, '-')}${cap}`);
/** La gare d'un ticket, lisible : « MONTREUIL (REIMS) » → Reims, « BOURGES (LIM.CONC.) » → Bourges, « NIORT-S » → Niort,
 *  « ARRAS NORD (A26) N°7 » → Arras Nord, « FONTENAY /LOING » → Fontenay-sur-Loing. */
export const nomPeage = nom => {
  if (BARRIERES_NOMS[nom]) return BARRIERES_NOMS[nom];
  const p = /\((?:p[ée]age d(?:[eu] |'))?([^)]{3,})\)/i.exec(nom);
  return accentuer((p && !/^(lim|A\d)/i.test(p[1]) ? p[1] : nom).replace(/^(p[ée]age de|A\d+) | tarif .*$/gi, '').replace(/\s*\([^)]*\)/g, '').replace(/\s*N°\s*[\d.]+/g, '').replace(/\bZ\.?[IAC]\.?(?=\s|$)/g, '').replace(/ {2,}/g, ' ').replace(/[\s-]+(S\/ ?|\/(?=\S))/g, '-SUR-').replace(/\b([LD]) (?=[AEIOUYH])/g, "$1'").split(/\s*\/\s*|\s+à\s+/)[0]
    .replace(/[\s-]+(barri[eè]re|bar|bretelle|echangeur|fal\.|entree \w+|A\d+|[NSEOCAF])(?=\s|$)/gi, '').trim()
    .toLowerCase().replace(/(^|[\s\-'(])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/^.*$/, saint).replace(/-(Sur|Les|Lez|De|Du|Des|Le|La|En|Au|Aux)(?=-)/g, m => m.toLowerCase()).replace(/([\s-])([DL])(?=')/g, (m, a, b) => a + b.toLowerCase()));
};
const aGare = n => (/^Les /.test(n) ? `aux ${n.slice(4)}` : /^Le /.test(n) ? `au ${n.slice(3)}` : `à ${n}`);

/**
 * Ce qu'on paie en route, et où : [{i, texte, prix, environ}] (`i` : indice dans le tracé), d'après les tickets et les ouvrages du
 * trajet `r` ; `toll` : le péage total (cost.js), dont le reste, au tarif moyen, se répartit sur les tronçons sans ticket.
 * `entrees` : [{i, nom}], les gares où l'on prend un ticket, si elles sont bien au bord du tracé (`gares` : tickets.js reseau).
 */
export function peagesPlaces(r, { toll = 0, classe = 1, facteur = 1, gares = [] } = {}) {
  const seg = r.peages || [], pris = new Set(), peages = [], entrees = [];
  const place = o => (o.bac ? o.bac.i1 : r.suisse[0].i0 + 1);   // la vignette, à la première autoroute suisse
  for (const o of r.ouvrages || []) if (o.fixe && o.prix > 0) peages.push({ i: place(o), texte: o.nom, prix: o.prix, environ: false }); else if (seg[o.i]) { pris.add(o.i); if (o.prix > 0) peages.push({ i: seg[o.i].i1, texte: o.nom, prix: o.prix * facteur, environ: false }); }
  for (const t of r.tickets || []) {
    for (const k of t.troncons) pris.add(k);
    const a = seg[t.troncons[0]], z = seg[t.troncons.at(-1)];
    if (!a || !z) continue;
    for (const [, sortie, p1, p2] of t.billets) peages.push({ i: z.i1, texte: `Péage ${aGare(nomPeage(sortie))}`, prix: classe === 2 ? p2 : p1, environ: false });
    const [de, vers] = t.billets[0], g = de !== vers && gares.find(x => x.nom === de);
    if (g && g.pos.some(x => dkm(x.p, r.pts[a.i0]) < 3)) entrees.push({ i: a.i0, nom: nomPeage(de) });
  }
  const reste = toll - peages.reduce((s, p) => s + p.prix, 0), libres = seg.filter((_, k) => !pris.has(k)), km = libres.reduce((s, x) => s + x.km, 0);
  if (reste >= 0.5) for (const x of libres) peages.push({ i: x.i1, texte: 'Péage', prix: reste * x.km / km, environ: true });
  return { peages, entrees };
}

/** Longueur sous laquelle une route ne fait pas une étape : 2 % du trajet, 3 km au moins, 10 km au plus. */
const etapeKm = L => Math.min(10, Math.max(3, 0.02 * L));
const RUES_KM = 15;   // rues et routes sans numéro du départ et de l'arrivée : dans la première étape, dans la dernière
const DEBUT = 0.3;    // une ville du premier tiers d'une étape est derrière soi : elle n'en dit pas la direction

// Regroupe les tronçons en `max` étapes. Chaque étape porte le numéro de sa première route : c'est elle qu'on prend. On réunit
// d'abord les deux voisines dont la seconde manquerait le moins : la plus courte, moins encore si les panneaux gardent la même
// direction, davantage si on entre sur l'autoroute ou si on en sort, si c'est la dernière, ou si la première est plus petite qu'elle.
function regroupe(liste, max, petit) {
  const g = liste.map(t => ({ km: t.km, auto: t.auto, morceaux: [t] }));
  const cout = j => {
    const a = g[j - 1], b = g[j], ta = a.morceaux.at(-1), tb = b.morceaux[0];
    if (ta.bac || tb.bac) return Infinity;   // un bac est toujours une étape
    if (ta.ref === tb.ref || a.morceaux[0].ref === tb.ref) return 0;   // on revient sur la même route
    const cap = premier(ta.vers) && premier(ta.vers) === premier(tb.vers);
    return b.km * (a.auto !== b.auto ? 2 : cap ? 0.3 : 1) * (j === g.length - 1 ? 1.5 : 1) * (a.km < b.km / 3 ? 3 : 1);
  };
  while (g.length > 1) {
    let k = 1;
    for (let j = 2; j < g.length; j++) if (cout(j) < cout(k)) k = j;
    if (g.length <= max && cout(k) >= petit || cout(k) === Infinity) break;
    const [b] = g.splice(k, 1), a = g[k - 1];
    a.auto = a.km >= b.km ? a.auto : b.auto; a.km += b.km; a.morceaux.push(...b.morceaux);
  }
  return g;
}

/** Un nom de ville sans accents, majuscules ni tirets, « St » en toutes lettres : pour comparer deux écritures. */
export const simple = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z]+/g, ' ').replace(/\bst(e?)\b/g, 'saint$1').trim();
// Les villes de ce nom (déjà `simple`), par un index gardé : la feuille de route en cherche des dizaines.
const index = new WeakMap();
function parNom(villes, n) {
  let m = index.get(villes);
  if (!m) { index.set(villes, m = new Map()); for (const v of villes) { const k = simple(v[0]); m.set(k, [...(m.get(k) || []), v]); } }
  return m.get(n) || [];
}
const premier = vers => direction(vers && vers.split(' | ')[0]);
/**
 * Les directions du panneau d'un tronçon qui en nomme plusieurs (« Lavaur | Albi | Castres »), de la meilleure à la moins bonne (3.67.1 :
 * seul le premier nom était lu, « Lavaur » sur la route d'Albi) : l'arrivée ; une ville où l'on passe, et qui sert jusqu'au bout de
 * l'étape (`i1`, `km`), la plus grande d'abord ; le premier nom, si c'est une ville plus loin dans ce sens ; une ville dépassée en
 * chemin ; une autre ville dans ce sens, la plus proche de la route d'abord (loin d'elle, seulement si le premier nom est inconnu :
 * « Borderouge | Albi | Montpellier ») ; le premier nom, même inconnu. Celles dont on s'éloigne n'y sont pas.
 */
function nomsPanneau(t, pts, { arrivee, villes, i1 = t.i1, km = t.km }) {
  const l = (t.vers || '').split(' | ').map(direction), sur = c => c.split(', ').map(simple), but = arrivee && simple(arrivee);
  if (l[0] && suisse(pts, t.i0, t.i1) && !(but && l.some(c => c && sur(c).includes(but)))) return [l[0]];
  const inconnu = l[0] && !sur(l[0]).some(n => parNom(villes, n).length), fin = Math.min(i1, pts.length - 1), pas = Math.max(1, Math.floor((pts.length - t.i0) / 500));
  const vus = [...new Set(l)].filter(c => c && onSenApproche(c, pts, t, villes)).map(c => {
    if (but && sur(c).includes(but)) return { c, rang: 5 };
    const x = sur(c).flatMap(n => parNom(villes, n)).map(([, la, lo, pop]) => {
      let d = Infinity, k = t.i0;
      for (let i = t.i0; i < pts.length; i += pas) { const y = dkm([la, lo], pts[i]); if (y < d) { d = y; k = i; } }
      return { c, d, k, pop, passe: d < PASSEE_KM && d * 2 < dkm([la, lo], pts[Math.min(t.i0, pts.length - 1)]) };
    }).sort((a, b) => a.d - b.d)[0];
    if (!x) return { c, rang: c === l[0] ? 0 : -1 };
    return { ...x, rang: !x.passe ? (c === l[0] ? 3 : inconnu || x.d < PANNEAU_LOIN ? 1 : -1) : x.k >= fin || longueur(pts.slice(x.k, fin + 1)) < Math.max(RESTE_KM, RESTE * km) ? 4 : 2 };
  }).filter(x => x.rang >= 0);
  return vus.sort((a, b) => b.rang - a.rang || (a.passe ? b.pop - a.pop : a.d - b.d) || 0).map(x => x.c);
}
// Le panneau d'une bretelle nomme les deux sens (« Paris, Lyon ») : une ville connue dont on s'éloigne n'est pas la bonne.
function onSenApproche(cap, pts, t, villes) {
  const v = parNom(villes, simple(cap.split(', ')[0]))[0];
  if (!v) return true;
  const d = i => dkm([v[1], v[2]], pts[Math.min(i, pts.length - 1)]), k = villePassee(v[0], pts, t.i0, Math.min(t.i1, pts.length - 1), villes);
  return d(t.i1) < d(t.i0) + (t.ecart ?? 1) || (k > t.i0 && d(k) + PASSEE_KM < d(t.i0));   // ou bien on y passe, puis on la dépasse (3.64.1)
}

const PANNEAU_KM = 80, INCONNU_KM = 25, PANNEAU_LOIN = 30, PANNEAU_AUTO = 250;   // une étape de 80 km et plus (250 sur autoroute) ne garde que le panneau d'une ville connue, à moins de 30 km du trajet hors autoroute ; un quartier ou un hameau d'aucune liste, moins de 25 km (3.82.1)
const APPROCHE_KM = 60;   // direction reprise de l'étape suivante : la route passe au moins à cette distance de la ville
const PASSEE_KM = 10, RESTE_KM = 40, RESTE = 0.25;   // ville passée à moins de 10 km ; « bien avant la fin » : 40 km et le quart de l'étape
// L'indice du tracé où les villes de la direction `vers` sont toutes passées, entre i0 et i1 ; -1 si l'une est encore devant,
// si on la quitte de loin, ou si aucune n'est connue.
function villePassee(vers, pts, i0, i1, villes) {
  let passee = -1;
  for (const nom of vers.split(', ').map(simple)) {
    const l = parNom(villes, nom).map(v => [v[1], v[2]]);
    if (!l.length) continue;
    let d = Infinity, k = -1;
    for (let i = i0; i <= i1; i++) for (const p of l) { const x = dkm(p, pts[i]); if (x < d) { d = x; k = i; } }
    if (d > PASSEE_KM) return -1;
    passee = Math.max(passee, k);
  }
  return passee;
}

// La grande ville dont `v` est la banlieue (quatre fois plus peuplée, à moins de 10 km ; 25 km autour de Paris) : c'est elle
// que les panneaux annoncent (3.65.1).
const autour = x => (x[3] >= 1e6 ? 25 : PASSEE_KM);
const grandeVoisine = (v, villes) => villes.filter(x => x[3] >= 4 * v.pop && dkm([x[1], x[2]], v.p) < autour(x)).sort((a, b) => b[3] - a[3])[0];

/** Vrai à moins de 30 km d'une ville de la liste, qui est française : l'A5 italienne n'est pas celle de Troyes. */
export const enFrance = (p, villes = VILLES) => villes.some(v => Math.abs(v[1] - p[0]) < 0.3 && dkm([v[1], v[2]], p) < 30);

/** Les données des panneaux (panneaux-data.js, caps-data.js), prêtes à servir : {poles: Set, vertes: Map numéro → points, caps: Map autoroute → [[ville, nombre de panneaux]]}. */
export const lirePanneaux = ({ POLES, VERTES, CAPS = '' }) => ({
  caps: new Map(CAPS.trim().split('\n').filter(Boolean).map(l => { const [ref, c] = l.split(':'); return [ref, c.split(',').map(x => [x.slice(0, x.lastIndexOf(' ')), +x.slice(x.lastIndexOf(' ') + 1)])]; })),
  poles: new Set(POLES),
  vertes: new Map(VERTES.trim().split('\n').filter(Boolean).map(l => {
    const [n, c] = l.split(':'), x = c.split(',').map(v => v / 100);
    return [n, x.filter((_, k) => k % 2 === 0).map((la, k) => [la, x[2 * k + 1]])];
  }))
});
const VERT_KM = 5;   // un point du réseau vert de même numéro, au plus à cette distance
// Vrai si la route `ref`, entre les points i0 et i1 du tracé, est au réseau vert sur plus de la moitié de sa longueur.
function estVerte(ref, pts, i0, i1, vertes) {
  // Numéro européen, ou aucun : la carte ne dit pas le numéro français ; n'importe quelle route verte sous le tracé compte.
  const l = !vertes ? null : /^[ND]/.test(ref || '') ? vertes.get(ref.toUpperCase()) : [...vertes.values()].flat();
  if (!l) return false;
  const n = Math.min(12, i1 - i0), ok = Array.from({ length: n + 1 }, (_, k) => pts[Math.min(pts.length - 1, i0 + Math.round(k * (i1 - i0) / (n || 1)))])
    .filter(p => l.some(q => dkm(p, q) <= VERT_KM)).length;
  return ok * 2 > n + 1;
}

// Le numéro français d'une route que la carte ne connaît que par son numéro européen : la route du réseau vert
// qui a le plus de points à moins de 2 km du tracé, deux au moins (une route qu'on croise n'en a qu'un). Pas pour une
// autoroute : la nationale qui la longe lui donnait son nom (3.67.0).
function numeroVert(t, pts, vertes) {
  const seg = vertes && t.e ? pts.slice(t.i0, t.i1 + 1).filter((_, k, l) => k % Math.ceil(l.length / 200) === 0) : [];
  if (!seg.length) return null;
  const [n, ref] = [...vertes].map(([ref, l]) => [l.filter(p => seg.some(q => Math.abs(p[0] - q[0]) < 0.02 && dkm(p, q) < 2)).length, ref]).sort((a, b) => b[0] - a[0])[0] || [0];
  return n >= 2 ? ref : null;
}

const CAP_KM = 520;   // une ville ne s'annonce pas de plus loin (Paris sur l'A10 à Bordeaux)
const SUITE_KM = 120, MEME_KM = 0.3, SENS_KM = 1.5;   // la ville où mène la route, jusqu'à 120 km plus loin ; la même route, à 300 m près ; de quoi quitter une bretelle, qui tourne dans tous les sens
// La même route sous deux numéros : la N83 devient D1083 au changement de département.
const famille = ref => { const n = /^N(\d+)$/.exec(ref || '')?.[1] || origine(ref); return n ? `N${n}` : ref || null; };
const plusTard = (pts, i, km, fin = pts.length - 1) => { for (let d = 0; i < fin && d < km; i++) d += dkm(pts[i], pts[i + 1]); return i; };   // l'indice `km` km après i
const plusTot = (pts, i, km) => { for (let d = 0; i > 0 && d < km; i--) d += dkm(pts[i], pts[i - 1]); return i; };
// Ce qu'un trajet apprend de ses routes : [{n, cle, bout: {pts, i0, i1}} ou {n, cle, panneau: {p, q, vers}}] (`q` : où l'on est 1,5 km après le panneau).
function apprend(pts, l) {
  const out = [], au = (p, d) => `${p[0].toFixed(d)},${p[1].toFixed(d)}`;
  l.forEach((t, k) => {
    const n = famille(t.ref), i0 = t.i0; let i1 = t.i1;
    for (let q = k + 1, trou = 0; n && q < l.length && trou < 3; q++) if (famille(l[q].ref) === n) { trou = 0; i1 = l[q].i1; } else trou += l[q].km;   // 3 km sous un autre nom : la même route
    if (!n || !pts[i0] || !pts[i1] || i1 <= i0) return;
    out.push({ n, cle: `${n} ${au(pts[i0], 2)} ${au(pts[i1], 2)}`, bout: { pts, i0, i1 } });
    if (!t.vers) return;
    const i = plusTard(pts, i0, t.vu || 0, t.i1), q = pts[plusTard(pts, i, SENS_KM, i1)];
    out.push({ n, cle: `${n} ${au(pts[i], 3)} ${au(q, 2)} ${t.vers}`, panneau: { p: pts[i], q, vers: t.vers } });
  });
  return out;
}
const appris = new WeakMap();   // tronçons → apprend(), une fois par trajet : la liste s'allonge à chaque pas de la recherche
/**
 * Ce que tous les trajets trouvés savent des routes (3.67.3) : `panneaux(ref)` et `bouts(ref)`, chacun une fois. Un panneau n'est lu
 * qu'à une bretelle : le trajet qui y passe renseigne celui qui suit déjà la route ; et celui qui la suit plus loin dit où elle mène.
 */
export function routesLues(routes) {
  const panneaux = new Map(), bouts = new Map(), vus = new Set();
  for (const r of routes) {
    const l = (r.src || r).troncons || r.troncons;
    if (!l || !r.pts) continue;
    if (!appris.has(l)) appris.set(l, apprend(r.pts, l));
    for (const { n, cle, bout, panneau } of appris.get(l)) {
      if (vus.has(cle)) continue;
      vus.add(cle);
      const m = bout ? bouts : panneaux;
      if (!m.has(n)) m.set(n, []);
      m.get(n).push(bout || panneau);
    }
  }
  return { panneaux: ref => panneaux.get(famille(ref)) || [], bouts: ref => bouts.get(famille(ref)) || [] };
}
/** La route `ref` au-delà du point `i` du tracé, dans le même sens, par le trajet qui la suit le plus loin (3 km au moins) : ses points, ou null. */
function auDela(ref, pts, i, lues) {
  const E = pts[i], a = pts[plusTot(pts, i, 1)]; let suite = null, max = 3;
  for (const b of lues.bouts(ref)) {
    let k = -1, d = MEME_KM;
    for (let j = b.i0; j < b.i1; j++) if (Math.abs(b.pts[j][0] - E[0]) < 0.004) { const x = dkm(b.pts[j], E); if (x < d) { d = x; k = j; } }
    if (k < 0) continue;
    const z = b.pts[plusTard(b.pts, k, 1, b.i1)];
    if ((E[0] - a[0]) * (z[0] - E[0]) + (E[1] - a[1]) * (z[1] - E[1]) / 2 <= 0) continue;   // l'autre sens (un degré de longitude : 0,7 de latitude)
    const l = b.pts.slice(k, b.i1 + 1), km = longueur(l);
    if (km > max) { max = km; suite = l; }
  }
  return suite;
}

/** Le numéro d'une sortie, comme sur le panneau : « 24 », « 7b », « 1.2 » ; null pour un numéro de route (« A750 ») ou rien. */
export const numSortie = s => { const x = /^(?:sortie )?(\d+(?:\.\d+)?) ?([a-z])?$/i.exec((s || '').trim()); return x ? x[1] + (x[2] || '').toLowerCase() : null; };

/**
 * Feuille de route du trajet `r` : ses grandes lignes, en `max` étapes au plus, sans les ronds-points ni les rues du départ.
 * [{ref, auto, km, i0, i1, vers, lu, panneau, puis: [refs], suite, payeAvant, sortie: {n, ref}, entree, peages: [{texte, prix, environ}], coupes: [noms], bac, auBac}] (`i0`, `i1` : indices
 * dans le tracé, pour la carte ; `sortie` : le numéro de la sortie à prendre au bout de la route (3.80.0), `ref` si elle est sur une autre, trop courte pour être nommée ; `ref` null : route sans numéro ; `bac` : le nom de la traversée, étape à elle seule ; `auBac` : elle suit, et aucun panneau n'est lu d'ici là). `vers` : la direction des panneaux, sinon la grande ville
 * devant soi, sinon le prochain pôle vert ou la ville devant soi, sinon celle où mène la route (`lues` : routesLues), sinon celle de l'étape suivante, sinon l'arrivée (`arrivee` ; null si elle n'a pas de nom) ; sur autoroute, le cap habituel de ses panneaux passe avant (`panneaux.caps`) ;
 * `payeAvant` : on paie avant ces autres routes (3.75.1). `lu` : c'est bien un panneau de cette route, lu par ce trajet ou par un autre (faux : une déduction). `suite` : les autres routes, et la direction suivante si `vers` est passée bien avant la fin de l'étape (« N3, N4 vers Metz », « Metz, N3 », ''). `panneau`, sa couleur :
 * 'bleu' sur autoroute, 'vert' vers une grande ville par une route du réseau vert (`panneaux` : lirePanneaux), 'blanc' sinon. `peages`, `entrees` (peagesPlaces) et `coupes` :
 * [{i, nom}], posés sur l'étape de leur point `i`.
 */
export function feuilleRoute(r, { max = 7, arrivee = null, peages = [], entrees = [], coupes = [], panneaux = null, villes = VILLES, lues = null } = {}) {
  const tous = r.troncons || [], petit = etapeKm(tous.reduce((s, t) => s + t.km, 0));
  if (!tous.length || !r.pts || r.pts.length < 2) return [];
  const liste = [];
  for (const t of tous) {
    const ref = t.ref || (t.auto || t.bac ? null : numeroVert(t, r.pts, panneaux?.vertes)) || t.e || null, der = liste.at(-1);
    if (der && !der.bac && !t.bac && der.ref === ref) { if (!der.vers && t.vers) { der.vers = t.vers; der.vu = der.km + (t.vu || 0); } der.km += t.km; der.i1 = Math.max(der.i1, t.i1); der.sortie = t.sortie; }
    else liste.push({ ...t, ref });
  }
  // Un bout trop court compte dans la route qui suit : les rues du départ (et la petite route qui mène à une bien plus longue),
  // et trois km d'une autoroute avant la bonne.
  const court = (t, j) => !t.bac && !liste[j + 1].bac && (j === 0 ? t.km < (t.ref && t.km * 2 > liste[1].km ? petit : Math.max(petit, RUES_KM)) : t.km < petit && t.auto && liste[j + 1].auto && !liste[j - 1].auto);
  for (let j = 0; j < liste.length - 1;) {
    if (!court(liste[j], j)) { j++; continue; }
    const [a] = liste.splice(j, 1); liste[j] = { ...liste[j], km: liste[j].km + a.km, i0: a.i0, vers: liste[j].vers || a.vers, vu: liste[j].vers ? a.km + (liste[j].vu || 0) : 0 };
  }
  // Les rues de l'arrivée, sans numéro : au bout de la dernière route, comme celles du départ (3.80.0). Seules, elles prenaient les péages de l'autoroute.
  const z = liste.at(-1), y = liste.at(-2);
  if (y && !z.ref && !z.auto && !z.bac && !y.bac && z.km < RUES_KM) { liste.pop(); liste[liste.length - 1] = { ...y, km: y.km + z.km, i1: z.i1, sortie: y.sortie || z.sortie }; }
  const g = regroupe(liste, max, petit), marge = margeBouts(r.pts), A = r.pts[0], B = r.pts.at(-1);
  const pole = n => !!panneaux && n.split(', ').some(x => panneaux.poles.has(simple(x)));
  // La plus grande ville devant soi ; avec `fin`, de préférence une ville de 10 000 habitants à moins de `fin` km du bout de
  // l'étape, pour qu'elle serve jusque-là (et l'on peut approcher de l'arrivée : seuls ses 15 derniers km ne comptent pas).
  const devant = (i0, i1, rayon, verte, fin = 0, mini = 0) => {
    const seg = r.pts.slice(i0, i1 + 1), L = seg.length > 1 && !suisse(r.pts, i0, i1) ? longueur(seg) : 0;
    const sert = v => +(fin > 0 && v.pop >= 10000 && L - v.at < fin);
    return L ? villesTraversees(seg, { rayon, marge: 0, max: 50, ecart: 0, detail: true, villes })
      .map(v => ({ ...v, g: grandeVoisine(v, villes) })).filter(v => !v.g || dkm([v.g[1], v.g[2]], seg[0]) >= autour(v.g))   // pas une banlieue de la ville qu'on quitte
      .filter(v => (v.g?.[3] ?? v.pop) >= mini && v.at >= DEBUT * L && dkm(v.p, A) >= marge && dkm(v.p, B) >= (fin ? 15 : marge)).sort((a, b) => sert(b) - sert(a) || (verte ? pole(b.nom) - pole(a.nom) : 0) || b.pop - a.pop).map(v => v.g?.[0] || v.nom)[0] : null;
  };
  // La direction de l'étape d'après, reprise sur une route ordinaire : seulement si la route en approche. Une ville dont la route reste
  // à 110 km, ou un hameau inconnu 118 km avant, ne disent rien ; l'arrivée, si (3.67.0).
  const utile = (n, x, i0) => {
    if (x.auto || !arrivee || !n || n === arrivee) return true;
    const l = parNom(villes, simple(n)).map(v => [v[1], v[2]]);
    return l.length ? l.some(v => r.pts.some((p, i) => i >= i0 && dkm(p, v) < APPROCHE_KM)) : x.km < PANNEAU_KM;
  };
  const habitants = n => (n ? Math.max(0, ...parNom(villes, simple(n)).map(v => v[3])) : 0);
  // Où mène une route ordinaire au-delà de l'étape, par les trajets qui la suivent plus loin (3.67.3) : la première ville de 10 000 habitants.
  const mene = (ref, i0, i1, rayon, verte) => {
    const suite = lues && ref && !suisse(r.pts, i0, i1) && auDela(ref, r.pts, i1, lues); if (!suite) return null;
    const ici = r.pts.slice(i0, i1 + 1), L = longueur(ici), nom = v => v.g?.[0] || v.nom, taille = v => v.g?.[3] ?? v.pop;
    const l = villesTraversees([...ici, ...suite.slice(1)], { rayon, marge: 0, max: 50, ecart: 0, detail: true, villes }).map(v => ({ ...v, g: grandeVoisine(v, villes) }))
      .filter(v => (!v.g || dkm([v.g[1], v.g[2]], ici[0]) >= autour(v.g)) && v.at >= Math.max(DEBUT * L, 5) && v.at <= L + SUITE_KM && dkm(v.p, A) >= 15 && (dkm(v.p, B) >= 15 || taille(v) >= habitants(arrivee)));   // ni une voisine plus petite que l'arrivée
    const v = verte && l.find(v => pole(nom(v))) || l.find(v => taille(v) >= 10000) || l[0];
    return v ? nom(v) : null;
  };
  // Le cap d'une autoroute dont aucun panneau n'est lu (3.67.3) : l'arrivée si ses panneaux l'annoncent, sinon la ville qu'ils nomment le
  // plus dans ce sens ; `dite`, la ville déduite autrement, reste si elle est nommée au moins moitié autant, ou si la table ne sait rien.
  const capAuto = (ref, i0, i1, dite) => {
    const l = panneaux?.caps?.get(ref); if (!l || !enFrance(r.pts[(i0 + i1) >> 1], villes)) return dite;
    const ecart = -0.2 * longueur(r.pts.slice(i0, i1 + 1)), sens = l.filter(([n]) => parNom(villes, simple(n)).some(v => dkm([v[1], v[2]], r.pts[i0]) < CAP_KM) && onSenApproche(n, r.pts, { i0, i1, ecart }, villes));
    if (arrivee && sens.some(([n]) => simple(n) === simple(arrivee))) return arrivee;
    const [cap, k] = sens[0] || [null, 0];
    return k < 2 || sens.some(([n, x]) => n === dite && x * 2 >= k) ? dite : cap;
  };
  // Les panneaux que d'autres trajets ont lus sur la même route, dans le même sens, au début de l'étape (3.67.3).
  const ailleurs = (t, i1, km) => {
    const l = lues && t.ref ? lues.panneaux(t.ref) : [], out = [];
    const pres = (p, i) => Math.abs(p[0] - r.pts[i][0]) < 0.003 && dkm(p, r.pts[i]) < MEME_KM / 2;
    const ensuite = (x, i) => { for (const f = plusTard(r.pts, i, 2 * SENS_KM, i1); i <= f; i++) if (pres(x.q, i)) return true; return false; };   // même route, même sens : on passe au panneau, puis là où il a mené
    if (l.length) for (let i = t.i0, d = 0; i < i1 && d <= Math.max(10, DEBUT * km); d += dkm(r.pts[i], r.pts[++i])) {
      for (const x of l) if (pres(x.p, i) && !out.some(y => y.vers === x.vers) && ensuite(x, i + 1)) out.push({ ...t, i0: i, i1, km, vers: x.vers, ecart: -0.2 * longueur(r.pts.slice(i, i1 + 1)) });   // `ecart` : on doit s'en approcher franchement
    }
    return out;
  };
  // Une route du réseau vert annonce le prochain pôle devant soi, même si le trajet le contourne (10 km) ou prend une autre route avant (3.82.1 :
  // la grande ville, pas la petite d'après). Panneaux cachés, sur 13 800 trajets en cache : 56 % de directions justes au lieu de 44 sur nationale, 54 au lieu de 40 ailleurs.
  const prochainPole = i0 => {
    const f = plusTard(r.pts, i0, SUITE_KM); if (f <= i0 || suisse(r.pts, i0, f)) return null;
    return villesTraversees(r.pts.slice(i0, f + 1), { rayon: PASSEE_KM, marge: 0, max: 50, ecart: 0, detail: true, villes }).filter(v => pole(v.nom) && !grandeVoisine(v, villes) && v.at >= 3 && dkm(v.p, A) >= 15).sort((a, b) => a.at - b.at)[0]?.nom || null;
  };
  let suivant = arrivee;
  return g.map((x, j) => [x, j]).reverse().map(([x, j]) => {
    const m = x.morceaux, t = m[0], i0 = t.i0, i1 = m.at(-1).i1, fin = j === g.length - 1, avant = g[j - 1];
    const ici = p => (p.i > i0 || j === 0) && (p.i <= i1 || fin), passes = peages.filter(ici), payes = passes.map(({ texte, prix, environ }) => ({ texte, prix, environ }));
    if (t.bac) return { ref: null, auto: false, km: x.km, i0, i1, vers: null, lu: false, panneau: null, bac: t.bac, puis: [], suite: '', sortie: null, entree: null, peages: payes, coupes: [] };
    const der = m.findLast(y => y.ref === t.ref), verte = !x.auto && estVerte(t.ref, r.pts, i0, der.i1, panneaux?.vertes);
    // Un panneau lu au début de l'étape : plus loin, c'est celui d'une sortie, ou la direction d'après (3.65.0).
    const tot = y => m.slice(0, m.indexOf(y)).reduce((s, z) => s + z.km, 0) + (y.vu || 0) <= Math.max(10, DEBUT * x.km);
    // Sur une longue route ordinaire, un hameau ou une ville à l'écart : le panneau d'un carrefour, pas la direction (3.65.1).
    // Une autoroute annonce loin : là, seulement une petite commune pour 250 km et plus. À la dernière étape,
    // l'arrivée dit mieux qu'un lieu inconnu : un panneau de sortie nomme les deux sens, et rien ne dit que c'est le bon (3.67.0).
    const sert = c => (fin && arrivee ? c.split(', ').some(n => simple(n) === simple(arrivee)) : x.km < (x.auto ? PANNEAU_AUTO : x.km < INCONNU_KM || !bourgs || c.split(', ').some(connu) || !enFrance(r.pts[i0], villes) || !enFrance(r.pts[i1], villes) ? PANNEAU_KM : 0)) || x.auto && panneaux?.poles.has(simple(c)) || c.split(', ').map(simple).some(n => parNom(villes, n).some(v => (x.auto || r.pts.some((p, i) => i >= i0 && dkm(p, [v[1], v[2]]) < PANNEAU_LOIN))));
    const lire = l => l.flatMap(y => nomsPanneau(y, r.pts, { arrivee, villes, i1, km: x.km })).filter(sert);
    const bac = !!g[j + 1]?.morceaux[0].bac;   // le bac ensuite : sans panneau, « Jusqu'au bac »
    const cap = lire(m.filter(y => y.ref === t.ref && tot(y)))[0] || !bac && lire(ailleurs(t, der.i1, x.km)).find(c => suisse(r.pts, i0, i1) || c.split(', ').map(simple).some(n => n === simple(arrivee || '') || parNom(villes, n).length)) || null;   // d'un autre trajet, seulement un lieu connu
    const prochain = suivant;
    if (!cap) {
      // Sur l'autoroute, une grande ville s'annonce de loin : l'arrivée au bout de l'étape, plutôt qu'une ville plus petite en chemin (3.67.1).
      const v = devant(i0, i1, x.auto || t.ref?.[0] === 'N' ? 6 : 3, verte), annoncee = x.auto && arrivee && pole(arrivee) && dkm(r.pts[i1], B) < APPROCHE_KM;
      suivant = annoncee && habitants(arrivee) >= habitants(v) ? arrivee : verte && prochainPole(i0) || v || !x.auto && devant(i0, i1, PASSEE_KM, verte, 0, 50000) || (!x.auto && !fin && mene(t.ref, i0, der.i1, t.ref?.[0] === 'N' ? 6 : 3, verte)) || (utile(suivant, x, i0) ? suivant : arrivee);
      if (x.auto) suivant = capAuto(t.ref, i0, der.i1, suivant);
    }
    const auBac = !cap && bac, vers = auBac ? null : cap || suivant;   // aucun panneau lu avant un bac : « Jusqu'au bac »
    if (cap) suivant = cap.split(', ')[0];
    // La ville du panneau passée bien avant la fin : la grande ville suivante, sinon la direction de l'étape d'après.
    const p = vers ? villePassee(vers, r.pts, i0, i1, villes) : -1, km = p < 0 || p >= i1 ? 0 : longueur(r.pts.slice(p, i1 + 1));
    const autre = n => (n && !vers.split(', ').includes(n) ? n : null);
    const loin = Math.max(RESTE_KM, RESTE * x.km), ensuite = km >= loin ? autre(devant(p, i1, x.auto || t.ref?.[0] === 'N' ? 6 : 3, verte, loin)) || autre(prochain) : null;
    // Les autres routes de l'étape, les deux plus longues, dans l'ordre ; pas celles d'où l'on revient à la première.
    const reste = m.slice(m.findLastIndex(y => y.ref === t.ref) + 1).filter(y => y.ref && y.km >= 3);
    const longues = [...reste].sort((a, b) => b.km - a.km).slice(0, 2), sorties = m.filter(y => y.ref && numSortie(y.sortie));
    // Les sorties numérotées (3.80.0) : celle qu'on prend avant toute autre route nommée va à côté du panneau, la dernière s'il y en a plusieurs ;
    // une sortie plus loin s'écrit après sa route (« puis A89 sortie 36 »), nommée même si elle est courte.
    const plusLoin = m.slice(reste.length ? m.indexOf(reste.find(y => longues.includes(y))) : m.length).filter(y => sorties.includes(y) && y.ref !== t.ref);
    const puis = m.filter(y => longues.includes(y) || y === plusLoin.at(-1)), prise = sorties.filter(y => !plusLoin.includes(y)).at(-1);
    const noms = [...new Set(puis.map(y => y.ref))], num = ref => { const y = puis.findLast(y => y.ref === ref && numSortie(y.sortie)); return y ? `${ref} sortie ${numSortie(y.sortie)}` : ref; };
    // Dans l'ordre de la route : la ville suivante avant les autres routes si on y passe avant de les prendre, « vers » elle sinon.
    const vue = ensuite && puis.length ? villePassee(ensuite, r.pts, i0, i1, villes) : -1, avantElles = vue >= 0 && vue < puis[0].i0;
    const suite = [...(ensuite && (avantElles || !puis.length) ? [ensuite] : []), ...noms.map(num)].join(', ') + (ensuite && puis.length && !avantElles ? ` vers ${ensuite}` : '');
    return {
      ref: t.ref, auto: x.auto, km: x.km, i0, i1, vers, lu: !!cap, panneau: !vers ? null : x.auto ? 'bleu' : verte && pole(vers) ? 'vert' : 'blanc',
      puis: noms, suite, payeAvant: passes.length > 0 && puis.length > 0 && Math.max(...passes.map(p => p.i)) <= puis[0].i0 + 1, ...(auBac ? { auBac } : {}),
      sortie: prise ? { n: numSortie(prise.sortie), ref: prise.ref === t.ref ? null : prise.ref } : null,
      entree: x.auto && avant && !avant.auto ? entrees.find(p => dkm(r.pts[p.i], r.pts[i0]) < 2)?.nom ?? null : null,
      peages: payes, coupes: coupes.filter(ici).map(c => c.nom)
    };
  }).reverse();
}
