import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as Auth from './auth.js';
import { useGtfs } from './gtfs.js';
import { buildBuses } from './lines.js';
import { RIDE_MAX_MS, statusFor, validRide } from './occupancy.js';
import { normalize } from './text.js';

const NEEDS = ['linhas', 'paradas'];

/**
 * Dados das linhas de ônibus de quem está logado: linhas reais do GTFS (carregadas sob demanda), favoritos,
 * viagem atual, lotação e tempo de espera simulados e o estado das buscas. O App recria este provedor quando o usuário muda (key = id),
 * então nada de uma conta vaza para a seguinte.
 */
const FAV_KEY = 'painel:linhas-favoritas';
const RIDE_KEY = 'painel:relatos'; // a viagem atual do usuário (a chave é a mesma dos antigos relatos de lotação)
const TICK_MS = 60_000;

export const STATUS_CLASS = { Cheio: 'full', Moderado: 'mid', Vazio: 'empty' };

/** Texto da busca: número, nome, direção e as paradas com nome do itinerário (para achar por destino ou região). */
export function matches(bus, q) {
  const n = normalize(q);
  return !n || bus.haystack.includes(n);
}

/** Espera simulada (minutos): cada linha tem um ponto de partida próprio e a contagem anda 1 por minuto. */
const CYCLE = 29;
const waitFor = (bus, tick) => (((bus.minutes0 - tick) % CYCLE) + CYCLE) % CYCLE;

const DataContext = createContext(null);
export const useData = () => useContext(DataContext);

export function DataProvider({ children }) {
  const { data, status, retry } = useGtfs(NEEDS);
  const [tick, setTick] = useState(0);
  const [favorites, setFavorites] = useState(() => {
    const saved = Auth.readUserData(FAV_KEY, []);
    return new Set(Array.isArray(saved) ? saved.map(String) : []);
  });
  // Viagem atual do usuário: { line, posture: 'seated' | 'standing', at }. Dados no formato antigo (votos) são ignorados.
  const [ride, setRide] = useState(() => validRide(Auth.readUserData(RIDE_KEY, null)));
  const [qHome, setQHome] = useState('');
  const [qLines, setQLines] = useState('');

  // Contagem regressiva simulada (a cada minuto)
  useEffect(() => {
    const id = setInterval(() => {
      setTick((t) => t + 1);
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
  const base = useMemo(() => (status === 'ready' ? buildBuses(data.linhas, data.paradas) : []), [status, data]);
  const buses = useMemo(
    () =>
      base.map((b) => {
        const mine = ride && ride.line === b.line ? ride.posture : null;
        const seated = b.seated + (mine === 'seated' ? 1 : 0);
        const standing = b.standing + (mine === 'standing' ? 1 : 0);
        const people = seated + standing;
        return { ...b, minutes: waitFor(b, tick), seated, standing, people, status: statusFor(people) };
      }),
    [base, tick, ride]
  );

  // Favoritos e viagem de linhas que não existem mais no feed (ex.: dados antigos do protótipo) são ignorados
  const validLines = useMemo(() => new Set(base.map((b) => b.line)), [base]);
  const liveFavorites = useMemo(() => (status === 'ready' ? new Set([...favorites].filter((l) => validLines.has(l))) : favorites), [favorites, validLines, status]);
  const liveRide = status === 'ready' && ride && !validLines.has(ride.line) ? null : ride;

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
    () => ({
      buses, status, retry, paradas: data.paradas || null, favorites: liveFavorites, ride: liveRide,
      boardBus, leaveBus, toggleFavorite, qHome, setQHome, qLines, setQLines,
    }),
    [buses, status, retry, data, liveFavorites, liveRide, boardBus, leaveBus, toggleFavorite, qHome, qLines]
  );
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}
