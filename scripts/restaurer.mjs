// Remet une sauvegarde dans une base Firestore VIDE.
//
//   GOOGLE_APPLICATION_CREDENTIALS=cle.json GCLOUD_PROJECT=unikiagents \
//     node scripts/restaurer.mjs sauvegarde.json
//   La clé et la sauvegarde restent hors du dépôt.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { depuisTexte } from '../src/sauvegarde-format.js';

export async function restaurer(db, fichier) {
  if (fichier?.version !== 1) throw new Error('Ce fichier n’est pas une sauvegarde UNIKI Agent.');
  if (!(await db.collection('agents').limit(1).get()).empty) {
    throw new Error('La base n’est pas vide : restauration annulée.');
  }
  const types = { date: (d) => Timestamp.fromDate(d), octets: (o) => Buffer.from(o) };
  const documents = Object.entries(fichier.documents);
  for (const [chemin, donnees] of documents) {
    await db.doc(chemin).set(depuisTexte(donnees, types));
  }
  return documents.length;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  try {
    const [nom] = process.argv.slice(2);
    if (!nom) throw new Error('Usage : node scripts/restaurer.mjs sauvegarde.json');
    const projectId = process.env.GCLOUD_PROJECT;
    if (!projectId) throw new Error('Indiquez le projet avec GCLOUD_PROJECT.');
    const emulateur = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
    initializeApp(emulateur ? { projectId } : { projectId, credential: applicationDefault() });
    const nombre = await restaurer(getFirestore(), JSON.parse(readFileSync(nom, 'utf8')));
    console.log(`${nombre} documents restaurés.`);
  } catch (erreur) {
    console.error(erreur.message);
    process.exit(1);
  }
}
