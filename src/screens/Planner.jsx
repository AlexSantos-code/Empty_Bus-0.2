import { lineLabel, lineTitle } from '../lib/lineLabel.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import Icon from '../components/Icon.jsx';
import LoadState from '../components/LoadState.jsx';
import { useData } from '../lib/DataContext.jsx';
import { geocodeAddress, GEO_MESSAGES } from '../lib/geocode.js';
import { currentUser, subscribe as subscribeAuth } from '../lib/auth.js';
import { useAuth } from '../lib/AuthContext.jsx';
import { useGtfs } from '../lib/gtfs.js';
import { cutShape } from '../lib/shape.js';
import { STREETS } from '../lib/tiles.js';
import { applyWalk, CFG, distanceM, plan, planArriveBy, tagOptions } from '../lib/planner.js';
import { estimateWait, recife } from '../lib/schedule.js';
import { normalize } from '../lib/text.js';
import { walkRoute } from '../lib/walkroute.js';

/**
 * Planeje sua viagem (#planejar)
 * Partida e chegada por parada/terminal (busca local) ou endereço (Nominatim, só ao apertar Enter/Buscar).
 * O motor (lib/planner.js) acha: a pé, 1 linha ou 2 linhas (1 baldeação), sempre com trecho a pé até/da parada.
 * Tempos são estimativas (o feed não tem horário por parada nem tempo real). O trecho a pé da opção aberta é refinado
 * com uma rota pelas ruas (lib/walkroute.js); se o serviço falhar, fica a estimativa em linha reta.
 */
const TZ = 'America/Recife';
const fmtHM = new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const hm = (d) => fmtHM.format(d);
const dur = (m) => {
  const t = Math.max(1, Math.round(m));
  return t < 60 ? `${t} min` : `${Math.floor(t / 60)} h ${String(t % 60).padStart(2, '0')} min`;
};
const meters = (m) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`);
const pad = (n) => String(n).padStart(2, '0');

/** Data (instante) de um dia e hora de Recife (UTC-3 o ano todo, sem horário de verão). */
function recifeDate(day, hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(Date.UTC(day.y, day.m - 1, day.d, h + 3, m));
}
function dayOptions() {
  const r = recife(new Date());
  const wd = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', weekday: 'long', day: '2-digit', month: '2-digit' });
  return Array.from({ length: 7 }, (_, i) => {
    const t = new Date(Date.UTC(r.y, r.m - 1, r.d + i, 12));
    const day = { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
    return { ...day, label: i === 0 ? 'Hoje' : i === 1 ? 'Amanhã' : wd.format(t) };
  });
}
const nowHM = () => { const r = recife(new Date()); return `${pad(Math.floor(r.min / 60))}:${pad(r.min % 60)}`; };

const REASONS = {
  'no-origin': 'Não há parada de ônibus ou metrô perto da partida (700 m). Tente outro ponto.',
  'no-dest': 'Não há parada de ônibus ou metrô perto da chegada (700 m). Tente outro ponto.',
  closed: 'As linhas dessa região não estão em serviço nesse horário. Tente outro horário.',
  late: 'Nenhuma opção chega a tempo nesse horário. Tente um horário mais tarde.',
  none: 'Não encontramos rota com até 1 baldeação entre esses pontos.',
};

// ---------- escolha de um ponto (parada ou endereço) ----------
function PlacePicker({ id, label, value, onChange, stops, disabled }) {
  const [text, setText] = useState('');
  const [addr, setAddr] = useState({ busy: false, msg: '', list: [], done: false });
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  const seq = useRef(0); // muda a cada busca, digitação ou escolha: resposta de busca antiga é descartada

  const local = useMemo(() => {
    const q = normalize(text);
    if (q.length < 2) return [];
    return stops.filter((s) => s.norm.includes(q)).slice(0, 6);
  }, [text, stops]);

  const pick = (p) => { seq.current += 1; onChange(p); setText(''); setAddr({ busy: false, msg: '', list: [], done: false }); };

  async function search() {
    const q = text.trim();
    seq.current += 1;
    const mine = seq.current;
    if (q.length < 3) return setAddr({ busy: false, msg: 'Digite pelo menos 3 letras para buscar.', list: [], done: false });
    setAddr({ busy: true, msg: 'Buscando endereço…', list: [], done: false });
    const r = await geocodeAddress(q, { isStale: () => mine !== seq.current });
    if (!alive.current || mine !== seq.current) return;
    if (!r.ok) return setAddr({ busy: false, msg: GEO_MESSAGES[r.kind] || GEO_MESSAGES.network, list: [], done: false });
    setAddr({ busy: false, msg: r.results.length ? '' : 'Nenhum endereço encontrado na região do Recife.', list: r.results, done: true });
  }

  if (value) {
    return (
      <div className="pl-field">
        <span className="pl-lab" id={`${id}-lab`}>{label}</span>
        <div className="pl-chosen" aria-labelledby={`${id}-lab`}>
          <i className="fa-solid fa-location-dot" aria-hidden="true"></i>
          <span id={`${id}-val`}>{value.label}</span>
          <button type="button" className="pl-link" id={`${id}-trocar`} onClick={() => onChange(null)} disabled={disabled}>Trocar</button>
        </div>
      </div>
    );
  }
  return (
    <div className="pl-field">
      <label className="pl-lab" htmlFor={id}>{label}</label>
      <div className="pl-search">
        <input
          id={id} type="text" inputMode="search" autoComplete="off" maxLength={120} value={text}
          placeholder="Parada, terminal ou endereço"
          onChange={(e) => { seq.current += 1; setText(e.target.value); if (addr.done || addr.msg) setAddr({ busy: false, msg: '', list: [], done: false }); }}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); search(); } }}
        />
        <button type="button" className="pl-go" id={`${id}-buscar`} onClick={search} disabled={addr.busy} aria-label={`Buscar endereço para ${label.toLowerCase()}`}>
          <i className="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
        </button>
      </div>
      {(local.length > 0 || addr.list.length > 0) && (
        <ul className="pl-sug" id={`${id}-lista`}>
          {local.map((s) => (
            <li key={s.id}>
              <button type="button" onClick={() => pick({ lat: s.lat, lng: s.lng, label: s.name })}>
                <i className="fa-solid fa-bus" aria-hidden="true"></i><span><b>{s.name}</b><small>Parada</small></span>
              </button>
            </li>
          ))}
          {addr.list.map((r, i) => (
            <li key={`a${i}`}>
              <button type="button" onClick={() => pick({ lat: r.lat, lng: r.lng, label: r.label })}>
                <i className="fa-solid fa-location-dot" aria-hidden="true"></i><span><b>{r.label}</b><small>{r.detail || 'Endereço'}</small></span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="pl-hint" role="status">{addr.msg || (text.trim().length >= 2 && !local.length && !addr.done ? 'Nenhuma parada com esse nome. Aperte Enter para buscar como endereço.' : '')}</p>
    </div>
  );
}

// ---------- mapa da opção ----------
const tip = (text) => { const n = document.createElement('span'); n.textContent = text; return n; };

const TRACADOS = ['trajetos'];

function RouteMap({ option, from, to }) {
  const elRef = useRef();
  const mapRef = useRef(null);
  const layerRef = useRef(null);

  useEffect(() => {
    const map = L.map(elRef.current, { zoomControl: true, preferCanvas: true, attributionControl: true }).setView([-8.05, -34.9], 12);
    L.tileLayer(STREETS.url, STREETS.options).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => { map.remove(); mapRef.current = null; };
  }, []);

  // traçado das linhas pelas ruas; enquanto não chega (ou se falhar), valem as retas entre paradas
  const { data } = useGtfs(TRACADOS);
  const trajetos = data.trajetos;

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    const pts = [];
    option.legs.forEach((l) => {
      const coords = (l.type !== 'walk' && cutShape(trajetos?.[l.shape], l.path, l.a, l.b)) || l.coords;
      coords.forEach((c) => pts.push(c));
      if (l.type === 'walk') {
        L.polyline(coords, { color: '#555', weight: 4, dashArray: '2 8', opacity: 0.9, interactive: false }).addTo(layer);
      } else {
        L.polyline(coords, { color: l.color || '#7b2cbf', weight: 6, opacity: 0.9, interactive: false }).addTo(layer);
        [l.coords[0], l.coords[l.coords.length - 1]].forEach((c, i) => {
          L.circleMarker(c, { radius: 6, color: '#fff', weight: 2, fillColor: l.color || '#7b2cbf', fillOpacity: 1 })
            .bindTooltip(tip(`${i === 0 ? 'Embarque' : 'Desembarque'}: linha ${lineLabel(l.line)}`)).addTo(layer);
        });
      }
    });
    L.circleMarker([from.lat, from.lng], { radius: 8, color: '#fff', weight: 3, fillColor: '#1a9850', fillOpacity: 1 }).bindTooltip(tip('Partida')).addTo(layer);
    L.circleMarker([to.lat, to.lng], { radius: 8, color: '#fff', weight: 3, fillColor: '#d73027', fillOpacity: 1 }).bindTooltip(tip('Chegada')).addTo(layer);
    pts.push([from.lat, from.lng], [to.lat, to.lng]);
    map.invalidateSize();
    map.fitBounds(L.latLngBounds(pts), { padding: [24, 24], animate: false }); // sem animação: o mapa pode ser removido logo em seguida
  }, [option, from, to, trajetos]);

  return <div className="pl-map" id="pl-map" ref={elRef} role="img" aria-label="Mapa da rota escolhida"></div>;
}

// ---------- cartões e passos ----------
function LegChips({ option }) {
  return (
    <span className="pl-chips" aria-hidden="true">
      {option.legs.map((l, i) => (isShortWalk(l) ? null : l.type === 'walk'
        ? <span key={i} className="pl-chip walk"><i className="fa-solid fa-person-walking" aria-hidden="true"></i>{Math.max(1, Math.round(l.min))}</span>
        : <span key={i} className="pl-chip line" style={{ background: l.color }}>
          <i className={`fa-solid ${l.type === 'metro' ? 'fa-train-subway' : 'fa-bus'}`} aria-hidden="true"></i>{lineName(l)}
        </span>))}
    </span>
  );
}

// trecho a pé de menos de 30 m (partida ou destino na própria parada) não vira passo nem selo
const isShortWalk = (l) => l.type === 'walk' && l.meters < 30;
const lineName = (l) => lineLabel(l.line);
const waitLabel = (w) => (w.approx ? `a cada ~${Math.round(w.headway)} min (espera média ~${w.min} min)` : w.min <= 0 ? 'passando agora' : `espera ~${w.min} min`);

function Steps({ option }) {
  return (
    <ol className="pl-steps" id="pl-steps">
      {option.legs.map((l, i) => {
        if (isShortWalk(l)) return null;
        if (l.type === 'walk') {
          const last = i === option.legs.length - 1;
          return (
            <li key={i} className="walk">
              <i className="fa-solid fa-person-walking" aria-hidden="true"></i>
              <span>
                <b>Caminhe {meters(l.meters)} (~{Math.max(1, Math.round(l.min))} min)</b>
                <small>{last ? 'até o destino' : `até a parada ${l.toLabel}`}{l.refined ? '' : ' · estimado em linha reta'}</small>
              </span>
            </li>
          );
        }
        return (
          <li key={i} className="ride">
            <i className={`fa-solid ${l.type === 'metro' ? 'fa-train-subway' : 'fa-bus'}`} aria-hidden="true" style={{ background: l.color }}></i>
            <span>
              <b><a href={`#linha?linha=${encodeURIComponent(l.line)}`}>{lineTitle(l.line)}</a> · {l.name}</b>
              <small>Embarque em {l.boardName} ({waitLabel(l.wait)})</small>
              <small>{l.stops} {l.stops === 1 ? 'parada' : 'paradas'} até {l.alightName} · ~{Math.round(l.min)} min</small>
              {l.alts.length > 0 && (
                <small className="pl-alts">Também servem esse trecho: {l.alts.slice(0, CFG.maxAlts).map((a) => lineLabel(a.line)).join(', ')}{l.alts.length > CFG.maxAlts ? ` +${l.alts.length - CFG.maxAlts}` : ''}</small>
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

// A busca fica na memória enquanto a sessão durar, para quem abre uma linha e volta.
let saved = null;
const RESULT_TTL = 15 * 60000; // depois disso "saindo agora" já não vale: ficam só os campos
subscribeAuth(() => { if (!currentUser()) saved = null; });
function restore(userId, today) {
  if (!saved || saved.userId !== userId || saved.today !== today) return {};
  if (saved.result && Date.now() - saved.result.runId > RESULT_TTL) return { ...saved, result: null, selId: null, walk: {} };
  return saved;
}

export default function Planner() {
  const { buses, paradas, status } = useData();
  const { user } = useAuth();
  const ready = status === 'ready' && paradas;
  const days = useMemo(dayOptions, []);
  const today = `${days[0].y}-${days[0].m}-${days[0].d}`;
  const [start] = useState(() => restore(user.id, today));
  const [from, setFrom] = useState(start.from || null);
  const [to, setTo] = useState(start.to || null);
  const [mode, setMode] = useState(start.mode || 'now');
  const [dayIdx, setDayIdx] = useState(start.dayIdx || 0);
  const [time, setTime] = useState(start.time || nowHM);
  const [err, setErr] = useState('');
  const [result, setResult] = useState(start.result || null);
  const [selId, setSelId] = useState(start.selId || null);
  const [walk, setWalk] = useState(start.walk || {});
  const headRef = useRef();

  useEffect(() => {
    const done = Object.fromEntries(Object.entries(walk).filter(([, v]) => v !== 'loading'));
    saved = { userId: user.id, today, from, to, mode, dayIdx, time, result, selId, walk: done };
  });

  // paradas com nome (uma por nome) para a busca local
  const stops = useMemo(() => {
    if (!paradas) return [];
    const seen = new Set();
    const out = [];
    Object.entries(paradas).forEach(([id, p]) => {
      const name = p && p[2];
      if (!name || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) return;
      const norm = normalize(name);
      if (seen.has(norm)) return;
      seen.add(norm);
      out.push({ id, name, norm, lat: p[0], lng: p[1] });
    });
    return out;
  }, [paradas]);

  function submit(e) {
    e.preventDefault();
    if (!from || !to) return setErr('Escolha a partida e a chegada.');
    if (distanceM([from.lat, from.lng], [to.lat, to.lng]) < 50) return setErr('A partida e a chegada são o mesmo lugar.');
    let when = new Date();
    if (mode !== 'now') {
      if (!/^\d{2}:\d{2}$/.test(time)) return setErr('Informe o horário.');
      when = recifeDate(days[dayIdx], time);
      if (mode === 'depart' && when.getTime() < Date.now() - 60000) return setErr('Esse horário de saída já passou. Escolha um horário a partir de agora.');
      if (mode === 'arrive' && when.getTime() < Date.now() + 5 * 60000) return setErr('Escolha um horário de chegada futuro.');
    }
    setErr('');
    try {
      const args = { buses, paradas, wait: estimateWait, origin: [from.lat, from.lng], dest: [to.lat, to.lng] };
      const res = mode === 'arrive' ? planArriveBy(args, when) : plan({ ...args, depart: when });
      setWalk({});
      setResult({ ...res, runId: Date.now(), mode, from, to, when });
      setSelId(res.options[0] ? res.options[0].id : null);
      setTimeout(() => headRef.current && headRef.current.focus(), 0);
    } catch {
      setResult(null);
      setErr('Não foi possível calcular a rota agora. Tente de novo.');
    }
  }

  const selected = result && result.options.find((o) => o.id === selId);
  // "chegar até": o trecho a pé real (pelas ruas) pode ser maior que o estimado e passar do horário pedido
  const lateMin = (o) => (result && result.mode === 'arrive' && o.arrive - result.when > 60000 ? Math.ceil((o.arrive - result.when) / 60000) : 0);

  // refina os trechos a pé da opção aberta com a rota real pelas ruas
  useEffect(() => {
    if (!result || !selected || walk[selected.id]) return undefined;
    const { runId } = result;
    const id = selected.id;
    const todo = selected.legs.map((l, i) => [l, i]).filter(([l]) => l.type === 'walk' && !l.refined && l.meters >= 30);
    if (!todo.length) { setWalk((w) => ({ ...w, [id]: 'ok' })); return undefined; }
    let alive = true;
    setWalk((w) => ({ ...w, [id]: 'loading' }));
    (async () => {
      let failed = false;
      for (const [l, i] of todo) {
        const r = await walkRoute(l.from, l.to);
        if (!alive) return;
        if (!r) { failed = true; continue; }
        setResult((cur) => (cur && cur.runId === runId ? { ...cur, options: tagOptions(cur.options.map((o) => (o.id === id ? applyWalk(o, i, r) : o))) } : cur));
      }
      if (alive) setWalk((w) => ({ ...w, [id]: failed ? 'fail' : 'ok' }));
    })();
    return () => { alive = false; setWalk((w) => (w[id] === 'loading' ? { ...w, [id]: undefined } : w)); };
  }, [result && result.runId, selId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Escolher uma opção abre o passo a passo logo abaixo dela e fecha o da anterior; a opção escolhida fica à vista.
  const choose = (e, id) => {
    const btn = e.currentTarget;
    setSelId(id);
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (btn.isConnected) btn.scrollIntoView({ block: 'nearest', behavior: smooth ? 'smooth' : 'auto' });
    }));
  };

  const swap = () => { const a = from; setFrom(to); setTo(a); };
  const busy = !ready;

  return (
    <main id="screen-planejar" className="app-container cf">
      <header className="cf-hd">
        <a className="cf-hb l" href="#inicio" aria-label="Voltar"><Icon id="back" /></a>
        <h1>Planeje sua viagem</h1>
      </header>
      <section className="cf-sheet pl">
        <LoadState />
        <form id="pl-form" className="pl-form" noValidate onSubmit={submit}>
          <PlacePicker id="pl-de" label="Partida" value={from} onChange={setFrom} stops={stops} disabled={busy} />
          <button type="button" className="pl-swap" id="pl-trocar" onClick={swap} disabled={!from && !to} aria-label="Inverter partida e chegada">
            <i className="fa-solid fa-arrow-right-arrow-left" aria-hidden="true"></i>
          </button>
          <PlacePicker id="pl-para" label="Chegada" value={to} onChange={setTo} stops={stops} disabled={busy} />

          <fieldset className="pl-when">
            <legend className="pl-lab">Quando</legend>
            <div className="pl-seg" role="radiogroup" aria-label="Quando">
              {[['now', 'Sair agora'], ['depart', 'Sair às'], ['arrive', 'Chegar até']].map(([k, t]) => (
                <label key={k} className={mode === k ? 'on' : ''}>
                  <input type="radio" name="pl-modo" value={k} checked={mode === k} onChange={() => setMode(k)} />{t}
                </label>
              ))}
            </div>
            {mode !== 'now' && (
              <div className="pl-dt">
                <label className="sr-only" htmlFor="pl-dia">Dia</label>
                <select id="pl-dia" value={dayIdx} onChange={(e) => setDayIdx(Number(e.target.value))}>
                  {days.map((d, i) => <option key={i} value={i}>{d.label}</option>)}
                </select>
                <label className="sr-only" htmlFor="pl-hora">Horário</label>
                <input id="pl-hora" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
              </div>
            )}
          </fieldset>

          {err && <p className="cf-err" id="pl-erro" role="alert">{err}</p>}
          <button type="submit" className="cf-wide solid" id="pl-ver" disabled={busy}>
            <i className="fa-solid fa-route" aria-hidden="true"></i> Ver rotas
          </button>
        </form>

        {result && (
          <section className="pl-res" aria-labelledby="pl-res-h">
            <h2 id="pl-res-h" tabIndex={-1} ref={headRef}>
              {result.options.length ? `${result.options.length} ${result.options.length === 1 ? 'opção' : 'opções'}` : 'Nenhuma opção'}
              {result.options.length > 0 && <small> · {result.mode === 'arrive' ? `para chegar até ${hm(result.when)}` : result.mode === 'depart' ? `saindo às ${hm(result.when)}` : 'saindo agora'}</small>}
            </h2>
            {result.reason && !result.options.some((o) => o.key !== 'a-pe') && <p className="pl-empty" id="pl-vazio" role="status">{REASONS[result.reason]}</p>}

            {result.options.length > 0 && (
              <ul className="pl-opts" id="pl-opcoes">
                {result.options.map((o) => (
                  <li key={o.id}>
                    <button
                      type="button" className={`pl-opt${o.id === selId ? ' on' : ''}`} aria-expanded={o.id === selId} aria-controls={o.id === selId ? 'pl-detalhe' : undefined} onClick={(e) => choose(e, o.id)}
                      aria-label={`${o.key === 'a-pe' ? 'A pé' : `Linhas ${o.legs.filter((l) => l.type !== 'walk').map(lineName).join(' e ')}`}, ${dur(o.totalMin)}, sai às ${hm(o.depart)}, chega por volta de ${hm(o.arrive)}${lateMin(o) ? `, ${lateMin(o)} minutos depois do horário pedido` : ''}`}
                    >
                      <span className="pl-top">
                        <b className="pl-dur">{dur(o.totalMin)}</b>
                        <span className="pl-hours">{hm(o.depart)} → ~{hm(o.arrive)}</span>
                      </span>
                      <LegChips option={o} />
                      <span className="pl-meta">
                        A pé {meters(o.walkM)}{o.transfers ? ` · ${o.transfers} baldeação` : ''}
                        {(o.tags || []).map((t) => <em key={t} className="pl-tag">{t}</em>)}
                        {lateMin(o) > 0 && <em className="pl-tag pl-late">Passa do horário</em>}
                      </span>
                    </button>
                    {o.id === selId && (
                      <div className="pl-detail" id="pl-detalhe">
                        <h3>Passo a passo</h3>
                        {lateMin(o) > 0 && (
                          <p className="pl-late-msg" id="pl-atraso" role="alert">
                            Com o trecho a pé pelas ruas, você chegaria cerca de {lateMin(o)} min depois das {hm(result.when)}. Saia mais cedo ou escolha outra opção.
                          </p>
                        )}
                        <Steps option={o} />
                        <p className="pl-walkst" id="pl-walkst" role="status">
                          {walk[o.id] === 'loading' ? 'Ajustando o trecho a pé pelas ruas…' : walk[o.id] === 'fail' ? 'Não foi possível traçar o trecho a pé pelas ruas agora; ele está estimado em linha reta.' : ''}
                        </p>
                        <RouteMap option={o} from={result.from} to={result.to} />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <p className="cf-help pl-note">
              Tempos e esperas são <strong>estimativas</strong>: o feed oficial só informa a primeira e a última saída de cada linha, não o horário em cada parada nem a posição dos ônibus. O trecho a pé usa rotas do OpenStreetMap quando disponível.
            </p>
          </section>
        )}
      </section>
    </main>
  );
}
