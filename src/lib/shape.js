/** Traçados das linhas: leitura do formato compacto e recorte do trecho entre duas paradas. */

/** trajetos.json guarda, por trajeto, [lat, lon, Δlat, Δlon, ...] em inteiros (graus × 100000). */
export function decodeTrajetos(compact) {
  const out = {};
  for (const [id, v] of Object.entries(compact)) {
    const pts = [];
    let lat = 0;
    let lon = 0;
    for (let i = 0; i + 1 < v.length; i += 2) {
      lat += v[i];
      lon += v[i + 1];
      pts.push([lat / 1e5, lon / 1e5]);
    }
    out[id] = pts;
  }
  return out;
}

const KY = 110570;
const KX = 111320 * Math.cos((8.05 * Math.PI) / 180); // Recife

/** Ponto do segmento a-b mais perto de p (t de tMin a 1) e a distância em metros. */
function project(p, a, b, tMin) {
  const dx = (b[1] - a[1]) * KX;
  const dy = (b[0] - a[0]) * KY;
  const px = (p[1] - a[1]) * KX;
  const py = (p[0] - a[0]) * KY;
  const len = dx * dx + dy * dy;
  const t = len ? Math.max(tMin, Math.min(1, (px * dx + py * dy) / len)) : 0;
  return { t, d: Math.hypot(px - t * dx, py - t * dy) };
}

const at = (shape, m) => [
  shape[m.i][0] + (shape[m.i + 1][0] - shape[m.i][0]) * m.t,
  shape[m.i][1] + (shape[m.i + 1][1] - shape[m.i][1]) * m.t,
];
const length = (pts) => pts.reduce((s, p, i) => (i ? s + Math.hypot((p[1] - pts[i - 1][1]) * KX, (p[0] - pts[i - 1][0]) * KY) : 0), 0);

/**
 * Trecho do traçado entre a parada de posição `a` e a de posição `b` do itinerário.
 * As paradas são casadas em ordem (linhas circulares passam duas vezes no mesmo lugar).
 * Devolve null quando não dá para casar com segurança; quem chama desenha as retas entre paradas.
 */
export function cutShape(shape, stops, a, b) {
  if (!shape || shape.length < 2 || a < 0 || b <= a || b >= stops.length) return null;
  let seg = 0;
  let t = 0;
  let start = null;
  let end = null;
  for (let k = 0; k <= b; k += 1) {
    let best = null;
    for (let i = seg; i < shape.length - 1; i += 1) {
      const m = project(stops[k], shape[i], shape[i + 1], i === seg ? t : 0);
      if (!best || m.d < best.d - 1) best = { i, t: m.t, d: m.d };
      else if (best.d < 40 && m.d > best.d + 120) break; // já passou pela parada
    }
    const near = best && best.d <= 150;
    if (near) { seg = best.i; t = best.t; }
    if (k === a || k === b) {
      if (!near) return null;
      if (k === a) start = best; else end = best;
    }
  }
  const cut = [at(shape, start), ...shape.slice(start.i + 1, end.i + 1), at(shape, end)];
  if (length(cut) > 3 * length(stops.slice(a, b + 1)) + 500) return null;
  return cut;
}
