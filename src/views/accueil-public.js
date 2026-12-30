// Accueil sans connexion : présentation et recherche par matricule ou nom complet.
import { chercherFiches } from '../data/recherche.js';
import { BARRE_LIENS, SIGNATURE_PIED, escapeHtml, icon } from '../ui.js';

export function afficherAccueilPublic(racine, naviguer, connecte = false) {
  document.title = 'UNIKI Agent — Université de Kindu';
  racine.innerHTML = `
    <div class="page-publique page-accueil">
      ${BARRE_LIENS}
      <header class="entete-publique">
        <img src="/logo-uniki.png" alt="" width="44" height="52" />
        <div>
          <p class="surtitre">Université de Kindu</p>
          <p class="titre-public">UNIKI Agent</p>
        </div>
        <a class="bouton bouton-secondaire lien-connexion" href="${connecte ? '/' : '/connexion'}" data-link>${connecte ? 'Mon espace' : 'Connexion'}</a>
      </header>
      <main id="contenu" class="contenu-public">
        <div class="accueil-presentation">
          <h1 id="titre-page">Vérifier un agent de l’Université de Kindu</h1>
          <p>UNIKI Agent est la base de données des agents de l’Université de Kindu. La carte de service est tirée de cette base. Chaque carte porte un code QR. Elle permet à un service, à une autorité ou à un partenaire de savoir si la personne qui la présente est bien un agent de l’Université et si sa carte est valide.</p>
        </div>
        <section class="panneau" aria-labelledby="titre-chercher">
          <h2 id="titre-chercher">Rechercher une carte</h2>
          <p>Saisissez le nom complet ou le matricule tels qu’ils figurent sur la carte.</p>
          <form id="formulaire-recherche" novalidate>
            <div class="champ">
              <label for="recherche-terme">Nom complet ou matricule</label>
              <input id="recherche-terme" type="text" autocomplete="off" maxlength="120" />
            </div>
            <p id="recherche-message" class="alerte alerte-erreur" role="alert" hidden></p>
            <button type="submit" class="bouton bouton-principal bouton-large">${icon('search')} Vérifier</button>
          </form>
          <div id="recherche-resultats" aria-live="polite"></div>
        </section>
        <section class="panneau">
          <h2>Vous êtes agent de l’Université ?</h2>
          <p>Avec le code d’accès du service numérique, remplissez vous-même votre fiche avant de passer au guichet.</p>
          <a class="bouton bouton-secondaire" href="/ma-fiche" data-link>Remplir ma fiche</a>
        </section>
        <h2 class="accueil-intertitre">Comment vérifier une carte</h2>
        <div class="accueil-moyens">
          <section class="panneau">
            <h3>Avec le code QR</h3>
            <p>Scannez le code imprimé sur la carte avec l’appareil photo d’un téléphone. La fiche s’ouvre sans compte ni application à installer.</p>
          </section>
          <section class="panneau">
            <h3>Sans la carte en main</h3>
            <p>Saisissez ci-dessus le nom complet de l’agent, ou son matricule. La recherche ne propose aucune liste.</p>
          </section>
        </div>
        <section class="panneau">
          <h2>Ce que montre une fiche</h2>
          <p>La photo, le nom, le matricule, la fonction, le grade, le service, le numéro de la carte et son état, ainsi que l’e-mail professionnel si l’agent l’a accepté. L’adresse et la date de naissance ne sont jamais publiées.</p>
          <p>Une carte remplacée ou retirée n’est plus valide. En cas de doute, adressez-vous au service numérique de l’Université.</p>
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

  const resultats = racine.querySelector('#recherche-resultats');
  formulaire.addEventListener('submit', async (evenement) => {
    evenement.preventDefault();
    const terme = formulaire.querySelector('#recherche-terme').value.trim();
    resultats.innerHTML = '';
    if (!terme) return dire('Saisissez un nom complet ou un matricule.');
    dire('');
    bouton.disabled = true;
    try {
      const fiches = await chercherFiches(terme);
      if (!formulaire.isConnected) return;
      if (fiches.length === 1) return naviguer(`/v/${fiches[0].code}`);
      if (fiches.length) {
        resultats.innerHTML = `<p>Plusieurs cartes correspondent :</p><ul class="liste-resultats">${fiches
          .map((f) => `<li><a href="/v/${encodeURIComponent(f.code)}" data-link>${escapeHtml([f.nom, f.matricule, f.service].filter(Boolean).join(' · '))}</a></li>`)
          .join('')}</ul>`;
      } else {
        dire('Aucune carte ne correspond.');
      }
    } catch {
      dire('Recherche impossible. Vérifiez votre accès à Internet puis réessayez.');
    }
    bouton.disabled = false;
  });
}
