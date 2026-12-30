/**
 * Data e hora no fuso de Recife (America/Recife), seja qual for o fuso do aparelho. Funções puras.
 */
const TZ = 'America/Recife';
const fmtParts = new Intl.DateTimeFormat('en-US', {
  timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
});
const pad = (n) => String(n).padStart(2, '0');

/** Data e hora em Recife: { y, m, d, min (minutos desde 00:00) }. */
export function recife(date) {
  const p = Object.fromEntries(fmtParts.formatToParts(date).map((x) => [x.type, x.value]));
  return { y: +p.year, m: +p.month, d: +p.day, min: +p.hour * 60 + +p.minute };
}

/** "AAAA-MM-DD" do dia em Recife (usado em nome de arquivo). */
export function isoDay(date) {
  const { y, m, d } = recife(date);
  return `${y}-${pad(m)}-${pad(d)}`;
}

/** "DD/MM/AAAA HH:MM" em Recife. */
export function dateTimeBR(date) {
  const { y, m, d, min } = recife(date);
  return `${pad(d)}/${pad(m)}/${y} ${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
}

/** Saudação pela hora de Recife: até 11:59 "Bom dia", até 17:59 "Boa tarde", depois "Boa noite". */
export function greeting(date) {
  const h = Math.floor(recife(date).min / 60);
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
}
