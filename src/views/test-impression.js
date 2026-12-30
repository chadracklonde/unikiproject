import { chargerReglages } from '../data/reglages.js';
import { chargerSignature } from '../data/signature.js';
import {
  ajusterApercus,
  ajusterCartes,
  preparerCarte,
  preparerFeuilleImpression,
} from '../card.js';
import { icon } from '../ui.js';

// Fiche fictive utilisée uniquement pour la page de test d’impression.
// Elle porte la mention SPÉCIMEN et ne correspond à aucun agent réel.
const AGENT_ESSAI = {
  nom: 'SPÉCIMEN',
  postnom: '',
  prenom: 'Essai',
  dateNaissance: '1990-01-01',
  adresse: 'Av. Fictive n° 1, Q. Essai',
  fonction: 'Agent de test',
  grade: 'Grade de test',
  matricule: 'TEST-000',
  numeroCarte: 'UNIKI-TEST-00001',
  anneeAcademique: '2026-2027',
  verificationId: 'specimen',
  photoUrl: '',
};

// Fausses images pour le test : les vraies ne figurent jamais sur un spécimen.
const fausseImage = (largeur, hauteur, dessin) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${largeur} ${hauteur}" width="${largeur}" height="${hauteur}">${dessin}<text x="50%" y="55%" text-anchor="middle" font-family="sans-serif" font-size="${largeur / 8}">SPÉCIMEN</text></svg>`
  )}`;
const TRAIT = '<path d="M5 60 C30 0 50 90 75 40 S120 20 155 50" fill="none" stroke="#1b2f7a" stroke-width="3"/>';
const ROND = '<circle cx="50" cy="50" r="46" fill="none" stroke="#1b2f7a" stroke-width="4"/>';

function signatureEssai(mode) {
  return {
    mode,
    signature: fausseImage(160, 90, TRAIT),
    sceau: fausseImage(100, 100, ROND),
    combinee: fausseImage(160, 100, `${ROND}${TRAIT}`),
  };
}

export function vueTestImpression() {
  return {
    titre: 'Test d’impression',
    html: `
      <section class="page page-test-impression">
        <div class="chargement-liste" role="status">Préparation de la page de test…</div>
      </section>`,
    monter: monterTestImpression,
  };
}

async function monterTestImpression() {
  const racine = document.querySelector('.page-test-impression');
  if (!racine) return;

  let carte;
  try {
    const [reglages, { mode }] = await Promise.all([chargerReglages(), chargerSignature()]);
    carte = await preparerCarte(AGENT_ESSAI, reglages, {
      specimen: true,
      signature: signatureEssai(mode),
    });
  } catch {
    if (!document.body.contains(racine)) return;
    racine.innerHTML = `
      <a class="retour" href="/" data-link>${icon('arrowLeft')} Tableau de bord</a>
      <div class="panneau panneau-vide">
        <span class="pastille-icone pastille-grande">${icon('alert')}</span>
        <h1 id="titre-page" tabindex="-1">Impossible de préparer le test</h1>
        <p>Vérifiez votre connexion Internet puis réessayez.</p>
        <a class="bouton bouton-secondaire" href="/" data-link>Retour à l’accueil</a>
      </div>`;
    return;
  }
  if (!document.body.contains(racine)) return;

  racine.innerHTML = `
    <a class="retour" href="/" data-link>${icon('arrowLeft')} Tableau de bord</a>

    <header class="entete-page">
      <div>
        <p class="surtitre">Imprimante Evolis Primacy</p>
        <h1 id="titre-page" tabindex="-1">Test d’impression</h1>
        <p class="intro">Imprimez une carte fictive marquée « SPÉCIMEN » pour vérifier le format CR80 (85,6 × 54 mm), l’alignement et la lisibilité du code QR avant de produire de vraies cartes.</p>
      </div>
    </header>

    <div class="disposition-carte">
      <section class="panneau panneau-apercu-carte" aria-labelledby="titre-apercu-test">
        <h2 id="titre-apercu-test">Aperçu de la carte de test</h2>
        <div class="grille-apercus">
          <figure class="apercu-carte">
            <div class="carte-scene" role="group" aria-label="Recto de la carte de test">${carte.recto}</div>
            <figcaption>Recto</figcaption>
          </figure>
          <figure class="apercu-carte">
            <div class="carte-scene" role="group" aria-label="Verso de la carte de test">${carte.verso}</div>
            <figcaption>Verso</figcaption>
          </figure>
        </div>
        <p class="aide note-specimen">Aucune donnée réelle d’agent n’est utilisée sur cette page. La carte de test porte la mention « SPÉCIMEN » sur ses deux faces.</p>
      </section>

      <section class="panneau" aria-labelledby="titre-lancer-test">
        <h2 id="titre-lancer-test">Lancer le test</h2>
        <p>Lancez l’impression du recto, retirez la carte, retournez-la et replacez-la dans le bac, puis lancez le verso. Le test n’est pas enregistré dans l’historique des agents.</p>
        <div class="actions-carte">
          <button type="button" id="test-recto" class="bouton bouton-principal bouton-largeur-auto" data-face="recto">
            ${icon('printer')} Imprimer le recto
          </button>
          <button type="button" id="test-verso" class="bouton bouton-secondaire bouton-largeur-auto" data-face="verso">
            ${icon('printer')} Imprimer le verso
          </button>
        </div>
        <p id="etat-test-impression" class="aide" aria-live="polite"></p>
      </section>

      <section class="panneau" aria-labelledby="titre-reglages-imprimante">
        <h2 id="titre-reglages-imprimante">Réglages de l’imprimante</h2>
        <ul class="liste-puces">
          <li>Ouvrez la boîte d’impression avec <strong>Ctrl+P</strong> (Windows) ou <strong>Cmd+P</strong> (Mac) si elle ne s’ouvre pas automatiquement.</li>
          <li>Choisissez l’imprimante <strong>Evolis Primacy</strong> et son pilote.</li>
          <li>Format papier : <strong>CR80, 85,6 × 54 mm</strong>, orientation paysage, marges « aucune », échelle <strong>100 %</strong>.</li>
          <li>Activez les <strong>graphiques d’arrière-plan</strong> et désactivez les en-têtes et pieds de page.</li>
          <li>Réglez le pilote Evolis sur le type de carte PVC utilisé (épaisseur, température, nettoyage de la tête).</li>
        </ul>
        <p class="aide">Vérifiez avec une règle que la carte mesure bien 85,6 × 54 mm et que le code QR se lit avec un téléphone. Un léger décalage se corrige dans le pilote de l’imprimante, pas dans l’application.</p>
      </section>
    </div>`;

  ajusterCartes(racine);
  ajusterApercus(racine);

  const zoneEtat = racine.querySelector('#etat-test-impression');
  let enCours = false;

  for (const bouton of racine.querySelectorAll('[data-face]')) {
    bouton.addEventListener('click', async () => {
      if (enCours) return;
      enCours = true;
      for (const autre of racine.querySelectorAll('[data-face]')) autre.disabled = true;
      zoneEtat.textContent = 'Préparation de l’impression…';
      const face = bouton.dataset.face === 'verso' ? 'verso' : 'recto';
      try {
        await preparerFeuilleImpression(face === 'recto' ? carte.recto : carte.verso);
        if (!document.body.contains(racine)) return;
        zoneEtat.textContent = 'Ouverture de la boîte d’impression…';
        window.print();
        if (!document.body.contains(racine)) return;
        zoneEtat.textContent = `Impression de test du ${face} lancée.`;
      } catch {
        if (!document.body.contains(racine)) return;
        zoneEtat.textContent = 'L’impression de test n’a pas pu être lancée. Réessayez.';
      } finally {
        enCours = false;
        if (document.body.contains(racine)) {
          for (const autre of racine.querySelectorAll('[data-face]')) autre.disabled = false;
        }
      }
    });
  }
}
