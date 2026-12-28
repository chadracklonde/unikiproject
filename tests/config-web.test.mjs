import test from 'node:test';
import assert from 'node:assert/strict';
import { variables } from '../scripts/config-web.mjs';

const sdk = { apiKey: 'cle', authDomain: 'x.firebaseapp.com', projectId: 'x', appId: '1:2:web:3' };

test('configuration web : variables de production depuis la réponse de Firebase', () => {
  assert.equal(
    variables({ status: 'success', result: { sdkConfig: sdk } }),
    'VITE_USE_EMULATORS=false\nVITE_FIREBASE_API_KEY=cle\nVITE_FIREBASE_AUTH_DOMAIN=x.firebaseapp.com\nVITE_FIREBASE_PROJECT_ID=x\nVITE_FIREBASE_APP_ID=1:2:web:3\n'
  );
  // Une réponse incomplète arrête la mise en ligne au lieu de publier une application muette.
  assert.throws(() => variables({ result: { sdkConfig: { ...sdk, appId: '' } } }), /appId/);
});
