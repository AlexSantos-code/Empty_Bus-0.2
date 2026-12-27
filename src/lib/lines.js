import { stopOriginal } from './paradasNomes.js';
import { hash01 } from './hash.js';
import { cleanSentidos, hasSchedule } from './schedule.js';
import { normalize } from './text.js';
import { officialGranderecifeUrl } from './officialUrl.js';

export { hash01 };

/**
 * Transforma o GTFS reduzido nas "linhas" que o app mostra, e gera os números simulados
 * (lotação), que continuam fictícios: não existe dado de lotação nem de tempo real no feed. A espera sai dos horários reais (schedule.js).
 */
export const LINE_COLORS = {
  BOA: '#0052CC', CAX: '#B3261E', CNO: '#00695C', CSR: '#6A1B9A', CTC: '#B35A00', EME: '#1B5E20',
  GLO: '#AD1457', MOB: '#37474F', SJT: '#4E342E', VML: '#00677F', metrorec: '#C62828',
};
const FALLBACK_COLOR = '#4527A0';

/** Nome para mostrar de uma parada: o do GTFS ou "Parada 010001". */
export const stopLabel = (id, paradas) => (paradas[id] && paradas[id][2]) || `Parada ${id}`;
export const stopHasName = (id, paradas) => !!(paradas[id] && paradas[id][2]);

const lastSegment = (name) => name.split(' / ').pop();

export function buildBuses(linhas, paradas) {
  return linhas.map((raw) => {
    // dados do feed são validados aqui: uma janela de horário inválida é descartada, sem derrubar o app
    const l = { ...raw, sentidos: cleanSentidos(raw.sentidos) };
    const named = [];
    const seen = new Set();
    l.sentidos.forEach((s) => s.paradas.forEach((id) => {
      // destino e busca de linhas usam o nome original do GTFS (lugares conhecidos); o nome novo só entra na busca
      const n = stopOriginal(id, paradas);
      const novo = paradas[id] && paradas[id][2];
      [n, novo].forEach((x) => { if (x && !seen.has(x)) { seen.add(x); named.push(x); } });
    }));
    const first = l.sentidos[0];
    const lastId = first && first.paradas[first.paradas.length - 1];
    const direction = (lastId && stopOriginal(lastId, paradas)) || lastSegment(l.nome);
    const seated = Math.floor(hash01(l.id, 'seated') * 40);
    const standing = Math.min(70 - seated, Math.floor(hash01(l.id, 'standing') * 32));
    return {
      line: l.id,
      name: l.nome,
      direction,
      company: l.empresa,
      type: l.tipo,
      // Defesa em tempo de execução: o GTFS pode estar desatualizado ou adulterado.
      url: officialGranderecifeUrl(l.url),
      color: LINE_COLORS[l.empresa] || FALLBACK_COLOR,
      seated,
      standing,
      via: named,
      sentidos: l.sentidos,
      hasSchedule: hasSchedule(l.sentidos),
      // texto da busca: número, nome e paradas com nome do itinerário (normalizado uma vez só)
      haystack: [l.id, l.nome, direction, ...named].map(normalize).join('\n'),
    };
  });
}
