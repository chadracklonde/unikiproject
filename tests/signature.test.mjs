import test from 'node:test';
import assert from 'node:assert/strict';
import { boiteUtile, preparerImageSignature, rendreFondTransparent } from '../src/signature-image.js';

const pixels = (...valeurs) => new Uint8ClampedArray(valeurs.flatMap(([v, a = 255]) => [v, v, v, a]));
const alphas = (rgba) => [...rgba].filter((_, i) => i % 4 === 3);

test('fond clair transparent, traits conservés, bord progressif', () => {
  const rgba = pixels([255], [0], [217], [0, 0]);
  const part = rendreFondTransparent(rgba);
  const [blanc, noir, bord, deja] = alphas(rgba);
  assert.equal(blanc, 0);
  assert.equal(noir, 255);
  assert.ok(bord > 0 && bord < 255);
  assert.equal(deja, 0);
  assert.equal(part, 0.5);
});

test('fond gris : rien ne devient transparent', () => {
  assert.equal(rendreFondTransparent(pixels([180], [180], [180])), 0);
});

test('boîte utile : les marges vides sont rognées', () => {
  const rgba = new Uint8ClampedArray(100 * 100 * 4);
  for (let y = 45; y <= 54; y += 1) {
    for (let x = 40; x <= 59; x += 1) rgba[(y * 100 + x) * 4 + 3] = 255;
  }
  assert.deepEqual(boiteUtile(rgba, 100, 100), { x: 40, y: 45, largeur: 20, hauteur: 10 });
  assert.equal(boiteUtile(new Uint8ClampedArray(400), 10, 10), null);
});

test('un fichier qui n’est ni PNG ni JPEG est refusé', async () => {
  await assert.rejects(preparerImageSignature({ type: 'application/pdf' }), {
    message: 'Choisissez une image PNG ou JPEG.',
  });
});
