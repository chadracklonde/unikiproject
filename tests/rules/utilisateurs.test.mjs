import { after, before, beforeEach, test } from 'node:test';
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';

const REGLES = readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');
let testEnv;

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'demo-uniki-utilisateurs',
    firestore: { host: '127.0.0.1', port: 8080, rules: REGLES }
  });
});
after(async () => { await testEnv?.cleanup(); });
beforeEach(async () => { await testEnv.clearFirestore(); });

// « claim » : ancien rôle porté par le compte ; sans lui, seul la fiche compte.
const compte = (uid, claim) =>
  testEnv.authenticatedContext(uid, claim ? { role: claim } : {}).firestore();
const chef = () => compte('chef', 'admin');

const fiche = (extra = {}) => ({
  nom: 'paul', role: 'saisie', actif: true,
  creePar: 'chef', creeLe: serverTimestamp(), modifiePar: 'chef', modifieLe: serverTimestamp(),
  ...extra
});
const semer = (uid, extra) => testEnv.withSecurityRulesDisabled((c) =>
  setDoc(doc(c.firestore(), 'utilisateurs', uid), fiche({ creeLe: new Date(), modifieLe: new Date(), ...extra })));
const lireAgents = (db) => getDocs(collection(db, 'agents'));

test('compte sans fiche ni rôle : rien de privé, et aucun rôle qu’il se donnerait', async () => {
  const db = compte('intrus');
  await assertFails(lireAgents(db));
  await assertFails(getDocs(collection(db, 'utilisateurs')));
  await assertFails(getDoc(doc(db, 'signature/recteur')));
  await assertFails(setDoc(doc(db, 'utilisateurs/intrus'),
    fiche({ role: 'admin', creePar: 'intrus', modifiePar: 'intrus' })));
  await assertSucceeds(getDoc(doc(db, 'utilisateurs/intrus')));
  await assertFails(getDoc(doc(db, 'utilisateurs/chef')));
});

test('la fiche donne l’accès ; bloquée, elle le retire même à un ancien rôle', async () => {
  await semer('u1');
  await assertSucceeds(lireAgents(compte('u1')));
  await assertFails(getDocs(collection(compte('u1'), 'journal')));
  await semer('u2', { role: 'admin' });
  await assertSucceeds(getDocs(collection(compte('u2'), 'journal')));
  await semer('u3', { actif: false });
  await assertFails(lireAgents(compte('u3', 'admin')));
  await semer('u4', { role: 'saisie' });
  await assertFails(getDocs(collection(compte('u4', 'admin'), 'journal')));
});

test('sans fiche, l’ancien rôle vaut toujours', async () => {
  await assertSucceeds(lireAgents(compte('ancien', 'saisie')));
  await assertSucceeds(getDocs(collection(chef(), 'utilisateurs')));
});

test('l’administrateur crée et bloque les autres, jamais lui-même, sans suppression', async () => {
  await assertSucceeds(setDoc(doc(chef(), 'utilisateurs/u1'), fiche()));
  const modif = { actif: false, modifiePar: 'chef', modifieLe: serverTimestamp() };
  await assertSucceeds(updateDoc(doc(chef(), 'utilisateurs/u1'), modif));
  await assertFails(deleteDoc(doc(chef(), 'utilisateurs/u1')));
  await assertFails(setDoc(doc(chef(), 'utilisateurs/chef'), fiche({ role: 'saisie' })));
  await semer('s1');
  await assertFails(setDoc(doc(compte('s1'), 'utilisateurs/u9'), fiche({ creePar: 's1', modifiePar: 's1' })));
  await assertFails(updateDoc(doc(compte('s1'), 'utilisateurs/s1'), { role: 'admin', modifiePar: 's1', modifieLe: serverTimestamp() }));
  await assertFails(getDocs(collection(compte('s1'), 'utilisateurs')));
});

test('fiche utilisateur : champs contrôlés et nom immuable', async () => {
  const creer = (extra) => setDoc(doc(chef(), 'utilisateurs/u1'), fiche(extra));
  await assertFails(creer({ role: 'super' }));
  await assertFails(creer({ actif: 'oui' }));
  await assertFails(creer({ nom: 'a b' }));
  await assertFails(creer({ autre: 1 }));
  await assertFails(creer({ creePar: 'x' }));
  await assertSucceeds(creer());
  await assertFails(updateDoc(doc(chef(), 'utilisateurs/u1'),
    { nom: 'autre', modifiePar: 'chef', modifieLe: serverTimestamp() }));
});

test('journal : la gestion des utilisateurs est réservée à l’administrateur', async () => {
  const entree = (uid) => ({ acteur: uid, action: 'gestion_utilisateur', agentId: null, date: serverTimestamp(), detail: 'paul : saisie' });
  await assertSucceeds(setDoc(doc(chef(), 'journal/j1'), entree('chef')));
  await semer('s1');
  await assertFails(setDoc(doc(compte('s1'), 'journal/j2'), entree('s1')));
  const db = chef();
  const lot = writeBatch(db);
  lot.set(doc(db, 'utilisateurs/u1'), fiche());
  lot.set(doc(db, 'journal/j3'), entree('chef'));
  await assertSucceeds(lot.commit());
});
