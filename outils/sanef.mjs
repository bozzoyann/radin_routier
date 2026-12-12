// Lit une grille tarifaire Sanef ou SAPN (PDF) et écrit ses couples de gares, classes 1 et 2, en CSV.
// À lancer une fois par an (février), sur les grilles téléchargées à la main : le site de Sanef refuse les robots.
//   Grilles : autoroutes.sanef.com, page « Grilles des tarifs de péage » (« Brochure Tarifs Sanef » et « Paris-Normandie »).
//   Usage : node outils/sanef.mjs grille-sanef.pdf > outils/grilles/sanef.csv
//           node outils/sanef.mjs grille-sapn.pdf > outils/grilles/sapn.csv
//   Demande `pdftotext` (poppler-utils), qui donne la position de chaque mot.
//
// Lecture d'une grille (tableau en escalier, une page par classe de véhicule) :
//   - une ligne = une gare : ses prix vers les gares des colonnes, puis son nom, juste après la dernière case ;
//   - la colonne d'une case se lit à la position du nom des lignes : le nom d'une ligne commence au bord gauche de la
//     colonne qui suit ses cases ;
//   - une gare devient colonne quand la ligne suivante s'allonge d'une case (« Meaux » et « Saint-Jean » n'ont pas de
//     colonne sur l'A4 : les lignes qui les suivent ont autant de cases) ; case grise ou vide : pas de prix ;
//   - un nom sur deux lignes (« STRASBOURG » puis « (péage de Schwindratzheim) ») est recollé ;
//   - une ligne qui commence par un nom suivi d'un prix (« LA NEUVILLETTE N°15 0,9 », « PEAGE DE CHAMBOURCY 2,60 ») est
//     un péage à prix fixe, hors tableau : écrit à part, avec « fixe » à la place de la sortie.
// Sortie : autoroutes;entree;sortie;classe1;classe2 (prix en euros, point décimal).
import { execFileSync } from 'node:child_process';

const PRIX = /^\d{1,2},\d{1,2}$/;
const entites = s => s.replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/** Mots de chaque page : {page, x0, x1, y0, y1, t}. */
export function mots(xhtml) {
  const pages = xhtml.split(/<page\b/).slice(1);
  return pages.map((p, n) => [...p.matchAll(/<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(.*?)<\/word>/g)]
    .map(m => ({ page: n, x0: +m[1], y0: +m[2], x1: +m[3], y1: +m[4], t: entites(m[5]) })));
}

/** Classe d'une page : le chiffre écrit à droite de « CLASSE ». */
function classe(ws) {
  const c = ws.find(w => w.t === 'CLASSE');
  const n = c && ws.find(w => /^[1-5]$/.test(w.t) && w.x0 > c.x1 && w.x0 - c.x1 < 80 && Math.abs(w.y1 - c.y1) < 15);
  return n ? +n.t : null;
}

/** Lignes d'une page : mots de même hauteur (à 2 points près), de gauche à droite. */
function lignes(ws) {
  const tri = ws.filter(w => w.y1 - w.y0 < 9).sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0);
  const out = [];
  for (const w of tri) {
    const l = out.find(l => Math.abs(l.y - w.y0) < 2);
    if (l) l.ws.push(w); else out.push({ y: w.y0, ws: [w] });
  }
  for (const l of out) l.ws.sort((a, b) => a.x0 - b.x0);
  return out.sort((a, b) => a.y - b.y);
}

/** Découpe une ligne : prix en tête, puis nom (mots qui se suivent), puis le reste (étiquette d'autoroute). */
function decoupe(l) {
  const prix = [], nom = [];
  let k = 0;
  while (k < l.ws.length && PRIX.test(l.ws[k].t)) prix.push(l.ws[k++]);
  const debut = k;
  for (; k < l.ws.length; k++) {
    const w = l.ws[k];
    if (k > debut && w.x0 - l.ws[k - 1].x1 > 8) break;   // grand blanc : fin du nom
    nom.push(w);
  }
  return { prix, nom, reste: l.ws.slice(k) };
}

/** Tableaux d'une page : [{autoroutes, couples: [[entrée, sortie, prix]], fixes: [[nom, prix]]}]. */
export function tableaux(ws) {
  const out = [], fixes = [];
  let t = null, autoroutes = [];
  const texte = ws => ws.map(w => w.t).join(' ');
  // Titres (« AUTOROUTES A1 - A2 - A26 NORD - A29 ») : en gros sur la SAPN, à droite de la gare de tête sur la Sanef.
  const titres = ws.filter(w => /^AUTOROUTES?$/.test(w.t)).map(w => {
    const suite = ws.filter(v => Math.abs(v.y1 - w.y1) < 3 && v.x0 > w.x0 && v.x0 - w.x1 < 120);
    return { y: w.y0, autoroutes: suite.map(v => v.t).filter(t => /^A\d+$/.test(t)), mots: new Set([w, ...suite]) };
  });
  const sansTitres = ws.filter(w => !titres.some(t => t.mots.has(w)));
  for (const l of lignes(sansTitres)) {
    const { prix, nom, reste } = decoupe(l);
    const n = texte(nom);
    const titre = titres.filter(t => t.y < l.y + 5).at(-1);
    if (titre && titre.autoroutes.join(' ') !== autoroutes.join(' ')) { autoroutes = titre.autoroutes; t = null; }
    if (!prix.length && !nom.length) continue;
    // Péage à prix fixe : un nom, puis un prix (plusieurs sur la ligne : « VALLÉE DE LA HEM N°2 1,3 LA NEUVILLETTE … »).
    if (!prix.length && reste.some(w => PRIX.test(w.t)) || !prix.length && nom.some(w => PRIX.test(w.t))) {
      let cur = [];
      for (const w of [...nom, ...reste]) {
        if (PRIX.test(w.t)) { if (cur.length) fixes.push([autoroutes.join(' '), texte(cur), nombre(w.t)]); cur = []; }
        else cur.push(w);
      }
      if (t && t.rangs.length) t.fin = true;
      continue;
    }
    const x = nom.length ? nom[0].x0 : null;
    // Nom sur deux lignes : la suite commence par une parenthèse, au même bord que le nom précédent.
    if (t && !prix.length && /^\(/.test(n) && t.rangs.length && Math.abs(x - t.rangs.at(-1).x) < 3) { t.rangs.at(-1).nom += ' ' + n; continue; }
    if (!prix.length && nom.length && (!t || t.fin || x < t.bords[0] + 3)) {
      // Gare de tête d'un nouveau tableau (aucune case, au bord gauche).
      if (/^(TARIFS|Pour information|http|Le tarif)/i.test(n)) { if (t) t.fin = true; continue; }
      t = { autoroutes: [...autoroutes], bords: [x], rangs: [{ nom: n, x, cases: 0, prix: [] }], fin: false };
      out.push(t);
      continue;
    }
    if (!t || t.fin || !nom.length) continue;
    // Nombre de cases de la ligne : position du nom parmi les bords connus, ou nouveau bord à droite.
    let k = t.bords.findIndex(b => Math.abs(b - x) < 3);
    if (k < 0) {
      if (x < t.bords.at(-1)) throw new Error(`Bord inconnu pour « ${n} » (x ${x.toFixed(1)})`);
      t.bords.push(x); k = t.bords.length - 1;
    }
    const cases = prix.map(w => {
      const c = (w.x0 + w.x1) / 2;
      let j = -1;
      t.bords.forEach((b, i) => { if (b < c) j = i; });
      return [j, nombre(w.t)];
    });
    t.rangs.push({ nom: n, x, cases: k, prix: cases });
  }
  // Colonnes : une gare devient colonne quand la ligne suivante s'allonge d'une case.
  for (const t of out) {
    const cols = [];
    t.couples = [];
    t.rangs.forEach((r, i) => {
      if (r.cases === cols.length + 1) cols.push(t.rangs[i - 1].nom);
      else if (r.cases > cols.length + 1) throw new Error(`Ligne « ${r.nom} » : ${r.cases} cases pour ${cols.length} colonnes`);
      for (const [j, p] of r.prix) {
        if (j < 0 || j >= r.cases) throw new Error(`Ligne « ${r.nom} » : prix ${p} hors des cases (colonne ${j})`);
        t.couples.push([cols[j], r.nom, p]);
      }
    });
    t.gares = t.rangs.map(r => r.nom);
    delete t.bords; delete t.fin;
  }
  return { tableaux: out.filter(t => t.couples.length), fixes };
}
const nombre = s => parseFloat(s.replace(',', '.'));

/** Grille entière : couples classe 1 et classe 2 rapprochés. */
export function grille(xhtml) {
  const pages = mots(xhtml), par = {};
  for (const ws of pages) {
    const c = classe(ws);
    if (c === 1 || c === 2) par[c] = tableaux(ws);
  }
  if (!par[1] || !par[2]) throw new Error('Pages des classes 1 et 2 introuvables');
  const cle = (a, e, s) => `${a}|${e}|${s}`;
  const p2 = new Map();
  for (const t of par[2].tableaux) for (const [e, s, p] of t.couples) p2.set(cle(t.autoroutes.join(' '), e, s), p);
  for (const [a, n, p] of par[2].fixes) p2.set(cle(a, n, 'fixe'), p);
  const lignesCsv = [];
  for (const t of par[1].tableaux) for (const [e, s, p] of t.couples) {
    const q = p2.get(cle(t.autoroutes.join(' '), e, s));
    if (q === undefined) throw new Error(`Classe 2 absente pour ${e} → ${s}`);
    lignesCsv.push([t.autoroutes.join(' '), e, s, p, q]);
  }
  for (const [a, n, p] of par[1].fixes) lignesCsv.push([a, n, 'fixe', p, p2.get(cle(a, n, 'fixe')) ?? '']);
  return { lignes: lignesCsv, tableaux: par[1].tableaux };
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const pdf = process.argv[2];
  if (!pdf) { console.error('Usage : node outils/sanef.mjs grille.pdf > outils/grilles/x.csv'); process.exit(1); }
  const xhtml = execFileSync('pdftotext', ['-bbox', pdf, '-'], { encoding: 'utf8', maxBuffer: 1 << 28 });
  const { lignes: ls, tableaux: ts } = grille(xhtml);
  for (const t of ts) console.error(`${t.autoroutes.join(' ') || '?'} : ${t.gares.length} gares, ${t.couples.length} couples (de « ${t.gares[0]} » à « ${t.gares.at(-1)} »)`);
  console.error(`${ls.length} lignes`);
  console.log('autoroutes;entree;sortie;classe1;classe2');
  for (const l of ls) console.log(l.join(';'));
}
