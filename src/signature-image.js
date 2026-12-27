// Prépare l’image d’une signature ou d’un sceau dans le navigateur : fond clair
// rendu transparent, marges vides rognées, taille réduite, sortie en PNG.

const SEUIL_TRAIT = 200; // en dessous : trait conservé
const SEUIL_FOND = 235; // à partir de là : fond effacé
const PART_FOND_MINIMALE = 0.3;
const COTE_TRAVAIL = 2000;
const COTE_MAXIMAL = 600;
export const TAILLE_MAXIMALE = 300000; // limite imposée par les règles Firestore

export function rendreFondTransparent(rgba) {
  let effaces = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    const luminance = 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
    if (luminance > SEUIL_TRAIT) {
      const opacite = Math.max(0, (SEUIL_FOND - luminance) / (SEUIL_FOND - SEUIL_TRAIT));
      rgba[i + 3] = Math.min(rgba[i + 3], Math.round(255 * opacite));
    }
    if (rgba[i + 3] === 0) effaces += 1;
  }
  return effaces / (rgba.length / 4);
}

export function boiteUtile(rgba, largeur, hauteur) {
  let gauche = largeur;
  let haut = hauteur;
  let droite = -1;
  let bas = -1;
  for (let y = 0; y < hauteur; y += 1) {
    for (let x = 0; x < largeur; x += 1) {
      if (rgba[(y * largeur + x) * 4 + 3] <= 16) continue;
      gauche = Math.min(gauche, x);
      droite = Math.max(droite, x);
      haut = Math.min(haut, y);
      bas = Math.max(bas, y);
    }
  }
  if (droite < 0) return null;
  return { x: gauche, y: haut, largeur: droite - gauche + 1, hauteur: bas - haut + 1 };
}

function toile(largeur, hauteur) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(largeur));
  canvas.height = Math.max(1, Math.round(hauteur));
  return canvas;
}

export async function preparerImageSignature(fichier) {
  if (!['image/png', 'image/jpeg'].includes(fichier?.type)) {
    throw new Error('Choisissez une image PNG ou JPEG.');
  }
  let image;
  try {
    image = await createImageBitmap(fichier);
  } catch {
    throw new Error('Image illisible.');
  }

  const echelle = Math.min(1, COTE_TRAVAIL / Math.max(image.width, image.height));
  const source = toile(image.width * echelle, image.height * echelle);
  const contexte = source.getContext('2d', { willReadFrequently: true });
  contexte.drawImage(image, 0, 0, source.width, source.height);
  image.close?.();

  const donnees = contexte.getImageData(0, 0, source.width, source.height);
  if (rendreFondTransparent(donnees.data) < PART_FOND_MINIMALE) {
    throw new Error('Fond trop foncé : utilisez une feuille blanche bien éclairée.');
  }
  const boite = boiteUtile(donnees.data, source.width, source.height);
  if (!boite) throw new Error('Aucun trait visible sur l’image.');
  contexte.putImageData(donnees, 0, 0);

  const reduction = Math.min(1, COTE_MAXIMAL / Math.max(boite.largeur, boite.hauteur));
  const sortie = toile(boite.largeur * reduction, boite.hauteur * reduction);
  sortie
    .getContext('2d')
    .drawImage(source, boite.x, boite.y, boite.largeur, boite.hauteur, 0, 0, sortie.width, sortie.height);

  const url = sortie.toDataURL('image/png');
  if (url.length > TAILLE_MAXIMALE) {
    throw new Error('Image trop détaillée : réduisez-la puis réessayez.');
  }
  return url;
}
