import resumo from '../data/gtfs/resumo.json';
import { hash01 } from './hash.js';

/**
 * Horários reais do GTFS e a espera estimada a partir deles.
 *
 * - Todo cálculo de data e hora usa o fuso de Recife (America/Recife), não o do aparelho.
 * - O feed só traz a primeira e a última saída (e o nº de viagens) por tipo de dia e sentido. A espera é uma ESTIMATIVA:
 *   dentro do serviço, a linha passa a cada "intervalo médio" ((última - primeira) / (viagens - 1)), com uma fase fixa por
 *   linha (hash) para as linhas não passarem todas juntas. Intervalos longos (> 30 min) não viram contagem exata.
 * - Feriados: as datas com exceção no feed (calendar_dates) têm horário especial (resumo.calendario + sentido.especiais).
 *   Datas que o feed não informa usam o horário do dia da semana.
 * - Dados inválidos são descartados na entrada (cleanSentidos), sem derrubar o app.
 */
export const DAY_LABEL = { util: 'Dias úteis', sab: 'Sábado', dom: 'Domingo e feriados' };
export const DAY_ORDER = ['util', 'sab', 'dom'];
export const MAX_RELIABLE_GAP = 30; // acima disso (min entre saídas) a espera não é mostrada como contagem
const STALE_AFTER_DAYS = 60; // dados gerados há mais que isso ganham aviso de possível desatualização
const TZ = 'America/Recife';

const fmtParts = new Intl.DateTimeFormat('en-US', {
  timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
});

/** Data e hora em Recife: { y, m, d, min (minutos desde 00:00) }. */
export function recife(date) {
  const p = Object.fromEntries(fmtParts.formatToParts(date).map((x) => [x.type, x.value]));
  return { y: +p.year, m: +p.month, d: +p.day, min: +p.hour * 60 + +p.minute };
}
const shift = ({ y, m, d }, n) => {
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
};
const keyOf = ({ y, m, d }) => `${y}${String(m).padStart(2, '0')}${String(d).padStart(2, '0')}`;
const typeOf = ({ y, m, d }) => {
  const w = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = domingo
  return w === 0 ? 'dom' : w === 6 ? 'sab' : 'util';
};

/** Informações de um dia: chave AAAAMMDD, tipo (util/sab/dom) e grupo de horário especial (feriado), se o feed tiver. */
export function dayInfo(ymd) {
  const key = keyOf(ymd);
  return { key, type: typeOf(ymd), group: (resumo.calendario && resumo.calendario[key]) || null };
}
/** Dia de Recife de uma data do aparelho, com o de ontem e o de amanhã. */
export function days(date) {
  const r = recife(date);
  return { now: r.min, today: dayInfo(r), yesterday: dayInfo(shift(r, -1)), tomorrow: dayInfo(shift(r, 1)) };
}
/** Tipo de dia (util/sab/dom) de uma data, no fuso de Recife. */
export const dayType = (date) => days(date).today.type;

/** "05:20" ou "24:10" -> minutos desde a meia-noite (pode passar de 1440). */
export const toMin = (hhmm) => {
  const [h, m] = String(hhmm).split(':').map(Number);
  return h * 60 + m;
};
const fromMin = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
/** Texto para mostrar: "24:10" vira "00:10". */
export const showTime = (hhmm) => fromMin(toMin(hhmm) % 1440);

// ---------- validação dos dados do feed ----------
const TIME_RE = /^\d{1,2}:[0-5]\d$/;
/** Janela { n, de, ate } válida ou null (n inteiro >= 1, horários no formato HH:MM e de <= ate). */
export function cleanWindow(w) {
  if (!w || typeof w !== 'object') return null;
  const n = Number(w.n);
  if (!Number.isInteger(n) || n < 1 || typeof w.de !== 'string' || typeof w.ate !== 'string' || !TIME_RE.test(w.de) || !TIME_RE.test(w.ate)) return null;
  let ate = w.ate;
  if (toMin(w.de) > toMin(ate)) return null;
  if (n === 1) ate = w.de; // uma só viagem: não existe "janela"
  return { n, de: w.de, ate };
}
const cleanMap = (obj, keys) => {
  const out = {};
  if (!obj || typeof obj !== 'object') return out;
  for (const k of keys || Object.keys(obj)) {
    const w = cleanWindow(obj[k]);
    if (w) out[k] = w;
  }
  return out;
};
/** Sentidos válidos de uma linha, com horários limpos (o que não presta é descartado). */
export function cleanSentidos(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((s) => s && typeof s === 'object')
    .map((s) => ({
      ...s,
      sentido: Number(s.sentido) === 1 ? 1 : 0,
      paradas: Array.isArray(s.paradas) ? s.paradas : [],
      horarios: cleanMap(s.horarios, DAY_ORDER),
      especiais: cleanMap(s.especiais),
    }));
}
export const hasSchedule = (sentidos) => sentidos.some((s) => Object.keys(s.horarios).length || Object.keys(s.especiais).length);

/** Janela de um sentido num dia: horário especial (feriado) se o feed tiver a data; senão o do tipo de dia. */
export const windowFor = (sentido, info) => (info.group ? sentido.especiais[info.group] || null : sentido.horarios[info.type] || null);

// ---------- espera estimada ----------
/**
 * Espera estimada de uma linha agora. Retorna:
 * - em serviço: { minutes, headway, reliable } (reliable = intervalo curto o bastante para mostrar uma contagem);
 * - fora do serviço: { minutes: null, returnsAt: 'HH:MM' | null, noServiceToday };
 * - linha sem nenhum horário no feed: { minutes: null, noSchedule: true }.
 */
export function estimateWait(bus, date) {
  if (!bus.hasSchedule) return { minutes: null, returnsAt: null, noSchedule: true, reliable: false };
  const { now, today, yesterday, tomorrow } = days(date);
  let best = null;
  let anyToday = false;
  let nextStart = null;
  for (const s of bus.sentidos) {
    const wt = windowFor(s, today);
    if (wt) anyToday = true;
    // viagens de ontem que passaram da meia-noite (ex.: última saída 24:10) contam como "hoje 00:10"
    for (const [w, t] of [[windowFor(s, yesterday), now + 1440], [wt, now]]) {
      if (!w) continue;
      const de = toMin(w.de);
      const ate = toMin(w.ate);
      if (t < de || t > ate) continue;
      const gap = w.n > 1 ? (ate - de) / (w.n - 1) : 0;
      let wait = 0;
      if (gap > 0) {
        const phase = hash01(bus.line, `fase${s.sentido}`) * gap;
        const next = de + phase + Math.ceil((t - de - phase) / gap) * gap;
        wait = Math.max(0, Math.round(Math.min(next, ate) - t)); // a última saída do dia é a do horário final
      }
      if (best === null || wait < best.minutes) best = { minutes: wait, headway: gap, reliable: gap <= MAX_RELIABLE_GAP };
    }
    if (wt && toMin(wt.de) > now && (nextStart === null || toMin(wt.de) < nextStart)) nextStart = toMin(wt.de);
  }
  if (best) return { ...best, returnsAt: null };
  if (nextStart !== null) return { minutes: null, returnsAt: fromMin(nextStart % 1440), noServiceToday: false };
  // já passou da última saída de hoje (ou não há serviço hoje): volta na primeira de amanhã
  const firsts = bus.sentidos.map((s) => windowFor(s, tomorrow)).filter(Boolean).map((w) => toMin(w.de));
  return { minutes: null, returnsAt: firsts.length ? fromMin(Math.min(...firsts) % 1440) : null, noServiceToday: !anyToday };
}

// ---------- feed desatualizado ----------
const fmtKey = (k) => `${k.slice(6)}/${k.slice(4, 6)}/${k.slice(0, 4)}`;
export const feedInfo = { geradoEm: fmtKey(resumo.gerado_em || resumo.feed_inicio), validoAte: fmtKey(resumo.feed_fim), versao: resumo.feed_versao };
/** { stale: true, motivo } quando o feed venceu ou os dados são antigos demais; senão null. */
export function staleInfo(date) {
  const key = keyOf(recife(date));
  if (resumo.feed_fim && key > resumo.feed_fim) return { stale: true, motivo: `o feed oficial venceu em ${fmtKey(resumo.feed_fim)}` };
  const g = resumo.gerado_em;
  if (g) {
    const dias = Math.round((Date.UTC(+key.slice(0, 4), +key.slice(4, 6) - 1, +key.slice(6)) - Date.UTC(+g.slice(0, 4), +g.slice(4, 6) - 1, +g.slice(6))) / 864e5);
    if (dias > STALE_AFTER_DAYS) return { stale: true, motivo: `os dados foram gerados há ${dias} dias (${fmtKey(g)})` };
  }
  return null;
}
