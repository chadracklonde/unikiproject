import { collection, doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db } from '../firebase.js';
import { SIGNATURE_VIDE } from '../model.js';

const refSignature = () => doc(db, 'signature', 'recteur');

// Les erreurs de lecture remontent à l’appelant : une carte ne doit pas être
// imprimée sans signature parce que la connexion a échoué.
export async function chargerSignature() {
  const snap = await getDoc(refSignature());
  if (!snap.exists()) return { ...SIGNATURE_VIDE };
  const { mode, signature, sceau, combinee } = snap.data();
  return { mode, signature, sceau, combinee };
}

const LIBELLES = { mode: 'choix', signature: 'signature', sceau: 'sceau', combinee: 'image unique' };

export async function enregistrerSignature({ mode, signature, sceau, combinee }, uid) {
  const avant = await chargerSignature();
  const apres = { mode, signature, sceau, combinee };
  const detail = Object.keys(LIBELLES)
    .filter((champ) => avant[champ] !== apres[champ])
    .map((champ) => LIBELLES[champ])
    .join(', ');
  const lot = writeBatch(db);
  lot.set(refSignature(), {
    mode,
    signature,
    sceau,
    combinee,
    modifiePar: uid,
    modifieLe: serverTimestamp(),
  });
  lot.set(doc(collection(db, 'journal')), {
    acteur: uid,
    action: 'modification_signature',
    agentId: null,
    detail,
    date: serverTimestamp(),
  });
  await lot.commit();
}
