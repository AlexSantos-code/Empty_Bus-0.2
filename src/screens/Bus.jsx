import { useEffect } from 'react';
import { countsFor, STATUS_CLASS, useData } from '../lib/DataContext.jsx';
import { CAPACITY, METER_LEVEL, METER_SEGMENTS, RANGES } from '../lib/occupancy.js';
import { getCameFromList, redirect, useRoute } from '../lib/router.js';

const NOTES = { full: 'Ainda há espaço para ficar em pé', mid: 'Há assentos e espaço em pé', empty: 'Há muitos assentos disponíveis' };
const REPORT_OPTIONS = [['empty', 'Vazio'], ['mid', 'Moderado'], ['full', 'Cheio']];
const formatEta = (min) => (min <= 0 ? 'Chegando' : `${min} min`);
const reports = (n) => `${n} ${n === 1 ? 'relato' : 'relatos'}`;
const peopleText = (n) => `${n} ${n === 1 ? 'pessoa' : 'pessoas'}`;

/** Detalhe da linha e relato de lotação (#linha?linha=201) */
export default function Bus() {
  const { params } = useRoute();
  const { buses, votes, favorites, toggleFavorite, toggleVote } = useData();
  const bus = buses.find((b) => b.line === params.get('linha'));

  useEffect(() => { if (!bus) redirect('#linhas'); }, [bus]);
  if (!bus) return null;

  const c = countsFor(bus, votes);
  const total = c.empty + c.mid + c.full;
  const cls = STATUS_CLASS[bus.status];
  const mine = votes[bus.line];
  const isFav = favorites.has(bus.line);
  const stops = [bus.name, ...bus.via, 'Centro'];

  return (
    <main id="screen-bus" className="app-container bd-screen">
      <header className="bd-top">
        <div className="bd-top-left">
          <a className="bd-back" href={getCameFromList()} aria-label="Voltar"><i className="fa-solid fa-arrow-left"></i></a>
          <h1>Linha {bus.line}</h1>
        </div>
        <button type="button" className="bd-fav" id="bd-fav" aria-pressed={isFav} aria-label={isFav ? 'Remover dos favoritos' : 'Favoritar linha'} onClick={() => toggleFavorite(bus.line)}>
          <i className={`${isFav ? 'fa-solid' : 'fa-regular'} fa-star`}></i>
        </button>
      </header>

      <section className="bd-card">
        <div className={`bd-badge badge-${bus.line}`} style={bus.color ? { background: bus.color } : undefined}>{bus.line}</div>
        <div className="bd-info">
          <span className="bd-name">{bus.name}</span>
          <span className="bd-dir">Direção: {bus.direction}</span>
          <span className={`bd-chip ${cls}`}><i className="fa-solid fa-user-group"></i> {bus.status}</span>
        </div>
        <div className="bd-eta"><span className="bd-eta-time" data-line={bus.line}>{formatEta(bus.minutes)}</span><i className="fa-solid fa-chevron-right"></i></div>
      </section>

      <h2 className="bd-title">Ocupação de ônibus</h2>
      <div className={`bd-meter ${cls}`} role="img" aria-label={`Ocupação: ${METER_LEVEL[cls]} de ${METER_SEGMENTS} níveis`}>
        {Array.from({ length: METER_SEGMENTS }, (_, i) => <span key={i} className={i < METER_LEVEL[cls] ? '' : 'off'}></span>)}
      </div>
      <p className="bd-note">
        <i className="fa-solid fa-user"></i> {NOTES[cls]}
        <span className="bd-people" id="bd-people">
          Cerca de <strong>{peopleText(bus.people)}</strong> a bordo (de {CAPACITY}).
          <small>Vazio: até {RANGES.empty.max} · Moderado: {RANGES.mid.min} a {RANGES.mid.max} · Cheio: {RANGES.full.min} a {RANGES.full.max}</small>
        </span>
      </p>

      <section className="bd-report" aria-labelledby="bd-rep-title">
        <h2 id="bd-rep-title">Reportar lotação</h2>
        <p>Ajude outros passageiros: como está o ônibus agora?</p>
        <div className="bd-options">
          {REPORT_OPTIONS.map(([key, label]) => (
            <button key={key} type="button" className={`bd-rbtn ${key}`} data-key={key} aria-pressed={mine === key} onClick={() => toggleVote(bus.line, key)}>
              <span className="bd-label"><span className="bd-dot"></span>{label}</span>
              <span className="bd-count">{reports(c[key])}</span>
            </button>
          ))}
        </div>
        <div className="bd-total">{total} {total === 1 ? 'relato' : 'relatos'} nos últimos 15 min</div>
        {mine && <p className="bd-thanks" role="status">Seu relato: {RANGES[mine].label}. Obrigado por ajudar! Toque de novo no mesmo botão para desfazer.</p>}
      </section>

      <h2 className="bd-route-title">Itinerário</h2>
      <ol className="bd-route">
        {stops.map((name, i) => {
          const end = i === 0 || i === stops.length - 1;
          return (
            <li key={`${i}-${name}`} className={`bd-stop${end ? ' end' : ''}`}>
              <span className="bd-pin"></span>{name}
              {i === 0 && <span className="bd-tag">Início</span>}
              {i === stops.length - 1 && <span className="bd-tag">Fim</span>}
            </li>
          );
        })}
      </ol>

      <a className="bd-map" href={`#mapa?parada=${encodeURIComponent(bus.stop)}&linha=${encodeURIComponent(bus.line)}`}>
        <i className="fa-solid fa-map"></i> Ver no mapa
      </a>
    </main>
  );
}
