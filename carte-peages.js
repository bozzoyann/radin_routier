// Page « Carte des péages » (3.80.0) : la France des autoroutes telle que l'appli la connaît. Payant, gratuit, et les aires où faire le
// plein, avec leur nom et leurs services (3.81.0). Chargée à son ouverture seulement ; aucune requête, hors le fond de carte.
import { decode } from './cost.js';
import { ETATS, PREC } from './autoroutes.js';
import { airesAvecStation } from './aires.js';

/** autoroutes-data.js → les lignes payantes et les gratuites, prêtes à dessiner. */
export function traces(autoroutes) {
  const l = { payant: [], gratuit: [] };
  for (const etats of Object.values(autoroutes)) etats.forEach((x, e) => { if (x) for (const ligne of x.split(' ')) l[ETATS[e].t ? 'payant' : 'gratuit'].push(decode(ligne, PREC)); });
  return l;
}

/** Les services montrés : lettre dans aires-fiches.js, nom, nom officiel, dessin. Dans l'ordre où l'on en a besoin en route. */
export const SERVICES = [
  ['T', 'Toilettes', 'Toilettes publiques', 'M8 5.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM5.5 8.5h5V15H9.5v6h-3v-6h-1zM17 5.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM15.5 8.5h3l2 7h-2V21h-3v-5.5h-2z'],
  ['R', 'Restaurant', 'Restauration sur place', 'M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21V3c-2.5 1.5-3.5 4.5-3.5 9H17'],
  ['E', 'À emporter', 'Restauration à emporter', 'M6 8h12l-1.5 13h-9zM5 8l1-3.5h12L19 8M10 4.5L11 2h2'],
  ['B', 'Boutique', 'Boutique alimentaire', 'M5 8h14l-1 13H6zM8.5 10.5V7a3.5 3.5 0 0 1 7 0v3.5'],
  ['N', 'Espace bébé', 'Espace bébé', 'M9 9h6v10a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2zM8 9h8M10 9c0-2 .5-3 2-6 1.5 3 2 4 2 6M12 13h3M12 16.5h3'],
  ['D', 'Douches', 'Douches', 'M5 21V6a3 3 0 0 1 6 0v2M7 11a4 4 0 0 1 8 0zM8.5 14.5v2M11 14.5v5M13.5 14.5v2'],
  ['V', 'Recharge', 'Bornes électriques', 'M13 2L5 13.5h6L10 22l9-12h-6z'],
  ['W', 'Wifi', 'Wifi', 'M3 9.5a13 13 0 0 1 18 0M6 13a8.5 8.5 0 0 1 12 0M9 16.5a4 4 0 0 1 6 0M12 20h.01'],
  ['C', 'Camping-cars', 'Aire de camping-cars', 'M3 17V7a2 2 0 0 1 2-2h12v5l4 3.5V17h-2M9 17h6M3 17h2M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6.5 8.5h5V12h-5z'],
  ['G', 'Gonflage', 'Station de gonflage', 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z'],
  ['A', 'Retrait d\'argent', 'DAB (Distributeur automatique de billets)', 'M3 6h18v12H3zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM6 9.5v5M18 9.5v5'],
];

/** Une ligne d'aires-fiches.js → nom, route, services, et la page du lieu dans Google Maps : photos, avis, horaires, site. */
export function lireFiche(ligne) {
  const [nom, route, lettres = ''] = ligne.split('|');
  return { nom, route, services: SERVICES.filter(([c]) => lettres.includes(c)), maps: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${nom} ${route}`)}` };
}
const pic = d => `<svg class="pic" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const htmlFiche = ({ nom, route, services, maps }) => `<div class="a-tete"><h3>${nom}</h3><span class="c c${route[0]}">${route}</span><button type="button" class="icone" aria-label="Fermer la fiche">${pic('M6 6l12 12M18 6L6 18')}</button></div>`
  + (services.length ? `<ul class="a-serv">${services.map(([, n, , d]) => `<li>${pic(d)}${n}</li>`).join('')}</ul><p>Déclarés par la station, parfois incomplets</p>` : '<p>Services inconnus</p>')
  + `<a class="maps" href="${maps}" target="_blank" rel="noopener">Voir sur Maps</a>`;

/** Le doigt vise large : le rang de l'aire la plus proche, à 24 px au plus, ou -1. De loin, deux aires face à face se confondent :
 *  toucher encore au même endroit passe à la suivante (`avant` : le rang de l'aire déjà ouverte). `points` : positions à l'écran. */
export function viser(points, p, avant = -1, max = 24) {
  const l = points.map((q, i) => ({ i, d: Math.hypot(q.x - p.x, q.y - p.y) })).filter(x => x.d <= max).sort((a, b) => a.d - b.d).map(x => x.i);
  return l.length ? l[(l.indexOf(avant) + 1) % l.length] : -1;
}

/** Trait et point grossissent avec le zoom : fins sur la France entière, bien visibles de près. */
const TRAITS = [[6.5, 1.7, 2.2], [7.5, 2.4, 3.2], [9, 3.2, 4.5], [Infinity, 4.5, 6]];
export const taille = zoom => { const [, trait, point] = TRAITS.find(([z]) => zoom < z); return { trait, point }; };

/** Dessine la page dans `el`. `fond` : le fond de carte de l'appli ; `couleur` : jeton → couleur du thème ; `cadre` : la France. */
export function dessiner(el, { L, fond, couleur, cadre, autoroutes, aires, fiches, fiche, legende }) {
  const carte = L.map(el, { zoomSnap: 0.1, minZoom: 4, maxZoom: 15, zoomControl: false }), toile = L.canvas({ padding: 0.3 }), { payant, gratuit } = traces(autoroutes);
  L.control.zoom({ position: 'topright' }).addTo(carte);
  carte.attributionControl.setPrefix(false).addAttribution('IGN');
  fond.addTo(carte);
  const ligne = l => L.polyline(l, { renderer: toile, interactive: false, smoothFactor: 0.5 }), traits = [[ligne(gratuit), '--gratuit'], [ligne(payant), '--payant']];
  const point = lieu => L.circleMarker(lieu, { renderer: toile, interactive: false, fillOpacity: 1 }), lieux = airesAvecStation(aires).map(([la, lo]) => [la, lo]), points = lieux.map(point);
  let choisie = null, rang = -1;
  const peindre = () => {
    const { trait, point: r } = taille(carte.getZoom());
    for (const [t, c] of traits) t.setStyle({ weight: trait, color: couleur(c) });
    for (const p of points) p.setStyle({ fillColor: couleur('--ink'), color: couleur('--lisere'), weight: r > 4 ? 1.5 : 1 }).setRadius(r);
    choisie?.setStyle({ fillColor: couleur('--ink'), color: couleur('--lisere'), weight: 3 }).setRadius(r + 5);
  };
  // Sur l'écran tourné ou déplié, la France entière revient, sauf si la carte a été bougée.
  let vue = null, bougee = false;
  const cadrer = () => { carte.invalidateSize({ pan: false }); if (!bougee) { carte.fitBounds(cadre, { padding: [8, 8], animate: false }); vue = carte.getZoom(); } };
  carte.on('dragstart', () => { bougee = true; }).on('zoomend', () => { if (vue !== null && carte.getZoom() !== vue) bougee = true; peindre(); });
  // Toucher une aire ouvre sa fiche, à la place de la légende ; toucher ailleurs, ou la croix, la referme.
  const fermer = () => { choisie?.remove(); choisie = null; rang = -1; fiche.hidden = true; legende.hidden = false; };
  carte.on('click', e => {
    const i = viser(lieux.map(l => carte.latLngToContainerPoint(l)), e.containerPoint, rang);
    fermer();
    if (i < 0) return;
    rang = i;
    fiche.innerHTML = htmlFiche(lireFiche(fiches[i])); fiche.hidden = false; legende.hidden = true;
    choisie = point(lieux[i]).addTo(carte); peindre(); bougee = true;
    // La fiche ne cache pas son aire : la carte se décale, vers le haut sur un téléphone, vers la droite sur un écran large.
    const p = carte.latLngToContainerPoint(lieux[i]), a = el.getBoundingClientRect(), b = fiche.getBoundingClientRect(), [droite, haut] = [b.right - a.left + 24, b.top - a.top - 24];
    if (p.x < droite && p.y > haut) carte.panBy(a.width - droite > 200 ? [p.x - droite, 0] : [0, p.y - haut]);
  });
  fiche.addEventListener('click', e => { if (e.target.closest('button')) fermer(); });
  cadrer(); peindre();
  L.layerGroup([...traits.map(([t]) => t), ...points]).addTo(carte);
  return { cadrer, peindre };
}
