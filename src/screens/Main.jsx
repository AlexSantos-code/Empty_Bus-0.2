import { useEffect, useState } from 'react';
import BusItem from '../components/BusItem.jsx';
import LoadState from '../components/LoadState.jsx';
import { useAuth } from '../lib/AuthContext.jsx';
import { matches, useData } from '../lib/DataContext.jsx';
import { navigate, useRoute } from '../lib/router.js';

const HOME_COUNT = 3;
const NEAR_MINUTES = 10;
const PAGE = 40;
const byMinutes = (a, b) => (a.order === b.order ? 0 : a.order < b.order ? -1 : 1) || a.line.localeCompare(b.line, 'pt-BR', { numeric: true });

function BusList({ id, items, theme, emptyText }) {
  return (
    <div className="bus-list" id={id} aria-live="polite">
      {items.length
        ? items.map((b) => <BusItem key={b.line} bus={b} theme={theme} />)
        : <p className="bus-empty">{emptyText}</p>}
    </div>
  );
}

function Home() {
  const { user } = useAuth();
  const { buses, favorites, status, qHome, setQHome } = useData();

  const h = new Date().getHours();
  const greet = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  const first = user && user.name ? user.name.split(' ')[0] : 'usuário';

  const searching = qHome.trim() !== '';
  const found = buses.filter((b) => matches(b, qHome)).sort(byMinutes);
  // sem busca: as linhas favoritas primeiro, depois as que chegam antes
  const upcoming = [...buses].sort((a, b) => Number(favorites.has(b.line)) - Number(favorites.has(a.line)) || byMinutes(a, b)).slice(0, HOME_COUNT);

  return (
    <section id="view-home">
      <header className="app-header">
        <div className="user-info">
          <h1>{greet}, {first}!</h1>
          <p>Para onde você quer ir hoje?</p>
        </div>
        <div className="header-actions">
          <a href="#config" className="user-avatar" title="Configurações" aria-label="Configurações"><i className="fa-solid fa-gear" aria-hidden="true"></i></a>
          <a href="#perfil" className="user-avatar" title="Perfil" aria-label="Perfil"><i className="fa-solid fa-user" aria-hidden="true"></i></a>
        </div>
      </header>

      <label className="search-box">
        <i className="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
        <input
          type="search"
          id="q-home"
          placeholder="Buscar endereço, linha de ônibus..."
          aria-label="Buscar endereço ou linha de ônibus"
          value={qHome}
          onChange={(e) => setQHome(e.target.value)}
          onKeyDown={(e) => {
            const q = e.target.value.trim();
            if (e.key === 'Enter' && q) navigate(`#mapa?q=${encodeURIComponent(q)}`);
          }}
        />
      </label>

      <div className="actions-grid">
        <a href="#mapa" className="action-card">
          <i className="fa-solid fa-location-dot" aria-hidden="true"></i>
          <h2>Buscar no mapa</h2>
          <p>Encontre pontos próximos</p>
        </a>
        <a href="#linhas" className="action-card">
          <i className="fa-solid fa-bus" aria-hidden="true"></i>
          <h2>Linhas de ônibus</h2>
          <p>Veja horários e itinerários</p>
        </a>
      </div>

      <section className="bus-section">
        <div className="section-header">
          <h2>Próximas saídas</h2>
          <a href="#linhas" className="see-all">Ver todos</a>
        </div>
        <LoadState />
        {status === 'ready' && <BusList id="list-home" items={searching ? found.slice(0, 20) : upcoming} theme="dark" emptyText="Nenhuma linha encontrada. Pressione Enter para buscar no mapa." />}
      </section>

      <a href="#planejar" className="footer-banner" id="banner-planejar">
        <i className="fa-solid fa-bus-simple" aria-hidden="true"></i>
        <span>
          <strong>Planeje sua viagem</strong>
          <small>Veja rotas, horários e quanto tempo vai levar</small>
        </span>
      </a>
    </section>
  );
}

const CHIPS = [['all', 'Todas'], ['near', 'Saem em breve'], ['fav', 'Favoritos']];

function Lines() {
  const { buses, favorites, status, qLines, setQLines } = useData();
  const { params } = useRoute();
  const wantsFav = params.get('filtro') === 'fav';

  // O filtro é da visita: a cada entrada em #linhas começa em "Todas", ou em "Favoritos" se vier de #linhas?filtro=fav
  // (assim o filtro de uma visita anterior não volta sozinho).
  const [filter, setFilter] = useState(wantsFav ? 'fav' : 'all');
  useEffect(() => { if (wantsFav) setFilter('fav'); }, [wantsFav]);
  const [shown, setShown] = useState(PAGE);
  useEffect(() => { setShown(PAGE); }, [qLines, filter]);

  let items = buses.filter((b) => matches(b, qLines));
  if (filter === 'near') items = items.filter((b) => b.minutes !== null && b.reliable && b.minutes <= NEAR_MINUTES);
  if (filter === 'fav') items = items.filter((b) => favorites.has(b.line));
  const visible = items.slice(0, shown);

  return (
    <section id="view-lines">
      <header className="topbar">
        <a href="#inicio" className="back" aria-label="Voltar"><i className="fa-solid fa-arrow-left" aria-hidden="true"></i></a>
        <h1>Linhas de ônibus</h1>
      </header>

      <label className="search-box">
        <i className="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
        <input type="search" id="q-lines" placeholder="Buscar linhas, destinos ou região..." aria-label="Buscar linhas, destinos ou região" value={qLines} onChange={(e) => setQLines(e.target.value)} />
      </label>

      <div className="chips" id="chips">
        {CHIPS.map(([key, label]) => (
          <button key={key} type="button" className="chip" data-f={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>{label}</button>
        ))}
      </div>

      <LoadState />
      {status === 'ready' && (
        <>
          <BusList id="list-lines" items={visible} theme="light" emptyText={filter === 'fav' ? 'Você ainda não tem linhas favoritas.' : 'Nenhuma linha encontrada.'} />
          {items.length > visible.length && (
            <button type="button" className="show-more" id="show-more" onClick={() => setShown((n) => n + PAGE)}>
              Mostrar mais ({items.length - visible.length} restantes)
            </button>
          )}
        </>
      )}
    </section>
  );
}

/** Telas Início (#inicio) e Linhas (#linhas) */
export default function Main({ name }) {
  return (
    <main id="screen-app" className="app-container main-screen">
      {name === 'linhas' ? <Lines /> : <Home />}
    </main>
  );
}
