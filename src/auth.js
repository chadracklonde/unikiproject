import { doc, getDoc } from 'firebase/firestore';
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  getIdTokenResult,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut
} from 'firebase/auth';
import { auth, db, firebaseConfigured } from './firebase.js';
import { loginEmail, roleEffectif } from './model.js';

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
      let fiche = null;
      let ficheLue = true;
      try {
        const snap = await getDoc(doc(db, 'utilisateurs', user.uid));
        fiche = snap.exists() ? snap.data() : null;
      } catch {
        // Hors connexion : l’ancien rôle sert à l’affichage, le serveur décide.
        ficheLue = false;
      }
      const role = roleEffectif(fiche, token.claims.role);
      if (!role && !ficheLue) {
        // La session est gardée : un rechargement avec Internet suffira.
        update({
          ready: true,
          user: null,
          role: null,
          notice: 'Connexion au serveur impossible. Vérifiez Internet puis rechargez la page.'
        });
        return;
      }
      if (!role) {
        await signOut(auth);
        update({
          ready: true,
          user: null,
          role: null,
          notice:
            'Ce compte n’a pas d’accès (aucun rôle, ou compte bloqué). Adressez-vous à l’administrateur.'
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

export async function changerMotDePasse(actuel, nouveau) {
  const user = auth.currentUser;
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, actuel));
  await updatePassword(user, nouveau);
}

export async function logout() {
  if (!auth) return;
  await signOut(auth);
}
