import {
  collection,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, storage } from '../firebase.js';
import {
  REGLAGES_DEFAUT,
  STATUTS_MODIFIABLES,
  ajouterMois,
  anneeAcademique,
  fichePublique,
  matriculeKey,
  newVerificationId,
  statutLabel,
  validerFiche,
} from '../model.js';

export async function listerAgents() {
  const snap = await getDocs(collection(db, 'agents'));
  return snap.docs.map((document) => ({ id: document.id, ...document.data() }));
}

export async function chargerAgent(id) {
  const snap = await getDoc(doc(db, 'agents', id));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

function traduireErreur(erreur) {
  if (erreur?.code === 'permission-denied') {
    return new Error(
      'Enregistrement refusé par le serveur. Vérifiez les informations saisies et vos droits, puis réessayez.'
    );
  }
  if (erreur?.code === 'unavailable' || erreur?.code === 'deadline-exceeded') {
    return new Error(
      'Le serveur est injoignable. Vérifiez votre connexion Internet puis réessayez : le texte saisi est conservé.'
    );
  }
  if (erreur?.code === 'storage/unauthorized') {
    return new Error('Le dépôt de la photo a été refusé. Vérifiez vos droits puis réessayez.');
  }
  if (erreur?.code === 'storage/canceled') {
    return new Error('Le dépôt de la photo a été interrompu. Réessayez.');
  }
  if (erreur?.code === 'storage/retry-limit-exceeded') {
    return new Error('Le dépôt de la photo a échoué. Vérifiez votre connexion puis réessayez.');
  }
  return erreur;
}

function supprimerSansErreur(chemins) {
  for (const chemin of chemins) {
    if (!chemin) continue;
    deleteObject(ref(storage, chemin)).catch(() => {});
  }
}

function numeroSuivant(numero, annee) {
  return `UNIKI-${annee}-${String(numero).padStart(5, '0')}`;
}

/**
 * Crée ou modifie une fiche agent, sa fiche publique de vérification, le verrou
 * de matricule et l'entrée du journal dans une même transaction atomique.
 *
 * @param {object} parametres
 * @param {string|null} parametres.id  null pour une création
 * @param {object} parametres.valeurs  valeurs brutes du formulaire
 * @param {{original: Blob, publique: Blob}|null} parametres.photo
 * @param {object} parametres.reglages réglages généraux (dont nomRecteur)
 * @param {{uid: string}} parametres.utilisateur compte connecté
 * @param {boolean} parametres.estAdmin l'administrateur peut corriger une fiche
 *   suspendue, perdue ou annulée (le statut est alors conservé)
 */
export async function enregistrerFiche({
  id: idExistant = null,
  valeurs: brut,
  photo = null,
  reglages,
  utilisateur,
  estAdmin = false,
}) {
  const validation = validerFiche(brut);
  if (!validation.valide) {
    const erreur = new Error('Certains champs sont à corriger.');
    erreur.erreurs = validation.erreurs;
    throw erreur;
  }
  const valeurs = validation.valeurs;
  const creation = !idExistant;
  if (creation && !photo) {
    throw new Error('Ajoutez la photo de l’agent avant d’enregistrer la fiche.');
  }

  const duree = Number.isInteger(reglages?.dureeValidite)
    ? reglages.dureeValidite
    : REGLAGES_DEFAUT.dureeValidite;
  const nomRecteur = reglages?.nomRecteur || '';

  let existant = null;
  let verificationId;
  if (creation) {
    verificationId = newVerificationId();
  } else {
    existant = await chargerAgent(idExistant);
    if (!existant) throw new Error('Fiche introuvable.');
    if (!estAdmin && !STATUTS_MODIFIABLES.includes(existant.statut)) {
      throw new Error(
        `Cette fiche ne peut plus être modifiée : la carte est ${statutLabel(existant.statut).toLowerCase()}.`
      );
    }
    verificationId = existant.verificationId;
  }

  // La durée de validité réglée par l'administrateur s'applique aux nouvelles
  // cartes. Pour une fiche existante, les dates ne changent que si la date de
  // délivrance a été modifiée.
  const dateDelivranceModifiee = Boolean(existant && valeurs.dateDelivrance !== existant.dateDelivrance);
  const dateExpiration =
    creation || dateDelivranceModifiee
      ? ajouterMois(valeurs.dateDelivrance, duree)
      : existant.dateExpiration;
  const anneeScolaire =
    creation || dateDelivranceModifiee
      ? anneeAcademique(valeurs.dateDelivrance)
      : existant.anneeAcademique;

  const id = idExistant || doc(collection(db, 'agents')).id;
  const nouvelleCle = await matriculeKey(valeurs.matricule);
  const ancienneCle = existant ? await matriculeKey(existant.matricule) : null;

  // 1. Dépôt des photos (avant l'écriture atomique en base).
  let televersements = null;
  try {
    if (photo) {
      const jeton = crypto.randomUUID().replaceAll('-', '').slice(0, 12);
      const originalPath = `originaux/${id}/${jeton}.jpg`;
      const publicPath = `public/${verificationId}-${jeton}.jpg`;
      await uploadBytes(ref(storage, originalPath), photo.original, { contentType: 'image/jpeg' });
      await uploadBytes(ref(storage, publicPath), photo.publique, { contentType: 'image/jpeg' });
      const photoUrl = await getDownloadURL(ref(storage, publicPath));
      televersements = { originalPath, publicPath, photoUrl };
    }

    // 2. Transaction : compteur, verrou de matricule, fiche privée, fiche publique, journal.
    const agentRef = doc(db, 'agents', id);
    const verificationRef = doc(db, 'verifications', verificationId);
    const compteurRef = doc(db, 'compteurs', 'cartes');
    const nouvelleCleRef = doc(db, 'matricules', nouvelleCle);
    const cleChangee = !creation && ancienneCle !== nouvelleCle;
    const ancienneCleRef = cleChangee ? doc(db, 'matricules', ancienneCle) : null;
    const journalRef = doc(collection(db, 'journal'));

    const resultat = await runTransaction(db, async (transaction) => {
      // Toutes les lectures avant toute écriture.
      let actuel = null;
      if (!creation) {
        const snapActuel = await transaction.get(agentRef);
        if (!snapActuel.exists()) throw new Error('Fiche introuvable.');
        actuel = snapActuel.data();
        if (actuel.matricule !== existant.matricule || actuel.verificationId !== verificationId) {
          throw new Error('La fiche a été modifiée entre-temps. Rechargez la page puis réessayez.');
        }
        if (!estAdmin && !STATUTS_MODIFIABLES.includes(actuel.statut)) {
          throw new Error(
            `Cette fiche ne peut plus être modifiée : la carte est ${statutLabel(actuel.statut).toLowerCase()}.`
          );
        }
      }

      const compteurSnap = creation ? await transaction.get(compteurRef) : null;

      let verrouNouveau = null;
      if (creation || cleChangee) {
        verrouNouveau = await transaction.get(nouvelleCleRef);
      }
      if ((creation || cleChangee) && verrouNouveau.exists()) {
        throw new Error('Ce matricule est déjà utilisé par un autre agent.');
      }

      let verrouAncien = null;
      if (cleChangee) {
        verrouAncien = await transaction.get(ancienneCleRef);
      }

      // Numéro de carte automatique et séquentiel (création seulement).
      let numeroCarte;
      if (creation) {
        const compteur = compteurSnap.exists() ? compteurSnap.data() : null;
        const valeurSuivante =
          compteur && Number.isInteger(compteur.valeur) ? compteur.valeur + 1 : 1;
        transaction.set(compteurRef, { valeur: valeurSuivante });
        numeroCarte = numeroSuivant(valeurSuivante, valeurs.dateDelivrance.slice(0, 4));
      } else {
        numeroCarte = actuel.numeroCarte;
      }

      // Verrou de matricule.
      if (cleChangee && verrouAncien?.exists() && verrouAncien.data().agentId === id) {
        transaction.delete(ancienneCleRef);
      }
      if (creation || cleChangee) {
        transaction.set(nouvelleCleRef, { agentId: id, matricule: valeurs.matricule });
      }

      const horodatage = serverTimestamp();
      const statut = creation
        ? 'brouillon'
        : actuel.statut === 'imprimee'
          ? 'validee' // correction d'une fiche imprimée : réimpression obligatoire
          : actuel.statut;

      const fiche = {
        ...valeurs,
        numeroCarte,
        dateExpiration,
        anneeAcademique: anneeScolaire,
        statut,
        verificationId,
        photoUrl: televersements ? televersements.photoUrl : actuel.photoUrl,
        photoChemin: televersements ? televersements.publicPath : actuel.photoChemin,
        photoOriginalChemin: televersements
          ? televersements.originalPath
          : actuel.photoOriginalChemin,
        creePar: creation ? utilisateur.uid : actuel.creePar,
        creeLe: creation ? horodatage : actuel.creeLe,
        modifiePar: utilisateur.uid,
        modifieLe: horodatage,
      };

      transaction.set(agentRef, fiche);
      transaction.set(verificationRef, fichePublique(fiche, nomRecteur));
      transaction.set(journalRef, {
        acteur: utilisateur.uid,
        action: creation ? 'creation_fiche' : 'modification_fiche',
        agentId: id,
        date: serverTimestamp(),
      });

      return { id, numeroCarte, statut, fiche };
    });

    // 3. Anciennes photos devenues inutiles (nettoyage sans bloquer).
    if (televersements && existant) {
      supprimerSansErreur([existant.photoChemin, existant.photoOriginalChemin]);
    }

    return resultat;
  } catch (erreur) {
    // En cas d'échec après dépôt, retirer les nouveaux fichiers orphelins.
    if (televersements) {
      supprimerSansErreur([televersements.publicPath, televersements.originalPath]);
    }
    throw traduireErreur(erreur);
  }
}
