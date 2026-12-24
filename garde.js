// Réponses des serveurs gardées le temps de l'onglet (décision du 12 décembre 2026) : quand le téléphone ferme l'appli
// en arrière-plan, la page se recharge au retour ; « Comparer » relance la dernière recherche (plus de relance d'elle-même
// depuis la 3.26.0), et les réponses déjà reçues reviennent de ce cache en quelques secondes, sans redemander les serveurs. Les réponses vont dans IndexedDB (quelques
// Mo : trop pour sessionStorage), rangées sous un numéro de session gardé dans sessionStorage : un nouvel onglet ne lit
// pas celles d'un autre. Les réponses d'erreur ne sont jamais gardées (quota, panne : on redemande).

const BASE = 'rr-garde', MAGASIN = 'rep';
const LIRE_MAX = 1500;   // ms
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

/** Session `s` à effacer : une autre que la nôtre, ouverte il y a plus de 12 h (ou au numéro illisible). */
export function vieille(s, session, t = Date.now()) {
  const h = parseInt(s.split('-')[0], 36);
  return s !== session && !(t - h <= VIEUX_MS);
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
  // Ménage : les autres sessions ouvertes il y a plus de 12 h (un autre onglet peut encore servir les siennes). L'heure est dans
  // leur numéro : on saute d'une session à la suivante, sans lire les réponses (3.58.2 : des centaines de Mo relus à chaque
  // ouverture, et la première adresse attendait derrière). Un peu après l'ouverture, quand plus rien ne presse.
  const menage = () => tx('readwrite', m => {
    const c = m.openKeyCursor();
    c.onsuccess = () => {
      const k = c.result; if (!k) return;
      const s = String(k.key).split(' ')[0], tout = IDBKeyRange.bound(`${s} `, `${s} \uffff`);
      if (vieille(s, session)) m.delete(tout);
      k.continue(`${s} \uffff`);
    };
  }).catch(() => {});
  setTimeout(menage, 5000);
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
 * fetch qui garde les réponses réussies le temps de la session, et espace les départs des vraies requêtes d'au moins
 * `delai` ms. Serveur saturé (429) : la suivante attend `recul` ms. Une réponse gardée revient tout de suite, sans attente : c'est ce qui rend le
 * rechargement rapide. Les requêtes d'une même garde doivent passer une par une pour que l'espacement tienne (file de
 * l'appli pour Valhalla, boucle du trafic pour TomTom). La réponse rendue porte l'heure de la vraie requête dans
 * l'en-tête `x-garde-heure` (heure du trafic).
 */
export function garde(fetchFn, { delai = 0, recul = 10000, magasin, maintenant = () => Date.now(), attendre } = {}) {
  const memoire = new Map();
  memoires.add(memoire);
  let prochain = -Infinity;   // heure à partir de laquelle la prochaine vraie requête peut partir
  attendre ??= ms => new Promise(r => setTimeout(r, ms));
  // Le magasin est une aide, jamais un passage obligé : sans réponse en LIRE_MAX, on demande au serveur, et on ne le relit plus
  // tant qu'il n'a pas répondu (3.58.2).
  let muet = false;
  const lire = (m, cle) => {
    let t;
    const lu = Promise.resolve(m.lire(cle)).then(x => { clearTimeout(t); muet = false; return x; });
    return Promise.race([lu, new Promise(r => { t = setTimeout(() => { muet = true; r(undefined); }, LIRE_MAX); })]);
  };
  const reponse = rep => new Response(rep.t, { status: rep.s, headers: { 'content-type': rep.type || 'application/json', 'x-garde-heure': String(rep.h) } });
  return async (url, opts = {}) => {
    const cle = cleRequete(url, opts), m = magasin === undefined ? magasinDefaut() : magasin;
    let rep = memoire.get(cle) ?? (m && !muet ? await lire(m, cle) : undefined);
    if (rep) { memoire.set(cle, rep); return reponse(rep); }
    const attente = prochain - maintenant();
    if (attente > 0) await attendre(attente);
    prochain = maintenant() + delai;
    const r = await fetchFn(url, opts);
    if (r.status === 429) prochain = maintenant() + recul;
    if (!r.ok) return r;
    const t = await r.text();
    rep = { s: r.status, t, h: Date.now(), type: r.headers.get('content-type') || '' };
    memoire.set(cle, rep);
    if (m) m.ecrire(cle, rep);
    return reponse(rep);
  };
}
