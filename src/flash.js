let message = null;

export function setFlash(texte, type = 'succes') {
  message = { texte, type };
}

export function consumeFlash() {
  const courant = message;
  message = null;
  return courant;
}
