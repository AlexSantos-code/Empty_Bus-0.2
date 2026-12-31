/**
 * Nome legível das linhas cujo código no feed é técnico (metrô e VLT). O código continua sendo o identificador
 * (endereço da tela, favoritos e viagem na conta); só o texto mostrado muda.
 */
const LABELS = {
  METRO_CENTRO1: 'Metrô Centro 1',
  METRO_CENTRO2: 'Metrô Centro 2',
  METRO_SUL: 'Metrô Sul',
  VLT_CABO: 'VLT Cabo',
  VLT_CURADO: 'VLT Curado',
};

/** Texto curto, para selos e listas: "201" ou "Metrô Sul". */
export const lineLabel = (id) => LABELS[id] || String(id).replace(/_/g, ' ');

/** Título: "Linha 201" ou "Metrô Sul" (sem "Linha" para trem). */
export const lineTitle = (id) => (/^\d/.test(id) ? `Linha ${id}` : lineLabel(id));
