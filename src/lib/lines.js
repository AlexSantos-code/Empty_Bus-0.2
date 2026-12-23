import { normalize } from './text.js';

/**
 * Transforma o GTFS reduzido nas "linhas" que o app mostra, e gera os números simulados
 * (lotação e espera), que continuam fictícios: não existe dado de lotação nem de tempo real no feed.
 */
export const LINE_COLORS = {
  BOA: '#0052CC', CAX: '#B3261E', CNO: '#00695C', CSR: '#6A1B9A', CTC: '#B35A00', EME: '#1B5E20',
  GLO: '#AD1457', MOB: '#37474F', SJT: '#4E342E', VML: '#00677F', metrorec: '#C62828',
};
const FALLBACK_COLOR = '#4527A0';

/** Hash estável (0..1) de um texto: o mesmo id dá sempre o mesmo número simulado. */
export function hash01(text, salt = '') {
  let h = 2166136261;
  const s = `${salt}|${text}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10007) / 10007;
}

/** Nome para mostrar de uma parada: o do GTFS ou "Parada 010001". */
export const stopLabel = (id, paradas) => (paradas[id] && paradas[id][2]) || `Parada ${id}`;
export const stopHasName = (id, paradas) => !!(paradas[id] && paradas[id][2]);

const lastSegment = (name) => name.split(' / ').pop();

export function buildBuses(linhas, paradas) {
  return linhas.map((l) => {
    const named = [];
    const seen = new Set();
    l.sentidos.forEach((s) => s.paradas.forEach((id) => {
      const n = paradas[id] && paradas[id][2];
      if (n && !seen.has(n)) { seen.add(n); named.push(n); }
    }));
    const first = l.sentidos[0];
    const lastId = first && first.paradas[first.paradas.length - 1];
    const direction = (lastId && paradas[lastId] && paradas[lastId][2]) || lastSegment(l.nome);
    const seated = Math.floor(hash01(l.id, 'seated') * 40);
    const standing = Math.min(70 - seated, Math.floor(hash01(l.id, 'standing') * 32));
    return {
      line: l.id,
      name: l.nome,
      direction,
      company: l.empresa,
      type: l.tipo,
      url: l.url,
      color: LINE_COLORS[l.empresa] || FALLBACK_COLOR,
      seated,
      standing,
      minutes0: 1 + Math.floor(hash01(l.id, 'min') * 28),
      via: named,
      sentidos: l.sentidos,
      // texto da busca: número, nome e paradas com nome do itinerário (normalizado uma vez só)
      haystack: [l.id, l.nome, direction, ...named].map(normalize).join('\n'),
    };
  });
}
