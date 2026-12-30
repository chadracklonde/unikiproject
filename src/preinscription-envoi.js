// Écritures d’une pré-inscription. La base est passée en paramètre pour que les
// essais des règles exécutent exactement les mêmes lots que l’application.
import { Bytes, doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { cleNomNaissance, matriculeKey, normaliserCode } from './model.js';

const refus = (erreur) => erreur?.code === 'permission-denied';

// Vrai si les règles autorisent la lecture (le document lui-même n’existe pas).
async function permis(db, ...chemin) {
  try {
    await getDoc(doc(db, ...chemin));
    return true;
  } catch (erreur) {
    if (refus(erreur)) return false;
    throw erreur;
  }
}

/**
 * Envoie une pré-inscription. Rend { etat, jeton } :
 * « envoyee », « code » (faux ou fermé), « deja-en-base », « deja-remplie »
 * (rappeler avec modifier), « meme-nom » (rappeler avec remplacer) ou « date »
 * (la date de naissance ne correspond pas à la fiche à modifier).
 */
export async function envoyerPreinscription(db, { valeurs, code, photo, modifier, remplacer }) {
  const acces = normaliserCode(code);
  if (!acces || !(await permis(db, 'acces', acces))) return { etat: 'code' };
  const id = await matriculeKey(valeurs.matricule);
  if (!(await permis(db, 'acces', acces, 'libres', id))) return { etat: 'deja-en-base' };

  const cleNom = await cleNomNaissance(valeurs);
  const [marque, marqueNom] = await Promise.all([
    getDoc(doc(db, 'marques', id)),
    getDoc(doc(db, 'marques', cleNom)),
  ]);
  if (marque.exists() && !modifier) return { etat: 'deja-remplie' };
  const autre = marqueNom.exists() ? marqueNom.data().preinscription : id;

  const jeton = crypto.randomUUID().replaceAll('-', '');
  const lot = writeBatch(db);
  lot.set(doc(db, 'preinscriptions', id), {
    ...valeurs,
    avecPhoto: Boolean(photo),
    jeton,
    cleNom,
    code: acces,
    envoyeLe: serverTimestamp(),
  });
  lot.set(doc(db, 'marques', id), { preinscription: id });
  lot.set(doc(db, 'marques', cleNom), { preinscription: id });
  const refPhoto = doc(db, 'photosPreinscription', id);
  if (photo) lot.set(refPhoto, { donnees: Bytes.fromUint8Array(photo) });
  else lot.delete(refPhoto);
  if (remplacer && autre !== id) {
    lot.delete(doc(db, 'preinscriptions', autre));
    lot.delete(doc(db, 'photosPreinscription', autre));
    lot.delete(doc(db, 'marques', autre));
  }

  try {
    await lot.commit();
  } catch (erreur) {
    if (!refus(erreur)) throw erreur;
    // Une marque périmée se laisse reprendre ; un refus signale une fiche en cours.
    if (autre !== id && !remplacer) return { etat: 'meme-nom' };
    if (marque.exists()) return { etat: 'date' };
    throw erreur;
  }
  return { etat: 'envoyee', jeton };
}

// Guichet : la fiche, sa photo et ses marques disparaissent ensemble.
export async function supprimerPreinscription(db, pre) {
  const marques = [pre.id, pre.cleNom].map((cle) => doc(db, 'marques', cle));
  const lues = await Promise.all(marques.map((ref) => getDoc(ref)));
  const lot = writeBatch(db);
  lot.delete(doc(db, 'preinscriptions', pre.id));
  lot.delete(doc(db, 'photosPreinscription', pre.id));
  lues.forEach((snap, i) => {
    // La marque du nom a pu passer à une autre fiche : ne pas la retirer.
    if (snap.exists() && snap.data().preinscription === pre.id) lot.delete(marques[i]);
  });
  await lot.commit();
}
