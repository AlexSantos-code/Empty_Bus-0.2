import { STATUS_CLASS, useData } from '../lib/DataContext.jsx';
import { navigate } from '../lib/router.js';

/** Espera para mostrar: "Chegando", "7 min", "a cada ~45 min" (intervalo longo), "Volta 04:15", "Sem serviço hoje" ou "Sem horário". */
export const waitText = (bus) => {
  if (bus.noSchedule) return 'Sem horário';
  if (bus.minutes === null) return bus.returnsAt ? `Volta ${bus.returnsAt}` : bus.noServiceToday ? 'Sem serviço hoje' : 'Fora do horário';
  if (!bus.reliable) return `a cada ~${Math.round(bus.headway)} min`;
  return bus.minutes <= 0 ? 'Chegando' : `${bus.minutes} min`;
};
export const formatTime = (bus) => `${waitText(bus)} ›`;

/** Cartão de uma linha. theme: 'dark' (Início, mostra relatos) ou 'light' (Linhas, com botão de favoritar). */
export default function BusItem({ bus, theme }) {
  const { favorites, toggleFavorite } = useData();
  const isFav = favorites.has(bus.line);
  const go = () => navigate(`#linha?linha=${encodeURIComponent(bus.line)}`);

  return (
    <div
      className={`bus-item ${theme}`}
      tabIndex={0}
      role="link"
      aria-label={`Linha ${bus.line}, ${bus.name}, ${waitText(bus)}, ${bus.status}`}
      onClick={go}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          go();
        }
      }}
    >
      <div className={`bus-number${bus.line.length > 3 ? ' long' : ''}`} style={{ background: bus.color }}>{bus.line}</div>
      <div className="bus-details">
        <strong>{bus.name}</strong>
        <span>Sentido: {bus.direction}</span>
        {theme === 'dark' && <span>A bordo: {bus.people}</span>}
      </div>
      <div className="bus-side">
        <div className="bus-row">
          {theme === 'light' && (
            <button
              type="button"
              className="fav"
              aria-pressed={isFav}
              aria-label={isFav ? `Remover linha ${bus.line} dos favoritos` : `Favoritar linha ${bus.line}`}
              onClick={(e) => { e.stopPropagation(); toggleFavorite(bus.line); }}
            >
              <i className={`${isFav ? 'fa-solid' : 'fa-regular'} fa-star`}></i>
            </button>
          )}
          <div className="bus-time" data-line={bus.line}>{formatTime(bus)}</div>
        </div>
        <span className={`pill ${STATUS_CLASS[bus.status]}`}>
          <i className="fa-solid fa-bus"></i> {bus.status}
        </span>
      </div>
    </div>
  );
}
