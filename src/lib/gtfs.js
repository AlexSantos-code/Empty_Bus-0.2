import { useEffect, useState } from 'react';

/**
 * Dados reais do Grande Recife (GTFS reduzido por scripts/reduzir_gtfs.py), carregados sob demanda:
 *  - linhas.json    400 linhas com itinerário (ids de paradas) e horários por tipo de dia
 *  - paradas.json   paradas dos itinerários: id -> [lat, lon, nome, terminal]
 *  - trajetos.json  traçado de cada itinerário (só o mapa precisa)
 *  - resumo.json    versão do feed, empresas
 * Cada arquivo vira um pedaço separado do build e só é baixado na primeira vez que uma tela precisa dele.
 */
const loaders = {
  linhas: () => import('../data/gtfs/linhas.json'),
  paradas: () => import('../data/gtfs/paradas.json'),
  trajetos: () => import('../data/gtfs/trajetos.json'),
  resumo: () => import('../data/gtfs/resumo.json'),
};
const cache = {};
const pending = {};

export function loadGtfs(name) {
  if (cache[name]) return Promise.resolve(cache[name]);
  if (!pending[name]) {
    pending[name] = loaders[name]()
      .then((m) => { cache[name] = m.default; return cache[name]; })
      .catch((err) => { delete pending[name]; throw err; });
  }
  return pending[name];
}

/** Já carregado? (para não piscar "carregando" ao voltar para uma tela) */
export const gtfsCached = (name) => cache[name] || null;

/**
 * Hook: carrega os arquivos pedidos. Devolve { data: {nome: conteúdo}, status: 'loading' | 'ready' | 'error', retry }.
 * `names` deve ser uma lista estável (constante fora do componente ou useMemo).
 */
export function useGtfs(names) {
  const key = names.join(',');
  const [state, setState] = useState(() => {
    const data = {};
    names.forEach((n) => { if (cache[n]) data[n] = cache[n]; });
    return { key, data, status: names.every((n) => cache[n]) ? 'ready' : 'loading' };
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    const list = key.split(',');
    if (list.every((n) => cache[n])) {
      setState({ key, data: Object.fromEntries(list.map((n) => [n, cache[n]])), status: 'ready' });
      return undefined;
    }
    setState((s) => ({ ...s, key, status: 'loading' }));
    Promise.all(list.map(loadGtfs))
      .then((vals) => { if (alive) setState({ key, data: Object.fromEntries(list.map((n, i) => [n, vals[i]])), status: 'ready' }); })
      .catch(() => { if (alive) setState((s) => ({ ...s, key, status: 'error' })); });
    return () => { alive = false; };
  }, [key, attempt]);

  return { data: state.data, status: state.key === key ? state.status : 'loading', retry: () => setAttempt((a) => a + 1) };
}
