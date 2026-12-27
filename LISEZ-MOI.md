# UNIKI — cartes de service avec code QR

Application des cartes de service de l’**Université de Kindu** : fiches des agents, production des cartes avec code QR, impression et vérification publique.

## État actuel

Le socle et le module **fiches des agents** sont en place :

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
- **journal** (administrateur) : consultation des 100 dernières actions, en ajout seul.

Les modules **carte et QR (impression)**, **vérification publique** et **changements de statut/impression** restent à construire.

### Statuts d’une carte

Cycle enregistré : `brouillon` → `validee` → `imprimee`, puis `suspendue`, `perdue` ou `annulee`. Le statut `expiree` est calculé à la consultation selon la date d’expiration. Seul l’administrateur valide, suspend, déclare perdue ou annule une carte ; l’agent de saisie peut passer une carte validée en imprimée et remettre en validée une fiche imprimée corrigée (réimpression obligatoire). Une fiche suspendue, perdue ou annulée n’est modifiable que par l’administrateur et ne peut pas être supprimée.

La durée de validité réglée par l’administrateur s’applique aux nouvelles cartes et n’est pas imprimée sur la carte ; la modifier ne change ni les cartes existantes ni les codes QR.

## Prérequis

- Node.js LTS avec npm (installé avec le paquet officiel nodejs.org) ;
- Java pour les émulateurs Firebase ;
- aucun compte Firebase n’est nécessaire pour développer avec les émulateurs.

La CLI Firebase est installée **localement dans le projet** (`firebase-tools` dans les dépendances de développement). Il n’est pas nécessaire de faire `npm install -g firebase-tools`, qui demande les droits administrateur.

## Installation

```bash
npm install
```

Le fichier `.env.development` contient la configuration fictive des émulateurs (`demo-uniki`). Aucun secret n’est nécessaire.

## Démarrage en local

Ouvrez trois terminaux dans le dossier du projet.

**Terminal 1 — émulateurs Firebase (Auth, Firestore, Storage, interface sur http://127.0.0.1:4000) :**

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

Copiez `.env.example` vers `.env.local`, passez `VITE_USE_EMULATORS=false` et renseignez les valeurs de l’application web Firebase. Le fichier `.env.local` et le fichier `.env.production` sont ignorés par Git.

La configuration web Firebase n’est pas un secret, mais les **clés de compte de service**, mots de passe, jetons et données réelles ne doivent jamais être déposés dans Git.

## Tests et vérifications

```bash
npm test            # tests unitaires (node --test)
npm run build       # vérifie la compilation de production et la PWA
npm run preview     # sert le dossier dist compilé
npm run test:rules  # tests des règles Firestore et Storage sur les émulateurs
```

`npm run test:rules` démarre seul les émulateurs Auth, Firestore et Storage, exécute les tests puis les arrête. Il vérifie notamment : accès anonyme refusé, lecture d’une seule fiche publique, création et modification des fiches, champs immuables, transitions de statut selon le rôle, absence de fuite de l’adresse et de la date de naissance, journal en ajout seul, réglages réservés à l’administrateur, compteur de numéros et verrous de matricule, contrôle des images dans Storage.

Pour un essai manuel, les émulateurs et l’application démarrent avec `npm run emulators`, `npm run emulators:seed` et `npm run dev`. Les données des émulateurs sont fictives et repartent de zéro à chaque redémarrage (sauf export configuré) ; relancez `npm run emulators:seed` après chaque démarrage.

## Règles du projet

- Répondre en français simplement ; travailler par étapes validées.
- Données fictives uniquement pour les essais, avec la mention **SPÉCIMEN**.
- Ne jamais déposer dans Git : données ou photos d’agents, mots de passe, clés de compte de service, signature ou sceau non autorisés.
- Tester les règles de sécurité avec les émulateurs avant tout déploiement.

Références : [cahier des charges](docs/cahier-des-charges.md), [maquette de la carte](docs/maquette-carte-officiel.png), [prompts de travail](docs/prompts.md).
