import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lineLabel, lineTitle } from '../src/lib/lineLabel.js';

const linhas = JSON.parse(readFileSync(new URL('../src/data/gtfs/linhas.json', import.meta.url)));

test('nenhuma linha do feed aparece com código técnico', () => {
  for (const l of linhas) assert.ok(!lineLabel(l.id).includes('_'), l.id);
});

test('nomes legíveis são únicos', () => {
  assert.equal(new Set(linhas.map((l) => lineLabel(l.id))).size, linhas.length);
});

test('ônibus ganha "Linha"; metrô e VLT não', () => {
  assert.equal(lineTitle('201'), 'Linha 201');
  assert.equal(lineTitle('METRO_SUL'), 'Metrô Sul');
  assert.equal(lineTitle('VLT_CABO'), 'VLT Cabo');
});
