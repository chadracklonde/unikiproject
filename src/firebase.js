import { getApp, getApps, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { connectStorageEmulator, getStorage } from 'firebase/storage';

const env = import.meta.env;

export const emulatorMode = String(env.VITE_USE_EMULATORS || '').toLowerCase() === 'true';
export const emulatorHost = env.VITE_FIREBASE_EMULATOR_HOST || '127.0.0.1';

const projectId = env.VITE_FIREBASE_PROJECT_ID || (emulatorMode ? 'demo-uniki' : '');

const config = {
  apiKey: env.VITE_FIREBASE_API_KEY || (emulatorMode ? 'demo-api-key' : ''),
  authDomain:
    env.VITE_FIREBASE_AUTH_DOMAIN || (projectId ? `${projectId}.firebaseapp.com` : ''),
  projectId,
  storageBucket:
    env.VITE_FIREBASE_STORAGE_BUCKET || (projectId ? `${projectId}.appspot.com` : ''),
  appId:
    env.VITE_FIREBASE_APP_ID ||
    (emulatorMode ? '1:000000000000:web:0000000000000000000000' : '')
};

const requiredKeys = ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'appId'];

/**
 * Vrai si la configuration Firebase est complète. En mode émulateur, des valeurs
 * fictives suffisent : aucun secret n'est nécessaire pour développer en local.
 */
export const firebaseConfigured =
  emulatorMode || requiredKeys.every((key) => Boolean(config[key]));

let services = null;

if (firebaseConfigured) {
  const app = getApps().length ? getApp() : initializeApp(config);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const storage = getStorage(app);

  if (emulatorMode && !globalThis.__unikiEmulatorsConnected) {
    connectAuthEmulator(auth, `http://${emulatorHost}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(db, emulatorHost, 8080);
    connectStorageEmulator(storage, emulatorHost, 9199);
    globalThis.__unikiEmulatorsConnected = true;
  }

  services = { app, auth, db, storage };
}

export const app = services?.app ?? null;
export const auth = services?.auth ?? null;
export const db = services?.db ?? null;
export const storage = services?.storage ?? null;
