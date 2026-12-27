import { changerMotDePasse } from '../auth.js';
import { MOT_DE_PASSE_MIN } from '../model.js';

export function vueCompte() {
  return { titre: 'Mon mot de passe', html: gabarit(), monter };
}

function gabarit() {
  const champ = (id, libelle, auto) => `
    <div class="champ champ-plein">
      <label for="${id}">${libelle}</label>
      <input id="${id}" name="${id}" type="password" autocomplete="${auto}" />
    </div>`;
  return `
    <section class="page page-formulaire">
      <header class="entete-page">
        <div><h1 id="titre-page" tabindex="-1">Mon mot de passe</h1></div>
      </header>
      <div class="alerte alerte-succes" role="status" data-succes hidden></div>
      <div class="alerte alerte-erreur" role="alert" data-erreur hidden></div>
      <form class="bloc-formulaire" data-mdp novalidate>
        <div class="grille-champs">
          ${champ('actuel', 'Mot de passe actuel', 'current-password')}
          ${champ('nouveau', `Nouveau mot de passe (au moins ${MOT_DE_PASSE_MIN} caractères)`, 'new-password')}
          ${champ('confirmation', 'Nouveau mot de passe, encore une fois', 'new-password')}
        </div>
        <button type="submit" class="bouton bouton-principal">Changer le mot de passe</button>
      </form>
    </section>`;
}

function monter() {
  const formulaire = document.querySelector('[data-mdp]');
  const succes = document.querySelector('[data-succes]');
  const alerte = document.querySelector('[data-erreur]');

  formulaire.addEventListener('submit', async (e) => {
    e.preventDefault();
    const { actuel, nouveau, confirmation } = Object.fromEntries(new FormData(formulaire));
    succes.hidden = true;
    alerte.hidden = true;
    const refuser = (texte) => {
      alerte.textContent = texte;
      alerte.hidden = false;
    };
    if (nouveau.length < MOT_DE_PASSE_MIN) return refuser(`Au moins ${MOT_DE_PASSE_MIN} caractères.`);
    if (nouveau !== confirmation) return refuser('Les deux nouveaux mots de passe diffèrent.');
    const bouton = formulaire.querySelector('[type=submit]');
    bouton.disabled = true;
    try {
      await changerMotDePasse(actuel, nouveau);
      formulaire.reset();
      succes.textContent = 'Mot de passe changé.';
      succes.hidden = false;
    } catch (erreur) {
      refuser(
        ['auth/invalid-credential', 'auth/wrong-password'].includes(erreur?.code)
          ? 'Le mot de passe actuel est incorrect.'
          : 'Le changement a échoué. Vérifiez votre connexion puis réessayez.'
      );
    }
    bouton.disabled = false;
  });
}
