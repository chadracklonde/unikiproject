// Le nom affiché doit rester le même sur le site, la PWA et l'application Android.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const lire = (chemin) => readFileSync(new URL(`../${chemin}`, import.meta.url), 'utf8');

test('nom « UNIKI Agent » dans la page, le manifeste et Android', () => {
  assert.match(lire('index.html'), /<title>UNIKI Agent<\/title>/);
  assert.match(lire('vite.config.js'), /\bname: 'UNIKI Agent',\s+short_name: 'UNIKI Agent',/);
  assert.match(lire('android/app/src/main/res/values/strings.xml'), /<string name="nom">UNIKI Agent<\/string>/);
});

test('présentation comme base de données des agents', () => {
  for (const fichier of ['src/main.js', 'src/views/accueil-public.js', 'src/views/a-propos.js']) {
    assert.match(lire(fichier), /[Bb]ase de données des agents de l’Université de Kindu/, fichier);
  }
});
