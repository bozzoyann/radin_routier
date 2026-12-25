// Réponses des serveurs, gardées pour ne pas les redemander (IndexedDB : quelques Mo par trajet, trop pour sessionStorage).
// - Itinéraires et adresses (`commun`) : sept jours, d'une ouverture à l'autre (3.67.0). Un trajet déjà cherché revient en quelques
//   secondes au lieu de deux minutes, et le serveur public ne refait pas le même calcul.
// - Trafic, prix, vent : le temps de l'onglet (décision du 12 décembre 2026 : le téléphone ferme l'appli en arrière-plan, la page se
//   recharge, « Comparer » reprend où elle en était), et jamais plus vieux que leur `vie` : un trafic de ce matin ne sert plus ce soir.
// Les réponses d'erreur ne sont jamais gardées (quota, panne : on redemande).

const BASE = 'rr-garde', MAGASIN = 'rep', COMMUN = 'commun';
const LIRE_MAX = 1500;   // ms
export const VIEUX_MS = 12 * 3600e3;   // réponses des sessions précédentes : effacées au-delà de 12 h
export const VIE_COMMUNE = 7 * 24 * 3600e3;   // itinéraires et adresses
const MAX_REPONSES = 4000;   // une quarantaine de longs trajets ; au-delà, les plus anciennes partent
const MEMOIRE = 200;         // réponses gardées sous la main par service ; les autres se relisent dans le magasin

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

// Réponses compressées dans le magasin : moitié moins de place. Sans CompressionStream (vieux navigateur), telles quelles.
const tasser = async rep => (typeof CompressionStream === 'undefined' || rep.t.length < 2000 ? rep
  : { ...rep, t: '', z: await new Response(new Blob([rep.t]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer() });
const detasser = async rep => (rep && rep.z ? { ...rep, z: undefined, t: await new Response(new Blob([rep.z]).stream().pipeThrough(new DecompressionStream('gzip'))).text() } : rep);

/** Magasin IndexedDB : lire(cle, commun) → {s, t, h} ou undefined, ecrire(cle, rep, commun). Null si IndexedDB manque (Node, navigation
 *  privée stricte) : les réponses restent alors en mémoire seulement. */
function magasinIDB() {
  const session = numeroSession();
  if (!session || typeof indexedDB === 'undefined') return null;
  const base = new Promise((ok, ko) => {
    const o = indexedDB.open(BASE, 2);
    o.onupgradeneeded = () => {   // 2 (3.67.0) : rangées aussi par heure, pour effacer les plus anciennes sans les lire
      const m = o.result.objectStoreNames.contains(MAGASIN) ? o.transaction.objectStore(MAGASIN) : o.result.createObjectStore(MAGASIN);
      if (!m.indexNames.contains('h')) m.createIndex('h', 'h');
    };
    o.onsuccess = () => { o.result.onversionchange = () => o.result.close(); ok(o.result); };
    o.onerror = () => ko(o.error);
  });
  base.catch(() => {});
  const tx = (mode, f) => base.then(db => new Promise((ok, ko) => {
    const t = db.transaction(MAGASIN, mode), r = f(t.objectStore(MAGASIN));
    t.oncomplete = () => ok(r && r.result); t.onerror = () => ko(t.error); t.onabort = () => ko(t.error);
  }));
  const rang = (cle, commun) => `${commun ? COMMUN : session} ${cle}`;
  // Ménage : les autres sessions ouvertes il y a plus de 12 h (un autre onglet peut encore servir les siennes). L'heure est dans
  // leur numéro : on saute d'une session à la suivante, sans lire les réponses (3.58.2 : des centaines de Mo relus à chaque
  // ouverture, et la première adresse attendait derrière). Un peu après l'ouverture, quand plus rien ne presse.
  const menage = () => tx('readwrite', m => {
    const c = m.openKeyCursor();
    c.onsuccess = () => {
      const k = c.result; if (!k) return;
      const s = String(k.key).split(' ')[0], tout = IDBKeyRange.bound(`${s} `, `${s} \uffff`);
      if (s !== COMMUN && vieille(s, session)) m.delete(tout);
      k.continue(`${s} \uffff`);
    };
    // Puis, de la plus ancienne à la plus récente : au-delà de sept jours, ou en trop.
    const n = m.count();
    n.onsuccess = () => {
      let trop = n.result - MAX_REPONSES;
      const v = m.index('h').openKeyCursor(), limite = Date.now() - VIE_COMMUNE;
      v.onsuccess = () => { const k = v.result; if (!k || (k.key > limite && trop <= 0)) return; m.delete(k.primaryKey); trop--; k.continue(); };
    };
  }).catch(() => {});
  setTimeout(menage, 5000);
  return {
    vider: () => tx('readwrite', m => m.clear()).catch(() => {}),
    compter: () => tx('readonly', m => m.count()).catch(() => null),
    lire: (cle, commun) => tx('readonly', m => m.get(rang(cle, commun))).then(detasser).catch(() => undefined),
    ecrire: (cle, rep, commun) => tasser(rep).then(x => tx('readwrite', m => m.put({ ...x, session: commun ? COMMUN : session }, rang(cle, commun)))).catch(() => {})
  };
}

let magasinPartage;
/** Un navigateur qui interdit le stockage lève une erreur dès qu'on y touche : sans magasin, l'appli marche quand même. */
const magasinDefaut = () => { if (magasinPartage === undefined) try { magasinPartage = magasinIDB(); } catch (e) { magasinPartage = null; } return magasinPartage; };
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
 * fetch qui garde les réponses réussies, et espace les départs des vraies requêtes d'au moins `delai` ms. Serveur saturé (429) : la
 * suivante attend `recul` ms. Une réponse gardée revient tout de suite, sans attente : c'est ce qui rend le rechargement rapide.
 * `vie` : âge maximal d'une réponse gardée (ms, ou selon l'adresse) ; `commun` : gardée d'une session à l'autre. La réponse rendue
 * porte l'heure de la vraie requête dans l'en-tête `x-garde-heure` (heure du trafic).
 */
export function garde(fetchFn, { delai = 0, recul = 10000, vie = VIEUX_MS, commun = false, magasin, maintenant = () => Date.now(), attendre } = {}) {
  const memoire = new Map();
  memoires.add(memoire);
  let prochain = -Infinity;   // heure à partir de laquelle la prochaine vraie requête peut partir
  attendre ??= ms => new Promise(r => setTimeout(r, ms));
  // Le magasin est une aide, jamais un passage obligé : sans réponse en LIRE_MAX, on demande au serveur, et on ne le relit plus
  // tant qu'il n'a pas répondu (3.58.2).
  let muet = false;
  const lire = (m, cle) => {
    let t;
    const lu = Promise.resolve(m.lire(cle, commun)).then(x => { clearTimeout(t); muet = false; return x; });
    return Promise.race([lu, new Promise(r => { t = setTimeout(() => { muet = true; r(undefined); }, LIRE_MAX); })]);
  };
  const retenir = (cle, rep) => { memoire.delete(cle); memoire.set(cle, rep); if (memoire.size > MEMOIRE) memoire.delete(memoire.keys().next().value); };
  const reponse = rep => new Response(rep.t, { status: rep.s, headers: { 'content-type': rep.type || 'application/json', 'x-garde-heure': String(rep.h) } });
  return async (url, opts = {}) => {
    const cle = cleRequete(url, opts), m = magasin === undefined ? magasinDefaut() : magasin;
    const age = typeof vie === 'function' ? vie(url) : vie, bonne = rep => (rep && maintenant() - rep.h <= age ? rep : undefined);
    let rep = bonne(memoire.get(cle)) ?? (m && !muet ? bonne(await lire(m, cle)) : undefined);
    if (rep) { retenir(cle, rep); return reponse(rep); }
    // Le créneau est pris avant d'attendre : deux requêtes en même temps partent quand même l'une après l'autre.
    const t0 = maintenant(), depart = Math.max(t0, prochain);
    prochain = depart + delai;
    if (depart > t0) await attendre(depart - t0);
    const r = await fetchFn(url, opts);
    if (r.status === 429) prochain = Math.max(prochain, maintenant() + recul);
    if (!r.ok) return r;
    const t = await r.text();
    rep = { s: r.status, t, h: maintenant(), type: r.headers.get('content-type') || '' };
    retenir(cle, rep);
    if (m) m.ecrire(cle, rep, commun);
    return reponse(rep);
  };
}
