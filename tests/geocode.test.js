import test from 'node:test';
import assert from 'node:assert/strict';
import { geocodeAddress } from '../src/lib/geocode.js';

const sent = [];
globalThis.fetch = async () => {
  sent.push(Date.now());
  return { ok: true, status: 200, json: async () => [{ lat: '-8.06', lon: '-34.87', display_name: 'Rua A, Recife' }] };
};

test('buscas simultâneas (mapa e planejador) dividem um só intervalo', async () => {
  sent.length = 0;
  const [a, b] = await Promise.all([geocodeAddress('rua um'), geocodeAddress('rua dois')]);
  assert.ok(a.ok && b.ok);
  assert.equal(sent.length, 2);
  assert.ok(sent[1] - sent[0] >= 1095, `intervalo ${sent[1] - sent[0]} ms`);
});

test('busca abandonada não chega a ser enviada', async () => {
  sent.length = 0;
  const r = await geocodeAddress('rua três', { isStale: () => true });
  assert.equal(r.kind, 'stale');
  assert.equal(sent.length, 0);
});

test('busca repetida vem do cache', async () => {
  sent.length = 0;
  assert.ok((await geocodeAddress('rua um')).ok);
  assert.equal(sent.length, 0);
});
