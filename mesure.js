// Savoir si l'appli sert, et ce qui casse (3.69.0) : des compteurs anonymes, et le message de « Signaler un problème ». Fonctions pures.

/** Nom du site chez GoatCounter : public, il se lit dans chaque envoi. Vide : rien n'est compté, et le réglage ne se montre pas. */
export const COMPTEUR = 'radin-routier';

/** Tout ce qui peut être compté. Un nom hors de cette liste ne part pas : ni lieu, ni trajet, ni prix, ni véhicule. */
export const COMPTES = ['ouverture', 'recherche', 'recherche ratée', 'maps', 'feuille de route', 'signalement', 'erreur'];

/** L'adresse d'un compte : l'événement, un détail court (la pastille choisie, l'endroit du code), la version. null si rien ne doit partir. */
export function adresseCompte(site, nom, { detail = '', version = '', hasard = '' } = {}) {
  if (!/^[a-z0-9-]+$/.test(site || '') || !COMPTES.includes(nom)) return null;
  const p = new URLSearchParams({ p: [nom, detail].filter(Boolean).join(' : ').slice(0, 80), t: version, e: 'true', rnd: hasard });
  return `https://${site}.goatcounter.com/count?${p}`;
}

/** L'endroit d'une erreur, sans son texte (il pourrait citer une adresse) : « TypeError app.js:120 ». */
export const endroit = e => {
  const pile = /([\w-]+\.js)[^\s:]*:(\d+)/.exec(e?.error?.stack || e?.reason?.stack || ''), nom = (e?.error || e?.reason)?.name || 'Erreur';
  const ou = pile ? `${pile[1]}:${pile[2]}` : e?.filename ? `${e.filename.split('/').pop().split('?')[0]}:${e.lineno || 0}` : '';
  return [nom, ou].filter(Boolean).join(' ');
};

/** Le message de « Signaler un problème » : de quoi chercher la panne, sans lieu ni trajet. La première ligne reste à remplir. */
export function rapport({ version, appareil, ecran, sombre, recherche, trajets, trafic, enLigne, vehicule, erreurs = [] }) {
  return ['Routier économe, un problème :', '', '', `Version ${version} · écran ${ecran}, ${sombre ? 'sombre' : 'clair'}${enLigne ? '' : ' · hors connexion'}`,
    `Recherche ${recherche} · ${trajets} trajet${trajets > 1 ? 's' : ''} · trafic ${trafic ? 'oui' : 'non'}`, `Véhicule ${vehicule}`,
    ...(erreurs.length ? [`Erreurs : ${erreurs.join(', ')}`] : []), appareil].join('\n');
}
