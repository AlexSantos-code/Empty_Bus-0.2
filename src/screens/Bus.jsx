import { lineLabel, lineTitle } from '../lib/lineLabel.js';
import { useEffect, useRef, useState } from 'react';
import LoadState from '../components/LoadState.jsx';
import { STATUS_CLASS, useData } from '../lib/DataContext.jsx';
import { CAPACITY, METER_LEVEL, METER_SEGMENTS, POSTURES, RANGES } from '../lib/occupancy.js';
import { stopLabel } from '../lib/lines.js';
import { stopOriginal } from '../lib/paradasNomes.js';
import { officialGranderecifeUrl } from '../lib/officialUrl.js';
import { waitText } from '../components/BusItem.jsx';
import { DAY_LABEL, DAY_ORDER, days, feedInfo, showTime, staleInfo } from '../lib/schedule.js';
import { getBackHash, markBack, redirect, useRoute } from '../lib/router.js';
import { useToast } from '../lib/ToastContext.jsx';

const NOTES = { full: 'Ônibus cheio: assentos ocupados e pouco espaço em pé', mid: 'Há assentos e espaço em pé', empty: 'Há muitos assentos disponíveis' };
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
              <strong>Lotação estimada da linha {lineLabel(bus.line)}: {bus.status} (simulada)</strong>
              <span>Cerca de {peopleText(bus.people)} a bordo (de {CAPACITY}): {bus.seated} {bus.seated === 1 ? 'sentada' : 'sentadas'} e {bus.standing} em pé.</span>
              <span>Você está {POSTURES[mine.posture]}. Boa viagem!</span>
            </div>
          </div>
          <p>Mudou de lugar?</p>
          <div className="bd-options">
            {Object.entries(POSTURES).map(([key, label]) => (
              <button key={key} type="button" className={`bd-rbtn ${key}`} data-key={key} aria-pressed={mine.posture === key} onClick={() => pick(key)}>
                <span className="bd-label">{key === 'seated' ? <i className="fa-solid fa-chair" aria-hidden="true"></i> : <i className="fa-solid fa-person" aria-hidden="true"></i>} {key === 'seated' ? 'Sentado(a)' : 'Em pé'}</span>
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
                <span className="bd-label">{key === 'seated' ? <i className="fa-solid fa-chair" aria-hidden="true"></i> : <i className="fa-solid fa-person" aria-hidden="true"></i>} {key === 'seated' ? 'Sentado(a)' : 'Em pé'}</span>
              </button>
            ))}
          </div>
          <button type="button" className="bd-ghost" id="bd-cancel" onClick={() => { focusNext.current = 'board'; setChoosing(false); }}>Cancelar</button>
        </>
      ) : (
        <>
          <p>Você está neste ônibus agora? Seu registro muda só a lotação que você vê.</p>
          {other && <p className="bd-other" id="bd-other">Você está registrado na linha {lineLabel(other.line)}. Ao entrar neste, aquela viagem termina.</p>}
          <button type="button" className="bd-board" id="bd-board" ref={boardRef} onClick={() => { focusNext.current = 'posture'; setChoosing(true); }}>
            <i className="fa-solid fa-bus-simple" aria-hidden="true"></i> Entrei no ônibus
          </button>
        </>
      )}
    </section>
  );
}

/** Agrupa o itinerário: paradas com nome ficam em destaque; sequências de paradas sem nome viram uma linha só. */
function groupStops(ids, paradas) {
  const rows = [];
  ids.forEach((id, i) => {
    const named = !!(paradas[id] && paradas[id][2]);
    const edge = i === 0 || i === ids.length - 1;
    if (named || edge) rows.push({ kind: 'stop', id, edge, first: i === 0, last: i === ids.length - 1 });
    else {
      const prev = rows[rows.length - 1];
      if (prev && prev.kind === 'gap') prev.ids.push(id);
      else rows.push({ kind: 'gap', ids: [id] });
    }
  });
  return rows;
}

// início e fim do itinerário: nome de lugar do GTFS quando existe (o nome de rua não diz para onde o ônibus vai)
const endName = (ids, i, paradas) => (ids.length ? (stopOriginal(ids[i], paradas) || stopLabel(ids[i], paradas)) : '');

function Itinerary({ bus, paradas }) {
  const [dir, setDir] = useState(0);
  const [open, setOpen] = useState(false);
  const sentidos = bus.sentidos;
  const cur = sentidos[Math.min(dir, sentidos.length - 1)];
  if (!cur) return null;
  const ids = cur.paradas;
  const rows = groupStops(ids, paradas);
  const gaps = rows.filter((r) => r.kind === 'gap').reduce((n, r) => n + r.ids.length, 0);

  return (
    <section className="bd-itinerary">
      <h2 className="bd-route-title">Itinerário</h2>
      {sentidos.length > 1 && (
        <div className="chips bd-dirs" role="group" aria-label="Sentido do itinerário">
          {sentidos.map((sn, i) => (
            <button key={sn.sentido} type="button" className="chip" aria-pressed={dir === i} data-dir={sn.sentido} onClick={() => setDir(i)}>
              {sn.sentido === 0 ? 'Ida' : 'Volta'}
            </button>
          ))}
        </div>
      )}
      <p className="bd-dir-label" id="bd-dir-label">{endName(ids, 0, paradas)} → {endName(ids, ids.length - 1, paradas)}</p>
      <ol className="bd-route" id="bd-route">
        {rows.map((r, i) => {
          if (r.kind === 'gap') {
            return (
              <li key={`g${i}`} className="bd-stop gap">
                <span className="bd-pin small"></span>
                <span className="bd-gap">{r.ids.length} {r.ids.length === 1 ? 'parada' : 'paradas'} sem nome</span>
                {open && <ul className="bd-gap-list">{r.ids.map((id) => <li key={id}>Parada {id}</li>)}</ul>}
              </li>
            );
          }
          return (
            <li key={`s${r.id}-${i}`} className={`bd-stop${r.edge ? ' end' : ''}`}>
              <span className="bd-pin"></span>{stopLabel(r.id, paradas)}
              {r.first && <span className="bd-tag">Início</span>}
              {r.last && <span className="bd-tag">Fim</span>}
            </li>
          );
        })}
      </ol>
      {gaps > 0 && (
        <button type="button" className="bd-ghost" id="bd-gaps" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? 'Ocultar paradas sem nome' : `Mostrar as ${gaps} paradas sem nome`}
        </button>
      )}
    </section>
  );
}

/** Primeira e última saída por tipo de dia (horários reais do feed), por sentido, com o horário especial de feriado quando houver. */
function Schedule({ bus, paradas }) {
  const now = new Date();
  const { today } = days(now);
  const stale = staleInfo(now);
  const cell = (h) => (h ? <>{showTime(h.de)} – {showTime(h.ate)}<small>{h.n} {h.n === 1 ? 'viagem' : 'viagens'}</small></> : '—');
  const rows = DAY_ORDER.filter((d) => bus.sentidos.some((sn) => sn.horarios[d]));
  return (
    <section className="bd-schedule">
      <h2 className="bd-sched-title">Horários</h2>
      {stale && (
        <p className="bd-stale" id="bd-stale" role="note">
          <i className="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> Estes horários podem estar desatualizados: {stale.motivo}.
        </p>
      )}
      {!bus.hasSchedule ? (
        <p className="bd-fine" id="bd-nosched">Horários não disponíveis para esta linha no feed atual (versão {feedInfo.versao}). Veja o site oficial.</p>
      ) : (
        <>
          <table className="bd-sched" id="bd-sched">
            <thead>
              <tr>
                <th scope="col">Dia</th>
                {bus.sentidos.map((sn) => (
                  <th key={sn.sentido} scope="col">
                    {sn.sentido === 0 ? 'Ida' : 'Volta'}
                    <small>→ {endName(sn.paradas, sn.paradas.length - 1, paradas)}</small>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {today.group && (
                <tr data-day="especial" className="today">
                  <th scope="row">Hoje: horário especial<small>feriado ou data com mudança</small></th>
                  {bus.sentidos.map((sn) => <td key={sn.sentido}>{sn.especiais[today.group] ? cell(sn.especiais[today.group]) : 'Sem saída'}</td>)}
                </tr>
              )}
              {rows.map((d) => (
                <tr key={d} data-day={d} className={d === today.type && !today.group ? 'today' : ''}>
                  <th scope="row">{DAY_LABEL[d]}{d === today.type && !today.group && <small>hoje</small>}</th>
                  {bus.sentidos.map((sn) => <td key={sn.sentido}>{cell(sn.horarios[d])}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="bd-fine" id="bd-sched-note">
            Primeira e última saída do terminal de origem, segundo o feed oficial. A espera é só uma estimativa para o terminal de origem (não para a sua parada) e não é tempo real; com saídas muito espaçadas aparece só o intervalo. Ida e Volta seguem a classificação do feed; a seta mostra o destino. Horário de feriado só aparece nas datas que o feed já informou.
          </p>
        </>
      )}
    </section>
  );
}

const backHash = () => getBackHash(['inicio', 'linhas', 'planejar', 'mapa'], '#linhas');

/** Detalhe da linha e relato de lotação (#linha?linha=201) */
export default function Bus() {
  const { name, params } = useRoute();
  const { buses, favorites, status, paradas, toggleFavorite } = useData();
  const bus = buses.find((b) => b.line === params.get('linha'));

  // Linha inexistente volta para a lista. Só vale enquanto a rota ainda é #linha: ao sair da tela (ex.: para #inicio)
  // este componente pode renderizar uma última vez com o novo hash, e aí não pode redirecionar.
  const { showToast } = useToast();
  useEffect(() => {
    if (name !== 'linha' || status !== 'ready' || bus) return;
    showToast(`Linha ${(params.get('linha') || '').slice(0, 12)} não encontrada.`);
    redirect('#linhas');
  }, [name, bus, status]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!bus) {
    return status === 'ready' ? null : (
      <main id="screen-bus" className="app-container bd-screen">
        <header className="bd-top">
          <div className="bd-top-left">
            <a className="bd-back" href={backHash()} onClick={markBack} aria-label="Voltar"><i className="fa-solid fa-arrow-left" aria-hidden="true"></i></a>
            <h1>Linha {params.get('linha')}</h1>
          </div>
        </header>
        <LoadState />
      </main>
    );
  }

  const officialUrl = officialGranderecifeUrl(bus.url);
  const cls = STATUS_CLASS[bus.status];
  const isFav = favorites.has(bus.line);

  return (
    <main id="screen-bus" className="app-container bd-screen">
      <header className="bd-top">
        <div className="bd-top-left">
          <a className="bd-back" href={backHash()} onClick={markBack} aria-label="Voltar"><i className="fa-solid fa-arrow-left" aria-hidden="true"></i></a>
          <h1>{lineTitle(bus.line)}</h1>
        </div>
        <button type="button" className="bd-fav" id="bd-fav" aria-pressed={isFav} aria-label={isFav ? 'Remover dos favoritos' : 'Favoritar linha'} onClick={() => toggleFavorite(bus.line)}>
          <i className={`${isFav ? 'fa-solid' : 'fa-regular'} fa-star`} aria-hidden="true"></i>
        </button>
      </header>

      <section className="bd-card">
        <div className={`bd-badge${bus.line.length > 3 ? ' long' : ''}`} style={{ background: bus.color }}>{lineLabel(bus.line)}</div>
        <div className="bd-info">
          <span className="bd-name">{bus.name}</span>
          <span className="bd-dir">Sentido: {bus.direction}</span>
          <span className={`bd-chip ${cls}`}><i className="fa-solid fa-user-group" aria-hidden="true"></i> {bus.status} · simulado</span>
        </div>
        <div className="bd-eta">
          <span className="bd-eta-time" data-line={bus.line}>{waitText(bus)}</span>
          {bus.minutes !== null && <small className="bd-eta-note">saída estimada do terminal, não da sua parada</small>}
        </div>
      </section>

      <h2 className="bd-title">Ocupação do ônibus (simulada)</h2>
      <div className={`bd-meter ${cls}`} role="img" aria-label={`Ocupação: ${METER_LEVEL[cls]} de ${METER_SEGMENTS} níveis`}>
        {Array.from({ length: METER_SEGMENTS }, (_, i) => <span key={i} className={i < METER_LEVEL[cls] ? '' : 'off'}></span>)}
      </div>
      <p className="bd-note">
        <i className="fa-solid fa-user" aria-hidden="true"></i> <span className="bd-note-text">{NOTES[cls]}</span>
        <span className="bd-people" id="bd-people">
          Cerca de <strong>{peopleText(bus.people)}</strong> a bordo (de {CAPACITY}).
          <small>Vazio: até {RANGES.empty.max} · Moderado: {RANGES.mid.min} a {RANGES.mid.max} · Cheio: {RANGES.full.min} a {RANGES.full.max}</small>
        </span>
      </p>

      <RidePanel bus={bus} />

      <Itinerary key={bus.line} bus={bus} paradas={paradas} />

      <Schedule bus={bus} paradas={paradas} />

      {officialUrl && (
        <a className="bd-official" id="bd-official" href={officialUrl} target="_blank" rel="noopener noreferrer">
          <i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i> Ver no site oficial do Grande Recife
        </a>
      )}

      <a className="bd-map" href={`#mapa?linha=${encodeURIComponent(bus.line)}`}>
        <i className="fa-solid fa-map" aria-hidden="true"></i> Ver no mapa
      </a>
    </main>
  );
}
