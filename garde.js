// Réponses des serveurs gardées le temps de l'onglet (décision du 12 décembre 2026) : quand le téléphone ferme l'appli
// en arrière-plan, la page se recharge au retour ; l'appli relance la dernière recherche, et les réponses déjà reçues
// reviennent de ce cache en quelques secondes, sans redemander les serveurs. Les réponses vont dans IndexedDB (quelques
// Mo : trop pour sessionStorage), rangées sous un numéro de session gardé dans sessionStorage : un nouvel onglet ne lit
// pas celles d'un autre. Les réponses d'erreur ne sont jamais gardées (quota, panne : on redemande).

const BASE = 'rr-garde', MAGASIN = 'rep';
export const VIEUX_MS = 12 * 3600e3;   // réponses des sessions précédentes : effacées au-delà de 12 h

/** Clé d'une requête : méthode, adresse et corps. Les en-têtes n'y entrent pas (la clé TomTom passe dans un en-tête :
 *  jamais gardée). */
export function cleRequete(url, opts = {}) {
  return `${(opts.method || 'GET').toUpperCase()} ${url}${opts.body ? `\n${opts.body}` : ''}`;
}

/** Numéro de la session de l'onglet (sessionStorage), créé au premier appel ; null sans sessionStorage. */
function numeroSession() {
  try {
    let s = sessionStorage.getItem(BASE);
    if (!s) { s = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`; sessionStorage.setItem(BASE, s); }
    return s;
  } catch (e) { return null; }
}

/** Magasin IndexedDB : lire(cle) → {s, t, h} ou undefined, ecrire(cle, rep). Null si IndexedDB manque (Node, navigation
 *  privée stricte) : les réponses restent alors en mémoire seulement. */
function magasinIDB() {
  const session = numeroSession();
  if (!session || typeof indexedDB === 'undefined') return null;
  const base = new Promise((ok, ko) => {
    const o = indexedDB.open(BASE, 1);
    o.onupgradeneeded = () => o.result.createObjectStore(MAGASIN);
    o.onsuccess = () => ok(o.result);
    o.onerror = () => ko(o.error);
  });
  const tx = (mode, f) => base.then(db => new Promise((ok, ko) => {
    const t = db.transaction(MAGASIN, mode), r = f(t.objectStore(MAGASIN));
    t.oncomplete = () => ok(r && r.result); t.onerror = () => ko(t.error);
  }));
  // Ménage : réponses des autres sessions vieilles de plus de 12 h (un autre onglet peut encore servir les siennes).
  tx('readwrite', m => {
    const c = m.openCursor();
    c.onsuccess = () => {
      const k = c.result; if (!k) return;
      if (k.value.session !== session && Date.now() - k.value.h > VIEUX_MS) k.delete();
      k.continue();
    };
  }).catch(() => {});
  return {
    vider: () => tx('readwrite', m => m.clear()).catch(() => {}),
    compter: () => tx('readonly', m => m.count()).catch(() => null),
    lire: cle => tx('readonly', m => m.get(`${session} ${cle}`)).catch(() => undefined),
    ecrire: (cle, rep) => tx('readwrite', m => m.put({ ...rep, session }, `${session} ${cle}`)).catch(() => {})
  };
}

let magasinPartage;
const magasinDefaut = () => (magasinPartage === undefined ? (magasinPartage = magasinIDB()) : magasinPartage);
const memoires = new Set();   // mémoire de chaque garde, vidée par viderGarde

/** Nombre de réponses dans le magasin (toutes sessions), ou null s'il manque (3.19.0). `magasin` : pour les tests. */
export async function compterGarde(magasin) {
  const m = magasin === undefined ? magasinDefaut() : magasin;
  return m && m.compter ? m.compter() : null;
}

/** Vide le cache des réponses (bouton des réglages, 3.18.0) : mémoire des gardes et tout le magasin (toutes sessions).
 *  La recherche suivante redemande les serveurs. `magasin` : pour les tests. */
export async function viderGarde(magasin) {
  for (const m of memoires) m.clear();
  const m = magasin === undefined ? magasinDefaut() : magasin;
  if (m && m.vider) await m.vider();
}

/**
 * fetch qui garde les réponses réussies le temps de la session, et espace les vraies requêtes d'au moins `delai` ms
 * (compté depuis la fin de la précédente). Une réponse gardée revient tout de suite, sans attente : c'est ce qui rend le
 * rechargement rapide. Les requêtes d'une même garde doivent passer une par une pour que l'espacement tienne (file de
 * l'appli pour Valhalla, boucle du trafic pour TomTom). La réponse rendue porte l'heure de la vraie requête dans
 * l'en-tête `x-garde-heure` (heure du trafic).
 */
export function garde(fetchFn, { delai = 0, magasin, maintenant = () => Date.now(), attendre } = {}) {
  const memoire = new Map();
  memoires.add(memoire);
  let fin = -Infinity;
  attendre ??= ms => new Promise(r => setTimeout(r, ms));
  const reponse = rep => new Response(rep.t, { status: rep.s, headers: { 'content-type': rep.type || 'application/json', 'x-garde-heure': String(rep.h) } });
  return async (url, opts = {}) => {
    const cle = cleRequete(url, opts), m = magasin === undefined ? magasinDefaut() : magasin;
    let rep = memoire.get(cle) ?? (m ? await m.lire(cle) : undefined);
    if (rep) { memoire.set(cle, rep); return reponse(rep); }
    const attente = fin + delai - maintenant();
    if (attente > 0) await attendre(attente);
    let r;
    try { r = await fetchFn(url, opts); } finally { fin = maintenant(); }
    if (!r.ok) return r;
    const t = await r.text();
    fin = maintenant();
    rep = { s: r.status, t, h: Date.now(), type: r.headers.get('content-type') || '' };
    memoire.set(cle, rep);
    if (m) m.ecrire(cle, rep);
    return reponse(rep);
  };
}

/** Dernière recherche de l'onglet : relancée au rechargement de la page tant que l'onglet vit. */
const RELANCE = 'rr-relance';
export const relance = {
  noter() { try { sessionStorage.setItem(RELANCE, '1'); } catch (e) { /* stockage indisponible */ } },
  aFaire() { try { return sessionStorage.getItem(RELANCE) === '1'; } catch (e) { return false; } }
};
