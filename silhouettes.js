// Silhouettes des véhicules (3.67.0) : de profil, l'avant à droite, dessinées à la main sur la même grille (48 × 24, roues au sol).
// `corps` prend la couleur du texte, `vitre` et le moyeu des roues la laissent voir au travers.
const FORMES = {
  citadine: { corps: 'M8 18.5V12c0-1 .4-1.9 1.1-2.6l3.3-3.6C13.3 4.7 14.4 4.2 15.7 4.2h8.9c1.3 0 2.5.5 3.4 1.5l4.4 4.8 5 1c1.8.4 2.9 1.7 2.9 3.5v3.5z', vitre: 'M12.2 10.5l2.7-3c.4-.5 1-.7 1.6-.7h3.6v3.7zM22 6.8h2.4c.7 0 1.3.3 1.8.8l2.7 2.9H22z', roues: [14.5, 33.5] },
  compacte: { corps: 'M4 18.5V12.7c0-1.5 1-2.7 2.5-2.9l4.1-.6 4.1-3.7c.9-.9 2.1-1.3 3.4-1.3h7.9c1.3 0 2.6.5 3.5 1.4l4 3.9 6.5 1.2c2.3.4 4 1.9 4 4.2v3.6z', vitre: 'M14.4 9.6l2.4-2.2c.5-.4 1-.6 1.6-.6h2.9v2.8zM23.2 6.8h2.5c.7 0 1.3.3 1.8.7l2.2 2.1h-6.5z', roues: [12.5, 35.5] },
  suv: { corps: 'M4.5 18V9.7c0-.8.2-1.5.6-2.2l1.7-2.9C7.5 3.3 8.7 2.6 10.2 2.6h14.7c1.5 0 2.9.6 3.9 1.7l3.7 4 6.3.9c2.5.4 4.2 2.1 4.2 4.6V18z', vitre: 'M8.3 8.7l1.5-2.6c.3-.5.8-.8 1.4-.8h3.9v3.4zM17 5.3h4.3v3.4H17zM23.2 5.3h1.3c.8 0 1.5.3 2 .9l2.2 2.5h-5.5z', roues: [12.5, 35], r: 4.1 },
  ludospace: { corps: 'M5.5 18.5V4.4c0-1.2.9-2.1 2.1-2.1h16.6c1.4 0 2.7.7 3.5 1.8l4.2 5.7 6.3 1.1c2.2.4 3.8 1.8 3.8 4v3.6z', vitre: 'M8.2 5.1h5.4v4.4H8.2zM15.5 5.1h5.4v4.4h-5.4zM22.8 5.1h1.1c.6 0 1.2.3 1.5.8l2.7 3.6h-5.3z', roues: [13, 34.5] },
  fourgon: { corps: 'M2.5 18.5V2.6C2.5 1.7 3.2 1 4.1 1h24.7c1.3 0 2.4.6 3.2 1.6l4.7 6.3 4.9 1.5c2.1.6 3.4 2.2 3.4 4.3v3.8z', vitre: 'M27.5 4h1.2c.5 0 1 .3 1.3.7l3 4.1h-5.5z', roues: [11.5, 36] }
};
/** Le dessin d'un gabarit, en SVG ; `elec` ajoute un éclair sur la portière. */
export function silhouette(gabarit, elec = false) {
  const f = FORMES[gabarit] || FORMES.compacte, r = f.r || 3.6;
  const roue = x => `<circle cx="${x}" cy="19" r="${r + 1.3}" fill="var(--sil-fond,var(--surf))"/><circle cx="${x}" cy="19" r="${r}"/><circle cx="${x}" cy="19" r="1.3" fill="var(--sil-fond,var(--surf))"/>`;
  return `<svg class="sil" viewBox="0 0 48 24" fill="currentColor" aria-hidden="true"><path d="${f.corps}"/><path d="${f.vitre}" fill="var(--sil-fond,var(--surf))"/>${f.roues.map(roue).join('')}${elec ? '<path d="M25.5 10.8l-3.8 4h2.5l-1 3.3 3.9-4.3h-2.6z" fill="var(--sil-fond,var(--surf))"/>' : ''}</svg>`;
}
