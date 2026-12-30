// Adresse détaillée : ligne de la carte, contrôles, fiches anciennes, exports.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAMPS_ADRESSE,
  adresseCarte,
  adresseDetaillee,
  differences,
  fichePublique,
  validerFiche,
  validerPreinscription,
} from '../src/model.js';
import { preparerApercuPublic } from '../src/card.js';
import { COLONNES, lignesExport } from '../src/export-agents.js';
import { garderBrouillon, lireBrouillon } from '../src/brouillon.js';

const DETAIL = {
  avenue: 'Lumumba', numero: '12', quartier: 'Basoko', commune: 'Kasuku', ville: 'Kindu',
};
const BASE = {
  nom: 'SPECIMEN', prenom: 'Essai', dateNaissance: '1985-04-12', fonction: 'Assistant',
  grade: 'A1', service: 'Service fictif', categorie: 'academique', matricule: 'SPEC-001',
  emailPro: '', consentementEmail: false, consentementPhoto: true, consentementDonnees: true,
  dateDelivrance: '2026-12-30',
};

test('ligne de la carte : avenue, numéro et quartier seulement', () => {
  assert.equal(adresseCarte(DETAIL), 'Av. Lumumba n° 12, Q. Basoko');
  assert.equal(adresseCarte({ ...DETAIL, numero: '' }), 'Av. Lumumba, Q. Basoko');
  assert.equal(adresseCarte({}), '');
});

test('ligne de la carte : un type de voie ou de quartier déjà écrit n’est pas doublé', () => {
  for (const avenue of ['Av. Lumumba', 'av Lumumba', 'Av.Lumumba', 'Avenue Lumumba', 'AVENUE Lumumba',
    'Boulevard Joseph', 'Bd. Joseph', 'Rue des Écoles', 'Route Lokando']) {
    assert.equal(adresseCarte({ avenue }), avenue);
  }
  for (const quartier of ['Q. Basoko', 'Q.Basoko', 'q Basoko', 'Quartier Basoko', 'Q/Basoko']) {
    assert.equal(adresseCarte({ quartier }), quartier);
  }
  assert.equal(adresseCarte({ avenue: 'Avocatiers', quartier: 'Quiétude' }), 'Av. Avocatiers, Q. Quiétude');
  for (const numero of ['n° 12', 'N°12', 'No. 12', 'numéro 12']) {
    assert.equal(adresseCarte({ avenue: 'Inga', numero }), 'Av. Inga n° 12');
  }
});

test('fiche : avenue, quartier, commune et ville obligatoires, numéro facultatif', () => {
  const ok = validerFiche({ ...BASE, ...DETAIL, numero: '' });
  assert.equal(ok.valide, true, JSON.stringify(ok.erreurs));
  assert.equal(ok.valeurs.adresse, 'Av. Lumumba, Q. Basoko');
  assert.equal(ok.valeurs.commune, 'Kasuku');
  const vide = validerFiche({ ...BASE, ville: 'Kindu' });
  assert.deepEqual(Object.keys(vide.erreurs).sort(), ['avenue', 'commune', 'quartier']);
});

test('fiche : la ligne composée remplace un ancien texte dès qu’une case est remplie', () => {
  const ok = validerFiche({ ...BASE, ...DETAIL, adresse: 'Ancienne adresse' });
  assert.equal(ok.valeurs.adresse, 'Av. Lumumba n° 12, Q. Basoko');
  const partiel = validerFiche({ ...BASE, adresse: 'Ancienne adresse', avenue: 'Inga', ville: 'Kindu' });
  assert.deepEqual(Object.keys(partiel.erreurs).sort(), ['commune', 'quartier']);
});

test('fiche ancienne : l’adresse est gardée sans ressaisie', () => {
  for (const ville of ['', 'Kindu']) {
    const r = validerFiche({ ...BASE, adresse: '12, avenue du Marché, Kindu', ville });
    assert.equal(r.valide, true, JSON.stringify(r.erreurs));
    assert.equal(r.valeurs.adresse, '12, avenue du Marché, Kindu');
    for (const champ of CHAMPS_ADRESSE) assert.equal(r.valeurs[champ], '');
  }
});

test('adresse détaillée reconnue seulement si elle correspond à la ligne enregistrée', () => {
  assert.equal(adresseDetaillee({ ...DETAIL, adresse: adresseCarte(DETAIL) }), true);
  // Une ancienne version de l’application a changé la ligne sans les cases.
  assert.equal(adresseDetaillee({ ...DETAIL, adresse: 'Autre adresse' }), false);
  assert.equal(adresseDetaillee({ adresse: 'Ancienne' }), false);
});

test('pré-inscription : cinq cases contrôlées', () => {
  const r = validerPreinscription({ ...BASE, ...DETAIL, consentement: true });
  assert.equal(r.valide, true, JSON.stringify(r.erreurs));
  assert.equal(r.valeurs.adresse, 'Av. Lumumba n° 12, Q. Basoko');
});

test('corrections : les cases absentes d’une fiche ancienne ne comptent pas comme changées', () => {
  const agent = { adresse: 'Ancienne' };
  const vides = Object.fromEntries(CHAMPS_ADRESSE.map((c) => [c, '']));
  assert.deepEqual(differences(agent, { adresse: 'Ancienne', ...vides }), []);
});

test('privé : ni la fiche publique ni les exports sans commune et ville', () => {
  const fiche = { ...BASE, ...DETAIL, adresse: adresseCarte(DETAIL), consentementEmail: false };
  const publique = fichePublique(fiche);
  for (const champ of ['adresse', ...CHAMPS_ADRESSE]) assert.equal(champ in publique, false);
  const [ligne] = lignesExport([fiche]);
  assert.equal(ligne[COLONNES.indexOf('Commune')], 'Kasuku');
  assert.equal(ligne[COLONNES.indexOf('Ville')], 'Kindu');
  const [perimee] = lignesExport([{ ...fiche, adresse: 'Autre' }]);
  assert.equal(perimee[COLONNES.indexOf('Commune')], '');
});

test('aperçu public : la ligne est composée depuis les cases', async () => {
  const carte = await preparerApercuPublic({ ...BASE, ...DETAIL }, '', '2026-12-30');
  assert.ok(carte.recto.includes('Av. Lumumba n° 12, Q. Basoko'));
  assert.equal(carte.recto.includes('Kasuku'), false);
});

test('brouillon : la ville préremplie ne suffit pas à garder une saisie', () => {
  const memoire = new Map();
  const stockage = {
    getItem: (k) => memoire.get(k) ?? null,
    setItem: (k, v) => memoire.set(k, v),
    removeItem: (k) => memoire.delete(k),
  };
  garderBrouillon(stockage, 'u', { ville: 'Kindu', dateDelivrance: '2026-12-30', nom: '' });
  assert.equal(lireBrouillon(stockage, 'u'), null);
  garderBrouillon(stockage, 'u', { ville: 'Bukavu', nom: '' });
  assert.equal(lireBrouillon(stockage, 'u').ville, 'Bukavu');
});
