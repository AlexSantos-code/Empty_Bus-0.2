import test from 'node:test';
import assert from 'node:assert/strict';
import { applyWalk, nearStops, buildIndex, plan, planArriveBy, distanceM } from '../src/lib/planner.js';

// Rede sintética (graus ~ 111 m por 0,001): linha A vai de S1 a S4 (oeste -> leste), B cruza A em S3 indo de S3 ao norte (N1..N3),
// C repete o mesmo trecho de A (alternativa), M é metrô paralelo longe de tudo.
const P = {};
const stop = (id, lat, lng, name = '') => { P[id] = [lat, lng, name || `P${id}`, 0]; };
['S1', 'S2', 'S3', 'S4'].forEach((id, i) => stop(id, -8.05, -34.95 + i * 0.01));
['N1', 'N2', 'N3'].forEach((id, i) => stop(id, -8.05 + (i + 1) * 0.01, -34.93));
stop('S3b', -8.0502, -34.9299); // parada de B perto de S3 (a pé ~25 m)
stop('FAR1', -8.3, -34.5); stop('FAR2', -8.31, -34.5);
const bus = (line, type, paradas, color = '#000') => ({ line, name: `Linha ${line}`, color, type, sentidos: [{ sentido: 0, paradas }] });
const A = bus('A', 3, ['S1', 'S2', 'S3', 'S4']);
const C = bus('C', 3, ['S1', 'S2', 'S3', 'S4']);
const B = bus('B', 3, ['S3b', 'N1', 'N2', 'N3']);
const M = bus('M', 1, ['FAR1', 'FAR2']);
const buses = [A, C, B, M];
const ok = () => ({ minutes: 4, reliable: true, headway: 8 });
const base = { buses, paradas: P, wait: ok, depart: new Date('2026-12-28T12:00:00Z') };
const at = (id) => [P[id][0], P[id][1]];

test('direta: embarca perto da origem, desembarca perto do destino', () => {
  const r = plan({ ...base, origin: at('S1'), dest: at('S4') });
  const o = r.options.find((x) => x.key !== 'a-pe');
  assert.ok(o);
  assert.equal(o.transfers, 0);
  assert.equal(o.legs.filter((l) => l.type !== 'walk').length, 1);
  assert.ok(o.totalMin > 10 && o.totalMin < 60);
  assert.equal(o.arrive.getTime() - o.depart.getTime(), Math.round(o.totalMin * 60000));
});

test('linhas com as mesmas paradas viram uma só opção com alternativas', () => {
  const r = plan({ ...base, origin: at('S1'), dest: at('S4') });
  const directs = r.options.filter((x) => x.transfers === 0 && x.key !== 'a-pe');
  assert.equal(directs.length, 1);
  const ride = directs[0].legs.find((l) => l.type !== 'walk');
  assert.equal(ride.alts.length, 1);
  assert.notEqual(ride.alts[0].line, ride.line);
});

test('1 baldeação: A depois B', () => {
  const r = plan({ ...base, origin: at('S1'), dest: at('N3') });
  const o = r.options.find((x) => x.transfers === 1);
  assert.ok(o, JSON.stringify(r.options.map((x) => x.key)));
  const rides = o.legs.filter((l) => l.type !== 'walk');
  assert.deepEqual(rides.map((l) => l.line).slice(0, 1), [rides[0].line]);
  assert.equal(rides[1].line, 'B');
  assert.ok(o.legs.some((l) => l.type === 'walk' && l.toLabel === 'PS3b'), 'caminhada entre as paradas da baldeação');
});

test('só a pé quando está perto; não oferece a pé quando está longe', () => {
  const perto = plan({ ...base, origin: at('S1'), dest: [-8.0505, -34.9485] });
  assert.ok(perto.options.some((x) => x.key === 'a-pe'));
  const longe = plan({ ...base, origin: at('S1'), dest: at('S4') });
  assert.ok(!longe.options.some((x) => x.key === 'a-pe'));
});

test('sem parada perto: motivo claro', () => {
  assert.equal(plan({ ...base, origin: [-9, -35], dest: at('S4') }).reason, 'no-origin');
  assert.equal(plan({ ...base, origin: at('S1'), dest: [-9, -35] }).reason, 'no-dest');
});

test('fora de serviço: motivo "closed" e nenhuma opção', () => {
  const r = plan({ ...base, wait: () => ({ minutes: null, returnsAt: '05:00', reliable: false }), origin: at('S1'), dest: at('S4') });
  assert.equal(r.options.length, 0);
  assert.equal(r.reason, 'closed');
});

test('intervalo longo: espera média = metade do intervalo e marcada como aproximada', () => {
  const r = plan({ ...base, wait: () => ({ minutes: 3, reliable: false, headway: 60 }), origin: at('S1'), dest: at('S4') });
  const ride = r.options[0].legs.find((l) => l.type !== 'walk');
  assert.equal(ride.wait.approx, true);
  assert.equal(ride.wait.min, 30);
});

test('metrô é identificado como metro', () => {
  const r = plan({ ...base, origin: at('FAR1'), dest: at('FAR2') });
  const o = r.options.find((x) => x.key === 'M');
  assert.ok(o);
  assert.equal(o.legs.find((l) => l.type !== 'walk').type, 'metro');
});

test('dados inválidos não derrubam: pontos ruins, paradas sem coordenada', () => {
  assert.deepEqual(plan({ ...base, origin: [NaN, 1], dest: at('S4') }).options, []);
  const sujo = { ...P, S2: [null, null, 'x', 0] };
  assert.doesNotThrow(() => plan({ ...base, paradas: sujo, buses: [A, B], origin: at('S1'), dest: at('S4') }));
});

test('applyWalk troca o trecho a pé e refaz os totais', () => {
  const r = plan({ ...base, origin: [-8.0515, -34.95], dest: at('S4') });
  const o = r.options.find((x) => x.key !== 'a-pe');
  const i = o.legs.findIndex((l) => l.type === 'walk' && l.meters > 0);
  const n = applyWalk(o, i, { meters: 1000, coords: [[0, 0], [1, 1]] });
  assert.equal(n.legs[i].meters, 1000);
  assert.equal(n.legs[i].refined, true);
  assert.ok(Math.abs(n.totalMin - (o.totalMin - o.legs[i].min + 1000 / 75)) < 1e-6);
  assert.equal(n.key, o.key);
  assert.deepEqual(n.tags, o.tags);
});

test('chegar até: só opções que chegam a tempo, saída calculada para trás', () => {
  const arriveBy = new Date('2026-12-28T15:00:00Z');
  const now = new Date('2026-12-28T10:00:00Z');
  const r = planArriveBy({ buses, paradas: P, wait: ok, origin: at('S1'), dest: at('S4') }, arriveBy, { now });
  assert.ok(r.options.length >= 1);
  r.options.forEach((o) => assert.ok(o.arrive.getTime() <= arriveBy.getTime() + 60000));
  r.options.forEach((o) => assert.ok(o.depart >= now && o.depart < arriveBy));
});

// linha que sai de hora em hora (nos minutos :00 UTC) e leva alguns minutos de S1 a S4
const hourly = (bus, when) => ({ minutes: (60 - when.getUTCMinutes()) % 60, reliable: true, headway: 60 });

test('chegar até: com espera longa ainda acha a saída anterior que serve', () => {
  const args = { buses: [A], paradas: P, wait: hourly, origin: at('S1'), dest: at('S4') };
  const arriveBy = new Date('2026-12-28T15:05:00Z'); // o ônibus das 15:00 chega tarde: só o das 14:00 serve
  const r = planArriveBy(args, arriveBy, { now: new Date('2026-12-28T10:00:00Z') });
  assert.equal(r.options.length, 1);
  assert.equal(r.options[0].depart.toISOString(), '2026-12-28T14:00:00.000Z');
});

test('chegar até: não sugere saída que já passou', () => {
  const args = { buses: [A], paradas: P, wait: hourly, origin: at('S1'), dest: at('S4') };
  const r = planArriveBy(args, new Date('2026-12-28T15:05:00Z'), { now: new Date('2026-12-28T14:30:00Z') });
  assert.deepEqual(r.options, []);
  assert.equal(r.reason, 'late');
});

test('índice: paradas próximas ordenadas por distância e dentro do raio', () => {
  const idx = buildIndex(buses, P);
  const near = nearStops(idx, at('S3'), 300);
  assert.ok(near.length >= 2);
  assert.equal(near[0].id, 'S3');
  near.forEach((n, k) => { assert.ok(n.d <= 300); if (k) assert.ok(n.d >= near[k - 1].d); });
  assert.ok(Math.abs(distanceM(at('S1'), at('S2')) - 1100) < 60);
});
