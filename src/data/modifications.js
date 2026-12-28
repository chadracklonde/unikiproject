// Corrections en attente d’une carte déjà imprimée : la carte en circulation
// ne change qu’à la confirmation de la nouvelle impression.
import {
  collection,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase.js';
import { matriculeKey } from '../model.js';
import { avecPhoto } from './photos.js';

export async function chargerModification(agentId) {
  const snap = await getDoc(doc(db, 'modifications', agentId));
  return snap.exists() ? avecPhoto(snap.data()) : null;
}

export async function listerModifications() {
  const snap = await getDocs(collection(db, 'modifications'));
  return snap.docs.map((document) => ({ id: document.id, ...document.data() }));
}

export function memeInstant(a, b) {
  if (!a || !b) return !a && !b;
  return a.isEqual(b);
}

async function traiter(agentId, modificationLe, action) {
  const ref = doc(db, 'modifications', agentId);
  try {
    await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(ref);
      if (!snap.exists() || !memeInstant(snap.data().modifieLe, modificationLe)) {
        throw new Error('La modification a changé entre-temps. Rechargez la page et relisez-la.');
      }
      await action(transaction, ref, snap.data());
    });
  } catch (erreur) {
    if (erreur?.code === 'permission-denied') {
      throw new Error('Action refusée par le serveur : elle est réservée à l’administrateur.');
    }
    throw erreur;
  }
}

function journaliser(transaction, utilisateur, action, agentId) {
  transaction.set(doc(collection(db, 'journal')), {
    acteur: utilisateur.uid,
    action,
    agentId,
    date: serverTimestamp(),
  });
}

export function validerModification({ agentId, modificationLe, utilisateur }) {
  return traiter(agentId, modificationLe, (transaction, ref) => {
    transaction.update(ref, {
      approuvee: true,
      modifiePar: utilisateur.uid,
      modifieLe: serverTimestamp(),
    });
    journaliser(transaction, utilisateur, 'validation_modification', agentId);
  });
}

export function abandonnerModification({ agentId, modificationLe, utilisateur }) {
  return traiter(agentId, modificationLe, async (transaction, ref, modification) => {
    const agent = (await transaction.get(doc(db, 'agents', agentId))).data();
    // Libère le matricule réservé par la modification abandonnée.
    if (agent && agent.matricule !== modification.matricule) {
      const cle = doc(db, 'matricules', await matriculeKey(modification.matricule));
      const verrou = await transaction.get(cle);
      if (verrou.exists() && verrou.data().agentId === agentId) transaction.delete(cle);
    }
    transaction.delete(ref);
    journaliser(transaction, utilisateur, 'abandon_modification', agentId);
  });
}
