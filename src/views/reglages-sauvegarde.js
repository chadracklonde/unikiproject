import { db } from '../firebase.js';
import { collecter } from '../sauvegarde-collecte.js';
import { icon } from '../ui.js';

export function monterBlocSauvegarde(zone) {
  zone.innerHTML = `
    <section class="bloc-formulaire" aria-labelledby="titre-sauvegarde">
      <h2 id="titre-sauvegarde">Sauvegarde</h2>
      <p>Télécharge toutes les données, photos comprises, dans un fichier. Il contient des données
        personnelles : gardez-le en lieu sûr et ne le partagez pas.</p>
      <button type="button" class="bouton bouton-secondaire" data-sauvegarder>
        ${icon('refresh')} Télécharger une sauvegarde
      </button>
      <p role="status" data-etat-sauvegarde></p>
    </section>`;
  const bouton = zone.querySelector('[data-sauvegarder]');
  const etat = zone.querySelector('[data-etat-sauvegarde]');

  bouton.addEventListener('click', async () => {
    bouton.disabled = true;
    etat.textContent = 'Préparation de la sauvegarde…';
    try {
      const fichier = await collecter(db);
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(fichier)], { type: 'application/json' })
      );
      const lien = document.createElement('a');
      lien.href = url;
      lien.download = `uniki-sauvegarde-${fichier.date.slice(0, 10)}.json`;
      lien.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      etat.textContent = 'Sauvegarde téléchargée.';
    } catch {
      etat.textContent = 'La sauvegarde a échoué. Vérifiez votre connexion puis réessayez.';
    }
    bouton.disabled = false;
  });
}
