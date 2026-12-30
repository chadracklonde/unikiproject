export function loginEmail(username) {
  const u = username.trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,30}$/.test(u)) throw new Error('Nom d’utilisateur invalide');
  return `${u}@uniki.local`;
}

export const MOT_DE_PASSE_MIN = 10;

// La fiche utilisateur prime sur l'ancien rôle du compte (miroir des règles).
export function roleEffectif(fiche, ancienRole) {
  const role = fiche ? (fiche.actif === true ? fiche.role : '') : ancienRole;
  return ROLES.includes(role) ? role : '';
}

export function validerUtilisateur({ nom = '', motDePasse = '', role = '' }) {
  const valeurs = { nom: nom.trim().toLowerCase(), motDePasse, role };
  const erreurs = {};
  if (!/^[a-z0-9._-]{3,30}$/.test(valeurs.nom)) {
    erreurs.nom = 'De 3 à 30 caractères : lettres sans accent, chiffres, point ou tiret, sans espace.';
  }
  if (motDePasse.length < MOT_DE_PASSE_MIN) {
    erreurs.motDePasse = `Au moins ${MOT_DE_PASSE_MIN} caractères.`;
  }
  if (!ROLES.includes(role)) erreurs.role = 'Choisissez un rôle.';
  return { valide: Object.keys(erreurs).length === 0, erreurs, valeurs };
}

// Identifiant aléatoire placé dans le code QR (jamais le matricule)
export const newVerificationId = () => crypto.randomUUID().replaceAll('-', '');

export const verificationUrl = (base, id) => `${String(base || '').replace(/\/+$/, '')}/v/${id}`;

// Numéro de carte séquentiel : « UNIKI-2026-00001 ».
export function formaterNumeroCarte(valeur, annee) {
  return `UNIKI-${annee}-${String(valeur).padStart(5, '0')}`;
}

export const ROLES = ['admin', 'saisie'];

export function roleLabel(role) {
  if (role === 'admin') return 'Administrateur';
  if (role === 'saisie') return 'Agent de saisie';
  return '';
}

export const CONTACTS = {
  whatsapp: '+243814479335',
  telephones: ['+243814479335', '+243818270427'],
  email: 'info@univ-kindu.ac.cd',
};

export function lienWhatsApp(message = '') {
  const numero = CONTACTS.whatsapp.replace(/[^0-9]/g, '');
  const texte = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${numero}${texte}`;
}

export function lienAppel(numero) {
  return `tel:${String(numero).replace(/[^0-9+]/g, '')}`;
}

/* ------------------------------------------------------------------ */
/* Statuts et catégories                                               */
/* ------------------------------------------------------------------ */

// Cycle de vie : brouillon → validée → imprimée, puis suspendue / perdue / annulée.
// « expirée » est calculé à la consultation, jamais enregistré comme statut.
export const STATUTS = ['brouillon', 'validee', 'imprimee', 'suspendue', 'perdue', 'annulee'];
export const STATUTS_MODIFIABLES = ['brouillon', 'validee', 'imprimee'];
export const STATUTS_IMPRIMABLES = ['validee', 'imprimee'];

// Transitions réservées à l'administrateur (miroir des règles Firestore).
export const TRANSITIONS_ADMIN = {
  brouillon: ['validee', 'annulee'],
  validee: ['suspendue', 'perdue', 'annulee'],
  imprimee: ['suspendue', 'perdue', 'annulee'],
  suspendue: ['validee', 'annulee'],
  perdue: ['annulee'],
  annulee: [],
};

export function transitionAdminAutorisee(ancien, nouveau) {
  return (TRANSITIONS_ADMIN[ancien] || []).includes(nouveau);
}

export const STATUT_LABELS = {
  brouillon: 'Brouillon',
  validee: 'Validée',
  imprimee: 'Imprimée',
  suspendue: 'Suspendue',
  perdue: 'Perdue',
  annulee: 'Annulée',
  expiree: 'Expirée',
  valide: 'Valide',
  inconnue: 'Inconnue',
};

export function statutLabel(statut) {
  return STATUT_LABELS[statut] || statut || STATUT_LABELS.inconnue;
}

export const CATEGORIES = ['academique', 'scientifique', 'administratif'];

export const CATEGORIE_LABELS = {
  academique: 'Académique',
  scientifique: 'Scientifique',
  administratif: 'Administratif',
};

// statut enregistré : 'brouillon' | 'validee' | 'imprimee' | 'suspendue' | 'perdue' | 'annulee'
// (l'ancien statut 'valide' reste accepté) ; dateExpiration : 'AAAA-MM-JJ'
export function cardState({ statut, dateExpiration }, now = new Date()) {
  if (statut === 'valide' || statut === 'validee' || statut === 'imprimee') {
    if (dateExpiration === '') return 'valide'; // carte sans date d'expiration
    const end = new Date(`${dateExpiration}T23:59:59+02:00`); // heure de Kindu
    if (Number.isNaN(end.getTime())) return 'inconnue';
    return now > end ? 'expiree' : 'valide';
  }
  if (statut === 'brouillon') return 'brouillon';
  if (statut === 'suspendue' || statut === 'perdue' || statut === 'annulee') return statut;
  return 'inconnue';
}

// Une carte n'est imprimable que si elle est validée ou imprimée et non expirée.
export function carteImprimable(fiche, now = new Date()) {
  return cardState(fiche, now) === 'valide';
}

const ETATS_PUBLICS = {
  valide: 'Valide',
  expiree: 'Expirée',
  brouillon: 'Non validée',
  suspendue: 'Suspendue',
  perdue: 'Perdue',
  annulee: 'Annulée',
  inconnue: 'Inconnue',
};

// Verdict affiché sur la page publique de vérification.
export function etatPublic(fiche, now = new Date()) {
  const etat = cardState(fiche, now);
  if (etat === 'valide') {
    return {
      etat,
      valide: true,
      titre: 'Carte authentique et valide',
      detail: 'Cette carte de service est reconnue par l’Université de Kindu.',
      libelleEtat: ETATS_PUBLICS.valide,
    };
  }
  let detail = 'Cette carte de service n’est pas valide.';
  if (etat === 'expiree') {
    detail = `Cette carte a expiré le ${formatDateCourte(fiche.dateExpiration)}.`;
  } else if (etat === 'brouillon') {
    detail = 'Cette carte n’a pas encore été validée par l’Université de Kindu.';
  } else if (etat === 'suspendue') {
    detail = 'Cette carte est suspendue : elle ne peut pas être utilisée.';
  } else if (etat === 'perdue') {
    detail = 'Cette carte a été déclarée perdue.';
  } else if (etat === 'annulee') {
    detail = 'Cette carte a été annulée.';
  }
  return {
    etat,
    valide: false,
    titre: 'Non valide',
    detail,
    libelleEtat: ETATS_PUBLICS[etat] || ETATS_PUBLICS.inconnue,
  };
}

// Action inscrite au journal lors d'un changement de statut par l'administrateur.
export function actionStatutAdmin(ancien, nouveau) {
  if (nouveau === 'validee') {
    return ancien === 'suspendue' ? 'reactivation_carte' : 'validation_carte';
  }
  if (nouveau === 'suspendue') return 'suspension_carte';
  if (nouveau === 'perdue') return 'carte_perdue';
  if (nouveau === 'annulee') return 'annulation_carte';
  return 'modification_fiche';
}

/* ------------------------------------------------------------------ */
/* Dates et noms                                                       */
/* ------------------------------------------------------------------ */

const nettoyer = (valeur) => String(valeur ?? '').replace(/\s+/g, ' ').trim();

export function dateIsoAujourdHui(now = new Date()) {
  const annee = now.getFullYear();
  const mois = String(now.getMonth() + 1).padStart(2, '0');
  const jour = String(now.getDate()).padStart(2, '0');
  return `${annee}-${mois}-${jour}`;
}

export function dateIsoValide(valeur) {
  if (typeof valeur !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valeur)) return false;
  const [annee, mois, jour] = valeur.split('-').map(Number);
  const date = new Date(Date.UTC(annee, mois - 1, jour));
  return (
    date.getUTCFullYear() === annee &&
    date.getUTCMonth() === mois - 1 &&
    date.getUTCDate() === jour
  );
}

// Ajoute des mois à une date 'AAAA-MM-JJ' en gardant le quantième si possible
// (31 janvier + 1 mois = 28 ou 29 février).
export function ajouterMois(dateIso, mois) {
  if (!dateIsoValide(dateIso)) throw new Error('Date invalide');
  const [annee, moisBase, jour] = dateIso.split('-').map(Number);
  const indexMois = moisBase - 1 + Number(mois);
  const anneeCible = annee + Math.floor(indexMois / 12);
  const moisCible = ((indexMois % 12) + 12) % 12;
  const dernierJour = new Date(Date.UTC(anneeCible, moisCible + 1, 0)).getUTCDate();
  const jourCible = Math.min(jour, dernierJour);
  return `${anneeCible}-${String(moisCible + 1).padStart(2, '0')}-${String(jourCible).padStart(2, '0')}`;
}

// Date courte pour la carte : « 1985-04-12 » → « 12/04/1985 ».
export function formatDateCourte(dateIso) {
  if (!dateIsoValide(dateIso)) return String(dateIso ?? '');
  const [annee, mois, jour] = dateIso.split('-');
  return `${jour}/${mois}/${annee}`;
}

// Année académique commençant en septembre : 2026-10-01 → « 2026-2027 ».
export function anneeAcademique(dateIso) {
  if (!dateIsoValide(dateIso)) return '';
  const [annee, mois] = dateIso.split('-').map(Number);
  return mois >= 9 ? `${annee}-${annee + 1}` : `${annee - 1}-${annee}`;
}

export function nomComplet({ nom = '', postnom = '', prenom = '' } = {}) {
  return [nom, postnom, prenom]
    .map((partie) => nettoyer(partie))
    .filter(Boolean)
    .join(' ');
}

export function normaliserMatricule(valeur) {
  return nettoyer(valeur).toUpperCase();
}

export function normaliserTexte(valeur) {
  return String(valeur ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

// Empreinte stable du matricule, utilisée comme identifiant du verrou d'unicité.
export async function matriculeKey(matricule) {
  const normalise = normaliserMatricule(matricule);
  const octets = new TextEncoder().encode(normalise);
  const empreinte = await crypto.subtle.digest('SHA-256', octets);
  return [...new Uint8Array(empreinte)].map((o) => o.toString(16).padStart(2, '0')).join('');
}

/* ------------------------------------------------------------------ */
/* Adresse personnelle                                                 */
/* ------------------------------------------------------------------ */

// Cases saisies. « adresse » reste la ligne portée par la carte.
export const CHAMPS_ADRESSE = ['avenue', 'numero', 'quartier', 'commune', 'ville'];
export const VILLE_DEFAUT = 'Kindu';

// Type de voie ou de quartier déjà écrit par la personne : on ne le double pas.
const VOIE = /^(av|ave|avenue|bd|bld|blvd|boulevard|rue|route|chauss[ée]e|place|all[ée]e)(?!\p{L})/iu;
const QUARTIER = /^(q|qt|qtier|quartier)(?!\p{L})/iu;
const NUMERO = /^(?:num[ée]ro|n[°ºo]\.?)\s*(?=\d)/i;

export function adresseCarte({ avenue, numero, quartier } = {}) {
  const voie = nettoyer(avenue);
  const parcelle = nettoyer(numero).replace(NUMERO, '');
  const lieu = nettoyer(quartier);
  return [
    [voie && (VOIE.test(voie) ? voie : `Av. ${voie}`), parcelle && `n° ${parcelle}`].filter(Boolean).join(' '),
    lieu && (QUARTIER.test(lieu) ? lieu : `Q. ${lieu}`),
  ].filter(Boolean).join(', ');
}

// Vrai si les cases correspondent à la ligne enregistrée. Une version
// antérieure de l’application peut changer « adresse » sans toucher aux cases.
export function adresseDetaillee(fiche) {
  return Boolean(fiche?.avenue) && adresseCarte(fiche) === fiche.adresse;
}

/* ------------------------------------------------------------------ */
/* Validation de la fiche agent                                        */
/* ------------------------------------------------------------------ */

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validerFiche(brut = {}, { aujourdHui = dateIsoAujourdHui() } = {}) {
  const erreurs = {};
  const valeurs = {
    nom: nettoyer(brut.nom),
    postnom: nettoyer(brut.postnom),
    prenom: nettoyer(brut.prenom),
    dateNaissance: String(brut.dateNaissance ?? '').trim(),
    adresse: nettoyer(brut.adresse),
    ...Object.fromEntries(CHAMPS_ADRESSE.map((champ) => [champ, nettoyer(brut[champ])])),
    fonction: nettoyer(brut.fonction),
    grade: nettoyer(brut.grade),
    service: nettoyer(brut.service),
    categorie: String(brut.categorie ?? '').trim(),
    matricule: normaliserMatricule(brut.matricule),
    // Facultative : '' quand elle n'est pas connue.
    anneeEngagement:
      String(brut.anneeEngagement ?? '').trim() === '' ? '' : Number(brut.anneeEngagement),
    emailPro: nettoyer(brut.emailPro).toLowerCase(),
    consentementEmail: Boolean(brut.consentementEmail),
    consentementPhoto: Boolean(brut.consentementPhoto),
    consentementDonnees: Boolean(brut.consentementDonnees),
    dateDelivrance: String(brut.dateDelivrance ?? '').trim(),
  };

  if (valeurs.nom.length < 2 || valeurs.nom.length > 60) {
    erreurs.nom = 'Indiquez le nom (2 à 60 caractères).';
  }
  if (valeurs.postnom.length > 60) {
    erreurs.postnom = 'Le postnom ne doit pas dépasser 60 caractères.';
  }
  if (valeurs.prenom.length < 2 || valeurs.prenom.length > 60) {
    erreurs.prenom = 'Indiquez le prénom (2 à 60 caractères).';
  }
  if (!dateIsoValide(valeurs.dateNaissance)) {
    erreurs.dateNaissance = 'Indiquez une date de naissance valide.';
  } else if (valeurs.dateNaissance > aujourdHui) {
    erreurs.dateNaissance = 'La date de naissance ne peut pas être dans le futur.';
  } else if (valeurs.dateNaissance < '1900-01-01') {
    erreurs.dateNaissance = 'Vérifiez la date de naissance.';
  }
  // Fiche ancienne : « adresse » n’est fournie que si la fiche n’a pas encore les
  // cases. Elle est gardée tant qu’aucune case n’est remplie.
  const garderAncienne = Boolean(valeurs.adresse)
    && !valeurs.avenue && !valeurs.numero && !valeurs.quartier && !valeurs.commune
    && (!valeurs.ville || valeurs.ville === VILLE_DEFAUT);
  if (garderAncienne) {
    valeurs.ville = '';
    if (valeurs.adresse.length < 2 || valeurs.adresse.length > 200) {
      erreurs.adresse = 'Indiquez l’adresse (2 à 200 caractères).';
    }
  } else {
    for (const [champ, quoi, max] of [
      ['avenue', 'l’avenue', 80], ['quartier', 'le quartier', 60],
      ['commune', 'la commune', 60], ['ville', 'la ville', 60],
    ]) {
      if (valeurs[champ].length < 2 || valeurs[champ].length > max) {
        erreurs[champ] = `Indiquez ${quoi} (2 à ${max} caractères).`;
      }
    }
    if (valeurs.numero.length > 20) erreurs.numero = 'Le numéro ne doit pas dépasser 20 caractères.';
    valeurs.adresse = adresseCarte(valeurs);
  }
  if (valeurs.fonction.length < 2 || valeurs.fonction.length > 80) {
    erreurs.fonction = 'Indiquez la fonction (2 à 80 caractères).';
  }
  if (valeurs.grade.length < 2 || valeurs.grade.length > 80) {
    erreurs.grade = 'Indiquez le grade (2 à 80 caractères).';
  }
  if (valeurs.service.length < 2 || valeurs.service.length > 100) {
    erreurs.service = 'Indiquez le service d’affectation (2 à 100 caractères).';
  }
  if (!CATEGORIES.includes(valeurs.categorie)) {
    erreurs.categorie = 'Choisissez une catégorie.';
  }
  if (!/^[A-Z0-9][A-Z0-9._/ -]{1,29}$/.test(valeurs.matricule)) {
    erreurs.matricule =
      'Matricule invalide (2 à 30 caractères : lettres, chiffres, espace, point, tiret, barre oblique ou souligné).';
  }
  const anneeMax = Number(aujourdHui.slice(0, 4)) + 1;
  if (
    valeurs.anneeEngagement !== '' &&
    (!Number.isInteger(valeurs.anneeEngagement) ||
      valeurs.anneeEngagement < 1950 ||
      valeurs.anneeEngagement > anneeMax)
  ) {
    erreurs.anneeEngagement = `Indiquez une année d’engagement valide (1950 à ${anneeMax}).`;
  }
  if (valeurs.emailPro && (valeurs.emailPro.length > 120 || !EMAIL_REGEX.test(valeurs.emailPro))) {
    erreurs.emailPro = 'Adresse e-mail professionnelle invalide.';
  }
  if (valeurs.consentementEmail && !valeurs.emailPro) {
    erreurs.emailPro = 'Indiquez l’e-mail professionnel pour autoriser son affichage.';
  }
  if (!dateIsoValide(valeurs.dateDelivrance)) {
    erreurs.dateDelivrance = 'Indiquez une date de délivrance valide.';
  }
  if (!valeurs.consentementPhoto) {
    erreurs.consentementPhoto = 'Le consentement de l’agent pour sa photo est requis.';
  }
  if (!valeurs.consentementDonnees) {
    erreurs.consentementDonnees = 'Le consentement de l’agent pour ses données est requis.';
  }

  return { valide: Object.keys(erreurs).length === 0, erreurs, valeurs };
}

// Champs du formulaire et de la photo : ceux qu’une correction peut changer.
// Le libellé vide marque un champ technique, non montré à l’administrateur.
const LIBELLES_CHAMPS = {
  nom: 'Nom',
  postnom: 'Postnom',
  prenom: 'Prénom',
  dateNaissance: 'Date de naissance',
  adresse: 'Adresse sur la carte',
  avenue: 'Avenue',
  numero: 'Numéro de parcelle',
  quartier: 'Quartier',
  commune: 'Commune',
  ville: 'Ville',
  fonction: 'Fonction',
  grade: 'Grade',
  service: 'Service',
  categorie: 'Catégorie',
  matricule: 'Matricule',
  anneeEngagement: 'Année d’engagement',
  emailPro: 'E-mail professionnel',
  consentementEmail: 'Accord pour afficher l’e-mail',
  consentementPhoto: '',
  consentementDonnees: '',
  dateDelivrance: 'Date de délivrance',
  dateExpiration: 'Date d’expiration',
  anneeAcademique: 'Année académique',
  photoChemin: 'Photo',
  photoOriginalChemin: '',
};

export const CHAMPS_MODIFIABLES = Object.keys(LIBELLES_CHAMPS);

// Les photos sont rangées dans la base : ce document correspond au chemin.
export function refPhoto(chemin) {
  const publique = /^public\/([A-Za-z0-9_-]+)\.jpg$/.exec(chemin || '');
  if (publique) return { collection: 'photosPubliques', nom: publique[1] };
  const originale = /^originaux\/([A-Za-z0-9_-]+)\/([A-Za-z0-9]+)\.jpg$/.exec(chemin || '');
  if (originale) return { collection: 'photosOriginales', nom: `${originale[1]}-${originale[2]}` };
  return null;
}

// Fiche telle qu’elle sera une fois la modification en attente appliquée.
export function fusionner(agent, modification) {
  if (!modification) return agent;
  const fusion = { ...agent };
  for (const champ of CHAMPS_MODIFIABLES) {
    if (champ in modification) fusion[champ] = modification[champ];
  }
  // Adresse d’affichage, calculée à la lecture et jamais enregistrée.
  if ('photoUrl' in modification) fusion.photoUrl = modification.photoUrl;
  return fusion;
}

export function differences(agent, modification) {
  const apres = fusionner(agent, modification);
  // Une case d’adresse absente d’une fiche ancienne vaut une case vide.
  const valeur = (fiche, champ) => fiche[champ] ?? (CHAMPS_ADRESSE.includes(champ) ? '' : undefined);
  return CHAMPS_MODIFIABLES.filter(
    (champ) => LIBELLES_CHAMPS[champ] && valeur(agent, champ) !== valeur(apres, champ)
  ).map((champ) => ({
    champ,
    libelle: LIBELLES_CHAMPS[champ],
    avant: agent[champ],
    apres: apres[champ],
  }));
}

// '' = pas de date d'expiration. Sinon on garde la date déjà fixée, s'il y en a une.
export function expirationCarte(reglages, dateDelivrance, actuelle = '') {
  if (reglages?.sansExpiration) return '';
  const duree = Number.isInteger(reglages?.dureeValidite)
    ? reglages.dureeValidite
    : REGLAGES_DEFAUT.dureeValidite;
  return actuelle || ajouterMois(dateDelivrance, duree);
}

// Champs recopiés dans la fiche publique de vérification.
// JAMAIS l'adresse personnelle ni la date de naissance.
export function fichePublique(fiche, nomRecteur = '', agentId = '') {
  return {
    agentId,
    verificationId: fiche.verificationId,
    photoChemin: fiche.photoChemin || '',
    nom: nomComplet(fiche),
    matricule: fiche.matricule,
    fonction: fiche.fonction,
    grade: fiche.grade,
    service: fiche.service,
    categorie: fiche.categorie,
    numeroCarte: fiche.numeroCarte,
    anneeAcademique: fiche.anneeAcademique,
    anneeEngagement: fiche.anneeEngagement,
    emailPro: fiche.consentementEmail ? fiche.emailPro || '' : '',
    dateDelivrance: fiche.dateDelivrance,
    dateExpiration: fiche.dateExpiration,
    statut: fiche.statut,
    nomRecteur: nettoyer(nomRecteur),
  };
}

/* ------------------------------------------------------------------ */
/* Recherche publique                                                  */
/* ------------------------------------------------------------------ */

// Cartes que la recherche publique propose : validées ou déjà imprimées.
export function dansRecherche(agent) {
  return agent?.carteImprimee === true || agent?.statut === 'validee';
}

// Identifiant d'une entrée de recherche, par matricule entier ou par nom complet
// (mots dans n'importe quel ordre). La collection ne peut pas être listée par le
// public. Le rang distingue les homonymes.
export async function cleRecherche(type, valeur, rang = 0) {
  const texte = type === 'matricule'
    ? normaliserMatricule(valeur)
    : normaliserTexte(valeur).split(/[^a-z0-9]+/).filter(Boolean).sort().join(' ');
  if (!texte) return '';
  const empreinte = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${type}|${texte}|${rang}`));
  return [...new Uint8Array(empreinte)].map((o) => o.toString(16).padStart(2, '0')).join('');
}

/* ------------------------------------------------------------------ */
/* Réglages                                                            */
/* ------------------------------------------------------------------ */

export const REGLAGES_DEFAUT = {
  dureeValidite: 12,
  sansExpiration: false,
  services: [],
  afficherAnnee: true,
  nomRecteur: '',
  adresses:
    'Lwama 1 ; Lwama 2, route Lokando ; avenue Inga, commune de Kasuku (Kindu, Province du Maniema, RDC).',
  siteWeb: 'https://univ-kindu.ac.cd',
  adresseVerification: 'https://unikiagents.web.app',
};

// Signature et sceau du Recteur : « deux » images séparées ou « une » seule.
// Une chaîne vide signifie qu’aucune image n’est importée.
export const SIGNATURE_VIDE = { mode: 'deux', signature: '', sceau: '', combinee: '' };

// Images attendues par le choix en cours et pas encore importées.
export function imagesManquantes(signature) {
  const s = signature || SIGNATURE_VIDE;
  const attendues =
    s.mode === 'une'
      ? [['combinee', 'image signée et cachetée']]
      : [['signature', 'signature'], ['sceau', 'sceau']];
  return attendues.filter(([champ]) => !s[champ]).map(([, libelle]) => libelle);
}

function urlValide(valeur, { httpsSeulement = false } = {}) {
  try {
    const url = new URL(valeur);
    if (httpsSeulement) return url.protocol === 'https:';
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

// Un service par ligne ; sans doublon (majuscules ignorées), rangés.
function listeServices(brut = []) {
  const lignes = Array.isArray(brut) ? brut : String(brut).split('\n');
  const uniques = new Map();
  for (const nom of lignes.map(nettoyer).filter(Boolean)) {
    if (!uniques.has(nom.toLowerCase())) uniques.set(nom.toLowerCase(), nom);
  }
  return [...uniques.values()].sort((a, b) => a.localeCompare(b, 'fr'));
}

// Ajout d'un service à la liste (agents de saisie et administrateurs).
export function ajoutService(brut, existants = []) {
  const nom = nettoyer(brut);
  let erreur = '';
  if (nom.length < 2 || nom.length > 100) erreur = 'Indiquez un nom de 2 à 100 caractères.';
  else if (existants.some((s) => s.toLowerCase() === nom.toLowerCase())) erreur = 'Ce service est déjà dans la liste.';
  else if (existants.length >= 300) erreur = 'La liste contient déjà 300 services.';
  return { nom, erreur };
}

export function validerReglages(brut = {}) {
  const erreurs = {};
  const valeurs = {
    dureeValidite: Number.parseInt(String(brut.dureeValidite ?? '').trim(), 10),
    afficherAnnee: Boolean(brut.afficherAnnee),
    sansExpiration: Boolean(brut.sansExpiration),
    nomRecteur: nettoyer(brut.nomRecteur),
    services: listeServices(brut.services),
    adresses: String(brut.adresses ?? '').replace(/[ \t]+$/gm, '').trim(),
    siteWeb: nettoyer(brut.siteWeb),
    adresseVerification: nettoyer(brut.adresseVerification),
  };

  if (
    !Number.isInteger(valeurs.dureeValidite) ||
    valeurs.dureeValidite < 1 ||
    valeurs.dureeValidite > 120
  ) {
    erreurs.dureeValidite = 'Indiquez une durée entre 1 et 120 mois.';
  }
  if (valeurs.services.length > 300 || valeurs.services.some((s) => s.length < 2 || s.length > 100)) {
    erreurs.services = 'Chaque service compte de 2 à 100 caractères (300 services au plus).';
  }
  if (valeurs.nomRecteur.length > 120) {
    erreurs.nomRecteur = 'Le nom du Recteur ne doit pas dépasser 120 caractères.';
  }
  if (valeurs.adresses.length > 500) {
    erreurs.adresses = 'Les adresses ne doivent pas dépasser 500 caractères.';
  }
  if (!urlValide(valeurs.siteWeb, { httpsSeulement: false })) {
    erreurs.siteWeb = 'Indiquez une adresse web valide (https://…).';
  }
  if (valeurs.siteWeb.length > 200) {
    erreurs.siteWeb = 'L’adresse du site web est trop longue.';
  }
  if (!urlValide(valeurs.adresseVerification, { httpsSeulement: false })) {
    erreurs.adresseVerification =
      'Indiquez l’adresse de base du code QR, par exemple https://unikiagents.web.app.';
  }
  if (valeurs.adresseVerification.length > 200) {
    erreurs.adresseVerification = 'L’adresse de vérification est trop longue.';
  }

  return { valide: Object.keys(erreurs).length === 0, erreurs, valeurs };
}

/* ------------------------------------------------------------------ */
/* Pré-inscription par les agents                                      */
/* ------------------------------------------------------------------ */

// Mêmes contrôles que la fiche, sans ce que seul le guichet saisit.
export function validerPreinscription(brut = {}, options) {
  const { erreurs, valeurs } = validerFiche(
    { ...brut, dateDelivrance: '2000-01-01', consentementPhoto: true, consentementDonnees: true },
    options
  );
  delete valeurs.dateDelivrance;
  delete valeurs.consentementPhoto;
  delete valeurs.consentementDonnees;
  valeurs.consentement = Boolean(brut.consentement);
  if (!valeurs.consentement) erreurs.consentement = 'Cochez cette case pour envoyer votre fiche.';
  return { valide: Object.keys(erreurs).length === 0, erreurs, valeurs };
}

// Marque « même nom et même date de naissance ». Les règles Firestore refont ce
// calcul : toute modification ici doit y être reportée (fonction cleNomDe).
const SANS_ACCENT = [
  [/[ÀÂÄàâä]/g, 'A'], [/[Çç]/g, 'C'], [/[ÉÈÊËéèêë]/g, 'E'], [/[ÎÏîï]/g, 'I'],
  [/[ÔÖôö]/g, 'O'], [/[ÙÛÜùûü]/g, 'U'],
];

function simplifier(valeur) {
  const texte = SANS_ACCENT.reduce((t, [motif, lettre]) => t.replace(motif, lettre), String(valeur ?? ''));
  return texte.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export async function cleNomNaissance({ nom, postnom, prenom, dateNaissance }) {
  const texte = [simplifier(nom), simplifier(postnom), simplifier(prenom), dateNaissance].join('|');
  const empreinte = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texte));
  return [...new Uint8Array(empreinte)].map((o) => o.toString(16).padStart(2, '0')).join('');
}

export const normaliserCode = (code) => String(code ?? '').replace(/\s+/g, '').toUpperCase();
export const codeAccesValide = (code) => /^[A-Z0-9-]{8,20}$/.test(code);

// Sans les signes qui se confondent à la lecture (0/O, 1/I/L).
export function nouveauCode() {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const tirage = crypto.getRandomValues(new Uint8Array(8));
  const signes = [...tirage].map((n) => alphabet[n % alphabet.length]).join('');
  return `${signes.slice(0, 4)}-${signes.slice(4)}`;
}

// Jeton d’un code QR de pré-inscription, ou chaîne vide. L’adresse lue n’est
// jamais suivie.
export function jetonDepuisTexte(texte) {
  return /\/p\/([a-f0-9]{32})$/.exec(String(texte ?? '').trim())?.[1] || '';
}

// Nombre de signes à changer pour passer d’un texte à l’autre.
function distance(a, b) {
  let ligne = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const suivante = [i];
    for (let j = 1; j <= b.length; j += 1) {
      suivante[j] = Math.min(ligne[j] + 1, suivante[j - 1] + 1, ligne[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    ligne = suivante;
  }
  return ligne[b.length];
}

const motsDuNom = (p) => normaliserTexte(nomComplet(p)).split(/[^a-z0-9]+/).filter(Boolean).sort().join(' ');

// Fiches qui ressemblent à une pré-inscription, à vérifier par le guichet.
export function alertesDoublons(pre, agents = [], preinscriptions = []) {
  const nom = motsDuNom(pre);
  const matricule = normaliserMatricule(pre.matricule);
  const comparer = (source) => (autre) => {
    const ecart = distance(matricule, normaliserMatricule(autre.matricule));
    const motif =
      ecart === 0 ? 'même matricule'
      : distance(nom, motsDuNom(autre)) <= 2 ? 'nom proche'
      : ecart === 1 ? 'matricule proche'
      : '';
    return motif ? [{ source, motif, id: autre.id, nom: nomComplet(autre), matricule: autre.matricule }] : [];
  };
  return [
    ...agents.flatMap(comparer('agent')),
    ...preinscriptions.filter((p) => p.id !== pre.id).flatMap(comparer('preinscription')),
  ];
}
