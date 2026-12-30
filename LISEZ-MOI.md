# UNIKI Agent : base de données des agents

Base de données des agents de l’**Université de Kindu** : fiches des agents. Elle sert aussi à sortir leurs cartes de service : code QR, impression et vérification publique.

## État actuel

Le socle, le module **fiches des agents**, le module **carte, code QR et impression** et le module **vérification publique et remplacement** sont en place :

- application web installable (PWA) avec Vite ;
- connexion par nom d’utilisateur et mot de passe Firebase (`<nom>@uniki.local`) ;
- rôles `admin` et `saisie` par custom claims, inscription libre désactivée ;
- page d’accueil, navigation mobile et pages réservées aux rôles ;
- scripts d’attribution des rôles et de création des comptes de démonstration ;
- configuration des émulateurs Firebase ;
- **fiches des agents** : création, modification, recherche (insensible aux accents) et filtres par statut et catégorie ;
- photo prise dans l’application ou choisie dans un fichier, recadrage au format 35 × 45 mm sur fond blanc, sans retouche du visage ni détourage automatique ; original privé et copie publique séparés ;
- numéro de carte automatique et séquentiel (`UNIKI-AAAA-00001`), matricule unique protégé par transaction, dates de délivrance/expiration et année académique calculées ;
- fiche privée `agents/{id}` et fiche publique `verifications/{verificationId}` (sans adresse ni date de naissance), journal des actions et règles de sécurité testées ;
- **réglages** (administrateur) : durée de validité, affichage de l’année, nom du Recteur, adresses, site web et adresse de base du code QR ;
- **journal** (administrateur) : consultation des 100 dernières actions, en ajout seul ;
- **carte de service et code QR** : aperçu recto/verso au modèle « Officiel » (85,6 × 54 mm), code QR généré vers l’adresse publique de la carte, impression recto puis verso agent par agent, réimpression, page de test et historique des impressions ;
- **gestion des statuts** : validation, impression, suspension, déclaration de perte, annulation, réactivation et **remplacement** d’une carte perdue ;
- **vérification publique** (`/v/<identifiant>`) : page accessible sans compte, verdict vert ou rouge, informations publiques, contact en cas de perte et informations de l’Université.

### Statuts d’une carte

Cycle enregistré : `brouillon` → `validee` → `imprimee`, puis `suspendue`, `perdue` ou `annulee`. Le statut `expiree` est calculé à la consultation selon la date d’expiration. Seul l’administrateur valide, suspend, déclare perdue, annule ou réactive une carte. Une fiche suspendue, perdue ou annulée n’est modifiable que par l’administrateur, ne peut pas être supprimée ni imprimée.

**Corrections** : avant la première impression, une modification par la saisie remet la fiche en brouillon. Après, la carte en circulation reste valide ; la modification est gardée à part (`modifications/{agentId}`), approuvée par l’administrateur puis appliquée quand l’impression est confirmée.

**Réimpression** : chaque réimpression du recto crée un nouveau code QR ; l’ancien répond « Non valide » dès la confirmation.

La durée de validité réglée par l’administrateur s’applique aux nouvelles cartes et n’est pas imprimée sur la carte ; la modifier ne change ni les cartes existantes ni les codes QR.

### Carte, code QR et impression

- **Modèle « Officiel »** : recto avec bandeau bleu et filet jaune, logo, mentions de la République et du ministère, photo, numéro de carte, nom, date de naissance, fonction, grade, matricule, adresse, code QR et espace de signature « Le Recteur », année académique ; verso identique pour toutes les cartes (logo, devise « Travail, Qualité, Excellence », message aux autorités). La signature et le sceau du Recteur s’ajoutent sous le code QR dès qu’ils sont importés (voir ci-dessous).
- **Code QR** : contient uniquement l’adresse `https://unikiagents.web.app/v/<verificationId>` (base modifiable dans les réglages). L’identifiant change à chaque réimpression du recto.
- **Page carte** (`/agents/<id>/carte`, accessible depuis la fiche agent) : aperçu recto/verso, informations, impression du recto puis du verso avec consigne pour retourner la carte, historique des impressions et, pour l’administrateur, gestion du statut avec confirmation.
- **Impression** : depuis l’ordinateur relié à l’imprimante **Evolis Primacy** (pilote et logiciels de l’imprimante), format CR80 85,6 × 54 mm, marges « aucune », échelle 100 %, graphiques d’arrière-plan activés. Le navigateur ouvre la boîte d’impression ; l’application ne pilote pas l’imprimante directement. Chaque impression (recto, verso, réimpression) est enregistrée dans `agents/{id}/impressions` (qui, quand, quelle face) et dans le journal.
- **Page de test** (`/test-impression`, accessible au personnel) : carte fictive portant la mention **SPÉCIMEN** sur ses deux faces, sans aucune donnée réelle et sans écriture dans la base. La mention SPÉCIMEN apparaît aussi sur les cartes en mode émulateur ; en production réelle, les cartes des agents ne la portent jamais, seule la page de test l’affiche.

#### Signature et sceau du Recteur

L’administrateur les importe dans **Réglages**, bloc « Signature et sceau », après **accord écrit du Recteur** : « Deux images » (signature et sceau, superposés sur la carte) ou « Une seule image » (feuille signée et cachetée). Signez ou cachetez une feuille blanche bien éclairée, puis scannez-la ou photographiez-la (PNG ou JPEG) : le fond clair est effacé et les marges sont rognées. Un fond foncé est refusé.

- La carte imprime la signature et le nom du Recteur en vigueur au moment de l’impression ; à l’impression du recto, la page de vérification reprend ce nom.
- Les images sont gardées dans le document privé `signature/recteur`. Les comptes `admin` et `saisie` peuvent les lire, puisqu’ils impriment les cartes.
- Ne déposez jamais les vraies images dans Git. La page de test utilise de fausses images SPÉCIMEN.

Pour imprimer : ouvrez la fiche d’un agent validé, cliquez sur **Carte et impression**, puis **Imprimer le recto**. Retirez la carte, retournez-la, replacez-la dans le bac, puis cliquez sur **Imprimer le verso**. En cas de doute sur le format, commencez par la page **Test d’impression**.

### Vérification publique et remplacement

- **Page publique** (`/v/<identifiant>`) : lisible sans compte et sans être connecté, elle ne lit que la fiche publique correspondant à l’identifiant aléatoire du code QR (jamais l’adresse personnelle ni la date de naissance) et n’est pas indexée par les moteurs de recherche.
- **Verdict** : mention verte « Carte authentique et valide » uniquement si la carte est validée ou imprimée et non expirée ; sinon mention rouge « Non valide » avec le motif (expirée, suspendue, perdue, annulée, non validée ou inconnue). Le message demandant aux autorités civiles, militaires et policières d’assister le porteur n’apparaît que si la carte est valide.
- **Informations affichées** : photo, nom complet, matricule, fonction, grade, service, catégorie, numéro de carte, année académique, année d’engagement, dates de délivrance et d’expiration, état, e-mail professionnel (seulement avec l’accord de l’agent), nom du Recteur, date et heure de la vérification, adresses et site web de l’Université.
- **Contact perte** : bouton WhatsApp (+243814479335), deux boutons Appeler (+243814479335 et +243818270427) et l’e-mail info@univ-kindu.ac.cd.
- **Informations de l’Université** : les adresses et le site web sont recopiés dans le document public `infosPubliques/general` à chaque enregistrement des réglages ; en l’absence de ce document, les valeurs par défaut sont utilisées. Ce document est lisible par son chemin seulement, sans liste, et modifiable uniquement par l’administrateur.
- **Remplacement d’une carte perdue** : sur la page carte, l’administrateur peut remplacer une carte déclarée perdue. Une nouvelle carte est créée avec un nouveau numéro séquentiel, un nouvel identifiant de vérification, un nouveau code QR et des dates repartant du jour ; elle est prête à imprimer (statut « validée »). L’ancien code QR répond désormais « Non valide » (ancienne fiche publique passée en « annulée », conservée pour l’historique). L’ancien code QR n’est jamais réactivé.

## Prérequis

- Node.js LTS avec npm (installé avec le paquet officiel nodejs.org) ;
- Java 25 ou plus pour les émulateurs Firebase ;
- aucun compte Firebase n’est nécessaire pour développer avec les émulateurs.

La CLI Firebase est installée **localement dans le projet** (`firebase-tools` dans les dépendances de développement). Il n’est pas nécessaire de faire `npm install -g firebase-tools`, qui demande les droits administrateur.

## Installation

```bash
npm install
```

Le fichier `.env.development` contient la configuration fictive des émulateurs (`demo-uniki`). Aucun secret n’est nécessaire.

## Démarrage en local

Ouvrez trois terminaux dans le dossier du projet.

**Terminal 1 — émulateurs Firebase (Auth, Firestore, interface sur http://127.0.0.1:4000) :**

```bash
npm run emulators
```

**Terminal 2 — comptes de démonstration :**

```bash
npm run emulators:seed
```

Le script crée ou met à jour deux comptes fictifs, `admin` et `saisie`, avec un mot de passe généré à chaque exécution et affiché uniquement dans le terminal. Ce mot de passe n’est jamais enregistré dans le dépôt. Pour imposer le vôtre :

```bash
UNIKI_DEV_PASSWORD='choisissez-un-mot-de-passe' npm run emulators:seed
```

**Terminal 3 — application :**

```bash
npm run dev
```

Ouvrez http://localhost:5173 et connectez-vous avec `admin` ou `saisie` et le mot de passe affiché par le script.

### Essai depuis un téléphone

Le téléphone et l’ordinateur doivent être sur le même réseau Wi-Fi. Vite affiche l’adresse réseau (par exemple `http://192.168.1.20:5173`). Indiquez aux émulateurs l’adresse du Mac dans `.env.local` :

```bash
VITE_FIREBASE_EMULATOR_HOST=192.168.1.20
```

Puis relancez `npm run dev`. Les émulateurs doivent être accessibles depuis le téléphone (autorisez-les dans le pare-feu macOS si demandé).

## Comptes et rôles

- Les comptes sont créés uniquement par l’administrateur dans la console Firebase Authentication. L’inscription libre doit rester désactivée.
- Le nom d’utilisateur `jean.k` correspond au compte `jean.k@uniki.local`.
- Les rôles sont des custom claims : `admin` ou `saisie`. Ils ne sont jamais stockés dans un document modifiable par l’application.

En production, avec une clé de compte de service **gardée hors du dépôt** :

```bash
GOOGLE_APPLICATION_CREDENTIALS=/chemin/vers/cle.json node scripts/set-role.mjs jean.k saisie
```

Le script accepte uniquement `admin` ou `saisie`. La personne doit se reconnecter après un changement de rôle.

Pour un compte de test sur l’émulateur Auth :

```bash
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 node scripts/set-role.mjs jean.k admin
```

## Configuration Firebase réelle

Copiez `.env.example` vers `.env.production.local`, passez `VITE_USE_EMULATORS=false` et renseignez les valeurs de l’application web Firebase. Ces fichiers sont ignorés par Git. N’utilisez pas `.env.local` pour la production : le serveur de développement le lirait aussi.

La configuration web Firebase n’est pas un secret, mais les **clés de compte de service**, mots de passe, jetons et données réelles ne doivent jamais être déposés dans Git.

## Tests et vérifications

```bash
npm test            # tests unitaires (node --test)
npm run build       # vérifie la compilation de production et la PWA
npm run preview     # sert le dossier dist compilé
npm run test:rules  # tests des règles Firestore sur les émulateurs
```

`npm run test:rules` démarre seul les émulateurs Auth et Firestore, exécute les tests puis les arrête. Il vérifie notamment : accès anonyme refusé, lecture d’une seule fiche publique, création et modification des fiches, champs immuables, transitions de statut selon le rôle, absence de fuite de l’adresse et de la date de naissance, remplacement réservé à l’administrateur sur une carte perdue, journal en ajout seul, historique des impressions en ajout seul par le personnel, réglages réservés à l’administrateur, document public `infosPubliques/general` en lecture seule anonyme, compteur de numéros et verrous de matricule, contrôle des photos, sauvegarde et restauration.

`npm test` vérifie aussi le rendu du modèle « Officiel » (recto avec les champs de l’agent, verso identique pour tous, mention SPÉCIMEN, absence de l’année si l’option est désactivée) et le code QR généré.

Pour un essai manuel, les émulateurs et l’application démarrent avec `npm run emulators`, `npm run emulators:seed` et `npm run dev`. Les données des émulateurs sont fictives et repartent de zéro à chaque redémarrage (sauf export configuré) ; relancez `npm run emulators:seed` après chaque démarrage.

## Règles du projet

- Répondre en français simplement ; travailler par étapes validées.
- Données fictives uniquement pour les essais, avec la mention **SPÉCIMEN**.
- Ne jamais déposer dans Git : données ou photos d’agents, mots de passe, clés de compte de service, signature ou sceau non autorisés.
- Tester les règles de sécurité avec les émulateurs avant tout déploiement.

Mise en ligne : [guide](docs/mise-en-ligne.md). Utilisation : [manuel du service numérique](docs/manuel-service-numerique.md).

Références : [cahier des charges](docs/cahier-des-charges.md), [maquette de la carte](docs/maquette-carte-officiel.png), [prompts de travail](docs/prompts.md).
