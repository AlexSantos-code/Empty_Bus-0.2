/** Minúsculas e sem acento, para comparar buscas. */
export const normalize = (s) =>
  String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
