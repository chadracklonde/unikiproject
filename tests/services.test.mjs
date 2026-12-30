import test from 'node:test';
import assert from 'node:assert/strict';
import { REGLAGES_DEFAUT, validerReglages } from '../src/model.js';
import { COLONNES, htmlListe, lignesExport } from '../src/export-agents.js';
import { ajoutService } from '../src/model.js';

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

test('export : toutes les données de la fiche, sans les codes internes', () => {
  assert.deepEqual(COLONNES, ['N° de carte', 'Nom', 'Postnom', 'Prénom', 'Date de naissance', 'Adresse', 'Commune', 'Ville', 'Fonction', 'Grade', 'Service', 'Catégorie', 'Matricule', 'Année d’engagement', 'E-mail professionnel', 'Accord e-mail', 'Accord photo', 'Accord données', 'Date de délivrance', 'Date d’expiration', 'Année académique', 'Statut', 'Carte imprimée', 'Fiche créée le', 'Fiche modifiée le']);
  const [ligne] = lignesExport([{ ...AGENT, anneeEngagement: 2015, emailPro: 'a@univ-kindu.ac.cd', consentementEmail: true, consentementPhoto: true, consentementDonnees: true, dateDelivrance: '2026-10-01', anneeAcademique: '2026-2027', carteImprimee: false, creeLe: { toDate: () => new Date(2026, 9, 1) }, verificationId: 'code-secret-0000000', creePar: 'uid-interne' }]);
  assert.equal(ligne.length, COLONNES.length);
  assert.deepEqual(ligne.slice(4, 6), ['17/05/1980', 'Adresse privée']);
  assert.deepEqual(ligne.slice(13), ['2015', 'a@univ-kindu.ac.cd', 'Oui', 'Oui', 'Oui', '01/10/2026', '', '2026-2027', 'Brouillon', 'Non', '01/10/2026', '']);
  assert.ok(!ligne.join(' ').includes('code-secret') && !ligne.join(' ').includes('uid-interne'));
  const html = htmlListe([AGENT], 'Service : Scolarité');
  assert.ok(html.includes('&lt;b&gt;Fonction') && html.includes('Service : Scolarité') && html.includes('Adresse privée'));
});

test('ajout d’un service : nom nettoyé, doublon et longueur refusés', () => {
  assert.deepEqual(ajoutService('  Service   médical ', ['Scolarité']), { nom: 'Service médical', erreur: '' });
  assert.match(ajoutService('scolarité', ['Scolarité']).erreur, /déjà/);
  assert.ok(ajoutService('A', []).erreur && ajoutService('x'.repeat(101), []).erreur);
  assert.ok(ajoutService('Nouveau', Array(300).fill('a')).erreur);
});
