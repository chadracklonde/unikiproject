// Attribue un rôle (custom claim) à un compte existant.
//
// Production :
//   GOOGLE_APPLICATION_CREDENTIALS=cle.json node scripts/set-role.mjs nom admin|saisie
//   La clé reste hors du dépôt. Créer d'abord le compte nom@uniki.local dans la console Firebase.
//
// Émulateur Auth (FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099) :
//   node scripts/set-role.mjs nom admin|saisie
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { loginEmail, ROLES } from '../src/model.js';

const [name, role] = process.argv.slice(2);
const username = (name || '').trim().toLowerCase();

if (!username || !ROLES.includes(role)) {
  console.error('Usage : node scripts/set-role.mjs nom admin|saisie');
  process.exit(1);
}

let email;
try {
  email = loginEmail(username);
} catch {
  console.error('Nom d’utilisateur invalide (3 à 30 caractères, sans espace).');
  process.exit(1);
}

const emulator = Boolean(process.env.FIREBASE_AUTH_EMULATOR_HOST);
const projectId = process.env.GCLOUD_PROJECT || (emulator ? 'demo-uniki' : undefined);
const app = emulator
  ? initializeApp({ projectId })
  : initializeApp({
      credential: applicationDefault(),
      ...(projectId ? { projectId } : {})
    });

try {
  const user = await getAuth(app).getUserByEmail(email);
  await getAuth(app).setCustomUserClaims(user.uid, { role });
  console.log(`Rôle ${role} attribué à ${username}. Reconnexion nécessaire.`);
} catch (erreur) {
  console.error(`Impossible de modifier le rôle de ${username} : ${erreur.message}`);
  process.exit(1);
}
