/**
 * Lotação de uma linha a partir dos relatos { empty, mid, full }.
 * Vence a opção com mais relatos. Em empate (inclusive 0/0/0, sem nenhum relato) o resultado é "Moderado",
 * o meio-termo: nem promete ônibus vazio nem dá a linha como cheia sem evidência.
 */
export function statusFor({ empty, mid, full }) {
  const max = Math.max(empty, mid, full);
  const leaders = [empty, mid, full].filter((n) => n === max).length;
  if (leaders > 1) return 'Moderado';
  return full === max ? 'Cheio' : mid === max ? 'Moderado' : 'Vazio';
}

/**
 * Quantos dos 5 segmentos do medidor ficam acesos. Escala simétrica: Vazio usa só o primeiro,
 * Moderado o meio e Cheio todos, então "Cheio" chega a 5/5.
 */
export const METER_SEGMENTS = 5;
export const METER_LEVEL = { empty: 1, mid: 3, full: 5 };
