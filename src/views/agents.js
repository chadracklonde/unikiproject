import { getAuthState } from '../auth.js';
import { listerAgents } from '../data/agents.js';
import { noterExport } from '../data/journal.js';
import { chargerReglages } from '../data/reglages.js';
import { htmlListe, telechargerExcel } from '../export-agents.js';
import { chargerPhotosVisibles } from '../data/photos.js';
import { listerModifications } from '../data/modifications.js';
import {
  CATEGORIES,
  CATEGORIE_LABELS,
  STATUTS,
  cardState,
  nomComplet,
  normaliserTexte,
  statutLabel
} from '../model.js';
import { escapeHtml, icon } from '../ui.js';

export function vueAgents() {
  return {
    titre: 'Fiches des agents',
    html: gabarit(),
    monter,
  };
}

function gabarit() {
  return `
    <section class="page page-agents">
      <header class="entete-page entete-page-actions">
        <div>
          <p class="surtitre">Répertoire</p>
          <h1 id="titre-page" tabindex="-1">Fiches des agents</h1>
          <p class="intro">Créez et mettez à jour les fiches avec photo. Chaque fiche reçoit un numéro de carte automatique et démarre au statut brouillon.</p>
        </div>
        <div class="actions-entete">
          <a class="bouton bouton-principal bouton-ajouter" href="/agents/nouveau" data-link>
            ${icon('plus')} Nouvelle fiche
          </a>
          ${
            getAuthState().role === 'admin'
              ? `<button type="button" class="bouton bouton-secondaire" data-export="excel" disabled>Excel</button>
          <button type="button" class="bouton bouton-secondaire" data-export="pdf" disabled>PDF</button>`
              : ''
          }
        </div>
      </header>

      <div class="barre-filtres" role="search" aria-label="Rechercher et filtrer les fiches">
        <div class="champ-recherche">
          <label class="sr-only" for="recherche-agents">Rechercher un agent</label>
          <span class="champ-recherche-icone">${icon('search')}</span>
          <input
            id="recherche-agents"
            type="search"
            placeholder="Nom, matricule, numéro de carte, service…"
            autocomplete="off"
            spellcheck="false"
          />
        </div>
        <div class="filtre">
          <label for="filtre-statut">Statut</label>
          <select id="filtre-statut">
            <option value="">Tous</option>
            ${STATUTS.map((statut) => `<option value="${statut}">${statutLabel(statut)}</option>`).join('')}
            <option value="expiree">Expirée</option>
          </select>
        </div>
        <div class="filtre">
          <label for="filtre-service">Service</label>
          <select id="filtre-service">
            <option value="">Tous</option>
          </select>
        </div>
        <div class="filtre">
          <label for="filtre-categorie">Catégorie</label>
          <select id="filtre-categorie">
            <option value="">Toutes</option>
            ${CATEGORIES.map(
              (categorie) => `<option value="${categorie}">${CATEGORIE_LABELS[categorie]}</option>`
            ).join('')}
          </select>
        </div>
      </div>

      <p id="erreur-export" class="alerte alerte-erreur" role="alert" hidden></p>
      <p id="compteur-agents" class="compteur" aria-live="polite" hidden></p>

      <div id="liste-agents-zone" class="zone-liste" aria-busy="true">
        <div class="chargement-liste" role="status">Chargement des fiches…</div>
      </div>
    </section>`;
}

function monter() {
  const zone = document.querySelector('#liste-agents-zone');
  const compteur = document.querySelector('#compteur-agents');
  const recherche = document.querySelector('#recherche-agents');
  const filtreStatut = document.querySelector('#filtre-statut');
  const filtreCategorie = document.querySelector('#filtre-categorie');
  const filtreService = document.querySelector('#filtre-service');
  const boutonsExport = [...document.querySelectorAll('[data-export]')];
  const erreurExport = document.querySelector('#erreur-export');
  let affiches = [];

  let tous = [];
  let attentes = new Map();

  const filtrer = () => {
    if (!tous) return;
    const terme = normaliserTexte(recherche.value.trim());
    const statutChoisi = filtreStatut.value;
    const categorieChoisie = filtreCategorie.value;

    const serviceChoisi = filtreService.value;

    const resultats = tous.filter((agent) => {
      if (serviceChoisi && agent.service !== serviceChoisi) return false;
      if (categorieChoisie && agent.categorie !== categorieChoisie) return false;
      if (statutChoisi) {
        if (statutChoisi === 'expiree') {
          if (cardState(agent) !== 'expiree') return false;
        } else if (agent.statut !== statutChoisi) {
          return false;
        }
      }
      if (!terme) return true;
      const texte = normaliserTexte(
        [
          nomComplet(agent),
          agent.matricule,
          agent.numeroCarte,
          agent.fonction,
          agent.grade,
          agent.service,
          CATEGORIE_LABELS[agent.categorie] || ''
        ].join(' ')
      );
      return terme.split(/\s+/).every((mot) => texte.includes(mot));
    });

    affiches = resultats;
    for (const bouton of boutonsExport) bouton.disabled = resultats.length === 0;
    afficherResultats(resultats, terme || statutChoisi || categorieChoisie || serviceChoisi);
  };

  const afficherResultats = (resultats, filtreActif) => {
    zone.setAttribute('aria-busy', 'false');
    const total = tous.length;
    if (total === 0) {
      compteur.hidden = true;
      compteur.textContent = '';
      zone.innerHTML = `
        <div class="panneau panneau-vide">
          <span class="pastille-icone pastille-grande">${icon('agents')}</span>
          <h2>Aucune fiche enregistrée</h2>
          <p>Commencez par créer la fiche d’un agent avec sa photo. Vous pourrez ensuite la modifier, la valider puis imprimer sa carte.</p>
          <a class="bouton bouton-principal bouton-largeur-auto" href="/agents/nouveau" data-link>
            ${icon('plus')} Créer la première fiche
          </a>
        </div>`;
      return;
    }

    compteur.hidden = false;
    compteur.textContent = filtreActif
      ? `${resultats.length} fiche${resultats.length > 1 ? 's' : ''} affichée${resultats.length > 1 ? 's' : ''} sur ${total}`
      : `${total} fiche${total > 1 ? 's' : ''} enregistrée${total > 1 ? 's' : ''}`;

    if (resultats.length === 0) {
      zone.innerHTML = `
        <div class="panneau panneau-vide">
          <span class="pastille-icone pastille-grande">${icon('search')}</span>
          <h2>Aucun résultat</h2>
          <p>Aucune fiche ne correspond à votre recherche ou aux filtres choisis.</p>
          <button type="button" class="bouton bouton-secondaire" id="effacer-filtres">Effacer les filtres</button>
        </div>`;
      document.querySelector('#effacer-filtres')?.addEventListener('click', () => {
        recherche.value = '';
        filtreStatut.value = '';
        filtreCategorie.value = '';
        filtreService.value = '';
        filtrer();
        recherche.focus();
      });
      return;
    }

    zone.innerHTML = `
      <ul class="liste-agents">
        ${resultats.map((agent) => elementAgent(agent, attentes.get(agent.id))).join('')}
      </ul>`;
    chargerPhotosVisibles(zone);
  };

  const charger = async () => {
    zone.setAttribute('aria-busy', 'true');
    zone.innerHTML = '<div class="chargement-liste" role="status">Chargement des fiches…</div>';
    compteur.hidden = true;
    try {
      const [agents, modifications, reglages] = await Promise.all([
        listerAgents(),
        listerModifications(),
        chargerReglages().catch(() => null),
      ]);
      attentes = new Map(modifications.map((modification) => [modification.id, modification]));
      tous = agents;
      tous.sort((a, b) =>
        nomComplet(a).localeCompare(nomComplet(b), 'fr', { sensitivity: 'base' })
      );
      // Services des réglages et services saisis librement.
      const services = [...new Set([...(reglages?.services || []), ...agents.map((a) => a.service)])]
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b, 'fr'));
      filtreService.innerHTML =
        '<option value="">Tous</option>' +
        services.map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('');
      filtrer();
    } catch (erreur) {
      tous = null;
      zone.setAttribute('aria-busy', 'false');
      zone.innerHTML = `
        <div class="panneau panneau-vide">
          <span class="pastille-icone pastille-grande">${icon('alert')}</span>
          <h2>Impossible de charger les fiches</h2>
          <p>${escapeHtml(messageErreur(erreur))}</p>
          <button type="button" class="bouton bouton-secondaire" id="reessayer-agents">
            ${icon('refresh')} Réessayer
          </button>
        </div>`;
      document.querySelector('#reessayer-agents')?.addEventListener('click', charger);
    }
  };

  const filtresActifs = () =>
    [
      filtreService.value && `Service : ${filtreService.value}`,
      filtreStatut.value && `Statut : ${filtreStatut.selectedOptions[0].text}`,
      filtreCategorie.value && `Catégorie : ${filtreCategorie.selectedOptions[0].text}`,
      recherche.value.trim() && `Recherche : ${recherche.value.trim()}`,
    ]
      .filter(Boolean)
      .join(', ');

  for (const bouton of boutonsExport) {
    bouton.addEventListener('click', async () => {
      const excel = bouton.dataset.export === 'excel';
      erreurExport.hidden = true;
      const liste = affiches;
      // La fenêtre s'ouvre dès le clic, sinon le navigateur la bloque.
      const fenetre = excel ? null : window.open('', '_blank');
      try {
        if (excel) await telechargerExcel(liste);
        else {
          if (!fenetre) throw new Error('fenêtre bloquée');
          fenetre.document.write(htmlListe(liste, filtresActifs()));
          fenetre.document.close();
          fenetre.focus();
          fenetre.print();
        }
        noterExport(getAuthState().user.uid, `${excel ? 'Excel' : 'PDF'}, ${liste.length} fiche${liste.length > 1 ? 's' : ''}`);
      } catch {
        erreurExport.textContent = excel
          ? 'Le fichier Excel n’a pas pu être créé. Réessayez.'
          : 'Impossible d’ouvrir la page à imprimer : autorisez les fenêtres pour ce site, puis réessayez.';
        erreurExport.hidden = false;
      }
    });
  }

  filtreService.addEventListener('change', filtrer);
  recherche.addEventListener('input', filtrer);
  filtreStatut.addEventListener('change', filtrer);
  filtreCategorie.addEventListener('change', filtrer);

  charger();
}

function elementAgent(agent, modification) {
  const etat = cardState(agent);
  const libelle = etat === 'expiree' ? 'Expirée' : statutLabel(agent.statut);
  const classe = etat === 'valide' || etat === 'inconnue' ? 'valide' : etat;
  const photo = agent.photoChemin
    ? `<img class="vignette-agent" data-photo="${escapeHtml(agent.photoChemin)}" alt="" width="46" height="59" loading="lazy" />`
    : `<span class="vignette-agent vignette-vide" aria-hidden="true">${icon('user')}</span>`;

  return `
    <li>
      <a class="element-agent" href="/agents/${encodeURIComponent(agent.id)}" data-link>
        ${photo}
        <span class="element-agent-corps">
          <span class="element-agent-nom">${escapeHtml(nomComplet(agent))}</span>
          <span class="element-agent-details">${escapeHtml(agent.matricule)} · ${escapeHtml(agent.fonction || '')}</span>
          <span class="element-agent-details">${escapeHtml(agent.service || '')}</span>
        </span>
        <span class="element-agent-meta">
          <span class="badge badge-${classe}">${escapeHtml(libelle)}</span>
          ${modification ? `<span class="badge badge-brouillon">${modification.approuvee ? 'À réimprimer' : 'Modification à valider'}</span>` : ''}
          <span class="element-agent-numero">${escapeHtml(agent.numeroCarte || '')}</span>
        </span>
        <span class="element-agent-fleche" aria-hidden="true">${icon('arrowRight')}</span>
      </a>
    </li>`;
}

function messageErreur(erreur) {
  if (erreur?.code === 'permission-denied') {
    return 'Votre compte n’a pas accès aux fiches des agents.';
  }
  if (erreur?.code === 'unavailable' || erreur?.code === 'failed-precondition') {
    return 'Connexion au serveur impossible. Vérifiez votre accès à Internet puis réessayez.';
  }
  return 'Une erreur est survenue. Réessayez dans un instant.';
}
