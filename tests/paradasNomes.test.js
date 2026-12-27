import test from 'node:test';
import assert from 'node:assert/strict';
import { applyStopNames, composeStopName, stopOriginal } from '../src/lib/paradasNomes.js';

const P = { a: [-8.05, -34.9, 'Hospital X', 0], b: [-8.06, -34.91, '', 0], t: [-8.07, -34.92, 'Terminal Y', 1] };
const N = { versao: 1, paradas: { a: ['Av. Teste', 'Norte', 3], b: ['Rua Sem Sentido', '', 12] } };

test('monta o nome com e sem sentido', () => {
  assert.equal(composeStopName(['Av. Teste', 'Norte', 3]), 'Av. Teste, sentido Norte (nº 3)');
  assert.equal(composeStopName(['Rua A', '', 12]), 'Rua A (nº 12)');
});

test('aplica os nomes novos, guarda o original e não altera a entrada', () => {
  const out = applyStopNames(P, N);
  assert.equal(out.a[2], 'Av. Teste, sentido Norte (nº 3)');
  assert.equal(out.a[4], 'Hospital X');
  assert.equal(out.b[2], 'Rua Sem Sentido (nº 12)');
  assert.equal(out.b[4], '');
  assert.equal(P.a[2], 'Hospital X');
  assert.equal(P.a.length, 4);
});

test('parada sem entrada (terminal) mantém o nome original', () => {
  const out = applyStopNames(P, N);
  assert.equal(out.t[2], 'Terminal Y');
  assert.equal(out.t[3], 1);
});

test('sem arquivo de nomes ou com arquivo inválido: tudo como no GTFS', () => {
  for (const bad of [null, undefined, {}, { paradas: null }, { paradas: [] }, 'x', { paradas: { a: ['', 'Norte', 1], b: ['Rua', 'Norte', 0], t: ['R', 3, 1] } }]) {
    const out = applyStopNames(P, bad);
    assert.equal(out.a[2], 'Hospital X');
    assert.equal(out.b[2], '');
    assert.equal(out.t[2], 'Terminal Y');
  }
});

test('nomes não são tratados como código: id "__proto__" é ignorado', () => {
  const out = applyStopNames(P, { paradas: JSON.parse('{"__proto__":["X","",1]}') });
  assert.equal(out.a[2], 'Hospital X');
});

test('stopOriginal devolve o nome do GTFS (oculto) mesmo depois da troca', () => {
  const out = applyStopNames(P, N);
  assert.equal(stopOriginal('a', out), 'Hospital X');
  assert.equal(stopOriginal('b', out), '');
  assert.equal(stopOriginal('zz', out), '');
  assert.equal(stopOriginal('a', P), 'Hospital X');
});
