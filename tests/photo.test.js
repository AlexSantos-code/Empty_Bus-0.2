import test from 'node:test';
import assert from 'node:assert/strict';
import { PHOTO_MAX_BYTES, photoProblem } from '../src/lib/photo.js';

test('aceita JPG, PNG e WebP dentro do limite', () => {
  for (const type of ['image/jpeg', 'image/png', 'image/webp']) assert.equal(photoProblem({ type, size: PHOTO_MAX_BYTES }), '');
});

test('recusa SVG, GIF, tipo vazio e arquivo grande demais', () => {
  for (const type of ['image/svg+xml', 'image/gif', '', 'text/html']) assert.match(photoProblem({ type, size: 10 }), /JPG, PNG/);
  assert.match(photoProblem({ type: 'image/jpeg', size: PHOTO_MAX_BYTES + 1 }), /grande demais/);
});
