// Réglages : ouvrir la pré-inscription et fixer son code d’accès (administrateur).
import { getAuthState } from '../auth.js';
import { chargerAccesPreinscription, enregistrerAccesPreinscription } from '../data/preinscriptions.js';
import { codeAccesValide, normaliserCode, nouveauCode } from '../model.js';

export async function monterBlocPreinscription(zone) {
  zone.innerHTML = `
    <form class="bloc-formulaire" aria-labelledby="titre-preinscription" novalidate>
      <h2 id="titre-preinscription">Pré-inscription des agents</h2>
      <p>Les agents remplissent leur fiche sur <strong>${window.location.origin}/ma-fiche</strong> avec ce code. Changez-le s’il a trop circulé.</p>
      <div class="champ-case">
        <label class="case-label" for="preinscription-ouverte">
          <input id="preinscription-ouverte" type="checkbox" />
          <span>Pré-inscription ouverte</span>
        </label>
      </div>
      <div class="champ">
        <label for="code-acces">Code d’accès</label>
        <input id="code-acces" type="text" maxlength="24" autocomplete="off" autocapitalize="characters" />
      </div>
      <button type="button" class="bouton bouton-secondaire" data-generer>Générer un code</button>
      <p role="status" data-etat></p>
      <button type="submit" class="bouton bouton-principal bouton-largeur-auto" disabled>Enregistrer la pré-inscription</button>
    </form>`;
  const ouverte = zone.querySelector('#preinscription-ouverte');
  const code = zone.querySelector('#code-acces');
  const etat = zone.querySelector('[data-etat]');
  const bouton = zone.querySelector('[type=submit]');

  zone.querySelector('[data-generer]').addEventListener('click', () => {
    code.value = nouveauCode();
    etat.textContent = 'Nouveau code : enregistrez pour qu’il soit pris en compte.';
  });

  zone.querySelector('form').addEventListener('submit', async (evenement) => {
    evenement.preventDefault();
    const valeur = normaliserCode(code.value);
    if (!codeAccesValide(valeur)) {
      etat.textContent = 'Le code compte de 8 à 20 lettres, chiffres ou tirets.';
      return;
    }
    bouton.disabled = true;
    try {
      await enregistrerAccesPreinscription({ ouverte: ouverte.checked, code: valeur }, getAuthState().user.uid);
      code.value = valeur;
      etat.textContent = 'Pré-inscription enregistrée.';
    } catch {
      etat.textContent = 'L’enregistrement a échoué. Vérifiez la connexion puis réessayez.';
    }
    bouton.disabled = false;
  });

  try {
    const acces = await chargerAccesPreinscription();
    ouverte.checked = acces.ouverte;
    code.value = acces.code || nouveauCode();
    bouton.disabled = false;
  } catch {
    etat.textContent = 'Impossible de charger ce réglage. Rechargez la page.';
  }
}
