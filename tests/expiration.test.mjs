import test from 'node:test';
import assert from 'node:assert/strict';
import { REGLAGES_DEFAUT, cardState, expirationCarte, validerReglages } from '../src/model.js';

test('carte sans date d’expiration : reste valide ; une date absente reste inconnue', () => {
  assert.equal(cardState({ statut: 'imprimee', dateExpiration: '' }, new Date('2090-01-01')), 'valide');
  assert.equal(cardState({ statut: 'suspendue', dateExpiration: '' }), 'suspendue');
  assert.equal(cardState({ statut: 'imprimee' }), 'inconnue');
});

test('date d’expiration selon le réglage', () => {
  const avec = { dureeValidite: 12, sansExpiration: false };
  const sans = { dureeValidite: 12, sansExpiration: true };
  assert.equal(expirationCarte(sans, '2026-01-15', '2027-01-15'), '');
  assert.equal(expirationCarte(avec, '2026-01-15'), '2027-01-15');
  // On garde la date déjà fixée ; on en recrée une si la case a été décochée.
  assert.equal(expirationCarte(avec, '2026-01-15', '2028-06-30'), '2028-06-30');
  assert.equal(expirationCarte(avec, '2026-01-15', ''), '2027-01-15');
});

test('réglage « pas de date d’expiration » : décoché par défaut', () => {
  assert.equal(REGLAGES_DEFAUT.sansExpiration, false);
  assert.equal(validerReglages({ ...REGLAGES_DEFAUT, sansExpiration: true }).valeurs.sansExpiration, true);
});
