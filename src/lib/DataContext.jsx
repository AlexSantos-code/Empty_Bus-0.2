import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import * as Auth from './auth.js';
import { useAuth } from './AuthContext.jsx';
import * as Cloud from './cloud.js';
import { makeQueue, syncSet } from './favSync.js';
import { useGtfs } from './gtfs.js';
import { buildBuses } from './lines.js';
import { RIDE_MAX_MS, statusFor, validRide } from './occupancy.js';
import { estimateWait } from './schedule.js';
import { normalize } from './text.js';
import { useToast } from './ToastContext.jsx';

const NEEDS = ['linhas', 'paradas'];

/**
 * Dados das linhas de ônibus de quem está logado: linhas reais do GTFS (carregadas sob demanda), favoritos,
 * viagem atual, lotação simulada, espera estimada pelo horário do feed e o estado das buscas. O App recria este provedor quando o usuário muda (key = id),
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

/** Um erro no cálculo de uma linha não pode derrubar as outras. */
const safeWait = (bus, now) => {
  try {
    return estimateWait(bus, now);
  } catch {
    return { minutes: null, returnsAt: null, noSchedule: true, reliable: false };
  }
};

const DataContext = createContext(null);
export const useData = () => useContext(DataContext);

export function DataProvider({ children }) {
  const { data, status, retry } = useGtfs(NEEDS);
  const { user } = useAuth();
  const { showToast } = useToast();
  const [now, setNow] = useState(() => new Date());
  const [favorites, setFavorites] = useState(() => {
    const saved = Auth.readUserData(FAV_KEY, []);
    return new Set(Array.isArray(saved) ? saved.map(String) : []);
  });
  // Viagem atual do usuário: { line, posture: 'seated' | 'standing', at }. Dados no formato antigo (votos) são ignorados.
  const [ride, setRide] = useState(() => validRide(Auth.readUserData(RIDE_KEY, null)));
  const favRef = useRef(favorites);
  favRef.current = favorites;
  const rideRef = useRef(ride);
  rideRef.current = ride;
  const favQueue = useRef(makeQueue());
  const rideQueue = useRef(makeQueue());
  const favSynced = useRef(false); // a primeira leitura da conta já chegou?
  const favDirty = useRef(new Map()); // favoritos mexidos antes disso: linha -> desejado
  const rideTouched = useRef(false); // o usuário embarcou/desembarcou antes de a viagem da conta chegar?
  const [qHome, setQHome] = useState('');
  const [qLines, setQLines] = useState('');

  // Dados da conta: o servidor é a fonte da verdade; o armazenamento local abre a tela rápido e vale sem rede.
  useEffect(() => {
    if (!Cloud.CLOUD) return undefined;
    let alive = true;
    syncSet({ kind: 'lines', userId: user.id, base: FAV_KEY }).then((set) => {
      if (!alive) return;
      if (set) {
        favDirty.current.forEach((want, line) => (want ? set.add(line) : set.delete(line)));
        Auth.writeUserData(FAV_KEY, [...set]);
        setFavorites(new Set(set));
        favSynced.current = true;
      }
      favDirty.current.clear();
    });
    Cloud.getRide().then((r) => {
      if (!alive || !r.ok || rideTouched.current) return;
      const server = validRide(r.data);
      Auth.writeUserData(RIDE_KEY, server);
      setRide(server);
    });
    return () => { alive = false; };
  }, [user.id]);

  // Espera estimada pelo horário real (atualiza a cada minuto)
  useEffect(() => {
    const id = setInterval(() => {
      setNow(new Date());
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
        const wait = safeWait(b, now);
        // ordem nas listas: espera confiável, depois intervalo longo, por último fora do serviço
        const order = wait.minutes === null ? Infinity : wait.reliable ? wait.minutes : 1000 + wait.minutes;
        return { ...b, ...wait, order, seated, standing, people, status: statusFor(people) };
      }),
    [base, now, ride]
  );

  // Favoritos e viagem de linhas que não existem mais no feed (ex.: dados antigos do protótipo) são ignorados
  const validLines = useMemo(() => new Set(base.map((b) => b.line)), [base]);
  const liveFavorites = useMemo(() => (status === 'ready' ? new Set([...favorites].filter((l) => validLines.has(l))) : favorites), [favorites, validLines, status]);
  const liveRide = status === 'ready' && ride && !validLines.has(ride.line) ? null : ride;

  const saveError = useCallback(
    () => showToast('Não foi possível salvar. Verifique a conexão e tente de novo.'),
    [showToast]
  );

  const toggleFavorite = useCallback((line) => {
    const had = favRef.current.has(line);
    const want = !had;
    const apply = (value) => {
      const next = new Set(favRef.current);
      value ? next.add(line) : next.delete(line);
      favRef.current = next;
      Auth.writeUserData(FAV_KEY, [...next]);
      setFavorites(next);
    };
    apply(want);
    if (!favSynced.current) favDirty.current.set(line, want);
    if (!Cloud.CLOUD) return;
    favQueue.current(() => (want ? Cloud.addToSet('lines', user.id, [line]) : Cloud.removeFromSet('lines', user.id, line))).then((r) => {
      if (r.ok) return;
      favDirty.current.delete(line);
      apply(had); // não salvou: desfaz para a tela não mentir
      saveError();
    });
  }, [user.id, saveError]);

  /** "Entrei no ônibus": registra a linha e se o usuário está sentado ou em pé (trocar de linha encerra a anterior). */
  const boardBus = useCallback((line, posture) => {
    const prev = rideRef.current;
    const sameLine = !!prev && prev.line === line;
    const next = { line, posture, at: sameLine ? prev.at : Date.now() };
    const show = (r) => { rideRef.current = r; Auth.writeUserData(RIDE_KEY, r); setRide(r); };
    rideTouched.current = true;
    show(next);
    if (!Cloud.CLOUD) return;
    rideQueue.current(async () => {
      let r = sameLine ? await Cloud.changePosture(posture) : await Cloud.boardRide(line, posture);
      // a viagem da conta já tinha vencido: começa uma nova
      if (!r.ok && sameLine && r.error?.code === 'P0002') r = await Cloud.boardRide(line, posture);
      return r;
    }).then((r) => {
      if (!r.ok) { show(prev); saveError(); return; }
      if (r.data && rideRef.current?.line === line) show({ ...rideRef.current, at: r.data.at }); // hora do servidor
    });
  }, [saveError]);

  /** "Desembarquei": encerra a viagem. */
  const leaveBus = useCallback(() => {
    const prev = rideRef.current;
    const show = (r) => { rideRef.current = r; Auth.writeUserData(RIDE_KEY, r); setRide(r); };
    rideTouched.current = true;
    show(null);
    if (!Cloud.CLOUD) return;
    rideQueue.current(() => Cloud.leaveRide(user.id)).then((r) => {
      if (!r.ok) { show(prev); saveError(); }
    });
  }, [user.id, saveError]);

  const value = useMemo(
    () => ({
      buses, status, retry, paradas: data.paradas || null, favorites: liveFavorites, ride: liveRide,
      boardBus, leaveBus, toggleFavorite, qHome, setQHome, qLines, setQLines,
    }),
    [buses, status, retry, data, liveFavorites, liveRide, boardBus, leaveBus, toggleFavorite, qHome, qLines]
  );
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}
