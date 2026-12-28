import { addDoc, collection, getDocs, limit, orderBy, query, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase.js';

const ACTIONS = {
  creation_fiche: 'Création d’une fiche',
  modification_fiche: 'Modification d’une fiche',
  modification_reglages: 'Modification des réglages',
  validation_carte: 'Validation d’une carte',
  reactivation_carte: 'Réactivation d’une carte',
  impression_carte: 'Impression d’une carte',
  reimpression_carte: 'Réimpression d’une carte',
  suspension_carte: 'Suspension d’une carte',
  annulation_carte: 'Annulation d’une carte',
  carte_perdue: 'Carte déclarée perdue',
  remplacement_carte: 'Remplacement d’une carte',
  modification_signature: 'Signature et sceau modifiés',
  validation_modification: 'Validation d’une modification',
  abandon_modification: 'Abandon d’une modification',
  gestion_utilisateur: 'Gestion d’un utilisateur',
  export_liste: 'Export de la liste des agents',
  ajout_service: 'Ajout d’un service',
};

export function libelleAction(code) {
  return ACTIONS[code] || code || 'Action inconnue';
}

export async function listerJournal(maximum = 100) {
  const snap = await getDocs(
    query(collection(db, 'journal'), orderBy('date', 'desc'), limit(maximum))
  );
  return snap.docs.map((document) => {
    const data = document.data();
    return {
      id: document.id,
      acteur: data.acteur || '',
      action: data.action || '',
      agentId: data.agentId || null,
      detail: data.detail || '',
      date: data.date && typeof data.date.toDate === 'function' ? data.date.toDate() : null,
    };
  });
}

// Sans attendre : hors connexion, Firestore enverra l'entrée plus tard.
export function noterExport(uid, detail) {
  addDoc(collection(db, 'journal'), {
    acteur: uid,
    action: 'export_liste',
    agentId: null,
    date: serverTimestamp(),
    detail,
  }).catch(() => {});
}
