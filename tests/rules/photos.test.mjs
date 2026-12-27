import { after, before, beforeEach, test } from 'node:test';
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { Bytes, collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc } from 'firebase/firestore';

const REGLES = readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');
let testEnv;

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'demo-uniki-photos',
    firestore: { host: '127.0.0.1', port: 8080, rules: REGLES }
  });
});
after(async () => { await testEnv?.cleanup(); });
beforeEach(async () => { await testEnv.clearFirestore(); });

const saisie = () => testEnv.authenticatedContext('saisie1', { role: 'saisie' }).firestore();
const admin = () => testEnv.authenticatedContext('admin1', { role: 'admin' }).firestore();
const anonyme = () => testEnv.unauthenticatedContext().firestore();
const sansRole = () => testEnv.authenticatedContext('x').firestore();

const photo = (uid, extra = {}) => ({
  agentId: 'agent-1',
  donnees: Bytes.fromUint8Array(new Uint8Array([0xff, 0xd8, 0xff, 0xd9])),
  creePar: uid,
  creeLe: serverTimestamp(),
  ...extra
});
const deposer = (db, uid, chemin, extra) => setDoc(doc(db, chemin), photo(uid, extra));

test('photo publique : lue par tous avec son nom exact, jamais listée', async () => {
  await assertSucceeds(deposer(saisie(), 'saisie1', 'photosPubliques/agent-1-abc123'));
  await assertSucceeds(getDoc(doc(anonyme(), 'photosPubliques/agent-1-abc123')));
  await assertFails(getDocs(collection(anonyme(), 'photosPubliques')));
  await assertFails(getDocs(collection(saisie(), 'photosPubliques')));
});

test('photo originale : réservée au personnel', async () => {
  await assertSucceeds(deposer(saisie(), 'saisie1', 'photosOriginales/agent-1-abc123'));
  await assertSucceeds(getDoc(doc(saisie(), 'photosOriginales/agent-1-abc123')));
  await assertFails(getDoc(doc(anonyme(), 'photosOriginales/agent-1-abc123')));
  await assertFails(getDoc(doc(sansRole(), 'photosOriginales/agent-1-abc123')));
});

test('photos : ni écrasement ni suppression par la saisie, dépôt réservé au personnel', async () => {
  for (const chemin of ['photosPubliques/agent-1-abc123', 'photosOriginales/agent-1-abc123']) {
    await assertFails(deposer(anonyme(), 'x', chemin));
    await assertFails(deposer(sansRole(), 'x', chemin));
    await assertSucceeds(deposer(saisie(), 'saisie1', chemin));
    await assertFails(deposer(saisie(), 'saisie1', chemin));
    await assertFails(deposer(admin(), 'admin1', chemin));
    await assertFails(deleteDoc(doc(saisie(), chemin)));
    await assertSucceeds(deleteDoc(doc(admin(), chemin)));
  }
});

test('photos : nom lié à l’agent, contenu et taille contrôlés', async () => {
  const chemin = 'photosPubliques/agent-1-abc123';
  await assertFails(deposer(saisie(), 'saisie1', 'photosPubliques/agent-9-abc123'));
  await assertFails(deposer(saisie(), 'saisie1', chemin, { agentId: '.*' }));
  await assertFails(deposer(saisie(), 'saisie1', chemin, { donnees: 'texte' }));
  await assertFails(deposer(saisie(), 'saisie1', chemin, { autre: 1 }));
  await assertFails(deposer(saisie(), 'saisie1', chemin, { creePar: 'admin1' }));
  await assertFails(deposer(saisie(), 'saisie1', chemin, {
    donnees: Bytes.fromUint8Array(new Uint8Array(700 * 1024 + 1))
  }));
});
