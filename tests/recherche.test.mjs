import test from 'node:test';
import assert from 'node:assert/strict';
import { cleRecherche, dansRecherche } from '../src/model.js';

test('recherche : la clé du matricule ignore majuscules et espaces', async () => {
  const cle = await cleRecherche('matricule', 'spec-1');
  assert.match(cle, /^[0-9a-f]{64}$/);
  assert.equal(await cleRecherche('matricule', ' SPEC-1 '), cle);
  assert.notEqual(await cleRecherche('matricule', 'SPEC-2'), cle);
  assert.equal(await cleRecherche('matricule', ' '), '');
});

test('recherche : le nom complet est exigé, dans n’importe quel ordre, sans accents', async () => {
  const cle = await cleRecherche('nom', 'Spécimen Alpha Test');
  assert.equal(await cleRecherche('nom', '  test SPECIMEN-alpha '), cle);
  assert.notEqual(await cleRecherche('nom', 'Specimen'), cle);
  assert.notEqual(await cleRecherche('matricule', 'Specimen Alpha Test'), cle);
  assert.equal(await cleRecherche('nom', ' - '), '');
});

test('recherche : des homonymes occupent des rangs distincts', async () => {
  const premier = await cleRecherche('nom', 'Specimen Alpha', 0);
  assert.equal(await cleRecherche('nom', 'Specimen Alpha'), premier);
  assert.notEqual(await cleRecherche('nom', 'Specimen Alpha', 1), premier);
});

test('recherche : les cartes validées ou déjà imprimées y figurent, pas les brouillons', () => {
  assert.equal(dansRecherche({ statut: 'validee' }), true);
  assert.equal(dansRecherche({ statut: 'suspendue', carteImprimee: true }), true);
  assert.equal(dansRecherche({ statut: 'brouillon' }), false);
  assert.equal(dansRecherche(null), false);
});
