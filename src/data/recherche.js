// Recherche publique par matricule ou par nom complet : deux entrées par carte
// validée ou imprimée, qui désignent la page de vérification en cours.
import { collection, doc, getDoc, getDocs, query, where, writeBatch } from 'firebase/firestore';
import { db } from '../firebase.js';
import { cleRecherche, dansRecherche, nomComplet } from '../model.js';

// Nombre d'homonymes que la recherche sait distinguer.
const RANGS = 5;

// Première clé libre (ou déjà à cet agent) pour cette valeur.
async function cleLibre(type, valeur, agentId) {
  for (let rang = 0; rang < RANGS; rang += 1) {
    const cle = await cleRecherche(type, valeur, rang);
    if (!cle) return '';
    const snap = await getDoc(doc(db, 'recherche', cle));
    if (!snap.exists() || snap.data().agentId === agentId) return cle;
  }
  return '';
}

// Met les entrées d'un agent à jour après un enregistrement, une validation ou une impression.
export async function majRecherche(agentId) {
  const snap = await getDoc(doc(db, 'agents', agentId));
  const agent = snap.exists() ? snap.data() : null;
  const cles = dansRecherche(agent)
    ? [await cleLibre('matricule', agent.matricule, agentId), await cleLibre('nom', nomComplet(agent), agentId)].filter(Boolean)
    : [];
  const anciennes = await getDocs(query(collection(db, 'recherche'), where('agentId', '==', agentId)));
  const lot = writeBatch(db);
  for (const ancienne of anciennes.docs) {
    if (!cles.includes(ancienne.id)) lot.delete(ancienne.ref);
  }
  for (const cle of cles) {
    lot.set(doc(db, 'recherche', cle), { agentId, verificationId: agent.verificationId });
  }
  await lot.commit();
}

// Reconstruit la recherche de toutes les fiches (cartes imprimées avant elle,
// ou mise à jour interrompue par une coupure). Une fiche à la fois, pour que
// deux homonymes ne prennent pas la même place.
export async function reindexer(agents) {
  for (const agent of agents) await majRecherche(agent.id);
}

// Fiches publiques dont le matricule ou le nom complet correspond.
export async function chercherFiches(terme) {
  const cles = [];
  for (const type of ['matricule', 'nom']) {
    for (let rang = 0; rang < RANGS; rang += 1) cles.push(await cleRecherche(type, terme, rang));
  }
  const snaps = await Promise.all(cles.filter(Boolean).map((cle) => getDoc(doc(db, 'recherche', cle))));
  const codes = [...new Set(snaps.filter((s) => s.exists()).map((s) => s.data().verificationId))];
  if (codes.length < 2) return codes.map((code) => ({ code }));
  const fiches = await Promise.all(codes.map((code) => getDoc(doc(db, 'verifications', code))));
  return codes.map((code, i) => ({ code, ...(fiches[i].exists() ? fiches[i].data() : {}) }));
}
