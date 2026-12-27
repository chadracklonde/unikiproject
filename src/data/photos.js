import { emulatorHost, emulatorMode, storage } from '../firebase.js';

/**
 * Adresse d’une photo à partir de son chemin : toujours dans le stockage du
 * projet. Aucune adresse enregistrée dans une fiche n’est utilisée.
 */
export function urlPhoto(chemin) {
  if (!chemin || !storage) return '';
  const base = emulatorMode
    ? `http://${emulatorHost}:9199`
    : 'https://firebasestorage.googleapis.com';
  const bucket = storage.app.options.storageBucket;
  return `${base}/v0/b/${bucket}/o/${encodeURIComponent(chemin)}?alt=media`;
}

export const avecPhoto = (fiche) => ({ ...fiche, photoUrl: urlPhoto(fiche.photoChemin) });
