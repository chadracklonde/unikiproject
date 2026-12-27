export function loginEmail(username) {
  const u = username.trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,30}$/.test(u)) throw new Error('Nom d’utilisateur invalide');
  return `${u}@uniki.local`;
}

// Identifiant aléatoire placé dans le code QR (jamais le matricule)
export const newVerificationId = () => crypto.randomUUID().replaceAll('-', '');

export const verificationUrl = (base, id) => `${base.replace(/\/$/, '')}/v/${id}`;

// statut enregistré : 'valide' | 'suspendue' | 'perdue' | 'annulee' ; dateExpiration : 'AAAA-MM-JJ'
export function cardState({ statut, dateExpiration }, now = new Date()) {
  if (statut !== 'valide') return statut || 'inconnue';
  const end = new Date(`${dateExpiration}T23:59:59+02:00`); // heure de Kindu
  if (Number.isNaN(end.getTime())) return 'inconnue';
  return now > end ? 'expiree' : 'valide';
}

export const ROLES = ['admin', 'saisie'];

export function roleLabel(role) {
  if (role === 'admin') return 'Administrateur';
  if (role === 'saisie') return 'Agent de saisie';
  return '';
}

export const CONTACTS = {
  whatsapp: '+243814479335',
  telephones: ['+243814479335', '+243818270427'],
  email: 'info@univ-kindu.ac.cd',
};
