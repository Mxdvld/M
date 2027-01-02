// Draws a box to scale with its measurements. Used by the server and by the product page.
export function dimsSvg(w, d, h, label = '', unit = 'cm') {
  const c = Math.cos(Math.PI / 6), s = 0.5;
  // width runs down-right, depth runs up-right, height runs up
  const P = (x, y, z) => [x * c + y * c, x * s - y * s - z];
  const k = Math.min(250 / ((w + d) * c), 165 / ((w + d) * s + h));
  const all = [P(0, 0, 0), P(w, 0, 0), P(w, d, 0), P(0, d, 0), P(0, 0, h), P(w, 0, h), P(w, d, h), P(0, d, h)];
  const minX = Math.min(...all.map((p) => p[0])), minY = Math.min(...all.map((p) => p[1]));
  const ox = (360 - (w + d) * c * k) / 2, oy = (235 - ((w + d) * s + h) * k) / 2;
  const at = (x, y, z) => { const p = P(x, y, z); return [(p[0] - minX) * k + ox, (p[1] - minY) * k + oy]; };
  const pt = (...a) => at(...a).map((n) => n.toFixed(1)).join(',');
  const face = (cls, ...pts) => `<polygon class="${cls}" points="${pts.map((p) => pt(...p)).join(' ')}"/>`;
  const rule = (a, b, dx, dy, text, anchor) => {
    const [x1, y1] = at(...a), [x2, y2] = at(...b);
    const len = Math.hypot(dx, dy), tx = (dx / len) * 4, ty = (dy / len) * 4;
    const [X1, Y1, X2, Y2] = [x1 + dx, y1 + dy, x2 + dx, y2 + dy];
    return `<path class="rule" d="M${X1} ${Y1}L${X2} ${Y2}M${X1 - tx} ${Y1 - ty}L${X1 + tx} ${Y1 + ty}M${X2 - tx} ${Y2 - ty}L${X2 + tx} ${Y2 + ty}"/>` +
      `<text x="${(X1 + X2) / 2 + dx * 0.8}" y="${(Y1 + Y2) / 2 + dy * 0.8 + 4}" text-anchor="${anchor}">${text} ${unit}</text>`;
  };
  return `<svg class="dims" viewBox="0 0 360 235" role="img" aria-label="${label}">` +
    face('f-top', [0, 0, h], [w, 0, h], [w, d, h], [0, d, h]) + face('f-front', [0, 0, 0], [w, 0, 0], [w, 0, h], [0, 0, h]) + face('f-side', [w, 0, 0], [w, d, 0], [w, d, h], [w, 0, h]) +
    rule([0, 0, 0], [w, 0, 0], -7, 12, w, 'end') + rule([w, 0, 0], [w, d, 0], 7, 12, d, 'start') + (h ? rule([0, 0, 0], [0, 0, h], -13, 0, h, 'end') : '') + '</svg>';
}
