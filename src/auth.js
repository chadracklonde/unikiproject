import {
  getIdTokenResult,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut
} from 'firebase/auth';
import { auth, firebaseConfigured } from './firebase.js';
import { ROLES, loginEmail } from './model.js';

const state = {
  ready: !firebaseConfigured,
  user: null,
  role: null,
  notice: null
};

const listeners = new Set();

function update(patch) {
  Object.assign(state, patch);
  for (const listener of listeners) listener({ ...state });
}

export function getAuthState() {
  return { ...state };
}

export function subscribeAuth(listener) {
  listeners.add(listener);
  listener({ ...state });
  return () => listeners.delete(listener);
}

export function clearAuthNotice() {
  if (state.notice) update({ notice: null });
}

let started = false;

export function startAuth() {
  if (started) return;
  started = true;

  if (!firebaseConfigured || !auth) {
    update({ ready: true, user: null, role: null });
    return;
  }

  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      update({ ready: true, user: null, role: null });
      return;
    }

    try {
      let token;
      try {
        token = await getIdTokenResult(user, true);
      } catch {
        // Hors connexion, on utilise le jeton déjà présent sur l'appareil.
        // Firestore refusera de toute façon les écritures sans serveur.
        token = await getIdTokenResult(user, false);
      }
      const role = token.claims.role;
      if (!ROLES.includes(role)) {
        await signOut(auth);
        update({
          ready: true,
          user: null,
          role: null,
          notice:
            'Ce compte n’a pas de rôle autorisé. Demandez à l’administrateur de vous attribuer le rôle administrateur ou agent de saisie.'
        });
        return;
      }
      update({ ready: true, user, role, notice: null });
    } catch {
      await signOut(auth).catch(() => {});
      update({
        ready: true,
        user: null,
        role: null,
        notice: 'La connexion a échoué. Vérifiez Internet puis réessayez.'
      });
    }
  });
}

export async function login(username, password) {
  if (!firebaseConfigured || !auth) {
    throw Object.assign(new Error('Firebase n’est pas configuré.'), {
      code: 'uniki/not-configured'
    });
  }
  const email = loginEmail(username);
  const credential = await signInWithEmailAndPassword(auth, email, password);
  // S'assurer que les rôles (custom claims) sont bien à jour.
  await credential.user.getIdToken(true).catch(() => {});
  return credential.user;
}

export async function logout() {
  if (!auth) return;
  await signOut(auth);
}
