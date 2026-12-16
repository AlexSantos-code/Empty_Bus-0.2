'use strict';

/**
 * Empty-Bus - tela do mapa
 * Usa Leaflet + OpenStreetMap.
 *  - Mapa interativo centrado no Recife
 *  - Paradas (mock) com popup e botão de favoritar
 *  - Favoritos persistidos em localStorage
 *  - Geolocalização do usuário
 *  - Alternância de camada (ruas / satélite)
 *  - Busca por parada, linha ou endereço (também via ?q= e ?linha=). Endereços usam o Nominatim
 *    (busca do OpenStreetMap), só depois de não achar parada/linha e só quando o usuário aperta Enter
 *  - Bottom sheet com listas
 *
 * As coordenadas são aproximadas e servem de exemplo: troque STOPS por dados da sua API.
 */
(() => {
  // ---------- Dados (mock) ----------
  const STOPS = [
    { id: 'ti-joana-bezerra', name: 'Terminal Integrado Joana Bezerra', lat: -8.0716, lng: -34.8894, lines: ['307'] },
    { id: 'terminal-central', name: 'Terminal Central', lat: -8.0631, lng: -34.8808, lines: ['201'] },
    { id: 'boa-vista', name: 'Boa Vista', lat: -8.0589, lng: -34.8896, lines: ['412'] },
    { id: 'derby', name: 'Praça do Derby', lat: -8.0536, lng: -34.8995, lines: ['518', '201'] },
    { id: 'marco-zero', name: 'Marco Zero', lat: -8.0630, lng: -34.8711, lines: ['201', '307'] },
    { id: 'boa-viagem', name: 'Boa Viagem', lat: -8.1190, lng: -34.9000, lines: ['623'] },
  ];
  const RECIFE = [-8.0476, -34.877];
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
  const ROW_STYLE =
    'display:flex;justify-content:space-between;align-items:center;width:100%;padding:12px;' +
    'background:none;border:0;border-bottom:1px solid rgba(255,255,255,.25);text-align:left;cursor:pointer;font:inherit;color:#fff;';

  // ---------- Utilitários ----------
  const $ = (sel, root = document) => root.querySelector(sel);
  const normalize = (s) =>
    String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

  const el = (tag, className, text) => {
    const n = document.createElement(tag);
    if (className) n.className = className;
    if (text !== undefined) n.textContent = text;
    return n;
  };

  // Paradas favoritas são de cada conta (Auth.readUserData/writeUserData guardam em "<chave>:<id>").
  const storage = {
    read() {
      const saved = Auth.readUserData(FAV_KEY, []);
      return new Set(Array.isArray(saved) ? saved.map(String) : []);
    },
    write(set) {
      Auth.writeUserData(FAV_KEY, [...set]);
    },
  };

  const favorites = storage.read();

  // ---------- Toast ----------
  let toastTimer;
  function toast(message) {
    let t = $('#toast');
    if (!t) {
      t = el('div');
      t.id = 'toast';
      t.setAttribute('role', 'status');
      t.style.cssText =
        'position:fixed;left:50%;bottom:110px;transform:translateX(-50%);background:#222;color:#fff;' +
        'padding:10px 16px;border-radius:20px;font-size:14px;z-index:2000;max-width:90%;text-align:center;';
      document.body.appendChild(t);
    }
    t.textContent = message;
    t.style.display = 'block';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (t.style.display = 'none'), 3000);
  }
  function hideToast() {
    clearTimeout(toastTimer);
    const t = $('#toast');
    if (t) t.style.display = 'none';
  }

  // ---------- Elementos ----------
  const mapEl = $('.map-placeholder');
  const searchInput = $('.floating-search-bar input');
  const clearBtn = $('.clear-btn');
  const [locateBtn, layerBtn] = document.querySelectorAll('.control-btn');
  const [favBtn, stopsBtn] = document.querySelectorAll('.sheet-button');
  const sheet = $('.bottom-sheet');
  const handle = $('.drag-handle');

  if (typeof L === 'undefined') {
    toast('Não foi possível carregar o mapa. Verifique sua conexão.');
    return;
  }

  // Garante que o mapa tenha dimensão e que a UI flutue acima das camadas do Leaflet
  mapEl.id = 'map';
  mapEl.style.position = 'absolute';
  mapEl.style.inset = '0';
  [$('.floating-search-bar'), $('.floating-controls'), sheet].forEach((n) => {
    if (n) n.style.zIndex = 1000;
  });

  // ---------- Mapa ----------
  const map = L.map(mapEl, { zoomControl: false }).setView(RECIFE, 13);

  const baseLayers = {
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
  let currentBase = 'ruas';
  baseLayers[currentBase].addTo(map);

  const stopsLayer = L.layerGroup().addTo(map);
  const markers = new Map(); // id -> marker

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

  function buildPopup(stop) {
    const box = el('div');
    box.append(el('strong', '', stop.name), el('br'));
    box.append(el('span', '', `Linhas: ${stop.lines.join(', ')}`), el('br'));

    const btn = el('button', '', favorites.has(stop.id) ? '★ Remover dos favoritos' : '☆ Favoritar');
    btn.style.cssText = 'margin-top:8px;padding:6px 10px;border:0;border-radius:8px;background:#1e6fff;color:#fff;cursor:pointer;';
    btn.addEventListener('click', () => {
      toggleFavorite(stop.id);
      btn.textContent = favorites.has(stop.id) ? '★ Remover dos favoritos' : '☆ Favoritar';
    });
    box.appendChild(btn);
    return box;
  }

  STOPS.forEach((stop) => {
    const m = L.marker([stop.lat, stop.lng], {
      icon: stopIcon(favorites.has(stop.id)),
      title: stop.name,
      keyboard: true,
    }).bindPopup(() => buildPopup(stop));
    markers.set(stop.id, m);
    m.addTo(stopsLayer);
  });

  // ---------- Favoritos ----------
  function toggleFavorite(id) {
    const wasFav = favorites.has(id);
    wasFav ? favorites.delete(id) : favorites.add(id);
    storage.write(favorites);
    markers.get(id)?.setIcon(stopIcon(!wasFav));
    toast(wasFav ? 'Removido dos favoritos' : 'Adicionado aos favoritos');
    if (panelMode) renderPanel();
  }

  // ---------- Painel inferior ----------
  const panel = el('div', 'sheet-list');
  panel.hidden = true;
  panel.style.cssText = 'max-height:40vh;overflow-y:auto;margin-top:12px;';
  sheet.appendChild(panel);
  let panelMode = null; // 'favoritos' | 'paradas' | 'enderecos' | null
  let addressResults = []; // resultados da última busca de endereço com mais de um resultado

  function closePanel() {
    panelMode = null;
    panel.hidden = true;
    favBtn.classList.remove('active');
    stopsBtn.classList.remove('active');
  }

  function focusStop(stop) {
    map.flyTo([stop.lat, stop.lng], 16, { duration: 0.8 });
    markers.get(stop.id)?.openPopup();
  }

  function renderAddressList() {
    panel.replaceChildren();
    const title = el('p', '', 'Encontramos mais de um endereço. Escolha um:');
    title.style.cssText = 'color:#fff;opacity:.85;padding:4px 12px 8px;font-size:.85rem;';
    panel.appendChild(title);
    addressResults.forEach((r) => {
      const row = el('button', 'sheet-row');
      row.type = 'button';
      row.style.cssText = ROW_STYLE;
      const info = el('span');
      info.append(el('strong', '', r.label));
      if (r.detail) info.append(el('br'), el('small', '', r.detail));
      row.append(info);
      row.addEventListener('click', () => {
        closePanel();
        focusAddress(r);
      });
      panel.appendChild(row);
    });
  }

  function renderPanel() {
    if (panelMode === 'enderecos') return renderAddressList();

    const items =
      panelMode === 'favoritos' ? STOPS.filter((s) => favorites.has(s.id)) : STOPS;

    panel.replaceChildren();

    if (!items.length) {
      const p = el('p', '', 'Você ainda não tem favoritos. Toque em uma parada no mapa para favoritar.');
      p.style.cssText = 'text-align:center;color:#fff;opacity:.85;padding:12px;';
      panel.appendChild(p);
      return;
    }

    items.forEach((stop) => {
      const row = el('button', 'sheet-row');
      row.type = 'button';
      row.style.cssText = ROW_STYLE;
      const info = el('span');
      info.append(el('strong', '', stop.name), el('br'), el('small', '', `Linhas: ${stop.lines.join(', ')}`));
      row.append(info, el('span', '', favorites.has(stop.id) ? '★' : ''));
      row.addEventListener('click', () => focusStop(stop));
      panel.appendChild(row);
    });
  }

  function setPanel(mode) {
    panelMode = panelMode === mode ? null : mode;
    panel.hidden = panelMode === null;
    favBtn.classList.toggle('active', panelMode === 'favoritos');
    stopsBtn.classList.toggle('active', panelMode === 'paradas');
    if (panelMode) renderPanel();
  }

  favBtn.addEventListener('click', () => setPanel('favoritos'));
  stopsBtn.addEventListener('click', () => setPanel('paradas'));
  handle.style.cursor = 'pointer';
  handle.addEventListener('click', closePanel);

  // A atribuição do OpenStreetMap/Leaflet precisa ficar sempre visível (exigência da licença).
  // O painel inferior cobre o canto de baixo do mapa, então a altura dele vai para --sheet-h
  // e o CSS sobe a atribuição por essa medida (painel aberto, fechado ou com a tela girada).
  const mapScreen = $('#screen-map');
  const syncSheetHeight = () =>
    mapScreen.style.setProperty('--sheet-h', `${Math.ceil(sheet.getBoundingClientRect().height)}px`);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(syncSheetHeight).observe(sheet);
  syncSheetHeight();

  // ---------- Controles flutuantes ----------
  let userMarker;
  locateBtn.addEventListener('click', () => {
    let locationOff = false;
    try { locationOff = localStorage.getItem('painel:localizacao') === '0'; } catch { /* segue */ }
    if (locationOff) return toast('Localização desativada em Configurações.');
    if (!navigator.geolocation) return toast('Geolocalização não suportada neste navegador.');
    toast('Buscando sua localização...');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const pos = [coords.latitude, coords.longitude];
        userMarker?.remove();
        userMarker = L.circleMarker(pos, {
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
  });

  layerBtn.addEventListener('click', () => {
    map.removeLayer(baseLayers[currentBase]);
    currentBase = currentBase === 'ruas' ? 'satelite' : 'ruas';
    baseLayers[currentBase].addTo(map).bringToBack();
    toast(currentBase === 'ruas' ? 'Camada: ruas' : 'Camada: satélite');
  });

  // ---------- Busca ----------
  const geoCache = new Map(); // consulta normalizada -> resultados
  let geoToken = 0; // identifica a busca mais recente: respostas antigas são ignoradas
  let geoAbort = null;
  let geoLastCall = 0;
  let addressMarker = null;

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

  function clearAddressMarker() {
    if (addressMarker) {
      map.removeLayer(addressMarker);
      addressMarker = null;
    }
  }

  const addressIcon = () =>
    L.divIcon({
      className: 'stop-marker address-marker',
      html: '<div class="address-pin"><i class="fa-solid fa-location-dot"></i></div>',
      iconSize: [34, 34],
      iconAnchor: [17, 17],
      popupAnchor: [0, -16],
    });

  function buildAddressPopup(r) {
    const box = el('div');
    box.append(el('strong', '', r.label));
    if (r.detail) box.append(el('br'), el('span', '', r.detail));
    const near = nearestStop(r.lat, r.lng);
    if (near) {
      box.append(el('br'), el('span', '', `Parada mais próxima: ${near.stop.name} (${formatDistance(near.dist)})`));
      const btn = el('button', '', 'Ir para a parada');
      btn.style.cssText = 'display:block;margin-top:8px;padding:6px 10px;border:0;border-radius:8px;background:#1e6fff;color:#fff;cursor:pointer;';
      btn.addEventListener('click', () => {
        map.closePopup();
        focusStop(near.stop);
      });
      box.appendChild(btn);
    }
    return box;
  }

  function focusAddress(r) {
    clearAddressMarker();
    addressMarker = L.marker([r.lat, r.lng], { icon: addressIcon(), title: r.label, keyboard: true })
      .bindPopup(() => buildAddressPopup(r))
      .addTo(map);
    map.flyTo([r.lat, r.lng], 17, { duration: 0.8 });
    addressMarker.openPopup();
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

  async function geocode(query, token) {
    const key = normalize(query);
    if (geoCache.has(key)) return geoCache.get(key);

    const wait = geoLastCall + GEO_MIN_INTERVAL - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    if (token !== geoToken) return null; // outra busca começou enquanto esperava

    if (geoAbort) geoAbort.abort();
    const ctrl = new AbortController();
    geoAbort = ctrl;
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; ctrl.abort(); }, GEO_TIMEOUT);
    geoLastCall = Date.now();

    const params = new URLSearchParams({
      format: 'jsonv2',
      q: query,
      limit: String(GEO_LIMIT),
      countrycodes: 'br',
      'accept-language': 'pt-BR',
      viewbox: GEO_VIEWBOX,
      bounded: '1',
    });
    try {
      const res = await fetch(`${GEOCODER}?${params}`, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
      if (res.status === 429) throw Object.assign(new Error('rate'), { kind: 'rate' });
      if (!res.ok) throw Object.assign(new Error('http'), { kind: 'http' });
      const results = parseGeoResults(await res.json());
      geoCache.set(key, results);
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
      if (geoAbort === ctrl) geoAbort = null;
    }
  }

  async function searchAddress(query) {
    const token = ++geoToken;
    toast('Buscando endereço…');
    let results;
    try {
      results = await geocode(query, token);
    } catch (err) {
      if (token === geoToken) toast(GEO_MESSAGES[err.kind] || GEO_MESSAGES.network);
      return;
    }
    if (token !== geoToken || results === null) return; // resposta antiga: ignora
    hideToast();
    if (!results.length) return toast('Nenhuma parada, linha ou endereço encontrado na região do Recife.');

    if (results.length === 1) {
      closePanel();
      return focusAddress(results[0]);
    }
    addressResults = results;
    panelMode = 'enderecos';
    panel.hidden = false;
    favBtn.classList.remove('active');
    stopsBtn.classList.remove('active');
    renderPanel();
    map.flyToBounds(L.latLngBounds(results.map((r) => [r.lat, r.lng])), { padding: [60, 60], maxZoom: 16 });
  }

  function search(query) {
    geoToken++; // qualquer busca nova invalida uma busca de endereço em andamento
    if (geoAbort) geoAbort.abort();
    clearAddressMarker();
    if (panelMode === 'enderecos') closePanel();

    const q = normalize(query);
    if (!q) return resetView();

    const found = STOPS.filter(
      (s) => normalize(s.name).includes(q) || s.lines.some((l) => normalize(l).includes(q))
    );

    if (!found.length) {
      // Só números curtos são número de linha: não vale geocodificar
      if (/^\d{1,4}$/.test(q)) return toast('Nenhuma parada ou linha encontrada.');
      if (q.length < 3) return toast('Digite pelo menos 3 letras para buscar.');
      return searchAddress(query.trim());
    }

    stopsLayer.clearLayers();
    found.forEach((s) => markers.get(s.id).addTo(stopsLayer));

    if (found.length === 1) focusStop(found[0]);
    else map.flyToBounds(L.latLngBounds(found.map((s) => [s.lat, s.lng])), { padding: [60, 60] });
  }

  function resetView() {
    stopsLayer.clearLayers();
    markers.forEach((m) => m.addTo(stopsLayer));
  }

  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') search(searchInput.value);
  });

  clearBtn.addEventListener('click', () => {
    searchInput.value = '';
    search('');
    searchInput.focus();
  });

  // Trocou de conta na mesma aba (logout + login sem recarregar): recarrega as paradas favoritas do novo
  // usuário, repinta os marcadores e atualiza o painel se estiver aberto.
  let loadedUser = Auth.currentUser()?.id ?? null;
  window.addEventListener('painel:route', () => {
    const id = Auth.currentUser()?.id ?? null;
    if (id === loadedUser) return;
    loadedUser = id;
    favorites.clear();
    storage.read().forEach((stopId) => favorites.add(stopId));
    markers.forEach((m, stopId) => m.setIcon(stopIcon(favorites.has(stopId))));
    if (panelMode) renderPanel();
  });

  // ---------- Entrada na tela (#mapa?q= / #mapa?linha=) ----------
  window.addEventListener('painel:route', (e) => {
    if (e.detail.name !== 'mapa') return;
    setTimeout(() => map.invalidateSize(), 0); // o mapa nasce escondido: recalcula o tamanho
    const params = new URLSearchParams(e.detail.query);

    // Vindo da tela da linha: o botão voltar retorna a ela e o mapa centraliza na parada
    const backBtn = $('.back-btn');
    const fromLine = params.get('linha');
    const stop = STOPS.find((s) => s.id === params.get('parada'));
    backBtn.setAttribute('href', stop && fromLine ? `#linha?linha=${encodeURIComponent(fromLine)}` : '#inicio');
    if (stop) {
      resetView();
      searchInput.value = stop.name;
      setTimeout(() => {
        map.invalidateSize();
        map.setView([stop.lat, stop.lng], 17, { animate: false });
        markers.get(stop.id)?.openPopup();
      }, 30);
      return;
    }

    const initial = params.get('linha') || params.get('q') || '';
    searchInput.value = initial;
    initial ? search(initial) : resetView();
  });
})();

    
