// Lecture d’un code QR avec la caméra. jsQR est chargé à la demande
// (BarcodeDetector manque sur iPhone).

/** Démarre la caméra dans « video » et appelle « surTexte » à chaque code lu.
 *  Rend une fonction d’arrêt. Échoue si la caméra est absente ou refusée. */
export async function demarrerScanner(video, surTexte) {
  const flux = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: 'environment' },
    audio: false,
  });
  let actif = true;
  const arreter = () => {
    actif = false;
    flux.getTracks().forEach((piste) => piste.stop());
    video.srcObject = null;
  };
  try {
    const { default: jsQR } = await import('jsqr');
    video.srcObject = flux;
    video.setAttribute('playsinline', '');
    video.muted = true;
    await video.play();
    const image = document.createElement('canvas');
    const dessin = image.getContext('2d', { willReadFrequently: true });
    const lire = () => {
      // Écran quitté : la caméra s’éteint.
      if (!actif || !video.isConnected) return arreter();
      if (video.videoWidth) {
        const echelle = Math.min(1, 800 / video.videoWidth);
        image.width = Math.round(video.videoWidth * echelle);
        image.height = Math.round(video.videoHeight * echelle);
        dessin.drawImage(video, 0, 0, image.width, image.height);
        const pixels = dessin.getImageData(0, 0, image.width, image.height);
        const code = jsQR(pixels.data, pixels.width, pixels.height);
        if (code?.data) surTexte(code.data);
      }
      setTimeout(lire, 200);
    };
    lire();
  } catch (erreur) {
    arreter();
    throw erreur;
  }
  return arreter;
}
