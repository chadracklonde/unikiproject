import { libelleAction, listerJournal } from '../data/journal.js';
import { listerUtilisateurs } from '../data/utilisateurs.js';
import { escapeHtml, formatDateHeureFr, icon } from '../ui.js';

export function vueJournal() {
  return {
    titre: 'Journal des actions',
    html: gabarit(),
    monter,
  };
}

function gabarit() {
  return `
    <section class="page">
      <header class="entete-page">
        <div>
          <p class="surtitre">Administration</p>
          <h1 id="titre-page" tabindex="-1">Journal des actions</h1>
          <p class="intro">Les 100 dernières actions enregistrées. Le journal est en ajout seul : aucune entrée ne peut être modifiée ni supprimée.</p>
        </div>
      </header>
      <div id="journal-zone" class="zone-liste" aria-busy="true">
        <div class="chargement-liste" role="status">Chargement du journal…</div>
      </div>
    </section>`;
}

function monter() {
  const zone = document.querySelector('#journal-zone');
  if (!zone) return;

  const charger = async () => {
    zone.setAttribute('aria-busy', 'true');
    zone.innerHTML = '<div class="chargement-liste" role="status">Chargement du journal…</div>';
    try {
      const [entrees, comptes] = await Promise.all([
        listerJournal(100),
        listerUtilisateurs().catch(() => []),
      ]);
      const noms = new Map(comptes.map((compte) => [compte.uid, compte.nom]));
      zone.setAttribute('aria-busy', 'false');
      if (entrees.length === 0) {
        zone.innerHTML = `
          <div class="panneau panneau-vide">
            <span class="pastille-icone pastille-grande">${icon('journal')}</span>
            <h2>Aucune action enregistrée</h2>
            <p>Les créations et modifications de fiches, les réglages et les impressions apparaîtront ici.</p>
          </div>`;
        return;
      }
      zone.innerHTML = `
        <ol class="liste-journal">
          ${entrees.map((entree) => elementEntree(entree, noms)).join('')}
        </ol>`;
    } catch (erreur) {
      zone.setAttribute('aria-busy', 'false');
      const message =
        erreur?.code === 'permission-denied'
          ? 'Le journal est réservé à l’administrateur.'
          : erreur?.code === 'unavailable' || erreur?.code === 'failed-precondition'
            ? 'Connexion au serveur impossible. Vérifiez votre accès à Internet puis réessayez.'
            : 'Impossible de charger le journal pour le moment.';
      zone.innerHTML = `
        <div class="panneau panneau-vide">
          <span class="pastille-icone pastille-grande">${icon('alert')}</span>
          <h2>Impossible de charger le journal</h2>
          <p>${escapeHtml(message)}</p>
          <button type="button" class="bouton bouton-secondaire" id="reessayer-journal">${icon('refresh')} Réessayer</button>
        </div>`;
      document.querySelector('#reessayer-journal')?.addEventListener('click', charger);
    }
  };

  charger();
}

function elementEntree(entree, noms) {
  const date = formatDateHeureFr(entree.date) || 'Date inconnue';
  // Sans fiche utilisateur (compte ancien), il ne reste que l’identifiant.
  const acteur = noms.get(entree.acteur) || (entree.acteur ? `${entree.acteur.slice(0, 8)}…` : '—');
  const fiche = entree.agentId
    ? `<a href="/agents/${encodeURIComponent(entree.agentId)}" data-link>Voir la fiche</a>`
    : entree.action === 'gestion_utilisateur' ? 'Comptes' : entree.action === 'export_liste' ? 'Liste des agents' : 'Réglages généraux';
  return `
    <li class="entree-journal">
      <div class="entree-journal-corps">
        <p class="entree-journal-titre">${escapeHtml(libelleAction(entree.action))}${entree.detail ? ` — ${escapeHtml(entree.detail)}` : ''}</p>
        <p class="entree-journal-meta">
          <span>${fiche}</span>
          <span>Compte : ${escapeHtml(acteur)}</span>
        </p>
      </div>
      <time class="entree-journal-date">${escapeHtml(date)}</time>
    </li>`;
}
