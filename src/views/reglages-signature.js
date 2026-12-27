import { getAuthState } from '../auth.js';
import { chargerSignature, enregistrerSignature } from '../data/signature.js';
import { preparerImageSignature } from '../signature-image.js';
import { escapeHtml, icon } from '../ui.js';

const CHAMPS = {
  deux: [
    ['signature', 'Signature'],
    ['sceau', 'Sceau'],
  ],
  une: [['combinee', 'Image signée et cachetée']],
};

/** Bloc « Signature et sceau » ajouté sous le formulaire des réglages. */
export async function monterBlocSignature(racine) {
  const bloc = document.createElement('section');
  bloc.className = 'bloc-formulaire bloc-signature';
  bloc.setAttribute('aria-labelledby', 'titre-signature');
  racine.appendChild(bloc);

  const titre = '<h2 id="titre-signature">Signature et sceau</h2>';

  const charger = async () => {
    bloc.innerHTML = `${titre}<div class="chargement-liste" role="status">Chargement…</div>`;
    try {
      const etat = await chargerSignature();
      if (bloc.isConnected) afficher(etat);
    } catch {
      if (!bloc.isConnected) return;
      bloc.innerHTML = `${titre}
        <p class="message-erreur" role="alert">Impossible de charger la signature. Vérifiez votre connexion.</p>
        <button type="button" class="bouton bouton-secondaire" data-recharger>${icon('refresh')} Réessayer</button>`;
      bloc.querySelector('[data-recharger]').addEventListener('click', charger);
    }
  };

  const afficher = (etat) => {
    bloc.innerHTML = `${titre}
      <fieldset class="commandes-signature">
      <p class="aide">Accord écrit du Recteur requis. Signez ou cachetez une feuille blanche bien éclairée, puis scannez-la ou photographiez-la (PNG ou JPEG). Le fond clair sera effacé.</p>
      <fieldset class="choix-signature">
        <legend>Images fournies</legend>
        <label><input type="radio" name="modeSignature" value="deux" /> Deux images</label>
        <label><input type="radio" name="modeSignature" value="une" /> Une seule image</label>
      </fieldset>
      <div class="images-signature"></div>
      <p class="message-erreur" role="alert" data-erreur hidden></p>
      <p class="alerte alerte-succes" role="status" data-succes hidden></p>
      <p class="alerte alerte-avertissement" role="status" data-attente hidden>Modification non enregistrée : les cartes s’impriment encore avec l’ancien réglage.</p>
      <div class="actions-formulaire">
        <button type="button" class="bouton bouton-principal" data-enregistrer>Enregistrer la signature</button>
      </div>
      </fieldset>`;

    const zone = bloc.querySelector('.images-signature');
    const erreur = bloc.querySelector('[data-erreur]');
    const succes = bloc.querySelector('[data-succes]');
    const bouton = bloc.querySelector('[data-enregistrer]');
    // Pendant un import ou un enregistrement, tout le bloc est inactif.
    const occuper = (occupe) => {
      bloc.querySelector('.commandes-signature').disabled = occupe;
    };

    const attente = bloc.querySelector('[data-attente]');
    const modifier = () => {
      attente.hidden = false;
    };

    const signaler = (message) => {
      erreur.textContent = message;
      erreur.hidden = !message;
      succes.hidden = true;
    };

    const dessiner = () => {
      zone.innerHTML = CHAMPS[etat.mode]
        .map(
          ([champ, libelle]) => `
          <div class="image-signature">
            <p><strong>${libelle}</strong></p>
            <div class="apercu-signature">${
              etat[champ]
                ? `<img src="${escapeHtml(etat[champ])}" alt="Aperçu : ${libelle}" />`
                : '<span>Aucune image</span>'
            }</div>
            <label class="bouton bouton-secondaire">
              ${icon('upload')} ${etat[champ] ? 'Remplacer' : 'Choisir un fichier'}
              <input type="file" class="sr-only" accept="image/png,image/jpeg" data-champ="${champ}" />
            </label>
            ${etat[champ] ? `<button type="button" class="bouton bouton-secondaire" data-retirer="${champ}">Retirer</button>` : ''}
          </div>`
        )
        .join('');
    };

    for (const radio of bloc.querySelectorAll('[name="modeSignature"]')) {
      radio.checked = radio.value === etat.mode;
      radio.addEventListener('change', () => {
        etat.mode = radio.value;
        modifier();
        signaler('');
        dessiner();
      });
    }

    zone.addEventListener('change', async (evenement) => {
      const champ = evenement.target.dataset.champ;
      const fichier = evenement.target.files?.[0];
      if (!champ || !fichier) return;
      signaler('');
      occuper(true);
      try {
        etat[champ] = await preparerImageSignature(fichier);
        modifier();
        dessiner();
      } catch (probleme) {
        // L’image déjà en place est conservée.
        evenement.target.value = '';
        signaler(probleme?.message || 'Image illisible.');
      } finally {
        occuper(false);
      }
    });

    zone.addEventListener('click', (evenement) => {
      const champ = evenement.target.closest('[data-retirer]')?.dataset.retirer;
      if (!champ) return;
      etat[champ] = '';
      modifier();
      signaler('');
      dessiner();
    });

    bouton.addEventListener('click', async () => {
      signaler('');
      occuper(true);
      try {
        const utilisateur = getAuthState().user;
        if (!utilisateur) throw new Error('Votre session a expiré. Reconnectez-vous.');
        await enregistrerSignature(etat, utilisateur.uid);
        attente.hidden = true;
        succes.textContent = 'Signature enregistrée.';
        succes.hidden = false;
      } catch (probleme) {
        signaler(
          probleme?.code === 'permission-denied'
            ? 'Enregistrement refusé : réservé à l’administrateur.'
            : probleme?.message || 'L’enregistrement a échoué. Réessayez.'
        );
      } finally {
        occuper(false);
      }
    });

    dessiner();
  };

  await charger();
}
