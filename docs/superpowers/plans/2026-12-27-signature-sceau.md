# Signature et sceau du Recteur : plan de réalisation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** imprimer la signature, le sceau et le nom du Recteur sur chaque carte.

**Architecture:** les images, réduites et détourées dans le navigateur, sont gardées en PNG (data URL) dans le document privé `signature/recteur`. `src/card.js` les reçoit en option et les dessine sous le code QR.

**Tech Stack:** Vite, Firebase (Firestore), `node --test`, émulateurs, Playwright pour l'essai.

**Spec:** `docs/superpowers/specs/2026-12-27-signature-sceau-design.md`

## Global Constraints

- Interface et messages en français simple.
- Les vraies images ne vont jamais dans Git ; essais avec de fausses images marquées SPÉCIMEN.
- Lecture de `signature/recteur` par `admin` et `saisie`, écriture par `admin` seulement, aucune lecture anonyme, aucune adresse de téléchargement.
- Entrée : PNG ou JPEG. Sortie : PNG de 600 px au plus et 300 000 caractères au plus.
- Zone visée : environ 143 × 87 px dans le repère 680 × 429 (18 × 11 mm) ; code QR inchangé (104 px).
- Aucun déploiement. Commits au nom de `chadracklonde`, sans mention de Claude.
- Règles : `JAVA_HOME=/usr/lib/jvm/java-25-openjdk-amd64` puis `npm run test:rules` (Java 25).

## Review Focus

1. Photo au téléphone sur papier gris ou foncé : refus avec « Fond trop foncé… », pas un rectangle gris sur la carte (tâche 2).
2. Feuille entière scannée avec une petite signature : les marges vides sont rognées (tâche 2).
3. Recteur ou image changés pendant que la page carte est ouverte : l'impression prend la version en vigueur (tâche 5).
4. Nom de Recteur très long (120 caractères) : il reste dans la carte, sans recouvrir les champs (tâche 3).
5. PDF, HEIC ou fichier abîmé : message clair, l'image en place reste (tâche 4).

---

### Task 1: Document privé et règles

**Files:**
- Modify: `firestore.rules`, `src/model.js`, `src/data/journal.js`
- Create: `src/data/signature.js`
- Test: `tests/rules/firestore.test.mjs`

**Interfaces:**
- Produces: document `signature/recteur` = `{ mode: 'deux'|'une', signature: string, sceau: string, combinee: string, modifiePar, modifieLe }` (`''` = image absente) ; `SIGNATURE_VIDE` (model.js, `mode: 'deux'`) ; `chargerSignature(): Promise<Signature>` (renvoie `SIGNATURE_VIDE` si le document n'existe pas, laisse remonter les erreurs) ; `enregistrerSignature(valeurs, uid): Promise<void>` (écrit le document et le journal `modification_signature` dans un même lot).

- [ ] **Step 1: Test** `signature : lecture par le personnel, écriture par l'administrateur seulement` : `assertSucceeds` pour l'écriture admin et la lecture saisie ; `assertFails` pour lecture et écriture anonymes, écriture saisie, suppression admin, `mode: 'trois'`, `signature: 'https://x.test/a.png'`, image de 300 001 caractères, champ en trop.
- [ ] **Step 2:** `npm run test:rules` → échec de ce test seulement.
- [ ] **Step 3:** Règle `match /signature/recteur` (`get` personnel, `list` et `delete` interdits, chaque image `''` ou commençant par `data:image/png;base64,`), puis `src/data/signature.js` sur le modèle de `src/data/reglages.js`, et le libellé « Signature et sceau modifiés ».
- [ ] **Step 4:** `npm run test:rules` → 21/21.
- [ ] **Step 5:** Commit `feat: document privé de la signature et du sceau`.

### Task 2: Préparation des images

**Files:**
- Create: `src/signature-image.js`
- Test: `tests/signature.test.mjs`

**Interfaces:**
- Produces:
  - `rendreFondTransparent(rgba: Uint8ClampedArray): number` : modifie sur place, renvoie la part de pixels devenus transparents (0 à 1). Luminance ≥ 235 : alpha 0 ; de 200 à 235 : alpha progressif ; en dessous : inchangé.
  - `boiteUtile(rgba, largeur, hauteur): {x, y, largeur, hauteur} | null` (pixels d'alpha > 16).
  - `preparerImageSignature(fichier: File): Promise<string>` : contrôle le type, détoure, rogne, réduit. Lève une `Error` au message affichable : « Choisissez une image PNG ou JPEG. », « Image illisible. », « Fond trop foncé : utilisez une feuille blanche bien éclairée. » (moins de 30 % de transparence), « Aucun trait visible sur l'image. », « Image trop détaillée : réduisez-la puis réessayez. »

- [ ] **Step 1: Tests** : un pixel blanc a l'alpha 0 et un pixel noir 255 ; un pixel de luminance 217 a un alpha strictement entre 0 et 255 ; un pixel déjà transparent le reste ; un fond gris 180 donne une part 0 ; dans une image 100 × 100 avec un trait de (40,45) à (59,54), `boiteUtile` renvoie `{x:40, y:45, largeur:20, hauteur:10}` ; image vide → `null` ; un faux PDF est refusé avec le premier message.
- [ ] **Step 2:** `npm test` → échec (module absent).
- [ ] **Step 3:** Écrire le module (`createImageBitmap` et canvas dans `preparerImageSignature` seulement).
- [ ] **Step 4:** `npm test` → tout passe.
- [ ] **Step 5:** Commit `feat: préparation des images de signature et de sceau`.

### Task 3: Dessin sur la carte

**Files:**
- Modify: `src/card.js`, `src/styles.css`
- Test: `tests/card.test.mjs`

**Interfaces:**
- Consumes: la forme `Signature` de la tâche 1.
- Produces: `preparerCarte(agent, reglages, { specimen = false, signature = null })` ; `imagesManquantes(signature): string[]` (model.js ; parmi « signature », « sceau » en mode `deux`, « image signée et cachetée » en mode `une`).

- [ ] **Step 1: Tests** : mode `deux` → le recto contient les deux images et pas `combinee` ; mode `une` → `combinee` seule ; le nom `reglages.nomRecteur` apparaît, échappé ; `signature: null` → « Le Recteur » sans `<img>` de signature ; une valeur `javascript:alert(1)` n'est pas rendue ; le verso ne change pas ; `imagesManquantes` pour les deux modes.
- [ ] **Step 2:** `npm test` → échec de ces tests.
- [ ] **Step 3:** Colonne de droite élargie à 144 px, zone de 87 px de haut, sceau superposé à gauche de la signature, images en `object-fit: contain`, nom sous la zone. `ajusterCartes` réduit un nom trop long. N'accepter que `data:image/png` et `data:image/svg+xml`.
- [ ] **Step 4:** `npm test` → tout passe.
- [ ] **Step 5:** Commit `feat: signature, sceau et nom du Recteur sur la carte`.

### Task 4: Bloc « Signature et sceau » dans les réglages

**Files:**
- Create: `src/views/reglages-signature.js`
- Modify: `src/views/reglages.js`, `src/styles.css`

**Interfaces:**
- Consumes: `chargerSignature`, `enregistrerSignature`, `preparerImageSignature`.
- Produces: `monterBlocSignature(racine: HTMLElement): Promise<void>`, appelé sous le formulaire des réglages.

- [ ] **Step 1:** Choix « Deux images » / « Une seule image », imports du choix en cours, aperçu, Remplacer, Retirer, bouton « Enregistrer la signature ». Changer de choix conserve les trois images. Une erreur d'import s'affiche et garde l'image en place. Rappel affiché : « Accord écrit du Recteur requis. »
- [ ] **Step 2:** `npm run build` → réussi. Essai navigateur en tâche 6.
- [ ] **Step 3:** Commit `feat: import de la signature et du sceau dans les réglages`.

### Task 5: Page carte, impression et page de test

**Files:**
- Modify: `src/views/carte.js`, `src/views/test-impression.js`, `src/data/cartes.js`
- Test: `tests/rules/firestore.test.mjs`

**Interfaces:**
- Consumes: `chargerSignature`, `preparerCarte`, `imagesManquantes`.
- Produces: `enregistrerImpression({ agentId, face, utilisateur, nomRecteur })` : au recto, met aussi `verifications/{id}.nomRecteur` à jour.

- [ ] **Step 1: Test de règles** : `saisie` peut changer `nomRecteur` d'une fiche publique `imprimee`, et pas d'une fiche `suspendue`.
- [ ] **Step 2:** Page carte : charger la signature (une erreur de lecture bloque la page, pour ne jamais imprimer sans signature par accident) ; avertissement listant `imagesManquantes` ; au clic sur Imprimer, recharger réglages et signature puis reconstruire la carte.
- [ ] **Step 3:** Page de test : deux ou une fausses images SVG marquées SPÉCIMEN selon le mode en cours.
- [ ] **Step 4:** `npm test`, `npm run test:rules` (22/22), `npm run build` → réussis.
- [ ] **Step 5:** Commit `feat: impression avec la signature en vigueur`.

### Task 6: Essai complet et mode d'emploi

**Files:**
- Modify: `LISEZ-MOI.md`

- [ ] **Step 1:** Sur les émulateurs, avec Playwright et de fausses images : importer (deux, puis une), refuser un PDF et un fond foncé, ouvrir une carte, changer le nom du Recteur dans un autre onglet, imprimer (`window.print` neutralisé), vérifier le nom sur `/v/…`. Aucune erreur console.
- [ ] **Step 2:** Capturer le recto avec un nom long et une adresse longue : rien n'est coupé ni recouvert. Envoyer la capture au service numérique.
- [ ] **Step 3:** Documenter l'import dans `LISEZ-MOI.md` (accord du Recteur, feuille blanche, accès des comptes `saisie`).
- [ ] **Step 4:** Commit `docs: mode d'emploi de la signature et du sceau`, puis `git push`.
