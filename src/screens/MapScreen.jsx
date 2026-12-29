import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import * as Auth from '../lib/auth.js';
import { useAuth } from '../lib/AuthContext.jsx';
import * as Cloud from '../lib/cloud.js';
import { makeQueue, syncSet } from '../lib/favSync.js';
import { useData } from '../lib/DataContext.jsx';
import { loadGtfs } from '../lib/gtfs.js';
import { stopLabel } from '../lib/lines.js';
import { stopOriginal } from '../lib/paradasNomes.js';
import { normalize } from '../lib/text.js';
import { RECIFE } from '../data/stops.js';
import { useRoute, getBackHash, markBack } from '../lib/router.js';
import { useToast } from '../lib/ToastContext.jsx';

/**
 * Mapa (#mapa) - Leaflet + OpenStreetMap
 *  - Paradas reais do GTFS (terminais sempre; as demais só com zoom 15 ou mais) com popup e botão de favoritar
 *  - Traçado e paradas de uma linha (?linha=201)
 *  - Geolocalização, camada ruas/satélite
 *  - Busca por parada, linha ou endereço (também via ?q= e ?linha=). Endereços usam o Nominatim
 *    (busca do OpenStreetMap), só depois de não achar parada/linha e só quando o usuário aperta Enter
 *  - Painel inferior com listas
 *
 * O Leaflet é imperativo: o mapa, os marcadores e os popups ficam em refs e são criados/removidos nos efeitos;
 * o restante (barra de busca, botões, painel) é React.
 */
const FAV_KEY = 'painel:favoritos';
const DOTS_MIN_ZOOM = 15; // paradas sem nome só aparecem a partir deste zoom (são milhares)
const MAX_LINE_ROWS = 40;
const DIR_COLORS = ['#8000D6', '#00897B']; // ida e volta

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

function nearestStop(stops, lat, lng) {
  let best = null;
  stops.forEach((s) => {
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
      box-shadow:0 2px 6px rgba(0,0,0,.35);font-size:14px;"><i aria-hidden="true" class="fa-solid fa-bus"></i></div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -14],
  });

const DOT_BASE = { radius: 6, color: '#fff', weight: 2, fillOpacity: 1 };
const dotStyle = (isFav) => ({ ...DOT_BASE, fillColor: isFav ? '#f1c40f' : '#1e6fff' });

const addressIcon = () =>
  L.divIcon({
    className: 'stop-marker address-marker',
    html: '<div class="address-pin"><i aria-hidden="true" class="fa-solid fa-location-dot"></i></div>',
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    popupAnchor: [0, -16],
  });

export default function MapScreen() {
  const { params, query } = useRoute();
  const { showToast, hideToast } = useToast();
  const { user } = useAuth();
  const toast = (msg) => showToast(msg, 'map');
  const { buses, paradas, status } = useData();
  const ready = status === 'ready';

  const screenRef = useRef();
  const mapElRef = useRef();
  const sheetRef = useRef();
  const searchRef = useRef();

  const [text, setText] = useState('');
  const [favorites, setFavorites] = useState(readFavorites);
  const chipRef = useRef(null);
  const favQueue = useRef(makeQueue());
  const favSynced = useRef(false); // a primeira leitura da conta já chegou?
  const favDirty = useRef(new Map()); // paradas mexidas antes disso: id -> desejado
  const [panelMode, setPanelMode] = useState(null); // 'favoritos' | 'paradas' | 'enderecos' | 'linhas' | null
  const [addressResults, setAddressResults] = useState([]);
  const [lineResults, setLineResults] = useState([]);
  const [activeLine, setActiveLine] = useState(null); // linha desenhada no mapa

  // Paradas reais: [{ id, lat, lng, name, pin, terminal }] (pin = já tinha nome no GTFS: ganha pino e entra na lista; as demais viram pontos no zoom alto) e, para cada parada, as linhas que passam por ela
  const stops = useMemo(
    () => (paradas ? Object.entries(paradas).map(([id, v]) => ({ id, lat: v[0], lng: v[1], name: v[2], pin: !!stopOriginal(id, paradas), terminal: v[3] === 1 })) : []),
    [paradas]
  );
  const stopById = useMemo(() => new Map(stops.map((st) => [st.id, st])), [stops]);
  const linesByStop = useMemo(() => {
    const m = new Map();
    buses.forEach((b) => b.sentidos.forEach((sn) => sn.paradas.forEach((id) => {
      const arr = m.get(id) || (m.set(id, []), m.get(id));
      if (arr[arr.length - 1] !== b.line && !arr.includes(b.line)) arr.push(b.line);
    })));
    return m;
  }, [buses]);

  // Tudo o que o Leaflet e os popups precisam enxergar "ao vivo" fica em refs.
  const mapRef = useRef(null);
  const baseRef = useRef({ layers: null, current: 'ruas' });
  const stopsLayerRef = useRef(null); // terminais/estações, resultados de busca e paradas da linha
  const dotsLayerRef = useRef(null); // paradas sem nome (só com zoom alto)
  const lineLayerRef = useRef(null); // traçado da linha
  const modeRef = useRef('all'); // 'all' | 'filter' | 'line'
  const markersRef = useRef(new Map());
  const addressMarkerRef = useRef(null);
  const userMarkerRef = useRef(null);
  const lineToken = useRef(0);
  const geo = useRef({ cache: new Map(), token: 0, abort: null, lastCall: 0 });
  const live = useRef({});
  live.current.favorites = favorites;
  live.current.userId = user.id;
  live.current.panelMode = panelMode;
  live.current.toast = toast;
  live.current.hideToast = hideToast;
  live.current.stops = stops;
  live.current.stopById = stopById;
  live.current.linesByStop = linesByStop;
  live.current.buses = buses;

  const setFavMarker = (id, isFav) => {
    const m = markersRef.current.get(id);
    if (!m) return;
    if (m.setIcon) m.setIcon(stopIcon(isFav));
    else m.setStyle(dotStyle(isFav));
  };

  // ---------- Ações (usadas por popups e por eventos; só mexem em refs e setters) ----------
  // Paradas favoritas: o servidor (conta) é a fonte da verdade; o armazenamento local abre rápido e vale sem rede.
  const setFav = (id, value) => {
    const next = new Set(live.current.favorites);
    value ? next.add(id) : next.delete(id);
    live.current.favorites = next;
    Auth.writeUserData(FAV_KEY, [...next]);
    setFavorites(next);
    setFavMarker(id, value);
    live.current.popupLabels?.get(id)?.(); // o botão do popup acompanha (inclusive quando uma gravação falha e desfaz)
  };

  const toggleFavorite = (id) => {
    const wasFav = live.current.favorites.has(id);
    setFav(id, !wasFav);
    live.current.toast(wasFav ? 'Parada removida das favoritas' : 'Parada adicionada às favoritas');
    if (!favSynced.current) favDirty.current.set(id, !wasFav);
    if (Cloud.CLOUD) {
      favQueue.current(() => (wasFav ? Cloud.removeFromSet('stops', live.current.userId, id) : Cloud.addToSet('stops', live.current.userId, [id]))).then((r) => {
        if (r.ok) return;
        favDirty.current.delete(id);
        setFav(id, wasFav); // não salvou: desfaz para o mapa não mentir
        live.current.toast('Não foi possível salvar. Verifique a conexão e tente de novo.');
      });
    }
    return !wasFav;
  };

  const syncDots = () => {
    const map = mapRef.current;
    const dots = dotsLayerRef.current;
    if (!map || !dots) return;
    const want = modeRef.current === 'all' && map.getZoom() >= DOTS_MIN_ZOOM;
    if (want && !map.hasLayer(dots)) dots.addTo(map);
    if (!want && map.hasLayer(dots)) map.removeLayer(dots);
  };

  const showMarker = (id) => {
    const m = markersRef.current.get(id);
    if (m && !stopsLayerRef.current.hasLayer(m) && !(dotsLayerRef.current.hasLayer(m) && mapRef.current.hasLayer(dotsLayerRef.current))) m.addTo(stopsLayerRef.current);
    return m;
  };

  const focusStop = (stop) => {
    showMarker(stop.id);
    mapRef.current.flyTo([stop.lat, stop.lng], 17, { duration: 0.8 });
    const m = markersRef.current.get(stop.id);
    if (m) setTimeout(() => m.openPopup(), 850);
  };

  const buildStopPopup = (stop) => {
    const box = el('div');
    box.append(el('strong', '', stop.name || `Parada ${stop.id}`), el('br'));
    const lines = live.current.linesByStop.get(stop.id) || [];
    if (lines.length) {
      const sorted = [...lines].sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }));
      const shown = sorted.slice(0, 8).join(', ');
      box.append(el('span', '', `Linhas: ${shown}${sorted.length > 8 ? ` e mais ${sorted.length - 8}` : ''}`), el('br'));
    }
    const label = () => (live.current.favorites.has(stop.id) ? '★ Remover das favoritas' : '☆ Favoritar parada');
    const btn = el('button', 'popup-btn', label());
    (live.current.popupLabels ||= new Map()).set(stop.id, () => { btn.textContent = label(); });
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
    const near = nearestStop(live.current.stops, r.lat, r.lng);
    if (near) {
      box.append(el('br'), el('span', '', `Parada mais próxima: ${near.stop.name || `Parada ${near.stop.id}`} (${formatDistance(near.dist)})`));
      const btn = el('button', 'popup-btn block', 'Ir para a parada');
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

  /** Volta ao mapa completo: terminais sempre, demais paradas com zoom alto, sem traçado de linha. */
  const resetView = () => {
    lineToken.current++;
    modeRef.current = 'all';
    setActiveLine(null);
    lineLayerRef.current.clearLayers();
    stopsLayerRef.current.clearLayers();
    markersRef.current.forEach((m, id) => {
      const st = live.current.stopById.get(id);
      if (st && st.pin) m.addTo(stopsLayerRef.current);
    });
    syncDots();
  };

  /** Mostra só as paradas dadas (resultado de busca). */
  const filterView = (list) => {
    lineToken.current++;
    modeRef.current = 'filter';
    setActiveLine(null);
    lineLayerRef.current.clearLayers();
    stopsLayerRef.current.clearLayers();
    list.forEach((st) => markersRef.current.get(st.id)?.addTo(stopsLayerRef.current));
    syncDots();
  };

  /** Desenha o traçado (ida e volta) e as paradas de uma linha. */
  const showLine = async (bus) => {
    const token = ++lineToken.current;
    let trajetos;
    try {
      trajetos = await loadGtfs('trajetos');
    } catch {
      return live.current.toast('Não foi possível carregar o traçado da linha.');
    }
    const map = mapRef.current;
    if (token !== lineToken.current || !map) return; // outra ação começou enquanto carregava
    modeRef.current = 'line';
    clearAddressMarker();
    setActiveLine(bus);
    lineLayerRef.current.clearLayers();
    stopsLayerRef.current.clearLayers();
    syncDots();
    const bounds = [];
    bus.sentidos.forEach((sn) => {
      const pts = trajetos[sn.trajeto];
      if (pts && pts.length) {
        L.polyline(pts, { color: DIR_COLORS[sn.sentido] || DIR_COLORS[0], weight: 5, opacity: 0.85, interactive: false }).addTo(lineLayerRef.current);
        pts.forEach((pt) => bounds.push(pt));
      }
      sn.paradas.forEach((id) => {
        markersRef.current.get(id)?.addTo(stopsLayerRef.current);
        const st = live.current.stopById.get(id);
        if (st && !pts?.length) bounds.push([st.lat, st.lng]);
      });
    });
    if (bounds.length) map.flyToBounds(L.latLngBounds(bounds), { padding: [50, 50], duration: 0.8 });
  };
  live.current.showLine = showLine;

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
    if (live.current.panelMode === 'enderecos' || live.current.panelMode === 'linhas') closePanel();

    const q = normalize(query);
    if (!q) return resetView();

    const all = live.current.buses;
    const isDigits = /^\d{1,4}$/.test(q);
    // texto com menos de 3 letras casaria com quase tudo: só números curtos (linhas) valem
    if (!isDigits && q.length < 3) {
      resetView();
      return toast('Digite pelo menos 3 letras para buscar.');
    }

    // 1) número de linha exato
    const exact = isDigits ? all.find((b) => b.line === q) : null;
    if (exact) return showLine(exact);

    // 2) parada com nome (terminais e estações)
    const foundStops = isDigits ? [] : live.current.stops.filter((st) => st.name && normalize(st.name).includes(q));
    if (foundStops.length) {
      filterView(foundStops);
      if (foundStops.length === 1) focusStop(foundStops[0]);
      else mapRef.current.flyToBounds(L.latLngBounds(foundStops.map((st) => [st.lat, st.lng])), { padding: [60, 60] });
      return undefined;
    }

    // 3) linhas pelo começo do número ou pelo nome/destino
    const foundLines = all.filter((b) => (isDigits ? b.line.startsWith(q) : b.haystack.includes(q)));
    if (foundLines.length === 1) return showLine(foundLines[0]);
    if (foundLines.length) {
      resetView();
      setLineResults(foundLines);
      return setPanelMode('linhas');
    }

    // 4) nada local: volta a mostrar todas as paradas (não deixa a busca anterior filtrando o mapa)
    resetView();
    // Só números curtos são número de linha: não vale geocodificar
    if (isDigits) return toast('Nenhuma parada ou linha encontrada.');
    return searchAddress(query.trim());
  }
  live.current.buildStopPopup = buildStopPopup;
  live.current.search = search;
  live.current.resetView = resetView;

  // ---------- Criação do mapa (uma vez) ----------
  useEffect(() => {
    const map = L.map(mapElRef.current, { zoomControl: false, preferCanvas: true }).setView(RECIFE, 13);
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

    lineLayerRef.current = L.layerGroup().addTo(map);
    stopsLayerRef.current = L.layerGroup().addTo(map);
    dotsLayerRef.current = L.layerGroup();
    map.on('zoomend', syncDots);

    const geoState = geo.current;
    const markers = markersRef.current;
    return () => {
      geoState.token++;
      if (geoState.abort) geoState.abort.abort();
      lineToken.current++;
      map.remove();
      mapRef.current = null;
      stopsLayerRef.current = null;
      dotsLayerRef.current = null;
      lineLayerRef.current = null;
      addressMarkerRef.current = null;
      userMarkerRef.current = null;
      markers.clear();
    };
  }, []);

  // ---------- Marcadores das paradas (quando os dados chegam) ----------
  useEffect(() => {
    if (!ready || !mapRef.current || !stops.length) return undefined;
    const markers = markersRef.current;
    markers.clear();
    stopsLayerRef.current.clearLayers();
    dotsLayerRef.current.clearLayers();
    stops.forEach((stop) => {
      const fav = live.current.favorites.has(stop.id);
      const popup = () => live.current.buildStopPopup(stop);
      let m;
      if (stop.pin) {
        m = L.marker([stop.lat, stop.lng], { icon: stopIcon(fav), title: stop.name, keyboard: false }).bindPopup(popup);
        m.addTo(stopsLayerRef.current);
      } else {
        m = L.circleMarker([stop.lat, stop.lng], dotStyle(fav)).bindPopup(popup);
        m.addTo(dotsLayerRef.current);
      }
      markers.set(stop.id, m);
    });
    syncDots();
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, stops]);

  // Lê a conta ao abrir o mapa (e sobe o que já estava só neste navegador, uma vez)
  useEffect(() => {
    if (!Cloud.CLOUD) return undefined;
    let alive = true;
    syncSet({ kind: 'stops', userId: user.id, base: FAV_KEY }).then((set) => {
      if (!alive) return;
      if (set) {
        favDirty.current.forEach((want, id) => (want ? set.add(id) : set.delete(id)));
        Auth.writeUserData(FAV_KEY, [...set]);
        live.current.favorites = set;
        setFavorites(new Set(set));
        favSynced.current = true;
      }
      favDirty.current.clear();
    });
    return () => { alive = false; };
  }, [user.id]);

  // O cartão da linha cresce conforme o nome; os botões flutuantes descem junto (celular) para não ficarem por cima dele
  useEffect(() => {
    const chip = chipRef.current;
    if (!activeLine || !chip) return undefined;
    const box = chip.parentElement;
    const update = () => box.style.setProperty('--chip-bottom', `${chip.offsetTop + chip.offsetHeight}px`);
    update();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(update);
    ro.observe(chip);
    return () => ro.disconnect();
  }, [activeLine]);

  // #mapa?painel=favoritas abre direto a lista de paradas favoritas (atalho do Perfil)
  useEffect(() => {
    if (new URLSearchParams(query).get('painel') === 'favoritas') setPanelMode('favoritos');
  }, [query]);

  // grava a linha escolhida no endereço antes de sair, para o Voltar trazer o mapa com ela
  const keepLine = () => window.history.replaceState(null, '', `#mapa?linha=${encodeURIComponent(activeLine.line)}`);

  // ---------- Entrada na tela (#mapa?parada= / ?linha= / ?q=) ----------
  const fromLine = params.get('linha');
  const stopParam = stopById.get(params.get('parada'));
  const backHref = getBackHash(['inicio', 'linhas', 'linha', 'planejar', 'perfil'], '#inicio');

  useEffect(() => {
    if (!ready || !markersRef.current.size) return undefined;
    const p = new URLSearchParams(query);
    const stop = live.current.stopById.get(p.get('parada'));
    if (stop) {
      resetView();
      setText(stop.name || `Parada ${stop.id}`);
      const t = setTimeout(() => {
        const map = mapRef.current;
        if (!map) return;
        map.invalidateSize();
        map.setView([stop.lat, stop.lng], 17, { animate: false });
        showMarker(stop.id);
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
  }, [query, ready, stops]);

  // Ícones das paradas acompanham os favoritos
  useEffect(() => {
    markersRef.current.forEach((_m, id) => setFavMarker(id, favorites.has(id)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [favorites, stops]);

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
  const namedStops = useMemo(() => stops.filter((st) => st.pin).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')), [stops]);
  const stopRows = panelMode === 'favoritos' ? [...favorites].map((id) => stopById.get(id)).filter(Boolean) : namedStops;
  const linesText = (id) => {
    const l = (linesByStop.get(id) || []).slice().sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }));
    return l.length ? `Linhas: ${l.slice(0, 6).join(', ')}${l.length > 6 ? ` e mais ${l.length - 6}` : ''}` : '';
  };

  return (
    <main id="screen-map" ref={screenRef} className="app-container map-screen">
      <h1 className="sr-only">Mapa de linhas</h1>
      <div className={`map-view${activeLine ? ' has-chip' : ''}`}>
        <div className="map-placeholder" id="map" ref={mapElRef}></div>
        <div className="floating-search-bar">
          <a href={backHref} className="back-btn" aria-label="Voltar" onClick={markBack}>
            <i className="fa-solid fa-arrow-left" aria-hidden="true"></i>
          </a>
          <input
            ref={searchRef}
            type="text"
            placeholder="Buscar endereço, linha de ônibus..."
            aria-label="Buscar endereço, parada ou linha de ônibus"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && ready) search(text); }}
          />
          <button type="button" className="clear-btn" aria-label="Limpar busca" onClick={onClear}><i className="fa-solid fa-xmark" aria-hidden="true"></i></button>
        </div>
        {!ready && <p className="map-loading" role="status" aria-live="polite"><i className="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Carregando paradas…</p>}
        {activeLine && (
          <div className="line-chip" id="line-chip" ref={chipRef}>
            <span className="line-chip-badge" style={{ background: activeLine.color }}>{activeLine.line}</span>
            <span className="line-chip-text">
              <strong>{activeLine.name}</strong>
              <small><span style={{ color: DIR_COLORS[0] }}>●</span> ida <span style={{ color: DIR_COLORS[1] }}>●</span> volta</small>
            </span>
            <a href={`#linha?linha=${encodeURIComponent(activeLine.line)}`} className="line-chip-link" onClick={keepLine}>Detalhes</a>
          </div>
        )}
        <div className="floating-controls">
          <button type="button" className="control-btn" aria-label="Minha localização" onClick={onLocate}><i className="fa-solid fa-location-crosshairs" aria-hidden="true"></i></button>
          <button type="button" className="control-btn" aria-label="Trocar camada do mapa" onClick={onLayer}><i className="fa-solid fa-layer-group" aria-hidden="true"></i></button>
        </div>
        <div className="floating-controls zoom-controls" role="group" aria-label="Zoom do mapa">
          <button type="button" className="control-btn" id="zoom-in" aria-label="Aproximar o mapa" onClick={() => mapRef.current?.zoomIn()}><i className="fa-solid fa-plus" aria-hidden="true"></i></button>
          <button type="button" className="control-btn" id="zoom-out" aria-label="Afastar o mapa" onClick={() => mapRef.current?.zoomOut()}><i className="fa-solid fa-minus" aria-hidden="true"></i></button>
        </div>
      </div>
      <div className="bottom-sheet" ref={sheetRef} onKeyDown={(e) => { if (e.key === 'Escape' && panelMode !== null) { e.stopPropagation(); closePanel(); } }}>
        <button type="button" className="drag-handle" id="sheet-fechar" aria-label="Fechar painel" disabled={panelMode === null} onClick={closePanel}></button>
        <div className="bottom-actions-grid">
          <button type="button" className={`sheet-button${panelMode === 'favoritos' ? ' active' : ''}`} aria-label="Paradas favoritas" aria-pressed={panelMode === 'favoritos'} onClick={() => togglePanel('favoritos')}>
            <i className="fa-regular fa-star" aria-hidden="true"></i> Favoritas
          </button>
          <button type="button" className={`sheet-button${panelMode === 'paradas' ? ' active' : ''}`} aria-pressed={panelMode === 'paradas'} onClick={() => togglePanel('paradas')}>
            <i className="fa-solid fa-bus" aria-hidden="true"></i> Paradas
          </button>
        </div>
        <div className="sheet-list" hidden={panelMode === null}>
          {panelMode === 'enderecos' && (
            <>
              <p className="sheet-msg">Encontramos mais de um endereço. Escolha um:</p>
              {addressResults.map((r, i) => (
                <button key={`${r.lat},${r.lng},${i}`} type="button" className="sheet-row" onClick={() => { closePanel(); focusAddress(r); }}>
                  <span>
                    <strong>{r.label}</strong>
                    {r.detail && (<><br /><small>{r.detail}</small></>)}
                  </span>
                </button>
              ))}
            </>
          )}
          {panelMode === 'linhas' && (
            <>
              <p className="sheet-msg">
                {lineResults.length > MAX_LINE_ROWS ? `${lineResults.length} linhas encontradas (mostrando ${MAX_LINE_ROWS}). Refine a busca ou escolha:` : 'Escolha uma linha para ver o traçado:'}
              </p>
              {lineResults.slice(0, MAX_LINE_ROWS).map((b) => (
                <button key={b.line} type="button" className="sheet-row" onClick={() => { closePanel(); setText(b.line); showLine(b); }}>
                  <span><strong>{b.line}</strong> · {b.name}</span>
                </button>
              ))}
            </>
          )}
          {(panelMode === 'favoritos' || panelMode === 'paradas') && (
            stopRows.length
              ? stopRows.map((stop) => (
                <button key={stop.id} type="button" className="sheet-row" onClick={() => focusStop(stop)}>
                  <span><strong>{stopLabel(stop.id, paradas || {})}</strong><br /><small>{linesText(stop.id)}</small></span>
                  <span>{favorites.has(stop.id) ? '★' : ''}</span>
                </button>
              ))
              : <p className="sheet-msg center">Você ainda não tem paradas favoritas. Toque em uma parada no mapa para favoritar.</p>
          )}
        </div>
      </div>
    </main>
  );
}
