import { getAuthState } from '../auth.js';
import { creerUtilisateur, listerUtilisateurs, modifierUtilisateur } from '../data/utilisateurs.js';
import { MOT_DE_PASSE_MIN, roleLabel, validerUtilisateur } from '../model.js';
import { escapeHtml, icon } from '../ui.js';

export function vueUtilisateurs() {
  return { titre: 'Utilisateurs', html: gabarit(), monter };
}

const options = (choisi) =>
  ['saisie', 'admin']
    .map((r) => `<option value="${r}" ${r === choisi ? 'selected' : ''}>${roleLabel(r)}</option>`)
    .join('');

function gabarit() {
  return `
    <section class="page page-formulaire">
      <header class="entete-page">
        <div>
          <p class="surtitre">Administration</p>
          <h1 id="titre-page" tabindex="-1">Utilisateurs</h1>
          <p class="intro">Les personnes qui se connectent à l’application. Un compte par personne : le journal indique qui a agi.</p>
        </div>
      </header>
      <div class="alerte alerte-succes" role="status" data-succes hidden></div>
      <div class="alerte alerte-erreur" role="alert" data-erreur hidden></div>

      <form class="bloc-formulaire" data-ajout novalidate>
        <h2>Ajouter un utilisateur</h2>
        <div class="grille-champs">
          <div class="champ">
            <label for="nouveau-nom">Nom d’utilisateur</label>
            <input id="nouveau-nom" name="nom" autocomplete="off" autocapitalize="none" maxlength="30" />
          </div>
          <div class="champ">
            <label for="nouveau-mdp">Premier mot de passe (au moins ${MOT_DE_PASSE_MIN} caractères)</label>
            <input id="nouveau-mdp" name="motDePasse" type="password" autocomplete="new-password" />
          </div>
          <div class="champ">
            <label for="nouveau-role">Rôle</label>
            <select id="nouveau-role" name="role">${options('saisie')}</select>
          </div>
        </div>
        <button type="submit" class="bouton bouton-principal">Ajouter</button>
      </form>

      <section class="bloc-formulaire">
        <h2>Comptes</h2>
        <p class="aide">Votre propre compte ne se modifie pas ici.</p>
        <div data-liste><div class="chargement-liste" role="status">Chargement…</div></div>
      </section>
    </section>`;
}

function monter() {
  const formulaire = document.querySelector('[data-ajout]');
  const liste = document.querySelector('[data-liste]');
  const succes = document.querySelector('[data-succes]');
  const alerte = document.querySelector('[data-erreur]');
  let comptes = [];

  const dire = (zone, texte) => {
    succes.hidden = true;
    alerte.hidden = true;
    zone.textContent = texte;
    zone.hidden = false;
    zone.scrollIntoView({ block: 'nearest' });
  };

  const charger = async () => {
    try {
      comptes = await listerUtilisateurs();
      const moi = getAuthState().user?.uid;
      liste.innerHTML = comptes.length
        ? `<ul class="liste-utilisateurs">${comptes
            .map(
              (c) => `
          <li data-uid="${escapeHtml(c.uid)}">
            <strong>${escapeHtml(c.nom)}</strong>
            <span class="badge badge-${c.actif ? 'valide' : 'annulee'}">${c.actif ? 'Actif' : 'Bloqué'}</span>
            <select aria-label="Rôle de ${escapeHtml(c.nom)}" data-role ${c.uid === moi ? 'disabled' : ''}>${options(c.role)}</select>
            <button type="button" class="bouton bouton-secondaire" data-bloquer ${c.uid === moi ? 'disabled' : ''}>${c.actif ? 'Bloquer' : 'Débloquer'}</button>
          </li>`
            )
            .join('')}</ul>`
        : '<p>Aucun compte enregistré pour le moment.</p>';
    } catch {
      liste.innerHTML = `<p class="message-erreur" role="alert">Impossible de charger les comptes.</p>
        <button type="button" class="bouton bouton-secondaire" data-recharger>${icon('refresh')} Réessayer</button>`;
    }
  };

  const changer = async (element, changement) => {
    const compte = comptes.find((c) => c.uid === element.closest('[data-uid]').dataset.uid);
    element.disabled = true;
    try {
      const nouveau = changement(compte);
      await modifierUtilisateur(compte, nouveau, getAuthState().user);
      dire(succes, `Compte « ${compte.nom} » mis à jour.`);
    } catch {
      dire(alerte, 'La modification a échoué. Vérifiez votre connexion et vos droits.');
    }
    await charger();
  };

  liste.addEventListener('change', (e) => {
    if (e.target.matches('[data-role]')) changer(e.target, () => ({ role: e.target.value }));
  });
  liste.addEventListener('click', (e) => {
    if (e.target.closest('[data-recharger]')) charger();
    const bouton = e.target.closest('[data-bloquer]');
    if (bouton) changer(bouton, (c) => ({ actif: !c.actif }));
  });

  formulaire.addEventListener('submit', async (e) => {
    e.preventDefault();
    const { valide, erreurs, valeurs } = validerUtilisateur(
      Object.fromEntries(new FormData(formulaire))
    );
    if (!valide) {
      dire(alerte, Object.values(erreurs).join(' '));
      return;
    }
    succes.hidden = true;
    alerte.hidden = true;
    const bouton = formulaire.querySelector('[type=submit]');
    bouton.disabled = true;
    try {
      await creerUtilisateur(valeurs, getAuthState().user);
      formulaire.reset();
      dire(succes, `Compte « ${valeurs.nom} » ajouté. Communiquez-lui son mot de passe de vive voix.`);
      await charger();
    } catch (erreur) {
      dire(alerte, erreur?.code ? 'L’ajout a échoué. Vérifiez votre connexion puis réessayez.' : erreur.message);
    }
    bouton.disabled = false;
  });

  charger();
}
