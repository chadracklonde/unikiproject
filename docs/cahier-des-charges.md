# Cahier des charges
## Application de gestion des cartes de service avec code QR
**Université de Kindu**, proposé par le service numérique
Version 0.1 (projet à discuter), 26 décembre 2026

## 1. Contexte et objectifs
L’Université veut moderniser la carte de service de ses agents. L’application doit permettre de :

- enregistrer les agents avec leur photo ;
- produire et imprimer les cartes (recto puis verso) ;
- vérifier l’authenticité et la validité d’une carte par son code QR.

## 2. Utilisateurs
| Profil | Droits |
|---|---|
| Administrateur | Gère les comptes, valide, suspend ou annule les cartes, consulte le journal |
| Agent de saisie (équipe numérique) | Crée et modifie les fiches, imprime les cartes validées |
| Contrôleur (public) | Scanne le code QR et consulte la page de vérification, sans compte |

## 3. Fonctionnalités
### 3.1 Connexion
- Identifiant et mot de passe, réinitialisation du mot de passe.
- Aucune inscription libre : seul l’administrateur crée les comptes.

### 3.2 Fiches des agents
- Nom, postnom, prénom, date de naissance, adresse, fonction, grade, service d’affectation, matricule.
- Catégorie du personnel, date de délivrance et date d’expiration.
- Numéro de carte unique (automatique) et année académique.
- Deux possibilités pour la photo : la prendre directement dans l’application ou joindre un fichier, avec recadrage et fond blanc.
- Recherche, filtres et contrôle des doublons de matricule.

### 3.3 Cartes
- Statuts : brouillon, validée, imprimée, suspendue, perdue, expirée.
- Modèle retenu : « Officiel », horizontal.
- Devise : « Travail, Qualité, Excellence ».
- Génération automatique du code QR.
- Durée de validité : réglage modifiable dans l’application, non imprimée sur la carte. La modifier ne change pas le code QR.
- Signature du Recteur au recto, sous le code QR.
- Appellation du ministère sur la carte : « Ministère de l’Enseignement Supérieur, Universitaire, Recherche Scientifique et Innovations ».

### 3.4 Impression
- Imprimante : **Evolis Primacy** (cartes PVC), format CR80 (85,6 × 54 mm), 300 dpi en standard.
- Impression immédiate, agent par agent : recto puis verso.
- Parcours : saisie, photo, enregistrement, création automatique du code QR, puis impression.
- L’impression passe par le pilote et les logiciels de l’imprimante.
- Le verso est identique pour toutes les cartes : un lot peut être imprimé sans risque de mélanger les agents.
- Impression depuis un ordinateur relié à l’imprimante ; le téléphone sert à saisir les fiches et les photos.
- Aperçu, puis impression du recto et ensuite du verso.
- Réimpression possible d’une carte.
- Historique : qui a imprimé, quand, combien de fois.

### 3.5 Vérification par code QR
- Le code contient uniquement une adresse web avec un identifiant aléatoire.
- La page affiche (validé) : photo, nom complet, matricule, fonction, grade, service d’affectation, numéro de carte, année académique et état de la carte.
- Elle affiche aussi la catégorie du personnel (académique, scientifique ou administratif), les dates de délivrance et d’expiration, et le contact de l’Université en cas de carte perdue ou retrouvée.
- L’adresse et la date de naissance ne sont pas publiques.

- Contact : signaler une carte perdue avec un bouton WhatsApp (+243814479335), deux boutons Appeler (+243814479335 et +243818270427) et l’e-mail info@univ-kindu.ac.cd.

- La page de vérification ajoute : mention « Carte authentique et valide » (vert) ou « Non valide » (rouge), date et heure de la vérification, année d’engagement, e-mail professionnel de l’agent (avec son accord), nom du Recteur qui a délivré la carte, adresse et site web de l’Université, message demandant aux autorités civiles, militaires et policières d’assister le porteur (seulement si la carte est valide).
- Nouveaux champs : année d’engagement et e-mail professionnel (fiche agent) ; nom du Recteur, adresse et site web (réglages).

- Sites de l’Université : Lwama 1 ; Lwama 2, route Lokando ; avenue Inga, commune de Kasuku (Kindu, Province du Maniema, RDC). Site web : https://univ-kindu.ac.cd.

## 4. Solution technique proposée
- **Application web installable (PWA)** : un seul développement pour ordinateur et téléphone.
- **Firebase Authentication** : connexion (par e-mail de préférence ; un nom d’utilisateur demande une adaptation).
- **Cloud Firestore** : base de données.
- **Cloud Storage** : photos (forfait Blaze requis).
- **Firebase Hosting** : mise en ligne.

### Organisation des données
| Collection | Contenu | Accès |
|---|---|---|
| `agents` | Fiche complète | Personnel autorisé |
| `verifications` | Informations publiques d’une carte | Lecture d’une seule fiche par son identifiant, sans liste |
| `utilisateurs` | Comptes et rôles | Administrateur |
| `journal` | Créations, modifications, impressions | Lecture par l’administrateur, sans modification |

## 5. Sécurité
- Règles d’accès Firebase selon les rôles, testées avant la mise en service.
- Désactivation immédiate des comptes des personnes parties.
- Sauvegardes régulières de la base et des photos.
- Consentement des agents pour leur photo et leurs données.

## 6. Contraintes
- Interface en français, simple, adaptée au téléphone.
- Fonctionnement avec une connexion faible ; la vérification exige Internet.
- Les comptes Firebase et le nom de domaine appartiennent à l’Université, pas à une personne.

## 7. Étapes
1. Validation du cahier des charges (projet validé par le Conseil de l’Université).
2. Création du projet Firebase et maquettes des écrans.
3. Connexion et fiches des agents.
4. Cartes, code QR et impression.
5. Page de vérification et sécurité.
6. Essais sur quelques agents, formation, mise en service.

## 8. Critères de réussite
- Une carte est créée et imprimée sans retouche manuelle.
- Le scan affiche la bonne fiche.
- Une carte suspendue apparaît immédiatement comme non valide.
- Une personne sans compte ne peut ni modifier ni lister les données.

## 9. Points à décider
- Adresse définitive du code QR (par exemple carte.univ-kindu.ac.cd), à fixer avant la première impression.
- Année académique : la garder ou la retirer de la carte ?
- Reprise des agents existants : saisie une à une ou import depuis un fichier Excel ?
- Combien de temps conserver les données et photos d’un agent parti ?
- Combien d’agents et combien d’utilisateurs de l’application ?
- Signature du Recteur : manuscrite sur la carte ou image imprimée avec autorisation ?
- Budget, délai et responsable de la maintenance ?

## 10. Cas particuliers
- Carte perdue ou remplacée : l’ancien code QR est désactivé et une nouvelle carte est créée.
- Départ d’un agent : sa carte est annulée.
- Coupure d’Internet : le texte saisi est conservé ; l’impression d’une nouvelle carte attend son enregistrement.
- Formation de l’équipe numérique et responsable de la maintenance désigné.
- Stock de cartes PVC et de rubans.

## Annexe : maquette retenue (recto et verso)
![Maquette de la carte, modèle Officiel](maquette-carte-officiel.png)
