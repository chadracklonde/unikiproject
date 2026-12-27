import test from 'node:test';
import assert from 'node:assert/strict';
import { genererQrSvg, preparerCarte } from '../src/card.js';

const AGENT = {
  nom: 'KASONGO',
  postnom: 'MUKENDI',
  prenom: 'Jean',
  dateNaissance: '1985-04-12',
  adresse: '12, avenue du Marché, Kindu',
  fonction: 'Professeur',
  grade: 'Professeur ordinaire',
  matricule: 'MAT-001',
  numeroCarte: 'UNIKI-2026-00001',
  anneeAcademique: '2026-2027',
  verificationId: 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6',
  photoUrl: 'https://exemple.test/photo.jpg',
  dateDelivrance: '2026-12-27',
};

const REGLAGES = {
  afficherAnnee: true,
  adresseVerification: 'https://unikicartes.web.app',
};

test('code QR : SVG autonome contenant l’adresse de vérification', async () => {
  const url = 'https://unikicartes.web.app/v/a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6';
  const svg = await genererQrSvg(url);
  assert.match(svg, /^<svg /);
  assert.match(svg, /viewBox="0 0 \d+ \d+"/);
  assert.match(svg, /shape-rendering="crispEdges"/);
  assert.doesNotMatch(svg, /width="/);
  assert.equal(await genererQrSvg(url), svg);
});

test('recto : modèle Officiel avec les champs de l’agent et le QR', async () => {
  const carte = await preparerCarte(AGENT, REGLAGES);
  assert.equal(carte.url, `https://unikicartes.web.app/v/${AGENT.verificationId}`);
  assert.match(carte.recto, /carte-officielle carte-recto/);
  for (const texte of [
    'République Démocratique du Congo',
    'Université de Kindu',
    'Ministère de l’Enseignement Supérieur, Universitaire, Recherche Scientifique et Innovations',
    'Carte de service N° UNIKI-2026-00001',
    'KASONGO MUKENDI Jean',
    '12/04/1985',
    'Professeur ordinaire',
    'MAT-001',
    '12, avenue du Marché, Kindu',
    'Le Recteur',
    'Année académique 2026-2027',
  ]) {
    assert.ok(carte.recto.includes(texte), `texte attendu sur le recto : ${texte}`);
  }
  assert.match(carte.recto, /<svg [^>]*shape-rendering="crispEdges"/);
  assert.ok(carte.recto.includes(AGENT.photoUrl));
  assert.equal(carte.recto.includes('SPÉCIMEN'), false);

  const specimen = await preparerCarte(AGENT, REGLAGES, { specimen: true });
  assert.ok(specimen.recto.includes('SPÉCIMEN'));

  const sansAnnee = await preparerCarte(AGENT, { ...REGLAGES, afficherAnnee: false });
  assert.equal(sansAnnee.recto.includes('Année académique'), false);
  assert.ok(sansAnnee.recto.includes('Le Recteur'));

  const sansPhoto = await preparerCarte({ ...AGENT, photoUrl: '' }, REGLAGES);
  assert.ok(sansPhoto.recto.includes('carte-photo-vide'));
});

test('verso : identique pour toutes les cartes', async () => {
  const carte = await preparerCarte(AGENT, REGLAGES);
  const autre = await preparerCarte(
    { ...AGENT, nom: 'AUTRE', verificationId: 'ffffffffffffffffffffffffffffffff' },
    REGLAGES
  );
  assert.equal(carte.verso, autre.verso);
  for (const texte of [
    'Université de Kindu',
    'Travail, Qualité, Excellence',
    'Police Nationale Congolaise',
    'assistance au porteur de la présente carte',
  ]) {
    assert.ok(carte.verso.includes(texte), `texte attendu sur le verso : ${texte}`);
  }
  assert.equal(carte.verso.includes(AGENT.nom), false);
  assert.equal(carte.verso.includes('SPÉCIMEN'), false);
  const specimen = await preparerCarte(AGENT, REGLAGES, { specimen: true });
  assert.ok(specimen.verso.includes('SPÉCIMEN'));
});
