# Prompts OpenCode, projet UNIKI Agent
Ouvrez le dossier du dépôt comme espace de travail. Lancez opencode à la racine du dossier. Demandez d’abord un plan (agent Plan), puis passez à l’agent Build après validation. Copiez un prompt à la fois. Testez et validez avant de passer au suivant.
Avant de commencer, joignez `cahier-des-charges.md`, le logo et `maquette-carte-officiel.png` (à placer dans le dossier `docs`).

## Prompt 1 : contexte et mémoire du projet
```
Nous créons UNIKI Agent, la base de données des agents de l'Université de Kindu (RDC), qui sert aussi à sortir leurs cartes de service avec code QR. Elle est proposée par le service numérique. Lis docs/cahier-des-charges.md (s'il manque, demande-le-moi).

Décisions :
- Application web installable (PWA), ordinateur et téléphone, interface en français.
- Firebase : Authentication, Firestore, Storage, Hosting.
- Connexion par nom d'utilisateur et mot de passe, comptes créés par l'administrateur seulement. Firebase ne gère pas nativement le nom d'utilisateur : propose une solution sûre.
- Imprimante Evolis Primacy : recto puis verso, impression immédiate agent par agent.

Crée à la racine un fichier AGENTS.md qui résume le projet et ces règles : ne jamais déposer de secrets ni de données d'agents, expliquer simplement, travailler étape par étape.
Puis présente un plan d'implémentation et la pile technique. Pose-moi les questions nécessaires et n'écris pas de code avant ma validation.
```

Après chaque prompt, relisez le plan proposé avant d'approuver, puis enregistrez le travail avec Git.

## Prompt 2 : structure et connexion
```
Mets en place la structure du projet et guide-moi pour créer le projet Firebase (clic par clic). Ajoute la connexion, la réinitialisation du mot de passe par l'administrateur et deux rôles : administrateur et agent de saisie. Désactive l'inscription libre. Teste en local avec les émulateurs Firebase.
```

## Prompt 3 : fiches des agents
```
Crée l'écran d'enregistrement et de liste des agents : nom, postnom, prénom, date de naissance, adresse, fonction, grade, service d'affectation, catégorie (académique, scientifique, administratif), matricule unique, numéro de carte automatique, dates de délivrance et d'expiration.
Photo : la prendre avec la caméra ou joindre un fichier, puis recadrer et mettre un fond blanc, sans retoucher le visage.
La durée de validité est un réglage de l'administrateur, non imprimé sur la carte.
```

## Prompt 4 : la carte
```
Reproduis le modèle « Officiel » horizontal (85,6 x 54 mm) d'après l'image docs/maquette-carte-officiel.png.
Recto : bandeau bleu (#0b4f8a) avec filet jaune (#f2c400), logo, République Démocratique du Congo, Université de Kindu, « Ministère de l’Enseignement Supérieur, Universitaire, Recherche Scientifique et Innovations » ; photo à gauche ; « Carte de service N° » ; Nom, Né(e) le, Fonction, Grade, Matricule, Adresse ; code QR à droite avec « Le Recteur » et l'espace de signature en dessous.
Verso : logo, Université de Kindu, devise « Travail, Qualité, Excellence », texte demandant aux autorités civiles, militaires et à la Police Nationale Congolaise d'assister le porteur en cas de nécessité.
Demande-moi s'il faut garder l'année académique au recto.
```

## Prompt 5 : code QR et page de vérification
```
À l'enregistrement, crée un identifiant aléatoire et un code QR contenant seulement l'adresse de vérification.
La page publique affiche : photo, nom, matricule, fonction, grade, service, catégorie, numéro de carte, année académique, dates de délivrance et d'expiration, état (valide, expirée, suspendue, perdue) et signaler une carte perdue avec un bouton WhatsApp (+243814479335), deux boutons Appeler (+243814479335 et +243818270427) et l’e-mail info@univ-kindu.ac.cd.
Ajoute aussi : mention « Carte authentique et valide » (vert) ou « Non valide » (rouge), date et heure de la vérification, année d’engagement, e-mail professionnel de l’agent (avec son accord), nom du Recteur qui a délivré la carte, adresse et site web de l’Université, message demandant aux autorités civiles, militaires et policières d’assister le porteur (seulement si la carte est valide). Prévois les champs année d'engagement et e-mail professionnel, et les réglages nom du Recteur, adresses et site web. Sites de l’Université : Lwama 1 ; Lwama 2, route Lokando ; avenue Inga, commune de Kasuku (Kindu, Province du Maniema, RDC). Site web : https://univ-kindu.ac.cd.
Jamais l'adresse personnelle ni la date de naissance. Le public lit une seule fiche par son identifiant, sans pouvoir lister ni modifier.
```

## Prompt 6 : impression
```
Ajoute l'impression immédiate après l'enregistrement : aperçu, recto, instruction pour replacer la carte, puis verso, au format CR80 sans marges via le pilote Evolis Primacy. Permets la réimprimer et garde l'historique (qui, quand). Ajoute une page de test d'impression.
```

## Prompt 7 : sécurité et mise en ligne
```
Écris et teste les règles Firestore et Storage selon les rôles, avec un journal des actions non modifiable. Vérifie qu'aucun secret n'est dans le dépôt. Explique le forfait Blaze, les alertes de budget et les sauvegardes. Puis guide-moi pour déployer sur Firebase Hosting et rédige un court manuel pour le service numérique.
```
