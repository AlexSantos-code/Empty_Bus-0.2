import { STATUS_CLASS, useData } from '../lib/DataContext.jsx';
import { navigate } from '../lib/router.js';

export const formatTime = (min) => (min <= 0 ? 'Chegando ›' : `${min} min ›`);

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
      aria-label={`Linha ${bus.line}, ${bus.name}, ${formatTime(bus.minutes)}, ${bus.status}`}
      onClick={go}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          go();
        }
      }}
    >
      <div className={`bus-number badge-${bus.line}`} style={bus.color ? { background: bus.color } : undefined}>{bus.line}</div>
      <div className="bus-details">
        <strong>{bus.name}</strong>
        <span>Direção: {bus.direction}</span>
        {theme === 'dark' && <span>Relatos: {bus.reports}</span>}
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
          <div className="bus-time" data-line={bus.line}>{formatTime(bus.minutes)}</div>
        </div>
        <span className={`pill ${STATUS_CLASS[bus.status]}`}>
          <i className="fa-solid fa-bus"></i> {bus.status}
        </span>
      </div>
    </div>
  );
}
