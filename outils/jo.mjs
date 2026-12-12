// Lit une grille de péage dans l'arrêté tarifaire annuel des petites sociétés concessionnaires (Journal officiel) et
// écrit ses couples de gares, classes 1 et 2, en CSV (même format que outils/sanef.mjs).
// À lancer une fois par an (février), sur le PDF de l'arrêté : en 2026, « Arrêté du 28 janvier 2026 relatif aux péages
// applicables sur les réseaux autoroutiers concédés à ATMB, SFTRF, CEVM, ALIS, ARCOUR, ADELAC, A'LIENOR, ALICORNE,
// ATLANDES, ALBEA, ARCOS et ALIAE » (Journal officiel du 30 janvier 2026, texte 37 ; PDF sur legifrance.gouv.fr).
//   Usage : node outils/jo.mjs arrete.pdf A65 > outils/grilles/alienor.csv
//           node outils/jo.mjs arrete.pdf B41 A40 > outils/grilles/atmb.csv
//           node outils/jo.mjs arrete.pdf A28 > outils/grilles/alis.csv ; node outils/jo.mjs arrete.pdf A88 > outils/grilles/alicorne.csv
//   L'autoroute désigne l'annexe (« TARIFS … SUR L'AUTOROUTE A65 ») ; une seconde, celle écrite dans le CSV (ATMB :
//   annexe de l'« autoroute blanche B41 », l'A40 de la carte). Demande `pdftotext` (poppler-utils).
//
// Lecture (tableau en escalier, comme chez Sanef, mais mis en page autrement) : sous chaque titre « Véhicules de
// classe N », une ligne = une gare : ses prix vers les gares des lignes précédentes, puis son nom, sur une à trois
// lignes (« Mont- » puis « de-Marsan ») ; « - », « x » ou une case vide : pas de prix ; « 0,00 » : section gratuite
// (ATMB, autour de Genève ; gares.mjs ne garde pas les prix nuls). Un prix est sous le nom de la gare de sa colonne,
// centré (A65), aligné à gauche (ATMB) ou juste à droite du nom (A28). Deux noms sur une ligne, bien séparés
// (« Findrol » et « Scientrier », chez ATMB) : deux gares aux mêmes prix, chacune sa colonne dans les lignes suivantes.
import { execFileSync } from 'node:child_process';
import { mots } from './sanef.mjs';

const PRIX = /^\d{1,3},\d{2}$/, VIDE = /^[-–x]$/;
const ECART_NOMS = 8;   // points : au-delà, deux mots du nom sont deux gares (une espace fait 2 à 3 points)
const nombre = s => parseFloat(s.replace(',', '.'));

/** Lignes d'un ensemble de mots (texte du tableau : hauteur de moins de 9 points), de haut en bas. */
function lignes(ws) {
  const out = [];
  for (const w of ws.filter(w => w.y1 - w.y0 < 9).sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0)) {
    const l = out.find(l => Math.abs(l.y - w.y0) < 2);
    if (l) l.ws.push(w); else out.push({ y: w.y0, ws: [w] });
  }
  for (const l of out) l.ws.sort((a, b) => a.x0 - b.x0);
  return out.sort((a, b) => a.y - b.y);
}

/** Un tableau en escalier : [[entrée, sortie, prix]] (entrée : gare de la colonne, sortie : gare de la ligne). */
export function escalier(ws) {
  const rangs = [];
  for (const l of lignes(ws)) {
    let k = 0;
    const cases = [];
    while (k < l.ws.length && (PRIX.test(l.ws[k].t) || VIDE.test(l.ws[k].t))) cases.push(l.ws[k++]);
    const nom = l.ws.slice(k);
    if (!nom.length) throw new Error(`Ligne sans nom : ${l.ws.map(w => w.t).join(' ')}`);
    const der = rangs.at(-1);
    // Suite d'un nom sur plusieurs lignes : aucune case, au droit du nom précédent.
    if (!cases.length && der && Math.abs(nom[0].x0 - der.x) < 15) {
      der.nom += (der.nom.endsWith('-') ? '' : ' ') + nom.map(w => w.t).join(' ');
      continue;
    }
    // Ligne sans prix, loin du nom précédent : une gare sans prix vers les précédentes (A88 : « Argentan sud », même
    // place que « Argentan ouest », ses prix sont dans les lignes suivantes).
    const groupes = [[nom[0]]];
    for (const w of nom.slice(1)) if (w.x0 - groupes.at(-1).at(-1).x1 > ECART_NOMS) groupes.push([w]); else groupes.at(-1).push(w);
    for (const g of groupes) rangs.push({ nom: g.map(w => w.t).join(' '), x: g[0].x0, x1: g.at(-1).x1, centre: (g[0].x0 + g.at(-1).x1) / 2, cases });
  }
  // Colonne d'une case : la gare précédente dont le nom (première ligne) est le plus proche. Trois mises en page : prix
  // centré sous le nom (A65), aligné sur son bord gauche (ATMB), ou juste à droite de son bout (A28, une demi-douzaine
  // de points) ; on garde, pour tout le tableau, celle dont le plus grand écart est le plus petit.
  const ecarts = {
    centre: (r, c) => Math.abs(r.centre - (c.x0 + c.x1) / 2),
    gauche: (r, c) => Math.abs(r.x - c.x0),
    apres: (r, c) => Math.abs(c.x0 - r.x1 - 6)
  };
  let meilleur = null, erreur = null;
  for (const ecart of Object.values(ecarts)) {
    try {
      const couples = [];
      let pire = 0;
      rangs.forEach((r, i) => {
        const vus = new Set();
        for (const c of r.cases) {
          let j = -1, d = Infinity;
          for (let q = 0; q < i; q++) { const e = ecart(rangs[q], c); if (e < d) { d = e; j = q; } }
          if (j < 0 || d > 20 || vus.has(j)) throw new Error(`Ligne « ${r.nom} » : case ${c.t} sans colonne (écart ${d.toFixed(0)})`);
          vus.add(j); pire = Math.max(pire, d);
          if (PRIX.test(c.t)) couples.push([rangs[j].nom, r.nom, nombre(c.t)]);
        }
      });
      if (!meilleur || pire < meilleur.pire) meilleur = { pire, couples };
    } catch (e) { erreur ??= e; }
  }
  if (!meilleur) throw erreur;
  const couples = meilleur.couples;
  return { gares: rangs.map(r => r.nom), couples };
}

/** Grille d'une autoroute dans l'arrêté : couples classes 1 et 2 rapprochés, [autoroute, entrée, sortie, p1, p2]. */
export function grille(xhtml, autoroute) {
  const pages = mots(xhtml);
  // Pages de l'annexe : de celle dont le titre cite l'autoroute à l'annexe suivante.
  const titre = ws => ws.some(w => /AUTOROUTE$/.test(w.t)) && ws.some(w => w.t === autoroute && w.y1 - w.y0 >= 9);
  const debut = pages.findIndex(titre);
  if (debut < 0) throw new Error(`Annexe de l'${autoroute} introuvable`);
  const par = {};
  for (let p = debut; p < pages.length; p++) {
    const ws = pages[p];
    if (p > debut && ws.some(w => w.t === 'ANNEXE')) break;
    // Titres « Véhicules de classe N » (gros caractères) : chacun ouvre un tableau jusqu'au suivant ou au bas de page.
    const titres = ws.filter(w => w.t === 'classe' && w.y1 - w.y0 >= 9).map(w => {
      const n = ws.find(v => /^\d$/.test(v.t) && Math.abs(v.y0 - w.y0) < 2 && v.x0 >= w.x1 - 1 && v.x0 - w.x1 < 20);
      return { y: w.y1, n: n && +n.t };
    }).sort((a, b) => a.y - b.y);
    titres.forEach((t, k) => {
      if (t.n !== 1 && t.n !== 2) return;
      const fin = titres[k + 1]?.y ?? Infinity;
      par[t.n] = escalier(ws.filter(w => w.y0 > t.y && w.y0 < fin - 15));
    });
  }
  if (!par[1] || !par[2]) throw new Error(`Classes 1 et 2 de l'${autoroute} introuvables`);
  const p2 = new Map(par[2].couples.map(([e, s, p]) => [`${e}|${s}`, p]));
  return {
    gares: par[1].gares,
    lignes: par[1].couples.map(([e, s, p]) => {
      const q = p2.get(`${e}|${s}`);
      if (q === undefined) throw new Error(`Classe 2 absente pour ${e} → ${s}`);
      return [autoroute, e, s, p, q];
    })
  };
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const [pdf, autoroute, ecrite = autoroute] = process.argv.slice(2);
  if (!pdf || !autoroute) { console.error('Usage : node outils/jo.mjs arrete.pdf A65 [autoroute du CSV] > outils/grilles/alienor.csv'); process.exit(1); }
  const xhtml = execFileSync('pdftotext', ['-bbox', pdf, '-'], { encoding: 'utf8', maxBuffer: 1 << 28 });
  const { gares, lignes: ls } = grille(xhtml, autoroute);
  console.error(`${autoroute} : ${gares.length} gares (de « ${gares[0]} » à « ${gares.at(-1)} »), ${ls.length} couples`);
  console.log('autoroutes;entree;sortie;classe1;classe2');
  for (const l of ls) console.log([ecrite, ...l.slice(1)].join(';'));
}
