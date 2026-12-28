import test from 'node:test';
import assert from 'node:assert/strict';
import { validerFiche } from '../src/model.js';

const valider = (anneeEngagement) => validerFiche({ anneeEngagement });

test('année d’engagement facultative, mais juste si elle est saisie', () => {
  assert.equal(valider('').valeurs.anneeEngagement, '');
  assert.equal('anneeEngagement' in valider('').erreurs, false);
  assert.equal(valider(' 2012 ').valeurs.anneeEngagement, 2012);
  for (const faux of ['1900', '3000', 'abc', '20x2']) {
    assert.ok(valider(faux).erreurs.anneeEngagement, faux);
  }
});
