# Mise en ligne d’UNIKI Agent

Guide pour le service numérique. **Première mise en ligne le 27 décembre 2026** (règles et application), inscription libre bloquée. Essai réel à faire avant la production. Ne redéployez qu'après accord.

Identifiant du projet Firebase choisi : **`unikiagents`** (adresse `https://unikiagents.web.app`). S'il n'est pas disponible à la création, prévenez avant de continuer : l'adresse est aussi dans l'application.

## Avant de commencer

- [ ] Adresse définitive du code QR confirmée (par exemple `carte.univ-kindu.ac.cd`). Elle est imprimée sur chaque carte : la changer ensuite oblige à réimprimer.
- [ ] Nom du Recteur, mode de signature et accord écrit du Recteur.
- [ ] Année académique sur la carte : oui ou non.
- [ ] Une personne responsable du projet et une remplaçante, avec un compte Google de l'Université.
- [ ] Aucune carte bancaire : l'application tient dans le forfait gratuit **Spark**.
- [ ] Java 25 ou plus sur l'ordinateur qui déploie (pour les essais des règles).

## 1. Créer le projet

1. Dans la [console Firebase](https://console.firebase.google.com/), créez le projet avec l'identifiant `unikiagents` (vérifiez-le sous le nom du projet avant de valider : il ne peut plus changer).
2. Restez au forfait **Spark** (gratuit). Au-delà des quotas, le service s'arrête jusqu'au lendemain au lieu de facturer ([tarifs](https://firebase.google.com/pricing)).

## 2. Activer les services

1. **Authentication** : activez la méthode « Adresse e-mail et mot de passe ».
2. Dans **Authentication > Paramètres > Actions de l'utilisateur**, laissez **la création (inscription)** autorisée (l'écran « Utilisateurs » en a besoin) et décochez la suppression de compte. Un compte créé de l'extérieur n'a aucun rôle : il n'accède à aucune donnée privée.
3. **Firestore** : créez la base `(default)` en mode production, en `europe-west1`. La région est **définitive**. Les photos sont rangées dans cette base : il n'y a pas de « Storage » à activer.
4. Dans les paramètres du projet, ajoutez une **application web** et notez sa configuration.

## 3. Configurer l'application

Dans le dossier du projet, créez `.env.production.local` (ignoré par Git) à partir de `.env.example` :

```
VITE_USE_EMULATORS=false
VITE_FIREBASE_API_KEY=…
VITE_FIREBASE_AUTH_DOMAIN=unikiagents.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=unikiagents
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
npx firebase deploy --only firestore:rules --project unikiagents
```

Puis l'application :

```bash
npx firebase deploy --only hosting --project unikiagents
```

## 6. Créer le premier administrateur

1. Dans **Authentication > Utilisateurs**, ajoutez `nom@uniki.local` avec un mot de passe long. Ne donnez jamais un rôle à un compte que vous n'avez pas créé vous-même : si la console dit qu'il existe déjà, choisissez un autre nom.
2. Dans **Paramètres du projet > Comptes de service**, générez une clé. Rangez-la **hors du dossier du projet**.
3. Attribuez le rôle :

```bash
GOOGLE_APPLICATION_CREDENTIALS=/chemin/vers/cle.json node scripts/set-role.mjs nom admin
```

4. **Supprimez la clé** (du disque et dans la console) : elle donne tous les droits sur le projet. Les autres comptes se créent ensuite dans l'application, écran **Utilisateurs**.

Ne partagez pas un compte entre plusieurs personnes : le journal indique qui a agi.

## 7. Sauvegardes

Le forfait gratuit n'a pas de sauvegarde automatique. **Chaque semaine** (et après une grosse saisie), l'administrateur ouvre **Réglages > Télécharger une sauvegarde** et range le fichier sur un disque sûr de l'Université. Le fichier contient les fiches et les photos : ne le partagez pas. Les comptes et les mots de passe n'y sont pas.

Une restauration se fait dans une base **vide**, par la personne qui a les droits sur le projet (clé de compte de service, à supprimer ensuite) :

```bash
GOOGLE_APPLICATION_CREDENTIALS=/chemin/vers/cle.json GCLOUD_PROJECT=unikiagents node scripts/restaurer.mjs sauvegarde.json
```

## Limites du forfait gratuit

- Base : 1 Gio. Pour 870 agents avec photos, comptez moins de 0,5 Gio (estimation).
- 50 000 lectures par jour. Chaque ouverture de la liste des agents en lit environ 900 : évitez de la recharger sans besoin. Si le quota est dépassé, l'application **et la page de vérification** s'arrêtent jusqu'au lendemain.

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
- Bloquez dans **Utilisateurs** le compte d'une personne qui quitte le service.

## Mettre en ligne depuis GitHub

Une fois la liaison faite et le code dans la branche `main` : onglet **Actions** du dépôt, **Déployer**, **Run workflow**. Les essais tournent d'abord ; la mise en ligne (règles puis application) n'a lieu que s'ils passent. Le bouton ne publie que la branche `main`.

La liaison n'utilise aucune clé (Workload Identity Federation). Côté Google Cloud, projet `unikiagents` :

- groupe d'identités `github`, fournisseur `unikiproject`, limité à ce dépôt et à `main` ;
- compte de service `github-deploiement` : publication de l'application et des règles, lecture de la configuration, aucun droit de lecture sur les fiches ;
- pour couper l'accès, désactiver ce compte de service.

Toute personne qui peut écrire dans `main` peut publier : n'y ajoutez que des personnes de confiance.
