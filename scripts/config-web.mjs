// Écrit les variables de production à partir de `firebase apps:sdkconfig --json`.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function variables(reponse) {
  const sdk = reponse?.result?.sdkConfig || {};
  const lignes = [['VITE_USE_EMULATORS', 'false']];
  for (const [nom, cle] of [['API_KEY', 'apiKey'], ['AUTH_DOMAIN', 'authDomain'], ['PROJECT_ID', 'projectId'], ['APP_ID', 'appId']]) {
    if (!sdk[cle]) throw new Error(`Configuration Firebase incomplète : ${cle}`);
    lignes.push([`VITE_FIREBASE_${nom}`, sdk[cle]]);
  }
  return lignes.map(([n, v]) => `${n}=${v}\n`).join('');
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  process.stdout.write(variables(JSON.parse(readFileSync(process.argv[2], 'utf8'))));
}
