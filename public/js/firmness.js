// Three cross-sections pressed by the same ball, drawn as SVG.
import { FEEL, depthOf, spring } from './feel.js';

const TOP = 92, BOTTOM = 160, R = 26, SCALE = 360;
const INSIDE = { stroke: '#8f7a62', hole: '#d9c9a0', pore: '#d8cdbb' };

function draw(svg, m, press, ball) {
  const depth = depthOf(m.firmness) * SCALE * press, s = FEEL[m.core].spread * 190;
  const drop = (x) => depth * Math.exp(-((x - 150) ** 2) / (2 * s * s));
  const y = (x, k) => BOTTOM - (BOTTOM - TOP) * k + drop(x) * k; // k: 0 at the base, 1 at the top
  const edge = (k) => { let d = ''; for (let x = 20; x <= 280; x += 5) d += `${d ? 'L' : 'M'}${x} ${y(x, k).toFixed(1)}`; return d; };
  const between = (a, b) => `${edge(a)}${edge(b).replace(/[ML]/g, ' ').trim().split(' ').reduce((l, n, i, all) => (i % 2 ? l : [`L${n} ${all[i + 1]}`, ...l]), []).join('')}Z`;
  let inside = '';
  if (m.core === 'springs') for (let x = 33; x <= 270; x += 18) { let d = `M${x - 6} ${y(x, 0.1)}`; for (let i = 1; i <= 8; i++) d += `L${x + (i % 2 ? 6 : -6)} ${y(x, 0.1 + i * 0.083).toFixed(1)}`; inside += `<path d="${d}" fill="none" stroke="${INSIDE.stroke}" stroke-width="1.6" stroke-linejoin="round"/>`; }
  else for (let r = 0; r < 5; r++) for (let x = 30 + (r % 2) * 7; x <= 272; x += 14) inside += m.core === 'latex' ? `<ellipse cx="${x}" cy="${y(x, 0.15 + r * 0.14).toFixed(1)}" rx="2.6" ry="2.6" fill="${INSIDE.hole}"/>` : `<circle cx="${x + ((r * 7 + x * 3) % 5)}" cy="${y(x, 0.15 + r * 0.14).toFixed(1)}" r="${1 + ((x + r) % 3) * 0.5}" fill="${INSIDE.pore}"/>`;
  const by = TOP - R - (1 - ball) * 34 + depth;
  svg.innerHTML = `<ellipse cx="150" cy="${BOTTOM + 7}" rx="136" ry="6" fill="#2a24220f"/>
    <path d="${between(1, 0)}" fill="${m.core === 'latex' ? '#f1e6c6' : m.core === 'foam' ? '#efe6d8' : '#faf7f1'}" stroke="${m.look.border}" stroke-width="2" stroke-linejoin="round"/>${inside}
    <path d="${between(1, 0.82)}" fill="${m.look.cover}" stroke="${m.look.piping}" stroke-width="1.2" stroke-linejoin="round"/>
    <circle cx="150" cy="${by.toFixed(1)}" r="${R}" fill="#5c3d2b"/><circle cx="141" cy="${(by - 9).toFixed(1)}" r="7" fill="#fff" opacity=".13"/>`;
}

export function firmnessTest(root, models, text) {
  const all = root.querySelector('#press-all'), figures = [...root.querySelectorAll('[data-firm]')].map((b) => ({ b, svg: b.querySelector('svg'), m: models[b.dataset.firm], ball: { x: 0, v: 0 }, press: { x: 0, v: 0 }, on: false }));
  let running = false, last = 0;
  const step = (t) => {
    if (!root.isConnected) { running = false; return; }
    const dt = Math.min(0.033, (t - last) / 1000 || 0.016); last = t; let moving = false;
    for (const f of figures) {
      const a = spring(f.ball, f.on ? 1 : 0, { pull: 120, drag: 22 }, dt), b = spring(f.press, f.on && f.ball.x > 0.95 ? 1 : 0, FEEL[f.m.core], dt);
      if (a || b || (f.on && f.press.x < 0.99)) moving = true;
      draw(f.svg, f.m, f.press.x, f.ball.x);
    }
    running = moving; if (moving) requestAnimationFrame(step);
  };
  const wake = () => {
    const every = figures.every((f) => f.on);
    all.setAttribute('aria-pressed', String(every)); all.textContent = every ? text.release : text.press;
    figures.forEach((f) => f.b.setAttribute('aria-pressed', String(f.on)));
    if (!running) { running = true; last = performance.now(); requestAnimationFrame(step); }
  };
  all.addEventListener('click', () => { const on = !figures.every((f) => f.on); figures.forEach((f) => { f.on = on; }); wake(); });
  figures.forEach((f) => { draw(f.svg, f.m, 0, 0); f.b.addEventListener('click', () => { f.on = !f.on; wake(); }); });
}
