# Pré-inscription par les agents

État : plan validé le 2026-12-30.

## But
Chaque agent pré-remplit sa fiche sur son téléphone, reçoit un code QR, et le guichet la finalise sans la ressaisir. Aucun doublon.

## Parcours
1. Page publique `/ma-fiche` : code d'accès, champs de la fiche que l'agent connaît, photo facultative (fond blanc conseillé), case de consentement.
2. À la validation : code QR (adresse `/p/<jeton>`, sans donnée personnelle), boutons « Partager » et « Enregistrer l'image ».
3. Guichet (rôles `saisie` et `admin`) : écran « Pré-inscriptions » avec recherche par matricule ou nom et bouton « Scanner ». La fiche ouvre le formulaire d'agent déjà rempli, qui crée un brouillon. La suite ne change pas.
4. Après l'enregistrement de la fiche d'agent, la pré-inscription et ses marques sont supprimées.

## Doublons
- Même matricule : « fiche déjà remplie », avec proposition de la modifier.
- Même nom et même date de naissance, autre matricule : signalé, avec proposition de remplacer l'ancienne fiche.
- Même date de naissance seule : rien.
- Noms proches ou matricules à un caractère près : alerte au guichet seulement.
- Agent déjà dans la base : refus, « passez au guichet ».

## Modification
L'agent remplit de nouveau le formulaire avec la même date de naissance ; la nouvelle fiche remplace l'ancienne et reçoit un nouveau code QR. Une erreur de date de naissance se corrige au guichet.

## Sécurité
- Le public ne lit et ne liste jamais une fiche pré-remplie. Les marques qui servent à détecter les doublons ne contiennent aucune donnée personnelle.
- Écriture publique seulement avec le bon code d'accès et la pré-inscription ouverte (`reglages/preinscription` : ouverte, code), qui ne sont pas lisibles par le public. Réglage réservé à l'administrateur.
- Champs, tailles et photo bornés par `firestore.rules`.
- Rien n'entre dans `agents` sans un compte du guichet.

## Hors périmètre
Notifications, comptes pour les agents, App Check, envoi automatique sur WhatsApp.
