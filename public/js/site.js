import { dimsSvg } from './dims.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const text = JSON.parse($('#strings').textContent);
document.documentElement.classList.add('js');

// Cart, wishlist and comparison live in cookies so the server can render them.
const read = (k) => document.cookie.split('; ').find((c) => c.startsWith(k + '='))?.slice(k.length + 1) || '';
const write = (k, v) => { document.cookie = `${k}=${v}; path=/; max-age=7776000; samesite=lax${location.protocol === 'https:' ? '; secure' : ''}`; };
const cart = () => new Map(read('cart').split('.').filter(Boolean).map((p) => p.split('x').map(Number)));
const saveCart = (m) => write('cart', [...m].filter(([, q]) => q > 0).map(([id, q]) => `${id}x${q}`).join('.'));

let timer;
function toast(message, href, label) {
  const el = $('#toast');
  el.replaceChildren(message);
  if (href) { const a = document.createElement('a'); a.href = href; a.textContent = label; el.append(a); }
  el.classList.add('show'); clearTimeout(timer); timer = setTimeout(() => el.classList.remove('show'), 5000);
}

// Fetch a page and swap parts of it in, keeping focus and scroll.
let latest = 0;
async function swap(url, parts, push) {
  const turn = ++latest;
  try {
    const r = await fetch(url), doc = new DOMParser().parseFromString(await r.text(), 'text/html');
    if (turn !== latest) return;
    const a = document.activeElement, key = a && a !== document.body && ['name', 'value', 'data-id', 'data-toggle', 'data-qty', 'data-d'].filter((k) => a.hasAttribute(k)).map((k) => `[${k}="${CSS.escape(a.getAttribute(k))}"]`).join('');
    for (const s of parts) { const now = $(s), next = $(s, doc); if (!now || !next) continue; const box = $('.find[open]', now); if (box) $('.find', next).replaceWith(box); now.replaceWith(next); }
    if (push) history.replaceState(null, '', url);
    if (key) $(key)?.focus({ preventScroll: true });
    setup();
  } catch { toast(text.fail); }
}

document.addEventListener('click', (e) => {
  const open = $$('.menu[open], .find[open]').find((d) => !d.contains(e.target)); if (open) open.open = false;
  const tog = e.target.closest('[data-toggle]'), qty = e.target.closest('[data-qty]'), add = e.target.closest('[data-add]');
  if (add && !add.disabled) { add.closest('dialog')?.close(); addToCart([+add.dataset.add]); }
  if (tog) {
    const kind = tog.dataset.toggle, id = tog.dataset.id, now = read(kind).split('.').filter(Boolean), on = now.includes(id);
    if (!on && kind === 'cmp' && now.length >= 4) return toast(text.full, '/compare', text.cmpView);
    write(kind, (on ? now.filter((x) => x !== id) : [...now, id]).join('.'));
    $$(`[data-toggle=${kind}][data-id="${id}"]`).forEach((b) => b.setAttribute('aria-pressed', String(!on)));
    const here = { wish: '/wishlist', cmp: '/compare' }[kind];
    if (!on) toast(kind === 'wish' ? text.saved : text.cmp, here, kind === 'wish' ? text.wishView : text.cmpView);
    swap(location.href, location.pathname === here ? ['#tools', '#main'] : ['#tools']);
  }
  if (qty) { const c = cart(), id = +qty.dataset.qty; c.set(id, Math.max(0, (c.get(id) || 0) + +qty.dataset.d)); saveCart(c); swap('/cart', ['#tools', '#main']); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $$('.menu[open], .find[open]').forEach((d) => { d.open = false; $('summary', d).focus(); }); });
document.addEventListener('toggle', (e) => { if (e.target.matches('.find') && e.target.open) $('input', e.target).focus(); }, true);

function addToCart(ids) { const c = cart(); ids.forEach((id) => c.set(id, Math.min(20, (c.get(id) || 0) + 1))); saveCart(c); toast(text.added, '/cart', text.view); swap(location.href, ['#tools']); }

function setupFilters() {
  const form = $('#filters'); if (!form || form.ready) return; form.ready = true;
  const wide = matchMedia('(min-width:900px)'), box = $('.filters');
  if (wide.matches) box.open = true;
  const go = () => {
    const q = new URLSearchParams([...new FormData(form)].filter(([, v]) => v)), open = $('.filters').open;
    swap('/shop?' + q, ['#main'], true).then(() => { $('.filters').open = open; });
  };
  form.addEventListener('change', go); form.addEventListener('submit', (e) => { e.preventDefault(); go(); });
}

function setupProduct() {
  const el = $('#product'), form = $('#buy'); if (!form || form.ready) return; form.ready = true;
  const show = (src) => {
    const btn = $$('.thumbs button').find((b) => b.dataset.src === src); if (!btn) return;
    const img = $('#main-img img'), t = $('img', btn);
    if (!img.src.endsWith(src)) { if (t.srcset) img.srcset = t.srcset; else img.removeAttribute('srcset'); img.src = src; }
    $$('.thumbs button').forEach((b) => b.toggleAttribute('aria-current', b === btn));
  };
  $('.thumbs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) show(b.dataset.src); });
  if (!el) return; // no price yet: nothing to choose, only a question to ask
  const d = JSON.parse(el.textContent), T = d.text;
  const money = (n) => d.priceFormat ? d.priceFormat.replace('{n}', n.toLocaleString('en-US')) : new Intl.NumberFormat(d.lang, { style: 'currency', currency: d.currency, maximumFractionDigits: 0, minimumFractionDigits: 0 }).format(n);
  const fill = (s, v) => s.replace(/\{(\w+)\}/g, (m, k) => v[k]);
  const find = (size, color) => d.variants.find((v) => v.size === size && v.color === color);
  const usable = (v) => v && (v.stock > 0 || d.made);
  let v;
  const partner = () => d.partners.find((p) => p.id === +$('#partner')?.value);
  const bundle = () => {
    const p = partner(), box = $('#bundle'); if (!box) return;
    box.hidden = !p || !usable(v); if (!p) return;
    const sum = v.price + p.price; $('#bundle-price').textContent = money(sum - Math.round(sum * d.pct / 100)); $('#bundle-old').textContent = money(sum);
  };
  const update = (first) => {
    const { size, color } = Object.fromEntries(new FormData(form));
    v = find(size, color);
    $$('[name=size]', form).forEach((i) => i.parentElement.classList.toggle('out', !usable(find(i.value, color))));
    $$('[name=color]', form).forEach((i) => i.parentElement.classList.toggle('out', !usable(find(size, i.value))));
    $('#color-name').textContent = color;
    const ok = usable(v), lead = v?.stock > 0 ? d.lead : d.madeLead;
    $('#stock').innerHTML = ''; const b = document.createElement('b'); b.className = ok ? 'yes' : 'no';
    b.textContent = !ok ? T.out : v.stock > 3 ? T.in : v.stock > 0 ? fill(T.few, { n: v.stock }) : T.made; $('#stock').append(b, ok ? ' ' + fill(T.days, { a: lead[0], b: lead[1] }) : '');
    for (const btn of [$('#add'), $('#bar-add')]) { btn.disabled = !ok; btn.textContent = ok ? text.add : text.soldout; }
    if (v) {
      $('#price').textContent = $('#bar-price').textContent = money(v.price); $('#old').textContent = v.old_price > v.price ? money(v.old_price) : ''; $('#bar-size').textContent = v.size;
      $('#dims').parentElement.hidden = !v.width;
      if (v.width) $('#dims').innerHTML = dimsSvg(v.width, v.depth, v.height, fill(v.height ? T.dims : T.dims2, { w: v.width, d: v.depth, h: v.height }), document.documentElement.dataset.unit);
    }
    const sel = $('#partner');
    if (sel && sel.dataset.size !== size) { sel.dataset.size = size; sel.replaceChildren(...d.partners.filter((p) => p.size === size).map((p) => new Option(`${p.label}, ${money(p.price)}`, p.id))); }
    bundle();
    if (!first) { const src = $$('.thumbs button').find((x) => x.dataset.color === color)?.dataset.src; if (src) show(src); }
  };
  form.addEventListener('change', (e) => (e.target.id === 'partner' ? bundle() : update(e.target.name === 'size')));
  form.addEventListener('submit', (e) => { e.preventDefault(); if (usable(v)) addToCart([v.id]); });
  $('#add-bundle')?.addEventListener('click', () => { const p = partner(); if (p && usable(v)) addToCart([v.id, p.id]); });
  update(true);
}

function setupQuiz() {
  const form = $('#quiz'); if (!form || form.ready) return; form.ready = true;
  const steps = $$('.step', form); let at = 0;
  const go = (n, focus = true) => {
    at = n; steps.forEach((s, i) => { s.hidden = i !== n; }); $('#back').hidden = n === 0; $('#finish').hidden = n !== steps.length - 1 || !$(':checked', steps[n]);
    $('#progress').textContent = `${n + 1} / ${steps.length}`; if (focus) ($(':checked', steps[n]) || $('input', steps[n])).focus();
  };
  // Arrow keys change a radio without meaning "next", so only a pointer or Enter/Space moves on.
  let byPointer = false; form.addEventListener('pointerdown', () => { byPointer = true; }); form.addEventListener('keydown', (e) => { byPointer = false; if (e.key === 'Enter' && at < steps.length - 1) { e.preventDefault(); if ($(':checked', steps[at])) go(at + 1); } });
  form.addEventListener('change', () => { if (at < steps.length - 1 && byPointer) go(at + 1); else go(at, false); });
  $('#back').addEventListener('click', () => go(at - 1));
  go(0, false);
}

function setupCheckout() {
  const form = $('#checkout'); if (!form || form.ready) return; form.ready = true;
  const address = () => { const c = $('[name=delivery]:checked', form); const need = !!c && c.value !== 'pickup'; $('#address').hidden = !need; $('#address input').required = need; };
  form.addEventListener('change', async (e) => {
    if (!['delivery', 'assembly'].includes(e.target.name)) return;
    address();
    const f = new FormData(form), turn = ++latest, btn = $('aside .btn', form); btn.disabled = true;
    try {
      const doc = new DOMParser().parseFromString(await (await fetch(`/checkout?delivery=${f.get('delivery') || ''}&assembly=${f.get('assembly') || ''}`)).text(), 'text/html');
      if (turn === latest && $('#sum', doc)) { $('#sum').replaceWith($('#sum', doc)); $('[name=expected]', form).value = $('[name=expected]', doc).value; }
    } catch { toast(text.fail); } finally { if (turn === latest) btn.disabled = false; }
  });
  address();
  $('[aria-invalid]', form)?.focus();
}

function setupGuide() {
  const plan = $('.plan'); if (!plan || plan.ready) return; plan.ready = true;
  $('#sizes').addEventListener('change', (e) => {
    const w = +e.target.value; $$('rect', plan).forEach((r) => r.classList.toggle('on', +r.dataset.w === w));
    $('#w-rule').setAttribute('d', `M0 -8H${w}M0 -12V-4M${w} -12V-4`); $('#w-text').setAttribute('x', w / 2); $('#w-text').textContent = `${w} ${document.documentElement.dataset.unit}`;
  });
  $('#height').addEventListener('input', (e) => { const h = +e.target.value, f = $('#fit'); if (h < 100 || h > 230) return; f.textContent = h + 15 <= 200 ? f.dataset.ok.replace('{n}', 200 - h) : f.dataset.no; });
}

// The 3D code is large, so only the showroom page loads it.
function setupShowroom() { const el = $('#showroom'); if (!el || el.ready) return; el.ready = true; import('./showroom.js').then((m) => m.start(el)).catch(() => toast(text.fail)); }

function setup() { setupShowroom(); setupFilters(); setupProduct(); setupQuiz(); setupCheckout(); setupGuide(); }
setup();
// A page restored by the Back button may show an old cart.
addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });
