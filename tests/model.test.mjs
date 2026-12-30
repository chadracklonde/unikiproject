import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CONTACTS,
  ROLES,
  STATUTS_IMPRIMABLES,
  TRANSITIONS_ADMIN,
  actionStatutAdmin,
  ajouterMois,
  anneeAcademique,
  cardState,
  carteImprimable,
  dateIsoAujourdHui,
  dateIsoValide,
  etatPublic,
  differences,
  REGLAGES_DEFAUT,
  fusionner,
  fichePublique,
  formatDateCourte,
  formaterNumeroCarte,
  lienAppel,
  lienWhatsApp,
  loginEmail,
  matriculeKey,
  nomComplet,
  normaliserMatricule,
  normaliserTexte,
  roleLabel,
  statutLabel,
  transitionAdminAutorisee,
  validerFiche,
  validerReglages,
  verificationUrl
} from '../src/model.js';

test('connexion', () => {
  assert.equal(loginEmail(' Jean.K '), 'jean.k@uniki.local');
  assert.throws(() => loginEmail('a b'));
});

test('état de la carte', () => {
  const now = new Date('2027-01-10T12:00:00Z');
  assert.equal(cardState({ statut: 'valide', dateExpiration: '2027-09-30' }, now), 'valide');
  assert.equal(cardState({ statut: 'validee', dateExpiration: '2027-09-30' }, now), 'valide');
  assert.equal(cardState({ statut: 'imprimee', dateExpiration: '2027-09-30' }, now), 'valide');
  assert.equal(cardState({ statut: 'validee', dateExpiration: '2026-12-31' }, now), 'expiree');
  assert.equal(cardState({ statut: 'imprimee', dateExpiration: '2026-12-31' }, now), 'expiree');
  assert.equal(cardState({ statut: 'brouillon', dateExpiration: '2027-09-30' }, now), 'brouillon');
  assert.equal(cardState({ statut: 'perdue', dateExpiration: '2027-09-30' }, now), 'perdue');
  assert.equal(cardState({ statut: 'suspendue', dateExpiration: '2027-09-30' }, now), 'suspendue');
  assert.equal(cardState({ statut: 'annulee', dateExpiration: '2027-09-30' }, now), 'annulee');
  assert.equal(cardState({ statut: 'valide' }, now), 'inconnue');
  assert.equal(cardState({}, now), 'inconnue');
});

test('libellés et rôles', () => {
  assert.deepEqual(ROLES, ['admin', 'saisie']);
  assert.equal(roleLabel('admin'), 'Administrateur');
  assert.equal(roleLabel('saisie'), 'Agent de saisie');
  assert.equal(roleLabel('autre'), '');
  assert.equal(statutLabel('brouillon'), 'Brouillon');
  assert.equal(statutLabel('validee'), 'Validée');
  assert.equal(statutLabel('imprimee'), 'Imprimée');
  assert.equal(statutLabel('expiree'), 'Expirée');
  assert.equal(statutLabel('inconnu'), 'inconnu');
});

test('adresse du QR', () => {
  assert.equal(verificationUrl('https://x.cd/', 'ab'), 'https://x.cd/v/ab');
  assert.equal(verificationUrl('https://x.cd', 'ab'), 'https://x.cd/v/ab');
});

test('numéro de carte séquentiel', () => {
  assert.equal(formaterNumeroCarte(1, '2026'), 'UNIKI-2026-00001');
  assert.equal(formaterNumeroCarte(42, '2027'), 'UNIKI-2027-00042');
  assert.equal(formaterNumeroCarte(123456, '2028'), 'UNIKI-2028-123456');
});

test('verdict public de la carte', () => {
  const now = new Date('2027-01-10T12:00:00Z');
  const fiche = (extra = {}) => ({ statut: 'imprimee', dateExpiration: '2027-09-30', ...extra });

  const valide = etatPublic(fiche(), now);
  assert.equal(valide.valide, true);
  assert.equal(valide.etat, 'valide');
  assert.equal(valide.titre, 'Carte authentique et valide');
  assert.equal(valide.libelleEtat, 'Valide');

  const expiree = etatPublic(fiche({ dateExpiration: '2026-12-31' }), now);
  assert.equal(expiree.valide, false);
  assert.equal(expiree.titre, 'Non valide');
  assert.equal(expiree.libelleEtat, 'Expirée');
  assert.match(expiree.detail, /31\/12\/2026/);

  for (const [statut, libelle] of [
    ['brouillon', 'Non validée'],
    ['suspendue', 'Suspendue'],
    ['perdue', 'Perdue'],
    ['annulee', 'Annulée']
  ]) {
    const resultat = etatPublic(fiche({ statut }), now);
    assert.equal(resultat.valide, false, statut);
    assert.equal(resultat.titre, 'Non valide', statut);
    assert.equal(resultat.libelleEtat, libelle, statut);
  }
});

test('contacts et liens de la page publique', () => {
  assert.deepEqual(CONTACTS, {
    whatsapp: '+243814479335',
    telephones: ['+243814479335', '+243818270427'],
    email: 'info@univ-kindu.ac.cd'
  });
  assert.equal(lienWhatsApp(), 'https://wa.me/243814479335');
  assert.equal(
    lienWhatsApp('Carte n° UNIKI-2026-00001 perdue'),
    'https://wa.me/243814479335?text=Carte%20n%C2%B0%20UNIKI-2026-00001%20perdue'
  );
  assert.equal(lienAppel('+243814479335'), 'tel:+243814479335');
  assert.equal(lienAppel('+243818270427'), 'tel:+243818270427');
});

test('carte imprimable et transitions d’administration', () => {
  const now = new Date('2027-01-10T12:00:00Z');
  assert.deepEqual(STATUTS_IMPRIMABLES, ['validee', 'imprimee']);
  assert.equal(carteImprimable({ statut: 'validee', dateExpiration: '2027-09-30' }, now), true);
  assert.equal(carteImprimable({ statut: 'imprimee', dateExpiration: '2027-09-30' }, now), true);
  assert.equal(carteImprimable({ statut: 'validee', dateExpiration: '2026-12-31' }, now), false);
  assert.equal(carteImprimable({ statut: 'brouillon', dateExpiration: '2027-09-30' }, now), false);
  assert.equal(carteImprimable({ statut: 'suspendue', dateExpiration: '2027-09-30' }, now), false);
  assert.equal(carteImprimable({ statut: 'imprimee', dateExpiration: '2027-09-30' }, new Date('2027-10-01T00:00:00+02:00')), false);

  assert.equal(transitionAdminAutorisee('brouillon', 'validee'), true);
  assert.equal(transitionAdminAutorisee('brouillon', 'suspendue'), false);
  assert.equal(transitionAdminAutorisee('suspendue', 'validee'), true);
  assert.equal(transitionAdminAutorisee('perdue', 'validee'), false);
  assert.equal(transitionAdminAutorisee('perdue', 'annulee'), true);
  assert.equal(transitionAdminAutorisee('annulee', 'validee'), false);
  assert.deepEqual(TRANSITIONS_ADMIN.annulee, []);

  assert.equal(actionStatutAdmin('brouillon', 'validee'), 'validation_carte');
  assert.equal(actionStatutAdmin('suspendue', 'validee'), 'reactivation_carte');
  assert.equal(actionStatutAdmin('validee', 'suspendue'), 'suspension_carte');
  assert.equal(actionStatutAdmin('imprimee', 'perdue'), 'carte_perdue');
  assert.equal(actionStatutAdmin('perdue', 'annulee'), 'annulation_carte');
});

test('dates : format court pour la carte', () => {
  assert.equal(formatDateCourte('1985-04-12'), '12/04/1985');
  assert.equal(formatDateCourte('2026-12-27'), '27/12/2026');
  assert.equal(formatDateCourte('invalide'), 'invalide');
  assert.equal(formatDateCourte(''), '');
});

test('dates : validation et ajout de mois', () => {
  assert.equal(dateIsoValide('2026-12-27'), true);
  assert.equal(dateIsoValide('2026-02-29'), false);
  assert.equal(dateIsoValide('2024-02-29'), true);
  assert.equal(dateIsoValide('27/12/2026'), false);
  assert.equal(dateIsoValide(''), false);

  assert.equal(ajouterMois('2026-12-27', 12), '2027-12-27');
  assert.equal(ajouterMois('2026-01-31', 1), '2026-02-28');
  assert.equal(ajouterMois('2024-01-31', 1), '2024-02-29');
  assert.equal(ajouterMois('2026-11-30', 3), '2027-02-28');
  assert.equal(dateIsoAujourdHui(new Date(2026, 11, 27, 10, 0, 0)), '2026-12-27');
});

test('année académique', () => {
  assert.equal(anneeAcademique('2026-09-01'), '2026-2027');
  assert.equal(anneeAcademique('2026-12-27'), '2026-2027');
  assert.equal(anneeAcademique('2027-01-15'), '2026-2027');
  assert.equal(anneeAcademique('2027-08-31'), '2026-2027');
  assert.equal(anneeAcademique('2027-09-01'), '2027-2028');
  assert.equal(anneeAcademique('invalide'), '');
});

test('nom complet et normalisation', () => {
  assert.equal(nomComplet({ nom: ' KASONGO ', postnom: '', prenom: 'Jean  Paul' }), 'KASONGO Jean Paul');
  assert.equal(nomComplet({ nom: 'KASONGO', postnom: 'MUKENDI', prenom: 'Jean' }), 'KASONGO MUKENDI Jean');
  assert.equal(normaliserMatricule(' mat-001 '), 'MAT-001');
  assert.equal(normaliserTexte('KASONGO Éléonore'), 'kasongo eleonore');
});

test('empreinte de matricule stable', async () => {
  const a = await matriculeKey(' mat-001 ');
  const b = await matriculeKey('MAT-001');
  const c = await matriculeKey('MAT-002');
  assert.equal(a, b);
  assert.notEqual(a, c);
  assert.match(a, /^[0-9a-f]{64}$/);
});

const FICHE_BRUTE = {
  nom: 'KASONGO',
  postnom: 'MUKENDI',
  prenom: 'Jean',
  dateNaissance: '1985-04-12',
  adresse: '12, avenue du Marché, Kindu',
  fonction: 'Professeur',
  grade: 'Professeur ordinaire',
  service: 'Faculté des sciences',
  categorie: 'academique',
  matricule: ' mat-001 ',
  anneeEngagement: '2010',
  emailPro: 'Jean.Kasongo@univ-kindu.ac.cd',
  consentementEmail: true,
  consentementPhoto: true,
  consentementDonnees: true,
  dateDelivrance: '2026-12-27'
};

test('validation de la fiche : cas valide et nettoyage', () => {
  const resultat = validerFiche(FICHE_BRUTE, { aujourdHui: '2026-12-27' });
  assert.equal(resultat.valide, true);
  assert.deepEqual(resultat.erreurs, {});
  assert.equal(resultat.valeurs.matricule, 'MAT-001');
  assert.equal(resultat.valeurs.emailPro, 'jean.kasongo@univ-kindu.ac.cd');
  assert.equal(resultat.valeurs.anneeEngagement, 2010);
  assert.equal(resultat.valeurs.consentementEmail, true);
});

test('validation de la fiche : erreurs usuelles', () => {
  const vide = validerFiche({}, { aujourdHui: '2026-12-27' });
  assert.equal(vide.valide, false);
  for (const champ of [
    'nom',
    'prenom',
    'dateNaissance',
    'avenue',
    'quartier',
    'commune',
    'ville',
    'fonction',
    'grade',
    'service',
    'categorie',
    'matricule',
    'dateDelivrance',
    'consentementPhoto',
    'consentementDonnees'
  ]) {
    assert.ok(vide.erreurs[champ], `erreur attendue pour ${champ}`);
  }

  const futur = validerFiche({ ...FICHE_BRUTE, dateNaissance: '2027-01-01' }, { aujourdHui: '2026-12-27' });
  assert.ok(futur.erreurs.dateNaissance);

  const emailSansAccord = validerFiche({ ...FICHE_BRUTE, emailPro: 'pas-un-email' });
  assert.ok(emailSansAccord.erreurs.emailPro);

  const accordSansEmail = validerFiche({ ...FICHE_BRUTE, emailPro: '', consentementEmail: true });
  assert.ok(accordSansEmail.erreurs.emailPro);

  const sansAccord = validerFiche({ ...FICHE_BRUTE, emailPro: '', consentementEmail: false });
  assert.equal(sansAccord.valide, true);

  const matriculeInvalide = validerFiche({ ...FICHE_BRUTE, matricule: 'M' });
  assert.ok(matriculeInvalide.erreurs.matricule);

  const anneeInvalide = validerFiche({ ...FICHE_BRUTE, anneeEngagement: '1940' });
  assert.ok(anneeInvalide.erreurs.anneeEngagement);
});

test('fiche publique : jamais l’adresse ni la date de naissance', () => {
  const fiche = {
    ...FICHE_BRUTE,
    verificationId: 'abcd',
    numeroCarte: 'UNIKI-2026-00001',
    anneeAcademique: '2026-2027',
    statut: 'brouillon',
    photoChemin: 'public/a-1.jpg',
    dateExpiration: '2027-12-27',
    consentementEmail: true,
    emailPro: 'jean.kasongo@univ-kindu.ac.cd'
  };
  const publique = fichePublique(fiche, ' Prof. Mushagalusa ');
  assert.equal(publique.nom, 'KASONGO MUKENDI Jean');
  assert.equal(publique.emailPro, 'jean.kasongo@univ-kindu.ac.cd');
  assert.equal(publique.nomRecteur, 'Prof. Mushagalusa');
  assert.equal('adresse' in publique, false);
  assert.equal('dateNaissance' in publique, false);
  assert.equal('matricule' in publique, true);

  const sansAccord = fichePublique({ ...fiche, consentementEmail: false }, '');
  assert.equal(sansAccord.emailPro, '');
  assert.equal('adresse' in sansAccord, false);
});

test('validation des réglages', () => {
  const valides = validerReglages({
    dureeValidite: '24',
    afficherAnnee: true,
    nomRecteur: 'Prof. Mushagalusa',
    adresses: 'Lwama 1 ; avenue Inga',
    siteWeb: 'https://univ-kindu.ac.cd',
    adresseVerification: 'https://unikicartes.web.app'
  });
  assert.equal(valides.valide, true);
  assert.equal(valides.valeurs.dureeValidite, 24);

  const invalides = validerReglages({
    dureeValidite: '0',
    siteWeb: 'javascript:alert(1)',
    adresseVerification: 'pas une adresse'
  });
  assert.equal(invalides.valide, false);
  assert.ok(invalides.erreurs.dureeValidite);
  assert.ok(invalides.erreurs.siteWeb);
  assert.ok(invalides.erreurs.adresseVerification);
  assert.equal(validerReglages({ ...valides.valeurs, dureeValidite: 121 }).valide, false);
});

const agentModele = {
  nom: 'KASONGO', postnom: '', prenom: 'Jean', grade: 'Assistant', fonction: 'Enseignant',
  adresse: 'Adresse fictive', dateNaissance: '1985-04-12', matricule: 'M-1', photoChemin: 'public/a-1.jpg',
  numeroCarte: 'UNIKI-2026-00001', statut: 'imprimee', verificationId: 'v1', consentementEmail: false, emailPro: '',
};

test('modification en attente : fusion sans toucher au numéro, au statut ni au code', () => {
  const fusion = fusionner(agentModele, {
    grade: 'Chef de travaux', numeroCarte: 'X', statut: 'brouillon', verificationId: 'v2', approuvee: true,
  });
  assert.equal(fusion.grade, 'Chef de travaux');
  assert.equal(fusion.numeroCarte, 'UNIKI-2026-00001');
  assert.equal(fusion.statut, 'imprimee');
  assert.equal(fusion.verificationId, 'v1');
  assert.equal('approuvee' in fusion, false);
  assert.equal(fusionner(agentModele, null), agentModele);
});

test('modification en attente : liste des différences', () => {
  assert.deepEqual(differences(agentModele, { ...agentModele, grade: 'Chef de travaux' }), [
    { champ: 'grade', libelle: 'Grade', avant: 'Assistant', apres: 'Chef de travaux' },
  ]);
});

test('fiche publique : identifiant de la fiche, sans donnée privée', () => {
  const publique = fichePublique(agentModele, '', 'agent-1');
  assert.equal(publique.agentId, 'agent-1');
  assert.equal('adresse' in publique, false);
  assert.equal('dateNaissance' in publique, false);
});

test('adresse du code QR par défaut : le site de l’Université sur Firebase', () => {
  assert.equal(REGLAGES_DEFAUT.adresseVerification, 'https://unikiagents.web.app');
});
