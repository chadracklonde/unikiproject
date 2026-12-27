import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment
} from '@firebase/rules-unit-testing';

const REGLES = readFileSync(new URL('../../storage.rules', import.meta.url), 'utf8');
const PROJET = 'demo-uniki';

let testEnv;

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJET,
    storage: { host: '127.0.0.1', port: 9199, rules: REGLES }
  });
});

after(async () => {
  await testEnv?.cleanup();
});

beforeEach(async () => {
  await testEnv.clearStorage();
});

const saisie = () =>
  testEnv.authenticatedContext('saisie1', { role: 'saisie' }).storage();
const anonyme = () => testEnv.unauthenticatedContext().storage();

const photoJpeg = () =>
  new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: 'image/jpeg' });

test('photo publique : dépôt par le personnel, lecture par tous, liste interdite', async () => {
  const refSaisie = saisie().ref('public/photo-1.jpg');
  await assertSucceeds(refSaisie.put(photoJpeg(), { contentType: 'image/jpeg' }));

  const refAnonyme = anonyme().ref('public/photo-1.jpg');
  await assertSucceeds(refAnonyme.getDownloadURL());
  await assertFails(anonyme().ref('public').listAll());

  await assertFails(
    anonyme().ref('public/photo-2.jpg').put(photoJpeg(), { contentType: 'image/jpeg' })
  );
  await assertFails(anonyme().ref('public/photo-1.jpg').delete());
});

test('originaux : réservés au personnel autorisé', async () => {
  const refSaisie = saisie().ref('originaux/agent-1/photo.jpg');
  await assertSucceeds(refSaisie.put(photoJpeg(), { contentType: 'image/jpeg' }));

  await assertFails(anonyme().ref('originaux/agent-1/photo.jpg').getDownloadURL());
  await assertFails(anonyme().ref('originaux/agent-1/photo.jpg').delete());
  await assertSucceeds(saisie().ref('originaux/agent-1/photo.jpg').getDownloadURL());
});

test('seules les images de moins de 2 Mo sont acceptées', async () => {
  const texte = new Blob(['bonjour'], { type: 'text/plain' });
  await assertFails(
    saisie().ref('public/texte.txt').put(texte, { contentType: 'text/plain' })
  );

  const tropGros = new Blob([new Uint8Array(2 * 1024 * 1024 + 1)], { type: 'image/jpeg' });
  await assertFails(
    saisie().ref('public/trop-gros.jpg').put(tropGros, { contentType: 'image/jpeg' })
  );
});

const admin = () =>
  testEnv.authenticatedContext('admin1', { role: 'admin' }).storage();

test('photos : ni écrasement ni suppression par la saisie', async () => {
  for (const chemin of ['public/photo-9.jpg', 'originaux/agent-9/photo.jpg']) {
    const deposer = (s) => s.ref(chemin).put(photoJpeg(), { contentType: 'image/jpeg' });
    await assertSucceeds(deposer(saisie()));
    await assertFails(deposer(saisie()));
    await assertFails(deposer(admin()));
    await assertFails(saisie().ref(chemin).delete());
    await assertSucceeds(admin().ref(chemin).delete());
  }
});
