/** Distância em metros entre dois pontos [lat, lng] (haversine). Usada pelo mapa e pelo planejador. */
const toRad = (d) => (d * Math.PI) / 180;
export function distanceM(a, b) {
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

/** Crédito exigido pelo OpenStreetMap nos mapas, com link para a página de direitos autorais. */
export const OSM_ATTRIBUTION = '&copy; <span class="osm-col">colaboradores do </span><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>';
