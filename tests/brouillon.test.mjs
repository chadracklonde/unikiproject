import test from 'node:test';
import assert from 'node:assert/strict';
import { effacerBrouillon, garderBrouillon, lireBrouillon } from '../src/brouillon.js';

const memoire = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
};
const HEURE = 3600000;

test('brouillon de saisie : propre à un compte, gardé un jour', () => {
  const s = memoire();
  garderBrouillon(s, 'u1', { nom: 'SPECIMEN', consentementPhoto: true }, 1000);
  assert.deepEqual(lireBrouillon(s, 'u1', 1000 + HEURE), { nom: 'SPECIMEN', consentementPhoto: true });
  assert.equal(lireBrouillon(s, 'u2', 1000), null);
  assert.equal(lireBrouillon(s, 'u1', 1000 + 25 * HEURE), null);
  assert.equal(lireBrouillon(s, 'u1', 1000), null, 'un brouillon périmé est supprimé');
});

test('brouillon de saisie : effacé, vide ou illisible, rien n’est repris', () => {
  const s = memoire();
  garderBrouillon(s, 'u1', { nom: 'SPECIMEN' });
  effacerBrouillon(s, 'u1');
  assert.equal(lireBrouillon(s, 'u1'), null);
  garderBrouillon(s, 'u1', { nom: '', consentementPhoto: false });
  assert.equal(lireBrouillon(s, 'u1'), null);
  s.setItem('uniki-brouillon-u1', 'pas du json');
  assert.equal(lireBrouillon(s, 'u1'), null);
});
