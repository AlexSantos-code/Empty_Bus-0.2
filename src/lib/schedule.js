import { hash01 } from './lines.js';

/**
 * Horários reais do GTFS (primeira e última viagem por tipo de dia) e a espera estimada a partir deles.
 * O feed não tem previsão em tempo real, então a espera é uma ESTIMATIVA: dentro do horário de serviço, a linha passa
 * a cada "intervalo médio" ((última - primeira) / (viagens - 1)), com uma fase fixa por linha (hash) para as linhas
 * não passarem todas juntas. Fora do horário de serviço, não há espera: mostra quando volta a circular.
 */
export const DAY_LABEL = { util: 'Dias úteis', sab: 'Sábado', dom: 'Domingo e feriados' };
const DAY_ORDER = ['util', 'sab', 'dom'];

/** Tipo de dia de uma data (feriados não são tratados: o feed tem calendar_dates, mas o app usa só o dia da semana). */
export const dayType = (date) => {
  const d = date.getDay();
  return d === 0 ? 'dom' : d === 6 ? 'sab' : 'util';
};

/** "05:20" ou "24:10" -> minutos desde a meia-noite (pode passar de 1440). */
export const toMin = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** Texto para mostrar: "24:10" vira "00:10". */
export const showTime = (hhmm) => {
  const t = toMin(hhmm);
  return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

const nowMin = (date) => date.getHours() * 60 + date.getMinutes();
const prevDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1, 12);

/** Quadro de horários de um sentido para mostrar na tela: [{ dia, de, ate, n }] na ordem útil, sáb, dom. */
export const scheduleRows = (sentido) =>
  DAY_ORDER.filter((d) => sentido.horarios && sentido.horarios[d]).map((d) => ({ dia: d, ...sentido.horarios[d] }));

/**
 * Espera estimada de uma linha agora.
 * Retorna { minutes } (0 = chegando) quando está em serviço, ou { minutes: null, returnsAt: 'HH:MM' | null } quando não está.
 */
export function estimateWait(bus, date) {
  const today = dayType(date);
  const yesterday = dayType(prevDay(date));
  const now = nowMin(date);
  let best = null;
  let nextStart = null;
  for (const s of bus.sentidos) {
    const h = s.horarios || {};
    // viagens de ontem que passaram da meia-noite (ex.: última saída 24:10) contam como "hoje 00:10"
    const windows = [
      [h[yesterday], now + 1440],
      [h[today], now],
    ];
    for (const [w, t] of windows) {
      if (!w) continue;
      const de = toMin(w.de);
      const ate = toMin(w.ate);
      if (t >= de && t <= ate) {
        const gap = w.n > 1 ? (ate - de) / (w.n - 1) : 0;
        let wait = 0;
        if (gap > 0) {
          const phase = hash01(bus.line, `fase${s.sentido}`) * gap;
          const k = Math.ceil((t - de - phase) / gap);
          const next = de + phase + k * gap;
          // a última saída do dia é a do horário final: até ela sair, a linha ainda está em serviço
          wait = Math.max(0, Math.round(Math.min(next, ate) - t));
        }
        if (wait !== null && (best === null || wait < best)) best = wait;
      }
    }
    const start = h[today] && toMin(h[today].de);
    if (start !== undefined && start > now && (nextStart === null || start < nextStart)) nextStart = start;
  }
  if (best !== null) return { minutes: best, returnsAt: null };
  if (nextStart !== null) return { minutes: null, returnsAt: showTime(`${Math.floor(nextStart / 60)}:${nextStart % 60}`) };
  // já passou da última viagem de hoje: volta amanhã na primeira do dia seguinte
  const tomorrow = dayType(new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1, 12));
  const firsts = bus.sentidos.map((s) => s.horarios && s.horarios[tomorrow] && toMin(s.horarios[tomorrow].de)).filter((x) => x != null);
  return { minutes: null, returnsAt: firsts.length ? showTime(`${Math.floor(Math.min(...firsts) / 60)}:${Math.min(...firsts) % 60}`) : null };
}
