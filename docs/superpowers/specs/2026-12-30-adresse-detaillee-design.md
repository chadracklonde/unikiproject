# Adresse détaillée

État : plan validé le 2026-12-30.

## But
La case unique « Adresse personnelle » devient cinq cases, au guichet et sur `/ma-fiche` : avenue, numéro (facultatif), quartier, commune, ville (préremplie « Kindu »).

## Données
- `avenue`, `numero`, `quartier`, `commune`, `ville` dans `agents`, `modifications` et `preinscriptions`.
- `adresse` reste la ligne imprimée sur la carte, composée à l'enregistrement : « Av. Lumumba n° 12, Q. Basoko ». Un « Av. », « Avenue », « Boulevard », « Rue », « Route », « Q. » ou « Quartier » déjà écrit n'est pas doublé.
- Commune et ville ne sont pas sur la carte. Elles sont dans les exports Excel et PDF et dans la sauvegarde.
- L'adresse reste privée : rien dans `verifications`, la recherche publique ou le journal.
- La case d'accord pour l'e-mail n'apparaît que si un e-mail est saisi. L'e-mail reste facultatif.

## Fiches existantes
Une fiche qui n'a que `adresse` la garde tant que les cases sont vides. Le guichet voit l'ancien texte au-dessus des cases. Dès qu'une case est remplie, avenue, quartier, commune et ville sont demandés.

## Applications déjà installées
Les règles acceptent les écritures sans les cinq cases. Une version antérieure qui enregistre une fiche détaillée retire les cases ou laisse des cases qui ne correspondent plus à `adresse`. L'application n'utilise les cases que si elles redonnent exactement `adresse` ; sinon elle montre `adresse` comme une ancienne adresse, et l'export laisse commune et ville vides.

Si une version antérieure imprime une correction faite avec la nouvelle, la ligne `adresse` est appliquée mais les cases de la fiche ne changent pas : la commune et la ville de cette correction sont à ressaisir.

## Règles Firestore
- Les cinq cases sont facultatives et bornées (80, 20, 60, 60, 60), contrôlées en une seule expression.
- La limite de 1000 expressions était atteinte. Deux contrôles des champs sont évités quand ils sont inutiles : changement de statut seul, et remplacement d'une carte perdue dont les champs viennent de la fiche ou d'une correction déjà contrôlée (les nouvelles dates restent vérifiées).

## Mise en ligne
Les règles acceptent l'ancienne et la nouvelle application, mais l'ancienne règle refuse les cinq cases : publier les règles avant l'application (ou les deux ensemble, règles d'abord).
