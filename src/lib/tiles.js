import { OSM_ATTRIBUTION } from './geo.js';

/**
 * Provedores dos mapas. O padrão é o servidor público do OpenStreetMap (serviço sem garantia, para pouco volume)
 * e o satélite da Esri. Para trocar, defina as variáveis no Vercel e libere o novo domínio em `img-src` (vercel.json).
 * `VITE_SATELLITE_URL=off` esconde o satélite.
 */
const env = import.meta.env || {};
const attribution = (custom) => (custom ? `${custom} · ${OSM_ATTRIBUTION}` : OSM_ATTRIBUTION);

export const STREETS = {
  url: env.VITE_TILES_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', // a política do OSM pede sem subdomínios
  options: { maxZoom: 19, attribution: attribution(env.VITE_TILES_ATTRIBUTION) },
};

export const SATELLITE = env.VITE_SATELLITE_URL === 'off' ? null : {
  url: env.VITE_SATELLITE_URL || 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  options: { maxZoom: 19, attribution: env.VITE_SATELLITE_ATTRIBUTION || 'Tiles &copy; Esri' },
};
