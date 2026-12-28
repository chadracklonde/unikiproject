import { arrayUnion, collection, doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db } from '../firebase.js';
import { REGLAGES_DEFAUT } from '../model.js';

const refReglages = () => doc(db, 'reglages', 'general');
const refInfosPubliques = () => doc(db, 'infosPubliques', 'general');

// Informations générales affichées sur la page publique de vérification
// (adresses et site web de l’Université), lisibles sans compte.
export async function chargerInfosPubliques() {
  try {
    const snap = await getDoc(refInfosPubliques());
    const data = snap.exists() ? snap.data() : null;
    return {
      adresses:
        data && typeof data.adresses === 'string' && data.adresses.trim()
          ? data.adresses
          : REGLAGES_DEFAUT.adresses,
      siteWeb:
        data && typeof data.siteWeb === 'string' && data.siteWeb.trim()
          ? data.siteWeb
          : REGLAGES_DEFAUT.siteWeb,
    };
  } catch (erreur) {
    if (erreur?.code === 'unavailable' || erreur?.code === 'deadline-exceeded') throw erreur;
    return { adresses: REGLAGES_DEFAUT.adresses, siteWeb: REGLAGES_DEFAUT.siteWeb };
  }
}

export async function chargerReglages() {
  const snap = await getDoc(refReglages());
  if (!snap.exists()) return { ...REGLAGES_DEFAUT };
  const data = snap.data();
  return {
    dureeValidite: Number.isInteger(data.dureeValidite)
      ? data.dureeValidite
      : REGLAGES_DEFAUT.dureeValidite,
    sansExpiration: data.sansExpiration === true,
    services: Array.isArray(data.services)
      ? data.services.filter((s) => typeof s === 'string').sort((a, b) => a.localeCompare(b, 'fr'))
      : [],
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
  lot.set(refInfosPubliques(), {
    adresses: valeurs.adresses,
    siteWeb: valeurs.siteWeb,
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

export async function ajouterService(nom, uid) {
  const lot = writeBatch(db);
  lot.update(refReglages(), {
    services: arrayUnion(nom),
    modifiePar: uid,
    modifieLe: serverTimestamp(),
  });
  lot.set(doc(collection(db, 'journal')), {
    acteur: uid,
    action: 'ajout_service',
    agentId: null,
    date: serverTimestamp(),
    detail: nom,
  });
  await lot.commit();
}
