# Manuel du service numérique : UNIKI Agent

UNIKI Agent est la base de données des agents de l’Université de Kindu. Elle sert aussi à sortir leurs cartes de service.

## Les deux rôles

| Action | Saisie | Administrateur |
|---|---|---|
| Créer et modifier une fiche | oui | oui |
| Valider une carte ou une modification | non | oui |
| Imprimer une carte validée | oui | oui |
| Suspendre, déclarer perdue, annuler, remplacer | non | oui |
| Réglages, signature, journal | non | oui |

## Faire une carte

1. **Fiches des agents > Nouvelle fiche** : remplissez les champs, ajoutez la photo, enregistrez.
2. L'administrateur ouvre **Carte et impression** et valide.
3. **Imprimer le recto**. Attendez que la carte sorte, puis répondez à la question **« La carte est-elle bien sortie de l'imprimante ? »**. Si rien n'est sorti, répondez **Non** : rien n'est enregistré.
4. Retournez la carte dans le bac, puis **Imprimer le verso**.

Pendant la saisie d’une fiche, le recto de la carte s’affiche à côté du formulaire (en dessous sur téléphone).

Avant d'imprimer, **Aperçu** montre en grand la face choisie ; on peut lancer l'impression depuis cette fenêtre.

## Corriger une carte

- **Pas encore imprimée** : modifiez la fiche. Si vous êtes en saisie, elle repasse en brouillon et l'administrateur la revalide.
- **Déjà imprimée** : la carte de l'agent reste valide avec les anciennes informations. La modification attend la validation de l'administrateur, puis la réimpression.

L'administrateur voit « avant → après » sur la page de la carte et peut **Valider** ou **Abandonner**.

## Réimprimer

Chaque réimpression du recto crée un **nouveau code QR**. Dès que vous répondez « Oui », l'ancienne carte affiche « Non valide ».

1. Réimprimez seulement si l'agent peut recevoir la nouvelle carte.
2. Récupérez l'ancienne carte et détruisez-la.

## Carte perdue ou volée

1. L'administrateur choisit **Déclarer perdue** : la carte devient aussitôt « Non valide ».
2. Puis **Remplacer** : nouvelle carte, nouveau numéro, nouveau code. Une modification en attente doit d’abord être validée ou abandonnée.

Une carte **suspendue** est aussi « Non valide » immédiatement ; l'administrateur peut la réactiver.

## Ce que voit la personne qui scanne

Photo, nom, matricule, fonction, grade, service, catégorie, numéro de carte, années, dates et état ; l'e-mail professionnel seulement avec l'accord de l'agent. **Jamais** l'adresse ni la date de naissance.

## En cas de problème

| Message ou situation | Que faire |
|---|---|
| « La fiche a été modifiée pendant l'impression. Réimprimez. » | Détruisez la carte sortie, puis relancez l'impression. |
| « Un texte dépasse de la carte » | Raccourcissez la fiche (fonction, grade, adresse). |
| « Il manque : signature / sceau » | L'administrateur l'importe dans Réglages. |
| « Ce matricule est déjà utilisé » | Cherchez la fiche existante ; une modification en attente réserve aussi son matricule. |
| « La carte est sortie, mais elle n’a pas pu être enregistrée » | Gardez la page ouverte, rétablissez la connexion, **Réessayer l’enregistrement**. Sinon, détruisez la carte sortie. |
| Mot de passe oublié | L'administrateur bloque le compte et en crée un nouveau (écran Utilisateurs). |
| Carte mal imprimée après « Oui » | Réimprimez : un nouveau code est créé et l'autre carte n'est plus valide. |

## Chaque semaine

- Consultez le **Journal** pour repérer une action inattendue.
- Traitez les fiches marquées « Modification à valider ».

## Utilisateurs de l'application

L'administrateur ouvre **Utilisateurs** pour ajouter une personne (nom court, premier mot de passe de 10 caractères au moins, rôle), changer son rôle ou la bloquer. Son propre compte ne se modifie pas là.

Chaque personne change son mot de passe en touchant son nom, en haut de l'écran. Un mot de passe oublié ne se retrouve pas : bloquez l'ancien compte et créez-en un nouveau avec un autre nom.

Les agents qui reçoivent une carte n'ont pas besoin de compte.

## Cartes sans date d'expiration

Dans **Réglages**, l'administrateur peut cocher **Pas de date d'expiration**. Les fiches enregistrées ensuite n'expirent pas, et la page de vérification n'affiche plus de date d'expiration. Une carte existante ne change qu'au moment où sa fiche est enregistrée de nouveau ; si elle est déjà imprimée, la correction doit être validée puis réimprimée.

## Services

Dans **Réglages**, l'administrateur saisit les services, un par ligne. Un agent de saisie peut y ajouter un service, sans en retirer ni en renommer. La fiche d'un agent les propose dans une liste déroulante. Le choix « Autre (saisir) » permet d'écrire un service absent de la liste. Modifier la liste ne change pas les fiches déjà enregistrées.

## Exporter la liste des agents

Dans **Agents**, l'administrateur dispose des boutons **Excel** et **PDF**. L'export reprend les fiches affichées avec toutes leurs données saisies, date de naissance et adresse comprises (ni la photo ni les codes internes). Filtrez d'abord par service, statut ou catégorie si besoin. Pour le PDF, choisissez « Enregistrer en PDF » dans la fenêtre d'impression.

Le fichier contient des données d'agents : gardez-le en lieu sûr et ne le partagez qu'avec les personnes autorisées. Chaque export est inscrit au journal.

## Recherche publique

La page d'accueil permet à toute personne de retrouver la fiche publique d'une carte validée ou imprimée avec le nom complet (nom, postnom et prénom, dans n'importe quel ordre) ou avec le matricule entier. Elle affiche les mêmes informations que le code QR. Elle ne propose ni suggestion ni liste d'agents ; si des homonymes existent, elle affiche seulement leurs fiches.

Une carte validée apparaît comme valide même avant son impression.

Si une carte validée ou imprimée reste introuvable : **Réglages**, **Mettre à jour la recherche**.
