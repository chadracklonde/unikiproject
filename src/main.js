import './styles.css';
import { firebaseConfigured } from './firebase.js';
import {
  getAuthState,
  login,
  logout,
  startAuth,
  subscribeAuth
} from './auth.js';
import { loginEmail, roleLabel } from './model.js';
import { BARRE_LIENS, SIGNATURE_PIED, escapeHtml, icon } from './ui.js';
import { consumeFlash } from './flash.js';
import { effacerBrouillon } from './brouillon.js';
import { vueAgents } from './views/agents.js';
import { vueFormulaireAgent } from './views/agent-form.js';
import { vueCarte } from './views/carte.js';
import { vueTestImpression } from './views/test-impression.js';
import { vueReglages } from './views/reglages.js';
import { vueServices } from './views/services.js';
import { afficherAccueilPublic } from './views/accueil-public.js';
import { afficherAPropos } from './views/a-propos.js';
import { vueJournal } from './views/journal.js';
import { vueUtilisateurs } from './views/utilisateurs.js';
import { vueCompte } from './views/compte.js';
import { vueJeton, vuePreinscriptions } from './views/preinscriptions.js';
import { afficherMaFiche, afficherPresentation } from './views/ma-fiche.js';
import { afficherVerificationPublique } from './views/verification.js';
import { viderFeuilleImpression } from './card.js';

const root = document.querySelector('#app');

const NAVIGATION = [
  { path: '/', label: 'Accueil', icone: 'dashboard', roles: ['admin', 'saisie'] },
  { path: '/agents', label: 'Agents', icone: 'agents', roles: ['admin', 'saisie'] },
  { path: '/preinscriptions', label: 'Guichet', icone: 'qr', roles: ['admin', 'saisie'] },
  { path: '/utilisateurs', label: 'Utilisateurs', icone: 'agents', roles: ['admin'] },
  { path: '/journal', label: 'Journal', icone: 'journal', roles: ['admin'] },
  { path: '/reglages', label: 'Réglages', icone: 'reglages', roles: ['admin', 'saisie'] }
];

let authState = getAuthState();
let currentPath = normaliserChemin(window.location.pathname);
let focusApresRendu = false;
let connexionEnCours = false;

function normaliserChemin(pathname) {
  if (!pathname || pathname === '/') return '/';
  return pathname.replace(/\/+$/, '');
}

function estRoutePublique(chemin) {
  return chemin === '/v' || chemin.startsWith('/v/');
}

// Adresse du code QR de pré-inscription.
const jetonDuChemin = (chemin) => /^\/p\/([a-f0-9]{32})$/.exec(chemin)?.[1] || '';

function naviguer(chemin, { remplacer = false } = {}) {
  const cible = normaliserChemin(chemin);
  if (cible === currentPath) {
    rendre();
    return;
  }
  if (remplacer) window.history.replaceState({}, '', cible);
  else window.history.pushState({}, '', cible);
  currentPath = cible;
  window.scrollTo({ top: 0, behavior: 'auto' });
  focusApresRendu = true;
  rendre();
}

window.addEventListener('popstate', () => {
  currentPath = normaliserChemin(window.location.pathname);
  focusApresRendu = true;
  rendre();
});

window.addEventListener('uniki:naviguer', (event) => {
  const detail = event.detail || {};
  if (!detail.chemin) return;
  naviguer(detail.chemin, { remplacer: Boolean(detail.remplacer) });
});

document.addEventListener('click', (event) => {
  if (event.defaultPrevented || event.button !== 0) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

  const lien = event.target.closest('a[data-link]');
  if (lien) {
    event.preventDefault();
    naviguer(lien.getAttribute('href'));
    return;
  }

  const bouton = event.target.closest('[data-action="logout"]');
  if (bouton) {
    event.preventDefault();
    deconnecter(bouton);
  }
});

async function deconnecter(bouton) {
  bouton.disabled = true;
  try {
    // Ordinateur partagé : la saisie en cours ne reste pas après la déconnexion.
    effacerBrouillon(localStorage, getAuthState().user?.uid);
    await logout();
    // L'état d'authentification redirige vers la page de connexion.
  } catch {
    bouton.disabled = false;
    afficherErreurGlobale('La déconnexion a échoué. Vérifiez votre connexion puis réessayez.');
  }
}

function afficherErreurGlobale(message) {
  const zone = document.querySelector('#erreur-globale');
  if (!zone) return;
  zone.textContent = message;
  zone.hidden = false;
}

subscribeAuth((nouvelEtat) => {
  const etaitConnecte = Boolean(authState.user);
  authState = nouvelEtat;

  if (authState.user) {
    if (!etaitConnecte) focusApresRendu = true;
    if (currentPath === '/connexion') {
      currentPath = '/';
      window.history.replaceState({}, '', '/');
    }
  } else if (
    authState.ready &&
    !estRoutePublique(currentPath) &&
    !currentPath.startsWith('/p/') &&
    currentPath !== '/ma-fiche' &&
    currentPath !== '/connexion' &&
    currentPath !== '/' &&
    currentPath !== '/accueil' &&
    currentPath !== '/apropos'
  ) {
    // Ne rediriger qu'une fois l'état d'authentification connu, pour préserver
    // un lien direct (par exemple /agents/… ou /reglages) après rechargement.
    currentPath = '/connexion';
    window.history.replaceState({}, '', '/connexion');
  }

  rendre();
});

startAuth();

function definirIndexationPublique(active) {
  let meta = document.querySelector('meta#robots-verification');
  if (active) {
    if (!meta) {
      meta = document.createElement('meta');
      meta.id = 'robots-verification';
      meta.name = 'robots';
      meta.content = 'noindex, nofollow';
      document.head.appendChild(meta);
    }
  } else if (meta) {
    meta.remove();
  }
}

function rendre() {
  viderFeuilleImpression();
  if (estRoutePublique(currentPath)) {
    definirIndexationPublique(true);
    const segments = currentPath.slice('/v'.length).replace(/^\/+/, '').split('/');
    let id = '';
    try {
      id = segments.length === 1 ? decodeURIComponent(segments[0] || '') : '';
    } catch {
      id = '';
    }
    afficherVerificationPublique(root, id);
    return;
  }
  definirIndexationPublique(false);

  if (!firebaseConfigured) {
    afficherConfigurationManquante();
    return;
  }

  if (currentPath === '/ma-fiche') {
    afficherMaFiche(root);
    return;
  }

  if (!authState.ready) {
    afficherChargement();
    return;
  }

  if (currentPath === '/apropos') {
    afficherAPropos(root);
    return;
  }

  // L'accueil public reste accessible une fois connecté.
  if (currentPath === '/accueil') {
    afficherAccueilPublic(root, naviguer, Boolean(authState.user));
    return;
  }

  if (!authState.user) {
    if (currentPath.startsWith('/p/')) {
      afficherPresentation(root);
      return;
    }
    if (currentPath === '/') {
      afficherAccueilPublic(root, naviguer);
      return;
    }
    afficherConnexion();
    return;
  }

  afficherApplication();
  if (focusApresRendu) {
    focusApresRendu = false;
    focusTitre();
  }
}

function focusTitre() {
  const titre = document.querySelector('#titre-page');
  if (titre) titre.focus({ preventScroll: true });
}

function afficherChargement() {
  document.title = 'Chargement — UNIKI Agent';
  root.innerHTML = `
    <div class="demarrage" role="status" aria-live="polite">
      <img src="/logo-uniki.png" alt="" width="56" height="67" />
      <p>Chargement d’UNIKI Agent…</p>
    </div>`;
}

function afficherConfigurationManquante() {
  document.title = 'Configuration requise — UNIKI Agent';
  root.innerHTML = `
    <main id="contenu" class="page-message">
      <div class="panneau panneau-message">
        <img src="/logo-uniki.png" alt="Université de Kindu" width="56" height="67" />
        <h1 id="titre-page" tabindex="-1">Configuration Firebase requise</h1>
        <p>L’application n’est pas encore reliée à Firebase. Ajoutez les variables
        <code>VITE_FIREBASE_*</code> dans un fichier <code>.env.local</code>, en vous aidant de
        <code>.env.example</code>, puis relancez l’application.</p>
        <p class="aide">Pour développer en local, le fichier <code>.env.development</code> utilise
        déjà les émulateurs Firebase avec des données fictives.</p>
      </div>
    </main>`;
}

/* ------------------------------------------------------------------ */
/* Connexion                                                           */
/* ------------------------------------------------------------------ */

function afficherConnexion() {
  document.title = 'Connexion — UNIKI Agent';
  connexionEnCours = false;
  const notice = authState.notice
    ? `<div class="alerte alerte-avertissement" role="alert">${icon('alert')}<p>${escapeHtml(authState.notice)}</p></div>`
    : '';

  root.innerHTML = `
    ${BARRE_LIENS}
    <main id="contenu" class="page-connexion">
      <section class="connexion-presentation" aria-label="Présentation d’UNIKI Agent">
        <div class="presentation-interieur">
          <div class="presentation-marque">
            <img src="/logo-uniki.png" alt="Logo de l’Université de Kindu" width="64" height="76" />
            <div>
              <p class="surtitre-clair">Université de Kindu</p>
              <p class="titre-marque">UNIKI Agent</p>
            </div>
          </div>
          <div class="presentation-texte">
            <p class="presentation-accroche">Base de données des agents de l’Université de Kindu.</p>
            <p class="presentation-detail">Elle sert aussi à sortir leurs cartes de service avec code QR, que chacun peut vérifier.</p>
          </div>
          <ul class="presentation-liste">
            <li>${icon('agents')}<span>Fiches des agents et photos</span></li>
            <li>${icon('shield')}<span>Cartes avec code QR et page de vérification</span></li>
            <li>${icon('journal')}<span>Impression suivie et journal des actions</span></li>
          </ul>
          <p class="presentation-mention">Service numérique · Université de Kindu</p>
        </div>
      </section>

      <section class="connexion-formulaire" aria-labelledby="titre-connexion">
        <div class="carte-connexion">
          <div class="connexion-marque-mobile">
            <img src="/logo-uniki.png" alt="" width="44" height="52" />
            <div>
              <p class="surtitre">Université de Kindu</p>
              <p class="titre-marque-mobile">UNIKI Agent</p>
            </div>
          </div>

          <p class="connexion-base">Base de données des agents de l’Université de Kindu</p>

          <p class="surtitre">Espace du personnel</p>
          <h1 id="titre-connexion" tabindex="-1">Connexion</h1>
          <p class="intro">Utilisez le nom d’utilisateur et le mot de passe fournis par l’administrateur.</p>

          ${notice}

          <form id="formulaire-connexion" novalidate>
            <div id="erreur-globale" class="alerte alerte-erreur" role="alert" tabindex="-1" hidden></div>

            <div class="champ">
              <label for="username">Nom d’utilisateur</label>
              <input
                id="username"
                name="username"
                type="text"
                inputmode="text"
                autocomplete="username"
                autocapitalize="none"
                autocorrect="off"
                spellcheck="false"
                maxlength="30"
                required
                aria-describedby="username-aide username-erreur"
              />
              <p id="username-aide" class="aide">Sans espaces. Exemple : jean.k</p>
              <p id="username-erreur" class="message-erreur" role="alert" hidden></p>
            </div>

            <div class="champ">
              <label for="password">Mot de passe</label>
              <div class="champ-mot-de-passe">
                <input
                  id="password"
                  name="password"
                  type="password"
                  autocomplete="current-password"
                  required
                  aria-describedby="password-erreur"
                />
                <button
                  type="button"
                  id="afficher-mot-de-passe"
                  class="bouton-oeil"
                  aria-label="Afficher le mot de passe"
                  aria-pressed="false"
                  aria-controls="password"
                >${icon('eye')}</button>
              </div>
              <p id="password-erreur" class="message-erreur" role="alert" hidden></p>
            </div>

            <button type="submit" id="bouton-connexion" class="bouton bouton-principal bouton-large">
              Se connecter
            </button>
          </form>

          <div class="note-connexion">
            <p><strong>Compte :</strong> les comptes sont créés uniquement par l’administrateur.</p>
            <p><strong>Mot de passe oublié :</strong> demandez un nouveau compte à l’administrateur.</p>
          </div>
        </div>
        <p class="mention-legale">${SIGNATURE_PIED}</p>
      </section>
    </main>`;

  brancherFormulaireConnexion();
  if (authState.notice) {
    document.title = 'Connexion — UNIKI Agent';
  }
}

function brancherFormulaireConnexion() {
  const formulaire = document.querySelector('#formulaire-connexion');
  const champNom = document.querySelector('#username');
  const champMotDePasse = document.querySelector('#password');
  const bouton = document.querySelector('#bouton-connexion');
  const boutonOeil = document.querySelector('#afficher-mot-de-passe');
  const erreurGlobale = document.querySelector('#erreur-globale');

  if (!formulaire) return;

  boutonOeil.addEventListener('click', () => {
    const visible = champMotDePasse.type === 'text';
    champMotDePasse.type = visible ? 'password' : 'text';
    boutonOeil.setAttribute('aria-pressed', String(!visible));
    boutonOeil.setAttribute('aria-label', visible ? 'Afficher le mot de passe' : 'Masquer le mot de passe');
    boutonOeil.innerHTML = icon(visible ? 'eye' : 'eyeOff');
    champMotDePasse.focus();
  });

  formulaire.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (connexionEnCours) return;

    erreurGlobale.hidden = true;
    erreurGlobale.textContent = '';
    const avertissement = formulaire.closest('.carte-connexion')?.querySelector('.alerte-avertissement');
    if (avertissement) avertissement.hidden = true;
    masquerErreur('username');
    masquerErreur('password');

    const username = champNom.value.trim();
    const password = champMotDePasse.value;
    let premierInvalide = null;

    try {
      loginEmail(username);
    } catch {
      afficherErreur(
        'username',
        'Saisissez un nom d’utilisateur valide : 3 à 30 caractères, sans espace (lettres, chiffres, point, tiret ou souligné).'
      );
      premierInvalide = champNom;
    }

    if (!password) {
      afficherErreur('password', 'Saisissez votre mot de passe.');
      premierInvalide ??= champMotDePasse;
    }

    if (premierInvalide) {
      premierInvalide.focus();
      return;
    }

    connexionEnCours = true;
    bouton.disabled = true;
    bouton.setAttribute('aria-busy', 'true');
    bouton.textContent = 'Connexion…';

    try {
      await login(username, password);
      // L'état d'authentification prend le relais et affiche l'application.
    } catch (erreur) {
      if (!document.body.contains(formulaire)) return;
      erreurGlobale.textContent = messageErreurConnexion(erreur);
      erreurGlobale.hidden = false;
      bouton.disabled = false;
      bouton.removeAttribute('aria-busy');
      bouton.textContent = 'Se connecter';
      connexionEnCours = false;
      erreurGlobale.focus?.();
      champMotDePasse.select();
    }
  });
}

function messageErreurConnexion(erreur) {
  const code = erreur?.code || '';
  if (
    [
      'auth/invalid-credential',
      'auth/wrong-password',
      'auth/user-not-found',
      'auth/invalid-email'
    ].includes(code)
  ) {
    return 'Nom d’utilisateur ou mot de passe incorrect.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Trop de tentatives. Patientez quelques minutes avant de réessayer.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Connexion impossible : vérifiez votre accès à Internet puis réessayez.';
  }
  if (code === 'uniki/not-configured') {
    return 'Firebase n’est pas configuré. Contactez l’administrateur.';
  }
  return 'La connexion a échoué. Réessayez dans un instant.';
}

function afficherErreur(champId, message) {
  const champ = document.querySelector(`#${champId}`);
  const zone = document.querySelector(`#${champId}-erreur`);
  if (!champ || !zone) return;
  zone.textContent = message;
  zone.hidden = false;
  champ.setAttribute('aria-invalid', 'true');
}

function masquerErreur(champId) {
  const champ = document.querySelector(`#${champId}`);
  const zone = document.querySelector(`#${champId}-erreur`);
  if (!champ || !zone) return;
  zone.textContent = '';
  zone.hidden = true;
  champ.removeAttribute('aria-invalid');
}

/* ------------------------------------------------------------------ */
/* Application connectée                                               */
/* ------------------------------------------------------------------ */

function afficherApplication() {
  const { role, user } = authState;
  const nomUtilisateur = user.email ? user.email.split('@')[0] : 'utilisateur';
  const elementsNavigation = NAVIGATION.filter((element) => element.roles.includes(role));
  const page = resoudrePage(role, nomUtilisateur);
  const flash = consumeFlash();

  document.title = `${page.titre} — UNIKI Agent`;

  root.innerHTML = `
    <div class="coque-application">
      ${BARRE_LIENS.replace('>Accueil<', '>Accueil public<')}
      <header class="entete">
        <div class="entete-contenu">
          <a class="marque" href="/" data-link aria-label="UNIKI Agent, retour à l’accueil">
            <img src="/logo-uniki.png" alt="" width="36" height="43" />
            <span class="marque-texte">
              <strong>UNIKI Agent</strong>
              <span>Université de Kindu</span>
            </span>
          </a>

          <nav class="navigation-bureau" aria-label="Navigation principale">
            ${elementsNavigation.map((element) => lienNavigation(element)).join('')}
          </nav>

          <div class="compte">
            <div class="compte-identite">
              <a class="compte-nom" href="/compte" data-link title="Changer mon mot de passe">${escapeHtml(nomUtilisateur)}</a>
              <span class="badge-role">${escapeHtml(roleLabel(role))}</span>
            </div>
            <button type="button" class="bouton-deconnexion" data-action="logout" aria-label="Se déconnecter">
              ${icon('logout')}<span>Déconnexion</span>
            </button>
          </div>
        </div>
      </header>

      <main id="contenu" class="contenu-application">
        ${
          flash
            ? `<div class="alerte alerte-${flash.type === 'erreur' ? 'erreur' : 'succes'}" role="${flash.type === 'erreur' ? 'alert' : 'status'}">${icon(flash.type === 'erreur' ? 'alert' : 'check')}<p>${escapeHtml(flash.texte)}</p></div>`
            : ''
        }
        ${page.html}
      </main>

      <footer class="pied">
        <p>${SIGNATURE_PIED}</p>
      </footer>

      <nav class="navigation-mobile" aria-label="Navigation principale">
        ${elementsNavigation.map((element) => lienNavigation(element, true)).join('')}
      </nav>
    </div>`;

  if (typeof page.monter === 'function') page.monter();
}

function lienNavigation(element, mobile = false) {
  const actif =
    element.path === '/'
      ? currentPath === '/'
      : currentPath === element.path || currentPath.startsWith(`${element.path}/`);
  return `
    <a href="${element.path}" data-link class="${mobile ? 'lien-mobile' : 'lien-navigation'}${actif ? ' actif' : ''}" ${actif ? 'aria-current="page"' : ''}>
      ${icon(element.icone)}
      <span>${element.label}</span>
    </a>`;
}

function resoudrePage(role, nomUtilisateur) {
  if (currentPath === '/') return pageAccueil(role, nomUtilisateur);
  if (currentPath === '/agents') return vueAgents();
  if (currentPath === '/agents/nouveau') return vueFormulaireAgent();
  if (currentPath === '/test-impression') return vueTestImpression();
  if (currentPath.startsWith('/agents/')) {
    const segments = currentPath.slice('/agents/'.length).split('/');
    let id;
    try {
      id = decodeURIComponent(segments[0]);
    } catch {
      return pageIntrouvable();
    }
    if (!id || id === 'nouveau') return pageIntrouvable();
    if (segments.length === 2 && segments[1] === 'carte') return vueCarte({ id });
    if (segments.length === 1) return vueFormulaireAgent({ id });
    return pageIntrouvable();
  }
  if (jetonDuChemin(currentPath)) return vueJeton(jetonDuChemin(currentPath));
  if (currentPath === '/preinscriptions') return vuePreinscriptions();
  const pre = /^\/preinscriptions\/([a-f0-9]{64})$/.exec(currentPath);
  if (pre) return vueFormulaireAgent({ preinscriptionId: pre[1] });
  if (currentPath === '/compte') return vueCompte();
  if (currentPath === '/utilisateurs') {
    if (role !== 'admin') return pageAccesRefuse();
    return vueUtilisateurs();
  }
  if (currentPath === '/journal') {
    if (role !== 'admin') return pageAccesRefuse();
    return vueJournal();
  }
  if (currentPath === '/reglages') {
    if (role === 'admin') return vueReglages();
    return role === 'saisie' ? vueServices() : pageAccesRefuse();
  }
  return pageIntrouvable();
}

function pageAccueil(role, nomUtilisateur) {
  const estAdmin = role === 'admin';
  const cartes = [
    {
      href: '/agents',
      icone: 'agents',
      titre: 'Fiches des agents',
      texte: 'Créer, rechercher et mettre à jour les fiches avec photo, matricule et numéro de carte.'
    },
    {
      href: '/test-impression',
      icone: 'printer',
      titre: 'Test d’impression',
      texte: 'Imprimer une carte fictive SPÉCIMEN pour vérifier le format CR80 et l’alignement.'
    },
    estAdmin
      ? {
          href: '/utilisateurs',
          icone: 'agents',
          titre: 'Utilisateurs',
          texte: 'Ajouter les personnes qui se connectent, choisir leur rôle, les bloquer.'
        }
      : null,
    estAdmin
      ? {
          href: '/reglages',
          icone: 'reglages',
          titre: 'Réglages',
          texte: 'Durée de validité, année académique, services, Recteur, adresses et coordonnées.'
        }
      : {
          href: '/reglages',
          icone: 'reglages',
          titre: 'Services',
          texte: 'Ajouter les services proposés dans la fiche d’un agent.'
        },
    estAdmin
      ? {
          href: '/journal',
          icone: 'journal',
          titre: 'Journal des actions',
          texte: 'Consulter les créations, modifications, impressions et changements de statut.'
        }
      : null
  ].filter(Boolean);

  return {
    titre: 'Accueil',
    html: `
      <section class="page">
        <header class="entete-page">
          <div>
            <p class="surtitre">Tableau de bord</p>
            <h1 id="titre-page" tabindex="-1">Bonjour, ${escapeHtml(nomUtilisateur)}</h1>
            <p class="intro">Vous êtes connecté(e) avec le rôle <strong>${escapeHtml(roleLabel(role))}</strong>.</p>
          </div>
        </header>
        <div id="erreur-globale" class="alerte alerte-erreur" role="alert" hidden></div>

        <div class="grille-actions">
          ${cartes
            .map(
              (carte) => `
            <a class="carte-action" href="${carte.href}" data-link>
              <span class="pastille-icone">${icon(carte.icone)}</span>
              <span class="carte-action-texte">
                <h2>${carte.titre}</h2>
                <p>${carte.texte}</p>
              </span>
              <span class="carte-action-fleche" aria-hidden="true">${icon('arrowRight')}</span>
            </a>`
            )
            .join('')}
        </div>

        <div class="grille-deux">
          <section class="panneau" aria-labelledby="titre-acces">
            <h2 id="titre-acces">Vos accès</h2>
            ${
              estAdmin
                ? '<p>En tant qu’administrateur, vous gérez les comptes, validez, suspendez ou annulez les cartes, modifiez les réglages et consultez le journal.</p>'
                : '<p>En tant qu’agent de saisie, vous créez et modifiez les fiches et imprimez les cartes validées. La validation, la suspension et les réglages sont réservés à l’administrateur.</p>'
            }
            <p class="note">Compte : <strong>${escapeHtml(nomUtilisateur)}</strong>. Pour changer de mot de passe, touchez votre nom en haut de l’écran. Pour changer de rôle, contactez l’administrateur.</p>
          </section>
          <section class="panneau panneau-info" aria-labelledby="titre-securite">
            <h2 id="titre-securite">Bon à savoir</h2>
            <ul class="liste-puces">
              <li>Ne partagez jamais votre mot de passe.</li>
              <li>Les données des agents ne sont visibles que par le personnel autorisé.</li>
              <li>La page publique de vérification n’affiche jamais l’adresse ni la date de naissance.</li>
            </ul>
          </section>
        </div>
      </section>`
  };
}

function pageAccesRefuse() {
  return {
    titre: 'Accès refusé',
    html: `
      <section class="page">
        <a class="retour" href="/" data-link>${icon('arrowLeft')} Tableau de bord</a>
        <div class="panneau panneau-vide">
          <span class="pastille-icone pastille-grande">${icon('alert')}</span>
          <h1 id="titre-page" tabindex="-1">Accès réservé</h1>
          <p>Cette page est réservée à l’administrateur. Votre compte n’a pas les droits nécessaires.</p>
          <a class="bouton bouton-secondaire" href="/" data-link>Retour à l’accueil</a>
        </div>
      </section>`
  };
}

function pageIntrouvable() {
  return {
    titre: 'Page introuvable',
    html: `
      <section class="page">
        <a class="retour" href="/" data-link>${icon('arrowLeft')} Tableau de bord</a>
        <div class="panneau panneau-vide">
          <span class="pastille-icone pastille-grande">${icon('alert')}</span>
          <h1 id="titre-page" tabindex="-1">Page introuvable</h1>
          <p>L’adresse demandée n’existe pas ou a été déplacée.</p>
          <a class="bouton bouton-secondaire" href="/" data-link>Retour à l’accueil</a>
        </div>
      </section>`
  };
}
