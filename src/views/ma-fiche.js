// Page publique /ma-fiche : l’agent pré-remplit sa fiche et reçoit un code QR.
import { ajusterApercus, ajusterCartes, preparerApercuPublic } from '../card.js';
import { envoyer } from '../data/preinscriptions.js';
import { CATEGORIES, CATEGORIE_LABELS, VILLE_DEFAUT, validerPreinscription } from '../model.js';
import { cadreInitial, chargerImageFichier, exporterPhoto } from '../photo.js';
import { enregistrerImage, imageQr, partagerImage } from '../qr-image.js';
import { BARRE_LIENS, SIGNATURE_PIED, icon } from '../ui.js';
import {
  brancherAccordEmail, caseACocher, champSaisie, champSelect, champsAdresse,
} from './agent-form.js';

const TAILLE_PHOTO = 250 * 1024;
const NOM_IMAGE = 'code-uniki-agent.png';

export function entetePublique() {
  return `
    ${BARRE_LIENS}
    <header class="entete-publique">
      <img src="/logo-uniki.png" alt="" width="44" height="52" />
      <div>
        <p class="surtitre">Université de Kindu</p>
        <p class="titre-public">UNIKI Agent</p>
      </div>
    </header>`;
}

function gabarit() {
  const saisie = (id, label, extra = {}) => champSaisie({ id, label, requis: true, ...extra });
  return `
    <div class="page-publique page-ma-fiche" data-page="ma-fiche">
      ${entetePublique()}
      <main id="contenu" class="contenu-public">
        <h1 id="titre-page" tabindex="-1">Remplir ma fiche</h1>
        <p>Réservé aux agents de l’Université. Remplissez vos informations, puis présentez au guichet le code QR que vous recevrez.</p>
        <form id="formulaire-ma-fiche" class="formulaire-fiche" novalidate>
          <section class="bloc-formulaire">
            ${saisie('code', 'Code d’accès', { plein: true, aide: 'Donné par le service numérique.', attrs: { autocomplete: 'off', autocapitalize: 'characters', maxlength: 24 } })}
          </section>
          <section class="bloc-formulaire" aria-labelledby="titre-identite">
            <h2 id="titre-identite">Identité</h2>
            <div class="grille-champs">
              ${saisie('nom', 'Nom', { attrs: { maxlength: 60, autocapitalize: 'characters' } })}
              ${champSaisie({ id: 'postnom', label: 'Postnom', attrs: { maxlength: 60 } })}
              ${saisie('prenom', 'Prénom', { attrs: { maxlength: 60 } })}
              ${saisie('dateNaissance', 'Date de naissance', { type: 'date', attrs: { min: '1900-01-01' } })}
            </div>
          </section>
          <section class="bloc-formulaire" aria-labelledby="titre-adresse">
            <h2 id="titre-adresse">Adresse personnelle</h2>
            <p class="aide">La carte porte l’avenue, le numéro et le quartier. L’adresse n’apparaît jamais sur la page publique de vérification.</p>
            <div class="grille-champs">
              ${champsAdresse({ ville: VILLE_DEFAUT })}
            </div>
          </section>
          <section class="bloc-formulaire" aria-labelledby="titre-poste">
            <h2 id="titre-poste">Situation professionnelle</h2>
            <div class="grille-champs">
              ${saisie('matricule', 'Matricule', { attrs: { autocomplete: 'off', maxlength: 30 } })}
              ${champSelect({
                id: 'categorie',
                label: 'Catégorie du personnel',
                valeur: '',
                options: [{ valeur: '', libelle: 'Choisir…' }, ...CATEGORIES.map((c) => ({ valeur: c, libelle: CATEGORIE_LABELS[c] }))],
              })}
              ${saisie('fonction', 'Fonction', { attrs: { maxlength: 80 } })}
              ${saisie('grade', 'Grade', { attrs: { maxlength: 80 } })}
              ${saisie('service', 'Service d’affectation', { attrs: { maxlength: 100 } })}
              ${champSaisie({ id: 'anneeEngagement', label: 'Année d’engagement', type: 'number', attrs: { min: 1950, inputmode: 'numeric' } })}
              ${champSaisie({ id: 'emailPro', label: 'E-mail professionnel', type: 'email', plein: true, attrs: { maxlength: 120 } })}
              <div class="champ-plein" data-accord-email>
                ${caseACocher({ id: 'consentementEmail', label: 'J’accepte que mon e-mail professionnel apparaisse sur la page publique de vérification.' })}
              </div>
            </div>
          </section>
          <section class="bloc-formulaire" aria-labelledby="titre-photo">
            <h2 id="titre-photo">Photo (facultative)</h2>
            <p class="aide">De face, visage au centre, sur fond blanc. Sans bonne photo, elle sera prise au guichet.</p>
            <input id="photo" type="file" accept="image/*" aria-label="Choisir ou prendre ma photo" />
            <p id="photo-erreur" class="message-erreur" role="alert" hidden></p>
            <div id="photo-apercu" class="apercu-photo" hidden></div>
            <button type="button" class="bouton bouton-secondaire" id="retirer-photo" hidden>Retirer la photo</button>
          </section>
          <section class="bloc-formulaire apercu-carte-public" aria-labelledby="titre-apercu">
            <h2 id="titre-apercu">Aperçu de la carte</h2>
            <div class="carte-scene" role="group" aria-label="Recto de la carte, spécimen"></div>
            <p class="aide">Aperçu sans valeur. Le numéro, la signature et le code QR sont ajoutés par le service numérique.</p>
          </section>
          <section class="bloc-formulaire">
            ${caseACocher({ id: 'consentement', label: 'Je consens à l’utilisation de mes données et de ma photo pour ma carte de service et la page de vérification, consultable avec le code QR ou avec mon matricule ou mon nom.' })}
          </section>
          <div id="message-envoi" class="alerte alerte-erreur" role="alert" tabindex="-1" hidden></div>
          <div id="question-envoi" class="alerte alerte-avertissement question-envoi" role="alert" tabindex="-1" hidden>
            <p></p>
            <button type="button" class="bouton bouton-principal" data-oui></button>
          </div>
          <button type="submit" class="bouton bouton-principal bouton-large">Valider ma fiche</button>
        </form>
        <section id="resultat-qr" class="panneau resultat-qr" hidden aria-labelledby="titre-qr">
          <h2 id="titre-qr" tabindex="-1">Fiche envoyée</h2>
          <p>Gardez ce code et présentez-le au guichet. Si vous modifiez votre fiche, seul le dernier code reste valable.</p>
          <img id="image-qr" alt="Votre code QR de pré-inscription" />
          <div class="actions-qr">
            <button type="button" class="bouton bouton-principal" id="partager-qr">${icon('upload')} Partager</button>
            <button type="button" class="bouton bouton-secondaire" id="garder-qr">Enregistrer l’image</button>
          </div>
        </section>
      </main>
      <footer class="pied pied-public"><p>${SIGNATURE_PIED}</p></footer>
    </div>`;
}

const QUESTIONS = {
  'deja-remplie': {
    texte: 'Une fiche est déjà remplie avec ce matricule. Voulez-vous la remplacer par celle-ci ?',
    bouton: 'Modifier ma fiche',
    choix: { modifier: true },
  },
  'meme-nom': {
    texte: 'Une fiche au même nom et à la même date de naissance existe avec un autre matricule. Voulez-vous la remplacer ? Sinon, vérifiez votre matricule ou passez au guichet.',
    bouton: 'Remplacer l’ancienne fiche',
    choix: { remplacer: true },
  },
};

const REFUS = {
  code: 'Code d’accès refusé. Vérifiez le code, ou la pré-inscription est fermée.',
  'deja-en-base': 'Ce matricule est déjà dans la base des agents. Passez au guichet.',
  date: 'La date de naissance ne correspond pas à la fiche déjà remplie avec ce matricule. Passez au guichet.',
};

export function afficherMaFiche(racine) {
  // Déjà affichée : ne pas effacer la saisie quand l’état du compte change.
  if (racine.querySelector('[data-page="ma-fiche"]')) return;
  document.title = 'Remplir ma fiche — UNIKI Agent';
  racine.innerHTML = gabarit();

  const formulaire = racine.querySelector('#formulaire-ma-fiche');
  const element = (id) => formulaire.querySelector(`#${id}`);
  const bouton = formulaire.querySelector('[type=submit]');
  const message = element('message-envoi');
  const question = element('question-envoi');
  const apercu = element('photo-apercu');
  const retirer = element('retirer-photo');
  let photo = null;
  let choix = {};

  const scene = formulaire.querySelector('.apercu-carte-public .carte-scene');
  let urlPhoto = '';
  let demande = 0;
  const lireSaisie = () =>
    Object.fromEntries(
      [...formulaire.querySelectorAll('input[id]:not([type=file]), select[id]')].map((c) => [
        c.id,
        c.type === 'checkbox' ? c.checked : c.value,
      ])
    );
  const dessiner = async () => {
    const numero = ++demande;
    const jour = new Date().toISOString().slice(0, 10);
    const carte = await preparerApercuPublic(lireSaisie(), urlPhoto, jour);
    if (numero !== demande || !scene.isConnected) return;
    scene.innerHTML = carte.recto;
    ajusterCartes(scene.parentElement);
    ajusterApercus(scene.parentElement);
  };
  const montrerPhoto = (fichier) => {
    if (urlPhoto) URL.revokeObjectURL(urlPhoto);
    urlPhoto = fichier ? URL.createObjectURL(fichier) : '';
    dessiner();
  };
  brancherAccordEmail(formulaire);
  formulaire.addEventListener('input', dessiner);
  dessiner();

  const effacerPhoto = () => {
    photo = null;
    montrerPhoto(null);
    element('photo').value = '';
    apercu.hidden = retirer.hidden = true;
    apercu.innerHTML = '';
  };
  retirer.addEventListener('click', effacerPhoto);

  element('photo').addEventListener('change', async (evenement) => {
    const fichier = evenement.target.files?.[0];
    const erreur = element('photo-erreur');
    erreur.hidden = true;
    if (!fichier) return effacerPhoto();
    try {
      const image = await chargerImageFichier(fichier);
      // Cadrage automatique au centre, format 35 × 45.
      const { original, publique } = await exporterPhoto(image, cadreInitial(image, 350, 450), 350, 450);
      const choisie = original.size <= TAILLE_PHOTO ? original : publique;
      if (choisie.size > TAILLE_PHOTO) throw new Error('Cette photo est trop lourde. Choisissez-en une autre.');
      photo = new Uint8Array(await choisie.arrayBuffer());
      montrerPhoto(choisie);
      apercu.innerHTML = `<img src="${urlPhoto}" alt="Votre photo" />`;
      apercu.hidden = retirer.hidden = false;
    } catch (echec) {
      effacerPhoto();
      erreur.textContent = echec?.message || 'Impossible de lire cette image.';
      erreur.hidden = false;
    }
  });

  const champErreur = (id, texte) => {
    const zone = element(`${id}-erreur`);
    if (!zone) return;
    zone.textContent = texte;
    zone.hidden = !texte;
    element(id)?.toggleAttribute('aria-invalid', Boolean(texte));
  };

  // Toute correction annule la confirmation demandée.
  formulaire.addEventListener('input', (evenement) => {
    champErreur(evenement.target.id, '');
    question.hidden = true;
    message.hidden = true;
    choix = {};
  });

  const dire = (zone, texte) => {
    if (texte) zone.textContent = texte;
    zone.hidden = false;
    zone.focus();
  };

  async function soumettre() {
    message.hidden = question.hidden = true;
    const brut = lireSaisie();
    const { erreurs, valeurs } = validerPreinscription(brut);
    if (!brut.code.trim()) erreurs.code = 'Saisissez le code d’accès.';
    for (const zone of formulaire.querySelectorAll('.message-erreur')) champErreur(zone.id.replace(/-erreur$/, ''), '');
    for (const [id, texte] of Object.entries(erreurs)) champErreur(id, texte);
    if (Object.keys(erreurs).length) return formulaire.querySelector('[aria-invalid]')?.focus();

    bouton.disabled = true;
    bouton.textContent = 'Envoi…';
    try {
      const resultat = await envoyer({ valeurs, code: brut.code, photo, ...choix });
      if (!formulaire.isConnected) return;
      if (resultat.etat === 'envoyee') return await montrerQr(resultat.jeton);
      const demande = QUESTIONS[resultat.etat];
      if (demande) {
        question.querySelector('p').textContent = demande.texte;
        const oui = question.querySelector('[data-oui]');
        oui.textContent = demande.bouton;
        oui.onclick = () => {
          choix = { ...choix, ...demande.choix };
          soumettre();
        };
        dire(question);
      } else {
        dire(message, REFUS[resultat.etat]);
      }
    } catch (echec) {
      dire(
        message,
        echec?.code === 'unavailable'
          ? 'Connexion impossible. Vérifiez Internet puis réessayez : votre saisie est conservée.'
          : 'L’envoi a échoué. Réessayez, ou passez au guichet.'
      );
    } finally {
      bouton.disabled = false;
      bouton.textContent = 'Valider ma fiche';
    }
  }

  async function montrerQr(jeton) {
    const { adresse, blob } = await imageQr(`${window.location.origin}/p/${jeton}`);
    const resultat = racine.querySelector('#resultat-qr');
    resultat.querySelector('#image-qr').src = adresse;
    resultat.querySelector('#partager-qr').onclick = () => partagerImage(blob, NOM_IMAGE);
    resultat.querySelector('#garder-qr').onclick = () => enregistrerImage(blob, NOM_IMAGE);
    formulaire.hidden = true;
    resultat.hidden = false;
    window.scrollTo({ top: 0 });
    resultat.querySelector('#titre-qr').focus();
  }

  formulaire.addEventListener('submit', (evenement) => {
    evenement.preventDefault();
    choix = {};
    soumettre();
  });
}

// Adresse du code QR ouverte sans compte du guichet.
export function afficherPresentation(racine) {
  document.title = 'Code de pré-inscription — UNIKI Agent';
  racine.innerHTML = `
    <div class="page-publique">
      ${entetePublique()}
      <main id="contenu" class="contenu-public">
        <section class="panneau panneau-vide">
          <h1 id="titre-page" tabindex="-1">Présentez ce code au guichet</h1>
        </section>
      </main>
      <footer class="pied pied-public"><p>${SIGNATURE_PIED}</p></footer>
    </div>`;
}
