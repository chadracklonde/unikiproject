// Format du fichier de sauvegarde : les dates et les photos deviennent du texte.

export function enTexte(valeur) {
  if (Array.isArray(valeur)) return valeur.map(enTexte);
  if (!valeur || typeof valeur !== 'object') return valeur;
  if (typeof valeur.toDate === 'function') return { __date: valeur.toDate().toISOString() };
  if (typeof valeur.toUint8Array === 'function' || valeur instanceof Uint8Array) {
    const octets = valeur.toUint8Array ? valeur.toUint8Array() : valeur;
    let binaire = '';
    for (const octet of octets) binaire += String.fromCharCode(octet);
    return { __octets: btoa(binaire) };
  }
  return Object.fromEntries(Object.entries(valeur).map(([cle, v]) => [cle, enTexte(v)]));
}

export function depuisTexte(valeur, types) {
  if (Array.isArray(valeur)) return valeur.map((v) => depuisTexte(v, types));
  if (!valeur || typeof valeur !== 'object') return valeur;
  if (typeof valeur.__date === 'string') return types.date(new Date(valeur.__date));
  if (typeof valeur.__octets === 'string') {
    return types.octets(Uint8Array.from(atob(valeur.__octets), (c) => c.charCodeAt(0)));
  }
  return Object.fromEntries(
    Object.entries(valeur).map(([cle, v]) => [cle, depuisTexte(v, types)])
  );
}
