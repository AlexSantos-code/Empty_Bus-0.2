import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import * as Auth from '../lib/auth.js';
import { normalize } from '../lib/text.js';
import { RECIFE, STOPS } from '../data/stops.js';
import { useRoute } from '../lib/router.js';
import { useToast } from '../lib/ToastContext.jsx';

/**
 * Mapa (#mapa) - Leaflet + OpenStreetMap
 *  - Paradas (mock) com popup e botão de favoritar (favoritos por conta)
 *  - Geolocalização, camada ruas/satélite
 *  - Busca por parada, linha ou endereço (também via ?q= e ?linha=). Endereços usam o Nominatim
 *    (busca do OpenStreetMap), só depois de não achar parada/linha e só quando o usuário aperta Enter
 *  - Painel inferior com listas
 *
 * O Leaflet é imperativo: o mapa, os marcadores e os popups ficam em refs e são criados/removidos nos efeitos;
 * o restante (barra de busca, botões, painel) é React.
 */
const FAV_KEY = 'painel:favoritos';

// Busca de endereços: Nominatim (OpenStreetMap), chamado direto do navegador, sem chave.
// Política de uso do serviço público: no máximo 1 requisição por segundo, sem autocompletar e sem
// repetir buscas iguais. Por isso: só no Enter, intervalo mínimo entre pedidos e cache em memória.
const GEOCODER = 'https://nominatim.openstreetmap.org/search';
const GEO_VIEWBOX = '-35.15,-7.90,-34.80,-8.30'; // esquerda,topo,direita,base: Grande Recife
const GEO_LIMIT = 5;
const GEO_MIN_INTERVAL = 1100; // ms entre pedidos
const GEO_TIMEOUT = 8000; // ms
const GEO_MESSAGES = {
  network: 'Sem conexão para buscar o endereço. Tente novamente.',
  timeout: 'A busca de endereço demorou demais. Tente novamente.',
  rate: 'Muitas buscas seguidas. Aguarde alguns segundos e tente de novo.',
  http: 'O serviço de busca de endereços está indisponível no momento.',
};
const ROW_STYLE = {
  display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', padding: '12px',
  background: 'none', border: 0, borderBottom: '1px solid rgba(255,255,255,.25)', textAlign: 'left',
  cursor: 'pointer', font: 'inherit', color: '#fff',
};

// ---------- Funções puras ----------
const readFavorites = () => {
  const saved = Auth.readUserData(FAV_KEY, []);
  return new Set(Array.isArray(saved) ? saved.map(String) : []);
};

const toRad = (d) => (d * Math.PI) / 180;
function distanceM(a, b) {
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}
const formatDistance = (m) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`);

function nearestStop(lat, lng) {
  let best = null;
  STOPS.forEach((s) => {
    const d = distanceM([lat, lng], [s.lat, s.lng]);
    if (!best || d < best.dist) best = { stop: s, dist: d };
  });
  return best;
}

// Converte a resposta do Nominatim em itens seguros: valida coordenadas e mantém só texto (nunca HTML).
function parseGeoResults(data) {
  if (!Array.isArray(data)) return [];
  const out = [];
  data.forEach((item) => {
    const lat = parseFloat(item?.lat);
    const lng = parseFloat(item?.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return;
    const full = String(item.display_name || '').trim();
    if (!full) return;
    const parts = full.split(',').map((p) => p.trim()).filter(Boolean);
    out.push({
      lat,
      lng,
      label: parts.slice(0, 2).join(', ').slice(0, 120),
      detail: parts.slice(2, 5).join(', ').slice(0, 140),
    });
  });
  return out;
}

const el = (tag, className, text) => {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text !== undefined) n.textContent = text;
  return n;
};

const stopIcon = (isFav) =>
  L.divIcon({
    className: 'stop-marker',
    html: `<div style="width:30px;height:30px;border-radius:50%;background:${isFav ? '#f1c40f' : '#1e6fff'};
      color:#fff;display:flex;align-items:center;justify-content:center;border:2px solid #fff;
      box-shadow:0 2px 6px rgba(0,0,0,.35);font-size:14px;"><i class="fa-solid fa-bus"></i></div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -14],
  });

const addressIcon = () =>
  L.divIcon({
    className: 'stop-marker address-marker',
    html: '<div class="address-pin"><i class="fa-solid fa-location-dot"></i></div>',
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    popupAnchor: [0, -16],
  });

const POPUP_BTN = 'padding:6px 10px;border:0;border-radius:8px;background:#1e6fff;color:#fff;cursor:pointer;';

export default function MapScreen() {
  const { params, query } = useRoute();
  const { showToast, hideToast } = useToast();
  const toast = (msg) => showToast(msg, 'map');

  const screenRef = useRef();
  const mapElRef = useRef();
  const sheetRef = useRef();
  const searchRef = useRef();

  const [text, setText] = useState('');
  const [favorites, setFavorites] = useState(readFavorites);
  const [panelMode, setPanelMode] = useState(null); // 'favoritos' | 'paradas' | 'enderecos' | null
  const [addressResults, setAddressResults] = useState([]);

  // Tudo o que o Leaflet e os popups precisam enxergar "ao vivo" fica em refs.
  const mapRef = useRef(null);
  const baseRef = useRef({ layers: null, current: 'ruas' });
  const stopsLayerRef = useRef(null);
  const markersRef = useRef(new Map());
  const addressMarkerRef = useRef(null);
  const userMarkerRef = useRef(null);
  const geo = useRef({ cache: new Map(), token: 0, abort: null, lastCall: 0 });
  const live = useRef({});
  live.current.favorites = favorites;
  live.current.panelMode = panelMode;
  live.current.toast = toast;
  live.current.hideToast = hideToast;

  // ---------- Ações (usadas por popups e por eventos; só mexem em refs e setters) ----------
  const toggleFavorite = (id) => {
    const next = new Set(live.current.favorites);
    const wasFav = next.has(id);
    wasFav ? next.delete(id) : next.add(id);
    live.current.favorites = next;
    Auth.writeUserData(FAV_KEY, [...next]);
    setFavorites(next);
    markersRef.current.get(id)?.setIcon(stopIcon(!wasFav));
    live.current.toast(wasFav ? 'Removido dos favoritos' : 'Adicionado aos favoritos');
    return !wasFav;
  };

  const focusStop = (stop) => {
    mapRef.current.flyTo([stop.lat, stop.lng], 16, { duration: 0.8 });
    markersRef.current.get(stop.id)?.openPopup();
  };

  const buildStopPopup = (stop) => {
    const box = el('div');
    box.append(el('strong', '', stop.name), el('br'));
    box.append(el('span', '', `Linhas: ${stop.lines.join(', ')}`), el('br'));
    const label = () => (live.current.favorites.has(stop.id) ? '★ Remover dos favoritos' : '☆ Favoritar');
    const btn = el('button', '', label());
    btn.style.cssText = `margin-top:8px;${POPUP_BTN}`;
    btn.addEventListener('click', () => {
      toggleFavorite(stop.id);
      btn.textContent = label();
    });
    box.appendChild(btn);
    return box;
  };

  const clearAddressMarker = () => {
    if (addressMarkerRef.current) {
      mapRef.current.removeLayer(addressMarkerRef.current);
      addressMarkerRef.current = null;
    }
  };

  const buildAddressPopup = (r) => {
    const box = el('div');
    box.append(el('strong', '', r.label));
    if (r.detail) box.append(el('br'), el('span', '', r.detail));
    const near = nearestStop(r.lat, r.lng);
    if (near) {
      box.append(el('br'), el('span', '', `Parada mais próxima: ${near.stop.name} (${formatDistance(near.dist)})`));
      const btn = el('button', '', 'Ir para a parada');
      btn.style.cssText = `display:block;margin-top:8px;${POPUP_BTN}`;
      btn.addEventListener('click', () => {
        mapRef.current.closePopup();
        focusStop(near.stop);
      });
      box.appendChild(btn);
    }
    return box;
  };

  const focusAddress = (r) => {
    clearAddressMarker();
    addressMarkerRef.current = L.marker([r.lat, r.lng], { icon: addressIcon(), title: r.label, keyboard: true })
      .bindPopup(() => buildAddressPopup(r))
      .addTo(mapRef.current);
    mapRef.current.flyTo([r.lat, r.lng], 17, { duration: 0.8 });
    addressMarkerRef.current.openPopup();
  };

  const closePanel = () => setPanelMode(null);
  const togglePanel = (mode) => setPanelMode((m) => (m === mode ? null : mode));

  const resetView = () => {
    stopsLayerRef.current.clearLayers();
    markersRef.current.forEach((m) => m.addTo(stopsLayerRef.current));
  };

  // ---------- Busca de endereço ----------
  async function geocode(query, token) {
    const g = geo.current;
    const key = normalize(query);
    if (g.cache.has(key)) return g.cache.get(key);

    const wait = g.lastCall + GEO_MIN_INTERVAL - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    if (token !== g.token) return null; // outra busca começou enquanto esperava

    if (g.abort) g.abort.abort();
    const ctrl = new AbortController();
    g.abort = ctrl;
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; ctrl.abort(); }, GEO_TIMEOUT);
    g.lastCall = Date.now();

    const qs = new URLSearchParams({
      format: 'jsonv2',
      q: query,
      limit: String(GEO_LIMIT),
      countrycodes: 'br',
      'accept-language': 'pt-BR',
      viewbox: GEO_VIEWBOX,
      bounded: '1',
    });
    try {
      const res = await fetch(`${GEOCODER}?${qs}`, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
      if (res.status === 429) throw Object.assign(new Error('rate'), { kind: 'rate' });
      if (!res.ok) throw Object.assign(new Error('http'), { kind: 'http' });
      const results = parseGeoResults(await res.json());
      g.cache.set(key, results);
      return results;
    } catch (err) {
      if (err.kind) throw err;
      if (err.name === 'AbortError') {
        if (timedOut) throw Object.assign(err, { kind: 'timeout' });
        return null; // cancelada por uma busca mais nova
      }
      throw Object.assign(err, { kind: 'network' });
    } finally {
      clearTimeout(timer);
      if (g.abort === ctrl) g.abort = null;
    }
  }

  async function searchAddress(query) {
    const g = geo.current;
    const token = ++g.token;
    toast('Buscando endereço…');
    let results;
    try {
      results = await geocode(query, token);
    } catch (err) {
      if (token === g.token) toast(GEO_MESSAGES[err.kind] || GEO_MESSAGES.network);
      return;
    }
    if (token !== g.token || results === null || !mapRef.current) return; // resposta antiga: ignora
    live.current.hideToast();
    if (!results.length) return toast('Nenhuma parada, linha ou endereço encontrado na região do Recife.');

    if (results.length === 1) {
      closePanel();
      return focusAddress(results[0]);
    }
    setAddressResults(results);
    setPanelMode('enderecos');
    mapRef.current.flyToBounds(L.latLngBounds(results.map((r) => [r.lat, r.lng])), { padding: [60, 60], maxZoom: 16 });
  }

  function search(query) {
    const g = geo.current;
    g.token++; // qualquer busca nova invalida uma busca de endereço em andamento
    if (g.abort) g.abort.abort();
    clearAddressMarker();
    if (live.current.panelMode === 'enderecos') closePanel();

    const q = normalize(query);
    if (!q) return resetView();

    const found = STOPS.filter(
      (s) => normalize(s.name).includes(q) || s.lines.some((l) => normalize(l).includes(q))
    );

    if (!found.length) {
      // Sem resultado local: volta a mostrar todas as paradas (não deixa a busca anterior filtrando o mapa)
      resetView();
      // Só números curtos são número de linha: não vale geocodificar
      if (/^\d{1,4}$/.test(q)) return toast('Nenhuma parada ou linha encontrada.');
      if (q.length < 3) return toast('Digite pelo menos 3 letras para buscar.');
      return searchAddress(query.trim());
    }

    stopsLayerRef.current.clearLayers();
    found.forEach((s) => markersRef.current.get(s.id).addTo(stopsLayerRef.current));

    if (found.length === 1) focusStop(found[0]);
    else mapRef.current.flyToBounds(L.latLngBounds(found.map((s) => [s.lat, s.lng])), { padding: [60, 60] });
  }
  live.current.buildStopPopup = buildStopPopup;
  live.current.search = search;

  // ---------- Criação do mapa (uma vez) ----------
  useEffect(() => {
    const map = L.map(mapElRef.current, { zoomControl: false }).setView(RECIFE, 13);
    mapRef.current = map;

    const layers = {
      ruas: L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        className: 'tiles-ruas', // permite escurecer só esta camada no modo escuro
        attribution: '&copy; OpenStreetMap',
      }),
      satelite: L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        { maxZoom: 19, attribution: 'Tiles &copy; Esri' }
      ),
    };
    baseRef.current = { layers, current: 'ruas' };
    layers.ruas.addTo(map);

    const stopsLayer = L.layerGroup().addTo(map);
    stopsLayerRef.current = stopsLayer;
    const markers = markersRef.current;
    markers.clear();
    STOPS.forEach((stop) => {
      const m = L.marker([stop.lat, stop.lng], {
        icon: stopIcon(live.current.favorites.has(stop.id)),
        title: stop.name,
        keyboard: true,
      }).bindPopup(() => live.current.buildStopPopup(stop));
      markers.set(stop.id, m);
      m.addTo(stopsLayer);
    });

    const geoState = geo.current;
    return () => {
      geoState.token++;
      if (geoState.abort) geoState.abort.abort();
      map.remove();
      mapRef.current = null;
      stopsLayerRef.current = null;
      addressMarkerRef.current = null;
      userMarkerRef.current = null;
      markers.clear();
    };
  }, []);

  // ---------- Entrada na tela (#mapa?parada= / ?linha= / ?q=) ----------
  const stopParam = STOPS.find((s) => s.id === params.get('parada'));
  const fromLine = params.get('linha');
  const backHref = stopParam && fromLine ? `#linha?linha=${encodeURIComponent(fromLine)}` : '#inicio';

  useEffect(() => {
    const p = new URLSearchParams(query);
    const stop = STOPS.find((s) => s.id === p.get('parada'));
    if (stop) {
      resetView();
      setText(stop.name);
      const t = setTimeout(() => {
        const map = mapRef.current;
        if (!map) return;
        map.invalidateSize();
        map.setView([stop.lat, stop.lng], 17, { animate: false });
        markersRef.current.get(stop.id)?.openPopup();
      }, 30);
      return () => clearTimeout(t);
    }
    const initial = p.get('linha') || p.get('q') || '';
    setText(initial);
    if (initial) live.current.search(initial);
    else resetView();
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  // Ícones das paradas acompanham os favoritos
  useEffect(() => {
    markersRef.current.forEach((m, id) => m.setIcon(stopIcon(favorites.has(id))));
  }, [favorites]);

  // A atribuição do OpenStreetMap/Leaflet precisa ficar sempre visível (exigência da licença).
  // O painel inferior cobre o canto de baixo do mapa, então a altura dele vai para --sheet-h
  // e o CSS sobe a atribuição por essa medida (painel aberto, fechado ou com a tela girada).
  useEffect(() => {
    const sheet = sheetRef.current;
    const screen = screenRef.current;
    const sync = () => screen.style.setProperty('--sheet-h', `${Math.ceil(sheet.getBoundingClientRect().height)}px`);
    sync();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(sync);
    ro.observe(sheet);
    return () => ro.disconnect();
  }, []);

  // ---------- Controles ----------
  const onLocate = () => {
    let locationOff = false;
    try { locationOff = localStorage.getItem('painel:localizacao') === '0'; } catch { /* segue */ }
    if (locationOff) return toast('Localização desativada em Configurações.');
    if (!navigator.geolocation) return toast('Geolocalização não suportada neste navegador.');
    toast('Buscando sua localização...');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const map = mapRef.current;
        if (!map) return;
        const pos = [coords.latitude, coords.longitude];
        userMarkerRef.current?.remove();
        userMarkerRef.current = L.circleMarker(pos, {
          radius: 8, color: '#fff', weight: 3, fillColor: '#1e6fff', fillOpacity: 1,
        }).addTo(map);
        map.flyTo(pos, 16);
      },
      (err) =>
        toast(err.code === err.PERMISSION_DENIED
          ? 'Permissão de localização negada.'
          : 'Não foi possível obter sua localização.'),
      { enableHighAccuracy: true, timeout: 10_000 }
    );
  };

  const onLayer = () => {
    const map = mapRef.current;
    const b = baseRef.current;
    map.removeLayer(b.layers[b.current]);
    b.current = b.current === 'ruas' ? 'satelite' : 'ruas';
    b.layers[b.current].addTo(map).bringToBack();
    toast(b.current === 'ruas' ? 'Camada: ruas' : 'Camada: satélite');
  };

  const onClear = () => {
    setText('');
    search('');
    searchRef.current?.focus();
  };

  // ---------- Painel ----------
  const stopRows = panelMode === 'favoritos' ? STOPS.filter((s) => favorites.has(s.id)) : STOPS;

  return (
    <div id="screen-map" ref={screenRef} className="app-container map-screen">
      <div className="map-view">
        <div className="map-placeholder" id="map" ref={mapElRef} style={{ position: 'absolute', inset: 0 }}></div>
        <div className="floating-search-bar" style={{ zIndex: 1000 }}>
          <a href={backHref} className="back-btn" aria-label="Voltar">
            <i className="fa-solid fa-arrow-left"></i>
          </a>
          <input
            ref={searchRef}
            type="text"
            placeholder="Buscar endereço, linha de ônibus..."
            aria-label="Buscar endereço, parada ou linha de ônibus"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') search(text); }}
          />
          <button type="button" className="clear-btn" aria-label="Limpar busca" onClick={onClear}><i className="fa-solid fa-xmark"></i></button>
        </div>
        <div className="floating-controls" style={{ zIndex: 1000 }}>
          <button type="button" className="control-btn" aria-label="Minha localização" onClick={onLocate}><i className="fa-solid fa-location-crosshairs"></i></button>
          <button type="button" className="control-btn" aria-label="Trocar camada do mapa" onClick={onLayer}><i className="fa-solid fa-layer-group"></i></button>
        </div>
      </div>
      <div className="bottom-sheet" ref={sheetRef} style={{ zIndex: 1000 }}>
        <div className="drag-handle" style={{ cursor: 'pointer' }} onClick={closePanel}></div>
        <div className="bottom-actions-grid">
          <button type="button" className={`sheet-button${panelMode === 'favoritos' ? ' active' : ''}`} onClick={() => togglePanel('favoritos')}>
            <i className="fa-regular fa-star"></i> favoritos
          </button>
          <button type="button" className={`sheet-button${panelMode === 'paradas' ? ' active' : ''}`} onClick={() => togglePanel('paradas')}>
            <i className="fa-solid fa-bus"></i> Paradas
          </button>
        </div>
        <div className="sheet-list" hidden={panelMode === null} style={{ maxHeight: '40vh', overflowY: 'auto', marginTop: '12px' }}>
          {panelMode === 'enderecos' && (
            <>
              <p style={{ color: '#fff', opacity: 0.85, padding: '4px 12px 8px', fontSize: '.85rem' }}>Encontramos mais de um endereço. Escolha um:</p>
              {addressResults.map((r, i) => (
                <button key={`${r.lat},${r.lng},${i}`} type="button" className="sheet-row" style={ROW_STYLE} onClick={() => { closePanel(); focusAddress(r); }}>
                  <span>
                    <strong>{r.label}</strong>
                    {r.detail && (<><br /><small>{r.detail}</small></>)}
                  </span>
                </button>
              ))}
            </>
          )}
          {(panelMode === 'favoritos' || panelMode === 'paradas') && (
            stopRows.length
              ? stopRows.map((stop) => (
                <button key={stop.id} type="button" className="sheet-row" style={ROW_STYLE} onClick={() => focusStop(stop)}>
                  <span><strong>{stop.name}</strong><br /><small>Linhas: {stop.lines.join(', ')}</small></span>
                  <span>{favorites.has(stop.id) ? '★' : ''}</span>
                </button>
              ))
              : <p style={{ textAlign: 'center', color: '#fff', opacity: 0.85, padding: '12px' }}>Você ainda não tem favoritos. Toque em uma parada no mapa para favoritar.</p>
          )}
        </div>
      </div>
    </div>
  );
}
