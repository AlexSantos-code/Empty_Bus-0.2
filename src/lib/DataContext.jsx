import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { BUSES } from '../data/buses.js';
import * as Auth from './auth.js';
import { RIDE_MAX_MS, statusFor, validRide } from './occupancy.js';
import { normalize } from './text.js';

/**
 * Dados das linhas de ônibus de quem está logado: favoritos, viagem atual, tempo de espera
 * simulado e o estado das buscas/filtro. O App recria este provedor quando o usuário muda (key = id),
 * então nada de uma conta vaza para a seguinte.
 */
const FAV_KEY = 'painel:linhas-favoritas';
const RIDE_KEY = 'painel:relatos'; // a viagem atual do usuário (a chave é a mesma dos antigos relatos de lotação)
const TICK_MS = 60_000;

export const STATUS_CLASS = { Cheio: 'full', Moderado: 'mid', Vazio: 'empty' };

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
  // Viagem atual do usuário: { line, posture: 'seated' | 'standing', at }. Dados no formato antigo (votos) são ignorados.
  const [ride, setRide] = useState(() => validRide(Auth.readUserData(RIDE_KEY, null)));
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
      // uma viagem esquecida termina sozinha
      setRide((r) => {
        if (r && Date.now() - r.at > RIDE_MAX_MS) {
          Auth.writeUserData(RIDE_KEY, null);
          return null;
        }
        return r;
      });
    }, TICK_MS);
    return () => clearInterval(id);
  }, []);

  // Pessoas a bordo: o número da linha + o próprio usuário, se ele disse que está nela
  const buses = useMemo(
    () =>
      BUSES.map((b) => {
        const mine = ride && ride.line === b.line ? ride.posture : null;
        const seated = b.seated + (mine === 'seated' ? 1 : 0);
        const standing = b.standing + (mine === 'standing' ? 1 : 0);
        const people = seated + standing;
        return { ...b, minutes: minutes[b.line], seated, standing, people, status: statusFor(people) };
      }),
    [minutes, ride]
  );

  const toggleFavorite = useCallback((line) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      next.has(line) ? next.delete(line) : next.add(line);
      Auth.writeUserData(FAV_KEY, [...next]);
      return next;
    });
  }, []);

  /** "Entrei no ônibus": registra a linha e se o usuário está sentado ou em pé (trocar de linha encerra a anterior). */
  const boardBus = useCallback((line, posture) => {
    const next = { line, posture, at: Date.now() };
    Auth.writeUserData(RIDE_KEY, next);
    setRide(next);
  }, []);

  /** "Desembarquei": encerra a viagem. */
  const leaveBus = useCallback(() => {
    Auth.writeUserData(RIDE_KEY, null);
    setRide(null);
  }, []);

  const value = useMemo(
    () => ({ buses, favorites, ride, boardBus, leaveBus, toggleFavorite, qHome, setQHome, qLines, setQLines, filter, setFilter }),
    [buses, favorites, ride, boardBus, leaveBus, toggleFavorite, qHome, qLines, filter]
  );
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}
