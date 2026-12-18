/**
 * Lotação de uma linha.
 *
 * A lotação é o número de pessoas a bordo (capacidade de 70), somando sentadas e em pé. O status vem só desse número:
 *   Vazio    0 a 15 pessoas
 *   Moderado 16 a 40 pessoas
 *   Cheio    41 a 70 pessoas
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

/**
 * Quantos dos 5 segmentos do medidor ficam acesos. Escala simétrica: Vazio usa só o primeiro,
 * Moderado o meio e Cheio todos, então "Cheio" chega a 5/5.
 */
export const METER_SEGMENTS = 5;
export const METER_LEVEL = { empty: 1, mid: 3, full: 5 };

// ---------- Viagem do usuário ("Entrei no ônibus") ----------
export const POSTURES = { seated: 'sentado(a)', standing: 'em pé' };
export const RIDE_MAX_MS = 3 * 60 * 60 * 1000; // uma viagem esquecida termina sozinha depois de 3 h

/** Valida uma viagem lida do armazenamento: { line, posture, at } ainda dentro do prazo, ou null. */
export function validRide(raw, now = Date.now()) {
  if (!raw || typeof raw !== 'object') return null;
  const { line, posture, at } = raw;
  if (typeof line !== 'string' || !(posture in POSTURES) || !Number.isFinite(at)) return null;
  if (now - at > RIDE_MAX_MS || at > now + 60_000) return null;
  return { line, posture, at };
}
