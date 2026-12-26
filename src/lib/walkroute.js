/**
 * Rota a pé pelas ruas (serviço público do OpenStreetMap Alemanha, perfil "foot", baseado em OSRM).
 * Só refina o trecho a pé que a tela mostra; se o serviço falhar, o planejador segue com a estimativa em linha reta.
 * Envia ao serviço apenas as duas coordenadas do trecho. Pedidos em fila (um por vez), com cache e limite de tempo.
 */
const ROUTER = 'https://routing.openstreetmap.de/routed-foot/route/v1/foot';
const TIMEOUT = 6000;
const GAP = 300; // ms entre pedidos
const cache = new Map();
let chain = Promise.resolve();

const key = (a, b) => `${a[0].toFixed(5)},${a[1].toFixed(5)};${b[0].toFixed(5)},${b[1].toFixed(5)}`;
const okPoint = (c) => Array.isArray(c) && c.length >= 2 && Number.isFinite(c[0]) && Number.isFinite(c[1]) && Math.abs(c[0]) <= 180 && Math.abs(c[1]) <= 90;

/** Interpreta a resposta; devolve { meters, coords:[[lat,lng]...] } ou null se algo estiver fora do esperado. */
export function parseWalk(data) {
  const r = data && data.code === 'Ok' && Array.isArray(data.routes) ? data.routes[0] : null;
  if (!r || !Number.isFinite(r.distance) || r.distance < 0 || r.distance > 50000) return null;
  const line = r.geometry && r.geometry.type === 'LineString' ? r.geometry.coordinates : null;
  if (!Array.isArray(line) || line.length < 2 || line.length > 5000 || !line.every(okPoint)) return null;
  return { meters: r.distance, coords: line.map((c) => [c[1], c[0]]) };
}

async function request(a, b) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT);
  try {
    const url = `${ROUTER}/${a[1].toFixed(6)},${a[0].toFixed(6)};${b[1].toFixed(6)},${b[0].toFixed(6)}?overview=full&geometries=geojson`;
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    return parseWalk(await res.json());
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Rota a pé de a para b ([lat,lng]); null se o serviço não respondeu. Nunca lança erro. */
export function walkRoute(a, b) {
  const k = key(a, b);
  if (cache.has(k)) return Promise.resolve(cache.get(k));
  const p = chain.then(async () => {
    if (cache.has(k)) return cache.get(k);
    const r = await request(a, b);
    if (r) cache.set(k, r);
    await new Promise((res) => setTimeout(res, GAP));
    return r;
  });
  chain = p.catch(() => null);
  return p;
}
