import { getAuthState } from '../auth.js';
import { effacerBrouillon, garderBrouillon, lireBrouillon } from '../brouillon.js';
import { chargerAgent, enregistrerFiche, listerAgents } from '../data/agents.js';
import { chargerModification } from '../data/modifications.js';
import {
  chargerPhotoPreinscription, chargerPreinscription, listerPreinscriptions, supprimer,
} from '../data/preinscriptions.js';
import { chargerReglages } from '../data/reglages.js';
import { setFlash } from '../flash.js';
import {
  CATEGORIES,
  CATEGORIE_LABELS,
  STATUTS_MODIFIABLES,
  CHAMPS_ADRESSE,
  VILLE_DEFAUT,
  adresseCarte,
  adresseDetaillee,
  alertesDoublons,
  expirationCarte,
  anneeAcademique,
  dateIsoAujourdHui,
  dateIsoValide,
  fusionner,
  nomComplet,
  statutLabel,
  validerFiche
} from '../model.js';
import {
  RATIO_PHOTO,
  ZOOM_MAX,
  ZOOM_MIN,
  bornerCadrage,
  cadreInitial,
  chargerImageFichier,
  dessinerApercu,
  exporterPhoto
} from '../photo.js';
import { escapeHtml, formatDateFr, icon } from '../ui.js';
import { brancherApercuDirect, gabaritApercuDirect } from './apercu-direct.js';

// « preinscriptionId » : nouvelle fiche déjà remplie par l’agent.
export function vueFormulaireAgent({ id = null, preinscriptionId = null } = {}) {
  const estCreation = !id;
  return {
    titre: estCreation ? 'Nouvelle fiche agent' : 'Modifier la fiche agent',
    html: `
      <section class="page page-formulaire">
        <div class="chargement-liste" role="status">Chargement du formulaire…</div>
      </section>`,
    monter: () => monterFormulaire({ id, estCreation, preinscriptionId }),
  };
}

async function monterFormulaire({ id, estCreation, preinscriptionId }) {
  const racine = document.querySelector('.page-formulaire');
  if (!racine) return;

  let agent = null;
  let reglages;
  let modification = null;
  try {
    [agent, reglages] = await Promise.all([
      estCreation ? Promise.resolve(null) : chargerAgent(id),
      chargerReglages(),
    ]);
    if (agent?.carteImprimee) modification = await chargerModification(id);
  } catch (erreur) {
    if (!document.body.contains(racine)) return;
    racine.innerHTML = `
      <a class="retour" href="/agents" data-link>${icon('arrowLeft')} Fiches des agents</a>
      <div class="panneau panneau-vide">
        <span class="pastille-icone pastille-grande">${icon('alert')}</span>
        <h1 id="titre-page" tabindex="-1">Impossible de charger la fiche</h1>
        <p>${escapeHtml(messageErreurChargement(erreur))}</p>
        <a class="bouton bouton-secondaire" href="/agents" data-link>Retour à la liste</a>
      </div>`;
    return;
  }
  if (!document.body.contains(racine)) return;

  if (!estCreation && !agent) {
    racine.innerHTML = `
      <a class="retour" href="/agents" data-link>${icon('arrowLeft')} Fiches des agents</a>
      <div class="panneau panneau-vide">
        <span class="pastille-icone pastille-grande">${icon('alert')}</span>
        <h1 id="titre-page" tabindex="-1">Fiche introuvable</h1>
        <p>Cette fiche n’existe pas ou a été supprimée.</p>
        <a class="bouton bouton-secondaire" href="/agents" data-link>Retour à la liste</a>
      </div>`;
    return;
  }

  const estAdmin = getAuthState().role === 'admin';
  if (!estCreation && !estAdmin && !STATUTS_MODIFIABLES.includes(agent.statut)) {
    racine.innerHTML = `
      <a class="retour" href="/agents" data-link>${icon('arrowLeft')} Fiches des agents</a>
      <div class="panneau panneau-vide">
        <span class="pastille-icone pastille-grande">${icon('shield')}</span>
        <h1 id="titre-page" tabindex="-1">Fiche non modifiable</h1>
        <p>La carte de <strong>${escapeHtml(nomComplet(agent))}</strong> est au statut
        « ${escapeHtml(statutLabel(agent.statut))} ». Une fiche dans cet état ne peut plus être modifiée.</p>
        <a class="bouton bouton-secondaire" href="/agents" data-link>Retour à la liste</a>
      </div>`;
    return;
  }

  let preinscription = null;
  if (preinscriptionId) {
    try {
      preinscription = await preparerPreinscription(preinscriptionId);
    } catch {
      preinscription = null;
    }
    if (!document.body.contains(racine)) return;
    if (!preinscription) {
      racine.innerHTML = `
        <a class="retour" href="/preinscriptions" data-link>${icon('arrowLeft')} Pré-inscriptions</a>
        <div class="panneau panneau-vide">
          <span class="pastille-icone pastille-grande">${icon('alert')}</span>
          <h1 id="titre-page" tabindex="-1">Pré-inscription introuvable</h1>
          <p>Elle a déjà été enregistrée, remplacée ou supprimée, ou la connexion manque.</p>
          <a class="bouton bouton-secondaire" href="/preinscriptions" data-link>Retour à la liste</a>
        </div>`;
      return;
    }
  }

  // Le formulaire reprend la correction en attente, s’il y en a une.
  construireFormulaire({
    racine,
    agent: agent && {
      ...fusionner(agent, modification),
      enAttente: Boolean(modification),
      modificationLe: modification?.modifieLe,
    },
    reglages,
    estCreation,
    estAdmin,
    preinscription,
  });
}

async function preparerPreinscription(id) {
  const pre = await chargerPreinscription(id);
  if (!pre) return null;
  const [agents, autres, photo] = await Promise.all([
    listerAgents().catch(() => null),
    listerPreinscriptions().catch(() => []),
    pre.avecPhoto ? chargerPhotoPreinscription(id).catch(() => null) : null,
  ]);
  return { pre, photo, alertes: alertesDoublons(pre, agents || [], autres), agentsLus: Boolean(agents) };
}

function gabaritAlertes({ pre, alertes, agentsLus, photo }) {
  const lien = (a) =>
    `<a href="/${a.source === 'agent' ? 'agents' : 'preinscriptions'}/${encodeURIComponent(a.id)}" data-link>${escapeHtml(a.nom)} (${escapeHtml(a.matricule)})</a>`;
  return `
    <div class="alerte alerte-avertissement preinscription-bandeau" role="status">
      <p>Fiche remplie par l’agent. Vérifiez son identité et ses informations avant d’enregistrer.</p>
      ${pre.avecPhoto && !photo ? '<p>Sa photo n’a pas pu être lue : prenez-en une.</p>' : ''}
      ${agentsLus ? '' : '<p>La recherche de doublons n’a pas pu être faite.</p>'}
      ${
        alertes.length
          ? `<p>À vérifier avant d’enregistrer :</p><ul>${alertes
              .map((a) => `<li>${escapeHtml(a.motif)} : ${lien(a)}${a.source === 'agent' ? ', déjà dans la base' : ', autre pré-inscription'}</li>`)
              .join('')}</ul>`
          : ''
      }
      <button type="button" class="bouton bouton-secondaire" data-supprimer-pre>Supprimer cette pré-inscription</button>
    </div>`;
}

function messageErreurChargement(erreur) {
  if (erreur?.code === 'permission-denied') return 'Votre compte n’a pas accès à cette fiche.';
  if (erreur?.code === 'unavailable' || erreur?.code === 'failed-precondition') {
    return 'Connexion au serveur impossible. Vérifiez votre accès à Internet puis réessayez.';
  }
  return 'Une erreur est survenue. Réessayez dans un instant.';
}

/* ------------------------------------------------------------------ */
/* Gabarit                                                             */
/* ------------------------------------------------------------------ */

function attrsHtml(attrs = {}) {
  return Object.entries(attrs)
    .filter(([, valeur]) => valeur !== false && valeur !== null && valeur !== undefined)
    .map(([cle, valeur]) => (valeur === true ? cle : `${cle}="${escapeHtml(valeur)}"`))
    .join(' ');
}

export function champSaisie({
  id,
  label,
  valeur = '',
  type = 'text',
  requis = false,
  plein = false,
  aide = '',
  attrs = {}
}) {
  const describedby = [aide ? `${id}-aide` : null, `${id}-erreur`].filter(Boolean).join(' ');
  return `
    <div class="champ${plein ? ' champ-plein' : ''}">
      <label for="${id}">
        ${escapeHtml(label)}${requis ? ' <span class="requis" aria-hidden="true">*</span>' : ' <span class="facultatif">(facultatif)</span>'}
      </label>
      <input
        id="${id}"
        name="${id}"
        type="${type}"
        value="${escapeHtml(valeur ?? '')}"
        ${requis ? 'required' : ''}
        aria-describedby="${describedby}"
        ${attrsHtml(attrs)}
      />
      ${aide ? `<p id="${id}-aide" class="aide">${escapeHtml(aide)}</p>` : ''}
      <p id="${id}-erreur" class="message-erreur" role="alert" hidden></p>
    </div>`;
}

// Les cinq cases de l’adresse, communes au guichet et à la pré-inscription.
export function champsAdresse(valeurs = {}) {
  const champ = (id, label, maxlength, requis = true) => champSaisie({
    id, label, requis, valeur: valeurs[id] ?? '', attrs: { autocomplete: 'off', maxlength },
  });
  return [
    champ('avenue', 'Avenue', 80),
    champ('numero', 'Numéro de la maison', 20, false),
    champ('quartier', 'Quartier', 60),
    champ('commune', 'Commune', 60),
    champ('ville', 'Ville', 60),
  ].join('');
}

// La case d’accord n’est montrée que s’il y a un e-mail ; champ vidé, elle se décoche.
export function brancherAccordEmail(formulaire) {
  const email = formulaire.querySelector('#emailPro');
  const zone = formulaire.querySelector('[data-accord-email]');
  const suivre = () => {
    zone.hidden = !email.value.trim();
    if (zone.hidden) zone.querySelector('input').checked = false;
  };
  email.addEventListener('input', suivre);
  email.addEventListener('change', suivre);
  suivre();
  return suivre;
}

// Fiche ancienne : son adresse en un seul texte, à recopier dans les cases.
const noteAncienneAdresse = (adresse, gardee) => `
  <div class="alerte alerte-avertissement" role="note" data-ancienne-adresse>
    <p>Adresse enregistrée : <strong>${escapeHtml(adresse)}</strong>.<br>${gardee
      ? 'Elle reste sur la carte tant que les cases ci-dessous sont vides. Pour la détailler, recopiez-la dans les cases.'
      : 'Recopiez-la dans les cases ci-dessous.'}</p>
  </div>`;

export function champSelect({ id, label, valeur, options, requis = true, pleine = false }) {
  return `
    <div class="champ${pleine ? ' champ-plein' : ''}">
      <label for="${id}">
        ${escapeHtml(label)}${requis ? ' <span class="requis" aria-hidden="true">*</span>' : ''}
      </label>
      <select id="${id}" name="${id}" ${requis ? 'required' : ''} aria-describedby="${id}-erreur">
        ${options
          .map(
            (option) =>
              `<option value="${escapeHtml(option.valeur)}"${option.valeur === valeur ? ' selected' : ''}>${escapeHtml(option.libelle)}</option>`
          )
          .join('')}
      </select>
      <p id="${id}-erreur" class="message-erreur" role="alert" hidden></p>
    </div>`;
}

export function caseACocher({ id, label, checked = false, aide = '' }) {
  return `
    <div class="champ-case">
      <label class="case-label" for="${id}">
        <input id="${id}" name="${id}" type="checkbox" ${checked ? 'checked' : ''} aria-describedby="${id}-aide ${id}-erreur" />
        <span>${label}</span>
      </label>
      <p id="${id}-aide" class="aide">${escapeHtml(aide)}</p>
      <p id="${id}-erreur" class="message-erreur" role="alert" hidden></p>
    </div>`;
}

function gabaritFormulaire({ agent, reglages, estCreation, estAdmin, saisie }) {
  const aujourdHui = dateIsoAujourdHui();
  const anneeMax = new Date().getFullYear() + 1;
  // Fiche existante, ou pré-inscription remplie par l’agent.
  const source = agent || saisie;
  const detaillee = adresseDetaillee(source);
  // Adresse sans les cases : elle est gardée tant qu’on ne les remplit pas.
  const ancienne = !detaillee && source?.adresse ? source.adresse : '';
  const valeurs = {
    nom: source?.nom || '',
    postnom: source?.postnom || '',
    prenom: source?.prenom || '',
    dateNaissance: source?.dateNaissance || '',
    ...Object.fromEntries(CHAMPS_ADRESSE.map((champ) => [champ, detaillee ? source[champ] || '' : ''])),
    ville: detaillee ? source.ville : VILLE_DEFAUT,
    fonction: source?.fonction || '',
    grade: source?.grade || '',
    service: source?.service || '',
    categorie: source?.categorie || '',
    matricule: source?.matricule || '',
    anneeEngagement: source?.anneeEngagement ?? '',
    emailPro: source?.emailPro || '',
    consentementEmail: Boolean(source?.consentementEmail),
    dateDelivrance: source?.dateDelivrance || aujourdHui,
    consentementPhoto: Boolean(source?.consentementPhoto ?? saisie?.consentement),
    consentementDonnees: Boolean(source?.consentementDonnees ?? saisie?.consentement),
  };

  const statutActuel = agent?.statut || 'brouillon';
  const badgeClasse =
    statutActuel === 'brouillon' ? 'brouillon' : STATUTS_MODIFIABLES.includes(statutActuel) ? 'valide' : statutActuel;

  return `
    <a class="retour" href="${saisie ? '/preinscriptions' : '/agents'}" data-link>${icon('arrowLeft')} ${saisie ? 'Pré-inscriptions' : 'Fiches des agents'}</a>
    <header class="entete-page${estCreation ? '' : ' entete-page-actions'}">
      <div>
        <p class="surtitre">${estCreation ? 'Nouvelle fiche' : 'Modification'}</p>
        <h1 id="titre-page" tabindex="-1">${estCreation ? 'Nouvelle fiche agent' : escapeHtml(nomComplet(agent))}</h1>
        <p class="intro">${estCreation
          ? 'Renseignez la fiche de l’agent et ajoutez sa photo. Le numéro de carte est attribué automatiquement.'
          : `Numéro de carte : <strong>${escapeHtml(agent.numeroCarte)}</strong>. Le code QR reste le même ; toute modification d’une carte imprimée impose une réimpression.`}</p>
      </div>
      ${
        estCreation
          ? ''
          : `<a class="bouton bouton-secondaire bouton-largeur-auto" href="/agents/${encodeURIComponent(agent.id)}/carte" data-link>${icon('printer')} Carte et impression</a>`
      }
    </header>

    <div id="erreur-formulaire" class="alerte alerte-erreur" role="alert" tabindex="-1" hidden></div>

    <form id="formulaire-agent" class="formulaire-fiche" novalidate>
      <section class="bloc-formulaire" aria-labelledby="titre-identite">
        <h2 id="titre-identite">Identité</h2>
        <div class="grille-champs">
          ${champSaisie({
            id: 'nom',
            label: 'Nom',
            valeur: valeurs.nom,
            requis: true,
            attrs: { autocomplete: 'off', maxlength: 60, autocapitalize: 'characters' },
          })}
          ${champSaisie({
            id: 'postnom',
            label: 'Postnom',
            valeur: valeurs.postnom,
            attrs: { autocomplete: 'off', maxlength: 60 },
          })}
          ${champSaisie({
            id: 'prenom',
            label: 'Prénom',
            valeur: valeurs.prenom,
            requis: true,
            attrs: { autocomplete: 'off', maxlength: 60 },
          })}
          ${champSaisie({
            id: 'dateNaissance',
            label: 'Date de naissance',
            valeur: valeurs.dateNaissance,
            type: 'date',
            requis: true,
            attrs: { max: aujourdHui, min: '1900-01-01' },
          })}
        </div>
      </section>

      <section class="bloc-formulaire" aria-labelledby="titre-adresse">
        <h2 id="titre-adresse">Adresse personnelle</h2>
        <p class="aide">La carte porte l’avenue, le numéro et le quartier. L’adresse n’apparaît jamais sur la page publique de vérification.</p>
        ${ancienne ? noteAncienneAdresse(ancienne, true) : ''}
        <input type="hidden" id="adresse" value="${escapeHtml(ancienne)}" />
        <p id="adresse-erreur" class="message-erreur" role="alert" hidden></p>
        <div class="grille-champs">
          ${champsAdresse(valeurs)}
        </div>
      </section>

      <section class="bloc-formulaire" aria-labelledby="titre-poste">
        <h2 id="titre-poste">Situation professionnelle</h2>
        <div class="grille-champs">
          ${champSaisie({
            id: 'fonction',
            label: 'Fonction',
            valeur: valeurs.fonction,
            requis: true,
            attrs: { autocomplete: 'off', maxlength: 80 },
          })}
          ${champSaisie({
            id: 'grade',
            label: 'Grade',
            valeur: valeurs.grade,
            requis: true,
            attrs: { autocomplete: 'off', maxlength: 80 },
          })}
          ${champSaisie({
            id: 'service',
            label: 'Service d’affectation',
            valeur: valeurs.service,
            requis: true,
            attrs: { autocomplete: 'off', maxlength: 100 },
          })}
          ${champSelect({
            id: 'categorie',
            label: 'Catégorie du personnel',
            valeur: valeurs.categorie,
            options: [
              { valeur: '', libelle: 'Choisir…' },
              ...CATEGORIES.map((categorie) => ({
                valeur: categorie,
                libelle: CATEGORIE_LABELS[categorie],
              })),
            ],
          })}
          ${champSaisie({
            id: 'matricule',
            label: 'Matricule',
            valeur: valeurs.matricule,
            requis: true,
            aide: 'Au moins 2 caractères, sans espace au début. Le matricule est unique dans l’Université.',
            attrs: { autocomplete: 'off', maxlength: 30 },
          })}
          ${champSaisie({
            id: 'anneeEngagement',
            label: 'Année d’engagement',
            valeur: valeurs.anneeEngagement,
            type: 'number',
            attrs: { min: 1950, max: anneeMax, step: 1, inputmode: 'numeric', placeholder: 'Ex. : 2012' },
          })}
        </div>
      </section>

      <section class="bloc-formulaire" aria-labelledby="titre-contact">
        <h2 id="titre-contact">Contact professionnel</h2>
        <div class="grille-champs">
          ${champSaisie({
            id: 'emailPro',
            label: 'E-mail professionnel',
            valeur: valeurs.emailPro,
            type: 'email',
            plein: true,
            attrs: { autocomplete: 'off', inputmode: 'email', maxlength: 120, placeholder: 'prenom.nom@univ-kindu.ac.cd' },
          })}
          <div class="champ-plein" data-accord-email>
            ${caseACocher({
              id: 'consentementEmail',
              label: 'L’agent accepte que son e-mail professionnel apparaisse sur la page publique de vérification.',
              checked: valeurs.consentementEmail,
              aide: 'Si cette case n’est pas cochée, l’e-mail n’est jamais publié, même s’il est renseigné.',
            })}
          </div>
        </div>
      </section>

      <section class="bloc-formulaire" aria-labelledby="titre-carte">
        <h2 id="titre-carte">Carte de service</h2>
        <dl class="info-carte">
          <div>
            <dt>Statut</dt>
            <dd><span class="badge badge-${badgeClasse}">${escapeHtml(statutLabel(statutActuel))}</span></dd>
          </div>
          <div>
            <dt>Numéro de carte</dt>
            <dd>${escapeHtml(estCreation ? 'Attribué à l’enregistrement' : agent.numeroCarte)}</dd>
          </div>
          <div>
            <dt>Date d’expiration</dt>
            <dd id="apercu-expiration">—</dd>
          </div>
          <div>
            <dt>Année académique</dt>
            <dd id="apercu-annee">—</dd>
          </div>
        </dl>
        <div class="grille-champs grille-carte">
          ${champSaisie({
            id: 'dateDelivrance',
            label: 'Date de délivrance',
            valeur: valeurs.dateDelivrance,
            type: 'date',
            requis: true,
            aide: reglages.sansExpiration
              ? 'Les cartes n’ont pas de date d’expiration (réglage de l’administrateur).'
              : `Durée de validité pour les nouvelles cartes : ${reglages.dureeValidite} mois (réglage de l’administrateur, non imprimé sur la carte).`,
            attrs: { min: '2000-01-01' },
          })}
        </div>
        <p class="aide note-statut">${
          estCreation
            ? 'À l’enregistrement, la fiche démarre au statut « Brouillon ». Seul l’administrateur peut ensuite valider la carte.'
            : agent.carteImprimee
              ? `Cette carte est imprimée : elle reste valide avec les informations actuelles. Vos modifications s’appliqueront à la prochaine impression${estAdmin ? '.' : ', après validation par l’administrateur.'}${agent.enAttente ? ' Une modification est déjà en attente : ce formulaire la reprend.' : ''}`
              : agent.statut === 'validee'
                ? estAdmin
                  ? 'La carte est validée. Les modifications de fiche restent possibles avant l’impression.'
                  : 'La carte est validée. Si vous la modifiez, elle repassera en « Brouillon » et devra être revalidée.'
                : agent.statut === 'brouillon'
                  ? 'La fiche est encore un brouillon : elle pourra être modifiée librement avant validation.'
                  : estAdmin
                    ? `La carte est au statut « ${escapeHtml(statutLabel(agent.statut))} ». En tant qu’administrateur, vous pouvez corriger la fiche ; le statut de la carte reste inchangé.`
                    : ''
        }</p>
      </section>

      <section class="bloc-formulaire" aria-labelledby="titre-photo">
        <h2 id="titre-photo">Photo de l’agent</h2>
        <p class="aide">Photo d’identité récente, de face, sur fond clair. Le cadrage est au format 35 × 45 mm sur fond blanc.
        Aucune retouche du visage et aucun détourage automatique ne sont appliqués.</p>

        <div class="zone-photo">
          <div id="apercu-photo" class="apercu-photo" aria-live="polite">
            ${
              agent?.photoUrl
                ? `<img src="${escapeHtml(agent.photoUrl)}" alt="Photo actuelle de l’agent" />`
                : `<span class="apercu-vide">${icon('user')}<span>Photo requise</span></span>`
            }
          </div>
          <div class="actions-photo">
            <button type="button" class="bouton bouton-secondaire" id="bouton-camera">
              ${icon('camera')} Prendre une photo
            </button>
            <button type="button" class="bouton bouton-secondaire" id="bouton-fichier">
              ${icon('upload')} Choisir un fichier
            </button>
            <p id="photo-etat" class="aide" aria-live="polite"></p>
            <p id="photo-erreur" class="message-erreur" role="alert" hidden></p>
            <input id="entree-camera" type="file" accept="image/*" capture="user" class="sr-only" tabindex="-1" aria-hidden="true" />
            <input id="entree-fichier" type="file" accept="image/*" class="sr-only" tabindex="-1" aria-hidden="true" />
          </div>
        </div>

        <div id="zone-recadrage" class="zone-recadrage" hidden>
          <p class="sous-titre-recadrage">Recadrez la photo : faites glisser l’image et ajustez le zoom.</p>
          <div class="cadre-recadrage">
            <canvas id="canvas-recadrage" class="canvas-recadrage" aria-label="Aperçu du recadrage de la photo"></canvas>
          </div>
          <div class="controles-recadrage">
            <label for="zoom-photo">Zoom</label>
            <input id="zoom-photo" type="range" min="${ZOOM_MIN}" max="${ZOOM_MAX}" step="0.01" value="${ZOOM_MIN}" />
            <div class="actions-recadrage">
              <button type="button" class="bouton bouton-principal" id="valider-recadrage">Valider la photo</button>
              <button type="button" class="bouton bouton-secondaire" id="annuler-recadrage">Annuler</button>
            </div>
          </div>
        </div>
      </section>

      <section class="bloc-formulaire" aria-labelledby="titre-consentements">
        <h2 id="titre-consentements">Consentements de l’agent</h2>
        ${caseACocher({
          id: 'consentementPhoto',
          label: 'L’agent consent à l’utilisation de sa photo pour sa carte de service et la page de vérification, consultable avec le code QR ou avec son matricule ou son nom.',
          checked: valeurs.consentementPhoto,
          aide: 'L’original de la photo reste privé ; seule une copie recadrée est publiée sur la page de vérification.',
        })}
        ${caseACocher({
          id: 'consentementDonnees',
          label: 'L’agent consent au traitement de ses données pour l’établissement et le suivi de sa carte de service.',
          checked: valeurs.consentementDonnees,
          aide: 'L’adresse personnelle et la date de naissance restent strictement privées.',
        })}
      </section>

      <p class="aide legende-requis"><span class="requis">*</span> Champs obligatoires</p>

      <div class="actions-formulaire">
        <button type="submit" id="bouton-enregistrer" class="bouton bouton-principal">
          ${estCreation ? 'Enregistrer la fiche' : 'Enregistrer les modifications'}
        </button>
        <a class="bouton bouton-secondaire" href="${saisie ? '/preinscriptions' : '/agents'}" data-link>Annuler</a>
      </div>
    </form>`;
}

// Liste des services des réglages, avec « Autre » pour la saisie libre.
// Le champ « service » reste la seule valeur lue ; la liste ne fait que le remplir.
const AUTRE = '__autre';

function brancherListeService(racine, services) {
  const champ = racine.querySelector('#service');
  if (!services.length || !champ) return () => {};
  champ.insertAdjacentHTML(
    'beforebegin',
    `<select id="service-liste" aria-label="Service d’affectation">
      <option value="">Choisir un service</option>
      ${services.map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('')}
      <option value="${AUTRE}">Autre (saisir)</option>
    </select>`
  );
  const liste = racine.querySelector('#service-liste');
  const synchroniser = () => {
    liste.value = services.includes(champ.value) ? champ.value : champ.value ? AUTRE : '';
    champ.hidden = liste.value !== AUTRE;
  };
  liste.addEventListener('change', () => {
    const autre = liste.value === AUTRE;
    champ.value = autre ? '' : liste.value;
    champ.hidden = !autre;
    champ.dispatchEvent(new Event('input', { bubbles: true }));
    if (autre) champ.focus();
  });
  synchroniser();
  return synchroniser;
}

/* ------------------------------------------------------------------ */
/* Montage et interactions                                             */
/* ------------------------------------------------------------------ */

function construireFormulaire({ racine, agent, reglages, estCreation, estAdmin, preinscription }) {
  const saisie = preinscription?.pre;
  racine.innerHTML = gabaritFormulaire({ agent, reglages, estCreation, estAdmin, saisie });
  racine.classList.add('avec-apercu');
  const majListeService = brancherListeService(racine, reglages.services || []);
  racine.querySelector('#formulaire-agent').insertAdjacentHTML('afterend', gabaritApercuDirect());

  const formulaire = racine.querySelector('#formulaire-agent');
  const erreurGlobale = racine.querySelector('#erreur-formulaire');
  const boutonEnregistrer = racine.querySelector('#bouton-enregistrer');
  const champDelivrance = racine.querySelector('#dateDelivrance');
  if (preinscription) {
    erreurGlobale.insertAdjacentHTML('beforebegin', gabaritAlertes(preinscription));
    racine.querySelector('[data-supprimer-pre]').addEventListener('click', async (evenement) => {
      if (!window.confirm('Supprimer définitivement cette pré-inscription ?')) return;
      evenement.target.disabled = true;
      try {
        await supprimer(saisie);
        setFlash('Pré-inscription supprimée.', 'succes');
        window.dispatchEvent(new CustomEvent('uniki:naviguer', { detail: { chemin: '/preinscriptions', remplacer: true } }));
      } catch {
        evenement.target.disabled = false;
        erreurGlobale.textContent = 'La suppression a échoué. Vérifiez la connexion puis réessayez.';
        erreurGlobale.hidden = false;
      }
    });
  }
  const apercuExpiration = racine.querySelector('#apercu-expiration');
  const apercuAnnee = racine.querySelector('#apercu-annee');

  const majApercuCarte = () => {
    const valeur = champDelivrance.value;
    if (!dateIsoValide(valeur)) {
      apercuExpiration.textContent = '—';
      apercuAnnee.textContent = '—';
      return;
    }
    const inchangee = !estCreation && agent && valeur === agent.dateDelivrance;
    const expiration = expirationCarte(reglages, valeur, inchangee ? agent.dateExpiration : '');
    apercuExpiration.textContent = expiration ? formatDateFr(expiration) : 'Sans expiration';
    apercuAnnee.textContent = (inchangee && agent.anneeAcademique) || anneeAcademique(valeur);
  };
  majApercuCarte();

  /* --------------------------- Erreurs --------------------------- */

  const afficherErreurChamp = (id, message) => {
    const zone = formulaire.querySelector(`#${CSS.escape(id)}-erreur`);
    const champ = formulaire.querySelector(`#${CSS.escape(id)}`);
    if (!zone) return;
    zone.textContent = message;
    zone.hidden = false;
    if (champ) champ.setAttribute('aria-invalid', 'true');
  };

  const masquerErreurChamp = (id) => {
    const zone = formulaire.querySelector(`#${CSS.escape(id)}-erreur`);
    const champ = formulaire.querySelector(`#${CSS.escape(id)}`);
    if (!zone) return;
    zone.textContent = '';
    zone.hidden = true;
    if (champ) champ.removeAttribute('aria-invalid');
  };

  const effacerErreurs = () => {
    for (const zone of formulaire.querySelectorAll('.message-erreur')) {
      zone.textContent = '';
      zone.hidden = true;
    }
    for (const champ of formulaire.querySelectorAll('[aria-invalid="true"]')) {
      champ.removeAttribute('aria-invalid');
    }
    for (const zone of racine.querySelectorAll('.message-erreur')) {
      zone.textContent = '';
      zone.hidden = true;
    }
    erreurGlobale.hidden = true;
    erreurGlobale.textContent = '';
  };

  const focusPremierInvalide = () => {
    const premier = formulaire.querySelector('[aria-invalid="true"]');
    if (premier && typeof premier.focus === 'function') {
      premier.focus();
    }
  };

  /* --------------------------- Champs --------------------------- */

  const champsTexte = [
    'nom',
    'postnom',
    'prenom',
    'dateNaissance',
    'adresse',
    ...CHAMPS_ADRESSE,
    'fonction',
    'grade',
    'service',
    'categorie',
    'matricule',
    'anneeEngagement',
    'emailPro',
    'dateDelivrance',
  ];
  const champsCase = ['consentementEmail', 'consentementPhoto', 'consentementDonnees'];

  const lireValeurs = () => {
    const valeurs = {};
    for (const id of champsTexte) {
      valeurs[id] = formulaire.querySelector(`#${id}`)?.value ?? '';
    }
    for (const id of champsCase) {
      valeurs[id] = Boolean(formulaire.querySelector(`#${id}`)?.checked);
    }
    return valeurs;
  };

  let redessiner = () => {};
  let majAccordEmail = () => {};

  // Nouvelle fiche : la saisie est gardée tant qu’elle n’est pas enregistrée.
  // Une pré-inscription ne touche pas au brouillon de saisie.
  const uid = saisie ? null : getAuthState().user?.uid;
  const garder = () => {
    if (estCreation && uid) garderBrouillon(localStorage, uid, lireValeurs());
  };
  const repris = estCreation && uid ? lireBrouillon(localStorage, uid) : null;
  if (repris) {
    for (const id of champsTexte) {
      const champ = formulaire.querySelector(`#${id}`);
      if (champ && id !== 'adresse' && repris[id]) champ.value = repris[id];
    }
    // Brouillon gardé par une version antérieure : adresse en un seul texte.
    if (repris.adresse && !repris.avenue && !formulaire.querySelector('[data-ancienne-adresse]')) {
      formulaire.querySelector('#adresse').insertAdjacentHTML('beforebegin', noteAncienneAdresse(repris.adresse, false));
    }
    for (const id of champsCase) {
      const champ = formulaire.querySelector(`#${id}`);
      if (champ) champ.checked = Boolean(repris[id]);
    }
    majApercuCarte();
    majListeService();
    formulaire.insertAdjacentHTML(
      'afterbegin',
      `<div class="alerte alerte-avertissement" role="status" data-brouillon><p>Saisie non enregistrée reprise. Ajoutez de nouveau la photo.</p>
        <button type="button" class="bouton bouton-secondaire" data-effacer-brouillon>Effacer</button></div>`
    );
    formulaire.querySelector('[data-effacer-brouillon]').addEventListener('click', () => {
      effacerBrouillon(localStorage, uid);
      formulaire.reset();
      formulaire.querySelector('[data-brouillon]').remove();
      majAccordEmail();
      majApercuCarte();
      majListeService();
      redessiner();
    });
  }
  formulaire.querySelector('.actions-formulaire a')?.addEventListener('click', () => {
    if (estCreation && uid) effacerBrouillon(localStorage, uid);
  });
  majAccordEmail = brancherAccordEmail(formulaire);
  formulaire.addEventListener('input', garder);
  formulaire.addEventListener('change', garder);

  formulaire.addEventListener('input', (evenement) => {
    const id = evenement.target?.id;
    if (!id) return;
    masquerErreurChamp(id);
    if (id === 'dateDelivrance') majApercuCarte();
  });
  formulaire.addEventListener('change', (evenement) => {
    const id = evenement.target?.id;
    if (!id) return;
    masquerErreurChamp(id);
    if (id === 'dateDelivrance') majApercuCarte();
  });

  /* --------------------------- Photo --------------------------- */

  const zoneRecadrage = formulaire.querySelector('#zone-recadrage');
  const canvas = formulaire.querySelector('#canvas-recadrage');
  const zoomInput = formulaire.querySelector('#zoom-photo');
  const boutonValiderPhoto = formulaire.querySelector('#valider-recadrage');
  const boutonAnnulerPhoto = formulaire.querySelector('#annuler-recadrage');
  const entreeCamera = formulaire.querySelector('#entree-camera');
  const entreeFichier = formulaire.querySelector('#entree-fichier');
  const apercuPhoto = formulaire.querySelector('#apercu-photo');
  const photoErreur = formulaire.querySelector('#photo-erreur');
  const photoEtat = formulaire.querySelector('#photo-etat');

  let photoExistante = agent?.photoUrl || '';
  let photoNouvelle = null;
  let urlApercu = null;
  let imageEnCours = null;
  let cadre = null;
  let glisser = null;
  let exportEnCours = false;

  const afficherErreurPhoto = (message) => {
    photoErreur.textContent = message;
    photoErreur.hidden = !message;
  };

  const ficheSaisie = () => {
    const valeurs = lireValeurs();
    const inchangee = !estCreation && agent && valeurs.dateDelivrance === agent.dateDelivrance;
    return {
      ...valeurs,
      adresse: adresseCarte(valeurs) || valeurs.adresse,
      numeroCarte: agent?.numeroCarte || '',
      anneeAcademique:
        (inchangee && agent.anneeAcademique) ||
        (dateIsoValide(valeurs.dateDelivrance) ? anneeAcademique(valeurs.dateDelivrance) : ''),
      photoUrl: urlApercu || photoExistante,
    };
  };

  const afficherApercu = () => {
    if (urlApercu) {
      URL.revokeObjectURL(urlApercu);
      urlApercu = null;
    }
    if (photoNouvelle) {
      urlApercu = URL.createObjectURL(photoNouvelle.publique);
      apercuPhoto.innerHTML = `<img src="${urlApercu}" alt="Aperçu de la nouvelle photo de l’agent" />`;
    } else if (photoExistante) {
      apercuPhoto.innerHTML = `<img src="${escapeHtml(photoExistante)}" alt="Photo actuelle de l’agent" />`;
    } else {
      apercuPhoto.innerHTML = `<span class="apercu-vide">${icon('user')}<span>Photo requise</span></span>`;
    }
    redessiner();
  };

  const diametreCadre = () => {
    const rect = canvas.getBoundingClientRect();
    const largeur = rect.width || 300;
    const hauteur = rect.height || largeur / RATIO_PHOTO;
    return { largeur, hauteur };
  };

  const fermerRecadrage = () => {
    zoneRecadrage.hidden = true;
    imageEnCours = null;
    cadre = null;
    glisser = null;
    zoomInput.value = String(ZOOM_MIN);
    dessiner();
  };

  const dessiner = () => {
    if (imageEnCours && cadre && !zoneRecadrage.hidden) {
      dessinerApercu(canvas, imageEnCours, cadre);
    }
  };

  const ouvrirRecadrage = async (fichier) => {
    afficherErreurPhoto('');
    try {
      const image = await chargerImageFichier(fichier);
      if (!document.body.contains(formulaire)) return;
      imageEnCours = image;
      zoneRecadrage.hidden = false;
      zoomInput.value = String(ZOOM_MIN);
      await new Promise((resoudre) => requestAnimationFrame(() => requestAnimationFrame(resoudre)));
      if (!imageEnCours || zoneRecadrage.hidden) return;
      const { largeur, hauteur } = diametreCadre();
      cadre = cadreInitial(image, largeur, hauteur);
      dessiner();
      photoEtat.textContent = 'Déplacez l’image puis validez le cadrage.';
    } catch (erreur) {
      imageEnCours = null;
      cadre = null;
      zoneRecadrage.hidden = true;
      afficherErreurPhoto(erreur?.message || 'Impossible de lire cette image.');
    }
  };

  const surChoixFichier = (evenement) => {
    const fichier = evenement.target.files?.[0];
    evenement.target.value = '';
    if (fichier) ouvrirRecadrage(fichier);
  };

  formulaire.querySelector('#bouton-camera').addEventListener('click', () => entreeCamera.click());
  formulaire.querySelector('#bouton-fichier').addEventListener('click', () => entreeFichier.click());
  entreeCamera.addEventListener('change', surChoixFichier);
  entreeFichier.addEventListener('change', surChoixFichier);

  canvas.addEventListener('pointerdown', (evenement) => {
    if (!imageEnCours || !cadre) return;
    evenement.preventDefault();
    canvas.setPointerCapture?.(evenement.pointerId);
    glisser = {
      id: evenement.pointerId,
      x: evenement.clientX,
      y: evenement.clientY,
      cadre: { ...cadre },
    };
  });

  canvas.addEventListener('pointermove', (evenement) => {
    if (!glisser || evenement.pointerId !== glisser.id || !imageEnCours) return;
    const { largeur, hauteur } = diametreCadre();
    cadre = bornerCadrage(imageEnCours, largeur, hauteur, {
      zoom: glisser.cadre.zoom,
      x: glisser.cadre.x + (evenement.clientX - glisser.x),
      y: glisser.cadre.y + (evenement.clientY - glisser.y),
    });
    dessiner();
  });

  const terminerGlisser = (evenement) => {
    if (glisser && (evenement.pointerId === glisser.id || evenement.type === 'pointercancel')) {
      glisser = null;
    }
  };
  canvas.addEventListener('pointerup', terminerGlisser);
  canvas.addEventListener('pointercancel', terminerGlisser);

  zoomInput.addEventListener('input', () => {
    if (!imageEnCours || !cadre) return;
    const { largeur, hauteur } = diametreCadre();
    const avant = cadre;
    const echelleBase = Math.max(
      largeur / imageEnCours.naturalWidth,
      hauteur / imageEnCours.naturalHeight
    );
    const largeurAvant = imageEnCours.naturalWidth * echelleBase * avant.zoom;
    const hauteurAvant = imageEnCours.naturalHeight * echelleBase * avant.zoom;
    const centreX = (largeur / 2 - avant.x) / largeurAvant;
    const centreY = (hauteur / 2 - avant.y) / hauteurAvant;
    const zoom = Number(zoomInput.value);
    const largeurApres = imageEnCours.naturalWidth * echelleBase * zoom;
    const hauteurApres = imageEnCours.naturalHeight * echelleBase * zoom;
    cadre = bornerCadrage(imageEnCours, largeur, hauteur, {
      zoom,
      x: largeur / 2 - centreX * largeurApres,
      y: hauteur / 2 - centreY * hauteurApres,
    });
    dessiner();
  });

  boutonValiderPhoto.addEventListener('click', async () => {
    if (!imageEnCours || !cadre || exportEnCours) return;
    exportEnCours = true;
    boutonValiderPhoto.disabled = true;
    boutonValiderPhoto.textContent = 'Préparation…';
    try {
      const { largeur, hauteur } = diametreCadre();
      photoNouvelle = await exporterPhoto(imageEnCours, cadre, largeur, hauteur);
      afficherApercu();
      afficherErreurPhoto('');
      photoEtat.textContent = 'Nouvelle photo prête : elle sera enregistrée avec la fiche.';
      fermerRecadrage();
    } catch (erreur) {
      afficherErreurPhoto(erreur?.message || 'Impossible de préparer la photo.');
    } finally {
      exportEnCours = false;
      boutonValiderPhoto.disabled = false;
      boutonValiderPhoto.textContent = 'Valider la photo';
    }
  });

  boutonAnnulerPhoto.addEventListener('click', () => {
    fermerRecadrage();
    photoEtat.textContent = photoNouvelle || photoExistante ? '' : 'Aucune photo pour le moment.';
  });

  /* ------------------------- Enregistrement ------------------------- */

  let enregistrementEnCours = false;

  redessiner = brancherApercuDirect(racine, reglages, ficheSaisie);
  // Photo envoyée par l’agent : déjà au format, reprise comme une nouvelle photo.
  if (preinscription?.photo) {
    (async () => {
      try {
        const image = await chargerImageFichier(preinscription.photo);
        const exportee = await exporterPhoto(image, cadreInitial(image, 350, 450), 350, 450);
        if (!formulaire.isConnected || photoNouvelle) return;
        photoNouvelle = exportee;
        afficherApercu();
        photoEtat.textContent = 'Photo envoyée par l’agent. Reprenez-en une si le fond n’est pas blanc.';
      } catch {
        photoEtat.textContent = 'La photo envoyée est illisible : prenez-en une.';
      }
    })();
  }
  formulaire.addEventListener('input', redessiner);
  formulaire.addEventListener('change', redessiner);

  formulaire.addEventListener('submit', async (evenement) => {
    evenement.preventDefault();
    if (enregistrementEnCours) return;
    effacerErreurs();

    const brut = lireValeurs();
    const resultat = validerFiche(brut);
    const erreurs = { ...resultat.erreurs };

    if (!photoExistante && !photoNouvelle && !agent?.photoChemin) {
      afficherErreurPhoto('Ajoutez la photo de l’agent : prenez une photo ou choisissez un fichier.');
    } else {
      afficherErreurPhoto('');
    }

    for (const [champ, message] of Object.entries(erreurs)) {
      afficherErreurChamp(champ, message);
    }

    if (Object.keys(erreurs).length > 0) {
      focusPremierInvalide();
      return;
    }
    if (!photoExistante && !photoNouvelle && !agent?.photoChemin) {
      formulaire.querySelector('#bouton-fichier').focus();
      return;
    }

    enregistrementEnCours = true;
    boutonEnregistrer.disabled = true;
    boutonEnregistrer.setAttribute('aria-busy', 'true');
    boutonEnregistrer.textContent = 'Enregistrement…';
    erreurGlobale.hidden = true;

    try {
      const utilisateur = getAuthState().user;
      if (!utilisateur) {
        throw new Error('Votre session a expiré. Reconnectez-vous puis réessayez : le texte saisi est conservé.');
      }
      const enregistrement = await enregistrerFiche({
        id: estCreation ? null : agent.id,
        valeurs: brut,
        photo: photoNouvelle,
        reglages,
        utilisateur,
        estAdmin,
        ficheLe: agent?.modifieLe,
        modificationLe: agent?.modificationLe,
      });
      if (estCreation && !saisie) effacerBrouillon(localStorage, utilisateur.uid);
      let restee = false;
      if (saisie) await supprimer(saisie).catch(() => { restee = true; });

      let message = estCreation
        ? `Fiche enregistrée : ${nomComplet(resultat.valeurs)} (carte n° ${enregistrement.numeroCarte}). Statut : brouillon.`
        : 'Modifications enregistrées.';
      if (enregistrement.enAttente) {
        message = enregistrement.approuvee
          ? 'Modification enregistrée : réimprimez la carte pour l’appliquer.'
          : 'Modification enregistrée : l’administrateur doit la valider. La carte actuelle reste valable.';
      } else if (!estCreation && !estAdmin && agent.statut === 'validee') {
        message = 'Modifications enregistrées. La carte repasse en « Brouillon » : elle doit être revalidée.';
      }
      if (restee) message += ' La pré-inscription n’a pas pu être effacée : supprimez-la depuis le guichet.';
      setFlash(message, 'succes');
      window.dispatchEvent(
        new CustomEvent('uniki:naviguer', {
          detail: { chemin: `/agents/${encodeURIComponent(enregistrement.id)}`, remplacer: estCreation },
        })
      );
    } catch (erreur) {
      if (!document.body.contains(formulaire)) return;
      if (erreur?.erreurs) {
        for (const [champ, message] of Object.entries(erreur.erreurs)) {
          afficherErreurChamp(champ, message);
        }
        focusPremierInvalide();
      } else {
        erreurGlobale.textContent =
          erreur?.message || 'L’enregistrement a échoué. Vérifiez votre connexion puis réessayez.';
        erreurGlobale.hidden = false;
        erreurGlobale.focus();
      }
      enregistrementEnCours = false;
      boutonEnregistrer.disabled = false;
      boutonEnregistrer.removeAttribute('aria-busy');
      boutonEnregistrer.textContent = estCreation
        ? 'Enregistrer la fiche'
        : 'Enregistrer les modifications';
    }
  });
}
