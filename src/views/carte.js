import { getAuthState } from '../auth.js';
import { emulatorMode } from '../firebase.js';
import { chargerAgent } from '../data/agents.js';
import { chargerReglages } from '../data/reglages.js';
import {
  changerStatutCarte,
  confirmerImpression,
  enregistrerImpression,
  ficheAImprimer,
  listerImpressions,
  verifierImprimable,
  remplacerCarte,
} from '../data/cartes.js';
import { chargerSignature } from '../data/signature.js';
import { chargerPhotosVisibles } from '../data/photos.js';
import {
  abandonnerModification,
  chargerModification,
  validerModification,
} from '../data/modifications.js';
import {
  ajusterApercus,
  ajusterCartes,
  preparerCarte,
  preparerFeuilleImpression,
} from '../card.js';
import {
  CATEGORIE_LABELS,
  STATUTS_IMPRIMABLES,
  cardState,
  imagesManquantes,
  carteImprimable,
  differences,
  newVerificationId,
  nomComplet,
  statutLabel,
  transitionAdminAutorisee,
} from '../model.js';
import { escapeHtml, formatDateFr, formatDateHeureFr, icon } from '../ui.js';

export function vueCarte({ id }) {
  return {
    titre: 'Carte de service',
    html: `
      <section class="page page-carte">
        <div class="chargement-liste" role="status">Chargement de la carte…</div>
      </section>`,
    monter: () => monterCarte({ id }),
  };
}

async function monterCarte({ id, annonce = null }) {
  const racine = document.querySelector('.page-carte');
  if (!racine) return;

  let agent;
  let reglages;
  let impressions;
  let carte;
  let signature;
  let modification = null;
  try {
    [agent, reglages] = await Promise.all([chargerAgent(id), chargerReglages()]);
    if (!agent) {
      if (!document.body.contains(racine)) return;
      racine.innerHTML = panneauIntrouvable();
      return;
    }
    // Sans signature lisible, la page s’arrête : jamais d’impression amputée par erreur.
    [impressions, signature, modification] = await Promise.all([
      listerImpressions(id),
      chargerSignature(),
      agent.carteImprimee ? chargerModification(id) : null,
    ]);
    carte = await preparerCarte(ficheAImprimer(agent, modification), reglages, {
      specimen: emulatorMode,
      signature,
    });
  } catch (erreur) {
    if (!document.body.contains(racine)) return;
    racine.innerHTML = panneauErreurChargement(erreur);
    return;
  }
  if (!document.body.contains(racine)) return;

  const estAdmin = getAuthState().role === 'admin';
  // Une correction approuvée peut renouveler une carte expirée.
  const aImprimer = ficheAImprimer(agent, modification);
  const etat = cardState(aImprimer);
  const imprimable = carteImprimable(aImprimer);

  const manquantes = imagesManquantes(signature);
  racine.innerHTML = gabaritCarte({
    agent,
    reglages,
    impressions,
    carte,
    etat,
    imprimable,
    estAdmin,
    annonce,
    specimen: emulatorMode,
    manquantes,
    modification,
  });
  ajusterCartes(racine);
  ajusterApercus(racine);
  const champs = racine.querySelector('.carte-recto .carte-champs');
  if (champs && champs.scrollHeight > champs.clientHeight + 1) {
    racine.querySelector('[data-depassement]').hidden = false;
  }
  if (annonce) window.scrollTo({ top: 0, behavior: 'auto' });

  /* --------------------------- Impression --------------------------- */

  const zoneErreurImpression = racine.querySelector('#erreur-impression');
  const zoneEtatImpression = racine.querySelector('#etat-impression');
  let impressionEnCours = false;

  const desactiverImpression = (desactive) => {
    for (const bouton of racine.querySelectorAll('[data-face]')) bouton.disabled = desactive;
  };

  const lancerImpression = async (face) => {
    if (impressionEnCours) return;
    const utilisateur = getAuthState().user;
    if (!utilisateur) {
      afficherErreur(
        zoneErreurImpression,
        'Votre session a expiré. Reconnectez-vous puis réessayez.'
      );
      return;
    }
    impressionEnCours = true;
    desactiverImpression(true);
    if (zoneErreurImpression) {
      zoneErreurImpression.hidden = true;
      zoneErreurImpression.textContent = '';
    }
    if (zoneEtatImpression) zoneEtatImpression.textContent = 'Préparation de l’impression…';
    const nomFace = face === 'recto' ? 'recto' : 'verso';
    let impressionLancee = false;

    try {
      // Fiche, réglages et signature en vigueur au moment de l’impression.
      const [frais, attente, reglagesActuels, signatureActuelle] = await Promise.all([
        chargerAgent(agent.id),
        chargerModification(agent.id),
        chargerReglages(),
        chargerSignature(),
      ]);
      if (!frais) throw new Error('Fiche introuvable.');
      // Une image retirée depuis l’ouverture de la page : on prévient avant d’imprimer.
      const nouvellesManquantes = imagesManquantes(signatureActuelle);
      if (face === 'recto' && String(nouvellesManquantes) !== String(manquantes)) {
        await monterCarte({
          id: agent.id,
          annonce: 'La signature ou le sceau a changé : vérifiez l’aperçu, puis relancez l’impression.',
        });
        return;
      }
      const fiche = ficheAImprimer(frais, attente);
      // Suspendue, perdue ou revenue en brouillon entre-temps : rien ne sort.
      verifierImprimable(frais, fiche);
      if (face === 'recto' && !fiche.photoUrl) {
        throw new Error('La photo de l’agent n’a pas pu être chargée. Vérifiez votre connexion puis réessayez.');
      }
      // Une carte déjà imprimée reçoit un nouveau code à chaque recto.
      const code =
        face === 'recto' && frais.carteImprimee ? newVerificationId() : frais.verificationId;
      const carteActuelle = await preparerCarte(
        { ...fiche, verificationId: code },
        reglagesActuels,
        { specimen: emulatorMode, signature: signatureActuelle }
      );
      await preparerFeuilleImpression(face === 'recto' ? carteActuelle.recto : carteActuelle.verso);
      if (!document.body.contains(racine)) return;
      if (zoneEtatImpression) zoneEtatImpression.textContent = 'Ouverture de la boîte d’impression…';
      window.print();
      impressionLancee = true;

      let annonceImpression = 'Impression du verso enregistrée.';
      if (face === 'recto') {
        const sortie = await demanderConfirmation({
          titre: 'La carte est-elle bien sortie de l’imprimante ?',
          texte: frais.carteImprimee
            ? 'Répondez « Oui » seulement si la nouvelle carte est bien imprimée : l’ancien code QR cessera aussitôt d’être valide.'
            : 'Répondez « Oui » seulement si la carte est bien imprimée.',
          bouton: 'Oui, elle est sortie',
          annuler: 'Non',
        });
        if (!document.body.contains(racine)) return;
        if (!sortie) {
          impressionEnCours = false;
          desactiverImpression(false);
          if (zoneEtatImpression) {
            zoneEtatImpression.textContent = frais.carteImprimee
              ? 'Rien n’a été enregistré : l’ancien code QR reste valable.'
              : 'Impression non confirmée : relancez-la si nécessaire.';
          }
          return;
        }
        const donnees = {
          agentId: agent.id,
          utilisateur,
          verificationId: code,
          ficheLe: frais.modifieLe,
          modificationLe: attente?.approuvee ? attente.modifieLe : null,
          nomRecteur: reglagesActuels.nomRecteur,
        };
        annonceImpression = frais.carteImprimee
          ? 'Nouvelle carte enregistrée : l’ancien code QR n’est plus valide. Remettez la carte à l’agent et récupérez l’ancienne.'
          : 'Impression du recto enregistrée.';
        try {
          await confirmerImpression(donnees);
        } catch (erreur) {
          if (erreur?.message?.includes('modifiée pendant')) throw erreur;
          if (!document.body.contains(racine)) return;
          proposerReessai(donnees, annonceImpression, erreur);
          return;
        }
      } else {
        await enregistrerImpression({ agentId: agent.id, utilisateur });
      }
      if (!document.body.contains(racine)) return;
      await monterCarte({ id: agent.id, annonce: annonceImpression });
    } catch (erreur) {
      if (!document.body.contains(racine)) return;
      impressionEnCours = false;
      desactiverImpression(false);
      if (zoneEtatImpression) zoneEtatImpression.textContent = '';
      const debut = impressionLancee
        ? `L’impression du ${nomFace} a été lancée, mais elle n’a pas pu être enregistrée : `
        : 'L’impression n’a pas pu être lancée : ';
      afficherErreur(
        zoneErreurImpression,
        debut + (erreur?.message || 'réessayez dans un instant.')
      );
    }
  };

  // La carte est sortie mais l’écriture a échoué : on garde son code pour
  // l’enregistrer sans réimprimer. Les boutons d’impression restent inactifs.
  function proposerReessai(donnees, annonce, erreur) {
    if (zoneEtatImpression) zoneEtatImpression.textContent = '';
    zoneErreurImpression.innerHTML = `
      <p>La carte est sortie, mais elle n’a pas pu être enregistrée : ${escapeHtml(erreur?.message || 'erreur inconnue.')}</p>
      <p>Gardez cette page ouverte, rétablissez la connexion puis réessayez. Si vous abandonnez, détruisez la carte sortie : la précédente reste inchangée.</p>
      <button type="button" class="bouton bouton-principal" data-reconfirmer>Réessayer l’enregistrement</button>`;
    zoneErreurImpression.hidden = false;
    zoneErreurImpression.focus();
    zoneErreurImpression.querySelector('[data-reconfirmer]').addEventListener('click', async (evenement) => {
      evenement.currentTarget.disabled = true;
      try {
        await confirmerImpression(donnees);
        if (document.body.contains(racine)) await monterCarte({ id: agent.id, annonce });
      } catch (nouvelleErreur) {
        if (document.body.contains(racine)) proposerReessai(donnees, annonce, nouvelleErreur);
      }
    });
  }

  for (const bouton of racine.querySelectorAll('[data-face]')) {
    bouton.addEventListener('click', () => lancerImpression(bouton.dataset.face));
  }
  for (const bouton of racine.querySelectorAll('[data-apercu]')) {
    const face = bouton.dataset.apercu;
    bouton.addEventListener('click', async () => {
      if (await montrerApercu(face, carte[face])) lancerImpression(face);
    });
  }

  /* ------------------------ Statut (admin) -------------------------- */

  const zoneErreurStatut = racine.querySelector('#erreur-statut');
  let actionStatutEnCours = false;

  const changerStatut = async (nouveauStatut) => {
    if (actionStatutEnCours) return;
    const config = confirmationPour(agent.statut, nouveauStatut);
    const confirme = await demanderConfirmation(config);
    if (!confirme || !document.body.contains(racine)) return;

    const utilisateur = getAuthState().user;
    if (!utilisateur) {
      afficherErreur(
        zoneErreurStatut,
        'Votre session a expiré. Reconnectez-vous puis réessayez.'
      );
      return;
    }
    actionStatutEnCours = true;
    for (const bouton of racine.querySelectorAll('[data-statut], [data-remplacer]')) {
      bouton.disabled = true;
    }
    if (zoneErreurStatut) {
      zoneErreurStatut.hidden = true;
      zoneErreurStatut.textContent = '';
    }

    try {
      const ancienStatut = agent.statut;
      await changerStatutCarte({
        agentId: agent.id,
        nouveauStatut,
        utilisateur,
        ficheLe: agent.modifieLe,
      });
      if (!document.body.contains(racine)) return;
      await monterCarte({
        id: agent.id,
        annonce: messageStatutChange(ancienStatut, nouveauStatut),
      });
    } catch (erreur) {
      if (!document.body.contains(racine)) return;
      actionStatutEnCours = false;
      for (const bouton of racine.querySelectorAll('[data-statut], [data-remplacer]')) {
        bouton.disabled = false;
      }
      afficherErreur(
        zoneErreurStatut,
        erreur?.message || 'Le changement de statut a échoué. Réessayez dans un instant.'
      );
    }
  };

  for (const bouton of racine.querySelectorAll('[data-statut]')) {
    bouton.addEventListener('click', () => changerStatut(bouton.dataset.statut));
  }

  const lancerRemplacement = async () => {
    if (actionStatutEnCours) return;
    const confirme = await demanderConfirmation({
      titre: 'Remplacer la carte ?',
      texte:
        'Une nouvelle carte sera créée avec un nouveau numéro et un nouveau code QR. L’ancien code QR sera définitivement désactivé. La nouvelle carte sera datée d’aujourd’hui et prête à imprimer.',
      bouton: 'Remplacer la carte',
      danger: true,
    });
    if (!confirme || !document.body.contains(racine)) return;

    const utilisateur = getAuthState().user;
    if (!utilisateur) {
      afficherErreur(
        zoneErreurStatut,
        'Votre session a expiré. Reconnectez-vous puis réessayez.'
      );
      return;
    }
    actionStatutEnCours = true;
    for (const bouton of racine.querySelectorAll('[data-statut], [data-remplacer]')) {
      bouton.disabled = true;
    }
    if (zoneErreurStatut) {
      zoneErreurStatut.hidden = true;
      zoneErreurStatut.textContent = '';
    }

    try {
      await remplacerCarte({ agentId: agent.id, utilisateur });
      if (!document.body.contains(racine)) return;
      await monterCarte({
        id: agent.id,
        annonce:
          'Nouvelle carte créée : l’ancien code QR est désactivé et la nouvelle carte est prête à imprimer.',
      });
    } catch (erreur) {
      if (!document.body.contains(racine)) return;
      actionStatutEnCours = false;
      for (const bouton of racine.querySelectorAll('[data-statut], [data-remplacer]')) {
        bouton.disabled = false;
      }
      afficherErreur(
        zoneErreurStatut,
        erreur?.message || 'Le remplacement de la carte a échoué. Réessayez dans un instant.'
      );
    }
  };

  /* ------------------- Modification en attente ---------------------- */

  const traiterModification = async (action, annonceModification, confirmation) => {
    if (confirmation && !(await demanderConfirmation(confirmation))) return;
    const utilisateur = getAuthState().user;
    const boutons = racine.querySelectorAll(
      '[data-valider-modification], [data-abandonner-modification]'
    );
    for (const bouton of boutons) bouton.disabled = true;
    try {
      await action({ agentId: agent.id, modificationLe: modification.modifieLe, utilisateur });
      if (!document.body.contains(racine)) return;
      await monterCarte({ id: agent.id, annonce: annonceModification });
    } catch (erreur) {
      if (!document.body.contains(racine)) return;
      for (const bouton of boutons) bouton.disabled = false;
      afficherErreur(
        racine.querySelector('#erreur-modification'),
        erreur?.message || 'L’action a échoué. Réessayez dans un instant.'
      );
    }
  };

  racine.querySelector('[data-valider-modification]')?.addEventListener('click', () =>
    traiterModification(
      validerModification,
      'Modification validée : réimprimez la carte pour l’appliquer.'
    )
  );
  racine.querySelector('[data-abandonner-modification]')?.addEventListener('click', () =>
    traiterModification(abandonnerModification, 'Modification abandonnée.', {
      titre: 'Abandonner la modification ?',
      texte: 'Les informations saisies seront perdues. La carte actuelle reste inchangée.',
      bouton: 'Abandonner',
      danger: true,
    })
  );

  const boutonRemplacement = racine.querySelector('[data-remplacer]');
  if (boutonRemplacement) {
    boutonRemplacement.addEventListener('click', lancerRemplacement);
  }
}

/* ------------------------------------------------------------------ */
/* Gabarit                                                             */
/* ------------------------------------------------------------------ */

function gabaritCarte({
  agent,
  reglages,
  impressions,
  carte,
  etat,
  imprimable,
  estAdmin,
  annonce,
  specimen,
  manquantes = [],
  modification = null,
}) {
  const nom = nomComplet(agent);
  const libelle = etat === 'expiree' ? 'Expirée' : statutLabel(agent.statut);
  const classeBadge = etat === 'valide' || etat === 'inconnue' ? 'valide' : etat;
  const actions = estAdmin ? actionsAdmin(agent) : [];
  const peutRemplacer = estAdmin && agent.statut === 'perdue';
  const anneeAffichee = reglages.afficherAnnee !== false;
  const urlAgent = `/agents/${encodeURIComponent(agent.id)}`;
  // En mode émulateur, l’aperçu de la page publique pointe vers l’application locale.
  const urlApercu = emulatorMode
    ? `/v/${encodeURIComponent(agent.verificationId)}`
    : carte.url;

  const alerteAnnonce = annonce
    ? `<div class="alerte alerte-succes" role="status">${icon('check')}<p>${escapeHtml(annonce)}</p></div>`
    : '';

  const gestionAdmin = estAdmin
    ? `<div class="gestion-statut">
        <h3>Gestion du statut</h3>
        <p class="aide">Réservé à l’administrateur. Le nouveau statut s’applique immédiatement au code QR.</p>
        <div id="erreur-statut" class="alerte alerte-erreur" role="alert" tabindex="-1" hidden></div>
        ${
          actions.length || peutRemplacer
            ? `<div class="actions-carte" id="actions-statut">
                ${
                  peutRemplacer
                    ? `<button type="button" class="bouton bouton-principal" data-remplacer>${icon('refresh')} Remplacer la carte</button>`
                    : ''
                }
                ${actions
                  .map(
                    (action) =>
                      `<button type="button" class="bouton ${action.classe}" data-statut="${action.statut}">${icon(action.icone)} ${escapeHtml(action.libelle)}</button>`
                  )
                  .join('')}
              </div>`
            : '<p class="aide">Aucune action de statut n’est possible pour une carte annulée.</p>'
        }
      </div>`
    : '';

  return `
    <a class="retour" href="${urlAgent}" data-link>${icon('arrowLeft')} Fiche de l’agent</a>

    <header class="entete-page">
      <div>
        <p class="surtitre">Carte de service</p>
        <h1 id="titre-page" tabindex="-1">${escapeHtml(nom)}</h1>
        <p class="entete-carte-meta">
          <span>N° <strong>${escapeHtml(agent.numeroCarte)}</strong></span>
          <span class="badge badge-${classeBadge}">${escapeHtml(libelle)}</span>
        </p>
      </div>
    </header>

    <div class="disposition-carte">
      ${alerteAnnonce}
      ${
        manquantes.length
          ? `<div class="alerte alerte-avertissement" role="status">${icon('alert')}<p>Il manque : ${escapeHtml(manquantes.join(', '))}. La carte sera imprimée avec un espace vide. L’administrateur peut l’importer dans les réglages.</p></div>`
          : ''
      }

      ${htmlModification({ agent, modification, estAdmin })}
      <div class="alerte alerte-avertissement" role="status" data-depassement hidden>${icon('alert')}<p>Un texte dépasse de la carte : raccourcissez la fiche.</p></div>

      <section class="panneau panneau-apercu-carte" aria-labelledby="titre-apercu-carte">
        <h2 id="titre-apercu-carte">Aperçu de la carte</h2>
        <p class="aide">Modèle « Officiel » horizontal, format CR80 (85,6 × 54 mm), recto et verso. L’impression est lancée à l’échelle réelle via le pilote de l’imprimante.</p>
        <div class="grille-apercus">
          <figure class="apercu-carte">
            <div class="carte-scene" role="group" aria-label="Recto de la carte">${carte.recto}</div>
            <figcaption>Recto</figcaption>
          </figure>
          <figure class="apercu-carte">
            <div class="carte-scene" role="group" aria-label="Verso de la carte">${carte.verso}</div>
            <figcaption>Verso</figcaption>
          </figure>
        </div>
        ${
          specimen
            ? '<p class="aide note-specimen">Mode émulateur : les cartes portent la mention « SPÉCIMEN » et ne doivent pas être utilisées comme cartes réelles.</p>'
            : ''
        }
      </section>

      <div class="grille-carte-details">
        <section class="panneau" aria-labelledby="titre-impression">
          <h2 id="titre-impression">Impression</h2>
          ${contenuImpression({ agent, etat, imprimable, estAdmin })}
          <div id="erreur-impression" class="alerte alerte-erreur" role="alert" tabindex="-1" hidden></div>
        </section>

        <section class="panneau" aria-labelledby="titre-infos-carte">
          <h2 id="titre-infos-carte">Informations de la carte</h2>
          <dl class="info-carte">
            <div>
              <dt>Numéro de carte</dt>
              <dd>${escapeHtml(agent.numeroCarte)}</dd>
            </div>
            <div>
              <dt>Statut</dt>
              <dd><span class="badge badge-${classeBadge}">${escapeHtml(libelle)}</span></dd>
            </div>
            <div>
              <dt>Délivrée le</dt>
              <dd>${escapeHtml(formatDateFr(agent.dateDelivrance))}</dd>
            </div>
            <div>
              <dt>Expire le</dt>
              <dd>${agent.dateExpiration ? escapeHtml(formatDateFr(agent.dateExpiration)) : 'Sans expiration'}</dd>
            </div>
            <div>
              <dt>Année académique</dt>
              <dd>${escapeHtml(agent.anneeAcademique || '—')}${anneeAffichee ? '' : ' <span class="aide-inline">(non imprimée)</span>'}</dd>
            </div>
            <div>
              <dt>Année d’engagement</dt>
              <dd>${escapeHtml(agent.anneeEngagement || '—')}</dd>
            </div>
            <div class="info-carte-large">
              <dt>Adresse du code QR</dt>
              <dd>
                <code class="url-verification">${escapeHtml(carte.url)}</code>
                <a class="lien-page-publique" href="${escapeHtml(urlApercu)}" target="_blank" rel="noopener">
                  ${icon('external')} Ouvrir la page publique
                </a>
              </dd>
            </div>
          </dl>
          ${gestionAdmin}
        </section>
      </div>

      <section class="panneau" aria-labelledby="titre-historique-impressions">
        <h2 id="titre-historique-impressions">Historique des impressions</h2>
        ${htmlHistorique(impressions)}
      </section>
    </div>`;
}

function valeurLisible(champ, valeur) {
  if (champ.startsWith('date')) return formatDateFr(valeur);
  if (champ === 'categorie') return CATEGORIE_LABELS[valeur] || valeur;
  if (typeof valeur === 'boolean') return valeur ? 'Oui' : 'Non';
  return valeur === '' || valeur === undefined ? '(vide)' : String(valeur);
}

function htmlModification({ agent, modification, estAdmin }) {
  if (!modification) return '';
  const lignes = differences(agent, modification).map(({ champ, libelle, avant, apres }) => {
    const montrer = (valeur) =>
      champ === 'photoChemin'
        ? `<img class="vignette-agent" data-photo="${escapeHtml(valeur)}" alt="" width="46" height="59" />`
        : escapeHtml(valeurLisible(champ, valeur));
    return `<li><strong>${escapeHtml(libelle)}</strong> : ${montrer(avant)} → ${montrer(apres)}</li>`;
  });
  const enVigueur = STATUTS_IMPRIMABLES.includes(agent.statut);
  const etat = modification.approuvee
    ? 'Modification validée : la prochaine impression du recto ou le remplacement portera ces informations.'
    : `Modification en attente de validation par l’administrateur. ${
        enVigueur
          ? 'La carte actuelle reste valable.'
          : `La carte actuelle n’est pas valide (${escapeHtml(statutLabel(agent.statut).toLowerCase())}).`
      }`;
  const boutons = estAdmin
    ? `<div class="actions-carte">
        ${modification.approuvee ? '' : `<button type="button" class="bouton bouton-principal" data-valider-modification>${icon('check')} Valider la modification</button>`}
        <button type="button" class="bouton bouton-secondaire" data-abandonner-modification>Abandonner</button>
      </div>`
    : '';
  return `
    <section class="panneau" data-modification aria-labelledby="titre-modification">
      <h2 id="titre-modification">Modification de la carte</h2>
      <p>${etat}</p>
      <ul>${lignes.join('') || '<li>Aucune différence avec la carte actuelle.</li>'}</ul>
      <div id="erreur-modification" class="alerte alerte-erreur" role="alert" tabindex="-1" hidden></div>
      ${boutons}
    </section>`;
}

function contenuImpression({ agent, etat, imprimable, estAdmin }) {
  if (!imprimable) {
    const alerte = alerteStatut({ agent, etat, estAdmin });
    return `<div class="alerte alerte-${alerte.type}">${icon(alerte.icone)}<p>${escapeHtml(alerte.texte)}</p></div>`;
  }

  return `
    <p>${
      agent.carteImprimee
        ? 'Cette carte a déjà été imprimée. Réimprimer le recto crée un nouveau code QR : l’ancienne carte devient « Non valide » quand vous confirmez que la nouvelle est sortie.'
        : 'La carte est validée. Imprimez le recto, retirez et retournez la carte, puis imprimez le verso.'
    }</p>
    <ol class="etapes-impression">
      <li class="etape-impression">
        <span class="etape-numero" aria-hidden="true">1</span>
        <div class="etape-contenu">
          <h3>Recto</h3>
          <p>Lancez l’impression du recto sur la carte CR80.</p>
          <div class="actions-impression">
            <button type="button" class="bouton bouton-secondaire" data-apercu="recto">Aperçu</button>
            <button type="button" id="imprimer-recto" class="bouton bouton-principal" data-face="recto">
              ${icon('printer')} Imprimer le recto
            </button>
          </div>
        </div>
      </li>
      <li class="etape-impression">
        <span class="etape-numero" aria-hidden="true">2</span>
        <div class="etape-contenu">
          <h3>Verso</h3>
          <p>Retirez la carte, retournez-la et replacez-la dans le bac, puis lancez le verso.</p>
          <div class="actions-impression">
            <button type="button" class="bouton bouton-secondaire" data-apercu="verso">Aperçu</button>
            <button type="button" id="imprimer-verso" class="bouton bouton-secondaire" data-face="verso">
              ${icon('printer')} Imprimer le verso
            </button>
          </div>
        </div>
      </li>
    </ol>
    <p id="etat-impression" class="aide" aria-live="polite"></p>
    <div class="aide-impression">
      <p><strong>À lancer depuis l’ordinateur relié à l’imprimante Evolis Primacy.</strong></p>
      <p><strong>Boîte d’impression :</strong> format CR80 85,6 × 54 mm, marges « aucune », échelle 100 %, graphiques d’arrière-plan activés, en-têtes et pieds de page désactivés.</p>
    </div>`;
}

function alerteStatut({ agent, etat, estAdmin }) {
  if (etat === 'brouillon') {
    return {
      type: 'avertissement',
      icone: 'alert',
      texte: estAdmin
        ? 'Carte en brouillon : validez-la pour permettre son impression.'
        : 'Carte en brouillon : elle doit être validée par l’administrateur avant impression.',
    };
  }
  if (etat === 'expiree') {
    return {
      type: 'avertissement',
      icone: 'alert',
      texte: `Carte expirée le ${formatDateFr(agent.dateExpiration)} : elle n’est plus valide et ne peut plus être imprimée. Mettez à jour la date de délivrance de la fiche ou créez une nouvelle carte.`,
    };
  }
  if (etat === 'suspendue') {
    return {
      type: 'erreur',
      icone: 'pause',
      texte:
        'Carte suspendue : le code QR est désactivé et l’impression est bloquée. L’administrateur peut la réactiver.',
    };
  }
  if (etat === 'perdue') {
    return {
      type: 'erreur',
      icone: 'alert',
      texte: estAdmin
        ? 'Carte déclarée perdue : le code QR est désactivé. Vous pouvez la remplacer par une nouvelle carte ou l’annuler.'
        : 'Carte déclarée perdue : le code QR est désactivé.',
    };
  }
  if (etat === 'annulee') {
    return {
      type: 'erreur',
      icone: 'ban',
      texte: 'Carte annulée : le code QR est désactivé.',
    };
  }
  return {
    type: 'avertissement',
    icone: 'alert',
    texte: 'Cette carte ne peut pas être imprimée dans son état actuel.',
  };
}

function actionsAdmin(agent) {
  const actions = [];
  if (transitionAdminAutorisee(agent.statut, 'validee')) {
    const reactivation = agent.statut === 'suspendue';
    actions.push({
      statut: 'validee',
      libelle: reactivation ? 'Réactiver la carte' : 'Valider la carte',
      classe: 'bouton-principal',
      icone: reactivation ? 'play' : 'check',
    });
  }
  if (transitionAdminAutorisee(agent.statut, 'suspendue')) {
    actions.push({
      statut: 'suspendue',
      libelle: 'Suspendre la carte',
      classe: 'bouton-secondaire',
      icone: 'pause',
    });
  }
  if (transitionAdminAutorisee(agent.statut, 'perdue')) {
    actions.push({
      statut: 'perdue',
      libelle: 'Déclarer perdue',
      classe: 'bouton-secondaire',
      icone: 'alert',
    });
  }
  if (transitionAdminAutorisee(agent.statut, 'annulee')) {
    actions.push({
      statut: 'annulee',
      libelle: 'Annuler la carte',
      classe: 'bouton-danger',
      icone: 'ban',
    });
  }
  return actions;
}

function htmlHistorique(impressions) {
  if (!impressions.length) {
    return '<p class="aide">Aucune impression enregistrée pour cette carte.</p>';
  }
  const rectos = impressions.filter((impression) => impression.face === 'recto').length;
  const versos = impressions.filter((impression) => impression.face === 'verso').length;
  const pluriel = (nombre, mot) => `${nombre} ${mot}${nombre > 1 ? 's' : ''}`;
  return `
    <p class="aide">${pluriel(rectos, 'recto')} · ${pluriel(versos, 'verso')} enregistré${impressions.length > 1 ? 's' : ''}.</p>
    <ol class="liste-impressions">
      ${impressions
        .map((impression) => {
          const face = impression.face === 'verso' ? 'Verso' : 'Recto';
          const date = formatDateHeureFr(impression.date) || 'Date inconnue';
          const acteur =
            impression.acteurNom ||
            (impression.acteur ? `${impression.acteur.slice(0, 8)}…` : '—');
          return `
            <li class="entree-impression">
              <span class="badge-face">${face}</span>
              <span class="entree-impression-details">${escapeHtml(date)} · Compte : ${escapeHtml(acteur)}</span>
            </li>`;
        })
        .join('')}
    </ol>`;
}

function confirmationPour(actuel, nouveau) {
  if (nouveau === 'validee') {
    if (actuel === 'suspendue') {
      return {
        titre: 'Réactiver la carte ?',
        texte:
          'La carte redeviendra valide immédiatement sur la page publique de vérification. Le code QR reste inchangé.',
        bouton: 'Réactiver la carte',
        danger: false,
      };
    }
    return {
      titre: 'Valider la carte ?',
      texte: 'La carte deviendra valide et pourra être imprimée. Le code QR reste inchangé.',
      bouton: 'Valider la carte',
      danger: false,
    };
  }
  if (nouveau === 'suspendue') {
    return {
      titre: 'Suspendre la carte ?',
      texte:
        'Le code QR indiquera immédiatement que la carte n’est pas valide. Vous pourrez la réactiver plus tard.',
      bouton: 'Suspendre la carte',
      danger: true,
    };
  }
  if (nouveau === 'perdue') {
    return {
      titre: 'Déclarer la carte perdue ?',
      texte:
        'La carte sera signalée comme perdue et son code QR ne sera plus valide. La carte pourra ensuite être remplacée par une nouvelle carte ou annulée.',
      bouton: 'Déclarer perdue',
      danger: true,
    };
  }
  return {
    titre: 'Annuler la carte ?',
    texte:
      'La carte sera définitivement annulée et son code QR désactivé. Cette action est irréversible.',
    bouton: 'Annuler la carte',
    danger: true,
  };
}

function messageStatutChange(ancien, nouveau) {
  if (nouveau === 'validee') {
    return ancien === 'suspendue'
      ? 'Carte réactivée : elle est de nouveau valide.'
      : 'Carte validée : elle peut être imprimée.';
  }
  if (nouveau === 'suspendue') return 'Carte suspendue : le code QR n’est plus valide.';
  if (nouveau === 'perdue') return 'Carte déclarée perdue : le code QR n’est plus valide.';
  return 'Carte annulée : le code QR est désactivé.';
}

function demanderConfirmation({ titre, texte, bouton, danger = false, annuler = 'Annuler' }) {
  return new Promise((resolve) => {
    const dialogue = document.createElement('dialog');
    dialogue.className = 'dialogue-confirmation';
    dialogue.setAttribute('aria-labelledby', 'dialogue-titre');
    dialogue.innerHTML = `
      <form method="dialog" class="dialogue-contenu">
        <h2 id="dialogue-titre">${escapeHtml(titre)}</h2>
        <p>${escapeHtml(texte)}</p>
        <div class="dialogue-actions">
          <button type="submit" value="annuler" class="bouton bouton-secondaire">${escapeHtml(annuler)}</button>
          <button type="submit" value="confirmer" class="bouton ${danger ? 'bouton-danger-solide' : 'bouton-principal'}">${escapeHtml(bouton)}</button>
        </div>
      </form>`;

    let termine = false;
    const terminer = (valeur) => {
      if (termine) return;
      termine = true;
      resolve(valeur);
      dialogue.remove();
    };

    dialogue.addEventListener('close', () => terminer(dialogue.returnValue === 'confirmer'));
    dialogue.addEventListener('cancel', (evenement) => {
      evenement.preventDefault();
      dialogue.close('annuler');
    });
    document.body.appendChild(dialogue);

    if (typeof dialogue.showModal === 'function') {
      dialogue.showModal();
    } else {
      terminer(window.confirm(`${titre}\n\n${texte}`));
    }
  });
}

/** Montre une face en grand. Vrai si l’utilisateur demande son impression. */
function montrerApercu(face, html) {
  return new Promise((resolve) => {
    const dialogue = document.createElement('dialog');
    dialogue.className = 'dialogue-confirmation dialogue-apercu';
    dialogue.setAttribute('aria-labelledby', 'apercu-titre');
    dialogue.innerHTML = `
      <form method="dialog" class="dialogue-contenu">
        <h2 id="apercu-titre">Aperçu du ${face}</h2>
        <div class="carte-scene">${html}</div>
        <div class="dialogue-actions">
          <button type="submit" value="annuler" class="bouton bouton-secondaire">Fermer</button>
          <button type="submit" value="confirmer" class="bouton bouton-principal">${icon('printer')} Imprimer le ${face}</button>
        </div>
      </form>`;
    dialogue.addEventListener('close', () => {
      dialogue.remove();
      resolve(dialogue.returnValue === 'confirmer');
    });
    document.body.appendChild(dialogue);
    dialogue.showModal();
    ajusterCartes(dialogue);
    ajusterApercus(dialogue);
  });
}

function afficherErreur(zone, message) {
  if (!zone) return;
  zone.textContent = message;
  zone.hidden = false;
  if (typeof zone.focus === 'function') zone.focus();
}

function panneauIntrouvable() {
  return `
    <a class="retour" href="/agents" data-link>${icon('arrowLeft')} Fiches des agents</a>
    <div class="panneau panneau-vide">
      <span class="pastille-icone pastille-grande">${icon('alert')}</span>
      <h1 id="titre-page" tabindex="-1">Fiche introuvable</h1>
      <p>Cette fiche n’existe pas ou a été supprimée.</p>
      <a class="bouton bouton-secondaire" href="/agents" data-link>Retour à la liste</a>
    </div>`;
}

function messageErreurChargement(erreur) {
  if (erreur?.code === 'permission-denied') return 'Votre compte n’a pas accès à cette fiche.';
  if (erreur?.code === 'unavailable' || erreur?.code === 'deadline-exceeded') {
    return 'Connexion au serveur impossible. Vérifiez votre accès à Internet puis réessayez.';
  }
  return 'Une erreur est survenue. Réessayez dans un instant.';
}

function panneauErreurChargement(erreur) {
  return `
    <a class="retour" href="/agents" data-link>${icon('arrowLeft')} Fiches des agents</a>
    <div class="panneau panneau-vide">
      <span class="pastille-icone pastille-grande">${icon('alert')}</span>
      <h1 id="titre-page" tabindex="-1">Impossible de charger la carte</h1>
      <p>${escapeHtml(messageErreurChargement(erreur))}</p>
      <a class="bouton bouton-secondaire" href="/agents" data-link>Retour à la liste</a>
    </div>`;
}
