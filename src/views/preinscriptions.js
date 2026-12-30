// Guichet : liste des pré-inscriptions, recherche et lecture du code QR.
import {
  chargerAccesPreinscription, listerPreinscriptions, preinscriptionParJeton,
} from '../data/preinscriptions.js';
import { jetonDepuisTexte, nomComplet, normaliserTexte } from '../model.js';
import { demarrerScanner } from '../scanner.js';
import { escapeHtml, formatDateHeureFr, icon } from '../ui.js';

const aller = (chemin, remplacer = false) =>
  window.dispatchEvent(new CustomEvent('uniki:naviguer', { detail: { chemin, remplacer } }));

const INCONNU = 'Ce code ne correspond à aucune fiche en attente : elle a été modifiée (demandez le dernier code) ou déjà enregistrée. Cherchez par matricule ou par nom.';

export function vuePreinscriptions() {
  return {
    titre: 'Pré-inscriptions',
    html: `
      <section class="page page-preinscriptions">
        <header class="entete-page">
          <div>
            <p class="surtitre">Guichet</p>
            <h1 id="titre-page" tabindex="-1">Pré-inscriptions</h1>
            <p class="intro" data-acces></p>
          </div>
        </header>
        <button type="button" class="bouton bouton-principal bouton-large" data-scanner>${icon('camera')} Scanner un code QR</button>
        <div class="zone-scanner" hidden>
          <video aria-label="Image de la caméra"></video>
          <button type="button" class="bouton bouton-secondaire" data-arreter>Arrêter la caméra</button>
        </div>
        <p class="alerte alerte-erreur" role="alert" data-message hidden></p>
        <div class="champ">
          <label for="recherche-pre">Matricule ou nom</label>
          <input id="recherche-pre" type="search" autocomplete="off" spellcheck="false" />
        </div>
        <div data-liste role="status">Chargement…</div>
      </section>`,
    monter,
  };
}

function element(pre) {
  return `
    <li>
      <a class="element-agent" href="/preinscriptions/${encodeURIComponent(pre.id)}" data-link>
        <span class="vignette-agent vignette-vide" aria-hidden="true">${icon('user')}</span>
        <span class="element-agent-corps">
          <span class="element-agent-nom">${escapeHtml(nomComplet(pre))}</span>
          <span class="element-agent-details">${escapeHtml(pre.matricule)} · ${escapeHtml(pre.service)}</span>
          <span class="element-agent-details">${escapeHtml(formatDateHeureFr(pre.envoyeLe?.toDate?.()))}</span>
        </span>
        <span class="element-agent-fleche" aria-hidden="true">${icon('arrowRight')}</span>
      </a>
    </li>`;
}

async function monter() {
  const page = document.querySelector('.page-preinscriptions');
  const liste = page.querySelector('[data-liste]');
  const recherche = page.querySelector('#recherche-pre');
  const message = page.querySelector('[data-message]');
  const zone = page.querySelector('.zone-scanner');
  const bouton = page.querySelector('[data-scanner]');
  let toutes = [];
  let arreter = null;

  const dire = (texte) => {
    message.textContent = texte;
    message.hidden = !texte;
  };

  const fermer = () => {
    arreter?.();
    arreter = null;
    zone.hidden = true;
    bouton.hidden = false;
    bouton.disabled = false;
  };
  page.querySelector('[data-arreter]').addEventListener('click', fermer);

  bouton.addEventListener('click', async () => {
    dire('');
    bouton.disabled = true;
    zone.hidden = false;
    let lu = false;
    try {
      arreter = await demarrerScanner(zone.querySelector('video'), async (texte) => {
        if (lu) return;
        const jeton = jetonDepuisTexte(texte);
        if (!jeton) return dire('Ce n’est pas un code de pré-inscription.');
        lu = true;
        fermer();
        try {
          const pre = await preinscriptionParJeton(jeton);
          if (pre) aller(`/preinscriptions/${encodeURIComponent(pre.id)}`);
          else dire(INCONNU);
        } catch {
          dire('Lecture impossible. Vérifiez la connexion puis réessayez.');
        }
      });
      bouton.hidden = true;
    } catch {
      fermer();
      dire('La caméra n’est pas disponible. Autorisez-la, ou cherchez par matricule ou par nom.');
    }
  });

  const afficher = () => {
    const mots = normaliserTexte(recherche.value).split(/\s+/).filter(Boolean);
    const trouvees = toutes.filter((pre) => {
      const texte = normaliserTexte(`${nomComplet(pre)} ${pre.matricule}`);
      return mots.every((mot) => texte.includes(mot));
    });
    liste.innerHTML = trouvees.length
      ? `<ul class="liste-agents">${trouvees.map(element).join('')}</ul>`
      : `<p class="aide">${toutes.length ? 'Aucune fiche ne correspond.' : 'Aucune pré-inscription en attente.'}</p>`;
  };
  recherche.addEventListener('input', afficher);

  chargerAccesPreinscription()
    .then(({ ouverte, code }) => {
      page.querySelector('[data-acces]').textContent = ouverte
        ? `Ouverte. Code d’accès à donner aux agents : ${code}`
        : 'Fermée : les agents ne peuvent pas envoyer de fiche (réglage de l’administrateur).';
    })
    .catch(() => {});

  try {
    toutes = (await listerPreinscriptions()).sort((a, b) =>
      nomComplet(a).localeCompare(nomComplet(b), 'fr')
    );
    afficher();
  } catch {
    liste.innerHTML = '<p class="alerte alerte-erreur">Impossible de charger les pré-inscriptions. Vérifiez la connexion.</p>';
  }
}

// Adresse /p/<jeton> ouverte par un compte du guichet.
export function vueJeton(jeton) {
  return {
    titre: 'Code de pré-inscription',
    html: `
      <section class="page page-jeton">
        <h1 id="titre-page" tabindex="-1">Code de pré-inscription</h1>
        <p role="status">Recherche de la fiche…</p>
      </section>`,
    monter: async () => {
      const etat = document.querySelector('.page-jeton [role=status]');
      try {
        const pre = await preinscriptionParJeton(jeton);
        if (!etat.isConnected) return;
        if (pre) return aller(`/preinscriptions/${encodeURIComponent(pre.id)}`, true);
        etat.innerHTML = `${INCONNU} <a href="/preinscriptions" data-link>Voir les pré-inscriptions</a>`;
      } catch {
        etat.textContent = 'Lecture impossible. Vérifiez la connexion puis rechargez la page.';
      }
    },
  };
}
