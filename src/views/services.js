// Réglages vus par un agent de saisie : il ajoute des services, sans en retirer.
import { getAuthState } from '../auth.js';
import { ajouterService, chargerReglages } from '../data/reglages.js';
import { ajoutService } from '../model.js';
import { escapeHtml } from '../ui.js';

export function vueServices() {
  return {
    titre: 'Réglages',
    html: `
      <section class="page page-formulaire">
        <header class="entete-page">
          <div>
            <p class="surtitre">Réglages</p>
            <h1 id="titre-page" tabindex="-1">Services</h1>
            <p class="intro">Ajoutez les services proposés dans la fiche d’un agent. Seul l’administrateur peut en retirer ou en renommer.</p>
          </div>
        </header>
        <form id="formulaire-service" class="bloc-formulaire" novalidate>
          <div class="champ">
            <label for="nouveau-service">Nouveau service</label>
            <input id="nouveau-service" type="text" maxlength="100" autocomplete="off" />
          </div>
          <p id="message-service" role="status" hidden></p>
          <button type="submit" class="bouton bouton-principal bouton-largeur-auto" disabled>Ajouter</button>
        </form>
        <section class="bloc-formulaire" aria-labelledby="titre-liste-services">
          <h2 id="titre-liste-services">Services enregistrés</h2>
          <ul id="liste-services"></ul>
        </section>
      </section>`,
    monter,
  };
}

async function monter() {
  const formulaire = document.querySelector('#formulaire-service');
  const champ = document.querySelector('#nouveau-service');
  const bouton = formulaire.querySelector('[type=submit]');
  const message = document.querySelector('#message-service');
  const liste = document.querySelector('#liste-services');
  let services = [];

  const dire = (texte, erreur = false) => {
    message.textContent = texte;
    message.className = erreur ? 'alerte alerte-erreur' : 'alerte alerte-succes';
    message.hidden = false;
  };
  const afficher = () => {
    liste.innerHTML = services.length
      ? services.map((s) => `<li>${escapeHtml(s)}</li>`).join('')
      : '<li>Aucun service pour le moment.</li>';
  };

  formulaire.addEventListener('submit', async (evenement) => {
    evenement.preventDefault();
    const { nom, erreur } = ajoutService(champ.value, services);
    if (erreur) return dire(erreur, true);
    bouton.disabled = true;
    try {
      await ajouterService(nom, getAuthState().user.uid);
      services = [...services, nom].sort((a, b) => a.localeCompare(b, 'fr'));
      afficher();
      champ.value = '';
      dire(`« ${nom} » est ajouté.`);
    } catch (echec) {
      dire(
        echec?.code === 'not-found'
          ? 'L’administrateur doit d’abord enregistrer les réglages une première fois.'
          : 'Le service n’a pas été ajouté. Vérifiez la connexion puis réessayez.',
        true
      );
    }
    bouton.disabled = false;
  });

  try {
    services = (await chargerReglages()).services || [];
    afficher();
    bouton.disabled = false;
  } catch {
    dire('Impossible de charger les services. Vérifiez la connexion puis rechargez la page.', true);
  }
}
