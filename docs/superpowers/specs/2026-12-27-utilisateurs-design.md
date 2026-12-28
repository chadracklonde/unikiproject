# Gestion des utilisateurs dans l'application

État : validée le 2026-12-27.

## But
L'administrateur ajoute les comptes, choisit leur rôle et les bloque depuis un écran « Utilisateurs », sans la console Firebase, sur le forfait gratuit.

## Approches
- **A (choisie)** : les rôles sont rangés dans la base. Aucune clé secrète ; l'inscription doit être réautorisée ; pas de changement de mot de passe oublié par l'administrateur.
- **B (écartée)** : un petit serveur garde une clé de compte de service. Mot de passe oublié possible, mais une clé à protéger.

## Fonctionnement
- `utilisateurs/{uid}` : nom, role (`admin` ou `saisie`), actif, creePar, creeLe, modifiePar, modifieLe.
- La fiche utilisateur prime sur l'ancien rôle (custom claim). Sans fiche, l'ancien rôle vaut : le premier administrateur garde son accès.
- Compte sans rôle, ou bloqué : aucun accès aux données privées.
- Seul un administrateur crée ou modifie ces fiches, jamais la sienne (pour ne pas s'enfermer dehors). Elles ne sont pas supprimées : on bloque.
- Écran « Utilisateurs » (administrateur) : liste, ajout (nom court et premier mot de passe), rôle, blocage et déblocage.
- Chaque personne peut changer son propre mot de passe (l'administrateur connaît le premier).
- Ajout, changement de rôle et blocage sont inscrits au journal.

## Sécurité à vérifier sur les émulateurs
- Un compte créé de l'extérieur ne lit ni n'écrit rien de privé et ne peut pas se donner un rôle.
- Un compte bloqué perd l'accès, même s'il est resté connecté ou s'il avait l'ancien rôle.
- Les limites de calcul des règles tiennent avec une fiche, ses photos et le journal.

## Mise en ligne (après accord)
Règles, puis application, puis réautorisation de l'inscription dans Firebase (nouvelle connexion nécessaire). La suppression de compte par l'utilisateur reste bloquée.
