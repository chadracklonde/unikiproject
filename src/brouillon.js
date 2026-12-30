// Texte d’une nouvelle fiche, gardé sur cet appareil tant qu’elle n’est pas
// enregistrée (coupure, page fermée). La photo n’est pas conservée.
const cle = (uid) => `uniki-brouillon-${uid}`;
const DUREE_MS = 24 * 60 * 60 * 1000;

export function effacerBrouillon(stockage, uid) {
  try {
    stockage.removeItem(cle(uid));
  } catch {
    // Stockage indisponible (navigation privée) : il n’y a rien à effacer.
  }
}

// Seul un texte réellement saisi compte : la date du jour et la ville sont préremplies.
const saisi = (valeurs) =>
  Object.entries(valeurs).some(([champ, v]) => champ !== 'dateDelivrance'
    && !(champ === 'ville' && v === 'Kindu') && v !== '' && v !== false);

export function garderBrouillon(stockage, uid, valeurs, maintenant = Date.now()) {
  if (!saisi(valeurs)) return effacerBrouillon(stockage, uid);
  try {
    stockage.setItem(cle(uid), JSON.stringify({ le: maintenant, valeurs }));
  } catch {
    // Stockage plein ou interdit : la saisie continue sans brouillon.
  }
}

export function lireBrouillon(stockage, uid, maintenant = Date.now()) {
  try {
    const brouillon = JSON.parse(stockage.getItem(cle(uid)));
    if (!brouillon) return null;
    if (maintenant - brouillon.le < DUREE_MS) return brouillon.valeurs;
  } catch {
    // Contenu illisible : on l’écarte.
  }
  effacerBrouillon(stockage, uid);
  return null;
}
