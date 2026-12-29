// Reconstruire la recherche publique (cartes déjà imprimées, coupure).
import { listerAgents } from '../data/agents.js';
import { dansRecherche } from '../model.js';
import { reindexer } from '../data/recherche.js';

export function monterBlocRecherche(zone) {
  zone.innerHTML = `
    <section class="bloc-formulaire" aria-labelledby="titre-recherche">
      <h2 id="titre-recherche">Recherche publique</h2>
      <p>La page d’accueil retrouve une carte validée ou imprimée avec le nom complet ou le matricule. Elle se met à jour toute seule ; utilisez ce bouton si une carte reste introuvable.</p>
      <p id="message-recherche" role="status" hidden></p>
      <button type="button" class="bouton bouton-secondaire bouton-largeur-auto">Mettre à jour la recherche</button>
    </section>`;
  const bouton = zone.querySelector('button');
  const message = zone.querySelector('#message-recherche');
  bouton.addEventListener('click', async () => {
    bouton.disabled = true;
    message.hidden = false;
    message.className = '';
    message.textContent = 'Mise à jour en cours…';
    try {
      const agents = await listerAgents();
      await reindexer(agents);
      message.className = 'alerte alerte-succes';
      message.textContent = `Recherche à jour (${agents.filter(dansRecherche).length} carte(s)).`;
    } catch {
      message.className = 'alerte alerte-erreur';
      message.textContent = 'La mise à jour a échoué. Vérifiez la connexion puis réessayez.';
    }
    bouton.disabled = false;
  });
}
