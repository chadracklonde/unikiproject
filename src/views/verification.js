import { chargerPhotosVisibles } from '../data/photos.js';
import { refPhoto } from '../model.js';
import { doc, getDoc } from 'firebase/firestore';
import { db, firebaseConfigured } from '../firebase.js';
import { chargerInfosPubliques } from '../data/reglages.js';
import {
  CATEGORIE_LABELS,
  CONTACTS,
  REGLAGES_DEFAUT,
  etatPublic,
  lienAppel,
  lienWhatsApp,
} from '../model.js';
import { SIGNATURE_PIED, escapeHtml, formatDateFr, icon } from '../ui.js';

// Un identifiant de vérification est un jeton aléatoire (UUID sans tirets).
const ID_VALIDE = /^[A-Za-z0-9_-]{16,64}$/;

/**
 * Affiche la page publique de vérification d’une carte (route /v/<identifiant>).
 * Accessible sans compte ; ne lit que la fiche publique correspondant à
 * l’identifiant, jamais l’adresse personnelle ni la date de naissance.
 */
export function afficherVerificationPublique(racine, idBrut) {
  const id = typeof idBrut === 'string' ? idBrut.trim() : '';
  document.title = 'Vérification d’une carte — UNIKI';

  racine.innerHTML = squelette(etatChargement());
  const conteneur = racine.querySelector('.page-publique');
  const zone = conteneur.querySelector('.contenu-public');
  const actif = () => Boolean(conteneur && conteneur.isConnected && racine.contains(conteneur));

  const afficher = (html) => {
    if (!actif()) return;
    zone.innerHTML = html;
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const introuvable = () => {
    document.title = 'Carte introuvable — UNIKI';
    afficher(etatIntrouvable());
  };

  if (!firebaseConfigured || !db) {
    document.title = 'Vérification indisponible — UNIKI';
    afficher(
      etatErreur(
        'Vérification indisponible',
        'Le service de vérification n’est pas encore relié. Contactez le service numérique de l’Université de Kindu.'
      )
    );
    return;
  }

  if (!ID_VALIDE.test(id)) {
    introuvable();
    return;
  }

  const lancer = async () => {
    if (!actif()) return;
    zone.innerHTML = etatChargement();
    let fiche = null;
    let infos = { adresses: REGLAGES_DEFAUT.adresses, siteWeb: REGLAGES_DEFAUT.siteWeb };
    try {
      const [snap, infosPubliques] = await Promise.all([
        getDoc(doc(db, 'verifications', id)),
        chargerInfosPubliques(),
      ]);
      if (!actif()) return;
      infos = infosPubliques;
      fiche = snap.exists() ? snap.data() : null;
    } catch (erreur) {
      if (!actif()) return;
      const reseau =
        erreur?.code === 'unavailable' || erreur?.code === 'deadline-exceeded';
      document.title = 'Vérification impossible — UNIKI';
      afficher(
        etatErreur(
          'Vérification impossible',
          reseau
            ? 'Connexion au serveur impossible. Vérifiez votre accès à Internet puis réessayez.'
            : 'La vérification n’a pas pu aboutir. Réessayez dans un instant.'
        )
      );
      zone.querySelector('[data-reessayer]')?.addEventListener('click', lancer);
      return;
    }

    if (!fiche) {
      introuvable();
      return;
    }

    const etat = etatPublic(fiche);
    document.title = `${etat.titre} — UNIKI`;
    afficher(htmlFiche(fiche, etat, infos));
    chargerPhotosVisibles(zone);
  };

  lancer();
}

/* ------------------------------------------------------------------ */
/* Squelette et états                                                  */
/* ------------------------------------------------------------------ */

function squelette(contenu) {
  return `
    <div class="page-publique">
      <header class="entete-publique">
        <img src="/logo-uniki.png" alt="" width="44" height="52" />
        <div>
          <p class="surtitre">Université de Kindu</p>
          <p class="titre-public">Vérification d’une carte de service</p>
        </div>
        <a class="bouton bouton-secondaire lien-connexion" href="/" data-link>Accueil</a>
      </header>
      <main id="contenu" class="contenu-public">
        ${contenu}
      </main>
      <footer class="pied pied-public">
        <p>${SIGNATURE_PIED}</p>
      </footer>
    </div>`;
}

function etatChargement() {
  return `
    <section class="panneau panneau-message" role="status" aria-live="polite">
      <div class="chargement-liste">Vérification de la carte…</div>
    </section>`;
}

function etatIntrouvable() {
  return `
    <section class="panneau panneau-vide">
      <span class="pastille-icone pastille-grande">${icon('alert')}</span>
      <h1 id="titre-page" tabindex="-1">Carte introuvable</h1>
      <p>Aucune carte de service ne correspond à cette adresse. Vérifiez que le code QR est complet, ou contactez le service numérique de l’Université de Kindu.</p>
    </section>
    ${htmlContacts({})}
    <p class="verification-mention">Seules les informations nécessaires à la vérification sont affichées. L’adresse personnelle et la date de naissance de l’agent ne sont jamais publiées.</p>`;
}

function etatErreur(titre, message) {
  return `
    <section class="panneau panneau-vide">
      <span class="pastille-icone pastille-grande">${icon('alert')}</span>
      <h1 id="titre-page" tabindex="-1">${escapeHtml(titre)}</h1>
      <p>${escapeHtml(message)}</p>
      <button type="button" class="bouton bouton-secondaire" data-reessayer>
        ${icon('refresh')} Réessayer
      </button>
    </section>`;
}

/* ------------------------------------------------------------------ */
/* Fiche publique                                                      */
/* ------------------------------------------------------------------ */

function htmlFiche(fiche, etat, infos) {
  const nom = String(fiche.nom || 'Nom inconnu');
  const photo = refPhoto(fiche.photoChemin) ? fiche.photoChemin : '';
  const emailPro = String(fiche.emailPro || '').trim();
  const nomRecteur = String(fiche.nomRecteur || '').trim();
  const categorie = CATEGORIE_LABELS[fiche.categorie] || String(fiche.categorie || '—');
  const maintenant = new Date();
  const classeBadge = etat.etat === 'valide' ? 'valide' : etat.etat === 'brouillon' ? 'brouillon' : etat.etat === 'expiree' ? 'expiree' : 'annulee';

  const champs = [
    ['Matricule', escapeHtml(fiche.matricule || '—')],
    ['Fonction', escapeHtml(fiche.fonction || '—')],
    ['Grade', escapeHtml(fiche.grade || '—')],
    ['Service d’affectation', escapeHtml(fiche.service || '—')],
    ['Catégorie du personnel', escapeHtml(categorie)],
    ['Numéro de carte', escapeHtml(fiche.numeroCarte || '—')],
    ['Année académique', escapeHtml(fiche.anneeAcademique || '—')],
    ...(fiche.anneeEngagement
      ? [['Année d’engagement', escapeHtml(fiche.anneeEngagement)]]
      : []),
    ['Date de délivrance', escapeHtml(formatDateFr(fiche.dateDelivrance) || '—')],
    ...(fiche.dateExpiration === ''
      ? []
      : [['Date d’expiration', escapeHtml(formatDateFr(fiche.dateExpiration) || '—')]]),
    ['État de la carte', `<span class="badge badge-${classeBadge}">${escapeHtml(etat.libelleEtat)}</span>`],
  ];
  if (emailPro) {
    champs.push([
      'E-mail professionnel',
      `<a href="mailto:${escapeHtml(emailPro)}">${escapeHtml(emailPro)}</a>`,
    ]);
  }
  if (nomRecteur) {
    champs.push(['Recteur', escapeHtml(nomRecteur)]);
  }

  return `
    <section class="panneau verdict-carte ${etat.valide ? 'verdict-valide' : 'verdict-invalide'}" aria-labelledby="titre-page">
      <span class="verdict-icone" aria-hidden="true">${icon(etat.valide ? 'shield' : 'alert')}</span>
      <div class="verdict-texte">
        <h1 id="titre-page" tabindex="-1">${escapeHtml(etat.titre)}</h1>
        <p class="verdict-detail">${escapeHtml(etat.detail)}</p>
        <p class="verification-date">
          Vérification effectuée le <time datetime="${escapeHtml(maintenant.toISOString())}">${escapeHtml(formatDateHeureVerification(maintenant))}</time>
        </p>
      </div>
    </section>

    <section class="panneau fiche-verification" aria-labelledby="nom-agent">
      <div class="verification-entete">
        <div class="verification-photo">
          ${
            photo
              ? `<img data-photo="${escapeHtml(photo)}" alt="Photo de ${escapeHtml(nom)}" />`
              : `<span class="verification-photo-vide">${icon('user')}</span>`
          }
        </div>
        <div class="verification-identite">
          <p class="surtitre">Titulaire de la carte</p>
          <h2 id="nom-agent">${escapeHtml(nom)}</h2>
          <p class="verification-numero">Carte de service n° <strong>${escapeHtml(fiche.numeroCarte || '—')}</strong></p>
        </div>
      </div>

      <dl class="grille-verification">
        ${champs
          .map(
            ([libelle, valeur]) =>
              `<div><dt>${escapeHtml(libelle)}</dt><dd>${valeur}</dd></div>`
          )
          .join('')}
      </dl>
    </section>

    ${
      etat.valide
        ? `<section class="panneau verification-assistance" aria-labelledby="titre-assistance">
            <span class="pastille-icone">${icon('shield')}</span>
            <div>
              <h2 id="titre-assistance">Assistance au porteur</h2>
              <p>Les autorités civiles, militaires et policières sont priées d’apporter leur assistance au porteur de la présente carte en cas de nécessité.</p>
            </div>
          </section>`
        : ''
    }

    ${htmlContacts({ numeroCarte: fiche.numeroCarte || '', nom })}

    ${htmlUniversite(infos)}

    <p class="verification-mention">Seules les informations nécessaires à la vérification sont affichées. L’adresse personnelle et la date de naissance de l’agent ne sont jamais publiées.</p>`;
}

function htmlContacts({ numeroCarte = '', nom = '' } = {}) {
  const message = numeroCarte
    ? `Bonjour, au sujet de la carte de service n° ${numeroCarte}${nom ? ` (${nom})` : ''}. `
    : 'Bonjour, je souhaite signaler une carte de service perdue ou retrouvée. ';
  const texte = numeroCarte
    ? `Signalez-le à l’Université de Kindu en indiquant le numéro de carte <strong>${escapeHtml(numeroCarte)}</strong>.`
    : 'Contactez l’Université de Kindu pour signaler une carte perdue ou retrouvée.';

  return `
    <section class="panneau verification-contact" aria-labelledby="titre-contact">
      <h2 id="titre-contact">Carte perdue ou retrouvée ?</h2>
      <p>${texte}</p>
      <div class="verification-actions">
        <a class="bouton bouton-principal" href="${escapeHtml(lienWhatsApp(message))}" target="_blank" rel="noopener">
          ${icon('chat')} Signaler sur WhatsApp
        </a>
        ${CONTACTS.telephones
          .map(
            (numero) => `
          <a class="bouton bouton-secondaire" href="${escapeHtml(lienAppel(numero))}">
            ${icon('phone')} Appeler le ${escapeHtml(formatTelephone(numero))}
          </a>`
          )
          .join('')}
        <a class="bouton bouton-secondaire" href="mailto:${escapeHtml(CONTACTS.email)}">
          ${icon('mail')} Écrire à ${escapeHtml(CONTACTS.email)}
        </a>
      </div>
    </section>`;
}

function htmlUniversite(infos) {
  const adresses = String(infos?.adresses || '')
    .split(/\s*;\s*/)
    .map((adresse) => adresse.trim())
    .filter(Boolean);
  const siteWeb = urlSure(infos?.siteWeb);

  return `
    <section class="panneau verification-universite" aria-labelledby="titre-universite">
      <h2 id="titre-universite">Université de Kindu</h2>
      ${
        adresses.length
          ? `<div class="verification-adresses">
              <p><strong>Adresses</strong></p>
              <ul class="liste-adresses">
                ${adresses.map((adresse) => `<li>${icon('mapPin')}<span>${escapeHtml(adresse)}</span></li>`).join('')}
              </ul>
            </div>`
          : ''
      }
      ${
        siteWeb
          ? `<p class="verification-site"><strong>Site web :</strong> <a href="${escapeHtml(siteWeb)}" target="_blank" rel="noopener">${escapeHtml(siteWeb.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</a></p>`
          : ''
      }
    </section>`;
}

/* ------------------------------------------------------------------ */
/* Utilitaires                                                         */
/* ------------------------------------------------------------------ */

function urlSure(valeur) {
  try {
    const url = new URL(String(valeur || ''));
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch {
    return '';
  }
}

function formatTelephone(numero) {
  const correspondance = String(numero).match(/^\+(\d{3})(\d{3})(\d{3})(\d{3})$/);
  if (!correspondance) return String(numero);
  return `+${correspondance[1]} ${correspondance[2]} ${correspondance[3]} ${correspondance[4]}`;
}

function formatDateHeureVerification(date) {
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
