/**
 * Lotação de uma linha.
 *
 * A lotação é o número estimado de pessoas a bordo (capacidade de 70). O status vem só desse número:
 *   Vazio    0 a 15 pessoas
 *   Moderado 16 a 40 pessoas
 *   Cheio    41 a 70 pessoas
 * Os relatos dos passageiros (Vazio / Moderado / Cheio) puxam a estimativa para o meio da faixa escolhida.
 */
export const CAPACITY = 70;
export const RANGES = {
  empty: { label: 'Vazio', min: 0, max: 15 },
  mid: { label: 'Moderado', min: 16, max: 40 },
  full: { label: 'Cheio', min: 41, max: 70 },
};

/** Faixa ('empty' | 'mid' | 'full') de um número de pessoas. */
export function levelFor(people) {
  const n = Math.max(0, Math.min(CAPACITY, Math.round(people)));
  return n <= RANGES.empty.max ? 'empty' : n <= RANGES.mid.max ? 'mid' : 'full';
}

/** Texto do status ("Vazio" | "Moderado" | "Cheio") de um número de pessoas. */
export const statusFor = (people) => RANGES[levelFor(people)].label;

// Meio de cada faixa: é para lá que um relato puxa a estimativa
const MIDPOINT = { empty: 8, mid: 28, full: 56 };

/**
 * Estimativa de pessoas a bordo: a base (people) tem o peso dos relatos que já existem (counts) e o relato
 * do usuário entra como mais um. Um relato isolado quase não mexe em uma linha com muitos relatos.
 */
export function estimatePeople(bus, vote) {
  const reports = bus.counts.empty + bus.counts.mid + bus.counts.full;
  if (!(vote in MIDPOINT)) return bus.people;
  const est = (bus.people * reports + MIDPOINT[vote]) / (reports + 1);
  return Math.max(0, Math.min(CAPACITY, Math.round(est)));
}

/**
 * Quantos dos 5 segmentos do medidor ficam acesos. Escala simétrica: Vazio usa só o primeiro,
 * Moderado o meio e Cheio todos, então "Cheio" chega a 5/5.
 */
export const METER_SEGMENTS = 5;
export const METER_LEVEL = { empty: 1, mid: 3, full: 5 };
