// The 3D showroom page: what the buttons do. The mattresses are drawn by mattress3d.js,
// the side-by-side firmness test by firmness.js. Nothing moves until someone touches it.
import { firmnessTest } from './firmness.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

export async function start(root) {
  const { models, text, at } = JSON.parse($('#room-data').textContent);
  const stage = $('#stage'), tabs = $('#layers'), panel = $('#layer');
  let now = at, open = false, layer = -1, view = null;

  const widthOf = (i) => +($(`[data-panel="${i}"] [data-w]:checked`, root)?.dataset.w || 150);

  // ---- layers ----
  function showLayer(i) {
    layer = i; const l = models[now].layers[i];
    $$('button', tabs).forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)));
    const tag = Object.assign(document.createElement('span'), { className: `tag ${l?.confirmed ? 'sure' : ''}`, textContent: l?.confirmed ? text.sure : text.drawn });
    $('#layer-name').replaceChildren(...(l ? [l.name, ' ', tag] : [text.pick])); $('#layer-text').textContent = l ? l.text : '';
    view?.select(i);
  }
  function listLayers() {
    tabs.replaceChildren(...models[now].layers.map((l, i) => {
      const b = Object.assign(document.createElement('button'), { type: 'button', textContent: l.name });
      b.setAttribute('aria-pressed', 'false'); b.addEventListener('click', () => showLayer(i === layer ? -1 : i)); return b;
    }));
    showLayer(-1);
  }
  function setOpen(on) {
    open = on; tabs.hidden = panel.hidden = !on;
    $('#inside').setAttribute('aria-expanded', String(on)); $('#inside span').textContent = on ? text.close : text.open;
    if (!on) showLayer(-1);
    view?.open(on);
  }

  // ---- switching mattress ----
  function choose(i, scroll) {
    const n = models.length, to = (i + n) % n, dir = i > now ? 1 : -1;
    if (to !== now) {
      const was = now; now = to;
      $$('[data-model]', root).forEach((b, k) => b.setAttribute('aria-pressed', String(k === to)));
      $$('[data-panel]', root).forEach((p, k) => { p.hidden = k !== to; });
      $('#view').setAttribute('aria-label', $('#view').getAttribute('aria-label').replace(models[was].full, models[to].full));
      view?.show(to, widthOf(to), dir); listLayers();
      const photo = $('.fallback', stage); if (photo) photo.src = photo.src.replace(/[^/]+$/, models[to].image.split('/').pop());
    }
    if (scroll) $('.room', root).scrollIntoView({ block: 'start' });
  }

  // ---- sizes and price ----
  root.addEventListener('change', (e) => {
    const input = e.target.closest('[data-w]'); if (!input) return;
    const form = input.form, slug = form.dataset.slug, d = input.dataset;
    // The same mattress can be open in the panel and in the pop-up: keep both on one size.
    for (const f of $$(`.pick[data-slug="${slug}"]`, root)) {
      $(`[data-w="${d.w}"]`, f).checked = true;
      $('[data-now]', f).textContent = d.price || text.ask; $('[data-was]', f).textContent = d.old;
      $('[data-ask]', f).hidden = $('[data-askbtn]', f).hidden = !!d.price;
      const add = $('[data-add]', f); add.hidden = !d.price; add.disabled = !d.id; add.dataset.add = d.id; add.textContent = d.id ? text.add : text.soldout;
    }
    if (models[now].slug === slug) view?.resize(+d.w);
  });

  // ---- buttons ----
  const index = (slug) => models.findIndex((m) => m.slug === slug);
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'), d = b?.dataset;
    if (e.target.matches('dialog')) return e.target.close(); // a click outside the pop-up
    if (!b) return;
    if ('model' in d) choose(+d.model);
    else if ('step' in d) choose(now + +d.step);
    else if ('turn' in d) view?.turn(+d.turn);
    else if ('layerStep' in d) { const n = models[now].layers.length; showLayer(layer < 0 ? (+d.layerStep > 0 ? 0 : n - 1) : (layer + +d.layerStep + n) % n); }
    else if ('open' in d) { const s = $(`#d-${d.open}`); s.showModal(); s.scrollTop = 0; }
    else if ('close' in d) b.closest('dialog').close();
    else if ('show' in d) { b.closest('dialog')?.close(); choose(index(d.show), true); }
    else if ('slide' in d) { const s = $('.slides', b.closest('dialog')); s.scrollBy({ left: d.slide * s.clientWidth, behavior: 'smooth' }); }
    else if (b.id === 'inside') setOpen(!open);
    else if (b.id === 'reset') { setOpen(false); view?.reset(); }
  });

  firmnessTest($('#firm'), models, text);

  // ---- 3D ----
  listLayers();
  try {
    const { createView } = await import('./mattress3d.js');
    if (!root.isConnected) return;
    view = createView($('#view'), models, { tabs, onPick: (i) => showLayer(i === layer ? -1 : i) });
  } catch (err) {
    // No WebGL on this device: a photo takes the model's place, and the layer list still works.
    console.warn('3D is not available', err);
    stage.classList.add('flat');
    if (models[now].image) { const shown = $(`[data-slug="${models[now].slug}"]`)?.closest('dialog') || $(`#d-${models[now].slug}`); stage.prepend(Object.assign(new Image(), { className: 'fallback', alt: '', src: $('.slides img', shown)?.src || models[now].image })); }
    $$('[data-turn], #press, #reset', root).forEach((b) => { b.hidden = true; });
    return;
  }
  view.show(now, widthOf(now), 0); view.open(open); view.select(layer);

  // Hold to press: works with a mouse, a finger, and with Space or Enter.
  const press = $('#press'), down = () => { press.classList.add('held'); view.press(true); }, up = () => { if (press.classList.contains('held')) { press.classList.remove('held'); view.press(false); } };
  press.addEventListener('pointerdown', (e) => { press.setPointerCapture(e.pointerId); down(); });
  for (const k of ['pointerup', 'pointercancel', 'blur']) press.addEventListener(k, up);
  press.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) down(); } });
  press.addEventListener('keyup', up); press.addEventListener('contextmenu', (e) => e.preventDefault());
  // Screen readers send a click with no pointer or key behind it.
  press.addEventListener('click', (e) => { if (e.detail === 0 && !press.classList.contains('held')) { down(); setTimeout(up, 900); } });
}
