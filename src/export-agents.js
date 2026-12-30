// Contenu de l'export de la liste des agents (Excel et PDF) : toutes les données
// saisies. Ni la photo ni les codes internes (dont celui du code QR).
import { CATEGORIE_LABELS, adresseDetaillee, statutLabel } from './model.js';
import { escapeHtml } from './ui.js';

const date = (iso) => (iso ? String(iso).split('-').reverse().join('/') : '');
const horodatage = (t) => (t?.toDate ? t.toDate().toLocaleDateString('fr-FR') : '');
const ouiNon = (v) => (v ? 'Oui' : 'Non');

// [titre, valeur, largeur de la colonne Excel]
const CHAMPS = [
  ['N° de carte', (a) => a.numeroCarte, 20],
  ['Nom', (a) => a.nom, 18],
  ['Postnom', (a) => a.postnom, 18],
  ['Prénom', (a) => a.prenom, 18],
  ['Date de naissance', (a) => date(a.dateNaissance), 16],
  ['Adresse', (a) => a.adresse, 40],
  ['Commune', (a) => (adresseDetaillee(a) ? a.commune : ''), 18],
  ['Ville', (a) => (adresseDetaillee(a) ? a.ville : ''), 14],
  ['Fonction', (a) => a.fonction, 24],
  ['Grade', (a) => a.grade, 18],
  ['Service', (a) => a.service, 30],
  ['Catégorie', (a) => CATEGORIE_LABELS[a.categorie], 14],
  ['Matricule', (a) => a.matricule, 14],
  ['Année d’engagement', (a) => a.anneeEngagement, 18],
  ['E-mail professionnel', (a) => a.emailPro, 30],
  ['Accord e-mail', (a) => ouiNon(a.consentementEmail), 14],
  ['Accord photo', (a) => ouiNon(a.consentementPhoto), 14],
  ['Accord données', (a) => ouiNon(a.consentementDonnees), 14],
  ['Date de délivrance', (a) => date(a.dateDelivrance), 18],
  ['Date d’expiration', (a) => date(a.dateExpiration), 18],
  ['Année académique', (a) => a.anneeAcademique, 18],
  ['Statut', (a) => statutLabel(a.statut), 14],
  ['Carte imprimée', (a) => ouiNon(a.carteImprimee), 14],
  ['Fiche créée le', (a) => horodatage(a.creeLe), 16],
  ['Fiche modifiée le', (a) => horodatage(a.modifieLe), 18],
];

export const COLONNES = CHAMPS.map(([titre]) => titre);

export function lignesExport(agents) {
  return agents.map((a) => CHAMPS.map(([, valeur]) => String(valeur(a) ?? '')));
}

// Page A4 autonome : un bloc par agent, les champs ne tenant pas en tableau.
export function htmlListe(agents, filtre = '') {
  const jour = new Date().toLocaleDateString('fr-FR');
  const blocs = lignesExport(agents)
    .map(
      (ligne, i) =>
        `<section><h2>${i + 1}. ${escapeHtml([ligne[1], ligne[2], ligne[3]].filter(Boolean).join(' '))}</h2><dl>${ligne
          .map((v, c) => `<div><dt>${escapeHtml(COLONNES[c])}</dt><dd>${escapeHtml(v)}</dd></div>`)
          .join('')}</dl></section>`
    )
    .join('');
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Liste des agents ${jour.replaceAll('/', '-')}</title>
<style>
  @page { size: A4; margin: 12mm; }
  body { font: 9pt Arial, sans-serif; color: #14202e; margin: 0; }
  h1 { font-size: 15pt; margin: 0 0 4px; color: #0b4f8a; }
  p { margin: 0 0 10px; }
  section { break-inside: avoid; border-top: 1px solid #8a9bb0; padding: 6px 0; }
  h2 { font-size: 10.5pt; margin: 0 0 3px; }
  dl { display: grid; grid-template-columns: 1fr 1fr; gap: 1px 14px; margin: 0; }
  dl div { display: flex; gap: 6px; }
  dt { flex: 0 0 38%; color: #4a5a6e; }
  dd { margin: 0; overflow-wrap: anywhere; }
</style></head><body>
<h1>Université de Kindu : liste des agents</h1>
<p>${agents.length} agent${agents.length > 1 ? 's' : ''}, le ${jour}${filtre ? `. ${escapeHtml(filtre)}` : ''}</p>
${blocs}
</body></html>`;
}

export async function telechargerExcel(agents) {
  const { default: ecrire } = await import('write-excel-file/browser');
  const titre = COLONNES.map((value) => ({ value, fontWeight: 'bold' }));
  const lignes = lignesExport(agents).map((l) => l.map((value) => ({ value, type: String })));
  const fichier = `agents-uniki-${new Date().toISOString().slice(0, 10)}.xlsx`;
  await ecrire([titre, ...lignes], {
    columns: CHAMPS.map(([, , width]) => ({ width })),
  }).toFile(fichier);
}
