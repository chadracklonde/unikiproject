import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch
} from 'firebase/firestore';

const REGLES = readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');
const PROJET = 'demo-uniki';

let testEnv;

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJET,
    firestore: { host: '127.0.0.1', port: 8080, rules: REGLES }
  });
});

after(async () => {
  await testEnv?.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

/* ------------------------------------------------------------------ */
/* Contextes et données de test                                        */
/* ------------------------------------------------------------------ */

const saisie = () => testEnv.authenticatedContext('saisie1', { role: 'saisie' }).firestore();
const admin = () => testEnv.authenticatedContext('admin1', { role: 'admin' }).firestore();
const anonyme = () => testEnv.unauthenticatedContext().firestore();

const VERIF_ID = 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6';
const NOUVEAU_VERIF_ID = 'b1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6';

function fiche(extra = {}) {
  return {
    nom: 'KASONGO',
    postnom: 'MUKENDI',
    prenom: 'Jean',
    dateNaissance: '1985-04-12',
    adresse: '12, avenue du Marché, Kindu',
    fonction: 'Professeur',
    grade: 'Professeur ordinaire',
    service: 'Faculté des sciences',
    categorie: 'academique',
    matricule: 'MAT-001',
    numeroCarte: 'UNIKI-2026-00001',
    anneeEngagement: 2010,
    emailPro: 'jean.kasongo@univ-kindu.ac.cd',
    consentementEmail: true,
    consentementPhoto: true,
    consentementDonnees: true,
    dateDelivrance: '2026-12-27',
    dateExpiration: '2027-12-27',
    anneeAcademique: '2026-2027',
    statut: 'brouillon',
    verificationId: VERIF_ID,
    photoChemin: 'public/agent-1-abc123.jpg',
    photoOriginalChemin: 'originaux/agent-1/abc123.jpg',
    carteImprimee: false,
    creePar: 'saisie1',
    creeLe: serverTimestamp(),
    modifiePar: 'saisie1',
    modifieLe: serverTimestamp(),
    ...extra
  };
}

function verification(extra = {}) {
  return {
    agentId: 'agent-1',
    verificationId: VERIF_ID,
    photoChemin: 'public/agent-1-abc123.jpg',
    nom: 'KASONGO MUKENDI Jean',
    matricule: 'MAT-001',
    fonction: 'Professeur',
    grade: 'Professeur ordinaire',
    service: 'Faculté des sciences',
    categorie: 'academique',
    numeroCarte: 'UNIKI-2026-00001',
    anneeAcademique: '2026-2027',
    anneeEngagement: 2010,
    emailPro: 'jean.kasongo@univ-kindu.ac.cd',
    dateDelivrance: '2026-12-27',
    dateExpiration: '2027-12-27',
    statut: 'brouillon',
    nomRecteur: '',
    ...extra
  };
}

const modifie = (uid, extra = {}) => ({ ...extra, modifiePar: uid, modifieLe: serverTimestamp() });

async function semerCarte(extra = {}) {
  const agent = fiche({ creeLe: new Date(), modifieLe: new Date(), ...extra });
  await semer('agents/agent-1', agent);
  await semer('verifications/' + VERIF_ID, verification({ statut: agent.statut }));
}

function modification(extra = {}) {
  const { numeroCarte, statut, verificationId, carteImprimee, creePar, creeLe, ...champs } = fiche();
  return { ...champs, grade: 'Chef de travaux', approuvee: false, ...extra };
}

// Crée des documents sans passer par les règles (mise en place des tests).
async function semer(chemin, donnees) {
  await testEnv.withSecurityRulesDisabled(async (contexte) => {
    await setDoc(doc(contexte.firestore(), chemin), donnees);
  });
}

function impressionValide(extra = {}) {
  return {
    acteur: 'saisie1',
    acteurNom: 'saisie',
    date: serverTimestamp(),
    face: 'recto',
    numeroCarte: 'UNIKI-2026-00001',
    verificationId: VERIF_ID,
    ...extra
  };
}

function journalValide(extra = {}) {
  return {
    acteur: 'saisie1',
    action: 'creation_fiche',
    agentId: 'agent-1',
    date: serverTimestamp(),
    ...extra
  };
}

function reglagesValides(extra = {}) {
  return {
    dureeValidite: 12,
    afficherAnnee: true,
    nomRecteur: 'Prof. Mushagalusa',
    adresses: 'Lwama 1 ; avenue Inga, Kasuku',
    siteWeb: 'https://univ-kindu.ac.cd',
    adresseVerification: 'https://unikicartes.web.app',
    modifiePar: 'admin1',
    modifieLe: serverTimestamp(),
    ...extra
  };
}

function infosPubliquesValides(extra = {}) {
  return {
    adresses: 'Lwama 1 ; avenue Inga, Kasuku',
    siteWeb: 'https://univ-kindu.ac.cd',
    modifiePar: 'admin1',
    modifieLe: serverTimestamp(),
    ...extra
  };
}

function remplacementValide(extra = {}) {
  return {
    verificationId: NOUVEAU_VERIF_ID,
    numeroCarte: 'UNIKI-2026-00002',
    statut: 'validee',
    dateDelivrance: '2027-01-05',
    dateExpiration: '2028-01-05',
    anneeAcademique: '2026-2027',
    modifiePar: 'admin1',
    modifieLe: serverTimestamp(),
    ...extra
  };
}

/* ------------------------------------------------------------------ */
/* Accès anonyme                                                       */
/* ------------------------------------------------------------------ */

test('anonyme : aucune lecture ni écriture des données privées', async () => {
  await semer('agents/agent-1', fiche({ creeLe: new Date(), modifieLe: new Date() }));
  await semer('verifications/' + VERIF_ID, verification());
  const db = anonyme();

  await assertFails(getDoc(doc(db, 'agents/agent-1')));
  await assertFails(getDocs(collection(db, 'agents')));
  await assertFails(setDoc(doc(db, 'agents/agent-2'), { ...fiche(), creeLe: serverTimestamp(), modifieLe: serverTimestamp() }));
  await assertFails(updateDoc(doc(db, 'agents/agent-1'), { nom: 'PIRATE' }));
  await assertFails(getDocs(collection(db, 'verifications')));
  await assertFails(setDoc(doc(db, 'verifications/autre'), verification({ verificationId: 'autre' })));
  await assertFails(updateDoc(doc(db, 'verifications/' + VERIF_ID), { statut: 'validee' }));
  await assertFails(getDoc(doc(db, 'reglages/general')));
  await assertFails(setDoc(doc(db, 'reglages/general'), reglagesValides({ modifiePar: 'x' })));
  await assertFails(getDocs(collection(db, 'journal')));
  await assertFails(setDoc(doc(db, 'journal/j1'), journalValide({ acteur: 'x' })));
});

test('anonyme : lecture d’une seule fiche publique par son identifiant', async () => {
  await semer('verifications/' + VERIF_ID, verification());
  const db = anonyme();
  await assertSucceeds(getDoc(doc(db, 'verifications/' + VERIF_ID)));
  // Un identifiant inconnu ne donne pas d'erreur de droits, simplement aucune fiche.
  const inconnu = await getDoc(doc(db, 'verifications/inconnu'));
  assert.equal(inconnu.exists(), false);
});

/* ------------------------------------------------------------------ */
/* Fiches des agents                                                   */
/* ------------------------------------------------------------------ */

test('saisie : création d’une fiche au statut brouillon', async () => {
  const db = saisie();
  await assertSucceeds(setDoc(doc(db, 'agents/agent-1'), fiche()));
  const lu = await getDoc(doc(admin(), 'agents/agent-1'));
  assert.equal(lu.data().statut, 'brouillon');
});

test('saisie : création refusée si le statut n’est pas brouillon ou si un champ est invalide', async () => {
  const db = saisie();
  await assertFails(setDoc(doc(db, 'agents/agent-1'), fiche({ statut: 'validee' })));
  await assertFails(setDoc(doc(db, 'agents/agent-1'), fiche({ categorie: 'inconnue' })));
  await assertFails(setDoc(doc(db, 'agents/agent-1'), fiche({ numeroCarte: 'X' })));
  await assertFails(setDoc(doc(db, 'agents/agent-1'), fiche({ dateNaissance: '12/04/1985' })));
  await assertFails(setDoc(doc(db, 'agents/agent-1'), fiche({ emailPro: '', consentementEmail: true })));
  await assertFails(setDoc(doc(db, 'agents/agent-1'), fiche({ verificationId: 'trop-court' })));
  await assertFails(setDoc(doc(db, 'agents/agent-1'), fiche({ champEnTrop: 'interdit' })));
  await assertFails(setDoc(doc(db, 'agents/agent-1'), fiche({ creePar: 'quelqu-un' })));
  await assertFails(setDoc(doc(db, 'agents/agent-1'), fiche({ photoUrl: 'https://ailleurs.test/x.jpg' })));
});

test('saisie : lecture et modification d’une fiche, champs immuables protégés', async () => {
  await semerCarte();
  const db = saisie();

  await assertSucceeds(getDoc(doc(db, 'agents/agent-1')));
  await assertSucceeds(avecPage(db, modifie('saisie1', { fonction: 'Doyen' }), { fonction: 'Doyen' }));
  await assertFails(
    updateDoc(doc(db, 'agents/agent-1'), {
      numeroCarte: 'UNIKI-2026-99999',
      modifiePar: 'saisie1',
      modifieLe: serverTimestamp()
    })
  );
  await assertFails(
    updateDoc(doc(db, 'agents/agent-1'), {
      verificationId: 'ffffffffffffffffffffffffffffffff',
      modifiePar: 'saisie1',
      modifieLe: serverTimestamp()
    })
  );
  await assertFails(
    updateDoc(doc(db, 'agents/agent-1'), {
      nom: 'AUTRE',
      modifiePar: 'admin1',
      modifieLe: serverTimestamp()
    })
  );
  await assertFails(deleteDoc(doc(admin(), 'agents/agent-1')));
});

test('rôles : la saisie ne valide pas une carte, l’administrateur oui', async () => {
  await semerCarte();

  await assertFails(avecPage(saisie(), modifie('saisie1', { statut: 'validee' }), { statut: 'validee' }));
  await assertSucceeds(avecPage(admin(), modifie('admin1', { statut: 'validee' }), { statut: 'validee' }));

  const db = await getDoc(doc(admin(), 'agents/agent-1'));
  assert.equal(db.data().statut, 'validee');
});

test('cycle : impression par la saisie, suspension réservée à l’administrateur', async () => {
  await semerCarte({ statut: 'validee' });
  const passer = (db, uid, champs) => avecPage(db, modifie(uid, champs),
    Object.fromEntries(['statut', 'fonction'].filter((c) => c in champs).map((c) => [c, champs[c]])));

  // première impression : autorisée pour la saisie
  await assertSucceeds(passer(saisie(), 'saisie1', { statut: 'imprimee', carteImprimee: true }));
  // la saisie ne corrige plus directement une carte imprimée
  await assertFails(passer(saisie(), 'saisie1', { statut: 'validee', fonction: 'Doyen' }));
  await assertFails(passer(saisie(), 'saisie1', { statut: 'suspendue' }));
  await assertSucceeds(passer(admin(), 'admin1', { statut: 'suspendue' }));
  // une fiche suspendue n'est plus modifiable par la saisie
  await assertFails(passer(saisie(), 'saisie1', { fonction: 'Recteur' }));
  // l'administrateur peut encore corriger une fiche suspendue (statut conservé)
  await assertSucceeds(passer(admin(), 'admin1', { fonction: 'Doyen' }));
  // l'administrateur peut réactiver une carte suspendue
  await assertSucceeds(passer(admin(), 'admin1', { statut: 'validee' }));
});

test('cycle : un brouillon ne peut pas redevenir brouillon après validation', async () => {
  await semer('agents/agent-1', fiche({ statut: 'validee', creeLe: new Date(), modifieLe: new Date() }));
  await assertFails(
    updateDoc(doc(admin(), 'agents/agent-1'), {
      statut: 'brouillon',
      modifiePar: 'admin1',
      modifieLe: serverTimestamp()
    })
  );
});

/* ------------------------------------------------------------------ */
/* Historique des impressions                                          */
/* ------------------------------------------------------------------ */

test('impressions : ajout seul par le personnel, lecture par le personnel', async () => {
  await semer('agents/agent-1', fiche({ creeLe: new Date(), modifieLe: new Date() }));
  const dbSaisie = saisie();

  await assertSucceeds(
    setDoc(doc(dbSaisie, 'agents/agent-1/impressions/i1'), impressionValide())
  );
  await assertSucceeds(
    setDoc(
      doc(dbSaisie, 'agents/agent-1/impressions/i2'),
      impressionValide({ face: 'verso' })
    )
  );
  await assertFails(
    setDoc(
      doc(dbSaisie, 'agents/agent-1/impressions/i3'),
      impressionValide({ acteur: 'admin1' })
    )
  );
  await assertFails(
    setDoc(
      doc(dbSaisie, 'agents/agent-1/impressions/i4'),
      impressionValide({ face: 'tranche' })
    )
  );
  await assertFails(
    setDoc(
      doc(dbSaisie, 'agents/agent-1/impressions/i5'),
      impressionValide({ enTrop: 'x' })
    )
  );
  await assertFails(
    setDoc(
      doc(dbSaisie, 'agents/agent-1/impressions/i6'),
      impressionValide({ acteurNom: '' })
    )
  );
  await assertFails(
    setDoc(
      doc(dbSaisie, 'agents/agent-1/impressions/i7'),
      impressionValide({ numeroCarte: 'X' })
    )
  );

  const dbAdmin = admin();
  await assertSucceeds(getDocs(collection(dbAdmin, 'agents/agent-1/impressions')));
  await assertSucceeds(getDoc(doc(dbSaisie, 'agents/agent-1/impressions/i1')));
  await assertSucceeds(
    setDoc(
      doc(dbAdmin, 'agents/agent-1/impressions/i8'),
      impressionValide({ acteur: 'admin1', acteurNom: 'admin' })
    )
  );
  await assertFails(
    updateDoc(doc(dbAdmin, 'agents/agent-1/impressions/i1'), { face: 'verso' })
  );
  await assertFails(deleteDoc(doc(dbAdmin, 'agents/agent-1/impressions/i1')));

  const dbAnonyme = anonyme();
  await assertFails(getDoc(doc(dbAnonyme, 'agents/agent-1/impressions/i1')));
  await assertFails(getDocs(collection(dbAnonyme, 'agents/agent-1/impressions')));
  await assertFails(
    setDoc(
      doc(dbAnonyme, 'agents/agent-1/impressions/i9'),
      impressionValide({ acteur: 'anonyme' })
    )
  );
});

/* ------------------------------------------------------------------ */
/* Fiches publiques de vérification                                    */
/* ------------------------------------------------------------------ */

test('saisie : création de la fiche publique sans adresse ni date de naissance', async () => {
  await semer('agents/agent-1', fiche({ creeLe: new Date(), modifieLe: new Date() }));
  const db = saisie();
  await assertSucceeds(setDoc(doc(db, 'verifications/' + VERIF_ID), verification()));
  await assertFails(
    setDoc(doc(db, 'verifications/v2'), {
      ...verification(),
      verificationId: 'v2',
      adresse: '12, avenue du Marché'
    })
  );
  await assertFails(
    setDoc(doc(db, 'verifications/v3'), {
      ...verification(),
      verificationId: 'v3',
      dateNaissance: '1985-04-12'
    })
  );
  await assertFails(
    setDoc(doc(db, 'verifications/v4'), verification({ verificationId: 'v4', statut: 'validee' }))
  );
  // l'identifiant du document doit correspondre au champ verificationId
  await assertFails(setDoc(doc(db, 'verifications/autre'), verification()));
});

test('vérification : le statut public suit la fiche, sans fuite de données privées', async () => {
  await semerCarte({ statut: 'validee' });
  const statut = (db, uid, valeur) => {
    const lot = writeBatch(db);
    lot.update(doc(db, 'agents/agent-1'), modifie(uid, { statut: valeur }));
    lot.update(doc(db, 'verifications/' + VERIF_ID), { statut: valeur });
    return lot.commit();
  };

  await assertSucceeds(statut(admin(), 'admin1', 'suspendue'));
  await assertFails(statut(saisie(), 'saisie1', 'validee'));
  await assertSucceeds(statut(admin(), 'admin1', 'validee'));
  const refAdmin = doc(admin(), 'verifications/' + VERIF_ID);
  await assertFails(updateDoc(refAdmin, { statut: 'suspendue' }));
  await assertFails(updateDoc(refAdmin, { adresse: 'Kindu' }));
  await assertFails(updateDoc(refAdmin, { verificationId: 'ffffffffffffffffffffffffffffffff' }));
  await assertFails(deleteDoc(refAdmin));
});

test('remplacement : une carte perdue peut être remplacée par l’administrateur seulement', async () => {
  await semer(
    'agents/agent-1',
    fiche({ statut: 'perdue', creeLe: new Date(), modifieLe: new Date() })
  );
  await semer('verifications/' + VERIF_ID, verification({ statut: 'perdue' }));
  await semer(
    'agents/agent-2',
    fiche({ statut: 'validee', creeLe: new Date(), modifieLe: new Date() })
  );

  // La saisie ne peut pas remplacer une carte.
  await assertFails(
    updateDoc(doc(saisie(), 'agents/agent-1'), remplacementValide({ modifiePar: 'saisie1' }))
  );
  // Une carte qui n'est pas perdue ne peut pas être remplacée.
  await assertFails(updateDoc(doc(admin(), 'agents/agent-2'), remplacementValide()));
  // Le remplacement ne peut modifier que les champs prévus.
  await assertFails(updateDoc(doc(admin(), 'agents/agent-1'), remplacementValide({ nom: 'AUTRE' })));
  // Un nouveau numéro et un nouvel identifiant de vérification sont obligatoires.
  await assertFails(
    updateDoc(doc(admin(), 'agents/agent-1'), remplacementValide({ verificationId: VERIF_ID }))
  );
  await assertFails(
    updateDoc(
      doc(admin(), 'agents/agent-1'),
      remplacementValide({ numeroCarte: 'UNIKI-2026-00001' })
    )
  );

  // L’administrateur remplace la carte.
  const db = admin();
  const lot = writeBatch(db);
  lot.update(doc(db, 'agents/agent-1'), remplacementValide());
  lot.update(doc(db, 'verifications/' + VERIF_ID), { statut: 'annulee' });
  lot.set(
    doc(db, 'verifications/' + NOUVEAU_VERIF_ID),
    verification({ verificationId: NOUVEAU_VERIF_ID, statut: 'validee', numeroCarte: 'UNIKI-2026-00002',
      dateDelivrance: '2027-01-05', dateExpiration: '2028-01-05' })
  );
  await assertSucceeds(lot.commit());
  const apres = await getDoc(doc(admin(), 'agents/agent-1'));
  assert.equal(apres.data().statut, 'validee');
  assert.equal(apres.data().verificationId, NOUVEAU_VERIF_ID);
  assert.equal(apres.data().numeroCarte, 'UNIKI-2026-00002');
  assert.equal(apres.data().creePar, 'saisie1');
  await assertFails(deleteDoc(doc(admin(), 'verifications/' + VERIF_ID)));
});

/* ------------------------------------------------------------------ */
/* Journal                                                             */
/* ------------------------------------------------------------------ */

test('journal : ajout seul par le personnel, lecture réservée à l’administrateur', async () => {
  await semer('agents/agent-1', fiche());
  const dbSaisie = saisie();
  await assertSucceeds(setDoc(doc(dbSaisie, 'journal/j1'), journalValide()));
  await assertFails(setDoc(doc(dbSaisie, 'journal/j2'), journalValide({ acteur: 'admin1' })));
  await assertFails(setDoc(doc(dbSaisie, 'journal/j3'), journalValide({ action: '' })));
  await assertFails(setDoc(doc(dbSaisie, 'journal/j4'), journalValide({ enTrop: 'x' })));

  await assertFails(getDoc(doc(dbSaisie, 'journal/j1')));
  await assertFails(getDocs(collection(dbSaisie, 'journal')));

  const dbAdmin = admin();
  await assertSucceeds(getDoc(doc(dbAdmin, 'journal/j1')));
  await assertSucceeds(setDoc(doc(dbAdmin, 'journal/j5'), journalValide({ acteur: 'admin1' })));
  await assertFails(updateDoc(doc(dbAdmin, 'journal/j1'), { action: 'falsifiee' }));
  await assertFails(deleteDoc(doc(dbAdmin, 'journal/j1')));
});

test('journal : actions contrôlées', async () => {
  await semer('agents/agent-1', fiche());
  const ecrire = (db, id, extra) => setDoc(doc(db, 'journal', id), journalValide(extra));
  await assertFails(ecrire(saisie(), 'a', { action: 'validation_carte' }));
  await assertFails(ecrire(saisie(), 'b', { action: 'action_inventee' }));
  await assertFails(ecrire(saisie(), 'c', { agentId: 'inexistant' }));
  await assertFails(ecrire(saisie(), 'd', { agentId: null }));
  await assertFails(ecrire(saisie(), 'e', { action: 'modification_reglages', agentId: null }));
  await assertSucceeds(ecrire(saisie(), 'f', { action: 'reimpression_carte' }));
  await assertSucceeds(ecrire(admin(), 'g', { acteur: 'admin1', action: 'modification_reglages', agentId: null }));
  await assertSucceeds(ecrire(admin(), 'h', { acteur: 'admin1', action: 'validation_carte' }));
  await assertSucceeds(ecrire(admin(), 'i', { acteur: 'admin1', action: 'modification_signature', agentId: null, detail: 'sceau' }));
  await assertFails(ecrire(admin(), 'j', { acteur: 'admin1', action: 'modification_signature', agentId: null, detail: 'x'.repeat(121) }));
});

/* ------------------------------------------------------------------ */
/* Réglages                                                            */
/* ------------------------------------------------------------------ */

test('réglages : lecture par le personnel, écriture par l’administrateur seulement', async () => {
  await semer('reglages/general', {
    ...reglagesValides({ modifiePar: 'admin1', modifieLe: new Date() })
  });

  await assertSucceeds(getDoc(doc(saisie(), 'reglages/general')));
  await assertFails(setDoc(doc(saisie(), 'reglages/general'), reglagesValides({ modifiePar: 'saisie1' })));

  await assertSucceeds(setDoc(doc(admin(), 'reglages/general'), reglagesValides()));
  await assertFails(
    setDoc(doc(admin(), 'reglages/general'), reglagesValides({ dureeValidite: 0 }))
  );
  await assertFails(
    setDoc(doc(admin(), 'reglages/general'), reglagesValides({ siteWeb: 'javascript:alert(1)' }))
  );
  await assertFails(setDoc(doc(admin(), 'reglages/autre'), reglagesValides()));
  await assertFails(deleteDoc(doc(admin(), 'reglages/general')));
});

test('infos publiques : lecture anonyme d’un seul document, écriture par l’administrateur', async () => {
  await semer('infosPubliques/general', {
    ...infosPubliquesValides({ modifieLe: new Date() })
  });

  const dbAnonyme = anonyme();
  await assertSucceeds(getDoc(doc(dbAnonyme, 'infosPubliques/general')));
  await assertFails(getDocs(collection(dbAnonyme, 'infosPubliques')));
  await assertFails(
    setDoc(
      doc(dbAnonyme, 'infosPubliques/general'),
      infosPubliquesValides({ modifiePar: 'anonyme' })
    )
  );

  await assertFails(
    setDoc(doc(saisie(), 'infosPubliques/general'), infosPubliquesValides({ modifiePar: 'saisie1' }))
  );
  await assertSucceeds(setDoc(doc(admin(), 'infosPubliques/general'), infosPubliquesValides()));
  await assertFails(
    setDoc(
      doc(admin(), 'infosPubliques/general'),
      infosPubliquesValides({ siteWeb: 'javascript:alert(1)' })
    )
  );
  await assertFails(
    setDoc(doc(admin(), 'infosPubliques/general'), infosPubliquesValides({ enTrop: 'x' }))
  );
  await assertFails(setDoc(doc(admin(), 'infosPubliques/autre'), infosPubliquesValides()));
  await assertFails(deleteDoc(doc(admin(), 'infosPubliques/general')));
  await assertSucceeds(getDoc(doc(dbAnonyme, 'infosPubliques/general')));
});

/* ------------------------------------------------------------------ */
/* Compteur et verrous de matricule                                    */
/* ------------------------------------------------------------------ */

test('compteur des numéros de carte : incrément d’une unité par le personnel', async () => {
  const db = saisie();
  await assertFails(setDoc(doc(db, 'compteurs/cartes'), { valeur: 2 }));
  await assertSucceeds(setDoc(doc(db, 'compteurs/cartes'), { valeur: 1 }));
  await assertSucceeds(updateDoc(doc(db, 'compteurs/cartes'), { valeur: 2 }));
  await assertFails(updateDoc(doc(db, 'compteurs/cartes'), { valeur: 5 }));
  await assertFails(setDoc(doc(db, 'compteurs/cartes'), { valeur: 4 }));
  await assertFails(setDoc(doc(anonyme(), 'compteurs/cartes'), { valeur: 1 }));
  await assertFails(deleteDoc(doc(admin(), 'compteurs/cartes')));
});

test('verrous de matricule : création et suppression par le personnel uniquement', async () => {
  const db = saisie();
  await assertSucceeds(
    setDoc(doc(db, 'matricules/cle-1'), { agentId: 'agent-1', matricule: 'MAT-001' })
  );
  await assertFails(updateDoc(doc(db, 'matricules/cle-1'), { agentId: 'agent-2' }));
  await assertFails(
    setDoc(doc(anonyme(), 'matricules/cle-2'), { agentId: 'agent-1', matricule: 'MAT-002' })
  );
  await assertSucceeds(deleteDoc(doc(db, 'matricules/cle-1')));
});

/* ------------------------------------------------------------------ */
/* Signature et sceau du Recteur                                       */
/* ------------------------------------------------------------------ */

test('signature : lecture par le personnel, écriture par l’administrateur seulement', async () => {
  const png = 'data:image/png;base64,iVBORw0KGgo=';
  const document = (extra = {}) => ({
    mode: 'deux',
    signature: png,
    sceau: png,
    combinee: '',
    modifiePar: 'admin1',
    modifieLe: serverTimestamp(),
    ...extra
  });
  const ref = (db) => doc(db, 'signature/recteur');

  await assertSucceeds(setDoc(ref(admin()), document()));
  await assertSucceeds(getDoc(ref(saisie())));
  await assertFails(getDoc(ref(anonyme())));
  await assertFails(setDoc(ref(anonyme()), document()));
  await assertFails(setDoc(ref(saisie()), document({ modifiePar: 'saisie1' })));
  await assertFails(deleteDoc(ref(admin())));
  await assertFails(setDoc(ref(admin()), document({ mode: 'trois' })));
  await assertFails(setDoc(ref(admin()), document({ signature: 'https://x.test/a.png' })));
  await assertFails(
    setDoc(ref(admin()), document({ sceau: 'data:image/png;base64,' + 'A'.repeat(300000) }))
  );
  await assertFails(setDoc(ref(admin()), document({ note: 'en trop' })));
});

test('nom du Recteur publié : seulement celui des réglages', async () => {
  await semerCarte({ statut: 'imprimee', carteImprimee: true });
  await semer('reglages/general', reglagesValides({ nomRecteur: 'Prof. Nouveau', modifieLe: new Date() }));
  const ref = doc(saisie(), 'verifications/' + VERIF_ID);
  await assertFails(updateDoc(ref, { nomRecteur: 'Prof. Inventé' }));
  await assertSucceeds(updateDoc(ref, { nomRecteur: 'Prof. Nouveau' }));
});

test('page publique : la saisie ne peut rien y écrire qui diffère de la fiche', async () => {
  await semerCarte({ statut: 'validee' });
  const ref = doc(saisie(), 'verifications/' + VERIF_ID);
  await assertFails(updateDoc(ref, { nom: 'AUTRE Personne' }));
  await assertFails(updateDoc(ref, { dateExpiration: '2035-01-01' }));
  await assertFails(updateDoc(ref, { statut: 'annulee' }));
});

test('carte non imprimée : une correction de la saisie la remet en brouillon', async () => {
  await semerCarte({ statut: 'validee' });
  await assertFails(avecPage(saisie(), modifie('saisie1', { fonction: 'Doyen' }), { fonction: 'Doyen' }));
  await assertSucceeds(avecPage(saisie(),
    modifie('saisie1', { fonction: 'Doyen', statut: 'brouillon' }), { fonction: 'Doyen', statut: 'brouillon' }));
});

test('modification en attente : seulement sur une carte imprimée, approuvée par l’administrateur', async () => {
  await semerCarte({ statut: 'validee' });
  const ref = (db) => doc(db, 'modifications/agent-1');
  await assertFails(setDoc(ref(saisie()), modification()));
  await semerCarte({ statut: 'imprimee', carteImprimee: true });
  await assertFails(setDoc(ref(saisie()), modification({ approuvee: true })));
  await assertFails(setDoc(ref(saisie()), modification({ grade: 'X' })));
  await assertFails(setDoc(ref(saisie()), modification({ numeroCarte: 'UNIKI-2026-00009' })));
  await assertSucceeds(setDoc(ref(saisie()), modification()));
  await assertFails(updateDoc(ref(saisie()), modifie('saisie1', { approuvee: true })));
  await assertFails(deleteDoc(ref(saisie())));
  await assertSucceeds(updateDoc(ref(admin()), modifie('admin1', { approuvee: true })));
  await assertSucceeds(getDocs(collection(saisie(), 'modifications')));
  await assertFails(getDoc(ref(anonyme())));
});

// Réimpression : nouveau code, ancienne page annulée, nouvelle page créée.
// Écrit la fiche et sa page publique ensemble, comme l'application.
function avecPage(db, agent, page) {
  const lot = writeBatch(db);
  lot.update(doc(db, 'agents/agent-1'), agent);
  lot.update(doc(db, 'verifications/' + VERIF_ID), page);
  return lot.commit();
}

function reimpression(db, { champs = {}, public: publics = {}, annuler = true, supprimer = false, uid = 'saisie1' } = {}) {
  const lot = writeBatch(db);
  lot.update(doc(db, 'agents/agent-1'),
    modifie(uid, { verificationId: NOUVEAU_VERIF_ID, statut: 'imprimee', ...champs }));
  if (annuler) lot.update(doc(db, 'verifications/' + VERIF_ID), { statut: 'annulee' });
  lot.set(doc(db, 'verifications/' + NOUVEAU_VERIF_ID),
    verification({ verificationId: NOUVEAU_VERIF_ID, statut: 'imprimee', ...publics }));
  if (supprimer) lot.delete(doc(db, 'modifications/agent-1'));
  return lot.commit();
}

test('réimpression : nouveau code, et l’ancien annulé dans la même écriture', async () => {
  await semerCarte({ statut: 'imprimee', carteImprimee: true });
  await assertFails(reimpression(saisie(), { annuler: false }));
  await assertFails(reimpression(saisie(), { champs: { grade: 'Recteur' }, public: { grade: 'Recteur' } }));
  await assertSucceeds(reimpression(saisie()));
  // l’ancien code ne peut pas être réactivé
  const db = saisie();
  const lot = writeBatch(db);
  lot.update(doc(db, 'agents/agent-1'), modifie('saisie1', { verificationId: VERIF_ID, statut: 'imprimee' }));
  lot.update(doc(db, 'verifications/' + NOUVEAU_VERIF_ID), { statut: 'annulee' });
  lot.update(doc(db, 'verifications/' + VERIF_ID), { statut: 'imprimee' });
  await assertFails(lot.commit());
});

test('réimpression : une modification ne passe que si elle est approuvée et appliquée telle quelle', async () => {
  await semerCarte({ statut: 'imprimee', carteImprimee: true });
  await semer('modifications/agent-1', modification({ modifieLe: new Date() }));
  const options = { champs: { grade: 'Chef de travaux' }, public: { grade: 'Chef de travaux' }, supprimer: true };
  await assertFails(reimpression(saisie(), options));
  await semer('modifications/agent-1', modification({ approuvee: true, modifieLe: new Date() }));
  await assertFails(reimpression(saisie(), { ...options, champs: { grade: 'Recteur' }, public: { grade: 'Recteur' } }));
  await assertFails(reimpression(saisie(), { ...options, supprimer: false }));
  await assertSucceeds(reimpression(saisie(), options));
});

test('suspension avec une modification en attente : immédiate, et la réimpression est bloquée', async () => {
  await semerCarte({ statut: 'imprimee', carteImprimee: true });
  await semer('modifications/agent-1', modification({ approuvee: true, modifieLe: new Date() }));
  const db = admin();
  const lot = writeBatch(db);
  lot.update(doc(db, 'agents/agent-1'), modifie('admin1', { statut: 'suspendue' }));
  lot.update(doc(db, 'verifications/' + VERIF_ID), { statut: 'suspendue' });
  await assertSucceeds(lot.commit());
  await assertFails(reimpression(saisie()));
});

/* ------------------------------------------------------------------ */
/* Relecture finale                                                    */
/* ------------------------------------------------------------------ */

const AILLEURS = [
  { photoUrl: 'https://ailleurs.test/x.jpg' },
  { photoChemin: 'https://ailleurs.test/x.jpg' },
  { photoChemin: 'public/agent-9-abc123.jpg' },
  { photoOriginalChemin: 'originaux/agent-9/abc123.jpg' }
];

test('photo : seulement un fichier de l’agent lui-même, jamais une adresse extérieure', async () => {
  const creer = (extra) => {
    const db = saisie();
    const lot = writeBatch(db);
    const agent = fiche({ creeLe: serverTimestamp(), modifieLe: serverTimestamp(), ...extra });
    lot.set(doc(db, 'agents/agent-1'), agent);
    lot.set(doc(db, 'verifications/' + VERIF_ID),
      verification({ statut: 'brouillon', ...(extra.photoChemin ? { photoChemin: extra.photoChemin } : {}) }));
    return lot.commit();
  };
  for (const extra of AILLEURS) await assertFails(creer(extra));
  await assertSucceeds(creer({}));
  await semerCarte({ statut: 'imprimee', carteImprimee: true });
  for (const extra of AILLEURS) {
    await assertFails(setDoc(doc(saisie(), 'modifications/agent-1'),
      modification(modifie('saisie1', extra))));
  }
});

test('la fiche ne change jamais sans que la page publique suive', async () => {
  await semerCarte({ statut: 'validee' });
  const changement = modifie('saisie1', { statut: 'brouillon', fonction: 'Doyen' });
  await assertFails(updateDoc(doc(saisie(), 'agents/agent-1'), changement));
  const db = saisie();
  const lot = writeBatch(db);
  lot.update(doc(db, 'agents/agent-1'), changement);
  lot.update(doc(db, 'verifications/' + VERIF_ID), { statut: 'brouillon', fonction: 'Doyen' });
  await assertSucceeds(lot.commit());
});

// Les règles limitent le calcul : l’administrateur, dont le rôle est évalué,
// doit pouvoir imprimer comme la saisie, avec ou sans fiche utilisateur.
for (const avecFiche of [false, true]) {
  const chef = async () => {
    if (!avecFiche) return admin();
    await semer('utilisateurs/admin1', { nom: 'chef', role: 'admin', actif: true });
    return testEnv.authenticatedContext('admin1').firestore();
  };
  const titre = avecFiche ? 'avec fiche' : 'ancien rôle';

  test(`impression par l’administrateur (${titre}) : première impression`, async () => {
    await semerCarte({ statut: 'validee' });
    const champs = { statut: 'imprimee', carteImprimee: true };
    await assertSucceeds(avecPage(await chef(), modifie('admin1', champs), { statut: 'imprimee' }));
  });

  test(`impression par l’administrateur (${titre}) : réimpression avec correction approuvée`, async () => {
    await semerCarte({ statut: 'imprimee', carteImprimee: true });
    await semer('modifications/agent-1', modification({ approuvee: true, grade: 'Chef de travaux', modifieLe: new Date() }));
    await assertSucceeds(reimpression(await chef(),
      { uid: 'admin1', champs: { grade: 'Chef de travaux' }, public: { grade: 'Chef de travaux' }, supprimer: true }));
  });
}

test('sans date d’expiration : la fiche, la page publique et le réglage l’acceptent', async () => {
  await semerCarte({ statut: 'validee' });
  const champs = { statut: 'imprimee', carteImprimee: true };
  await semer('agents/agent-1', fiche({ statut: 'validee', dateExpiration: '', creeLe: new Date(), modifieLe: new Date() }));
  await semer('verifications/' + VERIF_ID, { ...(await lire('verifications/' + VERIF_ID)), dateExpiration: '' });
  await assertSucceeds(avecPage(saisie(), modifie('saisie1', champs), { statut: 'imprimee' }));
});

test('réglages : la case « pas de date d’expiration » est un oui ou un non', async () => {
  const ref = (db) => doc(db, 'reglages/general');
  const bon = { dureeValidite: 12, afficherAnnee: true, nomRecteur: '', adresses: '', siteWeb: 'https://univ-kindu.ac.cd', adresseVerification: 'https://unikiagents.web.app', modifiePar: 'admin1' };
  await assertSucceeds(setDoc(ref(admin()), { ...bon, sansExpiration: true, modifieLe: serverTimestamp() }));
  await assertFails(setDoc(ref(admin()), { ...bon, sansExpiration: 'oui', modifieLe: serverTimestamp() }));
});

async function lire(chemin) {
  let donnees;
  await testEnv.withSecurityRulesDisabled(async (c) => { donnees = (await getDoc(doc(c.firestore(), chemin))).data(); });
  return donnees;
}

test('année d’engagement vide : acceptée sur la fiche et la page publique', async () => {
  await semerCarte({ statut: 'validee' });
  await semer('agents/agent-1', fiche({ statut: 'validee', anneeEngagement: '', creeLe: new Date(), modifieLe: new Date() }));
  await semer('verifications/' + VERIF_ID, { ...(await lire('verifications/' + VERIF_ID)), anneeEngagement: '' });
  const champs = { statut: 'imprimee', carteImprimee: true };
  await assertSucceeds(avecPage(saisie(), modifie('saisie1', champs), { statut: 'imprimee' }));
});

test('réglages : la liste des services est une liste de taille limitée', async () => {
  const ref = doc(admin(), 'reglages/general');
  const bon = { dureeValidite: 12, afficherAnnee: true, nomRecteur: '', adresses: '', siteWeb: 'https://univ-kindu.ac.cd', adresseVerification: 'https://unikiagents.web.app', modifiePar: 'admin1' };
  await assertSucceeds(setDoc(ref, { ...bon, services: ['Scolarité'], modifieLe: serverTimestamp() }));
  await assertFails(setDoc(ref, { ...bon, services: 'Scolarité', modifieLe: serverTimestamp() }));
  await assertFails(setDoc(ref, { ...bon, services: Array(301).fill('x'), modifieLe: serverTimestamp() }));
});

test('journal : l’export de la liste est noté par l’administrateur seulement', async () => {
  const entree = (acteur) => ({ acteur, action: 'export_liste', agentId: null, date: serverTimestamp(), detail: 'Excel, 3 fiches' });
  await assertSucceeds(setDoc(doc(admin(), 'journal/e1'), entree('admin1')));
  await assertFails(setDoc(doc(saisie(), 'journal/e2'), entree('saisie1')));
});

test('réglages : la saisie ajoute des services, sans rien retirer ni changer d’autre', async () => {
  const bon = { dureeValidite: 12, afficherAnnee: true, nomRecteur: '', adresses: '', siteWeb: 'https://univ-kindu.ac.cd', adresseVerification: 'https://unikiagents.web.app' };
  await assertSucceeds(setDoc(doc(admin(), 'reglages/general'), { ...bon, services: ['Scolarité'], modifiePar: 'admin1', modifieLe: serverTimestamp() }));
  const ref = doc(saisie(), 'reglages/general');
  const trace = { modifiePar: 'saisie1', modifieLe: serverTimestamp() };
  await assertSucceeds(updateDoc(ref, { services: ['Scolarité', 'Bibliothèque'], ...trace }));
  await assertFails(updateDoc(ref, { services: ['Bibliothèque'], ...trace }));
  await assertFails(updateDoc(ref, { services: ['Scolarité', 'Bibliothèque'], nomRecteur: 'Autre', ...trace }));
  await assertFails(updateDoc(ref, { services: ['Scolarité', 'Bibliothèque', 'X'], modifiePar: 'admin1', modifieLe: serverTimestamp() }));
  await assertSucceeds(setDoc(doc(saisie(), 'journal/s1'), { acteur: 'saisie1', action: 'ajout_service', agentId: null, date: serverTimestamp(), detail: 'Bibliothèque' }));
});

test('recherche publique : une fiche par sa clé exacte, jamais de liste', async () => {
  const CLE = 'f'.repeat(64);
  const entree = { agentId: 'agent-1', verificationId: VERIF_ID };
  await semerCarte({ statut: 'imprimee', carteImprimee: true });
  await assertFails(setDoc(doc(anonyme(), 'recherche/' + CLE), entree));
  await assertFails(setDoc(doc(saisie(), 'recherche/' + CLE), { ...entree, verificationId: NOUVEAU_VERIF_ID }));
  await assertFails(setDoc(doc(saisie(), 'recherche/' + CLE), { ...entree, nom: 'KASONGO' }));
  await assertSucceeds(setDoc(doc(saisie(), 'recherche/' + CLE), entree));
  await assertSucceeds(getDoc(doc(anonyme(), 'recherche/' + CLE)));
  await assertFails(getDocs(collection(anonyme(), 'recherche')));
  await assertSucceeds(getDocs(collection(saisie(), 'recherche')));
  await assertFails(deleteDoc(doc(anonyme(), 'recherche/' + CLE)));
  await assertSucceeds(deleteDoc(doc(saisie(), 'recherche/' + CLE)));
});

test('recherche publique : une carte validée y entre avant son impression', async () => {
  await semerCarte({ statut: 'validee', carteImprimee: false });
  await assertSucceeds(setDoc(doc(saisie(), 'recherche/' + 'e'.repeat(64)), { agentId: 'agent-1', verificationId: VERIF_ID }));
});

test('recherche publique : jamais un brouillon non imprimé', async () => {
  await semerCarte({ statut: 'brouillon', carteImprimee: false });
  await assertFails(setDoc(doc(saisie(), 'recherche/' + 'e'.repeat(64)), { agentId: 'agent-1', verificationId: VERIF_ID }));
});

/* ------------------------------------------------------------------ */
/* Adresse détaillée                                                   */
/* ------------------------------------------------------------------ */

const CASES = { avenue: 'Fictive', numero: '1', quartier: 'Essai', commune: 'Kasuku', ville: 'Kindu' };
const DETAIL = { ...CASES, adresse: 'Av. Fictive n° 1, Q. Essai' };
// Correction complète, comme l'application l'enregistre.
const corrigee = (extra = {}) => modification({ ...DETAIL, approuvee: true, modifieLe: new Date(), ...extra });

function creation(extra) {
  const db = saisie();
  const lot = writeBatch(db);
  lot.set(doc(db, 'agents/agent-1'), fiche({ creeLe: serverTimestamp(), modifieLe: serverTimestamp(), ...extra }));
  lot.set(doc(db, 'verifications/' + VERIF_ID), verification());
  return lot.commit();
}

test('adresse détaillée : acceptée sur la fiche, bornée, jamais publiée', async () => {
  await assertFails(creation({ ...DETAIL, avenue: 'A'.repeat(81) }));
  await assertFails(creation({ ...DETAIL, commune: 12 }));
  await assertFails(creation({ ...DETAIL, parcelle: '1' }));
  await assertSucceeds(creation(DETAIL));
  for (const champ of Object.keys(CASES)) {
    await assertFails(updateDoc(doc(saisie(), 'verifications/' + VERIF_ID), { [champ]: 'x' }));
  }
});

test('ancienne version : une fiche enregistrée sans les cases reste acceptée', async () => {
  await semerCarte(DETAIL);
  const db = saisie();
  const lot = writeBatch(db);
  lot.set(doc(db, 'agents/agent-1'), fiche({
    adresse: 'Adresse en un seul texte', creeLe: (await lire('agents/agent-1')).creeLe,
    modifieLe: serverTimestamp(),
  }));
  lot.set(doc(db, 'verifications/' + VERIF_ID), verification());
  await assertSucceeds(lot.commit());
});

test('adresse détaillée : correction d’une carte imprimée, approuvée puis appliquée', async () => {
  await semerCarte({ statut: 'imprimee', carteImprimee: true });
  await assertSucceeds(setDoc(doc(saisie(), 'modifications/agent-1'),
    modification({ ...DETAIL, grade: 'Professeur ordinaire', modifieLe: serverTimestamp(), modifiePar: 'saisie1' })));
  await assertSucceeds(updateDoc(doc(admin(), 'modifications/agent-1'), modifie('admin1', { approuvee: true })));
  await semer('modifications/agent-1', corrigee({ grade: 'Professeur ordinaire' }));
  const options = { champs: DETAIL, supprimer: true };
  await assertFails(reimpression(saisie(), { ...options, champs: { ...DETAIL, commune: 'Autre' } }));
  await assertSucceeds(reimpression(saisie(), options));
  assert.equal((await lire('agents/agent-1')).commune, 'Kasuku');
});

test('ancienne version : elle réimprime une correction détaillée sans les cases', async () => {
  await semerCarte({ statut: 'imprimee', carteImprimee: true, ...CASES, adresse: 'Av. Ancienne, Q. Essai', avenue: 'Ancienne' });
  await semer('modifications/agent-1', corrigee({ grade: 'Professeur ordinaire' }));
  await assertSucceeds(reimpression(saisie(), { champs: { adresse: DETAIL.adresse }, supprimer: true }));
});

test('correction sans les cases appliquée à une fiche détaillée', async () => {
  await semerCarte({ statut: 'imprimee', carteImprimee: true, ...DETAIL });
  await semer('modifications/agent-1', modification({ approuvee: true, modifieLe: new Date() }));
  await assertSucceeds(reimpression(saisie(), {
    champs: { grade: 'Chef de travaux', adresse: '12, avenue du Marché, Kindu' },
    public: { grade: 'Chef de travaux' }, supprimer: true,
  }));
});

// Les règles limitent le calcul : les parcours les plus lourds avec les cases,
// pour un compte dont le rôle vient de la fiche utilisateur.
test('adresse détaillée : création, correction, validation, impression et remplacement', async () => {
  for (const [uid, role] of [['saisie1', 'saisie'], ['admin1', 'admin']]) {
    await semer(`utilisateurs/${uid}`, { nom: uid, role, actif: true });
  }
  await semer('reglages/general', { nomRecteur: '' });
  const chef = () => testEnv.authenticatedContext('admin1').firestore();
  const agentSaisie = () => testEnv.authenticatedContext('saisie1').firestore();
  const ecrire = (db, champs, statut) => {
    const lot = writeBatch(db);
    lot.update(doc(db, 'agents/agent-1'), champs);
    lot.update(doc(db, 'verifications/' + VERIF_ID), { statut });
    return lot.commit();
  };
  const db = agentSaisie();
  await assertSucceeds((() => {
    const l = writeBatch(db);
    l.set(doc(db, 'agents/agent-1'), fiche({ ...DETAIL, creeLe: serverTimestamp(), modifieLe: serverTimestamp() }));
    l.set(doc(db, 'verifications/' + VERIF_ID), verification());
    return l.commit();
  })());
  await assertSucceeds(ecrire(agentSaisie(), modifie('saisie1', { commune: 'Alunguli' }), 'brouillon'));
  await assertSucceeds(ecrire(chef(), modifie('admin1', { statut: 'validee' }), 'validee'));
  await assertSucceeds(ecrire(chef(), modifie('admin1', { ville: 'Kalima' }), 'validee'));
  await assertSucceeds(ecrire(agentSaisie(), modifie('saisie1', { statut: 'imprimee', carteImprimee: true }), 'imprimee'));
  await assertSucceeds(ecrire(chef(), modifie('admin1', { statut: 'perdue' }), 'perdue'));
  const c = chef();
  const l = writeBatch(c);
  l.update(doc(c, 'agents/agent-1'), remplacementValide({ carteImprimee: false, commune: 'Alunguli' }));
  l.update(doc(c, 'verifications/' + VERIF_ID), { statut: 'annulee' });
  l.set(doc(c, 'verifications/' + NOUVEAU_VERIF_ID), verification({
    verificationId: NOUVEAU_VERIF_ID, numeroCarte: 'UNIKI-2026-00002', statut: 'validee',
    dateDelivrance: '2027-01-05', dateExpiration: '2028-01-05',
  }));
  await assertSucceeds(l.commit());
});

test('adresse détaillée : remplacement d’une carte perdue avec une correction approuvée', async () => {
  await semer('utilisateurs/admin1', { nom: 'admin1', role: 'admin', actif: true });
  await semerCarte({ ...DETAIL, statut: 'perdue', carteImprimee: true });
  await semer('modifications/agent-1', corrigee({ commune: 'Alunguli' }));
  const chef = testEnv.authenticatedContext('admin1').firestore();
  const remplacer = (champs) => {
    const l = writeBatch(chef);
    l.update(doc(chef, 'agents/agent-1'), remplacementValide({
      carteImprimee: false, commune: 'Alunguli', grade: 'Chef de travaux', ...champs,
    }));
    l.update(doc(chef, 'verifications/' + VERIF_ID), { statut: 'annulee' });
    l.set(doc(chef, 'verifications/' + NOUVEAU_VERIF_ID), verification({
      verificationId: NOUVEAU_VERIF_ID, numeroCarte: 'UNIKI-2026-00002', statut: 'validee',
      grade: 'Chef de travaux', dateDelivrance: '2027-01-05', dateExpiration: '2028-01-05',
    }));
    l.delete(doc(chef, 'modifications/agent-1'));
    return l.commit();
  };
  await assertFails(remplacer({ dateDelivrance: '05/01/2027' }));
  await assertSucceeds(remplacer({}));
});
