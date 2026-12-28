# Signature et sceau du Recteur sur la carte

État : validée le 2026-12-27.

## But
Chaque carte imprimée porte la signature et le sceau du Recteur, sans signature à la main sur le PVC.

## Approches
| Approche | Avantage | Inconvénient |
|---|---|---|
| Une image signée et cachetée | Simple, rendu d'un vrai document | Impose de resigner et recacheter ensemble |
| Deux images séparées | Chaque élément se remplace seul | Superposition à régler |
| **Les deux, au choix (retenue)** | S'adapte aux fichiers disponibles | Un réglage de plus |

Le service numérique a choisi les deux images séparées, puis demandé de prévoir aussi l'image unique.

## Ce que voit l'utilisateur
- **Réglages** (administrateur) : un bloc « Signature et sceau » avec le choix « Deux images » (par défaut) ou « Une seule image », les imports correspondants (PNG ou JPEG), un aperçu, et les boutons Remplacer et Retirer. Changer de choix n'efface aucune image déjà importée ; seules celles du choix en cours sont imprimées.
- **Carte**, colonne de droite : code QR, « Le Recteur », puis, avec deux images, la signature avec le sceau superposé sur son côté gauche (avec une seule image, celle-ci occupe toute la zone, sans superposition), et enfin le nom du Recteur.
- **Page carte** : si une image du choix en cours manque, un avertissement s'affiche ; l'impression reste possible, avec l'espace vide comme aujourd'hui.
- **Page de test** : signature et sceau fictifs marqués SPÉCIMEN, selon le choix en cours, jamais les vrais.

## Règles
- Les images sont enregistrées dans un document Firestore privé, `signature/recteur` : lecture par le personnel, écriture par l'administrateur, jamais publiques. Aucune adresse de téléchargement n'est créée.
- L'application réduit l'image (600 px au plus) et rend transparent le fond clair avant l'enregistrement.
- Chaque ajout, remplacement ou retrait est inscrit au journal.
- La carte imprime la signature et le nom en vigueur au moment de l'impression. À l'impression du recto, la page de vérification reprend ce même nom.
- Les vraies images ne sont jamais déposées dans Git.

## Non prévu
Plusieurs Recteurs en parallèle, historique des anciennes signatures, détourage d'un fond foncé ou coloré.

## Contraintes
- Zone visée : environ 18 × 11 mm (13 × 4 mm aujourd'hui). La taille exacte sera fixée sur un aperçu, sans réduire le code QR ni couper les champs de l'agent.
- Accord écrit du Recteur avant tout import réel.
- Le rendu des couleurs reste à vérifier sur l'Evolis Primacy.

## Vérification
Tests des règles (accès anonyme et écriture par `saisie` refusés), tests du rendu de la carte et du fond transparent, essai dans le navigateur avec de fausses images.
