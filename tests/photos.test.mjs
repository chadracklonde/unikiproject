import test from 'node:test';
import assert from 'node:assert/strict';
import { refPhoto } from '../src/model.js';
import { enTexte, depuisTexte } from '../src/sauvegarde-format.js';

test('le chemin d’une photo désigne un document de la base', () => {
  assert.deepEqual(refPhoto('public/agent-1-abc123.jpg'), {
    collection: 'photosPubliques', nom: 'agent-1-abc123'
  });
  assert.deepEqual(refPhoto('originaux/agent-1/abc123.jpg'), {
    collection: 'photosOriginales', nom: 'agent-1-abc123'
  });
});

test('un autre chemin ou une adresse ne désigne rien', () => {
  for (const v of ['', null, 'https://ailleurs.test/x.jpg', 'public/a/b.jpg', 'originaux/x.jpg',
    'public/../x.jpg', 'data:image/png;base64,AA']) {
    assert.equal(refPhoto(v), null, String(v));
  }
});

test('sauvegarde : les dates et les photos survivent à l’aller-retour', () => {
  const horodatage = { toDate: () => new Date('2026-12-27T10:00:00.000Z') };
  const octets = { toUint8Array: () => new Uint8Array([255, 216, 0]) };
  const texte = JSON.stringify(enTexte({ a: 'x', n: 2, le: horodatage, photo: octets, l: [{ le: horodatage }] }));
  const relu = depuisTexte(JSON.parse(texte), {
    date: (d) => ({ date: d.toISOString() }),
    octets: (o) => ({ octets: [...o] })
  });
  assert.deepEqual(relu, {
    a: 'x', n: 2,
    le: { date: '2026-12-27T10:00:00.000Z' },
    photo: { octets: [255, 216, 0] },
    l: [{ le: { date: '2026-12-27T10:00:00.000Z' } }]
  });
});
