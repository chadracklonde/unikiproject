// Pré-inscriptions : envoi public et lecture par le guichet.
import {
  collection, doc, getDoc, getDocs, query, serverTimestamp, where, writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase.js';
import { envoyerPreinscription, supprimerPreinscription } from '../preinscription-envoi.js';

export const envoyer = (demande) => envoyerPreinscription(db, demande);
export const supprimer = (pre) => supprimerPreinscription(db, pre);

const fiche = (snap) => ({ id: snap.id, ...snap.data() });

export async function listerPreinscriptions() {
  const snap = await getDocs(collection(db, 'preinscriptions'));
  return snap.docs.map(fiche);
}

export async function chargerPreinscription(id) {
  const snap = await getDoc(doc(db, 'preinscriptions', id));
  return snap.exists() ? fiche(snap) : null;
}

export async function preinscriptionParJeton(jeton) {
  const snap = await getDocs(query(collection(db, 'preinscriptions'), where('jeton', '==', jeton)));
  return snap.empty ? null : fiche(snap.docs[0]);
}

// Photo envoyée par l’agent, en image JPEG, ou null.
export async function chargerPhotoPreinscription(id) {
  const snap = await getDoc(doc(db, 'photosPreinscription', id));
  return snap.exists() ? new Blob([snap.data().donnees.toUint8Array()], { type: 'image/jpeg' }) : null;
}

export async function chargerAccesPreinscription() {
  const snap = await getDoc(doc(db, 'reglages', 'preinscription'));
  return snap.exists()
    ? { ouverte: snap.data().ouverte === true, code: snap.data().code || '' }
    : { ouverte: false, code: '' };
}

export async function enregistrerAccesPreinscription({ ouverte, code }, uid) {
  const lot = writeBatch(db);
  lot.set(doc(db, 'reglages', 'preinscription'), {
    ouverte, code, modifiePar: uid, modifieLe: serverTimestamp(),
  });
  lot.set(doc(collection(db, 'journal')), {
    acteur: uid, action: 'modification_reglages', agentId: null, date: serverTimestamp(),
    detail: ouverte ? 'Pré-inscription ouverte' : 'Pré-inscription fermée',
  });
  await lot.commit();
}
