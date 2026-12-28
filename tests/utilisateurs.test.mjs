import test from 'node:test';
import assert from 'node:assert/strict';
import { roleEffectif, validerUtilisateur } from '../src/model.js';

test('rôle effectif : la fiche prime, bloquée elle retire tout', () => {
  assert.equal(roleEffectif(null, 'admin'), 'admin');
  assert.equal(roleEffectif(null, undefined), '');
  assert.equal(roleEffectif(null, 'super'), '');
  assert.equal(roleEffectif({ role: 'saisie', actif: true }, 'admin'), 'saisie');
  assert.equal(roleEffectif({ role: 'admin', actif: false }, 'admin'), '');
  assert.equal(roleEffectif({ role: 'super', actif: true }, 'admin'), '');
});

test('nouvel utilisateur : nom court, rôle connu, mot de passe assez long', () => {
  const bon = validerUtilisateur({ nom: ' Paul.K ', motDePasse: 'abcdefghij', role: 'saisie' });
  assert.deepEqual(bon, { valide: true, erreurs: {}, valeurs: { nom: 'paul.k', motDePasse: 'abcdefghij', role: 'saisie' } });
  const mauvais = validerUtilisateur({ nom: 'a@b.cd', motDePasse: 'court', role: '' });
  assert.equal(mauvais.valide, false);
  assert.deepEqual(Object.keys(mauvais.erreurs).sort(), ['motDePasse', 'nom', 'role']);
});
