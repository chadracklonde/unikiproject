// Recto de la carte redessiné pendant la saisie de la fiche.
import { ajusterApercus, ajusterCartes, preparerCarte } from '../card.js';
import { chargerSignature } from '../data/signature.js';
import { emulatorMode } from '../firebase.js';

export const gabaritApercuDirect = () => `
  <aside class="apercu-direct" aria-labelledby="titre-apercu-direct">
    <h2 id="titre-apercu-direct">Aperçu de la carte</h2>
    <div class="carte-scene" role="group" aria-label="Recto de la carte"></div>
    <p class="aide">Le numéro de carte et le code QR sont créés à l’enregistrement.</p>
  </aside>`;

/** « lire » rend la fiche telle qu’elle est saisie ; le retour redessine la carte. */
export function brancherApercuDirect(racine, reglages, lire) {
  const scene = racine.querySelector('.apercu-direct .carte-scene');
  let signature = null;
  let demande = 0;

  const dessiner = async () => {
    const numero = ++demande;
    // Code factice : la carte d’aperçu ne doit mener à aucune page valide.
    const carte = await preparerCarte({ ...lire(), verificationId: 'apercu' }, reglages, {
      specimen: emulatorMode,
      signature,
    });
    if (numero !== demande || !scene.isConnected) return;
    scene.innerHTML = carte.recto;
    ajusterCartes(scene.parentElement);
    ajusterApercus(scene.parentElement);
  };

  dessiner();
  chargerSignature()
    .then((valeur) => {
      signature = valeur;
      dessiner();
    })
    .catch(() => {}); // Sans signature lisible, l’aperçu garde l’espace vide.
  return dessiner;
}
