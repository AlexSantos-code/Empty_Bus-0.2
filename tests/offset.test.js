import test from 'node:test';
import assert from 'node:assert/strict';
import { offsetRight } from '../src/lib/offset.js';

const P = (x, y) => ({ x, y });

test('ida e volta na mesma rua ficam em lados opostos, cada uma à direita', () => {
  const ida = offsetRight([P(0, 0), P(100, 0)], 4); // para leste: direita = sul (y maior)
  const volta = offsetRight([P(100, 0), P(0, 0)], 4);
  assert.deepEqual(ida, [P(0, 4), P(100, 4)]);
  assert.ok(volta.every((p) => p.y === -4));
});

test('canto de 90 graus mantém a distância dos dois trechos', () => {
  const r = offsetRight([P(0, 0), P(100, 0), P(100, 100)], 4);
  assert.equal(r.length, 3);
  assert.ok(Math.abs(r[1].x - 96) < 1e-9 && Math.abs(r[1].y - 4) < 1e-9);
});

test('retorno não cria ponta comprida; pontos repetidos e linhas curtas não quebram', () => {
  const r = offsetRight([P(0, 0), P(100, 0), P(100, 0), P(0, 0.5)], 4);
  assert.ok(r.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y) && p.x < 106 && p.x > -6));
  assert.deepEqual(offsetRight([P(1, 1), P(1, 1)], 4), [P(1, 1)]);
  assert.deepEqual(offsetRight([], 4), []);
});
