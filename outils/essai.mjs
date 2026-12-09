// Essai de l'appli dans un vrai navigateur, avec les réponses des serveurs gardées en cache sur le disque.
// Pour vérifier une modification de l'affichage sans redemander 120 trajets au serveur public Valhalla à chaque fois.
//
//   node outils/essai.mjs [départ] [arrivée] [--ecrans 1031x689,412x960] [--sombre] [--pro] [--sortie dossier]
//   (par défaut : Toulouse → Lyon, le long trajet de référence du BRIEF ; captures dans outils/.cache/captures)
//
// - Premier passage : les requêtes partent vraiment (au moins 1,1 s entre deux requêtes Valhalla, comme l'appli),
//   et chaque réponse est enregistrée dans outils/.cache/<hôte>/ (clé : méthode, adresse et corps de la requête).
// - Passages suivants : les réponses viennent du cache, en un éclair.
// - L'attente de l'appli entre deux requêtes (DELAI_VALHALLA) est mise à zéro dans le navigateur d'essai seulement :
//   c'est l'outil qui espace les vraies requêtes (au moins 1,1 s), et seulement elles.
// - Les tuiles de la carte sont remplacées par un carré gris (fond de carte inutile pour l'essai, parfois bloqué).
//
// Outil de développement : Playwright n'est pas une dépendance de l'appli (préinstallé dans l'environnement
// de Claude Code ; ailleurs, l'installer à part). Le cache n'est pas versionné (.gitignore).
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(RACINE, 'outils', '.cache');

// ---------- Arguments ----------
const args = process.argv.slice(2), opt = (nom, def) => { const i = args.indexOf(nom); return i < 0 ? def : args.splice(i, 2)[1]; };
const drapeau = nom => { const i = args.indexOf(nom); if (i >= 0) args.splice(i, 1); return i >= 0; };
const ecrans = opt('--ecrans', '1031x689,412x960').split(',').map(e => e.split('x').map(Number));
const sortie = opt('--sortie', join(CACHE, 'captures'));
const sombre = drapeau('--sombre'), pro = drapeau('--pro');
const [depart = 'Toulouse', arrivee = 'Lyon'] = args;

// ---------- Serveur statique de l'appli ----------
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const serveur = createServer(async (req, res) => {
  let chemin = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (chemin.endsWith('/')) chemin += 'index.html';
  if (chemin.includes('..')) { res.writeHead(400).end(); return; }
  try {
    let corps = await readFile(join(RACINE, chemin));
    if (chemin === '/routing.js') corps = Buffer.from(String(corps).replace(/DELAI_VALHALLA = \d+/, 'DELAI_VALHALLA = 0'));
    if (chemin === '/app.js') corps = Buffer.concat([corps, Buffer.from(LECTURE)]);
    res.writeHead(200, { 'Content-Type': TYPES[extname(chemin)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(corps);
  } catch { res.writeHead(404).end(); }
});
await new Promise(r => serveur.listen(0, '127.0.0.1', r));
const ADRESSE = `http://127.0.0.1:${serveur.address().port}/`;

// Lecture des trajets classés, ajoutée à app.js dans le navigateur d'essai seulement (variables du module)
const LECTURE = `
window.__essai = () => {
  const s = settings(), rows = affiches.map(r => ({ min: r.min, km: r.km, eur: cost(r, s).eur, j110: !!r.jumeau }));
  return { rows, k: classer(rows.map(x => ({ min: x.min, eur: x.eur })), limite, seuil) };
};`;

// ---------- Cache des serveurs ----------
const HOTES = ['valhalla1.openstreetmap.de', 'photon.komoot.io', 'data.economie.gouv.fr'];
const stats = { cache: 0, reseau: 0, echecs: 0 };
let finValhalla = 0, fileValhalla = Promise.resolve();
const pause = ms => new Promise(r => setTimeout(r, ms));
async function servir(route) {
  const req = route.request(), url = new URL(req.url());
  const cle = createHash('sha1').update(`${req.method()} ${req.url()} ${req.postData() || ''}`).digest('hex');
  const fichier = join(CACHE, url.hostname, `${cle}.json`);
  try {
    const { status, type, corps } = JSON.parse(await readFile(fichier, 'utf8'));
    stats.cache++;
    return route.fulfill({ status, contentType: type, body: corps, headers: { 'Access-Control-Allow-Origin': '*' } });
  } catch { /* absent du cache : on demande au serveur */ }
  const appel = async () => {
    if (url.hostname.startsWith('valhalla')) {
      const attente = finValhalla + 1100 - Date.now();
      if (attente > 0) await pause(attente);
    }
    try { return await route.fetch({ timeout: 60000 }); } finally { if (url.hostname.startsWith('valhalla')) finValhalla = Date.now(); }
  };
  // Valhalla : une requête à la fois, comme dans l'appli (serveur public et partagé)
  const tour = url.hostname.startsWith('valhalla') ? (fileValhalla = fileValhalla.then(appel, appel)) : appel();
  try {
    const rep = await tour, corps = await rep.text(), status = rep.status(), type = rep.headers()['content-type'] || 'application/json';
    stats.reseau++;
    if (status === 200) { await mkdir(dirname(fichier), { recursive: true }); await writeFile(fichier, JSON.stringify({ url: req.url(), status, type, corps })); }
    return route.fulfill({ status, contentType: type, body: corps, headers: { 'Access-Control-Allow-Origin': '*' } });
  } catch (e) { stats.echecs++; return route.abort(); }
}
const TUILE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGPo6OgAAAMEAYFL09IQAAAAAElFTkSuQmCC', 'base64');

// ---------- Navigateur ----------
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } : undefined;
const navigateur = await chromium.launch({ proxy });
const [L, H] = ecrans[0];
const ctx = await navigateur.newContext({ viewport: { width: L, height: H }, colorScheme: sombre ? 'dark' : 'light' });
await ctx.route(u => HOTES.includes(u.hostname), servir);
await ctx.route(u => u.hostname.endsWith('tile.openstreetmap.org'), r => r.fulfill({ status: 200, contentType: 'image/png', body: TUILE }));
const page = await ctx.newPage();
const erreurs = [];
page.on('pageerror', e => erreurs.push(e.message));
await page.goto(ADRESSE);
await page.waitForSelector('#from');
if (pro) await page.click('#proRapide');

// Saisie : on tape, on attend les suggestions, on prend la première (Entrée lance la recherche sur l'arrivée)
const t0 = Date.now();
for (const [id, v] of [['#from', depart], ['#to', arrivee]]) {
  await page.fill(id, v);
  await page.waitForSelector(`${id}-l li`, { timeout: 15000 }).catch(() => {});
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
  await pause(300);
}
if (await page.$eval('#go', b => !b.disabled)) await page.click('#go');
// Fin : plus de bouton « Arrêter », bouton « Comparer » de nouveau actif, résultats affichés
await page.waitForFunction(() => !document.getElementById('res').hidden && document.getElementById('stopx').hidden && !document.getElementById('go').disabled, null, { timeout: 15 * 60000, polling: 500 });
const duree = Math.round((Date.now() - t0) / 1000);
await pause(1500);

await mkdir(sortie, { recursive: true });
const captures = [];
for (const [l, h] of ecrans) {
  await page.setViewportSize({ width: l, height: h }); await pause(1200);
  const f = join(sortie, `${l}x${h}${sombre ? '-sombre' : ''}${pro ? '-pro' : ''}.png`);
  await page.screenshot({ path: f }); captures.push(f);
}
const { rows, k } = await page.evaluate(() => window.__essai());
const p0 = rows[k.rapide].eur, plusChers = k.masques.filter(j => rows[j].eur > p0);
const bilan = await page.$eval('#res', e => (e.querySelector('.bilan-li') || e).innerText.replace(/\s+/g, ' ').trim());
const synthese = await page.$eval('.synth', e => e.innerText.split('\n').slice(0, 4).join(' · '));
console.log(`${depart} → ${arrivee} : ${duree} s · réponses du cache ${stats.cache}, du réseau ${stats.reseau}, échecs ${stats.echecs}`);
console.log(`Synthèse : ${synthese}`);
console.log(`Bilan : ${bilan}`);
console.log(`Trajets : ${rows.length} (dont ${rows.filter(x => x.j110).length} à 110) · escalier ${k.escalier.length} · autres ${k.variantes.length} · écartés ${k.masques.length}, dont ${plusChers.length} plus chers que le plus rapide (${Math.round(p0)} €), soit ${plusChers.filter(j => !rows[j].j110).length} tracés sur la carte (les jumeaux à 110 suivent le même tracé)`);
console.log(`Captures : ${captures.join(', ')}`);
if (erreurs.length) console.log(`Erreurs de la page : ${erreurs.join(' | ')}`);
await navigateur.close(); serveur.close();
