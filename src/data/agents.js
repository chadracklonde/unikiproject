import {
  collection,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import { deleteObject, ref, uploadBytes } from 'firebase/storage';
import { db, storage } from '../firebase.js';
import { chargerModification, memeInstant } from './modifications.js';
import { avecPhoto } from './photos.js';
import {
  REGLAGES_DEFAUT,
  CHAMPS_MODIFIABLES,
  STATUTS_MODIFIABLES,
  ajouterMois,
  anneeAcademique,
  fichePublique,
  formaterNumeroCarte,
  fusionner,
  matriculeKey,
  newVerificationId,
  statutLabel,
  validerFiche,
} from '../model.js';

export async function listerAgents() {
  const snap = await getDocs(collection(db, 'agents'));
  return snap.docs.map((document) => avecPhoto({ id: document.id, ...document.data() }));
}

export async function chargerAgent(id) {
  const snap = await getDoc(doc(db, 'agents', id));
  if (!snap.exists()) return null;
  return avecPhoto({ id: snap.id, ...snap.data() });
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
  ficheLe,
  modificationLe,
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
  let modification = null;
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
    if (existant.carteImprimee) modification = await chargerModification(idExistant);
    // Le formulaire porte sur ce qui était affiché à son ouverture.
    if (
      !memeInstant(existant.modifieLe, ficheLe) ||
      !memeInstant(modification?.modifieLe, modificationLe)
    ) {
      throw new Error('La fiche a été modifiée entre-temps. Rechargez la page puis réessayez.');
    }
  }
  // Carte imprimée : la correction attend, la carte en circulation ne change pas.
  const enAttente = Boolean(existant?.carteImprimee);
  const base = existant ? fusionner(existant, modification) : null;

  // La durée de validité réglée par l'administrateur s'applique aux nouvelles
  // cartes. Pour une fiche existante, les dates ne changent que si la date de
  // délivrance a été modifiée.
  const dateDelivranceModifiee = Boolean(base && valeurs.dateDelivrance !== base.dateDelivrance);
  const dateExpiration =
    creation || dateDelivranceModifiee
      ? ajouterMois(valeurs.dateDelivrance, duree)
      : base.dateExpiration;
  const anneeScolaire =
    creation || dateDelivranceModifiee
      ? anneeAcademique(valeurs.dateDelivrance)
      : base.anneeAcademique;

  const id = idExistant || doc(collection(db, 'agents')).id;
  const nouvelleCle = await matriculeKey(valeurs.matricule);
  const ancienneCle = existant ? await matriculeKey(existant.matricule) : null;
  // Matricule déjà réservé par la modification précédente, à libérer s’il change.
  const cleReservee =
    base && base.matricule !== existant.matricule ? await matriculeKey(base.matricule) : null;

  // 1. Dépôt des photos (avant l'écriture atomique en base).
  let televersements = null;
  try {
    // Refus avant le dépôt : la saisie ne pourrait pas retirer une photo orpheline.
    const verrou = await getDoc(doc(db, 'matricules', nouvelleCle));
    if (verrou.exists() && verrou.data().agentId !== id) {
      throw new Error('Ce matricule est déjà utilisé par un autre agent.');
    }

    if (photo) {
      const jeton = crypto.randomUUID().replaceAll('-', '').slice(0, 12);
      const originalPath = `originaux/${id}/${jeton}.jpg`;
      const publicPath = `public/${id}-${jeton}.jpg`;
      await uploadBytes(ref(storage, originalPath), photo.original, { contentType: 'image/jpeg' });
      await uploadBytes(ref(storage, publicPath), photo.publique, { contentType: 'image/jpeg' });
      televersements = { originalPath, publicPath };
    }

    // 2. Transaction : compteur, verrou de matricule, fiche privée, fiche publique, journal.
    const agentRef = doc(db, 'agents', id);
    const verificationRef = doc(db, 'verifications', verificationId);
    const modificationRef = doc(db, 'modifications', id);
    const compteurRef = doc(db, 'compteurs', 'cartes');
    const nouvelleCleRef = doc(db, 'matricules', nouvelleCle);
    const cleChangee = !creation && ancienneCle !== nouvelleCle;
    // Carte imprimée : l’ancien matricule reste verrouillé, seul le réservé se libère.
    const cleLiberee = enAttente
      ? cleReservee && cleReservee !== nouvelleCle
        ? cleReservee
        : null
      : cleChangee
        ? ancienneCle
        : null;
    const cleLibereeRef = cleLiberee ? doc(db, 'matricules', cleLiberee) : null;
    const journalRef = doc(collection(db, 'journal'));

    const resultat = await runTransaction(db, async (transaction) => {
      // Toutes les lectures avant toute écriture.
      let actuel = null;
      if (!creation) {
        const snapActuel = await transaction.get(agentRef);
        if (!snapActuel.exists()) throw new Error('Fiche introuvable.');
        actuel = snapActuel.data();
        if (
          actuel.matricule !== existant.matricule ||
          actuel.verificationId !== verificationId ||
          actuel.carteImprimee !== existant.carteImprimee ||
          !memeInstant(actuel.modifieLe, existant.modifieLe)
        ) {
          throw new Error('La fiche a été modifiée entre-temps. Rechargez la page puis réessayez.');
        }
        if (!estAdmin && !STATUTS_MODIFIABLES.includes(actuel.statut)) {
          throw new Error(
            `Cette fiche ne peut plus être modifiée : la carte est ${statutLabel(actuel.statut).toLowerCase()}.`
          );
        }
      }

      if (enAttente) {
        const snapModification = await transaction.get(modificationRef);
        const actuelle = snapModification.exists() ? snapModification.data() : null;
        if (!memeInstant(actuelle?.modifieLe, modification?.modifieLe)) {
          throw new Error('La fiche a été modifiée entre-temps. Rechargez la page puis réessayez.');
        }
      }

      const compteurSnap = creation ? await transaction.get(compteurRef) : null;

      const reserver = creation || cleChangee;
      const verrouNouveau = reserver ? await transaction.get(nouvelleCleRef) : null;
      if (verrouNouveau?.exists() && verrouNouveau.data().agentId !== id) {
        throw new Error('Ce matricule est déjà utilisé par un autre agent.');
      }
      const verrouLibere = cleLibereeRef ? await transaction.get(cleLibereeRef) : null;

      // Numéro de carte automatique et séquentiel (création seulement).
      let numeroCarte;
      if (creation) {
        const compteur = compteurSnap.exists() ? compteurSnap.data() : null;
        const valeurSuivante =
          compteur && Number.isInteger(compteur.valeur) ? compteur.valeur + 1 : 1;
        transaction.set(compteurRef, { valeur: valeurSuivante });
        numeroCarte = formaterNumeroCarte(valeurSuivante, valeurs.dateDelivrance.slice(0, 4));
      } else {
        numeroCarte = actuel.numeroCarte;
      }

      // Verrou de matricule.
      if (verrouLibere?.exists() && verrouLibere.data().agentId === id) {
        transaction.delete(cleLibereeRef);
      }
      if (reserver && !verrouNouveau.exists()) {
        transaction.set(nouvelleCleRef, { agentId: id, matricule: valeurs.matricule });
      }

      const horodatage = serverTimestamp();
      // Carte non imprimée corrigée par la saisie : l’administrateur la revalide.
      const statut = creation ? 'brouillon' : enAttente || estAdmin ? actuel.statut : 'brouillon';

      const fiche = {
        ...valeurs,
        numeroCarte,
        dateExpiration,
        anneeAcademique: anneeScolaire,
        statut,
        verificationId,
        carteImprimee: creation ? false : actuel.carteImprimee,
        photoChemin: televersements ? televersements.publicPath : base.photoChemin,
        photoOriginalChemin: televersements
          ? televersements.originalPath
          : base.photoOriginalChemin,
        creePar: creation ? utilisateur.uid : actuel.creePar,
        creeLe: creation ? horodatage : actuel.creeLe,
        modifiePar: utilisateur.uid,
        modifieLe: horodatage,
      };

      if (enAttente) {
        transaction.set(modificationRef, {
          ...Object.fromEntries(CHAMPS_MODIFIABLES.map((champ) => [champ, fiche[champ]])),
          approuvee: estAdmin,
          modifiePar: utilisateur.uid,
          modifieLe: horodatage,
        });
      } else {
        transaction.set(agentRef, fiche);
        transaction.set(verificationRef, fichePublique(fiche, nomRecteur, id));
      }
      transaction.set(journalRef, {
        acteur: utilisateur.uid,
        action: creation ? 'creation_fiche' : 'modification_fiche',
        agentId: id,
        date: serverTimestamp(),
      });

      return { id, numeroCarte, statut, fiche, enAttente, approuvee: enAttente && estAdmin };
    });

    // 3. Photos devenues inutiles (seul l’administrateur peut les supprimer). La
    // photo de la carte en circulation est conservée.
    if (televersements && existant && estAdmin) {
      if (!enAttente) {
        supprimerSansErreur([existant.photoChemin, existant.photoOriginalChemin]);
      } else if (base.photoChemin !== existant.photoChemin) {
        supprimerSansErreur([base.photoChemin, base.photoOriginalChemin]);
      }
    }

    return resultat;
  } catch (erreur) {
    // En cas d'échec après dépôt, retirer les nouveaux fichiers orphelins.
    if (televersements && estAdmin) {
      supprimerSansErreur([televersements.publicPath, televersements.originalPath]);
    }
    throw traduireErreur(erreur);
  }
}
