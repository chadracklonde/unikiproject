// Modèle « Officiel » de la carte de service (CR80, 85,6 × 54 mm) et code QR.
// Le rendu est conçu dans un repère de 680 × 429 px, réduit à l’échelle réelle
// à l’impression (85,6 mm de large, soit un facteur 0,4758).

import QRCode from 'qrcode';
import {
  adresseCarte,
  anneeAcademique,
  formatDateCourte,
  nomComplet,
  verificationUrl,
} from './model.js';
import { escapeHtml } from './ui.js';

const cacheQr = new Map();

export async function genererQrSvg(url) {
  if (cacheQr.has(url)) return cacheQr.get(url);
  const svg = await QRCode.toString(url, {
    type: 'svg',
    errorCorrectionLevel: 'M',
    margin: 2,
    color: { dark: '#000000', light: '#ffffff' },
  });
  cacheQr.set(url, svg);
  return svg;
}

/**
 * Prépare le recto et le verso de la carte d’un agent.
 * Le code QR ne contient que l’adresse publique de vérification.
 */
export async function preparerCarte(agent, reglages, { specimen = false, signature = null } = {}) {
  const url = verificationUrl(reglages?.adresseVerification, agent.verificationId);
  const qrSvg = await genererQrSvg(url);
  return {
    url,
    recto: htmlRecto(agent, reglages, qrSvg, specimen, signature),
    verso: htmlVerso(specimen),
  };
}

/**
 * Recto montré à l’agent sur la page publique de pré-inscription : une capture
 * d’écran ne doit pas passer pour une carte (ni numéro, ni signature, code
 * qui ne mène à aucune fiche).
 */
export function preparerApercuPublic(saisie, photoUrl, jour) {
  const agent = {
    ...saisie,
    adresse: adresseCarte(saisie),
    matricule: String(saisie.matricule || '').trim().toUpperCase(),
    numeroCarte: '—',
    anneeAcademique: anneeAcademique(jour),
    verificationId: 'apercu',
    photoUrl,
  };
  return preparerCarte(agent, null, { specimen: true });
}

// Seules des images intégrées sont dessinées (le SVG sert à la page de test).
const IMAGE_INTEGREE = /^data:image\/(png|svg\+xml)[;,]/;

function htmlImage(source, classe, texte) {
  if (!IMAGE_INTEGREE.test(source || '')) return '';
  return `<img class="${classe}" src="${escapeHtml(source)}" alt="${texte}" />`;
}

function htmlSignature(signature, nomRecteur) {
  const images =
    signature?.mode === 'une'
      ? htmlImage(signature.combinee, 'carte-image-combinee', 'Signature et sceau du Recteur')
      : htmlImage(signature?.signature, 'carte-image-signature', 'Signature du Recteur') +
        htmlImage(signature?.sceau, 'carte-image-sceau', 'Sceau');
  const nom = String(nomRecteur || '').trim();

  return `
          <div class="carte-signature">
            <p>Le Recteur</p>
            <div class="carte-signature-zone">${
              images || '<div class="carte-signature-trait" aria-hidden="true"></div>'
            }</div>
            ${nom ? `<p class="carte-signature-nom">${escapeHtml(nom)}</p>` : ''}
          </div>`;
}

function htmlRecto(agent, reglages, qrSvg, specimen, signature) {
  const nom = nomComplet(agent);
  const annee = agent.anneeAcademique || anneeAcademique(agent.dateDelivrance);
  const afficherAnnee = reglages?.afficherAnnee !== false;
  const photo = agent.photoUrl
    ? `<img src="${escapeHtml(agent.photoUrl)}" alt="" />`
    : '<span class="carte-photo-vide">Photo</span>';

  return `
    <div class="carte-officielle carte-recto">
      <header class="carte-entete">
        <img class="carte-logo" src="/logo-uniki.png" alt="Logo de l’Université de Kindu" />
        <div class="carte-entete-texte">
          <p class="carte-republique">République Démocratique du Congo</p>
          <p class="carte-universite">Université de Kindu</p>
          <p class="carte-ministere">Ministère de l’Enseignement Supérieur, Universitaire, Recherche Scientifique et Innovations</p>
        </div>
      </header>

      <div class="carte-corps">
        <div class="carte-photo">${photo}</div>

        <div class="carte-infos">
          <p class="carte-numero">Carte de service N° ${escapeHtml(agent.numeroCarte || '')}</p>
          <dl class="carte-champs">
            <dt>Nom</dt><dd>${escapeHtml(nom)}</dd>
            <dt>Né(e) le</dt><dd>${escapeHtml(formatDateCourte(agent.dateNaissance))}</dd>
            <dt>Fonction</dt><dd>${escapeHtml(agent.fonction || '')}</dd>
            <dt>Grade</dt><dd>${escapeHtml(agent.grade || '')}</dd>
            <dt>Matricule</dt><dd>${escapeHtml(agent.matricule || '')}</dd>
            <dt>Adresse</dt><dd>${escapeHtml(agent.adresse || '')}</dd>
          </dl>
        </div>

        <div class="carte-qr">
          <div class="carte-qr-code" role="img" aria-label="Code QR de vérification de la carte">
            ${qrSvg}
          </div>
          ${htmlSignature(signature, reglages?.nomRecteur)}
        </div>
      </div>

      ${afficherAnnee && annee ? `<p class="carte-annee">Année académique ${escapeHtml(annee)}</p>` : ''}
      ${specimen ? '<span class="carte-specimen">SPÉCIMEN</span>' : ''}
    </div>`;
}

function htmlVerso(specimen) {
  return `
    <div class="carte-officielle carte-verso">
      <img class="carte-verso-logo" src="/logo-uniki.png" alt="Logo de l’Université de Kindu" />
      <p class="carte-verso-universite">Université de Kindu</p>
      <p class="carte-verso-devise">Travail, Qualité, Excellence</p>
      <p class="carte-verso-message">Les autorités tant civiles que militaires, ainsi que celles de la Police Nationale Congolaise, sont priées d’apporter leur assistance au porteur de la présente carte en cas de nécessité.</p>
      ${specimen ? '<span class="carte-specimen">SPÉCIMEN</span>' : ''}
    </div>`;
}

// Réduit légèrement la taille des champs (ou du numéro) si un texte est long,
// pour éviter toute coupure sur la carte imprimée.
export function ajusterCartes(racine = document) {
  const contexte = document.createElement('canvas').getContext('2d');
  for (const carte of racine.querySelectorAll('.carte-officielle.carte-recto')) {
    const champs = carte.querySelector('.carte-champs');
    if (champs) {
      champs.style.fontSize = '';
      champs.style.lineHeight = '';
      let taille = 17;
      while (taille > 10.5 && champs.scrollHeight > champs.clientHeight + 1) {
        taille -= 0.5;
        champs.style.fontSize = `${taille}px`;
        champs.style.lineHeight = `${Math.round((taille * 22) / 17 * 10) / 10}px`;
      }
    }
    const signataire = carte.querySelector('.carte-signature-nom');
    if (signataire) {
      signataire.style.fontSize = '';
      signataire.style.lineHeight = '';
      let taille = 11;
      while (taille > 7 && signataire.scrollHeight > signataire.clientHeight + 1) {
        taille -= 0.5;
        signataire.style.fontSize = `${taille}px`;
        signataire.style.lineHeight = `${taille + 1}px`;
      }
    }
    const numero = carte.querySelector('.carte-numero');
    if (numero) {
      numero.style.fontSize = '';
      const style = getComputedStyle(numero);
      let taille = 20;
      while (taille > 10.5) {
        contexte.font = `${style.fontWeight} ${taille}px ${style.fontFamily}`;
        if (contexte.measureText(numero.textContent).width <= numero.clientWidth - 4) break;
        taille -= 0.5;
      }
      numero.style.fontSize = `${taille}px`;
    }
  }
}

// Réduit chaque aperçu de carte (680 × 429 px) à la largeur disponible dans
// son cadre, sans déformer le modèle.
export function ajusterApercus(racine = document) {
  for (const scene of racine.querySelectorAll('.carte-scene')) {
    const carte = scene.querySelector('.carte-officielle');
    if (!carte) continue;
    const largeur = scene.clientWidth;
    if (!largeur) continue;
    carte.style.transform = `scale(${largeur / 680})`;
  }
}

if (typeof window !== 'undefined') {
  let frameApercu = 0;
  window.addEventListener('resize', () => {
    if (frameApercu) return;
    frameApercu = requestAnimationFrame(() => {
      frameApercu = 0;
      ajusterApercus();
    });
  });
}

// Place une face de la carte dans le conteneur d’impression (masqué à l’écran,
// seul visible en impression) et attend le chargement des images.
export async function preparerFeuilleImpression(htmlFace) {
  let conteneur = document.querySelector('#impression-carte');
  if (!conteneur) {
    conteneur = document.createElement('div');
    conteneur.id = 'impression-carte';
    conteneur.className = 'impression-carte';
    conteneur.setAttribute('aria-hidden', 'true');
    document.body.appendChild(conteneur);
  }
  conteneur.innerHTML = `<div class="feuille-cr80">${htmlFace}</div>`;
  ajusterCartes(conteneur);

  const images = [...conteneur.querySelectorAll('img')];
  await Promise.all(
    images.map((image) => {
      if (image.complete) return Promise.resolve();
      return new Promise((resolve) => {
        image.addEventListener('load', resolve, { once: true });
        image.addEventListener('error', resolve, { once: true });
      });
    })
  );
  return conteneur;
}

// Nettoie le conteneur d’impression (utilisé lors d’un changement de page ou de compte).
export function viderFeuilleImpression() {
  const conteneur = document.querySelector('#impression-carte');
  if (conteneur) conteneur.replaceChildren();
}
