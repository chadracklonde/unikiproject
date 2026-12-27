# Mise en ligne de UNIKI

Guide pour le service numérique. **Rien n'est encore en ligne.** Ne déployez qu'après accord explicite de l'Université.

Identifiant du projet Firebase choisi : **`unikiagents`** (adresse `https://unikiagents.web.app`). S'il n'est pas disponible à la création, prévenez avant de continuer : l'adresse est aussi dans l'application.

## Avant de commencer

- [ ] Adresse définitive du code QR confirmée (par exemple `carte.univ-kindu.ac.cd`). Elle est imprimée sur chaque carte : la changer ensuite oblige à réimprimer.
- [ ] Nom du Recteur, mode de signature et accord écrit du Recteur.
- [ ] Année académique sur la carte : oui ou non.
- [ ] Une personne responsable du projet et une remplaçante, avec un compte Google de l'Université.
- [ ] Une carte bancaire pour le forfait Blaze.
- [ ] Java 25 ou plus sur l'ordinateur qui déploie (pour les essais des règles).

## 1. Créer le projet

1. Dans la [console Firebase](https://console.firebase.google.com/), créez le projet avec l'identifiant `unikiagents` (vérifiez-le sous le nom du projet avant de valider : il ne peut plus changer).
2. Passez au forfait **Blaze** (paiement à l'usage). Il est obligatoire pour le stockage des photos ; un quota gratuit reste inclus.
3. Créez une **alerte de budget** (la console la propose au passage en Blaze), par exemple 5 USD par mois. Une alerte prévient par e-mail mais **n'arrête pas** la facturation ([documentation](https://firebase.google.com/docs/projects/billing/avoid-surprise-bills)).

## 2. Activer les services

1. **Authentication** : activez la méthode « Adresse e-mail et mot de passe ».
2. Dans **Authentication > Paramètres > Actions de l'utilisateur**, décochez **Autoriser la création (inscription)** et la suppression de compte. Vérifiez : sans cela, n'importe qui pourrait créer un compte (il n'aurait aucun rôle, mais il ne doit pas exister).
3. **Firestore** : créez la base `(default)` en mode production. Choisissez la région avec soin, elle est **définitive** (par exemple en Europe ou en Afrique du Sud).
4. **Storage** : créez le bucket par défaut (`unikiagents.firebasestorage.app`). Le quota gratuit de Storage ne s'applique qu'à certaines régions des États-Unis ([tarifs](https://firebase.google.com/pricing)).
5. Dans les paramètres du projet, ajoutez une **application web** et notez sa configuration.

## 3. Configurer l'application

Dans le dossier du projet, créez `.env.production.local` (ignoré par Git) à partir de `.env.example` :

```
VITE_USE_EMULATORS=false
VITE_FIREBASE_API_KEY=…
VITE_FIREBASE_AUTH_DOMAIN=unikiagents.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=unikiagents
VITE_FIREBASE_STORAGE_BUCKET=unikiagents.firebasestorage.app
VITE_FIREBASE_APP_ID=…
```

## 4. Vérifier avant de déployer

```bash
npm ci
```

```bash
npm test
```

```bash
npm run test:rules
```

Les trois doivent réussir. Sinon, ne déployez pas.

## 5. Déployer (après accord)

```bash
npx firebase login
```

Les règles de sécurité d'abord :

```bash
npx firebase deploy --only firestore:rules,storage --project unikiagents
```

Puis l'application :

```bash
npx firebase deploy --only hosting --project unikiagents
```

## 6. Créer le premier administrateur

1. Dans **Authentication > Utilisateurs**, ajoutez `nom@uniki.local` avec un mot de passe long.
2. Dans **Paramètres du projet > Comptes de service**, générez une clé. Rangez-la **hors du dossier du projet**.
3. Attribuez le rôle :

```bash
GOOGLE_APPLICATION_CREDENTIALS=/chemin/vers/cle.json node scripts/set-role.mjs nom admin
```

4. Créez de la même façon les comptes `saisie`, puis **supprimez la clé** (du disque et dans la console). Une clé de compte de service donne tous les droits sur le projet.

Ne partagez pas un compte entre plusieurs personnes : le journal indique qui a agi.

## 7. Sauvegardes

Programmez une sauvegarde quotidienne de la base, conservée 14 semaines au maximum ([documentation](https://firebase.google.com/docs/firestore/backups)) :

```bash
npx firebase firestore:backups:schedules:create --database '(default)' --recurrence DAILY --retention 14w --project unikiagents
```

Cette sauvegarde ne contient **pas les photos**. Copiez aussi le stockage régulièrement (avec l'outil `gcloud`, vers un disque sûr de l'Université) :

```bash
gcloud storage rsync --recursive gs://unikiagents.firebasestorage.app /chemin/vers/sauvegarde
```

Essayez une restauration une fois, avant d'en avoir besoin.

## 8. Adresse du code QR

1. Pour une adresse de l'Université : **Hosting > Ajouter un domaine personnalisé**, puis faites créer les enregistrements DNS demandés.
2. Dans l'application, **Réglages**, renseignez « Adresse de base du code QR ».
3. Imprimez la page **Test d'impression**, scannez le code avec deux téléphones différents.

## 9. Premier essai réel

1. Saisissez les réglages et importez la signature et le sceau.
2. Créez **une** fiche, validez-la, imprimez-la sur l'Evolis Primacy (recto puis verso).
3. Scannez la carte, puis suspendez-la et scannez de nouveau.
4. Seulement ensuite, commencez la production.

## Protection des données

- Informez les agents de ce qui est public au scan (voir le [manuel](manuel-service-numerique.md)).
- Ne gardez pas de fiches ou de photos sur des ordinateurs personnels.
- Désactivez le compte d'une personne qui quitte le service.
