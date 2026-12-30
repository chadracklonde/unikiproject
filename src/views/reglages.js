import { getAuthState } from '../auth.js';
import { chargerReglages, enregistrerReglages } from '../data/reglages.js';
import { REGLAGES_DEFAUT, validerReglages, verificationUrl } from '../model.js';
import { escapeHtml, icon } from '../ui.js';
import { monterBlocSignature } from './reglages-signature.js';
import { monterBlocSauvegarde } from './reglages-sauvegarde.js';
import { monterBlocRecherche } from './reglages-recherche.js';
import { monterBlocPreinscription } from './reglages-preinscription.js';

export function vueReglages() {
  return {
    titre: 'Réglages',
    html: `
      <section class="page page-formulaire">
        <div class="chargement-liste" role="status">Chargement des réglages…</div>
      </section>`,
    monter,
  };
}

async function monter() {
  const racine = document.querySelector('.page-formulaire');
  if (!racine) return;

  let reglages;
  try {
    reglages = await chargerReglages();
  } catch (erreur) {
    if (!document.body.contains(racine)) return;
    racine.innerHTML = `
      <div class="panneau panneau-vide">
        <span class="pastille-icone pastille-grande">${icon('alert')}</span>
        <h1 id="titre-page" tabindex="-1">Impossible de charger les réglages</h1>
        <p>${escapeHtml(messageErreur(erreur))}</p>
        <button type="button" class="bouton bouton-secondaire" id="reessayer-reglages">${icon('refresh')} Réessayer</button>
      </div>`;
    document.querySelector('#reessayer-reglages')?.addEventListener('click', monter);
    return;
  }
  if (!document.body.contains(racine)) return;

  racine.innerHTML = gabarit(reglages);
  brancher(racine, reglages);
  const preinscription = document.createElement('div');
  racine.appendChild(preinscription);
  monterBlocPreinscription(preinscription);
  monterBlocSignature(racine);
  const sauvegarde = document.createElement('div');
  racine.appendChild(sauvegarde);
  monterBlocSauvegarde(sauvegarde);
  const recherche = document.createElement('div');
  racine.appendChild(recherche);
  monterBlocRecherche(recherche);
}

function messageErreur(erreur) {
  if (erreur?.code === 'permission-denied') return 'Cette page est réservée à l’administrateur.';
  if (erreur?.code === 'unavailable' || erreur?.code === 'failed-precondition') {
    return 'Connexion au serveur impossible. Vérifiez votre accès à Internet puis réessayez.';
  }
  return 'Une erreur est survenue. Réessayez dans un instant.';
}

function gabarit(reglages) {
  const valeur = reglages || REGLAGES_DEFAUT;
  return `
    <header class="entete-page">
      <div>
        <p class="surtitre">Administration</p>
        <h1 id="titre-page" tabindex="-1">Réglages</h1>
        <p class="intro">Paramètres généraux des cartes et des pages de vérification. Ces réglages sont réservés à l’administrateur.</p>
      </div>
    </header>

    <div id="succes-reglages" class="alerte alerte-succes" role="status" hidden></div>
    <div id="erreur-reglages" class="alerte alerte-erreur" role="alert" tabindex="-1" hidden></div>

    <form id="formulaire-reglages" class="formulaire-fiche" novalidate>
      <section class="bloc-formulaire" aria-labelledby="titre-validite">
        <h2 id="titre-validite">Validité et année académique</h2>
        <div class="grille-champs">
          <div class="champ">
            <label for="dureeValidite">Durée de validité (mois) <span class="requis" aria-hidden="true">*</span></label>
            <input id="dureeValidite" name="dureeValidite" type="number" min="1" max="120" step="1" inputmode="numeric" required value="${escapeHtml(valeur.dureeValidite)}" aria-describedby="dureeValidite-aide dureeValidite-erreur" />
            <p id="dureeValidite-aide" class="aide">Durée ajoutée à la date de délivrance pour calculer la date d’expiration des nouvelles cartes. Elle n’est pas imprimée sur la carte et modifier ce réglage ne change ni les cartes existantes ni les codes QR.</p>
            <p id="dureeValidite-erreur" class="message-erreur" role="alert" hidden></p>
          </div>
          <div class="champ champ-case-seul">
            <div class="champ-case">
              <label class="case-label" for="sansExpiration">
                <input id="sansExpiration" name="sansExpiration" type="checkbox" ${valeur.sansExpiration ? 'checked' : ''} aria-describedby="sansExpiration-aide" />
                <span>Pas de date d’expiration</span>
              </label>
              <p id="sansExpiration-aide" class="aide">Cochée : les fiches enregistrées à partir de maintenant n’expirent pas, et la durée ci-dessus est ignorée. Une carte existante change quand sa fiche est enregistrée de nouveau.</p>
            </div>
          </div>
          <div class="champ champ-case-seul">
            <div class="champ-case">
              <label class="case-label" for="afficherAnnee">
                <input id="afficherAnnee" name="afficherAnnee" type="checkbox" ${valeur.afficherAnnee ? 'checked' : ''} aria-describedby="afficherAnnee-aide afficherAnnee-erreur" />
                <span>Afficher l’année académique sur la carte</span>
              </label>
              <p id="afficherAnnee-aide" class="aide">L’année académique est calculée à partir de la date de délivrance (elle commence en septembre).</p>
              <p id="afficherAnnee-erreur" class="message-erreur" role="alert" hidden></p>
            </div>
          </div>
        </div>
      </section>

      <section class="bloc-formulaire" aria-labelledby="titre-services">
        <h2 id="titre-services">Services</h2>
        <div class="grille-champs">
          <div class="champ champ-plein">
            <label for="services">Services de l’Université <span class="facultatif">(un par ligne)</span></label>
            <textarea id="services" name="services" rows="8" aria-describedby="services-aide services-erreur">${escapeHtml((valeur.services || []).join('\n'))}</textarea>
            <p id="services-aide" class="aide">Ils sont proposés dans la liste déroulante de la fiche d’un agent. La saisie libre reste possible, et les fiches existantes ne changent pas.</p>
            <p id="services-erreur" class="message-erreur" role="alert" hidden></p>
          </div>
        </div>
      </section>

      <section class="bloc-formulaire" aria-labelledby="titre-recteur">
        <h2 id="titre-recteur">Recteur et Université</h2>
        <div class="grille-champs">
          <div class="champ champ-plein">
            <label for="nomRecteur">Nom du Recteur <span class="facultatif">(à renseigner avant impression)</span></label>
            <input id="nomRecteur" name="nomRecteur" type="text" maxlength="120" autocomplete="off" value="${escapeHtml(valeur.nomRecteur)}" placeholder="Ex. : Prof. …" aria-describedby="nomRecteur-aide nomRecteur-erreur" />
            <p id="nomRecteur-aide" class="aide">Nom imprimé sous la signature du Recteur et affiché sur la page de vérification. Une carte réimprimée prend le nom en vigueur.</p>
            <p id="nomRecteur-erreur" class="message-erreur" role="alert" hidden></p>
          </div>
          <div class="champ champ-plein">
            <label for="adresses">Adresses et sites de l’Université</label>
            <textarea id="adresses" name="adresses" rows="3" maxlength="500" aria-describedby="adresses-erreur">${escapeHtml(valeur.adresses)}</textarea>
            <p id="adresses-erreur" class="message-erreur" role="alert" hidden></p>
          </div>
          <div class="champ">
            <label for="siteWeb">Site web de l’Université <span class="requis" aria-hidden="true">*</span></label>
            <input id="siteWeb" name="siteWeb" type="url" inputmode="url" required autocomplete="off" value="${escapeHtml(valeur.siteWeb)}" placeholder="https://univ-kindu.ac.cd" aria-describedby="siteWeb-erreur" />
            <p id="siteWeb-erreur" class="message-erreur" role="alert" hidden></p>
          </div>
          <div class="champ">
            <label for="adresseVerification">Adresse de base du code QR <span class="requis" aria-hidden="true">*</span></label>
            <input id="adresseVerification" name="adresseVerification" type="url" inputmode="url" required autocomplete="off" value="${escapeHtml(valeur.adresseVerification)}" placeholder="https://unikiagents.web.app" aria-describedby="adresseVerification-aide adresseVerification-erreur" />
            <p id="adresseVerification-aide" class="aide">Chaque code QR contient cette adresse suivie de <code>/v/</code> et de l’identifiant aléatoire de la carte : <span id="apercu-qr" class="apercu-qr"></span></p>
            <p id="adresseVerification-erreur" class="message-erreur" role="alert" hidden></p>
          </div>
        </div>
        <p class="aide">Cette adresse doit être confirmée par l’Université avant toute impression réelle des cartes.</p>
      </section>

      <div class="actions-formulaire">
        <button type="submit" id="bouton-reglages" class="bouton bouton-principal">Enregistrer les réglages</button>
        <a class="bouton bouton-secondaire" href="/" data-link>Retour à l’accueil</a>
      </div>
    </form>`;
}

function brancher(racine, reglagesInitiaux) {
  const formulaire = racine.querySelector('#formulaire-reglages');
  const bouton = racine.querySelector('#bouton-reglages');
  const succes = racine.querySelector('#succes-reglages');
  const erreurGlobale = racine.querySelector('#erreur-reglages');
  const champAdresse = racine.querySelector('#adresseVerification');
  const apercuQr = racine.querySelector('#apercu-qr');

  const majApercuQr = () => {
    const adresse = champAdresse.value.trim();
    apercuQr.textContent = adresse
      ? verificationUrl(adresse, 'identifiant-de-la-carte')
      : verificationUrl(REGLAGES_DEFAUT.adresseVerification, 'identifiant-de-la-carte');
  };
  majApercuQr();

  const champs = [
    'dureeValidite',
    'afficherAnnee',
    'services',
    'nomRecteur',
    'adresses',
    'siteWeb',
    'adresseVerification',
  ];

  const lireValeurs = () => ({
    dureeValidite: formulaire.querySelector('#dureeValidite').value,
    afficherAnnee: formulaire.querySelector('#afficherAnnee').checked,
    sansExpiration: formulaire.querySelector('#sansExpiration').checked,
    nomRecteur: formulaire.querySelector('#nomRecteur').value,
    services: formulaire.querySelector('#services').value,
    adresses: formulaire.querySelector('#adresses').value,
    siteWeb: formulaire.querySelector('#siteWeb').value,
    adresseVerification: formulaire.querySelector('#adresseVerification').value,
  });

  const masquerErreur = (id) => {
    const zone = formulaire.querySelector(`#${id}-erreur`);
    const champ = formulaire.querySelector(`#${id}`);
    if (zone) {
      zone.textContent = '';
      zone.hidden = true;
    }
    if (champ) champ.removeAttribute('aria-invalid');
  };

  formulaire.addEventListener('input', (evenement) => {
    const id = evenement.target?.id;
    if (id) masquerErreur(id);
    if (id === 'adresseVerification') majApercuQr();
    succes.hidden = true;
  });

  let enregistrementEnCours = false;

  formulaire.addEventListener('submit', async (evenement) => {
    evenement.preventDefault();
    if (enregistrementEnCours) return;
    succes.hidden = true;
    erreurGlobale.hidden = true;
    for (const id of champs) masquerErreur(id);

    const resultat = validerReglages(lireValeurs());
    if (!resultat.valide) {
      let premier = null;
      for (const [id, message] of Object.entries(resultat.erreurs)) {
        const zone = formulaire.querySelector(`#${id}-erreur`);
        const champ = formulaire.querySelector(`#${id}`);
        if (zone) {
          zone.textContent = message;
          zone.hidden = false;
        }
        if (champ) {
          champ.setAttribute('aria-invalid', 'true');
          premier ??= champ;
        }
      }
      premier?.focus();
      return;
    }

    enregistrementEnCours = true;
    bouton.disabled = true;
    bouton.setAttribute('aria-busy', 'true');
    bouton.textContent = 'Enregistrement…';
    try {
      const utilisateur = getAuthState().user;
      if (!utilisateur) {
        throw new Error('Votre session a expiré. Reconnectez-vous puis réessayez.');
      }
      await enregistrerReglages(resultat.valeurs, utilisateur.uid);
      succes.textContent = 'Réglages enregistrés.';
      succes.hidden = false;
      bouton.disabled = false;
      bouton.removeAttribute('aria-busy');
      bouton.textContent = 'Enregistrer les réglages';
      enregistrementEnCours = false;
    } catch (erreur) {
      erreurGlobale.textContent =
        erreur?.code === 'permission-denied'
          ? 'Enregistrement refusé : ces réglages sont réservés à l’administrateur.'
          : erreur?.message || 'L’enregistrement a échoué. Réessayez.';
      erreurGlobale.hidden = false;
      erreurGlobale.focus();
      bouton.disabled = false;
      bouton.removeAttribute('aria-busy');
      bouton.textContent = 'Enregistrer les réglages';
      enregistrementEnCours = false;
    }
  });
}
