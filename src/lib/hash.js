/** Hash estável (0..1) de um texto: o mesmo id dá sempre o mesmo número simulado. */
export function hash01(text, salt = '') {
  let h = 2166136261;
  const s = `${salt}|${text}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10007) / 10007;
}
