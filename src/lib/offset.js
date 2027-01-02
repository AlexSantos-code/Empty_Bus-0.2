/**
 * Desloca uma linha para a direita do sentido de percurso, em pixels da tela (y para baixo).
 * Assim ida e volta na mesma rua aparecem lado a lado, cada uma no seu lado (no Brasil se anda pela direita).
 */
export function offsetRight(points, dist) {
  // pontos repetidos não têm direção
  const pts = points.filter((p, i) => !i || Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y) > 0.01);
  if (pts.length < 2 || !dist) return pts;
  const normals = [];
  for (let i = 1; i < pts.length; i += 1) {
    const dx = pts[i].x - pts[i - 1].x;
    const dy = pts[i].y - pts[i - 1].y;
    const len = Math.hypot(dx, dy);
    normals.push({ x: -dy / len, y: dx / len });
  }
  const move = (p, n, k = 1) => ({ x: p.x + n.x * dist * k, y: p.y + n.y * dist * k });
  const out = [move(pts[0], normals[0])];
  for (let i = 1; i < pts.length - 1; i += 1) {
    const a = normals[i - 1];
    const b = normals[i];
    const mx = a.x + b.x;
    const my = a.y + b.y;
    const m2 = mx * mx + my * my;
    // canto normal: uma quina só; curva muito fechada (ou retorno): dois pontos, para não criar uma ponta comprida
    if (m2 >= 1) out.push(move(pts[i], { x: mx, y: my }, 2 / m2));
    else out.push(move(pts[i], a), move(pts[i], b));
  }
  out.push(move(pts[pts.length - 1], normals[normals.length - 1]));
  return out;
}
