// Recadrage et préparation de la photo d'identité.
// Aucune retouche du visage, aucun détourage automatique : seul le cadrage est
// appliqué, sur fond blanc, avec un format 35 × 45 mm.

export const RATIO_PHOTO = 35 / 45;
export const ZOOM_MIN = 1;
export const ZOOM_MAX = 3;

export function chargerImageFichier(fichier) {
  return new Promise((resolve, reject) => {
    if (!fichier) {
      reject(new Error('Aucun fichier choisi.'));
      return;
    }
    if (!fichier.type || !fichier.type.startsWith('image/')) {
      reject(new Error('Choisissez une image (JPEG, PNG…).'));
      return;
    }
    if (fichier.size > 15 * 1024 * 1024) {
      reject(new Error('L’image est trop volumineuse (15 Mo maximum).'));
      return;
    }
    const url = URL.createObjectURL(fichier);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      if (!image.naturalWidth || !image.naturalHeight) {
        reject(new Error('Impossible de lire cette image. Essayez un format JPEG ou PNG.'));
        return;
      }
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Impossible de lire cette image. Essayez un format JPEG ou PNG.'));
    };
    image.src = url;
  });
}

export function cadreInitial(image, largeur, hauteur) {
  const echelle = Math.max(largeur / image.naturalWidth, hauteur / image.naturalHeight);
  const l = image.naturalWidth * echelle;
  const h = image.naturalHeight * echelle;
  return bornerCadrage(image, largeur, hauteur, {
    zoom: 1,
    x: (largeur - l) / 2,
    y: (hauteur - h) / 2,
  });
}

export function bornerCadrage(image, largeur, hauteur, { zoom, x, y }) {
  const z = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom));
  const echelle = Math.max(largeur / image.naturalWidth, hauteur / image.naturalHeight) * z;
  const l = image.naturalWidth * echelle;
  const h = image.naturalHeight * echelle;
  const xMin = largeur - l;
  const yMin = hauteur - h;
  return {
    zoom: z,
    x: Math.min(0, Math.max(xMin, Number.isFinite(x) ? x : xMin / 2)),
    y: Math.min(0, Math.max(yMin, Number.isFinite(y) ? y : yMin / 2)),
  };
}

export function dessinerApercu(canvas, image, cadre) {
  const rect = canvas.getBoundingClientRect();
  const largeur = rect.width || 300;
  const hauteur = rect.height || largeur / RATIO_PHOTO;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const largeurPixel = Math.round(largeur * dpr);
  const hauteurPixel = Math.round(hauteur * dpr);
  if (canvas.width !== largeurPixel || canvas.height !== hauteurPixel) {
    canvas.width = largeurPixel;
    canvas.height = hauteurPixel;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, largeur, hauteur);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, cadre.x, cadre.y, image.naturalWidth * echellePour(image, largeur, hauteur, cadre.zoom), image.naturalHeight * echellePour(image, largeur, hauteur, cadre.zoom));
}

function echellePour(image, largeur, hauteur, zoom) {
  return Math.max(largeur / image.naturalWidth, hauteur / image.naturalHeight) * zoom;
}

export function zoneSource(image, cadre, largeur, hauteur) {
  const echelle = echellePour(image, largeur, hauteur, cadre.zoom);
  const sx = Math.min(image.naturalWidth, Math.max(0, -cadre.x / echelle));
  const sy = Math.min(image.naturalHeight, Math.max(0, -cadre.y / echelle));
  const sw = Math.min(image.naturalWidth - sx, largeur / echelle);
  const sh = Math.min(image.naturalHeight - sy, hauteur / echelle);
  return { sx, sy, sw, sh };
}

function dessinerExport(image, zone, largeur, hauteur, qualite) {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = largeur;
    canvas.height = hauteur;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, largeur, hauteur);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, zone.sx, zone.sy, zone.sw, zone.sh, 0, 0, largeur, hauteur);
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Impossible de préparer la photo. Réessayez.'));
      },
      'image/jpeg',
      qualite
    );
  });
}

// Produit l'original privé (700 × 900 px) et l'image publique (413 × 531 px).
export async function exporterPhoto(image, cadre, largeur, hauteur) {
  const zone = zoneSource(image, cadre, largeur, hauteur);
  const [original, publique] = await Promise.all([
    dessinerExport(image, zone, 700, 900, 0.9),
    dessinerExport(image, zone, 413, 531, 0.84),
  ]);
  return { original, publique };
}
