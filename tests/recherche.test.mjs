import test from 'node:test';
import assert from 'node:assert/strict';
import { cleRecherche } from '../src/model.js';

test('recherche : la clé ignore majuscules, accents et espaces, mais exige les deux', async () => {
  const cle = await cleRecherche('spec-1', '  Spécimen  ');
  assert.match(cle, /^[0-9a-f]{64}$/);
  assert.equal(await cleRecherche(' SPEC-1 ', 'SPECIMEN'), cle);
  assert.notEqual(await cleRecherche('SPEC-2', 'SPECIMEN'), cle);
  assert.notEqual(await cleRecherche('SPEC-1', 'AUTRE'), cle);
  assert.equal(await cleRecherche('', 'SPECIMEN'), '');
  assert.equal(await cleRecherche('SPEC-1', ' '), '');
});
