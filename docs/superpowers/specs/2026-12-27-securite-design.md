# Sécurité et préparation de la mise en ligne

État : validée le 2026-12-27.

## But
Avant tout déploiement : ce qu'une carte affiche doit venir d'une fiche approuvée par l'administrateur.

## Approches
| Approche | Avantage | Inconvénient |
|---|---|---|
| **A. Règles de sécurité (proposée)** | Simple à maintenir, sans serveur à gérer | Le journal reste écrit par l'application |
| B. Programmes sur le serveur Firebase | Journal et page publique écrits par le serveur seul | Plus de code, déploiement et maintenance en plus |

## Partie 1 : protections
- La page publique d'une carte doit correspondre à la fiche de l'agent (identité, poste, photo, numéro, dates, statut) et au nom du Recteur des réglages.
- Les informations modifiables par `saisie` suivent la règle ci-dessous (« Modification d'une carte »).
- Les photos publiques ne peuvent plus être écrasées. Seul l'administrateur les supprime ; la photo de la carte en circulation est conservée tant que la nouvelle carte n'est pas imprimée.
- Journal : liste fermée d'actions, fiche existante, actions d'administration réservées à l'administrateur.

## Modification d'une carte
Règle du service numérique : une carte déjà imprimée n'est jamais désactivée tant que la nouvelle n'est pas imprimée.

| Situation | Effet d'une modification |
|---|---|
| Carte pas encore imprimée (brouillon ou validée) | La fiche est en « brouillon » ; l'administrateur valide |
| Carte déjà imprimée | La carte en circulation reste valide, avec les anciennes informations sur la page publique. Les nouvelles sont gardées à part, en « modification brouillon » |

Pour une carte imprimée : modification brouillon, puis validation par l'administrateur, puis impression. La page publique prend les nouvelles informations seulement à ce moment.

- Après la boîte d'impression, l'application demande « La carte est-elle bien sortie de l'imprimante ? ». Sans « Oui », rien ne change sur la page publique.
- **Chaque réimpression crée un nouveau code QR**, même sans modification (carte abîmée, par exemple). Le numéro de carte ne change pas.
- La première impression d'une carte garde son code. Le verso ne porte pas de code : l'imprimer ne change rien.
- Le nouveau code est imprimé au recto mais ne s'active qu'à la réponse « Oui ». À cet instant, l'ancien code affiche « Non valide ». La nouvelle carte est à remettre sans tarder.
- `saisie` peut réimprimer : les règles n'acceptent le nouveau code qu'avec des informations approuvées par l'administrateur.
- Une suspension, une perte ou une annulation s'appliquent immédiatement, même avec une modification en attente.

## Partie 2 : points mineurs
- Boutons inactifs pendant l'enregistrement de la signature.
- Nouvel avertissement si une image manque au moment d'imprimer.
- Corriger une carte suspendue ou perdue ne change pas le nom du Recteur publié.
- Le journal précise ce qui a changé dans la signature.
- Avertissement si un texte reste trop long pour la carte.
- Mise à jour d'`AGENTS.md` et de l'aide des réglages.

## Partie 3 : préparation de la mise en ligne
- Guide pas à pas : forfait Blaze, alerte de budget, sauvegardes, premier compte administrateur, déploiement.
- Court manuel pour le service numérique.
- Aucun déploiement sans accord explicite.

## Non prévu
Approche B, double authentification, import des agents depuis Excel.

## Vérification
Chaque protection a un test de règles qui échoue avant la correction, puis un essai dans le navigateur avec les comptes `admin` et `saisie`.
