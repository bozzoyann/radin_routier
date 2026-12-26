import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
/** Un jeton de `:root` : [clair, sombre]. */
const jeton = n => css.match(new RegExp(`--${n}:light-dark\\((#[0-9a-f]{6}),(#[0-9a-f]{6})\\)`)).slice(1);
const lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('contraste : le contour des champs se voit (3 pour 1), les textes se lisent (4,5 pour 1), en clair et en sombre', () => {
  for (const mode of [0, 1]) {
    for (const fond of ['surf', 'carte']) {
      const f = jeton(fond)[mode], k = n => contraste(jeton(n)[mode], f);
      assert.ok(k('bord') >= 3, `bord sur ${fond} : ${k('bord').toFixed(2)}`);
      for (const t of ['ink', 'mut', 'bleu-txt']) assert.ok(k(t) >= 4.5, `${t} sur ${fond} : ${k(t).toFixed(2)}`);
    }
  }
});

test('contraste : les traits de la carte des péages se voient sur le fond de carte et dans la légende (3 pour 1)', () => {
  for (const mode of [0, 1]) for (const trait of ['payant', 'gratuit']) for (const fond of ['surf', 'carte', 'carte-terre']) {
    const c = contraste(jeton(trait)[mode], jeton(fond)[mode]);
    assert.ok(c >= 3, `${trait} sur ${fond} : ${c.toFixed(2)}`);
  }
});

test('contraste : les montants se lisent dans la barre des dépenses (4,5 pour 1), en clair et en sombre', () => {
  for (const mode of [0, 1]) for (const [texte, fond] of [['sur-conso', 'conso'], ['sur-clair', 'usure'], ['sur-clair', 'peage'], ['ink', 'eco']]) {
    const c = contraste(jeton(texte)[mode], jeton(fond)[mode]);
    assert.ok(c >= 4.5, `${texte} sur ${fond} : ${c.toFixed(2)}`);
  }
});
