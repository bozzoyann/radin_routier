// La page (index.html) et ce que l'appli y cherche : contrôles sans navigateur.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lire = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const page = lire('index.html'), app = lire('app.js'), styles = lire('styles.css');

test('un lien vers un autre site s\'ouvre à part : sinon un doigt sur « contributeurs OpenStreetMap » quitte l\'appli et ses résultats', () => {
  for (const [nom, texte] of [['index.html', page], ['app.js', app]]) for (const [a] of texte.matchAll(/<a [^>]*href="https?:[^>]*>/g)) assert.ok(/target="_blank"/.test(a) && /rel="noopener/.test(a), `${nom} : ${a}`);
});

test('chaque élément que l\'appli cherche par son nom existe, une seule fois', () => {
  const noms = [...page.matchAll(/\sid="([^"]+)"/g)].map(x => x[1]);
  assert.deepEqual(noms.filter((x, i) => noms.indexOf(x) !== i), []);
  const crees = new Set([...app.matchAll(/\bid="([\w-]+)"/g)].map(x => x[1]).concat([...app.matchAll(/\.id = '([\w-]+)'/g)].map(x => x[1])));   // fabriqués par l'appli
  const cherches = [...new Set([...app.matchAll(/\$\('([\w-]+)'\)/g)].map(x => x[1]))];
  assert.deepEqual(cherches.filter(x => !noms.includes(x) && !crees.has(x)), []);
});

test('un bouton sans texte a un nom pour les lecteurs d\'écran', () => {
  for (const [, attributs, dedans] of page.matchAll(/<button([^>]*)>([\s\S]*?)<\/button>/g)) {
    const id = /id="([^"]+)"/.exec(attributs)?.[1], ecrit = [`$('${id}').setAttribute('aria-label'`, `$('${id}').textContent = `].some(x => app.includes(x));   // nom ou texte écrit par l'appli
    const nom = ecrit || /aria-label="[^"]+"|aria-labelledby=/.test(attributs);
    assert.ok(nom || dedans.replace(/<[^>]*>/g, '').trim(), `<button${attributs}>`);
  }
});

test('chaque jeton de couleur ou de taille utilisé est défini', () => {
  const definis = new Set([...(styles + app + page).matchAll(/(--[\w-]+)\s*:/g)].map(x => x[1]).concat([...app.matchAll(/setProperty\('(--[\w-]+)'/g)].map(x => x[1])));
  const sans = [...new Set([...(styles + app + page).matchAll(/var\((--[\w-]+)\)/g)].map(x => x[1]))].filter(x => !definis.has(x));
  assert.deepEqual(sans, []);
});
