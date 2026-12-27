// Prépare l’image d’une signature ou d’un sceau dans le navigateur : fond clair
// rendu transparent, marges vides rognées, taille réduite, sortie en PNG.

const SEUIL_TRAIT = 200; // en dessous : trait conservé
const SEUIL_FOND = 235; // à partir de là : fond effacé
const PART_FOND_MINIMALE = 0.3;
const COTE_TRAVAIL = 2000;
const COTES_SORTIE = [600, 450, 320]; // 320 px sur 11 mm dépasse déjà 700 ppp
const PART_BORD_MAXIMALE = 0.3;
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

// Zones d’un seul tenant (8 voisins) formées par les pixels encrés.
function zonesEncrees(rgba, largeur, hauteur) {
  const encre = new Uint8Array(largeur * hauteur);
  for (let p = 0; p < encre.length; p += 1) encre[p] = rgba[p * 4 + 3] > 16 ? 1 : 0;
  const zones = [];
  const pile = [];
  for (let depart = 0; depart < encre.length; depart += 1) {
    if (!encre[depart]) continue;
    const zone = { aire: 0, gauche: largeur, haut: hauteur, droite: 0, bas: 0 };
    encre[depart] = 0;
    pile.push(depart);
    while (pile.length) {
      const p = pile.pop();
      const x = p % largeur;
      const y = (p - x) / largeur;
      zone.aire += 1;
      zone.gauche = Math.min(zone.gauche, x);
      zone.droite = Math.max(zone.droite, x);
      zone.haut = Math.min(zone.haut, y);
      zone.bas = Math.max(zone.bas, y);
      for (let vy = Math.max(0, y - 1); vy <= Math.min(hauteur - 1, y + 1); vy += 1) {
        for (let vx = Math.max(0, x - 1); vx <= Math.min(largeur - 1, x + 1); vx += 1) {
          const q = vy * largeur + vx;
          if (encre[q]) {
            encre[q] = 0;
            pile.push(q);
          }
        }
      }
    }
    zones.push(zone);
  }
  return zones;
}

export function boiteUtile(rgba, largeur, hauteur) {
  const zones = zonesEncrees(rgba, largeur, hauteur);
  if (!zones.length) return null;
  const principale = zones.reduce((a, b) => (b.aire > a.aire ? b : a));
  const portee =
    0.25 * Math.max(principale.droite - principale.gauche, principale.bas - principale.haut);
  // Une petite tache éloignée du trait principal est une poussière de scan.
  const gardees = zones.filter(
    (z) =>
      z.aire >= principale.aire * 0.05 ||
      Math.hypot(
        Math.max(0, principale.gauche - z.droite, z.gauche - principale.droite),
        Math.max(0, principale.haut - z.bas, z.haut - principale.bas)
      ) <= portee
  );
  const x = Math.min(...gardees.map((z) => z.gauche));
  const y = Math.min(...gardees.map((z) => z.haut));
  return {
    x,
    y,
    largeur: Math.max(...gardees.map((z) => z.droite)) - x + 1,
    hauteur: Math.max(...gardees.map((z) => z.bas)) - y + 1,
  };
}

// Vrai si un côté de l’image reste opaque sur une bonne longueur : bande de
// scanner ou table visible autour de la feuille.
export function bordFonce(rgba, largeur, hauteur) {
  const part = (longueur, position) => {
    let opaques = 0;
    for (let i = 0; i < longueur; i += 1) {
      if (rgba[position(i) * 4 + 3] > 16) opaques += 1;
    }
    return opaques / longueur;
  };
  return [
    part(largeur, (x) => x),
    part(largeur, (x) => (hauteur - 1) * largeur + x),
    part(hauteur, (y) => y * largeur),
    part(hauteur, (y) => y * largeur + largeur - 1),
  ].some((p) => p > PART_BORD_MAXIMALE);
}

// Un scan à grain compresse mal : on réduit davantage avant de refuser.
export function encoderSousLimite(encoder) {
  for (const cote of COTES_SORTIE) {
    const url = encoder(cote);
    if (url.length <= TAILLE_MAXIMALE) return url;
  }
  throw new Error('Image trop détaillée : réduisez-la puis réessayez.');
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
  if (bordFonce(donnees.data, source.width, source.height)) {
    throw new Error('Bord foncé détecté : cadrez la feuille seule, avec une marge blanche autour.');
  }
  const boite = boiteUtile(donnees.data, source.width, source.height);
  if (!boite) throw new Error('Aucun trait visible sur l’image.');
  contexte.putImageData(donnees, 0, 0);

  return encoderSousLimite((cote) => {
    const reduction = Math.min(1, cote / Math.max(boite.largeur, boite.hauteur));
    const sortie = toile(boite.largeur * reduction, boite.hauteur * reduction);
    sortie
      .getContext('2d')
      .drawImage(source, boite.x, boite.y, boite.largeur, boite.hauteur, 0, 0, sortie.width, sortie.height);
    return sortie.toDataURL('image/png');
  });
}
