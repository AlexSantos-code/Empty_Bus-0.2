const OFFICIAL_HOST = 'virtual.granderecife.pe.gov.br';

/**
 * Retorna uma URL canônica somente quando o destino é HTTPS e pertence
 * exatamente ao host oficial do Grande Recife. Qualquer entrada inválida vira null.
 */
export function officialGranderecifeUrl(value) {
  if (typeof value !== 'string' || !value || value !== value.trim()) return null;
  if (/[\u0000-\u0020\u007f]/.test(value)) return null;
  const authority = value.match(/^[a-z][a-z\d+.-]*:\/\/([^/?#]*)/i)?.[1];
  if (!authority || authority.includes('@')) return null;

  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return null;
    if (url.hostname.toLowerCase() !== OFFICIAL_HOST) return null;
    if (url.username || url.password) return null;
    if (url.port && url.port !== '443') return null;
    return url.href;
  } catch {
    return null;
  }
}
