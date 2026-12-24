import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { officialGranderecifeUrl } from '../src/lib/officialUrl.js';

test('aceita URL HTTPS do host oficial', () => {
  assert.equal(
    officialGranderecifeUrl('https://virtual.granderecife.pe.gov.br/rumo/?codigo-linha=001'),
    'https://virtual.granderecife.pe.gov.br/rumo/?codigo-linha=001',
  );
});

test('aceita porta HTTPS padrão explícita e normaliza a URL', () => {
  assert.equal(
    officialGranderecifeUrl('https://virtual.granderecife.pe.gov.br:443/rumo/'),
    'https://virtual.granderecife.pe.gov.br/rumo/',
  );
});

for (const [label, value] of [
  ['HTTP', 'http://virtual.granderecife.pe.gov.br/rumo/'],
  ['host parecido', 'https://virtual.granderecife.pe.gov.br.evil.example/'],
  ['subdomínio não autorizado', 'https://sub.virtual.granderecife.pe.gov.br/'],
  ['outro domínio', 'https://example.com/'],
  ['credenciais', 'https://user:pass@virtual.granderecife.pe.gov.br/'],
  ['credenciais vazias', 'https://@virtual.granderecife.pe.gov.br/'],
  ['porta alternativa', 'https://virtual.granderecife.pe.gov.br:8443/'],
  ['URL relativa', '/rumo/?codigo-linha=001'],
  ['espaço inserido', 'https://virtual.granderecife.pe.gov.br/ caminho'],
  ['valor não textual', null],
]) {
  test(`rejeita ${label}`, () => {
    assert.equal(officialGranderecifeUrl(value), null);
  });
}

test('mantém os 395 links oficiais existentes no GTFS reduzido', () => {
  const linhas = JSON.parse(readFileSync(new URL('../src/data/gtfs/linhas.json', import.meta.url), 'utf8'));
  const comUrl = linhas.filter((linha) => linha.url);
  assert.equal(linhas.length, 400);
  assert.equal(comUrl.length, 395);
  assert.ok(comUrl.every((linha) => officialGranderecifeUrl(linha.url) === linha.url));
});

