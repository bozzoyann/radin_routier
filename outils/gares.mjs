// Génère gares-data.js : prix du ticket de gare à gare (voitures classe 1 et fourgons classe 2) et position des gares.
// À lancer une fois par an, après la hausse du 1er février, comme outils/peages.mjs (mêmes sources).
//
// Sources :
//   - data.gouv.fr « Tarifs autoroutes APRR » : grilles APRR et AREA par couple entrée-sortie (Licence Ouverte 2.0).
//     Défaut du fichier APRR 2026 : le nom de la gare d'entrée est coupé au premier espace (« AUXERRE » | « NORD
//     ST JULIEN SANCY ») ; on recolle les deux colonnes et on recoupe entre deux noms connus (repare).
//   - VINCI Autoroutes, tarifs internes publiés au format texte : ASF, Escota, Cofiroute / Arcour.
//   - data.gouv.fr « Gares de péage du réseau routier national concédé » (ODC-BY) : position (Lambert 93), autoroute
//     et type (échangeur ou barrière pleine voie) de chaque gare.
//   - OpenStreetMap (ODbL) : position de quelques gares absentes du référentiel (POSITIONS, 3.4.0).
// Sanef et SAPN : grilles en PDF, absentes ; l'appli garde l'estimation au km (peages-data.js) pour ces autoroutes.
//
// Usage : node outils/gares.mjs > gares-data.js
//   Ou : node outils/gares.mjs dossier > gares-data.js, le dossier contenant aprr.csv, area.csv, gares.csv,
//   asf.txt, escota.txt et cofiroute.txt.
import { readFileSync } from 'node:fs';

const VINCI = 'https://public-content.vinci-autoroutes.com/PDF';
const SOURCES = {
  aprr: 'https://static.data.gouv.fr/resources/tarifs-autoroutes-aprr/20260802-131933/2026-02.csv',
  area: 'https://static.data.gouv.fr/resources/tarifs-autoroutes-aprr/20260802-131936/2026-02.csv',
  gares: 'https://static.data.gouv.fr/resources/gares-de-peage-du-reseau-routier-national-concede/20250728-140859/gares-peage-2025.csv',
  asf: `${VINCI}/Tarifs-peage-asf/Tarifs_ASF.txt`,
  escota: `${VINCI}/Tarifs-peage-Escota/Tarifs_ESCOTA.txt`,
  cofiroute: `${VINCI}/Tarifs-peage-Cofiroute/Tarifs_Cofiroute_Arcour.txt`
};
const EXT = { aprr: 'csv', area: 'csv', gares: 'csv', asf: 'txt', escota: 'txt', cofiroute: 'txt' };
const ANNEE = 2026;

const dossier = process.argv[2];
async function lire(nom) {
  if (dossier) return readFileSync(`${dossier}/${nom}.${EXT[nom]}`, 'utf8');
  for (let essai = 1; ; essai++) {
    try { const r = await fetch(SOURCES[nom]); if (r.ok) return await r.text(); throw new Error(`HTTP ${r.status}`); }
    catch (e) { if (essai >= 5) throw new Error(`${nom} : ${e.message}`); await new Promise(ok => setTimeout(ok, 3000 * essai)); }
  }
}
function csv(texte, sep) {
  const [tete, ...lignes] = texte.replace(/^﻿/, '').trim().split(/\r?\n/).map(l => l.split(sep));
  return lignes.map(l => Object.fromEntries(tete.map((c, i) => [c.trim(), (l[i] || '').trim()])));
}
const nombre = s => parseFloat(String(s).replace(',', '.'));

/** Nom comparable : sans accent ni ponctuation, « ST » → SAINT, mots de service retirés. */
export function norm(s) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()
    .replace(/\(LIM\.?CONC\.?\)/g, ' ').replace(/N[°O]\s*\d+/g, ' ').replace(/S\//g, ' SUR ')
    .replace(/[^A-Z0-9]+/g, ' ').replace(/\bSTE\b/g, 'SAINTE').replace(/\bST\b/g, 'SAINT')
    .replace(/\b(BARRIERE|BPV|PV|SENS [12]|SORTIE|ENTREE|PEAGE|GARE|DE|DU|DES|LA|LE|LES|L|D|SUR|AUX|AU|EN)\b/g, ' ')
    .replace(/\s+/g, '');
}
/** Nom d'une gare du référentiel sans l'indication de sens (« Gace 1 », « Coudoux S », « Thenon vers Brives »). */
export const nomGare = s => s.replace(/\s+(vers|depuis|direction)\s.*$/i, '').replace(/\s+(BPV|Sens\s*\d|Sortie sens\s*\d|Entrée sens\s*\d).*$/i, '')
  .replace(/\s+(\d|S|N)$/i, '').trim();
/** Abréviations des grilles : « NIMES-O » → NIMES OUEST. */
const developpe = s => s.replace(/[-\s]O\.?$/, ' OUEST').replace(/[-\s]E\.?$/, ' EST').replace(/[-\s]N\.?$/, ' NORD').replace(/[-\s]S\.?$/, ' SUD');
/** Variantes d'un nom de grille, de la plus sûre à la moins sûre : tel quel ; sans la parenthèse ou la parenthèse
 *  seule (« JANVILLE (ALLAINES) ») ; chaque morceau autour d'une barre oblique (« SILLE LE GUILLAUME / SABLE »),
 *  par nom exact seulement (« X-SUD/OUEST » ne doit pas tomber sur la gare X Sud Est). */
const variantes = nom => {
  const m = nom.match(/^(.*?)\s*\((.*?)\)\s*(.*)$/);
  const n = l => [...new Set(l.map(norm).filter(x => x.length >= 3))];
  return [n([nom, developpe(nom)]), n(m ? [`${m[1]} ${m[3]}`, m[2]] : []), n(nom.includes('/') ? nom.split(/\s*\/\s*/) : [])];
};

/** Noms de grille absents du référentiel sous ce nom : le ou les noms du référentiel (après nomGare), et l'autoroute.
 *  La barrière de Saint-Arnoult, porte de l'A10 et de l'A11 depuis Paris, s'appelle « PARIS (LA FOLIE BESSIN) » chez
 *  Cofiroute et « LA FOLIE-B/PARIS » chez APRR (3.0.0 : sans elle, aucun ticket depuis Paris vers le sud-ouest ; 3.4.2 :
 *  placée d'après OpenStreetMap, voir POSITIONS).
 *  3.4.0 : échangeurs nommés d'après une ville voisine, vérifiés par la distance à cette ville (15 km au plus) ou par
 *  les prix (mêmes prix vers toutes les destinations communes : « ROMORANTIN » et « VILLEFRANCHE S/ CHER », 161 sur 161).
 *  Deux erreurs corrigées au passage : « BEAUMONT SUR SARTHE » (A28) tombait sur la barrière de Beaumont (A4, Lorraine),
 *  « ST GERMAIN L. » (Saint-Germain-Laval, A89) sur l'échangeur de Saint-Germain (A11). */
export const ALIAS = {
  'AMBOISE CH.RENAULT': ['Amboise Chateau Renault', 'A10'], 'CHATEAU-RENAULT': ['Amboise Chateau Renault', 'A10'],
  'ROMORANTIN': ['Villefranche Sur Cher', 'A85'], 'SELLES SUR CHER': ['Chemery', 'A85'], 'SAINT AIGNAN SUR CHER': ['Saint Romain Sur Cher', 'A85'],
  'CHARTRES-THIVARS': [['Thivars Nord', 'Thivars Sud'], 'A11'], 'BROU': ['Luigny', 'A11'], 'LE MANS ZI NORD': ['Le Mans Nord', 'A11'],
  'SILLE LE GUILLAUME / SABLE': ['Joue En Charnie', 'A81'], 'EVRON': ['Vaiges', 'A81'],
  'SILLE LE GUILLAUME / MAMERS': ['Rouesse Fontaine', 'A28'], 'BEAUMONT SUR SARTHE': ['Maresche', 'A28'], 'SEES': [['Sees Est', 'Sees Ouest'], 'A88'],
  'CHALONS LA VEUVE': ['La Veuve', 'A4'], 'CHALONS - LA VEUVE': ['La Veuve', 'A4'], 'CHALONS MOURMELON': ['Mourmelon', 'A4'],
  'VILLE SOUS LA FERTE': ['Ville Sous Laferte', 'A5'], 'CRIMOLOIS': ['Dijon-Crimolois', 'A39'],
  'ST GERMAIN LES VERGNE': ['Saint Germain Les Vergnes', 'A89'], 'ST GERMAIN L.': ['Saint Germain Laval', 'A89'],
  // Gare de péage franchie sur un trajet depuis la ville (voir POSITIONS) : déjà au référentiel, sous un autre nom.
  'SAINT MAIXENT / LUSIGNAN': ['Soudan', 'A10'], 'ARGENTAN': ['Sees Argentan', 'A28'],
  // 3.4.3 : l'échangeur de Montreuil-aux-Lions (A4), juste après la barrière quand on vient de Paris (voir RENOMME).
  'MONTREUIL (REIMS)': ['Montreuil bretelles', 'A4'],
  // 3.5.1 : tronçon fermé de l'A8 (Escota). La grille nomme ses barrières d'entrée et de sortie par le bout du tronçon
  // (« ORIGINE A8 → MANDELIEU », 17,70 €) : le ticket se prend à La Barque, se paie au Capitou (Mappy, Aix → Cannes) ;
  // depuis Toulon, ticket à Puget-Ville, 13,60 € au Capitou. Saint-Isidore (Nice) : barrière du système ouvert.
  'ORIGINE A8': ['La Barque', 'A8'], 'MANDELIEU': ['Capitou', 'A8'], 'ORIGINE A57 TOULON': ['Puget Ville', 'A57'],
  'NICE ST ISIDORE': ['Saint Isidore', 'A8']
};
/** Même nom, autre gare selon la grille (3.4.3). À Montreuil-aux-Lions (A4), APRR nomme « MONTREUIL (REIMS) »
 *  l'échangeur et « MONTREUIL AUX LIONS » la barrière ; Cofiroute nomme « MONTREUIL AUX LIONS » l'échangeur et
 *  « BARRIERE DE MONTREUIL AUX LIONS » la barrière. Preuve par les prix, avec Château-Thierry pour repère commun :
 *  échangeur = Château-Thierry + 2,60 € et barrière = + 4,80 €, vers toutes les destinations des deux grilles. Rangés
 *  sous un seul nom, les trois se fondaient en une gare aux 252 prix contradictoires, tous retirés. */
export const RENOMME = { cofiroute: { 'MONTREUIL AUX LIONS': 'MONTREUIL (REIMS)' } };
/** Noms de grille laissés sans position (3.4.2). Gondreville (A19, à l'échangeur de l'A77) a deux gares au même point,
 *  A77/N et A77/S, dont les prix diffèrent de 4,50 € vers toutes les destinations : fondues en une gare, leurs 308 prix
 *  se contredisaient et étaient tous retirés. Placer la seule A77/N ne va pas non plus : le trajet Paris → Montargis
 *  par l'A77 frôle la gare au bout de la section payante et recevait le ticket de l'A19 (14,40 €), alors qu'il sort à
 *  la barrière du Val-de-Loing (environ 4 €), absente des grilles. Sans position, le tarif au km reste. */
export const SANS_POSITION = new Set(['GONDREVILLE A77/N', 'GONDREVILLE A77/S', 'GONDREVILLE LA FRANCHE NORD', 'GONDREVILLE LA FRANCHE SUD',
  // 3.4.3 : à Saint-Michel-de-Maurienne (A43), l'échangeur et la barrière partagent la même place de péage ; l'échangeur
  // coûte 2 € de moins vers les 9 destinations. Fondus, leurs prix s'annulaient. Seule la barrière, que franchit le
  // trafic de passage, garde une position ; une entrée depuis la ville paierait 2 € de trop.
  'ST MICHEL MAURIENNE ECH']);
/** Barrières d'un système ouvert (3.5.0) : on y paie un prix fixe, sans ticket d'entrée, et la grille n'a aucun couple
 *  de gare à gare pour elles. Le prix du passage est celui d'un couple de la grille entre deux points du système, de
 *  part et d'autre de la barrière : [nom de grille de la barrière] → [entrée, sortie]. Le couple qui porte le nom de la
 *  barrière n'est pas toujours le bon : chez Escota, « AUBAGNE EST → LA CIOTAT » (1,40 €) est la sortie de La Ciotat ;
 *  le passage de la barrière est « AUBAGNE EST → LE CASTELLET » (2,60 €). Chaque prix est vérifié sur des itinéraires
 *  publiés (Mappy, Ulys, décembre 2026). */
export const OUVERTES = {
  'MURET': ['MURET', 'TOULOUSE OUEST'],                // A64, 1,80 €
  'TOULOUSE EST': ['TOULOUSE EST', 'A68/A680'],        // A68, 1,70 €
  'BENESSE': ['BENESSE', 'ST GEOURS DE MAREMNE'],      // A63, 4,30 €
  'THENON': ['THENON', 'PERIGUEUX EST'],               // A89, 8,60 €
  'ANCENIS': ['ANGERS', 'NANTES'],                     // A11, 10,40 € (« ANCENIS → ANGERS », 5,20 €, part de l'échangeur)
  'LA CIOTAT': ['AUBAGNE EST', 'LE CASTELLET'],        // A50, 2,60 €
  'BANDOL': ['LE CASTELLET', 'PONT DES GAUX'],         // A50, 2,60 €
  'ANTIBES': ['MANDELIEU', 'ST LAURENT'],              // A8, 3,50 € (« MANDELIEU → ANTIBES », 1,70 €, va à l'échangeur)
  'LA TURBIE': ['NICE EST', 'MENTON'],                 // A8, 3,40 € (« NICE EST → LA TURBIE », 1,20 €, va à l'échangeur)
  'LE CROZET': ['LE CROZET', 'Système Ouvert'],        // A51, 4,50 € (AREA : prix de la barrière en système ouvert)
  'NICE ST ISIDORE': ['ST LAURENT', 'NICE EST']        // A8, 1,50 € (3.5.1)
};
/** Gares absentes du référentiel (récentes, ou oubliées) : autoroute, position et type, d'après OpenStreetMap
 *  (© contributeurs OpenStreetMap, ODbL). 3.4.0 : bâtiment de la gare de péage ou échangeur (Photon) ; 3.4.1 : nœud
 *  « gare de péage » franchi sur un trajet du serveur Valhalla depuis la ville (Overpass refuse les sessions d'essai).
 *  3.4.2 : audit du référentiel contre un export OpenStreetMap des gares de péage (476 positions sur 481 à moins de
 *  1,5 km d'une gare OSM). Quatre barrières recalées sur la gare OSM (Pouilly-en-Auxois était 9,7 km trop au nord, sur
 *  l'A6 ; Val de Saône, Saint-Exupéry et Saint-Arnoult, 1,6 à 6 km le long de l'autoroute) ; Deux-Chaises (A79, sortie
 *  34 : prix de Montmarault + 0,40 €), absente, est traversée par le trajet Moulins → Clermont : barrière. */
export const POSITIONS = {
  'POUILLY-EN-AUXOIS': ['A6', 47.25249, 4.56116, 'B'], 'VAL DE SAONE': ['A406', 46.2954, 4.89783, 'B'],
  'SAINT EXUPERY': ['A432', 45.67273, 5.05143, 'B'],
  'PARIS (LA FOLIE BESSIN)': ['A10', 48.55324, 1.93063, 'B'], 'LA FOLIE-B/PARIS': ['A10', 48.55324, 1.93063, 'B'],
  'DEUX CHAISES': ['A79', 46.37033, 3.02745, 'B'], 'DEUX-CHAISES': ['A79', 46.37033, 3.02745, 'B'],
  // 3.4.3 : barrière de Montreuil-aux-Lions (A4) sur ses cabines ; le référentiel la place entre elles et l'échangeur
  // n° 19 (moyenne de ses deux sens), sur la boucle de sortie : une entrée à l'échangeur aurait payé la barrière.
  'MONTREUIL AUX LIONS': ['A4', 49.00987, 3.14571, 'B'], 'BARRIERE DE MONTREUIL AUX LIONS': ['A4', 49.00987, 3.14571, 'B'],
  // 3.5.1 : gares de l'A52 (Escota), absentes du référentiel, sur leurs cabines. Barrière d'Aubagne : ticket pris là,
  // 18,40 € au Capitou (Mappy, Aubagne → Cannes). Belcodène : cabines sur la bretelle de la sortie 33, échangeur
  // (2,10 € depuis Aubagne, Mappy, Aubagne → Fuveau) ; en barrière, Aix → Aubagne y aurait payé un ticket de trop.
  'AUBAGNE EST': ['A52', 43.32431, 5.59829, 'B'], 'BELCODENE': ['A52', 43.41787, 5.5753, 'E'],
  'CHALON CENTRE': ['A6', 46.80249, 4.82984, 'E'], 'ILLIERS COMBRAY': ['A11', 48.29442, 1.27027, 'E'],
  'REIMS SUD': ['A4', 49.2052, 4.00643, 'E'], 'ST QUENTIN FAL. BRETELLE': ['A43', 45.65565, 5.09794, 'E'],
  'AGEN OUEST': ['A62', 44.18576, 0.5447, 'E'],
  'GIDY': ['A10', 47.96699, 1.85157, 'E'], 'CONNERRE': ['A11', 48.07543, 0.47929, 'E'],
  'LE MANS CENTRE UNIVERSITE': ['A11', 48.0217, 0.12745, 'E']
};

/** Lambert 93 → [lat, lon] (formules IGN, ellipsoïde GRS80). */
export function wgs84(x, y) {
  const n = 0.7256077650532670, C = 11754255.426096, Xs = 700000, Ys = 12655612.049876, e = 0.0818191910428158;
  const dx = x - Xs, dy = y - Ys, R = Math.hypot(dx, dy), g = Math.atan(dx / -dy);
  const lon = 3 * Math.PI / 180 + g / n, L = -Math.log(Math.abs(R / C)) / n;
  let phi = 2 * Math.atan(Math.exp(L)) - Math.PI / 2;
  for (let i = 0; i < 12; i++) {
    const es = e * Math.sin(phi);
    phi = 2 * Math.atan(((1 + es) / (1 - es)) ** (e / 2) * Math.exp(L)) - Math.PI / 2;
  }
  return [+(phi * 180 / Math.PI).toFixed(5), +(lon * 180 / Math.PI).toFixed(5)];
}
const dkm = (a, b) => Math.hypot((b[1] - a[1]) * 111.32 * Math.cos((a[0] + b[0]) / 2 * Math.PI / 180), (b[0] - a[0]) * 110.57);

/** Fichier APRR : entrée coupée au premier espace. Recolle et recoupe entre deux noms connus (vus comme sortie). */
export function repare(lignes) {
  const vus = new Map();
  for (const r of lignes) vus.set(r.gare_sortie, (vus.get(r.gare_sortie) || 0) + 1);
  const connus = new Set([...vus].filter(([, c]) => c >= 5).map(([n]) => n));
  const out = [];
  let perdus = 0;
  for (const r of lignes) {
    const mots = `${r.gare_entree} ${r.gare_sortie}`.split(' ');
    const coupes = [];
    for (let k = 1; k < mots.length; k++) {
      const e = mots.slice(0, k).join(' '), s = mots.slice(k).join(' ');
      if (connus.has(e) && connus.has(s)) coupes.push([e, s]);
    }
    if (coupes.length === 1) out.push({ ...r, gare_entree: coupes[0][0], gare_sortie: coupes[0][1] });
    else perdus++;
  }
  return { lignes: out, perdus };
}

async function main() {
  // 1. Gares du référentiel, regroupées par autoroute, nom et type (les deux sens d'une barrière : une gare).
  const brutes = new Map();
  for (const g of csv(await lire('gares'), ';')) {
    const r = g.route || '';
    const a = r[0] === 'A' ? 'A' + parseInt(r.slice(1, 5), 10) : r.slice(2, 4) === 'A9' ? 'A' + parseInt(r.slice(4, 7), 10) : null;
    if (!a) continue;
    const nom = nomGare(g.nomGare.replace(/\uFFFD/g, 'e'));   // accent perdu dans le fichier (« Chamb\uFFFDry Nord », 3.4.0)
    const k = `${a}|${norm(nom)}|${g.typeGare}`;
    if (!brutes.has(k)) brutes.set(k, { a, nom, n: norm(nom), type: g.typeGare === 'Bpv' ? 'B' : 'E', x: 0, y: 0, c: 0 });
    const s = brutes.get(k); s.x += nombre(g.x); s.y += nombre(g.y); s.c++;
  }
  const stations = [...brutes.values()].map(s => ({ ...s, p: wgs84(s.x / s.c, s.y / s.c) }));

  // 2. Grilles : couples entrée → sortie, classes 1 et 2.
  const couples = [], autorouteDe = new Map();   // nom de grille → autoroutes citées (Vinci)
  const noter = (nom, a) => { if (!a) return; a = a.replace(/^(A\d+)N$/, '$1');   // « A7N » : A7 (nord de Vienne)
    if (!autorouteDe.has(nom)) autorouteDe.set(nom, new Set()); autorouteDe.get(nom).add(a); };
  const ren = (soc, nom) => RENOMME[soc]?.[nom] || nom;
  const aprr = repare(csv(await lire('aprr'), ','));
  console.error(`APRR : ${aprr.lignes.length} couples réparés, ${aprr.perdus} perdus`);
  for (const r of aprr.lignes) couples.push({ e: ren('aprr', r.gare_entree), s: ren('aprr', r.gare_sortie), p1: nombre(r.tarif_classe_1), p2: nombre(r.tarif_classe_2), src: 'aprr' });
  for (const r of csv(await lire('area'), ',')) couples.push({ e: ren('area', r.libelle_gare_entree), s: ren('area', r.libelle_gare_sortie), p1: nombre(r.tarif_classe_1), p2: nombre(r.tarif_classe_2), src: 'area' });
  for (const soc of ['asf', 'escota', 'cofiroute']) {
    for (const r of csv(await lire(soc), ';')) {
      const e = ren(soc, r.nom_entree.trim()), s = ren(soc, r.nom_sortie.trim());
      noter(e, r.autoroute_entree); noter(s, r.autoroute_sortie);
      couples.push({ e, s, p1: nombre(r.classe1), p2: nombre(r.classe2), src: soc });
    }
  }

  // 3. Position de chaque nom de grille : gare du référentiel au même nom (sur la même autoroute si on la connaît).
  const noms = [...new Set(couples.flatMap(c => [c.e, c.s]))];
  const place = new Map();
  let sans = [];
  for (const nom of noms) {
    if (SANS_POSITION.has(nom)) { sans.push(nom); continue; }
    if (POSITIONS[nom]) { const [a, la, lo, t] = POSITIONS[nom]; place.set(nom, { pos: [[la, lo, t]], a }); continue; }
    if (ALIAS[nom]) {   // nom du référentiel donné à la main
      const [n, a] = ALIAS[nom], ns = [n].flat().map(norm), cand = stations.filter(s => s.a === a && ns.includes(s.n));
      if (cand.length) { place.set(nom, { pos: cand.map(s => [s.p[0], s.p[1], s.type]), a }); continue; }
    }
    const as = autorouteDe.get(nom), [v1, v2, v3] = variantes(nom);
    // Même nom, sur l'autoroute de la grille d'abord ; à défaut ailleurs (la gare de « NIMES-O », grille de l'A9, est
    // rangée sur l'A54 dans le référentiel) ; puis par début de nom ; la première variante qui trouve l'emporte.
    const exact = (vs, ok) => stations.filter(s => ok(s) && vs.includes(s.n));
    const debut = (vs, ok) => stations.filter(s => ok(s) && vs.some(v => (s.n.startsWith(v) && v.length >= 5) || (v.startsWith(s.n) && s.n.length >= 5)));
    // Un début de nom ne cherche ailleurs que si la grille ne dit pas l'autoroute (3.4.0 : « BEAUMONT SUR SARTHE »,
    // grille de l'A28, tombait sur la barrière de Beaumont, sur l'A4).
    const surA = s => !as || as.has(s.a), partout = () => true, ailleurs = as ? surA : partout;
    let cand = [];
    for (const essai of [() => exact(v1, surA), () => exact(v1, partout), () => exact(v2, surA), () => exact(v2, partout),
      () => debut(v1, surA), () => debut(v1, ailleurs), () => debut(v2, surA), () => debut(v2, ailleurs), () => exact(v3, surA), () => exact(v3, partout)]) {
      cand = essai();
      if (cand.length) break;
    }
    // Un nom de grille peut couvrir plusieurs gares (« ORANGE » : Orange Nord, Centre et Sud, même prix) : toutes
    // gardées, à moins de 15 km les unes des autres ; au-delà, homonymes sur deux autoroutes : ambigu, on s'abstient.
    if (cand.length && cand.every(s => dkm(s.p, cand[0].p) < 15)) {
      place.set(nom, { pos: cand.map(s => [s.p[0], s.p[1], s.type]), a: cand[0].a });
    } else sans.push(nom);
  }
  const placesCouples = couples.filter(c => place.has(c.e) && place.has(c.s)).length;
  console.error(`Noms de grille : ${noms.length}, placés ${place.size}, sans position ${sans.length} ; couples dont les deux gares sont placées : ${placesCouples} / ${couples.length}`);
  console.error('Sans position (extrait) : ' + sans.slice(0, 80).join(' · '));

  // 4. Sortie compacte : gares [nom, lat, lon, type, autoroute] ; couples par entrée : [sortie, classe 1 ×10, classe 2 ×10].
  // Noms qui tombent sur les mêmes gares (« VIERZON-NORD » chez APRR, « VIERZON NORD » chez Cofiroute) : une gare.
  const index = new Map(), gares = [], parPosition = new Map();
  for (const nom of noms) {
    if (!place.has(nom)) continue;
    const q = place.get(nom), cle = q.pos.map(([la, lo]) => `${la},${lo}`).sort().join(';');
    if (!parPosition.has(cle)) { parPosition.set(cle, gares.length); gares.push([nom, q.a, ...q.pos.flat()]); }
    index.set(nom, parPosition.get(cle));
  }
  // Un couple vu avec deux prix (deux points de péage confondus : une gare et sa barrière, « SILLE LE GUILLAUME /
  // SABLE » et « / MAMERS ») est retiré : douteux, le tarif au km reste pour lui.
  const tarifs = new Map(), douteux = new Set();
  let ecarts = 0;
  for (const c of couples) {
    const i = index.get(c.e), j = index.get(c.s);
    if (i === undefined || j === undefined || i === j || !(c.p1 > 0)) continue;
    const k = `${i}>${j}`;
    if (!tarifs.has(k)) tarifs.set(k, [i, j, Math.round(c.p1 * 10), Math.round(c.p2 * 10), c.src]);
    else if (tarifs.get(k)[2] !== Math.round(c.p1 * 10)) { ecarts++; douteux.add(k); if (process.env.ECARTS) console.error(`écart ${c.e} → ${c.s} : ${tarifs.get(k)[2] / 10} (${tarifs.get(k)[4]}) / ${c.p1} (${c.src})`); }
  }
  for (const k of douteux) tarifs.delete(k);
  console.error(`Couples vus avec deux prix différents : ${douteux.size}, retirés`);
  const parEntree = gares.map(() => []);
  for (const [i, j, p1, p2] of tarifs.values()) parEntree[i].push(j, p1, p2);
  // Barrières à prix fixe (OUVERTES) : la gare (une barrière placée) et le prix du couple qui la traverse.
  const barrieres = [];
  for (const [nom, [e, s]] of Object.entries(OUVERTES)) {
    const i = index.get(nom), c = couples.find(c => (c.e === e && c.s === s) || (c.e === s && c.s === e));
    const g = gares[i], barriere = g && g.some((x, k) => k >= 4 && (k - 4) % 3 === 0 && x === 'B');
    if (i === undefined || !barriere || !c) { console.error(`Barrière ouverte ${nom} : ${i === undefined ? 'sans position' : !barriere ? 'pas une barrière' : `couple ${e} → ${s} absent`}`); continue; }
    barrieres.push([i, Math.round(c.p1 * 10), Math.round(c.p2 * 10)]);
  }
  console.log(`// Fichier généré par outils/gares.mjs : ne pas modifier à la main.
// Prix du ticket de gare à gare (classe 1 et classe 2, en dixièmes d'euro), tarifs ${ANNEE}, et position des gares.
// Sources : data.gouv.fr (« Tarifs autoroutes APRR » : APRR et AREA, Licence Ouverte 2.0 ; « Gares de péage du réseau
// routier national concédé », ODC-BY), tarifs internes publiés par VINCI Autoroutes (ASF, Escota, Cofiroute / Arcour) et,
// pour quelques gares absentes du référentiel, position © contributeurs OpenStreetMap (ODbL).
export const GARES_ANNEE = ${ANNEE};
/** Gares : [nom, autoroute, puis lat, lon, type (E échangeur, B barrière pleine voie) de chaque gare de ce nom]. */
export const GARES = ${JSON.stringify(gares)};
/** Pour chaque gare d'entrée (même indice que GARES) : sortie, prix classe 1, prix classe 2, à la suite. */
export const TICKETS = ${JSON.stringify(parEntree)};
/** Barrières d'un système ouvert, à prix fixe : gare (indice dans GARES), prix classe 1, prix classe 2. */
export const BARRIERES = ${JSON.stringify(barrieres)};`);
  console.error(`${gares.length} gares, ${tarifs.size} couples, ${barrieres.length} barrières à prix fixe`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
