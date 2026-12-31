import { lineLabel, lineTitle } from '../lib/lineLabel.js';
import { STATUS_CLASS, useData } from '../lib/DataContext.jsx';

/** Espera para mostrar: "Chegando", "7 min", "a cada ~45 min" (intervalo longo), "Volta 04:15", "Sem serviço hoje" ou "Sem horário". */
export const waitText = (bus) => {
  if (bus.noSchedule) return 'Sem horário';
  if (bus.minutes === null) return bus.returnsAt ? `Volta ${bus.returnsAt}` : bus.noServiceToday ? 'Sem serviço hoje' : 'Fora do horário';
  if (!bus.reliable) return `a cada ~${Math.round(bus.headway)} min`;
  return bus.minutes <= 0 ? 'Chegando' : `${bus.minutes} min`;
};

/** Cartão de uma linha. theme: 'dark' (Início, mostra relatos) ou 'light' (Linhas, com botão de favoritar). */
export default function BusItem({ bus, theme }) {
  const { favorites, toggleFavorite } = useData();
  const isFav = favorites.has(bus.line);
  const href = `#linha?linha=${encodeURIComponent(bus.line)}`;

  // O cartão inteiro é clicável por um link "esticado" (::after) no nome da linha; o botão de favoritar é irmão do link
  // (não fica dentro dele), então leitor de tela e teclado veem um link e um botão separados.
  return (
    <div className={`bus-item ${theme}`}>
      <div className={`bus-number${bus.line.length > 3 ? ' long' : ''}`} style={{ background: bus.color }}>{lineLabel(bus.line)}</div>
      <div className="bus-details">
        <a className="bus-link" href={href}>
          <span className="sr-only">{lineTitle(bus.line)}: </span><strong>{bus.name}</strong>
        </a>
        <span>Sentido: {bus.direction}</span>
        {theme === 'dark' && <span>A bordo: cerca de {bus.people}</span>}
      </div>
      <div className="bus-side">
        <div className="bus-row">
          {theme === 'light' && (
            <button
              type="button"
              className="fav"
              aria-pressed={isFav}
              aria-label={isFav ? `Remover linha ${lineLabel(bus.line)} dos favoritos` : `Favoritar linha ${lineLabel(bus.line)}`}
              onClick={(e) => { e.stopPropagation(); toggleFavorite(bus.line); }}
            >
              <i className={`${isFav ? 'fa-solid' : 'fa-regular'} fa-star`} aria-hidden="true"></i>
            </button>
          )}
          <div>
            <div className="bus-time" data-line={bus.line}>{waitText(bus)}<span aria-hidden="true"> ›</span></div>
            {bus.minutes !== null && <small className="bus-note">saída do terminal (estimada)</small>}
          </div>
        </div>
        <div className="bus-load">
          <span className={`pill ${STATUS_CLASS[bus.status]}`}>
            <i className="fa-solid fa-bus" aria-hidden="true"></i> {bus.status}
          </span>
          <small className="bus-note">lotação simulada</small>
        </div>
      </div>
    </div>
  );
}
