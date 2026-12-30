# UNIKI Agent : base de données des agents de l’Université de Kindu
Elle sert aussi à sortir leurs cartes de service avec code QR.
Projet validé par le Conseil de l'Université, proposé par le service numérique.
Référence : docs/cahier-des-charges.md, docs/maquette-carte-officiel.png, docs/prompts.md.

## Règles de travail
- Répondre en français, simplement. Proposer un plan et attendre la validation.
- Ne jamais déposer dans Git : données ou photos d'agents, mots de passe, clés de compte de service.
- Données fictives uniquement pour les essais (mention SPÉCIMEN).
- Tester les règles de sécurité avec les émulateurs avant tout déploiement.

## Technique
- PWA (Vite), Firebase Auth, Firestore, Hosting. Forfait gratuit : les photos sont dans Firestore (`photosPubliques`, `photosOriginales`), pas de Storage.
- Connexion : nom d'utilisateur converti en `<nom>@uniki.local` (src/model.js). Comptes et rôles (`admin` ou `saisie`) gérés par l’écran Utilisateurs : `utilisateurs/{uid}` prime sur le custom claim `role` (scripts/set-role.mjs, pour le premier administrateur). Inscription autorisée côté Firebase : un compte sans rôle n’a aucun accès. Mot de passe oublié : réinitialisation par l'administrateur.
- Impression : Evolis Primacy, CR80 85,6 × 54 mm, recto puis verso (deux travaux d'impression), agent par agent (public/carte.html).

## Données
- `agents/{id}` (privé) : nom, dateNaissance, adresse, avenue, numero, quartier, commune, ville, fonction, grade, service, categorie, matricule, numeroCarte, anneeEngagement, emailPro, consentementEmail, dateDelivrance, dateExpiration, verificationId.
- `verifications/{verificationId}` (public, lecture par identifiant seulement) : agentId, photoUrl, nom, matricule, fonction, grade, service, categorie, numeroCarte, anneeAcademique, anneeEngagement, emailPro (si accord), dateDelivrance, dateExpiration, statut, nomRecteur. JAMAIS adresse ni date de naissance.
- Adresse : les cinq cases sont facultatives dans la base (fiches anciennes et versions antérieures). `adresse` est la ligne de la carte (avenue, numéro, quartier), composée par `adresseCarte` (src/model.js) ; les cases ne valent que si elles redonnent cette ligne (`adresseDetaillee`). Jamais dans `verifications`, la recherche ni le journal.
- `reglages/general` : dureeValidite, afficherAnnee, nomRecteur, adresses, siteWeb, adresseVerification, sansExpiration, services (liste proposée dans la fiche, saisie libre possible).
- `recherche/{empreinte du matricule ou du nom complet, avec un rang pour les homonymes}` (lecture publique par clé exacte, sans liste) : agentId, verificationId. Cartes validées ou imprimées seulement.
- `modifications/{agentId}` (privé) : correction en attente d'une carte déjà imprimée ; approuvée par l'administrateur, appliquée à la confirmation de l'impression.
- `signature/recteur` (privé) : images de la signature et du sceau.
- `journal/{id}` : acteur, action, agentId, date, detail. Ajout seulement.
- `preinscriptions/{empreinte du matricule}` (privé, personnel) : fiche remplie par l'agent sans compte (`/ma-fiche`), avec jeton du code QR (`/p/<jeton>`), cleNom, code d'accès utilisé, envoyeLe. Écriture publique seulement avec le bon code ; effacée après l'enregistrement de la fiche d'agent. Photo dans `photosPreinscription/{même id}`.
- `marques/{clé}` (lecture publique par clé exacte, sans liste) : repères des doublons, clé = empreinte du matricule ou du nom et de la date de naissance, contenu = identifiant de la pré-inscription.
- `reglages/preinscription` (personnel en lecture, administrateur en écriture) : ouverte, code. `acces/{code}` et `acces/{code}/libres/{clé}` ne contiennent rien : leur lecture dit si le code est bon et si le matricule est absent de la base.
- La clé du nom est calculée dans `cleNomNaissance` (src/model.js) et dans `cleNomDe` (firestore.rules) : modifier les deux ensemble.
- Chaque réimpression du recto crée un nouveau code QR ; la page publique doit refléter la fiche (voir `firestore.rules`).

## À confirmer avant impression réelle
- Adresse définitive du code QR (ex. carte.univ-kindu.ac.cd).
- Année académique sur la carte, mode de signature du Recteur.
