// Photos rangées dans la base de données : un document par image, jamais remplacé.
import { Bytes, doc, getDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase.js';
import { refPhoto } from '../model.js';

const lues = new Map();

export function refDocumentPhoto(chemin) {
  const cible = refPhoto(chemin);
  return cible ? doc(db, cible.collection, cible.nom) : null;
}

export async function contenuPhoto(blob, agentId, uid) {
  return {
    agentId,
    donnees: Bytes.fromUint8Array(new Uint8Array(await blob.arrayBuffer())),
    creePar: uid,
    creeLe: serverTimestamp(),
  };
}

/**
 * Image d’une photo (adresse « data: »), ou chaîne vide. Seul un chemin vers une
 * photo de la base est lu : aucune adresse enregistrée dans une fiche.
 */
export function urlPhoto(chemin) {
  const ref = db ? refDocumentPhoto(chemin) : null;
  if (!ref) return Promise.resolve('');
  if (!lues.has(chemin)) {
    const lecture = getDoc(ref).then((snap) =>
      snap.exists() ? `data:image/jpeg;base64,${snap.data().donnees.toBase64()}` : ''
    );
    // Une photo illisible sera redemandée la prochaine fois.
    lecture.catch(() => lues.delete(chemin));
    lues.set(chemin, lecture);
  }
  return lues.get(chemin).catch(() => '');
}

export const avecPhoto = async (fiche) => ({
  ...fiche,
  photoUrl: await urlPhoto(fiche.photoChemin),
});

/** Remplit les images « data-photo » au moment où elles deviennent visibles. */
export function chargerPhotosVisibles(zone) {
  const observateur = new IntersectionObserver((entrees) => {
    for (const { isIntersecting, target } of entrees) {
      if (!isIntersecting) continue;
      observateur.unobserve(target);
      urlPhoto(target.dataset.photo).then((url) => {
        if (url) target.src = url;
      });
    }
  }, { rootMargin: '200px' });
  zone.querySelectorAll('img[data-photo]').forEach((image) => observateur.observe(image));
}
