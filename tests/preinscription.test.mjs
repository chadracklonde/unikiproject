import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  alertesDoublons,
  cleNomNaissance,
  codeAccesValide,
  jetonDepuisTexte,
  matriculeKey,
  normaliserCode,
  nouveauCode,
  validerPreinscription,
} from '../src/model.js';

const SAISIE = {
  nom: 'SPECIMEN', postnom: '', prenom: 'Éloïse', dateNaissance: '1985-04-12',
  adresse: 'Adresse fictive', fonction: 'Assistant', grade: 'A1', service: 'Service fictif',
  categorie: 'academique', matricule: ' spec-001 ', anneeEngagement: '', emailPro: '',
  consentement: true,
};

test('pré-inscription : mêmes contrôles que la fiche, sans date de délivrance', () => {
  const ok = validerPreinscription(SAISIE);
  assert.equal(ok.valide, true);
  assert.equal(ok.valeurs.matricule, 'SPEC-001');
  assert.equal('dateDelivrance' in ok.valeurs, false);
  const non = validerPreinscription({ ...SAISIE, nom: '', consentement: false });
  assert.deepEqual(Object.keys(non.erreurs).sort(), ['consentement', 'nom']);
});

test('marque nom + date : accents, casse et traits d’union ignorés', async () => {
  const a = await cleNomNaissance({ nom: 'Kasongo', postnom: '', prenom: 'Éloïse Marie', dateNaissance: '1985-04-12' });
  const b = await cleNomNaissance({ nom: 'KASONGO', prenom: 'eloise-marie', dateNaissance: '1985-04-12' });
  const c = await cleNomNaissance({ nom: 'KASONGO', prenom: 'eloise-marie', dateNaissance: '1985-04-13' });
  assert.match(a, /^[a-f0-9]{64}$/);
  assert.equal(a, b);
  assert.notEqual(a, c);
  assert.notEqual(a, await matriculeKey('SPEC-001'));
});

test('code d’accès', () => {
  assert.equal(normaliserCode(' abcd efgh '), 'ABCDEFGH');
  assert.equal(codeAccesValide('ABCD-EFGH'), true);
  assert.equal(codeAccesValide('ABC'), false);
  assert.equal(codeAccesValide('ABCD/EFGH'), false);
  assert.equal(codeAccesValide(nouveauCode()), true);
  assert.notEqual(nouveauCode(), nouveauCode());
});

test('le code QR lu ne donne qu’un jeton, jamais une adresse à suivre', () => {
  const j = 'a'.repeat(32);
  assert.equal(jetonDepuisTexte(`https://exemple.test/p/${j}`), j);
  assert.equal(jetonDepuisTexte(`https://exemple.test/v/${j}`), '');
  assert.equal(jetonDepuisTexte('javascript:alert(1)'), '');
  assert.equal(jetonDepuisTexte(`https://exemple.test/p/${j}x`), '');
});

test('alertes au guichet : matricule à un caractère près et noms proches', () => {
  const pre = { id: 'p1', nom: 'KASONGO', postnom: 'MUKENDI', prenom: 'Jean', matricule: 'SPEC-001' };
  const agents = [
    { id: 'a1', nom: 'ILUNGA', prenom: 'Paul', matricule: 'SPEC-002' },
    { id: 'a2', nom: 'MUKENDI', postnom: 'KASONGO', prenom: 'Jean', matricule: 'AUTRE-9' },
    { id: 'a3', nom: 'KASONGA', postnom: 'MUKENDI', prenom: 'Jean', matricule: 'ZZZ-777' },
    { id: 'a4', nom: 'TOUT', prenom: 'Autre', matricule: 'XYZ-123' },
  ];
  const alertes = alertesDoublons(pre, agents, [pre]);
  assert.deepEqual(alertes.map((a) => [a.id, a.motif, a.source]), [
    ['a1', 'matricule proche', 'agent'],
    ['a2', 'nom proche', 'agent'],
    ['a3', 'nom proche', 'agent'],
  ]);
  const meme = alertesDoublons(pre, [{ id: 'a5', nom: 'X', prenom: 'Y', matricule: 'SPEC-001' }], []);
  assert.equal(meme[0].motif, 'même matricule');
});
