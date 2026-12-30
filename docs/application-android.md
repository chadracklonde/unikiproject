# Application Android UNIKI Agent

Le dossier `android/` produit un APK qui affiche https://unikiagents.web.app en plein écran (Trusted Web Activity). Les changements du site arrivent dans l'application sans nouvel APK. Sans Internet, la recherche et les fiches ne marchent pas.

## Clé de signature

La clé `uniki-signature.jks` et son mot de passe ne sont pas dans Git. Le service numérique les conserve : sans eux, une nouvelle version ne peut pas remplacer l'application déjà installée.

`public/.well-known/assetlinks.json` porte l'empreinte de cette clé. Une fois publié, il fait disparaître la barre d'adresse dans l'application.

## Construire

Il faut le SDK Android (plateforme 36) et Gradle 8.11 ou plus récent. Augmenter `versionCode` dans `android/app/build.gradle`, puis :

```bash
cd android
UNIKI_CLE=/chemin/uniki-signature.jks UNIKI_CLE_MOT_DE_PASSE='...' gradle assembleRelease
```

Si l'adresse du site change, la modifier dans `AndroidManifest.xml` et `strings.xml`.
