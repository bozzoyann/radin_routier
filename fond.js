// Fond de carte aux couleurs de l'appli (3.67.0) : les images d'OpenStreetMap, repeintes à leur arrivée. Un filtre gris gardait tout
// (forêts, cultures, limites de régions) et le trajet s'y perdait. Ici, chaque couleur est reconnue, puis remplacée : terre et eau en
// aplats, forêts à peine, grandes routes fines, noms de villes ; les limites et les noms de régions disparaissent.
// Une table donne la couleur de remplacement de chaque couleur (32 niveaux par composante) : moins d'une milliseconde par image.

const borne = x => (x < 0 ? 0 : x > 1 ? 1 : x);

/** Ce que représente une couleur de la carte standard d'OpenStreetMap, de 0 à 1 par nature. `pres` : carte zoomée (rues blanches). */
export function nature(r, g, b, pres = false) {
  const clair = (0.299 * r + 0.587 * g + 0.114 * b) / 255, vif = Math.min(r, b) - g;
  const eau = borne((b - r - 5) / 20);
  // Limites et noms de régions : violets, donc autant de rouge que de bleu, et peu de vert. Le rose des autoroutes a peu de bleu.
  const limite = borne((vif - 8) / 14) * borne(1 - (Math.abs(r - b) - 15) / 25);
  const route = Math.max(borne((r - g - 8) / 45) * (1 - limite), clair > 0.88 ? borne((Math.min(r, g) - b - 35) / 20) : 0, pres ? borne((clair - 0.965) / 0.02) : 0);
  return {
    eau, limite, route: route * (1 - eau),
    foret: g > b ? borne((g - r - 8) / 28) : 0,
    ville: borne((0.925 - clair) / 0.05) * borne(1.6 - Math.abs(r - b) / 12) * (1 - eau),
    texte: borne((0.55 - clair) / 0.4) * (1 - limite)
  };
}

const melange = (a, b, t) => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * t);
/** Table des couleurs de remplacement. `c` : { terre, eau, foret, ville, route, texte }, chacune [r, g, b]. */
export function table(c, pres = false) {
  const t = new Uint8ClampedArray(32768 * 3);
  for (let i = 0; i < 32768; i++) {
    const n = nature((i >> 10) * 8 + 4, ((i >> 5) & 31) * 8 + 4, (i & 31) * 8 + 4, pres);
    let x = c.terre;
    for (const k of ['ville', 'foret']) x = melange(x, c[k], n[k] * (1 - n.limite));
    x = melange(x, c.eau, n.eau);
    x = melange(x, c.route, n.route);
    t.set(melange(x, c.texte, n.texte), i * 3);
  }
  return t;
}
/** Repeint une image (`d` : r, g, b, a de chaque point, à la file) avec la table. */
export function repeindre(d, t) {
  for (let i = 0; i < d.length; i += 4) {
    const k = ((d[i] >> 3) * 1024 + (d[i + 1] >> 3) * 32 + (d[i + 2] >> 3)) * 3;
    d[i] = t[k]; d[i + 1] = t[k + 1]; d[i + 2] = t[k + 2];
  }
  return d;
}
/** « rgb(12, 34, 56) » → [12, 34, 56]. */
export const composantes = css => (String(css).match(/[\d.]+/g) || []).slice(0, 3).map(Number);
