// Page « Carte des péages » (3.80.0) : la France des autoroutes telle que l'appli la connaît. Payant, gratuit, et les aires où faire le
// plein. Chargée à son ouverture seulement ; aucune requête, hors le fond de carte.
import { decode } from './cost.js';
import { ETATS, PREC } from './autoroutes.js';
import { airesAvecStation } from './aires.js';

/** autoroutes-data.js → les lignes payantes et les gratuites, prêtes à dessiner. */
export function traces(autoroutes) {
  const l = { payant: [], gratuit: [] };
  for (const etats of Object.values(autoroutes)) etats.forEach((x, e) => { if (x) for (const ligne of x.split(' ')) l[ETATS[e].t ? 'payant' : 'gratuit'].push(decode(ligne, PREC)); });
  return l;
}

/** Trait et point grossissent avec le zoom : fins sur la France entière, bien visibles de près. */
const TRAITS = [[6.5, 1.7, 2.2], [7.5, 2.4, 3.2], [9, 3.2, 4.5], [Infinity, 4.5, 6]];
export const taille = zoom => { const [, trait, point] = TRAITS.find(([z]) => zoom < z); return { trait, point }; };

/** Dessine la page dans `el`. `fond` : le fond de carte de l'appli ; `couleur` : jeton → couleur du thème ; `cadre` : la France. */
export function dessiner(el, { L, fond, couleur, cadre, autoroutes, aires }) {
  const carte = L.map(el, { zoomSnap: 0.1, minZoom: 4, maxZoom: 15, zoomControl: false }), toile = L.canvas({ padding: 0.3 }), { payant, gratuit } = traces(autoroutes);
  L.control.zoom({ position: 'topright' }).addTo(carte);
  carte.attributionControl.setPrefix(false).addAttribution('IGN');
  fond.addTo(carte);
  const ligne = l => L.polyline(l, { renderer: toile, interactive: false, smoothFactor: 0.5 }), traits = [[ligne(gratuit), '--gratuit'], [ligne(payant), '--payant']];
  const points = airesAvecStation(aires).map(([la, lo]) => L.circleMarker([la, lo], { renderer: toile, interactive: false, fillOpacity: 1 }));
  const peindre = () => {
    const { trait, point } = taille(carte.getZoom());
    for (const [t, c] of traits) t.setStyle({ weight: trait, color: couleur(c) });
    for (const p of points) p.setStyle({ fillColor: couleur('--ink'), color: couleur('--lisere'), weight: point > 4 ? 1.5 : 1 }).setRadius(point);
  };
  // Sur l'écran tourné ou déplié, la France entière revient, sauf si la carte a été bougée.
  let vue = null, bougee = false;
  const cadrer = () => { carte.invalidateSize({ pan: false }); if (!bougee) { carte.fitBounds(cadre, { padding: [8, 8], animate: false }); vue = carte.getZoom(); } };
  carte.on('dragstart', () => { bougee = true; }).on('zoomend', () => { if (vue !== null && carte.getZoom() !== vue) bougee = true; peindre(); });
  cadrer(); peindre();
  L.layerGroup([...traits.map(([t]) => t), ...points]).addTo(carte);
  return { cadrer, peindre };
}
