// Pré-inscription : le public écrit avec le code d’accès et ne lit jamais une fiche.
import { after, before, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import {
  Bytes, collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, writeBatch,
} from 'firebase/firestore';
import { cleNomNaissance, matriculeKey, validerPreinscription } from '../../src/model.js';
import { envoyerPreinscription, supprimerPreinscription } from '../../src/preinscription-envoi.js';

const REGLES = readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');
let testEnv;

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'demo-uniki-preinscription',
    firestore: { host: '127.0.0.1', port: 8080, rules: REGLES },
  });
});
after(async () => { await testEnv?.cleanup(); });
beforeEach(async () => {
  await testEnv.clearFirestore();
  await semer('reglages/preinscription', { ouverte: true, code: 'SPEC-2026' });
});

const public_ = () => testEnv.unauthenticatedContext().firestore();
const saisie = () => testEnv.authenticatedContext('saisie1', { role: 'saisie' }).firestore();
const admin = () => testEnv.authenticatedContext('admin1', { role: 'admin' }).firestore();
const sansRole = () => testEnv.authenticatedContext('x1', {}).firestore();

const semer = (chemin, donnees) =>
  testEnv.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), chemin), donnees));
async function lire(chemin) {
  let donnees;
  await testEnv.withSecurityRulesDisabled(async (c) => {
    const snap = await getDoc(doc(c.firestore(), chemin));
    donnees = snap.exists() ? snap.data() : null;
  });
  return donnees;
}

const saisieAgent = (extra = {}) => ({
  nom: 'SPECIMEN', postnom: 'ESSAI', prenom: 'Éloïse', dateNaissance: '1985-04-12',
  adresse: 'Adresse fictive 1', fonction: 'Assistant', grade: 'A1', service: 'Service fictif',
  categorie: 'academique', matricule: 'SPEC-001', anneeEngagement: 2012, emailPro: '',
  consentementEmail: false, consentement: true, ...extra,
});
const valeurs = (extra) => {
  const v = validerPreinscription(saisieAgent(extra));
  assert.equal(v.valide, true, JSON.stringify(v.erreurs));
  return v.valeurs;
};
const PHOTO = new Uint8Array([255, 216, 1, 2, 3]);
const envoyer = (extra = {}, options = {}, db = public_()) =>
  envoyerPreinscription(db, { valeurs: valeurs(extra), code: 'SPEC-2026', photo: null, ...options });

test('envoi avec le bon code : fiche, deux marques et photo', async () => {
  const resultat = await envoyer({}, { photo: PHOTO });
  assert.equal(resultat.etat, 'envoyee');
  assert.match(resultat.jeton, /^[a-f0-9]{32}$/);
  const id = await matriculeKey('SPEC-001');
  assert.equal((await lire(`preinscriptions/${id}`)).jeton, resultat.jeton);
  assert.equal((await lire(`marques/${id}`)).preinscription, id);
  assert.equal((await lire(`marques/${await cleNomNaissance(valeurs())}`)).preinscription, id);
  assert.ok(await lire(`photosPreinscription/${id}`));
});

test('les accents et signes du nom donnent la même clé dans les règles', async () => {
  const r = await envoyer({ nom: 'N’Djoko-Çà', postnom: '', prenom: 'Zoë ñ Ûdi', matricule: 'A.B/C_1 2' });
  assert.equal(r.etat, 'envoyee');
});

test('le public ne lit ni ne liste une pré-inscription ni sa photo', async () => {
  await envoyer({}, { photo: PHOTO });
  const id = await matriculeKey('SPEC-001');
  for (const db of [public_(), sansRole()]) {
    await assertFails(getDoc(doc(db, 'preinscriptions', id)));
    await assertFails(getDocs(collection(db, 'preinscriptions')));
    await assertFails(getDoc(doc(db, 'photosPreinscription', id)));
    await assertFails(getDocs(collection(db, 'photosPreinscription')));
    await assertFails(getDocs(collection(db, 'marques')));
    await assertFails(getDoc(doc(db, 'reglages', 'preinscription')));
  }
  await assertSucceeds(getDocs(collection(saisie(), 'preinscriptions')));
  await assertSucceeds(getDoc(doc(saisie(), 'photosPreinscription', id)));
  assert.deepEqual(Object.keys(await lire(`marques/${id}`)), ['preinscription']);
});

test('mauvais code, pré-inscription fermée ou sans réglage : aucune écriture', async () => {
  assert.equal((await envoyer({}, { code: 'FAUX-CODE' })).etat, 'code');
  await semer('reglages/preinscription', { ouverte: false, code: 'SPEC-2026' });
  assert.equal((await envoyer()).etat, 'code');
  await testEnv.clearFirestore();
  assert.equal((await envoyer()).etat, 'code');
});

// Écriture directe, sans passer par les contrôles du client.
async function lotBrut(changements = {}, { sansMarques = false, id } = {}) {
  const v = valeurs();
  const cle = id || (await matriculeKey(v.matricule));
  const cleNom = await cleNomNaissance(v);
  const db = public_();
  const lot = writeBatch(db);
  lot.set(doc(db, 'preinscriptions', cle), {
    ...v, avecPhoto: false, jeton: 'b'.repeat(32), cleNom, code: 'SPEC-2026',
    envoyeLe: serverTimestamp(), ...changements,
  });
  if (!sansMarques) {
    lot.set(doc(db, 'marques', cle), { preinscription: cle });
    lot.set(doc(db, 'marques', changements.cleNom || cleNom), { preinscription: cle });
  }
  return lot.commit();
}

test('les règles refusent elles-mêmes les écritures non conformes', async () => {
  await assertSucceeds(lotBrut());
  await testEnv.clearFirestore();
  await semer('reglages/preinscription', { ouverte: true, code: 'SPEC-2026' });
  await assertFails(lotBrut({ code: 'FAUX-CODE' }));
  await assertFails(lotBrut({ role: 'admin' }));
  await assertFails(lotBrut({ nom: 'N'.repeat(61) }));
  await assertFails(lotBrut({ adresse: 'A'.repeat(201) }));
  await assertFails(lotBrut({ consentement: false }));
  await assertFails(lotBrut({ consentementEmail: true }));
  await assertFails(lotBrut({ jeton: 'court' }));
  await assertFails(lotBrut({ avecPhoto: true }));
  await assertFails(lotBrut({ envoyeLe: new Date('2020-01-01') }));
  await assertFails(lotBrut({ matricule: 'spec-001' }));
  await assertFails(lotBrut({ matricule: 'SPEC  001' }));
  await assertFails(lotBrut({}, { id: 'a'.repeat(64) }));
  await assertFails(lotBrut({ cleNom: 'c'.repeat(64) }));
  await assertFails(lotBrut({}, { sansMarques: true }));
  await semer('reglages/preinscription', { ouverte: false, code: 'SPEC-2026' });
  await assertFails(lotBrut());
});

test('ni marque ni photo sans la fiche écrite au même moment', async () => {
  const id = await matriculeKey('SPEC-001');
  await assertFails(setDoc(doc(public_(), 'marques', id), { preinscription: id }));
  await assertFails(setDoc(doc(public_(), 'photosPreinscription', id), { donnees: Bytes.fromUint8Array(PHOTO) }));
  await envoyer();
  const autre = 'd'.repeat(64);
  await assertFails(setDoc(doc(public_(), 'marques', autre), { preinscription: id }));
  await assertFails(setDoc(doc(public_(), 'photosPreinscription', id), { donnees: Bytes.fromUint8Array(PHOTO) }));
});

test('photo trop lourde refusée', async () => {
  await assert.rejects(envoyer({}, { photo: new Uint8Array(300 * 1024) }));
  assert.equal(await lire(`preinscriptions/${await matriculeKey('SPEC-001')}`), null);
});

test('matricule déjà dans la base : refus, même en écrivant directement', async () => {
  await semer(`matricules/${await matriculeKey('SPEC-001')}`, { agentId: 'a1', matricule: 'SPEC-001' });
  assert.equal((await envoyer()).etat, 'deja-en-base');
  await assertFails(lotBrut());
});

test('modification : demandée, même date de naissance, nouveau code QR', async () => {
  const premier = await envoyer({}, { photo: PHOTO });
  assert.equal((await envoyer({ grade: 'A2' })).etat, 'deja-remplie');
  assert.equal((await envoyer({ dateNaissance: '1990-01-01' }, { modifier: true })).etat, 'date');
  const second = await envoyer({ grade: 'A2' }, { modifier: true });
  assert.equal(second.etat, 'envoyee');
  assert.notEqual(second.jeton, premier.jeton);
  const id = await matriculeKey('SPEC-001');
  assert.equal((await lire(`preinscriptions/${id}`)).grade, 'A2');
  assert.equal(await lire(`photosPreinscription/${id}`), null);
  await assertFails(lotBrut({ dateNaissance: '1990-01-01' }));
});

test('même nom et même date, autre matricule : signalé puis remplacé', async () => {
  await envoyer({}, { photo: PHOTO });
  const ancien = await matriculeKey('SPEC-001');
  assert.equal((await envoyer({ matricule: 'SPEC-002' })).etat, 'meme-nom');
  assert.ok(await lire(`preinscriptions/${ancien}`));
  assert.equal((await envoyer({ matricule: 'SPEC-002' }, { remplacer: true })).etat, 'envoyee');
  assert.equal(await lire(`preinscriptions/${ancien}`), null);
  assert.equal(await lire(`photosPreinscription/${ancien}`), null);
  assert.equal(await lire(`marques/${ancien}`), null);
  const nouveau = await matriculeKey('SPEC-002');
  assert.equal((await lire(`marques/${await cleNomNaissance(valeurs())}`)).preinscription, nouveau);
});

test('même date de naissance seule : rien', async () => {
  await envoyer();
  assert.equal((await envoyer({ matricule: 'SPEC-002', nom: 'AUTRE' })).etat, 'envoyee');
});

test('nom corrigé puis réutilisé par un autre : la marque périmée ne bloque pas', async () => {
  await envoyer({ nom: 'FAUTE' });
  assert.equal((await envoyer({}, { modifier: true })).etat, 'envoyee');
  assert.equal((await envoyer({ nom: 'FAUTE', matricule: 'SPEC-002' })).etat, 'envoyee');
});

test('le public ne supprime pas la fiche d’un autre', async () => {
  await envoyer({}, { photo: PHOTO });
  const id = await matriculeKey('SPEC-001');
  const cleNom = await cleNomNaissance(valeurs());
  for (const chemin of ['preinscriptions', 'marques', 'photosPreinscription']) {
    await assertFails(deleteDoc(doc(public_(), chemin, id)));
  }
  await assertFails(deleteDoc(doc(public_(), 'marques', cleNom)));
  // Une fiche d’un autre nom, envoyée avec le code, ne permet pas de la supprimer.
  const autre = valeurs({ matricule: 'SPEC-002', nom: 'AUTRE' });
  const autreId = await matriculeKey('SPEC-002');
  const autreCle = await cleNomNaissance(autre);
  const db = public_();
  const lot = writeBatch(db);
  lot.set(doc(db, 'preinscriptions', autreId), {
    ...autre, avecPhoto: false, jeton: 'c'.repeat(32), cleNom: autreCle, code: 'SPEC-2026', envoyeLe: serverTimestamp(),
  });
  lot.set(doc(db, 'marques', autreId), { preinscription: autreId });
  lot.set(doc(db, 'marques', autreCle), { preinscription: autreId });
  lot.set(doc(db, 'marques', cleNom), { preinscription: autreId });
  lot.delete(doc(db, 'preinscriptions', id));
  await assertFails(lot.commit());
});

test('guichet : suppression de la fiche, de la photo et des marques', async () => {
  await envoyer({}, { photo: PHOTO });
  const id = await matriculeKey('SPEC-001');
  const pre = { id, ...(await lire(`preinscriptions/${id}`)) };
  await assert.rejects(supprimerPreinscription(sansRole(), pre));
  await supprimerPreinscription(saisie(), pre);
  assert.equal(await lire(`preinscriptions/${id}`), null);
  assert.equal(await lire(`photosPreinscription/${id}`), null);
  assert.equal(await lire(`marques/${id}`), null);
  assert.equal(await lire(`marques/${pre.cleNom}`), null);
  await assertFails(setDoc(doc(saisie(), 'preinscriptions', id), { nom: 'X' }));
});

test('réglage réservé à l’administrateur et borné', async () => {
  const reglage = (uid, extra = {}) => ({
    ouverte: true, code: 'NOUVEAU-CODE', modifiePar: uid, modifieLe: serverTimestamp(), ...extra,
  });
  await assertSucceeds(setDoc(doc(admin(), 'reglages', 'preinscription'), reglage('admin1')));
  await assertFails(setDoc(doc(saisie(), 'reglages', 'preinscription'), reglage('saisie1')));
  await assertFails(setDoc(doc(public_(), 'reglages', 'preinscription'), reglage('x')));
  await assertFails(setDoc(doc(admin(), 'reglages', 'preinscription'), reglage('admin1', { code: 'court' })));
  await assertFails(setDoc(doc(admin(), 'reglages', 'preinscription'), reglage('admin1', { code: 'avec/barre-oblique' })));
  await assertSucceeds(getDoc(doc(saisie(), 'reglages', 'preinscription')));
});

test('le public ne supprime pas la fiche d’un autre par une suppression seule dans un envoi', async () => {
  await envoyer();
  const id = await matriculeKey('SPEC-001');
  const v = valeurs({ matricule: 'SPEC-002', nom: 'AUTRE' });
  const autreId = await matriculeKey('SPEC-002');
  const autreCle = await cleNomNaissance(v);
  const db = public_();
  const lot = writeBatch(db);
  lot.set(doc(db, 'preinscriptions', autreId), {
    ...v, avecPhoto: false, jeton: 'e'.repeat(32), cleNom: autreCle, code: 'SPEC-2026', envoyeLe: serverTimestamp(),
  });
  lot.set(doc(db, 'marques', autreId), { preinscription: autreId });
  lot.set(doc(db, 'marques', autreCle), { preinscription: autreId });
  lot.delete(doc(db, 'preinscriptions', id));
  await assertFails(lot.commit());
});

const DETAIL = { avenue: 'Fictive', numero: '1', quartier: 'Essai', commune: 'Kasuku', ville: 'Kindu' };

test('adresse détaillée : envoyée, et bornée par les règles', async () => {
  const r = await envoyer({ adresse: '', ...DETAIL });
  assert.equal(r.etat, 'envoyee');
  const lu = await lire(`preinscriptions/${await matriculeKey('SPEC-001')}`);
  assert.equal(lu.commune, 'Kasuku');
  assert.equal(lu.adresse, 'Av. Fictive n° 1, Q. Essai');
  await testEnv.clearFirestore();
  await semer('reglages/preinscription', { ouverte: true, code: 'SPEC-2026' });
  await assertFails(lotBrut({ avenue: 'A'.repeat(81) }));
  await assertFails(lotBrut({ numero: 'A'.repeat(21) }));
  await assertFails(lotBrut({ quartier: 'A'.repeat(61) }));
  await assertFails(lotBrut({ commune: 'A'.repeat(61) }));
  await assertFails(lotBrut({ ville: 12 }));
  await assertFails(lotBrut({ parcelle: '1' }));
});

test('ancienne version de l’application : envoi avec la seule adresse accepté', async () => {
  const v = valeurs();
  for (const champ of Object.keys(DETAIL)) delete v[champ];
  const r = await envoyerPreinscription(public_(), { valeurs: v, code: 'SPEC-2026', photo: null });
  assert.equal(r.etat, 'envoyee');
});
