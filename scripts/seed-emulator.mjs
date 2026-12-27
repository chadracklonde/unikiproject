// Crée ou réinitialise les comptes de démonstration dans l'émulateur Auth.
// Usage : npm run emulators:seed (les émulateurs doivent être démarrés).
// Aucun mot de passe n'est enregistré dans le dépôt : il est généré à chaque
// exécution, ou fourni par la variable d'environnement UNIKI_DEV_PASSWORD.
import { randomBytes } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

if (!process.env.FIREBASE_AUTH_EMULATOR_HOST) {
  console.error(
    'Refus : FIREBASE_AUTH_EMULATOR_HOST est absent. Ce script ne fonctionne que sur les émulateurs.'
  );
  process.exit(1);
}

process.env.GCLOUD_PROJECT ||= 'demo-uniki';
const projectId = process.env.GCLOUD_PROJECT;
const app = initializeApp({ projectId });
const auth = getAuth(app);

const motDePasseFourni = process.env.UNIKI_DEV_PASSWORD;
const password = motDePasseFourni || randomBytes(9).toString('base64url');

const comptes = [
  { username: 'admin', role: 'admin' },
  { username: 'saisie', role: 'saisie' }
];

for (const { username, role } of comptes) {
  const email = `${username}@uniki.local`;
  let user;
  try {
    user = await auth.getUserByEmail(email);
    await auth.updateUser(user.uid, { password, disabled: false });
    console.log(`Compte mis à jour : ${username} (${role})`);
  } catch (erreur) {
    if (erreur.code !== 'auth/user-not-found') throw erreur;
    user = await auth.createUser({ email, password, emailVerified: true });
    console.log(`Compte créé : ${username} (${role})`);
  }
  await auth.setCustomUserClaims(user.uid, { role });
}

console.log('');
console.log('Émulateur uniquement — ne pas utiliser ces comptes en production.');
console.log(`  admin  / ${password}  (rôle admin)`);
console.log(`  saisie / ${password}  (rôle saisie)`);
if (!motDePasseFourni) {
  console.log('Mot de passe généré pour cette session ; relancez le script pour en obtenir un autre.');
}
