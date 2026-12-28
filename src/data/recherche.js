// Recherche publique par matricule et nom : une entrée par carte imprimée,
// qui désigne la page de vérification en cours.
import { collection, doc, getDoc, getDocs, query, where, writeBatch } from 'firebase/firestore';
import { db } from '../firebase.js';
import { cleRecherche } from '../model.js';

// Met l'entrée d'un agent à jour après un enregistrement ou une impression.
export async function majRecherche(agentId) {
  const snap = await getDoc(doc(db, 'agents', agentId));
  const agent = snap.exists() ? snap.data() : null;
  const cle = agent?.carteImprimee ? await cleRecherche(agent.matricule, agent.nom) : '';
  const anciennes = await getDocs(query(collection(db, 'recherche'), where('agentId', '==', agentId)));
  const lot = writeBatch(db);
  for (const ancienne of anciennes.docs) {
    if (ancienne.id !== cle) lot.delete(ancienne.ref);
  }
  if (cle) {
    lot.set(doc(db, 'recherche', cle), { agentId, verificationId: agent.verificationId });
  }
  await lot.commit();
}

// Reconstruit la recherche de toutes les fiches (cartes imprimées avant elle,
// ou mise à jour interrompue par une coupure).
export async function reindexer(agents) {
  for (let i = 0; i < agents.length; i += 10) {
    await Promise.all(agents.slice(i, i + 10).map((agent) => majRecherche(agent.id)));
  }
}

export async function chercherFiche(matricule, nom) {
  const cle = await cleRecherche(matricule, nom);
  if (!cle) return null;
  const snap = await getDoc(doc(db, 'recherche', cle));
  return snap.exists() ? snap.data().verificationId : null;
}
