// Image PNG du code QR de pré-inscription, à partager ou à garder.
import QRCode from 'qrcode';

export async function imageQr(url) {
  const qr = document.createElement('canvas');
  await QRCode.toCanvas(qr, url, { width: 600, margin: 4, errorCorrectionLevel: 'M' });
  const image = document.createElement('canvas');
  image.width = qr.width;
  image.height = qr.height + 70;
  const dessin = image.getContext('2d');
  dessin.fillStyle = '#ffffff';
  dessin.fillRect(0, 0, image.width, image.height);
  dessin.drawImage(qr, 0, 0);
  dessin.fillStyle = '#14202e';
  dessin.textAlign = 'center';
  dessin.font = 'bold 28px sans-serif';
  dessin.fillText('UNIKI Agent', image.width / 2, qr.height + 8);
  dessin.font = '24px sans-serif';
  dessin.fillText('À présenter au guichet', image.width / 2, qr.height + 44);
  const blob = await new Promise((resoudre) => image.toBlob(resoudre, 'image/png'));
  return { adresse: image.toDataURL('image/png'), blob };
}

export function enregistrerImage(blob, nom) {
  const url = URL.createObjectURL(blob);
  const lien = document.createElement('a');
  lien.href = url;
  lien.download = nom;
  document.body.append(lien);
  lien.click();
  lien.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Partage du téléphone (WhatsApp…) ; à défaut, l’image est enregistrée.
export async function partagerImage(blob, nom) {
  const fichier = new File([blob], nom, { type: 'image/png' });
  if (navigator.canShare?.({ files: [fichier] })) {
    try {
      await navigator.share({ files: [fichier], title: 'Mon code UNIKI Agent' });
      return 'partagee';
    } catch (erreur) {
      if (erreur?.name === 'AbortError') return 'annulee';
    }
  }
  enregistrerImage(blob, nom);
  return 'enregistree';
}
