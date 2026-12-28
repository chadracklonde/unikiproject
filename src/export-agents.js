// Contenu de l'export de la liste des agents (Excel et PDF).
// Ni date de naissance ni adresse : la liste peut circuler hors de l'application.
import { CATEGORIE_LABELS, nomComplet, statutLabel } from './model.js';
import { escapeHtml } from './ui.js';

export const COLONNES = ['N° de carte', 'Nom complet', 'Matricule', 'Fonction', 'Grade', 'Service', 'Catégorie', 'Statut'];

export function lignesExport(agents) {
  return agents.map((a) => [
    a.numeroCarte || '',
    nomComplet(a),
    a.matricule || '',
    a.fonction || '',
    a.grade || '',
    a.service || '',
    CATEGORIE_LABELS[a.categorie] || '',
    statutLabel(a.statut),
  ]);
}

// Page A4 autonome : elle n'hérite pas du format d'impression des cartes.
export function htmlListe(agents, filtre = '') {
  const cellules = (balise, ligne) => ligne.map((v) => `<${balise}>${escapeHtml(v)}</${balise}>`).join('');
  const jour = new Date().toLocaleDateString('fr-FR');
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Liste des agents ${jour.replaceAll('/', '-')}</title>
<style>
  @page { size: A4 landscape; margin: 12mm; }
  body { font: 10pt Arial, sans-serif; color: #14202e; margin: 0; }
  h1 { font-size: 15pt; margin: 0 0 4px; color: #0b4f8a; }
  p { margin: 0 0 10px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #8a9bb0; padding: 3px 5px; text-align: left; vertical-align: top; }
  th { background: #e8eef5; }
  thead { display: table-header-group; }
  tr { break-inside: avoid; }
</style></head><body>
<h1>Université de Kindu : liste des agents</h1>
<p>${agents.length} agent${agents.length > 1 ? 's' : ''}, le ${jour}${filtre ? `. ${escapeHtml(filtre)}` : ''}</p>
<table><thead><tr>${cellules('th', COLONNES)}</tr></thead>
<tbody>${lignesExport(agents).map((l) => `<tr>${cellules('td', l)}</tr>`).join('')}</tbody></table>
</body></html>`;
}

export async function telechargerExcel(agents) {
  const { default: ecrire } = await import('write-excel-file/browser');
  const titre = COLONNES.map((value) => ({ value, fontWeight: 'bold' }));
  const lignes = lignesExport(agents).map((l) => l.map((value) => ({ value, type: String })));
  const fichier = `agents-uniki-${new Date().toISOString().slice(0, 10)}.xlsx`;
  await ecrire([titre, ...lignes], {
    columns: [20, 34, 14, 24, 18, 30, 14, 14].map((width) => ({ width })),
  }).toFile(fichier);
}
