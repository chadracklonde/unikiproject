# Sécurité et préparation de la mise en ligne

État : à valider.

## But
Avant tout déploiement : ce qu'une carte affiche doit venir d'une fiche approuvée par l'administrateur.

## Approches
| Approche | Avantage | Inconvénient |
|---|---|---|
| **A. Règles de sécurité (proposée)** | Simple à maintenir, sans serveur à gérer | Le journal reste écrit par l'application |
| B. Programmes sur le serveur Firebase | Journal et page publique écrits par le serveur seul | Plus de code, déploiement et maintenance en plus |

## Partie 1 : protections
- La page publique d'une carte doit correspondre à la fiche de l'agent (identité, poste, photo, numéro, dates, statut) et au nom du Recteur des réglages.
- Une modification par `saisie` d'une information imprimée ou publiée sur une carte validée ou imprimée la remet en « brouillon ». L'administrateur la revalide.
- Conséquence : pendant cette attente, la page publique affiche « Non valide ».
- Les photos publiques ne peuvent plus être écrasées. Seul l'administrateur les supprime ; une ancienne photo remplacée par `saisie` reste donc stockée.
- Journal : liste fermée d'actions, fiche existante, actions d'administration réservées à l'administrateur.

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
Approche B, double authentification, import des agents depuis Excel. Une impression annulée dans la boîte de dialogue reste enregistrée : le navigateur ne signale pas l'annulation.

## Vérification
Chaque protection a un test de règles qui échoue avant la correction, puis un essai dans le navigateur avec les comptes `admin` et `saisie`.
