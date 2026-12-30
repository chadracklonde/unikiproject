import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase.js';
import { memeInstant } from './modifications.js';
import { majRecherche } from './recherche.js';
import {
  CHAMPS_MODIFIABLES,
  STATUTS,
  STATUTS_IMPRIMABLES,
  actionStatutAdmin,
  expirationCarte,
  anneeAcademique,
  cardState,
  dateIsoAujourdHui,
  fichePublique,
  formaterNumeroCarte,
  fusionner,
  matriculeKey,
  newVerificationId,
  statutLabel,
  transitionAdminAutorisee,
} from '../model.js';

function traduireErreur(erreur) {
  if (erreur?.code === 'permission-denied') {
    return new Error(
      'Action refusée par le serveur. Vérifiez vos droits (administrateur requis) puis réessayez.'
    );
  }
  if (erreur?.code === 'unavailable' || erreur?.code === 'deadline-exceeded') {
    return new Error(
      'Le serveur est injoignable. Vérifiez votre connexion Internet puis réessayez.'
    );
  }
  if (erreur?.code === 'not-found') {
    return new Error('Fiche introuvable : rechargez la page puis réessayez.');
  }
  return erreur;
}

export async function listerImpressions(agentId, maximum = 50) {
  const snap = await getDocs(
    query(
      collection(db, 'agents', agentId, 'impressions'),
      orderBy('date', 'desc'),
      limit(maximum)
    )
  );
  return snap.docs.map((document) => {
    const data = document.data();
    return {
      id: document.id,
      acteur: data.acteur || '',
      acteurNom: data.acteurNom || '',
      date: data.date && typeof data.date.toDate === 'function' ? data.date.toDate() : null,
      face: data.face || '',
      numeroCarte: data.numeroCarte || '',
      verificationId: data.verificationId || '',
    };
  });
}

const nettoyerNom = (nom) => String(nom || '').replace(/\s+/g, ' ').trim();

// Carte telle qu’elle s’imprime : avec la correction approuvée, s’il y en a une.
export function ficheAImprimer(agent, modification) {
  return modification?.approuvee ? fusionner(agent, modification) : agent;
}

export function verifierImprimable(agent, fiche) {
  if (!STATUTS_IMPRIMABLES.includes(agent.statut)) {
    throw new Error(
      `Cette carte ne peut pas être imprimée : elle est au statut « ${statutLabel(agent.statut).toLowerCase()} ».`
    );
  }
  if (cardState(fiche) !== 'valide') {
    throw new Error('Cette carte est expirée : elle ne peut plus être imprimée.');
  }
}

function preparer(agentId, utilisateur) {
  if (!utilisateur?.uid) {
    throw new Error('Votre session a expiré. Reconnectez-vous puis réessayez.');
  }
  return {
    acteurNom: String(utilisateur.email || '').split('@')[0] || utilisateur.uid.slice(0, 8),
    agentRef: doc(db, 'agents', agentId),
    modificationRef: doc(db, 'modifications', agentId),
    impressionRef: doc(collection(db, 'agents', agentId, 'impressions')),
    journalRef: doc(collection(db, 'journal')),
  };
}

function consigner(transaction, refs, { agentId, utilisateur, face, agent, verificationId }) {
  transaction.set(refs.impressionRef, {
    acteur: utilisateur.uid,
    acteurNom: refs.acteurNom,
    date: serverTimestamp(),
    face,
    numeroCarte: agent.numeroCarte,
    verificationId,
  });
  transaction.set(refs.journalRef, {
    acteur: utilisateur.uid,
    action: agent.carteImprimee ? 'reimpression_carte' : 'impression_carte',
    agentId,
    date: serverTimestamp(),
  });
}

/** Historique du verso : il ne porte pas de code QR et ne change aucun statut. */
export async function enregistrerImpression({ agentId, utilisateur }) {
  const refs = preparer(agentId, utilisateur);
  try {
    await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(refs.agentRef);
      if (!snap.exists()) throw new Error('Fiche introuvable.');
      const agent = snap.data();
      const snapModification = await transaction.get(refs.modificationRef);
      verifierImprimable(
        agent,
        ficheAImprimer(agent, snapModification.exists() ? snapModification.data() : null)
      );
      consigner(transaction, refs, {
        agentId,
        utilisateur,
        face: 'verso',
        agent,
        verificationId: agent.verificationId,
      });
    });
  } catch (erreur) {
    throw traduireErreur(erreur);
  }
}

/**
 * Appelée quand la personne confirme que le recto est sorti de l’imprimante.
 * Première impression : la carte passe à « imprimée ». Réimpression : le
 * nouveau code `verificationId` remplace l’ancien, avec la correction approuvée.
 * `ficheLe` et `modificationLe` datent les données imprimées.
 */
export async function confirmerImpression({
  agentId,
  utilisateur,
  verificationId,
  ficheLe,
  modificationLe,
  nomRecteur = '',
}) {
  const refs = preparer(agentId, utilisateur);
  const recteur = nettoyerNom(nomRecteur);
  try {
    const resultat = await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(refs.agentRef);
      if (!snap.exists()) throw new Error('Fiche introuvable.');
      const agent = snap.data();
      // Nouvel essai après une coupure : l’écriture était en fait déjà passée.
      if (
        agent.carteImprimee &&
        agent.statut === 'imprimee' &&
        agent.verificationId === verificationId &&
        agent.modifiePar === utilisateur.uid &&
        !memeInstant(agent.modifieLe, ficheLe)
      ) {
        return { premiereImpression: false, verificationId };
      }
      const snapModification = await transaction.get(refs.modificationRef);
      const modification = snapModification.exists() ? snapModification.data() : null;
      const approuvee = modification?.approuvee ? modification : null;
      if (
        !memeInstant(agent.modifieLe, ficheLe) ||
        !memeInstant(approuvee?.modifieLe, modificationLe)
      ) {
        throw new Error('La fiche a été modifiée pendant l’impression. Réimprimez.');
      }
      const fiche = ficheAImprimer(agent, modification);
      verifierImprimable(agent, fiche);

      const horodatage = { modifiePar: utilisateur.uid, modifieLe: serverTimestamp() };
      const ancienneRef = doc(db, 'verifications', agent.verificationId);
      const code = agent.carteImprimee ? verificationId : agent.verificationId;

      // Toutes les lectures avant toute écriture.
      let ancienVerrou = null;
      if (approuvee && approuvee.matricule !== agent.matricule) {
        const cle = doc(db, 'matricules', await matriculeKey(agent.matricule));
        const verrou = await transaction.get(cle);
        if (verrou.exists() && verrou.data().agentId === agentId) ancienVerrou = cle;
      }

      if (!agent.carteImprimee) {
        transaction.update(refs.agentRef, {
          statut: 'imprimee',
          carteImprimee: true,
          ...horodatage,
        });
        transaction.update(ancienneRef, { statut: 'imprimee', nomRecteur: recteur });
      } else {
        const champs = approuvee
          // Une modification faite avec une version antérieure n’a pas toutes les cases.
          ? Object.fromEntries(
            CHAMPS_MODIFIABLES.filter((champ) => champ in approuvee).map((champ) => [champ, approuvee[champ]])
          )
          : {};
        transaction.update(refs.agentRef, {
          ...champs,
          verificationId: code,
          statut: 'imprimee',
          ...horodatage,
        });
        transaction.update(ancienneRef, { statut: 'annulee' });
        transaction.set(
          doc(db, 'verifications', code),
          fichePublique({ ...fiche, verificationId: code, statut: 'imprimee' }, recteur, agentId)
        );
        if (approuvee) transaction.delete(refs.modificationRef);
        if (ancienVerrou) transaction.delete(ancienVerrou);
      }

      consigner(transaction, refs, {
        agentId,
        utilisateur,
        face: 'recto',
        agent,
        verificationId: code,
      });
      return { premiereImpression: !agent.carteImprimee, verificationId: code };
    });
    // Sans attendre : un échec se rattrape depuis les Réglages.
    majRecherche(agentId).catch(() => {});
    return resultat;
  } catch (erreur) {
    throw traduireErreur(erreur);
  }
}

/**
 * Change le statut d'une carte (validation, suspension, perte, annulation ou
 * réactivation). Réservé à l'administrateur par les règles Firestore.
 */
export async function changerStatutCarte({ agentId, nouveauStatut, utilisateur, ficheLe }) {
  if (!utilisateur?.uid) {
    throw new Error('Votre session a expiré. Reconnectez-vous puis réessayez.');
  }
  if (!STATUTS.includes(nouveauStatut)) {
    throw new Error('Statut demandé invalide.');
  }

  const agentRef = doc(db, 'agents', agentId);
  const journalRef = doc(collection(db, 'journal'));

  try {
    const resultat = await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(agentRef);
      if (!snap.exists()) throw new Error('Fiche introuvable.');
      const actuel = snap.data();

      // Valider porte sur la fiche affichée. Suspendre ou annuler reste immédiat.
      if (nouveauStatut === 'validee' && !memeInstant(actuel.modifieLe, ficheLe)) {
        throw new Error('La fiche a changé depuis l’ouverture de la page. Rechargez-la et relisez-la.');
      }

      if (!transitionAdminAutorisee(actuel.statut, nouveauStatut)) {
        throw new Error(
          `Action impossible depuis le statut « ${statutLabel(actuel.statut).toLowerCase()} ».`
        );
      }

      const action = actionStatutAdmin(actuel.statut, nouveauStatut);
      transaction.update(agentRef, {
        statut: nouveauStatut,
        modifiePar: utilisateur.uid,
        modifieLe: serverTimestamp(),
      });
      transaction.update(doc(db, 'verifications', actuel.verificationId), {
        statut: nouveauStatut,
      });
      transaction.set(journalRef, {
        acteur: utilisateur.uid,
        action,
        agentId,
        date: serverTimestamp(),
      });

      return { statut: nouveauStatut };
    });
    majRecherche(agentId).catch(() => {});
    return resultat;
  } catch (erreur) {
    throw traduireErreur(erreur);
  }
}

/**
 * Remplace la carte d'un agent déclaré perdu : l'ancien code QR est désactivé,
 * un nouveau numéro de carte et un nouvel identifiant de vérification sont
 * attribués, les dates repartent du jour et la nouvelle carte est prête à
 * imprimer (statut « validée »). Réservé à l'administrateur par les règles.
 */
export async function remplacerCarte({ agentId, utilisateur }) {
  if (!utilisateur?.uid) {
    throw new Error('Votre session a expiré. Reconnectez-vous puis réessayez.');
  }

  const agentRef = doc(db, 'agents', agentId);
  const reglagesRef = doc(db, 'reglages', 'general');
  const compteurRef = doc(db, 'compteurs', 'cartes');
  const journalRef = doc(collection(db, 'journal'));

  try {
    const resultat = await runTransaction(db, async (transaction) => {
      // Toutes les lectures avant toute écriture.
      const snap = await transaction.get(agentRef);
      if (!snap.exists()) throw new Error('Fiche introuvable.');
      const agent = snap.data();
      if (agent.statut !== 'perdue') {
        throw new Error('Seule une carte déclarée perdue peut être remplacée.');
      }

      const reglagesSnap = await transaction.get(reglagesRef);
      const reglages = reglagesSnap.exists() ? reglagesSnap.data() : null;
      const nomRecteur = reglages?.nomRecteur || '';

      const compteurSnap = await transaction.get(compteurRef);
      const compteur = compteurSnap.exists() ? compteurSnap.data() : null;
      const valeurSuivante =
        compteur && Number.isInteger(compteur.valeur) ? compteur.valeur + 1 : 1;

      const modificationRef = doc(db, 'modifications', agentId);
      const snapModification = await transaction.get(modificationRef);
      const modification = snapModification.exists() ? snapModification.data() : null;
      if (modification && !modification.approuvee) {
        throw new Error(
          'Une modification attend votre décision : validez-la ou abandonnez-la avant de remplacer la carte.'
        );
      }
      let ancienVerrou = null;
      if (modification && modification.matricule !== agent.matricule) {
        const cle = doc(db, 'matricules', await matriculeKey(agent.matricule));
        const verrou = await transaction.get(cle);
        if (verrou.exists() && verrou.data().agentId === agentId) ancienVerrou = cle;
      }

      const aujourdHui = dateIsoAujourdHui();
      const nouveauVerificationId = newVerificationId();
      const nouveauNumeroCarte = formaterNumeroCarte(valeurSuivante, aujourdHui.slice(0, 4));
      const dateExpiration = expirationCarte(reglages, aujourdHui);
      const anneeScolaire = anneeAcademique(aujourdHui);

      // Le remplacement reprend la correction approuvée par l’administrateur.
      const nouvelleCarte = {
        ...fusionner(agent, modification),
        carteImprimee: false,
        verificationId: nouveauVerificationId,
        numeroCarte: nouveauNumeroCarte,
        statut: 'validee',
        dateDelivrance: aujourdHui,
        dateExpiration,
        anneeAcademique: anneeScolaire,
        modifiePar: utilisateur.uid,
        modifieLe: serverTimestamp(),
      };

      transaction.set(compteurRef, { valeur: valeurSuivante });
      transaction.update(agentRef, nouvelleCarte);
      transaction.update(doc(db, 'verifications', agent.verificationId), {
        statut: 'annulee',
      });
      transaction.set(
        doc(db, 'verifications', nouveauVerificationId),
        fichePublique(nouvelleCarte, nomRecteur, agentId)
      );
      if (modification) transaction.delete(modificationRef);
      if (ancienVerrou) transaction.delete(ancienVerrou);
      transaction.set(journalRef, {
        acteur: utilisateur.uid,
        action: 'remplacement_carte',
        agentId,
        date: serverTimestamp(),
      });

      return {
        verificationId: nouveauVerificationId,
        numeroCarte: nouveauNumeroCarte,
        statut: 'validee',
        dateDelivrance: aujourdHui,
        dateExpiration,
      };
    });
    majRecherche(agentId).catch(() => {});
    return resultat;
  } catch (erreur) {
    throw traduireErreur(erreur);
  }
}
