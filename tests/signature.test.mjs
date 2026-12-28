import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TAILLE_MAXIMALE,
  boiteUtile,
  bordFonce,
  encoderSousLimite,
  preparerImageSignature,
  rendreFondTransparent,
} from '../src/signature-image.js';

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

const image = (l, h, ...rects) => {
  const rgba = new Uint8ClampedArray(l * h * 4);
  for (const [x0, y0, w, hh] of rects) {
    for (let y = y0; y < y0 + hh; y += 1) {
      for (let x = x0; x < x0 + w; x += 1) rgba[(y * l + x) * 4 + 3] = 255;
    }
  }
  return rgba;
};

test('boîte utile : une poussière isolée ne compte pas, un point proche si', () => {
  const trait = [60, 90, 80, 20];
  assert.deepEqual(boiteUtile(image(200, 200, trait, [2, 2, 4, 4]), 200, 200), {
    x: 60, y: 90, largeur: 80, hauteur: 20,
  });
  assert.deepEqual(boiteUtile(image(200, 200, trait, [100, 80, 4, 4]), 200, 200), {
    x: 60, y: 80, largeur: 80, hauteur: 30,
  });
});

test('bord foncé : détecté sur une bande ou un cadre, pas sur un trait qui touche', () => {
  assert.equal(bordFonce(image(100, 100, [0, 0, 3, 100]), 100, 100), true);
  assert.equal(bordFonce(image(100, 100, [0, 40, 60, 5]), 100, 100), false);
});

test('image lourde : réessai en plus petit avant de refuser', () => {
  const essais = [];
  const url = encoderSousLimite((cote) => {
    essais.push(cote);
    return 'x'.repeat(cote > 320 ? TAILLE_MAXIMALE + 1 : 10);
  });
  assert.deepEqual(essais, [600, 450, 320]);
  assert.equal(url.length, 10);
  assert.throws(() => encoderSousLimite(() => 'x'.repeat(TAILLE_MAXIMALE + 1)), /trop détaillée/);
});
