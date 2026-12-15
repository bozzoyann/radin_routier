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
//   - Sanef et SAPN (3.6.0) : grilles PDF « Grilles des tarifs de péage » (autoroutes.sanef.com), téléchargées à la
//     main (le site refuse les robots) et lues par outils/sanef.mjs dans outils/grilles/sanef.csv et sapn.csv.
//   - A'liénor (A65, 3.8.0) : grille de l'arrêté tarifaire annuel des petites sociétés (Journal officiel), lue par
//     outils/jo.mjs dans outils/grilles/alienor.csv ; ATMB (A40, 3.10.0) : même arrêté, outils/grilles/atmb.csv ;
//     Atlandes (A63, 3.7.0) : prix du même arrêté, dans A_LA_MAIN ; de même l'A150 (ALBEA) et les portiques de l'A79
//     (ALIAE, 3.23.0).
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
// Sanef et SAPN (3.6.0) : grilles PDF téléchargées à la main (le site refuse les robots), lues par outils/sanef.mjs.
const LOCAUX = { sanef: new URL('./grilles/sanef.csv', import.meta.url), sapn: new URL('./grilles/sapn.csv', import.meta.url),
  // A65 (3.8.0) et ATMB (A40, 3.10.0) : grilles de l'arrêté tarifaire annuel (Journal officiel), lues par outils/jo.mjs.
  alienor: new URL('./grilles/alienor.csv', import.meta.url), atmb: new URL('./grilles/atmb.csv', import.meta.url),
  // A88 (3.11.0) : même arrêté ; seul le couple de la barrière de Ronai sert (voir OUVERTES).
  alicorne: new URL('./grilles/alicorne.csv', import.meta.url),
  // A28, ALIS (3.11.0) : même arrêté ; les couples avec Cofiroute (Alençon → Rouen) y sont déjà, ceux du nord manquaient
  // (Bernay → A13, 6,60 €). Noms ramenés à ceux de Cofiroute (RENOMME).
  alis: new URL('./grilles/alis.csv', import.meta.url) };
const ANNEE = 2026;

const dossier = process.argv[2];
async function lire(nom) {
  if (LOCAUX[nom]) return readFileSync(LOCAUX[nom], 'utf8');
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
  'NICE ST ISIDORE': ['Saint Isidore', 'A8'],
  // 3.6.0 : grilles Sanef et SAPN, aux noms commerciaux (« ARRAS NORD », « SAINT-QUENTIN SUD »). Noms du référentiel
  // d'après la grille de modulation de l'A1 (mêmes prix, colonnes aux noms des gares : Thélus, Gauchy, Courbes…).
  'SAINT-OMER N°3': [['Audomarois A', 'Audomarois B'], 'A26'], 'AIRE-SUR-LA-LYS N°4': ['Therouanne', 'A26'],
  'BÉTHUNE N°6': ['Le Bethunois', 'A26'], 'NŒUX-LES-MINES N°6.1': ['Noeux-les-Mines', 'A26'], 'LIÉVIN N°6.2': ['Le Lievinois', 'A26'],
  'ARRAS NORD (A26) N°7': ['Thelus', 'A26'], 'SAINT-QUENTIN NORD N°10': ['Saint Quentin La Vallee', 'A26'],
  'SAINT-QUENTIN SUD N°11': ['Gauchy', 'A26'], 'LA FÈRE N°12': ['Courbes', 'A26'], 'LAON N°13': ['Laon Chambry', 'A26'],
  'GUIGNICOURT N°14': ["Vallee de l'Aisne", 'A26'], 'GARE TGV N°53': ['Santerre', 'A29'], 'CAMBRAI N°14': ['Fontaine Notre-Dame', 'A2'],
  'ARRAS EST (A1) N°15': ["L'Arrageois", 'A1'], 'ALBERT N°13.1': ['Maurepas', 'A1'], 'COMPIÈGNE OUEST N°10': ['Arsy', 'A1'],
  'PONT-SAINTE-MAXENCE N°9': ['Chevrieres', 'A1'],
  // Sortie de Senlis : seulement sa demi-gare de Bonsecours ; l'autre est sur la place de la barrière de Chamant (OSM),
  // qu'un trajet Paris → Lille aurait pu prendre pour son entrée (14,90 € au lieu de 18,90 €).
  'SENLIS N°8': ['Senlis-Bonsecours', 'A1'],
  'BOULOGNE SUD N°28': ['Isques', 'A16'], 'VALLÉE DE LA NIÈVRE N°21': ['Flixecourt', 'A16'],
  "NEUFCHÂTEL-EN-BRAY (A28) (péage d'Haudricourt)": ['Haudricourt', 'A29'],
  // A4 : l'échangeur de Montreuil-aux-Lions (pas la barrière, voir RENOMME), Charmont (limite APRR), Saint-Avold (l'échangeur
  // n° 37, pas la barrière voisine). « METZ (A31) » est la barrière de Beaumont, nommée « BEAUMONT » chez APRR : mêmes
  // prix (APRR, d'Ambérieu, Arlay ou Avallon : Beaumont − Charmont = 22,10 € = Charmont → Metz chez Sanef).
  'MONTREUIL-AUX-LIONS N°19': ['Montreuil bretelles', 'A4'], 'CHARMONT-SOUS-BARBUISE N°22': ['Charmont-s-Barbuise', 'A26'],
  'SAINT-AVOLD N°37': ['Saint-Avold B', 'A4'], 'METZ (A31)': ['Beaumont', 'A4'],
  // SAPN : les bouts de l'A29 nord sont des barrières (Épretot pour Le Havre ; Cottévrard, « Saint-Saëns » chez OSM) ;
  // Paris : les sorties 7 à 12 passent toutes la barrière de Buchelay ; Honfleur (A29 sud) : barrière de Quetteville
  // (mêmes prix que Chenard, sa voisine) ; Bourneville : l'échangeur sur l'A13, la barrière principale est celle de
  // Tancarville (A131, vers Le Havre). Dozulé, Beuzeville, Heudebouville : barrière et échangeur, une gare.
  'LE HAVRE N°5 / A131': ['Epretot', 'A29'], 'ST-SAËNS N°10 / A28': ['Cottevrard', 'A29'],
  'POISSY / ORGEVAL N°7 à MANTES-SUD N°12': ['Buchelay', 'A13'], 'LA RIVIÈRE-SAINT-SAUVEUR N°3 (A29)': ['Quetteville', 'A29'],
  'BOURNEVILLE N°26': ['Bourneville Annexe', 'A13'], 'TANCARVILLE (A131)': ['Bourneville', 'A131'],
  'DOZULÉ N°30': [['Dozule', 'Dozule Echangeur'], 'A13'], 'HEUDEBOUVILLE N°18': [['Heudebouville', 'Heudebouville Echangeur'], 'A13'],
  'BEUZEVILLE N°28': [['Beuzeville', 'Beuzeville Echangeur Caen', 'Beuzeville Echangeur Rouen'], 'A13'],
  'PEAGE DE MONTESSON TARIF DE BASE': ['Montesson', 'A14'],
  // 3.7.0 : barrières d'Atlandes (A63), un point par sens au référentiel.
  'SAUGNACQ-ET-MURET': [['BPV Nord S1 (SAUGNACQ ET MURET)', 'BPV Nord S2 (SAUGNACQ ET MURET)'], 'A63'],
  'CASTETS': [['BPV Sud S1 (CASTETS)', 'BPV Sud S2 (CASTETS)'], 'A63'],
  // 3.7.0 : A65 (A'liénor, grille du Journal officiel). Mont-de-Marsan : la gare du Caloy ; Aire-sur-l'Adour centre :
  // voir POSITIONS.
  'Bazas': ['Gare de peage Bazas', 'A65'], 'Captieux': ['Gare de peage Captieux', 'A65'],
  'Roquefort': ['Gare de peage Roquefort', 'A65'], 'Mont-de-Marsan': ['Gare de peage Le Caloy', 'A65'],
  "Aire-sur-l'Adour Sud": ["Gare de peage Aire sur l'Adour Sud", 'A65'], 'Garlin': ['Gare de peage Garlin', 'A65'],
  'Thèze': ['Gare de peage Theze', 'A65']
};
/** Même nom, autre gare selon la grille (3.4.3). À Montreuil-aux-Lions (A4), APRR nomme « MONTREUIL (REIMS) »
 *  l'échangeur et « MONTREUIL AUX LIONS » la barrière ; Cofiroute nomme « MONTREUIL AUX LIONS » l'échangeur et
 *  « BARRIERE DE MONTREUIL AUX LIONS » la barrière. Preuve par les prix, avec Château-Thierry pour repère commun :
 *  échangeur = Château-Thierry + 2,60 € et barrière = + 4,80 €, vers toutes les destinations des deux grilles. Rangés
 *  sous un seul nom, les trois se fondaient en une gare aux 252 prix contradictoires, tous retirés. */
export const RENOMME = { cofiroute: { 'MONTREUIL AUX LIONS': 'MONTREUIL (REIMS)' },
  alis: { 'Alençon': 'ALENCON NORD', 'Sées': 'SEES', 'Gacé': 'GACE', 'Broglie': 'ORBEC', 'Bernay': 'BERNAY',
    'Brionne': 'BRIONNE', 'A13': 'ROUMOIS' } };
/** Noms de grille laissés sans position (3.4.2). Gondreville (A19, à l'échangeur de l'A77) a deux gares au même point,
 *  A77/N et A77/S, dont les prix diffèrent de 4,50 € vers toutes les destinations : fondues en une gare, leurs 308 prix
 *  se contredisaient et étaient tous retirés. Placer la seule A77/N ne va pas non plus : le trajet Paris → Montargis
 *  par l'A77 frôle la gare au bout de la section payante et recevait le ticket de l'A19 (14,40 €), alors qu'il sort à
 *  la barrière du Val-de-Loing (environ 4 €), absente des grilles. Sans position, le tarif au km reste. Les noms de
 *  Cofiroute (« GONDREVILLE LA FRANCHE NORD / SUD ») sont placés depuis la 3.15.0 sur leurs bretelles (POSITIONS, type « R »). */
// 3.13.0 : bretelles à péage lues pour RAMPES seulement (une gare sans ticket passerait pour l'entrée ou la sortie
// d'un trajet qui la frôle) : 'CROTTET', 'GENAY', 'LE TOURNEAU', 'MIONNAY', 'VALLÉE DE LA HEM N°2', 'LA NEUVILLETTE N°15',
// 'SURVILLIERS / SAINT-WITZ N°7', 'PEAGE DE CHAMBOURCY' (3.14.0) (en tête de la liste ci-dessous).
export const SANS_POSITION = new Set(['CROTTET', 'GENAY', 'LE TOURNEAU', 'MIONNAY', 'VALLÉE DE LA HEM N°2', 'LA NEUVILLETTE N°15',
  'SURVILLIERS / SAINT-WITZ N°7', 'PEAGE DE CHAMBOURCY', 'GONDREVILLE A77/N', 'GONDREVILLE A77/S',
  // 3.4.3 : à Saint-Michel-de-Maurienne (A43), l'échangeur et la barrière partagent la même place de péage ; l'échangeur
  // coûte 2 € de moins vers les 9 destinations. Fondus, leurs prix s'annulaient. Seule la barrière, que franchit le
  // trafic de passage, garde une position ; une entrée depuis la ville paierait 2 € de trop.
  'ST MICHEL MAURIENNE ECH',
  // 3.6.0 : Sanef et SAPN. Sortie n° 15 de Coutevroult (A4) : le nom tombait sur la barrière voisine, dont les prix
  // diffèrent de 2,40 € (30 couples contradictoires). Saint-Romain-de-Colbosc (A29) : même place de péage que la barrière
  // d'Épretot (moins de 250 m), comme à Saint-Michel ; la barrière garde sa position. Plateau (A29, Honfleur) : le
  // référentiel n'a qu'un Plateau, sur l'A16 à Boulogne.
  'COUTEVROULT N°15', 'ST-ROMAIN-DE-COLBOSC N°6', 'PLATEAU N°2 (A29)',
  // 3.10.0 : ATMB (A40). Autour de Genève, de Saint-Julien à Annemasse, l'A40 est gratuite (« 0,00 » dans la grille) :
  // ses échangeurs n'ouvrent ni ne ferment un ticket ; Annemasse est placée à la barrière de Nangy (voir POSITIONS).
  // Châtillon : limite avec APRR, sans sortie. Le Fayet et le tunnel du Mont-Blanc : au-delà de Sallanches, la carte
  // marque l'A40 gratuite (« 0,00 » depuis Sallanches).
  'Chatillon', 'Genève', 'Archamps', 'Gaillard', 'Le Fayet', 'Origine',
  // 3.11.0 : A88. Au nord, système ouvert : on paie à la barrière de Ronai (OUVERTES) ; les sorties de Nécy (1,80 €
  // depuis Falaise) ont leurs cabines sur les bretelles, à 50-90 m de l'autoroute : comptées comme bretelles (RAMPES,
  // 3.17.0), pas comme gares. Au sud, la grille
  // Cofiroute vend déjà les tickets (« ARGENTAN », « SEES ») : les noms de l'arrêté resteraient en double.
  'Falaise Ouest', 'Falaise sud', 'Nécy', 'Argentan ouest', 'Argentan sud', 'Mortrée', 'Sées']);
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
  // A63 au Pays basque (3.12.0) : barrières pleine voie de Biarritz (Bayonne ↔ Saint-Jean-de-Luz) et de Biriatou
  // (Saint-Jean-de-Luz ↔ frontière). Prix de la grille ASF, pas encore vus sur un itinéraire publié.
  'BIARRITZ BARRIERE': ['BIARRITZ BARRIERE', 'BAYONNE'], // A63, 2,80 €
  'BIRIATOU': ['BIRIATOU', 'ST JEAN DE LUZ'],          // A63, 2,00 €
  'THENON': ['THENON', 'PERIGUEUX EST'],               // A89, 8,60 €
  'ANCENIS': ['ANGERS', 'NANTES'],                     // A11, 10,40 € (« ANCENIS → ANGERS », 5,20 €, part de l'échangeur)
  'LA CIOTAT': ['AUBAGNE EST', 'LE CASTELLET'],        // A50, 2,60 €
  'BANDOL': ['LE CASTELLET', 'PONT DES GAUX'],         // A50, 2,60 €
  'ANTIBES': ['MANDELIEU', 'ST LAURENT'],              // A8, 3,50 € (« MANDELIEU → ANTIBES », 1,70 €, va à l'échangeur)
  'LA TURBIE': ['NICE EST', 'MENTON'],                 // A8, 3,40 € (« NICE EST → LA TURBIE », 1,20 €, va à l'échangeur)
  'LE CROZET': ['LE CROZET', 'Système Ouvert'],        // A51, 4,50 € (AREA : prix de la barrière en système ouvert)
  // A77, barrière du Val-de-Loing, à Dordives (3.12.3) : APRR, « DORDIVES → Système Ouvert », 6,00 € ; sa distance
  // tarifaire (61,5 km) est celle de Fleury-en-Bière, sur la même échelle que Fleury → Nemours (45,9 km) : le ticket pris
  // à Fleury s'y rend. Prix de la grille, pas vu sur un itinéraire publié.
  'DORDIVES': ['DORDIVES', 'Système Ouvert'],        // A77, 6,00 €
  // A432, 2,30 € (AREA, 3.12.4) : barrière pleine voie de Saint-Exupéry, entre l'A42 et l'A43 ; cabines à 80-100 m du
  // tracé (barrière large, deux sens écartés). « CHESNES → Système Ouvert », même prix, même distance : la sortie de
  // Chesnes, à l'autre bout de la même section, hors compte.
  'SAINT EXUPERY': ['SAINT EXUPERY', 'Système Ouvert'],
  // 3.16.0 : APRR, La Boisse (place de La Côtière, A432), 2,40 € pour qui arrive sans ticket (de l'A46 après Limas :
  // Mâcon Sud → Grenoble) ; elle vend aussi des tickets (Mâcon Nord → La Boisse 12,50 €), payés à la place du prix fixe
  // quand le trajet en a un en main (« ticket » : tickets.js, res.aussiTicket).
  'LA BOISSE': ['LA BOISSE', 'Système Ouvert', 'ticket'],
  // 3.12.3, autres barrières pleine voie d'APRR rangées en système ouvert (une ligne chacune, perdues jusque-là) ;
  // prix de la grille. Les sorties (Le Tourneau, Gerzat-Ville, Genay…) restent hors compte, comme ailleurs.
  'MYENNES': ['MYENNES', 'Système Ouvert'],          // A77, 4,20 € (vers Cosne-sur-Loire)
  'QUINCIEUX BARRIERE': ['QUINCIEUX BARRIERE', 'Système Ouvert'],   // A46, 3,60 €
  'VICHY': ['VICHY', 'Système Ouvert'],              // A719, 1,20 €
  'FONTAINE-LARIVIERE': ['FONTAINE-LARIVIERE', 'Système Ouvert'],   // A36, 3,10 € (Belfort)
  'NICE ST ISIDORE': ['ST LAURENT', 'NICE EST'],       // A8, 1,50 € (3.5.1)
  // A14, 10,80 € (3.6.0, SAPN ; 6,60 € en semaine de 10 h à 16 h et de 21 h à 6 h : le tarif de base est gardé)
  'PEAGE DE MONTESSON TARIF DE BASE': ['PEAGE DE MONTESSON TARIF DE BASE', 'Système Ouvert'],
  // A63, Atlandes, 4,40 € chacune (3.7.0, A_LA_MAIN)
  'SAUGNACQ-ET-MURET': ['SAUGNACQ-ET-MURET', 'Système Ouvert'], 'CASTETS': ['CASTETS', 'Système Ouvert'],
  // A88, Alicorne (3.11.0) : barrière pleine voie de Ronai, à Nécy (Falaise → Argentan, 4,60 €) ; nom donné ici (absent
  // de la grille), placé dans POSITIONS. Le sud de l'A88 (Argentan → Sées, 4,10 €) est déjà dans les tickets Cofiroute.
  'RONAI A88': ['Falaise Ouest', 'Argentan ouest'],
  // 3.23.0 : A150 (ALBEA), barrière unique entre Écalles-Alix et Barentin, 4,20 € (A_LA_MAIN).
  'A150 BARENTIN': ['A150 BARENTIN', 'Système Ouvert'],
  // 3.23.0 : A79 (ALIAE), flux libre : à chaque point de péage, un portique de part et d'autre de l'échangeur (« Ouest »,
  // « Est ») ; qui franchit les deux paie le prix « Transit » (TRANSITS), moins que la somme (A_LA_MAIN).
  ...Object.fromEntries(['LE MONTET', 'MONTBEUGNY', 'MOLINET'].flatMap(p => ['OUEST', 'EST'].map(c => [`${p} ${c} A79`, [`${p} ${c} A79`, 'Système Ouvert']])))
};
/** Portiques d'un même point de péage en flux libre (A79, 3.23.0) : [nom, portique ouest, portique est, prix classe 1 et
 *  classe 2 de qui franchit les deux], d'après l'annexe XII de l'arrêté tarifaire (Journal officiel du 30 janvier 2026). */
export const TRANSITS = [
  ['LE MONTET A79', 'LE MONTET OUEST A79', 'LE MONTET EST A79', 1.2, 2.0],
  ['MONTBEUGNY A79', 'MONTBEUGNY OUEST A79', 'MONTBEUGNY EST A79', 1.9, 2.8],
  ['MOLINET A79', 'MOLINET OUEST A79', 'MOLINET EST A79', 1.3, 2.0]
];
/** Barrières à prix fixe absentes des grilles en fichier (3.7.0) : [autoroute, prix classe 1, prix classe 2], saisis à
 *  la main d'après l'arrêté du 28 janvier 2026 relatif aux péages (Journal officiel du 30 janvier 2026). Atlandes (A63
 *  entre Salles et Saint-Geours-de-Maremne, annexe IX) : un prix « à chaque barrière », Saugnacq-et-Muret et Castets.
 *  Rangées comme un péage à prix fixe d'AREA, sous la sortie « Système Ouvert » (voir OUVERTES). À revoir chaque année. */
/** Bretelles à péage des systèmes ouverts (3.13.0) : on y paie un prix fixe en entrant ou en sortant par elles (Le
 *  Tourneau, sortie de Montargis sur l'A77, 3,80 €). [nom, entrée, sortie du couple qui donne le prix, puis lat, lon
 *  de chaque cabine]. Cabines d'après OpenStreetMap (export de décembre 2026) : le sens se lit dans la géométrie, une
 *  bretelle sans cabine ne fait pas payer ; tickets.js ne compte une bretelle que si le tracé passe sur une de ses
 *  cabines, au début ou à la fin d'un tronçon payant. Thenon Est (3.14.0) est sur la place même de la barrière : elle la
 *  remplace au début ou à la fin d'un trajet (tickets.js). Laissées de côté : Vienne (ticket de gare à gare) et Lestelle
 *  (sans prix à elles), La Turbie (déjà une gare de la grille ; Monaco, depuis la 3.15.0, pour qui vient de Nice Est), Lussé (le tunnel Maurice-Lemaire, ouvrages.js),
 *  Cruseilles (décision de l'auteur, 3.10.0). */
export const RAMPES = {
  'CROTTET': ['CROTTET', 'Système Ouvert', 46.28664, 4.8702, 46.28678, 4.87001, 46.28671, 4.87008],
  'GENAY': ['GENAY', 'Système Ouvert', 45.90036, 4.81938, 45.90044, 4.81929],
  'GERZAT-VILLE': ['GERZAT-VILLE', 'Système Ouvert', 45.84224, 3.15962, 45.84111, 3.15919, 45.8413, 3.16195, 45.84323, 3.16245, 45.84133, 3.16081],
  'LE TOURNEAU': ['LE TOURNEAU', 'Système Ouvert', 47.99293, 2.67768, 47.99295, 2.67748, 47.99288, 2.67756],
  'MIONNAY': ['MIONNAY', 'Système Ouvert', 45.88304, 4.89898, 45.88308, 4.89908],
  'VILLEFRANCHE-VILLE': ['VILLEFRANCHE-VILLE', 'Système Ouvert', 45.97728, 4.73367, 45.97734, 4.73393, 45.97619, 4.73616, 45.97621, 4.73642, 45.97736, 4.7335],
  'CHESNES': ['CHESNES', 'Système Ouvert', 45.65572, 5.09788, 45.65558, 5.09799],
  'CHIGNIN BRETELLE': ['CHIGNIN BRETELLE', 'Système Ouvert', 45.50921, 6.00635, 45.51332, 6.0028],
  'COUDOUX': ['COUDOUX', 'A8: AIX-EN-PROVENCE', 43.553, 5.23867, 43.55107, 5.23769],
  'LE BOULOU (O)': ['LE BOULOU (O)', 'A9: ESPAGNE', 42.5237, 2.81733, 42.52364, 2.81781, 42.52366, 2.81767, 42.52368, 2.81753],
  'ONDRES': ['ONDRES', 'BAYONNE MOUSSEROLLES', 43.54151, -1.4356, 43.54161, -1.43558],
  'BAYONNE SUD': ['BAYONNE SUD', 'BAYONNE NORD', 43.4622, -1.49845, 43.46231, -1.4985],
  'BIARRITZ ECHANGEUR': ['BIARRITZ ECHANGEUR', 'BAYONNE-S JEAN LUZ N', 43.45032, -1.55454, 43.45047, -1.55446],
  'CAPBRETON': ['CAPBRETON', 'BAYONNE-ST GEOURS M.', 43.62972, -1.3961, 43.62958, -1.39587, 43.63236, -1.39224],
  'MARTEL': ['MARTEL', 'BRIVE', 44.99342, 1.5314, 44.99329, 1.53145],
  'CONDRIEU ENTREE': ['CONDRIEU ENTREE', 'CONDRIEU SORTIE', 45.50521, 4.83904, 45.50581, 4.84228],
  'LA BACHELLERIE SUD': ['LA BACHELLERIE SUD', 'LA BACHELLERIE EST', 45.14814, 1.17473, 45.14804, 1.17469],
  "L'UNION": ["L'UNION", 'ROCADE EST', 43.64523, 1.49791],
  'TONNAY-CHARENTE': ['TONNAY-CHARENTE', 'ROCHEFORT', 46.62727, -1.1545, 45.95487, -0.88138, 45.95516, -0.88097, 46.62712, -1.15447, 45.95503, -0.88119],
  'ST JEAN DE LUZ SUD': ['ST JEAN DE LUZ SUD', 'ST JEAN DE LUZ NORD', 43.37196, -1.67776, 43.37194, -1.67495],
  'TARARE EST ENTREE O': ['TARARE EST ENTREE O', 'TARARE EST SORTIE O', 45.87639, 4.5221, 45.87624, 4.52203],
  'MANSAC': ['MANSAC', 'TERRASSON', 45.15248, 1.37822, 45.15263, 1.37821],
  'THOUARCE': ['MURS ERIGNE', 'THOUARCE', 47.32951, -0.59635],
  'GUICHE': ['URT-BRISCOUS', 'GUICHE', 43.51223, -1.22266, 43.51242, -1.22347],
  'LE CANNET DE MEYREUIL': ['ORIGINE A8', 'LE CANNET DE MEYREUIL', 43.49469, 5.52513, 43.49465, 5.52497],
  'AURIOL': ['AURIOL', 'AUBAGNE EST', 43.36689, 5.64396, 43.36704, 5.64399],
  'CARNOULES': ['CARNOULES', 'ORIGINE A57 TOULON', 43.29345, 6.2004, 43.29345, 6.20056],
  'CAGNES OUEST': ['CAGNES OUEST', 'ST LAURENT', 43.64804, 7.13907, 43.64321, 7.13405],
  'CAGNES EST': ['CAGNES EST', 'ST LAURENT', 43.65934, 7.14864, 43.65917, 7.14859],
  'CASSIS': ['AUBAGNE EST', 'CASSIS', 43.22518, 5.58152, 43.2268, 5.58448],
  'OLLIOULES': ['OLLIOULES', 'PONT DES GAUX', 43.12512, 5.82545, 43.12543, 5.82644],
  'VALLÉE DE LA HEM N°2': ['VALLÉE DE LA HEM N°2', 'Système Ouvert', 50.81977, 2.06161, 50.82097, 2.0638],
  'LA NEUVILLETTE N°15': ['LA NEUVILLETTE N°15', 'Système Ouvert', 49.29793, 3.99802, 49.29786, 3.9978],
  'SURVILLIERS / SAINT-WITZ N°7': ['SURVILLIERS / SAINT-WITZ N°7', 'Système Ouvert', 49.08425, 2.55161, 49.08534, 2.55044],
  'TOURS NORD': ['TOURS NORD', 'TOURS CENTRE', 47.45251, 0.73936, 47.45219, 0.73926],
  'CHAMBRAY': ['CHAMBRAY', 'TOURS CENTRE', 47.349, 0.7041, 47.34928, 0.70323, 47.34907, 0.70388, 47.3492, 0.70344],
  'JOUE-LES-TOURS': ['JOUE-LES-TOURS', 'TOURS CENTRE', 47.33078, 0.68773, 47.33064, 0.6876],
  'MONTS-SORIGNY': ['MONTS-SORIGNY', 'TOURS CENTRE', 47.25442, 0.67092, 47.25457, 0.67091],
  'NEUILLE-PONT-PIERRE': ['NEUILLE-PONT-PIERRE', 'TOURS CENTRE', 47.55542, 0.59566, 47.55548, 0.59576],
  'DRUYE (CANDE)': ['DRUYE (CANDE)', 'TOURS CENTRE (CANDE)', 47.30363, 0.68833, 47.30374, 0.68832],
  'BEAUPREAU-SAINT GERMAIN': ['BEAUPREAU-SAINT GERMAIN', 'ANGERS', 47.43169, -0.81634],
  'SAINT JEAN DE LINIERES': ['SAINT JEAN DE LINIERES', 'ANGERS', 47.46651, -0.686, 47.46658, -0.68607],
  'VIEILLEVILLE': ['VIEILLEVILLE', 'NANTES', 47.29115, -1.4804, 47.29156, -1.48033],
  'DOURDAN': ['DOURDAN', 'PARIS (LA FOLIE BESSIN)', 48.56903, 1.99025, 48.57024, 1.99023],
  // 3.14.0 : cabines du référentiel des gares, recalées sur la route (6 à 8 m). SAPN, A14 : entrée et sortie de Chambourcy.
  'PEAGE DE CHAMBOURCY': ['PEAGE DE CHAMBOURCY', 'Système Ouvert', 48.91241, 2.04601, 48.91195, 2.04537],
  // 3.14.0 : ASF, A89, cabines extérieures de la place de la barrière de Thenon (celles du milieu servent la pleine voie).
  'THENON EST': ['THENON EST', 'PERIGUEUX', 45.15161, 1.16786, 45.15109, 1.16731],
  // 3.15.0 : Escota, A500 : la place de Monaco fait payer ceux qui viennent de Nice Est (point de section, sans cabine).
  'MONACO': ['NICE EST', 'MONACO', 43.74514, 7.37264, 43.74497, 7.37264],
  // 3.17.0 : Alicorne, A88 : bretelles de Nécy, au nord de la barrière de Ronai. Seul le trajet Falaise ↔ Nécy les
  // franchit sans passer la barrière (1,80 €) ; Nécy ↔ Argentan passe Ronai (4,60 €), et la bretelle est alors ignorée.
  'Nécy': ['Falaise Ouest', 'Nécy', 48.8235, -0.13464, 48.82346, -0.13664],
};
export const A_LA_MAIN = {
  'SAUGNACQ-ET-MURET': ['A63', 4.4, 6.6],
  'CASTETS': ['A63', 4.4, 6.6],
  // 3.23.0, même arrêté : A150 (ALBEA, annexe X) ; A79 (ALIAE, annexe XII), un portique seul (sortie ou entrée à
  // l'échangeur du point de péage). Tarif des véhicules « e » (électriques, moins cher) non compté ; portique « Ouest » de
  // Deux-Chaises (0,20 €) : sur une bretelle, pas vu sur les tracés, non compté.
  'A150 BARENTIN': ['A150', 4.2, 6.7],
  'LE MONTET OUEST A79': ['A79', 0.4, 0.7], 'LE MONTET EST A79': ['A79', 1.1, 1.7],
  'MONTBEUGNY OUEST A79': ['A79', 1.1, 1.7], 'MONTBEUGNY EST A79': ['A79', 1.0, 1.6],
  'MOLINET OUEST A79': ['A79', 1.2, 1.7], 'MOLINET EST A79': ['A79', 0.4, 0.7]
};
/** Gares absentes du référentiel (récentes, ou oubliées) : autoroute, position et type, d'après OpenStreetMap
 *  (© contributeurs OpenStreetMap, ODbL). 3.4.0 : bâtiment de la gare de péage ou échangeur (Photon) ; 3.4.1 : nœud
 *  « gare de péage » franchi sur un trajet du serveur Valhalla depuis la ville (Overpass refuse les sessions d'essai).
 *  3.4.2 : audit du référentiel contre un export OpenStreetMap des gares de péage (476 positions sur 481 à moins de
 *  1,5 km d'une gare OSM). Quatre barrières recalées sur la gare OSM (Pouilly-en-Auxois était 9,7 km trop au nord, sur
 *  l'A6 ; Val de Saône, Saint-Exupéry et Saint-Arnoult, 1,6 à 6 km le long de l'autoroute) ; Deux-Chaises (A79, sortie
 *  34 : prix de Montmarault + 0,40 €), absente, est traversée par le trajet Moulins → Clermont : barrière. */
export const POSITIONS = {
  // 3.15.0 : Gondreville (A19, à l'échangeur de l'A77) : une place de péage, deux prix selon la bretelle (depuis l'A77
  // nord ou sud, 4,50 € d'écart). Type « R » : point de la bretelle, à 5 m au plus du tracé (tickets.js RAYON_RAMPE).
  // Nord : bretelle d'entrée vers l'A19, boucle de sortie vers l'A77 nord ; Sud : sortie vers l'A77 sud (l'entrée depuis
  // le sud, sans trajet témoin, reste au km). Points pris sur les tracés OSM de Valhalla, à 20 m au moins des autres.
  'GONDREVILLE LA FRANCHE NORD': ['A19', 48.06063, 2.67036, 'R', 48.05961, 2.67303, 'R'],
  'GONDREVILLE LA FRANCHE SUD': ['A19', 48.06, 2.67067, 'R'],
  'POUILLY-EN-AUXOIS': ['A6', 47.25249, 4.56116, 'B'], 'VAL DE SAONE': ['A406', 46.2954, 4.89783, 'B'],
  'SAINT EXUPERY': ['A432', 45.67273, 5.05143, 'B'],
  'PARIS (LA FOLIE BESSIN)': ['A10', 48.55324, 1.93063, 'B'], 'LA FOLIE-B/PARIS': ['A10', 48.55324, 1.93063, 'B'],
  // 3.23.0 : barrière de l'A150 (cabines OpenStreetMap) ; portiques de l'A79 (nœuds « toll_gantry » franchis sur les
  // tracés du serveur Valhalla, dans les deux sens, à 10 m l'un de l'autre : moyenne).
  'A150 BARENTIN': ['A150', 49.54815, 0.9216, 'B'],
  // SAPN, « YVETOT / A150 » : la gare de la sortie 4 (cabines OSM) et l'A150 elle-même, qui rejoint l'A29 sans cabine ;
  // qui vient de Rouen par l'A150 paie à Épretot depuis là (5,70 €, en plus de Barentin). Point sur l'A150, entre la
  // sortie 4 et l'A29, que les deux sens franchissent (à 1 km de l'A29 et des cabines d'Yvetot).
  'YVETOT / A150': ['A29', 49.62741, 0.80622, 'E', 49.63606, 0.80029, 'B'],
  'LE MONTET OUEST A79': ['A79', 46.38916, 3.03316, 'B'], 'LE MONTET EST A79': ['A79', 46.41735, 3.10723, 'B'],
  'MONTBEUGNY OUEST A79': ['A79', 46.50438, 3.42617, 'B'], 'MONTBEUGNY EST A79': ['A79', 46.51637, 3.46898, 'B'],
  'MOLINET OUEST A79': ['A79', 46.4563, 3.90425, 'B'], 'MOLINET EST A79': ['A79', 46.46324, 3.97732, 'B'],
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
  'LE MANS CENTRE UNIVERSITE': ['A11', 48.0217, 0.12745, 'E'],
  // 3.6.0 : Reims Sud (A4) chez Sanef, même gare que chez APRR.
  'REIMS SUD N°23': ['A4', 49.2052, 4.00643, 'E'],
  // A13 en flux libre (SAPN, sans barrière depuis 2024-2025) : la carte la découpe en quatre sections payantes, séparées
  // par des zones gratuites, et la grille vend par groupes de sorties, un groupe par zone gratuite (« CHAUFOUR N°15 à
  // GAILLON N°17 »). Chaque groupe est placé aux deux bouts de sa zone, là où une section payante commence ou finit
  // (échangeurs OSM : 15 et 17, 20 et 24, Pont-l'Évêque et la reprise du péage 2 km plus loin, Caen porte de Paris).
  // Paris → Caen : 3,00 + 4,50 + 6,30 + 4,20 = 18,00 €, le prix de la grille.
  'CHAUFOUR N°15 à GAILLON N°17': ['A13', 49.02314, 1.49645, 'E', 49.13311, 1.31614, 'E'],
  'CRIQUEBEUF N°20 à MAISON-BRÛLEE N°24 / ROUEN LES ESSARTS (A139)': ['A13', 49.3035, 1.11722, 'E', 49.34107, 0.93621, 'E'],
  "PONT L'EVÊQUE, DEAUVILLE (A132)": ['A13', 49.29396, 0.20595, 'E', 49.2749, 0.1908, 'E'],
  'CAEN': ['A13', 49.16905, -0.30086, 'E'],
  // 3.9.0 : Saint-Martin-Bellevue (A41, AREA), une gare de péage commune à l'A41 nord (ADELAC, depuis Saint-Julien) et
  // à l'A410 (depuis La Roche-sur-Foron), sans autre gare sur ces deux branches. AREA y donne un ticket par branche :
  // celui de l'A41 nord compte aussi l'A41 nord (8,40 € de plus que l'échangeur voisin d'Allonzier, le prix de l'arrêté
  // tarifaire), celui de l'A410 compte l'A410. Placées à la gare commune, les deux gares ne disent pas d'où vient le
  // trajet (un trajet par l'A41 nord payait le ticket de l'A410, 5,10 € au lieu de 10,20 €) : chacune est placée au
  // début de sa branche, là où la carte fait commencer le péage (« B » : la chaîne y prend ou y rend le ticket).
  // 3.10.0 : celle de l'A41 nord 2,7 km plus au sud, à 2,3 km de l'A40 : à 400 m, un trajet par l'A40 vers Bellegarde
  // la prenait pour son entrée (bout du tronçon payant à 2 km, voir tickets.js) et perdait le ticket de Viry.
  'ST MARTIN BELLEVUE A41 N': ['A41', 46.10945, 6.09432, 'B'],
  'ST MARTIN BELLEVUE A410': ['A410', 46.06752, 6.28933, 'B'],
  // 3.10.0 : ATMB (A40), grille de l'arrêté tarifaire. À l'ouest, la grille APRR compte déjà ATMB jusqu'à Viry
  // (Viry → Sylans moins Eloise → Sylans : 4,40 €, le prix Saint-Julien → Eloise d'ATMB) : « Saint-Julien » est placé à
  // la barrière de Viry, « Bellegarde » et « Eloise » sur leurs gares APRR (même position : une gare). À l'est, prix
  // de gare à gare : Annemasse à la barrière de Nangy (2,20 € vers l'est ; avant elle, l'A40 est gratuite) ; Scientrier
  // à l'échangeur de l'A410, où la carte reprend le péage ; Findrol : sortie 15, où la carte l'arrête après Nangy (les
  // 3 km jusqu'à l'A410 sont gratuits, mêmes prix que Scientrier) ; Cluses-Ouest : sortie 18 (Scionzier, vers l'ouest seulement) ;
  // Cluses-Est : sortie 19, rampes ouest et est ; Sallanches : sortie 20, où la carte fait commencer le péage. Cabines
  // et échangeurs d'après OpenStreetMap.
  'Saint-Julien': ['A40', 46.12005, 6.01025, 'B'], 'Bellegarde': ['A40', 46.11628, 5.79502, 'E'],
  'Eloise': ['A40', 46.06514, 5.86387, 'E'], 'Etrembières - Annemasse': ['A40', 46.153, 6.2951, 'B'],
  'Scientrier': ['A40', 46.1176, 6.3337, 'E'], 'Findrol': ['A40', 46.1446, 6.3137, 'E', 46.138, 6.318, 'E'], 'Bonneville-Ouest': ['A40', 46.0733, 6.3826, 'E'],
  'Bonneville-Est': ['A40', 46.0701, 6.4245, 'E'], 'Cluses-Ouest': ['A40', 46.0683, 6.5537, 'E'],
  'Cluses-Est': ['A40', 46.0485, 6.5894, 'E', 46.0467, 6.5966, 'E'], 'Sallanches': ['A40', 45.9614, 6.6316, 'E', 45.9668, 6.6275, 'E'],
  // 3.11.0 : A88 et A28 (ALIS), cabines d'après OpenStreetMap. Barrière de Ronai (voir OUVERTES). « ARGENTAN »
  // (Cofiroute) : gare de Sées, à la jonction avec l'A28, où l'A88 prend un ticket Cofiroute qui compte aussi l'A88
  // (Argentan → Alençon Nord 10,50 € = 4,10 € de l'A88 + 6,40 € d'ALIS, prix de l'arrêté) ; « B » : à 9 km du début du
  // péage, elle doit pouvoir servir d'entrée. « ORBEC » : sortie de Broglie (A28), absente du référentiel.
  // 3.12.0 : barrière pleine voie de Biarritz (OpenStreetMap ; le référentiel la met à l'échangeur, à 160 m du tracé).
  'BIARRITZ BARRIERE': ['A63', 43.4486, -1.5533, 'B'],
  'RONAI A88': ['A88', 48.8164, -0.1294, 'B'],
  // 3.12.3 : barrière pleine voie du Val-de-Loing (A77, OpenStreetMap), absente du référentiel ; voir OUVERTES.
  'DORDIVES': ['A77', 48.1763, 2.7667, 'B'], 'FONTAINE-LARIVIERE': ['A36', 47.6759, 6.9818, 'B'],
  // Référentiel décalé (2,6 km et 10 km des cabines d'OpenStreetMap) :
  'QUINCIEUX BARRIERE': ['A46', 45.9079, 4.7383, 'B'], 'VICHY': ['A719', 46.1385, 3.3514, 'B'], 'ARGENTAN': ['A88', 48.63282, 0.19093, 'B'],
  'ORBEC': ['A28', 49.0317, 0.4448, 'E', 49.0372, 0.4416, 'E'],
  // 3.8.0 : A65 (A'liénor). Pas de barrière à ses bouts : le ticket de l'A62 ou de l'A64 (ASF) vaut jusqu'à la limite
  // de concession, puis la grille A'liénor prend le relais. « LIMITE A62-A65 » (ASF) et « Langon (A62) » (A'liénor) au
  // même point, là où la carte fait commencer l'A65 (une gare ; « B » : la chaîne des tickets y change de grille ; deux
  // points au nord : bretelles vers Bordeaux et vers Toulouse, 800 m plus à l'est) ; de même au sud avec l'A64.
  // Bordeaux → Pau : Saint-Selve → limite 3,80 €, puis A'liénor, puis limite → Lescar 0,40 €.
  'LIMITE A62-A65': ['A65', 44.5301, -0.1995, 'B', 44.5308, -0.1902, 'B'],
  'Langon (A62)': ['A65', 44.5301, -0.1995, 'B', 44.5308, -0.1902, 'B'],
  'LIMITE A64-A65': ['A65', 43.3487, -0.433, 'B'], 'Pau (A64)': ['A65', 43.3487, -0.433, 'B'],
  // Aire-sur-l'Adour : la carte marque l'A65 gratuite sur 5 km (traversée de la ville), le ticket reste valable. La gare
  // « centre » (« Aire sur l'Adour Nord » au référentiel, au nord de cette zone) est aussi placée à son bout sud, où le
  // péage reprend, comme les groupes de l'A13 : Langon → centre 19,10 € + centre → Pau 9,70 € = 28,80 €, le ticket
  // entier 28,90 €. « Aire-sur-l'Adour Sud » (demi-échangeur, prix vers le nord seulement) reste à sa place.
  "Aire-sur-l'Adour centre": ['A65', 43.71917, -0.27392, 'E', 43.6728, -0.2872, 'E']
};

/** Positions en plus d'une gare de grille (3.6.0). Sanef nomme trois bouts d'autoroute par la ville et leur barrière :
 *  « PARIS (péage de Coutevroult) », « CALAIS (péage de Setques) », « METZ (A31) » (la barrière de Beaumont). La carte
 *  marque la section payante plus loin de la barrière : à 4,5 km après celle de Coutevroult (A4, après l'échangeur de
 *  l'A140), jusqu'à l'A16 à Calais (A26, 32 km après Setques), et à l'est de Metz, où l'A4 redevient payante après la
 *  traversée gratuite de la ville. Sans ces points, Paris → Reims, Paris → Calais ou Metz → Strasbourg n'avaient ni
 *  entrée ni sortie. Échangeur où commence la section payante, d'après OpenStreetMap (© contributeurs OpenStreetMap). */
export const EN_PLUS = {
  'PARIS / NOISY-LE-GRAND (péage de Coutevroult)': ['A4', 48.8791, 2.88351, 'E'],
  'CALAIS (péage de Setques)': ['A26', 50.93528, 1.89914, 'E'],
  'METZ (A31)': ['A4', 49.12891, 6.26349, 'E']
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
export function repare(lignes, aussi = []) {
  const vus = new Map();
  for (const r of lignes) vus.set(r.gare_sortie, (vus.get(r.gare_sortie) || 0) + 1);
  // aussi : noms connus d'avance (3.12.3 : « DORDIVES », barrière d'OUVERTES, n'a qu'une ligne, vers « Système Ouvert »)
  const connus = new Set([...[...vus].filter(([, c]) => c >= 5).map(([n]) => n), ...aussi]);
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
  const aprr = repare(csv(await lire('aprr'), ','), [...Object.keys(OUVERTES), ...Object.keys(RAMPES)]);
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
  // Sanef et SAPN (3.6.0) : couples des grilles en escalier, autoroutes du tableau. « fixe » : péage à prix fixe hors
  // tableau, rangé comme chez AREA sous la sortie « Système Ouvert » ; seul celui d'une barrière d'OUVERTES (Montesson)
  // est gardé. Les sorties à péage (La Neuvillette, Vallée de la Hem, Saint-Witz) ne sont pas placées : sans prix vers
  // une autre gare, elles passaient pour la sortie d'un trajet qui les frôle (Calais → Reims : aucun ticket).
  for (const soc of ['sanef', 'sapn', 'alienor', 'atmb', 'alicorne', 'alis']) {
    for (const r of csv(await lire(soc), ';')) {
      if (r.sortie === 'fixe' && !OUVERTES[r.entree] && !RAMPES[r.entree]) continue;
      const e = ren(soc, r.entree), s = r.sortie === 'fixe' ? 'Système Ouvert' : ren(soc, r.sortie);
      for (const a of r.autoroutes.split(' ').filter(Boolean)) { noter(e, a); if (r.sortie !== 'fixe') noter(s, a); }
      couples.push({ e, s, p1: nombre(r.classe1), p2: nombre(r.classe2), src: soc });
    }
  }

  for (const [nom, [a, p1, p2]] of Object.entries(A_LA_MAIN)) { noter(nom, a); couples.push({ e: nom, s: 'Système Ouvert', p1, p2, src: 'main' }); }

  // 3. Position de chaque nom de grille : gare du référentiel au même nom (sur la même autoroute si on la connaît).
  const noms = [...new Set([...couples.flatMap(c => [c.e, c.s]), ...Object.keys(OUVERTES)])];
  const place = new Map();
  let sans = [];
  for (const nom of noms) {
    if (SANS_POSITION.has(nom)) { sans.push(nom); continue; }
    if (POSITIONS[nom]) {   // [autoroute, lat, lon, type, et d'autres positions (lat, lon, type) au besoin]
      const [a, ...p] = POSITIONS[nom], pos = [];
      for (let k = 0; k < p.length; k += 3) pos.push(p.slice(k, k + 3));
      place.set(nom, { pos, a }); continue;
    }
    if (ALIAS[nom]) {   // nom du référentiel donné à la main
      const [n, a] = ALIAS[nom], ns = [n].flat().map(norm), cand = stations.filter(s => s.a === a && ns.includes(s.n));
      if (cand.length) { place.set(nom, { pos: cand.map(s => [s.p[0], s.p[1], s.type]), a, via: cand }); continue; }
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
      place.set(nom, { pos: cand.map(s => [s.p[0], s.p[1], s.type]), a: cand[0].a, via: cand });
    } else sans.push(nom);
  }
  if (process.env.REVUE) {   // relecture : nom de grille → gares du référentiel (REVUE=sanef,sapn)
    const srcs = new Set(process.env.REVUE.split(',')), vus = new Set();
    for (const c of couples) if (srcs.has(c.src)) for (const n of [c.e, c.s]) {
      if (vus.has(n)) continue; vus.add(n);
      const q = place.get(n);
      console.error(`REVUE ${c.src} | ${n} | ${q ? (q.via ? q.via.map(s => `${s.nom} [${s.type} ${s.a}]`).join(' + ') : `POSITIONS [${q.pos.map(p => p[2])} ${q.a}]`) : '—'}`);
    }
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
  for (const [nom, [, la, lo, t]] of Object.entries(EN_PLUS)) {
    if (index.has(nom)) gares[index.get(nom)].push(la, lo, t); else console.error(`Position en plus ${nom} : nom non placé`);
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
  for (const [nom, [e, s, ticket]] of Object.entries(OUVERTES)) {
    const i = index.get(nom), c = couples.find(c => (c.e === e && c.s === s) || (c.e === s && c.s === e));
    const g = gares[i], barriere = g && g.some((x, k) => k >= 4 && (k - 4) % 3 === 0 && x === 'B');
    if (i === undefined || !barriere || !c) { console.error(`Barrière ouverte ${nom} : ${i === undefined ? 'sans position' : !barriere ? 'pas une barrière' : `couple ${e} → ${s} absent`}`); continue; }
    barrieres.push([i, Math.round(c.p1 * 10), Math.round(c.p2 * 10), ...(ticket ? [1] : [])]);
  }
  // Bretelles à péage (RAMPES) : prix du couple de la grille, positions des cabines.
  const rampes = [];
  for (const [nom, [e, s, ...pos]] of Object.entries(RAMPES)) {
    const c = couples.find(c => ((c.e === e && c.s === s) || (c.e === s && c.s === e)) && c.p1 > 0);
    if (!c || !pos.length) { console.error(`Bretelle ${nom} : ${c ? 'sans cabine' : `couple ${e} → ${s} absent`}`); continue; }
    rampes.push([nom, Math.round(c.p1 * 10), Math.round(c.p2 * 10), ...pos]);
  }
  // Points de péage en flux libre (TRANSITS) : indices des deux portiques.
  const transits = [];
  for (const [nom, o, e, p1, p2] of TRANSITS) {
    const io = index.get(o), ie = index.get(e);
    if (io === undefined || ie === undefined) { console.error(`Transit ${nom} : portique sans position`); continue; }
    transits.push([nom, io, ie, Math.round(p1 * 10), Math.round(p2 * 10)]);
  }
  console.log(`// Fichier généré par outils/gares.mjs : ne pas modifier à la main.
// Prix du ticket de gare à gare (classe 1 et classe 2, en dixièmes d'euro), tarifs ${ANNEE}, et position des gares.
// Sources : data.gouv.fr (« Tarifs autoroutes APRR » : APRR et AREA, Licence Ouverte 2.0 ; « Gares de péage du réseau
// routier national concédé », ODC-BY), tarifs internes publiés par VINCI Autoroutes (ASF, Escota, Cofiroute / Arcour), grilles Sanef et SAPN,
// arrêté du 28 janvier 2026 relatif aux péages (Atlandes, A'liénor, ATMB, ALIS, Alicorne, ALBEA, ALIAE) et, pour quelques gares absentes du référentiel, position © contributeurs OpenStreetMap (ODbL).
export const GARES_ANNEE = ${ANNEE};
/** Gares : [nom, autoroute, puis lat, lon, type (E échangeur, B barrière pleine voie) de chaque gare de ce nom]. */
export const GARES = ${JSON.stringify(gares)};
/** Pour chaque gare d'entrée (même indice que GARES) : sortie, prix classe 1, prix classe 2, à la suite. */
export const TICKETS = ${JSON.stringify(parEntree)};
/** Barrières d'un système ouvert, à prix fixe : gare (indice dans GARES), prix classe 1, prix classe 2, et 1 si elle
 *  vend aussi des tickets (payés à sa place quand le trajet en a un). */
export const BARRIERES = ${JSON.stringify(barrieres)};
/** Bretelles à péage (prix fixe en y entrant ou en sortant) : nom, prix classe 1, prix classe 2 (dixièmes d'euro), puis
 *  lat, lon de chaque cabine. */
export const RAMPES = ${JSON.stringify(rampes)};
/** Points de péage en flux libre (A79) : nom, portique ouest, portique est (indices dans GARES), prix classe 1 et classe 2
 *  (dixièmes d'euro) de qui franchit les deux, au lieu de la somme. */
export const TRANSITS = ${JSON.stringify(transits)};`);
  console.error(`${gares.length} gares, ${tarifs.size} couples, ${barrieres.length} barrières à prix fixe, ${rampes.length} bretelles`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
