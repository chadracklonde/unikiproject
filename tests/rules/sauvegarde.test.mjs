import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { Bytes, Timestamp, doc, setDoc } from 'firebase/firestore';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { collecter } from '../../src/sauvegarde-collecte.js';
import { restaurer } from '../../scripts/restaurer.mjs';

const PROJET = 'demo-uniki-sauvegarde';
const REGLES = readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');
let testEnv;

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJET,
    firestore: { host: '127.0.0.1', port: 8080, rules: REGLES }
  });
  await testEnv.clearFirestore();
});
after(async () => { await testEnv?.cleanup(); });

const le = Timestamp.fromDate(new Date('2026-12-27T10:00:00Z'));
const photo = { agentId: 'a1', donnees: Bytes.fromUint8Array(new Uint8Array([255, 216, 7])), creeLe: le };
const DOCS = {
  'agents/a1': {
    nom: 'SPECIMEN', verificationId: 'code-actuel', creeLe: le,
    photoChemin: 'public/a1-j1.jpg', photoOriginalChemin: 'originaux/a1/j1.jpg'
  },
  'agents/a1/impressions/i1': { face: 'recto', verificationId: 'code-ancien', date: le },
  'modifications/a1': { photoChemin: 'public/a1-j2.jpg', photoOriginalChemin: 'originaux/a1/j2.jpg' },
  'photosPubliques/a1-j1': photo,
  'photosOriginales/a1-j1': photo,
  'photosPubliques/a1-j2': photo,
  'photosOriginales/a1-j2': photo,
  'verifications/code-actuel': { statut: 'imprimee' },
  'verifications/code-ancien': { statut: 'annulee' },
  'matricules/abc': { agentId: 'a1' },
  'journal/e1': { action: 'creation_fiche', date: le },
  'compteurs/cartes': { valeur: 1 },
  'reglages/general': { nomRecteur: 'Prof. SPECIMEN' },
  'infosPubliques/general': { siteWeb: 'x' },
  'signature/recteur': { mode: 'deux' },
  'utilisateurs/u1': { nom: 'paul', role: 'saisie', actif: true },
  'reglages/preinscription': { ouverte: true, code: 'SPEC-2026' },
  'preinscriptions/p1': { nom: 'SPECIMEN', envoyeLe: le },
  'photosPreinscription/p1': { donnees: Bytes.fromUint8Array(new Uint8Array([255, 216, 7])) },
  'marques/p1': { preinscription: 'p1' }
};

test('sauvegarde complète par l’administrateur, puis restauration à l’identique', async () => {
  await testEnv.withSecurityRulesDisabled(async (contexte) => {
    const db = contexte.firestore();
    for (const [chemin, donnees] of Object.entries(DOCS)) await setDoc(doc(db, chemin), donnees);
  });
  const fichier = await collecter(testEnv.authenticatedContext('admin1', { role: 'admin' }).firestore());
  assert.deepEqual(Object.keys(fichier.documents).sort(), Object.keys(DOCS).sort());

  await testEnv.clearFirestore();
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
  const base = getFirestore(initializeApp({ projectId: PROJET }, 'restauration'));
  assert.equal(await restaurer(base, JSON.parse(JSON.stringify(fichier))), Object.keys(DOCS).length);

  const relu = (await base.doc('photosPubliques/a1-j2').get()).data();
  assert.deepEqual([...relu.donnees], [255, 216, 7]);
  assert.equal(relu.creeLe.toDate().toISOString(), '2026-12-27T10:00:00.000Z');
  await assert.rejects(restaurer(base, fichier), /n’est pas vide/);
});
