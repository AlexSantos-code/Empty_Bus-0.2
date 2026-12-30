import test from 'node:test';
import assert from 'node:assert/strict';
import { dateTimeBR, greeting, isoDay, recife } from '../src/lib/recife.js';

const d = (iso) => new Date(iso);

test('dia em Recife não vira antes da hora (UTC já no dia seguinte)', () => {
  assert.equal(isoDay(d('2026-12-31T22:00:00-03:00')), '2026-12-31'); // em UTC já é 2027
  assert.equal(isoDay(d('2026-12-31T23:59:59-03:00')), '2026-12-31');
  assert.equal(isoDay(d('2027-01-01T00:00:00-03:00')), '2027-01-01');
  assert.equal(isoDay(d('2027-01-01T02:30:00Z')), '2026-12-31');
});

test('saudação segue o relógio do Recife nas viradas', () => {
  const g = (hm) => greeting(d(`2026-12-30T${hm}:00-03:00`));
  assert.equal(g('00:00'), 'Bom dia');
  assert.equal(g('11:59'), 'Bom dia');
  assert.equal(g('12:00'), 'Boa tarde');
  assert.equal(g('17:59'), 'Boa tarde');
  assert.equal(g('18:00'), 'Boa noite');
  assert.equal(g('23:59'), 'Boa noite');
});

test('data e hora formatadas com zeros, inclusive meia-noite', () => {
  assert.equal(dateTimeBR(d('2027-01-05T03:07:00Z')), '05/01/2027 00:07');
  assert.equal(recife(d('2027-01-05T03:00:00Z')).min, 0);
});
