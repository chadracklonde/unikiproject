// Rassemble toutes les données pour le fichier de sauvegarde (administrateur).
import { collection, doc, getDoc, getDocs } from 'firebase/firestore';
import { refPhoto } from './model.js';
import { enTexte } from './sauvegarde-format.js';

const COLLECTIONS = [
  'agents', 'modifications', 'matricules', 'journal', 'utilisateurs',
  'preinscriptions', 'photosPreinscription', 'marques',
];
const DOCUMENTS = [
  'compteurs/cartes',
  'reglages/general',
  'reglages/preinscription',
  'infosPubliques/general',
  'signature/recteur',
];

export async function collecter(db) {
  const documents = {};
  const garder = (snap) => {
    if (snap.exists()) documents[snap.ref.path] = enTexte(snap.data());
    return snap.exists() ? snap.data() : null;
  };
  const chemins = new Set(DOCUMENTS);
  const citer = (donnees) => {
    if (donnees.verificationId) chemins.add(`verifications/${donnees.verificationId}`);
    for (const champ of ['photoChemin', 'photoOriginalChemin']) {
      const photo = refPhoto(donnees[champ]);
      if (photo) chemins.add(`${photo.collection}/${photo.nom}`);
    }
  };

  for (const nom of COLLECTIONS) {
    for (const snap of (await getDocs(collection(db, nom))).docs) {
      citer(garder(snap));
      if (nom !== 'agents') continue;
      const impressions = await getDocs(collection(db, 'agents', snap.id, 'impressions'));
      impressions.docs.forEach((impression) => citer(garder(impression)));
    }
  }
  // Un par un : les pages publiques et les photos ne peuvent pas être listées.
  for (const chemin of chemins) garder(await getDoc(doc(db, chemin)));

  return { version: 1, date: new Date().toISOString(), documents };
}
