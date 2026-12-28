// Accueil sans connexion : retrouver une fiche avec le matricule et le nom.
import { chercherFiche } from '../data/recherche.js';
import { SIGNATURE_PIED, icon } from '../ui.js';

export function afficherAccueilPublic(racine, naviguer) {
  document.title = 'Vérification des cartes de service — Université de Kindu';
  racine.innerHTML = `
    <div class="page-publique">
      <header class="entete-publique">
        <img src="/logo-uniki.png" alt="" width="44" height="52" />
        <div>
          <p class="surtitre">Université de Kindu</p>
          <p class="titre-public">Cartes de service</p>
        </div>
        <a class="bouton bouton-secondaire lien-connexion" href="/connexion" data-link>Connexion</a>
      </header>
      <main id="contenu" class="contenu-public">
        <section class="panneau">
          <h1 id="titre-page">Vérifier un agent de l’Université de Kindu</h1>
          <p>Plateforme officielle des cartes de service. Saisissez le matricule et le nom inscrits sur la carte, ou scannez son code QR.</p>
          <form id="formulaire-recherche" novalidate>
            <div class="champ">
              <label for="recherche-matricule">Matricule</label>
              <input id="recherche-matricule" type="text" autocomplete="off" autocapitalize="characters" maxlength="30" />
            </div>
            <div class="champ">
              <label for="recherche-nom">Nom</label>
              <input id="recherche-nom" type="text" autocomplete="off" maxlength="60" aria-describedby="recherche-aide" />
              <p id="recherche-aide" class="aide">Le nom seul, sans postnom ni prénom.</p>
            </div>
            <p id="recherche-message" class="alerte alerte-erreur" role="alert" hidden></p>
            <button type="submit" class="bouton bouton-principal bouton-large">${icon('search')} Rechercher</button>
          </form>
        </section>
      </main>
      <footer class="pied pied-public">
        <p>${SIGNATURE_PIED}</p>
      </footer>
    </div>`;

  const formulaire = racine.querySelector('#formulaire-recherche');
  const bouton = formulaire.querySelector('[type=submit]');
  const message = racine.querySelector('#recherche-message');
  const dire = (texte) => {
    message.textContent = texte;
    message.hidden = !texte;
  };

  formulaire.addEventListener('submit', async (evenement) => {
    evenement.preventDefault();
    const matricule = formulaire.querySelector('#recherche-matricule').value.trim();
    const nom = formulaire.querySelector('#recherche-nom').value.trim();
    if (!matricule || !nom) return dire('Saisissez le matricule et le nom.');
    dire('');
    bouton.disabled = true;
    try {
      const code = await chercherFiche(matricule, nom);
      if (!formulaire.isConnected) return;
      if (code) return naviguer(`/v/${code}`);
      dire('Aucune carte ne correspond à ce matricule et à ce nom.');
    } catch {
      dire('Recherche impossible. Vérifiez votre accès à Internet puis réessayez.');
    }
    bouton.disabled = false;
  });
}
