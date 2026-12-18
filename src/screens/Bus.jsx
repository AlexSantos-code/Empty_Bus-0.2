import { useEffect, useRef, useState } from 'react';
import { STATUS_CLASS, useData } from '../lib/DataContext.jsx';
import { CAPACITY, METER_LEVEL, METER_SEGMENTS, POSTURES, RANGES } from '../lib/occupancy.js';
import { getCameFromList, redirect, useRoute } from '../lib/router.js';

const NOTES = { full: 'Ainda há espaço para ficar em pé', mid: 'Há assentos e espaço em pé', empty: 'Há muitos assentos disponíveis' };
const formatEta = (min) => (min <= 0 ? 'Chegando' : `${min} min`);
const peopleText = (n) => `${n} ${n === 1 ? 'pessoa' : 'pessoas'}`;

/**
 * Reportar lotação, tudo na mesma tela: "Entrei no ônibus" -> sentado(a) ou em pé -> aviso com a lotação atual.
 */
function RidePanel({ bus }) {
  const { ride, boardBus, leaveBus } = useData();
  const [choosing, setChoosing] = useState(false);
  const mine = ride && ride.line === bus.line ? ride : null;
  const other = ride && ride.line !== bus.line ? ride : null;
  const cls = STATUS_CLASS[bus.status];
  const boardRef = useRef();
  const firstPostureRef = useRef();
  const noticeRef = useRef();
  const focusNext = useRef(null);

  // leva o foco para o passo que acabou de aparecer (teclado e leitor de tela)
  useEffect(() => {
    const target = focusNext.current;
    focusNext.current = null;
    if (target === 'posture') firstPostureRef.current?.focus();
    if (target === 'notice') noticeRef.current?.focus();
    if (target === 'board') boardRef.current?.focus();
  });

  const pick = (posture) => {
    focusNext.current = 'notice';
    boardBus(bus.line, posture);
    setChoosing(false);
  };

  return (
    <section className="bd-report" aria-labelledby="bd-rep-title">
      <h2 id="bd-rep-title">Reportar lotação</h2>

      {mine ? (
        <>
          <div className={`bd-notice ${cls}`} id="bd-notice" role="status" aria-live="polite" tabIndex={-1} ref={noticeRef}>
            <i className="fa-solid fa-bell" aria-hidden="true"></i>
            <div>
              <strong>Lotação atual da linha {bus.line}: {bus.status}</strong>
              <span>Cerca de {peopleText(bus.people)} a bordo (de {CAPACITY}): {bus.seated} {bus.seated === 1 ? 'sentada' : 'sentadas'} e {bus.standing} em pé.</span>
              <span>Você está {POSTURES[mine.posture]}. Boa viagem!</span>
            </div>
          </div>
          <p>Mudou de lugar?</p>
          <div className="bd-options">
            {Object.entries(POSTURES).map(([key, label]) => (
              <button key={key} type="button" className={`bd-rbtn ${key}`} data-key={key} aria-pressed={mine.posture === key} onClick={() => pick(key)}>
                <span className="bd-label">{key === 'seated' ? <i className="fa-solid fa-chair"></i> : <i className="fa-solid fa-person"></i>} {key === 'seated' ? 'Sentado(a)' : 'Em pé'}</span>
              </button>
            ))}
          </div>
          <button type="button" className="bd-ghost" id="bd-leave" onClick={() => { focusNext.current = 'board'; leaveBus(); }}>Desembarquei</button>
        </>
      ) : choosing ? (
        <>
          <p>Como você está no ônibus?</p>
          <div className="bd-options">
            {Object.entries(POSTURES).map(([key], i) => (
              <button key={key} type="button" className={`bd-rbtn ${key}`} data-key={key} ref={i === 0 ? firstPostureRef : undefined} onClick={() => pick(key)}>
                <span className="bd-label">{key === 'seated' ? <i className="fa-solid fa-chair"></i> : <i className="fa-solid fa-person"></i>} {key === 'seated' ? 'Sentado(a)' : 'Em pé'}</span>
              </button>
            ))}
          </div>
          <button type="button" className="bd-ghost" id="bd-cancel" onClick={() => { focusNext.current = 'board'; setChoosing(false); }}>Cancelar</button>
        </>
      ) : (
        <>
          <p>Ajude outros passageiros: você está neste ônibus agora?</p>
          {other && <p className="bd-other" id="bd-other">Você está registrado na linha {other.line}. Ao entrar neste, aquela viagem termina.</p>}
          <button type="button" className="bd-board" id="bd-board" ref={boardRef} onClick={() => { focusNext.current = 'posture'; setChoosing(true); }}>
            <i className="fa-solid fa-bus-simple" aria-hidden="true"></i> Entrei no ônibus
          </button>
        </>
      )}
    </section>
  );
}

/** Detalhe da linha e relato de lotação (#linha?linha=201) */
export default function Bus() {
  const { name, params } = useRoute();
  const { buses, favorites, toggleFavorite } = useData();
  const bus = buses.find((b) => b.line === params.get('linha'));

  // Linha inexistente volta para a lista. Só vale enquanto a rota ainda é #linha: ao sair da tela (ex.: para #inicio)
  // este componente pode renderizar uma última vez com o novo hash, e aí não pode redirecionar.
  useEffect(() => { if (name === 'linha' && !bus) redirect('#linhas'); }, [name, bus]);
  if (!bus) return null;

  const cls = STATUS_CLASS[bus.status];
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

      <RidePanel bus={bus} />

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
