import test from 'node:test';
import assert from 'node:assert/strict';
import { loginEmail, cardState, verificationUrl, roleLabel, ROLES } from '../src/model.js';

test('connexion', () => {
  assert.equal(loginEmail(' Jean.K '), 'jean.k@uniki.local');
  assert.throws(() => loginEmail('a b'));
});
test('état de la carte', () => {
  const now = new Date('2027-01-10T12:00:00Z');
  assert.equal(cardState({ statut: 'valide', dateExpiration: '2027-09-30' }, now), 'valide');
  assert.equal(cardState({ statut: 'valide', dateExpiration: '2026-12-31' }, now), 'expiree');
  assert.equal(cardState({ statut: 'perdue', dateExpiration: '2027-09-30' }, now), 'perdue');
  assert.equal(cardState({ statut: 'valide' }, now), 'inconnue');
});
test('adresse du QR', () => assert.equal(verificationUrl('https://x.cd/', 'ab'), 'https://x.cd/v/ab'));
test('rôles autorisés', () => {
  assert.deepEqual(ROLES, ['admin', 'saisie']);
  assert.equal(roleLabel('admin'), 'Administrateur');
  assert.equal(roleLabel('saisie'), 'Agent de saisie');
  assert.equal(roleLabel('autre'), '');
});
