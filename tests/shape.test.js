import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cutShape, decodeTrajetos } from '../src/lib/shape.js';

test('decodeTrajetos soma as diferenças', () => {
  assert.deepEqual(decodeTrajetos({ x: [-805000, -3490000, 10, -20, -5, 0] }).x,
    [[-8.05, -34.9], [-8.0499, -34.9002], [-8.04995, -34.9002]]);
});

// traçado em "L": leste e depois norte (a reta entre as pontas cortaria o quarteirão)
const L = [[-8.05, -34.9], [-8.05, -34.898], [-8.05, -34.896], [-8.048, -34.896], [-8.046, -34.896]];

test('cutShape segue o traçado, passando pela esquina', () => {
  const cut = cutShape(L, [L[0], L[4]], 0, 1);
  assert.ok(cut.some((p) => p[0] === -8.05 && p[1] === -34.896));
  assert.ok(cut.length >= 5);
});

test('cutShape recorta só o trecho entre embarque e desembarque', () => {
  const stops = [[-8.05, -34.9], [-8.05, -34.898], [-8.048, -34.896], [-8.046, -34.896]];
  const cut = cutShape(L, stops, 1, 2);
  assert.deepEqual(cut[0], [-8.05, -34.898]);
  assert.deepEqual(cut.at(-1), [-8.048, -34.896]);
});

test('cutShape respeita a ordem em traçado que volta pela mesma rua', () => {
  const vaiEVolta = [[-8.05, -34.9], [-8.05, -34.896], [-8.05, -34.9]];
  const stops = [[-8.05, -34.899], [-8.05, -34.896], [-8.05, -34.898]];
  const cut = cutShape(vaiEVolta, stops, 1, 2);
  assert.equal(cut[0][1], -34.896);
  assert.equal(cut.at(-1)[1], -34.898);
});

test('cutShape devolve null quando a parada está longe do traçado', () => {
  assert.equal(cutShape(L, [L[0], [-8.0, -34.8]], 0, 1), null);
  assert.equal(cutShape(undefined, [L[0], L[4]], 0, 1), null);
});
