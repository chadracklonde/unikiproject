import { collection, doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db } from '../firebase.js';
import { REGLAGES_DEFAUT } from '../model.js';

const refReglages = () => doc(db, 'reglages', 'general');

export async function chargerReglages() {
  const snap = await getDoc(refReglages());
  if (!snap.exists()) return { ...REGLAGES_DEFAUT };
  const data = snap.data();
  return {
    dureeValidite: Number.isInteger(data.dureeValidite)
      ? data.dureeValidite
      : REGLAGES_DEFAUT.dureeValidite,
    afficherAnnee:
      typeof data.afficherAnnee === 'boolean' ? data.afficherAnnee : REGLAGES_DEFAUT.afficherAnnee,
    nomRecteur: typeof data.nomRecteur === 'string' ? data.nomRecteur : REGLAGES_DEFAUT.nomRecteur,
    adresses: typeof data.adresses === 'string' ? data.adresses : REGLAGES_DEFAUT.adresses,
    siteWeb: typeof data.siteWeb === 'string' ? data.siteWeb : REGLAGES_DEFAUT.siteWeb,
    adresseVerification:
      typeof data.adresseVerification === 'string'
        ? data.adresseVerification
        : REGLAGES_DEFAUT.adresseVerification,
  };
}

export async function enregistrerReglages(valeurs, uid) {
  const lot = writeBatch(db);
  lot.set(refReglages(), {
    ...valeurs,
    modifiePar: uid,
    modifieLe: serverTimestamp(),
  });
  lot.set(doc(collection(db, 'journal')), {
    acteur: uid,
    action: 'modification_reglages',
    agentId: null,
    date: serverTimestamp(),
  });
  await lot.commit();
}
