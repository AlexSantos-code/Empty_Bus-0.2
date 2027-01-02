/**
 * Motor do planejador de viagem (#planejar). Funções puras, sem rede e sem React.
 *
 * O que ele faz: dados dois pontos (origem e destino) acha opções de
 *   a pé  |  1 linha (direta)  |  2 linhas (1 baldeação), sempre com um trecho a pé até/da parada.
 *
 * O que ele NÃO sabe (o feed do Grande Recife não traz horário por parada nem tempo real):
 *  - tempos de viagem são ESTIMATIVAS: distância entre as paradas do itinerário / velocidade média (ônibus ou metrô) + tempo parado;
 *  - a espera vem de `wait(bus, date)` (a mesma estimativa do resto do app, schedule.estimateWait): primeira/última saída e nº de viagens;
 *  - o trecho a pé começa como linha reta x fator de rua; a tela refina com uma rota real pelas ruas (applyWalk).
 * Por isso a tela sempre rotula o resultado como estimativa.
 */
import { distanceM } from './geo.js';

export const CFG = {
  walkFactor: 1.3, // rua real costuma ser ~30% maior que a linha reta
  walkSpeed: 75, // m/min (4,5 km/h)
  accessRadius: 700, // m em linha reta até a parada de embarque / desembarque
  transferRadius: 300, // m em linha reta entre as paradas de uma baldeação
  walkOnlyMax: 2000, // m: acima disso não oferecemos "ir a pé"
  speed: { bus: 250, metro: 500 }, // m/min no itinerário (15 km/h e 30 km/h, já com trânsito)
  dwell: { bus: 0.3, metro: 0.8 }, // min parado por parada intermediária
  rideFactor: 1.2, // o itinerário real é mais comprido que a linha reta entre paradas
  cheapWait: 8, // espera presumida só para pré-selecionar candidatas
  transferPenalty: 5, // min a mais na ordenação por baldeação (incomodo)
  maxOptions: 6,
  maxDirectCandidates: 60,
  maxTransferCandidates: 150,
  maxAlts: 4, // linhas "alternativas" listadas por etapa (mesmas paradas de embarque e desembarque)
  maxNearStops: 60,
};

export { distanceM };
const toRad = (d) => (d * Math.PI) / 180;
const walkMeters = (straight) => straight * CFG.walkFactor;
const walkMin = (meters) => meters / CFG.walkSpeed;
const validPoint = (p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]) && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180;

// ---------- índice (montado uma vez por conjunto de dados) ----------
const CELL = 0.005; // graus (~550 m)
const cellKey = (i, j) => `${i},${j}`;
const cellOf = (lat, lng) => [Math.floor(lat / CELL), Math.floor(lng / CELL)];
const indexCache = new WeakMap();

/** Padrões (uma linha num sentido), paradas -> padrões e grade espacial de paradas. */
export function buildIndex(buses, paradas) {
  const hit = indexCache.get(buses);
  if (hit && hit.paradas === paradas) return hit.index;
  const patterns = [];
  const byStop = new Map();
  for (const bus of buses) {
    for (const s of bus.sentidos || []) {
      const ids = [];
      const pts = [];
      for (const id of s.paradas || []) {
        const p = paradas[id];
        if (p && validPoint(p)) { ids.push(id); pts.push([p[0], p[1]]); }
      }
      if (ids.length < 2) continue;
      const cum = [0];
      for (let i = 1; i < pts.length; i += 1) cum.push(cum[i - 1] + distanceM(pts[i - 1], pts[i]) * CFG.rideFactor);
      const pat = { i: patterns.length, bus, sentido: s.sentido, shape: s.trajeto, ids, pts, cum, mode: bus.type === 3 ? 'bus' : 'metro' };
      patterns.push(pat);
      ids.forEach((id, pos) => {
        let list = byStop.get(id);
        if (!list) { list = []; byStop.set(id, list); }
        list.push({ pat, pos });
      });
    }
  }
  const grid = new Map();
  for (const id of byStop.keys()) {
    const p = paradas[id];
    const [i, j] = cellOf(p[0], p[1]);
    const k = cellKey(i, j);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(id);
  }
  const index = { patterns, byStop, grid, paradas };
  indexCache.set(buses, { paradas, index });
  return index;
}

/** Paradas de itinerário dentro de `radius` m (linha reta) de um ponto, da mais perto para a mais longe. */
export function nearStops(index, pt, radius, limit = CFG.maxNearStops) {
  const dLat = radius / 111320;
  const dLng = radius / (111320 * Math.max(0.2, Math.cos(toRad(pt[0]))));
  const [i0, j0] = cellOf(pt[0] - dLat, pt[1] - dLng);
  const [i1, j1] = cellOf(pt[0] + dLat, pt[1] + dLng);
  const out = [];
  for (let i = i0; i <= i1; i += 1) {
    for (let j = j0; j <= j1; j += 1) {
      const ids = index.grid.get(cellKey(i, j));
      if (!ids) continue;
      for (const id of ids) {
        const p = index.paradas[id];
        const d = distanceM(pt, [p[0], p[1]]);
        if (d <= radius) out.push({ id, d });
      }
    }
  }
  out.sort((a, b) => a.d - b.d);
  return out.slice(0, limit);
}

// ---------- montagem das etapas ----------
const stopPt = (index, id) => [index.paradas[id][0], index.paradas[id][1]];
const stopName = (index, id) => index.paradas[id][2] || `Parada ${id}`;

const walkLeg = (from, to, fromLabel, toLabel, straight) => {
  const meters = Math.round(walkMeters(straight));
  return { type: 'walk', from, to, fromLabel, toLabel, meters, min: walkMin(meters), refined: false, coords: [from, to] };
};

function rideLeg(index, pat, a, b) {
  const meters = pat.cum[b] - pat.cum[a];
  const stops = b - a;
  const min = meters / CFG.speed[pat.mode] + stops * CFG.dwell[pat.mode];
  return {
    type: pat.mode, line: pat.bus.line, name: pat.bus.name, color: pat.bus.color, sentido: pat.sentido,
    boardId: pat.ids[a], alightId: pat.ids[b], boardName: stopName(index, pat.ids[a]), alightName: stopName(index, pat.ids[b]),
    stops, meters: Math.round(meters), min, coords: pat.pts.slice(a, b + 1),
    shape: pat.shape, path: pat.pts, a, b, // para o mapa recortar o traçado pelas ruas
  };
}

/** Espera de uma linha em `when` (min). null se fora de serviço. approx quando o intervalo é longo demais para contagem exata. */
function waitFor(wait, bus, when) {
  let est;
  try { est = wait(bus, when); } catch { return null; }
  if (!est || est.minutes === null || est.minutes === undefined) return null;
  if (est.reliable) return { min: est.minutes, approx: false, headway: est.headway };
  return { min: Math.round((est.headway || 0) / 2), approx: true, headway: est.headway };
}

const addMin = (d, m) => new Date(d.getTime() + m * 60000);

/** Soma tempos e preenche horários de uma opção (depart = quando a pessoa sai do ponto de partida). */
function finish(option, depart) {
  const totalMin = option.legs.reduce((s, l) => s + l.min + (l.wait ? l.wait.min : 0), 0);
  const walkM = option.legs.filter((l) => l.type === 'walk').reduce((s, l) => s + l.meters, 0);
  const transfers = option.legs.filter((l) => l.type !== 'walk').length - 1;
  const lines = option.legs.filter((l) => l.type !== 'walk').map((l) => l.line);
  return {
    ...option, totalMin, walkM, transfers: Math.max(0, transfers),
    key: lines.length ? lines.join('>') : 'a-pe',
    depart, arrive: addMin(depart, totalMin),
  };
}

/**
 * Refaz os totais de uma opção depois que a tela trocou um trecho a pé pela rota real
 * (`route` = { meters, coords }). Os horários de espera já calculados não mudam.
 */
export function applyWalk(option, legIndex, route) {
  const legs = option.legs.map((l, i) => {
    if (i !== legIndex || l.type !== 'walk') return l;
    const meters = Math.round(route.meters);
    return { ...l, meters, min: walkMin(meters), refined: true, coords: route.coords };
  });
  return finish({ ...option, legs }, option.depart);
}

/** Marcações "Mais rápida", "Menos a pé" e "Sem baldeação" (refeitas quando a rota a pé real muda os tempos). */
export function tagOptions(options) {
  if (!options.length) return options;
  const fastest = options.reduce((x, y) => (y.totalMin < x.totalMin ? y : x));
  const leastWalk = options.reduce((x, y) => (y.walkM < x.walkM ? y : x));
  options.forEach((o) => {
    o.tags = [];
    if (o === fastest) o.tags.push('Mais rápida');
    if (o === leastWalk && options.length > 1 && o !== fastest) o.tags.push('Menos a pé');
    if (o.transfers === 0 && o.key !== 'a-pe') o.tags.push('Sem baldeação');
  });
  return options;
}

// ---------- cálculo ----------
/**
 * Rotas possíveis entre dois pontos, sem horário: cada `build(depart)` devolve a opção saindo naquele momento,
 * ou null se alguma linha estiver fora de serviço.
 */
function candidates({ buses, paradas, wait, origin, dest }) {
  if (!validPoint(origin) || !validPoint(dest)) return { builders: [], oStops: [], dStops: [], invalid: true };
  const index = buildIndex(buses, paradas);
  const oStops = nearStops(index, origin, CFG.accessRadius);
  const dStops = nearStops(index, dest, CFG.accessRadius);
  const straightOD = distanceM(origin, dest);
  const builders = [];

  // --- só a pé
  if (walkMeters(straightOD) <= CFG.walkOnlyMax) {
    builders.push((depart) => finish({ legs: [walkLeg(origin, dest, 'Origem', 'Destino', straightOD)], id: 'a-pe' }, depart));
  }

  const byPat = (stops) => {
    const m = new Map();
    for (const { id, d } of stops) {
      for (const { pat, pos } of index.byStop.get(id) || []) {
        if (!m.has(pat.i)) m.set(pat.i, { pat, occ: [] });
        m.get(pat.i).occ.push({ pos, d });
      }
    }
    return m;
  };
  const oBy = byPat(oStops);
  const dBy = byPat(dStops);

  // --- diretas: melhor par (embarque, desembarque) por padrão; uma por linha
  const direct = new Map();
  for (const [pi, o] of oBy) {
    const d = dBy.get(pi);
    if (!d) continue;
    let best = null;
    for (const a of o.occ) {
      for (const b of d.occ) {
        if (b.pos <= a.pos) continue;
        const cheap = walkMin(walkMeters(a.d)) + CFG.cheapWait + (o.pat.cum[b.pos] - o.pat.cum[a.pos]) / CFG.speed[o.pat.mode] + (b.pos - a.pos) * CFG.dwell[o.pat.mode] + walkMin(walkMeters(b.d));
        if (!best || cheap < best.cheap) best = { pat: o.pat, a, b, cheap };
      }
    }
    if (best) {
      const prev = direct.get(best.pat.bus.line);
      if (!prev || best.cheap < prev.cheap) direct.set(best.pat.bus.line, best);
    }
  }
  const directList = [...direct.values()].sort((x, y) => x.cheap - y.cheap).slice(0, CFG.maxDirectCandidates);
  for (const c of directList) {
    const { pat, a, b } = c;
    const w1 = walkLeg(origin, stopPt(index, pat.ids[a.pos]), 'Origem', stopName(index, pat.ids[a.pos]), a.d);
    const ride = rideLeg(index, pat, a.pos, b.pos);
    const w2 = walkLeg(stopPt(index, pat.ids[b.pos]), dest, stopName(index, pat.ids[b.pos]), 'Destino', b.d);
    builders.push((depart) => {
      const wait1 = waitFor(wait, pat.bus, addMin(depart, w1.min));
      if (!wait1) return null;
      return finish({ legs: [w1, { ...ride, wait: wait1 }, w2], id: '' }, depart);
    });
  }

  // --- com 1 baldeação
  // destMap: parada -> onde dá para embarcar numa linha que chega perto do destino
  const destMap = new Map();
  for (const [, d] of dBy) {
    const b = d.occ.reduce((x, y) => (y.d < x.d ? y : x));
    for (let pos = 0; pos < b.pos; pos += 1) {
      const id = d.pat.ids[pos];
      let list = destMap.get(id);
      if (!list) { list = []; destMap.set(id, list); }
      list.push({ pat: d.pat, posY: pos, posB: b.pos, dD: b.d });
    }
  }
  const trans = new Map();
  if (destMap.size) {
    for (const [, o] of oBy) {
      const p1 = o.pat;
      const a = o.occ.reduce((x, y) => (y.d < x.d ? y : x));
      const base = walkMin(walkMeters(a.d)) + CFG.cheapWait;
      for (let pos = a.pos + 1; pos < p1.ids.length; pos += 1) {
        const ride1 = (p1.cum[pos] - p1.cum[a.pos]) / CFG.speed[p1.mode] + (pos - a.pos) * CFG.dwell[p1.mode];
        for (const y of nearStops(index, p1.pts[pos], CFG.transferRadius, 30)) {
          const hits = destMap.get(y.id);
          if (!hits) continue;
          for (const h of hits) {
            if (h.pat.bus.line === p1.bus.line) continue;
            const ride2 = (h.pat.cum[h.posB] - h.pat.cum[h.posY]) / CFG.speed[h.pat.mode] + (h.posB - h.posY) * CFG.dwell[h.pat.mode];
            const cheap = base + ride1 + walkMin(walkMeters(y.d)) + CFG.cheapWait + ride2 + walkMin(walkMeters(h.dD));
            const key = `${p1.bus.line}>${h.pat.bus.line}`;
            const prev = trans.get(key);
            if (!prev || cheap < prev.cheap) trans.set(key, { p1, a, s: pos, y, h, cheap });
          }
        }
      }
    }
  }
  const transList = [...trans.values()].sort((x, y) => x.cheap - y.cheap).slice(0, CFG.maxTransferCandidates);
  for (const c of transList) {
    const { p1, a, s, y, h } = c;
    const w1 = walkLeg(origin, stopPt(index, p1.ids[a.pos]), 'Origem', stopName(index, p1.ids[a.pos]), a.d);
    const r1 = rideLeg(index, p1, a.pos, s);
    const sameStop = y.id === p1.ids[s];
    let change = null; // trecho a pé entre as duas paradas da baldeação
    if (!sameStop && y.d > 15) {
      change = walkLeg(stopPt(index, p1.ids[s]), stopPt(index, y.id), stopName(index, p1.ids[s]), stopName(index, y.id), y.d);
    } else if (!sameStop) {
      // paradas a menos de 15 m: é a mesma esquina; considera 1 min a pé
      change = { type: 'walk', from: stopPt(index, p1.ids[s]), to: stopPt(index, y.id), fromLabel: stopName(index, p1.ids[s]), toLabel: stopName(index, y.id), meters: Math.round(walkMeters(y.d)), min: 1, refined: false, coords: [stopPt(index, p1.ids[s]), stopPt(index, y.id)] };
    }
    const r2 = rideLeg(index, h.pat, h.posY, h.posB);
    const w3 = walkLeg(stopPt(index, h.pat.ids[h.posB]), dest, stopName(index, h.pat.ids[h.posB]), 'Destino', h.dD);
    builders.push((depart) => {
      const wait1 = waitFor(wait, p1.bus, addMin(depart, w1.min));
      if (!wait1) return null;
      const t = addMin(depart, w1.min + wait1.min + r1.min + (change ? change.min : 0));
      const wait2 = waitFor(wait, h.pat.bus, t);
      if (!wait2) return null;
      const legs = [w1, { ...r1, wait: wait1 }, ...(change ? [change] : []), { ...r2, wait: wait2 }, w3];
      return finish({ legs, id: '' }, depart);
    });
  }
  return { builders, oStops, dStops };
}

/**
 * Opções com as MESMAS paradas de embarque/desembarque viram uma só, com as outras linhas como alternativas.
 * `score` ordena (menor é melhor); `fits(principal, outra)` diz se a outra linha serve como alternativa.
 */
function assemble(raw, score, fits = () => true) {
  raw.sort((x, y) => score(x) - score(y));
  const bySig = new Map();
  const options = [];
  for (const o of raw) {
    const sig = o.legs.filter((l) => l.type !== 'walk').map((l) => `${l.boardId}-${l.alightId}`).join('|') || 'a-pe';
    const first = bySig.get(sig);
    if (first) {
      if (!fits(first, o)) continue;
      o.legs.forEach((l, i) => {
        if (l.type === 'walk') return;
        const main = first.legs[i];
        if (l.line === main.line || main.alts.some((x) => x.line === l.line)) return;
        main.alts.push({ line: l.line, name: l.name, type: l.type });
      });
      continue;
    }
    if (options.length >= CFG.maxOptions) continue;
    const copy = { ...o, id: o.key, legs: o.legs.map((l) => (l.type === 'walk' ? l : { ...l, alts: [] })) };
    bySig.set(sig, copy);
    options.push(copy);
  }
  return tagOptions(options);
}

const emptyReason = (options, { oStops, dStops }, otherwise) => {
  if (!options.length) return !oStops.length ? 'no-origin' : !dStops.length ? 'no-dest' : otherwise;
  if (options.length === 1 && options[0].key === 'a-pe' && (!oStops.length || !dStops.length)) return !oStops.length ? 'no-origin' : 'no-dest';
  return null;
};

/**
 * plan({ buses, paradas, wait, origin:[lat,lng], dest:[lat,lng], depart:Date })
 * -> { options, reason, closed }
 *   options: até CFG.maxOptions, ordenadas (tempo + penalidade por baldeação); reason (quando vazio): 'no-origin' | 'no-dest' | 'none' | 'closed'
 */
export function plan({ depart, ...args }) {
  const found = candidates(args);
  if (found.invalid) return { options: [], reason: 'none', closed: 0 };
  const raw = [];
  let closed = 0;
  for (const build of found.builders) {
    const o = build(depart);
    if (o) raw.push(o); else closed += 1;
  }
  const options = assemble(raw, (o) => o.totalMin + o.transfers * CFG.transferPenalty);
  return { options, reason: emptyReason(options, found, closed > 0 ? 'closed' : 'none'), closed };
}

/**
 * Última saída (minuto a minuto) em que a rota chega até `arriveBy`, sem sair antes de `earliest`; null se não houver.
 * Em regra, sair mais tarde não faz chegar mais cedo: recua até achar uma saída que serve e depois aproxima por bisseção.
 */
function latestFit(build, arriveBy, earliest) {
  let late = arriveBy; // saída que comprovadamente não serve
  let dep = new Date(Math.max(earliest.getTime(), addMin(arriveBy, -30).getTime()));
  let open = false; // alguma tentativa encontrou as linhas em serviço
  for (;;) {
    const o = build(dep);
    if (o) {
      open = true;
      if (o.arrive <= arriveBy) break;
    }
    if (dep <= earliest) return { option: null, open };
    late = dep;
    const over = o ? (o.arrive - arriveBy) / 60000 : 0;
    dep = new Date(Math.max(earliest.getTime(), addMin(dep, -Math.ceil(Math.min(30, Math.max(10, over)))).getTime()));
  }
  let option = build(dep);
  while (late - option.depart > 60000) {
    const mid = addMin(option.depart, Math.floor((late - option.depart) / 120000) || 1);
    const o = build(mid);
    if (o && o.arrive <= arriveBy) option = o; else late = mid;
  }
  // a espera estimada pode variar de um sentido para outro: confere se há saída ainda mais tarde
  for (let t = addMin(late, 3); t < arriveBy; t = addMin(t, 3)) {
    const o = build(t);
    if (o && o.arrive <= arriveBy) option = o;
  }
  return { option, open };
}

const MAX_LEAD = 6 * 60; // min: não sugere sair mais de 6 h antes do horário pedido
const MAX_SPREAD = 60; // min: descarta quem obriga a sair muito antes da melhor opção

/**
 * Chegar até `arriveBy`: para cada rota possível acha a saída mais tarde que ainda chega a tempo.
 * `now` impede sugerir saída que já passou.
 */
export function planArriveBy(args, arriveBy, { now = new Date() } = {}) {
  const found = candidates(args);
  if (found.invalid) return { options: [], reason: 'none', closed: 0 };
  const earliest = new Date(Math.max(Math.ceil(now.getTime() / 60000) * 60000, addMin(arriveBy, -MAX_LEAD).getTime()));
  const raw = [];
  let closed = 0;
  if (earliest < arriveBy) {
    for (const build of found.builders) {
      const { option, open } = latestFit(build, addMin(arriveBy, 1), earliest); // 1 min de folga: são estimativas
      if (option) raw.push(option);
      else if (!open) closed += 1;
    }
  }
  const lead = (o) => (arriveBy - o.depart) / 60000;
  const best = Math.min(...raw.map(lead));
  const options = assemble(
    raw.filter((o) => lead(o) <= best + MAX_SPREAD),
    (o) => lead(o) + o.transfers * CFG.transferPenalty,
    (main, other) => other.depart >= main.depart // só é alternativa se, saindo na mesma hora, também chega a tempo
  );
  const allClosed = found.builders.length > 0 && closed === found.builders.length;
  return { options, reason: emptyReason(options, found, allClosed ? 'closed' : found.builders.length ? 'late' : 'none'), closed };
}
