import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { BUSES } from '../data/buses.js';
import * as Auth from './auth.js';
import { estimatePeople, statusFor } from './occupancy.js';
import { normalize } from './text.js';

/**
 * Dados das linhas de ônibus de quem está logado: favoritos, relatos de lotação (votos), tempo de espera
 * simulado e o estado das buscas/filtro. O App recria este provedor quando o usuário muda (key = id),
 * então nada de uma conta vaza para a seguinte.
 */
const FAV_KEY = 'painel:linhas-favoritas';
const VOTES_KEY = 'painel:relatos';
const TICK_MS = 60_000;

export const STATUS_CLASS = { Cheio: 'full', Moderado: 'mid', Vazio: 'empty' };

/** Relatos de lotação da linha, incluindo o voto do usuário. */
export function countsFor(bus, votes) {
  const c = { ...bus.counts };
  if (votes[bus.line] in c) c[votes[bus.line]] += 1;
  return c;
}

/** Texto da busca: número, nome, direção e os pontos do itinerário (para achar por destino ou região). */
export function matches(bus, q) {
  const n = normalize(q);
  return !n || [bus.line, bus.name, bus.direction, ...(bus.via || [])].some((v) => normalize(v).includes(n));
}

const DataContext = createContext(null);
export const useData = () => useContext(DataContext);

export function DataProvider({ children }) {
  const [minutes, setMinutes] = useState(() => Object.fromEntries(BUSES.map((b) => [b.line, b.minutes])));
  const [favorites, setFavorites] = useState(() => {
    const saved = Auth.readUserData(FAV_KEY, []);
    return new Set(Array.isArray(saved) ? saved.map(String) : []);
  });
  const [votes, setVotes] = useState(() => {
    const saved = Auth.readUserData(VOTES_KEY, {});
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  });
  const [qHome, setQHome] = useState('');
  const [qLines, setQLines] = useState('');
  const [filter, setFilter] = useState('all');

  // Contagem regressiva simulada (a cada minuto)
  useEffect(() => {
    const id = setInterval(() => {
      setMinutes((prev) => {
        const next = {};
        Object.keys(prev).forEach((line) => {
          const m = prev[line] - 1;
          next[line] = m < 0 ? 15 + Math.floor(Math.random() * 15) : m;
        });
        return next;
      });
    }, TICK_MS);
    return () => clearInterval(id);
  }, []);

  const buses = useMemo(
    () =>
      BUSES.map((b) => {
        const c = countsFor(b, votes);
        const people = estimatePeople(b, votes[b.line]);
        return { ...b, minutes: minutes[b.line], people, status: statusFor(people), reports: c.empty + c.mid + c.full };
      }),
    [minutes, votes]
  );

  const toggleFavorite = useCallback((line) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      next.has(line) ? next.delete(line) : next.add(line);
      Auth.writeUserData(FAV_KEY, [...next]);
      return next;
    });
  }, []);

  /** Marca o relato do usuário; tocar de novo na mesma opção desfaz. */
  const toggleVote = useCallback((line, key) => {
    setVotes((prev) => {
      const next = { ...prev };
      if (next[line] === key) delete next[line];
      else next[line] = key;
      Auth.writeUserData(VOTES_KEY, next);
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ buses, favorites, votes, toggleFavorite, toggleVote, qHome, setQHome, qLines, setQLines, filter, setFilter }),
    [buses, favorites, votes, toggleFavorite, toggleVote, qHome, qLines, filter]
  );
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}
