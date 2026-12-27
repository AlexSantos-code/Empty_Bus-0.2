/**
 * Nomes novos das paradas: "Av. Conselheiro Aguiar, sentido Norte (nº 12)".
 *
 * O arquivo src/data/gtfs/paradas_nomes.json é gerado por scripts/nomear_paradas.py (nome da rua no OpenStreetMap,
 * sentido em que as linhas passam e número na ordem do percurso). Se o arquivo não existir ou vier inválido, o app
 * continua com os nomes do GTFS. O nome original NUNCA é apagado: fica no 5º item da parada ([4]) e não aparece na tela;
 * só serve para o destino das linhas e para a busca de linhas por região (ver stopOriginal).
 *
 * parada = [lat, lng, nome para mostrar, terminal, nome original]
 */
export function composeStopName([rua, sentido, n]) {
  const base = sentido ? `${rua}, sentido ${sentido}` : rua;
  return `${base} (nº ${n})`;
}

const okEntry = (v) => Array.isArray(v) && typeof v[0] === 'string' && v[0].trim() !== '' && v[0].length <= 120
  && typeof v[1] === 'string' && v[1].length <= 20 && Number.isInteger(v[2]) && v[2] > 0;

/** Junta paradas.json com paradas_nomes.json (opcional). Devolve um objeto novo; não altera o original. */
export function applyStopNames(paradas, nomes) {
  const entries = nomes && typeof nomes === 'object' && nomes.paradas && typeof nomes.paradas === 'object' ? nomes.paradas : null;
  const out = {};
  Object.keys(paradas).forEach((id) => {
    const p = paradas[id];
    const novo = entries && Object.prototype.hasOwnProperty.call(entries, id) && okEntry(entries[id]) ? composeStopName(entries[id]) : null;
    out[id] = [p[0], p[1], novo || p[2], p[3], p[2]];
  });
  return out;
}

/** Nome original do GTFS (oculto na tela): destino das linhas e busca. */
export const stopOriginal = (id, paradas) => {
  const p = paradas[id];
  return (p && (p[4] !== undefined ? p[4] : p[2])) || '';
};
