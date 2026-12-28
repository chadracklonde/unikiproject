import test from 'node:test';
import assert from 'node:assert/strict';
import { REGLAGES_DEFAUT, validerReglages } from '../src/model.js';
import { COLONNES, htmlListe, lignesExport } from '../src/export-agents.js';

test('services : un par ligne, sans doublon ni ligne vide, rangés', () => {
  const r = validerReglages({ ...REGLAGES_DEFAUT, services: ' Scolarité \n\nBibliothèque\n scolarité\nService   numérique ' });
  assert.deepEqual(r.valeurs.services, ['Bibliothèque', 'Scolarité', 'Service numérique']);
  assert.equal(r.valide, true);
  assert.deepEqual(validerReglages(REGLAGES_DEFAUT).valeurs.services, []);
  assert.ok(validerReglages({ ...REGLAGES_DEFAUT, services: 'A' }).erreurs.services);
  assert.ok(validerReglages({ ...REGLAGES_DEFAUT, services: 'x'.repeat(101) }).erreurs.services);
});

const AGENT = {
  numeroCarte: 'UNIKI-2026-00001', nom: 'SPECIMEN', postnom: '', prenom: 'Essai', matricule: 'SPEC-1',
  fonction: '<b>Fonction</b>', grade: 'Assistant', service: 'Scolarité', categorie: 'academique',
  statut: 'brouillon', dateNaissance: '1980-05-17', adresse: 'Adresse privée', dateExpiration: '',
};

test('export : les colonnes prévues, sans date de naissance ni adresse', () => {
  assert.deepEqual(COLONNES, ['N° de carte', 'Nom complet', 'Matricule', 'Fonction', 'Grade', 'Service', 'Catégorie', 'Statut']);
  assert.deepEqual(lignesExport([AGENT]), [['UNIKI-2026-00001', 'SPECIMEN Essai', 'SPEC-1', '<b>Fonction</b>', 'Assistant', 'Scolarité', 'Académique', 'Brouillon']]);
  const html = htmlListe([AGENT], 'Service : Scolarité');
  assert.ok(html.includes('&lt;b&gt;Fonction') && html.includes('Service : Scolarité'));
  assert.ok(!html.includes('1980') && !html.includes('Adresse privée'));
});
