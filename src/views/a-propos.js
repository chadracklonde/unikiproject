// Écran « À propos » : à quoi sert l'application et qui l'a développée.
import { BARRE_LIENS, SIGNATURE_PIED } from '../ui.js';

export function afficherAPropos(racine) {
  document.title = 'À propos — UNIKI Agent';
  racine.innerHTML = `
    <div class="page-publique">
      ${BARRE_LIENS}
      <header class="entete-publique">
        <img src="/logo-uniki.png" alt="" width="44" height="52" />
        <div>
          <p class="surtitre">Université de Kindu</p>
          <p class="titre-public">UNIKI Agent</p>
        </div>
      </header>
      <main id="contenu" class="contenu-public">
        <section class="panneau">
          <h1 id="titre-page">À propos</h1>
          <p>UNIKI Agent est la base de données des agents de l’Université de Kindu. Le service numérique y enregistre les agents. Elle sert aussi à sortir leurs cartes de service avec un code QR.</p>
          <p>Toute personne peut vérifier une carte en scannant son code, ou en saisissant le nom complet ou le matricule de l’agent sur la page d’accueil.</p>
          <p>La page publique montre ce qui sert à la vérification. L’adresse et la date de naissance des agents ne sont jamais publiées.</p>
          <p>L’application a besoin d’une connexion à Internet.</p>
          <h2>Développeur</h2>
          <p>Application réalisée pour le service numérique de l’Université de Kindu.<br />Développeur : <a href="https://wa.me/243814479335" target="_blank" rel="noopener noreferrer">Chadrack Londe</a></p>
        </section>
      </main>
      <footer class="pied pied-public">
        <p>${SIGNATURE_PIED}</p>
      </footer>
    </div>`;
}
