// Comptes de l’application. Le rôle est rangé dans « utilisateurs/{uid} ».
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, ouvrirSessionSeparee } from '../firebase.js';
import { loginEmail, roleLabel } from '../model.js';

export async function listerUtilisateurs() {
  const snap = await getDocs(collection(db, 'utilisateurs'));
  return snap.docs
    .map((document) => ({ uid: document.id, ...document.data() }))
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
}

function journaliser(lot, admin, detail) {
  lot.set(doc(collection(db, 'journal')), {
    acteur: admin.uid,
    action: 'gestion_utilisateur',
    agentId: null,
    date: serverTimestamp(),
    detail,
  });
}

const DEJA_PRIS = 'Ce nom d’utilisateur est déjà pris.';

// Compte existant sans fiche (créé dans la console ou enregistrement interrompu) :
// on le reprend seulement avec son mot de passe.
async function ouvrirCompte(auth, email, motDePasse) {
  try {
    return { nouveau: true, ...(await createUserWithEmailAndPassword(auth, email, motDePasse)) };
  } catch (erreur) {
    if (erreur?.code === 'auth/admin-restricted-operation') {
      throw new Error('La création de comptes est désactivée dans Firebase. Prévenez le service numérique.');
    }
    if (erreur?.code !== 'auth/email-already-in-use') throw erreur;
    try {
      return await signInWithEmailAndPassword(auth, email, motDePasse);
    } catch {
      throw new Error(DEJA_PRIS);
    }
  }
}

export async function creerUtilisateur({ nom, motDePasse, role }, admin) {
  const session = ouvrirSessionSeparee();
  try {
    const { user } = await ouvrirCompte(session.auth, loginEmail(nom), motDePasse);
    const ref = doc(db, 'utilisateurs', user.uid);
    if (user.uid === admin.uid || (await getDoc(ref)).exists()) throw new Error(DEJA_PRIS);
    const lot = writeBatch(db);
    lot.set(ref, {
      nom,
      role,
      actif: true,
      creePar: admin.uid,
      creeLe: serverTimestamp(),
      modifiePar: admin.uid,
      modifieLe: serverTimestamp(),
    });
    journaliser(lot, admin, `${nom} : ajouté, ${roleLabel(role)}`);
    await lot.commit();
  } finally {
    await session.fermer();
  }
}

export async function modifierUtilisateur(utilisateur, changement, admin) {
  const { role, actif } = { ...utilisateur, ...changement };
  const lot = writeBatch(db);
  lot.update(doc(db, 'utilisateurs', utilisateur.uid), {
    role,
    actif,
    modifiePar: admin.uid,
    modifieLe: serverTimestamp(),
  });
  journaliser(lot, admin, `${utilisateur.nom} : ${actif ? roleLabel(role) : 'bloqué'}`);
  await lot.commit();
}
