import { normalize } from './text.js';

/**
 * Busca de endereços (Nominatim / OpenStreetMap), usada pelo mapa e pelo planejador, só na região do Grande Recife.
 * Política de uso do serviço público: no máximo 1 pedido por segundo, sem autocompletar, sem repetir buscas iguais.
 * Por isso: só quando a pessoa aperta Buscar/Enter, intervalo mínimo entre pedidos e cache em memória.
 * Devolve sempre { ok:true, results } ou { ok:false, kind } e nunca lança erro.
 */
const GEOCODER = 'https://nominatim.openstreetmap.org/search';
const VIEWBOX = '-35.15,-7.90,-34.80,-8.30';
const LIMIT = 5;
const MIN_INTERVAL = 1100;
const TIMEOUT = 8000;
export const GEO_MESSAGES = {
  network: 'Sem conexão para buscar o endereço. Tente novamente.',
  timeout: 'A busca de endereço demorou demais. Tente novamente.',
  rate: 'Muitas buscas seguidas. Aguarde alguns segundos e tente de novo.',
  http: 'O serviço de busca de endereços está indisponível no momento.',
};

const cache = new Map();
let lastCall = 0;

export function parseGeoResults(data) {
  if (!Array.isArray(data)) return [];
  const out = [];
  data.forEach((item) => {
    const lat = parseFloat(item?.lat);
    const lng = parseFloat(item?.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return;
    const full = String(item.display_name || '').trim();
    if (!full) return;
    const parts = full.split(',').map((p) => p.trim()).filter(Boolean);
    out.push({ lat, lng, label: parts.slice(0, 2).join(', ').slice(0, 120), detail: parts.slice(2, 5).join(', ').slice(0, 140) });
  });
  return out;
}

// Um pedido por vez respeita o intervalo, venha do mapa ou do planejador. `isStale` desiste sem pedir nada
// quando a tela já não quer a resposta; `signal` cancela um pedido em andamento.
export async function geocodeAddress(query, { signal, isStale } = {}) {
  const key = normalize(query);
  if (cache.has(key)) return { ok: true, results: cache.get(key) };
  // confere de novo depois de esperar: outra busca pode ter usado a vez nesse meio-tempo
  for (let wait = lastCall + MIN_INTERVAL - Date.now(); wait > 0; wait = lastCall + MIN_INTERVAL - Date.now()) {
    await new Promise((r) => setTimeout(r, wait));
  }
  if (signal?.aborted || isStale?.()) return { ok: false, kind: 'stale' };
  lastCall = Date.now();
  const ctrl = new AbortController();
  const cancel = () => ctrl.abort();
  signal?.addEventListener('abort', cancel);
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; ctrl.abort(); }, TIMEOUT);
  const qs = new URLSearchParams({ format: 'jsonv2', q: query, limit: String(LIMIT), countrycodes: 'br', 'accept-language': 'pt-BR', viewbox: VIEWBOX, bounded: '1' });
  try {
    const res = await fetch(`${GEOCODER}?${qs}`, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (res.status === 429) return { ok: false, kind: 'rate' };
    if (!res.ok) return { ok: false, kind: 'http' };
    const results = parseGeoResults(await res.json());
    cache.set(key, results);
    return { ok: true, results };
  } catch (err) {
    return { ok: false, kind: err && err.name === 'AbortError' && timedOut ? 'timeout' : 'network' };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}
