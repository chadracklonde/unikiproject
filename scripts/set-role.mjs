// Usage : GOOGLE_APPLICATION_CREDENTIALS=cle.json node scripts/set-role.mjs nom admin|saisie
// La clé reste hors du dépôt. Créer d'abord le compte nom@uniki.local dans la console Firebase.
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const [name, role] = process.argv.slice(2);
if (!name || !['admin', 'saisie'].includes(role)) throw new Error('Usage : set-role.mjs nom admin|saisie');
initializeApp({ credential: applicationDefault() });
const user = await getAuth().getUserByEmail(`${name.toLowerCase()}@uniki.local`);
await getAuth().setCustomUserClaims(user.uid, { role });
console.log(`Rôle ${role} attribué à ${name}. Reconnexion nécessaire.`);
