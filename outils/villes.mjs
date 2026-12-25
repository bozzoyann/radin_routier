// Génère villes-data.js : villes repères de métropole (préfectures, sous-préfectures, communes de 25 000 habitants et plus),
// avec leurs coordonnées. Avec `--bourgs`, bourgs-data.js : les bourgs de la carte (1 000 habitants et plus, aucun plus peuplé à 8 km).
// Script lancé une fois à la main, pas à chaque publication.
//
// Sources :
//   - population et préfectures : @etalab/decoupage-administratif (Insee, Licence Ouverte 2.0)
//   - coordonnées : cities.json (GeoNames, CC-BY 4.0), et l'IGN (Géoplateforme, Licence Ouverte 2.0) pour les bourgs qui y manquent
// Usage :
//   mkdir /tmp/v && cd /tmp/v && npm pack @etalab/decoupage-administratif@6.1.0 cities.json@1.1.66
//   for f in *.tgz; do mkdir -p "${f%.tgz}" && tar xzf "$f" -C "${f%.tgz}"; done
//   node outils/villes.mjs /tmp/v/etalab-decoupage-administratif-6.1.0/package/data /tmp/v/cities.json-1.1.66/package/cities.json > villes-data.js
//   (la même commande avec --bourgs > bourgs-data.js ; derrière un proxy : NODE_USE_ENV_PROXY=1)
import { readFileSync } from 'node:fs';

const bourgs = process.argv.includes('--bourgs'), [dossierEtalab, fichierGeonames] = process.argv.slice(2).filter(x => x !== '--bourgs');
const communes = JSON.parse(readFileSync(`${dossierEtalab}/communes.json`));
const departements = JSON.parse(readFileSync(`${dossierEtalab}/departements.json`));
const geonames = JSON.parse(readFileSync(fichierGeonames)).filter(c => c.country === 'FR');

const MIN = 25000, MIN_BOURG = 1000, SEUL_KM = 8;
const arrondissements = JSON.parse(readFileSync(`${dossierEtalab}/arrondissements.json`));
// Préfectures et sous-préfectures : de bons repères sur la route, même petites.
const prefectures = new Set([...departements, ...arrondissements].map(d => d.chefLieu));
const cle = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/^saint/, 'st').replace(/[^a-z]/g, '');
const parDep = new Map();
for (const g of geonames) { const k = g.admin2 + '|' + cle(g.name); if (!parDep.has(k)) parDep.set(k, g); }

// Noms différents dans GeoNames (anglais, ou commune avant fusion).
const ALIAS = { 'Dunkerque': ['Dunkirk'], 'Cherbourg-en-Cotentin': ['Cherbourg-Octeville', 'Cherbourg'], 'Bourgoin-Jallieu': ['Bourgoin'],
  'Évry-Courcouronnes': ['Évry', 'Evry'], 'Saint-Ouen-sur-Seine': ['Saint-Ouen'], 'Oullins-Pierre-Bénite': ['Oullins'],
  'Le Chesnay-Rocquencourt': ['Le Chesnay'], 'Sèvremoine': ['Saint-Macaire-en-Mauges'],
  'Vire Normandie': ['Vire'], 'Florac Trois Rivières': ['Florac'], 'Segré-en-Anjou Bleu': ['Segré'],
  'Château-Gontier-sur-Mayenne': ['Château-Gontier'], 'Val de Briey': ['Briey'], 'Montreuil-sur-Mer': ['Montreuil'],
  'Louhans-Châteaurenaud': ['Louhans'] };
const out = [], manquantes = [];
// Bourgs absents de GeoNames (communes nouvelles…) : coordonnées de l'IGN, huit demandes à la fois (≈ 1 min).
const ailleurs = new Map();
if (bourgs) {
  const file = communes.filter(c => c.type === 'commune-actuelle' && c.zone === 'metro' && c.population >= MIN_BOURG && !parDep.has(c.departement + '|' + cle(c.nom)));
  const demander = async () => {
    for (let c; (c = file.pop());) {
      const u = `https://data.geopf.fr/geocodage/search?q=${encodeURIComponent(c.nom)}&citycode=${c.code}&type=municipality&index=address&limit=1`;
      for (let k = 0; k < 3 && !ailleurs.has(c.code); k++) {
        try { const [lng, lat] = (await (await fetch(u)).json()).features[0].geometry.coordinates; ailleurs.set(c.code, { lat, lng }); } catch { await new Promise(r => setTimeout(r, 500)); }
      }
    }
  };
  await Promise.all(Array.from({ length: 8 }, demander));
}
for (const c of communes) {
  if (c.type !== 'commune-actuelle' || c.zone !== 'metro') continue;
  const ville = (c.population || 0) >= MIN || prefectures.has(c.code);
  if (!(ville || (bourgs && c.population >= MIN_BOURG))) continue;
  const connue = [c.nom, ...(ALIAS[c.nom] || [])].map(n => parDep.get(c.departement + '|' + cle(n))).find(Boolean), g = connue || (bourgs && ailleurs.get(c.code));
  if (!g) { manquantes.push(`${c.nom} (${c.departement})`); continue; }
  out.push([c.nom, +(+g.lat).toFixed(3), +(+g.lng).toFixed(3), c.population || 0, ville && !!connue]);
}
out.sort((a, b) => b[3] - a[3]);
if (bourgs) {   // les plus peuplés d'abord : un bourg reste si rien de plus gros n'est tout près (les banlieues sortent)
  const km = (a, b) => 111.2 * Math.hypot(a[1] - b[1], (a[2] - b[2]) * Math.cos(a[1] * Math.PI / 180));
  const garde = out.filter((v, i) => !v[4] && !out.slice(0, i).some(w => km(v, w) < SEUL_KM)).map(v => v.slice(0, 3));
  console.error(`${garde.length} bourgs, ${manquantes.length} communes sans coordonnées`);
  console.log(`// Fichier généré par outils/villes.mjs --bourgs : ne pas modifier à la main.
// Bourgs de métropole (1 000 habitants et plus, aucune commune plus peuplée à 8 km), du plus au moins peuplé : [nom, lat, lon].
// Sources : Insee via @etalab/decoupage-administratif (Licence Ouverte 2.0), coordonnées GeoNames (CC-BY 4.0) et IGN (Licence Ouverte 2.0).
export const BOURGS = ${JSON.stringify(garde).replace(/\],\[/g, '],\n[')};`);
  process.exit();
}
console.error(`${out.length} villes, ${manquantes.length} sans coordonnées : ${manquantes.join(', ')}`);
console.log(`// Fichier généré par outils/villes.mjs : ne pas modifier à la main.
// Villes repères de métropole (préfectures, sous-préfectures, 25 000 habitants et plus) : [nom, lat, lon, population].
// Sources : Insee via @etalab/decoupage-administratif (Licence Ouverte 2.0), coordonnées GeoNames (CC-BY 4.0).
export const VILLES = ${JSON.stringify(out.map(v => v.slice(0, 4))).replace(/\],\[/g, '],\n[')};`);
